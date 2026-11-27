import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyMove,
  createBoardFromPieces,
  createGameStateFromBoard,
  getPlacedPieces,
  restoreGameState,
  serializeGameState,
  type Coord,
  type GameState,
  type PieceColor,
  type PieceRole,
  type PlacedPiece,
} from '@xiangqi-social/xiangqi-engine';
import {
  createInitialSoundSyncTracker,
  planGameStateSounds,
  planInteractionSound,
} from '../src/features/audio/soundEventPlanner.ts';
import {
  acceptPendingDrawOffer,
  cancelResignConfirmation,
  confirmResignation,
  createInitialLocalGameControlState,
  declinePendingDrawOffer,
  getGameEndSummary,
  getRepetitionWarningNotice,
  handleSquareSelection,
  isMatchFinished,
  openResignConfirmation,
  requestDrawOffer,
  resetLocalGameControlState,
} from '../src/features/game/gameRoomState.ts';

let seq = 1;
function makePiece(
  color: PieceColor,
  role: PieceRole,
  row: number,
  col: number
): PlacedPiece {
  return {
    id: `m25-${color[0]}-${role[0]}-${seq++}`,
    color,
    role,
    hanzi: role[0] ?? 'X',
    vietnameseName: `${role} ${color}`,
    row,
    col,
  };
}

function playMoves(
  initial: GameState,
  moves: readonly (readonly [Coord, Coord])[]
): GameState {
  let state = initial;
  for (const [from, to] of moves) {
    const res = applyMove(state, from, to);
    assert.equal(res.ok, true);
    if (!res.ok) throw new Error(res.reason);
    state = res.state;
  }
  return state;
}

describe('M2.5 — Rules UI Formatting (Repetition Warnings, PERPETUAL_CHECK_LOSS & Draw Reasons)', () => {
  it('displays PERPETUAL_CHECK_WARNING and PERPETUAL_CHECK_LOSS distinctly from resignation', () => {
    const board = createBoardFromPieces([
      makePiece('BLACK', 'GENERAL', 0, 4),
      makePiece('RED', 'GENERAL', 9, 3),
      makePiece('RED', 'CHARIOT', 5, 0),
    ]);
    let state = createGameStateFromBoard(board, 'RED');
    state = playMoves(state, [[{ row: 5, col: 0 }, { row: 5, col: 4 }]]); // setup check

    const checkLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 4 }, { row: 0, col: 5 }],
      [{ row: 5, col: 4 }, { row: 5, col: 5 }],
      [{ row: 0, col: 5 }, { row: 0, col: 4 }],
      [{ row: 5, col: 5 }, { row: 5, col: 4 }],
    ];

    state = playMoves(state, checkLoop); // 2nd occurrence
    assert.equal(getRepetitionWarningNotice(state.repetitionWarning), null);

    // 3rd occurrence -> PERPETUAL_CHECK_WARNING notice
    state = playMoves(state, checkLoop);
    const warnNotice = getRepetitionWarningNotice(state.repetitionWarning);
    assert.ok(warnNotice !== null);
    assert.equal(warnNotice.type, 'PERPETUAL_CHECK_WARNING');
    assert.equal(warnNotice.tone, 'danger');
    assert.ok(warnNotice.title.includes('chiếu dai'));
    assert.ok(warnNotice.message.includes('Quân Đỏ'));
    assert.equal(isMatchFinished(state.status), false);

    // 4th occurrence -> PERPETUAL_CHECK_LOSS (must NOT fall back to resignation wording!)
    state = playMoves(state, checkLoop);
    assert.equal(state.status, 'PERPETUAL_CHECK_LOSS');
    assert.equal(state.resultReason, 'PERPETUAL_CHECK_LOSS');
    assert.equal(isMatchFinished(state.status), true);

    const summary = getGameEndSummary(state);
    assert.ok(summary !== null);
    assert.equal(summary.title, 'Đen thắng');
    assert.ok(summary.subtitle.includes('Chiếu dai'));
    assert.equal(summary.subtitle.includes('đầu hàng'), false);
  });

  it('displays MUTUAL_PERPETUAL_CHECK_WARNING and DRAW_MUTUAL_REPETITION distinctly from agreed draw', () => {
    const board = createBoardFromPieces([
      makePiece('BLACK', 'GENERAL', 0, 3),
      makePiece('RED', 'GENERAL', 9, 3),
      makePiece('RED', 'SOLDIER', 5, 3),
      makePiece('RED', 'CANNON', 0, 8),
      makePiece('BLACK', 'CHARIOT', 9, 8),
      makePiece('RED', 'CANNON', 0, 5),
      makePiece('BLACK', 'CANNON', 0, 6),
    ]);
    const mutualLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 0, col: 5 }, { row: 9, col: 5 }],
      [{ row: 0, col: 6 }, { row: 9, col: 6 }],
      [{ row: 9, col: 5 }, { row: 0, col: 5 }],
      [{ row: 9, col: 6 }, { row: 0, col: 6 }],
    ];

    let state = createGameStateFromBoard(board, 'RED');
    state = playMoves(state, mutualLoop); // 2nd
    state = playMoves(state, mutualLoop); // 3rd -> warning
    const warnNotice = getRepetitionWarningNotice(state.repetitionWarning);
    assert.ok(warnNotice !== null);
    assert.equal(warnNotice.type, 'MUTUAL_PERPETUAL_CHECK_WARNING');
    assert.ok(warnNotice.title.includes('song phương chiếu dai'));

    state = playMoves(state, mutualLoop); // 4th -> DRAW_MUTUAL_REPETITION
    assert.equal(state.resultReason, 'DRAW_MUTUAL_REPETITION');
    const summary = getGameEndSummary(state);
    assert.deepEqual(summary, {
      title: 'Hòa cờ',
      subtitle: 'Hòa do song phương chiếu dai',
    });
  });

  it('displays REPETITION_DRAW_WARNING, DRAW_REPETITION, and DRAW_MOVE_LIMIT with distinct Vietnamese reasons', () => {
    const board = createBoardFromPieces([
      makePiece('RED', 'GENERAL', 9, 3),
      makePiece('BLACK', 'GENERAL', 0, 5),
      makePiece('RED', 'CHARIOT', 5, 0),
      makePiece('BLACK', 'CHARIOT', 4, 8),
    ]);
    const neutralLoop: readonly (readonly [Coord, Coord])[] = [
      [{ row: 5, col: 0 }, { row: 5, col: 1 }],
      [{ row: 4, col: 8 }, { row: 4, col: 7 }],
      [{ row: 5, col: 1 }, { row: 5, col: 0 }],
      [{ row: 4, col: 7 }, { row: 4, col: 8 }],
    ];

    let repState = createGameStateFromBoard(board, 'RED');
    repState = playMoves(repState, neutralLoop); // 2nd
    repState = playMoves(repState, neutralLoop); // 3rd -> REPETITION_DRAW_WARNING
    const repWarn = getRepetitionWarningNotice(repState.repetitionWarning);
    assert.ok(repWarn !== null);
    assert.equal(repWarn.type, 'REPETITION_DRAW_WARNING');
    assert.ok(repWarn.title.includes('lặp thế'));

    repState = playMoves(repState, neutralLoop); // 4th -> DRAW_REPETITION
    assert.equal(repState.resultReason, 'DRAW_REPETITION');
    assert.deepEqual(getGameEndSummary(repState), {
      title: 'Hòa cờ',
      subtitle: 'Hòa do lặp thế 4 lần',
    });

    // 100-half-move draw -> DRAW_MOVE_LIMIT
    let limitState = createGameStateFromBoard(board, 'RED', { noCaptureHalfMoves: 99 });
    limitState = playMoves(limitState, [[{ row: 5, col: 0 }, { row: 5, col: 1 }]]);
    assert.equal(limitState.resultReason, 'DRAW_MOVE_LIMIT');
    assert.deepEqual(getGameEndSummary(limitState), {
      title: 'Hòa cờ',
      subtitle: 'Hòa do giới hạn 100 nửa nước không ăn quân',
    });

    // Preserves CHECKMATE, STALEMATE, RESIGNED, and DRAW_AGREED
    assert.deepEqual(
      getGameEndSummary({ status: 'CHECKMATE', winner: 'RED', resultReason: 'CHECKMATE' }),
      { title: 'Đỏ thắng', subtitle: 'Chiếu bí' }
    );
    assert.deepEqual(
      getGameEndSummary({ status: 'STALEMATE', winner: 'BLACK', resultReason: 'STALEMATE' }),
      { title: 'Đen thắng', subtitle: 'Hết nước đi hợp lệ' }
    );
    assert.deepEqual(
      getGameEndSummary({ status: 'RESIGNED', winner: 'RED', resultReason: 'RESIGN' }),
      { title: 'Đỏ thắng', subtitle: 'Đối thủ đầu hàng' }
    );
    assert.deepEqual(
      getGameEndSummary({ status: 'DRAW', winner: null, resultReason: 'DRAW_AGREED' }),
      { title: 'Hòa cờ', subtitle: 'Hai bên đã thỏa thuận hòa' }
    );
  });
});

describe('M2.5 — Resignation Confirmation Flow', () => {
  it('opens confirmation without ending game, cancel keeps GameState unchanged, confirm resigns cleanly', () => {
    const initial = createInitialLocalGameControlState();

    // 1. Open confirmation
    const opened = openResignConfirmation(initial);
    assert.equal(opened.ok, true);
    assert.equal(opened.state.pendingResignBy, 'RED');
    assert.equal(opened.state.gameState, initial.gameState);
    assert.equal(opened.state.gameState.status, 'PLAYING');

    // 2. Cancel does NOT end game or alter GameState
    const cancelled = cancelResignConfirmation(opened.state);
    assert.equal(cancelled.pendingResignBy, null);
    assert.equal(cancelled.gameState, initial.gameState);
    assert.equal(cancelled.gameState.status, 'PLAYING');

    // Confirming after cancel is rejected cleanly
    const badConfirm = confirmResignation(cancelled);
    assert.equal(badConfirm.ok, false);
    if (!badConfirm.ok) assert.equal(badConfirm.reason, 'NO_PENDING_RESIGN');

    // 3. Re-open and confirm -> ends game with RESIGNED
    const reopened = openResignConfirmation(cancelled, 'RED');
    assert.equal(reopened.ok, true);
    const confirmed = confirmResignation(reopened.state);
    assert.equal(confirmed.ok, true);
    assert.equal(confirmed.state.pendingResignBy, null);
    assert.equal(confirmed.state.gameState.status, 'RESIGNED');
    assert.equal(confirmed.state.gameState.resultReason, 'RESIGN');
    assert.equal(confirmed.state.gameState.winner, 'BLACK');

    // 4. Finished game rejects further moves and further resign requests
    const clickAfterEnd = handleSquareSelection(confirmed.state, { row: 7, col: 7 });
    assert.equal(clickAfterEnd.outcome, 'ignored');
    assert.equal(clickAfterEnd.state, confirmed.state);

    const resignAfterEnd = openResignConfirmation(confirmed.state);
    assert.equal(resignAfterEnd.ok, false);
    if (!resignAfterEnd.ok) assert.equal(resignAfterEnd.reason, 'GAME_OVER');
  });
});

describe('M2.5 — Draw Offer, Accept, Reject & Invalid Acceptance Validation', () => {
  it('supports offer -> opponent accept (DRAW_AGREED) and offer -> opponent reject (game continues)', () => {
    let ctrl = createInitialLocalGameControlState();
    // Advance 1 move so counters/history are non-zero (verifies reject preserves them)
    ctrl = handleSquareSelection(ctrl, { row: 7, col: 7 }).state;
    ctrl = handleSquareSelection(ctrl, { row: 7, col: 4 }).state;
    assert.equal(ctrl.gameState.currentPlayer, 'BLACK');
    assert.equal(ctrl.gameState.moveHistory.length, 1);
    assert.equal(ctrl.gameState.noCaptureHalfMoves, 1);

    // 1. Black offers draw -> pending state created, GameState untouched
    const offered = requestDrawOffer(ctrl);
    assert.equal(offered.ok, true);
    assert.equal(offered.state.pendingDrawOfferBy, 'BLACK');
    assert.equal(offered.state.gameState, ctrl.gameState);
    assert.equal(offered.state.gameState.status, 'PLAYING');

    // 2. Red (opponent) declines -> pending offer cleared, board/turn/counters unchanged
    const declined = declinePendingDrawOffer(offered.state, 'RED');
    assert.equal(declined.ok, true);
    assert.equal(declined.state.pendingDrawOfferBy, null);
    assert.equal(declined.state.gameState, ctrl.gameState);
    assert.equal(declined.state.gameState.currentPlayer, 'BLACK');
    assert.equal(declined.state.gameState.noCaptureHalfMoves, 1);
    assert.equal(declined.state.gameState.status, 'PLAYING');

    // 3. Black offers draw again -> Red (opponent) accepts -> DRAW_AGREED
    const offered2 = requestDrawOffer(declined.state);
    assert.equal(offered2.ok, true);
    const accepted = acceptPendingDrawOffer(offered2.state, 'RED');
    assert.equal(accepted.ok, true);
    assert.equal(accepted.state.pendingDrawOfferBy, null);
    assert.equal(accepted.state.gameState.status, 'DRAW');
    assert.equal(accepted.state.gameState.resultReason, 'DRAW_AGREED');
    assert.equal(accepted.state.gameState.winner, null);
  });

  it('rejects accept without offer, self-accept, and finished-game draw acceptance without side effects or end sounds', () => {
    let ctrl = createInitialLocalGameControlState();
    ctrl = handleSquareSelection(ctrl, { row: 7, col: 7 }).state;
    ctrl = handleSquareSelection(ctrl, { row: 7, col: 4 }).state;
    const trackerBefore = planGameStateSounds(
      ctrl.gameState,
      createInitialSoundSyncTracker(null),
      'RED',
      false
    ).nextTracker;

    // 1. Accept with NO pending offer -> rejected
    const noOffer = acceptPendingDrawOffer(ctrl, 'RED');
    assert.equal(noOffer.ok, false);
    if (!noOffer.ok) assert.equal(noOffer.reason, 'NO_PENDING_DRAW_OFFER');
    assert.equal(noOffer.state.gameState, ctrl.gameState);
    assert.deepEqual(planGameStateSounds(noOffer.state.gameState, trackerBefore, 'RED', false).actions, []);

    // 2. Self-accept -> rejected
    const offered = requestDrawOffer(ctrl, 'BLACK');
    assert.equal(offered.ok, true);
    const selfAccept = acceptPendingDrawOffer(offered.state, 'BLACK');
    assert.equal(selfAccept.ok, false);
    if (!selfAccept.ok) assert.equal(selfAccept.reason, 'CANNOT_ACCEPT_OWN_OFFER');
    assert.equal(selfAccept.state.gameState, ctrl.gameState);
    assert.equal(selfAccept.state.pendingDrawOfferBy, 'BLACK');
    assert.equal(selfAccept.state.gameState.noCaptureHalfMoves, 1);
    assert.deepEqual(
      planGameStateSounds(selfAccept.state.gameState, trackerBefore, 'RED', false).actions,
      []
    );

    // 3. Playing a valid move clears stale pending draw offer -> later accept is rejected
    const moved = handleSquareSelection(
      handleSquareSelection(offered.state, { row: 2, col: 7 }).state,
      { row: 2, col: 4 }
    );
    assert.equal(moved.outcome, 'moved');
    assert.equal(moved.state.pendingDrawOfferBy, null);
    const staleAccept = acceptPendingDrawOffer(moved.state, 'RED');
    assert.equal(staleAccept.ok, false);
    if (!staleAccept.ok) assert.equal(staleAccept.reason, 'NO_PENDING_DRAW_OFFER');

    // 4. Finished game cannot offer or accept draw
    const finished = confirmResignation(openResignConfirmation(moved.state, 'RED').state).state;
    const offerFinished = requestDrawOffer(finished, 'BLACK');
    assert.equal(offerFinished.ok, false);
    if (!offerFinished.ok) assert.equal(offerFinished.reason, 'GAME_OVER');

    const acceptFinished = acceptPendingDrawOffer(finished, 'BLACK');
    assert.equal(acceptFinished.ok, false);
    if (!acceptFinished.ok) assert.equal(acceptFinished.reason, 'GAME_OVER');

    // 5. New Game resets 32 pieces, Red first, moveHistory, and pending offer/resign states
    const reset = resetLocalGameControlState();
    assert.equal(getPlacedPieces(reset.gameState.board).length, 32);
    assert.equal(reset.gameState.currentPlayer, 'RED');
    assert.equal(reset.gameState.status, 'PLAYING');
    assert.equal(reset.gameState.moveHistory.length, 0);
    assert.equal(reset.pendingDrawOfferBy, null);
    assert.equal(reset.pendingResignBy, null);
  });

  it('preserves internal moveHistory through gameplay and snapshot save/restore while keeping invalid moves silent', () => {
    let ctrl = createInitialLocalGameControlState();

    // Invalid click on opponent piece on Red's turn -> silent ('invalid' plans null sound)
    const invalidClick = handleSquareSelection(ctrl, { row: 3, col: 4 });
    assert.equal(invalidClick.outcome, 'invalid');
    assert.equal(planInteractionSound(invalidClick.outcome), null);
    assert.equal(invalidClick.state.gameState, ctrl.gameState);

    // Valid select -> select sound; valid move -> updates internal moveHistory
    const selected = handleSquareSelection(ctrl, { row: 7, col: 7 });
    assert.equal(selected.outcome, 'selected');
    assert.equal(planInteractionSound(selected.outcome), 'select');

    const moved = handleSquareSelection(selected.state, { row: 7, col: 4 });
    assert.equal(moved.outcome, 'moved');
    assert.equal(moved.state.gameState.moveHistory.length, 1);

    // Snapshot preserves internal moveHistory intact
    const snapshot = serializeGameState(moved.state.gameState);
    const restored = restoreGameState(JSON.parse(JSON.stringify(snapshot)));
    assert.equal(restored.moveHistory.length, 1);
    assert.deepEqual(restored.moveHistory[0]?.from, { row: 7, col: 7 });
    assert.deepEqual(restored.moveHistory[0]?.to, { row: 7, col: 4 });
  });
});
