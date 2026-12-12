import React from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from './firebase/config';
import {
  cancelWaitingMatch,
  createOnlineMatch,
  ensureUserProfile,
  fetchLeaderboard,
  fetchUserMatchRecords,
  joinOnlineMatchByCode,
  pushOnlineMatchState,
  recordMatchAndElo,
  subscribeMatch,
  subscribeOpenMatches,
  updateUserProfileIdentity,
} from './firebase/service';
import {
  activateExtraTurn,
  applyMove,
  canSwapPieces,
  createInitialGameState,
  executePieceSwap,
  finishSecondPawnTurn,
  fromFirestoreMatch,
  getLegalMovesForPiece,
  getPieceAt,
  isKingInCheck,
  oppositeColor,
  PROMOTED_BEHAVIORS,
  proposeTradeRequest,
  resignGame,
  respondToTradeRequest,
  selectPromotionBehavior,
  squareToAlgebraic,
  useUndoLifeline,
} from './game/engine';
import { computeCpuStep, evaluateCpuTradeDecision } from './game/ai';
import {
  calculateEloChange,
  CPU_ELO_BY_DIFFICULTY,
  CPU_NAME_BY_DIFFICULTY,
  getRankTier,
  sanitizeCallsign,
} from './game/elo';
import {
  AvatarId,
  Color,
  CpuDifficulty,
  GameBoyPalette,
  GameMode,
  GameState,
  MatchRecordItem,
  OnlineMatchDoc,
  PlayerProfile,
  PromotedBehavior,
} from './game/types';
import { gbAudio } from './audio/chiptune';
import { ChessrBoard } from './components/ChessrBoard';
import { TitleScreen } from './components/TitleScreen';
import {
  GameOverModal,
  IncomingTradeModal,
  PauseModal,
  PromotionModal,
  RulesCodexModal,
  TradeBuilderModal,
} from './components/GameModals';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { ProfileLeaderboardModal } from './components/ProfileLeaderboardModal';
import { PixelIcon, PixelPieceSprite } from './components/PixelSprites';

type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';
type InteractionMode = 'normal' | 'swap' | 'trade_mine' | 'trade_theirs';

const LOCAL_PROFILE_KEY = 'chessr_guest_profile_v1';
const LOCAL_RECORDS_KEY = 'chessr_guest_records_v1';
const LOCAL_PALETTE_KEY = 'chessr_palette_v1';
const LOCAL_DARK_KEY = 'chessr_dark_mode_v1';

const DEFAULT_GUEST_PROFILE: PlayerProfile = {
  uid: 'guest_local',
  callsign: 'PLAYER_1',
  avatarId: 'shogun',
  elo: 1200,
  wins: 0,
  losses: 0,
  draws: 0,
  streak: 0,
  gamesPlayed: 0,
  isPublic: true,
};

const DEMO_RIVALS: PlayerProfile[] = [
  {
    uid: 'cpu_shogun',
    callsign: 'SHOGUN_94',
    avatarId: 'shogun',
    elo: 1640,
    wins: 42,
    losses: 9,
    draws: 4,
    streak: 6,
    gamesPlayed: 55,
    isPublic: true,
  },
  {
    uid: 'cpu_knight',
    callsign: 'DMG_KNIGHT',
    avatarId: 'knight',
    elo: 1410,
    wins: 28,
    losses: 14,
    draws: 2,
    streak: 3,
    gamesPlayed: 44,
    isPublic: true,
  },
  {
    uid: 'cpu_rook',
    callsign: 'LINK_CABLE',
    avatarId: 'rook',
    elo: 1260,
    wins: 19,
    losses: 15,
    draws: 5,
    streak: 2,
    gamesPlayed: 39,
    isPublic: true,
  },
];

function loadGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return DEFAULT_GUEST_PROFILE;
    return { ...DEFAULT_GUEST_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_GUEST_PROFILE;
  }
}

function loadGuestRecords(): MatchRecordItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_RECORDS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function loadPalette(): GameBoyPalette {
  try {
    const raw = localStorage.getItem(LOCAL_PALETTE_KEY);
    if (raw === 'dmg' || raw === 'pocket' || raw === 'gbc') return raw;
  } catch {
    // ignore
  }
  return 'dmg';
}

function loadDarkMode(): boolean {
  try {
    return localStorage.getItem(LOCAL_DARK_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const autostart = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  // Core App & Auth State
  const [screen, setScreen] = React.useState<ScreenState>(
    autostart ? 'playing' : 'title'
  );
  const [gameMode, setGameMode] = React.useState<GameMode>('cpu');
  const [cpuDifficulty, setCpuDifficulty] =
    React.useState<CpuDifficulty>('tactician');
  const [palette, setPalette] = React.useState<GameBoyPalette>(loadPalette);
  const [darkMode, setDarkMode] = React.useState<boolean>(loadDarkMode);
  const [muted, setMuted] = React.useState(false);

  const [fbUser, setFbUser] = React.useState<User | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [authLoading, setAuthLoading] = React.useState(false);

  const [profile, setProfile] = React.useState<PlayerProfile>(loadGuestProfile);
  const [matchRecords, setMatchRecords] =
    React.useState<MatchRecordItem[]>(loadGuestRecords);
  const [leaderboard, setLeaderboard] = React.useState<PlayerProfile[]>([
    ...DEMO_RIVALS,
    loadGuestProfile(),
  ]);
  const [loadingProfileData, setLoadingProfileData] = React.useState(false);

  // Active Match State
  const [gameState, setGameState] = React.useState<GameState>(
    createInitialGameState
  );
  const [selectedPieceId, setSelectedPieceId] = React.useState<string | null>(
    null
  );
  const [interactionMode, setInteractionMode] =
    React.useState<InteractionMode>('normal');
  const [swapFirstPieceId, setSwapFirstPieceId] = React.useState<string | null>(
    null
  );
  const [tradeMinePieceId, setTradeMinePieceId] = React.useState<string | null>(
    null
  );

  // Modals
  const [showRules, setShowRules] = React.useState(false);
  const [showProfile, setShowProfile] = React.useState(false);
  const [showOnlineLobby, setShowOnlineLobby] = React.useState(false);
  const [showTradeBuilder, setShowTradeBuilder] = React.useState(false);

  // Online Multiplayer State
  const [openMatches, setOpenMatches] = React.useState<OnlineMatchDoc[]>([]);
  const [onlineMatch, setOnlineMatch] = React.useState<OnlineMatchDoc | null>(
    null
  );
  const [lobbyBusy, setLobbyBusy] = React.useState(false);
  const [lobbyError, setLobbyError] = React.useState('');

  // Match End ELO Summary
  const [endSummary, setEndSummary] = React.useState<{
    eloBefore: number;
    eloAfter: number;
    eloDelta: number | null;
  } | null>(null);
  const settledMatchRef = React.useRef<string | null>(null);

  // Sync palette & dark mode class on <html>
  React.useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      localStorage.setItem(LOCAL_PALETTE_KEY, palette);
    } catch {
      // ignore
    }
  }, [palette]);

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(LOCAL_DARK_KEY, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Mirror screen state onto document.body.dataset.state (Ultra Mode requirement)
  React.useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Firebase Auth Subscription
  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const loaded = await ensureUserProfile(user, palette);
          setProfile(loaded);
        } catch (err) {
          console.error('Failed loading Firebase profile:', err);
        }
      } else {
        setProfile(loadGuestProfile());
        setMatchRecords(loadGuestRecords());
      }
    });
    return unsub;
  }, []);

  // Subscribe to open public matches while Online Lobby is open and user is signed in
  React.useEffect(() => {
    if (!showOnlineLobby || !authReady || !fbUser) return;
    const unsub = subscribeOpenMatches(
      (matches) => setOpenMatches(matches),
      (err) => setLobbyError(err.message)
    );
    return unsub;
  }, [showOnlineLobby, authReady, fbUser]);

  // Subscribe to active/waiting online match document
  const activeMatchId = onlineMatch?.matchId ?? null;
  React.useEffect(() => {
    if (!activeMatchId || !authReady || !fbUser) return;
    const unsub = subscribeMatch(
      activeMatchId,
      (docData) => {
        if (!docData) return;
        setOnlineMatch(docData);

        if (docData.status === 'active' || docData.status === 'finished') {
          setShowOnlineLobby(false);
          setGameMode('online');
          const synced = fromFirestoreMatch(
            docData.statePayload,
            {
              turn: docData.turn,
              ply: docData.ply,
              status: docData.status,
              winner: docData.winner,
              winReason: docData.winReason,
            },
            gameState.moveHistory
          );
          setGameState(synced);
          setSelectedPieceId(null);
          setInteractionMode('normal');
          setSwapFirstPieceId(null);
          setTradeMinePieceId(null);

          if (docData.status === 'active' && screen === 'title') {
            gbAudio.playLifeline();
            setScreen('playing');
          }
          if (docData.status === 'finished') {
            setScreen('gameover');
          }
        }
      },
      (err) => setLobbyError(err.message)
    );
    return unsub;
  }, [activeMatchId, authReady, fbUser]);

  // Determine the human player's color in the active game
  const myColor: Color = React.useMemo(() => {
    if (gameMode === 'online' && onlineMatch && fbUser) {
      return onlineMatch.blackUid === fbUser.uid ? 'b' : 'w';
    }
    if (gameMode === 'pass_and_play') {
      return gameState.turn;
    }
    return 'w';
  }, [gameMode, onlineMatch, fbUser, gameState.turn]);

  const isMyTurn = React.useMemo(() => {
    if (screen !== 'playing' || gameState.status !== 'active') return false;
    if (gameMode === 'pass_and_play') return true;
    if (gameMode === 'cpu') return gameState.turn === 'w';
    if (gameMode === 'online') return gameState.turn === myColor;
    return false;
  }, [screen, gameState.status, gameState.turn, gameMode, myColor]);

  // Settle ELO automatically whenever a match finishes
  React.useEffect(() => {
    if (gameState.status !== 'finished') return;
    setScreen('gameover');

    const matchKey =
      gameMode === 'online' && onlineMatch
        ? onlineMatch.matchId
        : `local_${gameMode}_${gameState.ply}_${gameState.winner}`;

    if (settledMatchRef.current === matchKey) return;
    settledMatchRef.current = matchKey;

    if (gameMode === 'pass_and_play') {
      setEndSummary({
        eloBefore: profile.elo,
        eloAfter: profile.elo,
        eloDelta: null,
      });
      if (gameState.winner === 'draw') gbAudio.playTrade();
      else gbAudio.playVictory();
      return;
    }

    const result: 'win' | 'loss' | 'draw' =
      gameState.winner === 'draw'
        ? 'draw'
        : gameState.winner === myColor
          ? 'win'
          : 'loss';

    if (result === 'win') gbAudio.playVictory();
    else if (result === 'loss') gbAudio.playDefeat();
    else gbAudio.playTrade();

    const opponentName =
      gameMode === 'online' && onlineMatch
        ? myColor === 'w'
          ? onlineMatch.blackName || 'OPPONENT'
          : onlineMatch.whiteName || 'OPPONENT'
        : CPU_NAME_BY_DIFFICULTY[cpuDifficulty];

    const opponentElo =
      gameMode === 'online' && onlineMatch
        ? myColor === 'w'
          ? onlineMatch.blackElo || 1200
          : onlineMatch.whiteElo || 1200
        : CPU_ELO_BY_DIFFICULTY[cpuDifficulty];

    const eloBefore = profile.elo;

    if (fbUser) {
      recordMatchAndElo({
        uid: fbUser.uid,
        currentProfile: profile,
        opponentName,
        opponentElo,
        result,
        mode: gameMode === 'online' ? 'online' : 'cpu',
        movesCount: gameState.ply,
        matchKey: gameMode === 'online' ? onlineMatch?.matchId : undefined,
      })
        .then(({ updatedProfile, record }) => {
          setProfile(updatedProfile);
          setMatchRecords((prev) => [record, ...prev.slice(0, 24)]);
          setEndSummary({
            eloBefore,
            eloAfter: updatedProfile.elo,
            eloDelta: record.eloDelta,
          });
        })
        .catch((err) => {
          console.error('ELO settlement error:', err);
          setEndSummary({ eloBefore, eloAfter: eloBefore, eloDelta: 0 });
        });
    } else {
      const { newRating, delta } = calculateEloChange(
        profile.elo,
        opponentElo,
        result
      );
      const updated: PlayerProfile = {
        ...profile,
        elo: newRating,
        wins: profile.wins + (result === 'win' ? 1 : 0),
        losses: profile.losses + (result === 'loss' ? 1 : 0),
        draws: profile.draws + (result === 'draw' ? 1 : 0),
        streak: result === 'win' ? profile.streak + 1 : 0,
        gamesPlayed: profile.gamesPlayed + 1,
      };
      const rec: MatchRecordItem = {
        recordId: `guest_${Date.now()}`,
        ownerUid: 'guest_local',
        opponentName,
        opponentElo,
        result,
        eloBefore,
        eloAfter: newRating,
        eloDelta: delta,
        mode: 'cpu',
        movesCount: gameState.ply,
        createdAtMs: Date.now(),
      };
      setProfile(updated);
      const nextRecs = [rec, ...matchRecords.slice(0, 19)];
      setMatchRecords(nextRecs);
      setEndSummary({ eloBefore, eloAfter: newRating, eloDelta: delta });
      try {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(updated));
        localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(nextRecs));
      } catch {
        // ignore
      }
    }
  }, [gameState.status, gameState.winner]);

  // CPU Turn Automation (with realistic 550ms tactile delay)
  React.useEffect(() => {
    if (screen !== 'playing' || gameMode !== 'cpu' || gameState.status !== 'active') {
      return;
    }

    // If Player proposed a Trade Request to CPU, CPU evaluates & replies automatically!
    if (gameState.pendingTrade && gameState.pendingTrade.proposerColor === 'w') {
      const timer = window.setTimeout(() => {
        const accept = evaluateCpuTradeDecision(gameState, cpuDifficulty);
        const next = respondToTradeRequest(gameState, accept);
        if (accept) gbAudio.playTrade();
        else gbAudio.playError();
        setGameState({
          ...next,
          bannerMessage: accept
            ? 'CPU ACCEPTED YOUR TRADE!'
            : 'CPU DECLINED! UNFAIR TRADE',
        });
      }, 650);
      return () => window.clearTimeout(timer);
    }

    // CPU's own turn
    if (gameState.turn === 'b' && !gameState.pendingTrade) {
      const timer = window.setTimeout(() => {
        const next = computeCpuStep(gameState, cpuDifficulty);
        if (next.lastMove?.notation.includes('x')) gbAudio.playCapture();
        else gbAudio.playMove();
        if (isKingInCheck(next.pieces, 'w')) gbAudio.playCheck();
        setGameState(next);
      }, 550);
      return () => window.clearTimeout(timer);
    }
  }, [screen, gameMode, gameState, cpuDifficulty]);

  // Global Keyboard Shortcuts (Enter/Space on Title, P/Escape for Pause, M for Mute)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'm' || e.key === 'M') {
        const nowMuted = gbAudio.toggleMute();
        setMuted(nowMuted);
        return;
      }

      if (screen === 'title' && !showRules && !showProfile && !showOnlineLobby) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewLocalMatch('cpu');
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (showProfile) {
          setShowProfile(false);
          return;
        }
        if (showTradeBuilder) {
          setShowTradeBuilder(false);
          return;
        }
        if (screen === 'playing') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showRules, showProfile, showOnlineLobby, showTradeBuilder]);

  const commitState = React.useCallback(
    async (next: GameState, notation?: string) => {
      setGameState(next);
      setSelectedPieceId(null);
      setInteractionMode('normal');
      setSwapFirstPieceId(null);
      setTradeMinePieceId(null);

      if (gameMode === 'online' && onlineMatch && fbUser) {
        try {
          await pushOnlineMatchState(
            onlineMatch.matchId,
            next,
            fbUser.uid,
            notation,
            myColor
          );
        } catch (err) {
          console.error('Online sync failed:', err);
        }
      }
    },
    [gameMode, onlineMatch, fbUser, myColor]
  );

  const startNewLocalMatch = (mode: 'cpu' | 'pass_and_play') => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    gbAudio.playLifeline();
    settledMatchRef.current = null;
    setOnlineMatch(null);
    setGameMode(mode);
    setGameState(createInitialGameState());
    setSelectedPieceId(null);
    setInteractionMode('normal');
    setSwapFirstPieceId(null);
    setTradeMinePieceId(null);
    setEndSummary(null);
    setScreen('playing');
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setLobbyError('');
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const loaded = await ensureUserProfile(res.user, palette);
      setProfile(loaded);
      gbAudio.playLifeline();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg.includes('auth/unauthorized-domain')) {
        setLobbyError(
          `DOMAIN "${window.location.hostname}" IS NOT AUTHORIZED FOR GOOGLE LOGIN YET. ADD IT IN FIREBASE CONSOLE -> AUTHENTICATION -> SETTINGS -> AUTHORIZED DOMAINS. CPU & PASS-AND-PLAY WORK OFFLINE!`
        );
      } else {
        setLobbyError(rawMsg || 'GOOGLE SIGN-IN CANCELLED');
      }
      setShowOnlineLobby(true);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setOnlineMatch(null);
    setOpenMatches([]);
    gbAudio.playCursor();
  };

  const handleOpenProfile = async () => {
    setShowProfile(true);
    setLoadingProfileData(true);
    try {
      if (fbUser) {
        const [lb, recs] = await Promise.all([
          fetchLeaderboard(),
          fetchUserMatchRecords(fbUser.uid),
        ]);
        setLeaderboard(lb);
        setMatchRecords(recs);
      } else {
        const merged = [...DEMO_RIVALS, profile].sort((a, b) => b.elo - a.elo);
        setLeaderboard(merged);
      }
    } catch (err) {
      console.error('Could not load leaderboard:', err);
    } finally {
      setLoadingProfileData(false);
    }
  };

  const handleSaveProfile = async (callsign: string, avatarId: AvatarId) => {
    const clean = sanitizeCallsign(callsign);
    if (fbUser) {
      await updateUserProfileIdentity(fbUser.uid, clean, avatarId, true);
      setProfile((prev) => ({ ...prev, callsign: clean, avatarId }));
    } else {
      const updated = { ...profile, callsign: clean, avatarId };
      setProfile(updated);
      try {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    gbAudio.playSelect();
  };

  const handleCreateOnlineRoom = async (isPublic: boolean) => {
    if (!fbUser) return;
    setLobbyBusy(true);
    setLobbyError('');
    try {
      settledMatchRef.current = null;
      const created = await createOnlineMatch(fbUser, profile, isPublic);
      setOnlineMatch(created);
      gbAudio.playSelect();
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'FAILED TO CREATE ROOM');
    } finally {
      setLobbyBusy(false);
    }
  };

  const handleJoinByCode = async (code: string) => {
    if (!fbUser) return;
    setLobbyBusy(true);
    setLobbyError('');
    try {
      settledMatchRef.current = null;
      const joined = await joinOnlineMatchByCode(code, fbUser, profile);
      setOnlineMatch(joined);
      setGameMode('online');
      setShowOnlineLobby(false);
      setScreen('playing');
      gbAudio.playLifeline();
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'COULD NOT JOIN ROOM');
    } finally {
      setLobbyBusy(false);
    }
  };

  const handleCancelHosting = async () => {
    if (!onlineMatch) return;
    setLobbyBusy(true);
    try {
      await cancelWaitingMatch(onlineMatch.matchId);
      setOnlineMatch(null);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'CANCEL FAILED');
    } finally {
      setLobbyBusy(false);
    }
  };

  const legalMoves = React.useMemo(() => {
    if (!selectedPieceId || interactionMode !== 'normal' || !isMyTurn) return [];
    return getLegalMovesForPiece(gameState, selectedPieceId);
  }, [gameState, selectedPieceId, interactionMode, isMyTurn]);

  const handleSquareClick = (row: number, col: number) => {
    if (!isMyTurn || gameState.pendingPromotion || gameState.pendingTrade) return;

    const clickedPiece = getPieceAt(gameState.pieces, row, col);

    // 1. SWAP LIFELINE MODE
    if (interactionMode === 'swap') {
      if (!clickedPiece || clickedPiece.color !== gameState.turn) {
        gbAudio.playError();
        return;
      }
      if (!swapFirstPieceId) {
        setSwapFirstPieceId(clickedPiece.id);
        gbAudio.playSelect();
        return;
      }
      if (swapFirstPieceId === clickedPiece.id) {
        setSwapFirstPieceId(null);
        gbAudio.playCursor();
        return;
      }
      if (!canSwapPieces(gameState, swapFirstPieceId, clickedPiece.id)) {
        gbAudio.playError();
        setGameState((prev) => ({
          ...prev,
          bannerMessage: 'ILLEGAL SWAP — LEAVES KING IN CHECK!',
        }));
        return;
      }
      const next = executePieceSwap(gameState, swapFirstPieceId, clickedPiece.id);
      gbAudio.playLifeline();
      commitState(next, next.lastMove?.notation);
      return;
    }

    // 2. NORMAL MOVE MODE
    if (selectedPieceId) {
      const targetMove = legalMoves.find(
        (m) => m.to.row === row && m.to.col === col
      );
      if (targetMove) {
        const next = applyMove(gameState, targetMove);
        if (next.pendingPromotion) gbAudio.playPromotion();
        else if (next.pendingSecondPawnId) gbAudio.playDoublePawn();
        else if (targetMove.isShogunDiagCapture) gbAudio.playShogunSlash();
        else if (targetMove.isCapture) gbAudio.playCapture();
        else gbAudio.playMove();

        if (isKingInCheck(next.pieces, oppositeColor(gameState.turn))) {
          gbAudio.playCheck();
        }
        commitState(next, next.lastMove?.notation);
        return;
      }
    }

    // Select a friendly piece
    if (clickedPiece && clickedPiece.color === gameState.turn) {
      if (selectedPieceId === clickedPiece.id) {
        setSelectedPieceId(null);
        gbAudio.playCursor();
      } else {
        setSelectedPieceId(clickedPiece.id);
        gbAudio.playSelect();
      }
    } else {
      setSelectedPieceId(null);
    }
  };

  // Lifeline & Action Handlers
  const handleExtraTurn = () => {
    if (!isMyTurn) return;
    const next = activateExtraTurn(gameState);
    if (next !== gameState) {
      gbAudio.playLifeline();
      commitState(next, `[${gameState.turn.toUpperCase()} EXTRA TURN]`);
    }
  };

  const handleUndo = () => {
    if (!isMyTurn) return;
    const actor = gameMode === 'pass_and_play' ? gameState.turn : myColor;
    const next = useUndoLifeline(gameState, actor);
    if (next !== gameState) {
      gbAudio.playLifeline();
      commitState(next, `[${actor.toUpperCase()} UNDO]`);
    }
  };

  const handleToggleSwap = () => {
    if (!isMyTurn) return;
    if (interactionMode === 'swap') {
      setInteractionMode('normal');
      setSwapFirstPieceId(null);
      gbAudio.playCursor();
    } else {
      setSelectedPieceId(null);
      setInteractionMode('swap');
      setSwapFirstPieceId(null);
      gbAudio.playSelect();
    }
  };

  const handleEndSecondPawn = () => {
    if (!isMyTurn || !gameState.pendingSecondPawnId) return;
    const next = finishSecondPawnTurn(gameState);
    gbAudio.playMove();
    commitState(next);
  };

  const handleSelectPromotion = (behavior: PromotedBehavior) => {
    const next = selectPromotionBehavior(gameState, behavior);
    gbAudio.playPromotion();
    commitState(next, next.moveHistory[next.moveHistory.length - 1]);
  };

  const handleConfirmTradeProposal = (myPieceId: string, enemyPieceId: string) => {
    const next = proposeTradeRequest(gameState, myPieceId, enemyPieceId);
    setShowTradeBuilder(false);
    if (next !== gameState) {
      gbAudio.playTrade();
      commitState(next, 'TRADE OFFERED');
    }
  };

  const handleRespondTrade = (accept: boolean) => {
    const next = respondToTradeRequest(gameState, accept);
    if (accept) gbAudio.playTrade();
    else gbAudio.playError();
    commitState(next, accept ? 'TRADE ACCEPTED' : 'TRADE DECLINED');
  };

  const handleResign = () => {
    if (gameState.status !== 'active') return;
    const resigner = gameMode === 'pass_and_play' ? gameState.turn : myColor;
    const next = resignGame(gameState, resigner);
    gbAudio.playDefeat();
    commitState(next, 'RESIGNATION');
  };

  const cyclePalette = () => {
    const order: GameBoyPalette[] = ['dmg', 'pocket', 'gbc'];
    const idx = order.indexOf(palette);
    setPalette(order[(idx + 1) % order.length]);
    gbAudio.playCursor();
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
    gbAudio.playCursor();
  };

  const toggleMute = () => {
    const nowMuted = gbAudio.toggleMute();
    setMuted(nowMuted);
  };

  // Current Inspector piece
  const inspectedPiece = selectedPieceId
    ? gameState.pieces.find((p) => p.id === selectedPieceId) ?? null
    : null;

  const activeLifelines = gameState.lifelines[myColor];
  const oppColor = oppositeColor(myColor);
  const oppLifelines = gameState.lifelines[oppColor];

  const opponentLabel =
    gameMode === 'online' && onlineMatch
      ? myColor === 'w'
        ? onlineMatch.blackName || 'WAITING...'
        : onlineMatch.whiteName
      : gameMode === 'pass_and_play'
        ? 'PLAYER 2 (BLACK)'
        : CPU_NAME_BY_DIFFICULTY[cpuDifficulty];

  const opponentElo =
    gameMode === 'online' && onlineMatch
      ? myColor === 'w'
        ? onlineMatch.blackElo || 1200
        : onlineMatch.whiteElo
      : gameMode === 'pass_and_play'
        ? 1200
        : CPU_ELO_BY_DIFFICULTY[cpuDifficulty];

  const showIncomingTrade =
    Boolean(gameState.pendingTrade) &&
    ((gameMode === 'online' && gameState.pendingTrade!.proposerColor !== myColor) ||
      gameMode === 'pass_and_play');

  const showPromotionDialog =
    Boolean(gameState.pendingPromotion) &&
    (gameMode === 'pass_and_play' ||
      gameState.pendingPromotion!.color === myColor);

  const myTradeablePieces = gameState.pieces.filter(
    (p) => p.color === gameState.turn && p.type !== 'king'
  );
  const enemyTradeablePieces = gameState.pieces.filter(
    (p) =>
      p.color !== gameState.turn &&
      p.type !== 'king' &&
      (p.shieldTurnsRemaining ?? 0) === 0
  );

  // Render Title Screen when in 'title'
  if (screen === 'title') {
    return (
      <>
        <TitleScreen
          profile={profile}
          isSignedIn={Boolean(fbUser)}
          cpuDifficulty={cpuDifficulty}
          palette={palette}
          darkMode={darkMode}
          muted={muted}
          onSelectDifficulty={(d) => {
            setCpuDifficulty(d);
            gbAudio.playCursor();
          }}
          onStartCpu={() => startNewLocalMatch('cpu')}
          onOpenOnline={() => {
            setLobbyError('');
            setShowOnlineLobby(true);
            gbAudio.playSelect();
          }}
          onStartPassAndPlay={() => startNewLocalMatch('pass_and_play')}
          onOpenProfile={handleOpenProfile}
          onOpenRules={() => {
            setShowRules(true);
            gbAudio.playSelect();
          }}
          onCyclePalette={cyclePalette}
          onToggleDarkMode={toggleDarkMode}
          onToggleMute={toggleMute}
          onSignIn={handleSignIn}
        />

        {showRules && <RulesCodexModal onClose={() => setShowRules(false)} />}
        {showProfile && (
          <ProfileLeaderboardModal
            isSignedIn={Boolean(fbUser)}
            profile={profile}
            leaderboard={leaderboard}
            matchRecords={matchRecords}
            loadingData={loadingProfileData}
            onSaveProfile={handleSaveProfile}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onClose={() => setShowProfile(false)}
          />
        )}
        {showOnlineLobby && (
          <OnlineLobbyModal
            isSignedIn={Boolean(fbUser)}
            authLoading={authLoading}
            profile={profile}
            openMatches={openMatches}
            hostingMatch={onlineMatch?.status === 'waiting' ? onlineMatch : null}
            busy={lobbyBusy}
            errorMsg={lobbyError}
            onSignIn={handleSignIn}
            onCreateMatch={handleCreateOnlineRoom}
            onJoinByCode={handleJoinByCode}
            onCancelHosting={handleCancelHosting}
            onClose={() => setShowOnlineLobby(false)}
          />
        )}
      </>
    );
  }

  // Active Game Shell ('playing' | 'paused' | 'gameover')
  const flipped = gameMode === 'online' && myColor === 'b';
  const bottomPlayerName =
    gameMode === 'pass_and_play' ? 'PLAYER 1 (WHITE)' : profile.callsign;
  const bottomPlayerElo = profile.elo;

  const statusText =
    interactionMode === 'swap'
      ? swapFirstPieceId
        ? 'SWAP: CLICK 2ND FRIENDLY PIECE'
        : 'SWAP: CLICK 1ST FRIENDLY PIECE'
      : gameState.bannerMessage;

  return (
    <div className="min-h-screen w-full flex flex-col bg-[var(--gb-shell-bg)] text-[var(--lcd-3)]">
      {/* Slim Top Handheld Utility Bar */}
      <div className="w-full px-3 sm:px-5 py-2 bg-[var(--gb-shell-dark)] border-b-2 border-[var(--gb-shell-border)] text-[var(--gb-bezel-text)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full border border-black/60 shrink-0"
            style={{ backgroundColor: 'var(--gb-led)' }}
            aria-hidden="true"
          />
          <span className="font-pixel-display text-[10px] sm:text-xs whitespace-nowrap shrink-0">
            CHESSR
          </span>
          <span className="text-[11px] opacity-80 truncate hidden sm:inline">
            ·{' '}
            {gameMode === 'online'
              ? `LINK ${onlineMatch?.roomCode ?? ''}`
              : gameMode === 'pass_and_play'
                ? '2P LOCAL'
                : 'VS CPU'}
          </span>
        </div>

        {/* Inline Live Turn Status Banner (Visible on desktop top bar, zero board obstruction) */}
        <div
          data-testid="status-banner"
          className="hidden md:flex items-center gap-2 px-3 py-1 border-2 border-[var(--lcd-3)] bg-[var(--lcd-0)] text-[var(--lcd-3)] font-pixel-display text-[9px] truncate max-w-[460px]"
        >
          <span className="truncate">{statusText}</span>
          {gameState.extraTurnActive && (
            <span className="animate-pixel-blink shrink-0">*2X*</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleDarkMode();
            }}
            className="pixel-btn px-2 py-1 font-pixel-display text-[8px] inline-flex items-center gap-1 whitespace-nowrap"
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <PixelIcon kind={darkMode ? 'sun' : 'moon'} size={12} />
            <span className="hidden sm:inline">{darkMode ? 'LIGHT' : 'DARK'}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              cyclePalette();
            }}
            className="pixel-btn px-2 py-1 font-pixel-display text-[8px] whitespace-nowrap"
            aria-label={`Switch LCD palette, currently ${palette}`}
          >
            {palette.toUpperCase()}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowRules(true);
            }}
            className="pixel-btn px-2 py-1 font-pixel-display text-[9px]"
            aria-label="Open rules manual"
          >
            ?
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleMute();
            }}
            className="pixel-btn p-1.5"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          >
            <PixelIcon kind={muted ? 'sound_off' : 'sound_on'} size={14} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setScreen('paused');
            }}
            className="pixel-btn p-1.5"
            aria-label="Pause game"
          >
            <PixelIcon kind="pause" size={14} />
          </button>
        </div>
      </div>

      {/* Main Board-First 3-Zone Workspace */}
      <div className="flex-1 w-full max-w-[1400px] mx-auto p-2 sm:p-4 flex flex-col lg:grid lg:grid-cols-[256px_minmax(0,1fr)_248px] xl:grid-cols-[276px_minmax(0,1fr)_264px] gap-3 sm:gap-4 items-center lg:items-stretch">
        {/* LEFT PERIMETER RAIL: Players + Immediate Lifelines & Trades */}
        <aside className="order-2 lg:order-1 w-full flex flex-col justify-between gap-2.5 min-w-0">
          {/* Top: Opponent Compact Card */}
          <div
            className={`px-3 py-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface flex items-center justify-between gap-2 ${
              gameState.turn === oppColor
                ? '!bg-[var(--lcd-3)] !text-[var(--lcd-0)]'
                : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-0.5 border border-[var(--lcd-3)] bg-[var(--lcd-0)] inline-flex items-center justify-center shrink-0">
                <PixelPieceSprite type="shogun" color={oppColor} size={24} />
              </span>
              <div className="min-w-0">
                <div className="font-pixel-display text-[9px] truncate">
                  {opponentLabel}
                </div>
                <div className="text-[11px] opacity-90 whitespace-nowrap">
                  {opponentElo} ELO · L{oppLifelines.extraTurn + oppLifelines.undo + oppLifelines.swap}/3 · T{oppLifelines.tradeRequests}/2
                </div>
              </div>
            </div>
            <span className="font-pixel-display text-[8px] shrink-0">
              {gameState.turn === oppColor ? 'TURN' : 'WAIT'}
            </span>
          </div>

          {/* Center of Left Rail: Accessible Tactical Controls */}
          <div className="space-y-2.5">
            {/* Mobile-only Status Banner */}
            <div className="md:hidden p-2 border-2 border-[var(--lcd-3)] bg-[var(--lcd-3)] text-[var(--lcd-0)] text-center font-pixel-display text-[9px]">
              {statusText}
            </div>

            {/* DOUBLE PAWN ADVANCE PROMPT */}
            {gameState.pendingSecondPawnId && isMyTurn && (
              <div className="p-3 border-2 border-[var(--lcd-3)] bg-[var(--lcd-hi)] space-y-2">
                <div className="font-pixel-display text-[9px]">
                  DOUBLE PAWN ACTIVE!
                </div>
                <p className="text-[11px] leading-snug">
                  MOVE A 2ND PAWN FORWARD OR END TURN.
                </p>
                <button
                  type="button"
                  onClick={handleEndSecondPawn}
                  className="pixel-btn-dark w-full py-2 font-pixel-display text-[9px]"
                >
                  END TURN
                </button>
              </div>
            )}

            {/* 3 LIFELINES PANEL */}
            <div className="p-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel-display text-[9px]">LIFELINES</span>
                <span className="text-[11px] font-bold">
                  {activeLifelines.extraTurn +
                    activeLifelines.undo +
                    activeLifelines.swap}
                  /3
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={
                    !isMyTurn ||
                    activeLifelines.extraTurn <= 0 ||
                    gameState.extraTurnActive ||
                    Boolean(gameState.pendingPromotion || gameState.pendingTrade)
                  }
                  onClick={handleExtraTurn}
                  className={`pixel-btn p-2 flex flex-col items-center gap-1 text-center ${
                    gameState.extraTurnActive
                      ? '!bg-[var(--lcd-3)] !text-[var(--lcd-0)]'
                      : ''
                  }`}
                  aria-label={`Extra Turn lifeline, ${activeLifelines.extraTurn} remaining`}
                >
                  <PixelIcon kind="extra" size={15} />
                  <span className="font-pixel-display text-[7px] leading-tight">
                    2X TURN
                  </span>
                  <span className="text-[10px] font-bold">
                    {activeLifelines.extraTurn}/1
                  </span>
                </button>

                <button
                  type="button"
                  disabled={
                    !isMyTurn ||
                    activeLifelines.undo <= 0 ||
                    gameState.undoHistory.length === 0 ||
                    Boolean(gameState.pendingPromotion || gameState.pendingTrade)
                  }
                  onClick={handleUndo}
                  className="pixel-btn p-2 flex flex-col items-center gap-1 text-center"
                  aria-label={`Undo lifeline, ${activeLifelines.undo} remaining`}
                >
                  <PixelIcon kind="undo" size={15} />
                  <span className="font-pixel-display text-[7px] leading-tight">
                    UNDO
                  </span>
                  <span className="text-[10px] font-bold">
                    {activeLifelines.undo}/1
                  </span>
                </button>

                <button
                  type="button"
                  disabled={
                    !isMyTurn ||
                    activeLifelines.swap <= 0 ||
                    Boolean(
                      gameState.pendingSecondPawnId ||
                        gameState.pendingPromotion ||
                        gameState.pendingTrade
                    )
                  }
                  onClick={handleToggleSwap}
                  className={`pixel-btn p-2 flex flex-col items-center gap-1 text-center ${
                    interactionMode === 'swap'
                      ? '!bg-[var(--lcd-3)] !text-[var(--lcd-0)]'
                      : ''
                  }`}
                  aria-label={`Piece Swap lifeline, ${activeLifelines.swap} remaining`}
                >
                  <PixelIcon kind="swap" size={15} />
                  <span className="font-pixel-display text-[7px] leading-tight">
                    {interactionMode === 'swap' ? 'CANCEL' : 'SWAP'}
                  </span>
                  <span className="text-[10px] font-bold">
                    {activeLifelines.swap}/1
                  </span>
                </button>
              </div>
            </div>

            {/* TRADE REQUEST PANEL (2 CHARGES) */}
            <div className="p-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel-display text-[9px]">
                  TRADE REQ
                </span>
                <span className="text-[11px] font-bold">
                  {activeLifelines.tradeRequests}/2
                </span>
              </div>
              <button
                type="button"
                disabled={
                  !isMyTurn ||
                  activeLifelines.tradeRequests <= 0 ||
                  myTradeablePieces.length === 0 ||
                  enemyTradeablePieces.length === 0 ||
                  Boolean(
                    gameState.pendingSecondPawnId ||
                      gameState.pendingPromotion ||
                      gameState.pendingTrade
                  )
                }
                onClick={() => {
                  gbAudio.playSelect();
                  setShowTradeBuilder(true);
                }}
                className="pixel-btn-dark w-full py-2.5 px-2 font-pixel-display text-[9px] flex items-center justify-center gap-1.5"
              >
                <PixelIcon kind="trade" size={14} />
                <span>PROPOSE TRADE</span>
              </button>
            </div>
          </div>

          {/* Bottom: Active Player Card */}
          <div
            className={`px-3 py-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface flex items-center justify-between gap-2 ${
              gameState.turn === myColor
                ? '!bg-[var(--lcd-3)] !text-[var(--lcd-0)]'
                : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-0.5 border border-[var(--lcd-3)] bg-[var(--lcd-0)] inline-flex items-center justify-center shrink-0">
                <PixelPieceSprite type={profile.avatarId} color={myColor} size={24} />
              </span>
              <div className="min-w-0">
                <div className="font-pixel-display text-[9px] truncate">
                  {bottomPlayerName} ({myColor === 'w' ? 'W' : 'B'})
                </div>
                <div className="text-[11px] opacity-90 whitespace-nowrap">
                  {bottomPlayerElo} ELO · {getRankTier(bottomPlayerElo).code} · PLY {gameState.ply}
                </div>
              </div>
            </div>
            <span className="font-pixel-display text-[8px] shrink-0">
              {gameState.turn === myColor ? 'YOU' : 'WAIT'}
            </span>
          </div>
        </aside>

        {/* CENTER HERO STAGE: Large, Unobstructed 8x8 Chessr Board */}
        <main className="order-1 lg:order-2 w-full flex items-center justify-center">
          <div className="w-[min(95vw,calc(100vh-110px),760px)] max-w-full mx-auto">
            <ChessrBoard
              gameState={gameState}
              flipped={flipped}
              selectedPieceId={selectedPieceId}
              legalMoves={legalMoves}
              interactionMode={interactionMode}
              swapFirstPieceId={swapFirstPieceId}
              tradeMinePieceId={tradeMinePieceId}
              canInteract={isMyTurn}
              onSquareClick={handleSquareClick}
            />
          </div>
        </main>

        {/* RIGHT PERIMETER RAIL: Secondary Info (Piece Inspector, Captures, Battle Log) */}
        <aside className="order-3 w-full flex flex-col justify-between gap-2.5 min-w-0">
          {/* PIECE INSPECTOR */}
          <div className="p-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface text-xs min-h-[76px] flex items-center gap-2.5">
            {inspectedPiece ? (
              <>
                <span className="p-0.5 border border-[var(--lcd-3)] bg-[var(--lcd-1)] inline-flex items-center justify-center shrink-0">
                  <PixelPieceSprite
                    type={inspectedPiece.type}
                    color={inspectedPiece.color}
                    promotedBehavior={inspectedPiece.promotedBehavior}
                    shielded={(inspectedPiece.shieldTurnsRemaining ?? 0) > 0}
                    size={34}
                  />
                </span>
                <div className="min-w-0 leading-snug">
                  <div className="font-pixel-display text-[9px] uppercase">
                    {inspectedPiece.type} @ {squareToAlgebraic(inspectedPiece)}
                  </div>
                  <div className="mt-1 opacity-90 text-[11px]">
                    {inspectedPiece.type === 'shogun' &&
                      'Rook lines + 1-sq diagonal capture.'}
                    {inspectedPiece.type === 'king' &&
                      '1-sq step + Knight L-jumps.'}
                    {inspectedPiece.type === 'pawn' &&
                      !inspectedPiece.promotedBehavior &&
                      'Back captures + 2nd pawn advance.'}
                    {inspectedPiece.type === 'pawn' &&
                      inspectedPiece.promotedBehavior &&
                      `${PROMOTED_BEHAVIORS[inspectedPiece.promotedBehavior].label}${
                        (inspectedPiece.shieldTurnsRemaining ?? 0) > 0
                          ? ' · SHIELD!'
                          : ''
                      }`}
                    {!['shogun', 'king', 'pawn'].includes(inspectedPiece.type) &&
                      `Classic ${inspectedPiece.type} moves.`}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-[11px] opacity-80 leading-snug">
                CLICK ANY PIECE TO INSPECT SPECIAL MOVES &amp; ABILITIES.
              </div>
            )}
          </div>

          {/* CAPTURED PIECES + EXPANDED BATTLE LOG */}
          <div className="flex-1 p-2.5 border-2 border-[var(--lcd-3)] gb-lcd-surface flex flex-col gap-2 min-h-[180px]">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-pixel-display text-[9px]">BATTLE LOG</span>
              <span>
                W:{gameState.capturedBlack.length} · B:
                {gameState.capturedWhite.length}
              </span>
            </div>

            {(gameState.capturedBlack.length > 0 ||
              gameState.capturedWhite.length > 0) && (
              <div className="flex flex-wrap items-center gap-1 p-1.5 border border-[var(--lcd-3)] bg-[var(--lcd-1)]">
                {gameState.capturedBlack.map((pt, i) => (
                  <PixelPieceSprite key={`cb-${i}`} type={pt} color="b" size={18} />
                ))}
                {gameState.capturedWhite.map((pt, i) => (
                  <PixelPieceSprite key={`cw-${i}`} type={pt} color="w" size={18} />
                ))}
              </div>
            )}

            <div className="flex-1 min-h-[120px] max-h-[380px] overflow-y-auto border-2 border-[var(--lcd-3)] bg-[var(--lcd-1)] p-2 text-[11px] space-y-1">
              {gameState.moveHistory.length === 0 ? (
                <div className="opacity-75">MATCH READY. WHITE MOVES FIRST.</div>
              ) : (
                gameState.moveHistory
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <div key={idx} className="truncate">
                      {gameState.moveHistory.length - idx}. {entry}
                    </div>
                  ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleOpenProfile}
                className="pixel-btn py-2 font-pixel-display text-[8px]"
              >
                PROFILE
              </button>
              <button
                type="button"
                disabled={gameState.status !== 'active'}
                onClick={handleResign}
                className="pixel-btn py-2 font-pixel-display text-[8px]"
              >
                RESIGN
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* MODALS */}
      {showPromotionDialog && gameState.pendingPromotion && (
        <PromotionModal
          color={gameState.pendingPromotion.color}
          options={gameState.pendingPromotion.options}
          onSelect={handleSelectPromotion}
        />
      )}

      {showIncomingTrade && (
        <IncomingTradeModal
          gameState={gameState}
          proposerLabel={
            gameState.pendingTrade?.proposerColor === 'w' ? 'WHITE' : 'BLACK'
          }
          onRespond={handleRespondTrade}
        />
      )}

      {showTradeBuilder && (
        <TradeBuilderModal
          myPieces={myTradeablePieces}
          enemyPieces={enemyTradeablePieces}
          remainingCharges={activeLifelines.tradeRequests}
          onConfirm={handleConfirmTradeProposal}
          onClose={() => setShowTradeBuilder(false)}
        />
      )}

      {showRules && <RulesCodexModal onClose={() => setShowRules(false)} />}

      {showProfile && (
        <ProfileLeaderboardModal
          isSignedIn={Boolean(fbUser)}
          profile={profile}
          leaderboard={leaderboard}
          matchRecords={matchRecords}
          loadingData={loadingProfileData}
          onSaveProfile={handleSaveProfile}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onClose={() => setShowProfile(false)}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          canRestart={gameMode !== 'online'}
          onResume={() => setScreen('playing')}
          onRestart={() =>
            startNewLocalMatch(gameMode === 'pass_and_play' ? 'pass_and_play' : 'cpu')
          }
          onQuit={() => {
            setOnlineMatch(null);
            setScreen('title');
          }}
        />
      )}

      {screen === 'gameover' && (
        <GameOverModal
          winner={gameState.winner}
          winReason={gameState.winReason}
          playerColor={myColor}
          movesCount={gameState.ply}
          eloBefore={endSummary?.eloBefore ?? profile.elo}
          eloAfter={endSummary?.eloAfter ?? profile.elo}
          eloDelta={endSummary?.eloDelta ?? null}
          onPlayAgain={() => {
            if (gameMode === 'online') {
              setOnlineMatch(null);
              setScreen('title');
              setShowOnlineLobby(true);
            } else {
              startNewLocalMatch(
                gameMode === 'pass_and_play' ? 'pass_and_play' : 'cpu'
              );
            }
          }}
          onTitle={() => {
            setOnlineMatch(null);
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
