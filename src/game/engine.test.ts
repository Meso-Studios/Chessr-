import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateExtraTurn,
  applyMove,
  createInitialGameState,
  executePieceSwap,
  finishSecondPawnTurn,
  getLegalMovesForPiece,
  isKingInCheck,
  proposeTradeRequest,
  respondToTradeRequest,
  selectPromotionBehavior,
  useUndoLifeline,
} from './engine';
import { calculateEloChange, sanitizeCallsign } from './elo';
import { GameState, Piece } from './types';

function makeCustomState(pieces: Piece[], turn: 'w' | 'b' = 'w'): GameState {
  return {
    ...createInitialGameState(),
    pieces,
    turn,
  };
}

test('Initial setup places Shogun on a1/a8, Rook on h1/h8, and gives 3 lifelines + 2 trade requests', () => {
  const state = createInitialGameState();
  const wShogun = state.pieces.find((p) => p.color === 'w' && p.type === 'shogun');
  const bShogun = state.pieces.find((p) => p.color === 'b' && p.type === 'shogun');
  assert.ok(wShogun && wShogun.row === 7 && wShogun.col === 0);
  assert.ok(bShogun && bShogun.row === 0 && bShogun.col === 0);
  assert.deepEqual(state.lifelines.w, {
    extraTurn: 1,
    undo: 1,
    swap: 1,
    tradeRequests: 2,
  });
  assert.deepEqual(state.lifelines.b, {
    extraTurn: 1,
    undo: 1,
    swap: 1,
    tradeRequests: 2,
  });
});

test('King can move normally (1 square) AND jump like a Knight', () => {
  const state = makeCustomState([
    { id: 'wk', type: 'king', color: 'w', row: 4, col: 4, hasMoved: true },
    { id: 'bk', type: 'king', color: 'b', row: 0, col: 0, hasMoved: true },
  ]);

  const moves = getLegalMovesForPiece(state, 'wk');
  // Standard 1-square king move
  assert.ok(moves.some((m) => m.to.row === 3 && m.to.col === 4));
  // Knight L-jump moves
  assert.ok(moves.some((m) => m.to.row === 2 && m.to.col === 3 && m.isKingKnightJump));
  assert.ok(moves.some((m) => m.to.row === 6 && m.to.col === 5 && m.isKingKnightJump));
  assert.equal(moves.length, 16); // 8 standard + 8 knight jumps!
});

test('Enemy King knight-jump delivers check accurately', () => {
  const state = makeCustomState([
    { id: 'wk', type: 'king', color: 'w', row: 4, col: 4, hasMoved: true },
    { id: 'bk', type: 'king', color: 'b', row: 2, col: 3, hasMoved: true },
  ]);
  assert.equal(isKingInCheck(state.pieces, 'w'), true);
  assert.equal(isKingInCheck(state.pieces, 'b'), true);
});

test('Pawns can capture diagonally backwards as well as forwards', () => {
  const state = makeCustomState([
    { id: 'wk', type: 'king', color: 'w', row: 7, col: 4, hasMoved: true },
    { id: 'bk', type: 'king', color: 'b', row: 0, col: 4, hasMoved: true },
    { id: 'wp', type: 'pawn', color: 'w', row: 4, col: 4, hasMoved: true },
    { id: 'bp_back', type: 'pawn', color: 'b', row: 5, col: 3, hasMoved: true },
    { id: 'bp_front', type: 'pawn', color: 'b', row: 3, col: 5, hasMoved: true },
  ]);

  const moves = getLegalMovesForPiece(state, 'wp');
  const backCap = moves.find((m) => m.to.row === 5 && m.to.col === 3);
  const frontCap = moves.find((m) => m.to.row === 3 && m.to.col === 5);

  assert.ok(backCap && backCap.isCapture && backCap.isBackwardPawnCapture);
  assert.ok(frontCap && frontCap.isCapture);
});

test('Moving a pawn forward unlocks optional 2nd pawn forward advance (and End Turn skips it)', () => {
  const state = createInitialGameState();
  const pawnA = state.pieces.find((p) => p.id === 'w_pawn_4')!;
  const legalA = getLegalMovesForPiece(state, pawnA.id);
  const advanceA = legalA.find((m) => m.to.row === 4 && m.to.col === 4)!;

  const afterFirst = applyMove(state, advanceA);
  assert.equal(afterFirst.turn, 'w');
  assert.equal(afterFirst.pendingSecondPawnId, pawnA.id);

  // First pawn cannot move a second time in the same turn
  assert.equal(getLegalMovesForPiece(afterFirst, pawnA.id).length, 0);

  // Another pawn CAN advance forward
  const pawnB = afterFirst.pieces.find((p) => p.id === 'w_pawn_3')!;
  const legalB = getLegalMovesForPiece(afterFirst, pawnB.id);
  assert.ok(legalB.length >= 2);
  const advanceB = legalB.find((m) => m.to.row === 5 && m.to.col === 3)!;

  const afterSecond = applyMove(afterFirst, advanceB);
  assert.equal(afterSecond.pendingSecondPawnId, null);
  assert.equal(afterSecond.turn, 'b');

  // Also test opting out with finishSecondPawnTurn
  const skipped = finishSecondPawnTurn(afterFirst);
  assert.equal(skipped.pendingSecondPawnId, null);
  assert.equal(skipped.turn, 'b');
});

test('Shogun moves like a Rook and captures diagonally within 1 square (but cannot move to empty diagonal)', () => {
  const state = makeCustomState([
    { id: 'wk', type: 'king', color: 'w', row: 7, col: 7, hasMoved: true },
    { id: 'bk', type: 'king', color: 'b', row: 0, col: 7, hasMoved: true },
    { id: 'ws', type: 'shogun', color: 'w', row: 4, col: 4, hasMoved: true },
    { id: 'bp_diag', type: 'pawn', color: 'b', row: 3, col: 3, hasMoved: true },
    { id: 'bp_far_diag', type: 'pawn', color: 'b', row: 2, col: 2, hasMoved: true },
  ]);

  const moves = getLegalMovesForPiece(state, 'ws');
  // Rook-like orthogonal slide
  assert.ok(moves.some((m) => m.to.row === 4 && m.to.col === 0));
  assert.ok(moves.some((m) => m.to.row === 0 && m.to.col === 4));
  // 1-square diagonal capture
  assert.ok(moves.some((m) => m.to.row === 3 && m.to.col === 3 && m.isShogunDiagCapture));
  // Cannot move to empty adjacent diagonal (3,5)
  assert.equal(moves.some((m) => m.to.row === 3 && m.to.col === 5), false);
  // Cannot capture 2 squares away diagonally (2,2)
  assert.equal(moves.some((m) => m.to.row === 2 && m.to.col === 2), false);
});

test('Pawn promotion keeps piece as a Pawn with random behavior AND 1-turn post-promotion immunity shield', () => {
  const state = makeCustomState([
    { id: 'wk', type: 'king', color: 'w', row: 7, col: 0, hasMoved: true },
    { id: 'bk', type: 'king', color: 'b', row: 7, col: 7, hasMoved: true },
    { id: 'wp', type: 'pawn', color: 'w', row: 1, col: 4, hasMoved: true },
    { id: 'br', type: 'rook', color: 'b', row: 0, col: 1, hasMoved: true },
  ]);

  const promoMove = getLegalMovesForPiece(state, 'wp').find((m) => m.to.row === 0 && m.to.col === 4)!;
  const pendingState = applyMove(state, promoMove, () => 0.25);

  assert.ok(pendingState.pendingPromotion);
  assert.equal(pendingState.pendingPromotion.options.length, 3);

  // Select knight_leap behavior
  const promotedState = selectPromotionBehavior(pendingState, 'knight_leap');
  assert.equal(promotedState.turn, 'b');
  const upgradedPawn = promotedState.pieces.find((p) => p.id === 'wp')!;
  assert.equal(upgradedPawn.type, 'pawn'); // Still a pawn!
  assert.equal(upgradedPawn.promotedBehavior, 'knight_leap');
  assert.equal(upgradedPawn.shieldTurnsRemaining, 1);

  // On Black's FIRST turn after promotion, Black's Rook on b8 CANNOT capture the shielded pawn on e8!
  const rookMovesTurn1 = getLegalMovesForPiece(promotedState, 'br');
  assert.equal(
    rookMovesTurn1.some((m) => m.to.row === 0 && m.to.col === 4),
    false,
    'Shielded promoted pawn must NOT be capturable on opponent first turn'
  );

  // Black makes a waiting move (Rook b8 -> b7)
  const blackWaitMove = rookMovesTurn1.find((m) => m.to.row === 1 && m.to.col === 1)!;
  const afterBlackTurn = applyMove(promotedState, blackWaitMove);
  const pawnAfterBlackTurn = afterBlackTurn.pieces.find((p) => p.id === 'wp')!;
  assert.equal(pawnAfterBlackTurn.shieldTurnsRemaining, 0);

  // White's promoted pawn now moves using its acquired Knight Leap behavior!
  const knightMoves = getLegalMovesForPiece(afterBlackTurn, 'wp');
  assert.ok(knightMoves.some((m) => m.to.row === 2 && m.to.col === 3));
});

test('Lifelines: Extra Turn, Piece Swap, and Undo all work and decrement charges', () => {
  // 1. Extra Turn
  const s0 = createInitialGameState();
  const sExtra = activateExtraTurn(s0);
  assert.equal(sExtra.lifelines.w.extraTurn, 0);
  const knightMove = getLegalMovesForPiece(sExtra, 'w_knight_1')[0];
  const afterExtraMove = applyMove(sExtra, knightMove);
  assert.equal(afterExtraMove.turn, 'w', 'Extra turn keeps turn on White');
  assert.equal(afterExtraMove.extraTurnActive, false);

  // 2. Piece Swap (swap White Shogun a1 with White Knight b1)
  const afterSwap = executePieceSwap(afterExtraMove, 'w_shogun_0', 'w_knight_6');
  assert.equal(afterSwap.lifelines.w.swap, 0);
  assert.equal(afterSwap.turn, 'b');

  // 3. Undo (Black makes a move, then White uses Undo to rewind back to White's turn)
  const blackMove = getLegalMovesForPiece(afterSwap, 'b_knight_1')[0];
  const afterBlack = applyMove(afterSwap, blackMove);
  assert.equal(afterBlack.turn, 'w');
  const afterUndo = useUndoLifeline(afterBlack, 'w');
  assert.equal(afterUndo.lifelines.w.undo, 0, 'Undo charge is permanently spent');
  assert.equal(afterUndo.turn, 'w');
});

test('Trade Request lets players trade non-adjacent pieces anywhere on the board (2 charges)', () => {
  const state = createInitialGameState();
  const proposed = proposeTradeRequest(state, 'w_bishop_2', 'b_bishop_5');
  assert.equal(proposed.lifelines.w.tradeRequests, 1);
  assert.ok(proposed.pendingTrade);

  const accepted = respondToTradeRequest(proposed, true);
  assert.equal(accepted.pendingTrade, null);
  assert.equal(accepted.pieces.some((p) => p.id === 'w_bishop_2'), false);
  assert.equal(accepted.pieces.some((p) => p.id === 'b_bishop_5'), false);
  assert.equal(accepted.capturedWhite.includes('bishop'), true);
  assert.equal(accepted.capturedBlack.includes('bishop'), true);
});

test('ELO calculation and callsign sanitizer follow Chessr bounds', () => {
  const win = calculateEloChange(1200, 1200, 'win');
  assert.equal(win.delta, 16);
  assert.equal(win.newRating, 1216);

  const upset = calculateEloChange(1000, 1400, 'win');
  assert.ok(upset.delta > 25 && upset.delta <= 64);

  assert.equal(sanitizeCallsign('Shogun_99!@#'), 'Shogun_99');
  assert.equal(sanitizeCallsign('!'), 'PLAYER_1');
});
