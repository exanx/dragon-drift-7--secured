import {
  MAX_AUTHORITATIVE_SCORE,
  MAX_AUTHORITATIVE_TAIL,
  readProtectedStorage,
  writeProtectedStorage,
} from './integrity';
import { GameMode } from './types';

const PENDING_BEST_SYNC_KEY = 'dd-pending-best-sync';
const MAX_SCORE = MAX_AUTHORITATIVE_SCORE;
const MAX_TAIL = MAX_AUTHORITATIVE_TAIL;
const BASE_RETRY_DELAY_MS = 10_000;
const MAX_RETRY_DELAY_MS = 5 * 60_000;

export interface PendingBestSync {
  mode: GameMode;
  score: number;
  tailLength: number;
  /** Earliest valid timestamp when the pending score record was earned. */
  scoreRecordedAt: number;
  /** Earliest valid timestamp when the pending tail record was earned. */
  tailRecordedAt: number;
  /** Last write timestamp (kept for compatibility with legacy entries). */
  savedAt: number;
  /** null = guest/offline run eligible for next sign-in; string = specific UID owner. */
  targetUid: string | null;
  retryCount: number;
  lastAttemptAt: number;
}

export interface SavePendingBestInput {
  mode: GameMode;
  score: number;
  tailLength: number;
  savedAt?: number;
  scoreRecordedAt?: number;
  tailRecordedAt?: number;
  targetUid?: string | null;
}

export interface ClearPendingBestSpec {
  maxScoreCleared?: number;
  maxTailCleared?: number;
  uid?: string | null;
}

export type PendingBestSyncMap = Partial<Record<GameMode, PendingBestSync>>;

function readRaw(): { raw: string | null; tampered: boolean; migratedLegacy: boolean } {
  const res = readProtectedStorage(PENDING_BEST_SYNC_KEY);
  return { raw: res.value, tampered: res.tampered, migratedLegacy: res.migratedLegacy };
}

function writeRaw(value: string): void {
  writeProtectedStorage(PENDING_BEST_SYNC_KEY, value);
}

function toSafePositiveInt(raw: unknown, max: number): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(max, n);
}

function toSafeTimestamp(raw: unknown, fallback: number): number {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function toSafeUid(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 128 ? trimmed : null;
}

function normalizePendingEntry(mode: GameMode, raw: unknown): PendingBestSync | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const score = toSafePositiveInt(obj.score, MAX_SCORE);
  const rawTail = toSafePositiveInt(obj.tailLength, MAX_TAIL);
  const tailLength = score > 0 ? Math.min(rawTail, Math.floor(score / 10)) : rawTail;
  if (score < 1 && tailLength < 1) return null;

  const fallbackNow = Date.now();
  const savedAt = toSafeTimestamp(obj.savedAt, fallbackNow);
  const scoreRecordedAt = score > 0 ? toSafeTimestamp(obj.scoreRecordedAt, savedAt) : 0;
  const tailRecordedAt = tailLength > 0 ? toSafeTimestamp(obj.tailRecordedAt, savedAt) : 0;
  const retryRaw = Math.floor(Number(obj.retryCount));
  const lastAttemptRaw = Math.floor(Number(obj.lastAttemptAt));

  return {
    mode,
    score,
    tailLength,
    scoreRecordedAt,
    tailRecordedAt,
    savedAt,
    targetUid: toSafeUid(obj.targetUid),
    retryCount: Number.isFinite(retryRaw) && retryRaw > 0 ? Math.min(20, retryRaw) : 0,
    lastAttemptAt: Number.isFinite(lastAttemptRaw) && lastAttemptRaw > 0 ? lastAttemptRaw : 0,
  };
}

export function mergePendingBestEntry(
  prev: PendingBestSync | undefined,
  input: SavePendingBestInput
): PendingBestSync | null {
  const now = toSafeTimestamp(input.savedAt, Date.now());
  const nextScore = toSafePositiveInt(input.score, MAX_SCORE);
  const nextTail = toSafePositiveInt(input.tailLength, MAX_TAIL);
  const nextUid = toSafeUid(input.targetUid);

  if (nextScore < 1 && nextTail < 1) {
    return prev ?? null;
  }

  // Never silently merge a different signed-in user's failed record into another user's slot.
  if (prev && prev.targetUid !== null && nextUid !== null && prev.targetUid !== nextUid) {
    if (nextScore > prev.score || nextTail > prev.tailLength) {
      return {
        mode: input.mode,
        score: nextScore,
        tailLength: nextTail,
        scoreRecordedAt: nextScore > 0 ? toSafeTimestamp(input.scoreRecordedAt, now) : 0,
        tailRecordedAt: nextTail > 0 ? toSafeTimestamp(input.tailRecordedAt, now) : 0,
        savedAt: now,
        targetUid: nextUid,
        retryCount: 0,
        lastAttemptAt: 0,
      };
    }
    return prev;
  }

  const keepPrevScore = prev !== undefined && prev.score > nextScore;
  const keepPrevTail = prev !== undefined && prev.tailLength > nextTail;

  const mergedScore = keepPrevScore ? prev.score : nextScore;
  const mergedTail = keepPrevTail ? prev.tailLength : nextTail;

  const scoreRecordedAt =
    mergedScore < 1
      ? 0
      : keepPrevScore
      ? prev.scoreRecordedAt
      : toSafeTimestamp(input.scoreRecordedAt, now);

  const tailRecordedAt =
    mergedTail < 1
      ? 0
      : keepPrevTail
      ? prev.tailRecordedAt
      : toSafeTimestamp(input.tailRecordedAt, now);

  // If a guest entry is now claimed/replaced by a signed-in user's run, bind it to that UID.
  const targetUid = nextUid ?? prev?.targetUid ?? null;
  const improved =
    !prev || mergedScore > prev.score || mergedTail > prev.tailLength;

  return {
    mode: input.mode,
    score: mergedScore,
    tailLength: mergedTail,
    scoreRecordedAt,
    tailRecordedAt,
    savedAt: improved ? now : prev.savedAt,
    targetUid,
    retryCount: improved ? 0 : prev.retryCount,
    lastAttemptAt: improved ? 0 : prev.lastAttemptAt,
  };
}

export function loadPendingBestSyncs(): PendingBestSyncMap {
  const { raw, tampered, migratedLegacy } = readRaw();
  if (tampered) {
    writeRaw('{}');
    return {};
  }
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      writeRaw('{}');
      return {};
    }
    const out: PendingBestSyncMap = {};
    const classic = normalizePendingEntry('classic', parsed.classic);
    const zen = normalizePendingEntry('zen', parsed.zen);
    if (classic) out.classic = classic;
    if (zen) out.zen = zen;
    if (migratedLegacy) {
      writeRaw(JSON.stringify(out));
    }
    return out;
  } catch {
    writeRaw('{}');
    return {};
  }
}

export function savePendingBestSync(entry: SavePendingBestInput): void {
  const current = loadPendingBestSyncs();
  const merged = mergePendingBestEntry(current[entry.mode], entry);
  if (!merged) return;
  current[entry.mode] = merged;
  writeRaw(JSON.stringify(current));
}

export function isPendingEntryEligibleForUid(
  entry: PendingBestSync,
  uid: string | null
): boolean {
  if (!uid) return false;
  return entry.targetUid === null || entry.targetUid === uid;
}

export function getPendingRetryDelayMs(retryCount: number): number {
  const safeCount = Math.max(0, Math.floor(retryCount));
  if (safeCount === 0) return 0;
  return Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * Math.pow(2, safeCount - 1));
}

export function isPendingEntryReadyForRetry(
  entry: PendingBestSync,
  nowMs: number,
  force = false
): boolean {
  if (force || entry.retryCount === 0 || entry.lastAttemptAt === 0) return true;
  return nowMs - entry.lastAttemptAt >= getPendingRetryDelayMs(entry.retryCount);
}

export function markPendingSyncAttempt(mode: GameMode, nowMs: number = Date.now()): void {
  const current = loadPendingBestSyncs();
  const prev = current[mode];
  if (!prev) return;
  current[mode] = {
    ...prev,
    retryCount: Math.min(20, prev.retryCount + 1),
    lastAttemptAt: Math.max(1, Math.floor(nowMs)),
  };
  writeRaw(JSON.stringify(current));
}

export function clearPendingBestSync(
  mode: GameMode,
  specOrMaxScore?: number | ClearPendingBestSpec
): void {
  const current = loadPendingBestSyncs();
  const prev = current[mode];
  if (!prev) return;

  const spec: ClearPendingBestSpec =
    typeof specOrMaxScore === 'number'
      ? { maxScoreCleared: specOrMaxScore }
      : specOrMaxScore ?? {};

  if (spec.uid && prev.targetUid !== null && prev.targetUid !== spec.uid) {
    return;
  }

  const nextScore =
    typeof spec.maxScoreCleared === 'number' && prev.score > spec.maxScoreCleared
      ? prev.score
      : 0;
  const nextTail =
    typeof spec.maxTailCleared === 'number' && prev.tailLength > spec.maxTailCleared
      ? prev.tailLength
      : 0;

  if (nextScore < 1 && nextTail < 1) {
    delete current[mode];
  } else {
    current[mode] = {
      ...prev,
      score: nextScore,
      tailLength: nextTail,
      scoreRecordedAt: nextScore > 0 ? prev.scoreRecordedAt : 0,
      tailRecordedAt: nextTail > 0 ? prev.tailRecordedAt : 0,
      retryCount: 0,
      lastAttemptAt: 0,
    };
  }
  writeRaw(JSON.stringify(current));
}

export function purgePendingSyncsForUid(uid: string): void {
  if (!uid) return;
  const current = loadPendingBestSyncs();
  let changed = false;
  for (const mode of ['classic', 'zen'] as const) {
    if (current[mode]?.targetUid === uid) {
      delete current[mode];
      changed = true;
    }
  }
  if (changed) {
    writeRaw(JSON.stringify(current));
  }
}

export function countEligiblePendingSyncs(
  map: PendingBestSyncMap,
  uid: string | null
): number {
  let count = 0;
  for (const mode of ['classic', 'zen'] as const) {
    const entry = map[mode];
    if (entry && isPendingEntryEligibleForUid(entry, uid)) {
      count += 1;
    }
  }
  return count;
}
