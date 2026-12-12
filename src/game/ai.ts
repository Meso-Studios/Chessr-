import {
  applyMove,
  finishSecondPawnTurn,
  getAllLegalMoves,
  getPieceAt,
  getPieceValue,
  isKingInCheck,
  oppositeColor,
  selectPromotionBehavior,
} from './engine';
import { Color, CpuDifficulty, GameState, MoveOption, PromotedBehavior } from './types';

function evaluateBoard(state: GameState, perspective: Color): number {
  if (state.status === 'finished') {
    if (state.winner === perspective) return 10000;
    if (state.winner === oppositeColor(perspective)) return -10000;
    return 0;
  }

  let score = 0;
  for (const p of state.pieces) {
    let val = getPieceValue(p);
    // Slight center control & advancement bonus
    const centerDist = Math.abs(3.5 - p.row) + Math.abs(3.5 - p.col);
    val += (7 - centerDist) * 0.06;
    if (p.type === 'pawn' && !p.promotedBehavior) {
      const progress = p.color === 'w' ? 6 - p.row : p.row - 1;
      val += progress * 0.14;
    }
    if ((p.shieldTurnsRemaining ?? 0) > 0) {
      val += 0.6;
    }
    score += p.color === perspective ? val : -val;
  }

  if (isKingInCheck(state.pieces, oppositeColor(perspective))) {
    score += 0.45;
  }
  return score;
}

function chooseBestPromotionBehavior(options: PromotedBehavior[]): PromotedBehavior {
  const rank: Record<PromotedBehavior, number> = {
    queen_omni: 6,
    shogun_strike: 5,
    king_royal: 4,
    rook_slide: 3,
    knight_leap: 2,
    bishop_slide: 1,
  };
  return [...options].sort((a, b) => rank[b] - rank[a])[0] ?? options[0];
}

/**
 * Evaluates whether the CPU should accept an incoming Trade Request.
 */
export function evaluateCpuTradeDecision(
  state: GameState,
  difficulty: CpuDifficulty
): boolean {
  if (!state.pendingTrade) return false;
  const offeredByPlayer = state.pieces.find(
    (p) => p.id === state.pendingTrade!.proposerPieceId
  );
  const requestedFromCpu = state.pieces.find(
    (p) => p.id === state.pendingTrade!.targetPieceId
  );
  if (!offeredByPlayer || !requestedFromCpu) return false;

  const playerPieceVal = getPieceValue(offeredByPlayer);
  const cpuPieceVal = getPieceValue(requestedFromCpu);

  // Novice accepts trades within -1.5 value; Tactician within -0.3; Shogun only equal or favorable
  const tolerance = difficulty === 'novice' ? 1.5 : difficulty === 'tactician' ? 0.3 : -0.05;
  return playerPieceVal >= cpuPieceVal - tolerance;
}

/**
 * Computes the next CPU action (move, 2nd pawn advance, or promotion pick).
 */
export function computeCpuStep(
  state: GameState,
  difficulty: CpuDifficulty,
  rng: () => number = Math.random
): GameState {
  if (state.status !== 'active') return state;

  // Handle pending promotion for CPU
  if (state.pendingPromotion && state.pendingPromotion.color === state.turn) {
    const pick =
      difficulty === 'novice'
        ? state.pendingPromotion.options[
            Math.floor(rng() * state.pendingPromotion.options.length)
          ]
        : chooseBestPromotionBehavior(state.pendingPromotion.options);
    return selectPromotionBehavior(state, pick);
  }

  // Handle optional 2nd pawn advance for CPU
  if (state.pendingSecondPawnId) {
    const secondMoves = getAllLegalMoves(state);
    if (secondMoves.length === 0) {
      return finishSecondPawnTurn(state);
    }
    // Tactician & Shogun advance a second pawn if it improves position; Novice advances 65% of the time
    if (difficulty === 'novice' && rng() < 0.35) {
      return finishSecondPawnTurn(state);
    }
    const bestSecond = pickMoveByDifficulty(state, secondMoves, difficulty, rng);
    return bestSecond ? applyMove(state, bestSecond, rng) : finishSecondPawnTurn(state);
  }

  const legalMoves = getAllLegalMoves(state);
  if (legalMoves.length === 0) return state;

  const chosen = pickMoveByDifficulty(state, legalMoves, difficulty, rng);
  if (!chosen) return state;

  let next = applyMove(state, chosen, rng);
  // If CPU triggered promotion on its own move, pick immediately so UI updates smoothly
  if (next.pendingPromotion && next.pendingPromotion.color === state.turn) {
    const pick = chooseBestPromotionBehavior(next.pendingPromotion.options);
    next = selectPromotionBehavior(next, pick);
  }
  return next;
}

function pickMoveByDifficulty(
  state: GameState,
  moves: MoveOption[],
  difficulty: CpuDifficulty,
  rng: () => number
): MoveOption | null {
  if (moves.length === 0) return null;
  const cpuColor = state.turn;

  // Novice: 40% random capture/move, 60% 1-ply eval
  if (difficulty === 'novice' && rng() < 0.4) {
    const captures = moves.filter((m) => m.isCapture);
    if (captures.length > 0 && rng() < 0.7) {
      return captures[Math.floor(rng() * captures.length)];
    }
    return moves[Math.floor(rng() * moves.length)];
  }

  const scored: { move: MoveOption; score: number }[] = [];

  for (const move of moves) {
    let after = applyMove(state, move, rng);
    if (after.pendingPromotion) {
      after = selectPromotionBehavior(
        after,
        chooseBestPromotionBehavior(after.pendingPromotion.options)
      );
    }
    if (after.pendingSecondPawnId) {
      after = finishSecondPawnTurn(after);
    }

    let val = evaluateBoard(after, cpuColor);

    // 2-ply lookahead for Shogun (and capture-response check for Tactician)
    if (after.status === 'active' && (difficulty === 'shogun' || difficulty === 'tactician')) {
      const oppMoves = getAllLegalMoves(after);
      const inspectMoves =
        difficulty === 'shogun'
          ? oppMoves
          : oppMoves.filter((m) => m.isCapture);

      let worstReply = val;
      for (const reply of inspectMoves.slice(0, difficulty === 'shogun' ? 28 : 14)) {
        const victim = reply.capturedPieceId
          ? getPieceAt(after.pieces, reply.to.row, reply.to.col)
          : undefined;
        let replyScore = val;
        if (victim) {
          replyScore -= getPieceValue(victim) * 0.92;
        }
        if (difficulty === 'shogun') {
          let afterReply = applyMove(after, reply, rng);
          if (afterReply.pendingSecondPawnId) {
            afterReply = finishSecondPawnTurn(afterReply);
          }
          replyScore = evaluateBoard(afterReply, cpuColor);
        }
        if (replyScore < worstReply) worstReply = replyScore;
      }
      val = worstReply;
    }

    // Small noise for variety
    const jitter = difficulty === 'shogun' ? 0.05 : 0.25;
    scored.push({ move, score: val + (rng() - 0.5) * jitter });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored[0].move;
}
