import React from 'react';
import { OnlineMatchDoc, PlayerProfile } from '../game/types';
import { PixelIcon } from './PixelSprites';

interface OnlineLobbyModalProps {
  isSignedIn: boolean;
  authLoading: boolean;
  profile: PlayerProfile;
  openMatches: OnlineMatchDoc[];
  hostingMatch: OnlineMatchDoc | null;
  busy: boolean;
  errorMsg: string;
  onSignIn: () => void;
  onCreateMatch: (isPublic: boolean) => void;
  onJoinByCode: (code: string) => void;
  onCancelHosting: () => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  isSignedIn,
  authLoading,
  profile,
  openMatches,
  hostingMatch,
  busy,
  errorMsg,
  onSignIn,
  onCreateMatch,
  onJoinByCode,
  onCancelHosting,
  onClose,
}) => {
  const [joinCode, setJoinCode] = React.useState('');
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    if (!hostingMatch) return;
    navigator.clipboard?.writeText(hostingMatch.roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Online Link Cable Multiplayer Lobby"
    >
      <div className="pixel-panel gb-lcd-surface max-w-lg w-full max-h-[88vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[var(--lcd-3)] pb-2.5">
          <div className="flex items-center gap-2">
            <PixelIcon kind="link" size={18} />
            <h2 className="font-pixel-display text-xs sm:text-sm">
              GAME LINK ONLINE
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-2.5 py-1 font-pixel-display text-[10px]"
            aria-label="Close online lobby"
          >
            CLOSE
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-3)] text-[var(--lcd-0)] text-xs"
          >
            {errorMsg}
          </div>
        )}

        {!isSignedIn ? (
          <div className="p-4 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-center space-y-3">
            <p className="font-pixel-display text-[11px] leading-relaxed">
              SIGN IN TO PLAY RANKED ONLINE MULTIPLAYER
            </p>
            <p className="text-xs leading-snug">
              CONNECT YOUR GOOGLE ACCOUNT TO CREATE ROOMS, JOIN LIVE OPPONENTS, AND CLIMB THE GLOBAL CHESSR ELO LADDER.
            </p>
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="pixel-btn-dark px-5 py-2.5 font-pixel-display text-[11px]"
            >
              {authLoading ? 'CONNECTING...' : 'SIGN IN WITH GOOGLE'}
            </button>
          </div>
        ) : hostingMatch ? (
          <div className="p-4 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-center space-y-4">
            <div className="font-pixel-display text-xs animate-pixel-blink">
              WAITING FOR CHALLENGER...
            </div>
            <div className="space-y-1">
              <div className="text-xs">SHARE THIS LINK CODE:</div>
              <div className="font-pixel-display text-2xl tracking-widest py-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-0)]">
                {hostingMatch.roomCode}
              </div>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="pixel-btn px-4 py-2 font-pixel-display text-[10px]"
              >
                {copied ? 'COPIED!' : 'COPY CODE'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onCancelHosting}
                className="pixel-btn-dark px-4 py-2 font-pixel-display text-[10px]"
              >
                CANCEL ROOM
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Create Match Controls */}
            <div className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-pixel-display text-[10px]">
                  HOST NEW MATCH
                </span>
                <span>
                  {profile.callsign} · {profile.elo} ELO
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCreateMatch(true)}
                  className="pixel-btn-dark py-2.5 font-pixel-display text-[10px]"
                >
                  PUBLIC ROOM
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCreateMatch(false)}
                  className="pixel-btn py-2.5 font-pixel-display text-[10px]"
                >
                  PRIVATE CODE
                </button>
              </div>
            </div>

            {/* Join by Room Code */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim()) onJoinByCode(joinCode.trim());
              }}
              className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] space-y-2"
            >
              <label
                htmlFor="chessr-room-code"
                className="block font-pixel-display text-[10px]"
              >
                JOIN BY LINK CODE
              </label>
              <div className="flex gap-2">
                <input
                  id="chessr-room-code"
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="E.G. GB4K9A"
                  className="flex-1 min-w-0 px-3 py-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-0)] text-xs font-pixel-display uppercase"
                />
                <button
                  type="submit"
                  disabled={busy || joinCode.trim().length < 4}
                  className="pixel-btn-dark px-4 py-2 font-pixel-display text-[10px] shrink-0"
                >
                  JOIN
                </button>
              </div>
            </form>

            {/* Open Public Challenges */}
            <div className="space-y-2">
              <div className="font-pixel-display text-[10px]">
                OPEN CHALLENGES ({openMatches.length})
              </div>
              {openMatches.length === 0 ? (
                <div className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-xs text-center">
                  NO OPEN ROOMS RIGHT NOW. HOST A PUBLIC ROOM ABOVE!
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {openMatches.map((m) => (
                    <div
                      key={m.matchId}
                      className="p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-pixel-display text-[10px] truncate">
                          {m.whiteName}
                        </div>
                        <div className="text-xs">
                          {m.whiteElo} ELO · CODE {m.roomCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || m.whiteUid === profile.uid}
                        onClick={() => onJoinByCode(m.roomCode)}
                        className="pixel-btn-dark px-3 py-1.5 font-pixel-display text-[10px] shrink-0"
                      >
                        {m.whiteUid === profile.uid ? 'YOURS' : 'JOIN'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
