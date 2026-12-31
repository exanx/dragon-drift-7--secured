import {
  ActiveIncidentState,
  GameMode,
  IncidentId,
} from './types';

/** Strict minimum 60 seconds (3,600 ticks @ 60 FPS) up to 85 seconds (5,100 ticks). */
export const INCIDENT_MIN_COOLDOWN_TICKS = 3600;
export const INCIDENT_MAX_COOLDOWN_TICKS = 5100;
export const INCIDENT_WARMUP_TICKS = 3600;
export const INCIDENT_TELEGRAPH_TICKS = 90;
export const INCIDENT_FADE_TICKS = 90;
export const INCIDENT_RECENT_MEMORY = 4;

export interface IncidentDefinition {
  id: IncidentId;
  label: string;
  tier: 1 | 2 | 3 | 4;
  minLight: number;
  /** Optional extra guard so creature-themed incidents never precede the creature's own unlock. */
  requiresLight?: number;
  mode: 'both' | 'classic';
  durationTicks: number;
  weight: number;
}

export const INCIDENT_CATALOG: readonly IncidentDefinition[] = Object.freeze([
  // Tier 1 (0+ Light — 5 rewarding, pure-delight incidents)
  Object.freeze({
    id: 'meteor_cascade',
    label: 'Meteor Orb Cascade',
    tier: 1,
    minLight: 0,
    mode: 'both',
    durationTicks: 360,
    weight: 1.2,
  }),
  Object.freeze({
    id: 'triple_ring_arch',
    label: 'Triple Ring Arch',
    tier: 1,
    minLight: 0,
    mode: 'both',
    durationTicks: 480,
    weight: 1.1,
  }),
  Object.freeze({
    id: 'jade_tide',
    label: 'Jade Tide',
    tier: 1,
    minLight: 0,
    mode: 'both',
    durationTicks: 600,
    weight: 1.1,
  }),
  Object.freeze({
    id: 'pearl_shrine',
    label: 'Pearl Shrine',
    tier: 1,
    minLight: 0,
    mode: 'both',
    durationTicks: 360,
    weight: 0.95,
  }),
  Object.freeze({
    id: 'mirror_color_flip',
    label: 'Mirror Color Flip',
    tier: 1,
    minLight: 0,
    mode: 'both',
    durationTicks: 480,
    weight: 1.1,
  }),

  // Tier 2 (250+ Light — +5 → 10 total)
  Object.freeze({
    id: 'lantern_release',
    label: 'Lantern Release',
    tier: 2,
    minLight: 250,
    mode: 'both',
    durationTicks: 600,
    weight: 1.0,
  }),
  Object.freeze({
    id: 'sakura_squall',
    label: 'Sakura Squall',
    tier: 2,
    minLight: 250,
    mode: 'both',
    durationTicks: 480,
    weight: 1.05,
  }),
  Object.freeze({
    id: 'sunshower_prism',
    label: 'Sunshower Prism',
    tier: 2,
    minLight: 250,
    mode: 'both',
    durationTicks: 540,
    weight: 1.0,
  }),
  Object.freeze({
    id: 'low_gravity',
    label: 'Cloud Drift',
    tier: 2,
    minLight: 250,
    mode: 'both',
    durationTicks: 480,
    weight: 1.0,
  }),
  Object.freeze({
    id: 'calm_eye',
    label: 'Eye of the Storm',
    tier: 2,
    minLight: 250,
    mode: 'classic',
    durationTicks: 480,
    weight: 0.9,
  }),

  // Tier 3 (500+ Light — +5 → 15 total)
  Object.freeze({
    id: 'crosswind_gust',
    label: 'Crosswind Gust',
    tier: 3,
    minLight: 500,
    mode: 'both',
    durationTicks: 480,
    weight: 0.95,
  }),
  Object.freeze({
    id: 'tailwind_rush',
    label: 'Tailwind Rush',
    tier: 3,
    minLight: 500,
    mode: 'both',
    durationTicks: 420,
    weight: 1.0,
  }),
  Object.freeze({
    id: 'twin_comets',
    label: 'Golden Twin Comets',
    tier: 3,
    minLight: 500,
    mode: 'both',
    durationTicks: 420,
    weight: 0.95,
  }),
  Object.freeze({
    id: 'firefly_mirage',
    label: 'Firefly Mirage',
    tier: 3,
    minLight: 500,
    mode: 'both',
    durationTicks: 540,
    weight: 0.95,
  }),
  Object.freeze({
    id: 'cinder_flock',
    label: 'Cinder Crow Flock',
    tier: 3,
    minLight: 500,
    requiresLight: 500,
    mode: 'classic',
    durationTicks: 420,
    weight: 0.85,
  }),

  // Tier 4 (1,000+ Light — +5 → all 20 total)
  Object.freeze({
    id: 'thunderhead_blackout',
    label: 'Thunderhead Flash',
    tier: 4,
    minLight: 1000,
    mode: 'classic',
    durationTicks: 420,
    weight: 0.72,
  }),
  Object.freeze({
    id: 'tribe_parade',
    label: 'Tribe Parade',
    tier: 4,
    minLight: 1000,
    mode: 'both',
    durationTicks: 540,
    weight: 0.9,
  }),
  Object.freeze({
    id: 'eclipse_warning',
    label: 'Solar Eclipse',
    tier: 4,
    minLight: 1000,
    mode: 'classic',
    durationTicks: 480,
    weight: 0.8,
  }),
  Object.freeze({
    id: 'koi_fountain',
    label: 'Koi Sky Fountain',
    tier: 4,
    minLight: 1000,
    requiresLight: 1000,
    mode: 'classic',
    durationTicks: 480,
    weight: 0.85,
  }),
  Object.freeze({
    id: 'mirror_crane_duel',
    label: 'Mirror Crane Duel',
    tier: 4,
    minLight: 1000,
    requiresLight: 1500,
    mode: 'classic',
    durationTicks: 360,
    weight: 0.75,
  }),
]);

export function getIncidentDef(id: IncidentId): IncidentDefinition {
  const found = INCIDENT_CATALOG.find((entry) => entry.id === id);
  return found ?? INCIDENT_CATALOG[0];
}

/** Returns incidents unlocked for the given mode and in-run Light score. */
export function getEligibleIncidents(
  mode: GameMode,
  score: number,
  recentIds: readonly IncidentId[] = []
): IncidentDefinition[] {
  const safeScore = Math.max(0, score);
  const basePool = INCIDENT_CATALOG.filter((entry) => {
    if (safeScore < entry.minLight) return false;
    if (entry.requiresLight !== undefined && safeScore < entry.requiresLight) return false;
    if (mode === 'zen' && entry.mode === 'classic') return false;
    return true;
  });

  if (basePool.length <= 1 || recentIds.length === 0) return basePool;
  const fresh = basePool.filter((entry) => !recentIds.includes(entry.id));
  return fresh.length > 0 ? fresh : basePool;
}

/** Returns a smooth 0..1 intensity envelope across telegraph -> active -> fade. */
export function getIncidentEnvelope(inc: ActiveIncidentState | null): number {
  if (!inc) return 0;
  if (inc.phase === 'telegraph') {
    const u = Math.max(0, Math.min(1, 1 - inc.phaseTicksLeft / INCIDENT_TELEGRAPH_TICKS));
    return u * u * (3 - 2 * u);
  }
  if (inc.phase === 'fade') {
    const u = Math.max(0, Math.min(1, inc.phaseTicksLeft / INCIDENT_FADE_TICKS));
    return u * u * (3 - 2 * u);
  }
  return 1;
}

/** Rolls next cooldown strictly inside 60–85 seconds (3,600–5,100 ticks). */
export function rollIncidentCooldown(rng: () => number = Math.random): number {
  const span = INCIDENT_MAX_COOLDOWN_TICKS - INCIDENT_MIN_COOLDOWN_TICKS;
  return INCIDENT_MIN_COOLDOWN_TICKS + Math.floor(Math.max(0, Math.min(0.999999, rng())) * (span + 1));
}

export function pickNextIncident(
  mode: GameMode,
  score: number,
  recentIds: readonly IncidentId[],
  rng: () => number = Math.random
): IncidentDefinition | null {
  const pool = getEligibleIncidents(mode, score, recentIds);
  if (pool.length === 0) return null;
  let totalWeight = 0;
  for (const entry of pool) totalWeight += entry.weight;
  let roll = rng() * totalWeight;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry;
  }
  return pool[pool.length - 1];
}
