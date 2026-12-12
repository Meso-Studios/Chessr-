export type Color = 'w' | 'b';

export type PieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn'
  | 'shogun';

export type PromotedBehavior =
  | 'knight_leap'
  | 'bishop_slide'
  | 'rook_slide'
  | 'shogun_strike'
  | 'queen_omni'
  | 'king_royal';

export interface BehaviorMeta {
  id: PromotedBehavior;
  sourcePiece: PieceType;
  label: string;
  badge: string;
  description: string;
}

export interface Piece {
  id: string;
  type: PieceType;
  color: Color;
  row: number; // 0 (rank 8) to 7 (rank 1)
  col: number; // 0 (file a) to 7 (file h)
  hasMoved: boolean;
  promotedBehavior?: PromotedBehavior;
  /** Number of opponent turns remaining where this promoted pawn cannot be captured */
  shieldTurnsRemaining?: number;
}

export interface Square {
  row: number;
  col: number;
}

export interface MoveOption {
  from: Square;
  to: Square;
  isCapture: boolean;
  capturedPieceId?: string;
  isCastle?: 'kingside' | 'queenside';
  isEnPassant?: boolean;
  isForwardPawnAdvance?: boolean;
  isBackwardPawnCapture?: boolean;
  isShogunDiagCapture?: boolean;
  isKingKnightJump?: boolean;
}

export interface PlayerLifelines {
  extraTurn: number; // starts at 1
  undo: number; // starts at 1
  swap: number; // starts at 1
  tradeRequests: number; // starts at 2
}

export interface PendingPromotion {
  pawnId: string;
  color: Color;
  options: PromotedBehavior[];
  /** Whether the move that caused promotion was a forward pawn advance eligible for 2nd pawn step */
  allowSecondPawnAfter: boolean;
}

export interface PendingTrade {
  proposerColor: Color;
  proposerPieceId: string;
  targetPieceId: string;
}

export interface LastMoveHighlight {
  from: Square;
  to: Square;
  notation: string;
  actor: Color;
}

export interface UndoSnapshot {
  pieces: Piece[];
  turn: Color;
  ply: number;
  capturedWhite: PieceType[];
  capturedBlack: PieceType[];
  enPassantTarget: Square | null;
  lastMove: LastMoveHighlight | null;
}

export interface GameState {
  pieces: Piece[];
  turn: Color;
  ply: number;
  status: 'active' | 'finished';
  winner: '' | Color | 'draw';
  winReason: string;
  lifelines: Record<Color, PlayerLifelines>;
  extraTurnActive: boolean;
  pendingSecondPawnId: string | null;
  pendingPromotion: PendingPromotion | null;
  pendingTrade: PendingTrade | null;
  capturedWhite: PieceType[]; // White pieces captured by Black
  capturedBlack: PieceType[]; // Black pieces captured by White
  enPassantTarget: Square | null;
  lastMove: LastMoveHighlight | null;
  moveHistory: string[];
  /** Compact per-turn snapshots for the Undo lifeline */
  undoHistory: UndoSnapshot[];
  /** Ephemeral status banner message for feedback */
  bannerMessage: string;
}

export type GameMode = 'cpu' | 'pass_and_play' | 'online';

export type CpuDifficulty = 'novice' | 'tactician' | 'shogun';

export type AvatarId =
  | 'king'
  | 'shogun'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn';

export type GameBoyPalette = 'dmg' | 'pocket' | 'gbc';

export interface PlayerProfile {
  uid: string;
  callsign: string;
  avatarId: AvatarId;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  gamesPlayed: number;
  isPublic: boolean;
}

export interface MatchRecordItem {
  recordId: string;
  ownerUid: string;
  opponentName: string;
  opponentElo: number;
  result: 'win' | 'loss' | 'draw';
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  mode: 'online' | 'cpu';
  movesCount: number;
  createdAtMs: number;
}

/** Native Firestore-friendly payload (no JSON.stringify) */
export interface FirestoreStatePayload {
  pieces: Piece[];
  lifelines: Record<Color, PlayerLifelines>;
  capturedWhite: PieceType[];
  capturedBlack: PieceType[];
  pendingSecondPawnId: string | null;
  pendingPromotion: PendingPromotion | null;
  pendingTrade: PendingTrade | null;
  extraTurnActive: boolean;
  lastMove: LastMoveHighlight | null;
  enPassantTarget: Square | null;
  undoSnapshot: UndoSnapshot | null;
}

export interface OnlineMatchDoc {
  matchId: string;
  roomCode: string;
  status: 'waiting' | 'active' | 'finished' | 'abandoned';
  isPublic: boolean;
  whiteUid: string;
  whiteName: string;
  whiteElo: number;
  blackUid: string;
  blackName: string;
  blackElo: number;
  turn: Color;
  ply: number;
  winner: '' | Color | 'draw';
  winReason: string;
  eloSettled: boolean;
  statePayload: FirestoreStatePayload;
}
