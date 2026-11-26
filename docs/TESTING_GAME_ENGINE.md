# Xiangqi Game Engine — Testing Specification (`TESTING_GAME_ENGINE.md`)

> **Scope:** Automated unit test plan for `packages/xiangqi-engine` (`@xiangqi-social/xiangqi-engine`), aligned with [DECISIONS.md](./DECISIONS.md) (`DEC-02`, `DEC-03`, `DEC-11`, `D1–D6`, `AR-1–AR-5`) and [ARCHITECTURE.md](./ARCHITECTURE.md).
> **Test Runner:** Node.js native test runner (`node --test`, zero external test dependencies) + strict TypeScript compilation (`tsc --noEmit`).

---

## 1. Test Suite Architecture

```text
packages/xiangqi-engine/tests/
├── node-test.d.ts                 # Ambient Node test declarations
├── helpers.ts                     # Board builders, move sequence runners, assertion helpers
├── board-and-fen.test.ts          # 9x10 setup, 32 pieces, WXF FEN canonicalization & aliases
├── piece-moves.test.ts            # All 7 Xiangqi piece types + blocking, palace & river rules
├── check-and-safety.test.ts       # Facing generals, pins, Cannon self-screen, discovered & double check
├── repetition-and-priority.test.ts # AR-1..AR-4: exact cycle perpetual check, mutual draw before unilateral loss, alternating pieces, distinct cycles, 6-level priority
├── counters-and-snapshot.test.ts  # D3 & AR-5: fenHalfMoveClock vs noCaptureHalfMoves + save/restore persistence
└── notation-and-game.test.ts      # Turns, captures, Vietnamese notation, immutability, resign & draw offers
```

---

## 2. Exact Cycle Counting Reference (`AR-1` Interpretation 1)

For a repeated cycle `A → B → C → D → A`:
- **1st occurrence:** Initial cycle anchor (`A` first reached) — no warning.
- **2nd occurrence:** First repeated cycle (`A → B → C → D → A` completed once) — no warning.
- **3rd occurrence:** Second repeated cycle of the **exact same cycle** — triggers `PERPETUAL_CHECK_WARNING` (or `MUTUAL_PERPETUAL_CHECK_WARNING` if both players continuously check).
- **4th occurrence:** Third repeated cycle of the **exact same cycle** after warning — evaluates `DRAW_MUTUAL_REPETITION` first (both players violating), else `PERPETUAL_CHECK_LOSS` (unilateral violation).

**Exact Cycle Match Criteria:** A cycle matches only when **all four** match identically:
1. Normalized canonical WXF board positions in sequence.
2. Side-to-move order (`w`/`b`).
3. Move sequence (`from -> to` and moving piece).
4. Per-player checking behavior (`gaveCheck` sequence).

---

## 3. Mandatory Acceptance Test Matrix (`D1–D6` & `AR-1–AR-5`)

| Test ID | Requirement Ref | Scenario | Expected Engine Behavior |
|---|---|---|---|
| **T-01** | `D1`, `AR-1` | **Warning on the 3rd occurrence of the same cycle** | Repeating the exact same prohibited checking cycle (matching positions, turn order, move sequence, and checking behavior) to its **3rd occurrence** sets `repetitionWarning.type = 'PERPETUAL_CHECK_WARNING'` with `offendingColor`, while the match stays active (`status === 'CHECK'`) so the checking side can change their move. |
| **T-02** | `D1`, `AR-1` | **Loss on the 4th occurrence (one-sided perpetual check)** | Continuing the exact same prohibited checking cycle to its **4th occurrence** after the warning immediately ends the match with `status = 'PERPETUAL_CHECK_LOSS'`, `resultReason = 'PERPETUAL_CHECK_LOSS'`, and `winner = opponent`. |
| **T-03** | `D1`, `AR-1` | **Breaking cycle clears warning** | When the warned player chooses a different legal move breaking the prohibited cycle, `repetitionWarning` clears to `null` and the match continues normally. |
| **T-04** | `D1`, `AR-1` | **Different repeated cycles are NOT counted together** | Playing Cycle X (`A → B1 → C1 → D1 → A`, 2nd occurrence) followed by a different Cycle Y (`A → B2 → C2 → D2 → A` returning to `A` via different intermediate positions/moves) does **not** sum Cycle X and Cycle Y into a 3rd perpetual-check cycle occurrence; neither individual cycle triggers `PERPETUAL_CHECK_WARNING` or `PERPETUAL_CHECK_LOSS`. |
| **T-05** | `D1`, `AR-1` | **Arbitrary repeated position without continuous checking cycle** | A board position reached 3 times via an interrupted sequence (containing non-checking moves by the repeating side) is **not** classified as perpetual check — even if the 3rd arriving move gives check. |
| **T-06** | `AR-2` | **Both players continuously checking results in a draw** | When both Red and Black independently deliver check on every one of their moves within the same repeated cycle, the 3rd occurrence warns (`MUTUAL_PERPETUAL_CHECK_WARNING`) and the 4th occurrence ends with `status = 'DRAW'`, `resultReason = 'DRAW_MUTUAL_REPETITION'`, `winner = null`. |
| **T-07** | `AR-2`, `AR-4` | **Mutual repetition is evaluated BEFORE unilateral loss** | On the 4th occurrence of a cycle where both Red and Black violate perpetual check, the engine evaluates mutual perpetual check **first** and returns `DRAW_MUTUAL_REPETITION` — never falsely awarding `PERPETUAL_CHECK_LOSS` to whichever side happened to execute the closing ply. |
| **T-08** | `AR-2` | **Mixed check + chase NOT misclassified as mutual draw** | When Red continuously checks and Black chases an undefended piece without checking in the same cycle, MVP classifies ONLY Red's continuous check (`PERPETUAL_CHECK_WARNING` → `PERPETUAL_CHECK_LOSS`) and does **not** return `DRAW_MUTUAL_REPETITION`. |
| **T-09** | `AR-3` | **Two different checking pieces alternating (Chariot & Horse)** | A player delivering continuous check on every one of their moves in a repeated cycle by alternating a Chariot (`Xe`) and a Horse (`Mã`) is classified as continuously checking (3rd occurrence → `PERPETUAL_CHECK_WARNING`, 4th occurrence → `PERPETUAL_CHECK_LOSS`). |
| **T-10** | `AR-3` | **Normal check does not trigger perpetual-check detection** | A normal single check, or consecutive non-repeating checks (e.g., Chariot check followed by Horse check in non-repeating positions), sets `status = 'CHECK'` and `repetitionWarning = null`. |
| **T-11** | `D2` | **Neutral repetition (3rd warn → 4th draw)** | Repeating a neutral position with no prohibited check emits `REPETITION_DRAW_WARNING` on the 3rd occurrence (game continues) and ends with `status = 'DRAW'`, `resultReason = 'DRAW_REPETITION'` on the 4th occurrence. |
| **T-12** | `AR-4`, `D5` | **Checkmate takes priority (#1)** | A move that simultaneously delivers `CHECKMATE` and reaches `noCaptureHalfMoves === 100` (or a repeated cycle) terminates as `status = 'CHECKMATE'`, `resultReason = 'CHECKMATE'`, `winner = mover`. |
| **T-13** | `AR-4`, `D5` | **Stalemate takes priority (#2)** | A move that simultaneously causes `STALEMATE` (not in check, 0 legal moves) and reaches `noCaptureHalfMoves === 100` (or a repeated position) terminates as `status = 'STALEMATE'`, `resultReason = 'STALEMATE'`, `winner = mover` — distinct from `CHECKMATE`. |
| **T-14** | `AR-4` | **Repetition takes priority over move-limit draw (#3/#4/#5 > #6)** | Simultaneous triggers verify strict 6-level priority: `DRAW_MUTUAL_REPETITION` (#3) > `PERPETUAL_CHECK_LOSS` (#4) > `DRAW_REPETITION` (#5) > `DRAW_MOVE_LIMIT` (#6) — including a 4th neutral repetition occurring on half-move #100 resolving as `DRAW_REPETITION`. |
| **T-15** | `D3`, `AR-5` | **Soldier move resets `fenHalfMoveClock` but NOT `noCaptureHalfMoves`** | After non-capture moves (e.g., both at `6`), advancing a Red or Black Soldier (non-capture) resets `fenHalfMoveClock = 0` (reflected in FEN field 5) while `noCaptureHalfMoves` increments to `7`. |
| **T-16** | `D3`, `AR-5` | **Capture resets BOTH counters** | When the two counters diverge (e.g., `fenHalfMoveClock = 2`, `noCaptureHalfMoves = 9`), any capture resets BOTH `fenHalfMoveClock = 0` and `noCaptureHalfMoves = 0`. |
| **T-17** | `D3`, `AR-5` | **100-half-move no-capture draw** | 100 consecutive non-capture half-moves (including Soldier pushes where `fenHalfMoveClock < 100`) ends cleanly at `noCaptureHalfMoves === 100` with `status = 'DRAW'`, `resultReason = 'DRAW_MOVE_LIMIT'`. |
| **T-18** | `AR-5` | **Save and restore preserves both counters** | Serializing a `GameStateSnapshot` where `fenHalfMoveClock !== noCaptureHalfMoves` (e.g., `4` vs `37`) and restoring it preserves both exact counters, `positionHistory`, `cycleCounts`, and `repetitionWarning` without either counter overwriting the other. |
| **T-19** | `AR-5`, `D6` | **Standalone FEN defaults `noCaptureHalfMoves = 0` & WXF canonical normalization** | Loading `"rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 18 25"` sets `fenHalfMoveClock = 18` and `noCaptureHalfMoves = 0` (unless explicit metadata overrides it); starting FEN equals exact `rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR w - - 0 1`; `N/n`, `B/b`, `r` aliases parse and re-export normalized to WXF (`H/E`, `w/b`). |
| **T-20** | `D4` | **No automatic insufficient-material draw** | Endgames with only Generals (or Generals + Advisors/Elephants) remain `PLAYING` after legal moves; `agreeDraw()` ends with `DRAW_AGREED`. |

---

## 4. Core Piece, Safety & Notation Coverage

- **All 7 pieces (`piece-moves.test.ts`):** General (Red/Black 3×3 palaces, orthogonal only), Advisor (palace diagonals, center + 4 corners), Elephant (2-diagonal, home river side, 4-quadrant eye blocking), Horse (8 L-moves, 4 orthogonal leg blocks, corners), Chariot (orthogonal slide + friendly/enemy stop), Cannon (empty slide, capture over exact 1 friendly or enemy screen, blocked over 0 or 2+ screens), Soldier (Red/Black before river forward-only, after river forward+sideways never backward, enemy back rank sideways-only).
- **Check, Pins & Facing Generals (`check-and-safety.test.ts`):** Facing Generals direct prevention & sole-blocker pin, Chariot/Cannon/Horse pins, self-check by creating an enemy Cannon screen, discovered check, double check (General move only), `getCheckingPieces()`.
- **Turns, Captures, Notation & Immutability (`notation-and-game.test.ts`):** Red first, `WRONG_TURN` (`GAME_001`), `OUT_OF_BOUNDS`, `NO_PIECE`, `GAME_OVER` (`GAME_003`), capture tracking, Vietnamese notation (`P2-5`, `M8.7`, `X1.1`, same-file `Pt`/`Ps`), strict immutability of prior `GameState` & `Board`.
