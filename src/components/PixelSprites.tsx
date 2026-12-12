import React from 'react';
import { Color, PieceType, PromotedBehavior } from '../game/types';
import { PROMOTED_BEHAVIORS } from '../game/engine';

interface PieceSpriteProps {
  type: PieceType;
  color: Color;
  promotedBehavior?: PromotedBehavior;
  shielded?: boolean;
  size?: number;
  responsive?: boolean;
  className?: string;
}

/**
 * Hand-crafted 16x16 authentic 8-bit Game Boy pixel sprites for every Chessr piece.
 * White pieces use bright LCD fill with crisp dark pixel outlines;
 * Black pieces use deep pixel ink fill with light interior detailing so both sides
 * are unmistakably distinct on light and dark squares!
 */
export const PixelPieceSprite: React.FC<PieceSpriteProps> = ({
  type,
  color,
  promotedBehavior,
  shielded = false,
  size = 44,
  responsive = false,
  className = '',
}) => {
  const isWhite = color === 'w';
  const fill = isWhite ? 'var(--piece-w-fill)' : 'var(--piece-b-fill)';
  const stroke = isWhite ? 'var(--piece-w-stroke)' : 'var(--piece-b-stroke)';
  const detail = isWhite ? 'var(--piece-w-detail)' : 'var(--piece-b-detail)';
  const accent = isWhite ? 'var(--piece-w-accent)' : 'var(--piece-b-accent)';

  const renderShape = () => {
    switch (type) {
      case 'king':
        return (
          <>
            {/* Cross crown */}
            <rect x="7" y="1" width="2" height="4" fill={stroke} />
            <rect x="6" y="2" width="4" height="1" fill={stroke} />
            {/* Knight-plume crown tips (nod to King's Knight-jump rule) */}
            <rect x="3" y="4" width="2" height="3" fill={stroke} />
            <rect x="11" y="4" width="2" height="3" fill={stroke} />
            <rect x="4" y="5" width="8" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Crown gems */}
            <rect x="5" y="6" width="1" height="1" fill={detail} />
            <rect x="7" y="6" width="2" height="1" fill={detail} />
            <rect x="10" y="6" width="1" height="1" fill={detail} />
            {/* Body & Base */}
            <rect x="5" y="9" width="6" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
            <rect x="6" y="10" width="4" height="1" fill={accent} />
          </>
        );

      case 'queen':
        return (
          <>
            {/* 5-point pixel tiara */}
            <rect x="2" y="3" width="2" height="2" fill={stroke} />
            <rect x="5" y="2" width="2" height="2" fill={stroke} />
            <rect x="9" y="2" width="2" height="2" fill={stroke} />
            <rect x="12" y="3" width="2" height="2" fill={stroke} />
            <rect x="7" y="1" width="2" height="2" fill={stroke} />
            {/* Crown body */}
            <rect x="3" y="5" width="10" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="5" y="6" width="1" height="2" fill={detail} />
            <rect x="7" y="6" width="2" height="2" fill={detail} />
            <rect x="10" y="6" width="1" height="2" fill={detail} />
            {/* Waist & Base */}
            <rect x="5" y="9" width="6" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );

      case 'shogun':
        return (
          <>
            {/* Iconic Samurai Kabuto Crescent Horns */}
            <rect x="2" y="1" width="2" height="3" fill={stroke} />
            <rect x="3" y="3" width="2" height="2" fill={stroke} />
            <rect x="12" y="1" width="2" height="3" fill={stroke} />
            <rect x="11" y="3" width="2" height="2" fill={stroke} />
            <rect x="7" y="2" width="2" height="3" fill={accent} />
            {/* Kabuto Dome */}
            <rect x="4" y="4" width="8" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Visor / Menpo mask with diagonal slash detail */}
            <rect x="3" y="8" width="10" height="2" fill={stroke} />
            <rect x="5" y="8" width="2" height="1" fill={detail} />
            <rect x="9" y="8" width="2" height="1" fill={detail} />
            {/* Armored Torso & Diagonal Cross-guard */}
            <rect x="5" y="10" width="6" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="6" y="10" width="4" height="1" fill={detail} />
            {/* Heavy Castle Base */}
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );

      case 'rook':
        return (
          <>
            {/* Battlements */}
            <rect x="3" y="2" width="2" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="7" y="2" width="2" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="11" y="2" width="2" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="3" y="4" width="10" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Tower */}
            <rect x="5" y="7" width="6" height="5" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="7" y="8" width="2" height="3" fill={detail} />
            {/* Base */}
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );

      case 'bishop':
        return (
          <>
            {/* Mitre tip */}
            <rect x="7" y="1" width="2" height="2" fill={stroke} />
            <rect x="5" y="3" width="6" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="4" y="5" width="8" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Diagonal Mitre Slit */}
            <rect x="8" y="5" width="2" height="1" fill={detail} />
            <rect x="7" y="6" width="2" height="1" fill={detail} />
            <rect x="6" y="7" width="2" height="1" fill={detail} />
            {/* Collar & Base */}
            <rect x="5" y="9" width="6" height="3" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );

      case 'knight':
        return (
          <>
            {/* Ears & Mane */}
            <rect x="5" y="2" width="2" height="2" fill={stroke} />
            <rect x="7" y="2" width="4" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Head & Snout */}
            <rect x="3" y="4" width="9" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="6" width="3" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Pixel Eye */}
            <rect x="5" y="5" width="1" height="1" fill={detail} />
            {/* Neck & Mane Detail */}
            <rect x="6" y="8" width="6" height="4" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="10" y="5" width="1" height="6" fill={detail} />
            {/* Base */}
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );

      case 'pawn':
      default:
        return (
          <>
            {/* If Promoted Pawn, draw tiny pixel star crown on top! */}
            {promotedBehavior && (
              <>
                <rect x="5" y="1" width="1" height="2" fill={stroke} />
                <rect x="7" y="0" width="2" height="3" fill={stroke} />
                <rect x="10" y="1" width="1" height="2" fill={stroke} />
                <rect x="5" y="2" width="6" height="1" fill={accent} />
              </>
            )}
            {/* Head */}
            <rect x="5" y="3" width="6" height="5" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="6" y="4" width="2" height="1" fill={detail} />
            {/* Collar */}
            <rect x="4" y="8" width="8" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            {/* Pedestal */}
            <rect x="5" y="10" width="6" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="3" y="12" width="10" height="2" fill={fill} stroke={stroke} strokeWidth="1" />
            <rect x="2" y="14" width="12" height="1" fill={stroke} />
          </>
        );
    }
  };

  const badge =
    type === 'pawn' && promotedBehavior
      ? PROMOTED_BEHAVIORS[promotedBehavior].badge
      : null;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={responsive ? undefined : { width: size, height: size }}
    >
      {/* 1-Turn Post-Promotion Immunity Pixel Shield Frame */}
      {shielded && (
        <svg
          viewBox="0 0 20 20"
          className="absolute inset-0 w-full h-full pointer-events-none animate-shield-pixel"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="0" y="0" width="5" height="2" fill="var(--lcd-3)" />
          <rect x="0" y="0" width="2" height="5" fill="var(--lcd-3)" />
          <rect x="15" y="0" width="5" height="2" fill="var(--lcd-3)" />
          <rect x="18" y="0" width="2" height="5" fill="var(--lcd-3)" />
          <rect x="0" y="18" width="5" height="2" fill="var(--lcd-3)" />
          <rect x="0" y="15" width="2" height="5" fill="var(--lcd-3)" />
          <rect x="15" y="18" width="5" height="2" fill="var(--lcd-3)" />
          <rect x="18" y="15" width="2" height="5" fill="var(--lcd-3)" />
          <rect x="7" y="0" width="6" height="1" fill="var(--lcd-hi)" />
          <rect x="7" y="19" width="6" height="1" fill="var(--lcd-hi)" />
        </svg>
      )}

      <svg
        viewBox="0 0 16 16"
        width={responsive ? undefined : size}
        height={responsive ? undefined : size}
        className={responsive ? 'w-full h-full' : undefined}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {renderShape()}
      </svg>

      {/* Promoted Pawn Behavior Crest */}
      {badge && (
        <span
          className="absolute -bottom-0.5 -right-0.5 px-1 text-[9px] leading-tight font-pixel-display border border-[var(--lcd-3)]"
          style={{
            backgroundColor: shielded ? 'var(--lcd-3)' : 'var(--lcd-hi)',
            color: shielded ? 'var(--lcd-hi)' : 'var(--lcd-3)',
          }}
        >
          {badge}
        </span>
      )}
    </div>
  );
};

/**
 * Custom 8-bit inline SVG Title Emblem Lockup for CHESSR.
 */
export const ChessrTitleEmblem: React.FC = () => (
  <svg
    viewBox="0 0 360 108"
    className="w-full max-w-[360px] h-auto mx-auto"
    shapeRendering="crispEdges"
    role="img"
    aria-label="CHESSR 8-Bit Game Boy Logo"
  >
    {/* Checkered Pixel Banner Backing */}
    <rect x="4" y="8" width="352" height="88" fill="var(--lcd-3)" />
    <rect x="8" y="12" width="344" height="80" fill="var(--lcd-1)" />
    {/* Corner Pixel Rivets */}
    <rect x="12" y="16" width="6" height="6" fill="var(--lcd-3)" />
    <rect x="342" y="16" width="6" height="6" fill="var(--lcd-3)" />
    <rect x="12" y="82" width="6" height="6" fill="var(--lcd-3)" />
    <rect x="342" y="82" width="6" height="6" fill="var(--lcd-3)" />
    {/* Checkered Top & Bottom Trim */}
    {Array.from({ length: 20 }).map((_, idx) => (
      <React.Fragment key={idx}>
        <rect
          x={24 + idx * 16}
          y="16"
          width="8"
          height="6"
          fill={idx % 2 === 0 ? 'var(--lcd-3)' : 'var(--lcd-2)'}
        />
        <rect
          x={24 + idx * 16}
          y="82"
          width="8"
          height="6"
          fill={idx % 2 === 1 ? 'var(--lcd-3)' : 'var(--lcd-2)'}
        />
      </React.Fragment>
    ))}
    {/* Pixel Shogun Crest Left */}
    <g transform="translate(26, 30) scale(2.6)">
      <rect x="2" y="1" width="2" height="3" fill="var(--lcd-3)" />
      <rect x="12" y="1" width="2" height="3" fill="var(--lcd-3)" />
      <rect x="4" y="4" width="8" height="4" fill="var(--piece-w-fill)" stroke="var(--piece-w-stroke)" strokeWidth="1" />
      <rect x="3" y="8" width="10" height="2" fill="var(--piece-w-stroke)" />
      <rect x="5" y="10" width="6" height="3" fill="var(--piece-w-fill)" stroke="var(--piece-w-stroke)" strokeWidth="1" />
      <rect x="3" y="13" width="10" height="2" fill="var(--piece-w-stroke)" />
    </g>
    {/* Blocky 8-bit CHESSR Wordmark with drop shadow */}
    <text
      x="198"
      y="64"
      textAnchor="middle"
      fill="var(--piece-w-stroke)"
      style={{
        fontFamily: "'Press Start 2P', monospace",
        fontSize: '34px',
        letterSpacing: '2px',
      }}
    >
      CHESSR
    </text>
    <text
      x="195"
      y="61"
      textAnchor="middle"
      fill="var(--piece-w-fill)"
      stroke="var(--piece-w-stroke)"
      strokeWidth="2.5"
      paintOrder="stroke fill"
      style={{
        fontFamily: "'Press Start 2P', monospace",
        fontSize: '34px',
        letterSpacing: '2px',
      }}
    >
      CHESSR
    </text>
    {/* Subtle Cartridge Subtitle inside frame */}
    <text
      x="196"
      y="77"
      textAnchor="middle"
      fill="var(--lcd-3)"
      style={{
        fontFamily: "'Silkscreen', monospace",
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '2px',
      }}
    >
      DMG-01 TACTICAL CHESS
    </text>
  </svg>
);

export const PixelIcon: React.FC<{
  kind:
    | 'extra'
    | 'undo'
    | 'swap'
    | 'trade'
    | 'sound_on'
    | 'sound_off'
    | 'shield'
    | 'trophy'
    | 'link'
    | 'pause'
    | 'moon'
    | 'sun';
  size?: number;
}> = ({ kind, size = 16 }) => {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="shrink-0"
      aria-hidden="true"
    >
      {kind === 'extra' && (
        <>
          <rect x="8" y="1" width="3" height="2" fill="currentColor" />
          <rect x="6" y="3" width="4" height="2" fill="currentColor" />
          <rect x="4" y="5" width="8" height="3" fill="currentColor" />
          <rect x="7" y="8" width="4" height="2" fill="currentColor" />
          <rect x="5" y="10" width="4" height="2" fill="currentColor" />
          <rect x="4" y="12" width="3" height="3" fill="currentColor" />
        </>
      )}
      {kind === 'undo' && (
        <>
          <rect x="5" y="2" width="2" height="2" fill="currentColor" />
          <rect x="3" y="4" width="2" height="2" fill="currentColor" />
          <rect x="1" y="6" width="11" height="2" fill="currentColor" />
          <rect x="3" y="8" width="2" height="2" fill="currentColor" />
          <rect x="5" y="10" width="2" height="2" fill="currentColor" />
          <rect x="11" y="8" width="2" height="4" fill="currentColor" />
          <rect x="8" y="12" width="5" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'swap' && (
        <>
          <rect x="2" y="4" width="10" height="2" fill="currentColor" />
          <rect x="10" y="2" width="2" height="2" fill="currentColor" />
          <rect x="12" y="4" width="2" height="2" fill="currentColor" />
          <rect x="10" y="6" width="2" height="2" fill="currentColor" />
          <rect x="4" y="10" width="10" height="2" fill="currentColor" />
          <rect x="4" y="8" width="2" height="2" fill="currentColor" />
          <rect x="2" y="10" width="2" height="2" fill="currentColor" />
          <rect x="4" y="12" width="2" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'trade' && (
        <>
          <rect x="2" y="3" width="4" height="4" fill="currentColor" />
          <rect x="10" y="9" width="4" height="4" fill="currentColor" />
          <rect x="7" y="4" width="5" height="2" fill="currentColor" />
          <rect x="11" y="3" width="2" height="4" fill="currentColor" />
          <rect x="4" y="10" width="5" height="2" fill="currentColor" />
          <rect x="3" y="9" width="2" height="4" fill="currentColor" />
        </>
      )}
      {kind === 'sound_on' && (
        <>
          <rect x="2" y="6" width="3" height="4" fill="currentColor" />
          <rect x="5" y="4" width="2" height="8" fill="currentColor" />
          <rect x="7" y="2" width="2" height="12" fill="currentColor" />
          <rect x="11" y="5" width="1" height="6" fill="currentColor" />
          <rect x="13" y="3" width="1" height="10" fill="currentColor" />
        </>
      )}
      {kind === 'sound_off' && (
        <>
          <rect x="2" y="6" width="3" height="4" fill="currentColor" />
          <rect x="5" y="4" width="2" height="8" fill="currentColor" />
          <rect x="7" y="2" width="2" height="12" fill="currentColor" />
          <rect x="11" y="5" width="2" height="2" fill="currentColor" />
          <rect x="13" y="7" width="2" height="2" fill="currentColor" />
          <rect x="11" y="9" width="2" height="2" fill="currentColor" />
          <rect x="13" y="5" width="2" height="2" fill="currentColor" />
          <rect x="13" y="9" width="2" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'shield' && (
        <>
          <rect x="3" y="2" width="10" height="2" fill="currentColor" />
          <rect x="3" y="4" width="2" height="6" fill="currentColor" />
          <rect x="11" y="4" width="2" height="6" fill="currentColor" />
          <rect x="5" y="10" width="2" height="2" fill="currentColor" />
          <rect x="9" y="10" width="2" height="2" fill="currentColor" />
          <rect x="7" y="12" width="2" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'trophy' && (
        <>
          <rect x="4" y="2" width="8" height="6" fill="currentColor" />
          <rect x="2" y="3" width="2" height="3" fill="currentColor" />
          <rect x="12" y="3" width="2" height="3" fill="currentColor" />
          <rect x="6" y="8" width="4" height="3" fill="currentColor" />
          <rect x="4" y="11" width="8" height="2" fill="currentColor" />
          <rect x="3" y="13" width="10" height="1" fill="currentColor" />
        </>
      )}
      {kind === 'link' && (
        <>
          <rect x="2" y="5" width="5" height="2" fill="currentColor" />
          <rect x="2" y="9" width="5" height="2" fill="currentColor" />
          <rect x="2" y="5" width="2" height="6" fill="currentColor" />
          <rect x="9" y="5" width="5" height="2" fill="currentColor" />
          <rect x="9" y="9" width="5" height="2" fill="currentColor" />
          <rect x="12" y="5" width="2" height="6" fill="currentColor" />
          <rect x="5" y="7" width="6" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'pause' && (
        <>
          <rect x="4" y="3" width="3" height="10" fill="currentColor" />
          <rect x="9" y="3" width="3" height="10" fill="currentColor" />
        </>
      )}
      {kind === 'moon' && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="currentColor" />
          <rect x="4" y="4" width="3" height="2" fill="currentColor" />
          <rect x="3" y="6" width="3" height="4" fill="currentColor" />
          <rect x="4" y="10" width="4" height="2" fill="currentColor" />
          <rect x="6" y="12" width="6" height="2" fill="currentColor" />
          <rect x="10" y="10" width="3" height="2" fill="currentColor" />
        </>
      )}
      {kind === 'sun' && (
        <>
          <rect x="7" y="1" width="2" height="2" fill="currentColor" />
          <rect x="7" y="13" width="2" height="2" fill="currentColor" />
          <rect x="1" y="7" width="2" height="2" fill="currentColor" />
          <rect x="13" y="7" width="2" height="2" fill="currentColor" />
          <rect x="3" y="3" width="2" height="2" fill="currentColor" />
          <rect x="11" y="3" width="2" height="2" fill="currentColor" />
          <rect x="3" y="11" width="2" height="2" fill="currentColor" />
          <rect x="11" y="11" width="2" height="2" fill="currentColor" />
          <rect x="5" y="5" width="6" height="6" fill="currentColor" />
        </>
      )}
    </svg>
  );
};
