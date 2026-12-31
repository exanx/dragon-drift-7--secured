import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDragonX, createInitialState, createRunSnapshot, stepSimulation } from './rules';
import {
  ActiveTaskState,
  BLUE_ORB_COL,
  createActiveTask,
  createModifierForTask,
  formatTaskProgress,
  getEffectiveModifiers,
  getTaskDef,
  pickNextTask,
  RED_ORB_COL,
  SLOW_MO_DURATION_TICKS,
  YELLOW_ORB_COL,
} from './tasks';

test('no perk triggers from score alone until 50 lights are collected, then alternates at 50/100/150/200 lights', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 42 });
  const dx = computeDragonX(360);
  s.stars = [];

  // Reaching 50+ score without 50 lights collected must NOT offer a perk
  s.score = 120;
  s.totalStars = 12;
  s.stars.push({ id: 99, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
  const rNoPerk = stepSimulation(s, false, 360, () => 0.1);
  assert.equal(s.totalStars, 13);
  assert.equal(s.activeTask, null, 'score >= 50 alone must not trigger a random perk');
  assert.equal(rNoPerk.events.some((e) => e.type === 'task_start'), false);

  const currentTask = () => s.activeTask as ActiveTaskState | null;

  // Cross 50 lights collected -> Quick Spark perk offered
  s.totalStars = 49;
  s.stars.push({ id: 1, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
  const r50 = stepSimulation(s, false, 360, () => 0.1);
  assert.equal(s.totalStars, 50);
  assert.equal(currentTask()?.tier, 'spark');
  assert.equal(currentTask()?.milestoneScore, 50);
  assert.equal(s.nextTaskMilestone, 100);
  assert.equal(r50.events.some((e) => e.type === 'task_start' && e.tier === 'spark'), true);

  // Activate a trial modifier early to prove 100/200 replaces it cleanly
  s.activeTrialMod = createModifierForTask('golden_calm', s.score);

  // Cross 100 lights -> Sky Trial perk replaces task and resets previous modifier
  s.totalStars = 99;
  s.stars.push({ id: 2, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
  const r100 = stepSimulation(s, false, 360, () => 0.2);
  assert.equal(s.totalStars, 100);
  assert.equal(currentTask()?.tier, 'trial');
  assert.equal(currentTask()?.milestoneScore, 100);
  assert.equal(s.activeTrialMod, null);
  assert.equal(s.nextTaskMilestone, 150);
  assert.equal(r100.events.some((e) => e.type === 'task_start' && e.tier === 'trial'), true);

  // Cross 150 lights -> Quick Spark again, coexists with active trial modifier
  s.activeTrialMod = createModifierForTask('azure_rush', s.score);
  s.totalStars = 149;
  s.stars.push({ id: 3, x: dx, y: s.y, col: BLUE_ORB_COL, phase: 0, pulled: false });
  stepSimulation(s, false, 360, () => 0.3);
  assert.equal(currentTask()?.tier, 'spark');
  assert.equal(currentTask()?.milestoneScore, 150);
  assert.equal(s.activeTrialMod?.id, 'azure_rush', '150-light Spark should coexist with active Trial modifier');

  // Cross 200 lights -> Sky Trial resets/replaces previous Trial modifier
  s.totalStars = 199;
  s.stars.push({ id: 4, x: dx, y: s.y, col: RED_ORB_COL, phase: 0, pulled: false });
  stepSimulation(s, false, 360, () => 0.4);
  assert.equal(currentTask()?.tier, 'trial');
  assert.equal(currentTask()?.milestoneScore, 200);
  assert.equal(s.activeTrialMod, null, '200-light Trial should reset previous Trial modifier');
});

test('Zen mode never spawns Classic-only perks (close_call, pure_flight)', () => {
  for (let i = 0; i < 60; i++) {
    const r = (i % 10) / 10;
    const spark = pickNextTask('spark', 'zen', null, null, 50, () => r);
    const trial = pickNextTask('trial', 'zen', null, null, 100, () => r);
    assert.notEqual(spark.id, 'close_call');
    assert.notEqual(trial.id, 'pure_flight');
  }
});

test('Optional perks can be ignored quietly and auto-expire with zero penalty', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 7 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.lives = 3;
  s.combo = [BLUE_ORB_COL];
  s.activeTask = createActiveTask(getTaskDef('quick_bite'), 50, () => 0.5);

  // Collecting off-color orbs while progress === 0 emits no reset flash or task_reset event
  s.stars = [{ id: 1, x: dx, y: s.y, col: BLUE_ORB_COL, phase: 0, pulled: false }];
  const quietRes = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 0);
  assert.equal(s.activeTask?.resetFlashTicks, undefined);
  assert.equal(quietRes.events.some((e) => e.type === 'task_reset'), false);

  // Fast-forward until expiresTicks hits 0 -> clears silently with no score/life/combo loss
  const scoreBeforeExpiry = s.score;
  const livesBeforeExpiry = s.lives;
  const comboBeforeExpiry = s.combo.length;
  const remaining = s.activeTask!.expiresTicks;
  let sawExpire = false;
  for (let t = 0; t < remaining; t++) {
    s.stars = [];
    s.clouds = [];
    const r = stepSimulation(s, false, 360, () => 0.5);
    if (r.events.some((e) => e.type === 'task_expire' && e.id === 'quick_bite')) {
      sawExpire = true;
    }
  }
  assert.equal(sawExpire, true);
  assert.equal(s.activeTask, null);
  assert.equal(s.score, scoreBeforeExpiry);
  assert.equal(s.lives, livesBeforeExpiry);
  assert.equal(s.combo.length, comboBeforeExpiry);
});

test('Quick Bite awards +10 bonus pts for 3 Yellow orbs in a row and resets on other colors', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 3 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.stars = [];
  s.activeTask = createActiveTask(getTaskDef('quick_bite'), 50, () => 0.5);

  // Eat 2 Yellow then 1 Blue -> streak resets with flash/event
  s.stars.push({ id: 1, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
  stepSimulation(s, false, 360, () => 0.5);
  s.stars.push({ id: 2, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 2);

  s.stars.push({ id: 3, x: dx, y: s.y, col: BLUE_ORB_COL, phase: 0, pulled: false });
  const resetRes = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 0);
  assert.ok((s.activeTask?.resetFlashTicks ?? 0) > 0);
  assert.equal(resetRes.events.some((e) => e.type === 'task_reset'), true);

  // Eat 3 Yellow in a row -> +3 orbs +10 Quick Bite bonus = +13 pts total (Harmony now triggers at 5)
  const before = s.score;
  for (let i = 0; i < 3; i++) {
    s.stars.push({ id: 10 + i, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.activeTask, null);
  assert.equal(s.score, before + 3 + 10);
  assert.equal(s.tasksCompleted, 1);
});

test('All collecting perks strictly require consecutive in-a-row orbs', () => {
  const dx = computeDragonX(360);

  const cases: Array<{
    id: 'speed_sip' | 'golden_calm' | 'azure_rush' | 'heavy_scales' | 'golden_only' | 'featherlight';
    goodCol: string;
    goodIsCloud?: boolean;
    badCol: string;
    badIsCloud?: boolean;
  }> = [
    { id: 'speed_sip', goodCol: BLUE_ORB_COL, badCol: YELLOW_ORB_COL },
    { id: 'golden_calm', goodCol: YELLOW_ORB_COL, badCol: RED_ORB_COL },
    { id: 'azure_rush', goodCol: BLUE_ORB_COL, badCol: YELLOW_ORB_COL },
    { id: 'heavy_scales', goodCol: RED_ORB_COL, badCol: BLUE_ORB_COL },
    { id: 'golden_only', goodCol: YELLOW_ORB_COL, badCol: BLUE_ORB_COL },
    { id: 'featherlight', goodCol: BLUE_ORB_COL, goodIsCloud: true, badCol: YELLOW_ORB_COL, badIsCloud: false },
  ];

  for (const c of cases) {
    const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 11 });
    s.totalStars = 100;
    s.nextTaskMilestone = 150;
    s.activeTask = createActiveTask(getTaskDef(c.id), 100, () => 0.5);

    // Collect 2 matching orbs in a row
    for (let i = 0; i < 2; i++) {
      s.stars = [
        { id: i + 1, x: dx, y: s.y, col: c.goodCol as typeof BLUE_ORB_COL, phase: 0, pulled: false, isCloud: c.goodIsCloud },
      ];
      stepSimulation(s, false, 360, () => 0.5);
    }
    assert.equal(s.activeTask?.progress, 2, `${c.id} should advance on matching orb`);

    // One off-color orb breaks the streak back to 0
    s.stars = [
      { id: 99, x: dx, y: s.y, col: c.badCol as typeof BLUE_ORB_COL, phase: 0, pulled: false, isCloud: c.badIsCloud },
    ];
    const r = stepSimulation(s, false, 360, () => 0.5);
    assert.equal(s.activeTask?.progress, 0, `${c.id} must reset to 0 on non-matching orb`);
    assert.equal(r.events.some((e) => e.type === 'task_reset' && e.id === c.id), true);
  }
});

test('Cold Streak rewards +10 after 8s avoiding Blue orbs and resets cleanly only after 0.5s progress', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 5 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.stars = [];
  s.activeTask = createActiveTask(getTaskDef('cold_streak'), 50, () => 0.5);

  // Early Blue orb (< 0.5s) resets quietly without task_reset event
  for (let t = 0; t < 10; t++) {
    s.stars = [];
    stepSimulation(s, false, 360, () => 0.5);
  }
  s.stars = [{ id: 99, x: dx, y: s.y, col: BLUE_ORB_COL, phase: 0, pulled: false }];
  const quiet = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 0);
  assert.equal(quiet.events.some((e) => e.type === 'task_reset'), false);

  // Advance 3s (180 ticks) then hit Blue -> resets with task_reset event
  for (let t = 0; t < 180; t++) {
    s.stars = [];
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.activeTask?.progress, 180);
  assert.equal(formatTaskProgress(s.activeTask!), '3/8s');

  s.stars = [{ id: 1, x: dx, y: s.y, col: BLUE_ORB_COL, phase: 0, pulled: false }];
  const loud = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 0);
  assert.equal(loud.events.some((e) => e.type === 'task_reset'), true);

  // Wait full 8s (480 ticks) -> completes with +10 bonus
  for (let t = 0; t < 480; t++) {
    s.stars = [];
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.activeTask, null);
  assert.equal(s.score, 62); // 50 + 2 blue orbs + 10 bonus
});

test('High Flyer activates Updraft +15% score buff and keeps score strictly integer', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 8 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.activeTask = createActiveTask(getTaskDef('high_flyer'), 50, () => 0.5);

  for (let t = 0; t < 360; t++) {
    s.y = 140;
    s.vy = 0;
    s.stars = [];
    stepSimulation(s, true, 360, () => 0.5);
    if (!s.activeTask) break;
  }
  assert.equal(s.activeTask, null);
  assert.equal(s.activeSparkBuff?.id, 'updraft');
  assert.equal(getEffectiveModifiers(s).scoreMul, 1.15);

  // Eating 10 orbs with 1.15x should accumulate to +11 integer pts (leaving 0.5 fraction)
  s.scoreFrac = 0;
  const start = s.score;
  for (let i = 0; i < 10; i++) {
    s.combo = [];
    s.stars = [{ id: 100 + i, x: dx, y: s.y, col: i % 2 === 0 ? YELLOW_ORB_COL : RED_ORB_COL, phase: 0, pulled: false }];
    stepSimulation(s, false, 360, () => 0.5);
    assert.equal(Number.isInteger(s.score), true, 'score must stay an exact integer for Firestore rules');
  }
  assert.equal(s.score - start, 11);
});

test('Close Call grants 2s Slow-Mo pulse after 2 near-misses in Classic mode', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 12 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.safeTicks = 0;
  s.stars = [];
  s.clouds = [];
  s.activeTask = createActiveTask(getTaskDef('close_call'), 50, () => 0.5);

  for (let i = 0; i < 2; i++) {
    s.clouds.push({
      id: 10 + i,
      x: dx,
      y: s.y + 42, // Outside hitY (23) but inside near-miss halo (23..69)
      baseY: s.y + 42,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.activeTask, null);
  assert.equal(s.slowMoTicks, SLOW_MO_DURATION_TICKS);
  assert.ok(getEffectiveModifiers(s).speedMul < 0.85);
});

test('Greedy Grab rewards +15 bonus Spirit Orbs and resets when an orb is missed', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 15 });
  const dx = computeDragonX(360);
  s.score = 50;
  s.totalStars = 50;
  s.nextTaskMilestone = 100;
  s.activeTask = createActiveTask(getTaskDef('greedy_grab'), 50, () => 0.5);
  s.stars = [{ id: 1, x: dx, y: s.y, col: YELLOW_ORB_COL, phase: 0, pulled: false }];
  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 1);

  // One orb slips off left edge -> resets streak
  s.stars = [{ id: 2, x: -33, y: s.y, col: RED_ORB_COL, phase: 0, pulled: false }];
  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.activeTask?.progress, 0);

  // Eat 5 orbs cleanly -> +15 bonusOrbsEarned folded into RunSnapshot
  for (let i = 0; i < 5; i++) {
    s.stars = [{ id: 20 + i, x: dx, y: s.y, col: i % 2 === 0 ? YELLOW_ORB_COL : BLUE_ORB_COL, phase: 0, pulled: false }];
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.activeTask, null);
  assert.equal(s.bonusOrbsEarned, 15);
  const snap = createRunSnapshot(s, 0);
  assert.ok(snap.orbsEarned >= s.totalStars + 15);
});

test('Sky Trials apply Featherlight size reduction, Heavy Scales magnet, Golden Only 2x orbs, and Pure Flight Shield', () => {
  const dx = computeDragonX(360);

  // Featherlight: 5 Cloud orbs in a row -> 0.80 dragon & hitbox scale without breaking Harmony chain
  const fl = createInitialState({ mode: 'classic', bestScore: 0, seed: 20 });
  fl.score = 100;
  fl.totalStars = 100;
  fl.nextTaskMilestone = 150;
  fl.combo = [YELLOW_ORB_COL, YELLOW_ORB_COL];
  fl.activeTask = createActiveTask(getTaskDef('featherlight'), 100, () => 0.5);
  for (let i = 0; i < 5; i++) {
    fl.stars = [{ id: 1 + i, x: dx, y: fl.y, col: BLUE_ORB_COL, phase: 0, pulled: false, isCloud: true }];
    stepSimulation(fl, false, 360, () => 0.5);
  }
  assert.equal(fl.activeTask, null);
  assert.equal(fl.combo.length, 2, 'Cloud orbs must not break active Harmony chain');
  assert.equal(getEffectiveModifiers(fl).dragonScale, 0.8);
  assert.equal(getEffectiveModifiers(fl).hitboxScale, 0.8);

  // Heavy Scales: 6 Red orbs in a row -> larger dragon + magnet active
  const hs = createInitialState({ mode: 'classic', bestScore: 0, seed: 21 });
  hs.score = 100;
  hs.totalStars = 100;
  hs.nextTaskMilestone = 150;
  hs.activeTask = createActiveTask(getTaskDef('heavy_scales'), 100, () => 0.5);
  for (let i = 0; i < 6; i++) {
    hs.stars = [{ id: 10 + i, x: dx, y: hs.y, col: RED_ORB_COL, phase: 0, pulled: false }];
    stepSimulation(hs, false, 360, () => 0.5);
  }
  assert.equal(hs.activeTrialMod?.id, 'heavy_scales');
  assert.equal(getEffectiveModifiers(hs).magnetActive, true);
  assert.equal(getEffectiveModifiers(hs).dragonScale, 1.15);

  // Golden Only: 5 Yellow orbs in a row -> 2x orb value for next 100 pts
  const go = createInitialState({ mode: 'classic', bestScore: 0, seed: 22 });
  go.score = 100;
  go.totalStars = 100;
  go.nextTaskMilestone = 150;
  go.activeTask = createActiveTask(getTaskDef('golden_only'), 100, () => 0.5);
  for (let i = 0; i < 5; i++) {
    go.stars = [{ id: 20 + i, x: dx, y: go.y, col: YELLOW_ORB_COL, phase: 0, pulled: false }];
    stepSimulation(go, false, 360, () => 0.5);
  }
  assert.equal(go.activeTrialMod?.id, 'golden_only');
  assert.equal(getEffectiveModifiers(go).orbValueMul, 2);
  const scoreBefore2x = go.score;
  go.stars = [{ id: 99, x: dx, y: go.y, col: BLUE_ORB_COL, phase: 0, pulled: false }];
  stepSimulation(go, false, 360, () => 0.5);
  assert.equal(go.score - scoreBefore2x, 2);

  // Pure Flight: 15s without forbidden color -> grants Shield that blocks a storm cloud hit
  const pf = createInitialState({ mode: 'classic', bestScore: 0, seed: 23 });
  pf.score = 100;
  pf.totalStars = 100;
  pf.nextTaskMilestone = 150;
  pf.activeTask = createActiveTask(getTaskDef('pure_flight'), 100, () => 0.1);
  for (let t = 0; t < 15 * 60; t++) {
    pf.stars = [];
    pf.clouds = [];
    stepSimulation(pf, false, 360, () => 0.5);
  }
  assert.equal(pf.activeTask, null);
  assert.equal(pf.shieldCharges, 1);

  pf.safeTicks = 0;
  pf.lives = 1;
  pf.tailSegments = [YELLOW_ORB_COL];
  pf.clouds = [{ id: 1, x: dx, y: pf.y, baseY: pf.y, kind: 'mist', phase: 0, speedMul: 1, scale: 1, warned: true }];
  const blockRes = stepSimulation(pf, false, 360, () => 0.5);
  assert.equal(pf.shieldCharges, 0);
  assert.equal(pf.lives, 1, 'Shield should absorb the storm cloud hit without losing a heart');
  assert.equal(pf.gameOver, false);
  assert.equal(pf.tailSegments.length, 1);
  assert.equal(blockRes.events.some((e) => e.type === 'shield_block'), true);
});
