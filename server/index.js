require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const Groq = require("groq-sdk");

const app = express();
const server = http.createServer(app);

const allowedOrigins = process.env.CLIENT_URL
  ? [process.env.CLIENT_URL]
  : ["http://localhost:5173"];

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// In-memory room store
// rooms[code] = { player1, player2, arg1, arg2, verdict, judging, sockets: {player1: id, player2: id} }
const rooms = {};

function generateCode() {
  return Math.random().toString(36).substr(2, 6).toUpperCase();
}

async function judgeArguments(room, code) {
  if (room.judging || room.verdict) return;
  room.judging = true;

  io.to(code).emit("judging_started");

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content:
            "You are a brutally honest, no-nonsense argument judge. You MUST pick exactly one winner. You CANNOT say both are right. You CANNOT say it is a tie. Be sharp, direct, a little sarcastic. Respond ONLY with valid JSON, no markdown, no backticks.",
        },
        {
          role: "user",
          content: `Two people are arguing. Judge who is correct and pick ONE winner.

Person 1 (${room.player1}): "${room.arg1}"
Person 2 (${room.player2}): "${room.arg2}"

Respond ONLY with this JSON structure:
{
  "winner": "name of the winner (must be exactly ${room.player1} OR ${room.player2})",
  "loser": "name of the loser",
  "verdict": "2-3 sentence sharp ruling explaining why the winner is right and where the loser went wrong. Be direct, be a little brutal.",
  "winner_score": <number 60-95>,
  "loser_score": <number 10-45>,
  "winner_strength": "what they got right in 5-7 words",
  "loser_weakness": "where they went wrong in 5-7 words",
  "one_liner": "a savage one-liner summary of the result in under 12 words"
}`,
        },
      ],
      temperature: 0.8,
      max_tokens: 600,
    });

    const text = completion.choices[0].message.content.trim();
    const result = JSON.parse(text);
    room.verdict = result;
    io.to(code).emit("verdict", result);
  } catch (err) {
    console.error("Groq error:", err.message);
    const fallback = {
      winner: room.player1,
      loser: room.player2,
      verdict: `The judge's neural circuits fried, but a ruling must stand. ${room.player1} wins by default — at least they were first.`,
      winner_score: 55,
      loser_score: 45,
      winner_strength: "Showed up first",
      loser_weakness: "Arrived to an already decided case",
      one_liner: "Even the AI gave up — but someone had to win.",
    };
    room.verdict = fallback;
    io.to(code).emit("verdict", fallback);
  } finally {
    room.judging = false;
  }
}

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Create room
  socket.on("create_room", ({ name }, callback) => {
    const code = generateCode();
    rooms[code] = {
      player1: name,
      player2: null,
      arg1: null,
      arg2: null,
      verdict: null,
      judging: false,
      sockets: { player1: socket.id, player2: null },
    };
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.role = "player1";
    socket.data.name = name;
    console.log(`Room created: ${code} by ${name}`);
    callback({ success: true, code });
  });

  // Join room
  socket.on("join_room", ({ name, code }, callback) => {
    const room = rooms[code];
    if (!room) return callback({ success: false, error: "Room not found. Check the code." });
    if (room.player2) return callback({ success: false, error: "Room is already full." });

    room.player2 = name;
    room.sockets.player2 = socket.id;
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.role = "player2";
    socket.data.name = name;

    // Notify both players
    io.to(code).emit("player_joined", {
      player1: room.player1,
      player2: room.player2,
    });

    console.log(`${name} joined room ${code}`);
    callback({ success: true, player1: room.player1 });
  });

  // Submit argument
  socket.on("submit_argument", ({ argument }, callback) => {
    const code = socket.data.roomCode;
    const role = socket.data.role;
    const room = rooms[code];
    if (!room) return callback({ success: false, error: "Room not found." });
    if (argument.trim().length < 5) return callback({ success: false, error: "Argument too short." });

    if (role === "player1") {
      room.arg1 = argument.trim();
    } else {
      room.arg2 = argument.trim();
    }

    // Notify opponent that this player submitted (no content revealed)
    socket.to(code).emit("opponent_submitted", { role });
    callback({ success: true });

    // If both submitted, judge
    if (room.arg1 && room.arg2) {
      judgeArguments(room, code);
    }
  });

  // Rematch request
  socket.on("request_rematch", () => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;
    room.arg1 = null;
    room.arg2 = null;
    room.verdict = null;
    room.judging = false;
    io.to(code).emit("rematch_started", {
      player1: room.player1,
      player2: room.player2,
    });
  });

  // Disconnect
  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    if (code && rooms[code]) {
      socket.to(code).emit("opponent_disconnected");
      // Clean up room after a delay
      setTimeout(() => {
        if (rooms[code]) {
          const r = rooms[code];
          if (!io.sockets.adapter.rooms.has(code)) {
            delete rooms[code];
            console.log(`Room ${code} cleaned up`);
          }
        }
      }, 30000);
    }
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Health check
app.get("/health", (req, res) => res.json({ status: "ok", rooms: Object.keys(rooms).length }));

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`SettleIt server running on port ${PORT}`));
