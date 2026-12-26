import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRunRecordUpdate,
  computeDragonX,
  computeFairCloudY,
  computePlayfieldOriginX,
  computeTitleDragonY,
  computeViewportLayout,
  createInitialState,
  createRunSnapshot,
  getDifficultyParams,
  getMilestoneForScore,
  getNewlyUnlockedSkin,
  isSkinUnlocked,
  reviveSimulation,
  sampleTrail,
  stepSimulation,
} from './rules';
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

test('star pickup increments score, triggers 3-match Harmony bonus, and grows tail at 10 stars', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 7 });
  s.stars = [];
  const dx = computeDragonX(360);

  // Collect 3 matching amber stars -> 3 base + 5 harmony = 8 score
  for (let i = 0; i < 3; i++) {
    s.stars.push({ id: i + 1, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.score, 8);
  assert.equal(s.comboCount, 1);
  assert.equal(s.combo.length, 0);

  // Collect 7 more alternating stars -> total 10 stars grows 1 tail segment
  for (let i = 0; i < 7; i++) {
    const col = i % 2 === 0 ? '#ff6f91' : '#6ee7d8';
    s.stars.push({ id: 10 + i, x: dx, y: s.y, col, phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.totalStars, 10);
  assert.equal(s.tailSegments.length, 1);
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
  assert.ok(d9000.speedFactor <= 2.85, 'speedFactor should remain safely capped');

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
  s.score = 350;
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
