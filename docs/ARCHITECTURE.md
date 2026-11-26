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
├── package.json                     # Root npm workspaces & shared scripts (typecheck, test)
├── tsconfig.base.json               # Strict TypeScript compiler settings
├── .env.example                     # Safe template listing required env vars
├── docs/
│   ├── PRD.md                       # Product Requirements Document
│   ├── DECISIONS.md                 # Product & technical decisions (ADRs)
│   ├── ARCHITECTURE.md              # This file
│   └── ROADMAP.md                   # Small, testable milestones
│
├── packages/
│   ├── xiangqi-engine/              # Pure Chinese chess rules (0 runtime dependencies)
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── types.ts             # Piece, Color, Coord, Move, GameState, RuleOutcome, Warnings
│   │   │   ├── constants.ts         # 9x10 dimensions, initial board, palace & river helpers
│   │   │   ├── board.ts             # Immutable 9x10 board helpers & General lookup
│   │   │   ├── fen.ts               # Canonical WXF Xiangqi FEN parser & serializer (K,A,E,R,C,H,P; N/B/r aliases)
│   │   │   ├── moves/               # Isolated piece generators
│   │   │   │   ├── helpers.ts       # Bounds & friendly-piece guard
│   │   │   │   ├── general.ts       # Tướng (palace)
│   │   │   │   ├── advisor.ts       # Sĩ
│   │   │   │   ├── elephant.ts      # Tượng (eye block + river boundary)
│   │   │   │   ├── horse.ts         # Mã (leg block)
│   │   │   │   ├── chariot.ts       # Xe
│   │   │   │   ├── cannon.ts        # Pháo (screen jump capture)
│   │   │   │   ├── soldier.ts       # Tốt (before/after river)
│   │   │   │   └── index.ts         # Pseudo-legal move dispatcher
│   │   │   ├── attacks.ts           # Directional attack checks, facing generals, checking pieces
│   │   │   ├── repetition.ts        # Exact cycle matcher (positions, turn order, moves, checking behavior; Interp. 1: 3rd warn / 4th end), mutual check (DRAW_MUTUAL_REPETITION) evaluated before unilateral loss, neutral repetition (3rd warn / 4th draw)
│   │   │   ├── rules.ts             # General safety filter, checkmate, stalemate-loss, 6-level AR-4 termination priority (CHECKMATE > STALEMATE > DRAW_MUTUAL_REPETITION > PERPETUAL_CHECK_LOSS > DRAW_REPETITION > DRAW_MOVE_LIMIT)
│   │   │   ├── notation.ts          # Vietnamese move notation formatter (e.g. P2-5)
│   │   │   ├── game.ts              # GameState reducer, independent fenHalfMoveClock & noCaptureHalfMoves, snapshot save/restore, validateMove, applyMove, resign, agreeDraw
│   │   │   └── index.ts             # Public engine entry point
│   │   └── tests/                   # Exhaustive unit tests per piece & special rule
│   │
│   └── shared/                      # Shared types & contracts (no secrets)
│       ├── package.json
│       └── src/
│           ├── error-codes.ts       # AUTH_001..NETWORK_002
│           ├── socket-events.ts     # Typed ClientToServer & ServerToClient Socket.IO maps
│           ├── api-contracts.ts     # REST request/response DTO interfaces
│           └── config-defaults.ts   # Elo K=32, 10m clock, 60s grace defaults
│
├── server/                          # Backend (Node.js + Express + Socket.IO + Prisma)
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma            # PostgreSQL schema
│   │   └── migrations/
│   └── src/
│       ├── config/                  # Env loader/validator, CORS, STUN/TURN config
│       ├── lib/                     # Prisma client, logger, JWT, password hash, analytics
│       ├── middleware/              # HTTP JWT auth, Socket JWT auth, rate limit, error handler
│       ├── modules/                 # Feature-organized backend services
│       │   ├── auth/                # register, login, refresh, logout
│       │   ├── profile/             # view/edit user profile & stats
│       │   ├── rooms/               # private rooms, 6-char codes, ready check, TTL cleanup
│       │   ├── matchmaking/         # Ranked/Casual queues & expanding Elo matcher
│       │   ├── game/                # ActiveGameManager, server clocks, reconnect, persistence
│       │   ├── ranking/             # Pure Elo math & atomic transaction settlement
│       │   ├── voice/               # Isolated WebRTC signaling relay + ICE config endpoint
│       │   └── history/             # Past matches & move lists
│       ├── socket/                  # Socket.IO server setup & room membership guard
│       ├── app.ts                   # Express app wiring
│       └── server.ts                # HTTP + Socket.IO entry point
│
└── client/                          # Frontend (React + TypeScript + Vite + Tailwind)
    ├── package.json
    ├── public/
    │   └── avatars/                 # Built-in Xiangqi preset avatars
    └── src/
        ├── app/                     # Router, ProtectedRoute, Responsive Layout shell
        ├── components/              # Reusable UI primitives (Button, Modal, Toast, EmptyState)
        ├── features/                # Feature-organized frontend modules
        │   ├── auth/                # Login, Register, AuthContext
        │   ├── lobby/               # Ranked/Casual Matchmaking & Private Room forms
        │   ├── game/                # Chessboard, Piece, Clock, MoveHistory, GameActions, ResultModal
        │   ├── voice/               # Isolated WebRTC hook, Mic/Mute UI, VoiceErrorBoundary
        │   ├── profile/             # User profile, Elo badge, W/L/D stats, match history
        │   └── social/              # (P1) Leaderboard, Friends, Player Search
        ├── services/                # HTTP client (auto token refresh) & Socket.IO client
        ├── locales/                 # vi.ts (Vietnamese UI copy & error messages)
        └── styles/                  # Tailwind config & theme tokens
```

---

## 6. Core Runtime Flows

### 6.1. Authentication & Socket Handshake

1. **Login/Register (`POST /api/auth/login`):** Backend validates credentials, sets an `HttpOnly` Refresh Token cookie (hashed in `refresh_tokens`), and returns a short-lived **JWT Access Token (15m)** in the JSON response.
2. **In-Memory Storage:** The React app stores the Access Token in memory (React context) — never in `localStorage`. On page refresh, the app calls `POST /api/auth/refresh` (which automatically sends the HttpOnly cookie) to get a fresh Access Token.
3. **Socket.IO Handshake:** When connecting Socket.IO, the client sends `{ auth: { token: accessToken } }`. Server middleware verifies the JWT and attaches `socket.data.userId`. **Every Socket handler reads `socket.data.userId` — never a `playerId` sent by the client.**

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

### 6.3. Authoritative Move, Server Clock & Match Settlement

```mermaid
sequenceDiagram
    participant Red as Red Player
    participant Server as Backend (Game Manager)
    participant Engine as xiangqi-engine
    participant DB as PostgreSQL
    participant Black as Black Player

    Red->>Server: game:move { gameId, from, to, expectedMoveNumber }
    Server->>Server: Verify room membership, turn == RED, expectedMoveNumber
    Server->>Server: Deduct elapsed ms from Red clock (abort with TIMEOUT if <= 0)
    Server->>Engine: applyMove(currentState, from, to)
    alt Illegal Move
        Engine-->>Server: Error (GAME_002)
        Server-->>Red: game:move-rejected { code, message }
    else Legal Move
        Engine-->>Server: nextState (FEN, notation, inCheck, outcome)
        Server->>DB: Insert game_moves + update games snapshot & clocks
        Server-->>Red: game:move-accepted + game:state
        Server-->>Black: game:state
        opt Outcome Reached (Checkmate / Stalemate / Draw)
            Server->>DB: Prisma $transaction (games COMPLETED + elo_history + player_stats)
            Server-->>Red: game:result { winner, reason, eloDelta }
            Server-->>Black: game:result { winner, reason, eloDelta }
        end
    end
```

### 6.4. Disconnect Grace Period & Reconnect Recovery

- **Hybrid State Strategy:** Active games run inside an in-memory `Map<gameId, ActiveGame>` for fast move checks and clock monitoring, while every move updates `games` (`current_fen`, `current_turn`, `fen_half_move_clock`, `no_capture_half_moves`, `red_time_left_ms`, `black_time_left_ms`, `last_move_at`) and appends to `game_moves` (`state_after_move` JSONB preserving both independent move counters & repetition history) in PostgreSQL so restoring an online game restores both counters accurately (`AR-5`).
- **When a socket drops:**
  1. Server marks that player as `disconnected` inside `ActiveGame`, notifies the opponent (`game:opponent-disconnected { graceSeconds: 60 }`), and starts a 60-second grace timer.
  2. The active player's game clock keeps running normally.
  3. If the player reconnects (or reloads the browser) within 60 seconds and emits `game:reconnect { gameId }` (or opens the app and fetches `GET /api/games/active`), the server cancels the grace timer, binds their new socket to the room, notifies the opponent (`game:opponent-reconnected`), and sends the complete authoritative `game:state`.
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
        varchar username UK
        varchar email UK
        varchar password_hash
        text avatar_url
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
        text current_fen
        int fen_half_move_clock
        int no_capture_half_moves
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

### Critical Database Integrity Rules
- **Unique constraints:**
  - `users(LOWER(email))` and `users(LOWER(username))`
  - `rooms(room_code)` (active codes unique)
  - `game_moves(game_id, move_number)` — strictly orders moves and prevents duplicate move rows
  - `elo_history(game_id, user_id)` — physically prevents double Elo updates for the same match
- **Atomic Match Settlement:** Completing a match runs inside a single `prisma.$transaction(...)` that transitions `games.status` from `IN_PROGRESS` → `COMPLETED` (optimistic check `count === 1`), inserts `elo_history` (Ranked only), and updates `player_stats` (Ranked only).
- **P1 Tables (Deferred until P1 Milestones):** `friendships` (`requester_id`, `receiver_id`, `status`) and `reports` (`reporter_id`, `reported_user_id`, `game_id`, `reason`, `details`).

---

## 8. API & Realtime Event Contracts

### 8.1. REST API Endpoints (MVP)

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Server & PostgreSQL readiness probe |
| `POST /api/auth/register` | Public | Create account + initial `player_stats` (`elo=1000`) |
| `POST /api/auth/login` | Public | Verify credentials, issue Access JWT + HttpOnly Refresh cookie |
| `POST /api/auth/refresh` | Cookie | Rotate refresh token & issue new Access JWT |
| `POST /api/auth/logout` | Cookie / JWT | Revoke refresh token & clear cookie (`FR-003`) |
| `GET /api/users/me` | JWT | Current logged-in user + stats |
| `PATCH /api/users/me` | JWT | Update allowed profile fields (username, preset avatar) |
| `GET /api/users/:userId` | JWT | View another player's public profile & stats |
| `GET /api/games/active` | JWT | Check if user has an `IN_PROGRESS` match to rejoin on reload |
| `GET /api/games/history` | JWT | Paginated list of past matches with Elo delta (`FR-020`) |
| `GET /api/games/:gameId` | JWT | Single match detail & ordered move list |
| `GET /api/voice/ice-servers` | JWT | Return STUN + ephemeral TURN server credentials |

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
