import {
  deleteUser,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AvatarFrameId, DEFAULT_AVATAR_FRAME_ID, resolveAvatarFrameId } from '../game/cosmetics';
import {
  MAX_AUTHORITATIVE_ORBS,
  MAX_AUTHORITATIVE_SCORE,
  MAX_AUTHORITATIVE_TAIL,
} from '../game/integrity';
import { DEFAULT_PORTRAIT_ID, isValidPortraitId, PortraitId } from '../game/portraits';
import { isValidSkinId } from '../game/storage';
import { DRAGON_SKINS, DragonSkinId, GameMode, PersistentStats, RunSnapshot } from '../game/types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  buildBucketKey,
  buildEntryId,
  getDateKey,
  getMonthKey,
  getWeekKey,
  LeaderboardPeriod,
} from './periods';

export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;
export const DISPLAY_NAME_PATTERN = /^[a-zA-Z0-9 _\-.'!]+$/;
export const PLAYER_ID_PATTERN = /^DD-[A-HJ-NP-Z2-9]{6}$/;
const PLAYER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SCORE = MAX_AUTHORITATIVE_SCORE;
const MAX_TAIL = MAX_AUTHORITATIVE_TAIL;
const MAX_ORBS = MAX_AUTHORITATIVE_ORBS;

export const RESERVED_NAME_KEYS: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'moderator',
  'mod',
  'staff',
  'support',
  'system',
  'official',
  'dragon_drift',
  'dragondrift',
  'developer',
  'dev',
  'owner',
  'root',
  'google',
  'firebase',
  'security',
  'team',
]);

export class NameTakenError extends Error {
  constructor(message = 'That display name is already taken. Please choose another.') {
    super(message);
    this.name = 'NameTakenError';
  }
}

class PlayerIdCollisionError extends Error {
  constructor() {
    super('Player ID collision');
    this.name = 'PlayerIdCollisionError';
  }
}

export interface CloudPlayerData {
  uid: string;
  playerId: string;
  email: string;
  displayName: string;
  portraitId: PortraitId;
  frameId: AvatarFrameId;
  orbBalance: number;
  totalOrbsEarned: number;
  ownedSkins: DragonSkinId[];
  selectedSkin: DragonSkinId;
  bestClassic: number;
  bestZen: number;
  bestTail: number;
  profileCreated: boolean;
  /** Non-zero entries indicate local offline stats exceeded the prior cloud doc and should post to leaderboards. */
  offlineMerged?: {
    classicScore: number;
    zenScore: number;
    bestTail: number;
  };
}

export type LeaderboardMetric = 'score' | 'tail';

export interface LeaderboardRow {
  entryId: string;
  uid: string;
  playerId: string;
  displayName: string;
  portraitId: PortraitId;
  frameId: AvatarFrameId;
  skinId: DragonSkinId;
  score: number;
  tailLength: number;
  mode: GameMode;
  periodType: LeaderboardPeriod;
  periodKey: string;
}

export function isValidPlayerId(raw: unknown): raw is string {
  return typeof raw === 'string' && PLAYER_ID_PATTERN.test(raw);
}

/** Normalized case-insensitive uniqueness key — mirrors toNameKey() in firestore.rules. */
export function normalizeNameKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function generateCandidatePlayerId(): string {
  let code = '';
  const len = 6;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i += 1) {
      code += PLAYER_ID_ALPHABET[bytes[i] % PLAYER_ID_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < len; i += 1) {
      code += PLAYER_ID_ALPHABET[Math.floor(Math.random() * PLAYER_ID_ALPHABET.length)];
    }
  }
  return `DD-${code}`;
}

export function sanitizeDisplayName(raw: string, fallback = 'Sky Drifter'): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9 _\-.'!]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DISPLAY_NAME_MAX);
  if (cleaned.length < DISPLAY_NAME_MIN) return fallback;
  const key = normalizeNameKey(cleaned);
  if (key.length < DISPLAY_NAME_MIN || key.length > DISPLAY_NAME_MAX) return fallback;
  return DISPLAY_NAME_PATTERN.test(cleaned) ? cleaned : fallback;
}

export function validateDisplayName(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < DISPLAY_NAME_MIN) {
    return `Name must be at least ${DISPLAY_NAME_MIN} characters.`;
  }
  if (trimmed.length > DISPLAY_NAME_MAX) {
    return `Name must be ${DISPLAY_NAME_MAX} characters or fewer.`;
  }
  if (!DISPLAY_NAME_PATTERN.test(trimmed)) {
    return "Use letters, numbers, spaces, or _ - . ' !";
  }
  const key = normalizeNameKey(trimmed);
  if (key.length < DISPLAY_NAME_MIN) {
    return 'Include at least 2 letters or numbers.';
  }
  if (key.length > DISPLAY_NAME_MAX) {
    return `Name must be ${DISPLAY_NAME_MAX} characters or fewer.`;
  }
  if (RESERVED_NAME_KEYS.has(key)) {
    return 'That name is reserved. Please choose another.';
  }
  return null;
}

function makeUniqueFallbackName(baseName: string, playerId: string, fullCode = false): string {
  if (fullCode) {
    return `Drifter ${playerId.slice(3)}`;
  }
  const suffix = playerId.slice(3, 7); // 4 chars
  const maxBase = Math.max(2, DISPLAY_NAME_MAX - 5);
  const trimmedBase = sanitizeDisplayName(baseName, 'Drifter').slice(0, maxBase).trim();
  const candidate = sanitizeDisplayName(`${trimmedBase} ${suffix}`, `Drifter ${suffix}`);
  return candidate.length <= DISPLAY_NAME_MAX ? candidate : `Drifter ${playerId.slice(3)}`;
}

function clampInt(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.floor(value));
}

function sanitizeSkinList(raw: unknown): DragonSkinId[] {
  const set = new Set<DragonSkinId>(['vermilion']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && isValidSkinId(item)) {
        set.add(item);
      }
    }
  }
  return Array.from(set).slice(0, 32);
}

/** Lightweight availability check for the Profile modal name input. */
export async function checkDisplayNameAvailability(
  rawName: string,
  currentUid: string | null
): Promise<'available' | 'taken' | 'invalid'> {
  if (validateDisplayName(rawName) !== null) return 'invalid';
  const nameKey = normalizeNameKey(rawName);
  try {
    const snap = await getDoc(doc(db, 'usernames', nameKey));
    if (!snap.exists()) return 'available';
    const ownerUid = snap.data().uid;
    return currentUid !== null && ownerUid === currentUid ? 'available' : 'taken';
  } catch {
    return 'available';
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

/**
 * Permanently delete the signed-in player's cloud records and Firebase Auth account.
 * Re-authenticates first so canceling the confirmation popup leaves data intact.
 */
export async function deletePlayerAccountCloud(user: User): Promise<void> {
  const uid = user.uid;

  // Confirm identity before making any irreversible deletions
  await reauthenticateWithPopup(user, googleProvider);

  // Delete all public leaderboard entries belonging to this player
  while (true) {
    const q = query(
      collection(db, 'leaderboards'),
      where('isPublic', '==', true),
      where('uid', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach((entryDoc) => {
      batch.delete(entryDoc.ref);
    });
    await batch.commit();
    if (snap.size < 200) break;
  }

  // Delete private account, public profile, and release display name atomically
  // (Keep /playerIds/{playerId} permanently reserved so deleted IDs cannot be spoofed.)
  const profileRef = doc(db, 'profiles', uid);
  const userRef = doc(db, 'users', uid);
  const pSnap = await getDoc(profileRef);
  const nameKey =
    pSnap.exists() && typeof pSnap.data().nameKey === 'string'
      ? pSnap.data().nameKey
      : '';

  let releaseNameRef: ReturnType<typeof doc> | null = null;
  if (nameKey) {
    const nameRef = doc(db, 'usernames', nameKey);
    const nameSnap = await getDoc(nameRef);
    if (nameSnap.exists() && nameSnap.data().uid === uid) {
      releaseNameRef = nameRef;
    }
  }

  const accountBatch = writeBatch(db);
  accountBatch.delete(userRef);
  if (pSnap.exists()) {
    accountBatch.delete(profileRef);
  }
  if (releaseNameRef) {
    accountBatch.delete(releaseNameRef);
  }
  await accountBatch.commit();

  await deleteUser(user);
}

/**
 * Atomically create or migrate a player's profile so they always have a unique
 * permanent playerId (DD-XXXXXX) and a unique case-insensitive displayName reservation.
 */
async function ensurePlayerProfileTransaction(
  uid: string,
  defaults: {
    displayName: string;
    portraitId: PortraitId;
    frameId?: AvatarFrameId;
    skinId: DragonSkinId;
    bestClassic: number;
    bestZen: number;
    bestTail: number;
  }
): Promise<{ playerId: string; displayName: string; portraitId: PortraitId; frameId: AvatarFrameId }> {
  const profileRef = doc(db, 'profiles', uid);
  const maxAttempts = 5;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidateId = generateCandidatePlayerId();
    try {
      return await runTransaction(db, async (tx) => {
        const pSnap = await tx.get(profileRef);
        const existingProfile = pSnap.exists() ? (pSnap.data() as Record<string, unknown>) : null;

        const existingPlayerId = existingProfile?.playerId;
        const needsNewPlayerId = !isValidPlayerId(existingPlayerId);
        const targetPlayerId = needsNewPlayerId ? candidateId : existingPlayerId;
        const playerIdRef = doc(db, 'playerIds', targetPlayerId);

        if (needsNewPlayerId) {
          const idSnap = await tx.get(playerIdRef);
          if (idSnap.exists() && idSnap.data().uid !== uid) {
            throw new PlayerIdCollisionError();
          }
        }

        const existingName =
          typeof existingProfile?.displayName === 'string'
            ? existingProfile.displayName
            : defaults.displayName;
        const existingNameKey =
          typeof existingProfile?.nameKey === 'string' ? existingProfile.nameKey : '';

        const primaryName = sanitizeDisplayName(existingName);
        const primaryKey = normalizeNameKey(primaryName);
        const primaryRef = doc(db, 'usernames', primaryKey);
        const primarySnap = await tx.get(primaryRef);

        let chosenName = primaryName;
        let chosenKey = primaryKey;
        let chosenNameExists = primarySnap.exists();

        if (RESERVED_NAME_KEYS.has(primaryKey) || (primarySnap.exists() && primarySnap.data().uid !== uid)) {
          const fallback1 = makeUniqueFallbackName(primaryName, targetPlayerId, false);
          const fallback1Key = normalizeNameKey(fallback1);
          const fallback1Snap = await tx.get(doc(db, 'usernames', fallback1Key));

          if (!fallback1Snap.exists() || fallback1Snap.data().uid === uid) {
            chosenName = fallback1;
            chosenKey = fallback1Key;
            chosenNameExists = fallback1Snap.exists();
          } else {
            const fallback2 = makeUniqueFallbackName(primaryName, targetPlayerId, true);
            const fallback2Key = normalizeNameKey(fallback2);
            const fallback2Snap = await tx.get(doc(db, 'usernames', fallback2Key));
            chosenName = fallback2;
            chosenKey = fallback2Key;
            chosenNameExists = fallback2Snap.exists();
          }
        }

        let releaseOldRef: ReturnType<typeof doc> | null = null;
        if (existingNameKey && existingNameKey !== chosenKey) {
          const oldRef = doc(db, 'usernames', existingNameKey);
          const oldSnap = await tx.get(oldRef);
          if (oldSnap.exists() && oldSnap.data().uid === uid) {
            releaseOldRef = oldRef;
          }
        }

        const safePortrait: PortraitId = isValidPortraitId(
          typeof existingProfile?.portraitId === 'string' ? existingProfile.portraitId : null
        )
          ? (existingProfile!.portraitId as PortraitId)
          : defaults.portraitId;
        const safeFrame: AvatarFrameId = resolveAvatarFrameId(
          existingProfile?.frameId,
          resolveAvatarFrameId(defaults.frameId)
        );
        const safeBestClassic = Math.max(
          clampInt(defaults.bestClassic, MAX_SCORE),
          clampInt(Number(existingProfile?.bestClassic ?? 0), MAX_SCORE)
        );
        const safeBestZen = Math.max(
          clampInt(defaults.bestZen, MAX_SCORE),
          clampInt(Number(existingProfile?.bestZen ?? 0), MAX_SCORE)
        );
        const safeBestTail = Math.max(
          clampInt(defaults.bestTail, MAX_TAIL),
          clampInt(Number(existingProfile?.bestTail ?? 0), MAX_TAIL)
        );

        // ---- Writes (all reads completed above) ----
        const chosenNameRef = doc(db, 'usernames', chosenKey);
        if (!chosenNameExists) {
          tx.set(chosenNameRef, {
            uid,
            nameKey: chosenKey,
            displayName: chosenName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(chosenNameRef, {
            displayName: chosenName,
            updatedAt: serverTimestamp(),
          });
        }

        if (needsNewPlayerId) {
          tx.set(playerIdRef, {
            uid,
            playerId: targetPlayerId,
            createdAt: serverTimestamp(),
          });
        }

        if (releaseOldRef) {
          tx.delete(releaseOldRef);
        }

        if (!existingProfile) {
          tx.set(profileRef, {
            uid,
            playerId: targetPlayerId,
            displayName: chosenName,
            nameKey: chosenKey,
            portraitId: safePortrait,
            frameId: safeFrame,
            skinId: defaults.skinId,
            bestClassic: safeBestClassic,
            bestZen: safeBestZen,
            bestTail: safeBestTail,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(profileRef, {
            playerId: targetPlayerId,
            displayName: chosenName,
            nameKey: chosenKey,
            portraitId: safePortrait,
            frameId: safeFrame,
            skinId: defaults.skinId,
            bestClassic: safeBestClassic,
            bestZen: safeBestZen,
            bestTail: safeBestTail,
            updatedAt: serverTimestamp(),
          });
        }

        return {
          playerId: targetPlayerId,
          displayName: chosenName,
          portraitId: safePortrait,
          frameId: safeFrame,
        };
      });
    } catch (error) {
      if (error instanceof PlayerIdCollisionError && attempt < maxAttempts - 1) {
        continue;
      }
      handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
    }
  }

  throw new Error('Could not assign a unique Player ID. Please try again.');
}

/**
 * Load (or bootstrap) the signed-in player's private wallet account and public profile.
 * Merges local records upward so players never lose offline progress when signing in.
 */
export async function syncOrCreatePlayer(
  user: User,
  localStats: PersistentStats,
  localProfile: { displayName: string; portraitId: PortraitId; frameId?: AvatarFrameId }
): Promise<CloudPlayerData> {
  const uid = user.uid;
  const email = (user.email ?? '').slice(0, 254);
  const userRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'profiles', uid);

  let userData: Record<string, unknown> | null = null;
  let profileData: Record<string, unknown> | null = null;

  try {
    const uSnap = await getDoc(userRef);
    userData = uSnap.exists() ? (uSnap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  try {
    const pSnap = await getDoc(profileRef);
    profileData = pSnap.exists() ? (pSnap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
  }

  const defaultName = sanitizeDisplayName(
    localProfile.displayName || user.displayName || 'Sky Drifter'
  );
  const defaultPortrait: PortraitId = isValidPortraitId(localProfile.portraitId)
    ? localProfile.portraitId
    : DEFAULT_PORTRAIT_ID;
  const defaultFrame: AvatarFrameId = resolveAvatarFrameId(localProfile.frameId);

  // Merge owned skins (union of cloud + local)
  const cloudSkins = userData ? sanitizeSkinList(userData.ownedSkins) : ['vermilion' as DragonSkinId];
  const mergedSkins = sanitizeSkinList([...cloudSkins, ...localStats.ownedSkins]);

  const prevCloudClassic = clampInt(Number(userData?.bestClassic ?? 0), MAX_SCORE);
  const prevCloudZen = clampInt(Number(userData?.bestZen ?? 0), MAX_SCORE);
  const prevCloudTail = clampInt(Number(userData?.bestTail ?? 0), MAX_TAIL);

  const bestClassic = clampInt(
    Math.max(prevCloudClassic, localStats.bestClassic),
    MAX_SCORE
  );
  const bestZen = clampInt(
    Math.max(prevCloudZen, localStats.bestZen),
    MAX_SCORE
  );
  const bestTail = Math.min(
    clampInt(Math.max(prevCloudTail, localStats.bestTail), MAX_TAIL),
    Math.floor(Math.max(bestClassic, bestZen) / 10)
  );

  // If account already exists in Firestore, treat cloud balance as source of truth
  // unless the player earned additional orbs locally while signed out.
  const cloudTotalEarned = clampInt(Number(userData?.totalOrbsEarned ?? 0), MAX_ORBS);
  const cloudOrbBalance = clampInt(Number(userData?.orbBalance ?? 0), MAX_ORBS);
  const totalOrbsEarned = userData
    ? Math.max(cloudTotalEarned, localStats.totalStars)
    : clampInt(localStats.totalStars, MAX_ORBS);
  const earnedDelta = userData ? Math.max(0, totalOrbsEarned - cloudTotalEarned) : 0;
  const orbBalance = Math.min(
    totalOrbsEarned,
    userData
      ? clampInt(cloudOrbBalance + earnedDelta, MAX_ORBS)
      : clampInt(localStats.orbBalance, MAX_ORBS)
  );

  const cloudSelected = typeof userData?.selectedSkin === 'string' && isValidSkinId(userData.selectedSkin)
    ? userData.selectedSkin
    : localStats.skin;
  const selectedSkin: DragonSkinId = mergedSkins.includes(cloudSelected)
    ? cloudSelected
    : 'vermilion';

  if (!userData) {
    try {
      await setDoc(userRef, {
        uid,
        email,
        orbBalance,
        totalOrbsEarned,
        ownedSkins: mergedSkins,
        selectedSkin,
        bestClassic,
        bestZen,
        bestTail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  } else {
    const needsUserUpdate =
      bestClassic > clampInt(Number(userData.bestClassic ?? 0), MAX_SCORE) ||
      bestZen > clampInt(Number(userData.bestZen ?? 0), MAX_SCORE) ||
      bestTail > clampInt(Number(userData.bestTail ?? 0), MAX_TAIL) ||
      totalOrbsEarned > cloudTotalEarned ||
      mergedSkins.length > cloudSkins.length;

    if (needsUserUpdate) {
      try {
        await updateDoc(userRef, {
          orbBalance,
          totalOrbsEarned,
          ownedSkins: mergedSkins,
          selectedSkin,
          bestClassic,
          bestZen,
          bestTail,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    }
  }

  let displayName = sanitizeDisplayName(
    typeof profileData?.displayName === 'string' ? profileData.displayName : defaultName
  );
  let portraitId: PortraitId = isValidPortraitId(
    typeof profileData?.portraitId === 'string' ? profileData.portraitId : null
  )
    ? (profileData!.portraitId as PortraitId)
    : defaultPortrait;
  let frameId: AvatarFrameId = resolveAvatarFrameId(profileData?.frameId, defaultFrame);
  let playerId = isValidPlayerId(profileData?.playerId) ? profileData.playerId : '';
  const hasValidNameKey =
    typeof profileData?.nameKey === 'string' &&
    profileData.nameKey === normalizeNameKey(displayName);

  if (!profileData || !playerId || !hasValidNameKey) {
    const identity = await ensurePlayerProfileTransaction(uid, {
      displayName,
      portraitId,
      frameId,
      skinId: selectedSkin,
      bestClassic,
      bestZen,
      bestTail,
    });
    playerId = identity.playerId;
    displayName = identity.displayName;
    portraitId = identity.portraitId;
    frameId = identity.frameId;
  } else {
    const needsProfileUpdate =
      bestClassic > clampInt(Number(profileData.bestClassic ?? 0), MAX_SCORE) ||
      bestZen > clampInt(Number(profileData.bestZen ?? 0), MAX_SCORE) ||
      bestTail > clampInt(Number(profileData.bestTail ?? 0), MAX_TAIL) ||
      profileData.skinId !== selectedSkin ||
      profileData.frameId !== frameId;

    if (needsProfileUpdate) {
      try {
        await updateDoc(profileRef, {
          skinId: selectedSkin,
          frameId,
          bestClassic,
          bestZen,
          bestTail,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
      }
    }
  }

  return {
    uid,
    playerId,
    email,
    displayName,
    portraitId,
    frameId,
    orbBalance,
    totalOrbsEarned,
    ownedSkins: mergedSkins,
    selectedSkin,
    bestClassic,
    bestZen,
    bestTail,
    profileCreated: true,
    offlineMerged: {
      classicScore: localStats.bestClassic > prevCloudClassic ? localStats.bestClassic : 0,
      zenScore: localStats.bestZen > prevCloudZen ? localStats.bestZen : 0,
      bestTail: localStats.bestTail > prevCloudTail ? localStats.bestTail : 0,
    },
  };
}

/**
 * Refresh displayName, portraitId, frameId, and optional skinId/playerId across all public
 * leaderboard records belonging to this player so historical & current High Scores stay in sync.
 */
async function refreshPlayerLeaderboardsIdentityCloud(
  uid: string,
  identity: {
    displayName: string;
    playerId?: string;
    portraitId: PortraitId;
    frameId: AvatarFrameId;
    skinId?: DragonSkinId;
  }
): Promise<void> {
  const cleanName = sanitizeDisplayName(identity.displayName);
  const cleanPortrait = isValidPortraitId(identity.portraitId)
    ? identity.portraitId
    : DEFAULT_PORTRAIT_ID;
  const cleanFrame = resolveAvatarFrameId(identity.frameId);
  const cleanSkin =
    identity.skinId && isValidSkinId(identity.skinId) ? identity.skinId : undefined;
  const cleanPlayerId = isValidPlayerId(identity.playerId) ? identity.playerId : '';

  const docsMap = new Map<
    string,
    { ref: ReturnType<typeof doc>; data: Record<string, unknown> }
  >();

  try {
    const q = query(
      collection(db, 'leaderboards'),
      where('isPublic', '==', true),
      where('uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    for (const entryDoc of snap.docs) {
      docsMap.set(entryDoc.id, {
        ref: entryDoc.ref,
        data: entryDoc.data() as Record<string, unknown>,
      });
    }
  } catch {
    // Fallback to deterministic current buckets below if composite index is pending
  }

  const now = new Date();
  const dateKey = getDateKey(now);
  const weekKey = getWeekKey(now);
  const monthKey = getMonthKey(now);
  const modes: GameMode[] = ['classic', 'zen'];
  const periods: Array<{ type: LeaderboardPeriod; key: string }> = [
    { type: 'all', key: 'all' },
    { type: 'month', key: monthKey },
    { type: 'week', key: weekKey },
    { type: 'day', key: dateKey },
  ];

  const currentTargets = modes.flatMap((mode) =>
    periods.map((p) => {
      const bucketKey = buildBucketKey(mode, p.type, p.key);
      return doc(db, 'leaderboards', buildEntryId(uid, bucketKey));
    })
  );

  const missingTargets = currentTargets.filter((ref) => !docsMap.has(ref.id));
  if (missingTargets.length > 0) {
    try {
      const snaps = await Promise.all(missingTargets.map((ref) => getDoc(ref)));
      snaps.forEach((snap, idx) => {
        if (snap.exists()) {
          docsMap.set(snap.id, {
            ref: missingTargets[idx],
            data: snap.data() as Record<string, unknown>,
          });
        }
      });
    } catch {
      // Non-fatal
    }
  }

  const pendingUpdates: Array<{
    ref: ReturnType<typeof doc>;
    payload: Record<string, unknown>;
  }> = [];

  for (const { ref, data } of docsMap.values()) {
    if (data.uid !== uid) continue;
    const needsUpdate =
      data.displayName !== cleanName ||
      data.portraitId !== cleanPortrait ||
      data.frameId !== cleanFrame ||
      (cleanSkin !== undefined && data.skinId !== cleanSkin) ||
      (cleanPlayerId !== '' && data.playerId !== cleanPlayerId);

    if (!needsUpdate) continue;

    const payload: Record<string, unknown> = {
      displayName: cleanName,
      portraitId: cleanPortrait,
      frameId: cleanFrame,
      updatedAt: serverTimestamp(),
    };
    if (cleanSkin !== undefined) {
      payload.skinId = cleanSkin;
    }
    if (cleanPlayerId) {
      payload.playerId = cleanPlayerId;
    }
    pendingUpdates.push({ ref, payload });
  }

  for (let i = 0; i < pendingUpdates.length; i += 200) {
    const chunk = pendingUpdates.slice(i, i + 200);
    const batch = writeBatch(db);
    chunk.forEach(({ ref, payload }) => {
      batch.update(ref, payload);
    });
    await batch.commit();
  }
}

/**
 * Persist an equipped avatar picture frame to the player's public profile and refresh
 * all of their public leaderboard entries so High Scores show the new frame right away.
 */
export async function saveAvatarFrameCloud(
  uid: string,
  frameId: AvatarFrameId,
  identity: {
    displayName: string;
    playerId?: string;
    portraitId: PortraitId;
    skinId: DragonSkinId;
  }
): Promise<void> {
  const cleanFrame = resolveAvatarFrameId(frameId);
  const profileRef = doc(db, 'profiles', uid);
  try {
    const pSnap = await getDoc(profileRef);
    if (pSnap.exists() && pSnap.data().frameId !== cleanFrame) {
      await updateDoc(profileRef, {
        frameId: cleanFrame,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }

  try {
    await refreshPlayerLeaderboardsIdentityCloud(uid, {
      displayName: identity.displayName,
      playerId: identity.playerId,
      portraitId: identity.portraitId,
      frameId: cleanFrame,
      skinId: identity.skinId,
    });
  } catch {
    // Non-fatal: future runs will refresh leaderboard cosmetics automatically
  }
}

/**
 * Persist custom unique display name + portrait atomically in Firestore and refresh active
 * leaderboard entries. Throws NameTakenError if another player already owns the name.
 */
export async function savePlayerProfileCloud(
  uid: string,
  displayName: string,
  portraitId: PortraitId,
  frameId: AvatarFrameId,
  skinId: DragonSkinId,
  stats: { bestClassic: number; bestZen: number; bestTail: number }
): Promise<{ displayName: string; playerId: string }> {
  const err = validateDisplayName(displayName);
  if (err) {
    throw new Error(err);
  }
  const cleanName = displayName.trim().replace(/\s+/g, ' ');
  const newNameKey = normalizeNameKey(cleanName);
  const cleanPortrait = isValidPortraitId(portraitId) ? portraitId : DEFAULT_PORTRAIT_ID;
  const cleanFrame = resolveAvatarFrameId(frameId);
  const cleanSkin = isValidSkinId(skinId) ? skinId : 'vermilion';
  const cleanBestClassic = clampInt(stats.bestClassic, MAX_SCORE);
  const cleanBestZen = clampInt(stats.bestZen, MAX_SCORE);
  const cleanBestTail = clampInt(stats.bestTail, MAX_TAIL);

  const profileRef = doc(db, 'profiles', uid);
  const maxAttempts = 5;
  let finalPlayerId = '';

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidateId = generateCandidatePlayerId();
    try {
      finalPlayerId = await runTransaction(db, async (tx) => {
        const pSnap = await tx.get(profileRef);
        const existingProfile = pSnap.exists() ? (pSnap.data() as Record<string, unknown>) : null;

        const existingPlayerId = existingProfile?.playerId;
        const needsNewPlayerId = !isValidPlayerId(existingPlayerId);
        const targetPlayerId = needsNewPlayerId ? candidateId : existingPlayerId;
        const playerIdRef = doc(db, 'playerIds', targetPlayerId);

        if (needsNewPlayerId) {
          const idSnap = await tx.get(playerIdRef);
          if (idSnap.exists() && idSnap.data().uid !== uid) {
            throw new PlayerIdCollisionError();
          }
        }

        const newNameRef = doc(db, 'usernames', newNameKey);
        const newNameSnap = await tx.get(newNameRef);
        if (newNameSnap.exists() && newNameSnap.data().uid !== uid) {
          throw new NameTakenError();
        }

        const existingNameKey =
          typeof existingProfile?.nameKey === 'string' ? existingProfile.nameKey : '';
        let releaseOldRef: ReturnType<typeof doc> | null = null;
        if (existingNameKey && existingNameKey !== newNameKey) {
          const oldRef = doc(db, 'usernames', existingNameKey);
          const oldSnap = await tx.get(oldRef);
          if (oldSnap.exists() && oldSnap.data().uid === uid) {
            releaseOldRef = oldRef;
          }
        }

        const safeBestClassic = Math.max(
          cleanBestClassic,
          clampInt(Number(existingProfile?.bestClassic ?? 0), MAX_SCORE)
        );
        const safeBestZen = Math.max(
          cleanBestZen,
          clampInt(Number(existingProfile?.bestZen ?? 0), MAX_SCORE)
        );
        const safeBestTail = Math.max(
          cleanBestTail,
          clampInt(Number(existingProfile?.bestTail ?? 0), MAX_TAIL)
        );

        // ---- Writes (all reads completed above) ----
        if (!newNameSnap.exists()) {
          tx.set(newNameRef, {
            uid,
            nameKey: newNameKey,
            displayName: cleanName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(newNameRef, {
            displayName: cleanName,
            updatedAt: serverTimestamp(),
          });
        }

        if (needsNewPlayerId) {
          tx.set(playerIdRef, {
            uid,
            playerId: targetPlayerId,
            createdAt: serverTimestamp(),
          });
        }

        if (releaseOldRef) {
          tx.delete(releaseOldRef);
        }

        if (!existingProfile) {
          tx.set(profileRef, {
            uid,
            playerId: targetPlayerId,
            displayName: cleanName,
            nameKey: newNameKey,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            bestClassic: safeBestClassic,
            bestZen: safeBestZen,
            bestTail: safeBestTail,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(profileRef, {
            playerId: targetPlayerId,
            displayName: cleanName,
            nameKey: newNameKey,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            bestClassic: safeBestClassic,
            bestZen: safeBestZen,
            bestTail: safeBestTail,
            updatedAt: serverTimestamp(),
          });
        }

        return targetPlayerId;
      });
      break;
    } catch (error) {
      if (error instanceof NameTakenError) {
        throw error;
      }
      if (error instanceof PlayerIdCollisionError && attempt < maxAttempts - 1) {
        continue;
      }
      handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
    }
  }

  try {
    await refreshPlayerLeaderboardsIdentityCloud(uid, {
      displayName: cleanName,
      playerId: finalPlayerId,
      portraitId: cleanPortrait,
      frameId: cleanFrame,
      skinId: cleanSkin,
    });
  } catch {
    // Non-fatal: future runs will refresh leaderboard cosmetics automatically
  }

  return { displayName: cleanName, playerId: finalPlayerId };
}

/** Sync wallet balance, owned skins, and equipped coat to Firestore after a shop purchase or equip. */
export async function syncWalletAndSkinCloud(
  uid: string,
  payload: {
    orbBalance: number;
    totalOrbsEarned: number;
    ownedSkins: DragonSkinId[];
    selectedSkin: DragonSkinId;
    bestClassic: number;
    bestZen: number;
    bestTail: number;
    displayName: string;
    portraitId: PortraitId;
    frameId?: AvatarFrameId;
  }
): Promise<void> {
  const cleanOwned = sanitizeSkinList(payload.ownedSkins);
  const cleanSelected: DragonSkinId = cleanOwned.includes(payload.selectedSkin)
    ? payload.selectedSkin
    : 'vermilion';
  const cleanBestClassic = clampInt(payload.bestClassic, MAX_SCORE);
  const cleanBestZen = clampInt(payload.bestZen, MAX_SCORE);
  const cleanBestTail = Math.min(
    clampInt(payload.bestTail, MAX_TAIL),
    Math.floor(Math.max(cleanBestClassic, cleanBestZen) / 10)
  );

  const userRef = doc(db, 'users', uid);
  const cleanOrbBalance = clampInt(payload.orbBalance, MAX_ORBS);
  const cleanTotalEarned = clampInt(payload.totalOrbsEarned, MAX_ORBS);
  let userExists = false;
  let existingUser: Record<string, unknown> | null = null;
  try {
    const uSnap = await getDoc(userRef);
    userExists = uSnap.exists();
    existingUser = uSnap.exists() ? (uSnap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (!userExists) {
    const email = (auth.currentUser?.email ?? '').slice(0, 254);
    try {
      await setDoc(userRef, {
        uid,
        email,
        orbBalance: Math.min(cleanTotalEarned, cleanOrbBalance),
        totalOrbsEarned: cleanTotalEarned,
        ownedSkins: cleanOwned,
        selectedSkin: cleanSelected,
        bestClassic: cleanBestClassic,
        bestZen: cleanBestZen,
        bestTail: cleanBestTail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  } else {
    const safeTotalEarned = Math.max(cleanTotalEarned, clampInt(Number(existingUser?.totalOrbsEarned ?? 0), MAX_ORBS));
    const safeBestClassic = Math.max(cleanBestClassic, clampInt(Number(existingUser?.bestClassic ?? 0), MAX_SCORE));
    const safeBestZen = Math.max(cleanBestZen, clampInt(Number(existingUser?.bestZen ?? 0), MAX_SCORE));
    const safeBestTail = Math.min(
      Math.max(cleanBestTail, clampInt(Number(existingUser?.bestTail ?? 0), MAX_TAIL)),
      Math.floor(Math.max(safeBestClassic, safeBestZen) / 10)
    );
    const mergedOwned = sanitizeSkinList([...(Array.isArray(existingUser?.ownedSkins) ? existingUser.ownedSkins : []), ...cleanOwned]);
    const safeSelected: DragonSkinId = mergedOwned.includes(cleanSelected) ? cleanSelected : 'vermilion';
    try {
      await updateDoc(userRef, {
        orbBalance: Math.min(safeTotalEarned, cleanOrbBalance),
        totalOrbsEarned: safeTotalEarned,
        ownedSkins: mergedOwned,
        selectedSkin: safeSelected,
        bestClassic: safeBestClassic,
        bestZen: safeBestZen,
        bestTail: safeBestTail,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  const profileRef = doc(db, 'profiles', uid);
  let existingProfile: Record<string, unknown> | null = null;
  try {
    const pSnap = await getDoc(profileRef);
    existingProfile = pSnap.exists() ? (pSnap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
  }

  const hasValidIdentity =
    existingProfile !== null &&
    isValidPlayerId(existingProfile.playerId) &&
    typeof existingProfile.nameKey === 'string' &&
    typeof existingProfile.displayName === 'string' &&
    existingProfile.nameKey === normalizeNameKey(existingProfile.displayName);

  const cleanFrame = resolveAvatarFrameId(payload.frameId);
  if (!existingProfile || !hasValidIdentity) {
    await ensurePlayerProfileTransaction(uid, {
      displayName: sanitizeDisplayName(payload.displayName),
      portraitId: isValidPortraitId(payload.portraitId) ? payload.portraitId : DEFAULT_PORTRAIT_ID,
      frameId: cleanFrame,
      skinId: cleanSelected,
      bestClassic: cleanBestClassic,
      bestZen: cleanBestZen,
      bestTail: cleanBestTail,
    });
  } else {
    const safeBestClassic = Math.max(cleanBestClassic, clampInt(Number(existingProfile.bestClassic ?? 0), MAX_SCORE));
    const safeBestZen = Math.max(cleanBestZen, clampInt(Number(existingProfile.bestZen ?? 0), MAX_SCORE));
    const safeBestTail = Math.min(
      Math.max(cleanBestTail, clampInt(Number(existingProfile.bestTail ?? 0), MAX_TAIL)),
      Math.floor(Math.max(safeBestClassic, safeBestZen) / 10)
    );
    const nextFrame = payload.frameId
      ? cleanFrame
      : resolveAvatarFrameId(existingProfile.frameId, DEFAULT_AVATAR_FRAME_ID);
    try {
      await updateDoc(profileRef, {
        skinId: cleanSelected,
        frameId: nextFrame,
        bestClassic: safeBestClassic,
        bestZen: safeBestZen,
        bestTail: safeBestTail,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
    }
  }
}

/**
 * Submit a completed run to Firestore leaderboards for all-time, monthly, weekly, and today's date.
 * Uses Firestore transactions per bucket so concurrent devices/tabs never regress a higher record,
 * and derives period buckets from recordedAtMs so delayed offline syncs land in the right period.
 */
export async function submitRunScoreCloud(
  uid: string,
  snapshot: RunSnapshot,
  player: {
    displayName: string;
    playerId?: string;
    portraitId: PortraitId;
    frameId?: AvatarFrameId;
    skinId: DragonSkinId;
    orbBalance: number;
    totalOrbsEarned: number;
    ownedSkins: DragonSkinId[];
    bestClassic: number;
    bestZen: number;
    bestTail: number;
  },
  options?: {
    recordedAtMs?: number;
    skipWalletSync?: boolean;
  }
): Promise<boolean> {
  const cleanScore = clampInt(snapshot.score, MAX_SCORE);
  const cleanTail = Math.min(clampInt(snapshot.tailLength, MAX_TAIL), Math.floor(cleanScore / 10));
  const cleanName = sanitizeDisplayName(player.displayName);
  const cleanPlayerId = isValidPlayerId(player.playerId) ? player.playerId : '';
  const cleanPortrait = isValidPortraitId(player.portraitId)
    ? player.portraitId
    : DEFAULT_PORTRAIT_ID;
  const cleanFrame = resolveAvatarFrameId(player.frameId);
  const cleanSkin = isValidSkinId(player.skinId) ? player.skinId : 'vermilion';

  if (!options?.skipWalletSync) {
    // Sync updated orb balance & personal bests to private account + public profile
    await syncWalletAndSkinCloud(uid, {
      orbBalance: player.orbBalance,
      totalOrbsEarned: player.totalOrbsEarned,
      ownedSkins: player.ownedSkins,
      selectedSkin: cleanSkin,
      bestClassic: player.bestClassic,
      bestZen: player.bestZen,
      bestTail: player.bestTail,
      displayName: cleanName,
      portraitId: cleanPortrait,
      frameId: cleanFrame,
    });
  }

  if (cleanScore < 1) return false;

  const recordedAtMs =
    options?.recordedAtMs && Number.isFinite(options.recordedAtMs) && options.recordedAtMs > 0
      ? options.recordedAtMs
      : Date.now();
  const recordedDate = new Date(recordedAtMs);
  const buckets: Array<{ type: LeaderboardPeriod; key: string }> = [
    { type: 'all', key: 'all' },
    { type: 'month', key: getMonthKey(recordedDate) },
    { type: 'week', key: getWeekKey(recordedDate) },
    { type: 'day', key: getDateKey(recordedDate) },
  ];

  let anyRecordSet = false;

  for (const bucket of buckets) {
    const bucketKey = buildBucketKey(snapshot.mode, bucket.type, bucket.key);
    const entryId = buildEntryId(uid, bucketKey);
    const entryRef = doc(db, 'leaderboards', entryId);

    try {
      const updated = await runTransaction(db, async (tx) => {
        const snap = await tx.get(entryRef);
        if (!snap.exists()) {
          const entryPayload: Record<string, unknown> = {
            uid,
            bucketKey,
            mode: snapshot.mode,
            periodType: bucket.type,
            periodKey: bucket.key,
            score: cleanScore,
            tailLength: cleanTail,
            displayName: cleanName,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleanPlayerId) {
            entryPayload.playerId = cleanPlayerId;
          }
          tx.set(entryRef, entryPayload);
          return true;
        }

        const existingData = snap.data() as Record<string, unknown>;
        const prevScore = clampInt(Number(existingData.score ?? 0), MAX_SCORE);
        const prevTail = clampInt(Number(existingData.tailLength ?? 0), MAX_TAIL);
        const bestBucketTail = Math.max(prevTail, cleanTail);

        if (cleanScore > prevScore) {
          const updatePayload: Record<string, unknown> = {
            score: cleanScore,
            tailLength: bestBucketTail,
            displayName: cleanName,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            updatedAt: serverTimestamp(),
          };
          if (cleanPlayerId) {
            updatePayload.playerId = cleanPlayerId;
          }
          tx.update(entryRef, updatePayload);
          return true;
        }

        if (cleanTail > prevTail) {
          const tailUpdatePayload: Record<string, unknown> = {
            tailLength: cleanTail,
            displayName: cleanName,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            updatedAt: serverTimestamp(),
          };
          if (cleanPlayerId) {
            tailUpdatePayload.playerId = cleanPlayerId;
          }
          tx.update(entryRef, tailUpdatePayload);
          return true;
        }

        if (
          existingData.displayName !== cleanName ||
          existingData.portraitId !== cleanPortrait ||
          existingData.frameId !== cleanFrame ||
          existingData.skinId !== cleanSkin ||
          (cleanPlayerId !== '' && existingData.playerId !== cleanPlayerId)
        ) {
          const identityPayload: Record<string, unknown> = {
            displayName: cleanName,
            portraitId: cleanPortrait,
            frameId: cleanFrame,
            skinId: cleanSkin,
            updatedAt: serverTimestamp(),
          };
          if (cleanPlayerId) {
            identityPayload.playerId = cleanPlayerId;
          }
          tx.update(entryRef, identityPayload);
        }

        return false;
      });
      if (updated) {
        anyRecordSet = true;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leaderboards/${entryId}`);
    }
  }

  return anyRecordSet;
}

/**
 * Safely raise an existing leaderboard bucket's tailLength when a player achieved a
 * new longest tail offline without beating their all-time Light score.
 */
export async function submitTailRecordCloud(
  uid: string,
  mode: GameMode,
  tailLength: number,
  player: {
    displayName: string;
    playerId?: string;
    portraitId: PortraitId;
    frameId?: AvatarFrameId;
    skinId: DragonSkinId;
  },
  recordedAtMs?: number
): Promise<boolean> {
  const cleanTail = clampInt(tailLength, MAX_TAIL);
  if (cleanTail < 1) return false;

  const cleanName = sanitizeDisplayName(player.displayName);
  const cleanPlayerId = isValidPlayerId(player.playerId) ? player.playerId : '';
  const cleanPortrait = isValidPortraitId(player.portraitId)
    ? player.portraitId
    : DEFAULT_PORTRAIT_ID;
  const cleanFrame = resolveAvatarFrameId(player.frameId);
  const cleanSkin = isValidSkinId(player.skinId) ? player.skinId : 'vermilion';

  const recordedDate = new Date(
    recordedAtMs && Number.isFinite(recordedAtMs) && recordedAtMs > 0 ? recordedAtMs : Date.now()
  );
  const buckets: Array<{ type: LeaderboardPeriod; key: string }> = [
    { type: 'all', key: 'all' },
    { type: 'month', key: getMonthKey(recordedDate) },
    { type: 'week', key: getWeekKey(recordedDate) },
    { type: 'day', key: getDateKey(recordedDate) },
  ];

  let anyUpdated = false;
  for (const bucket of buckets) {
    const bucketKey = buildBucketKey(mode, bucket.type, bucket.key);
    const entryId = buildEntryId(uid, bucketKey);
    const entryRef = doc(db, 'leaderboards', entryId);

    try {
      const updated = await runTransaction(db, async (tx) => {
        const snap = await tx.get(entryRef);
        if (!snap.exists()) return false;
        const existingData = snap.data() as Record<string, unknown>;
        const prevScore = clampInt(Number(existingData.score ?? 0), MAX_SCORE);
        const prevTail = clampInt(Number(existingData.tailLength ?? 0), MAX_TAIL);
        const safeTail = Math.min(cleanTail, Math.floor(prevScore / 10));
        if (safeTail <= prevTail) return false;

        const payload: Record<string, unknown> = {
          tailLength: safeTail,
          displayName: cleanName,
          portraitId: cleanPortrait,
          frameId: cleanFrame,
          skinId: cleanSkin,
          updatedAt: serverTimestamp(),
        };
        if (cleanPlayerId) {
          payload.playerId = cleanPlayerId;
        }
        tx.update(entryRef, payload);
        return true;
      });
      if (updated) anyUpdated = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leaderboards/${entryId}`);
    }
  }

  return anyUpdated;
}

/** Query top online players for any mode, period (all/month/week/day), periodKey, and ranking metric (score or tail). */
export async function fetchLeaderboard(
  mode: GameMode,
  period: LeaderboardPeriod,
  periodKey: string,
  maxRows = 25,
  metric: LeaderboardMetric = 'score'
): Promise<LeaderboardRow[]> {
  const bucketKey = buildBucketKey(mode, period, periodKey);
  const path = 'leaderboards';
  const orderField = metric === 'tail' ? 'tailLength' : 'score';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    where('bucketKey', '==', bucketKey),
    orderBy(orderField, 'desc'),
    limit(Math.min(50, Math.max(1, maxRows)))
  );

  const mapRow = (d: { id: string; data: () => Record<string, unknown> }): LeaderboardRow => {
    const data = d.data();
    const rawSkin = typeof data.skinId === 'string' ? data.skinId : 'vermilion';
    const rawPortrait = typeof data.portraitId === 'string' ? data.portraitId : DEFAULT_PORTRAIT_ID;
    return {
      entryId: d.id,
      uid: String(data.uid ?? ''),
      playerId: isValidPlayerId(data.playerId) ? data.playerId : '',
      displayName: String(data.displayName ?? 'Sky Drifter'),
      portraitId: isValidPortraitId(rawPortrait) ? rawPortrait : DEFAULT_PORTRAIT_ID,
      frameId: resolveAvatarFrameId(data.frameId),
      skinId: isValidSkinId(rawSkin) ? rawSkin : 'vermilion',
      score: clampInt(Number(data.score ?? 0), MAX_SCORE),
      tailLength: clampInt(Number(data.tailLength ?? 0), MAX_TAIL),
      mode: data.mode === 'zen' ? 'zen' : 'classic',
      periodType: period,
      periodKey,
    };
  };

  try {
    const snap = await getDocs(q);
    const rows = snap.docs.map(mapRow);
    return metric === 'tail' ? rows.filter((r) => r.tailLength > 0) : rows;
  } catch (error) {
    // Graceful fallback if composite index on (isPublic, bucketKey, score/tailLength) isn't created yet
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('isPublic', '==', true),
          where('bucketKey', '==', bucketKey),
          limit(50)
        );
        const snap = await getDocs(fallbackQ);
        const rows: LeaderboardRow[] = snap.docs.map(mapRow);
        if (metric === 'tail') {
          rows.sort((a, b) => b.tailLength - a.tailLength || b.score - a.score);
          return rows.filter((r) => r.tailLength > 0).slice(0, maxRows);
        }
        rows.sort((a, b) => b.score - a.score || b.tailLength - a.tailLength);
        return rows.slice(0, maxRows);
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function getSkinShopCount(): number {
  return DRAGON_SKINS.length;
}
