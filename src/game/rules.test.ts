import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRunRecordUpdate,
  computeDragonX,
  computeFairCloudY,
  computePlayfieldOriginX,
  computeTitleDragonY,
  computeViewportLayout,
  getClassicWaveTier,
  getClassicWaveTuning,
  getUnlockedMythicalEnemies,
  getUnlockedOniStyles,
  createInitialState,
  createRunSnapshot,
  getDifficultyParams,
  getMilestoneForScore,
  getNewlyUnlockedSkin,
  getWaveClearBonus,
  getWaveDurationTicks,
  isSkinUnlocked,
  reviveSimulation,
  sampleTrail,
  stepSimulation,
} from './rules';
import { validateRunIntegrity } from './integrity';
import {
  clearPendingBestSync,
  loadPendingBestSyncs,
  savePendingBestSync,
} from './pendingSync';
import {
  CANONICAL_PLAY_WIDTH,
  DRAGON_MAX_Y,
  DRAGON_MIN_Y,
  DRAGON_SKINS,
  MAX_LIVES,
  MAGNET_DURATION_TICKS,
  ONI_STYLE_IDS,
  PersistentStats,
  REVIVE_CLEAR_RADIUS,
  REVIVE_SAFE_TICKS,
  WORLD_HEIGHT,
} from './types';

test('hold rises and release sinks while respecting vertical bounds', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 42 });
  const startY = s.y;

  for (let i = 0; i < 20; i++) {
    stepSimulation(s, true, 360, () => 0.5);
  }
  assert.ok(s.y < startY, 'holding should move the dragon upward');

  for (let i = 0; i < 300; i++) {
    stepSimulation(s, true, 360, () => 0.5);
  }
  assert.equal(s.y, DRAGON_MIN_Y, 'dragon should clamp at top boundary');

  for (let i = 0; i < 400; i++) {
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.y, DRAGON_MAX_Y, 'dragon should clamp at bottom boundary');
});

test('game survives opening seconds with zero player input', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 1 });
  for (let i = 0; i < 180; i++) {
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.gameOver, false);
  assert.equal(s.lives, MAX_LIVES);
});

test('star pickup requires 5 same-color orbs in a row for Harmony bonus and tail growth', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 7 });
  s.stars = [];
  const dx = computeDragonX(360);

  // Collect 10 alternating orbs -> never builds a 5-orb streak, so tail stays 0
  for (let i = 0; i < 10; i++) {
    const col = i % 2 === 0 ? '#ff6f91' : '#6ee7d8';
    s.stars.push({ id: 1 + i, x: dx, y: s.y, col, phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.totalStars, 10);
  assert.equal(s.comboCount, 0);
  assert.equal(s.tailSegments.length, 0);
  assert.equal(s.combo.length, 1);
  assert.equal(s.gotForTail, 1);

  // Collect 5 matching amber orbs -> resets streak on first, completes 5-match Harmony + 1 tail segment
  const beforeScore = s.score;
  for (let i = 0; i < 5; i++) {
    s.stars.push({ id: 20 + i, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.score, beforeScore + 5 + 5);
  assert.equal(s.comboCount, 1);
  assert.equal(s.tailSegments.length, 1);
  assert.equal(s.tailSegments[0], '#ffb347');
  assert.equal(s.combo.length, 0);
  assert.equal(s.gotForTail, 0);
});

test('pearl activates magnet, heals when injured, and grants +5 bonus at full hearts', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 3 });
  s.stars = [];
  const dx = computeDragonX(360);

  // Full health pearl grants +5 Light and activates magnet
  s.pearl = { x: dx, y: s.y, baseY: s.y, phase: 0 };
  const r1 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 3);
  assert.equal(s.score, 5);
  assert.ok(s.magnetTicks > MAGNET_DURATION_TICKS - 5);
  assert.equal(r1.events.some((e) => e.type === 'pearl' && !e.healed && e.bonus === 5), true);

  // Injured pearl restores 1 heart
  s.lives = 1;
  s.pearl = { x: dx, y: s.y, baseY: s.y, phase: 0 };
  const r2 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);
  assert.equal(r2.events.some((e) => e.type === 'pearl' && e.healed), true);
});

test('lantern pickup grants +3 bonus Light', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 9 });
  const dx = computeDragonX(360);
  s.lantern = { id: 99, x: dx, y: s.y, baseY: s.y, phase: 0, col: '#ffb347' };
  const res = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.score, 3);
  assert.equal(s.lanternsCollected, 1);
  assert.equal(s.lantern, null);
  assert.equal(res.events.some((e) => e.type === 'lantern' && e.bonus === 3), true);
});

test('cloud hit costs 1 life, pops tail segment, grants invulnerability, and triggers gameover at 0', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 5 });
  const dx = computeDragonX(360);
  s.safeTicks = 0;
  s.tailSegments = ['#ffb347', '#6ee7d8'];
  s.combo = ['#ffb347'];
  s.clouds.push({
    id: 1,
    x: dx,
    y: s.y,
    baseY: s.y,
    kind: 'mist',
    phase: 0,
    speedMul: 1,
    scale: 1,
    warned: true,
  });

  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);
  assert.equal(s.tailSegments.length, 1);
  assert.equal(s.combo.length, 0);
  assert.ok(s.safeTicks > 0);

  // During invulnerability, overlapping cloud does not cause second hit
  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);

  // Drop remaining lives
  s.safeTicks = 0;
  s.lives = 1;
  s.clouds = [
    {
      id: 2,
      x: dx,
      y: s.y,
      baseY: s.y,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    },
  ];
  const finalStep = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 0);
  assert.equal(s.gameOver, true);
  assert.equal(finalStep.events.some((e) => e.type === 'cloud_hit' && e.fatal), true);
});

test('zen mode does not take cloud damage or spawn storm clouds', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 11 });
  for (let i = 0; i < 600; i++) {
    stepSimulation(s, i % 60 < 30, 360, () => 0.5);
  }
  assert.equal(s.clouds.length, 0);
  assert.equal(s.lives, MAX_LIVES);
  assert.equal(s.gameOver, false);
});

test('fair cloud spawner maintains vertical clearance gap', () => {
  const existing = [
    { id: 1, x: 350, y: 120, baseY: 120, kind: 'mist' as const, phase: 0, speedMul: 1, scale: 1, warned: true },
    { id: 2, x: 340, y: 280, baseY: 280, kind: 'mist' as const, phase: 0, speedMul: 1, scale: 1, warned: true },
  ];
  const y = computeFairCloudY(existing, 360, () => 0.1);
  assert.ok(y >= 390 || Math.abs(y - 120) >= 112, `expected clear lane away from 120 & 280, got ${y}`);
});

test('skin unlock thresholds and run snapshot behave accurately', () => {
  assert.equal(isSkinUnlocked('vermilion', 0), true);
  assert.equal(isSkinUnlocked('jade', 24), false);
  assert.equal(isSkinUnlocked('jade', 25), true);
  assert.equal(getNewlyUnlockedSkin(20, 30), 'jade');
  assert.equal(getNewlyUnlockedSkin(26, 35), null);

  const classics = DRAGON_SKINS.filter((s) => s.tier === 'classic');
  assert.equal(classics.length, 10, 'expected 10 classic regular dragon skins');
  for (let i = 0; i < classics.length; i++) {
    assert.equal(classics[i].shape, 'classic', `${classics[i].id} should use classic dragon shape`);
    if (i > 0) {
      assert.ok(
        classics[i].shopPrice > classics[i - 1].shopPrice,
        `${classics[i].id} shop price should ascend smoothly`
      );
      assert.ok(
        classics[i].unlockLight > classics[i - 1].unlockLight,
        `${classics[i].id} unlockLight should ascend smoothly`
      );
    }
  }
  const classicMaxCost = Math.max(...classics.map((s) => s.unlockLight));
  const mythics = DRAGON_SKINS.filter((s) => s.tier === 'mythic');
  assert.equal(mythics.length, 14);
  for (let i = 0; i < mythics.length; i++) {
    const skin = mythics[i];
    assert.ok(skin.unlockLight > classicMaxCost, `${skin.id} should cost more than regular coats`);
    assert.notEqual(skin.shape, 'classic', `${skin.id} should use a non-classic shape`);
    if (i > 0) {
      assert.ok(skin.unlockLight > mythics[i - 1].unlockLight, `${skin.id} cost should ascend smoothly`);
    }
  }
  assert.equal(isSkinUnlocked('sun_phoenix', 149), false);
  assert.equal(isSkinUnlocked('sun_phoenix', 150), true);
  assert.equal(isSkinUnlocked('eclipse_sovereign', 399), false);
  assert.equal(isSkinUnlocked('eclipse_sovereign', 400), true);
  assert.equal(isSkinUnlocked('prismatic_celestial', 1499), false);
  assert.equal(isSkinUnlocked('prismatic_celestial', 1500), true);

  const s = createInitialState({ mode: 'classic', bestScore: 15, seed: 1 });
  s.score = 22;
  s.bestScore = 22;
  s.peakTail = 3;
  const snap = createRunSnapshot(s, 15);
  assert.equal(snap.isNewBest, true);
  assert.equal(snap.score, 22);
  assert.equal(snap.tailLength, 3);
});

test('sampleTrail reads newest position first across ring-buffer wrap-around and recordsPersisted defaults false', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 13 });
  assert.equal(s.recordsPersisted, false);
  const recorded: number[] = [];

  for (let i = 0; i < 320; i++) {
    stepSimulation(s, i % 40 < 20, 360, () => 0.5);
    recorded.push(s.y);
  }

  assert.equal(sampleTrail(s, 0), recorded[recorded.length - 1], 'step 0 should equal most recent y');
  assert.equal(sampleTrail(s, 4), recorded[recorded.length - 5], 'step 4 should match 4 ticks ago');
  assert.equal(sampleTrail(s, 60), recorded[recorded.length - 61], 'step 60 should survive wrap-around');
});

test('milestone difficulty strictly scales speed and cloud challenge at 100, 500, 1000, and beyond', () => {
  const d0 = getDifficultyParams(0, 360);
  const d99 = getDifficultyParams(99, 360);
  const d100 = getDifficultyParams(100, 360);
  const d500 = getDifficultyParams(500, 360);
  const d1000 = getDifficultyParams(1000, 360);
  const d5000 = getDifficultyParams(5000, 360);
  const d9000 = getDifficultyParams(9000, 360);

  assert.equal(d0.milestoneLevel, 0);
  assert.equal(d100.milestoneLevel, 1);
  assert.equal(d500.milestoneLevel, 3);
  assert.equal(d1000.milestoneLevel, 5);
  assert.equal(d5000.milestoneLevel, 9);
  assert.ok(d9000.milestoneLevel > d5000.milestoneLevel);

  assert.ok(d100.speedFactor > d99.speedFactor, '100 pts should bump speed above 99 pts');
  assert.ok(d500.speedFactor > d100.speedFactor, '500 pts should be faster than 100 pts');
  assert.ok(d1000.speedFactor > d500.speedFactor, '1000 pts should be faster than 500 pts');
  assert.ok(d5000.speedFactor > d1000.speedFactor, '5000 pts should be faster than 1000 pts');
  assert.ok(d9000.speedFactor <= 2.92, 'speedFactor should remain safely capped');

  assert.ok(d500.cloudBaseDelay < d100.cloudBaseDelay, 'cloud spawn cadence should quicken at 500 pts');
  assert.ok(d1000.cloudBaseDelay < d500.cloudBaseDelay, 'cloud spawn cadence should quicken at 1000 pts');
  assert.ok(d1000.galeChance > d100.galeChance, 'gale frequency should climb by 1000 pts');
  assert.ok(d1000.thunderBobAmp > d100.thunderBobAmp, 'thunder cloud weave should intensify by 1000 pts');
  assert.equal(getMilestoneForScore(1000).label, 'Celestial Storm');

  // Verify simulation emits a milestone event exactly once when crossing 100
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 5 });
  s.stars = [];
  s.score = 99;
  const dx = computeDragonX(360);
  s.stars.push({ id: 99, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false });
  const r1 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.score, 100);
  assert.equal(s.milestoneLevel, 1);
  assert.equal(r1.events.some((e) => e.type === 'milestone' && e.score === 100), true);

  const r2 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(r2.events.some((e) => e.type === 'milestone'), false, 'should not re-emit same milestone');
});

test('reviveSimulation works once per Classic run, clears nearby clouds, grants shield, and preserves progress', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 50, seed: 21 });
  const dx = computeDragonX(360);
  s.score = 142;
  s.milestoneLevel = 1;
  s.comboCount = 2;
  s.combo = ['#ffb347', '#ffb347'];
  s.tailSegments = ['#ffb347', '#6ee7d8'];
  s.peakTail = 2;
  s.y = 30; // Near top edge — should be lifted to a safe lane
  s.vy = -3;
  s.lives = 0;
  s.gameOver = true;
  s.clouds = [
    { id: 1, x: dx + 100, y: 120, baseY: 120, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
    {
      id: 2,
      x: dx + REVIVE_CLEAR_RADIUS + 80,
      y: 120,
      baseY: 120,
      kind: 'thunder',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    },
  ];

  assert.equal(reviveSimulation(s, 360), true);
  assert.equal(s.reviveUsed, true);
  assert.equal(s.gameOver, false);
  assert.equal(s.lives, 1);
  assert.equal(s.safeTicks, REVIVE_SAFE_TICKS);
  assert.equal(s.y, 120);
  assert.equal(s.vy, 0);
  assert.equal(s.score, 142);
  assert.equal(s.milestoneLevel, 1);
  assert.equal(s.comboCount, 2);
  assert.deepEqual(s.tailSegments, ['#ffb347', '#6ee7d8']);
  assert.equal(s.recordsPersisted, false);
  assert.equal(s.clouds.length, 1, 'cloud within 220px should be cleared while distant cloud remains');
  assert.equal(s.clouds[0].id, 2);

  // Second revive in the same run must be rejected
  s.lives = 0;
  s.gameOver = true;
  assert.equal(reviveSimulation(s, 360), false);

  // Zen mode must never allow revive
  const zen = createInitialState({ mode: 'zen', bestScore: 0, seed: 3 });
  zen.gameOver = true;
  assert.equal(reviveSimulation(zen, 360), false);
});

test('responsive viewport framing never gives landscape or widescreen players any gameplay advantage', () => {
  const viewports = [
    { name: 'compact-portrait', w: 360, h: 640 },
    { name: 'modern-portrait', w: 390, h: 844 },
    { name: 'landscape-se', w: 667, h: 375 },
    { name: 'landscape-phone', w: 844, h: 390 },
    { name: 'tablet-portrait', w: 768, h: 1024 },
    { name: 'tablet-landscape', w: 1024, h: 768 },
    { name: 'desktop', w: 1440, h: 900 },
    { name: 'ultrawide', w: 2560, h: 1080 },
  ];

  const expectedLookahead = CANONICAL_PLAY_WIDTH - computeDragonX(CANONICAL_PLAY_WIDTH);

  for (const vp of viewports) {
    const layout = computeViewportLayout(vp.w, vp.h);
    assert.ok(
      layout.visibleHeight >= WORLD_HEIGHT - 1e-6,
      `${vp.name} should preserve full vertical flight corridor`
    );
    assert.equal(layout.playWidth, CANONICAL_PLAY_WIDTH, `${vp.name} playWidth must remain canonical`);
    assert.equal(
      Math.round(layout.lookaheadDistance),
      Math.round(expectedLookahead),
      `${vp.name} lookahead distance must be strictly equal to portrait`
    );
    assert.equal(
      Math.round(layout.playOriginX),
      Math.round(computePlayfieldOriginX(layout.worldWidth)),
      `${vp.name} playOriginX should center canonical corridor`
    );
  }

  // Difficulty parameters must be identical regardless of screen width
  for (const score of [0, 100, 500, 1200, 4000]) {
    const portraitDiff = getDifficultyParams(score, 360);
    const landscapeDiff = getDifficultyParams(score, 1298);
    const desktopDiff = getDifficultyParams(score, 960);
    assert.deepEqual(landscapeDiff, portraitDiff);
    assert.deepEqual(desktopDiff, portraitDiff);
  }

  // Deterministic full-run simulation produces identical entities, positions, and timing across widths
  const runForWidth = (w: number) => {
    const s = createInitialState({ mode: 'classic', bestScore: 0, worldWidth: w, seed: 77 });
    let rngIdx = 0;
    const seq = [0.21, 0.78, 0.43, 0.65, 0.14, 0.89, 0.52];
    const rng = () => seq[rngIdx++ % seq.length];
    for (let t = 0; t < 480; t++) {
      stepSimulation(s, t % 36 < 16, w, rng);
    }
    return {
      y: s.y,
      vy: s.vy,
      score: s.score,
      stars: s.stars.map((o) => ({ x: o.x, y: o.y, col: o.col })),
      clouds: s.clouds.map((c) => ({ x: c.x, y: c.y, kind: c.kind })),
      lanternX: s.lantern?.x ?? null,
    };
  };

  const portraitRun = runForWidth(360);
  const landscapeRun = runForWidth(1298);
  const desktopRun = runForWidth(960);
  assert.deepEqual(landscapeRun, portraitRun);
  assert.deepEqual(desktopRun, portraitRun);
});

test('applyRunRecordUpdate saves early-exit high scores and avoids double-counting orbs across checkpoints', () => {
  const baseStats: PersistentStats = {
    bestClassic: 20,
    bestZen: 10,
    bestTail: 2,
    totalStars: 50,
    orbBalance: 30,
    ownedSkins: ['vermilion'],
    muted: false,
    mode: 'classic',
    skin: 'vermilion',
  };

  // Classic run beats starting best (20), gets checkpointed on app background at score 28
  const sim = createInitialState({ mode: 'classic', bestScore: 20, seed: 9 });
  sim.score = 28;
  sim.bestScore = 28;
  sim.totalStars = 12;
  sim.lanternsCollected = 1; // +2 bonus
  sim.comboCount = 1; // +3 bonus => 17 orbs total
  sim.peakTail = 3;

  const cp1 = applyRunRecordUpdate(sim, baseStats, 20, 0);
  assert.equal(cp1.isNewBest, true);
  assert.equal(cp1.bestChanged, true);
  assert.equal(cp1.tailChanged, true);
  assert.equal(cp1.orbDelta, 17);
  assert.equal(cp1.nextCheckpointedOrbs, 17);
  assert.equal(cp1.nextStats.bestClassic, 28);
  assert.equal(cp1.nextStats.bestTail, 3);
  assert.equal(cp1.nextStats.totalStars, 67);
  assert.equal(cp1.nextStats.orbBalance, 47);
  assert.equal(cp1.newlyUnlockedSkin, 'jade');

  // Repeated checkpoint at the exact same progress yields zero extra orbs
  const cpRepeat = applyRunRecordUpdate(sim, cp1.nextStats, 20, cp1.nextCheckpointedOrbs);
  assert.equal(cpRepeat.bestChanged, false);
  assert.equal(cpRepeat.tailChanged, false);
  assert.equal(cpRepeat.orbDelta, 0);
  assert.equal(cpRepeat.nextStats.orbBalance, 47);

  // Player resumes and finishes at score 40 with 25 total orbs and tail 5
  sim.score = 40;
  sim.bestScore = 40;
  sim.totalStars = 20; // + 2 + 3 => 25 orbs total (+8 delta)
  sim.peakTail = 5;

  const finalRes = applyRunRecordUpdate(sim, cp1.nextStats, 20, cp1.nextCheckpointedOrbs);
  assert.equal(finalRes.isNewBest, true);
  assert.equal(finalRes.bestChanged, true);
  assert.equal(finalRes.tailChanged, true);
  assert.equal(finalRes.orbDelta, 8);
  assert.equal(finalRes.nextCheckpointedOrbs, 25);
  assert.equal(finalRes.nextStats.bestClassic, 40);
  assert.equal(finalRes.nextStats.bestTail, 5);
  assert.equal(finalRes.nextStats.totalStars, 75, 'totalStars should equal 50 + 25 with zero double-count');
  assert.equal(finalRes.nextStats.orbBalance, 55, 'orbBalance should equal 30 + 25 with zero double-count');

  // Non-new-best Classic run reports isNewBest === false and leaves best untouched
  const lowSim = createInitialState({ mode: 'classic', bestScore: 40, seed: 3 });
  lowSim.score = 18;
  lowSim.bestScore = 40;
  lowSim.totalStars = 5;
  const lowRes = applyRunRecordUpdate(lowSim, finalRes.nextStats, 40, 0);
  assert.equal(lowRes.isNewBest, false);
  assert.equal(lowRes.bestChanged, false);
  assert.equal(lowRes.nextStats.bestClassic, 40);
});

test('pendingBestSync helpers track Classic and Zen independently with monotonic score guards', () => {
  const store = new Map<string, string>();
  const origLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };

  try {
    savePendingBestSync({ mode: 'classic', score: 120, tailLength: 6, savedAt: 1000 });
    savePendingBestSync({ mode: 'classic', score: 90, tailLength: 4, savedAt: 2000 });
    savePendingBestSync({ mode: 'zen', score: 55, tailLength: 3, savedAt: 1500 });

    const loaded = loadPendingBestSyncs();
    assert.equal(loaded.classic?.score, 120, 'lower score must not overwrite higher pending classic score');
    assert.equal(loaded.zen?.score, 55);

    // Clearing an older lower classic score must NOT wipe the newer 120 entry
    clearPendingBestSync('classic', 100);
    assert.equal(loadPendingBestSyncs().classic?.score, 120);

    // Clearing at >= 120 removes only classic, leaving zen untouched
    clearPendingBestSync('classic', 120);
    assert.equal(loadPendingBestSyncs().classic, undefined);
    assert.equal(loadPendingBestSyncs().zen?.score, 55);

    clearPendingBestSync('zen', 55);
    assert.deepEqual(loadPendingBestSyncs(), {});
  } finally {
    if (origLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage: Storage }).localStorage = origLocalStorage;
    }
  }
});

test('computeViewportLayout keeps playable sky above bottom banner while filling full canvas with waterPadBottom', () => {
  const viewports = [
    { name: 'portrait-phone', w: 390, h: 844, reserve: 74 },
    { name: 'tablet-portrait', w: 768, h: 1024, reserve: 50 },
    { name: 'desktop', w: 1440, h: 900, reserve: 50 },
  ];

  for (const vp of viewports) {
    const base = computeViewportLayout(vp.w, vp.h, 0);
    const withBanner = computeViewportLayout(vp.w, vp.h, vp.reserve);

    // Total visible world spans full viewport height (zero black letterbox bars)
    const spannedWorldH = withBanner.skyPadTop + WORLD_HEIGHT + withBanner.waterPadBottom;
    assert.ok(
      Math.abs(spannedWorldH - withBanner.visibleHeight) < 1e-6,
      `${vp.name} must span full viewport height`
    );

    // Bottom of playable WORLD_HEIGHT=600 stays strictly above the reserved banner strip
    const playableBottomPx = (withBanner.skyPadTop + WORLD_HEIGHT) * withBanner.viewScale;
    assert.ok(
      playableBottomPx <= vp.h - vp.reserve + 1e-4,
      `${vp.name} playable bottom (${playableBottomPx}) must stay above ${vp.h - vp.reserve}`
    );

    // Lower live scenery band extends further downward to fill beside and beneath the ad
    assert.ok(
      withBanner.waterPadBottom > base.waterPadBottom,
      `${vp.name} waterPadBottom must extend downward to cover reserved banner band`
    );
    assert.equal(withBanner.playWidth, CANONICAL_PLAY_WIDTH);
  }
});

test('progressive difficulty ramps past 150 Light with scarcer pearls, formations, aimed Swift dashes, and tier cue', () => {
  const d0 = getDifficultyParams(0, 360);
  const d100 = getDifficultyParams(100, 360);
  const d150 = getDifficultyParams(150, 360);
  const d300 = getDifficultyParams(300, 360);
  const d600 = getDifficultyParams(600, 360);

  // Warmup stays solo and forgiving; formations & aimed Swift dashes awaken past 90 / 150 / 280 Light
  assert.equal(d0.pairChance, 0);
  assert.equal(d0.gateChance, 0);
  assert.equal(d0.waveChance, 0);
  assert.equal(d0.swiftAimFactor, 0);

  assert.ok(d100.pairChance > 0, 'staggered pairs unlock by 100 Light');
  assert.equal(d100.gateChance, 0, 'vertical gates stay locked until 150 Light');
  assert.ok(d150.gateChance > 0, 'vertical gates unlock at 150 Light');
  assert.ok(d150.swiftAimFactor > 0, 'Swift Oni pre-warning aiming unlocks at 150 Light');
  assert.ok(d300.waveChance > 0, 'diagonal 3-Oni waves unlock by 300 Light');
  assert.ok(d600.enragedSweepFreq > d150.enragedSweepFreq, 'Enraged sweep speeds up past 150');
  assert.ok(d600.minGateGap >= 104 && d600.minGateGap < d150.minGateGap, 'gate gap tightens safely');

  // Healing Pearls become progressively rarer as Light rises
  assert.ok(d100.pearlIntervalTicks > d0.pearlIntervalTicks);
  assert.ok(d150.pearlIntervalTicks > d100.pearlIntervalTicks);
  assert.ok(d300.pearlIntervalTicks > d150.pearlIntervalTicks);
  assert.ok(d600.pearlIntervalTicks > d300.pearlIntervalTicks);

  // High-low vertical gate spawns 2 Oni maintaining >= minGateGap fair clearance
  const gateSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 11 });
  gateSim.score = 200;
  gateSim.milestoneLevel = 1;
  gateSim.tier150Announced = true;
  gateSim.nextCloudTicks = 1;
  // Choose rng sequence that lands inside gateChance band [0, gateChance)
  const seq = [0.05, 0.5, 0.6, 0.5, 0.5, 0.5];
  let idx = 0;
  stepSimulation(gateSim, false, CANONICAL_PLAY_WIDTH, () => seq[idx++ % seq.length]);
  assert.equal(gateSim.clouds.length, 2, 'gate formation should spawn a pair of Oni');
  const [a, b] = gateSim.clouds;
  assert.ok(
    Math.abs(a.baseY - b.baseY) >= getDifficultyParams(200).minGateGap,
    'vertical gate must preserve navigable escape gap'
  );

  // Swift Oni locks toward dragon altitude once right before warning horn
  const aimSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 13 });
  aimSim.score = 400;
  aimSim.y = 140;
  aimSim.nextCloudTicks = 999;
  const swift = {
    id: 500,
    x: CANONICAL_PLAY_WIDTH + 90,
    y: 420,
    baseY: 420,
    kind: 'gale' as const,
    phase: 0,
    speedMul: 1.7,
    scale: 0.88,
    warned: false,
    aimLocked: false,
  };
  aimSim.clouds.push(swift);
  const { events: warnEvents } = stepSimulation(aimSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(swift.aimLocked, true, 'Swift Oni should lock aim at warning entry');
  assert.ok(swift.baseY < 420, 'Swift Oni should adjust aim toward dragon altitude (140)');
  const lockedY = swift.baseY;
  assert.equal(
    warnEvents.some((e) => e.type === 'cloud_warn' && Math.abs(e.y - lockedY) < 1e-6),
    true,
    'cloud_warn should report the exact locked dash altitude'
  );
  // Subsequent ticks must NOT continue homing mid-dash
  aimSim.y = 480;
  stepSimulation(aimSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(swift.baseY, lockedY, 'Swift Oni must hold locked altitude after warning');

  // Crossing 150 Light emits subtle tier_up event & sets tierToast exactly once
  const tierSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 17 });
  tierSim.stars = [];
  tierSim.score = 149;
  tierSim.milestoneLevel = 1;
  tierSim.stars.push({
    id: 777,
    x: computeDragonX(CANONICAL_PLAY_WIDTH),
    y: tierSim.y,
    col: '#ffb347',
    phase: 0,
    pulled: false,
  });
  const rTier = stepSimulation(tierSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(rTier.events.some((e) => e.type === 'tier_up' && e.score === 150), true);
  assert.equal(tierSim.tierToast?.score, 150);
  const rTierAgain = stepSimulation(tierSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(rTierAgain.events.some((e) => e.type === 'tier_up'), false);
});

test('createRunSnapshot and applyRunRecordUpdate track bestTail and isNewBestTail independently', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 200, seed: 29 });
  s.score = 120;
  s.bestScore = 200;
  s.peakTail = 9;

  const snapHigherTail = createRunSnapshot(s, 200, 6);
  assert.equal(snapHigherTail.isNewBest, false);
  assert.equal(snapHigherTail.tailLength, 9);
  assert.equal(snapHigherTail.bestTail, 9);
  assert.equal(snapHigherTail.isNewBestTail, true);

  const stats = {
    bestClassic: 200,
    bestZen: 0,
    bestTail: 6,
    totalStars: 50,
    orbBalance: 50,
    ownedSkins: ['vermilion' as const],
    muted: false,
    mode: 'classic' as const,
    skin: 'vermilion' as const,
  };
  const res = applyRunRecordUpdate(s, stats, 200, 0);
  assert.equal(res.bestChanged, false);
  assert.equal(res.tailChanged, true);
  assert.equal(res.nextStats.bestTail, 9);
  assert.equal(res.snapshot.isNewBestTail, true);

  const sLower = createInitialState({ mode: 'classic', bestScore: 200, seed: 31 });
  sLower.score = 250;
  sLower.bestScore = 250;
  sLower.peakTail = 4;
  const snapLowerTail = createRunSnapshot(sLower, 200, 9);
  assert.equal(snapLowerTail.isNewBest, true);
  assert.equal(snapLowerTail.tailLength, 4);
  assert.equal(snapLowerTail.bestTail, 9);
  assert.equal(snapLowerTail.isNewBestTail, false);
});

test('all 8 dark enemy dragon styles spawn across Classic runs and forward matching style on Swift warnings', () => {
  assert.equal(ONI_STYLE_IDS.length, 8);
  assert.deepEqual(ONI_STYLE_IDS, [
    'indigo',
    'crimson',
    'teal',
    'emerald',
    'plum',
    'bronze',
    'cobalt',
    'rose',
  ]);

  const seenStyles = new Set<string>();
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 42 });
  s.score = 450;
  let rState = 0x12345678;
  const rng = () => {
    rState = (rState * 1664525 + 1013904223) >>> 0;
    return rState / 0x100000000;
  };
  for (let i = 0; i < 400; i++) {
    s.safeTicks = 120;
    s.nextCloudTicks = 1;
    stepSimulation(s, false, CANONICAL_PLAY_WIDTH, rng);
    for (const c of s.clouds) {
      if (c.style) seenStyles.add(c.style);
    }
    s.clouds.length = 0;
  }
  assert.equal(seenStyles.size, 8, `expected all 8 styles, got: ${[...seenStyles].join(', ')}`);

  // Swift Oni warning event forwards exact dragon style
  const warnSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 7 });
  warnSim.nextCloudTicks = 999;
  warnSim.clouds.push({
    id: 900,
    x: CANONICAL_PLAY_WIDTH + 88,
    y: 260,
    baseY: 260,
    kind: 'gale',
    phase: 0,
    speedMul: 1.7,
    scale: 0.88,
    warned: false,
    style: 'emerald',
  });
  const { events } = stepSimulation(warnSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(
    events.some((e) => e.type === 'cloud_warn' && e.style === 'emerald'),
    true,
    'cloud_warn must carry the approaching Swift dragon style'
  );

  // Zen mode remains completely serene
  const zenSim = createInitialState({ mode: 'zen', bestScore: 0, seed: 9 });
  zenSim.nextCloudTicks = 0;
  for (let i = 0; i < 30; i++) {
    stepSimulation(zenSim, false, CANONICAL_PLAY_WIDTH, rng);
  }
  assert.equal(zenSim.clouds.length, 0);
});

test('computeTitleDragonY preserves portrait baseline and centers landscape dragon in open sky', () => {
  // Portrait baseline unchanged (0.43 * WORLD_HEIGHT)
  assert.equal(computeTitleDragonY(390, 0), WORLD_HEIGHT * 0.43);

  // Landscape center stays between title crest (~33%) and Play cluster (~68%) across full bob
  assert.equal(computeTitleDragonY(1080, 0), WORLD_HEIGHT * 0.51);
  for (let tick = 0; tick < 500; tick += 7) {
    const yRatio = computeTitleDragonY(1080, tick) / WORLD_HEIGHT;
    assert.ok(
      yRatio >= 0.46 && yRatio <= 0.56,
      `landscape title dragon ratio ${yRatio.toFixed(3)} drifted outside open sky band`
    );
  }
});

test('Jade Cloud Rings reward streaks and open a Golden Gate worth double plus orbs on the 3rd ring', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 11 });
  s.stars = [];
  const dx = computeDragonX(CANONICAL_PLAY_WIDTH);

  // Thread 2 normal Jade Cloud Rings -> +4 each
  for (let i = 0; i < 2; i++) {
    s.rings.push({
      id: 100 + i,
      x: dx + 1,
      y: s.y,
      baseY: s.y,
      rx: 18,
      ry: 54,
      phase: 0,
      isGolden: false,
      passed: false,
    });
    const { events } = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    assert.equal(events.some((e) => e.type === 'ring_pass' && !e.isGolden && e.bonus === 4), true);
  }
  assert.equal(s.ringStreak, 2);
  assert.equal(s.ringsPassed, 2);

  // Next spawned ring should automatically be a Golden Gate!
  s.rings = [];
  s.nextRingTicks = 1;
  stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(s.rings.length, 1);
  assert.equal(s.rings[0].isGolden, true);
  assert.equal(s.rings[0].rx, 13);
  assert.equal(s.rings[0].ry, 41);
  const fresh = createInitialState({ mode: 'zen', bestScore: 0, seed: 2 });
  assert.ok(fresh.nextRingTicks >= 420);
  assert.ok(fresh.nextCometTicks >= 1560);
  assert.ok(fresh.nextLanternTicks >= 780);

  // Thread the Golden Gate -> +8 Light and +2 bonus Spirit Orbs
  s.rings[0].x = dx + 1;
  s.rings[0].baseY = s.y;
  s.rings[0].y = s.y;
  const beforeScore = s.score;
  const beforeOrbs = s.bonusOrbsEarned;
  const { events } = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(events.some((e) => e.type === 'ring_pass' && e.isGolden && e.bonus === 8), true);
  assert.equal(s.score, beforeScore + 8);
  assert.equal(s.bonusOrbsEarned, beforeOrbs + 2);
  assert.equal(s.goldenGatesPassed, 1);
  assert.equal(s.ringStreak, 0);
});

test('Comet catch bursts bonus Light and orbs', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 13 });
  s.stars = [];
  const dx = computeDragonX(CANONICAL_PLAY_WIDTH);

  // Catch a Shooting Star / Comet -> +4 Light + +3 bonus Orbs
  s.comet = { id: 201, x: dx, y: s.y, vx: -2, vy: 0.5, caught: false };
  const prevScore = s.score;
  const prevBonusOrbs = s.bonusOrbsEarned;
  const { events } = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(events.some((e) => e.type === 'comet_catch' && e.bonus === 4), true);
  assert.equal(s.score, prevScore + 4);
  assert.equal(s.bonusOrbsEarned, prevBonusOrbs + 3);
  assert.equal(s.cometsCaught, 1);
});

test('Rainbow Wild Orb completes a 5-match Harmony burst and grows tail while Oni Graze is Classic-only', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 15 });
  s.stars = [];
  const dx = computeDragonX(CANONICAL_PLAY_WIDTH);
  s.combo = ['#ffb347', '#ffb347', '#ffb347', '#ffb347'];
  s.stars.push({
    id: 300,
    x: dx,
    y: s.y,
    col: '#6ee7d8',
    phase: 0,
    pulled: false,
    isWild: true,
  });
  const { events } = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(events.some((e) => e.type === 'combo' && e.col === '#ffb347'), true);
  assert.equal(events.some((e) => e.type === 'tail_grow' && e.col === '#ffb347'), true);
  assert.equal(s.comboCount, 1);
  assert.equal(s.tailSegments.length, 1);

  // Oni Near-Miss Graze triggers after ~13s (tick >= 780) in Classic only
  s.tick = 800;
  s.safeTicks = 0;
  s.clouds = [
    {
      id: 301,
      x: dx,
      y: s.y + 42,
      baseY: s.y + 42,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    },
  ];
  const gRes = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(gRes.events.some((e) => e.type === 'graze' && e.bonus === 3), true);
  assert.equal(s.grazes, 1);
});

test('Celestial Ascent activates 2x scoring, Tail Lantern Burst clears nearby Oni, and integrity validates legitimate runs', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 19 });
  s.stars = [];
  s.tick = 2400;
  s.safeTicks = 0;
  const dx = computeDragonX(CANONICAL_PLAY_WIDTH);

  // Fill ascent charge with 2 rings + 2 harmony combos (6 total)
  s.ascentCharge = 5;
  s.rings.push({
    id: 400,
    x: dx + 1,
    y: s.y,
    baseY: s.y,
    rx: 18,
    ry: 54,
    phase: 0,
    isGolden: false,
    passed: false,
  });
  const startAscent = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(startAscent.events.some((e) => e.type === 'ascent_start'), true);
  assert.ok(s.ascentTicks > 0);
  assert.equal(s.ascentCount, 1);

  // Collecting an orb during Celestial Ascent scores 2x!
  s.stars.push({ id: 401, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false });
  const before = s.score;
  stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(s.score, before + 2);

  // Tail Lantern Burst fires on brisk sweep with 4+ tail segments and clears nearby Oni
  s.tailSegments = ['#ffb347', '#ff6f91', '#6ee7d8', '#ffb347'];
  s.peakTail = 4;
  s.totalStars = 40;
  s.score = 60;
  s.tailBurstCooldownTicks = 0;
  s.vy = -3.0;
  s.clouds = [
    {
      id: 402,
      x: dx + 110,
      y: s.y,
      baseY: s.y,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    },
  ];
  s.stars = [{ id: 403, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false }];
  const burstRes = stepSimulation(s, true, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(burstRes.events.some((e) => e.type === 'tail_burst'), true);
  assert.equal(s.clouds.length, 0, 'tail burst should clear the closest nearby Oni in Classic');
  assert.ok(s.tailBurstCooldownTicks > 0);

  // Legitimate run with new features passes integrity check
  const snap = createRunSnapshot(s, 0, 0);
  assert.equal(validateRunIntegrity(s, snap).valid, true);

  // Forged score exceeding new event bounds still fails integrity
  const forged = { ...s, score: s.score + 5000 };
  assert.equal(validateRunIntegrity(forged).valid, false);
});

test('100-point survival waves escalate duration and bonus, never stack, clear with shimmer, and give Zen ring flurries', () => {
  // Duration scales smoothly 12s -> 15s and clear bonus scales +10 -> +20
  assert.equal(getWaveDurationTicks(1), 720);
  assert.equal(getWaveDurationTicks(5), 900);
  assert.equal(getWaveDurationTicks(9), 900);
  assert.equal(getWaveClearBonus(1), 10);
  assert.equal(getWaveClearBonus(6), 20);
  assert.equal(getWaveClearBonus(12), 20);

  // Classic Wave 1 triggers at 100 points, runs warning -> active -> clear + shimmer -> breather -> idle
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 23 });
  s.stars = [];
  s.clouds = [];
  s.safeTicks = 9999; // keep alive throughout test
  s.score = 100;
  s.totalStars = 100;
  s.tick = 3000;

  // Even jumping past 250 does NOT stack a second wave while Wave 1 is active
  s.score = 260;
  let waveStarts = 0;
  let waveClears = 0;
  const stepOnce = () => {
    s.safeTicks = 9999;
    const { events } = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (events.some((e) => e.type === 'wave_start')) waveStarts += 1;
    if (events.some((e) => e.type === 'wave_clear')) waveClears += 1;
  };

  stepOnce();
  assert.equal(waveStarts, 1);
  assert.equal(s.wavePhase, 'warning');
  assert.equal(s.waveNumber, 1);

  // Advance through warning (90 ticks) into active
  for (let i = 0; i < 95; i++) stepOnce();
  assert.equal(s.wavePhase, 'active');
  assert.equal(waveStarts, 1, 'waves must not stack while already active');

  // Advance through active (720 ticks) to clear reward + golden shimmer + breather
  const scoreBeforeClear = s.score;
  for (let i = 0; i < 720; i++) stepOnce();
  assert.equal(waveClears, 1);
  assert.equal(s.wavesCleared, 1);
  assert.equal(s.wavePhase, 'breather');
  assert.ok(s.waveShimmerTicks > 0, 'golden shimmer should trigger on wave clear');
  assert.equal(s.score, scoreBeforeClear + 10);

  // Integrity check accepts cleared wave bonus
  assert.equal(validateRunIntegrity(s).valid, true);

  // Advance through breather (210 ticks) -> back to idle -> Wave 2 triggers cleanly at next tick
  for (let i = 0; i < 215; i++) stepOnce();
  assert.equal(s.waveNumber, 2);
  assert.equal(waveStarts, 2);

  // Zen mode launches a serene Bonus Ring Flurry with zero Oni enemies
  const z = createInitialState({ mode: 'zen', bestScore: 0, seed: 29 });
  z.stars = [];
  z.score = 100;
  z.totalStars = 100;
  z.tick = 3000;
  const zStart = stepSimulation(z, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(zStart.events.some((e) => e.type === 'wave_start' && e.isZen), true);
  for (let i = 0; i < 120; i++) {
    stepSimulation(z, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  }
  assert.equal(z.wavePhase, 'active');
  assert.equal(z.clouds.length, 0, 'Zen ring flurry must stay enemy-free');
  assert.ok(z.rings.length > 0, 'Zen ring flurry should spawn bonus Cloud Rings');
});

test('active 100-point waves double orb value until the wave ends and pass integrity checks', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 41 });
  s.clouds = [];
  s.safeTicks = 9999;
  s.tick = 3000;
  s.score = 100;
  s.totalStars = 100;
  s.wavePhase = 'active';
  s.waveNumber = 1;
  s.waveTimerTicks = 120;

  // Place a regular orb directly on the dragon position
  const dragonX = Math.round(CANONICAL_PLAY_WIDTH * 0.24);
  s.stars = [
    { id: 501, x: dragonX, y: s.y, col: '#ffb347', phase: 0, pulled: false },
  ];
  const scoreBeforeActiveOrb = s.score;
  const activeStep = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(activeStep.events.some((e) => e.type === 'star'), true);
  assert.equal(s.score - scoreBeforeActiveOrb, 2, 'orb must be worth 2x while a 100-point wave is active');

  // Verify wave_start emits the 2x Orbs label
  const startState = createInitialState({ mode: 'classic', bestScore: 0, seed: 43 });
  startState.stars = [];
  startState.clouds = [];
  startState.tick = 3000;
  startState.score = 100;
  startState.totalStars = 100;
  const startEv = stepSimulation(startState, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(startEv.events.some((e) => e.type === 'wave_start'), true);

  // Clear the active wave and verify orbs revert to 1x
  s.wavePhase = 'idle';
  s.waveTimerTicks = 0;
  s.wavesCleared = 1;
  s.stars = [
    { id: 502, x: dragonX, y: s.y, col: '#ffb347', phase: 0, pulled: false },
  ];
  const scoreBeforeIdleOrb = s.score;
  const idleStep = stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(idleStep.events.some((e) => e.type === 'star'), true);
  assert.equal(s.score - scoreBeforeIdleOrb, 1, 'orb must revert to 1x once the wave ends');

  assert.equal(validateRunIntegrity(s).valid, true);
});

test('Classic dragon fairness caps active dragons at 3 below 1000 (even in waves) and steps up to 4 at 1000+', () => {
  const d600 = getDifficultyParams(600, CANONICAL_PLAY_WIDTH);
  const d999 = getDifficultyParams(999, CANONICAL_PLAY_WIDTH);
  const d1000 = getDifficultyParams(1000, CANONICAL_PLAY_WIDTH);

  assert.equal(d600.maxActiveDragons, 3);
  assert.equal(d999.maxActiveDragons, 3);
  assert.equal(d1000.maxActiveDragons, 4);
  assert.ok(d999.minGateGap >= 134, 'below 1000 gate gap must remain generous');
  assert.equal(d1000.minGateGap, 118, '1000+ gate gap tightens slightly yet stays playable');
  assert.ok(d1000.cloudMinDelay < d999.cloudMinDelay, '1000+ allows slightly brisker spawn cadence');
  assert.ok(d1000.speedFactor > d999.speedFactor, '1000+ steps up pace slightly');

  // Even during an active 100-point Classic wave below 1000, active count never exceeds 3
  const w = createInitialState({ mode: 'classic', bestScore: 0, seed: 31 });
  w.score = 600;
  w.wavePhase = 'active';
  w.waveNumber = 6;
  w.waveTimerTicks = 600;
  w.clouds = [
    { id: 1, x: 180, y: 140, baseY: 140, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
    { id: 2, x: 240, y: 310, baseY: 310, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
  ];
  w.nextCloudTicks = 1;
  // Roll a 3-dragon wave while only 1 slot remains -> must downgrade to 1 dragon (total 3)
  stepSimulation(w, false, CANONICAL_PLAY_WIDTH, () => 0.01);
  assert.equal(w.clouds.filter((c) => c.x > -40).length, 3);

  // At 3 active dragons, next spawn defers instead of stacking a 4th dragon
  w.nextCloudTicks = 1;
  stepSimulation(w, false, CANONICAL_PLAY_WIDTH, () => 0.01);
  assert.equal(w.clouds.filter((c) => c.x > -40).length, 3);
  assert.ok(w.nextCloudTicks > 1);

  // At 1000+, a 4th dragon slot is allowed
  const hi = createInitialState({ mode: 'classic', bestScore: 0, seed: 37 });
  hi.score = 1050;
  hi.clouds = [
    { id: 10, x: 120, y: 140, baseY: 140, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
    { id: 11, x: 210, y: 290, baseY: 290, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
    { id: 12, x: 300, y: 430, baseY: 430, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true },
  ];
  hi.nextCloudTicks = 1;
  stepSimulation(hi, false, CANONICAL_PLAY_WIDTH, () => 0.9);
  assert.equal(hi.clouds.filter((c) => c.x > -40).length, 4);
});

test('Classic 100-point waves step up every 200 points and plateau safely at 1,000 points', () => {
  assert.equal(getClassicWaveTier(100), 0);
  assert.equal(getClassicWaveTier(199), 0);
  assert.equal(getClassicWaveTier(200), 1);
  assert.equal(getClassicWaveTier(400), 2);
  assert.equal(getClassicWaveTier(600), 3);
  assert.equal(getClassicWaveTier(800), 4);
  assert.equal(getClassicWaveTier(1000), 5);
  assert.equal(getClassicWaveTier(2400), 5);

  const t100 = getClassicWaveTuning(100);
  const t400 = getClassicWaveTuning(400);
  const t800 = getClassicWaveTuning(800);
  const t1000 = getClassicWaveTuning(1000);
  const t3000 = getClassicWaveTuning(3000);

  assert.ok(t400.speedBoost > t100.speedBoost && t800.speedBoost > t400.speedBoost && t1000.speedBoost > t800.speedBoost);
  assert.ok(t400.galeBonus > t100.galeBonus && t1000.galeBonus > t400.galeBonus);
  assert.ok(t400.swiftAimBonus > t100.swiftAimBonus && t1000.swiftAimBonus > t400.swiftAimBonus);
  assert.ok(t400.delayMul < t100.delayMul && t1000.delayMul < t400.delayMul);
  assert.ok(t1000.minDelay >= 38, 'wave spawn delay floor stays playable');
  assert.deepEqual(t3000, t1000, 'wave tuning plateaus cleanly at 1,000 points');
});

test('Mythical enemies unlock strictly at 500, 750, 1000, 1500, and 2000 Light', () => {
  assert.deepEqual(getUnlockedMythicalEnemies(0), []);
  assert.deepEqual(getUnlockedMythicalEnemies(499), []);
  assert.deepEqual(getUnlockedMythicalEnemies(500), ['crow']);
  assert.deepEqual(getUnlockedMythicalEnemies(749), ['crow']);
  assert.deepEqual(getUnlockedMythicalEnemies(750), ['crow', 'moth']);
  assert.deepEqual(getUnlockedMythicalEnemies(999), ['crow', 'moth']);
  assert.deepEqual(getUnlockedMythicalEnemies(1000), ['crow', 'moth', 'carp']);
  assert.deepEqual(getUnlockedMythicalEnemies(1499), ['crow', 'moth', 'carp']);
  assert.deepEqual(getUnlockedMythicalEnemies(1500), ['crow', 'moth', 'carp', 'crane']);
  assert.deepEqual(getUnlockedMythicalEnemies(1999), ['crow', 'moth', 'carp', 'crane']);
  assert.deepEqual(getUnlockedMythicalEnemies(2000), ['crow', 'moth', 'carp', 'crane', 'kirin']);
  assert.deepEqual(getUnlockedMythicalEnemies(5000), ['crow', 'moth', 'carp', 'crane', 'kirin']);

  // Zen mode stays strictly enemy-free even past 2,000 Light
  const zen = createInitialState({ mode: 'zen', bestScore: 0, seed: 41 });
  zen.score = 2600;
  zen.nextCloudTicks = 1;
  for (let t = 0; t < 40; t++) {
    stepSimulation(zen, false, CANONICAL_PLAY_WIDTH, () => 0.05);
  }
  assert.equal(zen.clouds.length, 0);

  // Max-1 Eclipse Kirin guard & strict 4-enemy cap at 2,000+ Light
  const hi = createInitialState({ mode: 'classic', bestScore: 0, seed: 43 });
  hi.score = 2200;
  hi.clouds = [
    {
      id: 1,
      x: 520,
      y: 260,
      baseY: 260,
      kind: 'kirin',
      phase: 0,
      speedMul: 1.16,
      scale: 1.06,
      warned: true,
      spawnX: CANONICAL_PLAY_WIDTH + 72,
      age: 0,
    },
  ];
  hi.nextCloudTicks = 1;
  // rng() = 0.99 picks the last element of pool; with kirin excluded, must pick 'crane' instead of a 2nd kirin
  let pickStep = 0;
  const rngSeq = [0.99, 0.01, 0.99, 0.5, 0.5, 0.5, 0.5];
  stepSimulation(hi, false, CANONICAL_PLAY_WIDTH, () => {
    const val = rngSeq[pickStep] ?? 0.5;
    pickStep += 1;
    return val;
  });
  assert.equal(hi.clouds.filter((c) => c.kind === 'kirin').length, 1);
  assert.ok(hi.clouds.length <= 4);
});

test('Mythical enemies execute distinct non-homing movement patterns', () => {
  // 1. Cinder Crow: smooth swooping arc
  const crowSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 51 });
  crowSim.score = 600;
  crowSim.safeTicks = 500;
  crowSim.nextCloudTicks = 9999;
  crowSim.clouds = [
    {
      id: 1,
      x: 900,
      y: 200,
      baseY: 200,
      kind: 'crow',
      phase: 0,
      speedMul: 1.22,
      scale: 1,
      warned: true,
      dir: 1,
      spawnX: 900,
      age: 0,
    },
  ];
  let crowMaxDelta = 0;
  for (let i = 0; i < 120; i++) {
    stepSimulation(crowSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (crowSim.clouds[0]) {
      crowMaxDelta = Math.max(crowMaxDelta, crowSim.clouds[0].y - 200);
    }
  }
  assert.ok(crowMaxDelta > 50, 'Cinder Crow must execute a clear downward swoop arc');

  // 2. Spirit Moth: double-wave flutter above & below baseY
  const mothSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 52 });
  mothSim.score = 800;
  mothSim.safeTicks = 500;
  mothSim.nextCloudTicks = 9999;
  mothSim.clouds = [
    {
      id: 2,
      x: 700,
      y: 260,
      baseY: 260,
      kind: 'moth',
      phase: 0,
      speedMul: 0.94,
      scale: 1.02,
      warned: true,
      spawnX: 700,
      age: 0,
    },
  ];
  let mothMinY = Infinity;
  let mothMaxY = -Infinity;
  for (let i = 0; i < 160; i++) {
    stepSimulation(mothSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (mothSim.clouds[0]) {
      mothMinY = Math.min(mothMinY, mothSim.clouds[0].y);
      mothMaxY = Math.max(mothMaxY, mothSim.clouds[0].y);
    }
  }
  assert.ok(mothMaxY - mothMinY > 85, 'Spirit Moth must flutter widely across its double wave');

  // 3. Tempest Carp: parabolic upward sky leap
  const carpSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 53 });
  carpSim.score = 1100;
  carpSim.safeTicks = 500;
  carpSim.nextCloudTicks = 9999;
  carpSim.clouds = [
    {
      id: 3,
      x: 900,
      y: WORLD_HEIGHT - 130,
      baseY: WORLD_HEIGHT - 130,
      kind: 'carp',
      phase: 0,
      speedMul: 1.14,
      scale: 1.04,
      warned: true,
      dir: -1,
      spawnX: 900,
      age: 0,
    },
  ];
  let carpMinY = Infinity;
  for (let i = 0; i < 130; i++) {
    stepSimulation(carpSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (carpSim.clouds[0]) {
      carpMinY = Math.min(carpMinY, carpSim.clouds[0].y);
    }
  }
  assert.ok(WORLD_HEIGHT - 130 - carpMinY > 120, 'Tempest Carp must leap high along its parabolic arc');

  // 4. Mirror Crane: hovers with crimson telegraph, locks altitude once, then darts straight without homing
  const craneSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 54 });
  craneSim.score = 1600;
  craneSim.safeTicks = 500;
  craneSim.nextCloudTicks = 9999;
  craneSim.y = 180;
  const triggerX = CANONICAL_PLAY_WIDTH * 0.72 + 2;
  craneSim.clouds = [
    {
      id: 4,
      x: triggerX,
      y: 340,
      baseY: 340,
      kind: 'crane',
      phase: 0,
      speedMul: 1.18,
      scale: 1.04,
      warned: false,
      hoverTicks: 0,
      darted: false,
      spawnX: CANONICAL_PLAY_WIDTH + 72,
      age: 0,
    },
  ];
  const { events: warnEvents } = stepSimulation(craneSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  const crane = craneSim.clouds[0];
  assert.ok(crane, 'Mirror Crane should remain active');
  assert.equal(crane.warned, true);
  assert.equal(crane.aimLocked, true);
  assert.ok((crane.hoverTicks ?? 0) > 0, 'Mirror Crane must enter hover telegraph');
  assert.ok(warnEvents.some((e) => e.type === 'cloud_warn'));
  const hoverX = crane.x;
  const lockedAlt = crane.baseY;
  // Move player far away during hover & dart — crane must NEVER re-aim or home
  craneSim.y = 460;
  for (let i = 0; i < 34; i++) {
    stepSimulation(craneSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  }
  assert.equal(craneSim.clouds[0].x, hoverX, 'Mirror Crane pauses horizontally while hovering');
  assert.equal(craneSim.clouds[0].darted, true, 'Mirror Crane begins straight dart after hover');
  assert.equal(craneSim.clouds[0].baseY, lockedAlt, 'Mirror Crane never re-homes altitude during hover');
  stepSimulation(craneSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.ok(craneSim.clouds[0].x < hoverX - 5, 'Mirror Crane darts swiftly left after hover');
  assert.equal(craneSim.clouds[0].y, lockedAlt, 'Mirror Crane darts along a straight locked altitude');

  // 5. Eclipse Kirin: bounding hops strictly above/at baseY
  const kirinSim = createInitialState({ mode: 'classic', bestScore: 0, seed: 55 });
  kirinSim.score = 2100;
  kirinSim.safeTicks = 500;
  kirinSim.nextCloudTicks = 9999;
  kirinSim.clouds = [
    {
      id: 5,
      x: 750,
      y: 340,
      baseY: 340,
      kind: 'kirin',
      phase: 0,
      speedMul: 1.16,
      scale: 1.06,
      warned: true,
      spawnX: 750,
      age: 0,
    },
  ];
  let kirinMinY = Infinity;
  let kirinMaxY = -Infinity;
  for (let i = 0; i < 120; i++) {
    stepSimulation(kirinSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (kirinSim.clouds[0]) {
      kirinMinY = Math.min(kirinMinY, kirinSim.clouds[0].y);
      kirinMaxY = Math.max(kirinMaxY, kirinSim.clouds[0].y);
    }
  }
  assert.ok(kirinMaxY <= 340.001, 'Eclipse Kirin only bounds upward from its stride baseline');
  assert.ok(340 - kirinMinY > 55, 'Eclipse Kirin leaps cleanly across its crowned stride');
});

test('Dragon tribes start with 5 core tribes and unlock Bronze, Cobalt, and Rose at 200, 300, and 400 Light', () => {
  const core5 = ['indigo', 'crimson', 'teal', 'emerald', 'plum'];
  assert.deepEqual(getUnlockedOniStyles(0), core5);
  assert.deepEqual(getUnlockedOniStyles(100), core5);
  assert.deepEqual(getUnlockedOniStyles(199), core5);
  assert.deepEqual(getUnlockedOniStyles(200), [...core5, 'bronze']);
  assert.deepEqual(getUnlockedOniStyles(299), [...core5, 'bronze']);
  assert.deepEqual(getUnlockedOniStyles(300), [...core5, 'bronze', 'cobalt']);
  assert.deepEqual(getUnlockedOniStyles(399), [...core5, 'bronze', 'cobalt']);
  assert.deepEqual(getUnlockedOniStyles(400), [...core5, 'bronze', 'cobalt', 'rose']);
  assert.deepEqual(getUnlockedOniStyles(1000), [...core5, 'bronze', 'cobalt', 'rose']);

  const collectSpawnedStyles = (score: number): Set<string> => {
    const seen = new Set<string>();
    const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 77 });
    s.score = score;
    let rState = 0x9e3779b9;
    const rng = () => {
      rState = (rState * 1664525 + 1013904223) >>> 0;
      return rState / 0x100000000;
    };
    for (let i = 0; i < 300; i++) {
      s.safeTicks = 120;
      s.nextCloudTicks = 1;
      stepSimulation(s, false, CANONICAL_PLAY_WIDTH, rng);
      for (const c of s.clouds) {
        if (c.style) seen.add(c.style);
      }
      s.clouds.length = 0;
    }
    return seen;
  };

  const early = collectSpawnedStyles(150);
  assert.equal(early.size, 5);
  assert.ok(!early.has('bronze') && !early.has('cobalt') && !early.has('rose'));

  const at200 = collectSpawnedStyles(200);
  assert.equal(at200.size, 6);
  assert.ok(at200.has('bronze') && !at200.has('cobalt') && !at200.has('rose'));

  const at300 = collectSpawnedStyles(300);
  assert.equal(at300.size, 7);
  assert.ok(at300.has('bronze') && at300.has('cobalt') && !at300.has('rose'));

  const at400 = collectSpawnedStyles(400);
  assert.equal(at400.size, 8);
  assert.ok(at400.has('bronze') && at400.has('cobalt') && at400.has('rose'));
});
