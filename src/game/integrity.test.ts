import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampAuthoritativeOrbs,
  clampAuthoritativeScore,
  clampAuthoritativeTail,
  isTailConsistentWithScore,
  MAX_AUTHORITATIVE_SCORE,
  MAX_AUTHORITATIVE_TAIL,
  readProtectedStorage,
  sealStorageMigration,
  validateRunIntegrity,
  writeProtectedStorage,
} from './integrity';
import { loadPendingBestSyncs, savePendingBestSync } from './pendingSync';
import { createInitialState, createRunSnapshot } from './rules';
import { DRAGON_SKINS, ORB_COLORS, SCORE_MILESTONES } from './types';

function withMockLocalStorage(fn: (store: Map<string, string>) => void): void {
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
    fn(store);
  } finally {
    if (original === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = original;
    }
  }
}

test('signed storage envelopes round-trip validly and reject edits, raw overwrites, and cross-key copies', () => {
  withMockLocalStorage((store) => {
    for (let i = 0; i < 20; i += 1) {
      writeProtectedStorage(`dd-test-${i}`, String(i * 137 + 1));
    }
    writeProtectedStorage('dd-best-classic', '340');
    writeProtectedStorage('dd-best-zen', '910');
    sealStorageMigration();

    for (let i = 0; i < 20; i += 1) {
      const read = readProtectedStorage(`dd-test-${i}`);
      assert.equal(read.tampered, false, `key dd-test-${i} must verify`);
      assert.equal(read.value, String(i * 137 + 1));
    }

    assert.deepEqual(readProtectedStorage('dd-best-classic'), {
      value: '340',
      tampered: false,
      migratedLegacy: false,
    });

    // 1. Copy signed envelope from dd-best-zen into dd-best-classic (key mismatch)
    store.set('dd-best-classic', store.get('dd-best-zen')!);
    assert.equal(readProtectedStorage('dd-best-classic').tampered, true);

    // 2. Edit signed payload without recomputing signature
    const parsed = JSON.parse(store.get('dd-best-zen')!) as { __ddv: number; d: string; s: string };
    store.set('dd-best-zen', JSON.stringify({ ...parsed, d: '50000' }));
    assert.equal(readProtectedStorage('dd-best-zen').tampered, true);

    // 3. Replace signed envelope with plain raw number post-migration
    store.set('dd-best-classic', '49999');
    assert.equal(readProtectedStorage('dd-best-classic').tampered, true);

    // 4. Delete salt -> existing envelopes fail verification
    store.delete('dd-inst-salt');
    assert.equal(readProtectedStorage('dd-test-0').tampered, true);
  });
});

test('legacy unsigned pending sync migrates seamlessly once and tampered values silently reset afterward', () => {
  withMockLocalStorage((store) => {
    store.set(
      'dd-pending-best-sync',
      JSON.stringify({
        classic: { mode: 'classic', score: 420, tailLength: 25, savedAt: 1_700_000_000_000 },
      })
    );

    const migrated = loadPendingBestSyncs();
    assert.equal(migrated.classic?.score, 420);
    assert.equal(migrated.classic?.tailLength, 25);
    sealStorageMigration();

    // Post-migration raw overwrite is rejected and cleared silently
    store.set(
      'dd-pending-best-sync',
      JSON.stringify({ classic: { mode: 'classic', score: 50_000, tailLength: 400 } })
    );
    assert.deepEqual(loadPendingBestSyncs(), {});
  });
});

test('authoritative clamps enforce 50,000 Light and 400 Tail caps plus tail-to-score consistency', () => {
  assert.equal(clampAuthoritativeScore(999_999), MAX_AUTHORITATIVE_SCORE);
  assert.equal(clampAuthoritativeScore(-5), 0);
  assert.equal(clampAuthoritativeTail(9_999), MAX_AUTHORITATIVE_TAIL);
  assert.equal(clampAuthoritativeOrbs(-10), 0);
  assert.equal(isTailConsistentWithScore(40, 400), true);
  assert.equal(isTailConsistentWithScore(41, 400), false);
  assert.equal(isTailConsistentWithScore(400, 4000), true);
  assert.equal(isTailConsistentWithScore(401, 50_000), false);

  withMockLocalStorage(() => {
    savePendingBestSync({ mode: 'zen', score: 80_000, tailLength: 900, savedAt: 1000 });
    assert.equal(loadPendingBestSyncs().zen?.score, MAX_AUTHORITATIVE_SCORE);
    assert.equal(loadPendingBestSyncs().zen?.tailLength, MAX_AUTHORITATIVE_TAIL);

    savePendingBestSync({ mode: 'classic', score: 120, tailLength: 50, savedAt: 2000 });
    assert.equal(loadPendingBestSyncs().classic?.score, 120);
    assert.equal(loadPendingBestSyncs().classic?.tailLength, 12);
  });
});

test('validateRunIntegrity accepts legitimate buffed runs and rejects tampered in-memory state', () => {
  // Legitimate opening pickup
  const opening = createInitialState({ mode: 'classic', bestScore: 0, seed: 1 });
  opening.tick = 15;
  opening.totalStars = 3;
  opening.comboCount = 1;
  opening.score = 8;
  assert.equal(validateRunIntegrity(opening, createRunSnapshot(opening, 0, 0)).valid, true);

  // Legitimate late buffed run (Golden Only 2x + Golden Calm 1.25x = 2.5x per orb)
  const buffed = createInitialState({ mode: 'zen', bestScore: 0, seed: 2 });
  buffed.tick = 36_000;
  buffed.totalStars = 600;
  buffed.lanternsCollected = 20;
  buffed.pearlsCollected = 10;
  buffed.comboCount = 100;
  buffed.tasksCompleted = 10;
  buffed.bonusOrbsEarned = 60;
  buffed.peakTail = 60;
  buffed.tailSegments = new Array(60).fill('#ffb347');
  buffed.score = 1950;
  assert.equal(validateRunIntegrity(buffed, createRunSnapshot(buffed, 0, 0)).valid, true);

  // Forged score jump with zero orbs collected
  const forgedScore = createInitialState({ mode: 'classic', bestScore: 0, seed: 3 });
  forgedScore.tick = 100;
  forgedScore.score = 5000;
  assert.equal(validateRunIntegrity(forgedScore).valid, false);
  assert.equal(validateRunIntegrity(forgedScore).reason, 'score_exceeds_event_bound');

  // Forged tail length exceeding collected orbs
  const forgedTail = createInitialState({ mode: 'classic', bestScore: 0, seed: 4 });
  forgedTail.tick = 500;
  forgedTail.totalStars = 20;
  forgedTail.score = 200;
  forgedTail.peakTail = 15;
  assert.equal(validateRunIntegrity(forgedTail).valid, false);
  assert.equal(validateRunIntegrity(forgedTail).reason, 'tail_exceeds_orbs');

  // Forged score above authoritative 50,000 cap
  const overCap = createInitialState({ mode: 'zen', bestScore: 0, seed: 5 });
  overCap.tick = 10_000_000;
  overCap.totalStars = 60_000;
  overCap.score = 60_000;
  assert.equal(validateRunIntegrity(overCap).valid, false);
  assert.equal(validateRunIntegrity(overCap).reason, 'score_exceeds_cap');
});

test('core game catalogs and constants are frozen against runtime console edits', () => {
  assert.equal(Object.isFrozen(DRAGON_SKINS), true);
  assert.equal(Object.isFrozen(DRAGON_SKINS[0]), true);
  assert.equal(Object.isFrozen(ORB_COLORS), true);
  assert.equal(Object.isFrozen(SCORE_MILESTONES), true);
  assert.equal(Object.isFrozen(SCORE_MILESTONES[0]), true);
});
