import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import {
  AvatarId,
  Color,
  GameBoyPalette,
  GameState,
  MatchRecordItem,
  OnlineMatchDoc,
  PlayerProfile,
} from '../game/types';
import { calculateEloChange, sanitizeCallsign } from '../game/elo';
import { createInitialGameState, toFirestorePayload } from '../game/engine';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export async function ensureUserProfile(
  user: User,
  defaultPalette: GameBoyPalette = 'dmg'
): Promise<PlayerProfile> {
  const profilePath = `profiles/${user.uid}`;
  const privatePath = `users/${user.uid}`;

  try {
    const profileRef = doc(db, 'profiles', user.uid);
    const snap = await getDoc(profileRef);

    // Ensure private user record exists (isolated PII)
    const privateRef = doc(db, 'users', user.uid);
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      try {
        await setDoc(privateRef, {
          uid: user.uid,
          email: (user.email ?? '').slice(0, 254),
          palette: defaultPalette,
          soundEnabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        handleFirestoreError(e, OperationType.CREATE, privatePath);
      }
    }

    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        callsign: data.callsign,
        avatarId: data.avatarId as AvatarId,
        elo: data.elo,
        wins: data.wins,
        losses: data.losses,
        draws: data.draws,
        streak: data.streak,
        gamesPlayed: data.gamesPlayed,
        isPublic: data.isPublic,
      };
    }

    const baseCallsign = sanitizeCallsign(
      user.displayName || user.email?.split('@')[0] || 'SHOGUN_1'
    );
    const fresh: PlayerProfile = {
      uid: user.uid,
      callsign: baseCallsign,
      avatarId: 'shogun',
      elo: 1200,
      wins: 0,
      losses: 0,
      draws: 0,
      streak: 0,
      gamesPlayed: 0,
      isPublic: true,
    };

    try {
      await setDoc(profileRef, {
        ...fresh,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, profilePath);
    }

    return fresh;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) throw error;
    handleFirestoreError(error, OperationType.GET, profilePath);
  }
}

export async function updateUserProfileIdentity(
  uid: string,
  callsignRaw: string,
  avatarId: AvatarId,
  isPublic = true
): Promise<{ callsign: string; avatarId: AvatarId }> {
  const path = `profiles/${uid}`;
  const callsign = sanitizeCallsign(callsignRaw);
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      callsign,
      avatarId,
      isPublic,
      updatedAt: serverTimestamp(),
    });
    return { callsign, avatarId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchAndElo(params: {
  uid: string;
  currentProfile: PlayerProfile;
  opponentName: string;
  opponentElo: number;
  result: 'win' | 'loss' | 'draw';
  mode: 'online' | 'cpu';
  movesCount: number;
  matchKey?: string;
}): Promise<{ updatedProfile: PlayerProfile; record: MatchRecordItem }> {
  const {
    uid,
    currentProfile,
    opponentName,
    opponentElo,
    result,
    mode,
    movesCount,
    matchKey,
  } = params;

  const { newRating, delta } = calculateEloChange(
    currentProfile.elo,
    opponentElo,
    result
  );

  const updatedProfile: PlayerProfile = {
    ...currentProfile,
    elo: newRating,
    wins: currentProfile.wins + (result === 'win' ? 1 : 0),
    losses: currentProfile.losses + (result === 'loss' ? 1 : 0),
    draws: currentProfile.draws + (result === 'draw' ? 1 : 0),
    streak: result === 'win' ? currentProfile.streak + 1 : 0,
    gamesPlayed: currentProfile.gamesPlayed + 1,
  };

  const rawId = matchKey
    ? `${matchKey}_${uid}`
    : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const recordId = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);

  const safeOpponent = opponentName.trim().slice(0, 24) || 'OPPONENT';
  const clampedOppElo = Math.max(100, Math.min(4000, Math.round(opponentElo)));

  const recordPath = `matchRecords/${recordId}`;
  const profilePath = `profiles/${uid}`;

  // Avoid double-settling deterministic online match IDs
  try {
    const existingRec = await getDoc(doc(db, 'matchRecords', recordId));
    if (existingRec.exists()) {
      const d = existingRec.data();
      return {
        updatedProfile: currentProfile,
        record: {
          recordId: d.recordId,
          ownerUid: d.ownerUid,
          opponentName: d.opponentName,
          opponentElo: d.opponentElo,
          result: d.result,
          eloBefore: d.eloBefore,
          eloAfter: d.eloAfter,
          eloDelta: d.eloDelta,
          mode: d.mode,
          movesCount: d.movesCount,
          createdAtMs: toMillis(d.createdAt),
        },
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, recordPath);
  }

  try {
    await updateDoc(doc(db, 'profiles', uid), {
      elo: updatedProfile.elo,
      wins: updatedProfile.wins,
      losses: updatedProfile.losses,
      draws: updatedProfile.draws,
      streak: updatedProfile.streak,
      gamesPlayed: updatedProfile.gamesPlayed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }

  const recordPayload = {
    recordId,
    ownerUid: uid,
    opponentName: safeOpponent,
    opponentElo: clampedOppElo,
    result,
    eloBefore: currentProfile.elo,
    eloAfter: newRating,
    eloDelta: delta,
    mode,
    movesCount: Math.max(0, Math.min(2000, Math.round(movesCount))),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'matchRecords', recordId), recordPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, recordPath);
  }

  return {
    updatedProfile,
    record: {
      recordId,
      ownerUid: uid,
      opponentName: safeOpponent,
      opponentElo: clampedOppElo,
      result,
      eloBefore: currentProfile.elo,
      eloAfter: newRating,
      eloDelta: delta,
      mode,
      movesCount: recordPayload.movesCount,
      createdAtMs: Date.now(),
    },
  };
}

export async function fetchLeaderboard(): Promise<PlayerProfile[]> {
  const path = 'profiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: PlayerProfile[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid,
        callsign: data.callsign,
        avatarId: (data.avatarId as AvatarId) || 'shogun',
        elo: Number(data.elo) || 1200,
        wins: Number(data.wins) || 0,
        losses: Number(data.losses) || 0,
        draws: Number(data.draws) || 0,
        streak: Number(data.streak) || 0,
        gamesPlayed: Number(data.gamesPlayed) || 0,
        isPublic: Boolean(data.isPublic),
      };
    });
    list.sort((a, b) => b.elo - a.elo);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserMatchRecords(uid: string): Promise<MatchRecordItem[]> {
  const path = 'matchRecords';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const list: MatchRecordItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        recordId: data.recordId,
        ownerUid: data.ownerUid,
        opponentName: data.opponentName,
        opponentElo: Number(data.opponentElo) || 1200,
        result: data.result,
        eloBefore: Number(data.eloBefore) || 1200,
        eloAfter: Number(data.eloAfter) || 1200,
        eloDelta: Number(data.eloDelta) || 0,
        mode: data.mode,
        movesCount: Number(data.movesCount) || 0,
        createdAtMs: toMillis(data.createdAt),
      };
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'GB';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createOnlineMatch(
  user: User,
  profile: PlayerProfile,
  isPublic = true
): Promise<OnlineMatchDoc> {
  const roomCode = generateRoomCode();
  const matchId = `room_${roomCode}`;
  const path = `matches/${matchId}`;
  const initial = createInitialGameState();

  const docData: OnlineMatchDoc = {
    matchId,
    roomCode,
    status: 'waiting',
    isPublic,
    whiteUid: user.uid,
    whiteName: profile.callsign.slice(0, 24),
    whiteElo: profile.elo,
    blackUid: '',
    blackName: '',
    blackElo: 0,
    turn: 'w',
    ply: 0,
    winner: '',
    winReason: '',
    eloSettled: false,
    statePayload: toFirestorePayload(initial),
  };

  try {
    await setDoc(doc(db, 'matches', matchId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinOnlineMatchByCode(
  rawCode: string,
  user: User,
  profile: PlayerProfile
): Promise<OnlineMatchDoc> {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
  const matchId = code.startsWith('ROOM_') ? `room_${code.slice(5)}` : `room_${code}`;
  const path = `matches/${matchId}`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error(`ROOM ${code} NOT FOUND`);
  }

  const data = snap.data() as OnlineMatchDoc;

  // Already a participant — allow rejoining!
  if (data.whiteUid === user.uid || data.blackUid === user.uid) {
    return data;
  }

  if (data.status !== 'waiting' || data.blackUid !== '') {
    throw new Error('ROOM IS ALREADY FULL OR FINISHED');
  }

  try {
    await updateDoc(doc(db, 'matches', matchId), {
      blackUid: user.uid,
      blackName: profile.callsign.slice(0, 24),
      blackElo: profile.elo,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    return {
      ...data,
      blackUid: user.uid,
      blackName: profile.callsign.slice(0, 24),
      blackElo: profile.elo,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingMatch(matchId: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'abandoned',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushOnlineMatchState(
  matchId: string,
  nextState: GameState,
  actorUid?: string,
  moveNotation?: string,
  actorColor?: Color
): Promise<void> {
  const path = `matches/${matchId}`;
  const isFinished = nextState.status === 'finished';

  try {
    await updateDoc(doc(db, 'matches', matchId), {
      turn: nextState.turn,
      ply: nextState.ply,
      status: isFinished ? 'finished' : 'active',
      winner: isFinished ? nextState.winner : '',
      winReason: isFinished ? nextState.winReason.slice(0, 64) : '',
      statePayload: toFirestorePayload(nextState),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (actorUid && moveNotation && actorColor) {
    const moveId = `m_${nextState.ply}_${Date.now()}`;
    const movePath = `matches/${matchId}/history/${moveId}`;
    try {
      await setDoc(doc(db, 'matches', matchId, 'history', moveId), {
        matchId,
        ply: nextState.ply,
        actorUid,
        color: actorColor,
        notation: moveNotation.slice(0, 64),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, movePath);
    }
  }
}

export function subscribeOpenMatches(
  onData: (matches: OnlineMatchDoc[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'matches';
  const q = query(
    collection(db, path),
    where('status', '==', 'waiting'),
    where('isPublic', '==', true),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as OnlineMatchDoc);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export function subscribeMatch(
  matchId: string,
  onData: (match: OnlineMatchDoc | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `matches/${matchId}`;
  return onSnapshot(
    doc(db, 'matches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as OnlineMatchDoc);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}
