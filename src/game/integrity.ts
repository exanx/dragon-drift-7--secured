import { COMBO_LENGTH, RunSnapshot, SimState, STARS_PER_TAIL_SEGMENT } from './types';

/** Authoritative ceilings enforced identically across client, storage, sync, and Firestore rules. */
export const MAX_AUTHORITATIVE_SCORE = 50_000;
export const MAX_AUTHORITATIVE_TAIL = 400;
export const MAX_AUTHORITATIVE_ORBS = 100_000_000;

const ENVELOPE_VERSION = 1;
const ENVELOPE_MARKER = '__ddv';
const MIGRATION_KEY = 'dd-sec-migrated';
const INSTALL_SALT_KEY = 'dd-inst-salt';
const DEFAULT_APP_SALT = 'dd:v1:celestial-lacquer:9f3a7c2e41b8d605';

// Lightweight internal key material assembled from split segments (zero runtime crypto cost).
const K_PARTS = ['7e2c9a', '4f1b8d', 'c3e602', 'a581f4'] as const;
const APP_KEY = `${K_PARTS[2]}-${K_PARTS[0]}-${K_PARTS[3]}-${K_PARTS[1]}`;

export function clampAuthoritativeScore(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(MAX_AUTHORITATIVE_SCORE, n);
}

export function clampAuthoritativeTail(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(MAX_AUTHORITATIVE_TAIL, n);
}

export function clampAuthoritativeOrbs(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(MAX_AUTHORITATIVE_ORBS, n);
}

export function isTailConsistentWithScore(tailLength: number, score: number): boolean {
  if (!Number.isFinite(tailLength) || !Number.isFinite(score)) return false;
  if (tailLength < 0 || score < 0) return false;
  if (tailLength > MAX_AUTHORITATIVE_TAIL || score > MAX_AUTHORITATIVE_SCORE) return false;
  return Math.floor(tailLength) * STARS_PER_TAIL_SEGMENT <= Math.floor(score);
}

/** Recursively freezes static catalogs and configuration objects against runtime console edits. */
export function deepFreeze<T>(value: T): Readonly<T> {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

export interface RunIntegrityResult {
  valid: boolean;
  reason?: string;
}

function isSafeNonNegInt(v: number): boolean {
  return Number.isFinite(v) && Number.isInteger(v) && v >= 0;
}

/**
 * O(1) cold-boundary verification run only at checkpoints or end-of-run.
 * Validates mathematical invariants derived directly from Dragon Drift's real rules
 * with generous headroom so legitimate buffed runs are never rejected.
 */
export function validateRunIntegrity(
  state: SimState,
  snapshot?: RunSnapshot
): RunIntegrityResult {
  const score = state.score;
  const tailLength = Math.max(state.tailSegments.length, state.peakTail);
  const tick = state.tick;
  const totalStars = state.totalStars;
  const lanterns = state.lanternsCollected;
  const pearls = state.pearlsCollected;
  const combos = state.comboCount;
  const tasks = state.tasksCompleted;
  const bonusOrbs = state.bonusOrbsEarned;

  const ringsPassed = state.ringsPassed;
  const goldenGatesPassed = state.goldenGatesPassed;
  const cometsCaught = state.cometsCaught;
  const grazes = state.grazes;
  const tailBursts = state.tailBursts;
  const ascentCount = state.ascentCount;
  const wavesCleared = state.wavesCleared;

  const incidentCount = state.incidentCount ?? 0;
  const incidentBonusScore = state.incidentBonusScore ?? 0;
  const incidentBonusOrbs = state.incidentBonusOrbs ?? 0;

  if (
    !isSafeNonNegInt(score) ||
    !isSafeNonNegInt(tailLength) ||
    !isSafeNonNegInt(tick) ||
    !isSafeNonNegInt(totalStars) ||
    !isSafeNonNegInt(lanterns) ||
    !isSafeNonNegInt(pearls) ||
    !isSafeNonNegInt(combos) ||
    !isSafeNonNegInt(tasks) ||
    !isSafeNonNegInt(bonusOrbs) ||
    !isSafeNonNegInt(ringsPassed) ||
    !isSafeNonNegInt(goldenGatesPassed) ||
    !isSafeNonNegInt(cometsCaught) ||
    !isSafeNonNegInt(grazes) ||
    !isSafeNonNegInt(tailBursts) ||
    !isSafeNonNegInt(ascentCount) ||
    !isSafeNonNegInt(wavesCleared) ||
    !isSafeNonNegInt(incidentCount) ||
    !isSafeNonNegInt(incidentBonusScore) ||
    !isSafeNonNegInt(incidentBonusOrbs)
  ) {
    return { valid: false, reason: 'invalid_numeric_field' };
  }

  if (score > MAX_AUTHORITATIVE_SCORE) {
    return { valid: false, reason: 'score_exceeds_cap' };
  }
  if (tailLength > MAX_AUTHORITATIVE_TAIL) {
    return { valid: false, reason: 'tail_exceeds_cap' };
  }

  // Exact rules invariants: every 5 matching orbs grant >= 5 orb pts + 5 Harmony pts (>= 10 Light) and grow 1 tail segment.
  if (tailLength * COMBO_LENGTH > totalStars) {
    return { valid: false, reason: 'tail_exceeds_orbs' };
  }
  if (tailLength * STARS_PER_TAIL_SEGMENT > score) {
    return { valid: false, reason: 'tail_exceeds_score' };
  }
  if (totalStars > score) {
    return { valid: false, reason: 'orbs_exceed_score' };
  }

  // Event-rate bounds (~2x generous headroom above fastest possible spawns at max difficulty).
  const maxPlausibleStars = Math.floor(tick / 20) + 12 + incidentBonusOrbs;
  if (totalStars > maxPlausibleStars) {
    return { valid: false, reason: 'orb_rate_exceeded' };
  }

  const maxPlausibleIncidents = Math.floor(tick / 3600) + 1;
  const maxPlausibleLanterns = Math.floor(tick / 400) + 3 + maxPlausibleIncidents * 3;
  if (lanterns > maxPlausibleLanterns) {
    return { valid: false, reason: 'lantern_rate_exceeded' };
  }

  const maxPlausiblePearls = Math.floor(tick / 400) + 3 + maxPlausibleIncidents;
  if (pearls > maxPlausiblePearls) {
    return { valid: false, reason: 'pearl_rate_exceeded' };
  }

  if (combos > Math.floor(totalStars / 3)) {
    return { valid: false, reason: 'combo_exceeds_orbs' };
  }

  const maxPlausibleTasks = Math.floor(totalStars / 50) + 1;
  if (tasks > maxPlausibleTasks) {
    return { valid: false, reason: 'task_rate_exceeded' };
  }

  const maxPlausibleRings = Math.floor(tick / 260) + 3 + maxPlausibleIncidents * 3;
  if (ringsPassed > maxPlausibleRings || goldenGatesPassed > ringsPassed) {
    return { valid: false, reason: 'ring_rate_exceeded' };
  }

  const maxPlausibleComets = Math.floor(tick / 650) + 2 + maxPlausibleIncidents * 2;
  if (cometsCaught > maxPlausibleComets) {
    return { valid: false, reason: 'comet_rate_exceeded' };
  }

  const maxPlausibleGrazes = state.mode === 'classic' ? Math.floor(tick / 50) + 4 : 0;
  if (grazes > maxPlausibleGrazes) {
    return { valid: false, reason: 'graze_rate_exceeded' };
  }

  const maxPlausibleBursts = Math.floor(tick / 360) + 2;
  if (tailBursts > maxPlausibleBursts) {
    return { valid: false, reason: 'burst_rate_exceeded' };
  }

  const maxPlausibleWaves = Math.floor(tick / 720) + 1;
  if (wavesCleared > maxPlausibleWaves) {
    return { valid: false, reason: 'wave_rate_exceeded' };
  }

  const maxBonusOrbs = tasks * 15 + goldenGatesPassed * 2 + cometsCaught * 3;
  if (bonusOrbs > maxBonusOrbs) {
    return { valid: false, reason: 'bonus_orbs_exceed_tasks' };
  }

  // Upper bound using max simultaneous orbValueMul (2x), active 100-point wave (2x), scoreMul (1.25x), and Celestial Ascent (2x)
  const ascentMul = ascentCount > 0 ? 2 : 1;
  const maxOrbMul = wavesCleared > 0 || state.wavePhase === 'active' ? 4 : 2;
  const maxRawPoints =
    totalStars * maxOrbMul +
    combos * 5 +
    lanterns * 3 +
    pearls * 5 +
    tasks * 10 +
    (ringsPassed - goldenGatesPassed) * 4 +
    goldenGatesPassed * 8 +
    cometsCaught * 4 +
    grazes * 3 +
    tailBursts * 8 +
    wavesCleared * 20 +
    Math.min(incidentBonusScore, maxPlausibleIncidents * 40);
  const maxScoreFromEvents = Math.ceil(maxRawPoints * 1.25 * ascentMul) + 25;
  if (score > maxScoreFromEvents) {
    return { valid: false, reason: 'score_exceeds_event_bound' };
  }

  if (snapshot) {
    if (
      snapshot.score !== score ||
      snapshot.tailLength > MAX_AUTHORITATIVE_TAIL ||
      snapshot.score > MAX_AUTHORITATIVE_SCORE
    ) {
      return { valid: false, reason: 'snapshot_mismatch' };
    }
    const maxOrbsEarned = totalStars + lanterns * 2 + combos * 3 + bonusOrbs;
    if (
      !isSafeNonNegInt(snapshot.orbsEarned) ||
      snapshot.orbsEarned > maxOrbsEarned
    ) {
      return { valid: false, reason: 'snapshot_orbs_exceed_bound' };
    }
  }

  return { valid: true };
}

// ---- Tamper-Evident Synchronous Local Storage Envelopes ----

interface SignedEnvelope {
  __ddv: number;
  d: string;
  s: string;
}

function getLocalStorageSafe(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function rotl32(x: number, r: number): number {
  return ((x << r) | (x >>> (32 - r))) >>> 0;
}

/** Fast synchronous dual-lane keyed digest producing 16 hex chars (64 bits). */
function computeEnvelopeSig(key: string, payload: string, salt: string): string {
  const input = `${ENVELOPE_VERSION}|${salt}|${APP_KEY}|${key}|${payload}`;
  let h1 = 0x811c9dc5 ^ salt.length;
  let h2 = 0x9e3779b9 ^ key.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h1 = rotl32(h1, 5);
    h2 ^= ch + Math.imul(i + 1, 0x85ebca6b);
    h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
    h2 = rotl32(h2, 11);
  }
  // Final avalanche mix across both lanes (force unsigned 32-bit integers)
  h1 = (h1 ^ (h2 >>> 13)) >>> 0;
  h1 = Math.imul(h1, 0x85ebca6b) >>> 0;
  h2 = (h2 ^ (h1 >>> 16)) >>> 0;
  h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
  h1 = (h1 ^ (h2 >>> 15)) >>> 0;
  h2 = (h2 ^ (h1 >>> 11)) >>> 0;
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function getOrCreateInstallSalt(storage: Storage, createIfMissing: boolean): string {
  try {
    const existing = storage.getItem(INSTALL_SALT_KEY);
    if (existing && /^[a-f0-9]{16,64}$/.test(existing)) {
      return existing;
    }
    if (!createIfMissing) return DEFAULT_APP_SALT;
    const salt = generateSalt();
    storage.setItem(INSTALL_SALT_KEY, salt);
    return salt;
  } catch {
    return DEFAULT_APP_SALT;
  }
}

function parseEnvelope(raw: string): SignedEnvelope | null {
  if (raw.length < 18 || raw[0] !== '{') return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed[ENVELOPE_MARKER] === ENVELOPE_VERSION &&
      typeof parsed.d === 'string' &&
      typeof parsed.s === 'string' &&
      /^[a-f0-9]{16}$/.test(parsed.s)
    ) {
      return {
        __ddv: ENVELOPE_VERSION,
        d: parsed.d,
        s: parsed.s,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isMigrationSealed(storage: Storage): boolean {
  const raw = storage.getItem(MIGRATION_KEY);
  if (!raw) return false;
  const env = parseEnvelope(raw);
  if (!env) {
    // Migration sentinel was tampered with — treat storage as post-migration (strict mode).
    return true;
  }
  const salt = getOrCreateInstallSalt(storage, false);
  const expected = computeEnvelopeSig(MIGRATION_KEY, env.d, salt);
  return constantTimeEq(env.s, expected) && env.d === '1';
}

function sealMigrationSentinel(storage: Storage): void {
  try {
    const salt = getOrCreateInstallSalt(storage, true);
    const payload = '1';
    const sig = computeEnvelopeSig(MIGRATION_KEY, payload, salt);
    const env: SignedEnvelope = { __ddv: ENVELOPE_VERSION, d: payload, s: sig };
    storage.setItem(MIGRATION_KEY, JSON.stringify(env));
  } catch {
    // Ignore storage quota or privacy errors
  }
}

export function isStorageSealed(): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    return isMigrationSealed(storage);
  } catch {
    return true;
  }
}

export function sealStorageMigration(): void {
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    if (!isMigrationSealed(storage)) {
      sealMigrationSentinel(storage);
    }
  } catch {
    // Ignore storage errors
  }
}

export function writeProtectedStorage(key: string, payload: string): void {
  const storage = getLocalStorageSafe();
  if (!storage) return;
  try {
    const salt = getOrCreateInstallSalt(storage, true);
    const sig = computeEnvelopeSig(key, payload, salt);
    const env: SignedEnvelope = { __ddv: ENVELOPE_VERSION, d: payload, s: sig };
    storage.setItem(key, JSON.stringify(env));
  } catch {
    // Ignore storage quota or privacy errors
  }
}

export interface ProtectedReadResult {
  value: string | null;
  tampered: boolean;
  migratedLegacy: boolean;
}

/**
 * Reads a protected localStorage value bound to its key and per-install salt.
 * - Valid signed envelope -> returns unwrapped payload.
 * - Tampered envelope or post-migration unsigned overwrite -> returns null with tampered=true.
 * - Pre-migration unsigned legacy value -> returns raw value with migratedLegacy=true so caller can re-sign it.
 */
export function readProtectedStorage(key: string): ProtectedReadResult {
  const storage = getLocalStorageSafe();
  if (!storage) return { value: null, tampered: false, migratedLegacy: false };

  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { value: null, tampered: false, migratedLegacy: false };
  }
  if (raw === null) return { value: null, tampered: false, migratedLegacy: false };

  const env = parseEnvelope(raw);
  if (env) {
    const salt = getOrCreateInstallSalt(storage, false);
    const expected = computeEnvelopeSig(key, env.d, salt);
    if (constantTimeEq(env.s, expected)) {
      return { value: env.d, tampered: false, migratedLegacy: false };
    }
    return { value: null, tampered: true, migratedLegacy: false };
  }

  // Raw non-envelope string: only allow once before migration sentinel is sealed.
  const sealed = isMigrationSealed(storage);
  if (sealed) {
    return { value: null, tampered: true, migratedLegacy: false };
  }

  return { value: raw, tampered: false, migratedLegacy: true };
}
