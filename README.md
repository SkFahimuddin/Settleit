# SettleIt — AI Argument Decider

Two people argue. AI picks a winner. No ties. No mercy.

Built with **Node.js + Socket.io + Groq** (backend) and **React + Vite** (frontend).

---

## Project Structure

```
settleit/
├── server/          ← Node.js + Express + Socket.io + Groq
│   ├── index.js
│   ├── package.json
│   └── .env.example
└── client/          ← React + Vite
    ├── src/
    │   ├── App.jsx
    │   ├── App.module.css
    │   ├── main.jsx
    │   ├── index.css
    │   └── socket.js
    ├── index.html
    ├── vite.config.js
    └── package.json
```

---

## Local Development

### 1. Clone and install

```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Configure environment variables

**Server** — copy `.env.example` to `.env` and fill in:

```bash
cd server
cp .env.example .env
```

```env
GROQ_API_KEY=your_groq_api_key_here
CLIENT_URL=http://localhost:5173
PORT=3001
```

Get your Groq API key at: https://console.groq.com/keys

**Client** — copy `.env.example` to `.env`:

```bash
cd client
cp .env.example .env
```

```env
VITE_SERVER_URL=http://localhost:3001
```

### 3. Run locally

Open two terminals:

```bash
# Terminal 1 — start the server
cd server
npm run dev

# Terminal 2 — start the client
cd client
npm run dev
```

Open http://localhost:5173 in your browser.

To test with two players, open the same URL in two different browser tabs or devices on the same network.

---

## Deployment

### Backend → Render (Free Tier)

1. Push your `server/` folder to a GitHub repo (can be a subfolder of a monorepo).

2. Go to https://render.com → **New Web Service**

3. Connect your GitHub repo.

4. Configure the service:
   - **Root Directory:** `server`
   - **Environment:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`

5. Add Environment Variables in the Render dashboard:
   ```
   GROQ_API_KEY=your_groq_api_key_here
   CLIENT_URL=https://your-app.vercel.app
   PORT=3001   ← Render sets this automatically, optional
   ```

6. Deploy. Copy the Render URL (e.g. `https://settleit-server.onrender.com`).

> ⚠️ Free tier spins down after inactivity. First request after sleep takes ~30s.
> Consider adding a keep-alive ping from the client (same pattern as your ITAR perfumes app).

---

### Frontend → Vercel

1. Push your `client/` folder to GitHub.

2. Go to https://vercel.com → **New Project** → Import repo.

3. Configure:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite

4. Add Environment Variable:
   ```
   VITE_SERVER_URL=https://your-render-url.onrender.com
   ```

5. Deploy. Done.

---

## How It Works

1. **Person A** creates a room → gets a 6-character code
2. **Person B** enters the code → joins the room
3. Both see the arena — each writes their argument independently
4. Once both submit, the server calls **Groq (llama-3.3-70b-versatile)**
5. The AI judge returns a verdict — always picks **one winner**
6. Both players see the result simultaneously via Socket.io

---

## Tech Stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express, Socket.io |
| AI Judge | Groq API (llama-3.3-70b-versatile) |
| Frontend | React 18, Vite |
| Styling | CSS Modules |
| Realtime | WebSockets via Socket.io |
| Deployment | Render (server) + Vercel (client) |

---

## Socket Events

| Event | Direction | Payload |
|---|---|---|
| `create_room` | client → server | `{ name }` |
| `join_room` | client → server | `{ name, code }` |
| `player_joined` | server → both | `{ player1, player2 }` |
| `submit_argument` | client → server | `{ argument }` |
| `opponent_submitted` | server → opponent | `{ role }` |
| `judging_started` | server → both | — |
| `verdict` | server → both | verdict object |
| `request_rematch` | client → server | — |
| `rematch_started` | server → both | `{ player1, player2 }` |
| `opponent_disconnected` | server → remaining | — |
