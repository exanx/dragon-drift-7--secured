import {
  computeDragonX,
  computePlayfieldOriginX,
  computeTitleDragonY,
  getSkinById,
  sampleTrail,
  seededRand,
} from './rules';
import { getEffectiveModifiers } from './tasks';
import {
  ActiveBiome,
  ActiveSpectacle,
  ArchitectureTheme,
  FAR_MOUNTAIN_STAGE_SPAN,
  FAR_SCROLL_SPEED,
  FG_SCROLL_SPEED,
  FG_STAGE_SPAN,
  getActiveBiome,
  getActiveSpectacle,
  getArchitectureForStage,
  getSurfaceKindForArchitecture,
  getTerrainForStage,
  getUnifiedSurfaceColor,
  LANTERN_MAX_SPEED,
  LANTERN_MIN_SPEED,
  MID_MOUNTAIN_STAGE_SPAN,
  MID_SCROLL_SPEED,
  NEAR_SCROLL_SPEED,
  NEAR_STAGE_SPAN,
  realmSupportsLanterns,
  realmSupportsPetals,
  realmSupportsSnow,
  STAGE_DURATION_TICKS,
  STAR_SCROLL_SPEED,
  SurfaceKind,
  TerrainStyle,
} from './scenery';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  EquippedCosmetics,
  FlightTrailId,
  OrbThemeId,
  RippleStyleId,
  TailCharmId,
} from './cosmetics';
import {
  CANONICAL_PLAY_WIDTH,
  CloudRing,
  DragonSkinId,
  MAX_VISIBLE_TAIL_EXTRA,
  OniStyleId,
  OrbColor,
  SimState,
  SkyComet,
  StormCloud,
  TAIL_BURST_MIN_TAIL,
  WeatherKind,
  WORLD_HEIGHT,
} from './types';
import { getIncidentEnvelope } from './incidents';
import { drawColossalLandmark } from './colossalLandmarks';

interface PooledSpark {
  active: boolean;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  life: number;
  maxLife: number;
  col: string;
  gravity: number;
}

interface PooledRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  col: string;
  lineWidth: number;
}

interface PooledText {
  active: boolean;
  x: number;
  y: number;
  dy: number;
  text: string;
  col: string;
  life: number;
  maxLife: number;
  size: number;
}

interface TouchRipple {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface GaleWarning {
  y: number;
  life: number;
  maxLife: number;
  style?: OniStyleId;
}

type OniHornKind = 'antler' | 'bull' | 'blade' | 'stag' | 'crescent' | 'tiara' | 'lightning' | 'fox';
type OniCrestKind = 'classic' | 'flame' | 'fin' | 'leaf' | 'cloud' | 'diamond' | 'crystal';
type OniRuffKind = 'mane' | 'flame' | 'cheekfin' | 'fern' | 'cloud' | 'sunray' | 'petal';
type OniWingKind = 'none' | 'gale' | 'membrane' | 'phoenix';
type OniTailKind = 'plume' | 'flame' | 'swallow' | 'fan' | 'twinribbon' | 'spear' | 'chevron' | 'triple';
type OniMoteKind = 'none' | 'ember' | 'dew' | 'spark';

interface OniStyleSpec {
  id: OniStyleId;
  shade: string;
  core: string;
  belly: string;
  hornFar: string;
  hornNear: string;
  hornTip: string;
  accent: string;
  eyeCore: string;
  smokeOuter: string;
  smokeInner: string;
  washRgb: string;
  accentRgb: string;
  horns: OniHornKind;
  crest: OniCrestKind;
  ruff: OniRuffKind;
  wing: OniWingKind;
  tail: OniTailKind;
  halo: boolean;
  motes: OniMoteKind;
}

const ONI_STYLES: Readonly<Record<OniStyleId, OniStyleSpec>> = Object.freeze({
  indigo: Object.freeze({
    id: 'indigo',
    shade: '#1a1230',
    core: '#3b2b66',
    belly: '#6b5a9e',
    hornFar: '#c89b44',
    hornNear: '#e9c46a',
    hornTip: '#fff2be',
    accent: '#ffc45a',
    eyeCore: '#fff2be',
    smokeOuter: '#2c204a',
    smokeInner: '#554380',
    washRgb: '44, 32, 74',
    accentRgb: '255, 196, 90',
    horns: 'antler',
    crest: 'classic',
    ruff: 'mane',
    wing: 'none',
    tail: 'plume',
    halo: false,
    motes: 'none',
  }),
  crimson: Object.freeze({
    id: 'crimson',
    shade: '#260912',
    core: '#781c2e',
    belly: '#c44d47',
    hornFar: '#c89b44',
    hornNear: '#e9c46a',
    hornTip: '#ff6f3d',
    accent: '#ff5a49',
    eyeCore: '#ffe29e',
    smokeOuter: '#3b111c',
    smokeInner: '#702432',
    washRgb: '120, 28, 46',
    accentRgb: '255, 90, 73',
    horns: 'bull',
    crest: 'flame',
    ruff: 'flame',
    wing: 'none',
    tail: 'flame',
    halo: false,
    motes: 'ember',
  }),
  teal: Object.freeze({
    id: 'teal',
    shade: '#0b1f26',
    core: '#164e58',
    belly: '#4d9496',
    hornFar: '#c89b44',
    hornNear: '#e9c46a',
    hornTip: '#fff2be',
    accent: '#ff8a3d',
    eyeCore: '#fff2be',
    smokeOuter: '#0e2c33',
    smokeInner: '#2c6a70',
    washRgb: '22, 78, 88',
    accentRgb: '255, 138, 61',
    horns: 'blade',
    crest: 'fin',
    ruff: 'cheekfin',
    wing: 'gale',
    tail: 'swallow',
    halo: false,
    motes: 'none',
  }),
  emerald: Object.freeze({
    id: 'emerald',
    shade: '#091f18',
    core: '#144f3a',
    belly: '#4c9a78',
    hornFar: '#9bb078',
    hornNear: '#c9d89c',
    hornTip: '#7affb2',
    accent: '#7affb2',
    eyeCore: '#fff6c8',
    smokeOuter: '#0c2c21',
    smokeInner: '#286d54',
    washRgb: '20, 79, 58',
    accentRgb: '122, 255, 178',
    horns: 'stag',
    crest: 'leaf',
    ruff: 'fern',
    wing: 'none',
    tail: 'fan',
    halo: false,
    motes: 'dew',
  }),
  plum: Object.freeze({
    id: 'plum',
    shade: '#1f0e29',
    core: '#512363',
    belly: '#965ba8',
    hornFar: '#c69fc2',
    hornNear: '#e8c9e0',
    hornTip: '#f29bff',
    accent: '#f29bff',
    eyeCore: '#fff0fb',
    smokeOuter: '#2b1338',
    smokeInner: '#6e3682',
    washRgb: '81, 35, 99',
    accentRgb: '242, 155, 255',
    horns: 'crescent',
    crest: 'cloud',
    ruff: 'cloud',
    wing: 'none',
    tail: 'twinribbon',
    halo: true,
    motes: 'none',
  }),
  bronze: Object.freeze({
    id: 'bronze',
    shade: '#21120a',
    core: '#663419',
    belly: '#b86c39',
    hornFar: '#c99848',
    hornNear: '#f0c97a',
    hornTip: '#ffd26e',
    accent: '#ffb347',
    eyeCore: '#fff5cc',
    smokeOuter: '#2e180c',
    smokeInner: '#7d4423',
    washRgb: '102, 52, 25',
    accentRgb: '255, 179, 71',
    horns: 'tiara',
    crest: 'diamond',
    ruff: 'sunray',
    wing: 'membrane',
    tail: 'spear',
    halo: false,
    motes: 'none',
  }),
  cobalt: Object.freeze({
    id: 'cobalt',
    shade: '#09142b',
    core: '#18356b',
    belly: '#4d7dc4',
    hornFar: '#8ab3e8',
    hornNear: '#c2dcff',
    hornTip: '#70d4ff',
    accent: '#70d4ff',
    eyeCore: '#eef9ff',
    smokeOuter: '#0d1c3d',
    smokeInner: '#2b5091',
    washRgb: '24, 53, 107',
    accentRgb: '112, 212, 255',
    horns: 'lightning',
    crest: 'crystal',
    ruff: 'cheekfin',
    wing: 'gale',
    tail: 'chevron',
    halo: false,
    motes: 'spark',
  }),
  rose: Object.freeze({
    id: 'rose',
    shade: '#18131a',
    core: '#3d2838',
    belly: '#8c4d64',
    hornFar: '#c894a8',
    hornNear: '#f2b8c6',
    hornTip: '#ff789c',
    accent: '#ff789c',
    eyeCore: '#fff0f4',
    smokeOuter: '#241a24',
    smokeInner: '#63354a',
    washRgb: '61, 40, 56',
    accentRgb: '255, 120, 156',
    horns: 'fox',
    crest: 'leaf',
    ruff: 'petal',
    wing: 'phoenix',
    tail: 'triple',
    halo: false,
    motes: 'none',
  }),
});

function resolveOniStyle(cloud: StormCloud): OniStyleSpec {
  if (cloud.style && ONI_STYLES[cloud.style]) {
    return ONI_STYLES[cloud.style];
  }
  if (cloud.kind === 'thunder') return ONI_STYLES.crimson;
  if (cloud.kind === 'gale') return ONI_STYLES.teal;
  return ONI_STYLES.indigo;
}

interface PooledTrailParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  col: string;
  kind: FlightTrailId;
}

const SPARK_POOL_SIZE = 180;
const RING_POOL_SIZE = 24;
const TEXT_POOL_SIZE = 24;
const RIPPLE_POOL_SIZE = 6;
const TRAIL_POOL_SIZE = 68;

function wrap(v: number, m: number): number {
  return ((v % m) + m) % m;
}

const rgbParseCache = new Map<string, [number, number, number]>();

function parseRgb(color: string): [number, number, number] {
  const cached = rgbParseCache.get(color);
  if (cached) return cached;
  let result: [number, number, number] = [40, 28, 60];
  const m = color.match(/\d+/g);
  if (m && m.length >= 3) {
    result = [Number(m[0]), Number(m[1]), Number(m[2])];
  } else {
    const hex = color.replace('#', '');
    if (hex.length === 6) {
      result = [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ];
    }
  }
  if (rgbParseCache.size > 512) rgbParseCache.clear();
  rgbParseCache.set(color, result);
  return result;
}

const ONI_STAG_BUDS: readonly [number, number][] = [
  [21, -26],
  [13, -31],
  [6, -34],
  [-10, -28],
];

const ONI_FOX_EARS: readonly [number, number, number][] = [
  [4, 18, -28],
  [-2, 7, -33],
];

function blendRgb(base: string, target: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const [r1, g1, b1] = parseRgb(base);
  const [r2, g2, b2] = parseRgb(target);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}

function rgbaFromRgbStr(color: string, alpha: number): string {
  const [r, g, b] = parseRgb(color);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

const FAR_TERRAIN_BLEND_SPAN = 420; // Wide spatial blend for serene, gradual horizon transitions
const MID_TERRAIN_BLEND_SPAN = 460;
const SPIRE_STEP = 86;
const FJORD_STEP = 112;
const ANDES_STEP = 96;
const HIMALAYA_STEP = 94;
const ALPINE_STEP = 98;
const CRYSTAL_STEP = 110;

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Deterministic anti-repeat gate so grand hero landmarks never crowd back-to-back or form a rigid conveyor belt. */
function shouldPlaceHero(i: number, salt: number, seed: number, threshold: number, cooldown = 2): boolean {
  if (seededRand(i, salt, seed) <= threshold) return false;
  for (let prev = 1; prev <= cooldown; prev++) {
    if (seededRand(i - prev, salt, seed) > threshold) return false;
  }
  return true;
}

/** Deterministic slot-based organic X jitter so silhouettes break free from grid symmetry. */
function slotJitterX(i: number, salt: number, seed: number, maxAmp = 18): number {
  return (seededRand(i, salt, seed) - 0.5) * 2 * maxAmp;
}

/** Deterministic scale multiplier so consecutive landmarks/trees vary naturally in height. */
function slotScale(i: number, salt: number, seed: number, min = 0.82, max = 1.18): number {
  return min + seededRand(i, salt, seed) * (max - min);
}

function sampleTerrainY(worldX: number, style: TerrainStyle, seed: number): number {
  if (style === 'himalaya') {
    // Sweeping jagged Himalayan ridge line with soaring asymmetric snow peaks
    const f = worldX / HIMALAYA_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const skew = 0.42 + seededRand(i, 13, seed) * 0.16;
    const dist = u < skew ? (skew - u) / skew : (u - skew) / (1 - skew);
    const peak = Math.pow(Math.max(0, 1 - dist), 0.88);
    const shoulder = Math.sin(u * Math.PI * 3 + i) * 7 * (1 - peak);
    const h = 96 + seededRand(i, 1, seed) * 126;
    const ridgeBase = 514 - (0.5 + 0.5 * Math.sin(worldX * 0.008 + seed * 0.21)) * 16;
    return ridgeBase - peak * h + shoulder;
  }
  if (style === 'bosphorus') {
    // Gentle rolling strait shores arching calmly above the Bosphorus channel
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0072 + seed * 0.17)) * 42;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.018 + seed * 0.29)) * 16;
    return 534 - w1 - w2;
  }
  if (style === 'lagoon') {
    // Very low distant Venetian barrier islands hugging a calm mirrored lagoon
    const step = 200;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasBank = seededRand(i, 29, seed) > 0.34;
    const mound = hasBank ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.42), 1.6) : 0;
    const h = 14 + seededRand(i, 1, seed) * 20;
    return 552 - mound * h;
  }
  if (style === 'kasbah_hills') {
    // Dry terraced Atlas foothills and broad desert ridges
    const step = 148;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let ridge = 0;
    if (u >= 0.26 && u <= 0.74) ridge = 1;
    else if (u > 0.08 && u < 0.26) ridge = smooth01((u - 0.08) / 0.18);
    else if (u > 0.74 && u < 0.92) ridge = smooth01((0.92 - u) / 0.18);
    const h = 34 + seededRand(i, 1, seed) * 58;
    const base = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.01 + seed * 0.19)) * 12;
    return base - ridge * h;
  }
  if (style === 'salt_flats') {
    // Vast glass-flat horizon with rare whisper-low distant volcanic domes
    const step = 280;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasPeak = seededRand(i, 41, seed) > 0.62;
    const dome = hasPeak ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.3), 1.8) : 0;
    const h = 14 + seededRand(i, 1, seed) * 24;
    return 558 - dome * h;
  }
  if (style === 'redwoods') {
    // Soft undulating coastal ridge behind giant vertical redwood trunks
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.14)) * 38;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.024 + seed * 0.31)) * 18;
    const w3 = (0.5 + 0.5 * Math.sin(worldX * 0.052 - seed * 0.2)) * 8;
    return 526 - w1 - w2 - w3;
  }
  if (style === 'basalt_coast') {
    // Stepped angular headland cliffs and stark vertical sea stacks
    const step = 126;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasStack = seededRand(i, 43, seed) > 0.28;
    let stack = 0;
    if (hasStack) {
      if (u >= 0.28 && u <= 0.72) stack = 1;
      else if (u > 0.19 && u < 0.28) stack = smooth01((u - 0.19) / 0.09);
      else if (u > 0.72 && u < 0.81) stack = smooth01((0.81 - u) / 0.09);
    }
    const notch = seededRand(i, 47, seed) > 0.5 ? 0.78 : 1;
    const h = 58 + seededRand(i, 1, seed) * 86;
    return 548 - stack * notch * h;
  }
  if (style === 'taiga') {
    // Calm rolling subarctic hills fading into wide tundra horizons
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0068 + seed * 0.23)) * 34;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.017 - seed * 0.19)) * 14;
    return 534 - w1 - w2;
  }
  if (style === 'alpine_ridges') {
    // Crisp pyramidal Matterhorn-like alpine horns with deep glacial saddles
    const f = worldX / ALPINE_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const skew = 0.42 + seededRand(i, 13, seed) * 0.16;
    const dist = u < skew ? (skew - u) / skew : (u - skew) / (1 - skew);
    const horn = Math.pow(Math.max(0, 1 - dist), 0.78);
    const h = 88 + seededRand(i, 1, seed) * 116;
    const ridgeBase = 524 - (0.5 + 0.5 * Math.cos(worldX * 0.0075 + seed * 0.17)) * 14;
    return ridgeBase - horn * h;
  }
  if (style === 'oasis_dunes') {
    // Broad sweeping crescent barchan dunes with sculpted windward curves
    const w1 = Math.sin(worldX * 0.0062 + seed * 0.31) * 32;
    const w2 = Math.cos(worldX * 0.014 - seed * 0.22) * 16;
    const crest = Math.abs(Math.sin(worldX * 0.009 + seed * 0.14)) * 18;
    return 528 - crest - Math.max(0, w1) * 0.85 - w2 * 0.35;
  }
  if (style === 'highland_glens') {
    // Broad glaciated U-valley Scottish glens with gentle sweeping heather ridges
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0058 + seed * 0.19)) * 52;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.016 + seed * 0.41)) * 18;
    const crag = Math.sin(worldX * 0.044 - seed * 0.15) * 4;
    return 534 - w1 - w2 + crag;
  }
  if (style === 'biolum_coast') {
    // Calm crescent sea-coves bordered by smooth dark volcanic headlands
    const step = 176;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasHeadland = seededRand(i, 59, seed) > 0.34;
    const mound = hasHeadland ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.44), 1.35) : 0;
    const h = 26 + seededRand(i, 1, seed) * 48;
    const sea = 550 + Math.sin(worldX * 0.012 + seed * 0.12) * 3.5;
    return sea - mound * h;
  }
  if (style === 'crystal_plains') {
    // Glassy polar plateau pierced by crisp faceted crystal shards
    const f = worldX / CRYSTAL_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const hasShard = seededRand(i, 63, seed) > 0.3;
    const tri = hasShard ? Math.max(0, 1 - Math.abs(u - 0.5) / 0.36) : 0;
    const facet = Math.pow(tri, 0.82);
    const h = 54 + seededRand(i, 1, seed) * 106;
    const plain = 542 - (0.5 + 0.5 * Math.sin(worldX * 0.0065 + seed * 0.25)) * 10;
    return plain - facet * h;
  }
  if (style === 'islands') {
    // Low calm ocean broken by irregularly spaced distant volcanic island humps
    const step = 190;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasIsland = seededRand(i, 31, seed) > 0.38;
    const dome = hasIsland ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.36), 1.45) : 0;
    const h = 24 + seededRand(i, 1, seed) * 62;
    const sea = 550 + Math.sin(worldX * 0.014 + seed * 0.1) * 4;
    return sea - dome * h;
  }
  if (style === 'desert_mesa') {
    // Wide flat desert plain with rare stark flat-topped mesas
    const step = 210;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasMesa = seededRand(i, 37, seed) > 0.58;
    let mesa = 0;
    if (hasMesa) {
      if (u >= 0.28 && u <= 0.72) mesa = 1;
      else if (u > 0.14 && u < 0.28) mesa = smooth01((u - 0.14) / 0.14);
      else if (u > 0.72 && u < 0.86) mesa = smooth01((0.86 - u) / 0.14);
    }
    const base = 532 + Math.sin(worldX * 0.008 + seed * 0.15) * 6;
    const h = 38 + seededRand(i, 1, seed) * 56;
    return base - mesa * h;
  }
  if (style === 'farmland') {
    // Gentle wide agricultural patchwork swells
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0055 + seed * 0.12)) * 32;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.014 + seed * 0.33)) * 12;
    return 540 - w1 - w2;
  }
  if (style === 'battlefield') {
    // Low scarred earth ridges and gentle sunken barrows
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.21)) * 28;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.025 + seed * 0.43)) * 12;
    const scar = Math.sin(worldX * 0.048 - seed * 0.3) * 4;
    return 534 - w1 - w2 + scar;
  }
  if (style === 'meadow') {
    // Broad peaceful pastoral slopes (windmill meadows & autumn valley)
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0065 + seed * 0.14)) * 44;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.015 + seed * 0.36)) * 16;
    return 534 - w1 - w2;
  }
  if (style === 'caldera') {
    // Jagged dark volcanic crater rim with flat sunken lava basin stretches
    const step = 184;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const rim = Math.max(0, 1 - Math.abs(u - 0.5) / 0.46);
    const jagged = 0.85 + 0.15 * Math.sin(worldX * 0.08 + i * 3.1);
    const profile = Math.pow(Math.min(rim, 0.82) / 0.82, 1.15);
    const h = 58 + seededRand(i, 1, seed) * 94;
    const base = 538 - (0.5 + 0.5 * Math.cos(worldX * 0.01 + seed * 0.18)) * 10;
    return base - profile * jagged * h;
  }
  if (style === 'swamp') {
    // Very low misty bayou bank with soft cypress tree-line swells
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.012 + seed * 0.27)) * 18;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.034 + seed * 0.61)) * 9;
    return 546 - w1 - w2;
  }
  if (style === 'marsh') {
    // Wide open flooded wetlands framed by soft distant ridges
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0075 + seed * 0.19)) * 30;
    const w2 = Math.sin(worldX * 0.022 - seed * 0.11) * 7;
    return 544 - w1 + w2;
  }
  if (style === 'canyon') {
    // Dramatic flat-topped red-rock sandstone canyon walls & wide mesas (Petra & Red Canyon)
    const step = 156;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let butte = 0;
    if (u >= 0.2 && u <= 0.8) butte = 1;
    else if (u > 0.08 && u < 0.2) butte = smooth01((u - 0.08) / 0.12);
    else if (u > 0.8 && u < 0.92) butte = smooth01((0.92 - u) / 0.12);
    const shelf = 0.72 + (seededRand(i, 19, seed) > 0.45 ? 0.28 : 0);
    const base = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.12)) * 12;
    const h = 58 + seededRand(i, 1, seed) * 68;
    return base - butte * shelf * h;
  }
  if (style === 'glacier') {
    // Jagged angular Arctic icebergs & crystal glacial walls
    const step = 104;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.44);
    const ridge = Math.pow(tri, 0.78);
    const h = 48 + seededRand(i, 1, seed) * 102;
    const sea = 548 - (0.5 + 0.5 * Math.cos(worldX * 0.015 + seed * 0.2)) * 6;
    return sea - ridge * h;
  }
  if (style === 'palace_hills') {
    // Soft serene North Indian river valley hills
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.008 + seed * 0.15)) * 46;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.02 + seed * 0.3)) * 18;
    return 534 - w1 - w2;
  }
  if (style === 'desert_steppe') {
    // Wide Mesopotamian stepped plateau & sweeping low horizon
    const w1 = Math.sin(worldX * 0.007 + seed * 0.1) * 24;
    const w2 = Math.cos(worldX * 0.016 - seed * 0.25) * 11;
    return 516 - Math.abs(w1 * 0.5) - w2 * 0.5;
  }
  if (style === 'roman_hills') {
    // Graceful rolling Seven Hills of Rome
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.012 + seed * 0.2)) * 52;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.026 + seed * 0.5)) * 14;
    return 532 - w1 - w2;
  }
  if (style === 'ocean') {
    // Low, serene rolling open-ocean swell horizon so jumping dolphins shine in clear sky
    return (
      550 +
      Math.sin(worldX * 0.014 + seed * 0.1) * 5 +
      Math.sin(worldX * 0.031 - seed * 0.05) * 2.5
    );
  }
  if (style === 'dunes') {
    // Sweeping sinuous Egyptian desert sand dunes with varied dune ridge amplitudes
    const w1 = Math.sin(worldX * 0.0072 + seed * 0.2) * 26;
    const w2 = Math.sin(worldX * 0.017 + seed * 0.7) * 14;
    const w3 = Math.cos(worldX * 0.0038 - seed * 0.1) * 16;
    return 526 - Math.abs(w1 * 0.45 + w2 * 0.25) - w1 * 0.35 + w3 * 0.35;
  }
  if (style === 'savanna') {
    // Broad African flat-topped mesas & wide open savanna plains
    const step = 180;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasMesa = seededRand(i, 7, seed) > 0.32;
    let mesa = 0;
    if (hasMesa) {
      if (u >= 0.24 && u <= 0.76) mesa = 1;
      else if (u > 0.1 && u < 0.24) mesa = smooth01((u - 0.1) / 0.14);
      else if (u > 0.76 && u < 0.9) mesa = smooth01((0.9 - u) / 0.14);
    }
    const plainBase = 528 - (0.5 + 0.5 * Math.sin(worldX * 0.007 + seed * 0.1)) * 10;
    const mesaH = 38 + seededRand(i, 1, seed) * 48;
    return plainBase - mesa * mesaH;
  }
  if (style === 'volcano') {
    // Lush Mesoamerican lowland with occasional grand misty volcano cone
    const step = 220;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const dist = Math.abs(u - 0.5);
    const cone = Math.max(0, 1 - dist / 0.44);
    const craterFlat = Math.min(cone, 0.91) / 0.91;
    const profile = Math.pow(craterFlat, 1.35);
    const isTall = seededRand(i, 11, seed) > 0.3;
    const peakH = isTall ? 105 + seededRand(i, 1, seed) * 62 : 42 + seededRand(i, 1, seed) * 32;
    const canopyBase = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.018 + seed * 0.15)) * 14;
    return canopyBase - profile * peakH;
  }
  if (style === 'aegean') {
    // Graceful Mediterranean rocky coastal headlands sloping into calm bays
    const step = 136;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const mound = Math.pow(0.5 - 0.5 * Math.cos(u * Math.PI * 2), 0.95);
    const peakH = 44 + seededRand(i, 1, seed) * 76;
    const bayBase = 536 - (0.5 + 0.5 * Math.cos(worldX * 0.012 + seed * 0.2)) * 10;
    return bayBase - mound * peakH;
  }
  if (style === 'jungle') {
    // Dense undulating Angkor tropical canopy hills
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.18)) * 42;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.032 + seed * 0.42)) * 16;
    const w3 = (0.5 + 0.5 * Math.cos(worldX * 0.058 + seed * 0.9)) * 7;
    return 534 - w1 - w2 - w3;
  }
  if (style === 'fjord') {
    // Dramatic steep-walled Nordic fjord peaks & deep glacial valleys
    const f = worldX / FJORD_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.46);
    const ridge = Math.pow(tri, 0.92);
    const peakH = 78 + seededRand(i, 1, seed) * 124;
    const seaBase = 538 - (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.11)) * 12;
    return seaBase - ridge * peakH;
  }
  if (style === 'andes') {
    // Soaring angular Andean peaks (Machu Picchu backdrop)
    const f = worldX / ANDES_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.48);
    const peak = Math.pow(tri, 1.05);
    const peakH = 92 + seededRand(i, 1, seed) * 128;
    const ridgeBase = 516 - (0.5 + 0.5 * Math.cos(worldX * 0.012 + seed * 0.23)) * 18;
    return ridgeBase - peak * peakH;
  }
  if (style === 'karst') {
    const step = 74;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const dome = Math.pow(0.5 - 0.5 * Math.cos(u * Math.PI * 2), 1.3);
    const peakH = 68 + seededRand(i, 1, seed) * 136;
    const base = 520 - (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.13)) * 16;
    return base - dome * peakH;
  }
  if (style === 'spires') {
    const f = worldX / SPIRE_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.42);
    const spire = Math.pow(tri, 1.15);
    const peakH = 85 + seededRand(i, 1, seed) * 148;
    const valleyBase = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.014)) * 20;
    return valleyBase - spire * peakH;
  }
  if (style === 'terraced') {
    const step = 92;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let terrace = 0;
    if (u >= 0.32 && u <= 0.68) {
      terrace = 1;
    } else if (u > 0.12 && u < 0.32) {
      terrace = smooth01((u - 0.12) / 0.2);
    } else if (u > 0.68 && u < 0.88) {
      terrace = smooth01((0.88 - u) / 0.2);
    }
    const base = 528 - (0.5 + 0.5 * Math.cos(worldX * 0.009 + seed * 0.17)) * 12;
    const peakH = 54 + seededRand(i, 1, seed) * 94;
    return base - terrace * peakH;
  }
  // Rolling silk hills harmonized with adjacent valley/plain baselines
  const step = 108;
  const f = worldX / step;
  const i = Math.floor(f);
  const u = f - i;
  const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
  const y0 = 524 - seededRand(i, 1, seed) * 84;
  const y1 = 524 - seededRand(i + 1, 1, seed) * 84;
  return y0 * (1 - ease) + y1 * ease;
}

/**
 * Time-invariant world-space height query for the single far-horizon silhouette layer.
 * Realm transitions are strictly anchored in world X so visible peaks never morph or bob.
 */
function sampleFarMountainY(worldX: number, seed: number): number {
  const safeX = Math.max(0, worldX);
  const stage = Math.floor(safeX / FAR_MOUNTAIN_STAGE_SPAN);
  const localX = safeX - stage * FAR_MOUNTAIN_STAGE_SPAN;
  const styleA = getTerrainForStage(stage, seed);
  const yA = sampleTerrainY(safeX, styleA, seed);
  const blendStart = FAR_MOUNTAIN_STAGE_SPAN - FAR_TERRAIN_BLEND_SPAN;
  if (localX <= blendStart) {
    return yA;
  }
  const styleB = getTerrainForStage(stage + 1, seed);
  if (styleB === styleA) {
    return yA;
  }
  const t = smooth01((localX - blendStart) / FAR_TERRAIN_BLEND_SPAN);
  const yB = sampleTerrainY(safeX, styleB, seed);
  return yA * (1 - t) + yB * t;
}

/** Returns exact cell step & apex offset ratio for sharp-peaked terrains so tips never wobble. */
function getSharpPeakInfo(worldX: number, seed: number): { step: number; skewed: boolean } | null {
  const stage = Math.max(0, Math.floor(Math.max(0, worldX) / FAR_MOUNTAIN_STAGE_SPAN));
  const localX = Math.max(0, worldX) - stage * FAR_MOUNTAIN_STAGE_SPAN;
  const blendStart = FAR_MOUNTAIN_STAGE_SPAN - FAR_TERRAIN_BLEND_SPAN;
  const a = getTerrainForStage(stage, seed);
  const b = localX > blendStart ? getTerrainForStage(stage + 1, seed) : a;
  if (a === 'himalaya' || b === 'himalaya') return { step: HIMALAYA_STEP, skewed: true };
  if (a === 'alpine_ridges' || b === 'alpine_ridges') return { step: ALPINE_STEP, skewed: true };
  if (a === 'crystal_plains' || b === 'crystal_plains') return { step: CRYSTAL_STEP, skewed: false };
  if (a === 'spires' || b === 'spires') return { step: SPIRE_STEP, skewed: false };
  if (a === 'fjord' || b === 'fjord') return { step: FJORD_STEP, skewed: false };
  if (a === 'andes' || b === 'andes') return { step: ANDES_STEP, skewed: false };
  return null;
}

/** Midground ridge profile sitting cleanly between distant mountain peaks and near shoreline (y ~ 518..566). */
function sampleMidgroundTerrainY(worldX: number, style: TerrainStyle, seed: number): number {
  const safeX = Math.max(0, worldX);
  if (style === 'ocean' || style === 'lagoon' || style === 'biolum_coast') {
    const f = safeX / 240;
    const i = Math.floor(f);
    const u = f - i;
    const hasSpit = seededRand(i, 71, seed) > 0.56;
    const bank = hasSpit ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.42), 1.45) : 0;
    const h = 10 + seededRand(i, 73, seed) * 18;
    return 563 - bank * h;
  }
  if (style === 'salt_flats') {
    return 565 - Math.sin(safeX * 0.005 + seed * 0.1) * 1.5;
  }
  if (style === 'dunes' || style === 'oasis_dunes' || style === 'desert_steppe' || style === 'desert_mesa') {
    const f = safeX / 150;
    const i = Math.floor(f);
    const u = f - i;
    const crest = Math.sin(u * Math.PI);
    const h = 14 + seededRand(i, 77, seed) * 26;
    return 558 - crest * h - Math.sin(safeX * 0.013 + seed * 0.4) * 5;
  }
  if (style === 'glacier' || style === 'crystal_plains') {
    const f = safeX / 128;
    const i = Math.floor(f);
    const u = f - i;
    const hasIce = seededRand(i, 83, seed) > 0.28;
    const tri = hasIce ? Math.max(0, 1 - Math.abs(u - 0.5) / 0.4) : 0;
    return 562 - Math.pow(tri, 0.9) * (18 + seededRand(i, 85, seed) * 32);
  }
  // Rolling foothill & treeline silhouettes for valleys, temples, hills & forests
  const f = safeX / 118;
  const i = Math.floor(f);
  const u = f - i;
  const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
  const h0 = 14 + seededRand(i, 87, seed) * 30;
  const h1 = 14 + seededRand(i + 1, 87, seed) * 30;
  const ripple = Math.sin(safeX * 0.036 + seed * 0.5) * 4;
  return 558 - (h0 * (1 - ease) + h1 * ease) + ripple;
}

function sampleMidgroundWorldY(worldX: number, seed: number): number {
  const safeX = Math.max(0, worldX);
  const stage = Math.floor(safeX / MID_MOUNTAIN_STAGE_SPAN);
  const localX = safeX - stage * MID_MOUNTAIN_STAGE_SPAN;
  const styleA = getTerrainForStage(stage, seed);
  const yA = sampleMidgroundTerrainY(safeX, styleA, seed);
  const blendStart = MID_MOUNTAIN_STAGE_SPAN - MID_TERRAIN_BLEND_SPAN;
  if (localX <= blendStart) return yA;
  const styleB = getTerrainForStage(stage + 1, seed);
  if (styleB === styleA) return yA;
  const t = smooth01((localX - blendStart) / MID_TERRAIN_BLEND_SPAN);
  const yB = sampleMidgroundTerrainY(safeX, styleB, seed);
  return yA * (1 - t) + yB * t;
}

export class DragonRenderer {
  private sparks: PooledSpark[];
  private sparkCursor = 0;
  private rings: PooledRing[];
  private ringCursor = 0;
  private texts: PooledText[];
  private textCursor = 0;
  private ripples: TouchRipple[];
  private rippleCursor = 0;
  private trailParticles: PooledTrailParticle[];
  private trailCursor = 0;
  private trailEmitTick = 0;
  private galeWarnings: GaleWarning[] = [];
  private blinkTimer = 140;
  private blinkFrame = 0;
  private visualDragonScale = 1;
  private glowCache = new Map<string, HTMLCanvasElement>();
  private skyGrad: CanvasGradient | null = null;
  private skyGradKey = '';
  private cirrusGrad: CanvasGradient | null = null;
  private cirrusGradKey = '';
  private mountainGrad: CanvasGradient | null = null;
  private mountainGradKey = '';
  private midMountainGrad: CanvasGradient | null = null;
  private midMountainGradKey = '';
  private mistGrad: CanvasGradient | null = null;
  private mistGradKey = '';
  private horizonMistGrad: CanvasGradient | null = null;
  private horizonMistGradKey = '';
  private waterDepthGrad: CanvasGradient | null = null;
  private fgMistGrad: CanvasGradient | null = null;
  private fgMistGradKey = '';
  private sceneHighlightCol = '#ffe5b8';
  private waterBandShadeGrad: CanvasGradient | null = null;
  private biolumGrad: CanvasGradient | null = null;
  private mirrorGrad: CanvasGradient | null = null;
  private mirrorGradKey = '';
  private galeGradCache = new Map<string, CanvasGradient>();
  private enemyGradCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();
  private vigGrad: CanvasGradient | null = null;
  private vigGradWidth = -1;
  private extGrad: CanvasGradient | null = null;
  private extGradKey = '';
  private cachedStarSeed = Number.NaN;
  private cachedStars: { xNorm: number; y: number; r: number; phase: number }[] = [];
  private cachedWeatherSeed = Number.NaN;
  private cachedWeather: { xNorm: number; yNorm: number }[] = [];

  constructor() {
    this.sparks = Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      size: 2,
      life: 0,
      maxLife: 40,
      col: '#fff',
      gravity: 0,
    }));

    this.rings = Array.from({ length: RING_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 8,
      maxRadius: 60,
      life: 0,
      maxLife: 28,
      col: '#fff',
      lineWidth: 2,
    }));

    this.texts = Array.from({ length: TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      dy: -0.9,
      text: '',
      col: '#fff',
      life: 0,
      maxLife: 45,
      size: 16,
    }));

    this.ripples = Array.from({ length: RIPPLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 26,
    }));

    this.trailParticles = Array.from({ length: TRAIL_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      rot: 0,
      vRot: 0,
      life: 0,
      maxLife: 40,
      col: '#fff',
      kind: 'none',
    }));
  }

  private getGlowSprite(color: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const existing = this.glowCache.get(color);
    if (existing) return existing;

    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return null;

    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.globalAlpha = 1;
    gctx.fillRect(0, 0, size, size);

    // Smooth falloff mask for crisp soft halo
    const soft = gctx.createRadialGradient(half, half, 2, half, half, half);
    soft.addColorStop(0, 'rgba(255,255,255,1)');
    soft.addColorStop(0.38, 'rgba(255,255,255,0.46)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.globalCompositeOperation = 'destination-in';
    gctx.fillStyle = soft;
    gctx.fillRect(0, 0, size, size);

    this.glowCache.set(color, c);
    return c;
  }

  private drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.65): void {
    const sprite = this.getGlowSprite(color);
    if (!sprite) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prevAlpha;
  }

  public clearEffects(): void {
    for (const s of this.sparks) s.active = false;
    for (const r of this.rings) r.active = false;
    for (const t of this.texts) t.active = false;
    for (const rp of this.ripples) rp.active = false;
    for (const tp of this.trailParticles) tp.active = false;
    this.galeWarnings = [];
  }

  public dispose(): void {
    this.clearEffects();
    this.glowCache.clear();
    this.skyGrad = null;
    this.skyGradKey = '';
    this.cirrusGrad = null;
    this.cirrusGradKey = '';
    this.mountainGrad = null;
    this.mountainGradKey = '';
    this.midMountainGrad = null;
    this.midMountainGradKey = '';
    this.mistGrad = null;
    this.mistGradKey = '';
    this.horizonMistGrad = null;
    this.horizonMistGradKey = '';
    this.waterDepthGrad = null;
    this.fgMistGrad = null;
    this.fgMistGradKey = '';
    this.waterBandShadeGrad = null;
    this.biolumGrad = null;
    this.mirrorGrad = null;
    this.mirrorGradKey = '';
    this.galeGradCache.clear();
    this.enemyGradCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();
    this.vigGrad = null;
    this.vigGradWidth = -1;
    this.extGrad = null;
    this.extGradKey = '';
  }

  private getCachedLinearGrad(
    ctx: CanvasRenderingContext2D,
    key: string,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: readonly (readonly [number, string])[]
  ): CanvasGradient {
    let map = this.enemyGradCache.get(ctx);
    if (!map) {
      map = new Map<string, CanvasGradient>();
      this.enemyGradCache.set(ctx, map);
    }
    const existing = map.get(key);
    if (existing) return existing;
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    map.set(key, grad);
    return grad;
  }

  public spawnBurst(x: number, y: number, col: string, count: number, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const s = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.6;
      const mag = (0.35 + Math.random() * 0.85) * speed;
      s.active = true;
      s.x = x;
      s.y = y;
      s.dx = Math.cos(angle) * mag;
      s.dy = Math.sin(angle) * mag;
      s.size = 1.8 + Math.random() * 2.4;
      s.maxLife = 26 + Math.random() * 24;
      s.life = s.maxLife;
      s.col = col;
      s.gravity = 0.028;
    }
  }

  public spawnRing(x: number, y: number, col: string, maxRadius = 68, lineWidth = 2.6): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % RING_POOL_SIZE;
    r.active = true;
    r.x = x;
    r.y = y;
    r.radius = 8;
    r.maxRadius = maxRadius;
    r.maxLife = 30;
    r.life = r.maxLife;
    r.col = col;
    r.lineWidth = lineWidth;
  }

  public spawnFloatingText(x: number, y: number, text: string, col: string, size = 16): void {
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    t.active = true;
    t.x = x;
    t.y = y;
    t.dy = -1.05;
    t.text = text;
    t.col = col;
    t.maxLife = 50;
    t.life = t.maxLife;
    t.size = size;
  }

  public spawnTouchRipple(x: number, y: number): void {
    const rp = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    rp.active = true;
    rp.x = x;
    rp.y = y;
    rp.maxLife = 24;
    rp.life = rp.maxLife;
  }

  public spawnGaleWarning(y: number, style?: OniStyleId): void {
    this.galeWarnings.push({ y, life: 42, maxLife: 42, style });
  }

  public tickEffects(dtScale: number): void {
    for (const s of this.sparks) {
      if (!s.active) continue;
      s.x += s.dx * dtScale;
      s.y += s.dy * dtScale;
      s.dy += s.gravity * dtScale;
      s.dx *= 0.985;
      s.life -= dtScale;
      if (s.life <= 0) s.active = false;
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      const progress = 1 - r.life / r.maxLife;
      r.radius = 8 + (r.maxRadius - 8) * (1 - (1 - progress) * (1 - progress));
      r.life -= dtScale;
      if (r.life <= 0) r.active = false;
    }

    for (const t of this.texts) {
      if (!t.active) continue;
      t.y += t.dy * dtScale;
      t.dy *= 0.96;
      t.life -= dtScale;
      if (t.life <= 0) t.active = false;
    }

    for (const rp of this.ripples) {
      if (!rp.active) continue;
      rp.life -= dtScale;
      if (rp.life <= 0) rp.active = false;
    }

    for (const tp of this.trailParticles) {
      if (!tp.active) continue;
      tp.x += tp.vx * dtScale;
      tp.y += tp.vy * dtScale;
      tp.rot += tp.vRot * dtScale;
      if (tp.kind === 'sakura_petals') {
        tp.y += Math.sin(tp.life * 0.14 + tp.rot) * 0.25 * dtScale;
      } else if (tp.kind === 'firefly_sparks') {
        tp.vy -= 0.015 * dtScale;
      } else if (tp.kind === 'jade_mist') {
        tp.size += 0.08 * dtScale;
      }
      tp.life -= dtScale;
      if (tp.life <= 0) tp.active = false;
    }

    for (let i = this.galeWarnings.length - 1; i >= 0; i--) {
      this.galeWarnings[i].life -= dtScale;
      if (this.galeWarnings[i].life <= 0) {
        this.galeWarnings.splice(i, 1);
      }
    }

    if (--this.blinkTimer <= 0) {
      this.blinkFrame = 8;
      this.blinkTimer = 150 + Math.random() * 140;
    } else if (this.blinkFrame > 0) {
      this.blinkFrame -= 1;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    state: SimState,
    options: {
      isTitle: boolean;
      hold: boolean;
      skinId: DragonSkinId;
      sceneryTick: number;
      shakeX: number;
      shakeY: number;
      dragonOffsetX?: number;
      dragonOffsetY?: number;
      skyPadTop?: number;
      waterPadBottom?: number;
      cosmetics?: EquippedCosmetics;
    }
  ): void {
    const cosmetics = options.cosmetics ?? DEFAULT_EQUIPPED_COSMETICS;
    const skyPadTop = options.skyPadTop ?? 0;
    const waterPadBottom = options.waterPadBottom ?? 0;
    const tick = options.sceneryTick;
    const biome = getActiveBiome(tick, state.seed, options.isTitle, cosmetics.skyChoice);
    const sky = biome.palette;
    const spectacle = getActiveSpectacle(tick, state.seed);
    const playOriginX = computePlayfieldOriginX(worldWidth);
    const isWideCorridor = !options.isTitle && playOriginX > 2;
    const baseDragonX = options.isTitle
      ? worldWidth * 0.5
      : playOriginX + computeDragonX(CANONICAL_PLAY_WIDTH);
    const baseDragonY = options.isTitle
      ? computeTitleDragonY(worldWidth, tick)
      : state.y;
    const dragonX = baseDragonX + (options.dragonOffsetX ?? 0);
    const dragonY = baseDragonY + (options.dragonOffsetY ?? 0);

    ctx.save();
    ctx.translate(options.shakeX, options.shakeY);

    // 1. Painterly cycling sky gradient (cached per palette state & portrait headroom)
    const skyPadBucket = Math.round(skyPadTop);
    const skyKey = `${sky.top}|${sky.mid}|${sky.low}|${skyPadBucket}`;
    if (!this.skyGrad || this.skyGradKey !== skyKey) {
      const grad = ctx.createLinearGradient(0, -skyPadTop, 0, WORLD_HEIGHT);
      grad.addColorStop(0, sky.top);
      grad.addColorStop(0.54 + (skyPadTop > 0 ? 0.08 : 0), sky.mid);
      grad.addColorStop(1, sky.low);
      this.skyGrad = grad;
      this.skyGradKey = skyKey;
    }
    ctx.fillStyle = this.skyGrad;
    ctx.fillRect(-16, -skyPadTop - 16, worldWidth + 32, WORLD_HEIGHT + skyPadTop + waterPadBottom + 32);

    // 2. Twinkling celestial stars (cached anchors eliminate per-frame seededRand cost on Android)
    const starAlpha = smooth01((sky.nightAlpha - 0.16) / 0.64);
    if (starAlpha > 0.01) {
      if (this.cachedStarSeed !== state.seed) {
        this.cachedStarSeed = state.seed;
        this.cachedStars = Array.from({ length: 95 }, (_, i) => ({
          xNorm: seededRand(i, 4, state.seed),
          y: seededRand(i, 5, state.seed) * (WORLD_HEIGHT * 0.7),
          r: seededRand(i, 6, state.seed) * 1.15 + 0.42,
          phase: i * 2.1,
        }));
      }
      const maxStars = worldWidth <= 440 ? 64 : 95;
      const starCount = Math.min(maxStars, Math.floor(worldWidth * 0.15) + 32);
      const starSpanY = WORLD_HEIGHT * 0.7 + skyPadTop;
      ctx.fillStyle = '#fff9eb';
      for (let i = 0; i < starCount; i++) {
        const st = this.cachedStars[i];
        const sx = wrap(st.xNorm * (worldWidth + 60) - tick * STAR_SCROLL_SPEED, worldWidth + 60) - 30;
        const sy = -skyPadTop + (st.y / (WORLD_HEIGHT * 0.7)) * starSpanY;
        const twinkle = 0.5 + 0.5 * Math.sin(tick * 0.04 + st.phase);
        const fadeBottom = Math.max(0, 1 - sy / (WORLD_HEIGHT * 0.86));
        ctx.globalAlpha = starAlpha * twinkle * fadeBottom;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 3. Opposing Sun & Moon orbital arcs behind clouds & mountains
    const horizonY = WORLD_HEIGHT * 0.8;
    const arcHeight = WORLD_HEIGHT * 0.63;
    const sunX = 52 + (worldWidth - 104) * sky.sunProgress;
    const sunY = horizonY - arcHeight * sky.sunElevation;
    const moonX = 52 + (worldWidth - 104) * sky.moonProgress;
    const moonY = horizonY - arcHeight * sky.moonElevation;
    const sunAlpha = smooth01((sky.sunElevation + 0.14) / 0.26);
    const moonAlpha = sky.moonAlpha;

    // Warm horizon glow bloom tracking the rising or setting sun (fixed cache key prevents memory churn)
    const horizonGlowStrength =
      sky.sunElevation > -0.35 && sky.sunElevation < 0.75
        ? Math.sin(smooth01((sky.sunElevation + 0.35) / 1.1) * Math.PI)
        : 0;
    if (horizonGlowStrength > 0.02) {
      const glowRadius = Math.min(340, worldWidth * 0.65);
      const glowY = Math.min(horizonY + 12, Math.max(sunY + 18, horizonY - 60));
      this.drawGlow(ctx, sunX, glowY, glowRadius, '#ffb46e', horizonGlowStrength * 0.46);
    }

    if (sunAlpha > 0.01) {
      const warmth = 1 - smooth01((sky.sunElevation - 0.05) / 0.55);
      const diskColor = blendRgb('#fff6d6', '#ffb46e', warmth * 0.65);
      ctx.globalAlpha = 0.94 * sunAlpha;
      this.drawGlow(ctx, sunX, sunY, 96, '#fff6d6', 0.44 * (1 - warmth * 0.5));
      if (warmth > 0.02) {
        this.drawGlow(ctx, sunX, sunY, 96, '#ffb46e', 0.44 * warmth);
      }
      ctx.fillStyle = diskColor;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
      ctx.beginPath();
      ctx.arc(sunX - 5, sunY - 5, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    if (moonAlpha > 0.01) {
      ctx.globalAlpha = 0.92 * moonAlpha;
      this.drawGlow(ctx, moonX, moonY, 84, '#c8dcff', 0.36);
      ctx.fillStyle = '#e8eeff';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(156, 170, 214, 0.42)';
      ctx.beginPath();
      ctx.arc(moonX - 7, moonY - 5, 5.5, 0, Math.PI * 2);
      ctx.moveTo(moonX + 11.8, moonY + 6);
      ctx.arc(moonX + 8, moonY + 6, 3.8, 0, Math.PI * 2);
      ctx.moveTo(moonX + 5.6, moonY - 9);
      ctx.arc(moonX + 3, moonY - 9, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Deep-sky occasional spectacles (Aurora ribbon at night, Shooting stars — fade gracefully in daylight)
    if (
      spectacle &&
      ((spectacle.kind === 'aurora' && sky.nightAlpha > 0.38) ||
        (spectacle.kind === 'shooting_star' && sky.nightAlpha > 0.32))
    ) {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 5. Soft distant horizon cirrus ribbons harmonized to active sky
    this.drawCirrusClouds(ctx, worldWidth, tick, biome);

    // 5b. Towering atmospheric colossal crafted monument (All 48 realms + mixed bonus statues · strictly behind opaque mountains)
    drawColossalLandmark(
      ctx,
      worldWidth,
      tick,
      biome,
      Boolean(options.isTitle),
      state.seed,
      state.score
    );

    // 6. Far mountains (100% opaque hazy horizon silhouette masking monument foundations cleanly)
    this.drawFarMountains(ctx, worldWidth, tick, state.seed, biome);

    // 6b. Mid-ground foothills & distant treelines creating 3-plane atmospheric depth separation
    this.drawMidgroundRidges(ctx, worldWidth, tick, state.seed, biome);

    // 7. Mid-sky spectacles (Migrating cranes & warm lantern clusters behind near hills)
    if (spectacle && (spectacle.kind === 'cranes' || spectacle.kind === 'lantern_cluster')) {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 8. Distant atmospheric floating Sky Lanterns (cultural & twilight skies)
    this.drawBackgroundLanterns(ctx, worldWidth, tick, state.seed, sky.nightAlpha, biome.architecture);

    // 9. Reflective surface / terrain base + non-repeating near shoreline silhouettes
    this.drawNearLandscapeAndWater(ctx, worldWidth, tick, state.seed, biome, spectacle);

    // 10. Ambient biome weather (petals / snow / rain / fireflies)
    this.drawWeather(ctx, worldWidth, tick, state.seed, biome.weather, biome.weatherAlpha);

    // 8. Gameplay entities (hidden during serene title showcase)
    if (!options.isTitle) {
      // Subtle atmospheric scroll-window framing on wide/landscape screens
      if (isWideCorridor) {
        this.drawWidescreenCorridorVeil(ctx, worldWidth, playOriginX, skyPadTop, waterPadBottom, sky);
      }

      const entityAlpha = (ex: number): number => {
        if (!isWideCorridor) return 1;
        // Strictly hide anything further right than canonical portrait entry (~378) so
        // wide/landscape viewports gain zero advance sightline or reaction-time advantage.
        const rightFade = smooth01((CANONICAL_PLAY_WIDTH + 18 - ex) / 30);
        const leftFade = smooth01((ex + 38) / 38);
        return Math.min(rightFade, leftFade);
      };

      ctx.save();
      ctx.translate(playOriginX, 0);

      // Color-matched glowing Oni warning telegraphs for approaching Swift dragons
      if (this.galeWarnings.length > 0) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const warn of this.galeWarnings) {
          this.drawOniWarning(ctx, warn);
        }
        ctx.globalAlpha = 1;
      }

      // Spirit Orbs (colorblind-friendly distinct inner emblems!)
      const mods = getEffectiveModifiers(state);
      const magnetOn = state.magnetTicks > 0 || mods.magnetActive;
      const localDragonX = dragonX - playOriginX;

      // Subtle shimmering midline guide during High Flyer Quick Spark
      if (state.activeTask?.id === 'high_flyer') {
        const inTop = state.y < WORLD_HEIGHT * 0.5;
        ctx.save();
        ctx.strokeStyle = inTop ? 'rgba(217, 240, 255, 0.42)' : 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = inTop ? 1.5 : 1.1;
        ctx.setLineDash([7, 9]);
        ctx.beginPath();
        ctx.moveTo(0, WORLD_HEIGHT * 0.5);
        ctx.lineTo(CANONICAL_PLAY_WIDTH, WORLD_HEIGHT * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Warm golden silk atmospheric wash during Celestial Ascent (2x Fever aura)
      if (state.ascentTicks > 0) {
        const ascentFade = Math.min(1, state.ascentTicks / 48);
        const wash = ctx.createLinearGradient(0, -skyPadTop, 0, WORLD_HEIGHT);
        wash.addColorStop(0, `rgba(255, 224, 128, ${0.14 * ascentFade})`);
        wash.addColorStop(0.55, `rgba(255, 198, 92, ${0.09 * ascentFade})`);
        wash.addColorStop(1, `rgba(255, 236, 170, ${0.16 * ascentFade})`);
        ctx.fillStyle = wash;
        ctx.fillRect(-playOriginX, -skyPadTop, worldWidth, WORLD_HEIGHT + skyPadTop + waterPadBottom);
      }

      // Back half of Jade Cloud Rings & Golden Gates (drawn behind dragon)
      for (const ring of state.rings) {
        const a = entityAlpha(ring.x);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a * (ring.passed ? 0.42 : 0.96);
        this.drawCloudRingHalf(ctx, ring, tick, 'back');
      }
      ctx.globalAlpha = 1;

      if (magnetOn) {
        ctx.strokeStyle =
          state.ascentTicks > 0
            ? 'rgba(255, 226, 122, 0.34)'
            : mods.magnetActive && state.magnetTicks <= 0
            ? 'rgba(255, 162, 186, 0.28)'
            : 'rgba(191, 244, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const orb of state.stars) {
          if (orb.pulled && entityAlpha(orb.x) > 0.05) {
            ctx.moveTo(orb.x, orb.y);
            ctx.lineTo(localDragonX, dragonY);
          }
        }
        ctx.stroke();
      }
      const forbiddenCol =
        state.activeTask?.id === 'pure_flight' ? state.activeTask.forbiddenCol : undefined;
      for (const orb of state.stars) {
        const a = entityAlpha(orb.x);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        const oy = orb.y + Math.sin(tick * 0.06 + orb.phase) * 3;
        if (orb.isDecoy) {
          // Firefly Mirage harmless decoy: translucent shimmering ring, clearly NO solid inner pearl core
          ctx.save();
          ctx.globalAlpha = a * (0.44 + Math.sin(tick * 0.22 + orb.phase) * 0.14);
          ctx.strokeStyle = orb.col;
          ctx.lineWidth = 1.9;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(orb.x, oy, 9.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (orb.isWild) {
          this.drawWildOrb(ctx, orb.x, oy, tick + orb.phase * 10);
        } else if (orb.isCloud) {
          this.drawCloudOrb(ctx, orb.x, oy, tick + orb.phase * 10);
        } else {
          this.drawSpiritOrb(
            ctx,
            orb.x,
            oy,
            orb.col,
            tick + orb.phase * 10,
            cosmetics.orbTheme
          );
          if (forbiddenCol && orb.col === forbiddenCol) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 108, 128, 0.92)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(orb.x, oy, 13.5 + Math.sin(tick * 0.14) * 1.1, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(orb.x - 8.5, oy - 8.5);
            ctx.lineTo(orb.x + 8.5, oy + 8.5);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Rare diagonal Shooting Star / Comet (+ secondary twin comet during Golden Twin Comets)
      if (state.comet) {
        const a = entityAlpha(state.comet.x);
        if (a > 0.01) {
          ctx.globalAlpha = a;
          this.drawSkyComet(ctx, state.comet, tick);
        }
      }
      if (state.extraComet) {
        const a = entityAlpha(state.extraComet.x);
        if (a > 0.01) {
          ctx.globalAlpha = a;
          this.drawSkyComet(ctx, state.extraComet, tick);
        }
      }

      // Golden Festival Lantern pickup (+3 Light) + extra lanterns from Paper Lantern Release
      if (state.lantern) {
        const a = entityAlpha(state.lantern.x);
        if (a > 0.01) {
          ctx.globalAlpha = a;
          this.drawPickupLantern(ctx, state.lantern.x, state.lantern.y, state.lantern.col, tick, sky.landNear);
        }
      }
      if (state.extraLanterns.length > 0) {
        for (const ln of state.extraLanterns) {
          const a = entityAlpha(ln.x);
          if (a > 0.01) {
            ctx.globalAlpha = a;
            this.drawPickupLantern(ctx, ln.x, ln.y, ln.col, tick, sky.landNear);
          }
        }
      }

      // Luminous Sky Pearl pickup (Magnet + Heal)
      if (state.pearl) {
        const a = entityAlpha(state.pearl.x);
        if (a > 0.01) {
          ctx.globalAlpha = a;
          this.drawPearl(ctx, state.pearl.x, state.pearl.y, tick);
        }
      }

      // Floating carved Oni masks (Scout, Enraged, Swift)
      for (const cloud of state.clouds) {
        const a = entityAlpha(cloud.x);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        this.drawOniMask(ctx, cloud, tick);
      }

      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // 9. Magnet / Trial / Shield auras around the dragon
    const renderMods = getEffectiveModifiers(state);
    const targetScale = options.isTitle ? 1 : renderMods.dragonScale;
    this.visualDragonScale += (targetScale - this.visualDragonScale) * 0.12;
    if (Math.abs(this.visualDragonScale - targetScale) < 0.002) {
      this.visualDragonScale = targetScale;
    }

    if (!options.isTitle && (state.magnetTicks > 0 || renderMods.magnetActive)) {
      const pulse = 1 + Math.sin(tick * 0.14) * 0.08;
      const isTrialMagnet = renderMods.magnetActive && state.magnetTicks <= 0;
      const fade = isTrialMagnet ? 0.92 : Math.min(1, state.magnetTicks / 50);
      ctx.save();
      ctx.globalAlpha = fade * 0.55;
      ctx.strokeStyle = isTrialMagnet ? '#ff9eb8' : '#bff4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, 36 * pulse * this.visualDragonScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = fade * 0.25;
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, 54 * (1 + Math.cos(tick * 0.1) * 0.06), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden Only 2x / Active Wave 2x Orbs / Celestial Ascent warm aura
    const activeOrbBoost = renderMods.orbValueMul > 1 || state.wavePhase === 'active';
    if (!options.isTitle && (activeOrbBoost || state.ascentTicks > 0)) {
      const ascentAlpha = state.ascentTicks > 0 ? Math.min(1, state.ascentTicks / 48) : 0;
      this.drawGlow(
        ctx,
        dragonX,
        dragonY,
        (state.ascentTicks > 0 ? 58 : 44) * this.visualDragonScale,
        '#ffd966',
        Math.max(activeOrbBoost ? 0.28 : 0, ascentAlpha * 0.42) + Math.sin(tick * 0.12) * 0.06
      );
    }

    // Shield / Revive Charm protective golden ring
    if (!options.isTitle && state.shieldCharges > 0) {
      const rShield = (28 + Math.sin(tick * 0.09) * 1.6) * this.visualDragonScale;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
      ctx.lineWidth = state.shieldCharges >= 2 ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, rShield, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 246, 208, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, rShield + 4.5, tick * 0.02, tick * 0.02 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 10. Touch ripple (cosmetic ripple style) & subtle silk updraft lines when holding
    this.drawTouchRipples(ctx, cosmetics.rippleStyle);

    if (!options.isTitle && options.hold) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const offset = ((tick * 3 + i * 19) % 34);
        const wx = dragonX - 18 - i * 18;
        const wy = dragonY + 14 + offset * 0.9;
        ctx.globalAlpha = (1 - offset / 34) * 0.45;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 10, wy + 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10b. Cosmetic flight trail particles behind the dragon
    if (cosmetics.trail !== 'none') {
      this.emitTrailParticle(dragonX - 18, dragonY, cosmetics.trail, tick);
      this.drawTrailParticles(ctx);
    }

    // 10c. Water/ice reflection vs. matte ground contact shadow beneath the dragon
    const heightProx = smooth01((dragonY - 120) / (WORLD_HEIGHT - 160));
    if (heightProx > 0.05) {
      const dragonSurface = getSurfaceKindForArchitecture(biome.architecture);
      const isReflective = dragonSurface === 'river' || dragonSurface === 'ocean' || dragonSurface === 'ice';
      ctx.save();
      const reflW = 36 + heightProx * 24;
      const reflAlpha = (0.08 + heightProx * 0.14) * (0.88 + Math.sin(tick * 0.06) * 0.12);
      ctx.translate(dragonX, 578);
      ctx.scale(reflW / 40, 0.22);
      if (isReflective) {
        this.drawGlow(ctx, 0, 0, 42, dragonSurface === 'ice' ? '#d9ecff' : '#ffe8b8', reflAlpha);
      } else {
        ctx.fillStyle = `rgba(6, 4, 12, ${reflAlpha * 1.15})`;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. The Chinese Dragon! (smoothly scaled during Featherlight / Heavy Scales)
    ctx.save();
    if (!options.isTitle && Math.abs(this.visualDragonScale - 1) > 0.005) {
      ctx.translate(dragonX, dragonY);
      ctx.scale(this.visualDragonScale, this.visualDragonScale);
      ctx.translate(-dragonX, -dragonY);
    }
    this.drawDragon(
      ctx,
      state,
      dragonX,
      dragonY,
      tick,
      options.skinId,
      options.isTitle,
      options.dragonOffsetY ?? 0,
      cosmetics.charm
    );
    ctx.restore();

    // Front half of Jade Cloud Rings & Golden Gates (drawn over dragon so dragon flies THROUGH)
    if (!options.isTitle && state.rings.length > 0) {
      ctx.save();
      ctx.translate(playOriginX, 0);
      for (const ring of state.rings) {
        const a = smooth01(ring.x / 40) * smooth01((CANONICAL_PLAY_WIDTH + 80 - ring.x) / 60);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a * (ring.passed ? 0.42 : 0.98);
        this.drawCloudRingHalf(ctx, ring, tick, 'front');
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // Subtle cool edge pulse during Close Call slow-mo
    if (!options.isTitle && state.slowMoTicks > 0) {
      const slowA = Math.min(1, state.slowMoTicks / 24) * 0.22;
      ctx.save();
      ctx.strokeStyle = `rgba(175, 232, 255, ${slowA})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, -skyPadTop, worldWidth, WORLD_HEIGHT + skyPadTop + waterPadBottom);
      ctx.restore();
    }

    // Active 100-point wave edge pulse (crimson for Classic Oni wave, jade for Zen Ring Flurry)
    if (!options.isTitle && (state.wavePhase === 'warning' || state.wavePhase === 'active')) {
      const wavePulse = 0.5 + 0.5 * Math.sin(tick * (state.wavePhase === 'warning' ? 0.14 : 0.09));
      const edgeAlpha = (state.wavePhase === 'warning' ? 0.12 : 0.18) + wavePulse * 0.09;
      ctx.save();
      ctx.strokeStyle =
        state.mode === 'zen'
          ? `rgba(110, 231, 216, ${edgeAlpha})`
          : `rgba(224, 68, 78, ${edgeAlpha})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, -skyPadTop, worldWidth, WORLD_HEIGHT + skyPadTop + waterPadBottom);
      ctx.restore();
    }

    // Brief warm golden shimmer across the sky on surviving a wave / clearing a ring flurry
    if (!options.isTitle && state.waveShimmerTicks > 0) {
      const shimmerFade = Math.min(1, state.waveShimmerTicks / 48) * (state.waveShimmerTicks / 120);
      ctx.save();
      const sGrad = ctx.createLinearGradient(0, -skyPadTop, 0, WORLD_HEIGHT);
      sGrad.addColorStop(0, `rgba(255, 232, 148, ${0.26 * shimmerFade})`);
      sGrad.addColorStop(0.5, `rgba(255, 210, 108, ${0.14 * shimmerFade})`);
      sGrad.addColorStop(1, `rgba(255, 240, 182, ${0.22 * shimmerFade})`);
      ctx.fillStyle = sGrad;
      ctx.fillRect(0, -skyPadTop, worldWidth, WORLD_HEIGHT + skyPadTop + waterPadBottom);
      ctx.restore();
    }

    // Painterly atmosphere layer for active Random Incidents (strictly readable & low-clutter)
    if (!options.isTitle && state.activeIncident) {
      this.drawIncidentAtmosphere(
        ctx,
        state,
        worldWidth,
        skyPadTop,
        waterPadBottom,
        playOriginX,
        tick
      );
    }

    // 12–14. Playfield-space shockwave rings, sparks & floating callouts
    ctx.save();
    ctx.translate(playOriginX, 0);

    // 12. Shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      const alpha = r.life / r.maxLife;
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.col;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 13. Pooled sparks
    for (const s of this.sparks) {
      if (!s.active) continue;
      const alpha = Math.min(1, (s.life / s.maxLife) * 1.25);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 14. Floating score / combo callouts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      if (!t.active) continue;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${t.size}px "Fraunces", Georgia, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 12, 36, 0.72)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.col;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 15. Subtle non-intrusive foreground lower water border (strictly y >= 566, below DRAGON_MAX_Y=548)
    this.drawForegroundEdge(ctx, worldWidth, tick, state.seed, biome, waterPadBottom);
    if (spectacle && spectacle.kind === 'foreground_petals') {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 16. Brief soft damage vignette flash on cloud hit
    if (!options.isTitle && state.hitFlashTicks > 0) {
      ctx.globalAlpha = (state.hitFlashTicks / 12) * 0.24;
      ctx.fillStyle = '#ff6f91';
      ctx.fillRect(-16, -skyPadTop - 16, worldWidth + 32, WORLD_HEIGHT + skyPadTop + waterPadBottom + 32);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawIncidentAtmosphere(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    worldWidth: number,
    skyPadTop: number,
    waterPadBottom: number,
    playOriginX: number,
    tick: number
  ): void {
    const inc = state.activeIncident;
    if (!inc) return;
    const env = getIncidentEnvelope(inc);
    if (env <= 0.01) return;

    const totalH = WORLD_HEIGHT + skyPadTop + waterPadBottom;
    ctx.save();

    if (inc.id === 'sakura_squall') {
      ctx.fillStyle = `rgba(255, 168, 200, ${0.09 * env})`;
      ctx.fillRect(0, -skyPadTop, worldWidth, totalH);
      for (let i = 0; i < 18; i++) {
        const px = ((worldWidth - ((tick * (2.6 + (i % 3) * 0.7) + i * 97 + inc.seed) % (worldWidth + 120))) + worldWidth) % worldWidth;
        const py = ((i * 53 + Math.sin(tick * 0.06 + i) * 34 + tick * 0.9) % (WORLD_HEIGHT - 20)) + 10;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(tick * 0.05 + i);
        ctx.fillStyle = `rgba(255, 182, 208, ${0.68 * env})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (inc.id === 'sunshower_prism') {
      const rx = worldWidth * 0.52;
      const ry = WORLD_HEIGHT * 0.92;
      const bands = [
        'rgba(255, 130, 145, 0.14)',
        'rgba(255, 206, 118, 0.13)',
        'rgba(148, 240, 198, 0.13)',
        'rgba(138, 198, 255, 0.13)',
      ];
      for (let b = 0; b < bands.length; b++) {
        ctx.strokeStyle = bands[b];
        ctx.globalAlpha = env;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(rx, ry, 255 + b * 12, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `rgba(220, 242, 255, ${0.32 * env})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const dx = ((worldWidth - ((tick * 5 + i * 71 + inc.seed) % (worldWidth + 60))) + worldWidth) % worldWidth;
        const dy = ((tick * 7 + i * 47) % (WORLD_HEIGHT + 40)) - 20;
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx - 8, dy + 18);
      }
      ctx.stroke();
    } else if (inc.id === 'lantern_release') {
      const lGrad = ctx.createLinearGradient(0, WORLD_HEIGHT * 0.45, 0, WORLD_HEIGHT);
      lGrad.addColorStop(0, 'rgba(255, 196, 108, 0)');
      lGrad.addColorStop(1, `rgba(255, 174, 82, ${0.18 * env})`);
      ctx.fillStyle = lGrad;
      ctx.fillRect(0, -skyPadTop, worldWidth, totalH);
      for (let i = 0; i < 14; i++) {
        const lx = (i * 119 + Math.sin(tick * 0.02 + i) * 26 + inc.seed) % worldWidth;
        const ly = WORLD_HEIGHT - ((tick * (0.45 + (i % 4) * 0.14) + i * 63) % (WORLD_HEIGHT + 80));
        const alpha = (0.35 + (i % 3) * 0.12) * env;
        ctx.fillStyle = `rgba(255, 210, 122, ${alpha})`;
        ctx.beginPath();
        ctx.roundRect(lx - 4, ly - 5.5, 8, 11, 2.5);
        ctx.fill();
      }
    } else if (inc.id === 'low_gravity') {
      for (let i = 0; i < 16; i++) {
        const mx = (i * 93 + inc.seed) % worldWidth;
        const my = WORLD_HEIGHT - ((tick * (0.85 + (i % 3) * 0.35) + i * 59) % (WORLD_HEIGHT + 40));
        ctx.fillStyle = `rgba(235, 248, 255, ${(0.42 + Math.sin(tick * 0.1 + i) * 0.16) * env})`;
        ctx.beginPath();
        ctx.arc(mx, my, 2.2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (inc.id === 'calm_eye') {
      ctx.fillStyle = `rgba(148, 218, 255, ${0.12 * env})`;
      ctx.fillRect(0, -skyPadTop, worldWidth, totalH);
      ctx.strokeStyle = `rgba(220, 246, 255, ${0.24 * env})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(worldWidth * 0.5, WORLD_HEIGHT * 0.48, 290, 175, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (inc.id === 'crosswind_gust') {
      const dir = inc.dir ?? 1;
      ctx.strokeStyle = `rgba(222, 244, 255, ${0.28 * env})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const wx = ((worldWidth - ((tick * 8 + i * 113 + inc.seed) % (worldWidth + 160))) + worldWidth) % worldWidth;
        const wy = ((i * 51 + tick * dir * 1.4) % WORLD_HEIGHT + WORLD_HEIGHT) % WORLD_HEIGHT;
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 66, wy - dir * 18);
      }
      ctx.stroke();
    } else if (inc.id === 'tailwind_rush') {
      ctx.strokeStyle = `rgba(255, 232, 162, ${0.26 * env})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const sx = ((worldWidth - ((tick * 13 + i * 131 + inc.seed) % (worldWidth + 180))) + worldWidth) % worldWidth;
        const sy = (i * 57 + 28) % WORLD_HEIGHT;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 84, sy);
      }
      ctx.stroke();
    } else if (inc.id === 'firefly_mirage') {
      for (let i = 0; i < 20; i++) {
        const fx = (i * 89 + Math.sin(tick * 0.03 + i * 1.7) * 28 + inc.seed) % worldWidth;
        const fy = ((i * 43 + Math.cos(tick * 0.04 + i) * 24) % (WORLD_HEIGHT - 36)) + 18;
        const pulse = 0.45 + 0.55 * Math.sin(tick * 0.14 + i * 2.1);
        ctx.fillStyle = `rgba(255, 228, 128, ${pulse * 0.55 * env})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.4 + pulse * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (inc.id === 'thunderhead_blackout') {
      const flashCycle = inc.elapsedTicks % 72;
      const isFlash = flashCycle < 6;
      ctx.fillStyle = isFlash
        ? `rgba(232, 238, 255, ${0.18 * env})`
        : `rgba(12, 16, 40, ${0.42 * env})`;
      ctx.fillRect(0, -skyPadTop, worldWidth, totalH);
    } else if (inc.id === 'eclipse_warning') {
      ctx.fillStyle = `rgba(26, 12, 34, ${0.26 * env})`;
      ctx.fillRect(0, -skyPadTop, worldWidth, totalH);
      ctx.strokeStyle = `rgba(255, 198, 96, ${0.38 * env})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(worldWidth * 0.72, WORLD_HEIGHT * 0.24, 38, 0, Math.PI * 2);
      ctx.stroke();
    } else if (inc.id === 'mirror_crane_duel') {
      ctx.save();
      ctx.translate(playOriginX, 0);
      for (const c of state.clouds) {
        if (c.kind === 'crane' && (c.hoverTicks ?? 0) > 0) {
          ctx.strokeStyle = `rgba(255, 76, 86, ${0.48 * env})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(c.x - 18, c.baseY);
          ctx.lineTo(0, c.baseY);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWidescreenCorridorVeil(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    _playOriginX: number,
    skyPadTop: number,
    waterPadBottom: number,
    _sky: { mid: string }
  ): void {
    // Whisper-soft outer-edge vignette on widescreen displays (zero vertical seams)
    const topY = -skyPadTop - 4;
    const fullH = WORLD_HEIGHT + skyPadTop + waterPadBottom + 8;
    if (!this.vigGrad || this.vigGradWidth !== worldWidth) {
      const vig = ctx.createLinearGradient(0, 0, worldWidth, 0);
      vig.addColorStop(0, 'rgba(6, 5, 18, 0.14)');
      vig.addColorStop(0.16, 'rgba(6, 5, 18, 0)');
      vig.addColorStop(0.84, 'rgba(6, 5, 18, 0)');
      vig.addColorStop(1, 'rgba(6, 5, 18, 0.14)');
      this.vigGrad = vig;
      this.vigGradWidth = worldWidth;
    }
    ctx.fillStyle = this.vigGrad;
    ctx.fillRect(-16, topY, worldWidth + 32, fullH);
  }

  private drawCirrusClouds(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    biome: ActiveBiome
  ): void {
    // Simple, serene single-layer cloud ribbons harmonized to the active sky so the dragon pops cleanly
    const sky = biome.palette;
    const cloudTint = blendRgb(blendRgb(sky.mid, sky.low, 0.35), '#fff6ea', 0.18 + sky.daylight * 0.22);
    const span = Math.max(worldWidth + 520, 1080);
    const bands = [
      { y: 158, w: 200, h: 16, speed: 0.055, offset: 0.12, alpha: 0.22 },
      { y: 248, w: 250, h: 18, speed: 0.075, offset: 0.52, alpha: 0.2 },
      { y: 342, w: 220, h: 16, speed: 0.06, offset: 0.84, alpha: 0.24 },
      { y: 404, w: 270, h: 15, speed: 0.05, offset: 0.32, alpha: 0.18 },
    ];

    ctx.save();
    ctx.fillStyle = cloudTint;
    for (const b of bands) {
      const cx = wrap(b.offset * span - tick * b.speed, span) - 260;
      const hw = b.w * 0.5;
      ctx.globalAlpha = b.alpha + sky.daylight * 0.08;
      ctx.beginPath();
      ctx.moveTo(cx - hw, b.y);
      ctx.bezierCurveTo(cx - hw * 0.72, b.y - b.h * 0.82, cx - hw * 0.26, b.y - b.h * 0.96, cx, b.y - b.h * 0.58);
      ctx.bezierCurveTo(cx + hw * 0.22, b.y - b.h * 1.05, cx + hw * 0.68, b.y - b.h * 0.74, cx + hw, b.y);
      ctx.quadraticCurveTo(cx, b.y + b.h * 0.14, cx - hw, b.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBackgroundLanterns(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    nightAlpha: number,
    arch: ArchitectureTheme
  ): void {
    // Strictly show floating sky lanterns only in lantern-supporting cultural realms
    if (!realmSupportsLanterns(arch)) return;
    const duskBoost = 0.14 + nightAlpha * 0.68;
    if (duskBoost <= 0.03) return;

    const maxLanterns = worldWidth <= 440 ? 4 : 6;
    const count = Math.min(maxLanterns, Math.floor(worldWidth / 120) + 2);
    for (let i = 0; i < count; i++) {
      const baseX = seededRand(i, 12, seed) * (worldWidth + 100);
      const speed = LANTERN_MIN_SPEED + seededRand(i, 13, seed) * (LANTERN_MAX_SPEED - LANTERN_MIN_SPEED);
      const lx = wrap(baseX - tick * speed, worldWidth + 100) - 50;
      const ly =
        wrap(
          seededRand(i, 14, seed) * 330 - tick * (0.06 + seededRand(i, 15, seed) * 0.05),
          370
        ) + 95;
      // Smoothly fade lanterns in/out near vertical & horizontal wrap boundaries so they never pop
      const vFade = Math.min(smooth01((ly - 95) / 58), smooth01((465 - ly) / 58));
      const hFade = Math.min(smooth01((lx + 50) / 54), smooth01((worldWidth + 50 - lx) / 54));
      const sway = Math.sin(tick * 0.025 + i * 1.9) * 6;
      const scale = 0.34 + seededRand(i, 16, seed) * 0.22;
      const alpha = duskBoost * (scale / 0.56) * vFade * hFade;
      if (alpha > 0.02) {
        this.drawMiniLantern(ctx, lx + sway, ly, scale, alpha);
      }
    }
  }

  private drawMiniLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    this.drawGlow(ctx, 0, 0, 32, '#ffc86e', 0.72);

    ctx.fillStyle = '#ffaa4c';
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSpectacle(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    spectacle: ActiveSpectacle,
    biome: ActiveBiome
  ): void {
    const fade = Math.sin(spectacle.progress * Math.PI);
    if (fade <= 0.02) return;

    if (spectacle.kind === 'aurora') {
      const nightGlow = smooth01((biome.palette.nightAlpha - 0.38) / 0.36);
      if (nightGlow <= 0.02) return;
      ctx.save();
      const baseAlpha = fade * 0.44 * nightGlow;
      const baseY = WORLD_HEIGHT * (0.14 + spectacle.yNorm * 0.32);
      const colors = biome.auroraColors;
      const segs = 16;

      for (let band = 0; band < 2; band++) {
        const ribbonTop = baseY + band * 18 - 64;
        const ribbonBot = baseY + band * 26 + 34;
        const curtainGrad = ctx.createLinearGradient(0, ribbonTop, 0, ribbonBot);
        curtainGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        curtainGrad.addColorStop(0.55, colors[band]);
        curtainGrad.addColorStop(0.84, colors[band]);
        curtainGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i <= segs; i++) {
          const x = (i / segs) * (worldWidth + 80) - 40;
          const y =
            baseY +
            band * 22 +
            Math.sin(i * 0.48 + tick * 0.014 + band * 1.5) * 16 +
            Math.cos(i * 0.24 - tick * 0.009) * 11;
          pts.push({ x, y });
        }

        // Smooth vertical curtain body fading transparently toward the upper sky
        ctx.globalAlpha = baseAlpha * (band === 0 ? 0.62 : 0.46);
        ctx.fillStyle = curtainGrad;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y + 12);
        for (let i = 0; i < segs; i++) {
          const midX = (pts[i].x + pts[i + 1].x) * 0.5;
          const midY = (pts[i].y + pts[i + 1].y) * 0.5 + 12;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y + 12, midX, midY);
        }
        ctx.lineTo(pts[segs].x, pts[segs].y + 12);
        ctx.lineTo(pts[segs].x, pts[segs].y - 56);
        for (let i = segs; i > 0; i--) {
          const midX = (pts[i].x + pts[i - 1].x) * 0.5;
          const midY = (pts[i].y + pts[i - 1].y) * 0.5 - 56;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y - 56, midX, midY);
        }
        ctx.lineTo(pts[0].x, pts[0].y - 56);
        ctx.closePath();
        ctx.fill();

        // Delicate shimmering vertical light rays along the ribbon crest
        ctx.strokeStyle = colors[band];
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = 1; i < segs; i++) {
          const shimmer = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(tick * 0.032 + i * 1.9 + band), 2);
          const rayH = 26 + shimmer * 32;
          ctx.globalAlpha = baseAlpha * shimmer * 0.24;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y + 8);
          ctx.lineTo(pts[i].x + Math.sin(tick * 0.01 + i) * 6, pts[i].y - rayH);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'shooting_star') {
      // Swift diagonal stardust streak across high sky (only visible during first 35% of window)
      if (spectacle.progress > 0.38) return;
      const p = spectacle.progress / 0.38;
      const headX = worldWidth * (0.85 - p * 0.68);
      const headY = WORLD_HEIGHT * (spectacle.yNorm + p * 0.22);
      const tailLen = 92;
      const tailX = headX + tailLen;
      const tailY = headY - tailLen * 0.34;
      const a = Math.sin(p * Math.PI);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      const g = ctx.createLinearGradient(headX, headY, tailX, tailY);
      g.addColorStop(0, '#fff9e6');
      g.addColorStop(0.35, 'rgba(255, 224, 150, 0.52)');
      g.addColorStop(1, 'rgba(255, 224, 150, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX, headY);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      this.drawGlow(ctx, headX, headY, 12, '#fff5cc', a * 0.8);
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'cranes') {
      // V-formation of delicate silhouetted cranes gliding across the distant sky & moon
      const startX = -70;
      const endX = worldWidth + 90;
      const cx = startX + (endX - startX) * spectacle.progress;
      const cy = WORLD_HEIGHT * spectacle.yNorm;
      ctx.save();
      ctx.globalAlpha = fade * (biome.palette.nightAlpha > 0.6 ? 0.56 : 0.66);
      ctx.strokeStyle =
        biome.palette.nightAlpha > 0.62
          ? blendRgb(biome.palette.landFar, biome.palette.low, 0.34)
          : blendRgb(biome.palette.landNear, biome.palette.landFar, 0.35);
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      const offsets: [number, number][] = [
        [0, 0],
        [-16, -9],
        [-17, 10],
        [-31, -17],
        [-33, 18],
      ];
      offsets.forEach(([ox, oy], idx) => {
        const bx = cx + ox;
        const by = cy + oy + Math.sin(tick * 0.04 + idx) * 2.5;
        const flap = Math.sin(tick * 0.13 + idx * 0.7) * 5.2;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 3, bx + 7, by + flap);
        ctx.stroke();
      });
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'lantern_cluster') {
      if (!realmSupportsLanterns(biome.architecture) && biome.palette.nightAlpha < 0.42) return;
      const nightVis = realmSupportsLanterns(biome.architecture)
        ? 0.35 + biome.palette.nightAlpha * 0.55
        : smooth01((biome.palette.nightAlpha - 0.38) / 0.4) * 0.65;
      if (nightVis <= 0.04) return;
      // Quiet celebratory cluster of warm sky lanterns rising softly in the distance
      const baseX = worldWidth * (0.28 + spectacle.variant * 0.45);
      const baseY = WORLD_HEIGHT * 0.78 - spectacle.progress * WORLD_HEIGHT * 0.56;
      const offsets: [number, number, number][] = [
        [0, 0, 0.56],
        [-26, 22, 0.42],
        [28, 18, 0.45],
        [-12, -26, 0.36],
        [18, -14, 0.38],
        [44, -4, 0.32],
      ];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy, sc] = offsets[i];
        const sway = Math.sin(tick * 0.025 + i * 1.4) * 5;
        this.drawMiniLantern(ctx, baseX + ox + sway, baseY + oy, sc, fade * nightVis);
      }
      return;
    }

    if (spectacle.kind === 'river_boat') {
      const surface = getSurfaceKindForArchitecture(biome.architecture);
      // Never float a river sampan across dry deserts, lava calderas, glaciers, meadows, or cloud pillars
      if (surface !== 'river' && surface !== 'ocean') return;
      // Tiny glowing sampan gliding serenely across the dark bottom reflective water
      const bx = -60 + (worldWidth + 120) * spectacle.progress;
      const by = 576 + Math.sin(tick * 0.05) * 1.1;
      ctx.save();
      ctx.globalAlpha = fade * 0.92;
      // Boat hull silhouette
      ctx.fillStyle = biome.palette.landNear;
      ctx.beginPath();
      ctx.moveTo(bx - 24, by);
      ctx.quadraticCurveTo(bx, by + 9, bx + 24, by);
      ctx.lineTo(bx + 18, by + 5);
      ctx.lineTo(bx - 18, by + 5);
      ctx.closePath();
      ctx.fill();
      // Curved bamboo canopy
      ctx.beginPath();
      ctx.arc(bx - 2, by, 9, Math.PI, 0);
      ctx.fill();
      // Lantern glow + crisp waterline wake & faint inverted hull/canopy/lantern reflection
      ctx.strokeStyle = biome.palette.landNear;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 17, by + 1);
      ctx.lineTo(bx + 21, by - 12);
      ctx.stroke();
      this.drawGlow(ctx, bx + 21, by - 10, 14, '#ffca6b', 0.85);
      ctx.fillStyle = '#ffe59c';
      ctx.beginPath();
      ctx.arc(bx + 21, by - 10, 2.8, 0, Math.PI * 2);
      ctx.fill();
      this.drawWaterlineAndReflection(
        ctx,
        bx,
        580,
        24,
        11,
        biome.palette.landNear,
        '#d9ecff',
        tick,
        bx * 0.05,
        { wake: true, reflection: true, glowX: bx + 21, glowColor: '#ffca6b' }
      );
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'foreground_petals') {
      // Strictly limit petal sweeps to blossom/temperate realms (never deserts, glaciers, or volcanoes)
      if (!realmSupportsPetals(biome.architecture)) return;
      // Soft sweeping curved blossom petals strictly along the far lower border (y >= 560, below DRAGON_MAX_Y=548)
      const prevAlpha = ctx.globalAlpha;
      const count = 14;
      const drawPetalShape = (px: number, py: number, len: number, wid: number, rot: number) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.quadraticCurveTo(-len * 0.15, -wid, len, 0);
        ctx.quadraticCurveTo(-len * 0.15, wid, -len, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      for (let i = 0; i < count; i++) {
        const isNear = i % 3 === 0;
        const speedMul = isNear ? 1.72 : 1.38;
        const offset = i * 54 + Math.sin(i * 4.1) * 18;
        const px = wrap(worldWidth * 1.25 - spectacle.progress * worldWidth * speedMul - offset, worldWidth + 110) - 55;
        const py = (isNear ? 574 : 562) + (i % 4) * 5.8 + Math.sin(tick * 0.055 + i * 1.9) * 3.8;
        const rot = Math.sin(tick * 0.032 + i * 2.3) * 0.85 + tick * (isNear ? 0.028 : 0.018) + i;
        ctx.globalAlpha = prevAlpha * fade * (isNear ? 0.5 : 0.32);
        ctx.fillStyle = i % 2 === 0 ? '#ffd0dc' : '#fff0cf';
        drawPetalShape(px, py, isNear ? 6.2 : 4.2, isNear ? 3.2 : 2.1, rot);
      }
      ctx.globalAlpha = prevAlpha;
    }
  }

  private drawForegroundEdge(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome,
    waterPadBottom = 0
  ): void {
    const activeSurface: SurfaceKind = getSurfaceKindForArchitecture(biome.architecture);
    const surfaceBase = this.getSurfaceBandColor(biome, activeSurface);
    const nightAlpha = biome.palette.nightAlpha;
    const dl = biome.palette.daylight;

    // Cohesive matte ink-wash palette strictly derived from active scene envelope (zero harsh neon)
    const fgDeep = blendRgb(biome.palette.landNear, 'rgb(6,4,14)', 0.58);
    const fgMid = blendRgb(surfaceBase, 'rgb(8,6,18)', 0.34);
    const fgRim = blendRgb(biome.palette.landFar, biome.palette.low, nightAlpha > 0.45 ? 0.24 : 0.38);
    const fgMistCol = blendRgb(biome.palette.landFar, biome.palette.low, nightAlpha > 0.45 ? 0.16 : 0.42);
    const fgScroll = tick * FG_SCROLL_SPEED;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Subtle low mist separation band (y = 562..594) giving dreamy figure-ground depth below DRAGON_MAX_Y=548
    const fgMistKey = `${fgMistCol}`;
    if (!this.fgMistGrad || this.fgMistGradKey !== fgMistKey) {
      const mg = ctx.createLinearGradient(0, 560, 0, 596);
      mg.addColorStop(0, rgbaFromRgbStr(fgMistCol, 0));
      mg.addColorStop(0.45, rgbaFromRgbStr(fgMistCol, 0.14));
      mg.addColorStop(1, rgbaFromRgbStr(fgMistCol, 0));
      this.fgMistGrad = mg;
      this.fgMistGradKey = fgMistKey;
    }
    ctx.fillStyle = this.fgMistGrad;
    ctx.fillRect(-16, 560, worldWidth + 32, 36);

    // Soft drifting mist wisps skimming strictly along the lower horizon border
    ctx.fillStyle = fgMistCol;
    const wispCount = Math.min(8, Math.max(4, Math.round(worldWidth / 120)));
    const wispSpan = worldWidth + 240;
    for (let i = 0; i < wispCount; i++) {
      const depth = seededRand(i, 41, seed);
      const wx = wrap(seededRand(i, 43, seed) * wispSpan - fgScroll * (0.72 + depth * 0.18), wispSpan) - 120;
      const wy = 574 + depth * 12 + Math.sin(tick * 0.018 + i * 2.1) * 1.8;
      const rw = 58 + seededRand(i, 47, seed) * 72;
      const rh = 4.5 + depth * 4;
      ctx.globalAlpha = 0.06 + (1 - depth) * 0.05;
      ctx.beginPath();
      ctx.ellipse(wx, wy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Subtle grounding shadow along the bottom edge before close foreground silhouettes
    if (!this.waterDepthGrad) {
      const grad = ctx.createLinearGradient(0, 566, 0, WORLD_HEIGHT + 2);
      grad.addColorStop(0, 'rgba(6, 4, 14, 0)');
      grad.addColorStop(1, 'rgba(6, 4, 14, 0.36)');
      this.waterDepthGrad = grad;
    }
    ctx.fillStyle = this.waterDepthGrad;
    ctx.fillRect(-16, 566, worldWidth + 32, 36);

    // 3. True FG_SCROLL_SPEED (1.18x) realm-matched foreground silhouette framing (strictly y >= 558)
    const stageSpan = FG_STAGE_SPAN;
    const slotW = 84;
    const startIdx = Math.floor(fgScroll / slotW) - 2;
    const endIdx = Math.ceil((fgScroll + worldWidth) / slotW) + 2;

    const surfaceAtSlot = (idx: number): SurfaceKind => {
      const slotStage = Math.max(0, Math.floor((idx * slotW) / stageSpan));
      return getSurfaceKindForArchitecture(getArchitectureForStage(slotStage, seed));
    };

    // 3a. Soft rear contour band (continuous seamless scroll, adds thickness behind sharp front blades/waves)
    ctx.fillStyle = fgMid;
    ctx.globalAlpha = 0.56;
    ctx.beginPath();
    ctx.moveTo(-24, WORLD_HEIGHT + 4);
    for (let x = -24; x <= worldWidth + 40; x += 28) {
      const worldX = x + fgScroll * 0.92;
      const sway = Math.sin(worldX * 0.011 + tick * 0.016) * 2.6 + Math.cos(worldX * 0.023 + seed) * 2.2;
      const baseContourY = activeSurface === 'ocean' || activeSurface === 'river' ? 589 : 587;
      ctx.lineTo(x, baseContourY + sway);
    }
    ctx.lineTo(worldWidth + 40, WORLD_HEIGHT + 4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 3b. Crisp front realm-specific silhouettes (locked to spatial world slots at FG_SCROLL_SPEED)
    for (let i = startIdx; i <= endIdx; i++) {
      const rawPx = i * slotW - fgScroll;
      const px = rawPx + slotJitterX(i, 211, seed, 16);
      const surf = surfaceAtSlot(i);
      const r0 = seededRand(i, 223, seed);
      const r1 = seededRand(i, 227, seed);
      const r2 = seededRand(i, 229, seed);

      if (surf === 'ocean') {
        // Sculpted rolling ocean swells with gentle asymmetrical wave faces & delicate foam crests
        const bob = Math.sin(tick * 0.032 + i * 1.3) * 2.6;
        const wSpan = 62 + r0 * 28;
        const crestY = 582 - r1 * 8 + bob;
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(rawPx - wSpan, WORLD_HEIGHT + 4);
        ctx.quadraticCurveTo(rawPx - wSpan * 0.25, crestY + 12, rawPx + 6, crestY);
        ctx.quadraticCurveTo(rawPx + wSpan * 0.42, crestY + 14, rawPx + wSpan, WORLD_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();

        // Delicate rim highlight tracing the rolling swell crest
        ctx.strokeStyle = fgRim;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = nightAlpha > 0.45 ? 0.2 : 0.28;
        ctx.beginPath();
        ctx.moveTo(rawPx - wSpan * 0.45, crestY + 9);
        ctx.quadraticCurveTo(rawPx - 2, crestY + 0.5, rawPx + wSpan * 0.24, crestY + 6.5);
        ctx.stroke();

        // Subtle spray break highlight on taller swells
        if (r2 > 0.62) {
          ctx.fillStyle = fgRim;
          ctx.globalAlpha = nightAlpha > 0.45 ? 0.14 : 0.2;
          ctx.beginPath();
          ctx.ellipse(rawPx + 8, crestY - 1.5, 4.5, 1.3, -0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (surf === 'river') {
        // Calm drifting water base with organic clusters of tall swaying reeds, cattails & resting lily pads
        const bankRise = 591 + Math.sin(i * 0.9 + seed) * 2.5;
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.moveTo(rawPx - slotW * 0.62, WORLD_HEIGHT + 4);
        ctx.quadraticCurveTo(rawPx, bankRise - 2, rawPx + slotW * 0.62, WORLD_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();

        if (r0 > 0.36) {
          const bladeCount = 3 + Math.floor(r1 * 4);
          ctx.strokeStyle = fgDeep;
          ctx.fillStyle = fgDeep;
          for (let b = 0; b < bladeCount; b++) {
            const br = seededRand(i * 7 + b, 233, seed);
            const bx = px + (b - (bladeCount - 1) * 0.5) * 6.5 + (br - 0.5) * 4;
            const h = 16 + br * 20; // Peak stays >= 564, well below DRAGON_MAX_Y=548
            const lean = (br - 0.48) * 14 + Math.sin(tick * 0.036 + i * 1.1 + b * 0.7) * 3.8;
            const tipX = bx + lean;
            const tipY = Math.max(560, WORLD_HEIGHT + 2 - h);

            ctx.lineWidth = 1.9 + (1 - br) * 0.9;
            ctx.globalAlpha = 0.88;
            ctx.beginPath();
            ctx.moveTo(bx, WORLD_HEIGHT + 3);
            ctx.quadraticCurveTo(bx + lean * 0.32, WORLD_HEIGHT - h * 0.52, tipX, tipY);
            ctx.stroke();

            // Occasional cattail silhouette head on taller reeds
            if (b === 1 && r2 > 0.52) {
              ctx.lineWidth = 3.8;
              ctx.beginPath();
              ctx.moveTo(bx + lean * 0.64, tipY + 10);
              ctx.lineTo(bx + lean * 0.82, tipY + 4.5);
              ctx.stroke();
            }
          }
        } else {
          // Flat calm lily pad silhouettes gliding along the dark foreground waterline
          const padX = px;
          const padY = 591 + Math.sin(tick * 0.025 + i) * 0.9;
          ctx.fillStyle = fgDeep;
          ctx.globalAlpha = 0.82;
          ctx.beginPath();
          ctx.ellipse(padX, padY, 10 + r1 * 6, 2.2, 0, 0.22, Math.PI * 2 - 0.22);
          ctx.lineTo(padX, padY);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = fgRim;
          ctx.lineWidth = 0.9;
          ctx.globalAlpha = 0.2;
          ctx.beginPath();
          ctx.moveTo(padX - 11, padY + 1.5);
          ctx.lineTo(padX + 12, padY + 1.5);
          ctx.stroke();
        }
      } else if (surf === 'meadow') {
        // Layered rolling grass bank + graceful curved bowing grass blades & occasional seed plumes
        const moundH = 12 + r0 * 8;
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(rawPx - slotW * 0.66, WORLD_HEIGHT + 4);
        ctx.quadraticCurveTo(rawPx + (r1 - 0.5) * 20, WORLD_HEIGHT - moundH, rawPx + slotW * 0.66, WORLD_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();

        const tuftCount = r2 > 0.22 ? 4 + Math.floor(r1 * 4) : 2;
        ctx.fillStyle = fgDeep;
        for (let b = 0; b < tuftCount; b++) {
          const br = seededRand(i * 11 + b, 239, seed);
          const bx = px + (b - (tuftCount - 1) * 0.5) * 7.5 + (br - 0.5) * 3.5;
          const h = 14 + br * 22; // Max tip >= 564
          const wave = Math.sin(tick * 0.034 + (bx + fgScroll) * 0.015) * 4.2;
          const tipX = bx + (br - 0.45) * 14 + wave;
          const tipY = Math.max(560, WORLD_HEIGHT + 2 - h);

          // Crisp tapered grass blade silhouette
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(bx - 2.3, WORLD_HEIGHT + 3);
          ctx.quadraticCurveTo(bx + (tipX - bx) * 0.35 - 0.9, WORLD_HEIGHT - h * 0.5, tipX, tipY);
          ctx.quadraticCurveTo(bx + (tipX - bx) * 0.35 + 1.1, WORLD_HEIGHT - h * 0.5, bx + 2.3, WORLD_HEIGHT + 3);
          ctx.closePath();
          ctx.fill();

          // Rare delicate backlit seed-plume dot on tall meadow stalks
          if (b === 0 && r0 > 0.66 && br > 0.45) {
            ctx.fillStyle = fgRim;
            ctx.globalAlpha = 0.22;
            ctx.beginPath();
            ctx.ellipse(tipX, tipY, 2.2, 3.6, 0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = fgDeep;
          }
        }
      } else if (surf === 'desert') {
        // Wind-carved sweeping asymmetric foreground dune ridges with matte shadowed crest line
        const duneH = 14 + r0 * 14;
        const wSpan = 74 + r1 * 24;
        const crestX = rawPx + (r2 - 0.5) * 28;
        const crestY = WORLD_HEIGHT - duneH;
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(rawPx - wSpan, WORLD_HEIGHT + 4);
        ctx.quadraticCurveTo(crestX - wSpan * 0.28, crestY + duneH * 0.38, crestX, crestY);
        ctx.quadraticCurveTo(crestX + wSpan * 0.36, crestY + duneH * 0.55, rawPx + wSpan, WORLD_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();

        // Subtle windward sand-ridge highlight
        ctx.strokeStyle = fgRim;
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = nightAlpha > 0.45 ? 0.14 : 0.22;
        ctx.beginPath();
        ctx.moveTo(rawPx - wSpan * 0.55, crestY + duneH * 0.66);
        ctx.quadraticCurveTo(crestX - wSpan * 0.22, crestY + duneH * 0.26, crestX, crestY + 0.5);
        ctx.stroke();

        // Sparse dry desert scrub blades
        if (r2 > 0.68) {
          ctx.strokeStyle = fgDeep;
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.85;
          const sx = crestX - 6;
          const sy = crestY + 6;
          for (let s = -1; s <= 1; s++) {
            const lean = s * 6 + Math.sin(tick * 0.03 + i + s) * 1.6;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.quadraticCurveTo(sx + lean * 0.5, sy - 6, sx + lean, sy - 11 - (s === 0 ? 3 : 0));
            ctx.stroke();
          }
        }
      } else if (surf === 'ice') {
        // Faceted angular drifting glacier ice floes & low crystalline edge shards
        const bob = Math.sin(tick * 0.02 + i * 1.7) * 1.3;
        const floeW = 36 + r0 * 24;
        const peakH = 12 + r1 * 18; // Peak stays >= 570
        const baseY = WORLD_HEIGHT + 4;
        const topY = WORLD_HEIGHT - peakH + bob;
        const apexX = px + (r2 - 0.5) * 14;

        // Shadowed full shard
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(px - floeW, baseY);
        ctx.lineTo(px - floeW * 0.58, topY + peakH * 0.42);
        ctx.lineTo(apexX, topY);
        ctx.lineTo(px + floeW * 0.54, topY + peakH * 0.36);
        ctx.lineTo(px + floeW, baseY);
        ctx.closePath();
        ctx.fill();

        // Lighter left crystalline bevel facet
        ctx.fillStyle = blendRgb(fgMid, fgRim, 0.32);
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.moveTo(px - floeW, baseY);
        ctx.lineTo(px - floeW * 0.58, topY + peakH * 0.42);
        ctx.lineTo(apexX, topY);
        ctx.lineTo(apexX - 4, baseY);
        ctx.closePath();
        ctx.fill();

        // Crisp subtle icy rim line
        ctx.strokeStyle = fgRim;
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.moveTo(px - floeW * 0.58, topY + peakH * 0.42);
        ctx.lineTo(apexX, topY);
        ctx.lineTo(px + floeW * 0.54, topY + peakH * 0.36);
        ctx.stroke();
      } else {
        // Lava: stepped dark obsidian basalt crags with restrained deep seam ember glow
        const cragW = 46 + r0 * 24;
        const cragH = 14 + r1 * 16; // Peak stays >= 570
        const flatTop = WORLD_HEIGHT - cragH;
        ctx.fillStyle = fgDeep;
        ctx.globalAlpha = 0.94;
        ctx.beginPath();
        ctx.moveTo(rawPx - cragW, WORLD_HEIGHT + 4);
        ctx.lineTo(rawPx - cragW * 0.56, flatTop + 7);
        ctx.lineTo(rawPx - cragW * 0.24, flatTop);
        ctx.lineTo(rawPx + cragW * 0.18, flatTop + 2);
        ctx.lineTo(rawPx + cragW * 0.52, flatTop + 9);
        ctx.lineTo(rawPx + cragW, WORLD_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();

        // Subtle warm hairline fissure tucked deep near the bottom seam
        if (r2 > 0.46) {
          const pulse = 0.12 + Math.sin(tick * 0.045 + i * 2.1) * 0.05;
          ctx.strokeStyle = '#ff8b42';
          ctx.lineWidth = 1.25;
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.moveTo(rawPx - 14, WORLD_HEIGHT - 4);
          ctx.lineTo(rawPx + 2, WORLD_HEIGHT - 7);
          ctx.lineTo(rawPx + 18, WORLD_HEIGHT - 3);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // 4. Seamless deep lower continuation below y=600 (tall phones / notched viewports)
    if (waterPadBottom > 0) {
      const extKey = `${surfaceBase}|${fgDeep}|${Math.round(waterPadBottom)}`;
      if (!this.extGrad || this.extGradKey !== extKey) {
        const topWater = blendRgb(surfaceBase, 'rgb(8,5,18)', 0.28);
        const deepWater = blendRgb(fgDeep, 'rgb(4,3,10)', 0.84);
        const eg = ctx.createLinearGradient(0, WORLD_HEIGHT - 2, 0, WORLD_HEIGHT + waterPadBottom + 16);
        eg.addColorStop(0, topWater);
        eg.addColorStop(1, deepWater);
        this.extGrad = eg;
        this.extGradKey = extKey;
      }
      ctx.fillStyle = this.extGrad;
      ctx.fillRect(-16, WORLD_HEIGHT - 2, worldWidth + 32, waterPadBottom + 20);

      // Subtle layered undulating contour bands inside the deep margin (curved, never flat boxes)
      const span = worldWidth + 220;
      const topY = WORLD_HEIGHT + 4;
      const bandH = Math.max(10, waterPadBottom - 4);
      const driftAccent = blendRgb(biome.palette.landFar, biome.palette.low, 0.2 + dl * 0.14);
      const ridgeAccent = blendRgb(biome.palette.landNear, biome.palette.landFar, 0.42 + dl * 0.14);

      const bandLayers = Math.min(4, Math.max(2, Math.round(waterPadBottom / 38)));
      for (let l = 0; l < bandLayers; l++) {
        const t = (l + 1) / (bandLayers + 1);
        const ly = topY + t * bandH;
        const speed = fgScroll * (1.06 + l * 0.14);
        ctx.fillStyle = l % 2 === 0 ? fgDeep : blendRgb(fgDeep, surfaceBase, 0.16);
        ctx.globalAlpha = 0.28 + t * 0.24;
        ctx.beginPath();
        ctx.moveTo(-24, WORLD_HEIGHT + waterPadBottom + 20);
        for (let x = -24; x <= worldWidth + 40; x += 36) {
          const wave = Math.sin((x + speed) * (0.011 + l * 0.002) + l * 1.9 + seed) * (3.5 + l * 1.4);
          ctx.lineTo(x, ly + wave);
        }
        ctx.lineTo(worldWidth + 40, WORLD_HEIGHT + waterPadBottom + 20);
        ctx.closePath();
        ctx.fill();
      }

      const glintCount = Math.min(18, Math.max(7, Math.round(worldWidth / 76)));
      for (let i = 0; i < glintCount; i++) {
        const depth = seededRand(i, 71, seed);
        const speed = FG_SCROLL_SPEED * (0.72 + depth * 0.65);
        const x = wrap(seededRand(i, 73, seed) * span - tick * speed, span) - 110;
        const y = topY + depth * (bandH - 5);
        const w = 22 + seededRand(i, 79, seed) * 40;

        if (activeSurface === 'ocean' || activeSurface === 'river' || activeSurface === 'ice') {
          ctx.strokeStyle = driftAccent;
          ctx.lineWidth = activeSurface === 'ice' ? 1.1 : 1.35;
          ctx.globalAlpha = Math.max(0.04, 0.08 + (1 - depth) * 0.11 + Math.sin(tick * 0.036 + i * 1.7) * 0.025);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + w * 0.5, y - (activeSurface === 'ice' ? 0.4 : 2.2), x + w, y);
          ctx.stroke();
        } else if (activeSurface === 'meadow') {
          ctx.strokeStyle = ridgeAccent;
          ctx.lineWidth = 1.3;
          ctx.globalAlpha = 0.12 + (1 - depth) * 0.1;
          ctx.beginPath();
          ctx.moveTo(x, y + 3);
          ctx.quadraticCurveTo(x + w * 0.4, y - 3.5, x + w * 0.6, y - 6);
          ctx.stroke();
        } else if (activeSurface === 'desert') {
          ctx.strokeStyle = driftAccent;
          ctx.lineWidth = 1.25;
          ctx.globalAlpha = 0.08 + (1 - depth) * 0.1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + w * 0.55, y - 2.6, x + w, y + 0.8);
          ctx.stroke();
        } else if (activeSurface === 'lava') {
          const pulse = 0.1 + Math.sin(tick * 0.05 + i * 2.1) * 0.05;
          ctx.strokeStyle = i % 5 === 0 ? '#ff8e47' : ridgeAccent;
          ctx.lineWidth = i % 5 === 0 ? 1.25 : 1.4;
          ctx.globalAlpha = Math.max(0.04, pulse);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w * 0.5, y + (i % 2 === 0 ? -1.8 : 1.8));
          ctx.lineTo(x + w, y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    // 5. Sparse, ultra-subtle close-pass atmospheric motes hugging the bottom rim (y = 564..597)
    const allowPetals = realmSupportsPetals(biome.architecture);
    const allowSnow = realmSupportsSnow(biome.architecture);
    const moteCount = Math.min(9, Math.max(4, Math.round(worldWidth / 96)));
    const moteSpan = worldWidth + 96;
    for (let i = 0; i < moteCount; i++) {
      const mr = seededRand(i, 251, seed);
      const mx = wrap(seededRand(i, 257, seed) * moteSpan - fgScroll * (1.16 + mr * 0.24), moteSpan) - 48;
      const my = 566 + mr * 29 + Math.sin(tick * 0.042 + i * 2.2) * 3.2;
      if (allowPetals && i % 2 === 0) {
        ctx.fillStyle = i % 4 === 0 ? '#ffd6e0' : '#fff0cf';
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.ellipse(mx, my, 3.1, 1.5, tick * 0.03 + i, 0, Math.PI * 2);
        ctx.fill();
      } else if (allowSnow) {
        ctx.fillStyle = '#e8f1ff';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(mx, my, 1.3 + mr * 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeSurface === 'lava') {
        ctx.fillStyle = '#ff9852';
        ctx.globalAlpha = 0.22 + Math.sin(tick * 0.08 + i) * 0.06;
        ctx.beginPath();
        ctx.arc(mx, my - (tick * 0.35 + i * 11) % 24, 1.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeSurface === 'ocean' || activeSurface === 'river' || activeSurface === 'desert') {
        ctx.fillStyle = fgRim;
        ctx.globalAlpha = nightAlpha > 0.45 ? 0.11 : 0.16;
        ctx.beginPath();
        ctx.ellipse(mx, my, activeSurface === 'desert' ? 2.6 : 1.6, 1.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private getSurfaceBandColor(biome: ActiveBiome, kind: SurfaceKind): string {
    return getUnifiedSurfaceColor(biome.palette, kind);
  }

  /** Shared minimalist waterline wake & faint rippled inverted reflection for water-borne elements. */
  private drawWaterlineAndReflection(
    ctx: CanvasRenderingContext2D,
    x: number,
    waterY: number,
    halfWidth: number,
    reflHeight: number,
    color: string,
    highlightCol: string,
    tick: number,
    phase: number,
    options?: { wake?: boolean; reflection?: boolean; glowX?: number; glowColor?: string; wakeWidthScale?: number }
  ): void {
    const wake = options?.wake ?? true;
    const reflection = options?.reflection ?? true;
    const wakeScale = options?.wakeWidthScale ?? 1;
    const prevAlpha = ctx.globalAlpha;

    // 1. Faint inverted rippled silhouette below the waterline (clamped inside the water band)
    if (reflection && reflHeight > 0) {
      ctx.fillStyle = color;
      const slices = 3;
      const maxSpan = Math.min(reflHeight, Math.max(4, 599 - waterY));
      for (let s = 0; s < slices; s++) {
        const t = (s + 0.5) / slices;
        const sliceW = halfWidth * 2 * (1 - t * 0.42);
        const sway = Math.sin(tick * 0.045 + phase + s * 1.4) * (1.2 + t * 1.4);
        const sy = waterY + 2 + t * maxSpan;
        ctx.globalAlpha = prevAlpha * (0.28 - t * 0.16);
        ctx.fillRect(x - sliceW * 0.5 + sway, sy, sliceW, 2.2);
      }
    }

    // 2. Optional warm lantern reflection streak rippling beneath lit bows/windows
    if (options?.glowColor) {
      const gx = options.glowX ?? x;
      ctx.fillStyle = options.glowColor;
      for (let g = 0; g < 2; g++) {
        const gw = (12 - g * 4) + Math.sin(tick * 0.07 + phase + g) * 2;
        const gy = waterY + 2.5 + g * 4.5;
        ctx.globalAlpha = prevAlpha * (0.38 - g * 0.16);
        ctx.fillRect(gx - gw * 0.5, gy, gw, 1.5);
      }
    }

    // 3. Crisp minimalist hairline waterline wake
    if (wake) {
      const ww = halfWidth * wakeScale;
      ctx.strokeStyle = highlightCol;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = prevAlpha * 0.36;
      ctx.beginPath();
      ctx.moveTo(x - ww, waterY + 0.5);
      ctx.quadraticCurveTo(x, waterY + 1.5 + Math.sin(tick * 0.05 + phase) * 0.4, x + ww, waterY + 0.5);
      ctx.stroke();

      // Subtle trailing ripple dash behind moving hull
      ctx.globalAlpha = prevAlpha * 0.2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - ww * 1.28, waterY + 3.2);
      ctx.lineTo(x - ww * 0.65, waterY + 3.2);
      ctx.stroke();
    }

    ctx.globalAlpha = prevAlpha;
  }

  private traceWorldLockedMountainPath(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    scrollX: number,
    seed: number,
    worldStep: number
  ): void {
    const startWx = Math.floor((scrollX - 24) / worldStep) * worldStep;
    const endWx = Math.ceil((scrollX + worldWidth + 32) / worldStep) * worldStep;

    ctx.beginPath();
    ctx.moveTo(startWx - scrollX, WORLD_HEIGHT + 4);

    for (let wx = startWx; wx <= endWx; wx += worldStep) {
      ctx.lineTo(wx - scrollX, sampleFarMountainY(wx, seed));

      // Inject exact peak apexes for sharp-ridged realms so tips never wobble or clip between grid steps
      const peakInfo = getSharpPeakInfo(wx, seed);
      if (peakInfo !== null) {
        const nextWx = wx + worldStep;
        const baseCell = Math.floor(wx / peakInfo.step);
        for (let c = baseCell; c <= baseCell + 1; c++) {
          const offsetRatio = peakInfo.skewed ? 0.42 + seededRand(c, 13, seed) * 0.16 : 0.5;
          const apexWx = (c + offsetRatio) * peakInfo.step;
          if (apexWx > wx && apexWx < nextWx) {
            ctx.lineTo(apexWx - scrollX, sampleFarMountainY(apexWx, seed));
          }
        }
      }
    }

    ctx.lineTo(endWx - scrollX, WORLD_HEIGHT + 4);
    ctx.closePath();
  }

  private drawFarMountains(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome
  ): void {
    const sky = biome.palette;
    const far = tick * FAR_SCROLL_SPEED;
    const mountainKey = `${sky.landFar}|${sky.mid}|${sky.low}`;
    if (!this.mountainGrad || this.mountainGradKey !== mountainKey) {
      const grad = ctx.createLinearGradient(0, 300, 0, 580);
      grad.addColorStop(0, blendRgb(sky.mid, sky.landFar, 0.56));
      grad.addColorStop(1, sky.landFar);
      this.mountainGrad = grad;
      this.mountainGradKey = mountainKey;
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = this.mountainGrad;
    this.traceWorldLockedMountainPath(ctx, worldWidth, far, seed, worldWidth <= 440 ? 8 : 6);
    ctx.fill();

    // Soft mist fade gently separating far mountains from midground ridges (zero-alpha stops match active hue)
    if (!this.mistGrad || this.mistGradKey !== biome.mistTint) {
      const [mr, mg, mb] = parseRgb(biome.mistTint);
      const mistZero = `rgba(${mr}, ${mg}, ${mb}, 0)`;
      const grad = ctx.createLinearGradient(0, 456, 0, 584);
      grad.addColorStop(0, mistZero);
      grad.addColorStop(0.66, biome.mistTint);
      grad.addColorStop(1, mistZero);
      this.mistGrad = grad;
      this.mistGradKey = biome.mistTint;
    }
    ctx.fillStyle = this.mistGrad;
    ctx.globalAlpha = 0.68;
    ctx.fillRect(-16, 456, worldWidth + 32, 128);
    ctx.globalAlpha = 1;
  }

  private drawMidgroundRidges(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome
  ): void {
    const sky = biome.palette;
    const midScroll = tick * MID_SCROLL_SPEED;
    const step = worldWidth <= 440 ? 10 : 8;
    const startWx = Math.floor((midScroll - 24) / step) * step;
    const endWx = Math.ceil((midScroll + worldWidth + 32) / step) * step;

    const midKey = `${sky.landFar}|${sky.landNear}`;
    if (!this.midMountainGrad || this.midMountainGradKey !== midKey) {
      const grad = ctx.createLinearGradient(0, 492, 0, 578);
      grad.addColorStop(0, blendRgb(sky.landFar, sky.landNear, 0.34));
      grad.addColorStop(1, blendRgb(sky.landFar, sky.landNear, 0.66));
      this.midMountainGrad = grad;
      this.midMountainGradKey = midKey;
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = this.midMountainGrad;
    ctx.beginPath();
    ctx.moveTo(startWx - midScroll, WORLD_HEIGHT + 4);
    for (let wx = startWx; wx <= endWx; wx += step) {
      ctx.lineTo(wx - midScroll, sampleMidgroundWorldY(wx, seed));
    }
    ctx.lineTo(endWx - midScroll, WORLD_HEIGHT + 4);
    ctx.closePath();
    ctx.fill();
  }

  /** Smooth, seamlessly stitched ground ridge across adjacent world slots (replaces floating wire-outlined ellipses). */
  private drawNearGroundBank(
    ctx: CanvasRenderingContext2D,
    rawPx: number,
    stepNear: number,
    i: number,
    seed: number,
    fillCol: string,
    baseY: number,
    minLift: number,
    amp: number
  ): void {
    const hL = minLift + seededRand(i, 191, seed) * amp;
    const hR = minLift + seededRand(i + 1, 191, seed) * amp;
    const hM = (hL + hR) * 0.5 + (seededRand(i, 193, seed) - 0.5) * amp * 0.45;
    const xL = rawPx - stepNear * 0.5 - 0.6;
    const xR = rawPx + stepNear * 0.5 + 0.6;
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(xL, baseY + 6);
    ctx.lineTo(xL, baseY - hL);
    ctx.quadraticCurveTo(rawPx, baseY - hM, xR, baseY - hR);
    ctx.lineTo(xR, baseY + 6);
    ctx.closePath();
    ctx.fill();
  }

  /** Painterly scalloped evergreen spruce/pine tree with curved drooping boughs (no raw triangle stacks). */
  private drawPainterlyPine(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    height: number,
    width: number,
    color: string,
    _highlightCol: string,
    _snowRim = false
  ): void {
    ctx.fillStyle = color;
    ctx.fillRect(x - 1.8, baseY - 12, 3.6, 15);
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers;
      const tierY = baseY - 10 - f * (height * 0.68);
      const tierTop = tierY - height * (0.34 - f * 0.045);
      const w = width * (1 - f * 0.56);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, tierTop);
      ctx.quadraticCurveTo(x - w * 0.42, tierY - (tierY - tierTop) * 0.3, x - w, tierY);
      ctx.quadraticCurveTo(x - w * 0.32, tierY - 3, x, tierY - 1);
      ctx.quadraticCurveTo(x + w * 0.32, tierY - 3, x + w, tierY);
      ctx.quadraticCurveTo(x + w * 0.42, tierY - (tierY - tierTop) * 0.3, x, tierTop);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** Painterly slender birch tree with delicate forked branches & airy layered canopy (replaces egg-on-a-stick). */
  private drawPainterlyBirch(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    height: number,
    spread: number,
    color: string,
    _highlightCol: string,
    seed: number,
    idx: number
  ): void {
    const lean = (seededRand(idx, 197, seed) - 0.5) * 6;
    const crownY = baseY - height;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY + 2);
    ctx.quadraticCurveTo(x + lean * 0.4, baseY - height * 0.5, x + lean, crownY + 8);
    ctx.stroke();

    // Fine fork twigs
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.72, crownY + 22);
    ctx.lineTo(x + lean - spread * 0.52, crownY + 10);
    ctx.moveTo(x + lean * 0.8, crownY + 18);
    ctx.lineTo(x + lean + spread * 0.48, crownY + 9);
    ctx.stroke();

    // Airy organic layered canopy clusters (separate paths avoid bridge artifacts)
    ctx.fillStyle = color;
    const cx = x + lean;
    ctx.beginPath();
    ctx.ellipse(cx, crownY + 3, spread * 0.58, spread * 0.42, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - spread * 0.44, crownY + 8, spread * 0.36, spread * 0.28, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + spread * 0.44, crownY + 7, spread * 0.38, spread * 0.26, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + spread * 0.08, crownY - spread * 0.24, spread * 0.32, spread * 0.25, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Painterly broadleaf tree with tapered trunk and multi-lobe cloud crown (replaces single-circle lollipops). */
  private drawPainterlyBroadleaf(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    trunkH: number,
    spread: number,
    color: string,
    _highlightCol: string,
    canopyTint?: string
  ): void {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 3.2, baseY + 2);
    ctx.quadraticCurveTo(x - 1.8, baseY - trunkH * 0.55, x - 1.4, baseY - trunkH);
    ctx.lineTo(x + 1.4, baseY - trunkH);
    ctx.quadraticCurveTo(x + 1.8, baseY - trunkH * 0.55, x + 3.2, baseY + 2);
    ctx.closePath();
    ctx.fill();

    const cy = baseY - trunkH;
    ctx.fillStyle = canopyTint ?? color;
    ctx.beginPath();
    ctx.ellipse(x, cy, spread * 0.66, spread * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - spread * 0.52, cy + spread * 0.14, spread * 0.44, spread * 0.32, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + spread * 0.52, cy + spread * 0.12, spread * 0.42, spread * 0.31, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - spread * 0.12, cy - spread * 0.28, spread * 0.38, spread * 0.28, 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawDatePalm(
    ctx: CanvasRenderingContext2D,
    px: number,
    height: number,
    sway: number,
    color: string
  ): void {
    const topX = px + sway + 8;
    const topY = 568 - height;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, 574);
    ctx.quadraticCurveTo(px + 6 + sway * 0.4, 572 - height * 0.52, topX, topY);
    ctx.stroke();

    ctx.fillStyle = color;
    const angles = [-2.6, -2.05, -1.2, -0.5, 0.12, 0.58];
    for (const ang of angles) {
      const len = 16 + (Math.abs(Math.sin(ang)) > 0.7 ? 4 : 0);
      const ex = topX + Math.cos(ang) * len;
      const ey = topY + Math.sin(ang) * len + 4;
      const cx = topX + Math.cos(ang) * len * 0.55;
      const cy = topY + Math.sin(ang) * len * 0.55 - 4;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.quadraticCurveTo(cx, cy + 5, topX, topY + 2);
      ctx.fill();
    }
  }

  private drawOceanDolphinsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    waterColor: string,
    highlightColor: string
  ): void {
    // Sculpted rolling ocean swell crest fading softly into the water color below
    const swellPhase = tick * 0.035 + i * 1.1;
    const crestAmp = 0.72 + seededRand(i, 71, seed) * 0.56;
    const crestY = 569 + Math.sin(swellPhase) * 2.4;
    const swellGrad = ctx.createLinearGradient(0, crestY - 9 * crestAmp, 0, 586);
    swellGrad.addColorStop(0, blendRgb(waterColor, landNear, 0.36));
    swellGrad.addColorStop(1, waterColor);
    ctx.fillStyle = swellGrad;
    ctx.beginPath();
    ctx.moveTo(px - 48, 586);
    ctx.quadraticCurveTo(px - 10, crestY - 9 * crestAmp, px + 14, crestY - 1);
    ctx.quadraticCurveTo(px + 34, crestY + 4, px + 54, 586);
    ctx.closePath();
    ctx.fill();

    // Soft sea-foam rim highlight along wave crest
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.moveTo(px - 32, crestY - 1);
    ctx.quadraticCurveTo(px - 8, crestY - 8 * crestAmp, px + 16, crestY - 1);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Graceful jumping dolphin arcing cleanly out of the ocean surface
    if (shouldPlaceHero(i, 73, seed, 0.68, 2)) {
      const period = 165;
      const phaseOffset = Math.floor(seededRand(i, 74, seed) * period);
      const local = (tick + phaseOffset) % period;
      const activeDur = 76;

      if (local < activeDur) {
        const t = local / activeDur; // 0..1 across jump arc
        const arcSpan = 56 + seededRand(i, 76, seed) * 18;
        const arcH = 42 + seededRand(i, 75, seed) * 18;
        const dx = px - arcSpan * 0.5 + t * arcSpan;
        const dy = 574 - Math.sin(t * Math.PI) * arcH;
        const vx = arcSpan;
        const vy = -Math.PI * arcH * Math.cos(t * Math.PI);
        const angle = Math.atan2(vy, vx);
        const dolphinCol = blendRgb(landNear, this.sceneHighlightCol, 0.24);

        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(angle);
        ctx.fillStyle = dolphinCol;
        ctx.beginPath();
        ctx.moveTo(-18, 1);
        ctx.quadraticCurveTo(-5, -8, 12, -3.5);
        ctx.quadraticCurveTo(18, -1.2, 22, 1);
        ctx.quadraticCurveTo(16, 4.5, 6, 4.5);
        ctx.quadraticCurveTo(-8, 4.5, -18, 1);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.quadraticCurveTo(-6, -13, -10.5, -11.5);
        ctx.quadraticCurveTo(-8, -6.5, -7, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-16, 1);
        ctx.lineTo(-24, -5.5);
        ctx.lineTo(-21, 1);
        ctx.lineTo(-24, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(-6, 3.5);
        ctx.quadraticCurveTo(6, 3.5, 16, 1.5);
        ctx.stroke();
        ctx.restore();

        // Delicate water splash droplets, expanding surface rings & faint inverted reflection
        const reflScale = Math.max(0.25, 1 - Math.sin(t * Math.PI) * 0.75);
        this.drawWaterlineAndReflection(
          ctx,
          dx,
          574.5,
          13 * reflScale,
          8 * reflScale,
          dolphinCol,
          highlightColor,
          tick,
          i * 1.1,
          { wake: false, reflection: true }
        );
        const splashProgress = t < 0.28 ? t / 0.28 : t > 0.72 ? (t - 0.72) / 0.28 : -1;
        if (splashProgress >= 0) {
          const sx = t < 0.28 ? px - arcSpan * 0.5 : px + arcSpan * 0.5;
          ctx.strokeStyle = highlightColor;
          ctx.lineWidth = 1.2;
          ctx.globalAlpha = (1 - splashProgress) * 0.52;
          ctx.beginPath();
          ctx.ellipse(sx, 575, 8 + splashProgress * 18, 1.8 + splashProgress * 2.2, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = highlightColor;
          ctx.globalAlpha = (1 - splashProgress) * 0.65;
          for (let d = -2; d <= 2; d++) {
            const dropX = sx + d * (6 + splashProgress * 9);
            const dropY = 574 - Math.sin(splashProgress * Math.PI) * (10 + (2 - Math.abs(d)) * 4);
            ctx.beginPath();
            ctx.arc(dropX, dropY, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  private drawAfricanSavannaSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string
  ): void {
    const baseY = 576;
    const sc = slotScale(i, 76, seed, 0.88, 1.16);
    const isGiraffe = shouldPlaceHero(i, 77, seed, 0.76, 2);
    const isElephant = !isGiraffe && shouldPlaceHero(i, 78, seed, 0.78, 2);
    const roll = seededRand(i, 79, seed);

    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 7);

    if (isGiraffe) {
      // Realistic giraffe scaled proportionally (~44px tall) beneath tall savanna acacias
      const bob = Math.sin(tick * 0.05 + i) * 1.1;
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 6, baseY - 21, 1.8, 18);
      ctx.fillRect(px - 2.5, baseY - 20, 1.6, 17);
      ctx.fillRect(px + 3, baseY - 21, 1.8, 18);
      ctx.fillRect(px + 6.5, baseY - 20, 1.6, 17);
      ctx.beginPath();
      ctx.ellipse(px + 0.5, baseY - 22, 8.5, 4.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Graceful neck & small head
      ctx.beginPath();
      ctx.moveTo(px + 5.5, baseY - 24);
      ctx.lineTo(px + 10.5, baseY - 45 + bob);
      ctx.lineTo(px + 13.5, baseY - 44.5 + bob);
      ctx.lineTo(px + 9, baseY - 22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px + 14.5, baseY - 45.5 + bob, 4.4, 2.2, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + 11, baseY - 50 + bob, 1.1, 3.8);
      ctx.fillRect(px + 12.8, baseY - 49.5 + bob, 1.1, 3.4);
    } else if (isElephant) {
      // Proportional African elephant silhouette (~28px tall)
      const trunkSwing = Math.sin(tick * 0.04 + i) * 2.2;
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 11, baseY - 19, 4.2, 16);
      ctx.fillRect(px - 4.5, baseY - 17, 3.8, 14);
      ctx.fillRect(px + 4, baseY - 19, 4.2, 16);
      ctx.fillRect(px + 9.5, baseY - 17, 3.6, 14);
      ctx.beginPath();
      ctx.ellipse(px - 1, baseY - 23, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 13, baseY - 25.5, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + 18, baseY - 24);
      ctx.quadraticCurveTo(px + 23 + trunkSwing * 0.4, baseY - 16, px + 20 + trunkSwing, baseY - 9);
      ctx.stroke();
    } else if (roll > 0.66) {
      // Towering sculptural baobab tree (~94-112px tall)
      const bh = 96 * sc;
      const topY = baseY - bh;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 12, baseY);
      ctx.quadraticCurveTo(px - 14, baseY - bh * 0.46, px - 8, topY + 22);
      ctx.lineTo(px - 28, topY + 8);
      ctx.lineTo(px - 23, topY + 3);
      ctx.lineTo(px - 4, topY + 15);
      ctx.lineTo(px + 2, topY + 1);
      ctx.lineTo(px + 7, topY + 14);
      ctx.lineTo(px + 27, topY + 5);
      ctx.lineTo(px + 30, topY + 11);
      ctx.lineTo(px + 10, topY + 24);
      ctx.quadraticCurveTo(px + 15, baseY - bh * 0.44, px + 12, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, topY + 4, 30 * sc, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (roll > 0.28) {
      // Towering flat-topped umbrella acacia tree (~98-118px tall, towering properly over wildlife)
      const ah = 102 * sc;
      const canopyY = baseY - ah;
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, baseY);
      ctx.quadraticCurveTo(px - 5, baseY - ah * 0.55, px + 2, canopyY + 4);
      ctx.moveTo(px - 1, baseY - ah * 0.46);
      ctx.lineTo(px - 26 * sc, canopyY + 6);
      ctx.moveTo(px + 1, baseY - ah * 0.52);
      ctx.lineTo(px + 27 * sc, canopyY + 4);
      ctx.stroke();

      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.ellipse(px, canopyY, 44 * sc, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px - 22 * sc, canopyY + 3.5, 21 * sc, 5.8, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px + 24 * sc, canopyY + 2, 21 * sc, 5.5, 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawEgyptPyramidsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    const litFace = blendRgb(landNear, skyLow, 0.24);
    const isGreatPyramid = shouldPlaceHero(i, 81, seed, 0.68, 2);
    const isSphinx = !isGreatPyramid && shouldPlaceHero(i, 82, seed, 0.76, 2);
    const roll = seededRand(i, 83, seed);

    if (isGreatPyramid) {
      // Monumental Giza pyramid (with occasional companion satellite pyramid tucked behind)
      const sc = slotScale(i, 84, seed, 0.9, 1.15);
      const pW = 86 * sc;
      const pH = 92 * sc;
      if (seededRand(i, 85, seed) > 0.45) {
        const subW = pW * 0.56;
        const subH = pH * 0.58;
        const sx = px + pW * 0.44;
        ctx.fillStyle = blendRgb(landNear, skyLow, 0.12);
        ctx.beginPath();
        ctx.moveTo(sx - subW * 0.55, baseY);
        ctx.lineTo(sx, baseY - subH);
        ctx.lineTo(sx + subW * 0.55, baseY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - pW * 0.55, baseY);
      ctx.lineTo(px, baseY - pH);
      ctx.lineTo(px + pW * 0.55, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = litFace;
      ctx.beginPath();
      ctx.moveTo(px - pW * 0.55, baseY);
      ctx.lineTo(px, baseY - pH);
      ctx.lineTo(px + pW * 0.14, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.3) {
        this.drawGlow(ctx, px - 14, baseY - 6, 9, '#ffc45a', 0.35);
      }
    } else if (isSphinx) {
      // Crouching Great Sphinx silhouette & slender temple obelisk
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 26, baseY);
      ctx.lineTo(px - 22, baseY - 16);
      ctx.quadraticCurveTo(px - 6, baseY - 21, px + 5, baseY - 16);
      ctx.lineTo(px + 10, baseY - 32);
      ctx.quadraticCurveTo(px + 16, baseY - 36, px + 21, baseY - 30);
      ctx.lineTo(px + 23, baseY - 18);
      ctx.lineTo(px + 34, baseY - 8);
      ctx.lineTo(px + 34, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 40, baseY);
      ctx.lineTo(px - 37.8, baseY - 48);
      ctx.lineTo(px - 34.5, baseY - 56);
      ctx.lineTo(px - 31.2, baseY - 48);
      ctx.lineTo(px - 29, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        ctx.fillStyle = '#ffcf6b';
        ctx.fillRect(px - 36, baseY - 54, 3, 4);
      }
    } else if (roll > 0.5) {
      // Nile bank date palm pair scaled gently below monuments
      const sway = Math.sin(tick * 0.02 + i) * 3.2;
      this.drawDatePalm(ctx, px - 12, 34 + seededRand(i, 3, seed) * 14, sway, landNear);
      if (roll > 0.72) {
        this.drawDatePalm(ctx, px + 14, 28 + seededRand(i, 5, seed) * 12, sway * 0.85, landNear);
      }
    } else {
      // Calm wind-swept Nile dune ridge
      const dh = 10 + seededRand(i, 86, seed) * 14;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 50, baseY + 4);
      ctx.quadraticCurveTo(px, baseY - dh, px + 50, baseY + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawMayanAztecSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 5, 9);
    if (shouldPlaceHero(i, 84, seed, 0.7, 2)) {
      // Stepped Mesoamerican pyramid (varied width/tiers)
      const tiers = seededRand(i, 85, seed) > 0.5 ? 4 : 5;
      const tierH = tiers === 5 ? 12 : 14;
      ctx.fillStyle = landNear;
      for (let t = 0; t < tiers; t++) {
        const w = 82 - t * 13;
        const ty = baseY - (t + 1) * tierH;
        ctx.beginPath();
        ctx.moveTo(px - w * 0.54, ty + tierH);
        ctx.lineTo(px - w * 0.44, ty);
        ctx.lineTo(px + w * 0.44, ty);
        ctx.lineTo(px + w * 0.54, ty + tierH);
        ctx.closePath();
        ctx.fill();
      }
      const topY = baseY - tiers * tierH;
      ctx.fillRect(px - 14, topY - 14, 28, 14);
      ctx.fillRect(px - 16, topY - 17, 32, 3.5);
      ctx.fillStyle = blendRgb(landNear, skyLow, 0.22);
      ctx.beginPath();
      ctx.moveTo(px - 9, baseY);
      ctx.lineTo(px - 5, topY);
      ctx.lineTo(px + 5, topY);
      ctx.lineTo(px + 9, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffb84d';
        ctx.fillRect(px - 3, topY - 9, 6, 8);
        this.drawGlow(ctx, px - 12, topY - 16, 10, '#ff9d3b', 0.5);
        this.drawGlow(ctx, px + 12, topY - 16, 10, '#ff9d3b', 0.5);
      }
    } else if (seededRand(i, 86, seed) > 0.56) {
      // Feathery rainforest palms along rolling jungle bank
      const sway = Math.sin(tick * 0.022 + i) * 3.5;
      this.drawDatePalm(ctx, px - 10, 44 + seededRand(i, 3, seed) * 20, sway, landNear);
    } else {
      // Varied dense rounded rainforest canopy cluster
      const hOff = seededRand(i, 88, seed) * 10;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.arc(px - 18, 566 - hOff * 0.4, 18 + seededRand(i, 89, seed) * 8, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 4, 558 - hOff, 24 + seededRand(i, 90, seed) * 10, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 26, 566 - hOff * 0.3, 18 + seededRand(i, 91, seed) * 6, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 42, 566, 88, 14);
    }
  }

  private drawGreekTemplesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 8);
    ctx.fillStyle = landNear;
    if (shouldPlaceHero(i, 86, seed, 0.72, 2)) {
      // Parthenon-inspired columned acropolis temple
      const sc = slotScale(i, 87, seed, 0.88, 1.12);
      const colH = 31 * sc;
      ctx.fillRect(px - 36, baseY - 6, 72, 8);
      ctx.fillRect(px - 32, baseY - 10, 64, 5);
      for (let c = 0; c < 6; c++) {
        const cx = px - 26 + c * 10.4;
        ctx.fillRect(cx - 2.2, baseY - 9 - colH, 4.4, colH);
      }
      const entY = baseY - 14 - colH;
      ctx.fillRect(px - 34, entY, 68, 6);
      ctx.beginPath();
      ctx.moveTo(px - 37, entY);
      ctx.lineTo(px, entY - 16 * sc);
      ctx.lineTo(px + 37, entY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px, baseY - 24, 18, '#ffd27a', 0.36);
      }
    } else if (shouldPlaceHero(i, 88, seed, 0.72, 1)) {
      // Classical ruined stone arch / broken columns
      ctx.fillRect(px - 30, baseY - 36, 10, 38);
      ctx.fillRect(px + 20, baseY - 36, 10, 38);
      ctx.beginPath();
      ctx.moveTo(px - 32, baseY - 36);
      ctx.lineTo(px + 32, baseY - 36);
      ctx.lineTo(px + 32, baseY - 22);
      ctx.lineTo(px + 20, baseY - 22);
      ctx.arc(px, baseY - 22, 20, 0, Math.PI, true);
      ctx.lineTo(px - 32, baseY - 22);
      ctx.closePath();
      ctx.fill();
    } else if (seededRand(i, 89, seed) > 0.28) {
      // Slender dark Mediterranean cypress trees (varied cluster count 1-3)
      const count = 1 + Math.floor(seededRand(i, 90, seed) * 3);
      for (let c = 0; c < count; c++) {
        const cx = px + (c - (count - 1) * 0.5) * 18;
        const ch = 42 + seededRand(i + c * 3, 12, seed) * 28;
        ctx.beginPath();
        ctx.moveTo(cx, baseY - ch);
        ctx.quadraticCurveTo(cx + 8, baseY - ch * 0.4, cx + 4, baseY - 4);
        ctx.lineTo(cx - 4, baseY - 4);
        ctx.quadraticCurveTo(cx - 8, baseY - ch * 0.4, cx, baseY - ch);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(px - 36, baseY - 3, 72, 10);
    }
  }

  private drawAngkorJungleSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    ctx.fillStyle = landNear;
    const baseY = 574;
    if (shouldPlaceHero(i, 89, seed, 0.72, 2)) {
      const sc = slotScale(i, 90, seed, 0.88, 1.16);
      const drawPrang = (cx: number, h: number, w: number) => {
        ctx.fillRect(cx - w * 0.65, baseY - h * 0.45, w * 1.3, h * 0.48);
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.56, baseY - h * 0.45);
        ctx.quadraticCurveTo(cx - w * 0.48, baseY - h * 0.85, cx, baseY - h);
        ctx.quadraticCurveTo(cx + w * 0.48, baseY - h * 0.85, cx + w * 0.56, baseY - h * 0.45);
        ctx.closePath();
        ctx.fill();
      };
      drawPrang(px - 26, 48 * sc, 16);
      drawPrang(px + 26, 48 * sc, 16);
      drawPrang(px, 76 * sc, 22);
      ctx.fillRect(px - 42, baseY - 16, 84, 18);
      if (nightAlpha > 0.22) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 3, baseY - 22, 6, 10);
      }
    } else {
      // Varied lush Khmer jungle canopy
      const cOff = seededRand(i, 91, seed) * 10;
      ctx.beginPath();
      ctx.arc(px - 20, 566 - cOff * 0.4, 18 + seededRand(i, 92, seed) * 6, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 2, 558 - cOff, 22 + seededRand(i, 93, seed) * 8, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 24, 566 - cOff * 0.3, 16 + seededRand(i, 94, seed) * 6, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 42, 566, 86, 12);
    }
  }

  private drawNordicFjordsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isChurch = shouldPlaceHero(i, 90, seed, 0.76, 2);
    const isShip = !isChurch && shouldPlaceHero(i, 91, seed, 0.64, 2);
    if (!isShip) {
      this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 5, 9);
    }

    if (isChurch) {
      // Steep multi-tiered Viking stave church silhouette
      const sc = slotScale(i, 92, seed, 0.9, 1.12);
      ctx.fillRect(px - 18, baseY - 26 * sc, 36, 28 * sc);
      ctx.beginPath();
      ctx.moveTo(px - 26, baseY - 24 * sc);
      ctx.lineTo(px, baseY - 46 * sc);
      ctx.lineTo(px + 26, baseY - 24 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 9, baseY - 56 * sc, 18, 14 * sc);
      ctx.beginPath();
      ctx.moveTo(px - 15, baseY - 52 * sc);
      ctx.lineTo(px, baseY - 76 * sc);
      ctx.lineTo(px + 15, baseY - 52 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1.2, baseY - 84 * sc, 2.4, 10 * sc);
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffd178';
        ctx.fillRect(px - 3, baseY - 14 * sc, 6, 8);
      }
    } else if (isShip) {
      // Viking dragon-prow longship gliding cleanly along the fjord water surface
      const bob = Math.sin(tick * 0.04 + i) * 1.4;
      const sy = 575 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 26, sy - 8);
      ctx.quadraticCurveTo(px - 16, sy + 7, px + 18, sy + 4);
      ctx.quadraticCurveTo(px + 28, sy - 4, px + 26, sy - 14);
      ctx.lineTo(px + 22, sy - 10);
      ctx.quadraticCurveTo(px + 18, sy, px + 10, sy);
      ctx.lineTo(px - 14, sy);
      ctx.quadraticCurveTo(px - 20, sy - 2, px - 22, sy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1, sy - 34, 2.2, 34);
      ctx.beginPath();
      ctx.moveTo(px - 14, sy - 30);
      ctx.quadraticCurveTo(px, sy - 33, px + 14, sy - 30);
      ctx.quadraticCurveTo(px + 18, sy - 19, px + 12, sy - 10);
      ctx.quadraticCurveTo(px, sy - 12, px - 12, sy - 10);
      ctx.quadraticCurveTo(px - 9, sy - 20, px - 14, sy - 30);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.3) {
        this.drawGlow(ctx, px + 18, sy - 6, 9, '#ffbf5e', 0.42);
      }
      this.drawWaterlineAndReflection(
        ctx,
        px,
        579.5,
        24,
        14,
        landNear,
        highlightCol,
        tick,
        i * 1.3,
        { wake: true, reflection: true, glowX: nightAlpha > 0.3 ? px + 18 : undefined, glowColor: nightAlpha > 0.3 ? '#ffbf5e' : undefined }
      );
    } else if (seededRand(i, 93, seed) > 0.26) {
      // Scalloped dark Nordic spruce silhouettes (merged from Nordic Harbor)
      const tCount = seededRand(i, 94, seed) > 0.45 ? 2 : 1;
      for (let t = 0; t < tCount; t++) {
        const tx = px + (tCount === 2 ? -12 + t * 22 : 0);
        const th = 38 + seededRand(i + t * 5, 17, seed) * 28;
        const pw = 14 + seededRand(i + t * 3, 19, seed) * 4;
        this.drawPainterlyPine(ctx, tx, baseY - 2, th, pw, landNear, highlightCol, false);
      }
    }
  }

  private drawIncaAndesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 8);
    ctx.fillStyle = landNear;
    const isCitadel = shouldPlaceHero(i, 93, seed, 0.72, 2);
    const isLlama = !isCitadel && shouldPlaceHero(i, 94, seed, 0.72, 2);

    if (isCitadel) {
      // Grand terraced Andean stone citadel (Machu Picchu, ~64px tall)
      ctx.fillRect(px - 44, baseY - 14, 88, 16);
      ctx.fillRect(px - 34, baseY - 28, 68, 15);
      ctx.fillRect(px - 24, baseY - 40, 48, 13);
      ctx.fillStyle = blendRgb(landNear, skyLow, 0.18);
      ctx.fillRect(px - 44, baseY - 14, 88, 2);
      ctx.fillRect(px - 34, baseY - 28, 68, 2);
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 19, baseY - 53, 17, 13);
      ctx.beginPath();
      ctx.moveTo(px - 21, baseY - 53);
      ctx.lineTo(px - 10.5, baseY - 64);
      ctx.lineTo(px, baseY - 53);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px + 4, baseY - 50, 15, 10);
      ctx.beginPath();
      ctx.moveTo(px + 2, baseY - 50);
      ctx.lineTo(px + 11.5, baseY - 60);
      ctx.lineTo(px + 21, baseY - 50);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 12, baseY - 48, 4, 5);
        ctx.fillRect(px + 9, baseY - 46, 3.5, 4.5);
      }
    } else if (isLlama) {
      // Proportionally scaled (~22px tall) grazing llama on continuous rolling shoulder
      const headDip = Math.sin(tick * 0.03 + i) > 0.4 ? 2.5 : 0;
      ctx.fillRect(px - 5.5, baseY - 14, 1.8, 12);
      ctx.fillRect(px + 3.5, baseY - 14, 1.8, 10);
      ctx.beginPath();
      ctx.ellipse(px, baseY - 15.5, 6.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + 3.8, baseY - 25 + headDip, 2.5, 10 - headDip);
      ctx.beginPath();
      ctx.ellipse(px + 6.4, baseY - 25.5 + headDip, 3.2, 1.8, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + 4.8, baseY - 28.5 + headDip, 1, 3.2);
    } else {
      const kh = 24 + seededRand(i, 95, seed) * 26;
      ctx.beginPath();
      ctx.moveTo(px - 46, baseY + 2);
      ctx.quadraticCurveTo(px, baseY - kh, px + 46, baseY + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawHimalayanMonasteriesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isDzong = shouldPlaceHero(i, 95, seed, 0.72, 2);
    const isStupa = !isDzong && shouldPlaceHero(i, 96, seed, 0.7, 1);

    if (isDzong) {
      // Cliffside whitewashed dzong / monastery silhouette perched on stepped rock
      ctx.beginPath();
      ctx.moveTo(px - 36, baseY + 2);
      ctx.lineTo(px - 28, baseY - 26);
      ctx.lineTo(px + 28, baseY - 26);
      ctx.lineTo(px + 36, baseY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 24, baseY - 26);
      ctx.lineTo(px - 20, baseY - 56);
      ctx.lineTo(px + 20, baseY - 56);
      ctx.lineTo(px + 24, baseY - 26);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 25, baseY - 54);
      ctx.quadraticCurveTo(px, baseY - 68, px + 25, baseY - 54);
      ctx.lineTo(px + 20, baseY - 52);
      ctx.lineTo(px - 20, baseY - 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1.5, baseY - 76, 3, 14);
      ctx.beginPath();
      ctx.arc(px, baseY - 77, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = highlightCol;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(px - 20, baseY - 46, 40, 2);
      ctx.globalAlpha = 1;
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffd166';
        for (let w = -12; w <= 12; w += 8) {
          ctx.fillRect(px + w - 1.8, baseY - 40, 3.6, 5.5);
        }
        ctx.fillRect(px - 2, baseY - 20, 4, 6);
      }
    } else if (isStupa) {
      // Tiered Himalayan stupa with sweeping prayer-flag line
      ctx.fillRect(px - 22, baseY - 12, 44, 14);
      ctx.fillRect(px - 16, baseY - 22, 32, 11);
      ctx.beginPath();
      ctx.arc(px, baseY - 22, 13, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 4, baseY - 41, 8, 8);
      ctx.beginPath();
      ctx.moveTo(px - 5, baseY - 41);
      ctx.lineTo(px, baseY - 62);
      ctx.lineTo(px + 5, baseY - 41);
      ctx.closePath();
      ctx.fill();
      const poleX = px + 34;
      const poleTop = baseY - 34;
      ctx.fillRect(poleX - 1, poleTop, 2.2, 36);
      const sway = Math.sin(tick * 0.045 + i) * 2.5;
      ctx.strokeStyle = highlightCol;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 3, baseY - 50);
      ctx.quadraticCurveTo(px + 18, baseY - 36 + sway, poleX, poleTop + 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const flagCols = ['#4d88ff', '#fff4e0', '#e04f4f', '#3fa876', '#f4c542'];
      for (let f = 0; f < 5; f++) {
        const t = (f + 0.5) / 5.5;
        const fx = (px + 3) * (1 - t) + poleX * t;
        const fy = (baseY - 50) * (1 - t) + (poleTop + 4) * t + Math.sin(t * Math.PI) * (5 + sway * 0.6);
        ctx.fillStyle = flagCols[f];
        ctx.globalAlpha = nightAlpha > 0.55 ? 0.55 : 0.8;
        ctx.fillRect(fx - 2.2, fy, 4.4, 5.2);
      }
      ctx.globalAlpha = 1;
    } else {
      // Craggy rocky ridge shoulder with occasional prayer cairn
      const rh = 16 + seededRand(i, 19, seed) * 26;
      ctx.beginPath();
      ctx.moveTo(px - 44, baseY + 2);
      ctx.quadraticCurveTo(px - 6, baseY - rh, px + 44, baseY + 2);
      ctx.closePath();
      ctx.fill();
      if (seededRand(i, 97, seed) > 0.45) {
        ctx.fillRect(px - 6, baseY - rh - 10, 12, 10);
        ctx.fillRect(px - 1, baseY - rh - 22, 2, 14);
      }
    }
  }

  private drawBosphorusDomesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isMosque = shouldPlaceHero(i, 97, seed, 0.72, 2);
    const isCaique = !isMosque && shouldPlaceHero(i, 99, seed, 0.66, 1);

    if (isMosque) {
      // Grand Ottoman-style central dome, flanking semi-domes, and twin slender minarets
      ctx.fillRect(px - 30, baseY - 24, 60, 26);
      ctx.beginPath();
      ctx.arc(px, baseY - 24, 20, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px - 19, baseY - 22, 10, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 19, baseY - 22, 10, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 1, baseY - 52, 2, 10);
      for (const side of [-1, 1]) {
        const mx = px + side * 31;
        ctx.fillRect(mx - 2.6, baseY - 72, 5.2, 74);
        ctx.fillRect(mx - 4.2, baseY - 54, 8.4, 2.6);
        ctx.beginPath();
        ctx.moveTo(mx - 3, baseY - 72);
        ctx.lineTo(mx, baseY - 90);
        ctx.lineTo(mx + 3, baseY - 72);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.25) {
          this.drawGlow(ctx, mx, baseY - 55, 7, '#ffd166', 0.45);
        }
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        for (let w = -16; w <= 16; w += 8) {
          ctx.fillRect(px + w - 1.8, baseY - 14, 3.6, 6);
        }
      }
    } else if (isCaique) {
      // Graceful Bosphorus caique boat gliding cleanly over the water surface
      const bob = Math.sin(tick * 0.036 + i) * 1.2;
      const by = 576 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 22, by - 5);
      ctx.quadraticCurveTo(px, by + 5, px + 22, by - 5);
      ctx.quadraticCurveTo(px + 20, by, px - 20, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 6, by - 10, 12, 6);
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px + 14, by - 5, 7, '#ffc957', 0.42);
      }
      this.drawWaterlineAndReflection(
        ctx,
        px,
        578.5,
        19,
        10,
        landNear,
        '#d9ecff',
        tick,
        i * 1.1,
        { wake: true, reflection: true, glowX: nightAlpha > 0.25 ? px + 14 : undefined, glowColor: nightAlpha > 0.25 ? '#ffc957' : undefined }
      );
    } else if (seededRand(i, 98, seed) > 0.45) {
      // Waterfront palace colonnade
      ctx.fillRect(px - 34, baseY - 22, 68, 24);
      ctx.fillRect(px - 36, baseY - 24, 72, 3);
      ctx.beginPath();
      ctx.arc(px, baseY - 22, 11, Math.PI, 0);
      ctx.fill();
      if (nightAlpha > 0.15) {
        ctx.fillStyle = '#ffcb66';
        for (let w = -26; w <= 26; w += 10.4) {
          ctx.fillRect(px + w - 2, baseY - 15, 4, 7);
        }
      }
    } else {
      // Quiet cypress-dotted Bosphorus shore terrace
      this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 7);
      for (const cx of [px - 12, px + 14]) {
        ctx.beginPath();
        ctx.ellipse(cx, baseY - 22, 4.5, 19, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawVenetianLagoonSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isCampanile = shouldPlaceHero(i, 100, seed, 0.72, 2);
    const isBridge = !isCampanile && shouldPlaceHero(i, 101, seed, 0.72, 1);
    const isGondola = !isCampanile && !isBridge && shouldPlaceHero(i, 102, seed, 0.64, 1);

    if (isCampanile) {
      // Tall slender Venetian campanile bell tower & adjacent basilica dome
      ctx.fillRect(px - 10, baseY - 70, 16, 72);
      ctx.fillRect(px - 12, baseY - 72, 20, 3);
      ctx.beginPath();
      ctx.moveTo(px - 10, baseY - 72);
      ctx.lineTo(px - 2, baseY - 94);
      ctx.lineTo(px + 6, baseY - 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px + 8, baseY - 22, 26, 24);
      ctx.beginPath();
      ctx.arc(px + 21, baseY - 22, 12, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px + 20, baseY - 40, 2, 8);
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - 6, baseY - 66, 3, 7);
        ctx.fillRect(px - 1, baseY - 66, 3, 7);
        ctx.fillRect(px + 15, baseY - 12, 4, 6);
        ctx.fillRect(px + 23, baseY - 12, 4, 6);
      }
    } else if (isBridge) {
      // Arched stone canal bridge silhouette
      ctx.beginPath();
      ctx.moveTo(px - 36, baseY + 2);
      ctx.lineTo(px - 36, baseY - 10);
      ctx.quadraticCurveTo(px, baseY - 30, px + 36, baseY - 10);
      ctx.lineTo(px + 36, baseY + 2);
      ctx.lineTo(px + 20, baseY + 2);
      ctx.arc(px, baseY + 2, 20, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px, baseY - 22, 8, '#ffc957', 0.4);
      }
    } else if (isGondola) {
      // Gliding gondola cleanly visible on the lagoon surface
      const bob = Math.sin(tick * 0.035 + i) * 1.1;
      const gy = 576 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 26, gy - 8);
      ctx.quadraticCurveTo(px - 14, gy + 5, px + 14, gy + 4);
      ctx.quadraticCurveTo(px + 26, gy - 2, px + 28, gy - 12);
      ctx.lineTo(px + 24, gy - 9);
      ctx.quadraticCurveTo(px + 16, gy - 1, px - 14, gy - 1);
      ctx.quadraticCurveTo(px - 22, gy - 3, px - 26, gy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 12, gy - 18, 3.6, 16);
      ctx.beginPath();
      ctx.arc(px - 10.2, gy - 20, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - 11, gy - 14);
      ctx.lineTo(px - 26, gy + 5);
      ctx.stroke();
      if (nightAlpha > 0.28) {
        this.drawGlow(ctx, px + 20, gy - 5, 7, '#ffcb66', 0.46);
      }
      this.drawWaterlineAndReflection(
        ctx,
        px,
        579.5,
        21,
        11,
        landNear,
        '#d9ecff',
        tick,
        i * 0.9,
        { wake: true, reflection: true, glowX: nightAlpha > 0.28 ? px + 20 : undefined, glowColor: nightAlpha > 0.28 ? '#ffcb66' : undefined }
      );
    } else if (seededRand(i, 103, seed) > 0.35) {
      // Warm Venetian palazzo facade or bricole mooring poles
      if (seededRand(i, 104, seed) > 0.5) {
        const pw = 40 + seededRand(i, 105, seed) * 18;
        const ph = 22 + seededRand(i, 106, seed) * 14;
        ctx.fillRect(px - pw * 0.5, baseY - ph, pw, ph + 2);
        if (nightAlpha > 0.16) {
          ctx.fillStyle = '#ffcb66';
          ctx.fillRect(px - 8, baseY - ph + 6, 4, 6);
          ctx.fillRect(px + 4, baseY - ph + 6, 4, 6);
        }
        this.drawWaterlineAndReflection(ctx, px, 575.5, pw * 0.48, 12, landNear, this.sceneHighlightCol, tick, i, { wake: false, reflection: true });
      } else {
        for (const ox of [-18, -12, 16]) {
          ctx.fillRect(px + ox, baseY - 22, 2.4, 24);
          this.drawWaterlineAndReflection(ctx, px + ox + 1.2, 575.5, 2.6, 10, landNear, this.sceneHighlightCol, tick, i + ox, { wake: true, reflection: true, wakeWidthScale: 1.5 });
        }
      }
    }
  }

  private drawMoroccanKasbahSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 5, 8);
    ctx.fillStyle = landNear;
    const isKasbah = shouldPlaceHero(i, 103, seed, 0.72, 2);
    const roll = seededRand(i, 104, seed);

    if (isKasbah) {
      ctx.fillRect(px - 30, baseY - 30, 60, 32);
      for (const side of [-1, 1]) {
        const tx = px + side * 24;
        ctx.beginPath();
        ctx.moveTo(tx - 10, baseY + 2);
        ctx.lineTo(tx - 7.5, baseY - 56);
        ctx.lineTo(tx + 7.5, baseY - 56);
        ctx.lineTo(tx + 10, baseY + 2);
        ctx.closePath();
        ctx.fill();
        for (let c = -6; c <= 6; c += 6) {
          ctx.fillRect(tx + c - 1.8, baseY - 62, 3.6, 6);
        }
      }
      for (let c = -12; c <= 12; c += 8) {
        ctx.fillRect(px + c - 2, baseY - 35, 4, 5);
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.beginPath();
        ctx.arc(px, baseY - 12, 4.5, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(px - 4.5, baseY - 12, 9, 8);
        ctx.fillRect(px - 26, baseY - 44, 3.5, 5.5);
        ctx.fillRect(px + 22.5, baseY - 44, 3.5, 5.5);
      }
    } else if (roll > 0.54) {
      ctx.fillRect(px - 28, baseY - 20, 26, 22);
      ctx.fillRect(px - 4, baseY - 30, 30, 32);
      ctx.fillRect(px + 10, baseY - 40, 14, 12);
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffcb66';
        ctx.fillRect(px - 18, baseY - 13, 4, 5);
        ctx.fillRect(px + 6, baseY - 22, 4.5, 6);
      }
    } else if (roll > 0.24) {
      const sway = Math.sin(tick * 0.02 + i) * 3;
      this.drawDatePalm(ctx, px - 10, 34 + seededRand(i, 13, seed) * 16, sway, landNear);
      this.drawDatePalm(ctx, px + 12, 26 + seededRand(i, 17, seed) * 14, -sway * 0.7, landNear);
    }
  }

  private drawPolynesianAtollSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isFale = shouldPlaceHero(i, 105, seed, 0.72, 2);
    const isCanoe = !isFale && shouldPlaceHero(i, 106, seed, 0.68, 2);

    if (isFale) {
      ctx.beginPath();
      ctx.ellipse(px, baseY + 2, 42, 10, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 22, baseY - 18, 4, 16);
      ctx.fillRect(px + 18, baseY - 18, 4, 16);
      ctx.fillRect(px - 24, baseY - 8, 48, 6);
      ctx.beginPath();
      ctx.moveTo(px - 30, baseY - 16);
      ctx.quadraticCurveTo(px, baseY - 56, px + 30, baseY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1.5, baseY - 46, 3, 12);
      for (const side of [-1, 1]) {
        const tx = px + side * 34;
        ctx.fillRect(tx - 1.2, baseY - 22, 2.4, 20);
        this.drawGlow(ctx, tx, baseY - 24, nightAlpha > 0.35 ? 12 : 7, '#ffaa44', nightAlpha > 0.35 ? 0.65 : 0.35);
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 8, baseY - 15, 16, 7);
      }
      this.drawWaterlineAndReflection(ctx, px, 575.5, 32, 10, landNear, this.sceneHighlightCol, tick, i, { wake: true, reflection: true, wakeWidthScale: 1.05 });
    } else if (isCanoe) {
      // Outrigger canoe gliding visibly on lagoon surface
      const bob = Math.sin(tick * 0.042 + i) * 1.5;
      const sy = 576 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 24, sy - 4);
      ctx.quadraticCurveTo(px, sy + 5, px + 26, sy - 6);
      ctx.quadraticCurveTo(px + 20, sy - 1, px - 22, sy - 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 2, sy - 4);
      ctx.quadraticCurveTo(px - 12, sy - 32, px + 10, sy - 44);
      ctx.quadraticCurveTo(px + 4, sy - 24, px + 18, sy - 10);
      ctx.closePath();
      ctx.fill();
      this.drawWaterlineAndReflection(ctx, px + 1, 578.5, 22, 11, landNear, this.sceneHighlightCol, tick, i * 1.2, { wake: true, reflection: true });
    } else if (seededRand(i, 107, seed) > 0.32) {
      const sway = Math.sin(tick * 0.022 + i) * 3.8;
      ctx.beginPath();
      ctx.moveTo(px - 28, baseY + 2);
      ctx.quadraticCurveTo(px - 8, baseY - 24, px + 6, baseY - 20);
      ctx.quadraticCurveTo(px + 22, baseY - 12, px + 28, baseY + 2);
      ctx.closePath();
      ctx.fill();
      this.drawDatePalm(ctx, px - 4, 34 + seededRand(i, 23, seed) * 18, sway, landNear);
    }
  }

  private drawMekongVillageSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isStiltHouse = shouldPlaceHero(i, 107, seed, 0.66, 1);
    const isSampan = !isStiltHouse && shouldPlaceHero(i, 108, seed, 0.66, 2);

    if (isStiltHouse) {
      for (let s = -18; s <= 18; s += 12) {
        ctx.fillRect(px + s - 1.5, baseY - 24, 3, 26);
      }
      ctx.fillRect(px - 22, baseY - 40, 44, 18);
      ctx.beginPath();
      ctx.moveTo(px - 28, baseY - 38);
      ctx.quadraticCurveTo(px, baseY - 56, px + 28, baseY - 38);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 12, baseY - 34, 8, 7);
        ctx.fillRect(px + 4, baseY - 34, 8, 7);
        this.drawGlow(ctx, px, baseY - 28, 10, '#ffbd4a', 0.35);
      }
      // Subtle inverted stilt reflections & waterline collars
      for (let s = -18; s <= 18; s += 12) {
        this.drawWaterlineAndReflection(ctx, px + s, 575.5, 2.8, 10, landNear, this.sceneHighlightCol, tick, i + s, { wake: true, reflection: true, wakeWidthScale: 1.4 });
      }
      if (nightAlpha > 0.14) {
        this.drawWaterlineAndReflection(ctx, px, 576.5, 16, 0, landNear, this.sceneHighlightCol, tick, i, { wake: false, reflection: false, glowX: px, glowColor: '#ffbd4a' });
      }
    } else if (isSampan) {
      const bob = Math.sin(tick * 0.038 + i) * 1.3;
      const sy = 575 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 28, sy - 6);
      ctx.quadraticCurveTo(px, sy + 6, px + 28, sy - 7);
      ctx.quadraticCurveTo(px + 20, sy, px - 20, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 6, sy - 12, 4, 10);
      ctx.beginPath();
      ctx.moveTo(px - 11, sy - 12);
      ctx.lineTo(px - 4, sy - 18);
      ctx.lineTo(px + 3, sy - 12);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.2) {
        this.drawGlow(ctx, px + 21, sy - 6, 8, '#ffc957', 0.55);
      }
      this.drawWaterlineAndReflection(
        ctx,
        px,
        578.5,
        24,
        10,
        landNear,
        '#d9ecff',
        tick,
        i * 1.2,
        { wake: true, reflection: true, glowX: nightAlpha > 0.2 ? px + 21 : undefined, glowColor: nightAlpha > 0.2 ? '#ffc957' : undefined }
      );
    } else if (seededRand(i, 109, seed) > 0.28) {
      const sway = Math.sin(tick * 0.019 + i) * 3.2;
      this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 7);
      this.drawDatePalm(ctx, px - 6, 30 + seededRand(i, 31, seed) * 16, sway, landNear);
      this.drawDatePalm(ctx, px + 14, 24 + seededRand(i, 37, seed) * 12, -sway * 0.7, landNear);
    }
  }

  private drawSaltFlatsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const r = seededRand(i, 29, seed);
    ctx.strokeStyle = highlightCol;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - 32, 569);
    ctx.lineTo(px + 32, 569);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (r > 0.78) {
      const h = 10 + seededRand(i, 33, seed) * 10;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 10, 569);
      ctx.lineTo(px - 3, 569 - h);
      ctx.lineTo(px + 3, 569 - h);
      ctx.lineTo(px + 10, 569);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawRedwoodForestSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    seed: number,
    landNear: string,
    _highlightCol: string
  ): void {
    const baseY = 576;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 6, 10);

    const count = seededRand(i, 13, seed) > 0.4 ? 2 : 1;
    for (let t = 0; t < count; t++) {
      const tx = px + (count === 2 ? (t === 0 ? -16 : 16) : 0);
      const trunkW = 7.2 + seededRand(i + t * 5, 17, seed) * 4.5;
      const topY = 446 + seededRand(i + t * 7, 19, seed) * 38;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(tx - trunkW, baseY + 2);
      ctx.quadraticCurveTo(tx - trunkW * 0.72, (baseY + topY) * 0.5, tx - trunkW * 0.52, topY);
      ctx.lineTo(tx + trunkW * 0.52, topY);
      ctx.quadraticCurveTo(tx + trunkW * 0.72, (baseY + topY) * 0.5, tx + trunkW, baseY + 2);
      ctx.closePath();
      ctx.fill();

      // Feathered drooping redwood bough tiers (clean minimalist silhouette)
      ctx.fillStyle = landNear;
      const tiers = 4;
      for (let b = 0; b < tiers; b++) {
        const f = b / (tiers - 1);
        const by = topY - 4 + f * 38;
        const bw = 13 + f * 18;
        const bh = 11 + f * 4;
        ctx.beginPath();
        ctx.moveTo(tx, by - bh);
        ctx.quadraticCurveTo(tx - bw * 0.56, by - bh * 0.35, tx - bw, by + 3);
        ctx.quadraticCurveTo(tx - bw * 0.42, by - 1, tx, by + 1);
        ctx.quadraticCurveTo(tx + bw * 0.42, by - 1, tx + bw, by + 3);
        ctx.quadraticCurveTo(tx + bw * 0.56, by - bh * 0.35, tx, by - bh);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  private drawBasaltStacksSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    if (shouldPlaceHero(i, 109, seed, 0.74, 2)) {
      ctx.beginPath();
      ctx.moveTo(px - 34, baseY + 2);
      ctx.lineTo(px - 30, baseY - 54);
      ctx.lineTo(px - 14, baseY - 62);
      ctx.lineTo(px + 14, baseY - 62);
      ctx.lineTo(px + 30, baseY - 50);
      ctx.lineTo(px + 34, baseY + 2);
      ctx.lineTo(px + 14, baseY + 2);
      ctx.arc(px, baseY + 2, 14, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } else if (seededRand(i, 110, seed) > 0.28) {
      const colCount = 3 + Math.floor(seededRand(i, 111, seed) * 4);
      const startX = px - (colCount - 1) * 6;
      for (let c = 0; c < colCount; c++) {
        const cx = startX + c * 12;
        const cw = 10.5;
        const ch = 22 + seededRand(i * 5 + c, 23, seed) * 62;
        ctx.fillRect(cx - cw / 2, baseY - ch, cw, ch + 4);
        ctx.fillStyle = highlightCol;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(cx - cw / 2, baseY - ch, cw, 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = landNear;
      }
    } else {
      return;
    }
    this.drawWaterlineAndReflection(ctx, px, 575.5, 30, 12, landNear, highlightCol, tick, i, { wake: true, reflection: true, wakeWidthScale: 1.08 });
  }

  private drawNorthernTaigaSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 576;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 6, 9);

    if (seededRand(i, 112, seed) < 0.22) return;
    const tCount = seededRand(i, 113, seed) > 0.65 ? 3 : seededRand(i, 113, seed) > 0.28 ? 2 : 1;
    for (let t = 0; t < tCount; t++) {
      const tx = px + (t - (tCount - 1) * 0.5) * 20;
      const isBirch = seededRand(i * 3 + t, 111, seed) > 0.48;
      const th = 36 + seededRand(i + t * 3, 29, seed) * 28;
      if (isBirch) {
        const spread = 12 + seededRand(i + t, 117, seed) * 6;
        this.drawPainterlyBirch(ctx, tx, baseY - 2, th, spread, landNear, highlightCol, seed, i * 3 + t);
      } else {
        const pw = 13 + seededRand(i + t, 119, seed) * 5;
        this.drawPainterlyPine(ctx, tx, baseY - 2, th, pw, landNear, highlightCol, true);
      }
    }
  }

  private drawSwissAlpsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 576;
    const isChalet = shouldPlaceHero(i, 113, seed, 0.72, 2);
    const isChapel = !isChalet && shouldPlaceHero(i, 114, seed, 0.78, 2);

    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 7, 10);

    if (isChalet) {
      const cy = baseY - 9;
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 22, cy - 22, 44, 26);
      ctx.fillRect(px + 9, cy - 42, 6, 16);
      ctx.beginPath();
      ctx.moveTo(px - 30, cy - 18);
      ctx.lineTo(px, cy - 40);
      ctx.lineTo(px + 30, cy - 18);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.1 || seededRand(i, 71, seed) > 0.25) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 13, cy - 14, 7, 7);
        ctx.fillRect(px + 6, cy - 14, 7, 7);
        ctx.fillRect(px - 3.5, cy - 28, 7, 6);
        this.drawGlow(ctx, px, cy - 14, 13, '#ffb845', 0.28 + nightAlpha * 0.2);
      }
      ctx.fillStyle = highlightCol;
      for (let s = 0; s < 3; s++) {
        const drift = (tick * 0.012 + s * 0.33) % 1;
        ctx.globalAlpha = (1 - drift) * 0.22;
        ctx.beginPath();
        ctx.arc(px + 12 + drift * 18, cy - 44 - drift * 24, 3 + drift * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (isChapel) {
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 10, baseY - 38, 20, 32);
      ctx.beginPath();
      ctx.moveTo(px - 12, baseY - 38);
      ctx.lineTo(px, baseY - 78);
      ctx.lineTo(px + 12, baseY - 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px + 10, baseY - 26, 22, 20);
      ctx.beginPath();
      ctx.moveTo(px + 9, baseY - 26);
      ctx.lineTo(px + 21, baseY - 36);
      ctx.lineTo(px + 33, baseY - 26);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffd275';
        ctx.fillRect(px - 2.5, baseY - 31, 5, 8);
        ctx.fillRect(px + 18, baseY - 20, 5, 6);
        this.drawGlow(ctx, px, baseY - 27, 10, '#ffc14f', 0.36);
      }
    } else if (seededRand(i, 115, seed) > 0.26) {
      const pCount = seededRand(i, 116, seed) > 0.4 ? 2 : 1;
      for (let t = 0; t < pCount; t++) {
        const tx = px + (pCount === 2 ? -14 + t * 28 : 0);
        const th = 36 + seededRand(i + t * 5, 73, seed) * 28;
        const pw = 14 + seededRand(i + t * 3, 75, seed) * 4;
        this.drawPainterlyPine(ctx, tx, baseY - 2, th, pw, landNear, highlightCol, true);
      }
    }
  }

  private drawSaharaCaravanSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 576;
    const isCaravan = shouldPlaceHero(i, 115, seed, 0.74, 2);
    const isOasisTower = !isCaravan && shouldPlaceHero(i, 116, seed, 0.78, 2);

    ctx.fillStyle = landNear;
    ctx.beginPath();
    ctx.moveTo(px - 58, baseY + 4);
    ctx.quadraticCurveTo(px - 12, baseY - 22, px + 58, baseY + 4);
    ctx.closePath();
    ctx.fill();

    if (isCaravan) {
      const camelCount = seededRand(i, 117, seed) > 0.55 ? 2 : 1;
      for (let c = 0; c < camelCount; c++) {
        const cx = px + (camelCount === 2 ? -16 + c * 32 : 0);
        // Keep camel feet firmly planted on the dune crest; only head & rider gently sway
        const neckBob = Math.sin(tick * 0.032 + i + c * 1.6) * 0.9;
        const cy = baseY - 22 + c * 2;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx - 1, cy - 5.5, 5.5, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = landNear;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy - 1);
        ctx.quadraticCurveTo(cx + 14, cy - 5, cx + 15, cy - 12 + neckBob);
        ctx.lineTo(cx + 19, cy - 12 + neckBob);
        ctx.stroke();
        const stride = Math.sin(tick * 0.045 + i + c * 2.1) * 2.4;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy + 3);
        ctx.lineTo(cx - 7 - stride, baseY - 2);
        ctx.moveTo(cx - 2, cy + 3);
        ctx.lineTo(cx - 1 + stride, baseY - 2);
        ctx.moveTo(cx + 4, cy + 3);
        ctx.lineTo(cx + 3 - stride * 0.8, baseY - 2);
        ctx.moveTo(cx + 7, cy + 3);
        ctx.lineTo(cx + 9 + stride * 0.8, baseY - 2);
        ctx.stroke();
        if (c === camelCount - 1) {
          ctx.fillRect(cx - 2.2, cy - 14 + neckBob * 0.6, 4.4, 8);
          ctx.beginPath();
          ctx.arc(cx, cy - 16.5 + neckBob * 0.6, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (isOasisTower) {
      const sway = Math.sin(tick * 0.02 + i) * 3;
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 18, baseY - 46, 26, 36);
      for (let m = -18; m <= 4; m += 7) {
        ctx.fillRect(px + m, baseY - 51, 4.5, 5);
      }
      this.drawDatePalm(ctx, px + 20, 32 + seededRand(i, 79, seed) * 14, sway, landNear);
      this.drawDatePalm(ctx, px - 28, 24 + seededRand(i, 83, seed) * 12, -sway * 0.7, landNear);
      if (nightAlpha > 0.12) {
        ctx.fillStyle = '#ffc552';
        ctx.fillRect(px - 9, baseY - 38, 6, 8);
        const flick = 0.35 + Math.sin(tick * 0.18 + i) * 0.08;
        this.drawGlow(ctx, px + 14, baseY - 11, 11, '#ff9d3b', flick);
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.arc(px + 14, baseY - 11, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (seededRand(i, 118, seed) > 0.62) {
      const sway = Math.sin(tick * 0.018 + i) * 3.5;
      this.drawDatePalm(ctx, px - 8, 34 + seededRand(i, 89, seed) * 12, sway, landNear);
      this.drawDatePalm(ctx, px + 16, 26 + seededRand(i, 91, seed) * 10, -sway * 0.6, landNear);
    }
  }

  private drawScottishHighlandsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 576;
    const isViaduct = shouldPlaceHero(i, 118, seed, 0.74, 2);
    const isCroft = !isViaduct && shouldPlaceHero(i, 119, seed, 0.7, 1);

    if (isViaduct) {
      // Iconic Glenfinnan-style multi-arch stone viaduct spaced cleanly across the glen (no pier overlap!)
      const deckY = baseY - 52;
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 54, deckY, 108, 7);
      for (const pierOffset of [-46, 0, 46]) {
        ctx.fillRect(px + pierOffset - 6, deckY + 6, 12, 56);
      }
      for (const archX of [-23, 23]) {
        ctx.beginPath();
        ctx.moveTo(px + archX - 18, deckY + 6);
        ctx.lineTo(px + archX + 18, deckY + 6);
        ctx.lineTo(px + archX + 18, deckY + 26);
        ctx.arc(px + archX, deckY + 26, 18, 0, Math.PI, true);
        ctx.closePath();
        ctx.fill();
      }
      if (seededRand(i, 93, seed) > 0.35) {
        const trainX = px - 22 + ((tick * 0.28 + i * 19) % 48);
        ctx.fillStyle = landNear;
        ctx.fillRect(trainX - 16, deckY - 7, 32, 7);
        if (nightAlpha > 0.14) {
          ctx.fillStyle = '#ffe18c';
          for (let w = -12; w <= 10; w += 6) {
            ctx.fillRect(trainX + w, deckY - 5, 3.2, 2.5);
          }
        }
        ctx.fillStyle = highlightCol;
        for (let p = 0; p < 3; p++) {
          const drift = (tick * 0.016 + p * 0.33) % 1;
          ctx.globalAlpha = (1 - drift) * 0.26;
          ctx.beginPath();
          ctx.arc(trainX + 12 - drift * 28, deckY - 10 - drift * 18, 3.2 + drift * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    } else if (isCroft) {
      this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 7, 9);
      ctx.fillStyle = landNear;
      ctx.fillRect(px - 22, baseY - 26, 26, 18);
      ctx.beginPath();
      ctx.moveTo(px - 25, baseY - 25);
      ctx.lineTo(px - 9, baseY - 35);
      ctx.lineTo(px + 7, baseY - 25);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.12) {
        ctx.fillStyle = '#ffcb62';
        ctx.fillRect(px - 13, baseY - 21, 7, 5.5);
        this.drawGlow(ctx, px - 9, baseY - 18, 10, '#ffb845', 0.32);
      }
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px + 16, baseY - 6);
      ctx.lineTo(px + 19, baseY - 34);
      ctx.lineTo(px + 25, baseY - 32);
      ctx.lineTo(px + 27, baseY - 6);
      ctx.closePath();
      ctx.fill();
    } else {
      this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 6, 11);
      if (seededRand(i, 121, seed) > 0.42) {
        const tx = px + slotJitterX(i, 122, seed, 14);
        if (seededRand(i, 123, seed) > 0.5) {
          this.drawPainterlyPine(ctx, tx, baseY - 3, 38 + seededRand(i, 124, seed) * 16, 14, landNear, highlightCol, false);
        } else {
          this.drawPainterlyBroadleaf(ctx, tx, baseY - 3, 24 + seededRand(i, 124, seed) * 10, 15, landNear, highlightCol);
        }
      }
    }
  }

  private drawBiolumBaySlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    const isArch = shouldPlaceHero(i, 122, seed, 0.74, 2);
    const roll = seededRand(i, 123, seed);

    if (isArch) {
      ctx.beginPath();
      ctx.moveTo(px - 36, baseY + 2);
      ctx.lineTo(px - 28, baseY - 38);
      ctx.quadraticCurveTo(px, baseY - 52, px + 28, baseY - 36);
      ctx.lineTo(px + 36, baseY + 2);
      ctx.lineTo(px + 14, baseY + 2);
      ctx.arc(px, baseY + 2, 14, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } else if (roll > 0.52) {
      ctx.beginPath();
      ctx.moveTo(px - 44, baseY + 2);
      ctx.quadraticCurveTo(px - 10, baseY - 22, px + 20, baseY - 18);
      ctx.quadraticCurveTo(px + 38, baseY - 10, px + 46, baseY + 2);
      ctx.closePath();
      ctx.fill();
    } else if (roll > 0.24) {
      const h1 = 16 + seededRand(i, 103, seed) * 14;
      ctx.beginPath();
      ctx.ellipse(px - 12, baseY, 16, h1, 0, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px + 18, baseY, 12, h1 * 0.68, 0, Math.PI, 0);
      ctx.fill();
    }

    const pulse = 0.25 + 0.75 * nightAlpha;
    const waveAlpha = (0.34 + Math.sin(tick * 0.055 + i * 1.3) * 0.12) * pulse;
    ctx.strokeStyle = '#56f7e8';
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = waveAlpha;
    ctx.beginPath();
    ctx.moveTo(px - 38, 571);
    ctx.quadraticCurveTo(px, 568 + Math.sin(tick * 0.04 + i) * 1.8, px + 38, 571);
    ctx.stroke();

    ctx.fillStyle = highlightCol;
    for (let s = 0; s < 3; s++) {
      const sx = px - 22 + s * 22 + Math.sin(tick * 0.03 + i + s * 2) * 5;
      const sy = 574 + (s % 2) * 4;
      ctx.globalAlpha = waveAlpha * (0.55 + Math.sin(tick * 0.09 + s * 1.7 + i) * 0.35);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawCrystalTundraSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    rawPx: number,
    stepNear: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 576;
    this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 6, 9);

    if (seededRand(i, 106, seed) < 0.24) return;
    const count = seededRand(i, 107, seed) > 0.38 ? 3 : 2;
    for (let c = 0; c < count; c++) {
      const cx = px + (c - (count - 1) * 0.5) * 18;
      const tilt = (c - (count - 1) * 0.5) * 0.16;
      const h = (c === 1 ? 58 : 34) + seededRand(i * 3 + c, 109, seed) * 26;
      const w = 7 + seededRand(i + c, 113, seed) * 3.5;

      ctx.save();
      ctx.translate(cx, baseY - 4);
      ctx.rotate(tilt);

      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(-w, 4);
      ctx.lineTo(-w * 0.72, -h * 0.78);
      ctx.lineTo(0, -h);
      ctx.lineTo(w * 0.72, -h * 0.78);
      ctx.lineTo(w, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9ef3ff';
      ctx.globalAlpha = 0.24 + Math.sin(tick * 0.04 + i + c * 1.4) * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(-w * 0.72, -h * 0.78);
      ctx.lineTo(-w * 0.2, 2);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = highlightCol;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-w * 0.72, -h * 0.78);
      ctx.lineTo(0, -h);
      ctx.lineTo(w * 0.72, -h * 0.78);
      ctx.stroke();

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawNearLandscapeAndWater(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome,
    spectacle: ActiveSpectacle | null
  ): void {
    const landNear = biome.palette.landNear;
    const nightAlpha = biome.palette.nightAlpha;
    const highlightCol = blendRgb(
      biome.palette.landFar,
      biome.palette.low,
      nightAlpha > 0.45 ? 0.34 : 0.48
    );
    this.sceneHighlightCol = highlightCol;

    const near = tick * NEAR_SCROLL_SPEED;
    const stepNear = 70;
    const stageScrollSpan = NEAR_STAGE_SPAN;

    // 1. Grounded horizon surface band with unmistakable ground vs. water color contrast
    const surfaceColorFor = (kind: SurfaceKind): string => this.getSurfaceBandColor(biome, kind);

    const colorAtStage = (st: number) =>
      surfaceColorFor(getSurfaceKindForArchitecture(getArchitectureForStage(Math.max(0, st), seed)));

    const minStage = Math.max(0, Math.floor(near / stageScrollSpan) - 1);
    const maxStage = Math.max(0, Math.floor((near + worldWidth) / stageScrollSpan) + 1);
    const surfFeather = 70;

    const surfaceColorAtX = (x: number): string => {
      const worldPos = Math.max(0, near + x);
      const st = Math.max(0, Math.floor(worldPos / stageScrollSpan));
      const prevBoundary = st * stageScrollSpan - near;
      const nextBoundary = (st + 1) * stageScrollSpan - near;
      if (st > 0 && x - prevBoundary < surfFeather) {
        const t = 0.5 + (x - prevBoundary) / (2 * surfFeather);
        return blendRgb(colorAtStage(st - 1), colorAtStage(st), t);
      }
      if (nextBoundary - x < surfFeather) {
        const t = 0.5 + (x - nextBoundary) / (2 * surfFeather);
        return blendRgb(colorAtStage(st), colorAtStage(st + 1), t);
      }
      return colorAtStage(st);
    };

    const gradW = Math.max(1, worldWidth);
    const surfGrad = ctx.createLinearGradient(0, 568, gradW, 568);
    surfGrad.addColorStop(0, surfaceColorAtX(0));
    let lastSurfStop = 0;
    for (let st = minStage + 1; st <= maxStage; st++) {
      const bx = st * stageScrollSpan - near;
      if (bx + surfFeather <= 0 || bx - surfFeather >= gradW) continue;
      const p0 = (bx - surfFeather) / gradW;
      const p1 = (bx + surfFeather) / gradW;
      if (p0 > lastSurfStop + 0.001 && p0 < 0.998) {
        surfGrad.addColorStop(p0, colorAtStage(st - 1));
        lastSurfStop = p0;
      }
      if (p1 > lastSurfStop + 0.001 && p1 < 0.998) {
        surfGrad.addColorStop(p1, colorAtStage(st));
        lastSurfStop = p1;
      }
    }
    surfGrad.addColorStop(1, surfaceColorAtX(gradW));
    ctx.fillStyle = surfGrad;
    ctx.fillRect(-16, 568, gradW + 32, 34);

    // Subtle vertical depth shading across the lower 34px foreground surface band (cached)
    if (!this.waterBandShadeGrad) {
      const shade = ctx.createLinearGradient(0, 568, 0, 602);
      shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(4, 6, 14, 0.32)');
      this.waterBandShadeGrad = shade;
    }
    ctx.fillStyle = this.waterBandShadeGrad;
    ctx.fillRect(-16, 568, worldWidth + 32, 34);

    // Spatially feathered glassy sky-mirror water strictly inside visible Salt Flats stages
    const mirrorKey = `${biome.palette.low}|${biome.palette.mid}|${biome.palette.water}`;
    for (let st = minStage; st <= maxStage; st++) {
      if (getArchitectureForStage(st, seed) !== 'salt_flats') continue;
      const stageLeft = st * stageScrollSpan - near;
      const stageRight = (st + 1) * stageScrollSpan - near;
      const clipL = Math.max(-16, stageLeft);
      const clipR = Math.min(worldWidth + 16, stageRight);
      if (clipR <= clipL) continue;

      if (!this.mirrorGrad || this.mirrorGradKey !== mirrorKey) {
        const mg = ctx.createLinearGradient(0, 568, 0, 602);
        mg.addColorStop(0, blendRgb(biome.palette.low, biome.palette.water, 0.25));
        mg.addColorStop(1, blendRgb(biome.palette.mid, biome.palette.water, 0.55));
        this.mirrorGrad = mg;
        this.mirrorGradKey = mirrorKey;
      }

      ctx.fillStyle = this.mirrorGrad;
      ctx.fillRect(clipL, 568, clipR - clipL, 34);

      const feather = 140;
      const saltNeighborLeft = surfaceColorFor(getSurfaceKindForArchitecture(getArchitectureForStage(Math.max(0, st - 1), seed)));
      const saltNeighborRight = surfaceColorFor(getSurfaceKindForArchitecture(getArchitectureForStage(st + 1, seed)));
      if (stageLeft > -feather && stageLeft < worldWidth) {
        const lFade = ctx.createLinearGradient(stageLeft, 0, stageLeft + feather, 0);
        lFade.addColorStop(0, saltNeighborLeft);
        lFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lFade;
        ctx.fillRect(Math.max(-16, stageLeft), 568, feather, 34);
      }
      if (stageRight > 0 && stageRight < worldWidth + feather) {
        const rFade = ctx.createLinearGradient(stageRight - feather, 0, stageRight, 0);
        rFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rFade.addColorStop(1, saltNeighborRight);
        ctx.fillStyle = rFade;
        ctx.fillRect(stageRight - feather, 568, feather, 34);
      }
    }

    // Spatially feathered cyan-teal bioluminescent shoreline glow inside Bioluminescent Bay stages
    const biolumFeather = 140;
    for (let st = minStage; st <= maxStage; st++) {
      if (getArchitectureForStage(st, seed) !== 'bioluminescent_bay') continue;
      const stageLeft = st * stageScrollSpan - near;
      const stageRight = (st + 1) * stageScrollSpan - near;
      const clipL = Math.max(-16, stageLeft);
      const clipR = Math.min(worldWidth + 16, stageRight);
      if (clipR <= clipL) continue;

      if (!this.biolumGrad) {
        const bg = ctx.createLinearGradient(0, 568, 0, 602);
        bg.addColorStop(0, 'rgba(84, 245, 232, 0.34)');
        bg.addColorStop(0.55, 'rgba(34, 152, 178, 0.16)');
        bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        this.biolumGrad = bg;
      }
      ctx.globalAlpha = (0.35 + 0.65 * nightAlpha) * (0.85 + Math.sin(tick * 0.04) * 0.15);
      ctx.fillStyle = this.biolumGrad;
      ctx.fillRect(clipL, 568, clipR - clipL, 34);
      ctx.globalAlpha = 1;

      const bayNeighborLeft = surfaceColorFor(getSurfaceKindForArchitecture(getArchitectureForStage(Math.max(0, st - 1), seed)));
      const bayNeighborRight = surfaceColorFor(getSurfaceKindForArchitecture(getArchitectureForStage(st + 1, seed)));
      if (stageLeft > -biolumFeather && stageLeft < worldWidth) {
        const lFade = ctx.createLinearGradient(stageLeft, 0, stageLeft + biolumFeather, 0);
        lFade.addColorStop(0, bayNeighborLeft);
        lFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lFade;
        ctx.fillRect(Math.max(-16, stageLeft), 568, biolumFeather, 34);
      }
      if (stageRight > 0 && stageRight < worldWidth + biolumFeather) {
        const rFade = ctx.createLinearGradient(stageRight - biolumFeather, 0, stageRight, 0);
        rFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rFade.addColorStop(1, bayNeighborRight);
        ctx.fillStyle = rFade;
        ctx.fillRect(stageRight - biolumFeather, 568, biolumFeather, 34);
      }
    }

    // Draw inverted cairn reflections directly inside any visible Salt Flats stage
    let hasSaltCairn = false;
    for (let st = minStage; st <= maxStage; st++) {
      if (getArchitectureForStage(st, seed) === 'salt_flats') {
        hasSaltCairn = true;
        break;
      }
    }
    if (hasSaltCairn) {
      ctx.fillStyle = landNear;
      ctx.globalAlpha = 0.34;
      for (let i = Math.floor(near / stepNear) - 2; i * stepNear - near < worldWidth + stepNear * 2; i++) {
        const rawPx = i * stepNear - near;
        const px = rawPx + slotJitterX(i, 101, seed, 16);
        if (px < -105 || px > worldWidth + 105) continue;
        const slotStage = Math.max(0, Math.floor((i * stepNear) / stageScrollSpan));
        if (getArchitectureForStage(slotStage, seed) !== 'salt_flats') continue;
        if (seededRand(i, 29, seed) <= 0.78) continue;
        const h = 10 + seededRand(i, 33, seed) * 10;
        ctx.beginPath();
        ctx.moveTo(px - 10, 569);
        ctx.lineTo(px - 3, 569 + h * 0.85);
        ctx.lineTo(px + 3, 569 + h * 0.85);
        ctx.lineTo(px + 10, 569);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Subtle sun/moon shimmer reflection strictly over reflective water/ice realms
    const sky = biome.palette;
    const reflectSun = sky.sunElevation > -0.1;
    const reflectAlpha = reflectSun
      ? smooth01((sky.sunElevation + 0.1) / 0.45) * 0.34
      : smooth01((sky.moonElevation + 0.1) / 0.45) * 0.28;
    if (reflectAlpha > 0.02) {
      const rxCenter = 52 + (worldWidth - 104) * (reflectSun ? sky.sunProgress : sky.moonProgress);
      const rxStage = Math.max(0, Math.floor((near + rxCenter) / stageScrollSpan));
      const rxSurf = getSurfaceKindForArchitecture(getArchitectureForStage(rxStage, seed));
      if (rxSurf === 'river' || rxSurf === 'ocean' || rxSurf === 'ice') {
        ctx.strokeStyle = blendRgb(biome.palette.landFar, biome.palette.low, reflectSun ? 0.65 : 0.45);
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = reflectAlpha;
        ctx.beginPath();
        for (let r = 0; r < 5; r++) {
          const w = 44 - r * 6 + Math.sin(tick * 0.06 + r * 1.4) * 5;
          const ry = 572 + r * 5.2;
          ctx.moveTo(rxCenter - w * 0.5, ry);
          ctx.lineTo(rxCenter + w * 0.5, ry);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Crisp minimalist horizon rim in the active scene hue ramp separating silhouettes from lower surface band
    const rimColor = blendRgb(biome.palette.landFar, biome.palette.low, nightAlpha > 0.45 ? 0.28 : 0.42);
    for (let st = minStage; st <= maxStage; st++) {
      const stageLeft = Math.max(0, st * stageScrollSpan - near);
      const stageRight = Math.min(worldWidth, (st + 1) * stageScrollSpan - near);
      if (stageRight <= stageLeft) continue;
      const surf = getSurfaceKindForArchitecture(getArchitectureForStage(Math.max(0, st), seed));
      if (surf === 'river' || surf === 'ocean') {
        ctx.fillStyle = rimColor;
        ctx.globalAlpha = nightAlpha > 0.45 ? 0.26 : 0.32;
        ctx.fillRect(stageLeft, 568, stageRight - stageLeft, 1.3);
      } else if (surf === 'ice') {
        ctx.fillStyle = rimColor;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(stageLeft, 568, stageRight - stageLeft, 1.2);
      } else if (surf === 'desert' || surf === 'meadow') {
        ctx.fillStyle = rimColor;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(stageLeft, 568, stageRight - stageLeft, 1.1);
      }
      ctx.globalAlpha = 1;
    }

    // Minimalist surface detail: organically spaced curved ripples locked to NEAR_SCROLL_SPEED
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    const rippleSpan = worldWidth + 90;
    for (let r = 0; r < 12; r++) {
      const rr = seededRand(r, 173, seed);
      const rx = wrap(seededRand(r, 179, seed) * rippleSpan - near * (0.94 + rr * 0.12), rippleSpan) - 45;
      const glintStage = Math.max(0, Math.floor((near + rx) / stageScrollSpan));
      const glintSurf = getSurfaceKindForArchitecture(getArchitectureForStage(glintStage, seed));
      if (glintSurf === 'meadow' || glintSurf === 'desert') continue;
      const ry = 573 + rr * 17;
      const rw = 20 + seededRand(r, 181, seed) * 26;
      const arcLift = glintSurf === 'ice' ? 0.4 : 1.6 + Math.sin(tick * 0.032 + r * 1.4) * 0.6;
      if (glintSurf === 'lava') {
        ctx.strokeStyle = 'rgba(255, 128, 64, 0.16)';
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rw * 0.4, ry - 0.8, rx + rw * 0.72, ry + 0.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = rimColor;
        ctx.globalAlpha = glintSurf === 'ice' ? 0.24 : nightAlpha > 0.45 ? 0.18 : 0.24;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rw * 0.5, ry - arcLift, rx + (glintSurf === 'ice' ? rw * 0.68 : rw), ry);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.lineCap = 'butt';

    // 2. Near-layer landscapes, landmarks & vessels drawn ON TOP of the grounded surface band
    ctx.fillStyle = landNear;
    for (let i = Math.floor(near / stepNear) - 2; i * stepNear - near < worldWidth + stepNear * 2; i++) {
      const rawPx = i * stepNear - near;
      const px = rawPx + slotJitterX(i, 101, seed, 16);
      if (rawPx < -125 || rawPx > worldWidth + 125) continue;
      // Assign realm from each slot's spatial stage so visible silhouettes never pop or morph on screen
      const slotStage = Math.max(0, Math.floor((i * stepNear) / stageScrollSpan));
      const arch: ArchitectureTheme = getArchitectureForStage(slotStage, seed);
      const h = 38 + seededRand(i, 3, seed) * 52;
      ctx.fillStyle = landNear;

      if (arch === 'ocean_dolphins') {
        this.drawOceanDolphinsSlot(ctx, px, i, tick, seed, landNear, biome.palette.water, highlightCol);
        continue;
      }
      if (arch === 'blank_desert') {
        // Pure empty rolling desert dunes anchored strictly at rawPx for continuous overlap
        const duneH = 16 + seededRand(i, 3, seed) * 28;
        const duneW = 58 + seededRand(i, 4, seed) * 24;
        const crestShift = (seededRand(i, 5, seed) - 0.5) * 22;
        const baseY = 580;
        const apexY = 574 - duneH;
        ctx.beginPath();
        ctx.moveTo(rawPx - duneW, baseY);
        ctx.quadraticCurveTo(rawPx + crestShift, apexY, rawPx + duneW, baseY);
        ctx.closePath();
        ctx.fill();
        continue;
      }
      if (arch === 'arctic_glaciers') {
        if (seededRand(i, 17, seed) < 0.24) continue;
        const iceCol = blendRgb(landNear, biome.palette.landFar, 0.56);
        const shadeCol = blendRgb(landNear, biome.palette.landFar, 0.28);
        const bergH = 18 + seededRand(i, 3, seed) * 52;
        const bergW = 24 + seededRand(i, 4, seed) * 22;
        const bob = Math.sin(tick * 0.02 + i) * 1.6;
        const baseY = 573 + bob;
        ctx.fillStyle = shadeCol;
        ctx.beginPath();
        ctx.moveTo(px - bergW, baseY);
        ctx.lineTo(px - bergW * 0.5, baseY - bergH * 0.72);
        ctx.lineTo(px + (seededRand(i, 5, seed) - 0.5) * 12, baseY - bergH);
        ctx.lineTo(px + bergW * 0.52, baseY - bergH * 0.58);
        ctx.lineTo(px + bergW, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = iceCol;
        ctx.beginPath();
        ctx.moveTo(px - bergW, baseY);
        ctx.lineTo(px - bergW * 0.5, baseY - bergH * 0.72);
        ctx.lineTo(px + (seededRand(i, 5, seed) - 0.5) * 12, baseY - bergH);
        ctx.lineTo(px + 4, baseY);
        ctx.closePath();
        ctx.fill();
        continue;
      }
      if (arch === 'red_canyon') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        const rollC = seededRand(i, 18, seed);
        if (rollC > 0.8 && seededRand(i - 1, 18, seed) <= 0.8) {
          ctx.beginPath();
          ctx.moveTo(px - 36, baseY);
          ctx.lineTo(px - 26, baseY - 36 - seededRand(i, 4, seed) * 14);
          ctx.quadraticCurveTo(px, baseY - 52, px + 26, baseY - 36);
          ctx.lineTo(px + 36, baseY);
          ctx.lineTo(px + 18, baseY);
          ctx.arc(px, baseY, 18, 0, Math.PI, true);
          ctx.closePath();
          ctx.fill();
        } else if (rollC > 0.58) {
          const sh = 38 + seededRand(i, 5, seed) * 34;
          ctx.fillRect(px - 9, baseY - sh, 18, sh);
          ctx.beginPath();
          ctx.ellipse(px, baseY - sh, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ch = 20 + seededRand(i, 3, seed) * 40;
          const mw = 28 + seededRand(i, 6, seed) * 20;
          ctx.beginPath();
          ctx.moveTo(px - mw - 10, baseY);
          ctx.lineTo(px - mw + 6, baseY - ch);
          ctx.lineTo(px + mw - 6, baseY - ch);
          ctx.lineTo(px + mw + 10, baseY);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'petra_canyons') {
        const baseY = 572;
        ctx.fillStyle = landNear;
        const pRoll = seededRand(i, 21, seed);
        if (pRoll > 0.78 && seededRand(i - 1, 21, seed) <= 0.78) {
          if (seededRand(i, 22, seed) > 0.45) {
            ctx.fillRect(px - 36, baseY - 78, 72, 80);
            ctx.fillStyle = blendRgb(landNear, biome.palette.low, 0.22);
            ctx.fillRect(px - 26, baseY - 66, 52, 68);
            ctx.fillStyle = landNear;
            ctx.fillRect(px - 8, baseY - 22, 16, 22);
            ctx.fillRect(px - 18, baseY - 38, 36, 4);
            ctx.beginPath();
            ctx.moveTo(px - 22, baseY - 38);
            ctx.lineTo(px, baseY - 52);
            ctx.lineTo(px + 22, baseY - 38);
            ctx.closePath();
            ctx.fill();
            if (nightAlpha > 0.2) {
              this.drawGlow(ctx, px, baseY - 12, 14, '#ffb85c', 0.48);
            }
          } else {
            ctx.fillRect(px - 30, baseY - 62, 60, 64);
            ctx.fillRect(px - 20, baseY - 72, 40, 12);
            ctx.fillRect(px - 10, baseY - 80, 20, 10);
            ctx.fillStyle = blendRgb(landNear, biome.palette.low, 0.16);
            ctx.fillRect(px - 6, baseY - 20, 12, 20);
            ctx.fillStyle = landNear;
          }
        } else {
          const ch = 26 + seededRand(i, 3, seed) * 34;
          const shelfL = 6 + seededRand(i, 24, seed) * 10;
          const shelfR = 6 + seededRand(i, 25, seed) * 10;
          ctx.beginPath();
          ctx.moveTo(px - 48, baseY + 6);
          ctx.lineTo(px - 44, baseY - ch * 0.55);
          ctx.lineTo(px - 36 + shelfL * 0.4, baseY - ch);
          ctx.lineTo(px + 34 - shelfR * 0.4, baseY - ch + (seededRand(i, 26, seed) - 0.5) * 6);
          ctx.lineTo(px + 44, baseY - ch * 0.52);
          ctx.lineTo(px + 48, baseY + 6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = blendRgb(landNear, biome.palette.low, 0.14);
          ctx.fillRect(px - 34, baseY - ch * 0.58, 68, 2);
          ctx.fillStyle = landNear;
        }
        continue;
      }
      if (arch === 'indian_palaces') {
        const baseY = 572;
        ctx.fillStyle = landNear;
        const rInd = seededRand(i, 23, seed);
        if (rInd > 0.78 && seededRand(i - 1, 23, seed) <= 0.78) {
          const variant = seededRand(i, 24, seed);
          if (variant > 0.5) {
            ctx.fillRect(px - 32, baseY - 28, 64, 30);
            ctx.beginPath();
            ctx.moveTo(px - 18, baseY - 28);
            ctx.quadraticCurveTo(px - 24, baseY - 54, px, baseY - 70);
            ctx.quadraticCurveTo(px + 24, baseY - 54, px + 18, baseY - 28);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(px - 1.2, baseY - 78, 2.4, 10);
            for (const ox of [-22, 22]) {
              ctx.beginPath();
              ctx.arc(px + ox, baseY - 30, 8, Math.PI, 0);
              ctx.fill();
            }
            for (const mx of [-40, 40]) {
              ctx.fillRect(px + mx - 2.5, baseY - 58, 5, 60);
              ctx.beginPath();
              ctx.arc(px + mx, baseY - 58, 4, Math.PI, 0);
              ctx.fill();
            }
          } else {
            ctx.fillRect(px - 18, baseY - 10, 36, 12);
            ctx.fillRect(px - 14, baseY - 28, 4, 18);
            ctx.fillRect(px + 10, baseY - 28, 4, 18);
            ctx.fillRect(px - 20, baseY - 30, 40, 4);
            ctx.beginPath();
            ctx.arc(px, baseY - 30, 14, Math.PI, 0);
            ctx.fill();
            ctx.fillRect(px - 1, baseY - 50, 2, 8);
          }
          if (nightAlpha > 0.22) {
            ctx.fillStyle = '#ffd178';
            ctx.fillRect(px - 4, baseY - 16, 8, 12);
          }
        } else if (rInd > 0.34) {
          const sway = Math.sin(tick * 0.02 + i) * 3;
          this.drawDatePalm(ctx, px + (seededRand(i, 25, seed) - 0.5) * 28, 42 + seededRand(i, 3, seed) * 22, sway, landNear);
        } else {
          this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, 574, 5, 8);
        }
        continue;
      }
      if (arch === 'babylon_gardens') {
        const baseY = 572;
        ctx.fillStyle = landNear;
        const bRoll = seededRand(i, 26, seed);
        if (bRoll > 0.8 && seededRand(i - 1, 26, seed) <= 0.8) {
          ctx.fillRect(px - 38, baseY - 18, 76, 20);
          ctx.fillRect(px - 28, baseY - 36, 56, 19);
          ctx.fillRect(px - 18, baseY - 52, 36, 17);
          const sway = Math.sin(tick * 0.025 + i) * 2.5;
          this.drawDatePalm(ctx, px - 28, 30, sway, landNear);
          this.drawDatePalm(ctx, px + 24, 28, sway * 0.9, landNear);
          if (nightAlpha > 0.2) {
            ctx.fillStyle = '#ffc55c';
            ctx.fillRect(px - 4, baseY - 12, 8, 10);
            ctx.fillRect(px - 3, baseY - 30, 6, 7);
          }
        } else if (bRoll > 0.52) {
          ctx.fillRect(px - 26, baseY - 24, 52, 24);
          ctx.beginPath();
          ctx.arc(px - 10, baseY - 24, 12, Math.PI, 0);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(px + 12, baseY - 26, 10, Math.PI, 0);
          ctx.fill();
        } else {
          this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, 574, 5, 9);
        }
        continue;
      }
      if (arch === 'roman_aqueduct') {
        // Multi-tier viaduct spans anchored cleanly to rawPx with zero seam gaps, broken organically by pines
        const baseY = 572;
        ctx.fillStyle = landNear;
        const aqStretch = seededRand(Math.floor(i / 3), 27, seed) > 0.42;
        const rRoll = seededRand(i, 28, seed);
        if (aqStretch && rRoll > 0.22) {
          const topY = baseY - 54;
          const intact = rRoll > 0.34;
          const segW = intact ? 71 : 44;
          ctx.fillRect(rawPx - 35.5, topY, segW, 9);
          ctx.fillRect(rawPx - 35.5, baseY - 28, segW, 5);
          for (let a = -23; a <= 23; a += 23) {
            if (!intact && a > 0) continue;
            ctx.beginPath();
            ctx.moveTo(rawPx + a - 12, baseY + 2);
            ctx.lineTo(rawPx + a - 12, baseY - 24);
            ctx.lineTo(rawPx + a + 12, baseY - 24);
            ctx.lineTo(rawPx + a + 12, baseY + 2);
            ctx.lineTo(rawPx + a + 7, baseY + 2);
            ctx.lineTo(rawPx + a + 7, baseY - 12);
            ctx.arc(rawPx + a, baseY - 12, 7, 0, Math.PI, true);
            ctx.lineTo(rawPx + a - 7, baseY + 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(rawPx + a - 12, topY + 8, 5, 19);
            ctx.fillRect(rawPx + a + 7, topY + 8, 5, 19);
          }
        } else if (rRoll >= 0.72) {
          ctx.fillRect(px - 22, baseY - 38, 6, 40);
          ctx.beginPath();
          ctx.ellipse(px + 2, baseY - 26, 6, 28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px + 18, baseY - 20, 5, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(px - 8, baseY + 2);
          ctx.lineTo(px - 6, baseY - 36 - seededRand(i, 4, seed) * 12);
          ctx.moveTo(px + 12, baseY + 2);
          ctx.lineTo(px + 14, baseY - 28 - seededRand(i, 5, seed) * 10);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(px - 6, baseY - 40, 20, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px + 14, baseY - 32, 16, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'battleground') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 46, baseY + 6);
        ctx.quadraticCurveTo(px, baseY - 8 - seededRand(i, 3, seed) * 14, px + 46, baseY + 6);
        ctx.closePath();
        ctx.fill();

        const bRoll = seededRand(i, 29, seed);
        if (bRoll < 0.36) {
          if (seededRand(i, 30, seed) > 0.55) {
            const ex = px + (seededRand(i, 31, seed) - 0.5) * 32;
            const ey = baseY - 12 - ((tick * 0.28 + i * 19) % 36);
            ctx.fillStyle = '#ff965a';
            ctx.globalAlpha = Math.max(0, 0.48 - ((baseY - ey) / 50) * 0.48);
            ctx.beginPath();
            ctx.arc(ex, ey, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          continue;
        }
        if (bRoll < 0.54) {
          const poleH = 38 + seededRand(i, 4, seed) * 26;
          const lean = (seededRand(i, 5, seed) - 0.35) * 16;
          const sway = Math.sin(tick * 0.045 + i * 1.9) * 5;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px - 4, baseY - 2);
          ctx.lineTo(px + lean, baseY - poleH);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + lean, baseY - poleH);
          ctx.quadraticCurveTo(px + lean + 14 + sway * 0.5, baseY - poleH + 5, px + lean + 24 + sway, baseY - poleH + 14);
          ctx.lineTo(px + lean + 16 + sway * 0.7, baseY - poleH + 19);
          ctx.lineTo(px + lean + 20 + sway, baseY - poleH + 26);
          ctx.lineTo(px + lean - 1, baseY - poleH + 19);
          ctx.closePath();
          ctx.fill();
        } else if (bRoll < 0.7) {
          if (seededRand(i, 6, seed) > 0.5) {
            ctx.fillRect(px - 22, baseY - 24, 44, 24);
            ctx.fillRect(px - 22, baseY - 34, 12, 10);
            ctx.fillRect(px + 10, baseY - 38, 12, 14);
          } else {
            ctx.fillRect(px - 18, baseY - 36, 8, 38);
            ctx.fillRect(px + 10, baseY - 26, 8, 28);
            ctx.beginPath();
            ctx.arc(px, baseY - 36, 14, Math.PI, Math.PI * 1.65);
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 6;
            ctx.stroke();
          }
        } else if (bRoll < 0.86) {
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px - 14, baseY);
          ctx.lineTo(px - 24, baseY - 34 - seededRand(i, 7, seed) * 14);
          ctx.moveTo(px + 2, baseY);
          ctx.lineTo(px + 10, baseY - 40 - seededRand(i, 8, seed) * 14);
          ctx.moveTo(px + 16, baseY);
          ctx.lineTo(px + 26, baseY - 28);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(px - 4, baseY - 8, 9, 10, -0.35, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Grounded weathered stone cairn & leaning battle shield silhouette
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.moveTo(px - 22, baseY + 2);
          ctx.lineTo(px - 18, baseY - 12);
          ctx.lineTo(px - 11, baseY - 22);
          ctx.lineTo(px - 4, baseY - 18);
          ctx.lineTo(px + 2, baseY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px + 12, baseY - 8, 8.5, 11, -0.22, Math.PI, 0);
          ctx.lineTo(px + 21, baseY + 2);
          ctx.lineTo(px + 4, baseY + 2);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'windmill_meadows') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY + 6);
        ctx.quadraticCurveTo(px, baseY - 12 - seededRand(i, 3, seed) * 14, px + 48, baseY + 6);
        ctx.closePath();
        ctx.fill();

        const wRoll = seededRand(i, 33, seed);
        const prevWasMill = seededRand(i - 1, 33, seed) > 0.8 || seededRand(i - 2, 33, seed) > 0.8;
        if (wRoll > 0.8 && !prevWasMill) {
          const isPostMill = seededRand(i, 34, seed) > 0.62;
          const th = 50 + seededRand(i, 4, seed) * 28;
          const tw = isPostMill ? 12 : 14 + seededRand(i, 5, seed) * 7;
          const topY = baseY - th;
          if (isPostMill) {
            ctx.fillRect(px - 4, baseY - 22, 8, 22);
            ctx.fillRect(px - tw, topY, tw * 2, th - 20);
          } else {
            ctx.beginPath();
            ctx.moveTo(px - tw, baseY);
            ctx.lineTo(px - tw * 0.56, topY + 6);
            ctx.arc(px, topY + 6, tw * 0.56, Math.PI, 0);
            ctx.lineTo(px + tw, baseY);
            ctx.closePath();
            ctx.fill();
          }

          const hubX = px;
          const hubY = topY + 8;
          const sailLen = 24 + seededRand(i, 6, seed) * 12;
          const speed = 0.008 + seededRand(i, 7, seed) * 0.01;
          const angle = tick * speed + seededRand(i, 8, seed) * Math.PI * 2;
          ctx.save();
          ctx.translate(hubX, hubY);
          ctx.rotate(angle);
          ctx.fillStyle = landNear;
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillRect(-1.7, -sailLen, 3.4, sailLen);
            ctx.globalAlpha = 0.84;
            ctx.fillRect(1.7, -sailLen + 2, 7.2, sailLen * 0.68);
            ctx.globalAlpha = 1;
          }
          ctx.restore();

          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd580';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(px - 2.5, baseY - 22, 5, 6);
            ctx.globalAlpha = 1;
          }
        } else if (wRoll > 0.62 && seededRand(i - 1, 33, seed) <= 0.62) {
          const cw = 26 + seededRand(i, 35, seed) * 16;
          const ch = 16 + seededRand(i, 36, seed) * 10;
          ctx.fillRect(px - cw / 2, baseY - ch, cw, ch);
          ctx.beginPath();
          ctx.moveTo(px - cw / 2 - 4, baseY - ch);
          ctx.lineTo(px, baseY - ch - 12 - seededRand(i, 37, seed) * 8);
          ctx.lineTo(px + cw / 2 + 4, baseY - ch);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffe08a';
            ctx.globalAlpha = Math.min(0.8, nightAlpha * 0.85);
            ctx.fillRect(px - 5, baseY - ch + 5, 5, 5);
            ctx.globalAlpha = 1;
          }
        } else if (wRoll > 0.28) {
          const tCount = wRoll > 0.46 ? 2 : 1;
          for (let t = 0; t < tCount; t++) {
            const tx = px + (t === 0 ? -10 : 12) + (seededRand(i + t, 38, seed) - 0.5) * 12;
            const spread = 13 + seededRand(i + t, 39, seed) * 7;
            const trunkH = 22 + seededRand(i + t, 41, seed) * 10;
            this.drawPainterlyBroadleaf(ctx, tx, baseY - 2, trunkH, spread, landNear, highlightCol);
          }
        }
        continue;
      }
      if (arch === 'easter_moai') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.fillRect(px - 38, baseY - 8 - seededRand(i, 3, seed) * 6, 76, 18);
        const mRoll = seededRand(i, 40, seed);
        if (mRoll > 0.66 && seededRand(i - 1, 40, seed) <= 0.66) {
          const count = mRoll > 0.88 ? 3 : mRoll > 0.78 ? 2 : 1;
          for (let m = 0; m < count; m++) {
            const mx = px + (m - (count - 1) * 0.5) * 22;
            const mh = 34 + seededRand(i + m * 3, 6, seed) * 32;
            const tilt = (seededRand(i + m * 5, 7, seed) - 0.5) * 0.14;
            const facing = seededRand(i + m, 8, seed) > 0.5 ? 1 : -1;
            ctx.save();
            ctx.translate(mx, baseY - 8);
            ctx.rotate(tilt);
            ctx.scale(facing, 1);
            ctx.beginPath();
            ctx.moveTo(-9, 0);
            ctx.lineTo(-7, -mh + 16);
            ctx.lineTo(-11, -mh + 12);
            ctx.lineTo(-6, -mh);
            ctx.lineTo(6, -mh + 2);
            ctx.lineTo(7, -mh + 18);
            ctx.lineTo(9, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        } else if (mRoll > 0.25) {
          ctx.beginPath();
          ctx.moveTo(px - 22, baseY - 8);
          ctx.lineTo(px - 10, baseY - 16 - seededRand(i, 9, seed) * 14);
          ctx.lineTo(px + 8, baseY - 14);
          ctx.lineTo(px + 20, baseY - 8);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'medieval_castle') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        const cRoll = seededRand(i, 42, seed);
        const recentCastle = seededRand(i - 1, 42, seed) > 0.8 || seededRand(i - 2, 42, seed) > 0.8;
        if (cRoll > 0.8 && !recentCastle) {
          const styleC = seededRand(i, 43, seed);
          if (styleC > 0.62) {
            ctx.fillRect(px - 26, baseY - 42, 52, 42);
            ctx.fillRect(px - 34, baseY - 64, 18, 64);
            ctx.fillRect(px + 16, baseY - 56, 18, 56);
            ctx.beginPath();
            ctx.moveTo(px - 36, baseY - 64);
            ctx.lineTo(px - 25, baseY - 86);
            ctx.lineTo(px - 14, baseY - 64);
            ctx.moveTo(px + 14, baseY - 56);
            ctx.lineTo(px + 25, baseY - 76);
            ctx.lineTo(px + 36, baseY - 56);
            ctx.closePath();
            ctx.fill();
            const sway = Math.sin(tick * 0.05 + i) * 3.5;
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(px - 25, baseY - 86);
            ctx.lineTo(px - 25, baseY - 98);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(px - 25, baseY - 98);
            ctx.lineTo(px - 11 + sway, baseY - 94);
            ctx.lineTo(px - 25, baseY - 91);
            ctx.closePath();
            ctx.fill();
            for (let b = -20; b <= 12; b += 10) {
              ctx.fillRect(px + b, baseY - 47, 6, 5);
            }
          } else if (styleC > 0.3) {
            const kh = 54 + seededRand(i, 44, seed) * 24;
            ctx.fillRect(px - 18, baseY - kh, 36, kh);
            ctx.fillRect(px - 28, baseY - 28, 56, 28);
            for (let b = -18; b <= 12; b += 8) {
              ctx.fillRect(px + b, baseY - kh - 6, 5, 6);
            }
          } else {
            ctx.fillRect(px - 14, baseY - 46, 28, 46);
            ctx.fillRect(px - 14, baseY - 56, 12, 10);
            ctx.fillRect(px + 4, baseY - 52, 10, 6);
          }
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd166';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(px - 3, baseY - 28, 6, 8);
            ctx.globalAlpha = 1;
          }
        } else if (cRoll > 0.56 && seededRand(i - 1, 42, seed) <= 0.56) {
          ctx.beginPath();
          ctx.moveTo(px - 36, baseY + 2);
          ctx.lineTo(px - 36, baseY - 22);
          ctx.lineTo(px + 36, baseY - 22);
          ctx.lineTo(px + 36, baseY + 2);
          ctx.lineTo(px + 26, baseY + 2);
          ctx.lineTo(px + 26, baseY - 6);
          ctx.arc(px + 15.5, baseY - 6, 10.5, 0, Math.PI, true);
          ctx.lineTo(px + 5, baseY + 2);
          ctx.lineTo(px - 5, baseY + 2);
          ctx.lineTo(px - 5, baseY - 6);
          ctx.arc(px - 15.5, baseY - 6, 10.5, 0, Math.PI, true);
          ctx.lineTo(px - 26, baseY + 2);
          ctx.closePath();
          ctx.fill();
        } else if (cRoll > 0.22) {
          this.drawPainterlyPine(ctx, px, baseY - 1, 38 + seededRand(i, 45, seed) * 18, 13, landNear, highlightCol, false);
          this.drawPainterlyBroadleaf(ctx, px + 20, baseY - 1, 18 + seededRand(i, 46, seed) * 10, 11, landNear, highlightCol);
        }
        continue;
      }
      if (arch === 'persian_oasis') {
        const baseY = 574;
        ctx.fillStyle = landNear;
        const pRoll = seededRand(i, 47, seed);
        if (pRoll > 0.8 && seededRand(i - 1, 47, seed) <= 0.8) {
          ctx.fillRect(px - 28, baseY - 26, 56, 26);
          ctx.beginPath();
          ctx.moveTo(px - 20, baseY - 26);
          ctx.quadraticCurveTo(px - 22, baseY - 56, px, baseY - 68);
          ctx.quadraticCurveTo(px + 22, baseY - 56, px + 20, baseY - 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = blendRgb(landNear, biome.palette.landFar, 0.44);
          ctx.beginPath();
          ctx.arc(px, baseY - 42, 13, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = landNear;
          ctx.fillRect(px - 1, baseY - 78, 2, 12);
          ctx.fillRect(px - 34, baseY - 64 - seededRand(i, 4, seed) * 12, 6, 76);
          ctx.fillRect(px + 28, baseY - 64, 6, 66);
        } else if (pRoll > 0.6 && seededRand(i - 1, 47, seed) <= 0.6) {
          ctx.fillRect(px - 16, baseY - 44, 32, 44);
          ctx.fillRect(px - 12, baseY - 62, 24, 18);
          ctx.strokeStyle = highlightCol;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.4;
          for (let v = -8; v <= 8; v += 4) {
            ctx.beginPath();
            ctx.moveTo(px + v, baseY - 59);
            ctx.lineTo(px + v, baseY - 47);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (pRoll > 0.26) {
          const sway = Math.sin(tick * 0.022 + i) * 3;
          this.drawDatePalm(ctx, px + (seededRand(i, 48, seed) - 0.5) * 26, 42 + seededRand(i, 5, seed) * 24, sway, landNear);
        }
        continue;
      }
      if (arch === 'great_wall') {
        // Winding Great Wall strictly tiled on rawPx (70px span) so adjacent ridges meet seamlessly
        const baseY = 574;
        const wallY = baseY - 26 - Math.sin(i * 0.55 + seed * 0.3) * 16;
        const nextWallY = baseY - 26 - Math.sin((i + 1) * 0.55 + seed * 0.3) * 16;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(rawPx - 35.5, baseY + 4);
        ctx.lineTo(rawPx - 35.5, wallY);
        ctx.lineTo(rawPx + 35.5, nextWallY);
        ctx.lineTo(rawPx + 35.5, baseY + 4);
        ctx.closePath();
        ctx.fill();
        for (let b = -30; b <= 26; b += 14) {
          const t = (b + 35.5) / 71;
          const cy = wallY * (1 - t) + nextWallY * t;
          ctx.fillRect(rawPx + b, cy - 6, 7, 6);
        }
        if (shouldPlaceHero(i, 51, seed, 0.72, 2)) {
          const towerH = 28 + seededRand(i, 52, seed) * 18;
          const towerTop = wallY - towerH;
          ctx.fillRect(rawPx - 15, towerTop, 30, baseY + 4 - towerTop);
          ctx.beginPath();
          ctx.moveTo(rawPx - 19, towerTop);
          ctx.lineTo(rawPx, towerTop - 8);
          ctx.lineTo(rawPx + 19, towerTop);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.22) {
            ctx.fillStyle = '#ffd580';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(rawPx - 8, towerTop + 6, 4, 6);
            ctx.fillRect(rawPx + 4, towerTop + 6, 4, 6);
            ctx.globalAlpha = 1;
          }
          if (seededRand(i, 53, seed) > 0.6) {
            // Grounded tapered beacon smoke plume anchored to the tower roof
            const drift = Math.sin(tick * 0.02 + i) * 5;
            ctx.save();
            ctx.fillStyle = highlightCol;
            ctx.globalAlpha = 0.12;
            ctx.beginPath();
            ctx.moveTo(rawPx - 4, towerTop - 6);
            ctx.quadraticCurveTo(rawPx - 8 + drift * 0.5, towerTop - 22, rawPx - 2 + drift, towerTop - 36);
            ctx.quadraticCurveTo(rawPx + 10 + drift * 0.6, towerTop - 22, rawPx + 4, towerTop - 6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
        continue;
      }
      if (arch === 'ocean_ships') {
        // Open ocean with ancient ships resting visibly IN the water surface band (y = 576)
        if (shouldPlaceHero(i, 55, seed, 0.72, 1)) {
          const bob = Math.sin(tick * 0.028 + i * 1.7) * 2.4;
          const tilt = Math.cos(tick * 0.028 + i * 1.7) * 0.036;
          const baseY = 576 + bob;
          const variant = seededRand(i, 56, seed);
          ctx.save();
          ctx.translate(px, baseY);
          ctx.rotate(tilt);
          ctx.fillStyle = landNear;
          if (variant > 0.66) {
            ctx.beginPath();
            ctx.moveTo(-34, -8);
            ctx.lineTo(-26, 6);
            ctx.lineTo(24, 6);
            ctx.lineTo(36, -12);
            ctx.lineTo(22, -10);
            ctx.lineTo(-22, -10);
            ctx.closePath();
            ctx.fill();
            for (const mx of [-16, 0, 16]) {
              const mh = mx === 0 ? 52 : 40;
              ctx.fillRect(mx - 1.4, -mh, 2.8, mh - 8);
              ctx.beginPath();
              ctx.moveTo(mx - 10, -mh + 10);
              ctx.quadraticCurveTo(mx + 2, -mh + 18, mx - 9, -mh + 26);
              ctx.lineTo(mx + 8, -mh + 24);
              ctx.quadraticCurveTo(mx + 14, -mh + 16, mx + 7, -mh + 8);
              ctx.closePath();
              ctx.fill();
            }
          } else if (variant > 0.34) {
            ctx.beginPath();
            ctx.moveTo(-28, -8);
            ctx.quadraticCurveTo(-12, 8, 18, 6);
            ctx.lineTo(32, -14);
            ctx.lineTo(14, -9);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-3, -52, 2.6, 44);
            ctx.beginPath();
            ctx.moveTo(-3, -48);
            ctx.lineTo(18, -42);
            ctx.lineTo(20, -14);
            ctx.lineTo(-3, -14);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(-18, -5);
            ctx.quadraticCurveTo(0, 6, 20, -5);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-1, -34, 2, 30);
            ctx.beginPath();
            ctx.moveTo(0, -32);
            ctx.lineTo(14, -8);
            ctx.lineTo(0, -8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          const shipHalfW = variant > 0.66 ? 28 : variant > 0.34 ? 22 : 17;
          this.drawWaterlineAndReflection(
            ctx,
            px,
            581.5,
            shipHalfW,
            variant > 0.66 ? 15 : 12,
            landNear,
            highlightCol,
            tick,
            i * 1.4,
            { wake: true, reflection: true }
          );
        } else if (seededRand(i, 57, seed) > 0.48) {
          ctx.strokeStyle = highlightCol;
          ctx.globalAlpha = 0.24;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px - 26, 576);
          ctx.quadraticCurveTo(px, 571, px + 26, 576);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (arch === 'farmland_crops') {
        const baseY = 576;
        const fieldWarm = blendRgb(landNear, biome.palette.low, 0.22);
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY);
        ctx.quadraticCurveTo(px, baseY - 10 - seededRand(i, 3, seed) * 10, px + 48, baseY);
        ctx.closePath();
        ctx.fill();
        const farmRoll = seededRand(i, 63, seed);
        if (farmRoll > 0.82 && seededRand(i - 1, 63, seed) <= 0.82) {
          ctx.fillRect(px - 22, baseY - 26, 40, 26);
          ctx.beginPath();
          ctx.moveTo(px - 26, baseY - 26);
          ctx.lineTo(px - 14, baseY - 40);
          ctx.lineTo(px + 10, baseY - 40);
          ctx.lineTo(px + 22, baseY - 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(px + 22, baseY - 44, 14, 44);
          ctx.beginPath();
          ctx.arc(px + 29, baseY - 44, 7, Math.PI, 0);
          ctx.fill();
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd580';
            ctx.fillRect(px - 6, baseY - 18, 8, 8);
            ctx.fillStyle = landNear;
          }
        } else if (farmRoll > 0.56) {
          const sway = Math.sin(tick * 0.032 + i * 1.1) * 3;
          ctx.strokeStyle = fieldWarm;
          ctx.lineWidth = 1.6;
          for (let c = -28; c <= 28; c += 7) {
            const ch = 14 + seededRand(i + c, 64, seed) * 14;
            ctx.beginPath();
            ctx.moveTo(px + c, baseY);
            ctx.quadraticCurveTo(px + c + sway * 0.5, baseY - ch * 0.55, px + c + sway, baseY - ch);
            ctx.stroke();
          }
        } else if (farmRoll > 0.34) {
          ctx.fillStyle = fieldWarm;
          ctx.fillRect(px - 24, baseY - 6, 20, 8);
          ctx.beginPath();
          ctx.arc(px - 14, baseY - 6, 10, Math.PI, 0);
          ctx.fill();
          ctx.fillRect(px - 4, baseY - 6, 24, 8);
          ctx.beginPath();
          ctx.arc(px + 8, baseY - 6, 12, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = landNear;
          ctx.fillRect(px - 30, baseY - 12, 2, 14);
          ctx.fillRect(px + 24, baseY - 12, 2, 14);
          ctx.fillRect(px - 30, baseY - 8, 56, 2);
        } else if (farmRoll > 0.2) {
          // Grounded rustic field stone wall & low wheat sheaf silhouette
          ctx.fillStyle = landNear;
          ctx.fillRect(px - 24, baseY - 7, 48, 9);
          ctx.beginPath();
          ctx.moveTo(px - 8, baseY - 6);
          ctx.lineTo(px - 4, baseY - 22);
          ctx.lineTo(px + 4, baseY - 22);
          ctx.lineTo(px + 8, baseY - 6);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'archipelago') {
        const aRoll = seededRand(i, 75, seed);
        if (aRoll < 0.42) continue;
        const baseY = 576;
        const iw = 24 + seededRand(i, 76, seed) * 38;
        const ih = 18 + seededRand(i, 77, seed) * 42;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - iw, baseY);
        ctx.quadraticCurveTo(px - iw * 0.35, baseY - ih, px, baseY - ih * 0.92);
        ctx.quadraticCurveTo(px + iw * 0.45, baseY - ih * 0.72, px + iw, baseY);
        ctx.closePath();
        ctx.fill();
        this.drawWaterlineAndReflection(ctx, px, 576.5, iw * 0.96, 10, landNear, highlightCol, tick, i, { wake: true, reflection: true });
        if (aRoll > 0.68) {
          const sway = Math.sin(tick * 0.024 + i) * 3;
          this.drawDatePalm(ctx, px - 6, 28 + seededRand(i, 78, seed) * 20, sway, landNear);
          if (aRoll > 0.84) {
            this.drawDatePalm(ctx, px + 10, 22 + seededRand(i, 79, seed) * 14, -sway * 0.75, landNear);
          }
        }
        continue;
      }
      if (arch === 'cactus_desert') {
        const baseY = 575;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 44, baseY + 4);
        ctx.quadraticCurveTo(px, baseY - 6 - seededRand(i, 3, seed) * 8, px + 44, baseY + 4);
        ctx.closePath();
        ctx.fill();
        const kRoll = seededRand(i, 80, seed);
        if (kRoll > 0.48) {
          const ch = 28 + seededRand(i, 81, seed) * 36;
          const cw = 5.5 + seededRand(i, 82, seed) * 2.5;
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.roundRect(px - cw / 2, baseY - ch, cw, ch, cw / 2);
          ctx.fill();
          if (seededRand(i, 83, seed) > 0.22) {
            const leftArmY = baseY - ch * (0.45 + seededRand(i, 84, seed) * 0.25);
            const leftArmH = 12 + seededRand(i, 85, seed) * 12;
            ctx.beginPath();
            ctx.roundRect(px - 15, leftArmY - 3, 15, 4.8, 2.4);
            ctx.roundRect(px - 15, leftArmY - leftArmH, 4.8, leftArmH, 2.4);
            ctx.fill();
          }
          if (seededRand(i, 86, seed) > 0.34) {
            const rightArmY = baseY - ch * (0.35 + seededRand(i, 87, seed) * 0.28);
            const rightArmH = 10 + seededRand(i, 88, seed) * 14;
            ctx.beginPath();
            ctx.roundRect(px, rightArmY - 3, 14, 4.8, 2.4);
            ctx.roundRect(px + 9.5, rightArmY - rightArmH, 4.8, rightArmH, 2.4);
            ctx.fill();
          }
        } else if (kRoll > 0.24) {
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.ellipse(px - 10, baseY - 6, 14, 7, 0, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.ellipse(px + 12, baseY - 8, 5.5, 7.5, -0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px + 18, baseY - 12, 4.5, 6.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'misty_swamp') {
        const baseY = 576;
        const swRoll = seededRand(i, 89, seed);
        this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 4, 6);
        ctx.fillStyle = landNear;
        if (swRoll > 0.36) {
          const th = 46 + seededRand(i, 4, seed) * 44;
          ctx.beginPath();
          ctx.moveTo(px - 14, baseY);
          ctx.quadraticCurveTo(px - 4, baseY - 18, px - 3, baseY - th);
          ctx.lineTo(px + 3, baseY - th);
          ctx.quadraticCurveTo(px + 4, baseY - 18, px + 14, baseY);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px, baseY - th + 4, 24 + seededRand(i, 5, seed) * 12, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px - 14, baseY - th + 12, 16, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          const sway = Math.sin(tick * 0.02 + i * 1.4) * 3;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 1.6;
          for (let m = -20; m <= 18; m += 9) {
            const mLen = 12 + seededRand(i + m, 8, seed) * 20;
            ctx.beginPath();
            ctx.moveTo(px + m, baseY - th + 9);
            ctx.quadraticCurveTo(px + m + sway * 0.5, baseY - th + 9 + mLen * 0.5, px + m + sway, baseY - th + 9 + mLen);
            ctx.stroke();
          }
        }
        continue;
      }
      if (arch === 'volcanic_caldera') {
        const baseY = 576;
        ctx.fillStyle = landNear;
        const vh = 24 + seededRand(i, 4, seed) * 48;
        ctx.beginPath();
        ctx.moveTo(px - 42, baseY);
        ctx.lineTo(px - 16, baseY - vh);
        ctx.lineTo(px + 2, baseY - vh * (0.65 + seededRand(i, 5, seed) * 0.25));
        ctx.lineTo(px + 18, baseY - vh * 0.94);
        ctx.lineTo(px + 42, baseY);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 92, seed) > 0.42) {
          const pulse = 0.3 + 0.28 * Math.sin(tick * 0.045 + i * 2.3);
          ctx.fillStyle = '#ff6b35';
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.ellipse(px - 4, baseY - 4, 14 + seededRand(i, 6, seed) * 12, 3.5, 0, Math.PI, 0);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (arch === 'bamboo_marsh') {
        const baseY = 574;
        this.drawNearGroundBank(ctx, rawPx, stepNear, i, seed, landNear, baseY, 3, 5);
        ctx.fillStyle = landNear;
        const sway = Math.sin(tick * 0.03 + i) * 2.5;
        ctx.strokeStyle = landNear;
        ctx.lineWidth = 1.8;
        for (let r = -18; r <= 18; r += 9) {
          if (seededRand(i + r, 93, seed) < 0.25) continue;
          const rh = 16 + seededRand(i + r, 7, seed) * 20;
          ctx.beginPath();
          ctx.moveTo(px + r, baseY);
          ctx.quadraticCurveTo(px + r + sway * 0.5, baseY - rh * 0.5, px + r + sway, baseY - rh);
          ctx.stroke();
        }
        if (seededRand(i, 94, seed) > 0.8 && seededRand(i - 1, 94, seed) <= 0.8) {
          const hx = px + 6;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx - 2, baseY);
          ctx.lineTo(hx - 2, baseY - 12);
          ctx.moveTo(hx + 2, baseY);
          ctx.lineTo(hx + 2, baseY - 12);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(hx, baseY - 14, 6, 3.2, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(hx + 4, baseY - 15);
          ctx.quadraticCurveTo(hx + 9, baseY - 22, hx + 6, baseY - 27);
          ctx.lineTo(hx + 11, baseY - 26);
          ctx.stroke();
        }
        continue;
      }
      if (arch === 'autumn_valley') {
        const baseY = 576;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY);
        ctx.quadraticCurveTo(px, baseY - 14 - seededRand(i, 3, seed) * 14, px + 48, baseY);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 95, seed) > 0.24) {
          const aCount = 1 + Math.floor(seededRand(i, 96, seed) * 3);
          for (let t = 0; t < aCount; t++) {
            const tx = px + (t - (aCount - 1) * 0.5) * 20;
            const spread = 13 + seededRand(i + t, 97, seed) * 8;
            const trunkH = 22 + seededRand(i + t, 98, seed) * 12;
            const tint = blendRgb(landNear, biome.palette.landFar, t % 2 === 0 ? 0.28 : 0.14);
            this.drawPainterlyBroadleaf(ctx, tx, baseY - 2, trunkH, spread, landNear, highlightCol, tint);
          }
        }
        continue;
      }
      if (arch === 'african_savanna') {
        this.drawAfricanSavannaSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear);
        continue;
      }
      if (arch === 'egypt_pyramids') {
        this.drawEgyptPyramidsSlot(ctx, px, i, tick, seed, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'mayan_aztec') {
        this.drawMayanAztecSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'greek_temples') {
        this.drawGreekTemplesSlot(ctx, px, rawPx, stepNear, i, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'angkor_jungle') {
        this.drawAngkorJungleSlot(ctx, px, i, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'nordic_fjords') {
        this.drawNordicFjordsSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'inca_andes') {
        this.drawIncaAndesSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'himalayan_monasteries') {
        this.drawHimalayanMonasteriesSlot(ctx, px, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'bosphorus_domes') {
        this.drawBosphorusDomesSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'venetian_lagoon') {
        this.drawVenetianLagoonSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'moroccan_kasbah') {
        this.drawMoroccanKasbahSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'polynesian_atoll') {
        this.drawPolynesianAtollSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'mekong_village') {
        this.drawMekongVillageSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'salt_flats') {
        this.drawSaltFlatsSlot(ctx, px, i, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'redwood_forest') {
        this.drawRedwoodForestSlot(ctx, px, rawPx, stepNear, i, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'basalt_stacks') {
        this.drawBasaltStacksSlot(ctx, px, i, tick, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'northern_taiga') {
        this.drawNorthernTaigaSlot(ctx, px, rawPx, stepNear, i, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'swiss_alps') {
        this.drawSwissAlpsSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'sahara_caravan') {
        this.drawSaharaCaravanSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'scottish_highlands') {
        this.drawScottishHighlandsSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'bioluminescent_bay') {
        this.drawBiolumBaySlot(ctx, px, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'crystal_tundra') {
        this.drawCrystalTundraSlot(ctx, px, rawPx, stepNear, i, tick, seed, landNear, highlightCol);
        continue;
      }

      // East Asian classic motifs (pagoda, bamboo, shrine, lantern_village) — organic seeded spacing
      const drawPagoda =
        arch === 'pagoda'
          ? shouldPlaceHero(i, 130, seed, 0.7, 2)
          : arch === 'lantern_village'
            ? shouldPlaceHero(i, 130, seed, 0.88, 3)
            : false;
      const drawShrine =
        !drawPagoda &&
        (arch === 'shrine'
          ? shouldPlaceHero(i, 131, seed, 0.7, 2)
          : arch === 'pagoda'
            ? shouldPlaceHero(i, 131, seed, 0.86, 3)
            : false);
      const drawHouse =
        !drawPagoda &&
        !drawShrine &&
        (arch === 'lantern_village'
          ? shouldPlaceHero(i, 132, seed, 0.62, 1)
          : arch === 'pagoda' || arch === 'shrine'
            ? seededRand(i, 132, seed) > 0.78
            : false);
      const drawBamboo =
        !drawPagoda &&
        !drawShrine &&
        !drawHouse &&
        (arch === 'bamboo'
          ? seededRand(i, 133, seed) > 0.24
          : seededRand(i, 133, seed) > 0.58);

      if (drawPagoda) {
        const tiers = seededRand(i, 134, seed) > 0.72 ? 4 : seededRand(i, 134, seed) > 0.35 ? 3 : 2;
        ctx.fillStyle = landNear;
        ctx.fillRect(px - 26, 562, 52, 14);
        ctx.fillRect(px - 20, 558, 40, 6);
        for (let j = 0; j < tiers; j++) {
          const baseY = 562 - j * 25;
          const tierW = 24 - j * 3.8;
          ctx.fillStyle = landNear;
          ctx.fillRect(px - tierW / 2, baseY - 14, tierW, 15);
          ctx.beginPath();
          ctx.moveTo(px - 32 + j * 5.5, baseY - 14);
          ctx.quadraticCurveTo(px, baseY - 26, px + 32 - j * 5.5, baseY - 14);
          ctx.lineTo(px + 22 - j * 4.5, baseY - 12);
          ctx.lineTo(px - 22 + j * 4.5, baseY - 12);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.14) {
            ctx.fillStyle = '#ffc54a';
            ctx.fillRect(px - 2.5, baseY - 10, 5, 6);
          }
        }
        const topBase = 562 - (tiers - 1) * 25 - 22;
        ctx.fillStyle = landNear;
        ctx.fillRect(px - 1.5, topBase - 22, 3, 24);
      } else if (drawShrine) {
        const topY = 520 + (seededRand(i, 135, seed) - 0.5) * 10;
        ctx.fillRect(px - 14, topY, 4.5, 58);
        ctx.fillRect(px + 10, topY, 4.5, 58);
        ctx.fillRect(px - 19, topY + 11, 38, 4);
        ctx.beginPath();
        ctx.moveTo(px - 25, topY - 2);
        ctx.quadraticCurveTo(px, topY + 4, px + 25, topY - 2);
        ctx.lineTo(px + 22, topY + 5);
        ctx.quadraticCurveTo(px, topY + 8, px - 22, topY + 5);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.25) {
          this.drawGlow(ctx, px, topY + 26, 12, '#ffb347', 0.48);
        }
      } else if (drawBamboo) {
        const culms = seededRand(i, 136, seed) > 0.68 ? 3 : seededRand(i, 136, seed) > 0.25 ? 2 : 1;
        for (let j = 0; j < culms; j++) {
          const a = px - (culms - 1) * 7 + j * 15;
          const topY = 562 - (36 + h * 0.62 * (j === 0 ? 1 : j === 1 ? 0.78 : 0.62));
          const sway = Math.sin(tick * 0.018 + i + j * 1.4) * 4;
          const midY = (578 + topY) * 0.5;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2.8 - j * 0.45;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a, 578);
          ctx.quadraticCurveTo(a + sway * 0.4 + 2, midY, a + sway + 6, topY);
          ctx.stroke();

          ctx.fillStyle = landNear;
          const tipX = a + sway + 6;
          const leaves: [number, number, number, number][] = [
            [tipX, topY + 2, -16, -6],
            [tipX, topY + 2, 17, -4],
            [tipX, topY + 4, 13, 7],
            [a + sway * 0.5 + 2, midY - 6, -13, -5],
            [a + sway * 0.5 + 2, midY - 2, 12, -3],
          ];
          for (const [lx, ly, dx, dy] of leaves) {
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.quadraticCurveTo(lx + dx * 0.55, ly + dy - 4, lx + dx, ly + dy);
            ctx.quadraticCurveTo(lx + dx * 0.45, ly + dy + 2, lx, ly);
            ctx.fill();
          }
        }
      } else if (drawHouse) {
        const houseW = 36 + seededRand(i, 137, seed) * 12;
        const hx = px - houseW * 0.5;
        const roofY = 568 - h * 0.44;
        ctx.fillRect(hx, roofY + 2, houseW, h * 0.44 + 12);
        ctx.beginPath();
        ctx.moveTo(hx - 12, roofY - 2);
        ctx.quadraticCurveTo(hx - 2, roofY + 3, hx + houseW * 0.5, roofY - 15);
        ctx.quadraticCurveTo(hx + houseW + 2, roofY + 3, hx + houseW + 12, roofY - 2);
        ctx.quadraticCurveTo(hx + houseW * 0.5, roofY + 6, hx - 12, roofY - 2);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.1 || seededRand(i, 19, seed) > 0.3) {
          ctx.fillStyle = '#ffc94d';
          ctx.fillRect(hx + houseW * 0.5 - 7, roofY + 10, 14, 10);
          ctx.fillStyle = landNear;
          ctx.fillRect(hx + houseW * 0.5 - 0.65, roofY + 10, 1.3, 10);
          ctx.fillRect(hx + houseW * 0.5 - 7, roofY + 14.5, 14, 1.3);
        }
        if (nightAlpha > 0.18 && seededRand(i, 138, seed) > 0.45) {
          this.drawGlow(ctx, hx - 4, roofY + 6, 8, '#ffaf42', 0.42);
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(px - 46, 578);
        ctx.quadraticCurveTo(px, 578 - h * 0.88, px + 46, 578);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Serene drifting river boat spectacle gliding along the calm water band
    if (spectacle && spectacle.kind === 'river_boat') {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }
  }

  private drawWeather(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    kind: WeatherKind,
    alpha: number
  ): void {
    if (kind === 'clear' || alpha <= 0.01) return;

    if (this.cachedWeatherSeed !== seed) {
      this.cachedWeatherSeed = seed;
      this.cachedWeather = Array.from({ length: 54 }, (_, i) => ({
        xNorm: seededRand(i, 8, seed),
        yNorm: seededRand(i, 9, seed),
      }));
    }

    const maxCount = worldWidth <= 440 ? 22 : 34;
    const count = Math.min(maxCount, Math.floor(worldWidth * 0.05) + 14);
    ctx.globalAlpha = alpha * 0.82;

    if (kind === 'petals') {
      ctx.fillStyle = '#ffbfd0';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth - tick * 0.9 + sway, worldWidth + 20) - 10;
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 0.65, WORLD_HEIGHT + 20) - 10;
        const rot = tick * 0.03 + i;
        ctx.moveTo(x + Math.cos(rot) * 3.8, y + Math.sin(rot) * 3.8);
        ctx.ellipse(x, y, 3.8, 2.1, rot, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (kind === 'snow') {
      ctx.fillStyle = '#f2f7ff';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth - tick * 0.25 + sway * 0.7, worldWidth);
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 0.75, WORLD_HEIGHT);
        const r = 1.5 + (i % 2) * 0.8;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (kind === 'rain') {
      // Whisper-light atmospheric rain streaks matched gently to wind velocity (-2.3, +7.2)
      ctx.strokeStyle = 'rgba(196, 218, 245, 0.26)';
      ctx.lineWidth = 1.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const x = wrap(w.xNorm * worldWidth - tick * 2.3, worldWidth);
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 7.2, WORLD_HEIGHT);
        const len = 13 + (i % 3) * 4;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.32, y + len);
      }
      ctx.stroke();
    } else {
      // Fireflies
      ctx.fillStyle = '#ecff82';
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth + sway, worldWidth);
        const y = 330 + w.yNorm * 235 + Math.cos(tick * 0.028 + i) * 14;
        const pulse = 0.4 + 0.6 * Math.sin(tick * 0.08 + i * 2.4);
        ctx.globalAlpha = alpha * pulse;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawSpiritOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    col: OrbColor,
    phase: number,
    theme: OrbThemeId = 'classic'
  ): void {
    ctx.save();
    ctx.translate(x, y);

    this.drawGlow(ctx, 0, 0, 22, col, 0.85);

    if (theme === 'origami_stars') {
      ctx.rotate(Math.sin(phase * 0.045) * 0.22);
      ctx.fillStyle = 'rgba(22, 14, 38, 0.35)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 12.2 : 5.4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 10.8 : 4.6;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 253, 244, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, -10.4);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 4.2);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (theme === 'crescent_moons') {
      ctx.rotate(-0.4 + Math.sin(phase * 0.04) * 0.16);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, 10.4, 0.35, Math.PI * 2 - 0.35);
      ctx.arc(3.8, -1.6, 8.2, Math.PI * 2 - 0.65, 0.65, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(22, 14, 38, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(5.6, -2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (theme === 'lotus_blooms') {
      const baseAlpha = ctx.globalAlpha;
      ctx.rotate(Math.sin(phase * 0.03) * 0.18);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.fillStyle = i % 2 === 0 ? col : '#fff5e4';
        ctx.globalAlpha = baseAlpha * (i % 2 === 0 ? 0.96 : 0.78);
        ctx.beginPath();
        ctx.ellipse(0, -5.2, 3.6, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (theme === 'lantern_beads') {
      ctx.rotate(Math.sin(phase * 0.045) * 0.14);
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(32, 16, 40, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-8.4, -9.2, 16.8, 18.4, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3a1e42';
      ctx.fillRect(-4.6, -11.4, 9.2, 2.6);
      ctx.fillRect(-4.6, 8.8, 9.2, 2.6);

      ctx.fillStyle = '#fffdf0';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (theme === 'crystal_gems') {
      ctx.rotate(Math.sin(phase * 0.04) * 0.12);
      ctx.fillStyle = 'rgba(22, 14, 38, 0.32)';
      ctx.beginPath();
      ctx.moveTo(0, -12.6);
      ctx.lineTo(10.2, 0);
      ctx.lineTo(0, 12.6);
      ctx.lineTo(-10.2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8.8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8.8, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(4.6, -1.5);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(-4.6, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // Classic Spirit Orb
    // Dark crisp rim for daylight readability
    ctx.fillStyle = 'rgba(22, 14, 38, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 10.6, 0, Math.PI * 2);
    ctx.fill();

    // Glowing orb core
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();

    // Colorblind-friendly distinct inner emblem per color
    ctx.fillStyle = '#fffdf4';
    ctx.save();
    ctx.rotate(Math.sin(phase * 0.04) * 0.14);
    if (col === '#ffb347') {
      // Amber: 4-point celestial star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 5.6 : 2.1;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (col === '#ff6f91') {
      // Rose: tiny lotus blossom dot triad
      ctx.beginPath();
      ctx.arc(0, -1.6, 2.7, 0, Math.PI * 2);
      ctx.moveTo(-0.4, 1.8);
      ctx.arc(-2.6, 1.8, 2.2, 0, Math.PI * 2);
      ctx.moveTo(4.8, 1.8);
      ctx.arc(2.6, 1.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Jade: crisp diamond
      ctx.beginPath();
      ctx.moveTo(0, -5.2);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 5.2);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  private drawCloudRingHalf(
    ctx: CanvasRenderingContext2D,
    ring: CloudRing,
    tick: number,
    half: 'back' | 'front'
  ): void {
    ctx.save();
    ctx.translate(ring.x, ring.y);
    const pulse = 1 + Math.sin(tick * 0.08 + ring.phase) * 0.03;
    ctx.scale(pulse, pulse);

    const start = half === 'back' ? Math.PI * 0.5 : -Math.PI * 0.5;
    const end = half === 'back' ? Math.PI * 1.5 : Math.PI * 0.5;
    const glowCol = ring.isGolden ? '#ffd86b' : '#7ef2d9';
    const rimOuter = ring.isGolden ? '#d98a1e' : '#1b7a6c';
    const rimMid = ring.isGolden ? '#ffe07d' : '#6ef2d6';
    const rimCore = ring.isGolden ? '#fff8d4' : '#e6fff9';

    // Subtle soft atmospheric aura behind the ring
    if (half === 'back' && !ring.passed) {
      this.drawGlow(ctx, 0, 0, ring.ry * 0.92, glowCol, ring.isGolden ? 0.28 : 0.2);
    }

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx, ring.ry, 0, start, end);
    ctx.strokeStyle = rimOuter;
    ctx.lineWidth = ring.isGolden ? 6.8 : 5.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx, ring.ry, 0, start, end);
    ctx.strokeStyle = rimMid;
    ctx.lineWidth = ring.isGolden ? 4.2 : 3.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx, ring.ry, 0, start, end);
    ctx.strokeStyle = rimCore;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Small carved lantern jewel at top & bottom crest on the front pass
    if (half === 'front') {
      for (const sgn of [-1, 1]) {
        const jy = sgn * ring.ry;
        ctx.fillStyle = ring.isGolden ? '#fff4be' : '#d2fff5';
        ctx.beginPath();
        ctx.arc(0, jy, ring.isGolden ? 3.2 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSkyComet(
    ctx: CanvasRenderingContext2D,
    comet: SkyComet,
    tick: number
  ): void {
    ctx.save();
    const angle = Math.atan2(comet.vy, comet.vx);
    ctx.translate(comet.x, comet.y);
    ctx.rotate(angle);

    // Tapered luminous tail stretching opposite travel direction
    const tailLen = 68 + Math.sin(tick * 0.16) * 8;
    const grad = ctx.createLinearGradient(0, 0, -tailLen, 0);
    grad.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
    grad.addColorStop(0.4, 'rgba(255, 214, 128, 0.45)');
    grad.addColorStop(1, 'rgba(255, 214, 128, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(4, -5.5);
    ctx.lineTo(-tailLen, 0);
    ctx.lineTo(4, 5.5);
    ctx.closePath();
    ctx.fill();

    this.drawGlow(ctx, 0, 0, 26, '#ffe59c', 0.72);
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle 4-point star glint
    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();
  }

  private drawWildOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    phase: number
  ): void {
    const pulse = 1 + Math.sin(phase * 0.09) * 0.08;
    const hue = (phase * 3.2) % 360;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    this.drawGlow(ctx, 0, 0, 24, `hsl(${hue}, 90%, 74%)`, 0.65);

    const grad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
    grad.addColorStop(0, '#fffdf5');
    grad.addColorStop(0.5, `hsl(${hue}, 92%, 72%)`);
    grad.addColorStop(1, `hsl(${(hue + 110) % 360}, 86%, 56%)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 10.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 250, 232, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Orbiting mini prismatic sparkle
    const ox = Math.cos(phase * 0.14) * 14.5;
    const oy = Math.sin(phase * 0.14) * 14.5;
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCloudOrb(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number): void {
    const pulse = 1 + Math.sin(phase * 0.08) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    // Soft pearl-white celestial halo
    this.drawGlow(ctx, 0, 0, 22, '#e8f4ff', 0.65);

    // Crisp rim for bright daylight readability
    ctx.fillStyle = 'rgba(30, 42, 72, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 11.4, 0, Math.PI * 2);
    ctx.fill();

    // Luminous white-silver core
    ctx.fillStyle = '#f2f7ff';
    ctx.beginPath();
    ctx.arc(0, 0, 9.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 198, 255, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Miniature sculpted cloud puff emblem inside
    ctx.fillStyle = '#a8ccff';
    ctx.beginPath();
    ctx.arc(-2.8, 1.3, 2.5, 0, Math.PI * 2);
    ctx.arc(0, -0.7, 3.1, 0, Math.PI * 2);
    ctx.arc(3.0, 1.4, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.8, 0.9, 2.0, 0, Math.PI * 2);
    ctx.arc(0, -1.1, 2.5, 0, Math.PI * 2);
    ctx.arc(2.8, 1.0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private emitTrailParticle(x: number, y: number, kind: FlightTrailId, tick: number): void {
    this.trailEmitTick += 1;
    const rate = kind === 'gold_ink' || kind === 'jade_mist' ? 2 : 3;
    if (this.trailEmitTick % rate !== 0) return;

    const tp = this.trailParticles[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % TRAIL_POOL_SIZE;
    tp.active = true;
    tp.kind = kind;
    tp.x = x - 12 + (Math.random() - 0.5) * 14;
    tp.y = y + (Math.random() - 0.5) * 16;
    tp.vx = -1.6 - Math.random() * 1.1;
    tp.vy = (Math.random() - 0.5) * 0.7;
    tp.rot = Math.random() * Math.PI * 2;
    tp.vRot = (Math.random() - 0.5) * 0.14;

    switch (kind) {
      case 'sakura_petals':
        tp.size = 3.2 + Math.random() * 2.2;
        tp.maxLife = 44;
        tp.vy = 0.25 + Math.random() * 0.45;
        tp.col = Math.random() < 0.5 ? '#ff9ebb' : '#ffe2ec';
        break;
      case 'gold_ink':
        tp.size = 4.2 + Math.random() * 3.5;
        tp.maxLife = 34;
        tp.vx = -2.2 - Math.random() * 0.8;
        tp.vy = Math.sin(tick * 0.12) * 0.2;
        tp.col = Math.random() < 0.65 ? '#ffd166' : '#a4641f';
        break;
      case 'jade_mist':
        tp.size = 5.5 + Math.random() * 4;
        tp.maxLife = 42;
        tp.vx = -1.4 - Math.random() * 0.8;
        tp.vy = (Math.random() - 0.5) * 0.35;
        tp.col = Math.random() < 0.6 ? '#6ee7d8' : '#d2fff5';
        break;
      case 'firefly_sparks':
        tp.size = 2.2 + Math.random() * 1.9;
        tp.maxLife = 46;
        tp.vx = -1.2 - Math.random() * 0.8;
        tp.vy = -0.25 - Math.random() * 0.35;
        tp.col = Math.random() < 0.65 ? '#ffd166' : '#fff7c2';
        break;
      case 'starlight_ink':
      default:
        tp.size = 2.8 + Math.random() * 2.4;
        tp.maxLife = 46;
        tp.vx = -1.5 - Math.random() * 0.9;
        tp.vy = (Math.random() - 0.5) * 0.45;
        tp.col = Math.random() < 0.55 ? '#c49aff' : '#eef3ff';
        break;
    }
    tp.life = tp.maxLife;
  }

  private drawTrailParticles(ctx: CanvasRenderingContext2D): void {
    for (const tp of this.trailParticles) {
      if (!tp.active) continue;
      const alpha = Math.max(0, tp.life / tp.maxLife);
      ctx.save();
      ctx.translate(tp.x, tp.y);
      ctx.rotate(tp.rot);
      ctx.fillStyle = tp.col;

      if (tp.kind === 'sakura_petals') {
        ctx.globalAlpha = alpha * 0.82;
        ctx.beginPath();
        ctx.ellipse(0, 0, tp.size * 1.15, tp.size * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (tp.kind === 'gold_ink') {
        ctx.globalAlpha = alpha * 0.68;
        ctx.beginPath();
        ctx.ellipse(0, 0, tp.size * 1.45, tp.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (tp.kind === 'jade_mist') {
        ctx.globalAlpha = alpha * 0.28;
        ctx.beginPath();
        ctx.arc(0, 0, tp.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (tp.kind === 'firefly_sparks') {
        ctx.globalAlpha = alpha * (0.65 + 0.35 * Math.sin(tp.life * 0.4));
        ctx.beginPath();
        ctx.arc(0, 0, tp.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha * 0.88;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const r = i % 2 === 0 ? tp.size * 1.25 : tp.size * 0.4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawTouchRipples(ctx: CanvasRenderingContext2D, style: RippleStyleId): void {
    for (const rp of this.ripples) {
      if (!rp.active) continue;
      const p = 1 - rp.life / rp.maxLife;
      const fade = 1 - p;

      if (style === 'petal_puff') {
        ctx.fillStyle = '#ff9ebb';
        ctx.globalAlpha = fade * 0.72;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + p * 0.6;
          const px = rp.x + Math.cos(a) * (10 + p * 32);
          const py = rp.y + Math.sin(a) * (10 + p * 32);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.5, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (style === 'water_drop') {
        ctx.strokeStyle = '#6ee7d8';
        ctx.globalAlpha = fade * 0.5;
        ctx.lineWidth = 2 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 10 + p * 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = fade * 0.34;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 4 + p * 24, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'ink_splash') {
        ctx.strokeStyle = '#2d2552';
        ctx.globalAlpha = fade * 0.52;
        ctx.lineWidth = 3.2 * (1 - p * 0.45);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 11 + p * 36, 0.25, Math.PI * 1.92);
        ctx.stroke();
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = fade * 0.48;
        ctx.stroke();
      } else if (style === 'spark_bloom') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.globalAlpha = fade * 0.72;
        const inner = 8 + p * 22;
        const outer = 16 + p * 36;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(rp.x + Math.cos(a) * inner, rp.y + Math.sin(a) * inner);
          ctx.lineTo(rp.x + Math.cos(a) * outer, rp.y + Math.sin(a) * outer);
          ctx.stroke();
        }
      } else if (style === 'moon_halo') {
        ctx.strokeStyle = '#e6f0ff';
        ctx.globalAlpha = fade * 0.58;
        ctx.lineWidth = 2.4 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 12 + p * 36, -Math.PI * 0.85, Math.PI * 0.45);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ffe9b8';
        ctx.globalAlpha = fade * 0.42;
        ctx.lineWidth = 2 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 12 + p * 38, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawTailCharm(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    tick: number,
    charm: TailCharmId
  ): void {
    if (charm === 'none') return;
    ctx.save();
    ctx.translate(x, y);
    const sway = Math.sin(tick * 0.14) * 5;

    if (charm === 'silk_tassel') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-8, sway * 0.5, -14, sway);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(-14, sway, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d93838';
      ctx.beginPath();
      ctx.moveTo(-14, sway);
      ctx.lineTo(-28, sway - 5);
      ctx.lineTo(-30, sway);
      ctx.lineTo(-28, sway + 5);
      ctx.closePath();
      ctx.fill();
    } else if (charm === 'paper_lantern') {
      const lx = -16;
      const ly = sway * 0.7 + 4;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lx, ly - 6);
      ctx.stroke();
      this.drawGlow(ctx, lx, ly, 16, '#ffdc78', 0.7);
      ctx.fillStyle = '#ff9d3b';
      ctx.beginPath();
      ctx.roundRect(lx - 5.5, ly - 6, 11, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (charm === 'twin_ribbons') {
      const waveA = Math.sin(tick * 0.18) * 6;
      const waveB = Math.cos(tick * 0.16) * 6;
      ctx.strokeStyle = '#5de2c5';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(-14, -7 + waveA, -30, -4 - waveA * 0.6);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(-13, 8 + waveB, -26, 6 - waveB * 0.6);
      ctx.stroke();
    } else if (charm === 'celestial_pearl') {
      const px = -15;
      const py = sway * 0.5;
      this.drawGlow(ctx, px, py, 16, '#bff4ff', 0.72);
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, 6.4, 0.3, Math.PI * 1.65);
      ctx.stroke();
      ctx.fillStyle = '#f2fcff';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (charm === 'lantern_kite') {
      const kx = -20;
      const ky = sway * 0.8 - 2;
      ctx.strokeStyle = '#ffe6b0';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(kx + 8, ky);
      ctx.stroke();
      // Kite diamond body
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 8);
      ctx.lineTo(kx + 9, ky);
      ctx.lineTo(kx, ky + 8);
      ctx.lineTo(kx - 9, ky);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff6f91';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 8);
      ctx.lineTo(kx + 9, ky);
      ctx.lineTo(kx, ky + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe8a8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(kx - 9, ky);
      ctx.quadraticCurveTo(kx - 16, ky + sway, kx - 22, ky - sway * 0.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawPickupLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    col: OrbColor,
    tick: number,
    capCol = '#3c1e44'
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(tick * 0.05) * 0.1);

    this.drawGlow(ctx, 0, 0, 34, '#ffdc78', 0.78);

    // Tassel cord
    ctx.strokeStyle = '#ffc532';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(Math.sin(tick * 0.09) * 3, 25);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#ff9d3b';
    ctx.strokeStyle = '#5a2018';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 9);
    ctx.fill();
    ctx.stroke();

    // Ribs
    ctx.strokeStyle = 'rgba(255, 232, 168, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(-4, 12);
    ctx.moveTo(4, -12);
    ctx.lineTo(4, 12);
    ctx.stroke();

    // Caps harmonized with the active backdrop silhouette tone
    ctx.fillStyle = capCol;
    ctx.fillRect(-6, -16, 12, 4);
    ctx.fillRect(-6, 12, 12, 4);

    // Inner candle glow
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(0, 1, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPearl(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
    const pulse = 1 + Math.sin(tick * 0.09) * 0.08;
    ctx.save();
    ctx.translate(x, y);

    this.drawGlow(ctx, 0, 0, 34 * pulse, '#bff4ff', 0.88);

    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // Specular pearl gleam
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4, -4, 4, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting cyan ring
    ctx.strokeStyle = 'rgba(191, 244, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 6, tick * 0.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private getGaleGrad(ctx: CanvasRenderingContext2D, style: OniStyleSpec): CanvasGradient {
    const key = `${style.id}:${CANONICAL_PLAY_WIDTH}`;
    const existing = this.galeGradCache.get(key);
    if (existing) return existing;
    const grad = ctx.createLinearGradient(
      CANONICAL_PLAY_WIDTH - 124,
      0,
      CANONICAL_PLAY_WIDTH,
      0
    );
    grad.addColorStop(0, `rgba(${style.washRgb}, 0)`);
    grad.addColorStop(0.55, `rgba(${style.washRgb}, 0.3)`);
    grad.addColorStop(0.84, `rgba(${style.accentRgb}, 0.42)`);
    grad.addColorStop(1, `rgba(${style.accentRgb}, 0.56)`);
    this.galeGradCache.set(key, grad);
    return grad;
  }

  private drawOniWarning(ctx: CanvasRenderingContext2D, warn: GaleWarning): void {
    const a = Math.sin((warn.life / warn.maxLife) * Math.PI);
    if (a <= 0.02) return;

    const style = warn.style ? ONI_STYLES[warn.style] : ONI_STYLES.teal;
    const edgeX = CANONICAL_PLAY_WIDTH;
    const cx = edgeX - 28;
    const cy = warn.y;
    const progress = 1 - warn.life / warn.maxLife;
    const pulse = 1 + progress * 0.14;
    const drift = Math.sin(progress * Math.PI * 4) * 2.5;

    ctx.globalAlpha = a * 0.94;
    ctx.fillStyle = this.getGaleGrad(ctx, style);
    ctx.fillRect(edgeX - 124, cy - 22, 124, 44);

    // Soft ambient glow halo colored for the incoming Swift dragon
    this.drawGlow(ctx, cx, cy, 28 * pulse, style.accent, 0.44);

    // Tapered lineless directional chevrons pointing left
    ctx.fillStyle = `rgba(${style.accentRgb}, 0.88)`;
    ctx.beginPath();
    ctx.moveTo(cx - 29 - drift, cy);
    ctx.lineTo(cx - 19 - drift, cy - 7.5);
    ctx.lineTo(cx - 22 - drift, cy);
    ctx.lineTo(cx - 19 - drift, cy + 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.eyeCore;
    ctx.beginPath();
    ctx.moveTo(cx - 22 - drift * 0.6, cy);
    ctx.lineTo(cx - 15 - drift * 0.6, cy - 5);
    ctx.lineTo(cx - 17.5 - drift * 0.6, cy);
    ctx.lineTo(cx - 15 - drift * 0.6, cy + 5);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(cx + 2, cy);
    ctx.scale(pulse, pulse);

    // Miniature trailing spirit wisps in the incoming dragon's smoke palette
    ctx.fillStyle = style.smokeOuter;
    ctx.globalAlpha = a * 0.72;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.quadraticCurveTo(15, -8, 22, -4);
    ctx.quadraticCurveTo(14, -1, 5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = style.smokeInner;
    ctx.globalAlpha = a * 0.68;
    ctx.beginPath();
    ctx.moveTo(5, 1);
    ctx.quadraticCurveTo(16, 4, 21, 7);
    ctx.quadraticCurveTo(12, 6, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = a * 0.94;

    // Miniature horns matching incoming style silhouette
    ctx.save();
    ctx.scale(0.62, 0.62);
    this.drawOniHorns(ctx, style, 0.85, true);
    ctx.restore();

    // Layered lineless mini dragon head emblem facing left
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.moveTo(-15, 0.5);
    ctx.quadraticCurveTo(-8, -8, 5, -7);
    ctx.quadraticCurveTo(12, -3, 10, 4.5);
    ctx.quadraticCurveTo(2, 9.5, -8, 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.core;
    ctx.beginPath();
    ctx.moveTo(-14.5, 0);
    ctx.quadraticCurveTo(-7.5, -7.8, 4.5, -6.6);
    ctx.quadraticCurveTo(11, -2.5, 9, 3.8);
    ctx.quadraticCurveTo(1.5, 8.2, -7.8, 6.2);
    ctx.closePath();
    ctx.fill();

    // Underside highlight
    ctx.fillStyle = style.belly;
    ctx.beginPath();
    ctx.ellipse(-2.5, 5.2, 5.6, 2.1, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Luminous crest brow sweep
    ctx.fillStyle = style.accent;
    ctx.beginPath();
    ctx.moveTo(-9, -4.5);
    ctx.quadraticCurveTo(-1, -6.5, 6.5, -3.5);
    ctx.quadraticCurveTo(0, -2.5, -7.5, -1.8);
    ctx.closePath();
    ctx.fill();

    // Piercing glowing eye slit + trailing accent streak
    ctx.fillStyle = style.eyeCore;
    ctx.beginPath();
    ctx.moveTo(-8, -1.2);
    ctx.quadraticCurveTo(-3.5, -2.5, -0.5, -0.5);
    ctx.quadraticCurveTo(-4.2, 1.4, -8, -1.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(${style.accentRgb}, 0.8)`;
    ctx.beginPath();
    ctx.moveTo(-1, -0.6);
    ctx.quadraticCurveTo(6, -1.5, 12, -2.2);
    ctx.quadraticCurveTo(6, 0.4, -1, 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawTaperedWisp(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    c1x: number,
    c1y: number,
    c2x: number,
    c2y: number,
    halfWidth: number
  ): void {
    // Organic tapered filled smoke ribbon — thick near torso, dissolving softly to a point
    ctx.beginPath();
    ctx.moveTo(x0, y0 - halfWidth);
    ctx.bezierCurveTo(
      c1x,
      c1y - halfWidth * 0.76,
      c2x,
      c2y - halfWidth * 0.34,
      x1,
      y1
    );
    ctx.bezierCurveTo(
      c2x,
      c2y + halfWidth * 0.38,
      c1x,
      c1y + halfWidth * 0.84,
      x0,
      y0 + halfWidth
    );
    ctx.closePath();
    ctx.fill();
  }

  private drawOniSmoke(
    ctx: CanvasRenderingContext2D,
    cloud: StormCloud,
    style: OniStyleSpec,
    tick: number,
    isEnraged: boolean,
    isSwift: boolean
  ): void {
    const waveA = Math.sin(tick * (isSwift ? 0.24 : 0.12) + cloud.phase) * (isSwift ? 3.2 : 6.0);
    const waveB = Math.sin(tick * (isSwift ? 0.21 : 0.105) + cloud.phase + 2.1) * (isSwift ? 2.8 : 5.4);
    const waveC = Math.sin(tick * (isSwift ? 0.26 : 0.135) + cloud.phase + 4.0) * (isSwift ? 2.2 : 4.6);
    const reach = isSwift ? 72 : isEnraged ? 66 : 58;
    const baseAlpha = ctx.globalAlpha;

    // Outer deep jewel spirit-smoke ribbons dissolving rightward behind the serpent
    ctx.globalAlpha = baseAlpha * 0.68;
    ctx.fillStyle = style.smokeOuter;
    this.drawTaperedWisp(
      ctx,
      14,
      -4,
      reach,
      -8 + waveA,
      28,
      -13 + waveA * 0.45,
      46,
      -1 - waveA * 0.5,
      isEnraged ? 8.2 : isSwift ? 5.6 : 7.0
    );
    this.drawTaperedWisp(
      ctx,
      16,
      6,
      reach - 4,
      8 + waveB,
      30,
      14 + waveB * 0.42,
      45,
      1 - waveB * 0.48,
      isEnraged ? 8.8 : isSwift ? 5.8 : 7.6
    );
    ctx.globalAlpha = baseAlpha * 0.52;
    this.drawTaperedWisp(
      ctx,
      10,
      12,
      reach - 16,
      15 + waveC,
      24,
      18 + waveC * 0.5,
      36,
      11 - waveC * 0.3,
      isSwift ? 4.2 : 5.4
    );

    // Inner mid-tone silk highlights matching the dragon's layered volume
    ctx.globalAlpha = baseAlpha * 0.58;
    ctx.fillStyle = style.smokeInner;
    this.drawTaperedWisp(
      ctx,
      18,
      -3.5,
      reach - 9,
      -6.5 + waveA * 0.85,
      30,
      -9.5 + waveA * 0.4,
      44,
      -2 - waveA * 0.4,
      isEnraged ? 4.4 : isSwift ? 3.2 : 3.8
    );
    this.drawTaperedWisp(
      ctx,
      19,
      5,
      reach - 12,
      6 + waveB * 0.82,
      31,
      10.5 + waveB * 0.35,
      43,
      2 - waveB * 0.4,
      isEnraged ? 4.6 : isSwift ? 3.2 : 4.0
    );

    // Rising rank embers (unmistakable Enraged cue across every color) + style motes
    if (isEnraged) {
      for (let i = 0; i < 4; i++) {
        const cycle = (tick * 0.03 + cloud.phase * 0.7 + i * 0.25) % 1;
        const ex = 12 + cycle * 52;
        const ey = (i - 1.5) * 7.5 + Math.sin(tick * 0.13 + i * 2.1 + cloud.phase) * 5 - cycle * 4;
        const er = (1 - cycle * 0.6) * 2.5;
        ctx.globalAlpha = baseAlpha * (1 - cycle * 0.65);
        ctx.fillStyle = i % 2 === 0 ? '#ff6f3d' : '#ffe29e';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style.motes === 'dew' || style.motes === 'spark') {
      for (let i = 0; i < 3; i++) {
        const cycle = (tick * (style.motes === 'spark' ? 0.045 : 0.026) + cloud.phase * 0.8 + i * 0.33) % 1;
        const ex = 14 + cycle * 46;
        const ey = (i - 1) * 8 + Math.sin(tick * 0.14 + i * 2.2 + cloud.phase) * 4.5;
        ctx.globalAlpha = baseAlpha * (1 - cycle * 0.68);
        ctx.fillStyle = i === 1 ? style.eyeCore : style.accent;
        if (style.motes === 'spark') {
          const s = (1 - cycle * 0.5) * 2.8;
          ctx.beginPath();
          ctx.moveTo(ex - s, ey);
          ctx.lineTo(ex, ey - s * 0.65);
          ctx.lineTo(ex + s, ey);
          ctx.lineTo(ex, ey + s * 0.65);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(ex, ey, (1 - cycle * 0.55) * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Swift tapered slipstream speed shards (unmistakable Swift cue across every color)
    if (isSwift) {
      for (let i = -1; i <= 1; i++) {
        const len = 58 + Math.sin(tick * 0.28 + i * 1.4 + cloud.phase) * 9;
        const sy = i * 9.5;
        const sx = i === 0 ? 18 : 14;
        const hw = i === 0 ? 1.5 : 1.15;
        ctx.globalAlpha = baseAlpha * (i === 0 ? 0.82 : 0.68);
        ctx.fillStyle = i === 0 ? style.eyeCore : i === -1 ? style.accent : '#ff6f3d';
        ctx.beginPath();
        ctx.moveTo(sx, sy - hw);
        ctx.quadraticCurveTo(sx + (len - sx) * 0.45, sy - hw * 0.55, len, sy);
        ctx.quadraticCurveTo(sx + (len - sx) * 0.45, sy + hw * 0.55, sx, sy + hw);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.globalAlpha = baseAlpha;
  }

  private drawOniHorns(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    pulse: number,
    isMini = false
  ): void {
    switch (style.horns) {
      case 'bull': {
        ctx.fillStyle = style.hornFar;
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.quadraticCurveTo(14, -22, 1, -31);
        ctx.quadraticCurveTo(3, -21, -4, -9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = style.hornTip;
        ctx.beginPath();
        ctx.arc(1.5, -30, 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(-2, -9);
        ctx.quadraticCurveTo(-8, -24, -18, -26);
        ctx.quadraticCurveTo(-11, -17, -6, -8);
        ctx.closePath();
        ctx.fill();

        if (!isMini) {
          ctx.strokeStyle = style.shade;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-5.5, -12.5);
          ctx.lineTo(-9.5, -11);
          ctx.moveTo(-9, -17.5);
          ctx.lineTo(-13.5, -15.5);
          ctx.stroke();
        }
        ctx.fillStyle = pulse > 0.85 ? style.eyeCore : style.hornTip;
        ctx.beginPath();
        ctx.arc(-18, -25.8, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'blade': {
        ctx.fillStyle = style.hornFar;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.quadraticCurveTo(10, -21, 24, -18);
        ctx.quadraticCurveTo(14, -11, 5, -5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(-4, -7);
        ctx.quadraticCurveTo(11, -19, 30, -13);
        ctx.quadraticCurveTo(16, -7, 4, -2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.eyeCore;
        ctx.beginPath();
        ctx.moveTo(2, -7.2);
        ctx.quadraticCurveTo(14, -13.5, 25, -12.6);
        ctx.quadraticCurveTo(14, -11, 2, -5.8);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'stag': {
        ctx.strokeStyle = style.hornFar;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.quadraticCurveTo(10, -23, 21, -26);
        ctx.moveTo(11, -21);
        ctx.lineTo(13, -31);
        ctx.stroke();

        ctx.strokeStyle = style.hornNear;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-3, -9);
        ctx.quadraticCurveTo(-5, -25, 6, -34);
        ctx.moveTo(-1, -21);
        ctx.lineTo(-10, -28);
        ctx.stroke();

        // Luminous jade leaf buds on antler tips
        ctx.fillStyle = style.hornTip;
        for (let b = 0; b < ONI_STAG_BUDS.length; b++) {
          const [bx, by] = ONI_STAG_BUDS[b];
          ctx.beginPath();
          ctx.arc(bx, by, isMini ? 2.8 : 2.9, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'crescent': {
        ctx.fillStyle = style.hornFar;
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.quadraticCurveTo(16, -24, 24, -15);
        ctx.quadraticCurveTo(14, -17, 6, -7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(-2, -9);
        ctx.quadraticCurveTo(0, -30, 14, -34);
        ctx.quadraticCurveTo(5, -23, 2, -9);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.hornTip;
        ctx.beginPath();
        ctx.arc(14, -33.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'tiara': {
        // Angular gilded sun-tiara crown crest with radiant peak gem
        ctx.fillStyle = style.hornFar;
        ctx.beginPath();
        ctx.moveTo(-5, -9);
        ctx.lineTo(1, -30);
        ctx.lineTo(6, -15);
        ctx.lineTo(16, -27);
        ctx.lineTo(10, -8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(-8, -8);
        ctx.lineTo(-4, -27);
        ctx.lineTo(3, -13);
        ctx.lineTo(9, -31);
        ctx.lineTo(8, -7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.arc(0, -16.5, isMini ? 3.2 : 2.9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'lightning': {
        ctx.strokeStyle = style.hornFar;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.lineTo(8, -19);
        ctx.lineTo(3, -21);
        ctx.lineTo(14, -31);
        ctx.stroke();

        ctx.strokeStyle = style.hornNear;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-3, -9);
        ctx.lineTo(5, -20);
        ctx.lineTo(-1, -22);
        ctx.lineTo(16, -34);
        ctx.stroke();

        ctx.fillStyle = style.hornTip;
        ctx.beginPath();
        ctx.arc(16, -34, 2.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'fox': {
        // Tall petal-tipped spirit ears paired with sleek curved accent horn
        for (let e = 0; e < ONI_FOX_EARS.length; e++) {
          const [ex, tipX, tipY] = ONI_FOX_EARS[e];
          ctx.fillStyle = style.core;
          ctx.beginPath();
          ctx.moveTo(ex + 4.5, -8);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(ex - 4.5, -8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = style.hornNear;
          ctx.beginPath();
          ctx.moveTo(ex + 2.2, -9);
          ctx.lineTo(tipX - 2, tipY + 6);
          ctx.lineTo(ex - 2.2, -9);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = style.hornTip;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'antler':
      default: {
        ctx.strokeStyle = style.hornFar;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.quadraticCurveTo(6, -22, 16, -24);
        ctx.stroke();

        ctx.strokeStyle = style.hornNear;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-4, -9);
        ctx.quadraticCurveTo(-2, -23, 8, -28);
        ctx.stroke();
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(-7, -23);
        ctx.stroke();
        break;
      }
    }
  }

  private drawOniRuff(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    tick: number,
    phase: number
  ): void {
    switch (style.ruff) {
      case 'flame': {
        for (let m = 0; m < 4; m++) {
          const my = -8.5 + m * 6.2;
          const sway = Math.sin(tick * 0.19 + m + phase) * 2;
          ctx.fillStyle = m % 2 === 0 ? style.smokeInner : style.accent;
          ctx.beginPath();
          ctx.moveTo(8, my - 3.6);
          ctx.quadraticCurveTo(18, my - 2 + sway, 23, my + sway);
          ctx.quadraticCurveTo(16, my + 3.8 + sway * 0.6, 8, my + 3.6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'cheekfin': {
        for (let f = 0; f < 3; f++) {
          const fy = -5 + f * 5.2;
          ctx.fillStyle = f === 1 ? style.belly : style.smokeInner;
          ctx.beginPath();
          ctx.moveTo(6, fy - 2.6);
          ctx.quadraticCurveTo(15, fy - 3 + Math.sin(tick * 0.25 + f + phase) * 1.6, 22, fy + 1);
          ctx.quadraticCurveTo(13, fy + 3, 6, fy + 2.6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'fern': {
        for (let l = 0; l < 4; l++) {
          const ly = -8 + l * 5.5;
          const sway = Math.sin(tick * 0.14 + l * 0.7 + phase) * 1.5;
          ctx.fillStyle = l % 2 === 0 ? style.belly : style.smokeInner;
          ctx.beginPath();
          ctx.ellipse(12, ly + sway, 7.2, 3.2, -0.35 + l * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'cloud': {
        const puffs: [number, number, number, string][] = [
          [10, -8, 6.2, style.belly],
          [15, -2, 6.6, style.smokeInner],
          [13, 5, 6.2, style.belly],
          [7, 10, 5.2, style.core],
        ];
        for (const [mx, my, mr, col] of puffs) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(mx, my + Math.sin(tick * 0.12 + my * 0.5 + phase) * 1.4, mr, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'sunray': {
        for (let r = 0; r < 5; r++) {
          const ang = -0.95 + r * 0.46;
          const len = r === 2 ? 23 : 19;
          ctx.fillStyle = r % 2 === 0 ? style.hornNear : style.accent;
          ctx.beginPath();
          ctx.moveTo(6 + Math.cos(ang - 0.14) * 5, Math.sin(ang - 0.14) * 5);
          ctx.lineTo(6 + Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.lineTo(6 + Math.cos(ang + 0.14) * 5, Math.sin(ang + 0.14) * 5);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'petal': {
        for (let p = 0; p < 4; p++) {
          ctx.fillStyle = p % 2 === 0 ? style.hornNear : style.belly;
          ctx.beginPath();
          ctx.ellipse(12, -7 + p * 5.2, 6.4, 3.6, 0.35 - p * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'mane':
      default: {
        const manePuffs: [number, number, number, string][] = [
          [11, -7, 6.4, style.smokeInner],
          [14, 0, 6.0, style.belly],
          [10, 8, 6.0, style.smokeInner],
          [4, 11, 4.8, style.core],
        ];
        for (const [mx, my, mr, col] of manePuffs) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(mx, my + Math.sin(tick * 0.13 + my + phase) * 1.2, mr, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  }

  private drawOniWing(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    px: number,
    py: number,
    r: number,
    i: number,
    tick: number,
    phase: number
  ): void {
    if (style.wing === 'none' || i > 1) return;
    const flap = Math.sin(tick * (style.wing === 'gale' ? 0.22 : 0.17) - i * 0.65 + phase) * 4.0;
    const wingH = i === 0 ? 19 : 13.5;

    if (style.wing === 'membrane') {
      // Broad bat-like bronze dragon wing with warm gilded rib edge
      ctx.fillStyle = style.smokeInner;
      ctx.beginPath();
      ctx.moveTo(px - 2, py - r * 0.3);
      ctx.lineTo(px + 9, py - wingH - flap);
      ctx.lineTo(px + 22, py - wingH * 0.72 - flap * 0.85);
      ctx.quadraticCurveTo(px + 13, py - wingH * 0.4 - flap * 0.4, px + 14, py - r * 0.15);
      ctx.quadraticCurveTo(px + 6, py - r * 0.5, px + 2, py - r * 0.25);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = style.hornNear;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - 1, py - r * 0.3);
      ctx.lineTo(px + 9, py - wingH - flap);
      ctx.lineTo(px + 21, py - wingH * 0.72 - flap * 0.85);
      ctx.stroke();
    } else if (style.wing === 'phoenix') {
      // Layered silk-feathered dorsal wing plumes
      ctx.fillStyle = style.belly;
      ctx.beginPath();
      ctx.moveTo(px - 1, py - r * 0.3);
      ctx.quadraticCurveTo(px + 7, py - wingH - flap, px + 23, py - wingH + 5 - flap * 1.05);
      ctx.quadraticCurveTo(px + 13, py - wingH * 0.35 - flap * 0.3, px + 6, py - r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = style.accent;
      ctx.beginPath();
      ctx.moveTo(px, py - r * 0.42);
      ctx.quadraticCurveTo(px + 6, py - wingH * 0.72 - flap * 0.75, px + 16, py - wingH * 0.58 - flap * 0.85);
      ctx.quadraticCurveTo(px + 8, py - r * 0.3, px + 4, py - r * 0.25);
      ctx.closePath();
      ctx.fill();
    } else {
      // Sleek swept gale wing-fin
      ctx.fillStyle = style.belly;
      ctx.beginPath();
      ctx.moveTo(px - 2, py - r * 0.35);
      ctx.quadraticCurveTo(px + 6, py - wingH - flap, px + 21, py - wingH + 6 - flap * 0.9);
      ctx.quadraticCurveTo(px + 12, py - wingH * 0.35 - flap * 0.3, px + 5, py - r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = style.accent;
      ctx.beginPath();
      ctx.moveTo(px, py - r * 0.45);
      ctx.quadraticCurveTo(px + 7, py - wingH * 0.7 - flap * 0.6, px + 15, py - wingH * 0.55 - flap * 0.8);
      ctx.quadraticCurveTo(px + 8, py - r * 0.3, px + 3, py - r * 0.25);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawOniCrest(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    px: number,
    py: number,
    r: number,
    i: number,
    isEnraged: boolean
  ): void {
    ctx.fillStyle = style.accent;
    switch (style.crest) {
      case 'flame': {
        ctx.beginPath();
        ctx.moveTo(px - 3.6, py - r * 0.5);
        ctx.lineTo(px + 0.5, py - r - (i < 3 ? 6.6 : 4.2));
        ctx.lineTo(px + 4.4, py - r * 0.45);
        ctx.closePath();
        ctx.fill();
        if (i < 3) {
          ctx.fillStyle = style.eyeCore;
          ctx.beginPath();
          ctx.moveTo(px - 1.4, py - r * 0.6);
          ctx.lineTo(px + 0.4, py - r - 3.5);
          ctx.lineTo(px + 2.2, py - r * 0.55);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'fin': {
        ctx.beginPath();
        ctx.moveTo(px - 3.5, py - r * 0.45);
        ctx.quadraticCurveTo(px + 3.5, py - r - 4.8, px + 7.6, py - r * 0.25);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'leaf': {
        ctx.beginPath();
        ctx.moveTo(px - 3.4, py - r * 0.55);
        ctx.quadraticCurveTo(px + 1.5, py - r - 7, px + 5.2, py - r * 0.45);
        ctx.quadraticCurveTo(px + 1.2, py - r - 1.5, px - 3.4, py - r * 0.55);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'cloud': {
        ctx.fillStyle = style.belly;
        ctx.beginPath();
        ctx.arc(px + 0.8, py - r - 1.8, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.arc(px - 0.5, py - r - 3.2, 1.9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'diamond': {
        ctx.beginPath();
        ctx.moveTo(px, py - r - 6.2);
        ctx.lineTo(px + 4, py - r * 0.65);
        ctx.lineTo(px, py - r * 0.35);
        ctx.lineTo(px - 4, py - r * 0.65);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'crystal': {
        ctx.beginPath();
        ctx.moveTo(px - 3.8, py - r * 0.45);
        ctx.lineTo(px - 1.0, py - r - (i < 3 ? 7.8 : 5));
        ctx.lineTo(px + 1.8, py - r - 2.6);
        ctx.lineTo(px + 4.2, py - r * 0.45);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'classic':
      default: {
        ctx.beginPath();
        ctx.moveTo(px - 3.2, py - r * 0.55);
        ctx.lineTo(px + 0.5, py - r - (isEnraged && i < 3 ? 6.2 : 4.6));
        ctx.lineTo(px + 3.8, py - r * 0.5);
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
  }

  private drawOniTailTip(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    px: number,
    py: number,
    r: number,
    flutter: number,
    isSwift: boolean
  ): void {
    const tailKind = isSwift && style.tail === 'plume' ? 'swallow' : style.tail;
    switch (tailKind) {
      case 'swallow': {
        ctx.fillStyle = style.smokeInner;
        ctx.beginPath();
        ctx.moveTo(px + 1, py);
        ctx.quadraticCurveTo(px + 11, py - 9 + flutter * 0.5, px + 22, py - 7 + flutter);
        ctx.lineTo(px + 13, py + flutter * 0.25);
        ctx.lineTo(px + 22, py + 7 + flutter);
        ctx.quadraticCurveTo(px + 11, py + 9 + flutter * 0.5, px + 1, py);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'flame': {
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.moveTo(px, py - r * 0.6);
        ctx.quadraticCurveTo(px + 12, py - 10 + flutter * 0.6, px + 20, py - 5 + flutter);
        ctx.quadraticCurveTo(px + 11, py - 1, px + 17, py + 4 + flutter * 0.7);
        ctx.quadraticCurveTo(px + 9, py + 8, px, py + r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = style.eyeCore;
        ctx.beginPath();
        ctx.moveTo(px + 2, py - 1.5);
        ctx.quadraticCurveTo(px + 9, py - 3.5 + flutter * 0.3, px + 13, py + flutter * 0.5);
        ctx.quadraticCurveTo(px + 8, py + 2.5, px + 2, py + 1.5);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'fan': {
        ctx.fillStyle = style.belly;
        ctx.beginPath();
        ctx.moveTo(px + 1, py);
        ctx.quadraticCurveTo(px + 12, py - 11 + flutter * 0.5, px + 20, py - 6 + flutter);
        ctx.lineTo(px + 17, py - 1 + flutter * 0.6);
        ctx.lineTo(px + 22, py + 3 + flutter);
        ctx.quadraticCurveTo(px + 12, py + 11 + flutter * 0.5, px + 1, py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.arc(px + 15, py + flutter * 0.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'twinribbon': {
        ctx.fillStyle = style.belly;
        ctx.beginPath();
        ctx.moveTo(px + 1, py - 2);
        ctx.quadraticCurveTo(px + 12, py - 9 + flutter, px + 26, py - 5 - flutter * 0.6);
        ctx.quadraticCurveTo(px + 12, py - 4 + flutter * 0.8, px + 1, py + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.moveTo(px + 1, py + 1);
        ctx.quadraticCurveTo(px + 13, py + 8 - flutter * 0.5, px + 25, py + 7 + flutter);
        ctx.quadraticCurveTo(px + 11, py + 4 - flutter * 0.3, px + 1, py + 3);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'spear': {
        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(px + 1, py);
        ctx.lineTo(px + 10, py - 7.5 + flutter * 0.4);
        ctx.lineTo(px + 24, py + flutter * 0.7);
        ctx.lineTo(px + 10, py + 7.5 + flutter * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.moveTo(px + 7, py);
        ctx.lineTo(px + 12, py - 3 + flutter * 0.4);
        ctx.lineTo(px + 19, py + flutter * 0.6);
        ctx.lineTo(px + 12, py + 3 + flutter * 0.4);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'chevron': {
        ctx.fillStyle = style.hornNear;
        ctx.beginPath();
        ctx.moveTo(px + 1, py);
        ctx.lineTo(px + 15, py - 9.5 + flutter * 0.5);
        ctx.lineTo(px + 23, py - 8 + flutter);
        ctx.lineTo(px + 13, py + flutter * 0.3);
        ctx.lineTo(px + 23, py + 8 + flutter);
        ctx.lineTo(px + 15, py + 9.5 + flutter * 0.5);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'triple': {
        const plumes: [number, number, string][] = [
          [-9, 22, style.smokeInner],
          [0, 26, style.accent],
          [9, 20, style.hornNear],
        ];
        for (const [angY, len, col] of plumes) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(px + 1, py);
          ctx.quadraticCurveTo(px + len * 0.55, py + angY * 0.65 + flutter * 0.6, px + len, py + angY + flutter);
          ctx.quadraticCurveTo(px + len * 0.45, py + angY * 0.15 + flutter * 0.4, px + 1, py + 2.2);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'plume':
      default: {
        ctx.fillStyle = style.smokeInner;
        ctx.beginPath();
        ctx.moveTo(px + 1, py - r * 0.55);
        ctx.quadraticCurveTo(px + 14, py - 7 + flutter * 0.6, px + 19, py + flutter);
        ctx.quadraticCurveTo(px + 12, py + 8 + flutter * 0.5, px + 1, py + r * 0.55);
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
  }

  private drawOniMask(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    if (cloud.kind === 'crow') {
      this.drawCinderCrow(ctx, cloud, tick);
      return;
    }
    if (cloud.kind === 'moth') {
      this.drawSpiritMoth(ctx, cloud, tick);
      return;
    }
    if (cloud.kind === 'carp') {
      this.drawTempestCarp(ctx, cloud, tick);
      return;
    }
    if (cloud.kind === 'crane') {
      this.drawMirrorCrane(ctx, cloud, tick);
      return;
    }
    if (cloud.kind === 'kirin') {
      this.drawEclipseKirin(ctx, cloud, tick);
      return;
    }

    const isEnraged = cloud.kind === 'thunder';
    const isSwift = cloud.kind === 'gale';
    const style = resolveOniStyle(cloud);

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Ambient soft radial glow behind each dragon head (cached sprite blit)
    const glowPulse = Math.sin(tick * 0.1 + cloud.phase) * 0.06;
    const glowColor = isEnraged ? '#ff5a49' : style.accent;
    this.drawGlow(
      ctx,
      -6,
      0,
      isEnraged ? 42 : isSwift ? 38 : 34,
      glowColor,
      (isEnraged ? 0.44 : isSwift ? 0.36 : 0.3) + glowPulse
    );

    // Layered soft jewel spirit smoke & rank cues flow behind the serpentine body
    this.drawOniSmoke(ctx, cloud, style, tick, isEnraged, isSwift);

    if (isEnraged) {
      this.drawEnragedOni(ctx, cloud, style, tick);
    } else if (isSwift) {
      this.drawSwiftOni(ctx, cloud, style, tick);
    } else {
      this.drawScoutOni(ctx, cloud, style, tick);
    }

    ctx.restore();
  }

  /**
   * Renders a tightly cropped high-clarity head/face portrait using the exact
   * in-game canvas artwork for each of the 8 Classic enemies.
   */
  public renderEnemyPortrait(
    ctx: CanvasRenderingContext2D,
    id:
      | 'scout'
      | 'enraged'
      | 'swift'
      | 'crow'
      | 'moth'
      | 'carp'
      | 'crane'
      | 'kirin',
    width: number,
    height: number
  ): void {
    ctx.save();
    ctx.clearRect(0, 0, width, height);

    const baseScale = Math.min(width, height) / 48;
    const cx = width * 0.5;
    const cy = height * 0.5;

    const makeCloud = (overrides: Partial<StormCloud> = {}): StormCloud => ({
      id: 0,
      x: 0,
      y: 0,
      baseY: 0,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: false,
      ...overrides,
    });

    const applyView = (focusX: number, focusY: number, zoom: number, offsetX = 0, offsetY = 0) => {
      const s = baseScale * zoom;
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.translate(-focusX - offsetX, -focusY - offsetY);
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (id) {
      case 'scout':
        applyView(-16, -2, 1.04);
        this.drawScoutOni(ctx, makeCloud({ kind: 'mist', style: 'indigo' }), ONI_STYLES.indigo, 0);
        break;
      case 'enraged':
        applyView(-17, -2, 1.02);
        this.drawEnragedOni(ctx, makeCloud({ kind: 'thunder', style: 'crimson' }), ONI_STYLES.crimson, 6);
        break;
      case 'swift':
        applyView(-19, -2, 1.04);
        this.drawSwiftOni(ctx, makeCloud({ kind: 'gale', style: 'teal' }), ONI_STYLES.teal, 0);
        break;
      case 'crow':
        applyView(-14, -1, 1.16, 210, 0);
        this.drawCinderCrow(ctx, makeCloud({ kind: 'crow', x: 210, spawnX: 420, dir: 1 }), 0);
        break;
      case 'moth':
        applyView(-6, 0, 0.84);
        this.drawSpiritMoth(ctx, makeCloud({ kind: 'moth' }), 6);
        break;
      case 'carp':
        applyView(-13, -1, 1.18, 230, 0);
        this.drawTempestCarp(ctx, makeCloud({ kind: 'carp', x: 230, spawnX: 460, dir: -1 }), 0);
        break;
      case 'crane':
        applyView(-22, -3, 1.04);
        this.drawMirrorCrane(ctx, makeCloud({ kind: 'crane', hoverTicks: 0, darted: false }), 0);
        break;
      case 'kirin':
        applyView(-18, -14, 1.02);
        this.drawEclipseKirin(ctx, makeCloud({ kind: 'kirin', age: 0, phase: 0 }), 0);
        break;
    }

    ctx.restore();
  }

  private drawCinderCrow(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    const dir = cloud.dir ?? 1;
    const spawnX = cloud.spawnX ?? CANONICAL_PLAY_WIDTH + 72;
    const span = Math.max(420, spawnX * 0.92);
    const u = Math.max(0, Math.min(1, (spawnX - cloud.x) / span));
    // Smooth swoop tilt & wing-tuck telegraph near the steep part of the arc
    const slope = dir * Math.cos(u * Math.PI) * 0.48;
    const tuck = Math.sin(u * Math.PI);
    const flap = Math.sin(tick * 0.24 + cloud.phase) * (1 - tuck * 0.55);

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Trailing cinder embers drifting behind the crow
    for (let i = 0; i < 4; i++) {
      const drift = ((tick * 1.9 + i * 19 + cloud.phase * 11) % 44) + 12;
      const ey = Math.sin(tick * 0.17 + i * 2.1 + cloud.phase) * 7 + (i - 1.5) * 3.5;
      const alpha = Math.max(0, 1 - drift / 56) * 0.78;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 110, 62, ${alpha})` : `rgba(255, 206, 102, ${alpha})`;
      ctx.beginPath();
      ctx.arc(drift, ey, 2.4 - (drift / 56) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(slope);
    this.drawGlow(ctx, -4, 0, 38, '#ff6842', 0.34 + tuck * 0.16);

    // Back wing (darker obsidian with vermilion tips)
    ctx.save();
    ctx.translate(2, -3);
    ctx.rotate(-0.4 + flap * 0.55 - tuck * 0.28);
    ctx.fillStyle = '#1b141c';
    ctx.strokeStyle = '#ff6b45';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -24, 30, -17);
    ctx.quadraticCurveTo(22, -8, 12, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Forked phoenix-ember tail feathers (cached gradient)
    const tailWave = Math.sin(tick * 0.2 + cloud.phase) * 2.6;
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'crow_tail', 12, 0, 40, 2, [
      [0, '#18111a'],
      [0.6, '#5c191f'],
      [1, '#ff7340'],
    ]);
    ctx.strokeStyle = '#120c14';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(10, -2);
    ctx.quadraticCurveTo(26, -10 + tailWave, 40, -6 + tailWave);
    ctx.lineTo(29, 0 + tailWave * 0.4);
    ctx.lineTo(38, 9 + tailWave);
    ctx.quadraticCurveTo(23, 8 + tailWave * 0.5, 10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central glowing rachis feather vein on tail
    ctx.strokeStyle = 'rgba(255, 186, 92, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(13, -0.5);
    ctx.quadraticCurveTo(24, -5 + tailWave * 0.7, 36, -5 + tailWave);
    ctx.stroke();

    // Streamlined obsidian body (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'crow_body', -22, -10, 16, 12, [
      [0, '#322236'],
      [0.52, '#19121d'],
      [1, '#451620'],
    ]);
    ctx.strokeStyle = '#0d0910';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 1, 18.5, 10.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sculpted obsidian crown crest feather tufts
    ctx.fillStyle = '#1e1522';
    ctx.beginPath();
    ctx.moveTo(-14, -7.2);
    ctx.lineTo(-9, -14.5);
    ctx.lineTo(-6, -8.5);
    ctx.lineTo(-1, -13.2);
    ctx.lineTo(2, -7.6);
    ctx.closePath();
    ctx.fill();

    // Vermilion breast ember marking & tucked gilded claw silhouette
    ctx.fillStyle = '#e84d3a';
    ctx.beginPath();
    ctx.ellipse(-6, 5.5, 9.2, 3.8, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f3b24a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.lineTo(10, 12.2);
    ctx.lineTo(13.5, 10.8);
    ctx.stroke();

    // Layered shoulder covert plumage arc
    ctx.strokeStyle = 'rgba(255, 134, 72, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-2, -1, 8.2, -0.8, 0.9);
    ctx.stroke();

    // Front swept wing with individual fanned crimson primary tips (cached gradient)
    ctx.save();
    ctx.translate(1, -1);
    ctx.rotate(0.18 - flap * 0.72 + tuck * 0.5);
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'crow_wing', -2, -26, 26, 4, [
      [0, '#ff7b45'],
      [0.32, '#992426'],
      [0.65, '#1c1320'],
      [1, '#120c15'],
    ]);
    ctx.strokeStyle = '#120c14';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(4, -27, 29, -22);
    ctx.quadraticCurveTo(23, -12, 18, -11);
    ctx.quadraticCurveTo(24, -6, 14, -4);
    ctx.quadraticCurveTo(18, 0, 8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fanned molten feather spine highlights
    ctx.strokeStyle = 'rgba(255, 206, 102, 0.74)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4, -10);
    ctx.quadraticCurveTo(14, -16, 25, -19.5);
    ctx.moveTo(5, -6);
    ctx.quadraticCurveTo(12, -10, 19, -11.5);
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(9, -3.5, 14, -4.5);
    ctx.stroke();
    ctx.restore();

    // Curved gilded beak with crisp ridge highlight
    ctx.fillStyle = '#f3b24a';
    ctx.strokeStyle = '#1a0e0e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-16, -2.5);
    ctx.quadraticCurveTo(-28, -2, -31, 3.5);
    ctx.quadraticCurveTo(-24, 3.8, -16, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fff0bd';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-18, -1.2);
    ctx.quadraticCurveTo(-25, -0.8, -28.5, 1.8);
    ctx.stroke();

    // Three glowing amber sun-eyes (signature Yatagarasu detail)
    const eyeGlow = 0.78 + Math.sin(tick * 0.25 + cloud.phase) * 0.2;
    ctx.fillStyle = `rgba(255, 224, 118, ${eyeGlow})`;
    ctx.beginPath();
    ctx.arc(-11.5, -2.6, 2.5, 0, Math.PI * 2);
    ctx.arc(-6.2, -5.8, 1.9, 0, Math.PI * 2);
    ctx.arc(-9.2, 2.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4b33';
    ctx.beginPath();
    ctx.arc(-12, -2.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath();
    ctx.arc(-12.5, -3.2, 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Crisp wing-tuck glint during dive apex
    if (tuck > 0.78) {
      const glint = (tuck - 0.78) / 0.22;
      ctx.strokeStyle = `rgba(255, 232, 150, ${glint * 0.9})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-22, -13);
      ctx.lineTo(-10, -13);
      ctx.moveTo(-16, -19);
      ctx.lineTo(-16, -7);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSpiritMoth(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    const flap = Math.sin(tick * 0.22 + cloud.phase);
    const wingYScale = 0.42 + (flap + 1) * 0.34;
    const flutterRot = Math.cos(tick * 0.08 + cloud.phase) * 0.14;

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.rotate(flutterRot);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Trailing starlight dust behind the scalloped wings
    for (let i = 0; i < 5; i++) {
      const drift = ((tick * 1.15 + i * 16 + cloud.phase * 13) % 46) + 10;
      const dy = Math.sin(tick * 0.14 + i * 1.9 + cloud.phase) * 14;
      const a = Math.max(0, 1 - drift / 56) * 0.72;
      ctx.fillStyle = i % 2 === 0 ? `rgba(229, 214, 255, ${a})` : `rgba(170, 235, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(drift, dy, 1.9 - (drift / 56) * 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawGlow(ctx, 2, 0, 40, '#c7a4ff', 0.36 + flap * 0.06);

    // Upper & lower scalloped translucent luna-moth wings (cached gradients + venation lace)
    const mothTailGrad = this.getCachedLinearGrad(ctx, 'moth_tail', 0, 4, 24, 34, [
      [0, 'rgba(218, 206, 255, 0.88)'],
      [0.55, 'rgba(148, 114, 224, 0.78)'],
      [1, 'rgba(116, 86, 198, 0.25)'],
    ]);
    const mothWingGrad = this.getCachedLinearGrad(ctx, 'moth_wing', -16, -2, 18, 34, [
      [0, 'rgba(246, 242, 255, 0.95)'],
      [0.42, 'rgba(196, 174, 255, 0.9)'],
      [0.82, 'rgba(120, 88, 196, 0.84)'],
      [1, 'rgba(78, 46, 140, 0.88)'],
    ]);

    const drawWingPair = (mirrorY: 1 | -1, scaleX: number) => {
      ctx.save();
      ctx.scale(scaleX, mirrorY * wingYScale);

      // Trailing hindwing ribbon tail
      ctx.fillStyle = mothTailGrad;
      ctx.strokeStyle = 'rgba(49, 27, 88, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.quadraticCurveTo(22, 8, 28, 22);
      ctx.quadraticCurveTo(32, 30, 38, 34);
      ctx.quadraticCurveTo(26, 33, 21, 24);
      ctx.quadraticCurveTo(10, 24, 0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main scalloped forewing
      ctx.fillStyle = mothWingGrad;
      ctx.strokeStyle = '#331d5b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.quadraticCurveTo(-18, 24, -4, 34);
      ctx.quadraticCurveTo(4, 28, 11, 31);
      ctx.quadraticCurveTo(18, 22, 18, 14);
      ctx.quadraticCurveTo(16, 6, 4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Delicate radiating silver wing veins
      ctx.strokeStyle = 'rgba(244, 238, 255, 0.45)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.quadraticCurveTo(-7, 15, -5, 29);
      ctx.moveTo(1, 4);
      ctx.quadraticCurveTo(5, 16, 9, 28);
      ctx.moveTo(3, 5);
      ctx.quadraticCurveTo(11, 11, 15.5, 16);
      ctx.stroke();

      // Scalloped pale border accent edge
      ctx.strokeStyle = 'rgba(202, 240, 255, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-10, 22);
      ctx.quadraticCurveTo(-4, 32, 10, 29);
      ctx.stroke();

      // Luminous moon eyespot with inner crescent
      ctx.fillStyle = '#fef6ff';
      ctx.strokeStyle = '#5c3c9e';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-1, 18, 4.4, 3.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9be8ff';
      ctx.beginPath();
      ctx.arc(-1.8, 18, 1.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.5, 17.3, 0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    drawWingPair(-1, 0.94);
    drawWingPair(1, 1.0);

    // Velvet silver-indigo thorax & segmented abdomen (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'moth_body', -16, 0, 14, 0, [
      [0, '#f4eeff'],
      [0.5, '#7c5db8'],
      [1, '#3b2466'],
    ]);
    ctx.strokeStyle = '#251442';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 15, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle velvet thorax ring bands
    ctx.strokeStyle = 'rgba(236, 224, 255, 0.42)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-4, -4.6);
    ctx.lineTo(-4, 4.6);
    ctx.moveTo(2, -4.4);
    ctx.lineTo(2, 4.4);
    ctx.moveTo(7.5, -3.5);
    ctx.lineTo(7.5, 3.5);
    ctx.stroke();

    // Feathered plumed silver antennae
    const antWave = Math.sin(tick * 0.18 + cloud.phase) * 2.2;
    ctx.strokeStyle = '#f2eaff';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-13, -2);
    ctx.quadraticCurveTo(-24, -10 + antWave, -28, -5 + antWave);
    ctx.moveTo(-13, 2);
    ctx.quadraticCurveTo(-24, 9 - antWave, -28, 4 - antWave);
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(220, 206, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-19, -5.8 + antWave * 0.3);
    ctx.lineTo(-20.5, -9.2 + antWave * 0.45);
    ctx.moveTo(-23, -7 + antWave * 0.65);
    ctx.lineTo(-24.8, -10.1 + antWave * 0.8);
    ctx.moveTo(-19, 5.4 - antWave * 0.3);
    ctx.lineTo(-20.5, 8.8 - antWave * 0.45);
    ctx.moveTo(-23, 6.4 - antWave * 0.65);
    ctx.lineTo(-24.8, 9.6 - antWave * 0.8);
    ctx.stroke();

    // Soft pearl head eyes
    ctx.fillStyle = '#d4f6ff';
    ctx.beginPath();
    ctx.arc(-12.5, -2, 1.8, 0, Math.PI * 2);
    ctx.arc(-12.5, 2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawTempestCarp(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    const dir = cloud.dir ?? -1;
    const spawnX = cloud.spawnX ?? CANONICAL_PLAY_WIDTH + 72;
    const span = Math.max(460, spawnX * 0.95);
    const u = Math.max(0, Math.min(1, (spawnX - cloud.x) / span));
    // Auto-tilt carp nose along its leaping parabola
    const slope = dir * Math.cos(u * Math.PI) * 0.72;
    const swim = Math.sin(tick * 0.25 + cloud.phase);

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Jade sky-spray droplets arching behind the koi
    for (let i = 0; i < 4; i++) {
      const drift = ((tick * 1.7 + i * 17 + cloud.phase * 9) % 44) + 16;
      const dy = Math.sin(i * 1.7 + tick * 0.14) * 9 - dir * (drift * 0.16);
      const a = Math.max(0, 1 - drift / 60) * 0.68;
      ctx.fillStyle = `rgba(118, 240, 218, ${a})`;
      ctx.beginPath();
      ctx.arc(drift, dy, 2.5 - (drift / 60) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(slope);
    this.drawGlow(ctx, -4, 0, 42, '#4ee0cf', 0.32);

    // Translucent forked jade tail fin (cached gradient + delicate fin rays)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'carp_tail', 14, 0, 44, 0, [
      [0, '#2a6ea8'],
      [0.55, 'rgba(94, 224, 210, 0.86)'],
      [1, 'rgba(196, 255, 244, 0.62)'],
    ]);
    ctx.strokeStyle = '#123859';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(16, -2);
    ctx.quadraticCurveTo(31, -17 + swim * 4.5, 42, -13 + swim * 6.5);
    ctx.quadraticCurveTo(32, -2 + swim * 2, 28, 0 + swim * 1.5);
    ctx.quadraticCurveTo(33, 6 + swim * 2, 41, 13 + swim * 6);
    ctx.quadraticCurveTo(28, 17 + swim * 4, 16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(218, 255, 248, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(19, -1);
    ctx.quadraticCurveTo(30, -9 + swim * 3, 38, -11 + swim * 5);
    ctx.moveTo(19, 2);
    ctx.quadraticCurveTo(30, 8 + swim * 3, 37, 11 + swim * 4.8);
    ctx.stroke();

    // Sweeping dorsal fin crest with fin rays
    ctx.fillStyle = 'rgba(112, 232, 216, 0.82)';
    ctx.strokeStyle = '#164262';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(2, -23 + swim * 2, 17, -14 + swim * 2);
    ctx.quadraticCurveTo(10, -8, -10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(212, 255, 246, 0.46)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-3, -10);
    ctx.lineTo(1, -17.5 + swim * 1.6);
    ctx.moveTo(3, -10);
    ctx.lineTo(8, -16 + swim * 1.6);
    ctx.stroke();

    // Armored cobalt & antique-brass koi body (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'carp_body', -26, -12, 18, 12, [
      [0, '#224e8f'],
      [0.45, '#2b6cb0'],
      [0.85, '#193766'],
      [1, '#12274a'],
    ]);
    ctx.strokeStyle = '#0d1f3a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.quadraticCurveTo(-18, -14, 0, -12.5);
    ctx.quadraticCurveTo(16, -10, 21, 0);
    ctx.quadraticCurveTo(15, 11.5, -2, 12.5);
    ctx.quadraticCurveTo(-18, 12, -27, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale belly highlight & double staggered brass armor scale arcs
    ctx.fillStyle = '#e5cf8e';
    ctx.beginPath();
    ctx.ellipse(-4, 8.5, 13, 3.2, 0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 208, 118, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let s = 0; s < 3; s++) {
      const sx = -8 + s * 8;
      ctx.moveTo(sx + Math.cos(-1.05) * 5, -2.5 + Math.sin(-1.05) * 5);
      ctx.arc(sx, -2.5, 5, -1.05, 1.05);
    }
    for (let s = 0; s < 2; s++) {
      const sx = -4 + s * 8;
      ctx.moveTo(sx + Math.cos(-0.9) * 4.5, 3 + Math.sin(-0.9) * 4.5);
      ctx.arc(sx, 3, 4.5, -0.9, 0.9);
    }
    ctx.stroke();

    // Antique brass gill plate, forehead jewel & glowing jade eye
    ctx.strokeStyle = '#f2c866';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-11, 0, 7.5, -0.9, 0.9);
    ctx.stroke();

    ctx.fillStyle = '#ff6d59';
    ctx.beginPath();
    ctx.ellipse(-20.5, -5.5, 2.8, 1.6, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#92ffea';
    ctx.beginPath();
    ctx.arc(-17.5, -2.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d2236';
    ctx.beginPath();
    ctx.arc(-18.2, -2.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eafffa';
    ctx.beginPath();
    ctx.arc(-18.8, -3.1, 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Flowing pectoral fin with fine ray highlights
    ctx.fillStyle = 'rgba(130, 240, 224, 0.8)';
    ctx.strokeStyle = '#153a5a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.quadraticCurveTo(-2, 18 + swim * 3, 12, 19 + swim * 4);
    ctx.quadraticCurveTo(6, 9, -4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 255, 248, 0.45)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-5, 6);
    ctx.quadraticCurveTo(1, 13 + swim * 2, 7, 15.5 + swim * 3);
    ctx.stroke();

    // Long golden koi barbels streaming back
    ctx.strokeStyle = '#f5ce71';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-25, 2);
    ctx.quadraticCurveTo(-18, 11, 2, 12 + swim * 3);
    ctx.moveTo(-23, -1);
    ctx.quadraticCurveTo(-12, -9, 6, -7 - swim * 2.5);
    ctx.stroke();

    ctx.restore();
  }

  private drawMirrorCrane(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    const hovering = !cloud.darted && (cloud.hoverTicks ?? 0) > 0;
    const darted = Boolean(cloud.darted);
    const hoverPulse = hovering ? Math.sin(tick * 0.45 + cloud.phase) * 0.5 + 0.5 : 0;
    const wingBeat = hovering
      ? Math.sin(tick * 0.34 + cloud.phase) * 6
      : darted
      ? -2
      : Math.sin(tick * 0.16 + cloud.phase) * 10;

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Darting speed streaks when flying at high speed
    if (darted) {
      ctx.strokeStyle = 'rgba(255, 240, 224, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.lineTo(54, -10);
      ctx.moveTo(18, 0);
      ctx.lineTo(66, 0);
      ctx.moveTo(14, 10);
      ctx.lineTo(50, 10);
      ctx.stroke();
    }

    // Sacred ornate golden mirror halo behind head/neck (brightest during hover telegraph)
    const haloAlpha = hovering ? 0.65 + hoverPulse * 0.3 : darted ? 0.38 : 0.45;
    const haloR = hovering ? 19 + hoverPulse * 3 : 16;
    this.drawGlow(ctx, -10, -2, hovering ? 46 : 36, hovering ? '#ff5550' : '#ffd27a', hovering ? 0.42 : 0.28);
    ctx.strokeStyle = hovering
      ? `rgba(255, 212, 114, ${haloAlpha})`
      : `rgba(246, 200, 104, ${haloAlpha})`;
    ctx.lineWidth = hovering ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.arc(-8, -2, haloR, 0, Math.PI * 2);
    ctx.stroke();
    // Subtle cardinal bronze-mirror ticks
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-8, -2 - haloR - 2.6);
    ctx.lineTo(-8, -2 - haloR + 1.5);
    ctx.moveTo(-8, -2 + haloR - 1.5);
    ctx.lineTo(-8, -2 + haloR + 2.6);
    ctx.moveTo(-8 - haloR - 2.6, -2);
    ctx.lineTo(-8 - haloR + 1.5, -2);
    ctx.moveTo(-8 + haloR - 1.5, -2);
    ctx.lineTo(-8 + haloR + 2.6, -2);
    ctx.stroke();

    // Trailing scarlet silk ribbon from the back of the neck with gold-tipped tassel
    const rWave = Math.sin(tick * 0.2 + cloud.phase) * 6;
    const rTipY = -2 - rWave * 0.4;
    ctx.strokeStyle = '#d9323f';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.quadraticCurveTo(10, -11 + rWave * 0.4, 24, -4 + rWave);
    ctx.quadraticCurveTo(36, 3 + rWave * 0.6, 48, rTipY);
    ctx.stroke();
    ctx.fillStyle = '#f5c768';
    ctx.beginPath();
    ctx.arc(48, rTipY, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Sumi-ink trailing legs
    ctx.strokeStyle = '#1f232b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.lineTo(31, 6);
    ctx.moveTo(12, 6);
    ctx.lineTo(29, 10);
    ctx.stroke();

    // Back wing
    ctx.fillStyle = '#e7edf2';
    ctx.strokeStyle = '#252a34';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.quadraticCurveTo(8, -22 - wingBeat * 0.65, 26, -16 - wingBeat * 0.5);
    ctx.quadraticCurveTo(18, -4, 6, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ivory crane torso with sumi-ink tail primaries (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'crane_body', -16, -6, 20, 8, [
      [0, '#ffffff'],
      [0.65, '#eef1f5'],
      [1, '#262b35'],
    ]);
    ctx.strokeStyle = '#1b1f28';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(2, 1, 16, 7.2, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front wing (swept razor-sleek when darting, fanned majestically when hovering)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1d222c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (darted) {
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(12, -12, 34, -8);
      ctx.quadraticCurveTo(22, 0, 8, 4);
    } else {
      ctx.moveTo(-5, 0);
      ctx.quadraticCurveTo(4, -27 + wingBeat, 30, -21 + wingBeat);
      ctx.quadraticCurveTo(20, -10 + wingBeat * 0.5, 24, -4 + wingBeat * 0.35);
      ctx.quadraticCurveTo(12, 2, 4, 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sumi-ink secondary wingtip band & layered primary feather lines
    ctx.fillStyle = '#1f242e';
    ctx.beginPath();
    if (darted) {
      ctx.moveTo(18, -8);
      ctx.lineTo(34, -8);
      ctx.lineTo(24, -2);
    } else {
      ctx.moveTo(14, -18 + wingBeat * 0.85);
      ctx.lineTo(30, -21 + wingBeat);
      ctx.lineTo(20, -9 + wingBeat * 0.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(31, 36, 46, 0.28)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (!darted) {
      ctx.moveTo(6, -12 + wingBeat * 0.45);
      ctx.lineTo(18, -14 + wingBeat * 0.72);
      ctx.moveTo(7, -7 + wingBeat * 0.3);
      ctx.lineTo(18, -8 + wingBeat * 0.48);
    } else {
      ctx.moveTo(8, -4);
      ctx.lineTo(22, -6);
    }
    ctx.stroke();

    // Slender crane neck & head
    ctx.strokeStyle = '#1e222b';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.quadraticCurveTo(-17, -6, -23, -3);
    ctx.stroke();
    ctx.strokeStyle = '#fbfcfd';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.quadraticCurveTo(-17, -6, -23, -3);
    ctx.stroke();

    // Crimson crown cap with sunlit highlight
    ctx.fillStyle = '#d62f3e';
    ctx.beginPath();
    ctx.ellipse(-22.5, -6.2, 4.4, 2.3, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 198, 192, 0.58)';
    ctx.beginPath();
    ctx.ellipse(-23.2, -6.8, 1.8, 0.8, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Spear-like ebony/ivory beak
    ctx.fillStyle = '#252932';
    ctx.beginPath();
    ctx.moveTo(-25, -4);
    ctx.lineTo(-39, -2.5);
    ctx.lineTo(-25, -0.6);
    ctx.closePath();
    ctx.fill();

    // Eye & intense crimson hover flare telegraph
    ctx.fillStyle = hovering ? '#ff3847' : '#252932';
    ctx.beginPath();
    ctx.arc(-22.8, -3.2, hovering ? 2.4 : 1.5, 0, Math.PI * 2);
    ctx.fill();
    if (hovering) {
      const flare = 10 + hoverPulse * 8;
      ctx.strokeStyle = `rgba(255, 76, 86, ${0.72 + hoverPulse * 0.28})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-22.8 - flare, -3.2);
      ctx.lineTo(-22.8 + flare, -3.2);
      ctx.moveTo(-22.8, -3.2 - flare * 0.65);
      ctx.lineTo(-22.8, -3.2 + flare * 0.65);
      ctx.stroke();
      ctx.fillStyle = '#fff5f0';
      ctx.beginPath();
      ctx.arc(-22.8, -3.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawEclipseKirin(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    const stridePhase = (cloud.age ?? tick) * 0.055 + cloud.phase;
    const hopSin = Math.sin(stridePhase);
    const gallop = Math.sin(stridePhase * 2);
    // Tilt upward while rising in a stride hop, level at apex, dive slightly on landing
    const pitch = -Math.sign(hopSin) * Math.cos(stridePhase) * 0.22;

    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Golden pulsing hoof ring underneath on stride takeoff/landing
    const nearGround = 1 - Math.abs(hopSin);
    if (nearGround > 0.25) {
      ctx.strokeStyle = `rgba(255, 206, 98, ${(nearGround - 0.25) * 0.72})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-2, 19, 14 + nearGround * 10, 4.2 + nearGround * 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Eclipse corona ring & dark inner crescent disc behind shoulders/antlers
    ctx.save();
    ctx.translate(-6, -4);
    this.drawGlow(ctx, 0, 0, 48, '#f0945e', 0.36);
    ctx.fillStyle = 'rgba(18, 12, 34, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 206, 102, 0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 118, 166, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 26.5, tick * 0.03, tick * 0.03 + Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(pitch);

    // Flowing flame-aurora tail plume (cached gradient)
    const maneWave = Math.sin(tick * 0.2 + cloud.phase) * 4;
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'kirin_tail', 14, -2, 42, -4, [
      [0, '#ff8f9c'],
      [0.55, '#ffd068'],
      [1, 'rgba(255, 238, 178, 0.2)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(15, -2);
    ctx.quadraticCurveTo(28, -14 + maneWave, 42, -8 + maneWave);
    ctx.quadraticCurveTo(32, 0 + maneWave * 0.5, 40, 6 + maneWave);
    ctx.quadraticCurveTo(24, 6, 15, 3);
    ctx.closePath();
    ctx.fill();

    // Articulated bounding midnight-indigo legs with feathered fetlocks & molten-gold hooves
    const drawLeg = (hipX: number, hipY: number, swing: number, back: boolean) => {
      const kneeX = hipX + swing * 7 + (back ? 4 : -4);
      const kneeY = hipY + 9;
      const hoofX = kneeX + swing * 8 + (back ? 6 : -3);
      const hoofY = kneeY + 7;
      ctx.strokeStyle = back ? '#171530' : '#25214d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(hoofX, hoofY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 198, 108, 0.7)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(hoofX - 1.5, hoofY - 3.5);
      ctx.lineTo(hoofX + 3.5, hoofY - 5);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(hoofX, hoofY, 2.6, 0, Math.PI * 2);
      ctx.fill();
    };
    drawLeg(11, 4, -gallop * 0.85, true);
    drawLeg(-9, 4, gallop * 0.85, false);

    // Sleek midnight-indigo kirin body with golden armor plates (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'kirin_body', -22, -10, 18, 10, [
      [0, '#362e6e'],
      [0.55, '#1d1942'],
      [1, '#120f2b'],
    ]);
    ctx.strokeStyle = '#e7b854';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 8.5, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle overlapping golden belly plate scales
    ctx.strokeStyle = 'rgba(245, 206, 114, 0.52)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-10, 6.2);
    ctx.quadraticCurveTo(-4, 8.5, 2, 6.6);
    ctx.moveTo(2, 6.6);
    ctx.quadraticCurveTo(8, 8.2, 13, 5.4);
    ctx.stroke();

    // Flame-aurora dorsal mane sweeping along neck & back (cached gradient)
    ctx.fillStyle = this.getCachedLinearGrad(ctx, 'kirin_mane', -16, -22, 14, -4, [
      [0, '#ff6d9c'],
      [0.5, '#ffbe58'],
      [1, '#ff7d6b'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-17, -9);
    ctx.quadraticCurveTo(-8, -22 + maneWave * 0.35, 3, -15 + maneWave * 0.25);
    ctx.quadraticCurveTo(10, -20 + maneWave * 0.3, 18, -11);
    ctx.quadraticCurveTo(6, -6, -12, -3);
    ctx.closePath();
    ctx.fill();

    // Elevated dragon-stag neck & sculpted head
    ctx.fillStyle = '#252052';
    ctx.strokeStyle = '#f2c866';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-10, -3);
    ctx.quadraticCurveTo(-18, -14, -28, -9);
    ctx.quadraticCurveTo(-33, -6, -31, -2);
    ctx.quadraticCurveTo(-22, 2, -11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Branching molten-gold stag antlers
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-19, -11);
    ctx.quadraticCurveTo(-16, -25, -8, -30);
    ctx.moveTo(-16, -19);
    ctx.lineTo(-22, -25);
    ctx.moveTo(-12, -24);
    ctx.lineTo(-10, -32);
    ctx.moveTo(-14, -22);
    ctx.lineTo(-5, -24);
    ctx.stroke();

    // Glowing rose-gold kirin eye with glint
    ctx.fillStyle = '#ffe999';
    ctx.beginPath();
    ctx.arc(-23, -6.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5c8a';
    ctx.beginPath();
    ctx.arc(-23.4, -6.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(-23.9, -7.1, 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawOniSerpentTail(
    ctx: CanvasRenderingContext2D,
    style: OniStyleSpec,
    tick: number,
    phase: number,
    rank: 'scout' | 'enraged' | 'swift'
  ): void {
    const baseAlpha = ctx.globalAlpha;
    const count = rank === 'scout' ? 5 : 6;
    const startX = -1;
    const spacing = rank === 'swift' ? 8.8 : rank === 'enraged' ? 8.1 : 8.2;
    const baseRadius = rank === 'swift' ? 9.6 : rank === 'enraged' ? 11.0 : 10.2;
    const taper = rank === 'swift' ? 1.26 : rank === 'enraged' ? 1.4 : 1.45;
    const waveSpeed = rank === 'swift' ? 0.24 : rank === 'enraged' ? 0.15 : 0.115;
    const waveAmp = rank === 'swift' ? 2.0 : rank === 'enraged' ? 3.1 : 2.8;
    const waveStep = rank === 'swift' ? 0.86 : rank === 'enraged' ? 0.78 : 0.72;
    const stretchX = rank === 'swift' ? 1.22 : rank === 'enraged' ? 1.05 : 1.02;
    const stretchY = rank === 'swift' ? 0.82 : rank === 'enraged' ? 1.02 : 1.0;

    for (let i = count - 1; i >= 0; i--) {
      const px = startX + i * spacing;
      const py =
        Math.sin(tick * waveSpeed - i * waveStep + phase) *
        (waveAmp + Math.min(i * 0.35, 2.2));
      const r = Math.max(3.1, baseRadius - i * taper);
      const t = i / Math.max(1, count - 1);
      // Solid near torso (inside hitbox), progressively softer translucent spirit taper behind
      const segAlpha = 1 - t * t * (rank === 'swift' ? 0.6 : 0.48);
      ctx.globalAlpha = baseAlpha * segAlpha;

      if (i === count - 1) {
        const flutter = Math.sin(tick * (waveSpeed * 1.25) + phase) * 4.5;
        this.drawOniTailTip(ctx, style, px, py, r, flutter, rank === 'swift');
      }

      this.drawOniWing(ctx, style, px, py, r, i, tick, phase);
      this.drawOniCrest(ctx, style, px, py, r, i, rank === 'enraged');

      // Lineless layered segment volume: offset shade -> jewel core -> warm underside belly
      ctx.fillStyle = style.shade;
      ctx.beginPath();
      ctx.ellipse(
        px,
        py + 1.2,
        r * stretchX + 0.4,
        r * stretchY + 0.4,
        rank === 'swift' ? 0.06 : 0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.ellipse(
        px,
        py,
        r * stretchX,
        r * stretchY,
        rank === 'swift' ? 0.06 : 0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = style.belly;
      ctx.beginPath();
      ctx.ellipse(
        px,
        py + r * stretchY * 0.42,
        r * stretchX * 0.66,
        r * stretchY * 0.34,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle carved armor scale chevron on forward segments
      if (i < count - 2) {
        ctx.strokeStyle = `rgba(${style.accentRgb}, ${0.34 - i * 0.04})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(px + 1.2, py, r * 0.68, -0.95, 0.95);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = baseAlpha;
  }

  private drawScoutOni(
    ctx: CanvasRenderingContext2D,
    cloud: StormCloud,
    style: OniStyleSpec,
    tick: number
  ): void {
    const bobTilt = Math.sin(tick * 0.048 + cloud.phase) * 0.065;
    const eyeGlow = 0.86 + Math.sin(tick * 0.09 + cloud.phase) * 0.14;
    ctx.rotate(bobTilt);

    this.drawOniSerpentTail(ctx, style, tick, cloud.phase, 'scout');

    ctx.save();
    ctx.translate(-12, 0);

    // Optional mystic crown halo behind the head (Plum Phantasm)
    if (style.halo) {
      ctx.save();
      ctx.translate(2, -1);
      ctx.rotate(0.24 + Math.sin(tick * 0.05 + cloud.phase) * 0.06);
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 7.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    this.drawOniHorns(ctx, style, eyeGlow);
    this.drawOniRuff(ctx, style, tick, cloud.phase);

    // Lineless classic dragon cranium & rounded snout facing left
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.arc(0, 1.3, 12.8, 0, Math.PI * 2);
    ctx.moveTo(-11.5 + Math.cos(-0.05) * 9, 4.0 + Math.sin(-0.05) * 9);
    ctx.ellipse(-11.5, 4.0, 9.0, 7.2, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = style.core;
    ctx.beginPath();
    ctx.arc(0, 0, 12.4, 0, Math.PI * 2);
    ctx.moveTo(-11.5 + Math.cos(-0.05) * 8.6, 2.8 + Math.sin(-0.05) * 8.6);
    ctx.ellipse(-11.5, 2.8, 8.6, 7.0, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Soft belly, chin highlight & subtle forehead porcelain sheen
    ctx.fillStyle = style.belly;
    ctx.beginPath();
    ctx.ellipse(-10.5, 8.0, 5.8, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, 0.14)`;
    ctx.beginPath();
    ctx.ellipse(-7, -5.8, 5.8, 2.1, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Warm curved brow ridge
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -8.5);
    ctx.quadraticCurveTo(-3.5, -11.5, -8.8, -7);
    ctx.stroke();

    // Expressive glowing eye with dark slit pupil & glint
    ctx.fillStyle = `rgba(${style.accentRgb}, ${eyeGlow})`;
    ctx.beginPath();
    ctx.ellipse(-3.6, -3.8, 4.7, 3.1, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.ellipse(-4.6, -3.8, 1.35, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = style.eyeCore;
    ctx.beginPath();
    ctx.arc(-5.6, -4.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Nostril & subtle corner fang
    ctx.fillStyle = style.accent;
    ctx.beginPath();
    ctx.arc(-16.8, 0.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5ebd6';
    ctx.beginPath();
    ctx.moveTo(-11.5, 7.4);
    ctx.lineTo(-14.2, 3.6);
    ctx.lineTo(-9.2, 7.0);
    ctx.closePath();
    ctx.fill();

    // Long swaying silk spirit whiskers
    ctx.strokeStyle = style.hornNear;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-15.5, 4.8);
    ctx.quadraticCurveTo(-27, 1.5 + Math.sin(tick * 0.1 + cloud.phase) * 4.5, -21, 16.5);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${style.accentRgb}, 0.72)`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-13, 7.4);
    ctx.quadraticCurveTo(-18, 19, -5, 20.5 + Math.sin(tick * 0.1 + 1 + cloud.phase) * 3.5);
    ctx.stroke();

    ctx.restore();
  }

  private drawEnragedOni(
    ctx: CanvasRenderingContext2D,
    cloud: StormCloud,
    style: OniStyleSpec,
    tick: number
  ): void {
    const tremorY = Math.sin(tick * 0.34 + cloud.phase) * 0.85;
    const pulse = 0.72 + Math.sin(tick * 0.19 + cloud.phase * 1.3) * 0.28;
    ctx.translate(0, tremorY);
    ctx.rotate(-0.04 + Math.sin(tick * 0.08 + cloud.phase) * 0.045);

    // Subtle pulsing soft ember aura halo behind the crown (Enraged rank tell)
    this.drawGlow(ctx, -11, -1, 30, '#ffe29e', 0.2 + pulse * 0.16);

    this.drawOniSerpentTail(ctx, style, tick, cloud.phase, 'enraged');

    ctx.save();
    ctx.translate(-13, 0);

    // Optional mystic crown halo behind the head (Plum Phantasm)
    if (style.halo) {
      ctx.save();
      ctx.translate(2, -1);
      ctx.rotate(0.22 + Math.sin(tick * 0.07 + cloud.phase) * 0.07);
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    this.drawOniHorns(ctx, style, pulse);
    this.drawOniRuff(ctx, style, tick, cloud.phase);

    // Angular sculpted dragon skull & parted roaring jaw (lineless)
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.moveTo(12, -5);
    ctx.lineTo(-1, -12.5);
    ctx.lineTo(-21, 0.5);
    ctx.lineTo(-16, 6);
    ctx.lineTo(-19, 10.5);
    ctx.lineTo(-12, 13.5);
    ctx.lineTo(9, 11.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.core;
    ctx.beginPath();
    ctx.moveTo(11.5, -5.2);
    ctx.lineTo(-1, -12.2);
    ctx.lineTo(-20.5, -0.2);
    ctx.lineTo(-14.5, 4.8);
    ctx.lineTo(9, 5.2);
    ctx.closePath();
    ctx.fill();

    // Lower jaw plate & sculpted cheekbone sheen
    ctx.fillStyle = style.belly;
    ctx.beginPath();
    ctx.moveTo(-17.5, 9.2);
    ctx.quadraticCurveTo(-8, 13.5, 7.5, 10.5);
    ctx.lineTo(6.5, 7.2);
    ctx.quadraticCurveTo(-6, 9.2, -16, 7.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 158, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-16, -0.6);
    ctx.lineTo(-2, -9.8);
    ctx.lineTo(8, -4.8);
    ctx.stroke();

    // Flickering hot ember glow inside the roaring maw (unmistakable Enraged cue)
    ctx.fillStyle = `rgba(255, 111, 61, ${0.65 + pulse * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(-9, 6.2, 6.8, 2.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe29e';
    ctx.beginPath();
    ctx.ellipse(-9.5, 6.2, 3.6, 1.3, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Ivory dragon fangs framing the glowing roar
    ctx.fillStyle = '#f5ebd6';
    ctx.beginPath();
    ctx.moveTo(-14.8, 4.1);
    ctx.lineTo(-13.4, 8.4);
    ctx.lineTo(-11.4, 4.3);
    ctx.closePath();
    ctx.moveTo(-10.4, 8.9);
    ctx.lineTo(-9.0, 4.8);
    ctx.lineTo(-7.2, 8.7);
    ctx.closePath();
    ctx.moveTo(-6.0, 4.5);
    ctx.lineTo(-4.7, 7.9);
    ctx.lineTo(-3.2, 4.6);
    ctx.closePath();
    ctx.fill();

    // Fierce brow crest & blazing eye
    ctx.fillStyle = style.accent;
    ctx.beginPath();
    ctx.moveTo(2.5, -8.5);
    ctx.quadraticCurveTo(-4, -12.5, -10.5, -6.5);
    ctx.quadraticCurveTo(-4, -7.2, 1.5, -5.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.eyeCore;
    ctx.beginPath();
    ctx.ellipse(-4.5, -4, 5.0, 3.0, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.ellipse(-5.4, -4, 1.35, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(-6.3, -4.9, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping ember-accent silk whiskers
    ctx.strokeStyle = '#ff6f3d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, 2.8);
    ctx.quadraticCurveTo(-28, -0.5 + Math.sin(tick * 0.14 + cloud.phase) * 4.5, -22, 16);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${style.accentRgb}, 0.78)`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-12.5, 9.8);
    ctx.quadraticCurveTo(-18, 20, -4, 21 + Math.sin(tick * 0.13 + 1.2 + cloud.phase) * 3.5);
    ctx.stroke();

    ctx.restore();
  }

  private drawSwiftOni(
    ctx: CanvasRenderingContext2D,
    cloud: StormCloud,
    style: OniStyleSpec,
    tick: number
  ): void {
    const glide = -0.1 + Math.sin(tick * 0.11 + cloud.phase) * 0.04;
    ctx.rotate(glide);

    this.drawOniSerpentTail(ctx, style, tick, cloud.phase, 'swift');

    ctx.save();
    ctx.translate(-14, 0);

    // Optional mystic crown halo behind the head (Plum Phantasm)
    if (style.halo) {
      ctx.save();
      ctx.translate(2, -1);
      ctx.rotate(0.14 + Math.sin(tick * 0.08 + cloud.phase) * 0.05);
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 6.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    this.drawOniHorns(ctx, style, 0.9);
    this.drawOniRuff(ctx, style, tick, cloud.phase);

    // Tapered aerodynamic dragon prow skull (lineless)
    ctx.fillStyle = style.shade;
    ctx.beginPath();
    ctx.moveTo(-22, 0.8);
    ctx.quadraticCurveTo(-11, -9.8, 6, -9);
    ctx.quadraticCurveTo(14, -4, 12, 4.5);
    ctx.quadraticCurveTo(3, 10.6, -12, 8.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = style.core;
    ctx.beginPath();
    ctx.moveTo(-21.5, 0);
    ctx.quadraticCurveTo(-10.5, -9.5, 5.5, -8.6);
    ctx.quadraticCurveTo(13, -3.5, 11, 3.6);
    ctx.quadraticCurveTo(2.5, 9.2, -11.5, 7.2);
    ctx.closePath();
    ctx.fill();

    // Underside jaw sheen & sleek prow highlight
    ctx.fillStyle = style.belly;
    ctx.beginPath();
    ctx.ellipse(-5, 6.2, 7.8, 2.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-19, -0.5);
    ctx.quadraticCurveTo(-9, -8.2, 4, -7.2);
    ctx.stroke();

    // Luminous crest stripe sweeping across brow
    ctx.fillStyle = style.accent;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.quadraticCurveTo(-2, -7.2, 10.5, -4);
    ctx.quadraticCurveTo(0, -1.8, -11.5, -1);
    ctx.closePath();
    ctx.fill();

    // Glowing piercing eye slit + trailing accent wind-streak
    ctx.fillStyle = style.eyeCore;
    ctx.beginPath();
    ctx.moveTo(-11.5, -1.4);
    ctx.quadraticCurveTo(-4.8, -3.2, -0.5, -0.4);
    ctx.quadraticCurveTo(-6, 2.0, -11.5, -1.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(${style.accentRgb}, 0.82)`;
    ctx.beginPath();
    ctx.moveTo(-1, -0.8);
    ctx.quadraticCurveTo(11, -2.5, 22, -3.5);
    ctx.quadraticCurveTo(10, 0.5, -1, 0.6);
    ctx.closePath();
    ctx.fill();

    // Compact swept ivory cheek fang
    ctx.fillStyle = '#f5ebd6';
    ctx.beginPath();
    ctx.moveTo(-12.5, 5.4);
    ctx.lineTo(-10.2, 2.2);
    ctx.lineTo(-8.5, 5.4);
    ctx.closePath();
    ctx.fill();

    // Fast streaming silk whiskers pulled sharply back along slipstream
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-17, 2.2);
    ctx.quadraticCurveTo(-6, 8 + Math.sin(tick * 0.24 + cloud.phase) * 2.5, 16, 12.5);
    ctx.stroke();

    ctx.strokeStyle = style.eyeCore;
    ctx.globalAlpha = ctx.globalAlpha * 0.72;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, 5.8);
    ctx.quadraticCurveTo(-2, 13, 12, 16 + Math.sin(tick * 0.22 + 1 + cloud.phase) * 2.2);
    ctx.stroke();

    ctx.restore();
  }

  private drawDragon(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    headX: number,
    headY: number,
    tick: number,
    skinId: DragonSkinId,
    isTitle: boolean,
    offsetY = 0,
    charm: TailCharmId = 'none'
  ): void {
    const skin = getSkinById(skinId);
    const shape = skin.shape;
    const blinkSafe = !isTitle && state.safeTicks > 0 && state.safeTicks < 88 && state.safeTicks % 10 >= 6;
    const extraCount = isTitle ? 5 : Math.min(state.tailSegments.length, MAX_VISIBLE_TAIL_EXTRA);
    const totalSegments = 5 + extraCount;

    // Charged Tail Lantern Burst warm golden tip pulse (no extra HUD clutter)
    const burstReady =
      !isTitle &&
      state.tailSegments.length >= TAIL_BURST_MIN_TAIL &&
      state.tailBurstCooldownTicks <= 0;
    if (burstReady) {
      const lastIdx = totalSegments - 1;
      const tipSpacing = shape === 'phoenix' ? 8.8 : 8.4;
      const tipX = headX - 11 - lastIdx * tipSpacing - 2;
      const tipWave = Math.sin(tick * 0.115 - lastIdx * 0.68) * (4.6 + Math.min(lastIdx * 0.28, 3.2));
      const tipY = sampleTrail(state, (lastIdx + 1) * 4) + offsetY + tipWave;
      this.drawGlow(ctx, tipX, tipY, 22 + Math.sin(tick * 0.16) * 5, '#ffd466', 0.62);
    }

    // Draw cosmetic tail-tip charm smoothly attached behind the last segment
    if (charm !== 'none') {
      const lastIdx = totalSegments - 1;
      const tipSpacing = shape === 'phoenix' ? 8.8 : 8.4;
      const tipX = headX - 11 - lastIdx * tipSpacing - 4;
      const tipWave = Math.sin(tick * 0.115 - lastIdx * 0.68) * (4.6 + Math.min(lastIdx * 0.28, 3.2));
      const tipY = isTitle
        ? headY + tipWave + Math.sin((tick - lastIdx * 8) * 0.028) * 20 - Math.sin(tick * 0.028) * 20
        : sampleTrail(state, (lastIdx + 1) * 4) + offsetY + tipWave;
      this.drawTailCharm(ctx, tipX, tipY, tick, charm);
    }

    // Gentle body segments back-to-front
    for (let i = totalSegments - 1; i >= 0; i--) {
      const segColor =
        i < 5
          ? skin.body
          : isTitle
          ? ['#ffb347', '#ff6f91', '#6ee7d8', '#ffb347', '#ff6f91'][i - 5] ?? skin.body
          : state.tailSegments[Math.min(state.tailSegments.length - 1, i - 5)];

      const spacing = shape === 'phoenix' ? 8.8 : 8.4;
      const px = headX - 11 - i * spacing;
      const wave = Math.sin(tick * 0.115 - i * 0.68) * (4.6 + Math.min(i * 0.28, 3.2));
      const py = isTitle
        ? headY + wave + Math.sin((tick - i * 8) * 0.028) * 20 - Math.sin(tick * 0.028) * 20
        : sampleTrail(state, (i + 1) * 4) + offsetY + wave;
      const r = Math.max(4.4, 11.4 - i * 0.36);

      // Soft ambient glow behind collected orb segments (and mythic core shimmer)
      if (i >= 5) {
        this.drawGlow(ctx, px, py, r * 2.1, segColor, 0.35);
      } else if (shape === 'eclipse' && i % 2 === 0) {
        this.drawGlow(ctx, px, py, r * 1.9, skin.crest, 0.28);
      }

      if (shape === 'phoenix') {
        // Layered feathered dorsal wing-fins that gently beat on the forward torso
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.18 - i * 0.7) * 5;
          const wingH = i === 1 ? 26 : 19;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.quadraticCurveTo(px - 8, py - wingH - flap, px - 24, py - wingH + 6 - flap * 1.15);
          ctx.quadraticCurveTo(px - 14, py - wingH * 0.35 - flap * 0.3, px - 8, py - r * 0.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px + 1, py - r * 0.4);
          ctx.quadraticCurveTo(px - 6, py - wingH * 0.74 - flap * 0.75, px - 17, py - wingH * 0.62 - flap * 0.9);
          ctx.quadraticCurveTo(px - 9, py - r * 0.35, px - 5, py - r * 0.25);
          ctx.closePath();
          ctx.fill();
        }
        // Flame-plume dorsal crest
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - r * 0.55);
        ctx.quadraticCurveTo(px - 1, py - r - 8, px + 4.5, py - r * 0.5);
        ctx.quadraticCurveTo(px + 1, py - r - 2, px - 5, py - r * 0.55);
        ctx.closePath();
        ctx.fill();

        // Sleeker tapered oval feathered segment
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.16, r * 0.88, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.12, r * 0.84, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.34, r * 0.72, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Triple flowing phoenix tail plumes
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.16) * 6;
          const plumes: [number, number, string][] = [
            [-14, 29, skin.mane],
            [0, 34, skin.crest],
            [12, 26, skin.accent ?? skin.belly],
          ];
          for (const [angY, len, col] of plumes) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(px - 1, py);
            ctx.quadraticCurveTo(px - len * 0.55, py + angY * 0.65 + flutter * 0.6, px - len, py + angY + flutter);
            ctx.quadraticCurveTo(px - len * 0.45, py + angY * 0.15 + flutter * 0.4, px - 1, py + 2.5);
            ctx.closePath();
            ctx.fill();
          }
          this.drawGlow(ctx, px - 28, py + flutter * 0.8, 12, skin.crest, 0.42);
        }
      } else if (shape === 'crystal') {
        // Tall jagged glacier crystal dorsal shard
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5.2, py - r * 0.4);
        ctx.lineTo(px - 2.4, py - r - 9.5);
        ctx.lineTo(px + 2.2, py - r - 3.5);
        ctx.lineTo(px + 5.2, py - r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.accent ?? '#fff';
        ctx.beginPath();
        ctx.moveTo(px - 2.4, py - r - 9.5);
        ctx.lineTo(px - 0.5, py - r * 0.6);
        ctx.lineTo(px - 4.6, py - r * 0.48);
        ctx.closePath();
        ctx.fill();

        // Faceted diamond/hex armor plate
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.15, py + 1.2);
        ctx.lineTo(px - r * 0.35, py - r * 0.9 + 1.2);
        ctx.lineTo(px + r * 0.95, py - r * 0.58 + 1.2);
        ctx.lineTo(px + r * 1.15, py + 1.2);
        ctx.lineTo(px + r * 0.55, py + r * 0.92 + 1.2);
        ctx.lineTo(px - r * 0.72, py + r * 0.82 + 1.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py);
        ctx.lineTo(px - r * 0.35, py - r * 0.9);
        ctx.lineTo(px + r * 0.92, py - r * 0.56);
        ctx.lineTo(px + r * 1.08, py);
        ctx.lineTo(px + r * 0.52, py + r * 0.88);
        ctx.lineTo(px - r * 0.7, py + r * 0.78);
        ctx.closePath();
        ctx.fill();

        // Frosted inner crystal facet sheen
        ctx.fillStyle = skin.belly;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.65, py + r * 0.25);
        ctx.lineTo(px + r * 0.5, py + r * 0.2);
        ctx.lineTo(px + r * 0.28, py + r * 0.76);
        ctx.lineTo(px - r * 0.45, py + r * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Crystalline spear-diamond tail tip
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 12, py - 9 + flutter * 0.5);
          ctx.lineTo(px - 29, py + flutter);
          ctx.lineTo(px - 12, py + 9 + flutter * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(px - 4, py);
          ctx.lineTo(px - 12, py - 4 + flutter * 0.5);
          ctx.lineTo(px - 24, py + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else if (shape === 'kirin') {
        // Flowing silk celestial ribbon streamer off the neck/mid-body
        if (i === 1) {
          ctx.strokeStyle = skin.accent ?? '#f087a6';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.bezierCurveTo(
            px - 22,
            py - 18 + Math.sin(tick * 0.12) * 8,
            px - 42,
            py + 12 + Math.cos(tick * 0.12) * 9,
            px - 62,
            py - 4 + Math.sin(tick * 0.15) * 10
          );
          ctx.stroke();
        }
        // Ornamental scalloped gold dorsal crest
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py - r * 0.72, 4.4, Math.PI, 0);
        ctx.lineTo(px + 4.4, py - r * 0.3);
        ctx.lineTo(px - 4.4, py - r * 0.3);
        ctx.closePath();
        ctx.fill();

        // Pearl ivory scaled segment with gilded collar trim
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.1, r + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Gilded armor band arc
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px - 1, py, r * 0.76, -0.8, 0.85);
        ctx.stroke();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.45, r * 0.66, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing cloud-fan teal tail tuft
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 5;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.arc(px - 11, py - 4 + flutter * 0.6, 7.2, 0, Math.PI * 2);
          ctx.arc(px - 18, py + 2 + flutter, 8.2, 0, Math.PI * 2);
          ctx.arc(px - 9, py + 6 + flutter * 0.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 16, py + 1 + flutter * 0.8, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'eclipse') {
        // Floating detached planetary diamond dorsal fin
        const hover = Math.sin(tick * 0.15 - i) * 2.2;
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px, py - r - 11 + hover);
        ctx.lineTo(px + 3.6, py - r - 5.5 + hover);
        ctx.lineTo(px, py - r - 1 + hover);
        ctx.lineTo(px - 3.6, py - r - 5.5 + hover);
        ctx.closePath();
        ctx.fill();

        // Golden solar-eclipse rimmed obsidian core segment
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py, r + 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r - 0.5, 0, Math.PI * 2);
        ctx.fill();
        // Glowing crescent underside
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.42, r * 0.68, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // Luminous crescent-moon comet tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4;
          this.drawGlow(ctx, px - 14, py + flutter, 16, skin.crest, 0.45);
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 14, py + flutter, 10, 0.55, Math.PI * 2 - 0.55);
          ctx.arc(px - 9.5, py + flutter, 7.6, Math.PI * 2 - 0.55, 0.55, true);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 12, py - 4 + flutter * 0.5);
          ctx.lineTo(px - 12, py + 4 + flutter * 0.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'tempest') {
        // Jagged bolt-crest dorsal fins & lightning-arc core segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - r * 0.45);
        ctx.lineTo(px + 2, py - r - 9);
        ctx.lineTo(px - 2, py - r - 5);
        ctx.lineTo(px + 3, py - r - 12);
        ctx.lineTo(px + 5.5, py - r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.12, r * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.08, r * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.6, py);
        ctx.lineTo(px - 1, py - 2.5);
        ctx.lineTo(px + 2.5, py + 2);
        ctx.lineTo(px + r * 0.65, py - 0.5);
        ctx.stroke();
        if (i === totalSegments - 1) {
          const z = Math.sin(tick * 0.24) * 4;
          this.drawGlow(ctx, px - 18, py + z * 0.5, 14, skin.crest, 0.45);
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 11, py - 7 + z);
          ctx.lineTo(px - 20, py + 2 - z * 0.5);
          ctx.lineTo(px - 29, py - 5 + z);
          ctx.moveTo(px - 11, py + 2);
          ctx.lineTo(px - 22, py + 9 + z * 0.6);
          ctx.stroke();
        }
      } else if (shape === 'sakura') {
        // Blossom-petal dorsal crest & porcelain rounded petal segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.ellipse(px, py - r - 2.5, 4.2, 6, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.1, r + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Tiny pink petal mark on flank
        ctx.fillStyle = skin.mane;
        ctx.beginPath();
        ctx.ellipse(px + 1, py - 1, r * 0.34, r * 0.2, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.62, r * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fanning kitsune blossom-petal triple tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 4.5;
          const petals: [number, number, string][] = [
            [-11, 24, skin.body],
            [0, 28, skin.crest],
            [11, 23, skin.mane],
          ];
          for (const [pyOff, len, col] of petals) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(px - 2, py);
            ctx.quadraticCurveTo(px - len * 0.6, py + pyOff * 1.15 + flutter, px - len, py + pyOff * 0.6 + flutter * 0.7);
            ctx.quadraticCurveTo(px - len * 0.5, py + pyOff * 0.1, px - 2, py + 2);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else if (shape === 'oni') {
        // Heavy armored chevron plates & ember crimson spikes
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - r * 0.3);
        ctx.lineTo(px + 2, py - r - 9);
        ctx.lineTo(px + 6, py - r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py + 1.5);
        ctx.lineTo(px - r * 0.3, py - r * 0.95);
        ctx.lineTo(px + r, py - r * 0.8);
        ctx.lineTo(px + r * 1.15, py + 2);
        ctx.lineTo(px + r * 0.4, py + r * 0.95);
        ctx.lineTo(px - r * 0.8, py + r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r, py);
        ctx.lineTo(px - r * 0.28, py - r * 0.9);
        ctx.lineTo(px + r * 0.92, py - r * 0.74);
        ctx.lineTo(px + r * 1.05, py + 1);
        ctx.lineTo(px + r * 0.38, py + r * 0.88);
        ctx.lineTo(px - r * 0.74, py + r * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = skin.belly;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.2, py - r * 0.6);
        ctx.lineTo(px + r * 0.3, py + r * 0.6);
        ctx.stroke();
        // Curved crimson halberd crescent tail blade
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3.5;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.quadraticCurveTo(px - 18, py - 14 + flutter, px - 27, py - 2 + flutter);
          ctx.quadraticCurveTo(px - 16, py - 3 + flutter * 0.5, px - 14, py + 6 + flutter);
          ctx.quadraticCurveTo(px - 20, py + 12 + flutter, px - 2, py + 4);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'leviathan') {
        // Sweeping manta/fin pectoral wings on front segments
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.12 - i * 0.6) * 4.5;
          const wh = i === 1 ? 24 : 16;
          ctx.fillStyle = skin.mane;
          ctx.globalAlpha = 0.84;
          ctx.beginPath();
          ctx.moveTo(px + 4, py);
          ctx.quadraticCurveTo(px - 6, py - wh - flap, px - 25, py - wh + 9 - flap);
          ctx.quadraticCurveTo(px - 12, py - 4, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Scalloped coral sea-fan dorsal ridge
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py - r * 0.6, 5.4, Math.PI, 0);
        ctx.arc(px + 4, py - r * 0.55, 3.8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.08, r * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Bioluminescent aqua spot
        ctx.fillStyle = skin.mane;
        ctx.beginPath();
        ctx.arc(px + 1, py - 1.5, Math.max(1.4, r * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.68, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twin-lobed whale fluke tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4.5;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 1, py);
          ctx.quadraticCurveTo(px - 13, py - 15 + flutter, px - 26, py - 11 + flutter);
          ctx.quadraticCurveTo(px - 16, py + flutter * 0.3, px - 13, py + flutter * 0.2);
          ctx.quadraticCurveTo(px - 16, py + 4 + flutter * 0.3, px - 26, py + 12 + flutter);
          ctx.quadraticCurveTo(px - 13, py + 14 + flutter, px - 1, py + 2);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'sphinx') {
        // Scarab-winged pectoral fins & gilded trapezoidal segments
        if (i === 1) {
          const flap = Math.sin(tick * 0.14) * 3.8;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.lineTo(px - 22, py - 24 - flap);
          ctx.lineTo(px - 12, py - 6 - flap * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        // Trapezoidal chiseled golden plate
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.92, py - r * 0.78 + 1.2, r * 1.84, r * 1.56, 2.5);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.9, py - r * 0.78, r * 1.8, r * 1.52, 2.5);
        ctx.fill();
        // Lapis stripe band
        ctx.fillStyle = skin.crest;
        ctx.fillRect(px - 2.2, py - r * 0.78, 4.4, r * 1.52);
        // Sun-dot crest
        ctx.fillStyle = skin.accent ?? '#5be0e8';
        ctx.beginPath();
        ctx.arc(px, py - r - 3.2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        // Lotus spear tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3.5;
          ctx.fillStyle = skin.horn;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 15, py - 9 + flutter);
          ctx.lineTo(px - 26, py + flutter);
          ctx.lineTo(px - 15, py + 9 + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 14, py + flutter * 0.8, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'dryad') {
        // Layered fern-leaf dorsal crest & mossy organic segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 1, py - r * 0.6);
        ctx.quadraticCurveTo(px - 7, py - r - 10, px + 3, py - r - 8);
        ctx.quadraticCurveTo(px + 5, py - r - 1, px - 1, py - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.2, r + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Tiny golden pollen bud on alternating segments
        if (i % 2 === 0) {
          ctx.fillStyle = skin.accent ?? '#ffe680';
          ctx.beginPath();
          ctx.arc(px, py - r * 0.25, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.64, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twin ivy-leaf vine tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4.5;
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.quadraticCurveTo(px - 14, py + flutter, px - 26, py - 2 + flutter);
          ctx.stroke();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.ellipse(px - 18, py - 6 + flutter, 7, 3.6, -0.5, 0, Math.PI * 2);
          ctx.ellipse(px - 21, py + 5 + flutter, 7, 3.6, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'nebula') {
        // Galaxy wings on front segments + translucent ringed stardust orb segments
        if (i === 1) {
          const flap = Math.sin(tick * 0.12) * 5;
          ctx.fillStyle = skin.mane;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(px + 2, py);
          ctx.quadraticCurveTo(px - 8, py - 28 - flap, px - 28, py - 18 - flap);
          ctx.quadraticCurveTo(px - 14, py - 4, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Subtle tilted planetary ring every other segment
        if (i % 2 === 0) {
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(px, py, r * 1.42, r * 0.36, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 0.8, r + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Twinkling star core
        ctx.fillStyle = skin.accent ?? '#fff5b8';
        ctx.beginPath();
        ctx.arc(px + 1, py - 1, Math.max(1.5, r * 0.24), 0, Math.PI * 2);
        ctx.fill();
        // Swirling twin comet-ribbon tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.16) * 5.5;
          this.drawGlow(ctx, px - 20, py + flutter * 0.6, 15, skin.crest, 0.45);
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(px - 2, py - 1);
          ctx.quadraticCurveTo(px - 16, py - 12 + flutter, px - 30, py - 4 + flutter);
          ctx.stroke();
          ctx.strokeStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py + 1);
          ctx.quadraticCurveTo(px - 16, py + 12 - flutter * 0.6, px - 28, py + 5 + flutter);
          ctx.stroke();
        }
      } else if (shape === 'clockwork') {
        // Rotating micro-cog dorsal crest & riveted brass gear-plate segment
        const rot = tick * 0.06 + i * 0.6;
        ctx.save();
        ctx.translate(px, py - r * 0.82);
        ctx.rotate(rot);
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        for (let t = 0; t < 4; t++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillRect(-1.2, -6.2, 2.4, 12.4);
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Brass mechanical wing vane on segment 1
        if (i === 1) {
          const flap = Math.sin(tick * 0.15) * 3.2;
          ctx.fillStyle = skin.horn;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - 2);
          ctx.lineTo(px - 18, py - 24 - flap);
          ctx.lineTo(px - 24, py - 14 - flap);
          ctx.lineTo(px - 6, py - 1);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.96, py - r * 0.8 + 1.2, r * 1.92, r * 1.6, 3);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.92, py - r * 0.78, r * 1.84, r * 1.54, 3);
        ctx.fill();
        // Brass corner rivets
        ctx.fillStyle = skin.belly;
        ctx.fillRect(px - r * 0.52, py - r * 0.42, 2, 2);
        ctx.fillRect(px + r * 0.34, py - r * 0.42, 2, 2);
        ctx.fillRect(px - r * 0.52, py + r * 0.28, 2, 2);
        ctx.fillRect(px + r * 0.34, py + r * 0.28, 2, 2);
        // Wind-up key tail tip
        if (i === totalSegments - 1) {
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 13, py);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px - 17, py - 5, 4.4, 0, Math.PI * 2);
          ctx.arc(px - 17, py + 5, 4.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (shape === 'origami') {
        // Folded polygonal paper-crane wings on front torso
        if (i === 1) {
          const flap = Math.sin(tick * 0.16) * 5;
          ctx.fillStyle = skin.body;
          ctx.beginPath();
          ctx.moveTo(px + 4, py);
          ctx.lineTo(px - 22, py - 26 - flap);
          ctx.lineTo(px - 12, py - 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        // Crisp faceted folded triangle/kite segment
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py + 1);
        ctx.lineTo(px - 1, py - r - 6);
        ctx.lineTo(px + r * 1.1, py + 1);
        ctx.lineTo(px + 1, py + r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.05, py);
        ctx.lineTo(px - 1, py - r - 5);
        ctx.lineTo(px + r * 0.25, py + 1);
        ctx.lineTo(px - 1, py + r * 0.85);
        ctx.closePath();
        ctx.fill();
        // Vermilion fold edge crease
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px - 1, py - r - 5);
        ctx.lineTo(px - 1, py + r * 0.85);
        ctx.stroke();
        // Dart-folded swallowtail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3;
          ctx.fillStyle = skin.body;
          ctx.beginPath();
          ctx.moveTo(px - 1, py);
          ctx.lineTo(px - 26, py - 10 + flutter);
          ctx.lineTo(px - 16, py + flutter * 0.4);
          ctx.lineTo(px - 26, py + 10 + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      } else if (shape === 'prismatic') {
        // Soft opalescent rainbow tint shifting gracefully across every segment
        const hue = (tick * 1.2 + i * 28) % 360;
        const prismCol = i < 5 ? `hsl(${hue}, 86%, 76%)` : segColor;
        const prismDeep = `hsl(${(hue + 28) % 360}, 78%, 62%)`;
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.16 - i * 0.6) * 5;
          const wh = i === 1 ? 29 : 21;
          ctx.fillStyle = prismDeep;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - 2);
          ctx.quadraticCurveTo(px - 8, py - wh - flap, px - 28, py - wh + 8 - flap);
          ctx.quadraticCurveTo(px - 14, py - 6, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Lotus-diamond gold-trimmed crown dorsal plate
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px, py - r - 9);
        ctx.lineTo(px + 4.5, py - r * 0.6);
        ctx.lineTo(px - 4.5, py - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py, r + 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prismCol;
        ctx.beginPath();
        ctx.arc(px, py, r - 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.42, r * 0.66, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Triple aurora-ribbon tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.15) * 6;
          for (let t = 0; t < 3; t++) {
            const off = (t - 1) * 11;
            ctx.strokeStyle = `hsl(${(hue + t * 55) % 360}, 92%, 74%)`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(px - 2, py + off * 0.2);
            ctx.quadraticCurveTo(px - 18, py + off + flutter, px - 34, py + off * 0.8 - flutter * 0.5);
            ctx.stroke();
          }
        }
      } else {
        // Classic round pearl segment (Vermilion, Jade River, Lotus Dawn, Moonlit Sky)
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 4, py - r * 0.6);
        ctx.lineTo(px - 1, py - r - 5);
        ctx.lineTo(px + 4, py - r * 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.2, r + 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.68, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        if (i === totalSegments - 1) {
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py - r * 0.6);
          ctx.quadraticCurveTo(px - 18, py - 8 + Math.sin(tick * 0.16) * 5, px - 22, py + Math.sin(tick * 0.14) * 7);
          ctx.quadraticCurveTo(px - 14, py + 9 + Math.sin(tick * 0.16) * 4, px - 2, py + r * 0.6);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Small orbiting combo motes near the dragon's crown when building a Harmony chain
    if (!isTitle && state.combo.length > 0) {
      for (let c = 0; c < state.combo.length; c++) {
        const ang = tick * 0.08 + c * ((Math.PI * 2) / Math.max(2, state.combo.length));
        const mx = headX + Math.cos(ang) * 24;
        const my = headY - 6 + Math.sin(ang) * 14;
        ctx.fillStyle = state.combo[c];
        ctx.beginPath();
        ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (blinkSafe) return;

    // Dragon Head (tilts slightly with flight velocity)
    const tilt = isTitle
      ? Math.cos(tick * 0.028) * 0.16
      : Math.max(-0.34, Math.min(0.32, state.vy * 0.095));

    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(tilt);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.drawGlow(ctx, 0, 0, shape === 'classic' ? 32 : 40, skin.crest, shape === 'classic' ? 0.38 : 0.46);

    // Special crown halos drawn behind the head for Kirin and Eclipse Sovereign
    if (shape === 'kirin') {
      ctx.save();
      ctx.translate(-3, -2);
      ctx.rotate(Math.sin(tick * 0.04) * 0.08);
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'eclipse') {
      // Glowing solar-eclipse corona disc behind the crown
      this.drawGlow(ctx, -2, -2, 28, skin.crest, 0.52);
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.arc(-2, -2, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.arc(-3.5, -2.5, 16.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'nebula') {
      // Tilted glowing cosmic halo ring around the neck/crown
      ctx.save();
      ctx.translate(-2, -2);
      ctx.rotate(-0.28 + Math.sin(tick * 0.04) * 0.06);
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 25, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'prismatic') {
      // Radiant six-rayed star-halo crown behind the head
      ctx.save();
      ctx.translate(-2, -2);
      ctx.rotate(tick * 0.015);
      this.drawGlow(ctx, 0, 0, 32, '#fff5cc', 0.48);
      for (let s = 0; s < 6; s++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = `hsl(${(tick * 2 + s * 60) % 360}, 92%, 78%)`;
        ctx.beginPath();
        ctx.moveTo(-2.5, 0);
        ctx.lineTo(0, -26);
        ctx.lineTo(2.5, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Horns / Crown Plumes by shape
    if (shape === 'phoenix') {
      // Three sweeping royal crest feathers
      const crestCols = [skin.crest, skin.mane, skin.accent ?? skin.belly];
      for (let f = 0; f < 3; f++) {
        const sway = Math.sin(tick * 0.14 + f * 0.8) * 2.2;
        ctx.fillStyle = crestCols[f];
        ctx.beginPath();
        ctx.moveTo(0 - f * 2.5, -10 + f * 2);
        ctx.quadraticCurveTo(-14 - f * 4, -28 + f * 5 + sway, -30 - f * 2, -22 + f * 7 + sway);
        ctx.quadraticCurveTo(-14, -14 + f * 3, -2, -6 + f * 2);
        ctx.closePath();
        ctx.fill();
      }
      // Fanned feather collar ruff
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const ang = 2.3 + rIdx * 0.38;
        ctx.fillStyle = rIdx % 2 === 0 ? skin.mane : skin.crest;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ang) * 14,
          Math.sin(ang) * 13 + 1,
          8.5,
          3.4,
          ang + Math.sin(tick * 0.14 + rIdx) * 0.08,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    } else if (shape === 'crystal') {
      // Twin swept glacial crystal crown horns + frosted neck spikes
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-22, -33);
      ctx.lineTo(-8, -16);
      ctx.lineTo(-1, -36);
      ctx.lineTo(6, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (const [sx, sy, ax, ay] of [
        [-10, -8, -24, -12],
        [-11, 0, -25, 2],
        [-9, 8, -22, 14],
        [-3, 12, -13, 21],
      ] as [number, number, number, number][]) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(ax, ay);
        ctx.lineTo(sx, sy + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'kirin') {
      // Tall majestic branching stag-crown antlers
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-8, -28, -22, -34);
      ctx.moveTo(-10, -24);
      ctx.lineTo(-4, -34);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -29, -4, -37);
      ctx.moveTo(3, -24);
      ctx.lineTo(13, -30);
      ctx.stroke();
      // Swirling cloud-scroll teal mane puffs
      ctx.fillStyle = skin.mane;
      const kirinMane: [number, number, number][] = [
        [-13, -9, 7.2],
        [-17, -1, 6.8],
        [-12, 9, 6.8],
        [-4, 13, 5.6],
      ];
      for (const [mx, my, mr] of kirinMane) {
        ctx.beginPath();
        ctx.arc(mx, my + Math.sin(tick * 0.12 + my) * 1.3, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'eclipse') {
      // Swept twin crescent-moon crown horns
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -11);
      ctx.quadraticCurveTo(-18, -28, -26, -18);
      ctx.quadraticCurveTo(-16, -20, -8, -9);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, -11);
      ctx.quadraticCurveTo(0, -34, -14, -38);
      ctx.quadraticCurveTo(-4, -27, -2, -11);
      ctx.closePath();
      ctx.fill();
      // Cosmic violet flame mane ribbons
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -8 + m * 6.5;
        ctx.beginPath();
        ctx.moveTo(-8, my - 3);
        ctx.quadraticCurveTo(-20, my - 4 + Math.sin(tick * 0.15 + m) * 2.5, -24, my + 2);
        ctx.quadraticCurveTo(-15, my + 4, -8, my + 3);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'tempest') {
      // Forked lightning-bolt storm horns & surging cyan mane spikes
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(-10, -22);
      ctx.lineTo(-4, -24);
      ctx.lineTo(-18, -36);
      ctx.moveTo(4, -10);
      ctx.lineTo(1, -22);
      ctx.lineTo(-7, -28);
      ctx.stroke();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -8 + m * 6.5;
        ctx.beginPath();
        ctx.moveTo(-8, my - 3);
        ctx.lineTo(-22, my + Math.sin(tick * 0.22 + m) * 2.5);
        ctx.lineTo(-8, my + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'sakura') {
      // Tall porcelain fox-spirit ears & drifting sakura petal mane
      for (const [ex, tipX, tipY] of [
        [-4, -18, -30],
        [4, -5, -35],
      ] as [number, number, number][]) {
        ctx.fillStyle = skin.body;
        ctx.beginPath();
        ctx.moveTo(ex - 5, -9);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(ex + 5, -9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(ex - 2.4, -10);
        ctx.lineTo(tipX + 2, tipY + 6);
        ctx.lineTo(ex + 2.4, -10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = skin.mane;
      for (let p = 0; p < 4; p++) {
        ctx.beginPath();
        ctx.ellipse(-13, -7 + p * 6.5, 6.2, 3.8, -0.5 + p * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'oni') {
      // Thick curved bull-oni horns & bristling ember mane
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.quadraticCurveTo(-15, -24, -2, -35);
      ctx.quadraticCurveTo(-3, -24, 5, -11);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.quadraticCurveTo(10, -24, 21, -24);
      ctx.quadraticCurveTo(12, -16, 8, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -9 + m * 7;
        ctx.beginPath();
        ctx.moveTo(-9, my - 4);
        ctx.lineTo(-24, my + Math.sin(tick * 0.18 + m) * 2);
        ctx.lineTo(-9, my + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'leviathan') {
      // Branching coral-antler crown & flowing seafoam gill ruff
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-10, -24, -22, -26);
      ctx.moveTo(-12, -21);
      ctx.lineTo(-10, -32);
      ctx.moveTo(3, -10);
      ctx.quadraticCurveTo(2, -25, -4, -34);
      ctx.moveTo(1, -22);
      ctx.lineTo(10, -28);
      ctx.stroke();
      ctx.fillStyle = skin.mane;
      for (let g = 0; g < 3; g++) {
        const gy = -6 + g * 7;
        ctx.beginPath();
        ctx.ellipse(-13, gy, 8.2, 3.2, -0.3 + g * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'sphinx') {
      // Sun-disc uraeus crown & striped lapis-gold pharaoh nemes hood
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.arc(0, -24, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(-2, -12);
      ctx.lineTo(-20, -14);
      ctx.lineTo(-22, 16);
      ctx.lineTo(-5, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 2;
      for (let y = -7; y <= 10; y += 6) {
        ctx.beginPath();
        ctx.moveTo(-19, y);
        ctx.lineTo(-7, y + 1);
        ctx.stroke();
      }
    } else if (shape === 'dryad') {
      // Towering mossy branch antlers with glowing leaf buds
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-8, -28, -22, -32);
      ctx.moveTo(-11, -24);
      ctx.lineTo(-14, -34);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -28, -4, -36);
      ctx.moveTo(3, -24);
      ctx.lineTo(13, -30);
      ctx.stroke();
      ctx.fillStyle = skin.crest;
      for (const [bx, by] of [
        [-22, -32],
        [-14, -34],
        [-4, -36],
        [13, -30],
      ] as [number, number][]) {
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 3; m++) {
        ctx.beginPath();
        ctx.ellipse(-13, -5 + m * 7, 7, 3.6, -0.35 + m * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'nebula') {
      // Swept celestial tiara horns & shimmering stardust mane
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.lineTo(-22, -32);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-2, -36);
      ctx.lineTo(5, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        ctx.beginPath();
        ctx.arc(-13, -8 + m * 6.5 + Math.sin(tick * 0.14 + m) * 1.4, 5.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'clockwork') {
      // Swept brass exhaust-pipe horns & geared copper collar
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(-20, -28);
      ctx.lineTo(-14, -31);
      ctx.lineTo(2, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      ctx.beginPath();
      ctx.arc(-11, 1, 11.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      ctx.fillStyle = skin.accent ?? '#ffaa33';
      ctx.beginPath();
      ctx.arc(-17, -28, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'origami') {
      // Sharp folded diamond origami crown crest & crisp collar triangle
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(-18, -32);
      ctx.lineTo(-6, -15);
      ctx.lineTo(2, -34);
      ctx.lineTo(7, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'prismatic') {
      // Radiant winged crown antlers & iridescent mane puffs
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-10, -28, -24, -30);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -30, -8, -38);
      ctx.stroke();
      for (let m = 0; m < 4; m++) {
        ctx.fillStyle = `hsl(${(tick * 2 + m * 65) % 360}, 90%, 78%)`;
        ctx.beginPath();
        ctx.arc(-13, -8 + m * 6.5 + Math.sin(tick * 0.14 + m) * 1.4, 5.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Classic antlers & round mane puffs
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-7, -25, -19, -28);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(4, -25, -6, -32);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(1, -21);
      ctx.lineTo(8, -26);
      ctx.stroke();

      ctx.fillStyle = skin.mane;
      const manePuffs: [number, number, number][] = [
        [-12, -8, 6.8],
        [-15, 0, 6.4],
        [-11, 9, 6.5],
        [-4, 12, 5.2],
      ];
      for (const [mx, my, mr] of manePuffs) {
        ctx.beginPath();
        ctx.arc(mx, my + Math.sin(tick * 0.14 + my) * 1.4, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Head silhouette & snout sculpted per dragon shape
    if (shape === 'phoenix') {
      // Tapered avian crest skull & crisp hooked beak-snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.ellipse(0, 1.2, 13.8, 12.2, -0.05, 0, Math.PI * 2);
      ctx.moveTo(6, -5);
      ctx.quadraticCurveTo(22, -2, 26, 6);
      ctx.quadraticCurveTo(18, 11, 4, 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.4, 11.8, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(10, -3.5);
      ctx.quadraticCurveTo(23, -1, 26.5, 5.5);
      ctx.quadraticCurveTo(19, 9.5, 8, 8.2);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'crystal') {
      // Sleek angular wyrm head & faceted snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(0, -13);
      ctx.lineTo(25, 2.5);
      ctx.lineTo(19, 12);
      ctx.lineTo(-9, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.moveTo(-13.5, -5.8);
      ctx.lineTo(0, -13.8);
      ctx.lineTo(24.5, 1.2);
      ctx.lineTo(18, 10.2);
      ctx.lineTo(-9, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(20, 4.5);
      ctx.lineTo(16, 10.2);
      ctx.lineTo(2, 10);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'eclipse') {
      // Sculpted obsidian dragon head with radiant gold edge trim
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.arc(0, 0, 14.8, 0, Math.PI * 2);
      ctx.moveTo(6, -6);
      ctx.lineTo(24.5, 2.5);
      ctx.lineTo(19, 11.2);
      ctx.lineTo(4, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.arc(0, 0, 13.4, 0, Math.PI * 2);
      ctx.moveTo(6, -4.8);
      ctx.lineTo(23, 2.5);
      ctx.lineTo(18, 9.8);
      ctx.lineTo(4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.ellipse(12, 8.8, 6.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'origami' || shape === 'tempest' || shape === 'oni') {
      // Angular sculpted skull & jaw for origami, tempest, and oni
      ctx.fillStyle = shape === 'oni' ? skin.crest : skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(1, -13);
      ctx.lineTo(24.5, 2.5);
      ctx.lineTo(18, 11.5);
      ctx.lineTo(-9, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.moveTo(-12.5, -5.5);
      ctx.lineTo(1, -12.5);
      ctx.lineTo(23.5, 1.5);
      ctx.lineTo(17, 10);
      ctx.lineTo(-8.5, 10);
      ctx.closePath();
      ctx.fill();
      if (shape === 'oni') {
        // Curved ivory lower tusk
        ctx.fillStyle = skin.horn;
        ctx.beginPath();
        ctx.moveTo(14, 9);
        ctx.lineTo(19, 2);
        ctx.lineTo(18, 10.5);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'origami') {
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-12.5, -5.5);
        ctx.lineTo(23.5, 1.5);
        ctx.stroke();
      }
    } else {
      // Classic & Kirin cranium & rounded snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.arc(0, 1.4, 14.2, 0, Math.PI * 2);
      ctx.moveTo(13 + Math.cos(0.05) * 10, 4.4 + Math.sin(0.05) * 10);
      ctx.ellipse(13, 4.4, 10, 8.2, 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.arc(0, 0, 13.8, 0, Math.PI * 2);
      ctx.moveTo(13 + Math.cos(0.05) * 9.6, 3.2 + Math.sin(0.05) * 9.6);
      ctx.ellipse(13, 3.2, 9.6, 8, 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.ellipse(12, 9.2, 6.4, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brow ridge
    ctx.strokeStyle = skin.crest;
    ctx.lineWidth = shape === 'classic' ? 2.4 : 2.6;
    ctx.beginPath();
    ctx.moveTo(-2, -9.5);
    ctx.quadraticCurveTo(4, shape === 'crystal' ? -13.5 : -12, 9.5, -7.8);
    ctx.stroke();

    // Expressive eye (custom luminous iris for mythic shapes, gentle blink for all)
    const isBlinking = this.blinkFrame > 0;
    if (isBlinking) {
      ctx.strokeStyle = shape === 'eclipse' ? skin.crest : '#1b1030';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-0.5, -4.2);
      ctx.lineTo(7.5, -4.2);
      ctx.stroke();
    } else if (shape === 'eclipse' || shape === 'tempest' || shape === 'oni' || shape === 'clockwork') {
      ctx.fillStyle = shape === 'clockwork' ? (skin.accent ?? '#ffaa33') : skin.crest;
      ctx.beginPath();
      ctx.ellipse(4, -4.2, 5.2, 3.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      if (shape !== 'clockwork') {
        ctx.fillStyle = '#140c29';
        ctx.beginPath();
        ctx.ellipse(5, -4.2, 1.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(6.2, -5.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = shape === 'phoenix' ? '#fff7d4' : '#fff';
      ctx.beginPath();
      ctx.arc(3.5, -4.4, 4.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shape === 'crystal' ? '#124070' : shape === 'kirin' ? '#1d5c50' : '#1b1030';
      ctx.beginPath();
      ctx.arc(5, -4.4, 2.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(5.9, -5.6, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nostril
    if (shape !== 'phoenix') {
      ctx.fillStyle = shape === 'eclipse' ? skin.crest : '#2a0f18';
      ctx.beginPath();
      ctx.arc(19.5, 0.4, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Long animated silk whiskers (skipped on phoenix's beak for crisp avian silhouette)
    if (shape !== 'phoenix') {
      ctx.strokeStyle = shape === 'eclipse' ? skin.crest : skin.belly;
      ctx.lineWidth = shape === 'kirin' ? 2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(18, 5.2);
      ctx.quadraticCurveTo(32, 1.5 + Math.sin(tick * 0.1) * 5, 25, 19);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(15, 8.2);
      ctx.quadraticCurveTo(21, 22, 6, 24 + Math.sin(tick * 0.1 + 1) * 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}
