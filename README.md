# Sketch & Guess

A responsive, real-time multiplayer drawing and guessing game built with React, Express, Socket.IO, HTML Canvas and MongoDB.

## Features
- Create public/private rooms and join with a room code
- 2–8 players, lobby and configurable rounds / drawing time
- Drawer chooses one of three words; the secret stays server-side
- Synchronized drawing, touch + mouse input, colors, brush size, eraser, undo and clear
- Live chat, server-validated guesses, progressive hints and timed rounds
- Speed-based guess points, drawer participation points, leaderboard and winner screen
- Reconnection using a browser-stored player ID
- Sound toggle and dark/light theme
- MongoDB game history when `MONGODB_URI` is configured; in-memory fallback for local demos

## Requirements
- Node.js 20+
- npm
- MongoDB (optional; without it, gameplay still works but completed games are not persisted)

## Run locally

```bash
npm install
cp server/.env.example server/.env
npm run dev
```

Open `http://localhost:5173` in multiple browser tabs to test multiplayer. The API/socket server runs on port `4000`.

## Environment variables

`server/.env`:

```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/sketch_and_guess
```

Set `MONGODB_URI` to your MongoDB Atlas connection string for cloud persistence. Never commit `.env`.

## Production build

```bash
npm run build
npm start
```

The Express server serves `client/dist` when the frontend has been built. Set `CLIENT_ORIGIN` to your deployed frontend origin if hosting separately.

## Project structure

```text
sketch-and-guess/
├── client/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── components/   # Canvas, chat, lobby, scoreboard, controls
│       ├── App.jsx
│       ├── main.jsx
│       └── styles.css
├── server/
│   ├── models/           # MongoDB game history model
│   ├── src/
│   │   ├── game.js       # Authoritative game state + scoring
│   │   └── index.js      # Express + Socket.IO event handlers
│   ├── .env.example
│   └── package.json
└── README.md
```

## Socket events

Client → server: `room:create`, `room:join`, `room:start`, `word:choose`, `draw:stroke`, `draw:undo`, `draw:clear`, `chat:send`, `room:leave`.

Server → client: `room:state`, `room:error`, `round:started`, `round:tick`, `round:ended`, `chat:message`, `game:ended`, `draw:stroke`, `draw:undo`, `draw:clear`.

The server is authoritative: it validates room membership, drawer permissions, word choices, timer expiry and guesses. Secret words are sent only to the drawer and privately to players after they guess correctly.

## Notes for a college demo
- Use two or more browser tabs and separate display names to demonstrate multiplayer.
- For a real deployment, add authentication, rate limiting, profanity filtering, HTTPS, persistent room storage, and a managed Redis Socket.IO adapter for horizontal scaling.
- The current implementation is a complete playable MVP. Rooms are held in server memory; completed game summaries are saved to MongoDB when available.
