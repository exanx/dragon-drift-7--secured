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
  getIncidentDef,
  getIncidentEnvelope,
  INCIDENT_FADE_TICKS,
  INCIDENT_RECENT_MEMORY,
  INCIDENT_TELEGRAPH_TICKS,
  INCIDENT_WARMUP_TICKS,
  IncidentDefinition,
  pickNextIncident,
  rollIncidentCooldown,
} from './incidents';
import {
  ASCENT_CHARGE_TARGET,
  ASCENT_DURATION_TICKS,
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
  IncidentId,
  MAGNET_DURATION_TICKS,
  MAX_LIVES,
  MYTHICAL_ENEMY_UNLOCKS,
  MythicalEnemyKind,
  ONI_STYLE_UNLOCKS,
  OniStyleId,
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
  StormCloud,
  TAIL_BURST_COOLDOWN_TICKS,
  TAIL_BURST_MIN_TAIL,
  TAIL_BURST_SPEED_THRESHOLD,
  WAVE_BASE_DURATION_TICKS,
  WAVE_BREATHER_TICKS,
  WAVE_DURATION_STEP_TICKS,
  WAVE_MAX_DURATION_TICKS,
  WAVE_POINT_STEP,
  WAVE_SHIMMER_TICKS,
  WAVE_WARNING_TICKS,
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
    nextLanternTicks: 780, // ~13s first Golden Festival Lantern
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
    // In-flight bonus depth systems (paced more calmly so each sighting feels special)
    rings: [],
    nextRingTicks: 420, // ~7s first Jade Cloud Ring
    ringStreak: 0,
    comet: null,
    nextCometTicks: 1560, // ~26s first Shooting Star / Comet
    ascentCharge: 0,
    ascentTicks: 0,
    tailBurstCooldownTicks: 0,
    ringsPassed: 0,
    goldenGatesPassed: 0,
    cometsCaught: 0,
    grazes: 0,
    tailBursts: 0,
    ascentCount: 0,
    wavePhase: 'idle',
    waveNumber: 0,
    waveTimerTicks: 0,
    nextWaveMilestone: WAVE_POINT_STEP,
    waveShimmerTicks: 0,
    wavesCleared: 0,
    activeIncident: null,
    nextIncidentTicks: INCIDENT_WARMUP_TICKS,
    recentIncidents: [],
    incidentCount: 0,
    incidentBonusScore: 0,
    incidentBonusOrbs: 0,
    extraComet: null,
    extraLanterns: [],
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
  maxActiveDragons: number;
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
  const atOrPast1000 = safeScore >= 1000;
  const maxActiveDragons = atOrPast1000 ? 4 : 3;
  const speedFactor = Math.min(
    2.92,
    (1 + earlyRamp + stepBonus + tension * 0.22) * (atOrPast1000 ? 1.06 : 1)
  );

  // Boost vertical dragon handling smoothly alongside speed so tight weaves stay crisp
  const handlingMul = Math.min(1.3, 1 + (speedFactor - 1) * 0.15);

  // Strictly identical cadence across portrait, landscape, tablet, and desktop
  const orbInterval = Math.max(38, 52 - level);
  const cloudMinDelay = atOrPast1000
    ? Math.max(48, Math.round(62 - level * 1.4))
    : Math.max(62, Math.round(80 - level * 2.2 - tension * 10));
  const cloudBaseDelay = Math.max(
    cloudMinDelay,
    Math.round(
      (175 -
        Math.min(safeScore, 100) * 0.65 -
        Math.min(post150, 220) * 0.16 -
        level * 6 -
        tension * 20) *
        (atOrPast1000 ? 1.06 : 1.18)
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
  const pairChance = safeScore < 90 ? 0 : Math.min(0.32, 0.16 + tension * 0.14);
  const gateChance = safeScore < 150 ? 0 : Math.min(0.3, 0.15 + tension * 0.15);
  const waveChance =
    safeScore < 280
      ? 0
      : Math.min(atOrPast1000 ? 0.22 : 0.14, 0.1 + Math.min(1, (safeScore - 280) / 720) * (atOrPast1000 ? 0.12 : 0.04));
  const minGateGap = atOrPast1000
    ? 118
    : Math.max(134, Math.round(156 - tension * 22));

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
    maxActiveDragons,
  };
}

export function getUnlockedOniStyles(score: number): OniStyleId[] {
  const safeScore = Math.max(0, score);
  const unlocked: OniStyleId[] = [];
  for (const entry of ONI_STYLE_UNLOCKS) {
    if (safeScore >= entry.score) {
      unlocked.push(entry.id);
    }
  }
  return unlocked;
}

export function getUnlockedMythicalEnemies(score: number): MythicalEnemyKind[] {
  const safeScore = Math.max(0, score);
  const unlocked: MythicalEnemyKind[] = [];
  for (const entry of MYTHICAL_ENEMY_UNLOCKS) {
    if (safeScore >= entry.score) {
      unlocked.push(entry.kind);
    }
  }
  return unlocked;
}

export function getClassicWaveTier(score: number): number {
  return Math.min(5, Math.floor(Math.max(0, score) / 200));
}

export function getClassicWaveTuning(score: number) {
  const tier = getClassicWaveTier(score);
  const atOrPast1000 = score >= 1000;
  return {
    tier,
    speedBoost: 1 + 0.09 + tier * 0.022,
    galeBonus: 0.14 + tier * 0.04,
    galeCap: 0.72,
    thunderBonus: 0.12 + tier * 0.035,
    thunderCap: 0.82,
    swiftAimBonus: 0.06 + tier * 0.025,
    swiftAimCap: 0.82,
    delayMul: Math.max(0.56, 0.72 - tier * 0.032),
    minDelay: atOrPast1000 ? 38 : Math.max(46, 54 - tier * 2),
    waveStaggerX: atOrPast1000 ? 78 : 90,
    waveCap: atOrPast1000 ? 0.36 : 0.26,
    gateGapTighten: Math.min(6, tier),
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

function addAscentCharge(
  state: SimState,
  amount: number,
  dragonX: number,
  events: GameEvent[]
): void {
  if (state.ascentTicks > 0) return;
  state.ascentCharge += amount;
  if (state.ascentCharge >= ASCENT_CHARGE_TARGET) {
    state.ascentCharge = 0;
    state.ascentTicks = ASCENT_DURATION_TICKS;
    state.ascentCount += 1;
    events.push({ type: 'ascent_start', x: dragonX, y: state.y });
  }
}

export function getWaveDurationTicks(waveNumber: number): number {
  return Math.min(
    WAVE_MAX_DURATION_TICKS,
    WAVE_BASE_DURATION_TICKS + Math.max(0, waveNumber - 1) * WAVE_DURATION_STEP_TICKS
  );
}

export function getWaveClearBonus(waveNumber: number): number {
  return Math.min(20, 10 + Math.max(0, waveNumber - 1) * 2);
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

function pushIncidentCloud(
  state: SimState,
  playWidth: number,
  kind: CloudKind,
  y: number,
  xOffset: number,
  rng: RngFn,
  dirOverride?: 1 | -1
): boolean {
  const difficulty = getDifficultyParams(state.score, playWidth);
  let activeOnScreen = 0;
  for (let i = 0; i < state.clouds.length; i++) {
    if (state.clouds[i].x > -40) activeOnScreen += 1;
  }
  if (activeOnScreen >= difficulty.maxActiveDragons) return false;
  if (kind === 'kirin' && state.clouds.some((c) => c.kind === 'kirin')) return false;

  const unlockedStyles = getUnlockedOniStyles(state.score);
  const clampedY = Math.max(82, Math.min(WORLD_HEIGHT - 102, y));
  const spawnX = playWidth + xOffset;
  const speedMul =
    kind === 'crow'
      ? 1.22
      : kind === 'moth'
      ? 0.94
      : kind === 'carp'
      ? 1.14
      : kind === 'crane'
      ? 1.18
      : kind === 'kirin'
      ? 1.16
      : 1;
  const scale =
    kind === 'crow'
      ? 1
      : kind === 'moth'
      ? 1.02
      : kind === 'carp'
      ? 1.04
      : kind === 'crane'
      ? 1.04
      : kind === 'kirin'
      ? 1.06
      : 1;
  state.clouds.push({
    id: state.nextEntityId++,
    x: spawnX,
    y: clampedY,
    baseY: clampedY,
    kind,
    phase: rng() * Math.PI * 2,
    speedMul,
    scale,
    warned: kind !== 'gale' && kind !== 'crane',
    aimLocked: false,
    style: unlockedStyles[Math.floor(rng() * unlockedStyles.length) % unlockedStyles.length],
    dir: dirOverride ?? (kind === 'crow' ? (clampedY < WORLD_HEIGHT * 0.48 ? 1 : -1) : undefined),
    hoverTicks: kind === 'crane' ? 0 : undefined,
    darted: kind === 'crane' ? false : undefined,
    spawnX,
    age: 0,
  });
  return true;
}

/** Triggers a specific random incident cleanly using the shared 4 runtime hooks. */
export function startIncident(
  state: SimState,
  id: IncidentId,
  playWidth = CANONICAL_PLAY_WIDTH,
  rng: RngFn = Math.random,
  events: GameEvent[] = []
): void {
  const def: IncidentDefinition = getIncidentDef(id);
  const unlockedStyles = getUnlockedOniStyles(state.score);
  const streakCol = state.combo.length > 0 ? state.combo[0] : YELLOW_ORB_COL;
  const lockedColor: OrbColor | undefined =
    id === 'sakura_squall'
      ? RED_ORB_COL
      : id === 'mirror_color_flip' || id === 'pearl_shrine'
      ? streakCol
      : undefined;
  const lockedStyle =
    id === 'tribe_parade'
      ? unlockedStyles[Math.floor(rng() * unlockedStyles.length) % unlockedStyles.length]
      : undefined;
  const dir: 1 | -1 | undefined =
    id === 'crosswind_gust' ? (rng() < 0.5 ? -1 : 1) : undefined;

  state.activeIncident = {
    id: def.id,
    label: def.label,
    phase: 'telegraph',
    phaseTicksLeft: INCIDENT_TELEGRAPH_TICKS,
    elapsedTicks: 0,
    totalTicks: INCIDENT_TELEGRAPH_TICKS + def.durationTicks + INCIDENT_FADE_TICKS,
    dir,
    lockedColor,
    lockedStyle,
    seed: Math.floor(rng() * 100000),
    spawnedCount: 0,
  };
  state.incidentCount += 1;
  state.recentIncidents = [...state.recentIncidents, def.id].slice(-INCIDENT_RECENT_MEMORY);
  state.tierToast = {
    score: state.score,
    label: def.label,
    ticksLeft: 144,
  };
  events.push({ type: 'incident_start', id: def.id, label: def.label });

  // Immediate one-shot setup effects for instant delight
  if (id === 'meteor_cascade') {
    const startY = 82;
    const stepY = (WORLD_HEIGHT - 190) / 13;
    const col = lockedColor ?? YELLOW_ORB_COL;
    for (let i = 0; i < 14; i++) {
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 32 + i * 38,
        y: Math.max(64, Math.min(WORLD_HEIGHT - 84, startY + i * stepY + Math.sin(i * 0.7) * 14)),
        col: i % 5 === 4 ? RED_ORB_COL : col,
        phase: rng() * Math.PI * 2,
        pulled: false,
      });
    }
    state.incidentBonusOrbs += 14;
  } else if (id === 'triple_ring_arch') {
    const centerBase = WORLD_HEIGHT * 0.48;
    const archDir = rng() < 0.5 ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const y = Math.max(118, Math.min(WORLD_HEIGHT - 142, centerBase + archDir * (i - 1) * 74));
      state.rings.push({
        id: state.nextEntityId++,
        x: playWidth + 68 + i * 168,
        y,
        baseY: y,
        rx: 13,
        ry: i === 2 ? 41 : 38,
        phase: rng() * Math.PI * 2,
        isGolden: i === 2,
        passed: false,
      });
    }
  } else if (id === 'jade_tide') {
    const ry = 185 + rng() * (WORLD_HEIGHT - 360);
    for (let i = 0; i < 6; i++) {
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 78 + i * 62,
        y: ry + Math.sin(i * 0.9) * 18,
        col: BLUE_ORB_COL,
        phase: i * 0.5,
        pulled: false,
      });
    }
    state.incidentBonusOrbs += 6;
  } else if (id === 'pearl_shrine') {
    const py = 160 + rng() * (WORLD_HEIGHT - 330);
    state.pearl = {
      x: playWidth + 68,
      y: py,
      baseY: py,
      phase: rng() * Math.PI * 2,
    };
    const haloCol = lockedColor ?? YELLOW_ORB_COL;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 68 + Math.cos(ang) * 52,
        y: Math.max(66, Math.min(WORLD_HEIGHT - 84, py + Math.sin(ang) * 48)),
        col: haloCol,
        phase: ang,
        pulled: false,
      });
    }
    state.incidentBonusOrbs += 6;
  } else if (id === 'mirror_color_flip') {
    const targetCol = lockedColor ?? YELLOW_ORB_COL;
    for (const orb of state.stars) {
      if (!orb.isWild && !orb.isDecoy && !orb.isCloud) {
        orb.col = targetCol;
      }
    }
  } else if (id === 'twin_comets') {
    const speedFactor = Math.min(3.05, getDifficultyParams(state.score, playWidth).speedFactor);
    state.comet = {
      id: state.nextEntityId++,
      x: playWidth + 42,
      y: 96,
      vx: -3.15 * (0.94 + speedFactor * 0.08),
      vy: 0.92,
      caught: false,
    };
    state.extraComet = {
      id: state.nextEntityId++,
      x: playWidth + 92,
      y: WORLD_HEIGHT - 122,
      vx: -3.15 * (0.94 + speedFactor * 0.08),
      vy: -0.92,
      caught: false,
    };
  } else if (id === 'calm_eye') {
    state.nextCloudTicks = Math.max(state.nextCloudTicks, 340);
    for (let i = 0; i < 6; i++) {
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 80 + i * 56,
        y: WORLD_HEIGHT * 0.46 + Math.sin(i * 0.8) * 28,
        col: YELLOW_ORB_COL,
        phase: i * 0.6,
        pulled: false,
      });
    }
    state.incidentBonusOrbs += 6;
  } else if (id === 'cinder_flock' && state.mode === 'classic') {
    const offsets = [72, 162, 252];
    const ys = [148, WORLD_HEIGHT - 168, 178];
    for (let i = 0; i < 3; i++) {
      pushIncidentCloud(state, playWidth, 'crow', ys[i], offsets[i], rng, i === 1 ? -1 : 1);
    }
  } else if (id === 'eclipse_warning' && state.mode === 'classic') {
    const unlocked = getUnlockedMythicalEnemies(state.score);
    const highest = unlocked.length > 0 ? unlocked[unlocked.length - 1] : 'thunder';
    pushIncidentCloud(state, playWidth, highest, WORLD_HEIGHT * 0.46, 94, rng);
  } else if (id === 'koi_fountain' && state.mode === 'classic') {
    pushIncidentCloud(state, playWidth, 'carp', WORLD_HEIGHT - 128, 78, rng, -1);
    pushIncidentCloud(state, playWidth, 'carp', WORLD_HEIGHT - 138, 224, rng, -1);
    for (let i = 0; i < 6; i++) {
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 135 + i * 42,
        y: 128 + Math.abs(i - 2.5) * 18,
        col: BLUE_ORB_COL,
        phase: i * 0.4,
        pulled: false,
      });
    }
    state.incidentBonusOrbs += 6;
  } else if (id === 'mirror_crane_duel' && state.mode === 'classic') {
    pushIncidentCloud(state, playWidth, 'crane', state.y, 92, rng);
  }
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
  if (state.ascentTicks > 0) state.ascentTicks -= 1;
  if (state.tailBurstCooldownTicks > 0) state.tailBurstCooldownTicks -= 1;
  if (state.waveShimmerTicks > 0) state.waveShimmerTicks -= 1;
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
  const effectiveScoreMul = mods.scoreMul * (state.ascentTicks > 0 ? 2 : 1);
  const waveLevel = Math.min(8, Math.max(1, state.waveNumber));
  const waveTuning = getClassicWaveTuning(state.score);
  const inActiveClassicWave = state.mode === 'classic' && state.wavePhase === 'active';
  const inActiveZenFlurry = state.mode === 'zen' && state.wavePhase === 'active';
  const inBreather = state.wavePhase === 'breather';
  const waveSpeedBoost = inActiveClassicWave ? waveTuning.speedBoost : 1;
  const inc = state.activeIncident;
  const incEnv = getIncidentEnvelope(inc);
  const incSpeedBoost = inc?.id === 'tailwind_rush' ? 1 + 0.18 * incEnv : 1;
  const speedFactor = Math.min(3.3, difficulty.speedFactor * mods.speedMul * waveSpeedBoost * incSpeedBoost);
  const { handlingMul } = difficulty;

  // Smooth buoyant flight physics inspired by the original feel, slightly crisper on touch
  // and gently scaled with speedFactor so high-score dodging remains responsive
  const lowGravMul = inc?.id === 'low_gravity' ? 1 - 0.35 * incEnv : 1;
  const windPush = inc?.id === 'crosswind_gust' ? (inc.dir ?? 1) * 0.036 * incEnv : 0;
  const accel = (hold ? -0.155 : 0.118 * lowGravMul) * handlingMul + windPush;
  state.vy = Math.max(-3.35 * handlingMul, Math.min(3.2 * handlingMul, state.vy + accel));
  // Subtle damping near release makes hovering feel silkier
  if (!hold && state.vy < 0) state.vy *= inc?.id === 'low_gravity' ? 0.992 : 0.985;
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
    } else if (inc?.id === 'sakura_squall') {
      col = RED_ORB_COL;
    } else if (inc?.id === 'mirror_color_flip' && inc.lockedColor) {
      col = inc.lockedColor;
    } else if (
      (activeId === 'quick_bite' || activeId === 'golden_calm' || activeId === 'golden_only') &&
      rng() < 0.42
    ) {
      col = YELLOW_ORB_COL;
    } else if ((activeId === 'speed_sip' || activeId === 'azure_rush') && rng() < 0.42) {
      col = BLUE_ORB_COL;
    } else if (activeId === 'heavy_scales' && rng() < 0.42) {
      col = RED_ORB_COL;
    } else if (
      state.combo.length >= 2 &&
      state.combo.length < COMBO_LENGTH &&
      rng() < (state.combo.length >= COMBO_LENGTH - 1 ? 0.48 : 0.4)
    ) {
      col = state.combo[0]; // Gentle nudge toward completing a 5-orb matching streak
    } else {
      col = pickOrbColor(rng);
    }

    let isWild = false;
    if (
      inc?.id === 'sunshower_prism' &&
      inc.phase === 'active' &&
      inc.spawnedCount < 2 &&
      inc.elapsedTicks >= (inc.spawnedCount === 0 ? 110 : 290)
    ) {
      isWild = true;
      inc.spawnedCount += 1;
    } else if (
      !isCloud &&
      state.tick >= 1080 &&
      activeId !== 'golden_only' &&
      activeId !== 'pure_flight' &&
      rng() < (state.combo.length === COMBO_LENGTH - 1 ? 0.07 : 0.04)
    ) {
      isWild = true;
    }

    const orbY = 62 + rng() * (WORLD_HEIGHT - 144);
    state.stars.push({
      id: state.nextEntityId++,
      x: playWidth + 28,
      y: orbY,
      col,
      phase: rng() * Math.PI * 2,
      pulled: false,
      isCloud: isCloud || undefined,
      isWild: isWild || undefined,
    });

    // Firefly Mirage spawns harmless soft translucent echo decoys beside real orbs (max 2 active)
    if (
      inc?.id === 'firefly_mirage' &&
      inc.phase === 'active' &&
      !isWild &&
      state.stars.filter((s) => s.isDecoy).length < 2 &&
      rng() < 0.35
    ) {
      const offsetY = orbY < WORLD_HEIGHT * 0.5 ? 54 : -54;
      state.stars.push({
        id: state.nextEntityId++,
        x: playWidth + 46,
        y: Math.max(70, Math.min(WORLD_HEIGHT - 92, orbY + offsetY)),
        col,
        phase: rng() * Math.PI * 2,
        pulled: false,
        isDecoy: true,
      });
    }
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
    state.nextLanternTicks = 1200 + Math.floor(rng() * 480);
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

  // Spawn Jade Cloud Rings & every 3rd-in-streak Golden Gate (both Classic & Zen; flurries in Zen)
  const maxRings = inActiveZenFlurry ? 3 : 1;
  if (--state.nextRingTicks <= 0 && state.rings.length < maxRings) {
    const isGolden = state.ringStreak >= 2;
    let ringY = inActiveZenFlurry
      ? WORLD_HEIGHT * 0.48 + Math.sin(state.tick * 0.032) * 145
      : 128 + rng() * (WORLD_HEIGHT - 270);
    ringY = Math.max(118, Math.min(WORLD_HEIGHT - 142, ringY));
    // Keep ring center politely clear of nearby Oni masks for fair sightlines
    for (const c of state.clouds) {
      if (c.x > playWidth - 120 && Math.abs(c.baseY - ringY) < 76) {
        ringY = ringY < WORLD_HEIGHT * 0.5 ? Math.min(WORLD_HEIGHT - 148, c.baseY + 110) : Math.max(122, c.baseY - 110);
      }
    }
    state.rings.push({
      id: state.nextEntityId++,
      x: playWidth + 48,
      y: ringY,
      baseY: ringY,
      rx: 13,
      ry: isGolden ? 41 : 38,
      phase: rng() * Math.PI * 2,
      isGolden,
      passed: false,
    });
    state.nextRingTicks = inActiveZenFlurry
      ? Math.max(144, 180 - (waveLevel - 1) * 6)
      : 840 + Math.floor(rng() * 360);
  }

  // Spawn rare diagonal Shooting Star / Comet (both Classic & Zen)
  if (--state.nextCometTicks <= 0 && !state.comet) {
    state.comet = {
      id: state.nextEntityId++,
      x: playWidth + 42,
      y: 78 + rng() * 140,
      vx: -3.2 * (0.94 + speedFactor * 0.1),
      vy: 0.92 + rng() * 0.55,
      caught: false,
    };
    state.nextCometTicks = 1680 + Math.floor(rng() * 720);
  }

  // Spawn Oni masks & formations (Classic mode only; Zen mode keeps skies serene)
  if (state.mode === 'classic' && --state.nextCloudTicks <= 0) {
    // Enforce strict on-screen active dragon cap in BOTH normal play and 100-pt survival waves
    let activeOnScreen = 0;
    for (let cIdx = 0; cIdx < state.clouds.length; cIdx++) {
      if (state.clouds[cIdx].x > -40) activeOnScreen += 1;
    }
    const remainingSlots = difficulty.maxActiveDragons - activeOnScreen;
    if (remainingSlots <= 0) {
      state.nextCloudTicks = 24;
    } else {
      const effGaleChance = inActiveClassicWave
        ? Math.min(waveTuning.galeCap, difficulty.galeChance + waveTuning.galeBonus)
        : difficulty.galeChance;
      const effThunderChance = inActiveClassicWave
        ? Math.min(waveTuning.thunderCap, difficulty.thunderChance + waveTuning.thunderBonus)
        : difficulty.thunderChance;

      const unlockedOniStyles = getUnlockedOniStyles(state.score);
      const unlockedMythicals = getUnlockedMythicalEnemies(state.score);
      const clampOniY = (y: number) => Math.max(88, Math.min(WORLD_HEIGHT - 112, y));
      const pushOni = (baseY: number, xOffset: number, forcedKind?: CloudKind) => {
        let kind: CloudKind = forcedKind ?? 'mist';
        if (!forcedKind) {
          if (unlockedMythicals.length > 0) {
            const hasKirin = state.clouds.some((c) => c.kind === 'kirin');
            const pool = hasKirin
              ? unlockedMythicals.filter((m) => m !== 'kirin')
              : unlockedMythicals;
            const mythicChance = Math.min(0.48, 0.3 + unlockedMythicals.length * 0.036);
            if (pool.length > 0 && rng() < mythicChance) {
              kind = pool[Math.floor(rng() * pool.length) % pool.length];
            }
          }
          if (kind === 'mist') {
            if (effGaleChance > 0 && rng() < effGaleChance) {
              kind = 'gale';
            } else if (effThunderChance > 0 && rng() < effThunderChance) {
              kind = 'thunder';
            }
          }
        }
        const isMythic =
          kind === 'crow' ||
          kind === 'moth' ||
          kind === 'carp' ||
          kind === 'crane' ||
          kind === 'kirin';
        let speedMul = 1;
        if (kind === 'gale') speedMul = difficulty.galeSpeedMul;
        else if (kind === 'thunder') speedMul = 1.05 + Math.min(difficulty.milestoneLevel, 9) * 0.018;
        else if (kind === 'crow') speedMul = 1.22;
        else if (kind === 'moth') speedMul = 0.94;
        else if (kind === 'carp') speedMul = 1.14;
        else if (kind === 'crane') speedMul = 1.18;
        else if (kind === 'kirin') speedMul = 1.16;

        const scale =
          kind === 'gale'
            ? 0.88
            : kind === 'thunder'
            ? 1.04
            : kind === 'crow'
            ? 1
            : kind === 'moth'
            ? 1.02
            : kind === 'carp'
            ? 1.04
            : kind === 'crane'
            ? 1.04
            : kind === 'kirin'
            ? 1.06
            : 0.92 + rng() * 0.22;

        const spawnOffset =
          kind === 'gale'
            ? Math.max(145, xOffset)
            : isMythic
            ? Math.max(72, xOffset)
            : Math.max(58, xOffset);
        const spawnX = playWidth + spawnOffset;

        let dir: 1 | -1 | undefined;
        let y = clampOniY(baseY);
        if (kind === 'crow') {
          dir = y < WORLD_HEIGHT * 0.48 ? 1 : -1;
        } else if (kind === 'carp') {
          // Enter low/high opposite leap direction so the parabolic sky leap sweeps across open sky
          dir = rng() < 0.5 ? -1 : 1;
          y = dir === -1 ? WORLD_HEIGHT - 122 - rng() * 34 : 106 + rng() * 34;
        } else if (kind === 'kirin') {
          // Stride hops upward from baseY, so keep baseY in the lower-mid band
          y = Math.max(168, Math.min(WORLD_HEIGHT - 102, y));
        }

        state.clouds.push({
          id: state.nextEntityId++,
          x: spawnX,
          y,
          baseY: y,
          kind,
          phase: rng() * Math.PI * 2,
          speedMul,
          scale,
          warned: kind !== 'gale' && kind !== 'crane',
          sweepFreq: kind === 'thunder' ? difficulty.enragedSweepFreq : undefined,
          sweepAmp: kind === 'thunder' ? difficulty.thunderBobAmp : undefined,
          aimLocked: false,
          style:
            inc?.id === 'tribe_parade' && inc.lockedStyle
              ? inc.lockedStyle
              : unlockedOniStyles[Math.floor(rng() * unlockedOniStyles.length) % unlockedOniStyles.length],
          dir,
          hoverTicks: kind === 'crane' ? 0 : undefined,
          darted: kind === 'crane' ? false : undefined,
          spawnX,
          age: 0,
        });
      };

      const formRoll = rng();
      const waveEnd = inActiveClassicWave
        ? Math.min(waveTuning.waveCap, difficulty.waveChance + 0.11)
        : difficulty.waveChance;
      const gateEnd = waveEnd + (inActiveClassicWave ? Math.min(0.38, difficulty.gateChance + 0.13) : difficulty.gateChance);
      const pairEnd = gateEnd + (inActiveClassicWave ? Math.min(0.38, difficulty.pairChance + 0.1) : difficulty.pairChance);
      const waveStaggerX = inActiveClassicWave
        ? waveTuning.waveStaggerX
        : state.score >= 1000
        ? 84
        : 96;
      const effMinGateGap = inActiveClassicWave
        ? Math.max(112, difficulty.minGateGap - waveTuning.gateGapTighten)
        : difficulty.minGateGap;
      let extraDelay = 0;

      if (formRoll < waveEnd && remainingSlots >= 3) {
        // 3-Oni diagonal wave with horizontal stagger so player always has weaving space
        const dir = rng() < 0.5 ? 1 : -1;
        const startY = dir > 0 ? 128 + rng() * 68 : WORLD_HEIGHT - 160 - rng() * 64;
        const stepY = dir * 108;
        for (let w = 0; w < 3; w++) {
          const rank: CloudKind = w === 1 && effThunderChance > 0 ? 'thunder' : 'mist';
          pushOni(startY + w * stepY, 58 + w * waveStaggerX, rank);
        }
        extraDelay = 34;
      } else if (formRoll < gateEnd && remainingSlots >= 2) {
        // High-low vertical gate with guaranteed navigable escape gap >= effMinGateGap (floor 112px)
        const gapCenter = 165 + rng() * (WORLD_HEIGHT - 340);
        const halfSpan = effMinGateGap * 0.5 + 34;
        const topY = clampOniY(gapCenter - halfSpan);
        const bottomY = clampOniY(gapCenter + halfSpan);
        // Guard against edge clamping collapsing the gap
        if (bottomY - topY >= effMinGateGap + 42) {
          pushOni(topY, 62, 'mist');
          pushOni(bottomY, 62, rng() < 0.45 ? 'thunder' : 'mist');
        } else {
          pushOni(gapCenter, 62);
        }
        extraDelay = 26;
      } else if (formRoll < pairEnd && remainingSlots >= 2) {
        // Staggered pair forcing two distinct vertical adjustments in quick succession
        const firstY = computeFairCloudY(state.clouds, playWidth, rng);
        const secondY = firstY < WORLD_HEIGHT * 0.5 ? firstY + 150 : firstY - 150;
        pushOni(firstY, 58);
        pushOni(secondY, 152, effGaleChance > 0 && rng() < 0.35 ? 'gale' : undefined);
        extraDelay = 20;
      } else {
        const baseY = computeFairCloudY(state.clouds, playWidth, rng);
        pushOni(baseY, 58);
      }

      const baseDelay = Math.max(
        difficulty.cloudMinDelay,
        Math.round(difficulty.cloudBaseDelay + extraDelay + (rng() * 24 - 12))
      );
      if (inActiveClassicWave) {
        state.nextCloudTicks = Math.max(waveTuning.minDelay, Math.round(baseDelay * waveTuning.delayMul));
      } else if (inBreather) {
        state.nextCloudTicks = Math.round(baseDelay * 1.45);
      } else {
        state.nextCloudTicks = baseDelay;
      }
    }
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
        bonus = addScoreWithMul(state, 5, effectiveScoreMul);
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
      const bonus = addScoreWithMul(state, 3, effectiveScoreMul);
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

  // Update Jade Cloud Rings & Golden Gates
  let ringWrite = 0;
  for (let i = 0; i < state.rings.length; i++) {
    const ring = state.rings[i];
    const prevX = ring.x;
    ring.x -= 2.05 * speedFactor;
    ring.y = ring.baseY;

    if (!ring.passed && prevX >= dragonX && ring.x < dragonX) {
      if (Math.abs(state.y - ring.y) <= ring.ry - 3) {
        ring.passed = true;
        state.ringsPassed += 1;
        const isGolden = ring.isGolden;
        if (isGolden) {
          state.goldenGatesPassed += 1;
          state.ringStreak = 0;
        } else {
          state.ringStreak += 1;
        }
        const rawBonus = isGolden ? 8 : 4;
        const bonusOrbs = isGolden ? 2 : 0;
        const bonus = addScoreWithMul(state, rawBonus, effectiveScoreMul);
        if (bonusOrbs > 0) state.bonusOrbsEarned += bonusOrbs;
        events.push({
          type: 'ring_pass',
          x: dragonX + 12,
          y: ring.y,
          bonus,
          isGolden,
          streak: isGolden ? 3 : state.ringStreak,
          bonusOrbs,
        });
        addAscentCharge(state, isGolden ? 2 : 1, dragonX, events);
      } else {
        // Missed a ring — gently reset streak with no penalty
        state.ringStreak = 0;
      }
    }

    if (ring.x > -46) {
      state.rings[ringWrite++] = ring;
    }
  }
  state.rings.length = ringWrite;

  // Update Shooting Star / Comet
  if (state.comet) {
    const cm = state.comet;
    cm.x += cm.vx;
    cm.y += cm.vy;
    if (!cm.caught && Math.hypot(cm.x - dragonX, cm.y - state.y) <= 38) {
      cm.caught = true;
      state.cometsCaught += 1;
      const bonus = addScoreWithMul(state, 4, effectiveScoreMul);
      const bonusOrbs = 3;
      state.bonusOrbsEarned += bonusOrbs;
      events.push({
        type: 'comet_catch',
        x: cm.x,
        y: cm.y,
        bonus,
        bonusOrbs,
      });
      addAscentCharge(state, 1, dragonX, events);
      state.comet = null;
    } else if (cm.x < -80 || cm.y > WORLD_HEIGHT + 60) {
      state.comet = null;
    }
  }

  // Update optional secondary comet from Golden Twin Comets incident
  if (state.extraComet) {
    const cm = state.extraComet;
    cm.x += cm.vx;
    cm.y += cm.vy;
    if (!cm.caught && Math.hypot(cm.x - dragonX, cm.y - state.y) <= 38) {
      cm.caught = true;
      state.cometsCaught += 1;
      const bonus = addScoreWithMul(state, 4, effectiveScoreMul);
      const bonusOrbs = 3;
      state.bonusOrbsEarned += bonusOrbs;
      events.push({
        type: 'comet_catch',
        x: cm.x,
        y: cm.y,
        bonus,
        bonusOrbs,
      });
      addAscentCharge(state, 1, dragonX, events);
      state.extraComet = null;
    } else if (cm.x < -80 || cm.y < -60 || cm.y > WORLD_HEIGHT + 60) {
      state.extraComet = null;
    }
  }

  // Update bonus collectible lanterns spawned during Paper Lantern Release
  if (state.extraLanterns.length > 0) {
    let lWrite = 0;
    for (let i = 0; i < state.extraLanterns.length; i++) {
      const ln = state.extraLanterns[i];
      ln.x -= 1.85 * speedFactor;
      ln.y = ln.baseY + Math.sin(state.tick * 0.036 + ln.phase) * 14;
      if (Math.hypot(ln.x - dragonX, ln.y - state.y) < 34) {
        const bonus = addScoreWithMul(state, 3, effectiveScoreMul);
        state.lanternsCollected += 1;
        events.push({ type: 'lantern', x: ln.x, y: ln.y, col: ln.col, bonus });
        addAscentCharge(state, 1, dragonX, events);
        continue;
      }
      if (ln.x > -48) {
        state.extraLanterns[lWrite++] = ln;
      }
    }
    state.extraLanterns.length = lWrite;
  }

  // Update optional perk expiry countdown & time-based perk progress
  if (state.activeTask) {
    const task = state.activeTask;
    if (task.id === 'cold_streak' || task.id === 'pure_flight') {
      task.progress += 1;
      if (task.progress >= task.target) {
        completeActiveTask(state, events, effectiveScoreMul);
      }
    } else if (task.id === 'high_flyer') {
      if (state.y < WORLD_HEIGHT * 0.5) {
        task.progress += 1;
        if (task.progress >= task.target) {
          completeActiveTask(state, events, effectiveScoreMul);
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
  const magnetOn = state.magnetTicks > 0 || mods.magnetActive || state.ascentTicks > 0;
  const pullActive = magnetOn;
  const magnetRange = magnetOn ? 230 : 185;
  const pullRateX = magnetOn ? 0.075 : 0.048;
  const pullRateY = magnetOn ? 0.095 : 0.056;
  const orbPickupRadius = mods.dragonScale > 1 ? 33.5 : 30;
  const orbPickupRadiusSq = orbPickupRadius * orbPickupRadius;
  let starWrite = 0;
  for (let i = 0; i < state.stars.length; i++) {
    const orb = state.stars[i];
    orb.x -= 2.1 * speedFactor;
    orb.pulled = false;

    if (pullActive && !orb.isDecoy && orb.x < dragonX + magnetRange && orb.x > dragonX - 50) {
      // Avoid pulling forbidden orbs straight into the player during Pure Flight
      const isForbidden =
        state.activeTask?.id === 'pure_flight' &&
        !orb.isCloud &&
        !orb.isWild &&
        orb.col === state.activeTask.forbiddenCol;
      if (!isForbidden) {
        orb.pulled = true;
        orb.x += (dragonX - orb.x) * pullRateX;
        orb.y += (state.y - orb.y) * pullRateY;
      }
    }

    const dxOrb = orb.x - dragonX;
    const dyOrb = orb.y - state.y;
    if (dxOrb * dxOrb + dyOrb * dyOrb < orbPickupRadiusSq) {
      if (orb.isDecoy) {
        // Harmless Firefly Mirage decoy dissolves silently on touch
        continue;
      }
      const incExtraRaw =
        inc?.id === 'tailwind_rush' || inc?.id === 'eclipse_warning' || inc?.id === 'firefly_mirage'
          ? 1
          : 0;
      const waveOrbMul = state.wavePhase === 'active' ? 2 : 1;
      const gainedPts = addScoreWithMul(state, mods.orbValueMul * waveOrbMul + incExtraRaw, effectiveScoreMul);
      if (incExtraRaw > 0) state.incidentBonusScore += incExtraRaw;
      state.totalStars += 1;

      const resolvedCol: OrbColor =
        orb.isWild && state.combo.length > 0 ? state.combo[0] : orb.col;

      if (!orb.isCloud) {
        const matchesPrev =
          state.combo.length > 0 && (orb.isWild || state.combo[0] === resolvedCol);
        state.combo = matchesPrev ? [...state.combo, resolvedCol] : [resolvedCol];
        state.gotForTail = state.combo.length;
      }

      events.push({
        type: 'star',
        x: orb.x,
        y: orb.y,
        col: orb.isWild ? '#fff3d6' : orb.isCloud ? '#eef6ff' : orb.col,
        comboStep: state.combo.length,
        pitchIndex: (state.totalStars - 1) % 5,
        points: gainedPts,
        isCloud: orb.isCloud,
        isWild: orb.isWild,
      });

      if (!orb.isCloud && state.combo.length >= COMBO_LENGTH) {
        const bonus = addScoreWithMul(state, 5, effectiveScoreMul);
        state.comboCount += 1;
        state.combo = [];
        state.gotForTail = 0;
        events.push({
          type: 'combo',
          x: dragonX,
          y: state.y,
          col: resolvedCol,
          bonus,
        });
        state.tailSegments.push(resolvedCol);
        if (state.tailSegments.length > state.peakTail) {
          state.peakTail = state.tailSegments.length;
        }
        events.push({
          type: 'tail_grow',
          x: dragonX - 24,
          y: state.y,
          col: resolvedCol,
          tailLength: state.tailSegments.length,
        });
        addAscentCharge(state, 2, dragonX, events);
      }

      // Tail Lantern Burst: sweeping fast through an orb when tail has 4+ segments
      if (
        state.tailSegments.length >= TAIL_BURST_MIN_TAIL &&
        state.tailBurstCooldownTicks <= 0 &&
        Math.abs(state.vy) >= TAIL_BURST_SPEED_THRESHOLD
      ) {
        let nearbyOrbs = 0;
        for (let k = 0; k < state.stars.length; k++) {
          if (k === i) continue;
          const other = state.stars[k];
          if (Math.hypot(other.x - dragonX, other.y - state.y) <= 140) {
            nearbyOrbs += 1;
          }
        }
        const rawBurst = Math.min(8, 4 + nearbyOrbs * 2);
        const burstBonus = addScoreWithMul(state, rawBurst, effectiveScoreMul);
        state.tailBurstCooldownTicks = TAIL_BURST_COOLDOWN_TICKS;
        state.tailBursts += 1;

        let clearedOniX: number | undefined;
        let clearedOniY: number | undefined;
        if (state.mode === 'classic' && state.clouds.length > 0) {
          let closestIdx = -1;
          let closestDist = 155;
          for (let cIdx = 0; cIdx < state.clouds.length; cIdx++) {
            const c = state.clouds[cIdx];
            const d = Math.hypot(c.x - dragonX, c.y - state.y);
            if (d <= closestDist) {
              closestDist = d;
              closestIdx = cIdx;
            }
          }
          if (closestIdx >= 0) {
            const cleared = state.clouds[closestIdx];
            clearedOniX = cleared.x;
            clearedOniY = cleared.y;
            state.clouds.splice(closestIdx, 1);
          }
        }

        events.push({
          type: 'tail_burst',
          x: dragonX,
          y: state.y,
          bonus: burstBonus,
          clearedOniX,
          clearedOniY,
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
          completeActiveTask(state, events, effectiveScoreMul);
        }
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
    const age = (cloud.age ?? 0) + 1;
    cloud.age = age;
    const spawnX = cloud.spawnX ?? playWidth + 58;

    if (cloud.kind === 'crane') {
      if (!cloud.darted) {
        if ((cloud.hoverTicks ?? 0) > 0) {
          // Hover & crimson eye-flare telegraph: pause horizontal motion, altitude already locked
          cloud.hoverTicks = Math.max(0, (cloud.hoverTicks ?? 0) - 1);
          cloud.y = cloud.baseY + Math.sin(age * 0.26 + cloud.phase) * 3.5;
          if (cloud.hoverTicks === 0) {
            cloud.darted = true;
          }
        } else {
          cloud.x -= 1.6 * speedFactor * cloud.speedMul;
          cloud.y = cloud.baseY + Math.sin(age * 0.055 + cloud.phase) * 10;
          if (!cloud.warned && cloud.x <= playWidth * 0.72) {
            // Lock altitude once right as hover begins — zero homing during hover or dart
            const lockedY = cloud.baseY + (state.y - cloud.baseY) * 0.65;
            cloud.baseY = Math.max(82, Math.min(WORLD_HEIGHT - 102, lockedY));
            cloud.aimLocked = true;
            cloud.warned = true;
            cloud.hoverTicks = 34;
            events.push({ type: 'cloud_warn', y: cloud.baseY, style: cloud.style });
          }
        }
      } else {
        // Straight locked-altitude dart across the sky
        cloud.x -= 3.45 * speedFactor;
        cloud.y = cloud.baseY;
      }
    } else {
      cloud.x -= 1.6 * speedFactor * cloud.speedMul;

      if (cloud.kind === 'gale' && !cloud.warned && cloud.x <= playWidth + 95) {
        // Gently lock onto dragon's altitude right before emitting warning horn (never homes mid-dash)
        const effSwiftAim = inActiveClassicWave
          ? Math.min(waveTuning.swiftAimCap, difficulty.swiftAimFactor + waveTuning.swiftAimBonus)
          : difficulty.swiftAimFactor;
        if (!cloud.aimLocked && effSwiftAim > 0) {
          const aimed = cloud.baseY + (state.y - cloud.baseY) * effSwiftAim;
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
      } else if (cloud.kind === 'crow') {
        const span = Math.max(420, spawnX * 0.92);
        const u = Math.max(0, Math.min(1, (spawnX - cloud.x) / span));
        const dir = cloud.dir ?? 1;
        cloud.y = Math.max(58, Math.min(WORLD_HEIGHT - 74, cloud.baseY + dir * Math.sin(u * Math.PI) * 92));
      } else if (cloud.kind === 'moth') {
        const wave = Math.sin(age * 0.042 + cloud.phase) * 58 + Math.sin(age * 0.084 + cloud.phase) * 18;
        cloud.y = Math.max(60, Math.min(WORLD_HEIGHT - 78, cloud.baseY + wave));
      } else if (cloud.kind === 'carp') {
        const span = Math.max(460, spawnX * 0.95);
        const u = Math.max(0, Math.min(1, (spawnX - cloud.x) / span));
        const dir = cloud.dir ?? -1;
        cloud.y = Math.max(56, Math.min(WORLD_HEIGHT - 74, cloud.baseY + dir * Math.sin(u * Math.PI) * 195));
      } else if (cloud.kind === 'kirin') {
        const hop = -Math.abs(Math.sin(age * 0.055 + cloud.phase)) * 66;
        cloud.y = Math.max(60, Math.min(WORLD_HEIGHT - 74, cloud.baseY + hop));
      } else {
        cloud.y = cloud.baseY + Math.sin(state.tick * 0.016 + cloud.phase) * 5;
      }
    }

    let baseHitX = 36;
    let baseHitY = 23;
    if (cloud.kind === 'crow') {
      baseHitX = 28;
      baseHitY = 18;
    } else if (cloud.kind === 'moth') {
      baseHitX = 26;
      baseHitY = 24;
    } else if (cloud.kind === 'carp') {
      baseHitX = 32;
      baseHitY = 20;
    } else if (cloud.kind === 'crane') {
      baseHitX = 30;
      baseHitY = 16;
    } else if (cloud.kind === 'kirin') {
      baseHitX = 32;
      baseHitY = 22;
    }
    const hitX = baseHitX * cloud.scale * mods.hitboxScale;
    const hitY = baseHitY * cloud.scale * mods.hitboxScale;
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
        state.gotForTail = 0;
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
      cloud.x <= dragonX + 10 &&
      cloud.x >= dragonX - hitX &&
      absDy >= hitY &&
      absDy <= hitY + 46
    ) {
      // Independent Classic Oni Near-Miss Graze bonus (introduced smoothly after ~13s)
      if (!cloud.grazed && state.tick >= 780 && state.safeTicks <= 0 && absDy <= hitY + 40) {
        cloud.grazed = true;
        state.grazes += 1;
        const isCraneDuel = inc?.id === 'mirror_crane_duel' && cloud.kind === 'crane';
        const rawGraze = isCraneDuel ? 6 : 3;
        if (isCraneDuel) state.incidentBonusScore += 3;
        const grazeBonus = addScoreWithMul(state, rawGraze, effectiveScoreMul);
        events.push({
          type: 'graze',
          x: dragonX,
          y: state.y,
          bonus: grazeBonus,
        });
      }
      // Optional Close Call perk tracking (unchanged)
      if (!cloud.nearMissed && state.activeTask?.id === 'close_call') {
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
          completeActiveTask(state, events, effectiveScoreMul);
        }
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

  // 100-point Survival Wave (Classic) & Bonus Ring Flurry (Zen) state machine
  if (state.wavePhase === 'warning') {
    state.waveTimerTicks -= 1;
    if (state.waveTimerTicks <= 0) {
      state.wavePhase = 'active';
      state.waveTimerTicks = getWaveDurationTicks(state.waveNumber);
      if (state.mode === 'zen') {
        // Kick off the flowing ring arc immediately
        state.nextRingTicks = Math.min(state.nextRingTicks, 18);
      }
    }
  } else if (state.wavePhase === 'active') {
    state.waveTimerTicks -= 1;
    if (state.waveTimerTicks <= 0) {
      const rawClearBonus = getWaveClearBonus(state.waveNumber);
      const bonus = addScoreWithMul(state, rawClearBonus, effectiveScoreMul);
      state.wavesCleared += 1;
      state.waveShimmerTicks = WAVE_SHIMMER_TICKS;
      state.wavePhase = 'breather';
      state.waveTimerTicks = WAVE_BREATHER_TICKS;
      if (state.mode === 'classic') {
        // Polite exhale cushion so players feel relief immediately on wave clear
        state.nextCloudTicks = Math.max(state.nextCloudTicks, 140);
      }
      state.tierToast = {
        score: state.waveNumber * WAVE_POINT_STEP,
        label: state.mode === 'zen' ? `Flurry Clear · +${bonus}` : `Wave ${state.waveNumber} Clear · +${bonus}`,
        ticksLeft: 144,
      };
      events.push({
        type: 'wave_clear',
        wave: state.waveNumber,
        bonus,
        isZen: state.mode === 'zen',
      });
    }
  } else if (state.wavePhase === 'breather') {
    state.waveTimerTicks -= 1;
    if (state.waveTimerTicks <= 0) {
      state.wavePhase = 'idle';
      state.waveTimerTicks = 0;
    }
  }

  // Trigger next wave cleanly every 100 points (never stacking overlapping waves)
  if (state.wavePhase === 'idle' && state.score >= state.nextWaveMilestone) {
    const milestone = state.nextWaveMilestone;
    state.waveNumber += 1;
    state.nextWaveMilestone += WAVE_POINT_STEP;
    state.wavePhase = 'warning';
    state.waveTimerTicks = WAVE_WARNING_TICKS;
    const isZen = state.mode === 'zen';
    state.tierToast = {
      score: milestone,
      label: isZen ? `Ring Flurry ${state.waveNumber} · 2x Orbs` : `Wave ${state.waveNumber} · 2x Orbs`,
      ticksLeft: 120,
    };
    events.push({
      type: 'wave_start',
      wave: state.waveNumber,
      milestone,
      isZen,
      durationTicks: getWaveDurationTicks(state.waveNumber),
    });
  }

  // Announce 150 Light inflection point where Oni formations & aimed Swift dashes awaken
  if (state.mode === 'classic' && !state.tier150Announced && state.score >= 150) {
    state.tier150Announced = true;
    state.tierToast = { score: 150, label: 'Oni Awakened', ticksLeft: 144 };
    events.push({ type: 'tier_up', score: 150, label: 'Oni Awakened' });
  }

  // Calm Incident Director: strict 60–85s cooldown, single slot, never stacks with waves
  if (state.activeIncident) {
    const active = state.activeIncident;
    active.elapsedTicks += 1;
    active.phaseTicksLeft -= 1;

    // Periodic Lantern Release collectible spawns (3 spaced lanterns during active beat)
    if (
      active.id === 'lantern_release' &&
      active.phase === 'active' &&
      active.spawnedCount < 3 &&
      active.elapsedTicks >= 120 + active.spawnedCount * 165
    ) {
      const ly = 104 + rng() * (WORLD_HEIGHT - 224);
      state.extraLanterns.push({
        id: state.nextEntityId++,
        x: playWidth + 46,
        y: ly,
        baseY: ly,
        phase: rng() * Math.PI * 2,
        col: pickOrbColor(rng),
      });
      active.spawnedCount += 1;
    }

    if (active.phaseTicksLeft <= 0) {
      if (active.phase === 'telegraph') {
        active.phase = 'active';
        active.phaseTicksLeft = getIncidentDef(active.id).durationTicks;
      } else if (active.phase === 'active') {
        active.phase = 'fade';
        active.phaseTicksLeft = INCIDENT_FADE_TICKS;
      } else {
        const endedId = active.id;
        state.activeIncident = null;
        state.nextIncidentTicks = rollIncidentCooldown(rng);
        events.push({ type: 'incident_end', id: endedId });
      }
    }
  } else if (state.wavePhase === 'idle') {
    state.nextIncidentTicks -= 1;
    if (state.nextIncidentTicks <= 0) {
      const picked = pickNextIncident(state.mode, state.score, state.recentIncidents, rng);
      if (picked) {
        startIncident(state, picked.id, playWidth, rng, events);
      } else {
        state.nextIncidentTicks = rollIncidentCooldown(rng);
      }
    }
  }

  // Detect score milestone crossing (100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000+)
  const nextMilestone = getMilestoneForScore(state.score);
  if (nextMilestone.level > state.milestoneLevel) {
    state.milestoneLevel = nextMilestone.level;
    const unlockedMythical =
      state.mode === 'classic'
        ? MYTHICAL_ENEMY_UNLOCKS.find((entry) => entry.score === nextMilestone.score)
        : undefined;
    if (state.mode === 'classic' && (state.wavePhase === 'idle' || unlockedMythical)) {
      state.tierToast = {
        score: nextMilestone.score,
        label: unlockedMythical ? `${unlockedMythical.label} Awakens` : nextMilestone.label,
        ticksLeft: unlockedMythical ? 180 : 144,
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
