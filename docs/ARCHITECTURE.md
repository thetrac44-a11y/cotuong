# Xiangqi Social — System Architecture (`ARCHITECTURE.md`)

> **Purpose:** This document explains how all parts of **Xiangqi Social** fit together, how data flows between the browser, backend server, database, and WebRTC voice layer, and where each piece of code belongs. It follows the stack in [AGENTS.md](../AGENTS.md) and the decisions in [DECISIONS.md](./DECISIONS.md).

---

## 1. Architecture Overview (Beginner-Friendly Summary)

Think of Xiangqi Social as **four independent building blocks** that work together cleanly without getting tangled up:

1. **Pure Xiangqi Game Engine (`packages/xiangqi-engine`):** Knows *only* Chinese chess rules (how pieces move, check, checkmate, stalemate, facing generals, repetition). It knows nothing about React, browsers, Express, Socket.IO, or PostgreSQL.
2. **Backend Server (`server` — Node.js + Express + Socket.IO + Prisma):** The **official referee**. It handles accounts, creates rooms, matches players, runs the game clocks, checks every move using `xiangqi-engine`, saves results to PostgreSQL, and calculates Elo.
3. **Frontend Web App (`client` — React + TypeScript + Vite + Tailwind):** The **visual table**. It renders the Vietnamese UI and responsive 9×10 chessboard, highlights legal move hints locally for responsiveness, sends your move requests to the server, and renders whatever official state the server sends back.
4. **Voice Module (`features/voice` + `modules/voice` — WebRTC + STUN/TURN):** A **separate walkie-talkie channel**. Socket.IO only helps the two browsers exchange tiny connection setup messages ("signaling"). Actual audio travels directly between browsers (or through a TURN relay) so voice issues can **never** freeze or end a chess match.

---

## 2. Technology Stack

Aligned strictly with [AGENTS.md](../AGENTS.md) §3:

| Layer | Technology | Role |
|---|---|---|
| Frontend UI | React + TypeScript + Vite | Fast responsive SPA with strict type safety |
| Styling | Tailwind CSS | Consistent spacing, colors, mobile-first layouts |
| Routing | React Router | Page navigation (Home, Auth, Lobby, Game Room, Profile) |
| Backend Runtime | Node.js + Express | REST APIs (Auth, Profile, History, ICE config, Health) |
| Realtime Transport | Socket.IO | Bidirectional low-latency room, move, clock & signaling events |
| Voice Audio | WebRTC + STUN/TURN | Encrypted peer-to-peer live voice chat |
| Database | PostgreSQL | Durable relational storage for users, games, moves, Elo |
| ORM | Prisma | Type-safe database queries, migrations, and atomic transactions |
| Game Engine & Contracts | TypeScript (`npm workspaces`) | Shared rules & strict event types between client and server |

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client App (React + TypeScript + Vite + Tailwind)"]
        Pages["Pages & Navigation (Vietnamese UI)"]
        Board["Chessboard UI (Legal Move Hints Only)"]
        VoiceClient["Voice Module (WebRTC Hook + ErrorBoundary)"]
    end

    subgraph Backend["Backend Server (Node.js + Express + Socket.IO)"]
        RestAPI["REST API (Auth, Profile, History, Voice ICE)"]
        SocketGW["Socket.IO Gateway (JWT Auth + Room Guard)"]
        RoomSvc["Room & Matchmaking Services"]
        GameMgr["Authoritative Game Manager & Clocks"]
        Engine["packages/xiangqi-engine (Pure Rules)"]
        RankingSvc["Elo Ranking Service"]
        VoiceRelay["Voice Signaling Relay (Isolated)"]
    end

    DB[("PostgreSQL via Prisma")]
    TurnServer["STUN / TURN Server"]

    Pages <-->|"HTTPS JSON (Bearer JWT + HttpOnly Refresh Cookie)"| RestAPI
    Pages <-->|"WSS Socket.IO Events"| SocketGW
    Board -.->|"Read-only move hints"| Pages
    SocketGW --> RoomSvc
    SocketGW --> GameMgr
    SocketGW --> VoiceRelay
    GameMgr --> Engine
    GameMgr --> RankingSvc
    RestAPI --> DB
    RoomSvc --> DB
    GameMgr --> DB
    RankingSvc --> DB
    VoiceClient <-->|"Signaling Messages Only"| VoiceRelay
    VoiceClient <-->|"Encrypted Peer Audio (WebRTC)"| TurnServer
```

---

## 4. Strict Module Boundaries & Dependency Rules

To keep the codebase clean and prevent accidental coupling ([AGENTS.md](../AGENTS.md) §2 & §6), modules follow strict one-way import rules:

```mermaid
flowchart LR
    Engine["packages/xiangqi-engine"]
    Shared["packages/shared"]
    ClientGame["client/features/game"]
    ClientVoice["client/features/voice"]
    ServerGame["server/modules/game"]
    ServerVoice["server/modules/voice"]

    ClientGame --> Engine
    ClientGame --> Shared
    ServerGame --> Engine
    ServerGame --> Shared
    ClientVoice --> Shared
    ServerVoice --> Shared
```

**Hard rules enforced in code review:**
- `packages/xiangqi-engine` imports **nothing** from `client`, `server`, React, Express, Socket.IO, or Prisma.
- `packages/shared` contains **only** TypeScript types, error codes, and public constants (zero secrets, zero DB models).
- `client/features/voice` and `server/modules/voice` **never** import `xiangqi-engine` or `game` modules. Voice only needs a `roomId` and room membership verification.
- Frontend components **never** compute official Elo, declare a winner, or mutate match results — they only render server-provided results.

---

## 5. Recommended Project Folder Structure

Using standard **npm workspaces** (no extra monorepo tooling required):

```text
xiangqi-social/
├── package.json                     # Root npm workspaces (packages/*, server, client) & scripts
├── tsconfig.base.json               # Shared strict TypeScript compiler settings
├── docker-compose.yml               # Local PostgreSQL 16 container (127.0.0.1:5432 + healthcheck)
├── .env.example                     # Safe template listing required & optional env vars
├── docs/
│   ├── PRD.md                       # Product Requirements Document (immutable baseline)
│   ├── DECISIONS.md                 # Product & technical decisions (ADRs)
│   ├── ARCHITECTURE.md              # This file
│   ├── ROADMAP.md                   # Small, testable milestones
│   └── TESTING_GAME_ENGINE.md       # Game engine test specifications
│
├── packages/
│   ├── xiangqi-engine/              # Pure Chinese chess rules (0 runtime dependencies)
│   │   ├── package.json             # ESM exports -> ./dist/index.js + ./dist/index.d.ts
│   │   ├── tsconfig.json            # Typecheck config (src + tests)
│   │   ├── tsconfig.build.json      # NodeNext ESM emit config (src -> dist/)
│   │   ├── src/
│   │   │   ├── types.ts             # Piece, Color, Coord, Move, GameState, GameStateSnapshot, Warnings
│   │   │   ├── constants.ts         # 9x10 dimensions, initial board, palace & river helpers
│   │   │   ├── board.ts             # Immutable 9x10 board helpers & General lookup
│   │   │   ├── fen.ts               # Canonical WXF Xiangqi FEN parser & serializer (K,A,E,R,C,H,P; N/B/r aliases)
│   │   │   ├── moves.ts             # Pseudo-legal movement rules for all 7 Xiangqi pieces
│   │   │   ├── attacks.ts           # Directional attack checks, facing generals, checking pieces
│   │   │   ├── repetition.ts        # Exact cycle matcher (AR-1..AR-3) & neutral repetition (D2)
│   │   │   ├── rules.ts             # General safety filter, checkmate, stalemate-loss, 6-level AR-4 priority
│   │   │   ├── notation.ts          # (Planned before M4) Vietnamese move notation formatter (e.g. P2-5)
│   │   │   ├── game.ts              # GameState reducer, dual counters (AR-5), snapshot save/restore, applyMove
│   │   │   └── index.ts             # Public engine entry point
│   │   └── tests/                   # Exhaustive unit tests per piece & special rule
│   │
│   └── shared/                      # Shared types, Zod schemas & contracts (no secrets)
│       ├── package.json             # ESM exports -> ./dist/index.js + ./dist/index.d.ts
│       ├── tsconfig.json            # Typecheck config
│       ├── tsconfig.build.json      # NodeNext ESM emit config (src -> dist/)
│       └── src/
│           ├── error-codes.ts       # AUTH_001..NETWORK_002, USER_001, VALIDATION_001
│           ├── avatar-presets.ts    # Validated 5-preset allowlist & UI mapping metadata
│           ├── socket-events.ts     # Typed ClientToServer & ServerToClient Socket.IO maps
│           ├── api-contracts.ts     # REST request/response DTO interfaces & Zod schemas
│           ├── config-defaults.ts   # Elo K=32, 10m clock, 60s grace defaults
│           └── index.ts             # Public shared entry point
│
├── server/                          # Backend (Node.js + Express + Socket.IO + Prisma)
│   ├── package.json                 # dev (tsx watch), build (tsc), start (node dist/server.js)
│   ├── tsconfig.json                # NodeNext strict typecheck config (src + tests)
│   ├── tsconfig.build.json          # NodeNext ESM emit config (src -> dist/)
│   ├── prisma/
│   │   ├── schema.prisma            # PostgreSQL schema
│   │   └── migrations/              # Includes custom SQL for functional unique indexes & CHECKs
│   ├── src/
│   │   ├── config/
│   │   │   └── env.ts               # Zod startup env validator (fails fast, never logs secrets)
│   │   ├── lib/                     # Prisma client, logger, JWT, password hash, analytics
│   │   ├── middleware/              # HTTP JWT auth, Socket JWT auth, rate limit, error handler
│   │   ├── modules/                 # Feature-organized backend services
│   │   │   ├── auth/                # register, login, refresh, logout
│   │   │   ├── profile/             # GET/PATCH /api/users/me, GET /api/users/:username
│   │   │   ├── rooms/               # private rooms, 6-char codes, ready check, TTL cleanup
│   │   │   ├── matchmaking/         # Ranked/Casual queues & expanding Elo matcher
│   │   │   ├── game/                # ActiveGameManager, atomic moves, clocks, snapshot restore
│   │   │   ├── ranking/             # Pure Elo math & atomic transaction settlement
│   │   │   ├── voice/               # Isolated WebRTC signaling relay + ICE config endpoint
│   │   │   └── history/             # Past matches & move lists
│   │   ├── socket/                  # Socket.IO server setup & room membership guard
│   │   ├── app.ts                   # Express app wiring (incl. GET /api/health)
│   │   └── server.ts                # HTTP + Socket.IO entry point & graceful SIGTERM shutdown
│   └── tests/                       # Unit, DB-constraint, API integration & production smoke tests
│
└── client/                          # Frontend (React + TypeScript + Vite + Tailwind)
    ├── package.json
    ├── public/
    │   └── sounds/                  # Local Xiangqi wooden audio assets
    └── src/
        ├── app/                     # Router, ProtectedRoute, Responsive Layout shell
        ├── components/              # Reusable UI primitives (Avatar, Button, Modal, StateNotice)
        ├── features/                # Feature-organized frontend modules
        │   ├── auth/                # Login, Register, AuthContext
        │   ├── lobby/               # Ranked/Casual Matchmaking & Private Room forms
        │   ├── game/                # XiangqiBoard, XiangqiPiece, Clock, GameActions, ResultModal
        │   ├── voice/               # Isolated WebRTC hook, Mic/Mute UI, VoiceErrorBoundary
        │   ├── profile/             # User profile, Elo badge, W/L/D stats, preset avatar editor
        │   └── social/              # (P1) Leaderboard, Friends, Player Search
        ├── services/                # HTTP client (auto token refresh) & Socket.IO client
        ├── locales/                 # vi.ts (Vietnamese UI copy & error messages)
        └── styles/                  # Tailwind config & theme tokens
```

### 5.1. TypeScript / ESM Build Strategy & Workspace Consumption (`P0.1`)

The existing Vite/Bundler setup (`"module": "ESNext"`, `"moduleResolution": "Bundler"`, raw `./src/index.ts` exports) works for browser bundling **only** — it is **not** compatible with Node.js production because Node.js explicitly refuses native TypeScript type-stripping inside `node_modules/` symlinks (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`).

Therefore, the monorepo enforces an explicit dual-mode TypeScript 5.8 + NodeNext ESM strategy ([DEC-15](./DECISIONS.md#dec-15-typescript--esm-build-strategy--local-environment-p01-p04)):

- **How `server` Consumes Workspace Packages:**
  - `server/package.json` declares `"@xiangqi-social/xiangqi-engine": "*"` and `"@xiangqi-social/shared": "*"` via npm workspaces.
  - Both workspace packages declare `"type": "module"`, compile `src/` → `dist/` via `tsc -p tsconfig.build.json` (`"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"declaration": true`, `"rewriteRelativeImportExtensions": true`), and publish standard Node ESM exports:
    ```json
    {
      "type": "module",
      "main": "./dist/index.js",
      "types": "./dist/index.d.ts",
      "exports": {
        ".": {
          "types": "./dist/index.d.ts",
          "import": "./dist/index.js",
          "default": "./dist/index.js"
        }
      }
    }
    ```
  - `client/` also imports compiled `./dist/index.js` + `./dist/index.d.ts` from both packages while continuing to bundle the browser app with Vite (`moduleResolution: "Bundler"`, `noEmit: true`).
  - Existing `packages/xiangqi-engine/src/*` and `tests/*` require **zero chess-logic edits** — TypeScript 5.8's `rewriteRelativeImportExtensions: true` rewrites internal `.ts` imports to `.js` automatically during emit.
- **Development Mode:**
  - `npm run dev:server` runs `npm run build:packages` first so `dist/` is always fresh, then runs `tsx watch src/server.ts` inside `server/`.
  - No production code depends on `tsx`.
- **Exact Build Order (`npm run build`):**
  1. `npm --workspace=@xiangqi-social/xiangqi-engine run build` → emits `packages/xiangqi-engine/dist/`
  2. `npm --workspace=@xiangqi-social/shared run build` → emits `packages/shared/dist/`
  3. `npm --workspace=server run build` → runs `prisma generate && tsc -p tsconfig.build.json` → emits `server/dist/`
  4. `npm --workspace=client run build` → runs `tsc --noEmit && vite build` → emits `client/dist/`
- **Production Runtime & Mandatory Smoke Test:**
  - Production starts exclusively with plain Node.js: `NODE_ENV=production node server/dist/server.js` (`npm run start:server`). Zero TypeScript source files are loaded by Node at runtime.
  - Every backend build verification runs a **production smoke test**:
    1. Execute `npm run build`.
    2. Spawn `node server/dist/server.js` directly (without `tsx`) using valid test/production-like environment variables.
    3. Poll `GET http://127.0.0.1:<PORT>/api/health` and assert HTTP `200` with `{ status: "ok", database: "connected" }`.
    4. Send `SIGTERM` and assert graceful shutdown (`exit code === 0`, HTTP server closed, Prisma disconnected).

### 5.2. Workspace Configuration, Local PostgreSQL 16 & Secret Handling (`P0.4`)

- **Root npm Workspaces & Scripts (Planned for M3A):**
  - `"workspaces": ["packages/*", "server", "client"]`
  - Scripts: `build:packages`, `build`, `dev:client`, `dev:server`, `start:server`, `typecheck`, `test`, `db:up`, `db:down`, `db:migrate`, `db:migrate:deploy`, `db:generate`, `db:reset`.
- **Local PostgreSQL 16 (`docker-compose.yml` — Planned for M3A):**
  - Service `postgres`: `postgres:16-alpine`, bound strictly to `127.0.0.1:${POSTGRES_PORT:-5432}:5432`, named volume `xiangqi_pgdata:/var/lib/postgresql/data`, `restart: unless-stopped`, and `healthcheck` running `pg_isready -U ${POSTGRES_USER:-xiangqi_dev} -d ${POSTGRES_DB:-xiangqi_social_dev}`.
- **Environment Contract (`.env.example` & Zod Startup Validation in `server/src/config/env.ts`):**

| Variable | Required | Default (Dev) | Validation / Safety Rule |
|---|---|---|---|
| `NODE_ENV` | Yes | `development` | Enum: `development \| test \| production` |
| `PORT` | Yes | `4000` | Integer `1..65535` |
| `DATABASE_URL` | Yes | Local Docker URL | Valid PostgreSQL connection URI |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Comma-separated valid `http(s)` origins; `*` **rejected** |
| `JWT_ACCESS_SECRET` | Yes | *(placeholder — must replace)* | String length `>= 32`; placeholder rejected |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Valid duration format |
| `REFRESH_TOKEN_TTL_DAYS` | No | `7` | Integer `1..30` |
| `COOKIE_SECURE` | Yes | `false` (dev) | Boolean; **must be `true` when `NODE_ENV=production`** |
| `COOKIE_SAME_SITE` | No | `lax` | Enum `lax \| strict \| none`; `none` requires `COOKIE_SECURE=true` |
| `RATE_LIMIT_AUTH_WINDOW_MS` | No | `900000` | Positive integer (ms) |
| `RATE_LIMIT_AUTH_MAX` | No | `20` | Positive integer |
| `ROOM_TTL_MINUTES` | No (M4+) | `15` | Positive integer |
| `RECONNECT_GRACE_SECONDS` | No (M6+) | `60` | Positive integer |
| `STUN_URLS` / `TURN_*` | No (M8+) | Public STUN in dev | Ephemeral TURN credentials served via `/api/voice/ice-servers` only |

- **Secret-Handling Rules:**
  - `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `server/.env`, and `server/.env.*` (only `.env.example` with non-working placeholders is tracked).
  - `server/src/config/env.ts` validates `process.env` before starting Express or Prisma and exits immediately (`exit 1`) on invalid config, reporting **only** variable names and rule failures — never printing raw secret values.
  - Secrets are never placed in `packages/shared`, `client/` (`VITE_*`), `/api/health`, API error payloads, or structured logs.

---

## 6. Core Runtime Flows

### 6.1. Authentication, Frontend Auth State & Socket Handshake (`M3B.4.1`)

1. **Frontend API Client & Env Configuration (`client/src/config/env.ts`, `client/src/services/apiClient.ts`, `authApi.ts`):**
   - Configured via `VITE_API_BASE_URL` (documented in `client/.env.example` and `.env.example`; never hardcoded in frontend source). In local dev, keep `VITE_API_BASE_URL=http://localhost:4000` aligned with backend `CORS_ORIGIN=http://localhost:5173` so `SameSite=Lax` cookies are treated as same-site.
   - Uses native `fetch` with typed request/response contracts from `@xiangqi-social/shared` and sends `credentials: 'include'` strictly on cookie-bearing auth endpoints (`/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`).
2. **Frontend Authentication State Ownership & Token Rules (`client/src/features/auth/authStore.ts`, `AuthContext.tsx`):**
   - `AuthProvider` owns centralized auth state (`user: CurrentUserDto | null`, `accessToken: string | null`, `isInitializing`, `isSubmitting`, `isLoading`, `isAuthenticated`, `error`).
   - **Access Token (JWT):** Stored **strictly in JS memory** inside `AuthStore` (never `localStorage`, `sessionStorage`, `IndexedDB`, logs, or UI).
   - **Refresh Token:** Managed **exclusively in the backend-set `HttpOnly` cookie** (`xiangqi_refresh_token`, `Path=/api/auth`, `SameSite=Lax|Strict|None`, `Secure` in prod). Frontend JavaScript never reads, stores, or clears this cookie directly.
3. **Single-Flight Session Restoration on App Boot:**
   - `AuthStore.restoreSession()` guards initialization with a single-flight promise + completion flag so React `<StrictMode>` double-mounts or concurrent callers execute `POST /api/auth/refresh` **at most once** (avoiding concurrent rotation reuse false positives and infinite retry loops).
   - Sequence: set `isInitializing = true` → `POST /api/auth/refresh` (`credentials: 'include'`) → if `200`, hold returned `accessToken` in memory and fetch `GET /api/users/me` (`Authorization: Bearer <accessToken>`) → set authenticated `CurrentUserDto`. Expected `401 AUTH_004` lands cleanly logged out with `error = null`; unexpected network/5xx errors land logged out with a graceful non-fatal error state.
4. **Login, Registration & Logout Flows:**
   - **Register (`POST /api/auth/register`):** Validates against shared `registerRequestSchema` (username `3..20` `[a-zA-Z0-9_]`, email normalized lowercase, password `8..128` untrimmed). On `201 Created`, shows account-ready notice directing user to `/login` (registration does not auto-issue session tokens).
   - **Login (`POST /api/auth/login` + `GET /api/users/me`):** Validates against shared `loginRequestSchema`, sends credentials so backend sets the `HttpOnly` refresh cookie, holds returned `accessToken` in memory, fetches `GET /api/users/me`, and updates `AuthContext`.
   - **Logout (`POST /api/auth/logout`):** Sends credentials so backend revokes the session in PostgreSQL and clears the `HttpOnly` cookie with matching attributes; `finally` always clears in-memory `accessToken` and `user` even if the network fails.
5. **Socket.IO Handshake (Planned M4):** When connecting Socket.IO, the client will send `{ auth: { token: accessToken } }`. Server middleware verifies the JWT and attaches `socket.data.userId`. **Every Socket handler reads `socket.data.userId` — never a `playerId` sent by the client.**

### 6.2. Private Room Creation, Join & Start

```mermaid
sequenceDiagram
    participant Host as Host Client
    participant Server as Backend (Room Service)
    participant DB as PostgreSQL
    participant Guest as Guest Client

    Host->>Server: room:create { timeControl, hostColor }
    Server->>DB: Create room (status=WAITING, 6-char code, expiresAt=+15m)
    Server-->>Host: room:created { roomId, roomCode, expiresAt }

    Guest->>Server: room:join { roomCode }
    Server->>DB: Validate exists, not EXPIRED, status=WAITING, guest != host
    Server->>DB: Update room (guest_id, status=READY)
    Server-->>Host: room:joined { roomState }
    Server-->>Guest: room:joined { roomState }

    Host->>Server: room:ready { roomId, ready: true }
    Guest->>Server: room:ready { roomId, ready: true }
    Server->>DB: Update room (IN_PROGRESS) + Create game record
    Server-->>Host: game:start { gameId, initialState, clocks }
    Server-->>Guest: game:start { gameId, initialState, clocks }
```

### 6.3. Authoritative Atomic Move Processing, Server Clock & Match Settlement

Every `game:move` executes inside a per-`gameId` sequential queue and a single atomic PostgreSQL `prisma.$transaction(...)` so neither partial writes nor phantom broadcasts can ever occur:

```mermaid
sequenceDiagram
    participant Red as Red Player
    participant Server as Backend (Game Manager)
    participant Engine as xiangqi-engine
    participant DB as PostgreSQL
    participant Black as Black Player

    Red->>Server: game:move { gameId, from, to, expectedMoveNumber }
    Server->>Server: 1. Auth socket.data.userId, room membership, status, turn
    Server->>Server: 2. Validate expectedMoveNumber (idempotent resend if duplicate)
    Server->>Server: 3a. Deduct elapsed ms from Red clock (TIMEOUT if <= 0)
    Server->>Engine: 3b. applyMove(currentState, from, to)
    alt Illegal Move
        Engine-->>Server: Rejection (GAME_001..GAME_003)
        Server-->>Red: game:move-rejected { code, reason, message }
    else Legal Move
        Engine-->>Server: nextState + serializeGameState(nextState)
        Server->>DB: BEGIN prisma.$transaction
        Server->>DB: 4. INSERT game_moves (UNIQUE game_id, move_number) + state_after_move
        Server->>DB: 5-6. UPDATE games SET current_snapshot, move_count, clocks, pending_draw_offer_by=NULL WHERE status=IN_PROGRESS AND move_count=expected-1
        opt Terminal Engine Outcome
            Server->>DB: 6b. UPDATE games COMPLETED + INSERT elo_history (UNIQUE) + UPDATE player_stats
        end
        DB-->>Server: 7. COMMIT succeeded (or full ROLLBACK on any error)
        Server->>Server: 7b. Update in-memory ActiveGameManager cache
        Server-->>Red: 8. game:move-accepted + game:state (+ game:result if ended)
        Server-->>Black: 8. game:state (+ game:result if ended)
    end
```

- **Exact 8-Step Contract:**
  1. **Player Authorization:** Authenticate `socket.data.userId`, validate payload via Zod, verify `status === 'IN_PROGRESS'` (`GAME_003`), verify room membership (`red_player_id` / `black_player_id`), and verify `playerColor === currentTurn` (`GAME_001`).
  2. **`expectedMoveNumber` Validation:**
     - **Duplicate (`expectedMoveNumber <= currentMoveCount`):** No error, no DB write — immediately resend the latest authoritative `game:state` to the requesting socket (idempotent retry handling).
     - **Future/Stale Out-of-Sync (`expectedMoveNumber > currentMoveCount + 1`):** Reject cleanly without mutating state and send authoritative `game:state` so the client resyncs.
  3. **Clock & Engine Validation:** Deduct elapsed ms from `last_move_at` (settle `TIMEOUT` atomically if `<= 0`), then execute pure `applyMove(currentState, from, to)`. Rejections emit `game:move-rejected` to the requester only.
  4. **Move Persistence:** Insert the ply into `game_moves` (`UNIQUE(game_id, move_number)`) with full `state_after_move` JSONB.
  5. **Snapshot Persistence:** Write the full `GameStateSnapshot` (`serializeGameState(nextState)`) to `games.current_snapshot` and clear `pending_draw_offer_by = null`.
  6. **Game State Update (& Optional Settlement):** Optimistically update `games` (`WHERE id = gameId AND status = 'IN_PROGRESS' AND move_count = expectedMoveNumber - 1`), asserting affected row count `=== 1`. If `isGameOver(nextState.status)`, settle `COMPLETED`, `result`, `result_reason`, `ended_at`, and (for Ranked) `elo_history` + `player_stats` inside the same transaction.
  7. **Transaction Commit:** Await durable commit before mutating in-memory `ActiveGameManager`.
  8. **Post-Commit Emission:** Emit `game:move-accepted`, `game:state`, and (if ended) `game:result` **only after** Step 7 commits.
- **Rollback Behavior:** Any failure in Steps 4–6 rolls back the entire PostgreSQL transaction atomically, leaves `ActiveGameManager` unmutated, and emits zero move broadcasts. If rollback was triggered by `UNIQUE(game_id, move_number)` (`P2002`) or optimistic mismatch (`count === 0`), the server reloads the latest committed snapshot from PostgreSQL, syncs `ActiveGameManager`, and sends the latest `game:state` to the requester.

### 6.4. Full Game Snapshot Persistence, Server Restart & Reconnect Recovery

- **No FEN-Only Restoration:** Restoring an active match from `current_fen` alone is **strictly forbidden** because FEN cannot encode piece IDs, `noCaptureHalfMoves`, `moveHistory`, `positionHistory`, `positionCounts`, `cycleCounts`, `cycleLastCountedPly`, `repetitionWarning`, or `pending_draw_offer_by`.
- **Complete Persisted Snapshot State (`games.current_snapshot` + `games.pending_draw_offer_by`):**
  Every `games` row is initialized at match start (`move_count = 0`) with `serializeGameState(createInitialGameState())` and updated atomically on every committed move, persisting **all** engine and match fields:
  - `fen` & `pieces` (full board + persistent piece IDs)
  - `fenHalfMoveClock` & `noCaptureHalfMoves` (strictly independent dual counters per `AR-5`)
  - `fullMoveNumber`, `moveHistory`, `capturedPieces`
  - `status`, `winner`, `resultReason`
  - `positionHistory`, `positionCounts`, `cycleCounts`, `cycleLastCountedPly`, `repetitionWarning` (exact cycle tracking per `AR-1`–`AR-3`)
  - `pending_draw_offer_by` (stored on `games`, persisted immediately on `game:draw-offer`, decline, or move acceptance)
- **Server Restart & Reconnect Hydration Procedure:**
  1. When `ActiveGameManager` does not hold `gameId` in memory (after a server restart) — or during boot hydration of `IN_PROGRESS` games — load the committed `games` row (cross-checking `move_count` against the latest `game_moves` row if needed).
  2. Call `restoreGameState(game.current_snapshot)` from `@xiangqi-social/xiangqi-engine` to obtain the exact `GameState`.
  3. Restore `pendingDrawOfferBy = game.pending_draw_offer_by`, reconstruct clocks from `red_time_left_ms`, `black_time_left_ms`, and `Date.now() - last_move_at` (immediately settling `TIMEOUT` atomically if the active clock already hit `<= 0`), and re-attach timeout/disconnect watchers (granting a fresh grace window on reboot so server restarts do not unfairly forfeit connected players).
- **When a socket drops during normal operation:**
  1. Server marks that player as `disconnected` inside `ActiveGame`, notifies the opponent (`game:opponent-disconnected { graceSeconds: 60 }`), and starts a 60-second grace timer.
  2. The active player's game clock keeps running normally.
  3. If the player reconnects (or reloads the browser) within 60 seconds and emits `game:reconnect { gameId }` (or queries `GET /api/games/active`), the server cancels the grace timer, binds their new socket to the room, notifies the opponent (`game:opponent-reconnected`), and sends the complete authoritative `game:state` (including `repetitionWarning`, dual counters, clocks, and `drawOfferBy`).
  4. If the 60s grace timer (or their clock) hits zero first:
     - **Ranked:** Opponent wins (`DISCONNECT_FORFEIT` or `TIMEOUT`), atomic Elo transaction runs, `game:result` is broadcast.
     - **Casual:** Match transitions to `CANCELLED` (no Elo impact), remaining player is notified.

### 6.5. Isolated WebRTC Voice Signaling

```mermaid
sequenceDiagram
    participant A as Player A (Voice Hook)
    participant Server as Backend (Voice Relay)
    participant B as Player B (Voice Hook)
    participant TURN as STUN / TURN Server

    Note over A,B: Voice is disabled by default; requires user click
    A->>Server: GET /api/voice/ice-servers (authenticated)
    Server-->>A: { iceServers: [STUN, ephemeral TURN] }
    A->>Server: voice:join { roomId }
    Server->>Server: Verify userId belongs to roomId
    Server-->>B: voice:peer-joined { peerUserId }

    A->>A: Create RTCPeerConnection + local mic track (if enabled)
    A->>Server: voice:offer { roomId, sdp }
    Server-->>B: voice:offer { fromUserId, sdp }
    B->>B: Set remote description + create answer (sendrecv or recvonly)
    B->>Server: voice:answer { roomId, sdp }
    Server-->>A: voice:answer { fromUserId, sdp }
    A<-->Server: voice:ice-candidate
    Server<-->B: voice:ice-candidate
    A<-->TURN: Encrypted Direct / Relayed Audio Stream
    B<-->TURN: Encrypted Direct / Relayed Audio Stream
```

- **Failure Isolation:** If microphone permission is denied (`VOICE_001`) or ICE negotiation fails (`VOICE_002`), the voice hook transitions to `Failed`, displays a non-blocking retry banner in the voice panel, and never emits or blocks any `game:*` events.

---

## 7. Database Architecture (PostgreSQL + Prisma)

Below is the MVP entity-relationship model incorporating PRD §11.1 and the refinements in [DEC-11](./DECISIONS.md#dec-11-database-schema-refinements). *(Tables marked P1 are planned for Post-MVP milestones.)*

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--|| player_stats : owns
    users ||--o{ rooms : hosts
    rooms ||--o| games : starts
    users ||--o{ games : plays_red
    users ||--o{ games : plays_black
    games ||--o{ game_moves : records
    games ||--o{ elo_history : generates
    users ||--o{ elo_history : tracks

    users {
        uuid id PK
        varchar username "UK (LOWER)"
        varchar display_name "editable max 30"
        varchar email "UK (LOWER)"
        varchar password_hash
        varchar avatar_preset "validated preset id"
        text avatar_url "nullable reserved for image URL"
        timestamp created_at
        timestamp updated_at
    }

    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp created_at
    }

    player_stats {
        uuid id PK
        uuid user_id FK
        int elo
        int wins
        int losses
        int draws
        int total_games
    }

    rooms {
        uuid id PK
        varchar room_code UK
        uuid host_id FK
        uuid guest_id FK
        enum mode
        enum host_color
        int time_control_seconds
        enum status
        timestamp expires_at
        timestamp created_at
    }

    games {
        uuid id PK
        uuid room_id FK
        uuid red_player_id FK
        uuid black_player_id FK
        enum mode
        enum status
        enum result
        enum result_reason
        enum current_turn
        int move_count
        text current_fen
        int fen_half_move_clock
        int no_capture_half_moves
        enum pending_draw_offer_by
        jsonb current_snapshot
        int time_control_seconds
        int red_time_left_ms
        int black_time_left_ms
        timestamp last_move_at
        timestamp started_at
        timestamp ended_at
    }

    game_moves {
        uuid id PK
        uuid game_id FK
        int move_number
        uuid player_id FK
        varchar piece
        varchar from_position
        varchar to_position
        varchar captured_piece
        varchar notation
        int remaining_time_ms
        jsonb state_after_move
        timestamp created_at
    }

    elo_history {
        uuid id PK
        uuid user_id FK
        uuid game_id FK
        int old_elo
        int new_elo
        timestamp created_at
    }
```

### Critical Database Integrity & Prisma Migration Rules
- **Case-Insensitive Unique Constraints (`P0.3`):**
  - `email` is normalized with `trim().toLowerCase()` before DB writes/queries; `username` preserves its original letter casing for display.
  - PostgreSQL enforces uniqueness atomically via two functional unique indexes:
    ```sql
    CREATE UNIQUE INDEX users_email_lower_uidx ON users (LOWER(email));
    CREATE UNIQUE INDEX users_username_lower_uidx ON users (LOWER(username));
    ```
  - Concurrent registration requests racing on identical or case-variant `email`/`username` cannot create duplicate rows; PostgreSQL rejects competing inserts with SQLSTATE `23505` (Prisma `P2002`), which the auth service maps deterministically to `AUTH_002` (email) or `AUTH_003` (username).
  - `avatar_preset` is additionally constrained at the DB layer with `CHECK (avatar_preset IN ('red_general', 'black_general', 'gold_cannon', 'jade_horse', 'amber_chariot'))`.
  - **Prisma Migration Workflow:** Create migrations involving custom SQL via `npx prisma migrate dev --create-only`, append the `CREATE UNIQUE INDEX` / `CHECK` DDL to `migration.sql`, apply with `prisma migrate dev` (or `prisma migrate deploy` in CI/prod), and review every future migration diff so Prisma never auto-drops `users_email_lower_uidx` or `users_username_lower_uidx`.
- **Match & Rating Constraints:**
  - `rooms(room_code)` — active codes unique
  - `game_moves(game_id, move_number)` — strictly orders moves and prevents duplicate move rows
  - `elo_history(game_id, user_id)` — physically prevents double Elo updates for the same match
- **Atomic Match Settlement:** Completing a match runs inside a single `prisma.$transaction(...)` that transitions `games.status` from `IN_PROGRESS` → `COMPLETED` (optimistic check `count === 1`), persists the final `current_snapshot`, inserts `elo_history` (Ranked only), and updates `player_stats` (Ranked only).
- **P1 Tables (Deferred until P1 Milestones):** `friendships` (`requester_id`, `receiver_id`, `status`) and `reports` (`reporter_id`, `reported_user_id`, `game_id`, `reason`, `details`).

---

## 8. API & Realtime Event Contracts

### 8.1. REST API Endpoints (MVP)

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Server & PostgreSQL readiness probe (`200` connected / `503` disconnected) |
| `POST /api/auth/register` | Public | Create account (`display_name = username`, `avatar_preset = 'red_general'`) + `player_stats` (`elo = 1000`) |
| `POST /api/auth/login` | Public | Verify credentials (`AUTH_001` on failure), issue Access JWT + HttpOnly Refresh cookie |
| `POST /api/auth/refresh` | Cookie | Rotate refresh token & issue new Access JWT |
| `POST /api/auth/logout` | Cookie / JWT | Revoke refresh token & clear cookie (`FR-003`) |
| `GET /api/users/me` | JWT | Current logged-in user's safe profile DTO (`CurrentUserDto`) & `playerStats` |
| `PATCH /api/users/me` | JWT | Update **only** `displayName` (max 30), `avatarPreset` (5 presets), or `avatarUrl: null` (`DEC-12` strict MVP) |
| `GET /api/users/:username` | JWT | Case-insensitive lookup of another player's `PublicProfileDto` & `playerStats` (no `email`) |
| `GET /api/games/active` | JWT | Check if user has an `IN_PROGRESS` match to rejoin on reload |
| `GET /api/games/history` | JWT | Paginated list of past matches with Elo delta (`FR-020`) |
| `GET /api/games/:gameId` | JWT | Single match detail & ordered move list |
| `GET /api/voice/ice-servers` | JWT | Return STUN + ephemeral TURN server credentials |

#### 8.1.1. Profile API Boundaries & Avatar Preset Mapping (`P0.2` / `M3B.3.1`–`M3B.3.2`)

| Endpoint | Permission | Allowed Input Fields | Returned DTO & Fields | Strictly Forbidden / Never Exposed |
|---|---|---|---|---|
| `GET /api/users/me` | Authenticated JWT (`req.auth.userId`) | None | **`CurrentUserDto`:** `id`, `username`, `displayName`, `avatarPreset`, `avatarUrl`, `createdAt`, `playerStats` (`elo`, `wins`, `losses`, `draws`, `totalGames`) | `passwordHash`, refresh tokens, `email`, `updatedAt`, internal DB fields |
| `PATCH /api/users/me` | Authenticated JWT (self only) | Zod `.strict()`: `{ displayName?: string (1..30 trimmed), avatarPreset?: AvatarPreset, avatarUrl?: null }` (≥ 1 field; **non-null `avatarUrl` rejected with `400`** in MVP per `DEC-12`) | **`CurrentUserDto`** (exact same shape as `GET /api/users/me`) | **Reject HTTP `400` if present:** `username`, `email`, `password`, non-null `avatarUrl`, `id`, `role`, `elo`, `wins`, `losses`, `draws`, `totalGames`, `stats`, `playerStats`, timestamps |
| `GET /api/users/:username` | Authenticated JWT in MVP (`401 AUTH_004` if unauthenticated) | Path param `username` (matched via `LOWER(username)`) | **`PublicProfileDto`:** `id`, `username`, `displayName`, `avatarPreset`, `avatarUrl`, `createdAt`, `playerStats` (`404 USER_001` if unknown) | `email`, `passwordHash`, `updatedAt`, refresh tokens, session/internal DB data |

*(DTO separation note: `CurrentUserDto` and `PublicProfileDto` are typed and documented separately in `@xiangqi-social/shared` so any future private fields added to `/api/users/me` never leak into `GET /api/users/:username`. Registration and login responses in `M3B.1`/`M3B.2` continue returning `OwnUserProfileDto`.)*

**Canonical `avatar_preset` Mapping (Shared in `packages/shared`, Rendered by `client/src/components/ui/Avatar.tsx`):**

| `avatar_preset` (DB & API) | Hanzi (`code`) | Tone (`Avatar.tsx`) | Vietnamese Label | Default |
|---|---|---|---|---|
| `red_general` | `帥` | `crimson` | `Tướng Đỏ` | Yes |
| `black_general` | `將` | `slate` | `Tướng Đen` | No |
| `gold_cannon` | `炮` | `gold` | `Pháo Thủ` | No |
| `jade_horse` | `傌` | `jade` | `Mã Phi` | No |
| `amber_chariot` | `俥` | `amber` | `Xa Thần` | No |

*(When `avatar_url` is `null` — always true in MVP — the frontend maps `avatar_preset` through this dictionary to `<Avatar code={...} tone={...} />`. `avatar_url` is strictly reserved for future HTTPS image URLs and must never store preset IDs.)*

### 8.2. Socket.IO Events (MVP Complete Contract)

All socket events require an authenticated connection (`socket.data.userId`). Payloads are validated on the server before execution.

| Event | Direction | Purpose | Key Payload Fields |
|---|---|---|---|
| `room:create` | Client → Server | Create private Casual room | `{ timeControlSeconds: number \| null, hostColor: "RED" \| "BLACK" \| "RANDOM" }` |
| `room:created` | Server → Client | Confirm room created | `{ roomId, roomCode, expiresAt, roomState }` |
| `room:join` | Client → Server | Join private room by code | `{ roomCode }` |
| `room:joined` | Server → Client | Broadcast updated room roster | `{ roomId, host, guest, status, timeControlSeconds }` |
| `room:ready` | Client → Server | Toggle ready status in room | `{ roomId, ready: boolean }` |
| `room:leave` | Client → Server | Leave a `WAITING` / `READY` room | `{ roomId }` |
| `room:expired` | Server → Client | Notify waiting room expired | `{ roomId, code: "ROOM_003" }` |
| `match:find` | Client → Server | Enter Ranked or Casual queue | `{ mode: "RANKED" \| "CASUAL" }` |
| `match:cancel` | Client → Server | Leave matchmaking queue | `{}` |
| `match:found` | Server → Client | Matchmaking pair created | `{ roomId, gameId, mode, opponent }` |
| `game:start` | Server → Client | Match transitions to `IN_PROGRESS` | `{ gameId, redPlayer, blackPlayer, fen, turn, clocks, mode }` |
| `game:move` | Client → Server | Request a move | `{ gameId, from: {row,col}, to: {row,col}, expectedMoveNumber }` |
| `game:move-accepted` | Server → Client | Ack to moving player | `{ gameId, moveNumber, notation }` |
| `game:move-rejected` | Server → Client | Reject illegal/out-of-turn move | `{ gameId, code: "GAME_001" \| "GAME_002" \| "GAME_003", message }` |
| `game:state` | Server → Client | Authoritative board & clock sync | `{ gameId, fen, turn, moveNumber, lastMove, inCheck, fenHalfMoveClock, noCaptureHalfMoves, repetitionWarning, clocks, drawOfferBy }` |
| `game:resign` | Client → Server | Resign active match | `{ gameId }` |
| `game:draw-offer` | Client → Server | Propose a draw | `{ gameId }` |
| `game:draw-response` | Client → Server | Accept or decline opponent draw | `{ gameId, accept: boolean }` |
| `game:result` | Server → Client | Final official match outcome | `{ gameId, result, reason, eloChanges }` |
| `game:reconnect` | Client → Server | Rejoin active match after drop/reload | `{ gameId }` |
| `game:opponent-disconnected` | Server → Client | Opponent dropped connection | `{ gameId, graceSeconds }` |
| `game:opponent-reconnected` | Server → Client | Opponent returned in time | `{ gameId }` |
| `voice:join` | Client → Server | Enter room voice signaling | `{ roomId }` |
| `voice:leave` | Client → Server | Leave room voice signaling | `{ roomId }` |
| `voice:offer` | Bidirectional | WebRTC SDP Offer relay | `{ roomId, sdp }` |
| `voice:answer` | Bidirectional | WebRTC SDP Answer relay | `{ roomId, sdp }` |
| `voice:ice-candidate` | Bidirectional | WebRTC ICE Candidate relay | `{ roomId, candidate }` |
| `voice:mute-state` | Bidirectional | Inform peer of mic mute indicator | `{ roomId, muted: boolean }` |
| `app:error` | Server → Client | Standardized non-move error | `{ code, message }` |

### 8.3. Standardized Error Codes

Defined once in `packages/shared/src/error-codes.ts` and mapped to friendly Vietnamese user messages in `client/src/locales/vi.ts` (never exposing stack traces):
- **Auth:** `AUTH_001` (Invalid credentials), `AUTH_002` (Email already exists), `AUTH_003` (Username already exists), `AUTH_004` (Session expired / unauthorized).
- **User / Validation:** `USER_001` (User not found), `VALIDATION_001` (Invalid request payload or forbidden field).
- **Room:** `ROOM_001` (Room not found), `ROOM_002` (Room full), `ROOM_003` (Room expired).
- **Game:** `GAME_001` (Not your turn), `GAME_002` (Illegal move), `GAME_003` (Game already ended).
- **Matchmaking:** `MATCH_001` (Already searching or in an active match).
- **Voice:** `VOICE_001` (Microphone permission denied), `VOICE_002` (Voice connection failed).
- **Network:** `NETWORK_001` (Disconnected), `NETWORK_002` (Reconnect failed).

---

## 9. Security, Reliability & Responsive UI Architecture

### Security Boundaries
- **Input Validation:** Every REST body and Socket.IO payload is validated with strict runtime schemas (e.g., `zod`) before reaching services.
- **Authorization Guards:** Room and game handlers always verify that `socket.data.userId` is `red_player_id` or `black_player_id` (or `host_id` / `guest_id` for waiting rooms). Outsiders attempting to send `game:move` or `voice:offer` are immediately rejected.
- **Rate Limiting:** Express rate limiters on `/api/auth/*`, and per-socket throttling on `game:move`, `match:find`, and `room:create`.
- **Production Transport:** HTTPS + WSS only, `Secure` cookies, strict CORS origin allowlist.

### Responsive UI Architecture (Vietnamese Default)
- **Desktop (≥ 1024px):** Persistent left sidebar navigation (`Trang chủ`, `Chơi cờ`, `Hồ sơ`; P1 adds `Bảng xếp hạng`, `Bạn bè`), centered 9×10 chessboard sized to viewport height, right panel holding player cards, clocks, move history, game actions (`Xin hòa`, `Đầu hàng`), and always-visible voice controls.
- **Tablet (768–1023px):** Collapsible sidebar and drawer for move history while keeping board + clocks + voice controls prominent.
- **Mobile (360–767px):** Compact bottom navigation, opponent card above board and own card below board, full-width responsive SVG chessboard (zero horizontal scroll!), secondary drawer for move history/actions, and ≥ 44×44 px touch targets for Voice Mic/Mute buttons.
- **Board Interaction:** Pieces are centered on the **9×10 grid intersections** (not inside squares). Tap-to-select + tap-destination is primary (reliable on both mouse and touch screens) with clear highlights for selected piece, legal destinations, last move, and check warning.

---

## 10. Key Technical Risks & Architectural Safeguards

| Risk | Severity | Built-In Architectural Safeguard |
|---|---|---|
| **WebRTC fails across mobile/NAT networks** | Critical | Dedicated `GET /api/voice/ice-servers` with TURN relay support; voice completely isolated in `features/voice` + `ErrorBoundary`; early two-network testing. |
| **Xiangqi rules bugs (stalemate, cannons, facing generals, repetition)** | Critical | Zero-dependency `packages/xiangqi-engine` built and unit-tested before networking; explicit ruleset locked in [DEC-02](./DECISIONS.md#dec-02-xiangqi-mvp-rule-set-oq-01). |
| **Clock drift & race conditions on match end** | High | Server-only clock timestamps; sequential per-game execution; `expectedMoveNumber` idempotency; atomic Prisma `$transaction` + `UNIQUE(game_id, user_id)` on `elo_history`. |
| **Lost games on mobile refresh or Wi-Fi drop** | High | Every move persisted to PostgreSQL immediately; 60s server grace timer; `GET /api/games/active` + `game:reconnect` full state snapshot. |
| **Socket spoofing / multi-tab queue abuse** | High | JWT verified in Socket handshake; `userId` derived strictly from socket session; single active queue/match enforcement per `userId`. |
| **Mobile board cramped or overflowing** | Medium | Aspect-ratio SVG 9×10 intersection grid tested down to 360px width starting in Milestone 2; tap-to-move interaction. |
| **Scope creep stalling MVP** | Medium | Strict milestone roadmap (`M0`–`M9`) shipping P0 first; all P1/P2 features cleanly quarantined in the Post-MVP backlog. |
