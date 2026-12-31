import { getSkyStartOffsetForChoice, getSkyThemeIdForChoice, SkyChoiceId } from './cosmetics';
import { seededRand } from './rules';
import { SkyPalette, WeatherKind } from './types';

export type TerrainStyle =
  | 'karst'
  | 'rolling'
  | 'terraced'
  | 'spires'
  | 'ocean'
  | 'savanna'
  | 'dunes'
  | 'volcano'
  | 'aegean'
  | 'jungle'
  | 'fjord'
  | 'andes'
  | 'canyon'
  | 'glacier'
  | 'palace_hills'
  | 'desert_steppe'
  | 'roman_hills'
  | 'battlefield'
  | 'meadow'
  | 'caldera'
  | 'swamp'
  | 'marsh'
  | 'islands'
  | 'desert_mesa'
  | 'farmland'
  | 'himalaya'
  | 'bosphorus'
  | 'lagoon'
  | 'kasbah_hills'
  | 'salt_flats'
  | 'redwoods'
  | 'basalt_coast'
  | 'taiga'
  | 'alpine_ridges'
  | 'oasis_dunes'
  | 'highland_glens'
  | 'biolum_coast'
  | 'crystal_plains';

export type ArchitectureTheme =
  // 34 Cultural & Landmark Realms
  | 'pagoda'
  | 'bamboo'
  | 'shrine'
  | 'lantern_village'
  | 'egypt_pyramids'
  | 'mayan_aztec'
  | 'greek_temples'
  | 'angkor_jungle'
  | 'nordic_fjords'
  | 'inca_andes'
  | 'petra_canyons'
  | 'indian_palaces'
  | 'babylon_gardens'
  | 'roman_aqueduct'
  | 'battleground'
  | 'windmill_meadows'
  | 'easter_moai'
  | 'medieval_castle'
  | 'persian_oasis'
  | 'great_wall'
  | 'ocean_ships'
  | 'farmland_crops'
  | 'himalayan_monasteries'
  | 'bosphorus_domes'
  | 'venetian_lagoon'
  | 'moroccan_kasbah'
  | 'polynesian_atoll'
  | 'mekong_village'
  | 'swiss_alps'
  | 'sahara_caravan'
  | 'scottish_highlands'
  // 17 Pure Natural Interludes (shown between every culture)
  | 'ocean_dolphins'
  | 'african_savanna'
  | 'blank_desert'
  | 'arctic_glaciers'
  | 'red_canyon'
  | 'misty_swamp'
  | 'volcanic_caldera'
  | 'bamboo_marsh'
  | 'autumn_valley'
  | 'archipelago'
  | 'cactus_desert'
  | 'salt_flats'
  | 'redwood_forest'
  | 'basalt_stacks'
  | 'northern_taiga'
  | 'bioluminescent_bay'
  | 'crystal_tundra';

export interface RealmDef {
  id: ArchitectureTheme;
  terrain: TerrainStyle;
  name: string;
  isNature: boolean;
}

export type SurfaceKind = 'river' | 'ocean' | 'desert' | 'meadow' | 'ice' | 'lava';

export type SpectacleKind = 'shooting_star' | 'cranes' | 'aurora' | 'lantern_cluster' | 'river_boat' | 'foreground_petals';

export interface SkyThemeDef {
  id: string;
  top: string;
  mid: string;
  low: string;
  landFar: string;
  landNear: string;
  water: string;
  isNight: boolean;
  nightAlpha: number;
  celestialTint: string;
  mistTint: string;
  auroraColors: readonly [string, string];
}

export const SKY_THEMES: readonly SkyThemeDef[] = [
  {
    id: 'dusk_amethyst',
    top: '#2b265c',
    mid: '#6c4982',
    low: '#e89582',
    landFar: '#51335f',
    landNear: '#311d42',
    water: '#211330',
    isNight: false,
    nightAlpha: 0.48,
    celestialTint: '#ffe8ad',
    mistTint: 'rgba(255, 214, 198, 0.16)',
    auroraColors: ['#6ee7d8', '#ff9ec2'],
  },
  {
    id: 'jade_morning',
    top: '#1c5391',
    mid: '#4a8eb8',
    low: '#ecd0a5',
    landFar: '#2e5d6b',
    landNear: '#1d3c43',
    water: '#152b34',
    isNight: false,
    nightAlpha: 0.12,
    celestialTint: '#fff0bd',
    mistTint: 'rgba(255, 240, 214, 0.18)',
    auroraColors: ['#7ef0d6', '#ffd27d'],
  },
  {
    id: 'vermilion_sunset',
    top: '#321a50',
    mid: '#8e385f',
    low: '#eb754c',
    landFar: '#462247',
    landNear: '#29122f',
    water: '#1b0b22',
    isNight: false,
    nightAlpha: 0.36,
    celestialTint: '#ffd88a',
    mistTint: 'rgba(255, 190, 150, 0.18)',
    auroraColors: ['#ffb347', '#ff6f91'],
  },
  {
    id: 'celestial_night',
    top: '#090c26',
    mid: '#1b2050',
    low: '#313469',
    landFar: '#161736',
    landNear: '#0d0d22',
    water: '#080818',
    isNight: true,
    nightAlpha: 0.96,
    celestialTint: '#eef3ff',
    mistTint: 'rgba(130, 146, 206, 0.16)',
    auroraColors: ['#6ee7d8', '#98a6ff'],
  },
  {
    id: 'peach_dawn',
    top: '#44356e',
    mid: '#a86787',
    low: '#f6c3a4',
    landFar: '#614268',
    landNear: '#3b2444',
    water: '#281731',
    isNight: false,
    nightAlpha: 0.24,
    celestialTint: '#fff2cf',
    mistTint: 'rgba(255, 224, 204, 0.2)',
    auroraColors: ['#ffb7c9', '#ffe08a'],
  },
  {
    id: 'misty_monsoon',
    top: '#17384d',
    mid: '#2d6272',
    low: '#8ab4ad',
    landFar: '#1e424a',
    landNear: '#122a31',
    water: '#0d1e24',
    isNight: false,
    nightAlpha: 0.32,
    celestialTint: '#e2f5f0',
    mistTint: 'rgba(190, 232, 224, 0.18)',
    auroraColors: ['#6ee7d8', '#b8e8ff'],
  },
  {
    id: 'lantern_amber',
    top: '#1d1438',
    mid: '#522949',
    low: '#c97149',
    landFar: '#321a35',
    landNear: '#1e0f25',
    water: '#13091a',
    isNight: true,
    nightAlpha: 0.78,
    celestialTint: '#ffe3a8',
    mistTint: 'rgba(255, 198, 130, 0.16)',
    auroraColors: ['#ffc532', '#ff87a6'],
  },
  {
    id: 'rose_aurora',
    top: '#121a3d',
    mid: '#3c2b66',
    low: '#9a5f86',
    landFar: '#272047',
    landNear: '#16112f',
    water: '#0e0a21',
    isNight: true,
    nightAlpha: 0.88,
    celestialTint: '#e8efff',
    mistTint: 'rgba(218, 174, 212, 0.16)',
    auroraColors: ['#6ee7d8', '#ff7fb3'],
  },
  {
    id: 'copper_dawn',
    top: '#2e3366',
    mid: '#875776',
    low: '#f2b179',
    landFar: '#4c3858',
    landNear: '#2b1f3b',
    water: '#1d1429',
    isNight: false,
    nightAlpha: 0.28,
    celestialTint: '#ffebc0',
    mistTint: 'rgba(255, 214, 178, 0.2)',
    auroraColors: ['#ffd27d', '#ff9ec2'],
  },
  {
    id: 'emerald_aurora',
    top: '#081826',
    mid: '#123347',
    low: '#2b5e66',
    landFar: '#122836',
    landNear: '#0b1924',
    water: '#07111a',
    isNight: true,
    nightAlpha: 0.9,
    celestialTint: '#dcfff5',
    mistTint: 'rgba(110, 231, 216, 0.14)',
    auroraColors: ['#5ef5b8', '#68b7ff'],
  },
];

export const CULTURAL_REALMS: readonly RealmDef[] = [
  { id: 'pagoda', terrain: 'karst', name: 'Ancient China', isNature: false },
  { id: 'egypt_pyramids', terrain: 'dunes', name: 'Ancient Egypt', isNature: false },
  { id: 'mayan_aztec', terrain: 'volcano', name: 'Mayan Highlands', isNature: false },
  { id: 'greek_temples', terrain: 'aegean', name: 'Ancient Greece', isNature: false },
  { id: 'angkor_jungle', terrain: 'jungle', name: 'Angkor Temples', isNature: false },
  { id: 'nordic_fjords', terrain: 'fjord', name: 'Nordic Fjords', isNature: false },
  { id: 'inca_andes', terrain: 'andes', name: 'Incan Andes', isNature: false },
  { id: 'petra_canyons', terrain: 'canyon', name: 'Rose City of Petra', isNature: false },
  { id: 'indian_palaces', terrain: 'palace_hills', name: 'Ancient India', isNature: false },
  { id: 'babylon_gardens', terrain: 'desert_steppe', name: 'Babylon Gardens', isNature: false },
  { id: 'roman_aqueduct', terrain: 'roman_hills', name: 'Ancient Rome', isNature: false },
  { id: 'bamboo', terrain: 'terraced', name: 'Bamboo Valley', isNature: false },
  { id: 'shrine', terrain: 'rolling', name: 'Kyoto Shrines', isNature: false },
  { id: 'lantern_village', terrain: 'spires', name: 'Lantern Village', isNature: false },
  { id: 'battleground', terrain: 'battlefield', name: 'Ancient Battleground', isNature: false },
  { id: 'windmill_meadows', terrain: 'meadow', name: 'Windmill Meadows', isNature: false },
  { id: 'easter_moai', terrain: 'aegean', name: 'Moai Cliffs', isNature: false },
  { id: 'medieval_castle', terrain: 'rolling', name: 'Highland Keep', isNature: false },
  { id: 'persian_oasis', terrain: 'desert_steppe', name: 'Persian Oasis', isNature: false },
  { id: 'great_wall', terrain: 'karst', name: 'Great Wall', isNature: false },
  { id: 'ocean_ships', terrain: 'ocean', name: 'Open Seas', isNature: false },
  { id: 'farmland_crops', terrain: 'farmland', name: 'Golden Farmlands', isNature: false },
  { id: 'himalayan_monasteries', terrain: 'himalaya', name: 'Himalayan Monasteries', isNature: false },
  { id: 'bosphorus_domes', terrain: 'bosphorus', name: 'Bosphorus Domes', isNature: false },
  { id: 'venetian_lagoon', terrain: 'lagoon', name: 'Venetian Lagoon', isNature: false },
  { id: 'moroccan_kasbah', terrain: 'kasbah_hills', name: 'Moroccan Kasbah', isNature: false },
  { id: 'polynesian_atoll', terrain: 'islands', name: 'Polynesian Atoll Village', isNature: false },
  { id: 'mekong_village', terrain: 'marsh', name: 'Mekong Stilt Village', isNature: false },
  { id: 'swiss_alps', terrain: 'alpine_ridges', name: 'Swiss Alps', isNature: false },
  { id: 'sahara_caravan', terrain: 'oasis_dunes', name: 'Sahara Caravan', isNature: false },
  { id: 'scottish_highlands', terrain: 'highland_glens', name: 'Scottish Highlands', isNature: false },
];

export const NATURAL_INTERLUDES: readonly RealmDef[] = [
  { id: 'ocean_dolphins', terrain: 'ocean', name: 'Open Ocean', isNature: true },
  { id: 'blank_desert', terrain: 'dunes', name: 'Golden Desert', isNature: true },
  { id: 'african_savanna', terrain: 'savanna', name: 'African Savanna', isNature: true },
  { id: 'arctic_glaciers', terrain: 'glacier', name: 'Arctic Icefields', isNature: true },
  { id: 'red_canyon', terrain: 'canyon', name: 'Red Mesa Canyon', isNature: true },
  { id: 'misty_swamp', terrain: 'swamp', name: 'Misty Swamp', isNature: true },
  { id: 'volcanic_caldera', terrain: 'caldera', name: 'Volcanic Caldera', isNature: true },
  { id: 'bamboo_marsh', terrain: 'marsh', name: 'Flooded Marsh', isNature: true },
  { id: 'autumn_valley', terrain: 'meadow', name: 'Autumn Valley', isNature: true },
  { id: 'archipelago', terrain: 'islands', name: 'Island Archipelago', isNature: true },
  { id: 'cactus_desert', terrain: 'desert_mesa', name: 'Cactus Desert', isNature: true },
  { id: 'salt_flats', terrain: 'salt_flats', name: 'Mirror Salt Flats', isNature: true },
  { id: 'redwood_forest', terrain: 'redwoods', name: 'Giant Redwood Forest', isNature: true },
  { id: 'basalt_stacks', terrain: 'basalt_coast', name: 'Basalt Sea Stacks', isNature: true },
  { id: 'northern_taiga', terrain: 'taiga', name: 'Northern Taiga', isNature: true },
  { id: 'bioluminescent_bay', terrain: 'biolum_coast', name: 'Bioluminescent Bay', isNature: true },
  { id: 'crystal_tundra', terrain: 'crystal_plains', name: 'Crystal Tundra', isNature: true },
];

export const REALM_DEFS: readonly RealmDef[] = [...CULTURAL_REALMS, ...NATURAL_INTERLUDES];

export const TERRAIN_STYLES: readonly TerrainStyle[] = REALM_DEFS.map((r) => r.terrain);

export const ARCHITECTURE_THEMES: readonly ArchitectureTheme[] = REALM_DEFS.map((r) => r.id);

export const WEATHER_MODES: readonly WeatherKind[] = ['petals', 'fireflies', 'snow', 'rain'];

export const TOTAL_BACKGROUND_COMBINATIONS =
  SKY_THEMES.length * TERRAIN_STYLES.length * ARCHITECTURE_THEMES.length * WEATHER_MODES.length;

export interface ActiveBiome {
  comboIndex: number;
  skyIndex: number;
  nextSkyIndex: number;
  skyBlend: number;
  palette: SkyPalette;
  mistTint: string;
  celestialTint: string;
  auroraColors: readonly [string, string];
  terrain: TerrainStyle;
  nextTerrain: TerrainStyle;
  terrainBlend: number;
  architecture: ArchitectureTheme;
  realmName: string;
  weather: WeatherKind;
  weatherAlpha: number;
}

export interface ActiveSpectacle {
  id: number;
  kind: SpectacleKind;
  startTick: number;
  duration: number;
  progress: number; // 0..1
  yNorm: number; // normalized safe band hint
  variant: number;
  isForeground: boolean;
}

export const STAGE_DURATION_TICKS = 2100; // ~35s per cultural or natural realm so runs journey through diverse worlds
export const DAY_NIGHT_CYCLE_TICKS = 9000; // ~150s (2.5m) full sunrise -> day -> sunset -> night -> dawn cycle
export const START_CYCLE_OFFSET = 0.4; // Opens in warm golden dusk with sun descending toward the right horizon
export const STAR_SCROLL_SPEED = 0.04; // Celestial vault drift
export const FAR_SCROLL_SPEED = 0.28; // Distant horizon mountain parallax speed
export const MID_SCROLL_SPEED = 0.5; // Mid-ground ridge & distant treeline parallax speed
export const LANTERN_MIN_SPEED = 0.56; // Floating distant sky lanterns stay faster than midground ridges
export const LANTERN_MAX_SPEED = 0.68;
export const NEAR_SCROLL_SPEED = 0.82; // Near shoreline silhouette parallax speed
export const FG_SCROLL_SPEED = 1.18; // Foreground edge reeds & waves
export const FAR_MOUNTAIN_STAGE_SPAN = STAGE_DURATION_TICKS * FAR_SCROLL_SPEED; // World px per realm far horizon
export const MID_MOUNTAIN_STAGE_SPAN = STAGE_DURATION_TICKS * MID_SCROLL_SPEED; // World px per realm midground
export const NEAR_STAGE_SPAN = STAGE_DURATION_TICKS * NEAR_SCROLL_SPEED; // World px per realm near shore
export const FG_STAGE_SPAN = STAGE_DURATION_TICKS * FG_SCROLL_SPEED; // World px per realm foreground edge

// Sky theme pools grouped by solar phase (indices into SKY_THEMES)
const DAWN_THEME_INDICES: readonly number[] = [4, 8]; // peach_dawn, copper_dawn
const DAY_THEME_INDICES: readonly number[] = [1, 5]; // jade_morning, misty_monsoon
const DUSK_THEME_INDICES: readonly number[] = [0, 2]; // dusk_amethyst, vermilion_sunset
const NIGHT_THEME_INDICES: readonly number[] = [3, 7, 6, 9]; // celestial_night, rose_aurora, lantern_amber, emerald_aurora

function smootherstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function hexToRgb(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith('#') && trimmed.length >= 7) {
    return [
      parseInt(trimmed.slice(1, 3), 16),
      parseInt(trimmed.slice(3, 5), 16),
      parseInt(trimmed.slice(5, 7), 16),
    ];
  }
  const nums = trimmed.match(/[\d.]+/g);
  if (nums && nums.length >= 3) {
    return [Number(nums[0]), Number(nums[1]), Number(nums[2])];
  }
  return [0, 0, 0];
}

function parseRgba(str: string): [number, number, number, number] {
  const nums = str.match(/[\d.]+/g);
  if (nums && nums.length >= 4) {
    return [Number(nums[0]), Number(nums[1]), Number(nums[2]), Number(nums[3])];
  }
  if (nums && nums.length >= 3) {
    return [Number(nums[0]), Number(nums[1]), Number(nums[2]), 1];
  }
  return [255, 224, 204, 0.16];
}

function mixHex(a: string, b: string, f: number): string {
  const clamped = Math.max(0, Math.min(1, f));
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 * (1 - clamped) + r2 * clamped);
  const g = Math.round(g1 * (1 - clamped) + g2 * clamped);
  const bl = Math.round(b1 * (1 - clamped) + b2 * clamped);
  return `rgb(${r},${g},${bl})`;
}

function mixRgba(a: string, b: string, f: number): string {
  const clamped = Math.max(0, Math.min(1, f));
  const [r1, g1, b1, a1] = parseRgba(a);
  const [r2, g2, b2, a2] = parseRgba(b);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const bl = Math.round(b1 + (b2 - b1) * clamped);
  const al = (a1 + (a2 - a1) * clamped).toFixed(3);
  return `rgba(${r},${g},${bl},${al})`;
}

function pickCycleSkyIndex(
  pool: readonly number[],
  cycleIndex: number,
  salt: number,
  seed: number,
  firstCycleOverride?: number
): number {
  if (firstCycleOverride !== undefined && cycleIndex <= 0) {
    return firstCycleOverride;
  }
  const safeCycle = Math.max(0, cycleIndex);
  const pick = Math.floor(seededRand(safeCycle, salt, seed) * pool.length) % pool.length;
  return pool[pick];
}

function pickFromShuffledDeck(
  list: readonly RealmDef[],
  index: number,
  salt: number,
  seed: number,
  avoidFirstIndex?: number
): RealmDef {
  const n = list.length;
  const deckIdx = Math.floor(index / n);
  const slotInDeck = index % n;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(seededRand(deckIdx * 37 + i, salt, seed) * (i + 1)) % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  if (avoidFirstIndex !== undefined && deckIdx === 0 && order[0] === avoidFirstIndex) {
    const tmp = order[0];
    order[0] = order[1];
    order[1] = tmp;
  }
  return list[order[slotInDeck]];
}

/**
 * Alternates strictly between Cultural Realms (even stages) and pure Natural Interludes (odd stages)
 * so transitions between civilizations always travel across open ocean, jungle, blank desert, savanna,
 * glaciers, canyons, or mountain wilderness.
 */
export function getRealmForStage(stage: number, seed: number): RealmDef {
  const safeStage = Math.max(0, Math.floor(stage));
  if (safeStage === 0) {
    return CULTURAL_REALMS[0]; // Classic Ancient China opening
  }
  if (safeStage % 2 === 1) {
    const natureSlot = Math.floor((safeStage - 1) / 2);
    return pickFromShuffledDeck(NATURAL_INTERLUDES, natureSlot, 67, seed);
  }
  const cultureSlot = Math.floor(safeStage / 2) - 1;
  return pickFromShuffledDeck(CULTURAL_REALMS, cultureSlot, 59, seed, 0);
}

function pickStageIndices(stage: number, seed: number): {
  terrainIndex: number;
  archIndex: number;
  weatherIndex: number;
} {
  const realm = getRealmForStage(stage, seed);
  const realmIndex = REALM_DEFS.indexOf(realm);
  const allowed = getAllowedWeatherModes(realm.id);
  const chosen = allowed[Math.floor(seededRand(stage, 47, seed) * allowed.length) % allowed.length];
  const weatherIndex = Math.max(0, WEATHER_MODES.indexOf(chosen));
  return { terrainIndex: realmIndex, archIndex: realmIndex, weatherIndex };
}

/** Deterministic terrain style for a given far-mountain world stage so peaks never morph on screen. */
export function getTerrainForStage(stage: number, seed: number): TerrainStyle {
  return getRealmForStage(stage, seed).terrain;
}

/** Deterministic architecture theme for a given shoreline stage index so silhouettes stream in without popping. */
export function getArchitectureForStage(stage: number, seed: number): ArchitectureTheme {
  return getRealmForStage(stage, seed).id;
}

export function getSurfaceKindForArchitecture(arch: ArchitectureTheme): SurfaceKind {
  switch (arch) {
    case 'egypt_pyramids':
    case 'blank_desert':
    case 'cactus_desert':
    case 'sahara_caravan':
    case 'red_canyon':
    case 'petra_canyons':
    case 'babylon_gardens':
    case 'persian_oasis':
      return 'desert';
    case 'volcanic_caldera':
      return 'lava';
    case 'arctic_glaciers':
    case 'crystal_tundra':
      return 'ice';
    case 'ocean_dolphins':
    case 'ocean_ships':
    case 'archipelago':
    case 'basalt_stacks':
    case 'bioluminescent_bay':
    case 'polynesian_atoll':
      return 'ocean';
    case 'nordic_fjords':
    case 'bosphorus_domes':
    case 'venetian_lagoon':
    case 'mekong_village':
    case 'misty_swamp':
    case 'bamboo_marsh':
    case 'salt_flats':
      return 'river';
    case 'pagoda':
    case 'shrine':
    case 'lantern_village':
    case 'bamboo':
    case 'indian_palaces':
    case 'easter_moai':
    case 'african_savanna':
    case 'battleground':
    case 'windmill_meadows':
    case 'farmland_crops':
    case 'autumn_valley':
    case 'redwood_forest':
    case 'northern_taiga':
    case 'swiss_alps':
    case 'scottish_highlands':
    case 'mayan_aztec':
    case 'angkor_jungle':
    case 'inca_andes':
    case 'himalayan_monasteries':
    case 'roman_aqueduct':
    case 'medieval_castle':
    case 'moroccan_kasbah':
    case 'great_wall':
    case 'greek_temples':
      return 'meadow';
    default:
      return 'meadow';
  }
}

export function realmSupportsLanterns(arch: ArchitectureTheme): boolean {
  return (
    arch === 'pagoda' ||
    arch === 'bamboo' ||
    arch === 'shrine' ||
    arch === 'lantern_village' ||
    arch === 'mekong_village' ||
    arch === 'indian_palaces' ||
    arch === 'persian_oasis' ||
    arch === 'bosphorus_domes' ||
    arch === 'babylon_gardens' ||
    arch === 'moroccan_kasbah' ||
    arch === 'great_wall'
  );
}

export function realmSupportsSnow(arch: ArchitectureTheme): boolean {
  return (
    arch === 'arctic_glaciers' ||
    arch === 'crystal_tundra' ||
    arch === 'northern_taiga' ||
    arch === 'nordic_fjords' ||
    arch === 'swiss_alps' ||
    arch === 'himalayan_monasteries'
  );
}

export function realmSupportsPetals(arch: ArchitectureTheme): boolean {
  return (
    arch === 'pagoda' ||
    arch === 'shrine' ||
    arch === 'lantern_village' ||
    arch === 'bamboo' ||
    arch === 'autumn_valley' ||
    arch === 'windmill_meadows' ||
    arch === 'indian_palaces' ||
    arch === 'persian_oasis' ||
    arch === 'babylon_gardens' ||
    arch === 'greek_temples' ||
    arch === 'mekong_village' ||
    arch === 'venetian_lagoon'
  );
}

/** Gentle rain & fireflies appear everywhere; snow is limited to cold realms and petals to blossom/temperate realms. */
export function getAllowedWeatherModes(arch: ArchitectureTheme): readonly WeatherKind[] {
  const modes: WeatherKind[] = ['fireflies', 'rain'];
  if (realmSupportsSnow(arch)) modes.push('snow');
  if (realmSupportsPetals(arch)) modes.push('petals');
  return modes;
}

export function getActiveBiome(
  tick: number,
  seed: number,
  _isTitle = false,
  skyChoice: SkyChoiceId = 'auto'
): ActiveBiome {
  const safeTick = Math.max(0, tick);

  // Continuous diurnal orbital cycle driven directly by opposing sun & moon positions:
  //   0.00 = Sunrise (sun rises left, moon sets right)
  //   0.25 = High Noon (sun zenith, brightest day)
  //   0.50 = Sunset (sun sets right, moon rises left)
  //   0.75 = Midnight (moon zenith, deepest starry night)
  const cycleOffset = skyChoice === 'auto' ? START_CYCLE_OFFSET : getSkyStartOffsetForChoice(skyChoice);
  const cycleFloat = safeTick / DAY_NIGHT_CYCLE_TICKS + cycleOffset;
  const cycleIndex = Math.floor(cycleFloat);
  const phase = cycleFloat - cycleIndex; // [0, 1)
  const angle = phase * Math.PI * 2;

  const sunElevation = Math.sin(angle); // -1..1
  const moonElevation = -sunElevation; // -1..1
  // Blend steady linear glide with gentle cosine ease so sun & moon never rush past noon/midnight
  const sunLinear = phase <= 0.5 ? phase * 2 : (1 - phase) * 2;
  const sunCos = 0.5 - 0.5 * Math.cos(angle);
  const sunProgress = 0.55 * sunLinear + 0.45 * sunCos; // 0 = left horizon -> 0.5 = zenith -> 1 = right horizon
  const moonProgress = 1 - sunProgress; // Opposite horizon arc across the night sky

  // Illumination strictly follows solar elevation with wider dawn/dusk twilight blending
  const daylight = smootherstep((sunElevation + 0.24) / 0.74);
  const nightAlpha = Math.max(0.06, Math.min(0.98, 1 - daylight * 0.94));
  const moonAlpha = smootherstep((moonElevation + 0.14) / 0.26);
  const isNight = sunElevation < -0.02;

  const chosenThemeId = getSkyThemeIdForChoice(skyChoice);
  const chosenThemeIndex = chosenThemeId ? SKY_THEMES.findIndex((t) => t.id === chosenThemeId) : -1;

  // Anchor cycle 0's matching phase pool to any equipped SkyChoice so transitions are 100% continuous (no snap)
  const dawnOverride = chosenThemeIndex >= 0 && DAWN_THEME_INDICES.includes(chosenThemeIndex) ? chosenThemeIndex : 4;
  const dayOverride = chosenThemeIndex >= 0 && DAY_THEME_INDICES.includes(chosenThemeIndex) ? chosenThemeIndex : 1;
  const duskOverride = chosenThemeIndex >= 0 && DUSK_THEME_INDICES.includes(chosenThemeIndex) ? chosenThemeIndex : 0;
  const nightOverride = chosenThemeIndex >= 0 && NIGHT_THEME_INDICES.includes(chosenThemeIndex) ? chosenThemeIndex : undefined;

  // Resolve 4 diurnal sky anchors for this cycle; next dawn seamlessly bridges 0.999 -> 0.000
  const dawnA = pickCycleSkyIndex(DAWN_THEME_INDICES, cycleIndex, 23, seed, dawnOverride);
  const dayA = pickCycleSkyIndex(DAY_THEME_INDICES, cycleIndex, 29, seed, dayOverride);
  const duskA = pickCycleSkyIndex(DUSK_THEME_INDICES, cycleIndex, 31, seed, duskOverride);
  const nightA = pickCycleSkyIndex(NIGHT_THEME_INDICES, cycleIndex, 41, seed, nightOverride);
  const dawnNext = pickCycleSkyIndex(DAWN_THEME_INDICES, cycleIndex + 1, 23, seed, 4);

  let skyIndex: number;
  let nextSkyIndex: number;
  let blend: number;

  if (phase < 0.25) {
    skyIndex = dawnA;
    nextSkyIndex = dayA;
    blend = smootherstep(phase / 0.25);
  } else if (phase < 0.5) {
    skyIndex = dayA;
    nextSkyIndex = duskA;
    blend = smootherstep((phase - 0.25) / 0.25);
  } else if (phase < 0.75) {
    skyIndex = duskA;
    nextSkyIndex = nightA;
    blend = smootherstep((phase - 0.5) / 0.25);
  } else {
    skyIndex = nightA;
    nextSkyIndex = dawnNext;
    blend = smootherstep((phase - 0.75) / 0.25);
  }

  const forcedTheme = chosenThemeIndex >= 0 ? SKY_THEMES[chosenThemeIndex] : null;
  const skyA = forcedTheme && _isTitle ? forcedTheme : SKY_THEMES[skyIndex];
  const skyB = forcedTheme && _isTitle ? forcedTheme : SKY_THEMES[nextSkyIndex];

  // Biome weather & metadata still vary across stages/seeds independently of solar lighting
  const stageFloat = safeTick / STAGE_DURATION_TICKS;
  const stage = Math.floor(stageFloat);
  const cur = pickStageIndices(stage, seed);
  const nxt = pickStageIndices(stage + 1, seed);
  const comboIndex =
    skyIndex * (TERRAIN_STYLES.length * ARCHITECTURE_THEMES.length * WEATHER_MODES.length) +
    cur.terrainIndex * (ARCHITECTURE_THEMES.length * WEATHER_MODES.length) +
    cur.archIndex * WEATHER_MODES.length +
    cur.weatherIndex;

  const weatherPhaseTicks = safeTick % STAGE_DURATION_TICKS;
  const weatherFadeLinear = Math.min(1, weatherPhaseTicks / 280, (STAGE_DURATION_TICKS - weatherPhaseTicks) / 280);
  const weatherFade = smootherstep(weatherFadeLinear);
  const weatherKind =
    cur.weatherIndex === 0 && seededRand(stage, 53, seed) < 0.14 ? 'clear' : WEATHER_MODES[cur.weatherIndex];

  return {
    comboIndex,
    skyIndex,
    nextSkyIndex,
    skyBlend: blend,
    palette: {
      top: mixHex(skyA.top, skyB.top, blend),
      mid: mixHex(skyA.mid, skyB.mid, blend),
      low: mixHex(skyA.low, skyB.low, blend),
      landFar: mixHex(skyA.landFar, skyB.landFar, blend),
      landNear: mixHex(skyA.landNear, skyB.landNear, blend),
      water: mixHex(skyA.water, skyB.water, blend),
      nightAlpha,
      moonAlpha,
      sunProgress,
      sunElevation,
      moonProgress,
      moonElevation,
      daylight,
      isNight,
      phaseIndex: skyIndex,
    },
    mistTint: mixRgba(skyA.mistTint, skyB.mistTint, blend),
    celestialTint: mixHex(skyA.celestialTint, skyB.celestialTint, blend),
    auroraColors: [
      mixHex(skyA.auroraColors[0], skyB.auroraColors[0], blend),
      mixHex(skyA.auroraColors[1], skyB.auroraColors[1], blend),
    ],
    terrain: TERRAIN_STYLES[cur.terrainIndex],
    nextTerrain: TERRAIN_STYLES[nxt.terrainIndex],
    terrainBlend: 0, // Far horizon uses fixed spatial regions instead of temporal morphing
    architecture: ARCHITECTURE_THEMES[cur.archIndex],
    realmName: REALM_DEFS[cur.archIndex].name,
    weather: weatherKind,
    weatherAlpha: weatherKind === 'clear' ? 0 : weatherFade * 0.76,
  };
}

const SPECTACLE_KINDS: readonly SpectacleKind[] = [
  'shooting_star',
  'cranes',
  'aurora',
  'lantern_cluster',
  'river_boat',
  'foreground_petals',
];

/**
 * Deterministically schedules occasional surprising background/foreground visuals
 * strictly outside the player's core sightline clutter so gameplay stays crystal clear.
 */
export function getActiveSpectacle(tick: number, seed: number): ActiveSpectacle | null {
  const slotLen = 840; // ~14s cadence
  const slot = Math.floor(tick / slotLen);
  const local = tick % slotLen;

  // Give the opening ~2.2s a quiet entrance, then appear gracefully for ~60% of each slot
  const delay = slot === 0 ? 110 : 75;
  const duration = 520;
  if (local < delay || local > delay + duration) return null;

  const progress = (local - delay) / duration;
  const kindIdx = Math.floor(seededRand(slot, 61, seed) * SPECTACLE_KINDS.length) % SPECTACLE_KINDS.length;
  const kind = SPECTACLE_KINDS[kindIdx];

  // Keep foreground sweeps strictly along the far lower border (never covering center flight lane)
  const isForeground = kind === 'foreground_petals';
  const yNorm =
    kind === 'aurora' || kind === 'shooting_star'
      ? 0.08 + seededRand(slot, 67, seed) * 0.16
      : kind === 'cranes'
      ? 0.22 + seededRand(slot, 67, seed) * 0.2
      : kind === 'lantern_cluster'
      ? 0.34 + seededRand(slot, 67, seed) * 0.2
      : kind === 'river_boat'
      ? 0.94
      : 0.93;

  return {
    id: slot,
    kind,
    startTick: slot * slotLen + delay,
    duration,
    progress,
    yNorm,
    variant: seededRand(slot, 71, seed),
    isForeground,
  };
}

/**
 * Computes a ground/water band color strictly within the active sky theme's
 * single-hue ramp (water · landNear · landFar), distinguishing surface kinds
 * purely through subtle value steps instead of foreign hues.
 */
export function getUnifiedSurfaceColor(
  palette: { landFar: string; landNear: string; water: string },
  kind: SurfaceKind
): string {
  switch (kind) {
    case 'ocean':
      return mixHex(palette.water, palette.landNear, 0.14);
    case 'river':
      return mixHex(palette.water, palette.landNear, 0.24);
    case 'meadow':
      return mixHex(palette.landNear, palette.water, 0.18);
    case 'desert':
      return mixHex(palette.landNear, palette.landFar, 0.12);
    case 'lava':
      return mixHex(palette.water, palette.landNear, 0.08);
    case 'ice':
      return mixHex(palette.landNear, palette.landFar, 0.28);
    default:
      return palette.water;
  }
}
