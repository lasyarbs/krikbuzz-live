# Krikbuzz Live backend

Node.js, Express, TypeScript, Mongoose and Socket.IO backend. It preserves the existing Vite frontend and provides a MongoDB-backed `demo` match, API routes, and a single server-owned simulator.

## Run locally

1. Install Node.js 20+ and MongoDB (or provision a MongoDB Atlas cluster).
2. From `server/`, run `npm install`.
3. Copy `.env.example` to `.env`; set `MONGODB_URI` and a unique `JWT_SECRET` of at least 32 characters. Keep `.env` private.
4. Run `npm run dev`. API and Socket.IO listen on `http://localhost:4000`.
5. Verify with `GET /api/health`; the idempotently seeded match is `GET /api/matches/demo`.

`npm run build` compiles TypeScript to `dist/`; `npm start` starts the compiled server. `npm test` runs the test suite.

## REST API

All successful/error responses are JSON. Auth endpoints issue a seven-day JWT. Send it as `Authorization: Bearer <token>` on protected routes.

| Method | Path                                        | Auth | Purpose                                                           |
| ------ | ------------------------------------------- | ---: | ----------------------------------------------------------------- |
| GET    | `/api/health`                               |   No | Process health (database readiness is established before listen)  |
| POST   | `/api/auth/register`                        |   No | `{ name, email, password }`, password minimum 10 chars            |
| POST   | `/api/auth/login`                           |   No | `{ email, password }`                                             |
| GET    | `/api/matches/:id`                          |   No | Match details                                                     |
| GET    | `/api/matches/:id/scoreboard`               |   No | Current innings, score, target and last event sequence            |
| GET    | `/api/matches/:id/balls?after=0&limit=100`  |   No | Ordered ball/event recovery; limit 1–500                          |
| GET    | `/api/matches/:id/events?after=0&limit=250` |   No | Ordered event recovery including inning transitions               |
| GET    | `/api/predictions/:matchId`                 |   No | Match prediction list                                             |
| GET    | `/api/predictions`                          |  Yes | Current user predictions                                          |
| POST   | `/api/predictions`                          |  Yes | `{ matchId, type: 'winner'                                        | 'total-runs', outcome }` |
| GET    | `/api/leaderboard`                          |   No | Top 100 users by points and correct predictions                   |
| GET    | `/api/chat/:matchId`                        |   No | Recent approved chat messages                                     |
| POST   | `/api/chat`                                 |  Yes | `{ matchId, message }`                                            |
| POST   | `/api/ask`                                  |   No | `{ matchId, question }`; returns 503 if provider config is absent |

Validation errors return `400`; missing resources `404`; invalid login/token `401`; duplicate account `409`; unavailable/unconfigured AI `503` or provider failures `502`. API requests are rate limited.

## Socket.IO protocol

Connect to the same origin/port over Socket.IO. Optional authenticated clients pass `auth: { token }`. Match viewing and recovery are public; chat writes require a valid JWT.

- Emit `match:join` with `{ matchId: 'demo', lastSequence: 0 }`; acknowledgement is `{ ok, match, events, lastSequence }`.
- Emit `match:recover` with `{ matchId, after, limit? }`; acknowledgement returns ordered event page, `lastSequence`, `latestSequence`, and `hasMore`.
- Receive `match:ball` for persisted ball events and `match:event` for persisted non-ball transitions. Both have monotonically increasing `sequence` values.
- Receive `match:score` after corresponding persisted events.
- Authenticated client emits `chat:send` with `{ matchId, message }`; the server uses the user identity from its JWT, persists first, then emits `chat:message` to the room.

Reconnect recipe: retain last processed sequence; reconnect and join with that sequence; process ack events in ascending sequence (ignore any `sequence <= lastProcessed` defensively), then continue live events. If `hasMore`, request further pages using the last returned sequence. The server joins the room before its catch-up read to reduce the join/read race; `connectionStateRecovery` also retains short transient socket state. Mongo is the durable recovery source.

## Simulator and persistence

Only one timer is constructed per backend process, not per socket. It ticks every `SIMULATOR_INTERVAL_MS` (default 2500). Simulator outcomes accept an injectable random source for deterministic tests. Each event and its match score/sequence update are committed in a Mongo transaction before socket broadcast. MongoDB transactions require a replica set (Atlas clusters support this; local standalone MongoDB needs replica-set configuration). If a transaction is unavailable, events are not broadcast and errors are logged.

A single-process simulator is not safe to run on multiple backend replicas. For horizontal hosting, use a distributed lease/election mechanism and Socket.IO Redis adapter/pub-sub, or run exactly one simulation worker. This deployment has no Redis adapter or distributed lease; configure the host for a single active simulator/backend instance for a demo. Store MongoDB credentials in hosting secrets, use TLS/allowlisted network access, and never deploy development `.env` values. AI integration is an optional OpenAI-compatible URL/key; no provider is called unless configured.

## Production deployment checklist

- Deploy this backend as a long-running Node process on a host that supports persistent WebSocket connections and process health monitoring. Do not deploy the simulator or Socket.IO process as a Vercel serverless function.
- Build/start from `server/`: `npm ci`, `npm run build`, `npm start`. Configure the platform-assigned `PORT` and forward HTTP plus WebSocket upgrades to the same service.
- Set `NODE_ENV=production`, `MONGODB_URI` (Atlas replica set), a unique 32+ character `JWT_SECRET`, exact `CLIENT_ORIGIN`, and simulator settings in the platform’s secret manager. Set `AI_API_URL`/`AI_API_KEY` only when a compatible provider is configured.
- Keep one backend replica while `SIMULATOR_ENABLED=true`. More than one process can run duplicate demo simulators; this code does not implement a distributed lock or Socket.IO cluster adapter.
- Deploy the frontend separately as static Vite output. Set public `VITE_API_URL=https://<backend>/api` and `VITE_SOCKET_URL=https://<backend>` at frontend build time. Allow only its exact origin through backend CORS.
- Confirm `/api/health`, `/api/matches/demo`, WebSocket connect/join/recovery, database writes, and graceful shutdown against the deployed environment before public use.

## Phase 4 verification status

**Executed locally:** backend Vitest suite passed 10/10 (3 test files); backend TypeScript build passed; frontend ESLint had 0 errors and one `react-refresh/only-export-components` warning; frontend TypeScript/Vite build passed. The managed local frontend preview reported ready, and the SPA `/leaderboard` path returned HTTP 200. These checks caught and verified the repair for a frontend `leaderboard` undefined-variable runtime issue and invalid leftover scorecard JSX.

**Not executed / not evidence:** live MongoDB/Atlas end-to-end auth and persistence, simultaneous browser sessions, socket reconnection and missed-event replay, real concurrent-client or load tests, measured latency/throughput, production security assessment, AI provider failure under live scoring, deployment, and public acceptance. No performance figures or deployment links are available. `/api/health` is a liveness/process endpoint, not a database readiness check; database connection and match seeding happen before the server starts listening. The test suite includes unit and API-contract coverage, not a demonstrated public production environment.

Before accepting a public demo, provide disposable Atlas credentials and a persistent host, exercise two independent users and reconnect/replay paths, run a disclosed load profile with a suitable tool (for example autocannon for HTTP plus a Socket.IO client harness for persistent connections), capture response-time percentiles and errors, inspect CORS/auth/rate-limit behavior through the actual proxy, and record the deployed frontend/backend URLs. Do not present projected concurrency as measured capacity.
