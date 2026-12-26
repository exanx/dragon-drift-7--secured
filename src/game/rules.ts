import {
  BLUE_ORB_COL,
  createModifierForTask,
  getEffectiveModifiers,
  MAX_SHIELD_CHARGES,
  pickNextTask,
  RED_ORB_COL,
  SLOW_MO_DURATION_TICKS,
  TASK_TOAST_DURATION_TICKS,
  YELLOW_ORB_COL,
} from './tasks';
import {
  CANONICAL_PLAY_WIDTH,
  CloudKind,
  COMBO_LENGTH,
  DRAGON_MAX_Y,
  DRAGON_MIN_Y,
  DRAGON_SKINS,
  DragonSkin,
  DragonSkinId,
  GameEvent,
  GameMode,
  MAGNET_DURATION_TICKS,
  MAX_LIVES,
  ONI_STYLE_IDS,
  ORB_COLORS,
  OrbColor,
  PersistentStats,
  REVIVE_CLEAR_RADIUS,
  REVIVE_SAFE_TICKS,
  RunSnapshot,
  SAFE_DURATION_TICKS,
  SCORE_MILESTONES,
  SimState,
  SkyPalette,
  StarOrb,
  STARS_PER_TAIL_SEGMENT,
  StormCloud,
  WeatherKind,
  WORLD_HEIGHT,
} from './types';

export type RngFn = () => number;

export function createInitialState(options: {
  mode: GameMode;
  bestScore: number;
  worldWidth?: number;
  seed?: number;
}): SimState {
  const trail = new Array<number>(280).fill(290);
  const w = CANONICAL_PLAY_WIDTH;
  const openingOrbs: StarOrb[] = [
    {
      id: 1,
      x: w * 0.66,
      y: 255,
      col: '#ffb347',
      phase: 0.4,
      pulled: false,
    },
    {
      id: 2,
      x: w * 0.92,
      y: 210,
      col: '#ffb347',
      phase: 1.7,
      pulled: false,
    },
    {
      id: 3,
      x: w * 1.18,
      y: 265,
      col: '#6ee7d8',
      phase: 2.9,
      pulled: false,
    },
  ];
  return {
    tick: 0,
    y: 290,
    vy: 0,
    trail,
    trailHead: 0,
    score: 0,
    bestScore: options.bestScore,
    milestoneLevel: 0,
    gotForTail: 0,
    totalStars: 0,
    tailSegments: [],
    combo: [],
    comboCount: 0,
    lives: MAX_LIVES,
    safeTicks: SAFE_DURATION_TICKS,
    magnetTicks: 0,
    distance: 0,
    stars: openingOrbs,
    clouds: [],
    lantern: null,
    pearl: null,
    nextCloudTicks: 210, // Generous safe opening runway (~3.5s)
    nextLanternTicks: 480,
    nextPearlTicks: 460, // Friendly early Pearl (~7.6s), lengthening as Light climbs
    nextEntityId: 4,
    seed: options.seed ?? Math.random() * 1000,
    mode: options.mode,
    gameOver: false,
    gameOverTicks: 0,
    hitFlashTicks: 0,
    ambientNoteCooldown: 75,
    peakTail: 0,
    lanternsCollected: 0,
    pearlsCollected: 0,
    reviveUsed: false,
    recordsPersisted: false,
    nextTaskMilestone: 50,
    activeTask: null,
    activeSparkBuff: null,
    activeTrialMod: null,
    lastSparkId: null,
    lastTrialId: null,
    slowMoTicks: 0,
    shieldCharges: 0,
    scoreFrac: 0,
    bonusOrbsEarned: 0,
    tasksCompleted: 0,
    taskToast: null,
    tierToast: null,
    tier150Announced: false,
  };
}

/**
 * Restores a fallen Classic flight once per run, clearing nearby storm clouds
 * while preserving score, combo, tail length, and milestone tier.
 */
export function reviveSimulation(state: SimState, _worldWidth = CANONICAL_PLAY_WIDTH): boolean {
  if (state.mode !== 'classic' || state.reviveUsed || !state.gameOver) {
    return false;
  }

  state.reviveUsed = true;
  state.gameOver = false;
  state.gameOverTicks = 0;
  state.lives = 1;
  state.safeTicks = REVIVE_SAFE_TICKS;
  state.hitFlashTicks = 0;

  // Gently lift dragon away from ceiling or water edge for a fair resumption
  state.y = Math.max(120, Math.min(WORLD_HEIGHT - 140, state.y));
  state.vy = 0;

  const dragonX = computeDragonX(CANONICAL_PLAY_WIDTH);
  state.clouds = state.clouds.filter(
    (cloud) => Math.hypot(cloud.x - dragonX, cloud.y - state.y) > REVIVE_CLEAR_RADIUS
  );

  // Give a brief breathing room before spawning the next storm cloud
  state.nextCloudTicks = Math.max(state.nextCloudTicks, 90);
  return true;
}

/** O(1) read of dragon trail history from the circular ring buffer. */
export function sampleTrail(state: SimState, stepsAgo: number): number {
  const len = state.trail.length;
  if (len === 0) return state.y;
  const clamped = Math.max(0, Math.min(len - 1, stepsAgo));
  const idx = (state.trailHead + clamped) % len;
  return state.trail[idx];
}

export function computeDragonX(_worldWidth = CANONICAL_PLAY_WIDTH): number {
  return Math.round(Math.max(76, Math.min(CANONICAL_PLAY_WIDTH * 0.215, 190)));
}

/** Horizontal origin of the centered fair play corridor inside wide/landscape canvases. */
export function computePlayfieldOriginX(worldWidth: number): number {
  return Math.max(0, (worldWidth - CANONICAL_PLAY_WIDTH) * 0.5);
}

/** Shared idle vertical position for the hero dragon on the start screen. */
export function computeTitleDragonY(worldWidth: number, sceneryTick: number): number {
  if (worldWidth > 540) {
    return (
      WORLD_HEIGHT * 0.51 +
      Math.sin(sceneryTick * 0.028) * 14 +
      Math.sin(sceneryTick * 0.056) * 4
    );
  }
  return (
    WORLD_HEIGHT * 0.43 +
    Math.sin(sceneryTick * 0.028) * 26 +
    Math.sin(sceneryTick * 0.056) * 5
  );
}

export interface ViewportLayout {
  viewScale: number;
  worldWidth: number;
  visibleHeight: number;
  skyPadTop: number;
  waterPadBottom: number;
  playOriginX: number;
  playWidth: number;
  dragonWorldX: number;
  lookaheadDistance: number;
}

/**
 * Computes responsive camera scale and centered fair-corridor framing for any
 * viewport size without altering vertical physics or lookahead sightlines.
 */
export function computeViewportLayout(
  cssW: number,
  cssH: number,
  bottomReservePx = 0
): ViewportLayout {
  const safeW = Math.max(240, cssW);
  const safeH = Math.max(240, cssH);
  const safeReservePx = Math.max(0, Math.min(safeH - 240, bottomReservePx));
  const playableH = safeH - safeReservePx;
  const scaleH = playableH / WORLD_HEIGHT;
  const scaleW = safeW / CANONICAL_PLAY_WIDTH;
  const viewScale = Math.min(scaleH, scaleW);
  const worldWidth = safeW / viewScale;
  const visibleHeight = safeH / viewScale;
  const playableVisibleHeight = playableH / viewScale;
  const extraH = Math.max(0, playableVisibleHeight - WORLD_HEIGHT);
  const skyPadTop = extraH * 0.56;
  const reserveWorldH = safeReservePx / viewScale;
  const waterPadBottom = extraH * 0.44 + reserveWorldH;
  const playOriginX = computePlayfieldOriginX(worldWidth);
  const playWidth = CANONICAL_PLAY_WIDTH;
  const dragonWorldX = playOriginX + computeDragonX(playWidth);
  const lookaheadDistance = playOriginX + playWidth - dragonWorldX;

  return {
    viewScale,
    worldWidth,
    visibleHeight,
    skyPadTop,
    waterPadBottom,
    playOriginX,
    playWidth,
    dragonWorldX,
    lookaheadDistance,
  };
}

export function getSkinById(id: DragonSkinId): DragonSkin {
  return DRAGON_SKINS.find((s) => s.id === id) ?? DRAGON_SKINS[0];
}

export function getSkinPrice(id: DragonSkinId): number {
  return getSkinById(id).shopPrice;
}

export function isSkinOwned(id: DragonSkinId, ownedSkins: readonly DragonSkinId[]): boolean {
  return id === 'vermilion' || ownedSkins.includes(id);
}

export function isSkinUnlocked(id: DragonSkinId, highestLight: number): boolean {
  const skin = getSkinById(id);
  return highestLight >= skin.unlockLight;
}

export function getNewlyUnlockedSkin(prevBest: number, nextBest: number): DragonSkinId | null {
  let latest: DragonSkinId | null = null;
  for (const skin of DRAGON_SKINS) {
    if (skin.unlockLight > prevBest && skin.unlockLight <= nextBest) {
      latest = skin.id;
    }
  }
  return latest;
}

export function pickOrbColor(rng: RngFn): OrbColor {
  const idx = Math.floor(rng() * ORB_COLORS.length) % ORB_COLORS.length;
  return ORB_COLORS[idx];
}

/**
 * Ensures newly spawned storm clouds leave a generous navigable lane so
 * impassable vertical walls can never appear.
 */
export function computeFairCloudY(
  existingClouds: readonly StormCloud[],
  _worldWidth: number,
  rng: RngFn
): number {
  const minY = 66;
  const maxY = WORLD_HEIGHT - 88;
  const minVerticalGap = 112;
  const rightThreshold = CANONICAL_PLAY_WIDTH - 200;

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = minY + rng() * (maxY - minY);
    let blocked = false;
    for (let i = 0; i < existingClouds.length; i++) {
      const c = existingClouds[i];
      if (c.x > rightThreshold && Math.abs(c.baseY - candidate) < minVerticalGap) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return candidate;
  }

  // Fallback: pick whichever third is least crowded
  const thirds = [125, 290, 445];
  let bestY = thirds[0];
  let bestDist = -1;
  for (let t = 0; t < thirds.length; t++) {
    const target = thirds[t];
    let nearest = Infinity;
    for (let i = 0; i < existingClouds.length; i++) {
      const c = existingClouds[i];
      if (c.x > rightThreshold) {
        const d = Math.abs(c.baseY - target);
        if (d < nearest) nearest = d;
      }
    }
    if (nearest > bestDist) {
      bestDist = nearest;
      bestY = target;
    }
  }
  return bestY;
}

export interface DifficultyParams {
  milestoneLevel: number;
  milestoneScore: number;
  milestoneLabel: string;
  speedFactor: number;
  handlingMul: number;
  orbInterval: number;
  cloudMinDelay: number;
  cloudBaseDelay: number;
  galeChance: number;
  thunderChance: number;
  galeSpeedMul: number;
  thunderBobAmp: number;
  enragedSweepFreq: number;
  swiftAimFactor: number;
  minGateGap: number;
  pairChance: number;
  gateChance: number;
  waveChance: number;
  pearlIntervalTicks: number;
}

// Per-milestone speed increments so crossing 100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000+ feels noticeably livelier
const MILESTONE_SPEED_STEPS: readonly number[] = Object.freeze([0.08, 0.14, 0.16, 0.13, 0.15, 0.14, 0.12, 0.12, 0.12]);

export function getMilestoneForScore(score: number): { level: number; score: number; label: string } {
  const safeScore = Math.max(0, Math.floor(score));
  let level = 0;
  let milestoneScore = 0;
  let label = '';
  for (let i = 0; i < SCORE_MILESTONES.length; i++) {
    if (safeScore >= SCORE_MILESTONES[i].score) {
      level = i + 1;
      milestoneScore = SCORE_MILESTONES[i].score;
      label = SCORE_MILESTONES[i].label;
    } else {
      break;
    }
  }
  const lastDefined = SCORE_MILESTONES[SCORE_MILESTONES.length - 1];
  if (safeScore >= lastDefined.score + 1000) {
    const extra = Math.floor((safeScore - lastDefined.score) / 1000);
    level = SCORE_MILESTONES.length + extra;
    milestoneScore = lastDefined.score + extra * 1000;
    label = 'Endless Gale';
  }
  return { level, score: milestoneScore, label };
}

export function getDifficultyParams(score: number, _worldWidth = CANONICAL_PLAY_WIDTH): DifficultyParams {
  const safeScore = Math.max(0, score);
  const ms = getMilestoneForScore(safeScore);
  const level = ms.level;
  const post150 = Math.max(0, safeScore - 150);
  const tension = Math.min(1, post150 / 850);

  // Welcoming early climb up to 100 pts, escalating steadily past 150 Light (safely capped for fairness)
  const earlyRamp = Math.min(safeScore, 100) * 0.0046;
  let stepBonus = 0;
  const definedSteps = Math.min(level, MILESTONE_SPEED_STEPS.length);
  for (let i = 0; i < definedSteps; i++) {
    stepBonus += MILESTONE_SPEED_STEPS[i];
  }
  if (level > MILESTONE_SPEED_STEPS.length) {
    stepBonus += (level - MILESTONE_SPEED_STEPS.length) * 0.04;
  }
  const speedFactor = Math.min(2.85, 1 + earlyRamp + stepBonus + tension * 0.22);

  // Boost vertical dragon handling smoothly alongside speed so tight weaves stay crisp
  const handlingMul = Math.min(1.28, 1 + (speedFactor - 1) * 0.15);

  // Strictly identical cadence across portrait, landscape, tablet, and desktop
  const orbInterval = Math.max(38, 52 - level);
  const cloudMinDelay = Math.max(38, Math.round(66 - level * 2.5 - tension * 10));
  const cloudBaseDelay = Math.max(
    cloudMinDelay,
    Math.round(
      175 -
        Math.min(safeScore, 100) * 0.65 -
        Math.min(post150, 220) * 0.16 -
        level * 6 -
        tension * 20
    )
  );

  const galeChance =
    safeScore < 45 ? 0 : Math.min(0.5, 0.2 + level * 0.024 + tension * 0.12);
  const thunderChance =
    safeScore < 18 ? 0 : Math.min(0.64, 0.4 + level * 0.022 + tension * 0.1);
  const galeSpeedMul = 1.6 + Math.min(level, 9) * 0.045 + tension * 0.18;
  const thunderBobAmp = Math.round(32 + Math.min(level, 9) * 2.2 + tension * 14);
  const enragedSweepFreq = 0.036 + Math.min(0.026, tension * 0.022 + Math.min(level, 9) * 0.001);
  const swiftAimFactor = safeScore < 150 ? 0 : Math.min(0.68, 0.34 + tension * 0.34);

  // Formation odds & fair escape lane gap (strictly Classic mode; Zen never spawns Oni)
  const pairChance = safeScore < 90 ? 0 : Math.min(0.34, 0.18 + tension * 0.16);
  const gateChance = safeScore < 150 ? 0 : Math.min(0.32, 0.16 + tension * 0.16);
  const waveChance =
    safeScore < 280 ? 0 : Math.min(0.24, 0.12 + Math.min(1, (safeScore - 280) / 720) * 0.12);
  const minGateGap = Math.max(104, Math.round(138 - tension * 34));

  // Scarcer healing Sky Pearls as Light rises so mistakes carry real weight deep into a run
  let pearlIntervalTicks = 920; // ~15.3s early warmup
  if (safeScore >= 600) {
    pearlIntervalTicks = 2520; // ~42s relentless sky
  } else if (safeScore >= 300) {
    pearlIntervalTicks = 1980; // ~33s storm front
  } else if (safeScore >= 150) {
    pearlIntervalTicks = 1440; // ~24s rising tension
  } else if (safeScore >= 100) {
    pearlIntervalTicks = 1140; // ~19s awakening
  }

  return {
    milestoneLevel: level,
    milestoneScore: ms.score,
    milestoneLabel: ms.label,
    speedFactor,
    handlingMul,
    orbInterval,
    cloudMinDelay,
    cloudBaseDelay,
    galeChance,
    thunderChance,
    galeSpeedMul,
    thunderBobAmp,
    enragedSweepFreq,
    swiftAimFactor,
    minGateGap,
    pairChance,
    gateChance,
    waveChance,
    pearlIntervalTicks,
  };
}

function addScoreWithMul(state: SimState, rawPoints: number, scoreMul: number): number {
  if (scoreMul <= 1.0001 && state.scoreFrac <= 0.0001) {
    state.score += rawPoints;
    return rawPoints;
  }
  const exact = rawPoints * scoreMul + state.scoreFrac;
  const gained = Math.floor(exact + 1e-9);
  state.scoreFrac = Math.max(0, exact - gained);
  state.score += gained;
  return gained;
}

function completeActiveTask(state: SimState, events: GameEvent[], scoreMul: number): void {
  const task = state.activeTask;
  if (!task) return;

  state.activeTask = null;
  state.tasksCompleted += 1;
  let bonusScore = 0;
  let bonusOrbs = 0;

  switch (task.id) {
    case 'quick_bite':
    case 'cold_streak':
      bonusScore = addScoreWithMul(state, 10, scoreMul);
      break;
    case 'high_flyer':
      state.activeSparkBuff = createModifierForTask('updraft', state.score);
      break;
    case 'close_call':
      state.slowMoTicks = SLOW_MO_DURATION_TICKS;
      break;
    case 'speed_sip':
      state.activeSparkBuff = createModifierForTask('speed_sip', state.score);
      break;
    case 'greedy_grab':
      bonusOrbs = 15;
      state.bonusOrbsEarned += bonusOrbs;
      break;
    case 'golden_calm':
      state.activeTrialMod = createModifierForTask('golden_calm', state.score);
      break;
    case 'azure_rush':
      state.activeTrialMod = createModifierForTask('azure_rush', state.score);
      break;
    case 'featherlight':
      state.activeTrialMod = createModifierForTask('featherlight', state.score);
      break;
    case 'heavy_scales':
      state.activeTrialMod = createModifierForTask('heavy_scales', state.score);
      break;
    case 'pure_flight':
      state.shieldCharges = Math.min(MAX_SHIELD_CHARGES, state.shieldCharges + 1);
      break;
    case 'golden_only':
      state.activeTrialMod = createModifierForTask('golden_only', state.score);
      break;
  }

  state.taskToast = {
    tier: task.tier,
    title: task.title,
    reward: task.rewardLabel,
    ticksLeft: TASK_TOAST_DURATION_TICKS,
    maxTicks: TASK_TOAST_DURATION_TICKS,
  };

  events.push({
    type: 'task_complete',
    tier: task.tier,
    id: task.id,
    title: task.title,
    rewardLabel: task.rewardLabel,
    bonusScore,
    bonusOrbs,
  });
}

export function stepSimulation(
  state: SimState,
  hold: boolean,
  _worldWidth = CANONICAL_PLAY_WIDTH,
  rng: RngFn = Math.random
): { events: GameEvent[] } {
  const events: GameEvent[] = [];
  const playWidth = CANONICAL_PLAY_WIDTH;

  if (state.gameOver) {
    state.gameOverTicks += 1;
    return { events };
  }

  state.tick += 1;
  if (state.hitFlashTicks > 0) state.hitFlashTicks -= 1;
  if (state.safeTicks > 0) state.safeTicks -= 1;
  if (state.magnetTicks > 0) state.magnetTicks -= 1;
  if (state.slowMoTicks > 0) state.slowMoTicks -= 1;
  if (state.taskToast) {
    state.taskToast.ticksLeft -= 1;
    if (state.taskToast.ticksLeft <= 0) state.taskToast = null;
  }
  if (state.tierToast) {
    state.tierToast.ticksLeft -= 1;
    if (state.tierToast.ticksLeft <= 0) state.tierToast = null;
  }
  if (state.activeTask?.resetFlashTicks && state.activeTask.resetFlashTicks > 0) {
    state.activeTask.resetFlashTicks -= 1;
  }

  const difficulty = getDifficultyParams(state.score, playWidth);
  const mods = getEffectiveModifiers(state);
  const speedFactor = difficulty.speedFactor * mods.speedMul;
  const { handlingMul } = difficulty;

  // Smooth buoyant flight physics inspired by the original feel, slightly crisper on touch
  // and gently scaled with speedFactor so high-score dodging remains responsive
  const accel = (hold ? -0.155 : 0.118) * handlingMul;
  state.vy = Math.max(-3.35 * handlingMul, Math.min(3.2 * handlingMul, state.vy + accel));
  // Subtle damping near release makes hovering feel silkier
  if (!hold && state.vy < 0) state.vy *= 0.985;
  state.y += state.vy;

  if (state.y < DRAGON_MIN_Y) {
    state.y = DRAGON_MIN_Y;
    state.vy = Math.max(0, state.vy * -0.12);
  }
  if (state.y > DRAGON_MAX_Y) {
    state.y = DRAGON_MAX_Y;
    state.vy = Math.min(0, state.vy * -0.12);
  }

  const tLen = state.trail.length;
  state.trailHead = (state.trailHead - 1 + tLen) % tLen;
  state.trail[state.trailHead] = state.y;

  state.distance += 2.2 * speedFactor * 0.045;
  const dragonX = computeDragonX(playWidth);

  // Ambient soft pentatonic chime timer
  if (--state.ambientNoteCooldown <= 0) {
    state.ambientNoteCooldown = 62 + Math.floor(rng() * 38);
    events.push({ type: 'ambient_note', noteIndex: Math.floor(rng() * 5) });
  }

  // Spawn Spirit Orbs at canonical lookahead horizon (zero advantage on wide screens)
  if (state.tick % difficulty.orbInterval === 0) {
    const activeId = state.activeTask?.id;
    let isCloud = false;
    let col: OrbColor;

    if (activeId === 'featherlight' && rng() < 0.44) {
      isCloud = true;
      col = BLUE_ORB_COL;
    } else if (
      (activeId === 'quick_bite' || activeId === 'golden_calm' || activeId === 'golden_only') &&
      rng() < 0.42
    ) {
      col = YELLOW_ORB_COL;
    } else if ((activeId === 'speed_sip' || activeId === 'azure_rush') && rng() < 0.42) {
      col = BLUE_ORB_COL;
    } else if (activeId === 'heavy_scales' && rng() < 0.42) {
      col = RED_ORB_COL;
    } else if (state.combo.length === 2 && rng() < 0.42) {
      col = state.combo[0]; // Gentle nudge toward satisfying harmony trios
    } else {
      col = pickOrbColor(rng);
    }

    state.stars.push({
      id: state.nextEntityId++,
      x: playWidth + 28,
      y: 62 + rng() * (WORLD_HEIGHT - 144),
      col,
      phase: rng() * Math.PI * 2,
      pulled: false,
      isCloud: isCloud || undefined,
    });
  }

  // Spawn bonus Golden Festival Lantern
  if (--state.nextLanternTicks <= 0 && !state.lantern) {
    const baseY = 92 + rng() * (WORLD_HEIGHT - 210);
    state.lantern = {
      id: state.nextEntityId++,
      x: playWidth + 46,
      y: baseY,
      baseY,
      phase: rng() * Math.PI * 2,
      col: pickOrbColor(rng),
    };
    state.nextLanternTicks = 640 + Math.floor(rng() * 320);
  }

  // Spawn luminous Sky Pearl (Magnet + Heal) with score-scaled recovery cooldown
  if (!state.pearl) {
    state.nextPearlTicks -= 1;
    if (state.nextPearlTicks <= 0) {
      const baseY = 95 + rng() * (WORLD_HEIGHT - 215);
      state.pearl = {
        x: playWidth + 40,
        y: baseY,
        baseY,
        phase: rng() * Math.PI * 2,
      };
      state.nextPearlTicks = difficulty.pearlIntervalTicks;
    }
  }

  // Spawn Oni masks & formations (Classic mode only; Zen mode keeps skies serene)
  if (state.mode === 'classic' && --state.nextCloudTicks <= 0) {
    const clampOniY = (y: number) => Math.max(88, Math.min(WORLD_HEIGHT - 112, y));
    const pushOni = (baseY: number, xOffset: number, forcedKind?: CloudKind) => {
      let kind: CloudKind = forcedKind ?? 'mist';
      if (!forcedKind) {
        if (difficulty.galeChance > 0 && rng() < difficulty.galeChance) {
          kind = 'gale';
        } else if (difficulty.thunderChance > 0 && rng() < difficulty.thunderChance) {
          kind = 'thunder';
        }
      }
      const speedMul =
        kind === 'gale'
          ? difficulty.galeSpeedMul
          : kind === 'thunder'
          ? 1.05 + Math.min(difficulty.milestoneLevel, 9) * 0.018
          : 1;
      const scale = kind === 'gale' ? 0.88 : kind === 'thunder' ? 1.04 : 0.92 + rng() * 0.22;
      const spawnOffset = kind === 'gale' ? Math.max(145, xOffset) : Math.max(58, xOffset);
      const y = clampOniY(baseY);
      state.clouds.push({
        id: state.nextEntityId++,
        x: playWidth + spawnOffset,
        y,
        baseY: y,
        kind,
        phase: rng() * Math.PI * 2,
        speedMul,
        scale,
        warned: kind !== 'gale',
        sweepFreq: kind === 'thunder' ? difficulty.enragedSweepFreq : undefined,
        sweepAmp: kind === 'thunder' ? difficulty.thunderBobAmp : undefined,
        aimLocked: false,
        style: ONI_STYLE_IDS[Math.floor(rng() * ONI_STYLE_IDS.length) % ONI_STYLE_IDS.length],
      });
    };

    const formRoll = rng();
    const waveEnd = difficulty.waveChance;
    const gateEnd = waveEnd + difficulty.gateChance;
    const pairEnd = gateEnd + difficulty.pairChance;
    let extraDelay = 0;

    if (formRoll < waveEnd) {
      // 3-Oni diagonal wave (ascending or descending) forcing continuous curved weaving
      const dir = rng() < 0.5 ? 1 : -1;
      const startY = dir > 0 ? 128 + rng() * 68 : WORLD_HEIGHT - 160 - rng() * 64;
      const stepY = dir * 108;
      for (let w = 0; w < 3; w++) {
        const rank: CloudKind = w === 1 && difficulty.thunderChance > 0 ? 'thunder' : 'mist';
        pushOni(startY + w * stepY, 58 + w * 74, rank);
      }
      extraDelay = 28;
    } else if (formRoll < gateEnd) {
      // High-low vertical gate with guaranteed navigable escape gap >= minGateGap
      const gapCenter = 165 + rng() * (WORLD_HEIGHT - 340);
      const halfSpan = difficulty.minGateGap * 0.5 + 34;
      const topY = clampOniY(gapCenter - halfSpan);
      const bottomY = clampOniY(gapCenter + halfSpan);
      // Guard against edge clamping collapsing the gap
      if (bottomY - topY >= difficulty.minGateGap + 42) {
        pushOni(topY, 62, 'mist');
        pushOni(bottomY, 62, rng() < 0.45 ? 'thunder' : 'mist');
      } else {
        pushOni(gapCenter, 62);
      }
      extraDelay = 22;
    } else if (formRoll < pairEnd) {
      // Staggered pair forcing two distinct vertical adjustments in quick succession
      const firstY = computeFairCloudY(state.clouds, playWidth, rng);
      const secondY = firstY < WORLD_HEIGHT * 0.5 ? firstY + 150 : firstY - 150;
      pushOni(firstY, 58);
      pushOni(secondY, 138, difficulty.galeChance > 0 && rng() < 0.35 ? 'gale' : undefined);
      extraDelay = 16;
    } else {
      const baseY = computeFairCloudY(state.clouds, playWidth, rng);
      pushOni(baseY, 58);
    }

    state.nextCloudTicks = Math.max(
      difficulty.cloudMinDelay,
      Math.round(difficulty.cloudBaseDelay + extraDelay + (rng() * 24 - 12))
    );
  }

  // Update Pearl pickup
  if (state.pearl) {
    state.pearl.x -= 2.25 * (0.92 + speedFactor * 0.14);
    state.pearl.y = state.pearl.baseY + Math.sin(state.tick * 0.045 + state.pearl.phase) * 14;
    if (Math.hypot(state.pearl.x - dragonX, state.pearl.y - state.y) < 34) {
      const healed = state.mode === 'classic' && state.lives < MAX_LIVES;
      let bonus = 0;
      state.magnetTicks = MAGNET_DURATION_TICKS;
      state.pearlsCollected += 1;
      if (healed) {
        state.lives = Math.min(MAX_LIVES, state.lives + 1);
      } else {
        bonus = addScoreWithMul(state, 5, mods.scoreMul);
      }
      events.push({
        type: 'pearl',
        x: state.pearl.x,
        y: state.pearl.y,
        healed,
        bonus,
      });
      state.pearl = null;
    } else if (state.pearl.x < -36) {
      state.pearl = null;
    }
  }

  // Update Golden Festival Lantern pickup (+3 Light!)
  if (state.lantern) {
    state.lantern.x -= 1.85 * speedFactor;
    state.lantern.y =
      state.lantern.baseY + Math.sin(state.tick * 0.032 + state.lantern.phase) * 18;
    if (Math.hypot(state.lantern.x - dragonX, state.lantern.y - state.y) < 35) {
      const bonus = addScoreWithMul(state, 3, mods.scoreMul);
      state.lanternsCollected += 1;
      events.push({
        type: 'lantern',
        x: state.lantern.x,
        y: state.lantern.y,
        col: state.lantern.col,
        bonus,
      });
      state.lantern = null;
    } else if (state.lantern.x < -44) {
      state.lantern = null;
    }
  }

  // Update optional perk expiry countdown & time-based perk progress
  if (state.activeTask) {
    const task = state.activeTask;
    if (task.id === 'cold_streak' || task.id === 'pure_flight') {
      task.progress += 1;
      if (task.progress >= task.target) {
        completeActiveTask(state, events, mods.scoreMul);
      }
    } else if (task.id === 'high_flyer') {
      if (state.y < WORLD_HEIGHT * 0.5) {
        task.progress += 1;
        if (task.progress >= task.target) {
          completeActiveTask(state, events, mods.scoreMul);
        }
      }
    }

    if (state.activeTask) {
      state.activeTask.expiresTicks -= 1;
      if (state.activeTask.expiresTicks <= 0) {
        const expiredId = state.activeTask.id;
        state.activeTask = null;
        events.push({ type: 'task_expire', id: expiredId });
      }
    }
  }

  // Update Spirit Orbs in-place (identical canonical magnet range on all screens)
  const magnetOn = state.magnetTicks > 0 || mods.magnetActive;
  const magnetRange = 230;
  const orbPickupRadius = mods.dragonScale > 1 ? 33.5 : 30;
  const orbPickupRadiusSq = orbPickupRadius * orbPickupRadius;
  let starWrite = 0;
  for (let i = 0; i < state.stars.length; i++) {
    const orb = state.stars[i];
    orb.x -= 2.1 * speedFactor;
    orb.pulled = false;

    if (magnetOn && orb.x < dragonX + magnetRange && orb.x > dragonX - 50) {
      // Avoid pulling forbidden orbs straight into the player during Pure Flight
      const isForbidden =
        state.activeTask?.id === 'pure_flight' &&
        !orb.isCloud &&
        orb.col === state.activeTask.forbiddenCol;
      if (!isForbidden) {
        orb.pulled = true;
        orb.x += (dragonX - orb.x) * 0.075;
        orb.y += (state.y - orb.y) * 0.095;
      }
    }

    const dxOrb = orb.x - dragonX;
    const dyOrb = orb.y - state.y;
    if (dxOrb * dxOrb + dyOrb * dyOrb < orbPickupRadiusSq) {
      const gainedPts = addScoreWithMul(state, mods.orbValueMul, mods.scoreMul);
      state.gotForTail += 1;
      state.totalStars += 1;

      if (!orb.isCloud) {
        const matchesPrev = state.combo.length > 0 && state.combo[0] === orb.col;
        state.combo = matchesPrev ? [...state.combo, orb.col] : [orb.col];
      }

      events.push({
        type: 'star',
        x: orb.x,
        y: orb.y,
        col: orb.isCloud ? '#eef6ff' : orb.col,
        comboStep: state.combo.length,
        pitchIndex: (state.totalStars - 1) % 5,
        points: gainedPts,
        isCloud: orb.isCloud,
      });

      if (!orb.isCloud && state.combo.length >= COMBO_LENGTH) {
        const bonus = addScoreWithMul(state, 5, mods.scoreMul);
        state.comboCount += 1;
        state.combo = [];
        events.push({
          type: 'combo',
          x: dragonX,
          y: state.y,
          col: orb.col,
          bonus,
        });
      }

      // Advance optional random perk (all collecting perks strictly require consecutive in-a-row!)
      if (state.activeTask) {
        const task = state.activeTask;
        const resetIfStarted = () => {
          if (task.progress > 0) {
            task.progress = 0;
            task.resetFlashTicks = 20;
            events.push({ type: 'task_reset', id: task.id });
          }
        };

        if (task.id === 'quick_bite' || task.id === 'golden_calm' || task.id === 'golden_only') {
          if (!orb.isCloud && orb.col === YELLOW_ORB_COL) {
            task.progress += 1;
          } else {
            resetIfStarted();
          }
        } else if (task.id === 'speed_sip' || task.id === 'azure_rush') {
          if (!orb.isCloud && orb.col === BLUE_ORB_COL) {
            task.progress += 1;
          } else {
            resetIfStarted();
          }
        } else if (task.id === 'heavy_scales') {
          if (!orb.isCloud && orb.col === RED_ORB_COL) {
            task.progress += 1;
          } else {
            resetIfStarted();
          }
        } else if (task.id === 'featherlight') {
          if (orb.isCloud) {
            task.progress += 1;
          } else {
            resetIfStarted();
          }
        } else if (task.id === 'greedy_grab') {
          task.progress += 1;
        } else if (task.id === 'cold_streak') {
          if (!orb.isCloud && orb.col === BLUE_ORB_COL) {
            if (task.progress >= 30) {
              task.resetFlashTicks = 22;
              events.push({ type: 'task_reset', id: task.id });
            }
            task.progress = 0;
          }
        } else if (task.id === 'pure_flight') {
          if (!orb.isCloud && orb.col === task.forbiddenCol) {
            if (task.progress >= 30) {
              task.resetFlashTicks = 22;
              events.push({ type: 'task_reset', id: task.id });
            }
            task.progress = 0;
          }
        }

        if (state.activeTask && state.activeTask.progress >= state.activeTask.target) {
          completeActiveTask(state, events, mods.scoreMul);
        }
      }

      if (state.gotForTail >= STARS_PER_TAIL_SEGMENT) {
        state.gotForTail = 0;
        state.tailSegments.push(orb.col);
        if (state.tailSegments.length > state.peakTail) {
          state.peakTail = state.tailSegments.length;
        }
        events.push({
          type: 'tail_grow',
          x: dragonX - 24,
          y: state.y,
          col: orb.isCloud ? '#eef6ff' : orb.col,
          tailLength: state.tailSegments.length,
        });
      }
      continue;
    }

    if (orb.x > -34) {
      state.stars[starWrite++] = orb;
    } else if (state.activeTask?.id === 'greedy_grab' && state.activeTask.progress > 0) {
      // Missed an orb — reset Greedy Grab streak
      state.activeTask.progress = 0;
      state.activeTask.resetFlashTicks = 24;
      events.push({ type: 'task_reset', id: state.activeTask.id });
    }
  }
  state.stars.length = starWrite;

  // Update Storm Clouds in-place (zero per-tick array allocation)
  let cloudWrite = 0;
  for (let i = 0; i < state.clouds.length; i++) {
    const cloud = state.clouds[i];
    cloud.x -= 1.6 * speedFactor * cloud.speedMul;

    if (cloud.kind === 'gale' && !cloud.warned && cloud.x <= playWidth + 95) {
      // Gently lock onto dragon's altitude right before emitting warning horn (never homes mid-dash)
      if (!cloud.aimLocked && difficulty.swiftAimFactor > 0) {
        const aimed = cloud.baseY + (state.y - cloud.baseY) * difficulty.swiftAimFactor;
        cloud.baseY = Math.max(92, Math.min(WORLD_HEIGHT - 116, aimed));
        cloud.aimLocked = true;
      }
      cloud.warned = true;
      events.push({ type: 'cloud_warn', y: cloud.baseY, style: cloud.style });
    }

    if (cloud.kind === 'thunder') {
      const freq = cloud.sweepFreq ?? 0.036;
      const amp = cloud.sweepAmp ?? difficulty.thunderBobAmp;
      cloud.y = cloud.baseY + Math.sin(state.tick * freq + cloud.phase) * amp;
    } else if (cloud.kind === 'gale') {
      cloud.y = cloud.baseY + Math.sin(state.tick * 0.06 + cloud.phase) * 8;
    } else {
      cloud.y = cloud.baseY + Math.sin(state.tick * 0.016 + cloud.phase) * 5;
    }

    const hitX = 36 * cloud.scale * mods.hitboxScale;
    const hitY = 23 * cloud.scale * mods.hitboxScale;
    const absDx = Math.abs(cloud.x - dragonX);
    const absDy = Math.abs(cloud.y - state.y);
    if (
      state.mode === 'classic' &&
      state.safeTicks <= 0 &&
      absDx < hitX &&
      absDy < hitY
    ) {
      if (state.shieldCharges > 0) {
        state.shieldCharges -= 1;
        state.safeTicks = SAFE_DURATION_TICKS;
        cloud.nearMissed = true;
        events.push({
          type: 'shield_block',
          x: dragonX,
          y: state.y,
          shieldsLeft: state.shieldCharges,
        });
      } else {
        const lostTail = state.tailSegments.length > 0;
        if (lostTail) state.tailSegments.pop();
        state.combo = [];
        state.safeTicks = SAFE_DURATION_TICKS;
        state.hitFlashTicks = 12;
        state.lives = Math.max(0, state.lives - 1);
        const fatal = state.lives <= 0;

        events.push({
          type: 'cloud_hit',
          x: dragonX,
          y: state.y,
          lostTail,
          fatal,
          livesLeft: state.lives,
        });

        if (fatal) {
          state.gameOver = true;
          state.gameOverTicks = 0;
        }
      }
    } else if (
      state.mode === 'classic' &&
      !cloud.nearMissed &&
      state.activeTask?.id === 'close_call' &&
      cloud.x <= dragonX + 6 &&
      cloud.x >= dragonX - hitX &&
      absDy >= hitY &&
      absDy <= hitY + 46
    ) {
      cloud.nearMissed = true;
      state.activeTask.progress += 1;
      events.push({
        type: 'near_miss',
        x: dragonX,
        y: state.y,
        count: state.activeTask.progress,
        target: state.activeTask.target,
      });
      if (state.activeTask.progress >= state.activeTask.target) {
        completeActiveTask(state, events, mods.scoreMul);
      }
    }

    if (cloud.x > -90) {
      state.clouds[cloudWrite++] = cloud;
    }
  }
  state.clouds.length = cloudWrite;

  // Expire score-bounded Quick Spark buffs & Sky Trial modifiers
  if (state.activeSparkBuff && state.score >= state.activeSparkBuff.endScore) {
    state.activeSparkBuff = null;
  }
  if (state.activeTrialMod && state.score >= state.activeTrialMod.endScore) {
    state.activeTrialMod = null;
  }

  // Optional random perks trigger by lights collected (50, 100, 150, 200...) — ignorable & auto-reset
  if (state.totalStars >= state.nextTaskMilestone) {
    const crossedLights = Math.floor(state.totalStars / 50) * 50;
    state.nextTaskMilestone = crossedLights + 50;
    const tier = crossedLights % 100 === 0 ? 'trial' : 'spark';

    if (tier === 'trial') {
      // Every 100-pt Sky Trial cleanly resets/replaces the previous 100-pt modifier
      state.activeTrialMod = null;
    }

    const nextTask = pickNextTask(
      tier,
      state.mode,
      state.lastSparkId,
      state.lastTrialId,
      crossedLights,
      rng
    );
    if (tier === 'spark') {
      state.lastSparkId = nextTask.id as typeof state.lastSparkId;
    } else {
      state.lastTrialId = nextTask.id as typeof state.lastTrialId;
    }
    state.activeTask = nextTask;

    events.push({
      type: 'task_start',
      tier: nextTask.tier,
      id: nextTask.id,
      title: nextTask.title,
      milestoneScore: crossedLights,
    });
  }

  // Announce 150 Light inflection point where Oni formations & aimed Swift dashes awaken
  if (state.mode === 'classic' && !state.tier150Announced && state.score >= 150) {
    state.tier150Announced = true;
    state.tierToast = { score: 150, label: 'Oni Awakened', ticksLeft: 144 };
    events.push({ type: 'tier_up', score: 150, label: 'Oni Awakened' });
  }

  // Detect score milestone crossing (100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000+)
  const nextMilestone = getMilestoneForScore(state.score);
  if (nextMilestone.level > state.milestoneLevel) {
    state.milestoneLevel = nextMilestone.level;
    if (state.mode === 'classic') {
      state.tierToast = {
        score: nextMilestone.score,
        label: nextMilestone.label,
        ticksLeft: 144,
      };
    }
    events.push({
      type: 'milestone',
      level: nextMilestone.level,
      score: nextMilestone.score,
      label: nextMilestone.label,
    });
  }

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
  }

  return { events };
}

export function createRunSnapshot(
  state: SimState,
  previousBest: number,
  previousBestTail = 0
): RunSnapshot {
  // Earn collected orbs + bonus orbs from lanterns, harmony trios, and Greedy Grab bursts
  const orbsEarned = Math.max(
    state.totalStars,
    state.totalStars + state.lanternsCollected * 2 + state.comboCount * 3 + state.bonusOrbsEarned
  );
  const tailLength = Math.max(state.tailSegments.length, state.peakTail);
  const safePrevBestTail = Math.max(0, Math.floor(previousBestTail));
  return {
    score: state.score,
    bestScore: Math.max(state.bestScore, previousBest),
    isNewBest: state.score > previousBest && state.score > 0,
    tailLength,
    bestTail: Math.max(tailLength, safePrevBestTail),
    isNewBestTail: tailLength > safePrevBestTail && tailLength > 0,
    harmonyCount: state.comboCount,
    starsCollected: state.totalStars,
    lanternsCollected: state.lanternsCollected,
    distanceMeters: Math.floor(state.distance),
    mode: state.mode,
    orbsEarned,
  };
}

export interface RunRecordUpdateResult {
  nextStats: PersistentStats;
  snapshot: RunSnapshot;
  orbDelta: number;
  nextCheckpointedOrbs: number;
  bestChanged: boolean;
  tailChanged: boolean;
  isNewBest: boolean;
  newlyUnlockedSkin: DragonSkinId | null;
}

/**
 * Compute updated persistent records for either a resumable checkpoint or a final run exit.
 * Uses checkpointedOrbs so background checkpoints followed by resume/gameover never double-count orbs.
 */
export function applyRunRecordUpdate(
  state: SimState,
  currentStats: PersistentStats,
  runStartBest: number,
  checkpointedOrbs = 0
): RunRecordUpdateResult {
  const prevHighest = Math.max(currentStats.bestClassic, currentStats.bestZen);
  const prevModeBest = state.mode === 'classic' ? currentStats.bestClassic : currentStats.bestZen;
  const snapshot = createRunSnapshot(state, runStartBest, currentStats.bestTail);
  const nextStats: PersistentStats = {
    ...currentStats,
    ownedSkins: [...currentStats.ownedSkins],
  };

  let bestChanged = false;
  if (state.score > prevModeBest) {
    if (state.mode === 'classic') {
      nextStats.bestClassic = state.score;
    } else {
      nextStats.bestZen = state.score;
    }
    bestChanged = true;
  }

  let tailChanged = false;
  const peakTail = Math.max(state.tailSegments.length, state.peakTail);
  if (peakTail > nextStats.bestTail) {
    nextStats.bestTail = peakTail;
    tailChanged = true;
  }

  const safeCheckpointed = Math.max(0, Math.floor(checkpointedOrbs));
  const orbDelta = Math.max(0, snapshot.orbsEarned - safeCheckpointed);
  if (orbDelta > 0) {
    nextStats.totalStars += orbDelta;
    nextStats.orbBalance += orbDelta;
  }

  const nextHighest = Math.max(nextStats.bestClassic, nextStats.bestZen);
  const newlyUnlockedSkin = getNewlyUnlockedSkin(prevHighest, nextHighest);

  return {
    nextStats,
    snapshot,
    orbDelta,
    nextCheckpointedOrbs: safeCheckpointed + orbDelta,
    bestChanged,
    tailChanged,
    isNewBest: snapshot.isNewBest,
    newlyUnlockedSkin,
  };
}

// Color mixing utilities for painterly sky transitions
const SKY_PHASES = Object.freeze([
  // Dusk (original signature opening palette)
  Object.freeze({
    top: '#2e2a62',
    mid: '#6f4a82',
    low: '#e89582',
    landFar: '#52345e',
    landNear: '#321e42',
    water: '#241534',
  }),
  // Golden Morning / Jade Day
  Object.freeze({
    top: '#1d5696',
    mid: '#4d92be',
    low: '#f0cfa0',
    landFar: '#2e5d6a',
    landNear: '#1e3e44',
    water: '#162d36',
  }),
  // Vermilion Sunset
  Object.freeze({
    top: '#341c54',
    mid: '#943c65',
    low: '#ea724f',
    landFar: '#462247',
    landNear: '#2a1430',
    water: '#1c0c23',
  }),
  // Deep Celestial Night
  Object.freeze({
    top: '#090c26',
    mid: '#1b2050',
    low: '#313469',
    landFar: '#161736',
    landNear: '#0d0d22',
    water: '#080818',
  }),
] as const);

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function mixHex(a: string, b: string, f: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 * (1 - f) + r2 * f);
  const g = Math.round(g1 * (1 - f) + g2 * f);
  const bl = Math.round(b1 * (1 - f) + b2 * f);
  return `rgb(${r},${g},${bl})`;
}

export function getSkyPalette(tick: number): SkyPalette {
  const p = (tick / 7600 + 0.06) % 1;
  const scaled = p * 4;
  const q = Math.floor(scaled) % 4;
  const next = (q + 1) % 4;
  const f = scaled - Math.floor(scaled);
  // Smooth ease between sky phases
  const eased = f * f * (3 - 2 * f);

  const cur = SKY_PHASES[q];
  const nxt = SKY_PHASES[next];

  const angle = p * Math.PI * 2;
  const sunElevation = Math.sin(angle);
  const moonElevation = -sunElevation;
  const sunProgress = 0.5 - 0.5 * Math.cos(angle);
  const moonProgress = 0.5 + 0.5 * Math.cos(angle);
  const daylightT = Math.max(0, Math.min(1, (sunElevation + 0.18) / 0.62));
  const daylight = daylightT * daylightT * (3 - 2 * daylightT);
  const nightAlpha = Math.max(0.06, Math.min(0.98, 1 - daylight * 0.94));
  const moonT = Math.max(0, Math.min(1, (moonElevation + 0.16) / 0.24));
  const moonAlpha = moonT * moonT * (3 - 2 * moonT);
  const isNight = sunElevation < -0.02;

  return {
    top: mixHex(cur.top, nxt.top, eased),
    mid: mixHex(cur.mid, nxt.mid, eased),
    low: mixHex(cur.low, nxt.low, eased),
    landFar: mixHex(cur.landFar, nxt.landFar, eased),
    landNear: mixHex(cur.landNear, nxt.landNear, eased),
    water: mixHex(cur.water, nxt.water, eased),
    nightAlpha,
    moonAlpha,
    sunProgress,
    sunElevation,
    moonProgress,
    moonElevation,
    daylight,
    isNight,
    phaseIndex: q,
  };
}

export function seededRand(i: number, k: number, seed: number): number {
  const n = Math.sin(i * 127.1 + k * 311.7 + seed) * 43758.5453;
  return n - Math.floor(n);
}

export function getWeatherForTick(tick: number, seed: number): { kind: WeatherKind; alpha: number } {
  const windowLen = 1500;
  const w = Math.floor(tick / windowLen);
  const ph = tick % windowLen;
  const kinds: readonly WeatherKind[] = ['fireflies', 'petals', 'clear', 'snow', 'rain'];
  const idx = Math.floor(seededRand(w, 7, seed) * kinds.length) % kinds.length;
  const kind = kinds[idx];
  if (kind === 'clear') return { kind, alpha: 0 };
  const fade = Math.min(1, ph / 220, (windowLen - ph) / 220);
  return { kind, alpha: fade * 0.82 };
}
