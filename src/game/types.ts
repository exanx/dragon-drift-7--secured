import { CosmeticsSaveData } from './cosmetics';
import {
  ActiveModifierState,
  ActiveTaskState,
  QuickSparkId,
  SkyTrialId,
  TaskId,
  TaskTier,
  TaskToastState,
} from './tasks';

export type GamePhase = 'title' | 'playing' | 'paused' | 'revive_offer' | 'gameover';

export type GameMode = 'classic' | 'zen';

export type OrbColor = '#ffb347' | '#ff6f91' | '#6ee7d8';

export type WavePhase = 'idle' | 'warning' | 'active' | 'breather';

export type MythicalEnemyKind = 'crow' | 'moth' | 'carp' | 'crane' | 'kirin';

export type CloudKind = 'mist' | 'thunder' | 'gale' | MythicalEnemyKind;

export interface MythicalEnemyMeta {
  kind: MythicalEnemyKind;
  score: number;
  label: string;
}

export const MYTHICAL_ENEMY_UNLOCKS: readonly MythicalEnemyMeta[] = Object.freeze([
  Object.freeze({ kind: 'crow', score: 500, label: 'Cinder Crow' }),
  Object.freeze({ kind: 'moth', score: 750, label: 'Spirit Moth' }),
  Object.freeze({ kind: 'carp', score: 1000, label: 'Tempest Carp' }),
  Object.freeze({ kind: 'crane', score: 1500, label: 'Mirror Crane' }),
  Object.freeze({ kind: 'kirin', score: 2000, label: 'Eclipse Kirin' }),
]);

export type OniStyleId =
  | 'indigo'
  | 'crimson'
  | 'teal'
  | 'emerald'
  | 'plum'
  | 'bronze'
  | 'cobalt'
  | 'rose';

export const ONI_STYLE_IDS: readonly OniStyleId[] = Object.freeze([
  'indigo',
  'crimson',
  'teal',
  'emerald',
  'plum',
  'bronze',
  'cobalt',
  'rose',
]);

export interface OniStyleUnlock {
  id: OniStyleId;
  score: number;
}

export const ONI_STYLE_UNLOCKS: readonly OniStyleUnlock[] = Object.freeze([
  Object.freeze({ id: 'indigo', score: 0 }),
  Object.freeze({ id: 'crimson', score: 0 }),
  Object.freeze({ id: 'teal', score: 0 }),
  Object.freeze({ id: 'emerald', score: 0 }),
  Object.freeze({ id: 'plum', score: 0 }),
  Object.freeze({ id: 'bronze', score: 200 }),
  Object.freeze({ id: 'cobalt', score: 300 }),
  Object.freeze({ id: 'rose', score: 400 }),
]);

export type WeatherKind = 'clear' | 'petals' | 'snow' | 'rain' | 'fireflies';

export type DragonSkinId =
  | 'vermilion'
  | 'amber_koi'
  | 'bamboo_mist'
  | 'jade'
  | 'cerulean_tide'
  | 'cinnabar_ink'
  | 'plum_lantern'
  | 'lotus'
  | 'saffron_cloud'
  | 'indigo'
  | 'sun_phoenix'
  | 'frost_wyrm'
  | 'cloud_kirin'
  | 'eclipse_sovereign'
  | 'tempest_serpent'
  | 'sakura_spirit'
  | 'obsidian_oni'
  | 'coral_leviathan'
  | 'desert_sphinx'
  | 'forest_stag'
  | 'nebula_astral'
  | 'clockwork_drake'
  | 'origami_crane'
  | 'prismatic_celestial';

export type DragonShape =
  | 'classic'
  | 'phoenix'
  | 'crystal'
  | 'kirin'
  | 'eclipse'
  | 'tempest'
  | 'sakura'
  | 'oni'
  | 'leviathan'
  | 'sphinx'
  | 'dryad'
  | 'nebula'
  | 'clockwork'
  | 'origami'
  | 'prismatic';

export type DragonCoatTier = 'classic' | 'mythic';

export interface DragonSkin {
  id: DragonSkinId;
  name: string;
  unlockLight: number;
  shopPrice: number;
  tier: DragonCoatTier;
  shape: DragonShape;
  body: string;
  bodyShade: string;
  belly: string;
  crest: string;
  mane: string;
  horn: string;
  glow: string;
  accent?: string;
}

const RAW_DRAGON_SKINS: readonly DragonSkin[] = [
  {
    id: 'vermilion',
    name: 'Vermilion',
    unlockLight: 0,
    shopPrice: 0,
    tier: 'classic',
    shape: 'classic',
    body: '#d7262b',
    bodyShade: '#a41b22',
    belly: '#ffe08a',
    crest: '#ffc532',
    mane: '#ff8a1f',
    horn: '#ffd666',
    glow: 'rgba(255, 197, 50, 0.35)',
  },
  {
    id: 'amber_koi',
    name: 'Amber Koi',
    unlockLight: 12,
    shopPrice: 40,
    tier: 'classic',
    shape: 'classic',
    body: '#e06d2b',
    bodyShade: '#a44316',
    belly: '#fff2d8',
    crest: '#ffd166',
    mane: '#ff9d42',
    horn: '#ffe8b8',
    glow: 'rgba(255, 168, 72, 0.36)',
  },
  {
    id: 'bamboo_mist',
    name: 'Bamboo Mist',
    unlockLight: 18,
    shopPrice: 65,
    tier: 'classic',
    shape: 'classic',
    body: '#5d8f66',
    bodyShade: '#3c6144',
    belly: '#f0f5dc',
    crest: '#e6c56e',
    mane: '#9bc487',
    horn: '#f2e0a4',
    glow: 'rgba(155, 204, 138, 0.34)',
  },
  {
    id: 'jade',
    name: 'Jade River',
    unlockLight: 25,
    shopPrice: 90,
    tier: 'classic',
    shape: 'classic',
    body: '#1f8a70',
    bodyShade: '#14614f',
    belly: '#d6f5e3',
    crest: '#ffe08a',
    mane: '#5de2c5',
    horn: '#ffe8a3',
    glow: 'rgba(110, 231, 216, 0.35)',
  },
  {
    id: 'cerulean_tide',
    name: 'Cerulean Tide',
    unlockLight: 38,
    shopPrice: 125,
    tier: 'classic',
    shape: 'classic',
    body: '#2c7fb0',
    bodyShade: '#1b5073',
    belly: '#e4f7ff',
    crest: '#8ce6eb',
    mane: '#56bfe0',
    horn: '#d9f6ff',
    glow: 'rgba(104, 212, 238, 0.36)',
  },
  {
    id: 'cinnabar_ink',
    name: 'Ink & Gold',
    unlockLight: 48,
    shopPrice: 165,
    tier: 'classic',
    shape: 'classic',
    body: '#353140',
    bodyShade: '#1c1824',
    belly: '#f0d8a3',
    crest: '#e6b85c',
    mane: '#c93e3b',
    horn: '#ffd982',
    glow: 'rgba(232, 184, 92, 0.36)',
  },
  {
    id: 'plum_lantern',
    name: 'Plum Blossom',
    unlockLight: 54,
    shopPrice: 205,
    tier: 'classic',
    shape: 'classic',
    body: '#7a3f78',
    bodyShade: '#4e254e',
    belly: '#fae8f0',
    crest: '#ffd178',
    mane: '#f094bc',
    horn: '#ffe6ad',
    glow: 'rgba(240, 148, 188, 0.36)',
  },
  {
    id: 'lotus',
    name: 'Lotus Dawn',
    unlockLight: 60,
    shopPrice: 250,
    tier: 'classic',
    shape: 'classic',
    body: '#c84b7a',
    bodyShade: '#8f2e55',
    belly: '#ffebd6',
    crest: '#ffd166',
    mane: '#ff9ebb',
    horn: '#ffe6a7',
    glow: 'rgba(255, 143, 179, 0.38)',
  },
  {
    id: 'saffron_cloud',
    name: 'Saffron Sun',
    unlockLight: 80,
    shopPrice: 310,
    tier: 'classic',
    shape: 'classic',
    body: '#d9992b',
    bodyShade: '#9c6612',
    belly: '#fff8de',
    crest: '#e04f3e',
    mane: '#ffd166',
    horn: '#fff0bf',
    glow: 'rgba(255, 206, 92, 0.4)',
  },
  {
    id: 'indigo',
    name: 'Moonlit Sky',
    unlockLight: 100,
    shopPrice: 380,
    tier: 'classic',
    shape: 'classic',
    body: '#3b4f9e',
    bodyShade: '#24326b',
    belly: '#e6f0ff',
    crest: '#bfe0ff',
    mane: '#8ea8ff',
    horn: '#e6f4ff',
    glow: 'rgba(191, 224, 255, 0.38)',
  },
  {
    id: 'sun_phoenix',
    name: 'Solar Phoenix',
    unlockLight: 150,
    shopPrice: 550,
    tier: 'mythic',
    shape: 'phoenix',
    body: '#e85d22',
    bodyShade: '#9e2612',
    belly: '#fff1b8',
    crest: '#ffd24d',
    mane: '#ff9e2c',
    horn: '#fff4c7',
    glow: 'rgba(255, 196, 66, 0.48)',
    accent: '#fff6d6',
  },
  {
    id: 'frost_wyrm',
    name: 'Glacier Wyrm',
    unlockLight: 220,
    shopPrice: 750,
    tier: 'mythic',
    shape: 'crystal',
    body: '#3d9ad1',
    bodyShade: '#1d4d82',
    belly: '#e8faff',
    crest: '#b9f3ff',
    mane: '#72d5ff',
    horn: '#eefcff',
    glow: 'rgba(148, 234, 255, 0.48)',
    accent: '#d9fbff',
  },
  {
    id: 'cloud_kirin',
    name: 'Imperial Kirin',
    unlockLight: 300,
    shopPrice: 1000,
    tier: 'mythic',
    shape: 'kirin',
    body: '#f2ead8',
    bodyShade: '#9c8b70',
    belly: '#fffdf5',
    crest: '#f0b849',
    mane: '#45bfa8',
    horn: '#ffd978',
    glow: 'rgba(255, 220, 130, 0.5)',
    accent: '#f087a6',
  },
  {
    id: 'eclipse_sovereign',
    name: 'Eclipse Sovereign',
    unlockLight: 400,
    shopPrice: 1300,
    tier: 'mythic',
    shape: 'eclipse',
    body: '#1b1433',
    bodyShade: '#0d081c',
    belly: '#f7d57a',
    crest: '#ffd15c',
    mane: '#7a45d6',
    horn: '#ffe28f',
    glow: 'rgba(255, 206, 86, 0.55)',
    accent: '#ffe9ab',
  },
  {
    id: 'tempest_serpent',
    name: 'Tempest Serpent',
    unlockLight: 480,
    shopPrice: 1650,
    tier: 'mythic',
    shape: 'tempest',
    body: '#2a4d7d',
    bodyShade: '#142647',
    belly: '#dcf4ff',
    crest: '#5ef2ff',
    mane: '#3ea4ff',
    horn: '#baf8ff',
    glow: 'rgba(94, 242, 255, 0.52)',
    accent: '#e8fcff',
  },
  {
    id: 'sakura_spirit',
    name: 'Sakura Kitsune',
    unlockLight: 560,
    shopPrice: 2000,
    tier: 'mythic',
    shape: 'sakura',
    body: '#faf0f4',
    bodyShade: '#c2839b',
    belly: '#fff9fb',
    crest: '#f7a1ba',
    mane: '#e65a86',
    horn: '#ffd691',
    glow: 'rgba(255, 168, 198, 0.52)',
    accent: '#d93d68',
  },
  {
    id: 'obsidian_oni',
    name: 'Crimson Oni',
    unlockLight: 650,
    shopPrice: 2400,
    tier: 'mythic',
    shape: 'oni',
    body: '#2c222e',
    bodyShade: '#160e19',
    belly: '#d9a46c',
    crest: '#d93232',
    mane: '#ff692e',
    horn: '#f2e0be',
    glow: 'rgba(255, 92, 56, 0.5)',
    accent: '#ffb357',
  },
  {
    id: 'coral_leviathan',
    name: 'Reef Leviathan',
    unlockLight: 750,
    shopPrice: 2850,
    tier: 'mythic',
    shape: 'leviathan',
    body: '#116d78',
    bodyShade: '#083a47',
    belly: '#d1fff7',
    crest: '#ff8a80',
    mane: '#42e6d6',
    horn: '#ffc4b8',
    glow: 'rgba(66, 230, 214, 0.52)',
    accent: '#ffe3dc',
  },
  {
    id: 'desert_sphinx',
    name: 'Sun Sphinx',
    unlockLight: 860,
    shopPrice: 3350,
    tier: 'mythic',
    shape: 'sphinx',
    body: '#d4a34a',
    bodyShade: '#82581d',
    belly: '#fff0c4',
    crest: '#2759a8',
    mane: '#1d458a',
    horn: '#ffd86b',
    glow: 'rgba(255, 212, 102, 0.52)',
    accent: '#5be0e8',
  },
  {
    id: 'forest_stag',
    name: 'Verdant Dryad',
    unlockLight: 980,
    shopPrice: 3900,
    tier: 'mythic',
    shape: 'dryad',
    body: '#2f6e49',
    bodyShade: '#19402a',
    belly: '#ebf5c9',
    crest: '#9be060',
    mane: '#5ea84f',
    horn: '#8a623c',
    glow: 'rgba(164, 232, 104, 0.48)',
    accent: '#ffe680',
  },
  {
    id: 'nebula_astral',
    name: 'Nebula Astral',
    unlockLight: 1100,
    shopPrice: 4500,
    tier: 'mythic',
    shape: 'nebula',
    body: '#48297a',
    bodyShade: '#201040',
    belly: '#f5e8ff',
    crest: '#ff70c8',
    mane: '#60e8ff',
    horn: '#e6d4ff',
    glow: 'rgba(196, 128, 255, 0.56)',
    accent: '#fff5b8',
  },
  {
    id: 'clockwork_drake',
    name: 'Brass Automaton',
    unlockLight: 1220,
    shopPrice: 5100,
    tier: 'mythic',
    shape: 'clockwork',
    body: '#b8823c',
    bodyShade: '#5c3b14',
    belly: '#f0d8a8',
    crest: '#5eb8a6',
    mane: '#418a7d',
    horn: '#e8c474',
    glow: 'rgba(255, 192, 78, 0.5)',
    accent: '#ffaa33',
  },
  {
    id: 'origami_crane',
    name: 'Folded Origami',
    unlockLight: 1360,
    shopPrice: 5750,
    tier: 'mythic',
    shape: 'origami',
    body: '#f7f0e3',
    bodyShade: '#c7baa3',
    belly: '#fffdf9',
    crest: '#d93832',
    mane: '#b82520',
    horn: '#f0c45e',
    glow: 'rgba(255, 224, 150, 0.46)',
    accent: '#4f5d75',
  },
  {
    id: 'prismatic_celestial',
    name: 'Prismatic Sovereign',
    unlockLight: 1500,
    shopPrice: 6500,
    tier: 'mythic',
    shape: 'prismatic',
    body: '#f5f0ff',
    bodyShade: '#9682c4',
    belly: '#ffffff',
    crest: '#ffd866',
    mane: '#8cf5e8',
    horn: '#ffe899',
    glow: 'rgba(255, 232, 168, 0.6)',
    accent: '#ff94c8',
  },
];

export const DRAGON_SKINS: readonly DragonSkin[] = Object.freeze(
  RAW_DRAGON_SKINS.map((skin) => Object.freeze(skin))
);

export const ORB_COLORS: readonly OrbColor[] = Object.freeze(['#ffb347', '#ff6f91', '#6ee7d8']);

export const CANONICAL_PLAY_WIDTH = 360;
export const WORLD_HEIGHT = 600;
export const DRAGON_MIN_Y = 38;
export const DRAGON_MAX_Y = 548;
export const MAX_LIVES = 3;
export const MAX_VISIBLE_TAIL_EXTRA = 12;
export const MAGNET_DURATION_TICKS = 380; // ~6.3s at 60Hz
export const SAFE_DURATION_TICKS = 96; // ~1.6s at 60Hz
export const REVIVE_SAFE_TICKS = 132; // ~2.2s invulnerability shield after revive
export const REVIVE_CLEAR_RADIUS = 220; // Clear storm clouds within 220 logical px on revive
export const COMBO_LENGTH = 5;
export const STARS_PER_TAIL_SEGMENT = 10; // Min Light per tail segment (5 orb pts + 5 Harmony bonus pts)
export const ASCENT_CHARGE_TARGET = 6;
export const ASCENT_DURATION_TICKS = 420; // ~7s golden 2x aura
export const TAIL_BURST_MIN_TAIL = 4;
export const TAIL_BURST_COOLDOWN_TICKS = 480; // ~8s recharge
export const TAIL_BURST_SPEED_THRESHOLD = 2.45;
export const WAVE_POINT_STEP = 100;
export const WAVE_WARNING_TICKS = 90; // ~1.5s calm telegraph
export const WAVE_BASE_DURATION_TICKS = 720; // ~12s Wave 1
export const WAVE_DURATION_STEP_TICKS = 45; // +0.75s per wave up to 15s
export const WAVE_MAX_DURATION_TICKS = 900; // ~15s cap
export const WAVE_BREATHER_TICKS = 210; // ~3.5s calm exhale after wave
export const WAVE_SHIMMER_TICKS = 120; // ~2s golden clear shimmer

export interface ScoreMilestone {
  score: number;
  label: string;
}

export const SCORE_MILESTONES: readonly ScoreMilestone[] = Object.freeze([
  Object.freeze({ score: 100, label: 'Faster Winds' }),
  Object.freeze({ score: 250, label: 'Quickening Breeze' }),
  Object.freeze({ score: 500, label: 'Rising Gale' }),
  Object.freeze({ score: 750, label: 'Swift Squall' }),
  Object.freeze({ score: 1000, label: 'Celestial Storm' }),
  Object.freeze({ score: 1500, label: 'Monsoon Rush' }),
  Object.freeze({ score: 2000, label: 'Sky Tempest' }),
  Object.freeze({ score: 3000, label: 'Sovereign Wind' }),
  Object.freeze({ score: 5000, label: 'Mythic Ascent' }),
]);

export interface StarOrb {
  id: number;
  x: number;
  y: number;
  col: OrbColor;
  phase: number;
  pulled: boolean;
  /** True for luminous White/Cloud orbs spawned during Featherlight Sky Trial */
  isCloud?: boolean;
  /** True for opalescent Rainbow Wild Orbs that match any active combo color */
  isWild?: boolean;
  /** True for harmless translucent Firefly Mirage decoy echo orbs */
  isDecoy?: boolean;
}

export interface LanternPickup {
  id: number;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  col: OrbColor;
}

export interface PearlPickup {
  x: number;
  y: number;
  baseY: number;
  phase: number;
}

export interface StormCloud {
  id: number;
  x: number;
  y: number;
  baseY: number;
  kind: CloudKind;
  phase: number;
  speedMul: number;
  scale: number;
  warned: boolean;
  /** Prevents counting the same Oni mask as multiple near-misses */
  nearMissed?: boolean;
  /** Prevents counting the same Oni mask as multiple Classic graze bonuses */
  grazed?: boolean;
  /** Per-Oni locked sweep oscillation so tier crossings mid-flight never jitter */
  sweepFreq?: number;
  sweepAmp?: number;
  /** True once a Swift Oni has locked its pre-warning aim altitude */
  aimLocked?: boolean;
  /** Optional visual dragon design/palette (purely cosmetic, preserves hitbox & speed) */
  style?: OniStyleId;
  /** Direction sign for mythical creatures with swooping/leaping arcs */
  dir?: 1 | -1;
  /** Remaining hover telegraph ticks (Mirror Crane) */
  hoverTicks?: number;
  /** True once Mirror Crane finishes hovering and begins its straight dart */
  darted?: boolean;
  /** Initial spawn x position used to compute smooth arc progress */
  spawnX?: number;
  /** Elapsed simulation ticks since spawn */
  age?: number;
}

export type EnemyPortraitId =
  | 'scout'
  | 'enraged'
  | 'swift'
  | 'crow'
  | 'moth'
  | 'carp'
  | 'crane'
  | 'kirin';

export interface CloudRing {
  id: number;
  x: number;
  y: number;
  baseY: number;
  rx: number;
  ry: number;
  phase: number;
  isGolden: boolean;
  passed: boolean;
}

export interface SkyComet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  caught: boolean;
}

export type IncidentId =
  | 'meteor_cascade'
  | 'triple_ring_arch'
  | 'jade_tide'
  | 'pearl_shrine'
  | 'mirror_color_flip'
  | 'lantern_release'
  | 'sakura_squall'
  | 'sunshower_prism'
  | 'low_gravity'
  | 'calm_eye'
  | 'crosswind_gust'
  | 'tailwind_rush'
  | 'twin_comets'
  | 'firefly_mirage'
  | 'cinder_flock'
  | 'thunderhead_blackout'
  | 'tribe_parade'
  | 'eclipse_warning'
  | 'koi_fountain'
  | 'mirror_crane_duel';

export type IncidentPhase = 'telegraph' | 'active' | 'fade';

export interface ActiveIncidentState {
  id: IncidentId;
  label: string;
  phase: IncidentPhase;
  phaseTicksLeft: number;
  elapsedTicks: number;
  totalTicks: number;
  /** Direction sign for wind gust (1 = down, -1 = up) or other signed effects */
  dir?: 1 | -1;
  /** Locked orb color for Mirror Color Flip / Sakura Squall / Pearl Shrine */
  lockedColor?: OrbColor;
  /** Locked tribe style for Tribe Parade */
  lockedStyle?: OniStyleId;
  /** Deterministic visual seed */
  seed: number;
  /** Counter for spawned sub-waves (lanterns, wild orbs, carp, etc.) */
  spawnedCount: number;
}

export interface TierToastState {
  score: number;
  label: string;
  ticksLeft: number;
}

export interface SimState {
  tick: number;
  y: number;
  vy: number;
  trail: number[];
  trailHead: number;
  score: number;
  bestScore: number;
  milestoneLevel: number;
  gotForTail: number;
  totalStars: number;
  tailSegments: OrbColor[];
  combo: OrbColor[];
  comboCount: number;
  lives: number;
  safeTicks: number;
  magnetTicks: number;
  distance: number;
  stars: StarOrb[];
  clouds: StormCloud[];
  lantern: LanternPickup | null;
  pearl: PearlPickup | null;
  nextCloudTicks: number;
  nextLanternTicks: number;
  nextPearlTicks: number;
  nextEntityId: number;
  seed: number;
  mode: GameMode;
  gameOver: boolean;
  gameOverTicks: number;
  hitFlashTicks: number;
  ambientNoteCooldown: number;
  peakTail: number;
  lanternsCollected: number;
  pearlsCollected: number;
  reviveUsed: boolean;
  recordsPersisted: boolean;
  // Quick Sparks (50-pt) & Sky Trials (100-pt) pacing & modifier state
  nextTaskMilestone: number;
  activeTask: ActiveTaskState | null;
  activeSparkBuff: ActiveModifierState | null;
  activeTrialMod: ActiveModifierState | null;
  lastSparkId: QuickSparkId | null;
  lastTrialId: SkyTrialId | null;
  slowMoTicks: number;
  shieldCharges: number;
  scoreFrac: number;
  bonusOrbsEarned: number;
  tasksCompleted: number;
  taskToast: TaskToastState | null;
  tierToast: TierToastState | null;
  tier150Announced: boolean;
  // In-flight bonus depth systems
  rings: CloudRing[];
  nextRingTicks: number;
  ringStreak: number;
  comet: SkyComet | null;
  nextCometTicks: number;
  ascentCharge: number;
  ascentTicks: number;
  tailBurstCooldownTicks: number;
  // Bounded counters for end-of-run integrity & snapshot parity
  ringsPassed: number;
  goldenGatesPassed: number;
  cometsCaught: number;
  grazes: number;
  tailBursts: number;
  ascentCount: number;
  // 100-point timed survival waves (Classic Oni / Zen Bonus Ring Flurry)
  wavePhase: WavePhase;
  waveNumber: number;
  waveTimerTicks: number;
  nextWaveMilestone: number;
  waveShimmerTicks: number;
  wavesCleared: number;
  // Random sky incidents (60–85s cooldown, 4 Light tiers unlocking all 20 at 1,000 Light)
  activeIncident: ActiveIncidentState | null;
  nextIncidentTicks: number;
  recentIncidents: IncidentId[];
  incidentCount: number;
  incidentBonusScore: number;
  incidentBonusOrbs: number;
  extraComet: SkyComet | null;
  extraLanterns: LanternPickup[];
}

export type GameEvent =
  | { type: 'star'; x: number; y: number; col: string; comboStep: number; pitchIndex: number; points?: number; isCloud?: boolean; isWild?: boolean }
  | { type: 'combo'; x: number; y: number; col: OrbColor; bonus: number }
  | { type: 'tail_grow'; x: number; y: number; col: string; tailLength: number }
  | { type: 'lantern'; x: number; y: number; col: OrbColor; bonus: number }
  | { type: 'pearl'; x: number; y: number; healed: boolean; bonus: number }
  | { type: 'cloud_warn'; y: number; style?: OniStyleId }
  | { type: 'cloud_hit'; x: number; y: number; lostTail: boolean; fatal: boolean; livesLeft: number }
  | { type: 'milestone'; level: number; score: number; label: string }
  | { type: 'tier_up'; score: number; label: string }
  | { type: 'ambient_note'; noteIndex: number }
  | { type: 'task_start'; tier: TaskTier; id: TaskId; title: string; milestoneScore: number }
  | { type: 'task_complete'; tier: TaskTier; id: TaskId; title: string; rewardLabel: string; bonusScore: number; bonusOrbs: number }
  | { type: 'task_reset'; id: TaskId }
  | { type: 'task_expire'; id: TaskId }
  | { type: 'near_miss'; x: number; y: number; count: number; target: number }
  | { type: 'shield_block'; x: number; y: number; shieldsLeft: number }
  | { type: 'ring_pass'; x: number; y: number; bonus: number; isGolden: boolean; streak: number; bonusOrbs: number }
  | { type: 'comet_catch'; x: number; y: number; bonus: number; bonusOrbs: number }
  | { type: 'graze'; x: number; y: number; bonus: number }
  | { type: 'ascent_start'; x: number; y: number }
  | { type: 'tail_burst'; x: number; y: number; bonus: number; clearedOniX?: number; clearedOniY?: number }
  | { type: 'wave_start'; wave: number; milestone: number; isZen: boolean; durationTicks: number }
  | { type: 'wave_clear'; wave: number; bonus: number; isZen: boolean }
  | { type: 'incident_start'; id: IncidentId; label: string }
  | { type: 'incident_end'; id: IncidentId };

export interface RunSnapshot {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  tailLength: number;
  bestTail: number;
  isNewBestTail: boolean;
  harmonyCount: number;
  starsCollected: number;
  lanternsCollected: number;
  distanceMeters: number;
  mode: GameMode;
  orbsEarned: number;
}

export type RunCompletionReason = 'gameover' | 'early_exit' | 'checkpoint';

export interface RunPersistenceMeta {
  isNewBest: boolean;
  shouldSyncCloud: boolean;
  orbDelta: number;
  bestChanged: boolean;
  tailChanged: boolean;
}

export interface HudState {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  bestTail: number;
  tailLength: number;
  gotForTail: number;
  lives: number;
  combo: OrbColor[];
  comboCount: number;
  magnetRatio: number;
  muted: boolean;
  skin: DragonSkinId;
  orbBalance: number;
  totalStars: number;
  ownedSkins: DragonSkinId[];
  newSkinUnlocked: DragonSkinId | null;
  snapshot: RunSnapshot | null;
  distanceMeters: number;
  reviveUsed: boolean;
  cosmetics: CosmeticsSaveData;
  activeTask: ActiveTaskState | null;
  activeSparkBuff: ActiveModifierState | null;
  activeTrialMod: ActiveModifierState | null;
  slowMoRatio: number;
  shieldCharges: number;
  tasksCompleted: number;
  taskToast: { tier: TaskTier; title: string; reward: string } | null;
  tierToast: { score: number; label: string } | null;
  highFlyerActive: boolean;
}

export interface PersistentStats {
  bestClassic: number;
  bestZen: number;
  bestTail: number;
  totalStars: number;
  orbBalance: number;
  ownedSkins: DragonSkinId[];
  muted: boolean;
  mode: GameMode;
  skin: DragonSkinId;
}

export interface SkyPalette {
  top: string;
  mid: string;
  low: string;
  landFar: string;
  landNear: string;
  water: string;
  nightAlpha: number;
  moonAlpha: number; // 0 = below horizon, 1 = visible above horizon
  sunProgress: number; // 0..1 across sun arc (0 = sunrise left, 0.5 = noon, 1 = sunset right)
  sunElevation: number; // -1..1 (positive when sun is above horizon)
  moonProgress: number; // 0..1 across moon arc (0 = moonrise left, 0.5 = midnight, 1 = moonset right)
  moonElevation: number; // -1..1 (positive when moon is above horizon)
  daylight: number; // 0..1 smooth sky brightness driven by sun elevation
  isNight: boolean;
  phaseIndex: number;
}
