# Krikbuzz Live

A real-time cricket match centre featuring an always-live simulated match (`demo`), native WebSocket streaming with reconnection replay, over-run predictions with an automatic leaderboard, AI-moderated fan chat, async ball-by-ball AI commentary, and a grounded **Ask the Match** assistant.

## Features

- **Always-Live Match Simulator (`demo`)**: Generates a delivery every 3 seconds indefinitely with strictly increasing integer sequence numbers (`seq`) persisted across innings, match cycles, and server restarts. Full cricket scoring (dot balls, 1–6, wickets, wides, no-balls, cricket over notation, strike rotation, bowler rotation, CRR, batter/bowler statistics).
- **Native WebSocket Hub (`/ws`)**: Low-latency broadcast with heartbeat cleanup, room partitioning, duplicate prevention, and lossless replay on reconnect (`?matchId=demo&since=<seq>`).
- **Authentication & Authorization**: JWT + bcrypt auth with server-enforced `fan` and `admin` roles. New signups always receive `fan`; admins are seeded securely via environment variables.
- **Over Predictions & Leaderboard**: Fans predict upcoming over buckets (`0-5`, `6-10`, `11+`) before the over starts. DB-level uniqueness, instant locking when an over begins, atomic scoring (10 pts exact / 3 pts adjacent / 0 pts otherwise), and real-time leaderboard updates.
- **Real-Time Fan Chat**: Persistent approved messages, 5 messages / 10 seconds per-user sliding rate limit (`429`), Gemini AI moderation with safe local fallback (`422`), and XSS-safe rendering.
- **Async AI Commentary**: Background job queue (`AICommentaryJob`) generating Gemini commentary without blocking live scoring or WebSocket delivery, with retries and deterministic fallback commentary.
- **Grounded Ask the Match**: Statistics are calculated exclusively by backend code from MongoDB records and supplied as verified JSON facts to Gemini, with prompt-injection guardrails.
- **Admin Dashboard**: Protected overview of simulator status, connected sockets, users, predictions, chat moderation logs, and manual delivery simulation.
- **Optional Horizontal Scaling**: Redis pub/sub bridge (`REDIS_URL`) plus MongoDB simulator lease prevents duplicate simulation across multiple backend instances.

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Lucide React, Native WebSocket
- **Backend**: Node.js, Express, `ws`, MongoDB, Mongoose, JWT, bcrypt, Helmet, CORS, Google Gemini REST API
- **Testing**: Jest, Supertest, `mongodb-memory-server`, custom 50-client WebSocket load test
- **Deployment**: Vercel (frontend), Render (backend), MongoDB Atlas (database)

## Architecture

```mermaid
flowchart LR
  Client["React + Vite Frontend"] -->|REST / JWT| API["Express API Server"]
  Client <-->|"Native WS /ws?matchId=demo&since=seq"| WSHub["WebSocket Hub"]
  Sim["Match Simulator (3s tick + lease)"] -->|Persist ball & stats| DB[("MongoDB")]
  Sim -->|Immediate broadcast| WSHub
  Sim -->|Enqueue job| Queue["AI Commentary Queue"]
  Queue -->|Async generate / fallback| Gemini["Google Gemini API"]
  Queue -->|Save & broadcast update| DB
  Queue --> WSHub
  API --> DB
  API -->|Moderation / Ask Match| Gemini
  WSHub -.->|Optional Redis Pub/Sub| Redis[("Redis")]
```

## Project Structure

```text
krikbuzz-live/
├── backend/
│   ├── src/
│   │   ├── config/          # env, MongoDB connection, fictional teams
│   │   ├── models/          # 10 Mongoose schemas & indexes
│   │   ├── middleware/      # JWT/RBAC auth, rate limiting, error handler
│   │   ├── controllers/     # auth, matches, admin handlers
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # auth, predictions, Gemini AI, match facts, Redis
│   │   ├── websocket/       # Native ws hub with replay buffer
│   │   ├── simulator/       # Always-live cricket match simulator
│   │   ├── jobs/            # Async AI commentary queue
│   │   ├── utils/           # Cricket notation, validation helpers
│   │   └── app.js
│   ├── tests/               # Unit, REST API, and WebSocket integration tests
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/      # BrandLogo, Navbar, Scoreboard, Commentary, Scorecard, Chat, Ask AI
│   │   ├── pages/           # Match Centre, Predictions, Leaderboard, Admin, Profile, Login, Signup
│   │   ├── context/         # AuthContext, MatchContext (WS reconnect + replay)
│   │   ├── services/        # API & WebSocket URL builder
│   │   └── utils/           # Badge styles & formatters
│   └── vercel.json
├── scripts/
│   ├── dev.js               # Concurrent backend + frontend dev runner
│   └── load-test-ws.js      # 50 concurrent WebSocket client benchmark
├── render.yaml              # Render backend deployment blueprint
├── .env.example
└── package.json
```

## Installation & Local Development

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure environment variables

Copy `.env.example` to `.env` (at the repository root or `backend/.env`) and set your values:

- `MONGODB_URI` (MongoDB Atlas or local MongoDB URI)
- `JWT_SECRET` (random secret, 32+ characters)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` (for seeding the admin account)
- `GEMINI_API_KEY` (optional in local dev; deterministic fallbacks activate when unset)
- `CORS_ORIGIN` (`http://localhost:5173` locally)

For the frontend (`frontend/.env`):

- `VITE_API_URL=http://localhost:5000`
- `VITE_WS_URL=ws://localhost:5000/ws`

### 3. Run the application

```bash
# Both backend & frontend together
npm run dev

# Or separately
npm run dev:backend
npm run dev:frontend
```

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | Registers a `fan` user; returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticates user; returns `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | Current user profile & recent predictions |
| `GET` | `/api/matches` | Public | Lists available matches including `demo` |
| `GET` | `/api/matches/:id` | Public | Full match detail, scorecard, recent balls |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Deliveries strictly after `seq` in ascending order |
| `GET` | `/api/matches/:id/predictions` | Optional | Upcoming over lock states (+ user predictions if authed) |
| `POST` | `/api/matches/:id/predictions` | Bearer | Submit `{ innings, over, bucket }` |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked prediction leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Recent approved fan chat messages |
| `POST` | `/api/matches/:id/chat` | Bearer | Submit `{ text }` (5/10s rate limit, moderated) |
| `POST` | `/api/matches/:id/ask` | Public | Ask `{ question }` grounded in verified DB facts |
| `POST` | `/api/matches/:id/simulate` | Admin | Trigger a single immediate delivery |
| `GET` | `/api/admin/overview` | Admin | Match, simulator, WS, AI queue & moderation telemetry |
| `GET` | `/api/admin/users` | Admin | Registered users (without password hashes) |
| `GET` | `/api/admin/predictions` | Admin | Recent predictions across users |
| `GET` | `/api/admin/chat` | Admin | Approved & rejected chat moderation logs |

## WebSocket Protocol

Connect to:

```text
ws://<host>/ws?matchId=demo&since=<lastSeq>
```

Use `wss://` in production.

- Every delivery event includes `{ "type": "ball", "seq": <int>, ...delivery, "match": <snapshot> }`.
- On reconnect with `since=<seq>`, the server buffers concurrent live balls while replaying missed deliveries from MongoDB in ascending order, deduplicates overlapping `seq` numbers, emits `{ "type": "replay_complete", "latestSeq": <int> }`, and transitions smoothly to live mode.
- Additional event types: `commentary`, `chat`, `leaderboard`, `prediction_scored`, `match_state`, `innings_highlights`.
- Heartbeat pings run every 25 seconds to clean up dead sockets.

## Database Collections & Indexes

- `User`: unique `email`, leaderboard index `{ totalPoints: -1, correctPredictions: -1, totalPredictions: 1 }`
- `Match`: unique `matchId`, live status, sequence counter, simulator lease fields
- `MatchCycle`: unique `{ matchId, cycle }`
- `Innings`: unique `{ matchId, cycle, inningsNumber }`
- `PlayerStatistics`: unique `{ matchId, cycle, inningsNumber, playerName }`, top scorer/bowler indexes
- `Ball`: unique `{ matchId, seq }`, `{ matchId, cycle, innings, over }`
- `Commentary`: unique `{ matchId, seq }`
- `AICommentaryJob`: unique `{ matchId, seq }`, `{ status, nextRunAt }`
- `Prediction`: unique `{ matchId, cycle, innings, over, userId }` (prevents duplicate picks)
- `ChatMessage`: `{ matchId, moderationStatus, createdAt: -1 }`

## Prediction Algorithm

Buckets: `0-5`, `6-10`, `11+`

- Exact bucket match: **10 points**
- Adjacent bucket (`0-5` vs `6-10` or `6-10` vs `11+`): **3 points**
- Non-adjacent bucket (`0-5` vs `11+`): **0 points**

Atomic status transition (`pending` → `scored`) ensures every prediction is scored exactly once.

## AI Grounding Strategy

- **Commentary**: Uses strictly the persisted `Ball` JSON facts. Never delays score updates or WS broadcasts.
- **Chat Moderation**: Fast deterministic safety filter runs first, followed by Gemini JSON classification when `GEMINI_API_KEY` is set. Fails safely on API errors.
- **Ask the Match**: Backend aggregates exact facts from MongoDB (`score`, `wickets`, `overs`, `CRR`, `topScorer`, `topBowler`, `lastOver`, `lastFiveDeliveries`). Prompt-injection attempts are blocked before reaching Gemini.

## Testing

```bash
# Run unit, REST API, and WebSocket integration tests
npm test

# Run 50-client WebSocket load test (isolated in-memory server)
node scripts/load-test-ws.js --embedded

# Or against a running backend server
WS_URL=ws://localhost:5000/ws npm run load-test
```

## Deployment

### MongoDB Atlas
1. Create a cluster and database user in MongoDB Atlas.
2. Allow network access from Render outbound IPs (`0.0.0.0/0` for starter tiers).
3. Copy the SRV connection string into `MONGODB_URI`.

### Backend (Render)
1. Connect the repository to Render using `render.yaml` (or create a Web Service with Root Directory `backend`, Build `npm install`, Start `npm start`).
2. Set `MONGODB_URI`, `CORS_ORIGIN` (your Vercel URL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `GEMINI_API_KEY` in Render environment settings.
3. Verify `GET https://<your-backend>.onrender.com/api/health` returns `{ "status": "ok" }`.

### Frontend (Vercel)
1. Import the repository into Vercel with Root Directory `frontend` (Vite preset).
2. `frontend/vercel.json` handles SPA rewrites.
3. Set `VITE_API_URL=https://<your-backend>.onrender.com` and `VITE_WS_URL=wss://<your-backend>.onrender.com/ws`.
4. Redeploy and confirm live WebSocket badge shows **Live**.

## Known Limitations

- The built-in chat rate limiter stores sliding timestamps in process memory; for multi-instance production deployments, replace it with a Redis-backed limiter using `REDIS_URL`.
- Free-tier Render services spin down after inactivity; an always-on instance is recommended to keep the 3-second simulator continuously running.
