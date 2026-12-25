import { GameMode, OrbColor, SimState } from './types';

export type TaskTier = 'spark' | 'trial';

export type QuickSparkId =
  | 'quick_bite'
  | 'cold_streak'
  | 'high_flyer'
  | 'close_call'
  | 'speed_sip'
  | 'greedy_grab';

export type SkyTrialId =
  | 'golden_calm'
  | 'azure_rush'
  | 'featherlight'
  | 'heavy_scales'
  | 'pure_flight'
  | 'golden_only';

export type TaskId = QuickSparkId | SkyTrialId;

export type ActiveModifierId =
  | 'updraft'
  | 'speed_sip'
  | 'golden_calm'
  | 'azure_rush'
  | 'featherlight'
  | 'heavy_scales'
  | 'golden_only';

export const YELLOW_ORB_COL: OrbColor = '#ffb347';
export const RED_ORB_COL: OrbColor = '#ff6f91';
export const BLUE_ORB_COL: OrbColor = '#6ee7d8';
export const CLOUD_ORB_COL = '#f2f7ff';

export const MAX_SHIELD_CHARGES = 2;
export const SLOW_MO_DURATION_TICKS = 120; // 2 seconds at 60Hz
export const SPARK_OFFER_DURATION_TICKS = 22 * 60; // Optional 50-light perk fades silently after 22s
export const TRIAL_OFFER_DURATION_TICKS = 32 * 60; // Optional 100-light perk fades silently after 32s
export const SPARK_BUFF_SPAN_PTS = 50;
export const TRIAL_MOD_SPAN_PTS = 100;
export const TASK_TOAST_DURATION_TICKS = 150; // ~2.5s at 60Hz

export interface ActiveTaskState {
  id: TaskId;
  tier: TaskTier;
  title: string;
  shortPrompt: string;
  rewardLabel: string;
  /** Light-collected milestone that offered this random perk (50, 100, 150, ...) */
  milestoneScore: number;
  progress: number;
  target: number;
  /** 'count' = orbs/near-misses, 'time' = ticks (displayed in seconds) */
  unit: 'count' | 'time';
  /** Target orb color for visual dot cue (if applicable) */
  targetCol?: string;
  /** Forbidden orb color for Pure Flight */
  forbiddenCol?: OrbColor;
  /** Optional countdown until this perk quietly resets/clears if ignored */
  expiresTicks: number;
  maxExpiresTicks: number;
  /** Brief subtle flash ticks after breaking an active streak (> 0) */
  resetFlashTicks?: number;
}

export interface ActiveModifierState {
  id: ActiveModifierId;
  tier: TaskTier;
  label: string;
  badgeText: string;
  accentColor: string;
  startScore: number;
  endScore: number;
  speedMul: number;
  scoreMul: number;
  orbValueMul: number;
  dragonScale: number;
  hitboxScale: number;
  magnetActive: boolean;
}

export interface TaskToastState {
  tier: TaskTier;
  title: string;
  reward: string;
  ticksLeft: number;
  maxTicks: number;
}

export interface TaskDefinition {
  id: TaskId;
  tier: TaskTier;
  title: string;
  shortPrompt: string;
  rewardLabel: string;
  target: number;
  unit: 'count' | 'time';
  targetCol?: string;
  classicOnly?: boolean;
}

export const QUICK_SPARK_DEFS: readonly TaskDefinition[] = [
  {
    id: 'quick_bite',
    tier: 'spark',
    title: 'Quick Bite',
    shortPrompt: '3 Yellow in a row',
    rewardLabel: '+10 Light',
    target: 3,
    unit: 'count',
    targetCol: YELLOW_ORB_COL,
  },
  {
    id: 'cold_streak',
    tier: 'spark',
    title: 'Cold Streak',
    shortPrompt: 'Avoid Blue 8s',
    rewardLabel: '+10 Light',
    target: 8 * 60,
    unit: 'time',
    targetCol: BLUE_ORB_COL,
  },
  {
    id: 'high_flyer',
    tier: 'spark',
    title: 'High Flyer',
    shortPrompt: 'Top half 5s',
    rewardLabel: 'Updraft +15% pts',
    target: 5 * 60,
    unit: 'time',
  },
  {
    id: 'close_call',
    tier: 'spark',
    title: 'Close Call',
    shortPrompt: '2 near-misses',
    rewardLabel: '2s Slow-Mo',
    target: 2,
    unit: 'count',
    classicOnly: true,
  },
  {
    id: 'speed_sip',
    tier: 'spark',
    title: 'Speed Sip',
    shortPrompt: '4 Blue in a row',
    rewardLabel: '+10% Spd · 1.2×',
    target: 4,
    unit: 'count',
    targetCol: BLUE_ORB_COL,
  },
  {
    id: 'greedy_grab',
    tier: 'spark',
    title: 'Greedy Grab',
    shortPrompt: '5 orbs, no miss',
    rewardLabel: '+15 Orbs',
    target: 5,
    unit: 'count',
  },
];

export const SKY_TRIAL_DEFS: readonly TaskDefinition[] = [
  {
    id: 'golden_calm',
    tier: 'trial',
    title: 'Golden Calm',
    shortPrompt: '7 Yellow in a row',
    rewardLabel: '-10% Speed',
    target: 7,
    unit: 'count',
    targetCol: YELLOW_ORB_COL,
  },
  {
    id: 'azure_rush',
    tier: 'trial',
    title: 'Azure Rush',
    shortPrompt: '7 Blue in a row',
    rewardLabel: '+10% Spd · 1.25×',
    target: 7,
    unit: 'count',
    targetCol: BLUE_ORB_COL,
  },
  {
    id: 'featherlight',
    tier: 'trial',
    title: 'Featherlight',
    shortPrompt: '5 Cloud in a row',
    rewardLabel: '-20% Size',
    target: 5,
    unit: 'count',
    targetCol: CLOUD_ORB_COL,
  },
  {
    id: 'heavy_scales',
    tier: 'trial',
    title: 'Heavy Scales',
    shortPrompt: '6 Red in a row',
    rewardLabel: 'Magnet Aura',
    target: 6,
    unit: 'count',
    targetCol: RED_ORB_COL,
  },
  {
    id: 'pure_flight',
    tier: 'trial',
    title: 'Pure Flight',
    shortPrompt: 'Avoid forbidden 15s',
    rewardLabel: '+1 Shield',
    target: 15 * 60,
    unit: 'time',
    classicOnly: true,
  },
  {
    id: 'golden_only',
    tier: 'trial',
    title: 'Golden Only',
    shortPrompt: '5 Yellow in a row',
    rewardLabel: '2× Orb Pts',
    target: 5,
    unit: 'count',
    targetCol: YELLOW_ORB_COL,
  },
];

export function getTaskDef(id: TaskId): TaskDefinition {
  const spark = QUICK_SPARK_DEFS.find((d) => d.id === id);
  if (spark) return spark;
  return SKY_TRIAL_DEFS.find((d) => d.id === id) ?? SKY_TRIAL_DEFS[0];
}

export function createActiveTask(
  def: TaskDefinition,
  milestoneScore: number,
  rng: () => number
): ActiveTaskState {
  const offerTicks =
    def.tier === 'trial' ? TRIAL_OFFER_DURATION_TICKS : SPARK_OFFER_DURATION_TICKS;
  const task: ActiveTaskState = {
    id: def.id,
    tier: def.tier,
    title: def.title,
    shortPrompt: def.shortPrompt,
    rewardLabel: def.rewardLabel,
    milestoneScore,
    progress: 0,
    target: def.target,
    unit: def.unit,
    targetCol: def.targetCol,
    expiresTicks: offerTicks,
    maxExpiresTicks: offerTicks,
  };

  if (def.id === 'pure_flight') {
    const forbidden: OrbColor = rng() < 0.5 ? BLUE_ORB_COL : RED_ORB_COL;
    task.forbiddenCol = forbidden;
    task.targetCol = forbidden;
    task.shortPrompt = forbidden === BLUE_ORB_COL ? 'Avoid Blue 15s' : 'Avoid Red 15s';
  }

  return task;
}

export function pickNextTask(
  tier: TaskTier,
  mode: GameMode,
  lastSparkId: QuickSparkId | null,
  lastTrialId: SkyTrialId | null,
  milestoneScore: number,
  rng: () => number
): ActiveTaskState {
  const source = tier === 'spark' ? QUICK_SPARK_DEFS : SKY_TRIAL_DEFS;
  const lastId = tier === 'spark' ? lastSparkId : lastTrialId;

  const eligible = source.filter((d) => mode === 'classic' || !d.classicOnly);
  const withoutRepeat = eligible.filter((d) => d.id !== lastId);
  const pool = withoutRepeat.length > 0 ? withoutRepeat : eligible;
  const picked = pool[Math.floor(rng() * pool.length) % pool.length] ?? pool[0];

  return createActiveTask(picked, milestoneScore, rng);
}

export function createModifierForTask(
  id: ActiveModifierId,
  currentScore: number
): ActiveModifierState {
  switch (id) {
    case 'updraft':
      return {
        id,
        tier: 'spark',
        label: 'Updraft',
        badgeText: '+15% pts',
        accentColor: '#d9ecff',
        startScore: currentScore,
        endScore: currentScore + SPARK_BUFF_SPAN_PTS,
        speedMul: 1,
        scoreMul: 1.15,
        orbValueMul: 1,
        dragonScale: 1,
        hitboxScale: 1,
        magnetActive: false,
      };
    case 'speed_sip':
      return {
        id,
        tier: 'spark',
        label: 'Speed Sip',
        badgeText: '+10% · 1.2×',
        accentColor: '#8cf5ea',
        startScore: currentScore,
        endScore: currentScore + SPARK_BUFF_SPAN_PTS,
        speedMul: 1.1,
        scoreMul: 1.2,
        orbValueMul: 1,
        dragonScale: 1,
        hitboxScale: 1,
        magnetActive: false,
      };
    case 'golden_calm':
      return {
        id,
        tier: 'trial',
        label: 'Golden Calm',
        badgeText: '-10% Spd',
        accentColor: '#ffd478',
        startScore: currentScore,
        endScore: currentScore + TRIAL_MOD_SPAN_PTS,
        speedMul: 0.9,
        scoreMul: 1,
        orbValueMul: 1,
        dragonScale: 1,
        hitboxScale: 1,
        magnetActive: false,
      };
    case 'azure_rush':
      return {
        id,
        tier: 'trial',
        label: 'Azure Rush',
        badgeText: '+10% · 1.25×',
        accentColor: '#6ee7d8',
        startScore: currentScore,
        endScore: currentScore + TRIAL_MOD_SPAN_PTS,
        speedMul: 1.1,
        scoreMul: 1.25,
        orbValueMul: 1,
        dragonScale: 1,
        hitboxScale: 1,
        magnetActive: false,
      };
    case 'featherlight':
      return {
        id,
        tier: 'trial',
        label: 'Featherlight',
        badgeText: '-20% Size',
        accentColor: '#eef6ff',
        startScore: currentScore,
        endScore: currentScore + TRIAL_MOD_SPAN_PTS,
        speedMul: 1,
        scoreMul: 1,
        orbValueMul: 1,
        dragonScale: 0.8,
        hitboxScale: 0.8,
        magnetActive: false,
      };
    case 'heavy_scales':
      return {
        id,
        tier: 'trial',
        label: 'Heavy Scales',
        badgeText: 'Magnet+',
        accentColor: '#ff96b0',
        startScore: currentScore,
        endScore: currentScore + TRIAL_MOD_SPAN_PTS,
        speedMul: 1,
        scoreMul: 1,
        orbValueMul: 1,
        dragonScale: 1.15,
        hitboxScale: 1.08,
        magnetActive: true,
      };
    case 'golden_only':
      return {
        id,
        tier: 'trial',
        label: 'Golden Only',
        badgeText: '2× Orbs',
        accentColor: '#ffe07d',
        startScore: currentScore,
        endScore: currentScore + TRIAL_MOD_SPAN_PTS,
        speedMul: 1,
        scoreMul: 1,
        orbValueMul: 2,
        dragonScale: 1,
        hitboxScale: 1,
        magnetActive: false,
      };
  }
}

export interface EffectiveModifiers {
  speedMul: number;
  scoreMul: number;
  orbValueMul: number;
  dragonScale: number;
  hitboxScale: number;
  magnetActive: boolean;
  slowMoActive: boolean;
}

export function getEffectiveModifiers(state: SimState): EffectiveModifiers {
  const spark = state.activeSparkBuff;
  const trial = state.activeTrialMod;
  const slowMoActive = state.slowMoTicks > 0;

  // Combine multipliers safely without jarring extremes
  let speedMul = (trial?.speedMul ?? 1) * (spark?.speedMul ?? 1);
  if (slowMoActive) {
    // Gentle smooth ease in/out on the 2-second slow-mo pulse
    const slowStrength = Math.min(1, state.slowMoTicks / 24);
    speedMul *= 1 - 0.22 * slowStrength;
  }
  speedMul = Math.max(0.72, Math.min(1.24, speedMul));

  const scoreMul = Math.max(trial?.scoreMul ?? 1, spark?.scoreMul ?? 1);
  const orbValueMul = trial?.orbValueMul ?? 1;
  const dragonScale = trial?.dragonScale ?? 1;
  const hitboxScale = trial?.hitboxScale ?? 1;
  const magnetActive = Boolean(trial?.magnetActive);

  return {
    speedMul,
    scoreMul,
    orbValueMul,
    dragonScale,
    hitboxScale,
    magnetActive,
    slowMoActive,
  };
}

export function formatTaskProgress(task: ActiveTaskState): string {
  if (task.unit === 'time') {
    const doneSec = Math.min(task.target / 60, task.progress / 60);
    const totalSec = Math.round(task.target / 60);
    const rounded = doneSec >= totalSec ? totalSec : Math.floor(doneSec * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}/${totalSec}s`;
  }
  return `${Math.min(task.target, Math.floor(task.progress))}/${task.target}`;
}
