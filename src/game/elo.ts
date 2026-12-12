import { AvatarId, CpuDifficulty } from './types';

export const CPU_ELO_BY_DIFFICULTY: Record<CpuDifficulty, number> = {
  novice: 900,
  tactician: 1200,
  shogun: 1500,
};

export const CPU_NAME_BY_DIFFICULTY: Record<CpuDifficulty, string> = {
  novice: 'CPU LV.1 PAWN',
  tactician: 'CPU LV.2 ROOK',
  shogun: 'CPU LV.3 SHOGUN',
};

export interface EloResult {
  newRating: number;
  delta: number;
}

/**
 * Standard Chess ELO calculation with K=32 (<2000) and K=24 (>=2000),
 * bounded strictly within [100, 4000] and max single-match shift <= 64.
 */
export function calculateEloChange(
  playerElo: number,
  opponentElo: number,
  outcome: 'win' | 'loss' | 'draw'
): EloResult {
  const score = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  const kFactor = playerElo >= 2000 ? 24 : 32;
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const rawDelta = Math.round(kFactor * (score - expected));
  const clampedDelta = Math.max(-64, Math.min(64, rawDelta));
  const newRating = Math.max(100, Math.min(4000, playerElo + clampedDelta));
  return {
    newRating,
    delta: newRating - playerElo,
  };
}

export interface RankTier {
  title: string;
  code: string;
  minElo: number;
}

const RANK_TIERS: RankTier[] = [
  { title: 'SHOGUN LEGEND', code: 'S-RANK', minElo: 1800 },
  { title: 'WARLORD', code: 'A-RANK', minElo: 1550 },
  { title: 'CASTLE GUARD', code: 'B-RANK', minElo: 1350 },
  { title: 'TACTICIAN', code: 'C-RANK', minElo: 1150 },
  { title: 'FOOTSOLDY', code: 'D-RANK', minElo: 950 },
  { title: '8-BIT NOVICE', code: 'E-RANK', minElo: 0 },
];

export function getRankTier(elo: number): RankTier {
  for (const tier of RANK_TIERS) {
    if (elo >= tier.minElo) return tier;
  }
  return RANK_TIERS[RANK_TIERS.length - 1];
}

const CALLSIGN_REGEX = /^[a-zA-Z0-9_\- ]+$/;

/**
 * Sanitizes a user callsign to strictly satisfy firebase-blueprint.json:
 * length 2..20, pattern ^[a-zA-Z0-9_\- ]+$.
 */
export function sanitizeCallsign(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 20);
  if (cleaned.length < 2) return 'PLAYER_1';
  if (!CALLSIGN_REGEX.test(cleaned)) return 'PLAYER_1';
  return cleaned;
}

export function isValidCallsign(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length >= 2 && trimmed.length <= 20 && CALLSIGN_REGEX.test(trimmed);
}

export const AVATAR_OPTIONS: { id: AvatarId; label: string }[] = [
  { id: 'shogun', label: 'SHOGUN' },
  { id: 'king', label: 'KING' },
  { id: 'queen', label: 'QUEEN' },
  { id: 'knight', label: 'KNIGHT' },
  { id: 'rook', label: 'ROOK' },
  { id: 'bishop', label: 'BISHOP' },
  { id: 'pawn', label: 'PAWN' },
];
