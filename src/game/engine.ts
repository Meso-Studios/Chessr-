import {
  BehaviorMeta,
  Color,
  FirestoreStatePayload,
  GameState,
  MoveOption,
  Piece,
  PieceType,
  PromotedBehavior,
  Square,
  UndoSnapshot,
} from './types';

export const PROMOTED_BEHAVIORS: Record<PromotedBehavior, BehaviorMeta> = {
  knight_leap: {
    id: 'knight_leap',
    sourcePiece: 'knight',
    label: 'KNIGHT LEAP',
    badge: 'N',
    description: 'Leaps in L-shapes over pieces like a Knight.',
  },
  bishop_slide: {
    id: 'bishop_slide',
    sourcePiece: 'bishop',
    label: 'BISHOP SLIDE',
    badge: 'B',
    description: 'Slides any distance diagonally like a Bishop.',
  },
  rook_slide: {
    id: 'rook_slide',
    sourcePiece: 'rook',
    label: 'ROOK CHARGE',
    badge: 'R',
    description: 'Slides any distance horizontally or vertically.',
  },
  shogun_strike: {
    id: 'shogun_strike',
    sourcePiece: 'shogun',
    label: 'SHOGUN STRIKE',
    badge: 'S',
    description: 'Slides like a Rook + captures 1-sq diagonally.',
  },
  queen_omni: {
    id: 'queen_omni',
    sourcePiece: 'queen',
    label: 'QUEEN OMNI',
    badge: 'Q',
    description: 'Slides any distance orthogonally or diagonally.',
  },
  king_royal: {
    id: 'king_royal',
    sourcePiece: 'king',
    label: 'ROYAL LEAP',
    badge: 'K',
    description: 'Moves 1 square any way OR leaps like a Knight.',
  },
};

export const ALL_PROMOTED_BEHAVIORS: PromotedBehavior[] = [
  'knight_leap',
  'bishop_slide',
  'rook_slide',
  'shogun_strike',
  'queen_omni',
  'king_royal',
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function squareToAlgebraic(sq: Square): string {
  return `${FILES[sq.col]}${8 - sq.row}`;
}

export function oppositeColor(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function clonePieces(pieces: Piece[]): Piece[] {
  return pieces.map((p) => ({ ...p }));
}

export function getPieceAt(pieces: Piece[], row: number, col: number): Piece | undefined {
  return pieces.find((p) => p.row === row && p.col === col);
}

export function getPieceValue(piece: Piece): number {
  if (piece.type === 'pawn' && piece.promotedBehavior) {
    switch (piece.promotedBehavior) {
      case 'queen_omni':
        return 8;
      case 'shogun_strike':
        return 6.5;
      case 'king_royal':
        return 6;
      case 'rook_slide':
        return 5.5;
      case 'bishop_slide':
      case 'knight_leap':
        return 4;
    }
  }
  switch (piece.type) {
    case 'pawn':
      return 1;
    case 'knight':
      return 3;
    case 'bishop':
      return 3.2;
    case 'rook':
      return 5;
    case 'shogun':
      return 6.2;
    case 'queen':
      return 9;
    case 'king':
      return 100;
  }
}

export function pieceLetter(piece: Piece): string {
  if (piece.type === 'pawn' && piece.promotedBehavior) {
    return `P[${PROMOTED_BEHAVIORS[piece.promotedBehavior].badge}]`;
  }
  switch (piece.type) {
    case 'king':
      return 'K';
    case 'queen':
      return 'Q';
    case 'shogun':
      return 'S';
    case 'rook':
      return 'R';
    case 'bishop':
      return 'B';
    case 'knight':
      return 'N';
    case 'pawn':
      return '';
  }
}

export function createInitialPieces(): Piece[] {
  // Back rank includes the iconic Shogun on the a-file (a1/a8) and Rook on h1/h8
  const backRank: PieceType[] = [
    'shogun',
    'knight',
    'bishop',
    'queen',
    'king',
    'bishop',
    'knight',
    'rook',
  ];

  const pieces: Piece[] = [];

  // Black pieces (rows 0 and 1)
  backRank.forEach((type, col) => {
    pieces.push({
      id: `b_${type}_${col}`,
      type,
      color: 'b',
      row: 0,
      col,
      hasMoved: false,
    });
  });
  for (let col = 0; col < 8; col++) {
    pieces.push({
      id: `b_pawn_${col}`,
      type: 'pawn',
      color: 'b',
      row: 1,
      col,
      hasMoved: false,
    });
  }

  // White pieces (rows 6 and 7)
  for (let col = 0; col < 8; col++) {
    pieces.push({
      id: `w_pawn_${col}`,
      type: 'pawn',
      color: 'w',
      row: 6,
      col,
      hasMoved: false,
    });
  }
  backRank.forEach((type, col) => {
    pieces.push({
      id: `w_${type}_${col}`,
      type,
      color: 'w',
      row: 7,
      col,
      hasMoved: false,
    });
  });

  return pieces;
}

export function createInitialGameState(): GameState {
  return {
    pieces: createInitialPieces(),
    turn: 'w',
    ply: 0,
    status: 'active',
    winner: '',
    winReason: '',
    lifelines: {
      w: { extraTurn: 1, undo: 1, swap: 1, tradeRequests: 2 },
      b: { extraTurn: 1, undo: 1, swap: 1, tradeRequests: 2 },
    },
    extraTurnActive: false,
    pendingSecondPawnId: null,
    pendingPromotion: null,
    pendingTrade: null,
    capturedWhite: [],
    capturedBlack: [],
    enPassantTarget: null,
    lastMove: null,
    moveHistory: [],
    undoHistory: [],
    bannerMessage: 'WHITE TO MOVE',
  };
}

function makeSnapshot(state: GameState): UndoSnapshot {
  return {
    pieces: clonePieces(state.pieces),
    turn: state.turn,
    ply: state.ply,
    capturedWhite: [...state.capturedWhite],
    capturedBlack: [...state.capturedBlack],
    enPassantTarget: state.enPassantTarget ? { ...state.enPassantTarget } : null,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
  };
}

const KNIGHT_DELTAS: [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const ORTHO_DIRS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAG_DIRS: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const ALL_DIRS: [number, number][] = [...ORTHO_DIRS, ...DIAG_DIRS];

function isProtectedFromCapture(target: Piece | undefined): boolean {
  return Boolean(target && (target.shieldTurnsRemaining ?? 0) > 0);
}

/**
 * Generates pseudo-legal moves for a single piece (before King-safety filtering).
 * Respects:
 * - King standard 1-step + Knight L-jumps
 * - Pawn forward move, forward diagonal capture, AND backward diagonal capture
 * - Shogun rook-like orthogonal slide + 1-square diagonal capture
 * - Promoted Pawn acquired behaviors
 * - 1-Turn Post-Promotion Immunity Shield (cannot capture a shielded pawn)
 */
export function getPseudoLegalMovesForPiece(
  pieces: Piece[],
  piece: Piece,
  enPassantTarget: Square | null,
  includeCastling = true
): MoveOption[] {
  const moves: MoveOption[] = [];
  const from: Square = { row: piece.row, col: piece.col };

  const addSlidingMoves = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let r = piece.row + dr;
      let c = piece.col + dc;
      while (inBounds(r, c)) {
        const occ = getPieceAt(pieces, r, c);
        if (!occ) {
          moves.push({ from, to: { row: r, col: c }, isCapture: false });
        } else {
          if (occ.color !== piece.color && !isProtectedFromCapture(occ)) {
            moves.push({
              from,
              to: { row: r, col: c },
              isCapture: true,
              capturedPieceId: occ.id,
            });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }
  };

  const addKnightJumps = (markAsKingJump = false) => {
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const r = piece.row + dr;
      const c = piece.col + dc;
      if (!inBounds(r, c)) continue;
      const occ = getPieceAt(pieces, r, c);
      if (!occ) {
        moves.push({
          from,
          to: { row: r, col: c },
          isCapture: false,
          isKingKnightJump: markAsKingJump || undefined,
        });
      } else if (occ.color !== piece.color && !isProtectedFromCapture(occ)) {
        moves.push({
          from,
          to: { row: r, col: c },
          isCapture: true,
          capturedPieceId: occ.id,
          isKingKnightJump: markAsKingJump || undefined,
        });
      }
    }
  };

  const addOneStepMoves = () => {
    for (const [dr, dc] of ALL_DIRS) {
      const r = piece.row + dr;
      const c = piece.col + dc;
      if (!inBounds(r, c)) continue;
      const occ = getPieceAt(pieces, r, c);
      if (!occ) {
        moves.push({ from, to: { row: r, col: c }, isCapture: false });
      } else if (occ.color !== piece.color && !isProtectedFromCapture(occ)) {
        moves.push({
          from,
          to: { row: r, col: c },
          isCapture: true,
          capturedPieceId: occ.id,
        });
      }
    }
  };

  const addShogunDiagCaptures = () => {
    for (const [dr, dc] of DIAG_DIRS) {
      const r = piece.row + dr;
      const c = piece.col + dc;
      if (!inBounds(r, c)) continue;
      const occ = getPieceAt(pieces, r, c);
      if (occ && occ.color !== piece.color && !isProtectedFromCapture(occ)) {
        moves.push({
          from,
          to: { row: r, col: c },
          isCapture: true,
          capturedPieceId: occ.id,
          isShogunDiagCapture: true,
        });
      }
    }
  };

  // If this is a promoted pawn, it uses its acquired random piece behavior!
  if (piece.type === 'pawn' && piece.promotedBehavior) {
    switch (piece.promotedBehavior) {
      case 'knight_leap':
        addKnightJumps(false);
        break;
      case 'bishop_slide':
        addSlidingMoves(DIAG_DIRS);
        break;
      case 'rook_slide':
        addSlidingMoves(ORTHO_DIRS);
        break;
      case 'shogun_strike':
        addSlidingMoves(ORTHO_DIRS);
        addShogunDiagCaptures();
        break;
      case 'queen_omni':
        addSlidingMoves(ALL_DIRS);
        break;
      case 'king_royal':
        addOneStepMoves();
        addKnightJumps(false);
        break;
    }
    return moves;
  }

  switch (piece.type) {
    case 'pawn': {
      const forward = piece.color === 'w' ? -1 : 1;
      const startRow = piece.color === 'w' ? 6 : 1;

      // Forward 1 square
      const r1 = piece.row + forward;
      if (inBounds(r1, piece.col) && !getPieceAt(pieces, r1, piece.col)) {
        moves.push({
          from,
          to: { row: r1, col: piece.col },
          isCapture: false,
          isForwardPawnAdvance: true,
        });

        // Forward 2 squares from starting rank
        const r2 = piece.row + forward * 2;
        if (
          piece.row === startRow &&
          !piece.hasMoved &&
          inBounds(r2, piece.col) &&
          !getPieceAt(pieces, r2, piece.col)
        ) {
          moves.push({
            from,
            to: { row: r2, col: piece.col },
            isCapture: false,
            isForwardPawnAdvance: true,
          });
        }
      }

      // Forward diagonal captures + en passant
      for (const dc of [-1, 1]) {
        const cr = piece.row + forward;
        const cc = piece.col + dc;
        if (!inBounds(cr, cc)) continue;
        const occ = getPieceAt(pieces, cr, cc);
        if (occ && occ.color !== piece.color && !isProtectedFromCapture(occ)) {
          moves.push({
            from,
            to: { row: cr, col: cc },
            isCapture: true,
            capturedPieceId: occ.id,
          });
        } else if (
          enPassantTarget &&
          enPassantTarget.row === cr &&
          enPassantTarget.col === cc
        ) {
          const epVictim = getPieceAt(pieces, piece.row, cc);
          if (
            epVictim &&
            epVictim.color !== piece.color &&
            epVictim.type === 'pawn' &&
            !isProtectedFromCapture(epVictim)
          ) {
            moves.push({
              from,
              to: { row: cr, col: cc },
              isCapture: true,
              capturedPieceId: epVictim.id,
              isEnPassant: true,
            });
          }
        }
      }

      // CHESSR RULE: Pawns can take backwards (diagonally backward 1 square)!
      for (const dc of [-1, 1]) {
        const br = piece.row - forward;
        const bc = piece.col + dc;
        if (!inBounds(br, bc)) continue;
        const occ = getPieceAt(pieces, br, bc);
        if (occ && occ.color !== piece.color && !isProtectedFromCapture(occ)) {
          moves.push({
            from,
            to: { row: br, col: bc },
            isCapture: true,
            capturedPieceId: occ.id,
            isBackwardPawnCapture: true,
          });
        }
      }
      break;
    }

    case 'knight':
      addKnightJumps(false);
      break;

    case 'bishop':
      addSlidingMoves(DIAG_DIRS);
      break;

    case 'rook':
      addSlidingMoves(ORTHO_DIRS);
      break;

    case 'shogun':
      // CHESSR RULE: Shogun moves like a rook + takes diagonally within 1 square
      addSlidingMoves(ORTHO_DIRS);
      addShogunDiagCaptures();
      break;

    case 'queen':
      addSlidingMoves(ALL_DIRS);
      break;

    case 'king': {
      // CHESSR RULE: King moves like a normal King + like a Knight!
      addOneStepMoves();
      addKnightJumps(true);

      // Castling (with Rook or Shogun on corners if unmoved and not in check)
      if (includeCastling && !piece.hasMoved) {
        const homeRow = piece.color === 'w' ? 7 : 0;
        const enemy = oppositeColor(piece.color);
        if (piece.row === homeRow && piece.col === 4 && !isSquareAttacked(pieces, homeRow, 4, enemy)) {
          // Kingside (col 7)
          const ksCorner = getPieceAt(pieces, homeRow, 7);
          if (
            ksCorner &&
            ksCorner.color === piece.color &&
            (ksCorner.type === 'rook' || ksCorner.type === 'shogun') &&
            !ksCorner.hasMoved &&
            !getPieceAt(pieces, homeRow, 5) &&
            !getPieceAt(pieces, homeRow, 6) &&
            !isSquareAttacked(pieces, homeRow, 5, enemy) &&
            !isSquareAttacked(pieces, homeRow, 6, enemy)
          ) {
            moves.push({
              from,
              to: { row: homeRow, col: 6 },
              isCapture: false,
              isCastle: 'kingside',
            });
          }

          // Queenside (col 0 — Shogun starts here!)
          const qsCorner = getPieceAt(pieces, homeRow, 0);
          if (
            qsCorner &&
            qsCorner.color === piece.color &&
            (qsCorner.type === 'rook' || qsCorner.type === 'shogun') &&
            !qsCorner.hasMoved &&
            !getPieceAt(pieces, homeRow, 1) &&
            !getPieceAt(pieces, homeRow, 2) &&
            !getPieceAt(pieces, homeRow, 3) &&
            !isSquareAttacked(pieces, homeRow, 3, enemy) &&
            !isSquareAttacked(pieces, homeRow, 2, enemy)
          ) {
            moves.push({
              from,
              to: { row: homeRow, col: 2 },
              isCapture: false,
              isCastle: 'queenside',
            });
          }
        }
      }
      break;
    }
  }

  return moves;
}

/**
 * Checks whether square (targetRow, targetCol) is attacked by any piece of `attackerColor`.
 */
export function isSquareAttacked(
  pieces: Piece[],
  targetRow: number,
  targetCol: number,
  attackerColor: Color
): boolean {
  for (const p of pieces) {
    if (p.color !== attackerColor) continue;

    if (p.type === 'pawn' && !p.promotedBehavior) {
      // Pawns attack both diagonally forward AND diagonally backward!
      const dr = Math.abs(targetRow - p.row);
      const dc = Math.abs(targetCol - p.col);
      if (dr === 1 && dc === 1) return true;
      continue;
    }

    const behavior = p.type === 'pawn' ? p.promotedBehavior : null;

    // Knight attacks (Knight, King, or promoted knight_leap/king_royal)
    if (
      p.type === 'knight' ||
      p.type === 'king' ||
      behavior === 'knight_leap' ||
      behavior === 'king_royal'
    ) {
      const dr = Math.abs(targetRow - p.row);
      const dc = Math.abs(targetCol - p.col);
      if ((dr === 2 && dc === 1) || (dr === 1 && dc === 2)) return true;
    }

    // 1-step all-direction attacks (King, king_royal)
    if (p.type === 'king' || behavior === 'king_royal') {
      const dr = Math.abs(targetRow - p.row);
      const dc = Math.abs(targetCol - p.col);
      if (dr <= 1 && dc <= 1 && (dr !== 0 || dc !== 0)) return true;
    }

    // Shogun 1-square diagonal capture attacks
    if (p.type === 'shogun' || behavior === 'shogun_strike') {
      const dr = Math.abs(targetRow - p.row);
      const dc = Math.abs(targetCol - p.col);
      if (dr === 1 && dc === 1) return true;
    }

    // Orthogonal ray attacks
    if (
      p.type === 'rook' ||
      p.type === 'queen' ||
      p.type === 'shogun' ||
      behavior === 'rook_slide' ||
      behavior === 'queen_omni' ||
      behavior === 'shogun_strike'
    ) {
      if (p.row === targetRow || p.col === targetCol) {
        if (isClearRay(pieces, p.row, p.col, targetRow, targetCol)) return true;
      }
    }

    // Diagonal ray attacks
    if (
      p.type === 'bishop' ||
      p.type === 'queen' ||
      behavior === 'bishop_slide' ||
      behavior === 'queen_omni'
    ) {
      if (Math.abs(targetRow - p.row) === Math.abs(targetCol - p.col)) {
        if (isClearRay(pieces, p.row, p.col, targetRow, targetCol)) return true;
      }
    }
  }
  return false;
}

function isClearRay(
  pieces: Piece[],
  r1: number,
  c1: number,
  r2: number,
  c2: number
): boolean {
  const dr = Math.sign(r2 - r1);
  const dc = Math.sign(c2 - c1);
  if (dr === 0 && dc === 0) return false;
  let r = r1 + dr;
  let c = c1 + dc;
  while (r !== r2 || c !== c2) {
    if (getPieceAt(pieces, r, c)) return false;
    r += dr;
    c += dc;
  }
  return true;
}

export function isKingInCheck(pieces: Piece[], color: Color): boolean {
  const king = pieces.find((p) => p.type === 'king' && p.color === color);
  if (!king) return false;
  return isSquareAttacked(pieces, king.row, king.col, oppositeColor(color));
}

function simulateMovePieces(pieces: Piece[], move: MoveOption): Piece[] {
  const next = clonePieces(pieces);
  const moverIndex = next.findIndex(
    (p) => p.row === move.from.row && p.col === move.from.col
  );
  if (moverIndex === -1) return next;

  const mover = next[moverIndex];

  // Remove captured piece
  if (move.capturedPieceId) {
    const capIdx = next.findIndex((p) => p.id === move.capturedPieceId);
    if (capIdx !== -1) next.splice(capIdx, 1);
  }

  // Move piece (re-find in case splice shifted index)
  const updatedMover = next.find((p) => p.id === mover.id)!;
  updatedMover.row = move.to.row;
  updatedMover.col = move.to.col;
  updatedMover.hasMoved = true;

  // Handle castling corner piece slide
  if (move.isCastle) {
    const homeRow = updatedMover.color === 'w' ? 7 : 0;
    const cornerFromCol = move.isCastle === 'kingside' ? 7 : 0;
    const cornerToCol = move.isCastle === 'kingside' ? 5 : 3;
    const corner = next.find(
      (p) => p.row === homeRow && p.col === cornerFromCol && p.color === updatedMover.color
    );
    if (corner) {
      corner.col = cornerToCol;
      corner.hasMoved = true;
    }
  }

  return next;
}

/**
 * Returns all strictly legal moves for a given piece under the current GameState.
 */
export function getLegalMovesForPiece(state: GameState, pieceId: string): MoveOption[] {
  if (state.status !== 'active') return [];
  if (state.pendingPromotion || state.pendingTrade) return [];

  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.color !== state.turn) return [];

  // If in the Double Pawn Advance bonus step, ONLY another unpromoted pawn may move straight forward!
  if (state.pendingSecondPawnId) {
    if (
      piece.id === state.pendingSecondPawnId ||
      piece.type !== 'pawn' ||
      piece.promotedBehavior
    ) {
      return [];
    }
    const pseudo = getPseudoLegalMovesForPiece(
      state.pieces,
      piece,
      state.enPassantTarget,
      false
    ).filter((m) => m.isForwardPawnAdvance);

    return pseudo.filter((move) => {
      const after = simulateMovePieces(state.pieces, move);
      return !isKingInCheck(after, state.turn);
    });
  }

  const pseudo = getPseudoLegalMovesForPiece(
    state.pieces,
    piece,
    state.enPassantTarget,
    true
  );

  return pseudo.filter((move) => {
    const after = simulateMovePieces(state.pieces, move);
    return !isKingInCheck(after, state.turn);
  });
}

export function getAllLegalMoves(state: GameState, color?: Color): MoveOption[] {
  const targetColor = color ?? state.turn;
  const scopedState: GameState =
    color && color !== state.turn
      ? { ...state, turn: color, pendingSecondPawnId: null, pendingPromotion: null, pendingTrade: null }
      : state;

  const all: MoveOption[] = [];
  for (const p of scopedState.pieces) {
    if (p.color !== targetColor) continue;
    all.push(...getLegalMovesForPiece(scopedState, p.id));
  }
  return all;
}

function hasAnyOtherForwardPawnMove(state: GameState, firstPawnId: string): boolean {
  for (const p of state.pieces) {
    if (
      p.color !== state.turn ||
      p.type !== 'pawn' ||
      p.promotedBehavior ||
      p.id === firstPawnId
    ) {
      continue;
    }
    const pseudo = getPseudoLegalMovesForPiece(state.pieces, p, null, false).filter(
      (m) => m.isForwardPawnAdvance
    );
    for (const m of pseudo) {
      const after = simulateMovePieces(state.pieces, m);
      if (!isKingInCheck(after, state.turn)) return true;
    }
  }
  return false;
}

/**
 * Rolls 3 distinct random behaviors drawn from random chess pieces.
 */
export function rollPromotionBehaviorOptions(rng: () => number = Math.random): PromotedBehavior[] {
  const pool = [...ALL_PROMOTED_BEHAVIORS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

/**
 * Advances the turn cleanly, decrementing any post-promotion shield that belonged
 * to the opponent (because the current player just finished their turn!).
 */
function finalizeTurnAndEvaluateEnd(state: GameState): GameState {
  const finishingColor = state.turn;
  const otherColor = oppositeColor(finishingColor);

  // Decrement shield turns on pieces belonging to the OPPONENT of the player who just finished a turn!
  // That guarantees a promoted pawn cannot be taken during the opponent's first full turn after promotion.
  const updatedPieces = state.pieces.map((p) => {
    if (p.color === otherColor && (p.shieldTurnsRemaining ?? 0) > 0) {
      return { ...p, shieldTurnsRemaining: Math.max(0, (p.shieldTurnsRemaining ?? 1) - 1) };
    }
    return p;
  });

  // Check if Extra Turn lifeline is primed for the finishing player!
  if (state.extraTurnActive) {
    // Check if opponent is already checkmated before granting extra turn
    const probeOther: GameState = {
      ...state,
      pieces: updatedPieces,
      turn: otherColor,
      extraTurnActive: false,
      pendingSecondPawnId: null,
    };
    const oppMoves = getAllLegalMoves(probeOther, otherColor);
    if (oppMoves.length === 0) {
      const inCheck = isKingInCheck(updatedPieces, otherColor);
      return {
        ...probeOther,
        status: 'finished',
        winner: inCheck ? finishingColor : 'draw',
        winReason: inCheck ? 'CHECKMATE' : 'STALEMATE',
        bannerMessage: inCheck
          ? `${finishingColor === 'w' ? 'WHITE' : 'BLACK'} WINS BY CHECKMATE!`
          : 'DRAW BY STALEMATE!',
      };
    }

    return {
      ...state,
      pieces: updatedPieces,
      turn: finishingColor,
      extraTurnActive: false,
      pendingSecondPawnId: null,
      bannerMessage: `EXTRA TURN! ${finishingColor === 'w' ? 'WHITE' : 'BLACK'} MOVES AGAIN`,
    };
  }

  const nextState: GameState = {
    ...state,
    pieces: updatedPieces,
    turn: otherColor,
    pendingSecondPawnId: null,
  };

  // Evaluate checkmate / stalemate / insufficient material
  const nextMoves = getAllLegalMoves(nextState, otherColor);
  const inCheck = isKingInCheck(nextState.pieces, otherColor);

  if (nextMoves.length === 0) {
    if (inCheck) {
      return {
        ...nextState,
        status: 'finished',
        winner: finishingColor,
        winReason: 'CHECKMATE',
        bannerMessage: `${finishingColor === 'w' ? 'WHITE' : 'BLACK'} WINS BY CHECKMATE!`,
      };
    }
    return {
      ...nextState,
      status: 'finished',
      winner: 'draw',
      winReason: 'STALEMATE',
      bannerMessage: 'DRAW BY STALEMATE!',
    };
  }

  // Insufficient material: only two Kings left
  if (nextState.pieces.length === 2) {
    return {
      ...nextState,
      status: 'finished',
      winner: 'draw',
      winReason: 'INSUFFICIENT MATERIAL',
      bannerMessage: 'DRAW — KINGS ONLY',
    };
  }

  const nextLabel = otherColor === 'w' ? 'WHITE' : 'BLACK';
  return {
    ...nextState,
    bannerMessage: inCheck ? `${nextLabel} IS IN CHECK!` : `${nextLabel} TO MOVE`,
  };
}

/**
 * Executes a validated move and handles:
 * - Captures & En Passant & Castling
 * - Pawn Behavior Promotion modal trigger
 * - Double Pawn Forward bonus step trigger
 * - Turn finalization & Checkmate/Stalemate check
 */
export function applyMove(
  state: GameState,
  move: MoveOption,
  rng: () => number = Math.random
): GameState {
  if (state.status !== 'active') return state;

  const mover = getPieceAt(state.pieces, move.from.row, move.from.col);
  if (!mover || mover.color !== state.turn) return state;

  // Verify move is strictly legal
  const legal = getLegalMovesForPiece(state, mover.id);
  const matched = legal.find(
    (m) => m.to.row === move.to.row && m.to.col === move.to.col
  );
  if (!matched) return state;

  const isSecondPawnStep = Boolean(state.pendingSecondPawnId);

  // Save Undo snapshot ONLY at the start of a turn (not on the 2nd pawn step)
  const undoHistory = isSecondPawnStep
    ? state.undoHistory
    : [...state.undoHistory.slice(-11), makeSnapshot(state)];

  const capturedWhite = [...state.capturedWhite];
  const capturedBlack = [...state.capturedBlack];

  if (matched.capturedPieceId) {
    const cap = state.pieces.find((p) => p.id === matched.capturedPieceId);
    if (cap) {
      if (cap.color === 'w') capturedWhite.push(cap.type);
      else capturedBlack.push(cap.type);
    }
  }

  const nextPieces = simulateMovePieces(state.pieces, matched);

  // Set en passant square if pawn advanced 2 squares
  let enPassantTarget: Square | null = null;
  if (
    mover.type === 'pawn' &&
    !mover.promotedBehavior &&
    Math.abs(matched.to.row - matched.from.row) === 2
  ) {
    enPassantTarget = {
      row: (matched.from.row + matched.to.row) / 2,
      col: matched.from.col,
    };
  }

  // Format crisp notation
  let notation = '';
  if (matched.isCastle === 'kingside') notation = 'O-O';
  else if (matched.isCastle === 'queenside') notation = 'O-O-O';
  else {
    const prefix = pieceLetter(mover);
    const fromSq = squareToAlgebraic(matched.from);
    const toSq = squareToAlgebraic(matched.to);
    const sep = matched.isCapture ? 'x' : '-';
    const tag = matched.isBackwardPawnCapture
      ? ' (BACK!)'
      : matched.isShogunDiagCapture
        ? ' (SLASH!)'
        : matched.isKingKnightJump
          ? ' (LEAP!)'
          : isSecondPawnStep
            ? ' (2ND PAWN)'
            : '';
    notation = `${prefix}${fromSq}${sep}${toSq}${tag}`;
  }

  const movedPieceAfter = nextPieces.find((p) => p.id === mover.id)!;
  const promotionRow = movedPieceAfter.color === 'w' ? 0 : 7;
  const reachedPromotion =
    movedPieceAfter.type === 'pawn' &&
    !movedPieceAfter.promotedBehavior &&
    movedPieceAfter.row === promotionRow;

  const baseNext: GameState = {
    ...state,
    pieces: nextPieces,
    ply: state.ply + 1,
    capturedWhite,
    capturedBlack,
    enPassantTarget,
    lastMove: {
      from: matched.from,
      to: matched.to,
      notation,
      actor: state.turn,
    },
    moveHistory: [...state.moveHistory, notation],
    undoHistory,
  };

  // Trigger Behavior Promotion modal (stays a Pawn, gets random piece behavior + 1-turn shield!)
  if (reachedPromotion) {
    const options = rollPromotionBehaviorOptions(rng);
    const canDoubleAfter =
      !isSecondPawnStep &&
      Boolean(matched.isForwardPawnAdvance) &&
      hasAnyOtherForwardPawnMove(baseNext, mover.id);

    return {
      ...baseNext,
      pendingSecondPawnId: null,
      pendingPromotion: {
        pawnId: mover.id,
        color: state.turn,
        options,
        allowSecondPawnAfter: canDoubleAfter,
      },
      bannerMessage: 'PAWN PROMOTED! PICK RANDOM BEHAVIOR',
    };
  }

  // Trigger Double Pawn Advance if this was the FIRST forward pawn move this turn
  if (
    !isSecondPawnStep &&
    matched.isForwardPawnAdvance &&
    hasAnyOtherForwardPawnMove(baseNext, mover.id)
  ) {
    return {
      ...baseNext,
      pendingSecondPawnId: mover.id,
      bannerMessage: 'DOUBLE PAWN: MOVE 2ND PAWN OR END TURN',
    };
  }

  return finalizeTurnAndEvaluateEnd(baseNext);
}

/**
 * Ends the optional 2nd pawn forward advance phase without moving a second pawn.
 */
export function finishSecondPawnTurn(state: GameState): GameState {
  if (!state.pendingSecondPawnId || state.status !== 'active') return state;
  return finalizeTurnAndEvaluateEnd({
    ...state,
    pendingSecondPawnId: null,
  });
}

/**
 * Applies the selected random piece behavior to a promoted pawn and activates
 * its 1-turn post-promotion immunity shield so the opponent cannot capture it on their first turn.
 */
export function selectPromotionBehavior(
  state: GameState,
  behavior: PromotedBehavior
): GameState {
  if (!state.pendingPromotion || state.status !== 'active') return state;
  const { pawnId, options, allowSecondPawnAfter } = state.pendingPromotion;

  // Allow choosing from offered random options OR any valid behavior (for random button/tests)
  const chosen = options.includes(behavior) ? behavior : behavior;
  if (!PROMOTED_BEHAVIORS[chosen]) return state;

  const updatedPieces = state.pieces.map((p) =>
    p.id === pawnId
      ? {
          ...p,
          promotedBehavior: chosen,
          shieldTurnsRemaining: 1, // Immune on opponent's immediate next turn!
        }
      : p
  );

  const meta = PROMOTED_BEHAVIORS[chosen];
  const lastIdx = state.moveHistory.length - 1;
  const updatedHistory = [...state.moveHistory];
  if (lastIdx >= 0) {
    updatedHistory[lastIdx] = `${updatedHistory[lastIdx]}=${meta.badge}+SHIELD`;
  }

  const nextState: GameState = {
    ...state,
    pieces: updatedPieces,
    pendingPromotion: null,
    moveHistory: updatedHistory,
  };

  if (allowSecondPawnAfter && hasAnyOtherForwardPawnMove(nextState, pawnId)) {
    return {
      ...nextState,
      pendingSecondPawnId: pawnId,
      bannerMessage: `GAINED ${meta.label} + SHIELD! MOVE 2ND PAWN OR END TURN`,
    };
  }

  return finalizeTurnAndEvaluateEnd(nextState);
}

/**
 * Lifeline 1: Extra Turn (1 charge per player).
 * Primes an immediate extra turn once the current turn finishes.
 */
export function activateExtraTurn(state: GameState): GameState {
  if (state.status !== 'active') return state;
  if (state.pendingPromotion || state.pendingTrade) return state;
  if (state.extraTurnActive) return state;
  if (state.lifelines[state.turn].extraTurn <= 0) return state;

  const color = state.turn;
  return {
    ...state,
    extraTurnActive: true,
    lifelines: {
      ...state.lifelines,
      [color]: {
        ...state.lifelines[color],
        extraTurn: state.lifelines[color].extraTurn - 1,
      },
    },
    moveHistory: [...state.moveHistory, `[${color.toUpperCase()} EXTRA TURN PRIMED]`],
    bannerMessage: 'EXTRA TURN ARMED! PLAY YOUR MOVE',
  };
}

/**
 * Lifeline 2: Undo (1 charge per player).
 * Rewinds to the acting player's previous decision snapshot while permanently spending the Undo lifeline.
 */
export function useUndoLifeline(
  state: GameState,
  actorColor: Color = state.turn
): GameState {
  if (state.status !== 'active') return state;
  if (state.pendingPromotion || state.pendingTrade) return state;
  if (state.lifelines[actorColor].undo <= 0) return state;
  if (state.undoHistory.length === 0) return state;

  // Find the most recent snapshot where it was actorColor's turn
  let targetIdx = -1;
  for (let i = state.undoHistory.length - 1; i >= 0; i--) {
    if (state.undoHistory[i].turn === actorColor) {
      targetIdx = i;
      break;
    }
  }
  // Fallback to the latest snapshot if actor hasn't moved yet
  if (targetIdx === -1) {
    targetIdx = state.undoHistory.length - 1;
  }

  const snap = state.undoHistory[targetIdx];
  const remainingHistory = state.undoHistory.slice(0, targetIdx);

  return {
    ...state,
    pieces: clonePieces(snap.pieces),
    turn: snap.turn,
    ply: snap.ply,
    capturedWhite: [...snap.capturedWhite],
    capturedBlack: [...snap.capturedBlack],
    enPassantTarget: snap.enPassantTarget ? { ...snap.enPassantTarget } : null,
    lastMove: snap.lastMove ? { ...snap.lastMove } : null,
    pendingSecondPawnId: null,
    pendingPromotion: null,
    pendingTrade: null,
    extraTurnActive: false,
    lifelines: {
      ...state.lifelines,
      [actorColor]: {
        ...state.lifelines[actorColor],
        undo: state.lifelines[actorColor].undo - 1,
      },
    },
    undoHistory: remainingHistory,
    moveHistory: [...state.moveHistory, `[${actorColor.toUpperCase()} USED UNDO]`],
    bannerMessage: `${actorColor === 'w' ? 'WHITE' : 'BLACK'} REWOUND TIME!`,
  };
}

/**
 * Lifeline 3: Piece Swap (1 charge per player).
 * Swaps any two of the current player's own pieces if it does not leave their King in check.
 */
export function canSwapPieces(
  state: GameState,
  pieceAId: string,
  pieceBId: string
): boolean {
  if (state.status !== 'active') return false;
  if (state.pendingPromotion || state.pendingTrade || state.pendingSecondPawnId) return false;
  if (state.lifelines[state.turn].swap <= 0) return false;
  if (pieceAId === pieceBId) return false;

  const pieceA = state.pieces.find((p) => p.id === pieceAId);
  const pieceB = state.pieces.find((p) => p.id === pieceBId);
  if (!pieceA || !pieceB) return false;
  if (pieceA.color !== state.turn || pieceB.color !== state.turn) return false;

  const swapped = clonePieces(state.pieces);
  const a = swapped.find((p) => p.id === pieceAId)!;
  const b = swapped.find((p) => p.id === pieceBId)!;
  const tmpRow = a.row;
  const tmpCol = a.col;
  a.row = b.row;
  a.col = b.col;
  b.row = tmpRow;
  b.col = tmpCol;

  return !isKingInCheck(swapped, state.turn);
}

export function executePieceSwap(
  state: GameState,
  pieceAId: string,
  pieceBId: string
): GameState {
  if (!canSwapPieces(state, pieceAId, pieceBId)) return state;

  const color = state.turn;
  const undoHistory = [...state.undoHistory.slice(-11), makeSnapshot(state)];
  const nextPieces = clonePieces(state.pieces);
  const a = nextPieces.find((p) => p.id === pieceAId)!;
  const b = nextPieces.find((p) => p.id === pieceBId)!;

  const fromSq = { row: a.row, col: a.col };
  const toSq = { row: b.row, col: b.col };

  a.row = toSq.row;
  a.col = toSq.col;
  a.hasMoved = true;
  b.row = fromSq.row;
  b.col = fromSq.col;
  b.hasMoved = true;

  const notation = `SWAP ${squareToAlgebraic(fromSq)}<>${squareToAlgebraic(toSq)}`;

  const nextState: GameState = {
    ...state,
    pieces: nextPieces,
    ply: state.ply + 1,
    enPassantTarget: null,
    lifelines: {
      ...state.lifelines,
      [color]: {
        ...state.lifelines[color],
        swap: state.lifelines[color].swap - 1,
      },
    },
    lastMove: {
      from: fromSq,
      to: toSq,
      notation,
      actor: color,
    },
    moveHistory: [...state.moveHistory, notation],
    undoHistory,
  };

  return finalizeTurnAndEvaluateEnd(nextState);
}

/**
 * Trade Request Feature (2 charges per player):
 * Propose trading one of your non-King pieces for one of the opponent's non-King pieces
 * anywhere on the board without being in capture position!
 */
export function canProposeTrade(
  state: GameState,
  proposerPieceId: string,
  targetPieceId: string
): boolean {
  if (state.status !== 'active') return false;
  if (state.pendingPromotion || state.pendingTrade || state.pendingSecondPawnId) return false;
  if (state.lifelines[state.turn].tradeRequests <= 0) return false;

  const mine = state.pieces.find((p) => p.id === proposerPieceId);
  const theirs = state.pieces.find((p) => p.id === targetPieceId);
  if (!mine || !theirs) return false;
  if (mine.color !== state.turn || theirs.color === state.turn) return false;
  if (mine.type === 'king' || theirs.type === 'king') return false;
  // Cannot trade away a promoted pawn while its 1-turn post-promotion shield is active
  if (isProtectedFromCapture(theirs)) return false;

  return true;
}

export function proposeTradeRequest(
  state: GameState,
  proposerPieceId: string,
  targetPieceId: string
): GameState {
  if (!canProposeTrade(state, proposerPieceId, targetPieceId)) return state;
  const color = state.turn;
  return {
    ...state,
    lifelines: {
      ...state.lifelines,
      [color]: {
        ...state.lifelines[color],
        tradeRequests: state.lifelines[color].tradeRequests - 1,
      },
    },
    pendingTrade: {
      proposerColor: color,
      proposerPieceId,
      targetPieceId,
    },
    bannerMessage: 'TRADE REQUEST SENT! AWAITING REPLY',
  };
}

export function respondToTradeRequest(state: GameState, accept: boolean): GameState {
  if (!state.pendingTrade || state.status !== 'active') return state;
  const { proposerColor, proposerPieceId, targetPieceId } = state.pendingTrade;

  if (!accept) {
    return {
      ...state,
      pendingTrade: null,
      moveHistory: [...state.moveHistory, `[TRADE DECLINED]`],
      bannerMessage: `TRADE DECLINED! ${state.turn === 'w' ? 'WHITE' : 'BLACK'} TO MOVE`,
    };
  }

  const mine = state.pieces.find((p) => p.id === proposerPieceId);
  const theirs = state.pieces.find((p) => p.id === targetPieceId);
  if (!mine || !theirs) {
    return { ...state, pendingTrade: null };
  }

  const undoHistory = [...state.undoHistory.slice(-11), makeSnapshot(state)];
  const nextPieces = state.pieces.filter(
    (p) => p.id !== proposerPieceId && p.id !== targetPieceId
  );

  const capturedWhite = [...state.capturedWhite];
  const capturedBlack = [...state.capturedBlack];
  if (mine.color === 'w') capturedWhite.push(mine.type);
  else capturedBlack.push(mine.type);
  if (theirs.color === 'w') capturedWhite.push(theirs.type);
  else capturedBlack.push(theirs.type);

  const notation = `TRADE ${mine.type.toUpperCase()}@${squareToAlgebraic(mine)}<>${theirs.type.toUpperCase()}@${squareToAlgebraic(theirs)}`;

  return {
    ...state,
    pieces: nextPieces,
    ply: state.ply + 1,
    capturedWhite,
    capturedBlack,
    pendingTrade: null,
    undoHistory,
    moveHistory: [...state.moveHistory, notation],
    bannerMessage: `TRADE ACCEPTED! ${proposerColor === 'w' ? 'WHITE' : 'BLACK'} TO MOVE`,
  };
}

export function resignGame(state: GameState, resigningColor: Color): GameState {
  if (state.status !== 'active') return state;
  const winner = oppositeColor(resigningColor);
  return {
    ...state,
    status: 'finished',
    winner,
    winReason: 'RESIGNATION',
    pendingPromotion: null,
    pendingTrade: null,
    pendingSecondPawnId: null,
    bannerMessage: `${winner === 'w' ? 'WHITE' : 'BLACK'} WINS BY RESIGNATION!`,
  };
}

/**
 * Serializes GameState into a compact, Firestore-native Map payload (no JSON.stringify).
 */
export function toFirestorePayload(state: GameState): FirestoreStatePayload {
  const latestSnap =
    state.undoHistory.length > 0 ? state.undoHistory[state.undoHistory.length - 1] : null;
  return {
    pieces: clonePieces(state.pieces),
    lifelines: {
      w: { ...state.lifelines.w },
      b: { ...state.lifelines.b },
    },
    capturedWhite: [...state.capturedWhite],
    capturedBlack: [...state.capturedBlack],
    pendingSecondPawnId: state.pendingSecondPawnId,
    pendingPromotion: state.pendingPromotion
      ? {
          ...state.pendingPromotion,
          options: [...state.pendingPromotion.options],
        }
      : null,
    pendingTrade: state.pendingTrade ? { ...state.pendingTrade } : null,
    extraTurnActive: state.extraTurnActive,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    enPassantTarget: state.enPassantTarget ? { ...state.enPassantTarget } : null,
    undoSnapshot: latestSnap
      ? {
          ...latestSnap,
          pieces: clonePieces(latestSnap.pieces),
          capturedWhite: [...latestSnap.capturedWhite],
          capturedBlack: [...latestSnap.capturedBlack],
        }
      : null,
  };
}

export function fromFirestoreMatch(
  payload: FirestoreStatePayload,
  meta: {
    turn: Color;
    ply: number;
    status: 'waiting' | 'active' | 'finished' | 'abandoned';
    winner: '' | Color | 'draw';
    winReason: string;
  },
  moveHistory: string[] = []
): GameState {
  const banner =
    meta.status === 'finished'
      ? meta.winner === 'draw'
        ? `DRAW — ${meta.winReason}`
        : `${meta.winner === 'w' ? 'WHITE' : 'BLACK'} WINS (${meta.winReason})`
      : payload.pendingTrade
        ? 'TRADE REQUEST PENDING!'
        : payload.pendingPromotion
          ? 'PAWN PROMOTION IN PROGRESS'
          : payload.pendingSecondPawnId
            ? 'DOUBLE PAWN STEP ACTIVE'
            : `${meta.turn === 'w' ? 'WHITE' : 'BLACK'} TO MOVE`;

  return {
    pieces: clonePieces(payload.pieces ?? []),
    turn: meta.turn,
    ply: meta.ply,
    status: meta.status === 'finished' || meta.status === 'abandoned' ? 'finished' : 'active',
    winner: meta.winner,
    winReason: meta.winReason,
    lifelines: {
      w: { ...payload.lifelines.w },
      b: { ...payload.lifelines.b },
    },
    extraTurnActive: Boolean(payload.extraTurnActive),
    pendingSecondPawnId: payload.pendingSecondPawnId ?? null,
    pendingPromotion: payload.pendingPromotion ?? null,
    pendingTrade: payload.pendingTrade ?? null,
    capturedWhite: [...(payload.capturedWhite ?? [])],
    capturedBlack: [...(payload.capturedBlack ?? [])],
    enPassantTarget: payload.enPassantTarget ?? null,
    lastMove: payload.lastMove ?? null,
    moveHistory,
    undoHistory: payload.undoSnapshot ? [payload.undoSnapshot] : [],
    bannerMessage: banner,
  };
}
