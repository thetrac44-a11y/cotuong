# Xiangqi Social — Product & Technical Decisions (`DECISIONS.md`)

> **Purpose:** This document records every important product and engineering decision made before coding begins. It resolves gaps, conflicts, and open questions from [PRD.md](./PRD.md) while staying strictly aligned with [AGENTS.md](../AGENTS.md).
>
> **How to use this file:** Whenever a rule, architecture choice, or default value needs to change later, update the relevant decision here (or add a new `DEC-XX` entry) instead of silently diverging in code.

---

## 1. PRD Audit Summary (Issues Resolved by These Decisions)

Before locking in decisions, we audited [PRD.md](./PRD.md) against [AGENTS.md](../AGENTS.md) and identified the following conflicts, missing details, and ambiguities:

| Code | Type | Issue Found in PRD | Resolved By |
|---|---|---|---|
| **C-01** | Conflict | Resign (`FR-026`) and Draw Offer (`FR-025`) are listed as **P1**, yet required inside **P0** Match Completion (`FR-011`), Socket Events (§10.4), Analytics (§14), and MVP Testing (§15.1). | [DEC-05](#dec-05-mvp-scope-reconciliation) |
| **C-02** | Conflict | Basic W/L/D stats (`FR-022`) are listed as **P1**, yet required inside **P0** Profile (`FR-004` / `AC-012`). | [DEC-05](#dec-05-mvp-scope-reconciliation) |
| **C-03** | Conflict | Roadmap (§17) places Multiplayer & Voice before Authentication, while Business Rule `BR-015` forbids unauthenticated users from playing. | [DEC-06](#dec-06-authentication-strategy--build-order-oq-07) |
| **C-04** | Conflict | Sitemap (§5.1) shows `Quick Match` in Lobby, whereas Matchmaking (§6.3, §7.5) only defines `Ranked` and `Casual`. | [DEC-05](#dec-05-mvp-scope-reconciliation) |
| **C-05** | Hygiene | `AGENTS.md` expects `docs/PRD.md`, whereas the workspace originally stored the PRD at `docs/writing-block.md`. | Copied to `docs/PRD.md` |
| **M-01** | Missing | Section 7 lacks detailed specs/ACs for P0 items `FR-003` (Logout), `FR-008` (1v1 Online Play), `FR-009` (Move Sync), and `FR-018` (Reconnect). | [DEC-04](#dec-04-server-authoritative-game-loop--idempotency), [DEC-06](#dec-06-authentication-strategy--build-order-oq-07), [DEC-08](#dec-08-game-clock-disconnect--reconnect-policy-oq-06) |
| **M-02** | Missing | Socket events table (§10.4) omits `room:ready`, `room:leave`, `room:expired`, disconnect/reconnect notifications, and voice session events (`voice:join`, `voice:leave`, `voice:mute-state`). | Documented in [ARCHITECTURE.md](./ARCHITECTURE.md) |
| **M-03** | Missing | Database schema (§11.1) lacks `refresh_tokens`, room expiration/guest/time-control fields, game clock/snapshot/`result_reason` fields, move notation fields, and DB unique constraints. | [DEC-11](#dec-11-database-schema-refinements) |
| **M-04** | Missing | Analytics (§14) defines 14 events without specifying where they are recorded. | [DEC-13](#dec-13-ui-language-responsive-web--mvp-analytics-oq-09-oq-10) |
| **M-05** | Missing | Voice (§7.6) requires a TURN server without specifying credential handling or hosting approach. | [DEC-10](#dec-10-isolated-webrtc-voice-chat--turn-strategy-oq-08) |
| **U-01..U-08** | Unclear | Xiangqi stalemate/repetition rules (`OQ-01`), auth validation rules, editable profile fields, room code/TTL, matchmaking Elo window, clock behavior during disconnect, asymmetric voice, and stats scope. | [DEC-02](#dec-02-xiangqi-mvp-rule-set-oq-01) through [DEC-12](#dec-12-profile-editing--avatars-in-mvp) |
| **C-06** | Conflict (Pre-M3 Audit) | PRD §11.1 `users` table only defines `username` + `avatar_url`, and old `DEC-12` allowed editing `username`, whereas the UI ([ProfilePage.tsx](../client/src/features/profile/ProfilePage.tsx)) separates stable `@username` from editable `displayName` (max 30) and 5 Hanzi preset avatars; `GET /api/users/:userId` also conflicted with username-based profile URLs. | [DEC-11](#dec-11-database-schema-refinements), [DEC-12](#dec-12-profile-editing--avatars-in-mvp) |
| **M-06** | Missing (Pre-M3 Audit) | Prior docs lacked a Node.js production ESM build/export strategy (separate from Vite/Bundler), explicit Prisma functional-index migration rules for case-insensitive uniqueness, full `GameStateSnapshot` + `pending_draw_offer_by` restoration rules, and an 8-step atomic move transaction contract. | [DEC-04](#dec-04-server-authoritative-game-loop--idempotency), [DEC-06](#dec-06-authentication-strategy--build-order-oq-07), [DEC-08](#dec-08-game-clock-disconnect--reconnect-policy-oq-06), [DEC-15](#dec-15-typescript--esm-build-strategy--local-environment-p01-p04) |

---

## 2. Decision Index

| ID | Topic | PRD Ref | Status |
|---|---|---|---|
| **DEC-01** | npm Workspaces Monorepo Structure | `AGENTS.md` §2 | Approved |
| **DEC-02** | Xiangqi MVP Rule Set | `OQ-01`, `FR-007` | Approved |
| **DEC-03** | Board Representation, FEN & Move Notation | `FR-005`, `FR-020` | Approved |
| **DEC-04** | Server-Authoritative Game Loop, Atomic Moves & Snapshot Persistence | `BR-003`–`BR-007`, `FR-009` | Approved |
| **DEC-05** | MVP Scope Reconciliation (P0 vs P1) | §4.1, §5.1, `FR-011` | Approved |
| **DEC-06** | Authentication Strategy, Case-Insensitive Uniqueness & Build Order | `OQ-07`, `FR-001`–`003`, `BR-015` | Approved |
| **DEC-07** | Private Rooms & Matchmaking Parameters | `OQ-02`, `OQ-05`, `FR-012`–`014` | Approved |
| **DEC-08** | Game Clock, Disconnect, Reconnect & Full Snapshot Restoration | `OQ-06`, `FR-010`, `FR-018` | Approved |
| **DEC-09** | Elo Formula, Stats Scope & Idempotent Updates | `OQ-03`, `OQ-04`, `FR-019` | Approved |
| **DEC-10** | Isolated WebRTC Voice Chat & TURN Strategy | `OQ-08`, `FR-015`–`017`, `BR-010`–`012` | Approved |
| **DEC-11** | Database Schema Refinements | §11.1, §11.2 | Approved |
| **DEC-12** | User Profile Data Model, Preset Avatars & Profile API Boundaries | `FR-004` (`AC-010`–`AC-013`) | Approved |
| **DEC-13** | UI Language, Responsive Web & MVP Analytics | `OQ-09`, `OQ-10`, §14 | Approved |
| **DEC-14** | Engineering Quality Gates & Dependency Policy | `AGENTS.md` §§2, 4, 8 | Approved |
| **DEC-15** | TypeScript / ESM Build Strategy & Local Environment (`P0.1`, `P0.4`) | `AGENTS.md` §§2, 3, 4, 8 | Approved |

---

## 3. Detailed Decisions

### DEC-01: npm Workspaces Monorepo Structure

- **Context:** `AGENTS.md` requires strict separation between Frontend, Backend, Game Engine, and Voice modules, while avoiding duplicated code and unnecessary dependencies.
- **Decision:** Use standard **npm workspaces** (built into npm; no Turborepo/Nx needed) with 4 workspaces:
  1. `packages/xiangqi-engine` — Pure TypeScript chess rules with **zero** runtime dependencies.
  2. `packages/shared` — Shared TypeScript types, error codes (`AUTH_001`, `GAME_002`, etc.), Socket.IO event contracts, and default constants.
  3. `server` — Node.js + Express + Socket.IO + Prisma backend.
  4. `client` — React + TypeScript + Vite + Tailwind CSS frontend.
- **Why (Beginner-Friendly):** Both the browser (to highlight legal moves when you click a piece) and the server (to verify moves officially) need the exact same Xiangqi rules. Putting the rules in `packages/xiangqi-engine` lets both share one tested codebase without copy-pasting code, while keeping UI and database details completely outside the chess engine.

---

### DEC-02: Xiangqi MVP Rule Set (`OQ-01` — D1–D5 & AR-1–AR-5)

- **Context:** `AGENTS.md` §5 explicitly states *"Never invent or assume unspecified chess rules"*, and PRD `OQ-01` requires locking down a single Xiangqi rule set before Ranked launches.
- **Decision:** MVP v1.0 implements **Xiangqi Social Rule Set v1.0 (Simplified MVP Rule Set)** — explicitly documented as a deterministic simplified MVP rule set and **not** claiming full WXF / Vietnamese tournament-rule compliance:
  1. **Board & Starting Order:** Standard 9 vertical files × 10 horizontal ranks (90 intersections), river between rank 4 and rank 5, 3×3 palaces for Red and Black, 32 pieces. **Red (Đỏ) always moves first.**
  2. **Piece Movement:** Standard rules for all 7 piece types:
     - **Tướng (General):** 1 step orthogonally inside its 3×3 palace.
     - **Sĩ (Advisor):** 1 step diagonally inside its 3×3 palace.
     - **Tượng (Elephant):** 2 steps diagonally, cannot cross the river, blocked if the diagonal midpoint ("elephant eye") is occupied.
     - **Mã (Horse):** 1 step orthogonally + 1 step diagonally outward, blocked if the orthogonal adjacent point ("horse leg") is occupied.
     - **Xe (Chariot):** Any number of unobstructed intersections orthogonally.
     - **Pháo (Cannon):** Moves like a Chariot without capturing; to capture, must jump over **exactly one** intervening piece ("screen") of either color.
     - **Tốt (Soldier):** 1 step forward before crossing the river; 1 step forward or sideways after crossing the river; never backward.
  3. **Facing Generals (Lộ mặt tướng):** The two Generals may never stand on the same vertical file with zero pieces between them. Any move that creates this condition is **illegal**.
  4. **Self-Check Prevention:** A player may never make a move that leaves or puts their own General in check.
  5. **D5 — Checkmate (Chiếu bí) & Stalemate (Khốn bí / Hết nước đi):**
     - A player with **zero legal moves loses immediately**, whether or not their General is currently in check.
     - The engine explicitly distinguishes both outcomes in `status` and `resultReason`:
       - General in check + 0 legal moves → `CHECKMATE` (`winner = opponent`).
       - General not in check + 0 legal moves → `STALEMATE` (`winner = opponent`).
  6. **D1, AR-1, AR-2, AR-3 — Perpetual Check (Chiếu dai) & Mutual Perpetual Check:**
     - A player who continuously checks must change their move.
     - **Exact Cycle-Based Counting (`AR-1` — Interpretation 1):** Count occurrences of the **exact same repeated cycle** — NOT arbitrary occurrences of an individual board position. A matching cycle MUST match all 4 properties:
       1. Normalized canonical WXF board positions in exact sequence.
       2. Side-to-move order (`w`/`b`) at each step.
       3. Exact move sequence (`from -> to` and moving piece).
       4. Per-player checking behavior (`gaveCheck` sequence for each side in the cycle).
       - Different repeated cycles returning to the same board position are tracked independently and **must not** be counted together.
     - **Occurrence Progression (`A → B → C → D → A`):**
       - **1st occurrence:** Initial cycle anchor (`A` first reached).
       - **2nd occurrence:** First repeated cycle (`A → B → C → D → A` completed once; no warning yet).
       - **3rd occurrence:** Second repeated cycle of the exact same cycle → trigger warning (`PERPETUAL_CHECK_WARNING` for one-sided check; `MUTUAL_PERPETUAL_CHECK_WARNING` when both sides continuously check).
       - **4th occurrence:** Third repeated cycle of the exact same cycle after warning → evaluate mutual violation first:
         1. If **both** players violate perpetual check in the same repeated cycle → end in **Draw (`DRAW_MUTUAL_REPETITION`)**.
         2. If **only one** player violates it → checking side **loses (`PERPETUAL_CHECK_LOSS`, `winner = opponent`)**.
     - **Alternating Checking Pieces (`AR-3`):** The checking piece does **not** need to remain the same. If **every** move made by one player within the repeated cycle gives check (e.g., alternating Chariot and Horse checks), that player is classified as continuously checking. An actual repeated cycle is required (normal single or non-repeating checks never trigger perpetual-check detection).
     - **Mutual Perpetual Check Scope (`AR-2`):** Mutual perpetual check (`DRAW_MUTUAL_REPETITION`) is **always evaluated before unilateral `PERPETUAL_CHECK_LOSS`**. It is **not** applied to mixed perpetual-check + perpetual-chase situations that MVP does not classify (deferred to P1.5).
  7. **D2 — Perpetual Chase (Trường tróc) & Neutral Repetition (Simplified MVP Rule):**
     - Full WXF / Vietnamese perpetual-chase (`trường tróc` / `đuổi dai`) arbitration is **deferred to Post-MVP (`P1.5`)**.
     - In MVP, the engine tracks repeated positions and move history, detects perpetual check per D1/AR-1–AR-3, and applies a simplified neutral repetition rule when no prohibited repetition has been identified:
       - **3rd occurrence** of a neutral repeated position → emit warning (`REPETITION_DRAW_WARNING`).
       - **4th occurrence** of a neutral repeated position (without prohibited repetition) → automatic **Draw** (`status = 'DRAW'`, `resultReason = 'DRAW_REPETITION'`).
  8. **D3 & AR-5 — Dual Independent Move Counters & 100-Half-Move No-Capture Limit:**
     - Maintain **two strictly separate counters** that must **never overwrite each other**:
       1. **`fenHalfMoveClock`:** Resets to `0` on a **capture OR a Soldier (`SOLDIER`/`P`) move**; increments `+1` on all other valid moves; serialized in FEN field 5 per WXF Xiangqi FEN metadata semantics.
       2. **`noCaptureHalfMoves`:** Resets to `0` **ONLY on a capture**; increments `+1` on every other valid move **including Soldier moves**; triggers automatic **Draw (`DRAW_MOVE_LIMIT`)** at **100 half-moves (50 complete moves)**.
     - **Persistence & Restore (`AR-5`):** Both counters MUST be persisted in saved game state (and PostgreSQL `games` / `game_moves` snapshots), and restoring an online game MUST restore both counters accurately. Loading a standalone FEN defaults `noCaptureHalfMoves` to `0` unless explicit metadata is supplied.
     - **Separate Post-MVP Tournament Requirement (`P1.5`):** The Vietnamese Xiangqi tournament rule's special limit/exclusion on counted checking moves during non-capture counting is documented separately for P1.5 and not conflated with the MVP 100-half-move counter.
  9. **D4 — Insufficient Material:**
     - Automatic material-based draw detection is **not implemented** in Milestone 2 / MVP.
     - Players resolve deadlocked endgames via Mutual Draw offers (`DRAW_AGREED`) or the configured draw conditions (`DRAW_MUTUAL_REPETITION`, `DRAW_REPETITION`, `DRAW_MOVE_LIMIT`).
  10. **AR-4 — Final 6-Level Deterministic Termination Priority:**
      When multiple end conditions are detected on the same accepted move, evaluate deterministically in this exact 6-level priority order (mutual perpetual check is always evaluated before unilateral perpetual-check loss):
      1. `CHECKMATE`
      2. `STALEMATE`
      3. `DRAW_MUTUAL_REPETITION`
      4. `PERPETUAL_CHECK_LOSS`
      5. `DRAW_REPETITION`
      6. `DRAW_MOVE_LIMIT`
- **Explicit Acceptance Criteria (D1–D5 & AR-1–AR-5):**
  - `AC-D1 / AC-AR1`: Cycle occurrences follow Interpretation 1 (`1st` initial → `2nd` first repeat → `3rd` emits `PERPETUAL_CHECK_WARNING` → `4th` awards `PERPETUAL_CHECK_LOSS`); matching requires identical normalized board positions, side-to-move order, move sequence, and per-player checking behavior; different repeated cycles are never summed together; normal checks never trigger perpetual check.
  - `AC-AR2`: When both players independently check on every move of the same repeated cycle, mutual check is evaluated **before** unilateral loss and ends in `status = 'DRAW'`, `resultReason = 'DRAW_MUTUAL_REPETITION'`, `winner = null` (never applied to unclassified mixed check/chase positions).
  - `AC-AR3`: Two different alternating checking pieces (e.g., Chariot + Horse) within an actual repeated cycle classify as continuous checking for the offending side.
  - `AC-AR4`: Simultaneous triggers resolve strictly as `1. CHECKMATE > 2. STALEMATE > 3. DRAW_MUTUAL_REPETITION > 4. PERPETUAL_CHECK_LOSS > 5. DRAW_REPETITION > 6. DRAW_MOVE_LIMIT`.
  - `AC-D2`: Repeated positions & move history are tracked; neutral 3rd occurrence emits `REPETITION_DRAW_WARNING` without ending the game; neutral 4th occurrence ends in `DRAW` (`DRAW_REPETITION`); simplified MVP scope is explicitly documented with full chase deferred to P1.5.
  - `AC-D3 / AC-AR5`: Soldier move resets `fenHalfMoveClock` to `0` while incrementing `noCaptureHalfMoves`; capture resets BOTH counters to `0`; `noCaptureHalfMoves === 100` ends in `DRAW` (`DRAW_MOVE_LIMIT`) when no higher-priority condition applies; neither counter ever overwrites the other; save/restore preserves both counters; standalone FEN import defaults `noCaptureHalfMoves = 0` unless explicit metadata is provided.
  - `AC-D4`: Minimal-material positions remain `PLAYING` (no automatic material draw in M2); manual `agreeDraw` ends cleanly with `DRAW_AGREED`.
  - `AC-D5`: 0 legal moves while in check yields `CHECKMATE` (loss); 0 legal moves while not in check yields `STALEMATE` (loss); both are distinct in `GameState.status` and `GameState.resultReason`.
- **Why:** Provides deterministic, transparent, fair Xiangqi rules for MVP while honoring authentic Chinese chess mechanics and cleanly scoping full WXF/Vietnamese tournament chase & counted-check arbitration to P1.5.

---

### DEC-03: Board Representation, Canonical WXF Xiangqi FEN & Move Notation (D6 & AR-5)

- **Context:** We need a clean internal format for the engine, a compact database snapshot format using authentic WXF Xiangqi conventions (not Western chess FEN), and readable move history for Vietnamese players.
- **Decision:**
  - **Coordinates:** Zero-indexed `{ row: 0..9, col: 0..8 }` where:
    - `row = 0` is **Black's back rank** (top of board from Red's view); `row = 9` is **Red's back rank** (bottom of board from Red's view).
    - `col = 0` is left-most file (from Red's view); `col = 8` is right-most file.
  - **D6 — Canonical WXF Xiangqi FEN:**
    - **Canonical Piece Letters (WXF):** `K` (General), `A` (Advisor), `E` (Elephant), `R` (Chariot), `C` (Cannon), `H` (Horse), `P` (Soldier). **Red = UPPERCASE**, **Black = lowercase**.
    - **Side to Move:** `w` for Red to move, `b` for Black to move.
    - **Canonical Starting FEN:** `rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1`
    - **Compatibility Input Aliases:** The FEN parser accepts `N`/`n` (Horse alias), `B`/`b` (Elephant alias), and optionally `r` (Red-to-move alias) on input, and **always normalizes exported FEN strings to canonical WXF format** (`H`/`E` and `w`/`b`).
    - **Independent Halfmove Counters (`AR-5`):** FEN field 5 carries `fenHalfMoveClock` (resets on capture **or** Soldier move; increments on other valid moves). The engine's 100-half-move no-capture draw counter (`noCaptureHalfMoves`, resets **only** on capture) is stored separately in `GameState` and persisted independently in DB snapshots; standalone FEN import defaults `noCaptureHalfMoves = 0` unless explicit metadata is passed.
  - **UI Display Notation:** Store both coordinate strings (`from_position: "7,1"`, `to_position: "7,4"`) AND formatted **Vietnamese Xiangqi notation** (e.g., `P2-5`, `M8.7`, `X1.1`) in `game_moves.notation` for clear display in Move History and future P1 Replay.
- **Explicit Acceptance Criteria (D6):**
  - `AC-D6`: `serializeFen(initialBoard)` outputs exact `rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1`; parser accepts canonical WXF FEN plus `N`/`n`, `B`/`b`, and `r` aliases; re-exporting any parsed alias FEN always outputs normalized canonical WXF letters and `w`/`b`; FEN field 5 reflects `fenHalfMoveClock` without ever overwriting `noCaptureHalfMoves`.
- **Why:** Canonical WXF Xiangqi FEN avoids Western chess piece-letter leakage (`N`/`B`), preserves compatibility with external Xiangqi tools on import, keeps FEN metadata cleanly isolated from the 100-half-move no-capture counter, and makes unit test fixtures concise and readable.

---

### DEC-04: Server-Authoritative Game Loop & Idempotency

- **Context:** `AGENTS.md` §5 and PRD `BR-003`–`BR-007` mandate that the server validates every move and decides every outcome. PRD §12.3 also requires handling duplicate socket events safely, ensuring crash-safe consistency between PostgreSQL, in-memory state, and broadcast events.
- **Decision:**
  1. **Hybrid Authoritative State:** Active games run inside an in-memory `ActiveGameManager` on the backend for low-latency validation and clock tracking, backed by immediate atomic PostgreSQL writes (`game_moves` + full `games.current_snapshot`) on every accepted move.
  2. **Per-Game Serialization:** Per-game mutations (`game:move`, `game:resign`, `game:draw-offer`, `game:draw-response`, server `timeout`) execute sequentially in a per-`gameId` queue so two simultaneous events can never race or settle a match twice.
  3. **Atomic 8-Step Move Processing Transaction:** Every `game:move` request executes strictly in this order (full diagram in [ARCHITECTURE.md §6.3](./ARCHITECTURE.md#63-authoritative-atomic-move-processing-server-clock--match-settlement)):
     1. **Player Authorization:** Derive `userId` strictly from `socket.data.userId`, verify Zod payload, confirm `game.status === 'IN_PROGRESS'` (`GAME_003`), verify player membership (`red_player_id` or `black_player_id`), and verify turn ownership (`GAME_001`).
     2. **`expectedMoveNumber` Validation:** Compare against `currentMoveCount + 1`. If `expectedMoveNumber <= currentMoveCount` (duplicate/retried packet), do **not** re-apply or error — immediately resend the latest committed `game:state` to the caller. If `expectedMoveNumber > currentMoveCount + 1` (client out of sync), reject without mutating state and resend authoritative `game:state`.
     3. **Clock Check & Server-Side Engine Validation:** Deduct elapsed ms from `last_move_at` (if `<= 0`, route to atomic `TIMEOUT` settlement); run pure immutable `applyMove(state, from, to)` in `@xiangqi-social/xiangqi-engine`. On rejection (`!result.ok`), emit `game:move-rejected` (`GAME_001`–`GAME_003`) to the caller only without touching DB or memory.
     4. **Move Persistence (Inside `prisma.$transaction`):** Insert the move into `game_moves` (`UNIQUE(game_id, move_number)`) including full `state_after_move` JSONB.
     5. **Snapshot Persistence (Same `prisma.$transaction`):** Serialize the full `GameStateSnapshot` via `serializeGameState(result.state)` (including `fen`, `pieces`, `fenHalfMoveClock`, `noCaptureHalfMoves`, `fullMoveNumber`, `moveHistory`, `capturedPieces`, `status`, `winner`, `resultReason`, `repetitionWarning`, `positionHistory`, `positionCounts`, `cycleCounts`, `cycleLastCountedPly`) and write it to `games.current_snapshot` while clearing `pending_draw_offer_by = null`.
     6. **Game State Update & Conditional Settlement (Same `prisma.$transaction`):** Conditionally update `games` (`WHERE id = gameId AND status = 'IN_PROGRESS' AND move_count = expectedMoveNumber - 1`) updating `move_count`, `current_turn`, `current_fen`, both independent move counters, clocks, `last_move_at`, `current_snapshot`, and `pending_draw_offer_by`; assert affected count `=== 1`. If the engine returned a terminal outcome, transition `games.status = 'COMPLETED'`, record `result`, `result_reason`, `ended_at`, and (for Ranked) insert `elo_history` (`UNIQUE(game_id, user_id)`) + update `player_stats` in the **same** transaction.
     7. **Transaction Commit & Cache Update:** Wait for PostgreSQL commit to succeed; **only then** update `ActiveGameManager` in memory. On any error in Steps 4–6, PostgreSQL rolls back atomically, `ActiveGameManager` stays unchanged (or re-hydrates from DB on `P2002`/optimistic mismatch), and no phantom move is emitted.
     8. **Post-Commit Socket Broadcast:** Emit `game:move-accepted`, `game:state`, and (if ended) `game:result` **strictly after** Step 7 commits.
  4. **Client Role:** The frontend may call `@xiangqi-social/xiangqi-engine` **only** to highlight legal destination dots when a player selects a piece. The board state only officially advances when `game:state` arrives from the server.
- **Why:** Prevents cheating, eliminates double-move glitches on shaky Wi-Fi, guarantees zero phantom moves if a DB write fails, and keeps both players and PostgreSQL 100% consistent.

---

### DEC-05: MVP Scope Reconciliation

- **Context:** Several items in PRD §4.1 had conflicting priorities with Sections 5, 7, 10, 14, and 15.
- **Decision:**
  - **Promoted to P0 (MVP):**
    - `FR-026` **Resign (Đầu hàng)** — Essential for ending lost matches cleanly.
    - `FR-025` **Draw Offer (Đề nghị hòa)** — Essential for deadlocked Casual/Ranked games.
    - Basic **Wins / Losses / Draws / Total Games** display inside `FR-004` Profile (already backed by `player_stats`).
  - **Kept in P1 (Post-MVP):**
    - `FR-021` Leaderboard, `FR-022` Advanced Stats (win rate %, streaks, Elo history charts), `FR-023` Player Search, `FR-024` Friends, `FR-027` Rematch, `FR-028` Report Player, `FR-029` Move-by-Move Replay, and Forgot Password flow.
  - **Lobby Simplification:** Remove the ambiguous `Quick Match` button from the MVP Lobby. Present four clear actions matching §7.4–§7.5: **Đấu Xếp Hạng (Ranked)**, **Đấu Thường (Casual)**, **Tạo Phòng Riêng (Create Room)**, and **Vào Phòng Bằng Mã (Join Room)**.
- **Why:** Eliminates contradictions and guarantees every single P0 user flow can complete end-to-end without dead ends.

---

### DEC-06: Authentication Strategy & Build Order (`OQ-07`)

- **Context:** PRD §10.1 chooses **JWT + Refresh Token** with Email + Password (`OQ-07`), and `BR-015` requires authentication for playing matches. However, PRD §17 put Auth after Multiplayer.
- **Decision:**
  1. **Build Order:** Build **Pure Game Engine (M1)** and **Local Chessboard UI (M2)** first (zero auth needed), then build **Authentication & User DB (M3)** **before** Multiplayer Rooms (M4) and Voice (M8).
  2. **Validation & Case-Insensitive Uniqueness Policy (`P0.3`):**
     - `username`: 3–20 characters, allowed `a-z`, `A-Z`, `0-9`, `_`; trimmed on input; **original letter casing is preserved** in `users.username` for display (e.g., `@HoangAnh_XQ`), while case-insensitive uniqueness is enforced at the PostgreSQL layer via functional unique index `CREATE UNIQUE INDEX users_username_lower_uidx ON users (LOWER(username))`.
     - `email`: valid RFC-style format; **normalized via `trim().toLowerCase()` before persistence and lookup**; case-insensitive uniqueness is enforced at the PostgreSQL layer via functional unique index `CREATE UNIQUE INDEX users_email_lower_uidx ON users (LOWER(email))`.
     - **Concurrency Guarantee:** Do not rely solely on application-level `SELECT`-before-`INSERT` checks (vulnerable to TOCTOU races). Concurrent registrations with identical or case-variant `email`/`username` race safely into PostgreSQL, where the functional unique indexes guarantee at most one insert commits and all competing inserts fail with SQLSTATE `23505` (Prisma `P2002`). The auth service maps constraint violations deterministically (`users_email_lower_uidx` → HTTP `409` `AUTH_002`; `users_username_lower_uidx` → HTTP `409` `AUTH_003`).
     - `password`: minimum 8 characters, maximum 128 characters; hashed with `argon2` (`argon2id` preferred; `bcryptjs` cost ≥ 12 permitted fallback if native Windows build issues occur — subject to dependency approval).
     - Email verification is **skipped in MVP** to reduce infrastructure complexity (no SMTP server required yet).
  3. **Token Lifecycle:**
     - **Access Token (JWT):** Short-lived (15 minutes), kept in frontend memory (not `localStorage`, reducing XSS risk), sent via `Authorization: Bearer <token>` on REST requests and `socket.auth.token` on Socket.IO handshake.
     - **Refresh Token:** Opaque random token (7-day TTL), stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (in prod) cookie and stored **hashed** in PostgreSQL `refresh_tokens`. Rotated on refresh and deleted on **Logout (`FR-003`)**.
  4. **Logout Mid-Match (`FR-003`):** Logging out revokes the refresh token, closes the active Socket.IO connection, and if the user was inside an active match, triggers the normal disconnect grace period (opponent is notified).
  5. **Login Security:** Generic error message (`AUTH_001`) on wrong email or password so attackers cannot enumerate registered accounts; basic rate limiting on `/api/auth/login` and `/api/auth/register`.
- **Why:** Building Auth before Multiplayer avoids inventing fake guest IDs and throwing away socket/DB wiring later. Using HttpOnly cookies for refresh tokens is a beginner-friendly best practice that protects user sessions.

---

### DEC-07: Private Rooms & Matchmaking Parameters (`OQ-02`, `OQ-05`)

- **Context:** PRD §7.4 and §7.5 define Private Rooms and Matchmaking flows but leave specific numbers open.
- **Decision:**
  - **Private Rooms (`FR-012`, `FR-013`):**
    - Mode is always **Casual** (never affects Elo, per `OQ-05`).
    - **Room Code:** 6 uppercase alphanumeric characters drawn from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (excludes confusing `0/O/1/I`), generated with `crypto.randomBytes`.
    - **Host Options:** Time control (`10 phút` or `Không giới hạn`) and Host color (`Đỏ`, `Đen`, or `Ngẫu nhiên`).
    - **Waiting Expiration:** A `WAITING` room with only 1 player expires after **15 minutes** (configurable via `ROOM_TTL_MINUTES`), transitioning to `EXPIRED`.
    - **Start Flow:** Once Player 2 joins (`READY`), both players click **"Sẵn sàng" (Ready)** (`room:ready`). When both are ready, the server creates the `games` record and emits `game:start`.
  - **Matchmaking (`FR-014`):**
    - **One Active Entry Rule:** A user already in a queue OR already inside an `IN_PROGRESS` match cannot join a queue (`MATCH_001`).
    - **Ranked Mode:** 10 minutes per player, 0s increment (`OQ-02`). Initial Elo window `±100`, expanding by `+50` every `15 seconds` up to `±400`, then matching any waiting Ranked player after `60 seconds`.
    - **Casual Auto-Match:** Default **10 minutes per player** (prevents random opponents from abandoning the tab forever; untimed play remains available in Private Rooms with friends).
    - **Color Assignment:** 50/50 random Red/Black in both Ranked and Casual matchmaking.
- **Why:** Clear, configurable defaults let us write deterministic automated tests for matchmaking and room expiration.

---

### DEC-08: Game Clock, Disconnect & Reconnect Policy (`OQ-06`)

- **Context:** PRD §8.2 recommends a configurable 60-second reconnect window, while leaving clock behavior and Casual disconnect outcomes slightly open.
- **Decision:**
  1. **Server Clock Precision:** Track remaining times in milliseconds (`red_time_left_ms`, `black_time_left_ms`) plus `last_move_at`. On every turn switch (and via a lightweight server check timer), deduct elapsed time accurately. Clients render a smooth local countdown strictly synchronized to server values on each `game:state`.
  2. **Clock During Disconnect:** If a player disconnects during a timed match, **the active player's clock continues running** while the **60-second** (`RECONNECT_GRACE_SECONDS=60`) disconnect countdown ticks in parallel.
  3. **Grace Period Expiry:**
     - **Ranked:** Whichever expires first (the player's clock OR the 60s grace period) ends the match — disconnected player loses (`TIMEOUT` or `DISCONNECT_FORFEIT`) and Elo is updated.
     - **Casual:** If a player fails to reconnect within 60 seconds, the server marks the match `CANCELLED` (abandoned; no Elo change) and notifies the remaining player.
     - **Both Players Disconnect:** If both disconnect simultaneously and neither returns within 60 seconds, the match is marked `CANCELLED` (no Elo change).
  4. **Full Snapshot Persistence, Server Restart & Reconnect Recovery (`FR-018`):**
     - **FEN-Only Restoration Is Explicitly Forbidden:** A standalone FEN string cannot reconstruct persistent piece IDs (`pieces`), `noCaptureHalfMoves`, `moveHistory`, `positionHistory`, `positionCounts`, `cycleCounts`, `cycleLastCountedPly`, `repetitionWarning`, or `pending_draw_offer_by`. Restoring from FEN alone would silently break `AR-1`–`AR-5` repetition, perpetual-check, and 100-half-move draw rules.
     - **Authoritative Persistence:** Every committed move updates `games.current_snapshot` (complete JSONB output of `serializeGameState(state)` plus `snapshotVersion: 1`), `games.move_count`, `games.pending_draw_offer_by`, and clocks, while appending an immutable `game_moves` row (`state_after_move` JSONB). Standalone draw-offer actions (`game:draw-offer` / decline) persist `games.pending_draw_offer_by` immediately before emitting socket updates.
     - **Server Restart & Lazy Hydration:** When a game is missing from `ActiveGameManager` (e.g., after a server restart) and a player triggers `game:reconnect` or `GET /api/games/active` (or during startup hydration of `IN_PROGRESS` matches), the server reads the committed `games` row, verifies `current_snapshot` (cross-checking against the latest `game_moves` row if needed), reconstructs exact engine state via `restoreGameState(games.current_snapshot)`, restores `pendingDrawOfferBy = games.pending_draw_offer_by`, computes elapsed clock time from `last_move_at` (settling `TIMEOUT` atomically if expired), and re-attaches active timers.
     - **Page Refresh & Reconnect (`FR-018`):** When a logged-in user reloads or reconnects Socket.IO, the client calls `game:reconnect` (or `GET /api/games/active`). The server cancels their grace timer, rejoins their socket to the room, notifies the opponent (`game:opponent-reconnected`), and sends the complete authoritative `game:state` (FEN, pieces/history metadata, dual counters, `repetitionWarning`, clocks, and `pendingDrawOfferBy`).
- **Why:** Keeps clocks fair (prevents "disconnect stalling" in Ranked), survives server restarts without losing cycle-repetition or 100-half-move state, and gives genuine mobile/Wi-Fi hiccups a forgiving 60-second recovery window.

---

### DEC-09: Elo Formula, Stats Scope & Idempotent Updates (`OQ-03`, `OQ-04`)

- **Context:** PRD §7.7 specifies starting Elo `1000` and `K = 32` for MVP, and §11.2 forbids duplicate Elo updates.
- **Decision:**
  - **Formula:**
    $$E_A = \frac{1}{1 + 10^{(R_B - R_A)/400}}, \qquad R'_A = \max\left(100,\; \text{round}\big(R_A + 32 \cdot (S_A - E_A)\big)\right)$$
    where $S_A = 1$ (win), $0.5$ (draw), or $0$ (loss). Both players are updated from their pre-match ratings `(R_A, R_B)`.
  - **Elo Floor:** Minimum Elo is `100` (prevents discouraging negative numbers).
  - **Idempotency:** End-of-game settlement executes inside a single **Prisma `$transaction`**:
    1. Conditionally update `games` only if `status = 'IN_PROGRESS'` (returns affected count = 1; if 0, abort as already settled).
    2. Insert two rows into `elo_history` protected by a database `UNIQUE(game_id, user_id)` constraint.
    3. Update `player_stats` for both players in the same transaction.
  - **Stats Scope (`player_stats`):** `wins`, `losses`, `draws`, and `total_games` on `player_stats` count **completed Ranked matches** so profile statistics align 1:1 with Elo changes (Casual matches are still recorded and viewable in `games` Match History).
- **Why:** Database-level transaction + unique constraint guarantees 100% rating accuracy even if two end-of-game events fire milliseconds apart.

---

### DEC-10: Isolated WebRTC Voice Chat & TURN Strategy (`OQ-08`)

- **Context:** PRD §7.6 & `AGENTS.md` §6 require real-time 1v1 voice via WebRTC + Socket.IO signaling that **never** interferes with the chess match and never records audio.
- **Decision:**
  1. **Strict Module Isolation:** Voice code lives exclusively in `client/src/features/voice/` and `server/src/modules/voice/`. It imports nothing from `game/` or `xiangqi-engine`. The React voice panel is wrapped in its own `ErrorBoundary`.
  2. **Signaling Only on Backend:** Socket.IO verifies room membership and relays `voice:join`, `voice:leave`, `voice:offer`, `voice:answer`, `voice:ice-candidate`, and `voice:mute-state`. Audio bytes never touch our Node.js server.
  3. **Opt-In Privacy & Asymmetric Listening:**
     - Microphone always starts **Disabled** (never auto-requested on room load, per PRD §12.5).
     - To satisfy browser autoplay policies (especially iOS Safari), a player clicks a button to connect voice audio; they can keep their own mic muted (`recvonly` / muted track) while still hearing their opponent, and can locally **Mute Opponent** at any time without affecting the opponent's mic.
  4. **STUN / TURN Infrastructure:**
     - Local development uses public Google STUN (`stun:stun.l.google.com:19302`).
     - Staging & production MUST configure a **TURN server** (recommended for MVP: a managed free/low-cost TURN provider such as Cloudflare Calls TURN or Metered.ca, or self-hosted `coturn`).
     - Backend exposes an authenticated `GET /api/voice/ice-servers` endpoint returning time-limited ICE credentials from environment variables so TURN secrets are never hardcoded in frontend bundles.
  5. **Zero Recording:** Neither client nor server records or logs audio streams.
- **Why:** Testing with a real TURN server prevents the #1 real-world WebRTC surprise (works on home Wi-Fi, breaks on 4G/5G).

---

### DEC-11: Database Schema Refinements

- **Context:** Comparing PRD §11.1 against functional requirements, the M2.4 engine snapshot contract, and the Pre-M3 Backend Architecture Audit revealed missing columns, constraints, and migration rules needed for profiles, clocks, full repetition-safe reconnects, auth logout, and data integrity.
- **Decision:** Extend the PRD §11.1 base schema with these minimal, essential additions (full ER diagram in [ARCHITECTURE.md §7](./ARCHITECTURE.md#7-database-architecture-postgresql--prisma)):
  - **`users` refinements (`P0.2`, `P0.3`):**
    - `username` (`VARCHAR(20) NOT NULL`): stable unique account identifier preserving original letter casing; **not** editable via ordinary profile updates.
    - `display_name` (`VARCHAR(30) NOT NULL`): user-editable display name (initialized to `username` on registration).
    - `email` (`VARCHAR(255) NOT NULL`): stored trimmed and lowercased.
    - `avatar_preset` (`VARCHAR(32) NOT NULL DEFAULT 'red_general'`): validated preset identifier (`red_general | black_general | gold_cannon | jade_horse | amber_chariot`) enforced by Zod AND a PostgreSQL `CHECK` constraint.
    - `avatar_url` (`TEXT NULL DEFAULT NULL`): strictly reserved for future custom image URLs — **never** used to store preset identifiers.
    - **Case-insensitive uniqueness:** Enforced at PostgreSQL level via custom functional unique indexes `users_email_lower_uidx ON users (LOWER(email))` and `users_username_lower_uidx ON users (LOWER(username))`.
    - **Prisma Migration Maintenance Rule:** Because Prisma's schema DSL does not natively express `LOWER(...)` functional indexes or `CHECK` constraints, migrations adding or touching `users` MUST be generated with `npx prisma migrate dev --create-only`, manually include the `CREATE UNIQUE INDEX` and `CHECK` SQL, and every subsequent `prisma migrate dev` diff MUST be reviewed before applying so Prisma never emits an accidental `DROP INDEX` for `users_email_lower_uidx` or `users_username_lower_uidx`.
  - **New table `refresh_tokens`:** `id`, `user_id`, `token_hash` (`UNIQUE`), `expires_at`, `created_at` (enables secure logout & refresh token rotation).
  - **`rooms` additions:** `guest_id` (nullable UUID), `time_control_seconds` (nullable INT — null means untimed), `host_color` (`RED | BLACK | RANDOM`), `expires_at` (TIMESTAMP).
  - **`games` additions:** `result_reason` (`CHECKMATE | STALEMATE | PERPETUAL_CHECK_LOSS | TIMEOUT | RESIGN | DRAW_AGREED | DRAW_MUTUAL_REPETITION | DRAW_REPETITION | DRAW_MOVE_LIMIT | DISCONNECT_FORFEIT | CANCELLED`), `move_count` (INT, default `0`), `time_control_seconds`, `red_time_left_ms`, `black_time_left_ms`, `current_turn` (`RED | BLACK`), `current_fen` (TEXT), `fen_half_move_clock` (INT, default `0`), `no_capture_half_moves` (INT, default `0`), `pending_draw_offer_by` (`RED | BLACK | NULL`, nullable), `current_snapshot` (`JSONB NOT NULL` — full serialized `GameStateSnapshot` preserving all engine fields across restarts/reconnects), `last_move_at` (TIMESTAMP).
  - **`game_moves` additions:** `piece` (VARCHAR), `captured_piece` (VARCHAR nullable), `notation` (VARCHAR), `remaining_time_ms` (INT nullable), `state_after_move` (`JSONB NOT NULL`), plus `UNIQUE(game_id, move_number)`.
  - **`elo_history` constraint:** `UNIQUE(game_id, user_id)` to physically prevent duplicate rating updates.
  - **Deferred to P1:** `reports` table (`FR-028`) and `friendships` queries (`FR-024`) — keep schema lean until P1 milestones start.
- **Why:** Locking the profile columns, functional unique indexes, and full `GameStateSnapshot` storage before writing the first Prisma migration prevents breaking schema rewrites and guarantees race-free accounts and exact rule restoration across restarts.

---

### DEC-12: Profile Editing & Avatars in MVP

- **Context:** `FR-004` (`AC-010`–`AC-013`) allows users to view profiles and edit permitted fields. The existing frontend ([ProfilePage.tsx](../client/src/features/profile/ProfilePage.tsx), [Avatar.tsx](../client/src/components/ui/Avatar.tsx), [mockData.ts](../client/src/data/mockData.ts)) distinguishes `@username` from editable `displayName` and renders 5 Xiangqi Hanzi preset avatars.
- **Decision (`P0.2` & Profile API Boundaries):**
  1. **Account & Profile Fields:**
     - `username`: stable, immutable account identifier (`3..20` chars, `[a-zA-Z0-9_]`, case-insensitive unique, original casing displayed as `@username`). Ordinary profile updates **cannot** change `username`.
     - `display_name`: user-editable display name (`1..30` characters after `trim()`, no blank-only or control-character strings; defaults to `username` on registration).
     - `avatar_preset`: validated preset identifier from the exact 5-value allowlist defined in `@xiangqi-social/shared`:
       - `red_general` → Hanzi `帥`, tone `crimson`, label `Tướng Đỏ` *(default for new accounts)*
       - `black_general` → Hanzi `將`, tone `slate`, label `Tướng Đen`
       - `gold_cannon` → Hanzi `炮`, tone `gold`, label `Pháo Thủ`
       - `jade_horse` → Hanzi `傌`, tone `jade`, label `Mã Phi`
       - `amber_chariot` → Hanzi `俥`, tone `amber`, label `Xa Thần`
     - `avatar_url`: strictly reserved (`NULL` in MVP) for actual HTTPS image URLs if custom avatar uploads are added post-MVP. Preset identifiers are **never** encoded inside `avatar_url`.
  2. **Strict Profile API Boundaries (`M3B.3.1`–`M3B.3.2`):**
     - `GET /api/users/me` (JWT required): returns `CurrentUserDto` (`id`, `username`, `displayName`, `avatarPreset`, `avatarUrl`, `createdAt`, `playerStats`). Never returns `passwordHash`, refresh tokens, `email`, `updatedAt`, or internal DB fields.
     - `PATCH /api/users/me` (JWT required, self only): accepts **only** `{ displayName?, avatarPreset?, avatarUrl?: null }` validated with Zod `.strict()` (at least one field required). Under strict MVP policy, any non-null `avatarUrl` is rejected with HTTP `400 VALIDATION_001` (`avatar_url` remains `NULL` in MVP). Rejects any attempt to modify `username`, `email`, `password`, `id`, `role`, `elo`, `stats`/`playerStats`, or timestamps with HTTP `400`; returns updated `CurrentUserDto`.
     - `GET /api/users/:username` (JWT required in MVP; `401 AUTH_004` if unauthenticated): case-insensitive lookup on `LOWER(username)` returning `PublicProfileDto` (`id`, `username`, `displayName`, `avatarPreset`, `avatarUrl`, `createdAt`, `playerStats`) — strictly excludes `email`, `passwordHash`, `updatedAt`, and private account metadata; returns `404` (`USER_001`) if not found.
- **Why:** Aligns Backend schema 1:1 with the existing Vietnamese Profile UI, prevents account-identity churn or mass-assignment vulnerabilities, keeps `avatar_url` clean for future image uploads, and eliminates cloud-storage risk in MVP.

---

### DEC-13: UI Language, Responsive Web & MVP Analytics (`OQ-09`, `OQ-10`)

- **Context:** `AGENTS.md` §7 and `OQ-09` set Vietnamese as the default interface language; `OQ-10` targets Responsive Web only; PRD §14 lists 14 analytics events.
- **Decision:**
  1. **Vietnamese UI First:** All UI labels, error messages, chess piece tooltips, and status banners are written in clear Vietnamese and centralized in `client/src/locales/vi.ts` (making future English i18n easy without hardcoding strings everywhere).
  2. **Documentation Language:** Technical documentation in `docs/` (`DECISIONS.md`, `ARCHITECTURE.md`, `ROADMAP.md`) is maintained in beginner-friendly **English**, referencing Vietnamese UI labels where helpful.
  3. **Responsive Web Breakpoints:** Desktop (≥ 1024px sidebar + center board + right info panel), Tablet (768–1023px collapsible panels), Mobile (360–767px bottom/compact nav, full-width board with zero horizontal overflow, finger-friendly ≥ 44px voice buttons).
  4. **MVP Analytics (§14):** Implement a lightweight `analyticsService.track(eventName, metadata)` on the backend that writes structured JSON event logs (and optionally stores non-sensitive rows in an `analytics_events` table later) for all 14 PRD events — zero third-party ad trackers and zero voice content.

---

### DEC-14: Engineering Quality Gates & Dependency Policy

- **Context:** `AGENTS.md` §§2, 4, 8 set strict standards for code quality and milestone review.
- **Decision:**
  1. **TypeScript Strict Mode:** Enabled globally via `tsconfig.base.json` (`"strict": true`, `"noUncheckedIndexedAccess": true`).
  2. **Explicit Dependency Approval:** Before running `npm install` for any new major package (e.g., `express`, `socket.io`, `prisma`, `vitest`, `zod`, `argon2`, `tailwindcss`), list the packages and their purpose for user approval first.
  3. **Definition of Done for Every Milestone:**
     - Relevant unit/integration tests pass (`npm test`).
     - Zero TypeScript errors across all workspaces (`npm run typecheck`).
     - Browser preview verified on both desktop and mobile viewports for any UI milestone.
     - Explicit report of what was built, what was tested, and any remaining issues before moving to the next milestone.

---

### DEC-15: TypeScript / ESM Build Strategy & Local Environment (`P0.1`, `P0.4`)

- **Context:** [tsconfig.base.json](../tsconfig.base.json) currently sets `"module": "ESNext"` and `"moduleResolution": "Bundler"`, and `packages/xiangqi-engine` exports raw `./src/index.ts`. While Vite bundles `.ts` workspace imports seamlessly for the browser, plain Node.js production (`node server/dist/server.js`) cannot safely load raw TypeScript workspace files across `node_modules/@xiangqi-social/*` (Node throws `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` inside `node_modules/`).
- **Decision:**
  1. **Shared Strict Base + Runtime-Specific Module Configs:**
     - `tsconfig.base.json` keeps shared strict compiler options (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `isolatedModules`, `target: "ES2022"`).
     - `client/` keeps `"module": "ESNext"`, `"moduleResolution": "Bundler"`, `"noEmit": true` (bundled by Vite).
     - Node ESM emit workspaces (`packages/xiangqi-engine`, `packages/shared`, `server`) each use a dedicated `tsconfig.build.json` targeting `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"outDir": "dist"`, `"rootDir": "src"`, `"sourceMap": true`, and TypeScript 5.8's native `"rewriteRelativeImportExtensions": true` (automatically rewrites internal `./foo.ts` specifiers to `./foo.js` in emitted `dist/` without modifying chess rule logic or adding an extra bundler).
  2. **Package Export Strategy:**
     - Both `@xiangqi-social/xiangqi-engine` and `@xiangqi-social/shared` declare `"type": "module"`, `"main": "./dist/index.js"`, `"types": "./dist/index.d.ts"`, and `"exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js", "default": "./dist/index.js" } }`.
     - *(Note: For `packages/xiangqi-engine`, this is a packaging-only update to `package.json` + new `tsconfig.build.json` during M3A — zero changes to `src/` or `tests/`.)*
  3. **Exact Build Order:**
     1. `@xiangqi-social/xiangqi-engine` (`tsc -p tsconfig.build.json` → `dist/`)
     2. `@xiangqi-social/shared` (`tsc -p tsconfig.build.json` → `dist/`)
     3. `server` (`prisma generate && tsc -p tsconfig.build.json` → `dist/`)
     4. `client` (`tsc --noEmit && vite build` → `dist/`)
  4. **Development vs. Production Execution & Smoke Test:**
     - **Development:** `npm run dev:server` builds workspace packages (`build:packages`) and starts `tsx watch src/server.ts`.
     - **Production:** `NODE_ENV=production node server/dist/server.js` runs strictly on compiled `.js` ESM artifacts (`server/dist/`, `packages/shared/dist/`, `packages/xiangqi-engine/dist/`) — zero `tsx` and zero `.ts` loading at runtime.
     - **Mandatory Production Smoke Test:** Every backend release/milestone build verifies compiling via `npm run build`, booting `node server/dist/server.js` directly without `tsx`, verifying `GET /api/health` returns `200 OK` (`database: "connected"`), and confirming clean `SIGTERM` shutdown (`exit 0`).
  5. **Workspace, Docker PostgreSQL 16 & Environment Validation (`P0.4`):**
     - Root `package.json` expands `"workspaces"` to `["packages/*", "server", "client"]` and adds standardized `build:packages`, `dev:server`, `start:server`, `db:up`, `db:down`, `db:migrate`, `db:migrate:deploy`, `db:generate` scripts.
     - Local PostgreSQL runs via `docker-compose.yml` (`postgres:16-alpine`, bound exclusively to `127.0.0.1:5432`, persistent volume, `pg_isready` healthcheck).
     - `.env.example` documents all required/optional variables with safe non-working placeholders; `server/src/config/env.ts` validates `process.env` at startup via `zod` and fails fast on missing/weak/unsafe settings (e.g., `JWT_ACCESS_SECRET < 32` chars, `CORS_ORIGIN=*`, or `NODE_ENV=production` with `COOKIE_SECURE=false`) without ever printing secret values.
- **Why (Beginner-Friendly):** Separating "compile shared packages to real JavaScript (`dist/`)" from "run `server/dist/server.js` on plain Node.js" eliminates the most common TypeScript monorepo trap — code that works in Vite or `tsx` on your laptop but crashes immediately when deployed to a Node.js production server.
