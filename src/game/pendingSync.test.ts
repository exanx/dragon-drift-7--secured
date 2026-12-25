import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearPendingBestSync,
  getPendingRetryDelayMs,
  isPendingEntryEligibleForUid,
  isPendingEntryReadyForRetry,
  loadPendingBestSyncs,
  markPendingSyncAttempt,
  mergePendingBestEntry,
  purgePendingSyncsForUid,
  savePendingBestSync,
} from './pendingSync';

function withMockLocalStorage(fn: () => void): void {
  const store = new Map<string, string>();
  const original = (globalThis as { localStorage?: Storage }).localStorage;
  const mock: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => Array.from(store.keys())[index] ?? null,
    removeItem: (key) => {
      store.delete(key);
    },
    setItem: (key, value) => {
      store.set(key, String(value));
    },
  };
  (globalThis as { localStorage?: Storage }).localStorage = mock;
  try {
    fn();
  } finally {
    if (original === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = original;
    }
  }
}

test('merges highest score and longest tail independently with original timestamps', () => {
  const t1 = 1_700_000_000_000;
  const t2 = 1_700_086_400_000;

  const first = mergePendingBestEntry(undefined, {
    mode: 'classic',
    score: 420,
    tailLength: 14,
    savedAt: t1,
    targetUid: null,
  });
  assert.ok(first);
  assert.equal(first.score, 420);
  assert.equal(first.tailLength, 14);
  assert.equal(first.scoreRecordedAt, t1);
  assert.equal(first.tailRecordedAt, t1);

  // Lower score but higher tail preserves both bests and their own earned timestamps
  const second = mergePendingBestEntry(first, {
    mode: 'classic',
    score: 300,
    tailLength: 22,
    savedAt: t2,
    targetUid: null,
  });
  assert.ok(second);
  assert.equal(second.score, 420);
  assert.equal(second.scoreRecordedAt, t1);
  assert.equal(second.tailLength, 22);
  assert.equal(second.tailRecordedAt, t2);
});

test('supports UID isolation, partial clearing, and purging deleted accounts', () => {
  withMockLocalStorage(() => {
    savePendingBestSync({
      mode: 'classic',
      score: 500,
      tailLength: 18,
      savedAt: 1_000,
      targetUid: 'uid-alice',
    });
    savePendingBestSync({
      mode: 'zen',
      score: 900,
      tailLength: 30,
      savedAt: 1_000,
      targetUid: null,
    });

    const loaded = loadPendingBestSyncs();
    assert.equal(isPendingEntryEligibleForUid(loaded.classic!, 'uid-alice'), true);
    assert.equal(isPendingEntryEligibleForUid(loaded.classic!, 'uid-bob'), false);
    assert.equal(isPendingEntryEligibleForUid(loaded.zen!, 'uid-bob'), true);

    // Partial clear keeps newer tail when only lower tail finished uploading
    clearPendingBestSync('classic', {
      maxScoreCleared: 500,
      maxTailCleared: 10,
      uid: 'uid-alice',
    });
    const afterPartial = loadPendingBestSyncs();
    assert.equal(afterPartial.classic?.score, 0);
    assert.equal(afterPartial.classic?.tailLength, 18);

    // Purging Alice removes only Alice's entry, leaving guest Zen record intact
    purgePendingSyncsForUid('uid-alice');
    const afterPurge = loadPendingBestSyncs();
    assert.equal(afterPurge.classic, undefined);
    assert.equal(afterPurge.zen?.score, 900);
  });
});

test('normalizes legacy pending entries and applies exponential retry backoff', () => {
  withMockLocalStorage(() => {
    globalThis.localStorage.setItem(
      'dd-pending-best-sync',
      JSON.stringify({
        classic: { mode: 'classic', score: 250, tailLength: 9, savedAt: 50_000 },
      })
    );

    const loaded = loadPendingBestSyncs();
    assert.equal(loaded.classic?.score, 250);
    assert.equal(loaded.classic?.scoreRecordedAt, 50_000);
    assert.equal(loaded.classic?.targetUid, null);
    assert.equal(loaded.classic?.retryCount, 0);

    markPendingSyncAttempt('classic', 100_000);
    const afterAttempt = loadPendingBestSyncs().classic!;
    assert.equal(afterAttempt.retryCount, 1);
    assert.equal(getPendingRetryDelayMs(1), 10_000);
    assert.equal(isPendingEntryReadyForRetry(afterAttempt, 105_000), false);
    assert.equal(isPendingEntryReadyForRetry(afterAttempt, 110_000), true);
    assert.equal(isPendingEntryReadyForRetry(afterAttempt, 105_000, true), true);
  });
});
