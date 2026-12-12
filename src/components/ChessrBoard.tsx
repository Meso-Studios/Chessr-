import React from 'react';
import { Color, GameState, MoveOption, Piece } from '../game/types';
import { isKingInCheck, PROMOTED_BEHAVIORS, squareToAlgebraic } from '../game/engine';
import { PixelPieceSprite } from './PixelSprites';

interface ChessrBoardProps {
  gameState: GameState;
  flipped: boolean;
  selectedPieceId: string | null;
  legalMoves: MoveOption[];
  interactionMode: 'normal' | 'swap' | 'trade_mine' | 'trade_theirs';
  swapFirstPieceId: string | null;
  tradeMinePieceId: string | null;
  canInteract: boolean;
  onSquareClick: (row: number, col: number) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export const ChessrBoard: React.FC<ChessrBoardProps> = ({
  gameState,
  flipped,
  selectedPieceId,
  legalMoves,
  interactionMode,
  swapFirstPieceId,
  tradeMinePieceId,
  canInteract,
  onSquareClick,
}) => {
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const whiteInCheck = isKingInCheck(gameState.pieces, 'w');
  const blackInCheck = isKingInCheck(gameState.pieces, 'b');

  const pieceMap = new Map<string, Piece>();
  for (const p of gameState.pieces) {
    pieceMap.set(`${p.row},${p.col}`, p);
  }

  const legalMap = new Map<string, MoveOption>();
  for (const m of legalMoves) {
    legalMap.set(`${m.to.row},${m.to.col}`, m);
  }

  const getSquareAriaLabel = (row: number, col: number, piece?: Piece, move?: MoveOption) => {
    const alg = squareToAlgebraic({ row, col });
    const parts: string[] = [`Square ${alg}`];
    if (piece) {
      const side = piece.color === 'w' ? 'White' : 'Black';
      const name = piece.type.charAt(0).toUpperCase() + piece.type.slice(1);
      parts.push(`${side} ${name}`);
      if (piece.promotedBehavior) {
        parts.push(`Behavior ${PROMOTED_BEHAVIORS[piece.promotedBehavior].label}`);
      }
      if ((piece.shieldTurnsRemaining ?? 0) > 0) {
        parts.push('Shielded');
      }
    } else {
      parts.push('Empty');
    }
    if (move) {
      parts.push(move.isCapture ? 'Legal capture' : 'Legal move');
    }
    return parts.join(', ');
  };

  return (
    <div className="block w-full select-none">
      {/* Outer 8-bit Pixel Board Frame */}
      <div
        className="pixel-frame p-1.5 sm:p-2"
        style={{ backgroundColor: 'var(--lcd-3)' }}
      >
        <div
          className="grid grid-cols-8 grid-rows-8 aspect-square w-full border-2 border-[var(--lcd-3)]"
          role="grid"
          aria-label="Chessr 8 by 8 game board"
          data-testid="chessr-board"
        >
          {rows.map((row) =>
            cols.map((col) => {
              const isLight = (row + col) % 2 === 0;
              const piece = pieceMap.get(`${row},${col}`);
              const move = legalMap.get(`${row},${col}`);
              const isSelected = Boolean(piece && piece.id === selectedPieceId);
              const isSwapFirst = Boolean(piece && piece.id === swapFirstPieceId);
              const isTradeMine = Boolean(piece && piece.id === tradeMinePieceId);

              const isLastFrom =
                gameState.lastMove?.from.row === row &&
                gameState.lastMove?.from.col === col;
              const isLastTo =
                gameState.lastMove?.to.row === row &&
                gameState.lastMove?.to.col === col;

              const isCheckedKing =
                piece?.type === 'king' &&
                ((piece.color === 'w' && whiteInCheck) ||
                  (piece.color === 'b' && blackInCheck));

              const isEligibleSecondPawn =
                Boolean(gameState.pendingSecondPawnId) &&
                piece?.color === gameState.turn &&
                piece?.type === 'pawn' &&
                !piece?.promotedBehavior &&
                piece?.id !== gameState.pendingSecondPawnId;

              const isSwapCandidate =
                interactionMode === 'swap' && piece?.color === gameState.turn;

              const isTradeCandidate =
                (interactionMode === 'trade_mine' &&
                  piece?.color === gameState.turn &&
                  piece?.type !== 'king') ||
                (interactionMode === 'trade_theirs' &&
                  piece?.color !== gameState.turn &&
                  piece?.type !== 'king' &&
                  (piece?.shieldTurnsRemaining ?? 0) === 0);

              let bg = isLight ? 'var(--board-sq-light)' : 'var(--board-sq-dark)';
              if (isSelected || isSwapFirst || isTradeMine) {
                bg = 'var(--lcd-hi)';
              } else if (isLastTo || isLastFrom) {
                bg = isLight
                  ? 'var(--board-sq-last-light)'
                  : 'var(--board-sq-last-dark)';
              }

              const showRank = col === (flipped ? 7 : 0);
              const showFile = row === (flipped ? 0 : 7);

              const specialTag = move?.isKingKnightJump
                ? 'K-L'
                : move?.isShogunDiagCapture
                  ? 'S-X'
                  : move?.isBackwardPawnCapture
                    ? 'B-X'
                    : null;

              const pieceColor: Color | undefined = piece?.color;

              return (
                <button
                  key={`${row}-${col}`}
                  type="button"
                  data-square={squareToAlgebraic({ row, col })}
                  data-piece={piece ? `${piece.color}_${piece.type}` : ''}
                  aria-label={getSquareAriaLabel(row, col, piece, move)}
                  disabled={!canInteract && !piece}
                  onClick={() => onSquareClick(row, col)}
                  className="relative w-full h-full min-w-0 min-h-0 overflow-hidden flex items-center justify-center p-0 border-0 cursor-pointer focus-visible:z-20 transition-transform duration-75"
                  style={{
                    backgroundColor: bg,
                    boxShadow: isCheckedKing
                      ? 'inset 0 0 0 4px var(--lcd-3), inset 0 0 0 7px var(--piece-w-fill)'
                      : isSelected || isSwapFirst || isTradeMine
                        ? 'inset 0 0 0 4px var(--lcd-3)'
                        : isEligibleSecondPawn || isSwapCandidate || isTradeCandidate
                          ? 'inset 0 0 0 3px var(--piece-w-fill)'
                          : undefined,
                  }}
                >
                  {/* Rank number on left edge */}
                  {showRank && (
                    <span
                      className="absolute top-0.5 left-1 text-[9px] sm:text-[11px] leading-none font-bold pointer-events-none z-20"
                      style={{
                        color: isLight
                          ? 'var(--board-coord-on-light)'
                          : 'var(--board-coord-on-dark)',
                      }}
                    >
                      {8 - row}
                    </span>
                  )}

                  {/* File letter on bottom edge */}
                  {showFile && (
                    <span
                      className="absolute bottom-0.5 right-1 text-[9px] sm:text-[11px] leading-none font-bold pointer-events-none z-20"
                      style={{
                        color: isLight
                          ? 'var(--board-coord-on-light)'
                          : 'var(--board-coord-on-dark)',
                      }}
                    >
                      {FILES[col]}
                    </span>
                  )}

                  {/* Legal Move Dot (Empty square) */}
                  {move && !move.isCapture && (
                    <span
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-[var(--piece-w-stroke)] pointer-events-none z-10"
                      style={{ backgroundColor: 'var(--piece-w-fill)' }}
                      aria-hidden="true"
                    />
                  )}

                  {/* Legal Capture Corner Reticles */}
                  {move && move.isCapture && (
                    <svg
                      viewBox="0 0 24 24"
                      className="absolute inset-0 w-full h-full pointer-events-none z-10"
                      shapeRendering="crispEdges"
                      aria-hidden="true"
                    >
                      <rect x="1" y="1" width="6" height="2" fill="var(--piece-w-fill)" />
                      <rect x="1" y="1" width="2" height="6" fill="var(--piece-w-fill)" />
                      <rect x="17" y="1" width="6" height="2" fill="var(--piece-w-fill)" />
                      <rect x="21" y="1" width="2" height="6" fill="var(--piece-w-fill)" />
                      <rect x="1" y="21" width="6" height="2" fill="var(--piece-w-fill)" />
                      <rect x="1" y="17" width="2" height="6" fill="var(--piece-w-fill)" />
                      <rect x="17" y="21" width="6" height="2" fill="var(--piece-w-fill)" />
                      <rect x="21" y="17" width="2" height="6" fill="var(--piece-w-fill)" />
                    </svg>
                  )}

                  {/* Special Chessr Move Micro-Tag (King Leap / Shogun Slash / Back Capture) */}
                  {specialTag && (
                    <span
                      className="absolute top-0.5 right-0.5 px-1 py-0.5 text-[7px] sm:text-[8px] leading-none font-pixel-display pointer-events-none z-20"
                      style={{
                        backgroundColor: 'var(--lcd-3)',
                        color: 'var(--lcd-0)',
                      }}
                    >
                      {specialTag}
                    </span>
                  )}

                  {/* Piece Sprite */}
                  {piece && pieceColor && (
                    <PixelPieceSprite
                      type={piece.type}
                      color={pieceColor}
                      promotedBehavior={piece.promotedBehavior}
                      shielded={(piece.shieldTurnsRemaining ?? 0) > 0}
                      responsive
                      className="w-[78%] h-[78%] sm:w-[82%] sm:h-[82%] z-10"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
