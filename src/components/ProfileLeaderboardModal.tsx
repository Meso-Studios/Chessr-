import React from 'react';
import {
  AvatarId,
  MatchRecordItem,
  PlayerProfile,
} from '../game/types';
import { AVATAR_OPTIONS, getRankTier, isValidCallsign } from '../game/elo';
import { PixelIcon, PixelPieceSprite } from './PixelSprites';

interface ProfileLeaderboardModalProps {
  isSignedIn: boolean;
  profile: PlayerProfile;
  leaderboard: PlayerProfile[];
  matchRecords: MatchRecordItem[];
  loadingData: boolean;
  onSaveProfile: (callsign: string, avatarId: AvatarId) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export const ProfileLeaderboardModal: React.FC<ProfileLeaderboardModalProps> = ({
  isSignedIn,
  profile,
  leaderboard,
  matchRecords,
  loadingData,
  onSaveProfile,
  onSignIn,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = React.useState<'profile' | 'leaderboard'>('profile');
  const [callsign, setCallsign] = React.useState(profile.callsign);
  const [avatarId, setAvatarId] = React.useState<AvatarId>(profile.avatarId);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState('');

  React.useEffect(() => {
    setCallsign(profile.callsign);
    setAvatarId(profile.avatarId);
  }, [profile.callsign, profile.avatarId]);

  const tier = getRankTier(profile.elo);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidCallsign(callsign)) {
      setFeedback('USE 2-20 LETTERS, NUMBERS, SPACES, _ OR -');
      return;
    }
    setSaving(true);
    setFeedback('');
    try {
      await onSaveProfile(callsign.trim(), avatarId);
      setFeedback('PROFILE SAVED!');
    } catch {
      setFeedback('COULD NOT SAVE PROFILE');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile and ELO Leaderboard"
    >
      <div className="pixel-panel gb-lcd-surface max-w-xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[var(--lcd-3)] pb-2.5">
          <div className="flex items-center gap-2">
            <PixelIcon kind="trophy" size={18} />
            <h2 className="font-pixel-display text-xs sm:text-sm">
              PROFILE &amp; ELO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-2.5 py-1 font-pixel-display text-[10px]"
            aria-label="Close profile modal"
          >
            CLOSE
          </button>
        </div>

        {/* Interactive Tab Selector */}
        <div className="grid grid-cols-2 gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            onClick={() => setTab('profile')}
            className={`py-2 font-pixel-display text-[10px] ${
              tab === 'profile' ? 'pixel-btn-dark' : 'pixel-btn'
            }`}
          >
            MY PROFILE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'leaderboard'}
            onClick={() => setTab('leaderboard')}
            className={`py-2 font-pixel-display text-[10px] ${
              tab === 'leaderboard' ? 'pixel-btn-dark' : 'pixel-btn'
            }`}
          >
            ELO LADDER
          </button>
        </div>

        {tab === 'profile' ? (
          <div className="space-y-4">
            {/* Hero ELO Card */}
            <div className="p-3.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] flex items-center gap-3.5">
              <div className="p-1.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-0)] shrink-0">
                <PixelPieceSprite type={profile.avatarId} color="w" size={44} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-pixel-display text-xs truncate">
                  {profile.callsign}
                </div>
                <div className="text-xs mt-0.5">
                  {tier.code} · {tier.title}
                </div>
                <div className="text-xs mt-1">
                  W {profile.wins} / L {profile.losses} / D {profile.draws} · STREAK {profile.streak}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px]">ELO</div>
                <div className="font-pixel-display text-lg">{profile.elo}</div>
              </div>
            </div>

            {/* Edit Callsign & Avatar */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] space-y-3"
            >
              <div>
                <label
                  htmlFor="chessr-callsign"
                  className="block font-pixel-display text-[10px] mb-1.5"
                >
                  PLAYER CALLSIGN
                </label>
                <input
                  id="chessr-callsign"
                  type="text"
                  maxLength={20}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-0)] text-xs font-pixel-display"
                />
              </div>

              <div>
                <div className="font-pixel-display text-[10px] mb-1.5">
                  CREST AVATAR
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {AVATAR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvatarId(opt.id)}
                      aria-label={`Select ${opt.label} avatar`}
                      className={`p-1.5 border-2 border-[var(--lcd-3)] flex items-center justify-center cursor-pointer ${
                        avatarId === opt.id
                          ? 'bg-[var(--lcd-3)]'
                          : 'bg-[var(--lcd-0)] hover:bg-[var(--lcd-hi)]'
                      }`}
                    >
                      <PixelPieceSprite
                        type={opt.id}
                        color={avatarId === opt.id ? 'w' : 'b'}
                        size={26}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-bold">{feedback}</span>
                <button
                  type="submit"
                  disabled={saving}
                  className="pixel-btn-dark px-4 py-2 font-pixel-display text-[10px]"
                >
                  {saving ? 'SAVING...' : 'SAVE PROFILE'}
                </button>
              </div>
            </form>

            {/* Account Cloud Sync Control */}
            <div className="flex items-center justify-between gap-2 p-2.5 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-xs">
              <span>
                {isSignedIn
                  ? 'CLOUD SYNC ACTIVE (GOOGLE)'
                  : 'GUEST MODE (LOCAL ELO ONLY)'}
              </span>
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="pixel-btn px-3 py-1.5 font-pixel-display text-[9px] shrink-0"
                >
                  SIGN OUT
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="pixel-btn-dark px-3 py-1.5 font-pixel-display text-[9px] shrink-0"
                >
                  SIGN IN
                </button>
              )}
            </div>

            {/* Recent Match History */}
            <div className="space-y-1.5">
              <div className="font-pixel-display text-[10px]">
                RECENT MATCHES ({matchRecords.length})
              </div>
              {matchRecords.length === 0 ? (
                <div className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-xs text-center">
                  NO COMPLETED MATCHES YET. PLAY VS CPU OR ONLINE TO EARN ELO!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {matchRecords.map((rec) => (
                    <div
                      key={rec.recordId}
                      className="px-3 py-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] flex items-center justify-between text-xs gap-2"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-bold uppercase">{rec.result}</span>{' '}
                        vs {rec.opponentName} ({rec.opponentElo}) ·{' '}
                        {rec.mode.toUpperCase()}
                      </div>
                      <span className="font-pixel-display text-[10px] shrink-0">
                        {rec.eloDelta >= 0 ? `+${rec.eloDelta}` : rec.eloDelta}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {loadingData ? (
              <div className="p-4 text-center font-pixel-display text-xs">
                LOADING LADDER...
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="p-4 border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] text-xs text-center">
                SIGN IN TO VIEW AND JOIN THE GLOBAL ELO LADDER.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {leaderboard.map((p, index) => {
                  const isMe = p.uid === profile.uid;
                  return (
                    <div
                      key={p.uid}
                      className={`p-2.5 border-2 border-[var(--lcd-3)] flex items-center gap-3 ${
                        isMe
                          ? 'bg-[var(--lcd-3)] text-[var(--lcd-0)]'
                          : 'bg-[var(--lcd-1)]'
                      }`}
                    >
                      <span className="font-pixel-display text-xs w-6 text-center shrink-0">
                        #{index + 1}
                      </span>
                      <PixelPieceSprite
                        type={p.avatarId}
                        color={isMe ? 'w' : 'b'}
                        size={28}
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-pixel-display text-[10px] truncate">
                          {p.callsign}
                        </div>
                        <div className="text-[11px] opacity-90">
                          {p.wins}W-{p.losses}L-{p.draws}D · {getRankTier(p.elo).code}
                        </div>
                      </div>
                      <div className="font-pixel-display text-xs shrink-0">
                        {p.elo}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
