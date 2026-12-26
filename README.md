# Krikbuzz Live

**A Real-Time Cricket Platform**

Krikbuzz Live is a full-stack cricket application built to deliver an interactive live-match experience through real-time score updates, ball-by-ball commentary, match predictions, leaderboards, and fan engagement.

The platform combines a React-based frontend with a TypeScript backend, MongoDB persistence, and WebSocket communication to provide synchronized match experiences.

<p align="center">
  <img src="https://img.shields.io/badge/React-Frontend-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/TypeScript-Application-blue?style=flat-square&logo=typescript" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/WebSocket-Realtime-black?style=flat-square" />
  <img src="https://img.shields.io/badge/Status-In%20Development-orange?style=flat-square" />
</p>

---

## Overview

Krikbuzz Live is designed around a real-time, event-driven match experience. Instead of relying exclusively on periodic score refreshes, the application uses persistent match events and WebSocket communication to synchronize updates across connected clients.

The system focuses on reliable match-state management, ordered delivery events, real-time communication, and interactive cricket features.

## Core Capabilities

| Module | Description |
|---|---|
| Live Match Centre | Live scores, wickets, overs, targets and match status |
| Ball-by-Ball Tracking | Sequential delivery events and match progression |
| Live Commentary | Real-time commentary and historical event replay |
| Match Predictions | Interactive predictions and prediction summaries |
| Leaderboard | Competitive rankings and user performance |
| Fan Chat | Real-time messaging with content moderation |
| Ask Krikbuzz | Cricket-focused question-and-answer functionality |
| Authentication | User registration, login and role-based authorization |

## Architecture

The application follows a client-server architecture with REST APIs for application operations and WebSockets for real-time updates.

```text
                 ┌──────────────────────┐
                 │    React Frontend    │
                 │     TypeScript       │
                 └──────────┬───────────┘
                            │
                 ┌──────────┴───────────┐
                 │                      │
            REST APIs              WebSockets
                 │                      │
                 └──────────┬───────────┘
                            │
                 ┌──────────▼───────────┐
                 │   Node.js Backend   │
                 │      Express        │
                 │    TypeScript       │
                 └──────────┬───────────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
         ┌────▼────┐  ┌─────▼────┐  ┌─────▼─────┐
         │ MongoDB │  │  Match   │  │ External  │
         │         │  │  Events  │  │ Services  │
         └─────────┘  └──────────┘  └───────────┘
```

### Engineering Highlights

- Sequential match-event processing.
- Persistent delivery history.
- WebSocket-based live event distribution.
- Reconnection and event replay support.
- Server-side request validation.
- Role-based access control.
- Automated backend contract testing.
- Frontend and backend separation.

## Technology Stack

**Frontend**
- React
- TypeScript
- Vite

**Backend**
- Node.js
- Express
- TypeScript

**Database and Communication**
- MongoDB
- Mongoose
- WebSockets

**Security and Integration**
- JWT authentication
- Server-side validation
- Google Gemini API integration

**Development and Testing**
- Git
- GitHub
- Automated testing
- npm

## Project Structure

```text
krikbuzz-live/
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/
│   ├── src/
│   ├── test/
│   └── package.json
│
├── README.md
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB instance
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/lasyarbs/krikbuzz-live.git

cd krikbuzz-live
```

### Backend

```bash
cd server
npm install
```

Configure the required environment variables in a `.env` file, following the backend's environment configuration.

Start the development server:

```bash
npm run dev
```

### Frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local development URL provided by Vite.

## API and Real-Time Communication

The backend exposes REST endpoints and WebSocket connections for application functionality.

| Interface | Purpose |
|---|---|
| `/api/health` | Backend health check |
| Authentication APIs | Registration and login |
| Match APIs | Match information and delivery history |
| Prediction APIs | Prediction operations |
| Leaderboard APIs | User rankings |
| Chat APIs | Messaging operations |
| `/ws` | Real-time match communication |

WebSocket connections support match-specific subscriptions and event synchronization.

## Testing

The project includes automated tests covering backend contracts, application behavior, real-time communication, and frontend functionality.

Run backend tests:

```bash
cd server
npm test
```

Run frontend tests:

```bash
cd frontend
npm test
```

Additional type-checking and build scripts are available in the respective package configurations.

## Development Status

**Current stage: Active Development**

The core backend architecture, authentication foundation, match-event processing, real-time infrastructure, prediction functionality, commentary, chat moderation integration, and frontend integration have been developed.

Current priorities include:

- End-to-end verification.
- Match-state and scorecard validation.
- Frontend integration improvements.
- Deployment and production configuration.
- Performance and reliability improvements.

## Project Direction

Krikbuzz Live is being developed with an emphasis on:

- Reliable real-time match synchronization.
- Accurate ball-by-ball score progression.
- Maintainable backend architecture.
- Responsive user experience.
- Interactive cricket community features.

---

**Krikbuzz Live**

*Built to bring every ball closer to the fans.*
