import React from 'react';
import {
  CpuDifficulty,
  GameBoyPalette,
  PlayerProfile,
} from '../game/types';
import { CPU_ELO_BY_DIFFICULTY, getRankTier } from '../game/elo';
import {
  ChessrTitleEmblem,
  PixelIcon,
  PixelPieceSprite,
} from './PixelSprites';

interface TitleScreenProps {
  profile: PlayerProfile;
  isSignedIn: boolean;
  cpuDifficulty: CpuDifficulty;
  palette: GameBoyPalette;
  darkMode: boolean;
  muted: boolean;
  onSelectDifficulty: (diff: CpuDifficulty) => void;
  onStartCpu: () => void;
  onOpenOnline: () => void;
  onStartPassAndPlay: () => void;
  onOpenProfile: () => void;
  onOpenRules: () => void;
  onCyclePalette: () => void;
  onToggleDarkMode: () => void;
  onToggleMute: () => void;
  onSignIn: () => void;
}

const SHOWCASE_PIECES = [
  {
    key: 'shogun',
    type: 'shogun' as const,
    title: 'SHOGUN',
    hint: 'ROOK SLIDE + 1-SQ DIAGONAL CAPTURE',
  },
  {
    key: 'king',
    type: 'king' as const,
    title: 'ROYAL KING',
    hint: 'STANDARD KING + KNIGHT L-JUMPS',
  },
  {
    key: 'pawn',
    type: 'pawn' as const,
    title: 'TACTICAL PAWN',
    hint: 'BACKWARD TAKES + DOUBLE ADVANCE',
  },
  {
    key: 'promo',
    type: 'pawn' as const,
    promotedBehavior: 'knight_leap' as const,
    shielded: true,
    title: 'EVOLVED PAWN',
    hint: 'RANDOM BEHAVIOR + 1-TURN SHIELD',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  isSignedIn,
  cpuDifficulty,
  palette,
  darkMode,
  muted,
  onSelectDifficulty,
  onStartCpu,
  onOpenOnline,
  onStartPassAndPlay,
  onOpenProfile,
  onOpenRules,
  onCyclePalette,
  onToggleDarkMode,
  onToggleMute,
  onSignIn,
}) => {
  const [focusedIdx, setFocusedIdx] = React.useState(0);
  const activePiece = SHOWCASE_PIECES[focusedIdx];
  const tier = getRankTier(profile.elo);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-6 bg-[var(--gb-shell-bg)]">
      {/* Authentic 90s Game Boy Handheld Bezel */}
      <div className="gb-hardware-bezel w-full max-w-[780px] p-4 sm:p-6 rounded-sm">
        {/* Bezel Top Decorative Stripe */}
        <div className="flex items-center justify-between gap-3 mb-3 text-[10px] text-[var(--gb-bezel-text)] tracking-wider">
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full border border-black/60"
              style={{ backgroundColor: 'var(--gb-led)' }}
              aria-hidden="true"
            />
            <span className="font-pixel-body uppercase">BATTERY</span>
          </div>
          <div className="hidden sm:block flex-1 h-[2px] bg-[#7f2b53]" aria-hidden="true" />
          <span className="font-pixel-body uppercase whitespace-nowrap">
            DOT MATRIX WITH 8-BIT SOUND
          </span>
          <div className="hidden sm:block flex-1 h-[2px] bg-[#2e3a6e]" aria-hidden="true" />
        </div>

        {/* Main 8-Bit LCD Viewport */}
        <main className="gb-lcd-surface pixel-frame p-4 sm:p-6 space-y-5">
          {/* Top Profile & Utility Strip inside LCD */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b-2 border-[var(--lcd-3)] text-xs">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2 hover:underline cursor-pointer text-left"
              aria-label={`Open profile for ${profile.callsign}, ELO ${profile.elo}`}
            >
              <PixelPieceSprite type={profile.avatarId} color="w" size={24} />
              <span className="font-pixel-display text-[10px]">
                {profile.callsign}
              </span>
              <span className="opacity-85">
                · {profile.elo} ELO · {tier.code}
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="pixel-btn px-2.5 py-1 font-pixel-display text-[9px] whitespace-nowrap"
                >
                  GOOGLE LOGIN
                </button>
              )}
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="pixel-btn px-2 py-1 font-pixel-display text-[9px] inline-flex items-center gap-1 whitespace-nowrap"
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                <PixelIcon kind={darkMode ? 'sun' : 'moon'} size={12} />
                <span>{darkMode ? 'LIGHT' : 'DARK'}</span>
              </button>
              <button
                type="button"
                onClick={onCyclePalette}
                className="pixel-btn px-2.5 py-1 font-pixel-display text-[9px] whitespace-nowrap"
                aria-label={`Switch LCD palette, current ${palette}`}
              >
                {palette.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="pixel-btn p-1.5"
                aria-label={muted ? 'Unmute 8-bit sound' : 'Mute 8-bit sound'}
              >
                <PixelIcon kind={muted ? 'sound_off' : 'sound_on'} size={14} />
              </button>
            </div>
          </div>

          {/* Bespoke SVG Title Lockup */}
          <div className="py-1">
            <ChessrTitleEmblem />
          </div>

          {/* Interactive Centerpiece: 8-Bit Chessr Piece Showcase */}
          <div className="border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] p-3 space-y-2.5">
            <div className="grid grid-cols-4 gap-2">
              {SHOWCASE_PIECES.map((item, idx) => {
                const isSelected = idx === focusedIdx;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFocusedIdx(idx)}
                    onMouseEnter={() => setFocusedIdx(idx)}
                    className={`p-2 border-2 border-[var(--lcd-3)] flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform duration-75 ${
                      isSelected
                        ? 'bg-[var(--lcd-hi)] -translate-y-0.5'
                        : 'bg-[var(--lcd-0)] hover:bg-[var(--lcd-hi)]'
                    }`}
                    aria-label={`Inspect ${item.title}: ${item.hint}`}
                  >
                    <PixelPieceSprite
                      type={item.type}
                      color={idx % 2 === 0 ? 'w' : 'b'}
                      promotedBehavior={item.promotedBehavior}
                      shielded={item.shielded}
                      size={38}
                    />
                    <span className="font-pixel-display text-[8px] text-center leading-tight">
                      {item.title}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="text-center text-xs font-bold pt-1 border-t-2 border-[var(--lcd-3)]">
              {activePiece.title}: {activePiece.hint}
            </div>
          </div>

          {/* Primary Game Boy Action Menu (<= 3 Main Modes) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="space-y-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onStartCpu}
                className="pixel-btn-dark w-full py-3.5 px-4 font-pixel-display text-xs flex items-center justify-between"
              >
                <span>&gt; START VS CPU</span>
                <span className="text-[10px] opacity-90">
                  {CPU_ELO_BY_DIFFICULTY[cpuDifficulty]}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenOnline}
                className="pixel-btn w-full py-3 px-4 font-pixel-display text-xs flex items-center justify-between"
              >
                <span>ONLINE LINK</span>
                <PixelIcon kind="link" size={16} />
              </button>

              <button
                type="button"
                onClick={onStartPassAndPlay}
                className="pixel-btn w-full py-3 px-4 font-pixel-display text-xs flex items-center justify-between"
              >
                <span>PASS &amp; PLAY 2P</span>
                <span className="text-[10px]">LOCAL</span>
              </button>
            </div>

            {/* Right Column: CPU Level + Profile/Manual Access */}
            <div className="space-y-3">
              <div className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] space-y-2">
                <div className="font-pixel-display text-[10px]">
                  CPU DIFFICULTY
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['novice', 'tactician', 'shogun'] as CpuDifficulty[]).map(
                    (diff, idx) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => onSelectDifficulty(diff)}
                        className={`py-2 px-1 border-2 border-[var(--lcd-3)] font-pixel-display text-[8px] cursor-pointer ${
                          cpuDifficulty === diff
                            ? 'bg-[var(--lcd-3)] text-[var(--lcd-0)]'
                            : 'bg-[var(--lcd-0)] hover:bg-[var(--lcd-hi)]'
                        }`}
                      >
                        LV.{idx + 1}
                        <div className="mt-0.5 text-[7px] opacity-90">
                          {CPU_ELO_BY_DIFFICULTY[diff]}
                        </div>
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="pixel-btn py-2.5 px-2 font-pixel-display text-[9px] flex items-center justify-center gap-1.5"
                >
                  <PixelIcon kind="trophy" size={14} />
                  <span>PROFILE</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="pixel-btn py-2.5 px-2 font-pixel-display text-[9px]"
                >
                  MANUAL [?]
                </button>
              </div>
            </div>
          </div>

          {/* Flat, borderless single-line control hint */}
          <div className="pt-2 text-center text-[11px] opacity-85">
            CLICK Move · ENTER Start · P Pause · M Mute
          </div>
        </main>

        {/* Classic DMG-01 Bottom Embossed Brand Trim */}
        <div className="mt-3 flex items-center justify-between text-[11px] text-[#cfd2da] px-1">
          <span className="font-pixel-display text-[10px] tracking-widest">
            GAME BOY CHESSR
          </span>
          <span className="font-pixel-body text-xs opacity-80">
            3 LIFELINES · 2 TRADES · SHOGUN EDITION
          </span>
        </div>
      </div>
    </div>
  );
};
