# Krikbuzz Live

A mobile-first, multi-user cricket match demo. The React/Vite frontend reads match snapshots, persisted events, predictions, leaderboard rows, chat and Ask the Match responses from the Node/Express/Socket.IO backend. The backend is the authority for the shared `demo` match and persists state in MongoDB.

> **Release status:** Local frontend/backend builds pass and the server test suite passes (10/10). This repository has not been deployed. MongoDB-backed multi-user acceptance, real load testing, and public end-to-end operation have not been demonstrated. Do not treat this as production-ready until the checklist below is completed.

## Features in the codebase

- JWT registration, login and profile endpoints; bcrypt password hashing.
- Shared demo match simulator and sequenced persisted match events.
- Socket.IO match snapshots, event broadcasts, chat and sequence-based catch-up.
- Persisted predictions and leaderboard aggregation.
- Persisted fan chat with asynchronous moderation; only approved messages are broadcast.
- Ask the Match API that grounds responses in saved match context and returns an unavailable response when an AI provider is not configured.
- Responsive React interface for match centre, commentary, scorecard, predictions, leaderboard, fan chat and Ask the Match.

Feature presence in code is not equivalent to live acceptance; see **Testing evidence and limitations**.

## Technology and architecture

- **Frontend:** React 18, TypeScript, Vite, React Router, Bootstrap styling, Lucide icons, Socket.IO client.
- **Backend:** Node.js, TypeScript, Express, Socket.IO, Mongoose, JWT, bcryptjs, Zod, Helmet, express-rate-limit, Pino.
- **Data:** MongoDB. The simulator uses MongoDB transactions; use an Atlas replica set or another transaction-capable MongoDB deployment.
- **Authority flow:** Backend simulator updates and persists match/event state; backend publishes sequenced events; clients consume events and request persisted catch-up after reconnect. AI enrichment is optional and should not be required for score progression.

## Folder structure

```text
src/                 React/Vite application and API/socket client
server/src/           Express API, Mongo models, realtime socket and simulator
server/test/          Vitest simulator, API-contract and AI tests
server/.env.example   Backend environment variable template
README.md             Project setup, operations and QA status
server/README.md      Backend endpoints and Socket.IO event contract
```

The root and `server/` each have their own package manifest and lockfile intentionally: install frontend dependencies at the root and backend dependencies in `server/`.

## Local development

Requirements: Node.js 20+, npm, and a MongoDB replica-set URI for a working backend. From the repository root:

```sh
npm install
npm run dev
```

In a second terminal:

```sh
cd server
npm install
cp .env.example .env
# Edit .env: set MONGODB_URI and a unique JWT_SECRET (at least 32 characters)
npm run dev
```

The backend listens on port **4000** by default; the frontend uses Vite’s chosen development port (commonly 5173). In the frontend environment, set `VITE_API_URL` to the backend API base URL ending in `/api` (for example `http://localhost:4000/api`) and optionally `VITE_SOCKET_URL` to the backend origin (for example `http://localhost:4000`). `CLIENT_ORIGIN` on the backend must allow the frontend origin.

## Environment variables

Backend settings are listed in [`server/.env.example`](server/.env.example):

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime mode; use `production` on the hosted backend. |
| `PORT` | HTTP and Socket.IO listener port; hosting platform must route traffic to it. |
| `MONGODB_URI` | MongoDB connection string. Use Atlas or another transaction-capable replica set. |
| `JWT_SECRET` | Private signing secret; generate a unique high-entropy value (32+ characters). Never expose to frontend. |
| `CLIENT_ORIGIN` | Exact public frontend origin allowed by CORS and Socket.IO. |
| `SIMULATOR_ENABLED` | Enables the backend-owned demo simulator. Run exactly one simulator process unless distributed coordination is implemented. |
| `SIMULATOR_INTERVAL_MS` | Simulator tick interval. |
| `AI_API_URL`, `AI_API_KEY` | Optional server-only AI provider endpoint and credential. Never expose the key to Vite/client code. |

Frontend variables are `VITE_API_URL` and `VITE_SOCKET_URL`. Vite-prefixed variables are public in the browser bundle: never put secrets there. The repository has no production `.env` values committed. The root `.gitignore` excludes `.env` and `.env.*` files throughout the project (while allowing `.env.example`); create platform environment settings separately for each deployment.

## API and realtime contract

The backend route inventory and socket event payload expectations are documented in [`server/README.md`](server/README.md). The API base path is `/api`. Main areas include health, auth, matches/events, predictions, leaderboard, chat and AI ask. Socket.IO handles match join/recovery, snapshots, sequenced events/score updates, and moderated chat. Treat the backend README plus router schemas as the source of truth if this overview differs.

## Testing and QA

Run frontend checks from the root:

```sh
npm run lint
npm run build
```

Run backend checks from `server/`:

```sh
npm test
npm run build
```

### Evidence currently available

- Final frontend ESLint: **0 errors**, one Fast Refresh warning in `src/services/AppServices.tsx`.
- Final frontend TypeScript/Vite production build: **passed** (2,299 modules transformed).
- Final backend Vitest: **10 passed, 0 failed, 0 skipped** across 3 files (AI adapter, simulator and API contract tests).
- Final backend TypeScript build: **passed**.
- Client Socket.IO join/recovery acknowledgements now use 5-second timeouts and retry after 1 second when the callback times out or returns an unsuccessful response. The ordered/deduplicating sequence helper passed a direct runtime check; no frontend unit-test framework is configured.
- The local preview reports ready at `http://localhost:4031`.
- Runtime error `ReferenceError: leaderboard is not defined`: fixed by using the page’s locally fetched rows; stale scorecard branches were also repaired. Fake fixed online counts were removed.
- No duplicate-content files were found in the earlier scan of 48 project files. No files were deleted.

### Not demonstrated / limitations

- No configured production MongoDB/Atlas connection was available for live registration, login, persistence, predictions, chat, leaderboard or Ask-the-Match integration testing.
- No two-browser Socket.IO test, disconnect/reconnect event-loss test, simulator-with-zero-clients test, AI-provider outage integration test, or concurrency test has been run. The client ACK retry improvement has only been verified by build and helper-level checks; behavior through real internet loss remains pending manual testing.
- Step-by-step browser testing instructions for all requested flows are in [`MANUAL_TESTING.md`](MANUAL_TESTING.md).
- No load-testing tool has been run. Therefore there are no measured API latency, socket stability, broadcast latency, database latency, or concurrent-client capacity figures; no capacity claims are made.
- Security review is source/config inspection, not a penetration test. Review production secret management, CORS allowlist, rate-limit proxy/IP behavior, auth/session policy, input schemas, and chat moderation under the real host.
- Scorecard details not present in the current persisted schema are explicitly unavailable in the UI.
- Deployment and public end-to-end acceptance are pending.

## Deployment guide (not performed)

### Frontend — Vercel

1. Import the repository into Vercel and set the project root to the repository root.
2. Add `VITE_API_URL=https://<backend-host>/api` and `VITE_SOCKET_URL=https://<backend-host>` as build environment variables.
3. Build command: `npm run build`; output directory: `dist`.
4. The repository includes `vercel.json` with an SPA rewrite so direct routes such as `/leaderboard` and `/predictions` resolve to `/index.html`.
5. Deploy only after the backend URL is public and CORS allows the exact Vercel origin.

Vercel is only the static frontend host here. It must **not** run the persistent simulator or Socket.IO backend.

### Backend — persistent Node host

1. Deploy `server/` as a long-running Node service with WebSocket upgrade support (e.g. a persistent container/VM or a platform explicitly supporting WebSockets and long-lived processes). Set install/build/start to `npm ci`, `npm run build`, and `npm start` within `server/`.
2. Configure backend variables from `server/.env.example` in the host’s secret/environment settings: production `NODE_ENV`, assigned `PORT`, Atlas `MONGODB_URI`, unique `JWT_SECRET`, exact `CLIENT_ORIGIN`, simulator settings, and optional AI settings.
3. Use a MongoDB Atlas replica set with network access restricted to the backend host. Do not ship database credentials to the frontend.
4. Ensure **one active simulator owner**. A single backend replica is the safe current demonstration configuration. Multiple replicas are unsafe unless a distributed lease/leader-election guard and Socket.IO adapter are added and tested; this codebase does not currently prove either safeguard.
5. Verify health endpoint behavior, API routes, Socket.IO upgrade, event persistence/recovery and clean restart against the hosted database before inviting users.
6. If the host terminates inactive services, confirm it does not suspend the simulator or break persistent sockets.

### MongoDB Atlas

Create a database user with least privilege, use TLS, restrict network access, and store the connection string only as backend `MONGODB_URI`. Confirm replica-set transaction support. Use a separate disposable database for tests; never point destructive test workflows at production data.

## Production-readiness gate

**Current assessment: not production-ready / deployment not performed.** Local compilation, backend contract/unit tests, and source-level checks are useful evidence, but do not establish a working MongoDB deployment, multi-user reliability, WebSocket reconnect behavior under real network failures, capacity, or penetration-test status. Complete the manual guide and hosted-service checks before inviting public users.

Before calling the app ready for a public demo, complete and capture evidence for: two independent registered browser users; one shared persisted match; score/event sequence correctness; refresh and disconnect catch-up; duplicate prevention; predictions and settled leaderboard; approved chat across users; AI enabled and disabled paths; rate limit/auth/CORS checks; representative load measurements; health/readiness semantics; and a deployed frontend + persistent backend + Atlas end-to-end run. Record the actual results and environment—do not substitute estimates.
