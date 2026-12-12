import React from 'react';
import {
  Color,
  GameState,
  Piece,
  PromotedBehavior,
} from '../game/types';
import { PROMOTED_BEHAVIORS, squareToAlgebraic } from '../game/engine';
import { PixelIcon, PixelPieceSprite } from './PixelSprites';

/* ============================================================================
 * 1. PAWN BEHAVIOR PROMOTION MODAL (Random Behavior + 1-Turn Shield)
 * ============================================================================ */
export const PromotionModal: React.FC<{
  color: Color;
  options: PromotedBehavior[];
  onSelect: (behavior: PromotedBehavior) => void;
}> = ({ color, options, onSelect }) => {
  const handleRandomPick = () => {
    const pick = options[Math.floor(Math.random() * options.length)];
    onSelect(pick);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Pawn Behavior Promotion"
    >
      <div className="pixel-panel gb-lcd-surface max-w-md w-full p-5 space-y-4">
        <div className="text-center space-y-1.5 border-b-2 border-[var(--lcd-3)] pb-3">
          <h2 className="font-pixel-display text-xs sm:text-sm">
            PAWN EVOLUTION!
          </h2>
          <p className="text-xs leading-snug">
            KEEP YOUR PAWN &amp; ABSORB A RANDOM PIECE BEHAVIOR
          </p>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold">
            <PixelIcon kind="shield" size={14} />
            <span>1-TURN OPPONENT CAPTURE IMMUNITY INCLUDED</span>
          </div>
        </div>

        <div className="space-y-2.5">
          {options.map((behavior) => {
            const meta = PROMOTED_BEHAVIORS[behavior];
            return (
              <button
                key={behavior}
                type="button"
                onClick={() => onSelect(behavior)}
                className="pixel-btn w-full p-3 flex items-center gap-3 text-left"
              >
                <PixelPieceSprite
                  type={meta.sourcePiece}
                  color={color}
                  size={36}
                  className="shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-pixel-display text-[11px] leading-tight">
                    {meta.label} [{meta.badge}]
                  </div>
                  <div className="text-xs leading-snug mt-0.5 opacity-90">
                    {meta.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRandomPick}
          className="pixel-btn-dark w-full py-2.5 font-pixel-display text-[11px]"
        >
          ROLL RANDOM BEHAVIOR
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. INCOMING TRADE REQUEST MODAL (Accept / Decline)
 * ============================================================================ */
export const IncomingTradeModal: React.FC<{
  gameState: GameState;
  proposerLabel: string;
  onRespond: (accept: boolean) => void;
}> = ({ gameState, proposerLabel, onRespond }) => {
  const trade = gameState.pendingTrade;
  if (!trade) return null;

  const offered = gameState.pieces.find((p) => p.id === trade.proposerPieceId);
  const requested = gameState.pieces.find((p) => p.id === trade.targetPieceId);
  if (!offered || !requested) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Incoming Piece Trade Request"
    >
      <div className="pixel-panel gb-lcd-surface max-w-md w-full p-5 space-y-4">
        <div className="text-center border-b-2 border-[var(--lcd-3)] pb-3 space-y-1">
          <div className="inline-flex items-center gap-2 font-pixel-display text-xs">
            <PixelIcon kind="trade" size={16} />
            <span>TRADE REQUEST!</span>
          </div>
          <p className="text-xs">
            {proposerLabel} OFFERS A NON-CONTACT PIECE TRADE:
          </p>
        </div>

        <div className="grid grid-cols-3 items-center gap-2 py-2">
          <div className="flex flex-col items-center text-center gap-1 p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
            <PixelPieceSprite
              type={offered.type}
              color={offered.color}
              promotedBehavior={offered.promotedBehavior}
              size={40}
            />
            <span className="font-pixel-display text-[9px] uppercase">
              {offered.type}
            </span>
            <span className="text-[11px]">{squareToAlgebraic(offered)}</span>
          </div>

          <div className="text-center font-pixel-display text-xs">
            &lt;-&gt;
          </div>

          <div className="flex flex-col items-center text-center gap-1 p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
            <PixelPieceSprite
              type={requested.type}
              color={requested.color}
              promotedBehavior={requested.promotedBehavior}
              size={40}
            />
            <span className="font-pixel-display text-[9px] uppercase">
              {requested.type}
            </span>
            <span className="text-[11px]">{squareToAlgebraic(requested)}</span>
          </div>
        </div>

        <p className="text-xs text-center">
          ACCEPTING REMOVES BOTH PIECES FROM THE BOARD IMMEDIATELY.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onRespond(true)}
            className="pixel-btn-dark py-2.5 font-pixel-display text-[10px]"
          >
            ACCEPT TRADE
          </button>
          <button
            type="button"
            onClick={() => onRespond(false)}
            className="pixel-btn py-2.5 font-pixel-display text-[10px]"
          >
            DECLINE
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. TRADE BUILDER MODAL (Pick Your Piece + Enemy Piece)
 * ============================================================================ */
export const TradeBuilderModal: React.FC<{
  myPieces: Piece[];
  enemyPieces: Piece[];
  remainingCharges: number;
  onConfirm: (myPieceId: string, enemyPieceId: string) => void;
  onClose: () => void;
}> = ({ myPieces, enemyPieces, remainingCharges, onConfirm, onClose }) => {
  const [mineId, setMineId] = React.useState<string>(myPieces[0]?.id ?? '');
  const [theirsId, setTheirsId] = React.useState<string>(enemyPieces[0]?.id ?? '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Propose Trade Request"
    >
      <div className="pixel-panel gb-lcd-surface max-w-lg w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[var(--lcd-3)] pb-2.5">
          <h2 className="font-pixel-display text-xs">
            TRADE REQUEST ({remainingCharges} LEFT)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-2 py-1 text-xs"
            aria-label="Close trade builder"
          >
            X
          </button>
        </div>

        <p className="text-xs leading-snug">
          SELECT ONE OF YOUR PIECES &amp; ONE OPPONENT PIECE ANYWHERE ON THE BOARD TO PROPOSE A TRADE.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="font-pixel-display text-[10px]">YOUR PIECE</div>
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {myPieces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setMineId(p.id)}
                  className={`w-full p-2 border-2 border-[var(--lcd-3)] flex items-center gap-2 text-left text-xs cursor-pointer ${
                    mineId === p.id ? 'bg-[var(--lcd-3)] text-[var(--lcd-0)]' : 'bg-[var(--lcd-1)]'
                  }`}
                >
                  <span className="p-0.5 border border-[var(--lcd-3)] bg-[var(--lcd-0)] inline-flex items-center justify-center shrink-0">
                    <PixelPieceSprite
                      type={p.type}
                      color={p.color}
                      promotedBehavior={p.promotedBehavior}
                      size={24}
                    />
                  </span>
                  <span className="uppercase font-bold">{p.type}</span>
                  <span className="ml-auto">{squareToAlgebraic(p)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-pixel-display text-[10px]">OPPONENT PIECE</div>
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {enemyPieces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTheirsId(p.id)}
                  className={`w-full p-2 border-2 border-[var(--lcd-3)] flex items-center gap-2 text-left text-xs cursor-pointer ${
                    theirsId === p.id ? 'bg-[var(--lcd-3)] text-[var(--lcd-0)]' : 'bg-[var(--lcd-1)]'
                  }`}
                >
                  <span className="p-0.5 border border-[var(--lcd-3)] bg-[var(--lcd-0)] inline-flex items-center justify-center shrink-0">
                    <PixelPieceSprite
                      type={p.type}
                      color={p.color}
                      promotedBehavior={p.promotedBehavior}
                      size={24}
                    />
                  </span>
                  <span className="uppercase font-bold">{p.type}</span>
                  <span className="ml-auto">{squareToAlgebraic(p)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-4 py-2 font-pixel-display text-[10px]"
          >
            CANCEL
          </button>
          <button
            type="button"
            disabled={!mineId || !theirsId}
            onClick={() => onConfirm(mineId, theirsId)}
            className="pixel-btn-dark px-4 py-2 font-pixel-display text-[10px]"
          >
            SEND OFFER
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. CHESSR RULES MANUAL MODAL
 * ============================================================================ */
export const RulesCodexModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
    role="dialog"
    aria-modal="true"
    aria-label="Chessr Rules Manual"
  >
    <div className="pixel-panel gb-lcd-surface max-w-xl w-full max-h-[86vh] overflow-y-auto p-5 space-y-4">
      <div className="flex items-center justify-between border-b-2 border-[var(--lcd-3)] pb-2.5">
        <h2 className="font-pixel-display text-xs sm:text-sm">
          CHESSR FIELD MANUAL
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="pixel-btn px-2.5 py-1 font-pixel-display text-[10px]"
          aria-label="Close rules manual"
        >
          CLOSE
        </button>
      </div>

      <div className="space-y-3 text-xs leading-relaxed">
        <div className="flex items-start gap-3 p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
          <PixelPieceSprite type="shogun" color="w" size={34} className="shrink-0" />
          <div>
            <div className="font-pixel-display text-[10px]">THE SHOGUN (A1 / A8)</div>
            <p className="mt-1">
              Slides any distance horizontally or vertically like a Rook, AND can capture diagonally within 1 square!
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
          <PixelPieceSprite type="king" color="w" size={34} className="shrink-0" />
          <div>
            <div className="font-pixel-display text-[10px]">ROYAL KNIGHT-LEAP KING</div>
            <p className="mt-1">
              Moves 1 square in any direction like normal chess PLUS leaps in Knight L-shapes! (Enemy Kings also give check via L-jumps.)
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
          <PixelPieceSprite type="pawn" color="w" size={34} className="shrink-0" />
          <div>
            <div className="font-pixel-display text-[10px]">TACTICAL PAWNS</div>
            <p className="mt-1">
              1) Pawns can capture diagonally BACKWARDS as well as forwards.
              2) Whenever you advance a pawn forward, you may optionally advance a 2ND pawn forward on the same turn!
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
          <PixelPieceSprite
            type="pawn"
            color="w"
            promotedBehavior="knight_leap"
            shielded
            size={34}
            className="shrink-0"
          />
          <div>
            <div className="font-pixel-display text-[10px]">BEHAVIOR PROMOTION + SHIELD</div>
            <p className="mt-1">
              Reaching the back rank keeps your Pawn and lets you select a random behavior from a random chess piece. It gains a 1-TURN SHIELD and cannot be captured on your opponent&apos;s next turn!
            </p>
          </div>
        </div>

        <div className="p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] space-y-1">
          <div className="font-pixel-display text-[10px]">
            3 LIFELINES &amp; 2 TRADE REQUESTS
          </div>
          <p>
            Each player starts with 1 EXTRA TURN, 1 UNDO, 1 SELF-PIECE SWAP, and 2 non-contact TRADE REQUESTS (propose trading any of your non-King pieces for any enemy non-King piece anywhere on the board).
          </p>
        </div>
      </div>
    </div>
  </div>
);

/* ============================================================================
 * 5. PAUSE MODAL
 * ============================================================================ */
export const PauseModal: React.FC<{
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  canRestart: boolean;
}> = ({ onResume, onRestart, onQuit, canRestart }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
    role="dialog"
    aria-modal="true"
    aria-label="Game Paused"
  >
    <div className="pixel-panel gb-lcd-surface max-w-xs w-full p-5 text-center space-y-4">
      <h2 className="font-pixel-display text-sm border-b-2 border-[var(--lcd-3)] pb-3">
        PAUSED
      </h2>
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onResume}
          className="pixel-btn-dark w-full py-2.5 font-pixel-display text-[11px]"
        >
          RESUME
        </button>
        {canRestart && (
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn w-full py-2.5 font-pixel-display text-[11px]"
          >
            RESTART MATCH
          </button>
        )}
        <button
          type="button"
          onClick={onQuit}
          className="pixel-btn w-full py-2.5 font-pixel-display text-[11px]"
        >
          TITLE SCREEN
        </button>
      </div>
    </div>
  </div>
);

/* ============================================================================
 * 6. GAME OVER / VICTORY MODAL
 * ============================================================================ */
export const GameOverModal: React.FC<{
  winner: '' | Color | 'draw';
  winReason: string;
  playerColor: Color;
  movesCount: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number | null;
  onPlayAgain: () => void;
  onTitle: () => void;
}> = ({
  winner,
  winReason,
  playerColor,
  movesCount,
  eloBefore,
  eloAfter,
  eloDelta,
  onPlayAgain,
  onTitle,
}) => {
  const isDraw = winner === 'draw';
  const isVictory = !isDraw && winner === playerColor;
  const heading = isDraw ? 'MATCH DRAW' : isVictory ? 'VICTORY!' : 'DEFEAT';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Match Over"
    >
      <div className="pixel-panel gb-lcd-surface max-w-sm w-full p-5 text-center space-y-4">
        <div className="border-b-2 border-[var(--lcd-3)] pb-3 space-y-1">
          <div className="flex justify-center">
            <PixelPieceSprite
              type={isVictory ? 'shogun' : 'king'}
              color={isVictory ? playerColor : winner === 'b' ? 'b' : 'w'}
              size={48}
            />
          </div>
          <h2 className="font-pixel-display text-base">{heading}</h2>
          <p className="text-xs font-bold">{winReason}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
            <div className="text-[10px]">MOVES</div>
            <div className="font-pixel-display text-sm mt-1">{movesCount}</div>
          </div>
          <div className="p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
            <div className="text-[10px]">ELO</div>
            <div className="font-pixel-display text-sm mt-1">{eloAfter}</div>
          </div>
          <div className="p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)]">
            <div className="text-[10px]">DELTA</div>
            <div className="font-pixel-display text-sm mt-1">
              {eloDelta === null
                ? '--'
                : `${eloDelta >= 0 ? '+' : ''}${eloDelta}`}
            </div>
          </div>
        </div>

        {eloDelta !== null && (
          <p className="text-xs">
            RATING UPDATED: {eloBefore} -&gt; {eloAfter}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="pixel-btn-dark py-2.5 font-pixel-display text-[10px]"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="pixel-btn py-2.5 font-pixel-display text-[10px]"
          >
            TITLE
          </button>
        </div>
      </div>
    </div>
  );
};
