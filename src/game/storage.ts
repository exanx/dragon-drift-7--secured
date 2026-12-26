import { AdPacingState, createDefaultAdPacing, normalizeAdPacing } from './adPolicy';
import {
  CosmeticsSaveData,
  createDefaultCosmeticsData,
  normalizeCosmeticsData,
} from './cosmetics';
import {
  clampAuthoritativeOrbs,
  clampAuthoritativeScore,
  clampAuthoritativeTail,
  readProtectedStorage,
  sealStorageMigration,
  writeProtectedStorage,
} from './integrity';
import { loadPendingBestSyncs } from './pendingSync';
import { DEFAULT_PORTRAIT_ID, isValidPortraitId, PortraitId } from './portraits';
import { DRAGON_SKINS, DragonSkinId, GameMode, PersistentStats } from './types';

const STORAGE_KEYS = {
  legacyBest: 'dd-best',
  bestClassic: 'dd-best-classic',
  bestZen: 'dd-best-zen',
  bestTail: 'dd-best-tail',
  totalStars: 'dd-total-stars',
  orbBalance: 'dd-orb-balance',
  ownedSkins: 'dd-owned-skins',
  profileName: 'dd-profile-name',
  portraitId: 'dd-portrait-id',
  playerId: 'dd-player-id',
  muted: 'dd-mute',
  mode: 'dd-mode',
  skin: 'dd-skin',
  adPacing: 'dd-ad-pacing',
  cosmetics: 'dd-cosmetics',
  howToPlaySeen: 'dd-how-to-play-seen',
  storySeen: 'dd-story-seen',
} as const;

export {
  clearPendingBestSync,
  countEligiblePendingSyncs,
  isPendingEntryEligibleForUid,
  isPendingEntryReadyForRetry,
  loadPendingBestSyncs,
  markPendingSyncAttempt,
  purgePendingSyncsForUid,
  savePendingBestSync,
  type ClearPendingBestSpec,
  type PendingBestSync,
  type PendingBestSyncMap,
  type SavePendingBestInput,
} from './pendingSync';

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy errors
  }
}

function readProtectedClampedInt(
  key: string,
  clampFn: (v: unknown) => number
): { value: number; present: boolean; tampered: boolean; migratedLegacy: boolean } {
  const res = readProtectedStorage(key);
  if (res.tampered) {
    writeProtectedStorage(key, '0');
    return { value: 0, present: true, tampered: true, migratedLegacy: false };
  }
  if (res.value === null) {
    return { value: 0, present: false, tampered: false, migratedLegacy: false };
  }
  const clean = clampFn(res.value);
  if (res.migratedLegacy || String(clean) !== res.value) {
    writeProtectedStorage(key, String(clean));
  }
  return {
    value: clean,
    present: true,
    tampered: false,
    migratedLegacy: res.migratedLegacy,
  };
}

export function isValidSkinId(value: string | null | undefined): value is DragonSkinId {
  return DRAGON_SKINS.some((s) => s.id === value);
}

function parseOwnedSkins(raw: string | null, unlockRef: number): DragonSkinId[] {
  const set = new Set<DragonSkinId>(['vermilion']);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && isValidSkinId(item)) {
            set.add(item);
          }
        }
      }
    } catch {
      // Ignore malformed cache
    }
  }
  // Preserve legacy skins if an existing player already had them unlocked by high score
  for (const skin of DRAGON_SKINS) {
    if (skin.shopPrice === 0 || (raw === null && unlockRef >= skin.unlockLight)) {
      set.add(skin.id);
    }
  }
  return Array.from(set);
}

export function loadPersistentStats(): PersistentStats {
  const legacyBestRes = readProtectedClampedInt(STORAGE_KEYS.legacyBest, clampAuthoritativeScore);
  const storedClassicRes = readProtectedClampedInt(STORAGE_KEYS.bestClassic, clampAuthoritativeScore);
  const bestClassic = Math.max(legacyBestRes.value, storedClassicRes.value);

  if (legacyBestRes.value > storedClassicRes.value) {
    writeProtectedStorage(STORAGE_KEYS.bestClassic, String(bestClassic));
  }

  const bestZenRes = readProtectedClampedInt(STORAGE_KEYS.bestZen, clampAuthoritativeScore);
  const bestZen = bestZenRes.value;

  const bestTailRes = readProtectedClampedInt(STORAGE_KEYS.bestTail, clampAuthoritativeTail);
  // Enforce the exact Dragon Drift rule invariant: 10 orbs (>= 10 Light) per tail segment.
  const highestLight = Math.max(bestClassic, bestZen);
  const bestTail = bestTailRes.value * 10 <= highestLight ? bestTailRes.value : 0;
  if (bestTail !== bestTailRes.value) {
    writeProtectedStorage(STORAGE_KEYS.bestTail, String(bestTail));
  }

  const totalStarsRes = readProtectedClampedInt(STORAGE_KEYS.totalStars, clampAuthoritativeOrbs);
  const totalStars = totalStarsRes.value;

  const balanceRes = readProtectedClampedInt(STORAGE_KEYS.orbBalance, clampAuthoritativeOrbs);
  let orbBalance = balanceRes.present && !balanceRes.tampered ? balanceRes.value : totalStars;
  if (balanceRes.tampered) {
    orbBalance = 0;
  } else if (orbBalance > totalStars) {
    // Wallet balance can never exceed lifetime earned orbs.
    orbBalance = totalStars;
    writeProtectedStorage(STORAGE_KEYS.orbBalance, String(orbBalance));
  } else if (!balanceRes.present && totalStars > 0) {
    writeProtectedStorage(STORAGE_KEYS.orbBalance, String(orbBalance));
  }

  const rawOwnedRes = readProtectedStorage(STORAGE_KEYS.ownedSkins);
  const ownedSkins = rawOwnedRes.tampered
    ? parseOwnedSkins(null, 0)
    : parseOwnedSkins(rawOwnedRes.value, highestLight);
  if (rawOwnedRes.tampered || rawOwnedRes.value === null || rawOwnedRes.migratedLegacy) {
    writeProtectedStorage(STORAGE_KEYS.ownedSkins, JSON.stringify(ownedSkins));
  }

  // Migrate cosmetics & pending sync queue before sealing the migration sentinel.
  loadCosmeticsData();
  loadPendingBestSyncs();
  sealStorageMigration();

  const muted = readStorage(STORAGE_KEYS.muted) === '1';
  const rawMode = readStorage(STORAGE_KEYS.mode);
  const mode: GameMode = rawMode === 'zen' ? 'zen' : 'classic';
  const rawSkin = readStorage(STORAGE_KEYS.skin);
  let skin: DragonSkinId = isValidSkinId(rawSkin) ? rawSkin : 'vermilion';

  if (!ownedSkins.includes(skin)) {
    skin = 'vermilion';
  }

  return {
    bestClassic,
    bestZen,
    bestTail,
    totalStars,
    orbBalance,
    ownedSkins,
    muted,
    mode,
    skin,
  };
}

export function saveBestScore(mode: GameMode, score: number): void {
  const clean = clampAuthoritativeScore(score);
  if (mode === 'classic') {
    writeProtectedStorage(STORAGE_KEYS.bestClassic, String(clean));
    writeProtectedStorage(STORAGE_KEYS.legacyBest, String(clean));
  } else {
    writeProtectedStorage(STORAGE_KEYS.bestZen, String(clean));
  }
}

export function saveBestTail(tail: number): void {
  writeProtectedStorage(STORAGE_KEYS.bestTail, String(clampAuthoritativeTail(tail)));
}

export function saveTotalStars(total: number): void {
  writeProtectedStorage(STORAGE_KEYS.totalStars, String(clampAuthoritativeOrbs(total)));
}

export function saveOrbBalance(balance: number): void {
  writeProtectedStorage(STORAGE_KEYS.orbBalance, String(clampAuthoritativeOrbs(balance)));
}

export function saveOwnedSkins(skins: readonly DragonSkinId[]): void {
  const unique = Array.from(new Set<DragonSkinId>(['vermilion', ...skins.filter((s) => isValidSkinId(s))]));
  writeProtectedStorage(STORAGE_KEYS.ownedSkins, JSON.stringify(unique));
}

export function saveMuted(muted: boolean): void {
  writeStorage(STORAGE_KEYS.muted, muted ? '1' : '0');
}

export function saveMode(mode: GameMode): void {
  writeStorage(STORAGE_KEYS.mode, mode);
}

export function saveSkin(skin: DragonSkinId): void {
  writeStorage(STORAGE_KEYS.skin, isValidSkinId(skin) ? skin : 'vermilion');
}

export function loadLocalProfile(): {
  displayName: string;
  portraitId: PortraitId;
  playerId: string;
} {
  const rawName = (readStorage(STORAGE_KEYS.profileName) ?? '').trim();
  const rawPortrait = readStorage(STORAGE_KEYS.portraitId);
  const rawPlayerId = (readStorage(STORAGE_KEYS.playerId) ?? '').trim();
  return {
    displayName: rawName,
    portraitId: isValidPortraitId(rawPortrait) ? rawPortrait : DEFAULT_PORTRAIT_ID,
    playerId: rawPlayerId,
  };
}

export function saveLocalProfile(
  displayName: string,
  portraitId: PortraitId,
  playerId?: string
): void {
  writeStorage(STORAGE_KEYS.profileName, displayName.trim());
  writeStorage(STORAGE_KEYS.portraitId, portraitId);
  if (typeof playerId === 'string') {
    writeStorage(STORAGE_KEYS.playerId, playerId.trim());
  }
}

export function loadAdPacing(): AdPacingState {
  const raw = readStorage(STORAGE_KEYS.adPacing);
  if (!raw) return createDefaultAdPacing();
  try {
    return normalizeAdPacing(JSON.parse(raw) as Partial<AdPacingState>);
  } catch {
    return createDefaultAdPacing();
  }
}

export function saveAdPacing(pacing: AdPacingState): void {
  writeStorage(STORAGE_KEYS.adPacing, JSON.stringify(normalizeAdPacing(pacing)));
}

export function loadCosmeticsData(): CosmeticsSaveData {
  const res = readProtectedStorage(STORAGE_KEYS.cosmetics);
  if (res.tampered) {
    const defaults = createDefaultCosmeticsData();
    writeProtectedStorage(STORAGE_KEYS.cosmetics, JSON.stringify(defaults));
    return defaults;
  }
  if (!res.value) return createDefaultCosmeticsData();
  try {
    const normalized = normalizeCosmeticsData(JSON.parse(res.value) as Partial<CosmeticsSaveData>);
    if (res.migratedLegacy) {
      writeProtectedStorage(STORAGE_KEYS.cosmetics, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    const defaults = createDefaultCosmeticsData();
    writeProtectedStorage(STORAGE_KEYS.cosmetics, JSON.stringify(defaults));
    return defaults;
  }
}

export function saveCosmeticsData(data: CosmeticsSaveData): void {
  writeProtectedStorage(STORAGE_KEYS.cosmetics, JSON.stringify(normalizeCosmeticsData(data)));
}

export function loadHasSeenGuide(): boolean {
  return readStorage(STORAGE_KEYS.howToPlaySeen) === '1';
}

export function saveHasSeenGuide(seen = true): void {
  writeStorage(STORAGE_KEYS.howToPlaySeen, seen ? '1' : '0');
}

export function loadHasSeenStory(): boolean {
  return readStorage(STORAGE_KEYS.storySeen) === '1';
}

export function saveHasSeenStory(seen = true): void {
  writeStorage(STORAGE_KEYS.storySeen, seen ? '1' : '0');
}
