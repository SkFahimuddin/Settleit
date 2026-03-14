#!/bin/bash

echo ""
echo "╔══════════════════════════════╗"
echo "║   SettleIt — Setup Script    ║"
echo "╚══════════════════════════════╝"
echo ""

# Check Node
if ! command -v node &> /dev/null; then
  echo "❌  Node.js not found. Install from https://nodejs.org (v18+)"
  exit 1
fi

echo "✅  Node $(node -v) found"
echo ""

# Server setup
echo "📦  Installing server dependencies..."
cd server
npm install --silent
cp .env.example .env
echo "✅  Server ready"
echo ""

# Client setup
echo "📦  Installing client dependencies..."
cd ../client
npm install --silent
cp .env.example .env
echo "✅  Client ready"
echo ""

echo "┌─────────────────────────────────────────────────────┐"
echo "│  IMPORTANT: Add your Groq API key before starting!  │"
echo "│                                                       │"
echo "│  1. Open  server/.env                                │"
echo "│  2. Set   GROQ_API_KEY=your_actual_key_here          │"
echo "│                                                       │"
echo "│  Get a free key at: https://console.groq.com/keys    │"
echo "└─────────────────────────────────────────────────────┘"
echo ""
echo "Then run the app:"
echo ""
echo "  Terminal 1:  cd server && npm run dev"
echo "  Terminal 2:  cd client && npm run dev"
echo ""
echo "  Open:  http://localhost:5173"
echo "  Test with 2 browser tabs!"
echo ""
