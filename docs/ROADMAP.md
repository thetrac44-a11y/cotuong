# Xiangqi Social — Development Roadmap (`ROADMAP.md`)

> **Purpose:** Break the entire Xiangqi Social MVP into **small, testable, vertical milestones** so you can build, test, and verify progress step by step without getting overwhelmed.
>
> **Guiding Rules ([AGENTS.md](../AGENTS.md)):**
> - Work on **only one milestone at a time**.
> - Ask for approval before installing major dependencies.
> - Every milestone must pass TypeScript strict checks (`npm run typecheck`), automated tests (`npm test`), and browser preview verification (for UI changes) before moving to the next milestone.

---

## 1. Milestone Overview (MVP Path)

```mermaid
flowchart LR
    M0["M0: Foundation & Tooling"] --> M1["M1: Pure Xiangqi Engine"]
    M1 --> M2["M2: Responsive Chessboard UI"]
    M2 --> M3A["M3A: Backend Skeleton & DB"]
    M3A --> M3B["M3B: Auth & Profile"]
    M3B --> M4["M4: Private Rooms & 1v1 Sync"]
    M4 --> M5["M5: Clocks, Results & Elo"]
    M5 --> M6["M6: Reconnect Recovery"]
    M6 --> M7["M7: Matchmaking Queue"]
    M7 --> M8["M8: Isolated Voice Chat"]
    M8 --> M9["M9: History, Security & QA"]
```

| Milestone | Focus | PRD Coverage | Why This Order? |
|---|---|---|---|
| **M0** | Project Foundation & Vertical Skeleton | Infra setup | Verifies workspaces, strict TS, Vite, and test tooling before writing feature code *(completed for `client` + `xiangqi-engine`; backend infra finalized in M3A)*. |
| **M1** ✅ | Pure Xiangqi Game Engine (`M2.1`–`M2.4`) | `FR-007` | Completed (`71/71` tests PASS): pure zero-dependency TypeScript rules (`D1`–`D6`, `AR-1`–`AR-5`). |
| **M2** ✅ | Interactive Responsive Chessboard UI (`M2.5`) | `FR-005`, `FR-006` (local), §9.2 | Completed (`7/7` Final Acceptance Audit PASS, `15/15` client tests): desktop/tablet/mobile Game Room, audio & local actions. |
| **M3A** ⭐ | Backend Skeleton, Shared Contracts, Build Pipeline & Prisma DB | Infra, `DEC-15`, `P0.1`–`P0.4` | Establishes Node.js ESM production build, `@xiangqi-social/shared`, Docker PostgreSQL 16, Zod env validation, Prisma migrations & `/api/health` before Auth code. |
| **M3B** | Authentication & Profile APIs + Client Integration | `FR-001`–`004`, `BR-015` | Establishes real user accounts, JWT + HttpOnly refresh sessions, `display_name`/`avatar_preset` profiles, and protected routes **before** multiplayer. |
| **M4** | Private Rooms, 1v1 Move Sync, Resign & Draw | `FR-008`, `009`, `012`, `013`, `025`, `026` | Achieves the #1 MVP goal: two players on two devices completing a real server-validated match with atomic moves & full snapshot persistence. |
| **M5** | Server Game Clock, Match Settlement & Elo | `FR-010`, `011`, `019`, `FR-020` (save) | Adds Ranked 10-min clocks, timeout endings, atomic match persistence, and Elo updates. |
| **M6** | Disconnect Handling & Reconnect Recovery | `FR-018`, §8.2 | Makes matches resilient to mobile network drops and browser refreshes. |
| **M7** | Matchmaking Queue (Ranked & Casual) | `FR-014` | Enables automatic opponent finding with expanding Elo windows. |
| **M8** | WebRTC Voice Chat (Isolated Module) | `FR-015`–`017`, `BR-010`–`012` | Adds the core social differentiator cleanly on top of stable rooms without risking game logic. |
| **M9** | Match History UI, Security Hardening & Release QA | `FR-020` (UI), §12, §14, §16 | Completes Profile match history, analytics logging, rate limits, and verifies all 13 MVP Release Criteria. |

---

## 2. Current Next Implementation Milestone

> **Next Milestone (Pending Authorization): Milestone 3A (`M3A`) — Backend Skeleton, Shared Contracts, Build Strategy & PostgreSQL Foundation.**
>
> **Why?** Milestones **M1 (Xiangqi Engine `M2.1`–`M2.4`)** and **M2 (Responsive Game Room UI `M2.5`)** are complete and verified (`7/7` Final Acceptance Audit PASS). Separating **M3A** (NodeNext ESM build pipeline, `@xiangqi-social/shared`, Docker PostgreSQL 16, Zod env validation, Prisma schema + case-insensitive unique constraints, `/api/health`, production smoke test) from **M3B** (Auth & Profile APIs + Frontend integration) keeps each milestone small, cleanly verifiable, and safe before multiplayer (`M4`).

---

## 3. Detailed MVP Milestones (`M0` – `M9`)

### Milestone 0 (M0): Project Foundation & Vertical Skeleton *(Completed for `client` + `xiangqi-engine`; Backend completed in M3A)*

- **Goal:** Create the clean folder structure from [ARCHITECTURE.md](./ARCHITECTURE.md), verify TypeScript strict mode across all 4 workspaces, connect PostgreSQL via Prisma, and prove Frontend ↔ Backend communication works end-to-end.
- **Dependencies to Approve Before Starting:**
  - Root/Tooling: `typescript`, `vitest`, `tsx` (or `ts-node`)
  - Client: `react`, `react-dom`, `react-router-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`
  - Server: `express`, `cors`, `cookie-parser`, `dotenv`, `socket.io`, `prisma`, `@prisma/client`, `zod`
- **Tasks:**
  1. Initialize a dedicated Git repository inside `xiangqi-social` with `.gitignore` and `.env.example`.
  2. Configure root `package.json` (npm workspaces: `packages/*`, `server`, `client`) and `tsconfig.base.json` (`strict: true`).
  3. Scaffold `packages/xiangqi-engine` and `packages/shared` with minimal exports and error code definitions.
  4. Scaffold `server/` with Express + `GET /api/health` (checks PostgreSQL connectivity via Prisma) and basic Socket.IO server attach.
  5. Scaffold `client/` with Vite + React + Tailwind + React Router showing a clean Vietnamese placeholder Home page (`Xiangqi Social`) that fetches and displays backend health status (loading / success / error states).
  6. Add one passing Vitest sanity test in `packages/xiangqi-engine` and `server`.
- **Verification (Definition of Done):**
  - `npm run typecheck` passes with 0 errors across all 4 workspaces.
  - `npm test` passes.
  - `GET /api/health` returns `200 OK` with database connected.
  - Browser preview renders the Vietnamese landing placeholder cleanly on desktop and mobile widths.

---

### Milestone 1 (M1): Pure Xiangqi Game Engine (`packages/xiangqi-engine`)

- **Goal:** Implement 100% of **Xiangqi Social Rule Set v1.0** ([DEC-02](./DECISIONS.md#dec-02-xiangqi-mvp-rule-set-oq-01)) as pure, zero-dependency TypeScript functions.
- **PRD Coverage:** `FR-007` (Game Rules).
- **Tasks:**
  1. Define core types (`PieceColor`, `PieceRole`, `Piece`, `Coord`, `MoveRecord`, `Board`, `GameState`, `GameResultReason`, `RepetitionWarning`) and starting 9×10 setup.
  2. Implement canonical WXF Xiangqi FEN parser & serializer (`fen.ts`, starting FEN `rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1`, accepting `N`/`B`/`r` input aliases and always exporting normalized WXF letters `K,A,E,R,C,H,P` + `w`/`b`).
  3. Implement pseudo-legal move generators for all 7 pieces:
     - General (`general.ts`), Advisor (`advisor.ts`), Elephant (`elephant.ts` — eye block + river), Horse (`horse.ts` — leg block), Chariot (`chariot.ts`), Cannon (`cannon.ts` — jump screen capture), Soldier (`soldier.ts` — before/after river).
  4. Implement directional attack & **Facing Generals (Lộ mặt tướng)** detection (`attacks.ts`) and **Check (Chiếu tướng)** detection.
  5. Implement legal move filter preventing **self-check** and illegal facing generals.
  6. Implement game-end, warning, and simplified MVP repetition rules (explicitly documented as simplified MVP rules, not claiming full WXF/Vietnamese tournament compliance):
     - **Checkmate (Chiếu bí)** and **Stalemate (Khốn bí = Loss)** distinguished explicitly in `status` & `resultReason`.
     - **Perpetual Check (`D1`, `AR-1` Interpretation 1, `AR-3`):** Count occurrences of the **exact same repeated cycle** matching normalized board positions, side-to-move order, move sequence, and per-player checking behavior (different repeated cycles are never summed together); allow alternating checking pieces (e.g., Chariot + Horse); `1st` initial → `2nd` first repeat → `3rd` emits warning (`PERPETUAL_CHECK_WARNING` / `MUTUAL_PERPETUAL_CHECK_WARNING`) → `4th` resolves end condition.
     - **Mutual Perpetual Check (`AR-2`):** Always evaluated **before** unilateral `PERPETUAL_CHECK_LOSS`; if both players independently violate perpetual check in the same repeated cycle, end in **Draw (`DRAW_MUTUAL_REPETITION`)** (never applied to unclassified mixed check/chase situations).
     - **Neutral Repetition (`D2`, full chase deferred to P1.5):** Warn on **3rd occurrence**; automatic **Draw (`DRAW_REPETITION`)** on **4th occurrence** if no prohibited repetition was identified.
     - **Dual Independent Move Counters (`D3`, `AR-5`):** Maintain `fenHalfMoveClock` (resets on capture **or** Soldier move; WXF FEN field 5) and `noCaptureHalfMoves` (resets **only** on capture; increments on Soldier moves; automatic **Draw (`DRAW_MOVE_LIMIT`)** at `100` half-moves), persisted independently in saved/restored state with standalone FEN import defaulting `noCaptureHalfMoves = 0`.
     - **Final 6-Level Deterministic Termination Priority (`AR-4`):** `1. CHECKMATE` → `2. STALEMATE` → `3. DRAW_MUTUAL_REPETITION` → `4. PERPETUAL_CHECK_LOSS` → `5. DRAW_REPETITION` → `6. DRAW_MOVE_LIMIT`.
     - **Insufficient Material (`D4`):** No automatic material-based draw in MVP (use draw offers & configured draw conditions).
  7. Implement Vietnamese Xiangqi notation formatter (`notation.ts`, e.g., `P2-5`, `M8.7`) and serializable state snapshot save/restore preserving both independent move counters.
  8. Write comprehensive unit tests matching [TESTING_GAME_ENGINE.md](./TESTING_GAME_ENGINE.md) covering every piece, blocking edge cases, facing generals, pins, checkmate, stalemate-loss, exact-cycle perpetual check (3rd warn → 4th loss), mutual perpetual check (`DRAW_MUTUAL_REPETITION`), alternating Chariot/Horse checks, AR-4 priority order, Soldier/capture dual-counter independence, save/restore persistence, and WXF FEN round-trips/aliases.
- **Verification (Definition of Done):**
  - All unit tests pass (covering all 7 pieces + every special rule in `DEC-02`).
  - `packages/xiangqi-engine` has zero imports from React, Express, Socket.IO, or Prisma.
  - `npm run typecheck` passes with 0 errors.

---

### Milestone 2 (M2): Interactive Responsive Chessboard UI (Local Sandbox)

- **Goal:** Build a crisp, readable, Vietnamese-first Xiangqi chessboard and test its look, feel, and touch ergonomics on desktop, tablet, and mobile using local state powered by `xiangqi-engine`.
- **PRD Coverage:** `FR-005`, `FR-006` (UI interaction), §9.1–9.2 (Responsive UI).
- **Tasks:**
  1. Create responsive application shell (`app/Layout.tsx`) with Desktop sidebar, Tablet compact sidebar, and Mobile bottom navigation + Vietnamese string dictionary (`locales/vi.ts`).
  2. Build responsive SVG/CSS 9×10 chessboard (`features/game/Chessboard.tsx`) with river (`Sở Hà – Hán Giới`), palaces (diagonal lines), corner marks, and board flip support (so Black sees Black at bottom).
  3. Build traditional-meets-modern Red & Black Xiangqi piece components centered cleanly on intersections.
  4. Implement tap-to-select + tap-destination movement:
     - Highlight selected piece, legal destination dots/capture rings, last move (`from`/`to`), and check alert badge (`Chiếu tướng!`).
  5. Add a temporary local "Chơi thử cục bộ (Sandbox)" route wired directly to `xiangqi-engine` so you can play both sides locally and visually verify piece rules, move history list, and end-of-game banner.
- **Verification (Definition of Done):**
  - Browser preview verified on Desktop (1280px), Tablet (768px), and Mobile (375px) with **zero horizontal scroll**.
  - Clicking/tapping every piece shows accurate legal moves and blocks illegal moves.
  - `npm run typecheck` passes.

---

### Milestone 3A (M3A): Backend Skeleton, Shared Contracts, Build Strategy & PostgreSQL Foundation ⭐ *(Next Implementation Milestone — Awaiting Authorization)*

- **Goal:** Establish a clean, production-runnable Node.js ESM backend foundation, shared contracts workspace, local PostgreSQL 16 Docker setup, Zod environment validation, initial Prisma schema + case-insensitive unique constraints, and verified health/smoke tests — **without** touching completed M2.1–M2.5 game logic.
- **Architectural References:** [DEC-11](./DECISIONS.md#dec-11-database-schema-refinements), [DEC-12](./DECISIONS.md#dec-12-profile-editing--avatars-in-mvp), [DEC-15](./DECISIONS.md#dec-15-typescript--esm-build-strategy--local-environment-p01-p04), [ARCHITECTURE.md §§5.1–5.2, 7](./ARCHITECTURE.md).
- **Dependencies to Approve Before Starting M3A:**
  - `server` runtime: `express`, `cors`, `cookie-parser`, `dotenv`, `zod`, `@prisma/client`
  - `packages/shared` runtime: `zod`
  - `server` devDependencies: `prisma`, `tsx`, `@types/express`, `@types/cors`, `@types/cookie-parser`, `@types/node`
- **Tasks:**
  1. Update root `package.json` to add `"server"` to `"workspaces"` and standardized root scripts (`build:packages`, `build`, `dev:server`, `start:server`, `typecheck`, `test`, `db:up`, `db:down`, `db:migrate`, `db:migrate:deploy`, `db:generate`).
  2. Configure NodeNext ESM build & package exports (`tsconfig.build.json` + `exports` → `./dist/index.js` & `./dist/index.d.ts`) for `packages/xiangqi-engine` *(packaging config only; zero changes to `src/` or `tests/`)* and scaffold `packages/shared` (`error-codes.ts`, `avatar-presets.ts`, `api-contracts.ts`, `socket-events.ts`, `config-defaults.ts`).
  3. Add `docker-compose.yml` (`postgres:16-alpine` on `127.0.0.1:5432`, persistent volume, `pg_isready` healthcheck) and `.env.example` (plus update `.gitignore` for `**/.env*`, `!**/.env.example`).
  4. Scaffold `server/` (`package.json`, `tsconfig.json`, `tsconfig.build.json`, `src/config/env.ts` Zod validator, `src/lib/prisma.ts`, `src/app.ts`, `src/server.ts` with `GET /api/health` and graceful `SIGTERM` shutdown).
  5. Author initial Prisma schema (`users` with `username`, `display_name`, `email`, `password_hash`, `avatar_preset`, `avatar_url`; `refresh_tokens`; `player_stats`) and create initial migration via `--create-only` appending `users_email_lower_uidx`, `users_username_lower_uidx`, and `avatar_preset` `CHECK` constraint.
  6. Write automated M3A tests covering Zod env validation, PostgreSQL case-insensitive/concurrent uniqueness, `/api/health`, and the plain-Node.js production smoke test.
- **Independently Verifiable M3A Acceptance Criteria (`AC-M3A-01` – `AC-M3A-08`):**
  - **`AC-M3A-01` (Shared Package Compilation & Imports):** `npm run build:packages` emits `dist/index.js` + `dist/index.d.ts` for both `@xiangqi-social/xiangqi-engine` and `@xiangqi-social/shared`; `server` and `client` import shared constants/schemas/types cleanly; `npm run typecheck` passes with `0` errors across all 4 workspaces; existing `71` engine tests and `15` client tests continue to pass.
  - **`AC-M3A-02` (Backend Development Startup):** `npm run dev:server` boots via `tsx` without errors, logs only non-secret startup info, and serves `GET /api/health` (`200 OK`).
  - **`AC-M3A-03` (PostgreSQL Docker Startup):** `docker compose up -d postgres` reaches `healthy` status on `127.0.0.1:5432` and preserves committed rows across `docker compose restart postgres`.
  - **`AC-M3A-04` (Clean-Database Prisma Migration):** After `docker compose down -v && docker compose up -d postgres`, `npm run db:migrate:deploy` applies all migrations cleanly (`exit 0`) with zero manual SQL steps; `prisma validate` and `prisma generate` pass.
  - **`AC-M3A-05` (Database Uniqueness & Preset Constraints):** Automated DB tests verify PostgreSQL rejects case-variant duplicate `email` (`users_email_lower_uidx`), rejects case-variant duplicate `username` (`users_username_lower_uidx`) while preserving original `username` casing, permits **exactly 1** row under concurrent `Promise.all` registrations for the same case-variant identity, and rejects invalid `avatar_preset` values.
  - **`AC-M3A-06` (Environment Validation):** Automated unit tests verify `parseEnv()` accepts valid config and fails fast on missing `DATABASE_URL`/`JWT_ACCESS_SECRET`, secret length `< 32` or placeholder text, `CORS_ORIGIN=*`, `NODE_ENV=production` with `COOKIE_SECURE=false`, or `COOKIE_SAME_SITE=none` with `COOKIE_SECURE=false` — never printing raw secret values.
  - **`AC-M3A-07` (Health Endpoint):** `GET /api/health` returns `200` `{ status: "ok", database: "connected", timestamp }` when DB is up, and `503` `{ status: "error", database: "disconnected" }` with zero stack traces or DB credentials when DB is unreachable.
  - **`AC-M3A-08` (Production Build & Startup Smoke Test):** `npm run build` compiles all 4 workspaces in exact order (`xiangqi-engine` → `shared` → `server` → `client`) with `0` errors; launching `NODE_ENV=production node server/dist/server.js` directly with plain Node.js (no `tsx`, no workspace `.ts` loading) responds `200 OK` on `GET /api/health` and exits `0` cleanly on `SIGTERM`.

---

### Milestone 3B (M3B): Authentication, Profile APIs & Frontend Integration

- **Goal:** Implement real user accounts, secure JWT + HttpOnly Refresh Token sessions, strict Profile API boundaries, protected routes, and wire `LoginPage`, `RegisterPage`, and `ProfilePage` to the live backend.
- **PRD Coverage:** `FR-001` (Register), `FR-002` (Login), `FR-003` (Logout), `FR-004` (Profile + W/L/D counters), `AC-001`–`AC-013`, `BR-015`.
- **Additional Dependencies to Approve Before Starting M3B:** `argon2` *(fallback `bcryptjs` if native Windows build fails)*, `jsonwebtoken`, `@types/jsonwebtoken`, `express-rate-limit`.
- **Tasks:**
  1. Implement `server/src/modules/auth/`:
     - `POST /api/auth/register` (normalizes `email` via `trim().toLowerCase()`, preserves `username` casing, initializes `display_name = username` & `avatar_preset = 'red_general'`, creates `users` + `player_stats` with `elo = 1000` in a transaction, maps `P2002` on `users_email_lower_uidx` → `AUTH_002` and `users_username_lower_uidx` → `AUTH_003`).
     - `POST /api/auth/login` (generic `AUTH_001` on failure, sets HttpOnly Refresh cookie, returns 15m Access JWT).
     - `POST /api/auth/refresh` (rotates hashed refresh token) and `POST /api/auth/logout` (revokes refresh token & clears cookie).
     - Auth rate limiting + `zod` validation (including `password` length `8..128`).
  2. Implement `server/src/modules/profile/` enforcing strict Profile API boundaries ([DEC-12](./DECISIONS.md#dec-12-profile-editing--avatars-in-mvp)):
     - `GET /api/users/me` (JWT required, full own profile + stats, no `passwordHash`).
     - `PATCH /api/users/me` (JWT required, Zod `.strict()` allowing **only** `displayName` max 30 and validated `avatarPreset`; rejects `username`, `email`, `password`, `avatarUrl`, stats, or role fields with `400`).
     - `GET /api/users/:username` (JWT required, case-insensitive lookup, public profile projection excluding `email`, `404 USER_001` if missing).
  3. Implement frontend `services/api.ts` (in-memory Access JWT + `credentials: 'include'` auto-refresh), `AuthContext`, `ProtectedRoute`, and connect `LoginPage`, `RegisterPage` (add `maxLength={128}`), and `ProfilePage` (map `avatarPreset` ↔ `Avatar.tsx` presets).
  4. Write backend integration tests for register/login/refresh/logout, concurrent duplicate registration (`AUTH_002`/`AUTH_003`), protected routes, and forbidden-field rejection on `PATCH /api/users/me` (`AC-001`–`AC-013`).
- **Verification (Definition of Done):**
  - All Auth & Profile API tests pass (including concurrent duplicate registration, wrong credentials `AUTH_001`, expired token `AUTH_004`, and forbidden-field rejection on `PATCH /api/users/me`).
  - Browser preview verifies full flow: Register → Lobby → View/Edit `displayName` & `avatarPreset` → Refresh page (stays logged in) → Logout → Blocked from protected routes.

---

### Milestone 4 (M4): Private Rooms & Realtime 1v1 Multiplayer

- **Goal:** Enable **two authenticated players in two separate browser sessions** to create/join a private room, confirm ready, play a full server-validated Xiangqi match in real time with atomic move persistence and full snapshot storage, resign, or agree to a draw.
- **PRD Coverage:** `FR-006` (full server flow), `FR-008`, `FR-009`, `FR-012`, `FR-013`, `FR-025` (Draw Offer), `FR-026` (Resign), `AC-014`–`AC-018`, `AC-024`–`AC-027`.
- **Tasks:**
  1. Add `rooms`, `games` (with `move_count`, `pending_draw_offer_by`, `current_snapshot` JSONB, dual counters), and `game_moves` (`UNIQUE(game_id, move_number)`, `state_after_move` JSONB) models to Prisma schema and run migration (preserving `users` functional unique indexes). Implement Vietnamese `notation.ts` in `packages/xiangqi-engine` for `game_moves.notation`.
  2. Implement Socket.IO JWT handshake middleware (`socket.data.userId`) and room membership authorization guard.
  3. Implement `server/src/modules/rooms/`:
     - `room:create` (CSPRNG 6-char code, host color, Casual time control option, 15-min TTL expiration timer).
     - `room:join` (validate exists, not full `ROOM_002`, not expired `ROOM_003`, guest ≠ host).
     - `room:ready`, `room:leave`, transition to `game:start` when both ready.
  4. Implement `server/src/modules/game/` (`ActiveGameManager`):
     - Authoritative 8-step atomic `game:move` transaction ([DEC-04](./DECISIONS.md#dec-04-server-authoritative-game-loop--idempotency)): authorization → `expectedMoveNumber` idempotency → engine validation → `game_moves` insert → full `GameStateSnapshot` persistence → guarded `games` update → commit → post-commit broadcast (`game:move-accepted`, `game:state`, `game:result`).
     - `game:resign`, `game:draw-offer` (persisting `pending_draw_offer_by`), `game:draw-response`.
  5. Build Lobby Private Room UI (`Tạo phòng riêng`, 6-character room code validation aligned with `DEC-07`, room waiting screen with copyable Room Code & Ready toggle) and wire the Game Room chessboard to Socket.IO (`game:start`, `game:state`, `game:move-rejected`, `game:result`).
  6. Write realtime tests verifying turn enforcement, illegal move rejection, outsider spoofing rejection, duplicate move idempotency, transaction rollback safety, room full/expired errors, resign, and mutual draw.
- **Verification (Definition of Done):**
  - Automated Socket.IO integration tests pass.
  - Manual two-browser-window test: User A creates room → User B joins by code → both Ready → play moves back and forth (Red & Black views oriented properly) → illegal move rejected cleanly → checkmate/resign/draw shows official result modal (`UI-09`).

---

### Milestone 5 (M5): Server Game Clock, Match Settlement & Elo Rating

- **Goal:** Make matches competitive with accurate server-controlled game clocks, timeout endings, and atomic, idempotent Elo updates for Ranked games.
- **PRD Coverage:** `FR-010`, `FR-011`, `FR-019`, `FR-020` (persistence), `AC-019`–`AC-023`, `BR-007`–`BR-009`.
- **Tasks:**
  1. Add `elo_history` model (with `UNIQUE(game_id, user_id)`) to Prisma schema and run migration.
  2. Implement pure Elo calculator in `server/src/modules/ranking/` (`start=1000`, `K=32`, `floor=100`) with unit tests covering win, loss, draw, upset win, and floor clamping.
  3. Add server-managed millisecond clocks to `ActiveGameManager`:
     - Ranked: `10 phút / người` (0s increment); Casual: `10 phút` or `Không giới hạn`.
     - Server timeout watcher ends match with `TIMEOUT` immediately when active player's remaining ms reaches `0`.
  4. Implement atomic Prisma `$transaction` settlement when any game completes:
     - Guarded `IN_PROGRESS → COMPLETED` transition (prevents double settlement).
     - Insert `elo_history` & update `player_stats` for Ranked games only; Casual games never alter Elo.
  5. Build frontend synchronized Game Clock component (smooth visual tick synced to server `game:state` clocks, low-time warning state) and display Elo before/after delta on Match Result modal (`UI-09`).
- **Verification (Definition of Done):**
  - Unit tests for Elo math + integration tests for timeout victory, atomic settlement, and duplicate-settlement protection pass.
  - Browser preview confirms clocks stay synchronized across two tabs, timeout ends the match cleanly, and Ranked Elo updates exactly once while Casual Elo stays unchanged.

---

### Milestone 6 (M6): Disconnect Handling & Reconnect Recovery

- **Goal:** Ensure temporary network drops or page reloads do not ruin a match, fulfilling the 60-second reconnect grace rule.
- **PRD Coverage:** `FR-018`, §8.2, §12.3.
- **Tasks:**
  1. Implement `GET /api/games/active` so reloading the app detects any `IN_PROGRESS` match and offers/routes straight back into the Game Room.
  2. Implement per-player 60-second (`RECONNECT_GRACE_SECONDS`) disconnect timer in `ActiveGameManager`:
     - Emit `game:opponent-disconnected` with remaining grace seconds.
     - Keep active player's game clock running during disconnect.
     - Handle `game:reconnect` to cancel timer, rebind socket to room, emit `game:opponent-reconnected`, and send full `game:state` (board, moves, clocks, pending draw offer).
     - On grace expiry: Ranked → `DISCONNECT_FORFEIT` (loser forfeits, Elo updated); Casual → `CANCELLED` (abandoned, no Elo impact).
  3. Add frontend reconnect banners (`Đang kết nối lại...`, `Đối thủ mất kết nối — chờ 60s`) and automatic socket reconnect recovery.
  4. Write automated reconnect tests (reload mid-game, reconnect before 60s, Ranked forfeit after expiry, Casual cancel after expiry).
- **Verification (Definition of Done):**
  - Automated reconnect & timeout tests pass.
  - Manual test: Hard-refresh one player's browser mid-match → board, move history, and clocks restore accurately; close a Ranked player's tab past grace period → opponent wins and Elo updates.

---

### Milestone 7 (M7): Matchmaking Queue (Ranked & Casual)

- **Goal:** Allow players to click **Tìm trận** in the Lobby and get automatically paired into Ranked (Elo-matched) or Casual matches.
- **PRD Coverage:** `FR-014`, `AC-028`–`AC-031`, `BR-013`.
- **Tasks:**
  1. Implement `server/src/modules/matchmaking/`:
     - Separate in-memory queues for `RANKED` and `CASUAL`.
     - Enforce 1 active queue/match per `userId` (`MATCH_001`) and never match a user with themselves.
     - Periodic matcher loop (e.g., every 2 seconds): Ranked starts at `±100` Elo, widens `+50` every `15s` up to `±400`, then pairs any waiting player after `60s`; Casual pairs FIFO with 10-min default clock.
     - On match found: create room + `IN_PROGRESS` game (random 50/50 colors), remove both from queue atomically, emit `match:found` & `game:start`.
     - Auto-remove user from queue on `match:cancel` or socket disconnect.
  2. Build Lobby Matchmaking UI (`UI-04`) with searching spinner, elapsed search timer, and **Hủy tìm trận** button.
  3. Write unit/integration tests for Elo window expansion, cancellation, duplicate queue blocking (`MATCH_001`), and concurrent pair creation.
- **Verification (Definition of Done):**
  - Automated matchmaking tests pass (including widening Elo range and duplicate queue rejection).
  - Manual two-account browser test: Both search Ranked → automatically placed in same Game Room with 10:00 clocks → play and verify Elo update.

---

### Milestone 8 (M8): WebRTC Voice Chat (Isolated Module)

- **Goal:** Enable crystal-clear, privacy-first 1v1 voice chat inside Game Rooms using WebRTC + Socket.IO signaling, strictly isolated from gameplay.
- **PRD Coverage:** `FR-015`, `FR-016`, `FR-017`, `AC-032`–`AC-035`, `BR-010`–`BR-012`, §12.5.
- **Tasks:**
  1. Implement `server/src/modules/voice/`:
     - `GET /api/voice/ice-servers` returning STUN + configurable TURN credentials from env vars.
     - Room-authorized Socket.IO signaling relay (`voice:join`, `voice:leave`, `voice:offer`, `voice:answer`, `voice:ice-candidate`, `voice:mute-state`) with zero game-engine imports.
  2. Implement `client/src/features/voice/`:
     - Dedicated `useVoiceChat(roomId)` hook managing `RTCPeerConnection`, ICE candidates, audio tracks, and all 6 states (`Disabled`, `Requesting`, `Connecting`, `Connected`, `Muted`, `Failed`).
     - Opt-in mic button (Disabled by default), mute/unmute self (stops sending audio immediately), local-only **Tắt tiếng đối thủ (Mute Opponent)** toggle, active-mic visual indicator, and clear Vietnamese guidance when mic permission is denied (`VOICE_001`).
     - Wrap entire Voice UI in a `VoiceErrorBoundary` so no voice exception can ever crash the Game Room.
  3. Test failure isolation (denied mic, missing mic hardware, dropped ICE connection, reconnect) and cross-network audio via TURN relay.
- **Verification (Definition of Done):**
  - Backend tests verify non-members cannot send `voice:*` signaling events to a room.
  - Manual test across two devices/networks (including mobile + desktop): enable mic → hear/speak → mute self → mute opponent locally → deny mic permission (`VOICE_001`) while continuing to make chess moves uninterrupted.

---

### Milestone 9 (M9): Match History UI, Security Hardening & MVP Release QA

- **Goal:** Finish remaining MVP polish (Match History list, structured analytics events, security hardening) and verify every single item in PRD §16 (Release Criteria).
- **PRD Coverage:** `FR-020` (UI), §12 (NFRs), §13 (Error Handling), §14 (Analytics), §15 (Testing), §16 (13 Release Criteria).
- **Tasks:**
  1. Implement `server/src/modules/history/` (`GET /api/games/history`, `GET /api/games/:gameId`) and render Match History list (opponent, mode, result, Elo delta, date) on Profile (`UI-06`).
  2. Wire structured server-side analytics logger (`lib/analytics.ts`) for all 14 PRD §14 events (zero voice content).
  3. Security & error-handling audit: verify zero stack traces in API/socket errors, strict CORS, rate limits on auth/move/matchmaking, HTTPS/WSS deployment checklist.
  4. Full end-to-end QA pass across Chrome, Edge, Firefox, Safari, Desktop, Tablet, and Mobile (Android/iOS) checking all **13 Release Criteria** in [PRD.md §16](./PRD.md).
- **Verification (Definition of Done):**
  - All unit & integration tests pass; `npm run typecheck` clean; production build succeeds.
  - All 13 Release Criteria in PRD §16 verified and signed off!

---

## 4. Post-MVP Backlog (Do NOT Start Before M9 Passes)

### P1 — Should Have (Next Release Wave)
- **P1.1 – Match Replay (`FR-029`):** Step forward/backward and auto-play moves from stored `game_moves` on the Game History detail page.
- **P1.2 – Leaderboard & Enhanced Stats (`FR-021`, `FR-022`):** Ranked Elo leaderboard with pagination, player search, win-rate %, streaks, and Elo history chart.
- **P1.3 – Rematch (`FR-027`):** Post-game "Đấu lại" offer that swaps colors and creates a fresh game cleanly.
- **P1.4 – Social & Safety (`FR-023`, `FR-024`, `FR-028`):** Player search by username, Friendships (`NONE`/`PENDING`/`ACCEPTED`/`REJECTED`/`BLOCKED`), private room invite to friends, `reports` table & Report Player dialog.
- **P1.5 – Account Recovery & Advanced Xiangqi Rules:** Forgot Password flow (email provider), full WXF/Vietnamese perpetual-chase (`trường tróc` / `đuổi dai`) arbitration, and the Vietnamese Xiangqi tournament rule's special limit/exclusion on counted checking moves during the non-capture draw count.

### P2 — Future Vision (Long-Term)
- `FR-030` Multi-round Tournaments, `FR-031` Clubs, `FR-032`/`FR-033` AI Opponent & Position Analysis, `FR-034` Community Text Chat, `FR-035` Group Voice, `FR-036` Live Spectator Mode, `FR-037` Badges & Quests.
