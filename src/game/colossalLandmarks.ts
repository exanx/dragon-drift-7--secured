import { ActiveBiome } from './scenery';
import { ArchitectureTheme } from './scenery';

type Rgb = [number, number, number];

const SUPPORTED_REALMS: ReadonlySet<ArchitectureTheme> = new Set([
  // Group 1 (1–10)
  'pagoda',
  'egypt_pyramids',
  'mayan_aztec',
  'greek_temples',
  'angkor_jungle',
  'nordic_fjords',
  'inca_andes',
  'petra_canyons',
  'indian_palaces',
  'babylon_gardens',
  // Group 2 (11–20)
  'roman_aqueduct',
  'bamboo',
  'shrine',
  'lantern_village',
  'battleground',
  'windmill_meadows',
  'easter_moai',
  'medieval_castle',
  'persian_oasis',
  'great_wall',
  // Group 3 (21–30)
  'ocean_ships',
  'farmland_crops',
  'himalayan_monasteries',
  'bosphorus_domes',
  'venetian_lagoon',
  'moroccan_kasbah',
  'polynesian_atoll',
  'mekong_village',
  'swiss_alps',
  'sahara_caravan',
  // Group 4 (31–40)
  'scottish_highlands',
  'ocean_dolphins',
  'blank_desert',
  'african_savanna',
  'arctic_glaciers',
  'red_canyon',
  'misty_swamp',
  'volcanic_caldera',
  'bamboo_marsh',
  'autumn_valley',
  // Group 5 (41–48)
  'archipelago',
  'cactus_desert',
  'salt_flats',
  'redwood_forest',
  'basalt_stacks',
  'northern_taiga',
  'bioluminescent_bay',
  'crystal_tundra',
]);

export const BONUS_COLOSSAL_STATUES = [
  'statue_angel',
  'statue_emperor',
  'statue_lion',
  'statue_dragon',
  'statue_steampunk',
  'statue_phoenix',
  'statue_greek_goddess',
  'monument_cathedral',
  'monument_giant_skeleton',
  'statue_giant_hand',
  'statue_atlas_sphere',
] as const;

export type BonusColossalStatue = (typeof BONUS_COLOSSAL_STATUES)[number];
export type ColossalLandmarkId = ArchitectureTheme | BonusColossalStatue;

export const FULL_COLOSSAL_UNLOCK_SCORE = 1750;

const BONUS_UNLOCK_ORDER: readonly { id: BonusColossalStatue; minScore: number }[] = [
  { id: 'statue_angel', minScore: 0 },
  { id: 'statue_emperor', minScore: 0 },
  { id: 'statue_lion', minScore: 0 },
  { id: 'statue_greek_goddess', minScore: 0 },
  { id: 'statue_dragon', minScore: 350 },
  { id: 'monument_cathedral', minScore: 350 },
  { id: 'statue_phoenix', minScore: 750 },
  { id: 'statue_steampunk', minScore: 750 },
  { id: 'statue_giant_hand', minScore: 1200 },
  { id: 'statue_atlas_sphere', minScore: 1200 },
  { id: 'monument_giant_skeleton', minScore: FULL_COLOSSAL_UNLOCK_SCORE },
];

const REALM_MONUMENT_ORDER: readonly ArchitectureTheme[] = [
  // Tier 1 (0+ pts — 16 realms)
  'pagoda',
  'egypt_pyramids',
  'mayan_aztec',
  'greek_temples',
  'angkor_jungle',
  'nordic_fjords',
  'inca_andes',
  'petra_canyons',
  'indian_palaces',
  'babylon_gardens',
  'roman_aqueduct',
  'bamboo',
  'shrine',
  'lantern_village',
  'battleground',
  'windmill_meadows',
  // Tier 2 (350+ pts — +8 = 24 realms)
  'easter_moai',
  'medieval_castle',
  'persian_oasis',
  'great_wall',
  'ocean_ships',
  'farmland_crops',
  'himalayan_monasteries',
  'bosphorus_domes',
  // Tier 3 (750+ pts — +8 = 32 realms)
  'venetian_lagoon',
  'moroccan_kasbah',
  'polynesian_atoll',
  'mekong_village',
  'swiss_alps',
  'sahara_caravan',
  'scottish_highlands',
  'ocean_dolphins',
  // Tier 4 (1,200+ pts — +10 = 42 realms)
  'blank_desert',
  'african_savanna',
  'arctic_glaciers',
  'red_canyon',
  'misty_swamp',
  'volcanic_caldera',
  'bamboo_marsh',
  'autumn_valley',
  'archipelago',
  'cactus_desert',
  // Tier 5 (1,750+ pts — final 6 = all 48 realms)
  'salt_flats',
  'redwood_forest',
  'basalt_stacks',
  'northern_taiga',
  'bioluminescent_bay',
  'crystal_tundra',
];

export function getUnlockedBonusStatues(runScore: number): BonusColossalStatue[] {
  const safeScore = Math.max(0, Number.isFinite(runScore) ? runScore : 0);
  return BONUS_UNLOCK_ORDER.filter((entry) => safeScore >= entry.minScore).map((entry) => entry.id);
}

export function getUnlockedRealmMonuments(runScore: number): ArchitectureTheme[] {
  const safeScore = Math.max(0, Number.isFinite(runScore) ? runScore : 0);
  let limit = 16;
  if (safeScore >= FULL_COLOSSAL_UNLOCK_SCORE) limit = REALM_MONUMENT_ORDER.length;
  else if (safeScore >= 1200) limit = 42;
  else if (safeScore >= 750) limit = 32;
  else if (safeScore >= 350) limit = 24;
  return REALM_MONUMENT_ORDER.slice(0, limit);
}

function hashStageSeed(n: number, seed: number): number {
  let x = (n * 374761393 + seed * 668265263) | 0;
  x = ((x ^ (x >>> 13)) * 1274126177) | 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Deterministically mixes unlocked bonus colossal statues across unlocked realm monuments so:
 * - No player can see all colossal monuments until reaching at least 1,750 points in a single run.
 * - Unlocked statues appear in shuffled order each cycle.
 * - Two bonus statues can NEVER appear back-to-back (offset 2 of every 3-stage block is always a realm monument).
 */
export function resolveColossalLandmarkId(
  stage: number,
  seed: number,
  fallbackArch: ArchitectureTheme,
  runScore = 0
): ColossalLandmarkId {
  const safeStage = Math.max(0, Math.floor(stage));
  const block = Math.floor(safeStage / 3);
  const offset = safeStage - block * 3;
  // Choosing offset 0 or 1 inside every 3-stage block guarantees at least 1 normal realm gap
  const chosenOffset = hashStageSeed(block, seed + 17) & 1;

  const unlockedRealms = getUnlockedRealmMonuments(runScore);
  const resolvedRealm: ArchitectureTheme = unlockedRealms.includes(fallbackArch)
    ? fallbackArch
    : unlockedRealms[hashStageSeed(safeStage, seed + 53) % unlockedRealms.length];

  if (offset !== chosenOffset) {
    return resolvedRealm;
  }

  const unlockedBonus = getUnlockedBonusStatues(runScore);
  const count = unlockedBonus.length;
  if (count === 0) return resolvedRealm;

  const cycle = Math.floor(block / count);
  const indexInCycle = block - cycle * count;
  const order: BonusColossalStatue[] = [...unlockedBonus];
  for (let i = count - 1; i > 0; i--) {
    const j = hashStageSeed(cycle * 31 + i, seed + 97) % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order[indexInCycle];
}

interface MonumentPalette {
  mainFill: CanvasGradient;
  shadeFill: CanvasGradient;
  rimFill: CanvasGradient;
}

const BUFFER_HALF_W = 290;
const BUFFER_W = BUFFER_HALF_W * 2;
const BUFFER_TOP = -418;
const BUFFER_BOTTOM = 84;
const BUFFER_H = BUFFER_BOTTOM - BUFFER_TOP;
const BUFFER_ORIGIN_X = BUFFER_HALF_W;
const BUFFER_ORIGIN_Y = -BUFFER_TOP;

let cachedOffscreen: HTMLCanvasElement | null = null;
let cachedOffCtx: CanvasRenderingContext2D | null = null;
let cachedOffDpr = 0;
let cachedMonumentKey = '';

function getOffscreenBuffer(dpr: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const clampedDpr = Math.min(2, Math.max(1, dpr || 1));
  if (!cachedOffscreen) {
    cachedOffscreen = document.createElement('canvas');
    cachedOffCtx = cachedOffscreen.getContext('2d');
  }
  if (!cachedOffCtx) return null;

  const targetW = Math.ceil(BUFFER_W * clampedDpr);
  const targetH = Math.ceil(BUFFER_H * clampedDpr);
  if (
    cachedOffDpr !== clampedDpr ||
    cachedOffscreen.width !== targetW ||
    cachedOffscreen.height !== targetH
  ) {
    cachedOffscreen.width = targetW;
    cachedOffscreen.height = targetH;
    cachedOffDpr = clampedDpr;
    cachedMonumentKey = '';
  }
  return { canvas: cachedOffscreen, ctx: cachedOffCtx };
}

function withCutout(ctx: CanvasRenderingContext2D, drawFn: () => void): void {
  if (!cachedOffCtx || ctx !== cachedOffCtx) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  drawFn();
  ctx.restore();
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

const landmarkRgbCache = new Map<string, Rgb>();

function parseRgb(input: string): Rgb {
  const cached = landmarkRgbCache.get(input);
  if (cached) return cached;
  const s = input.trim();
  let result: Rgb = [120, 118, 150];
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      result = [
        parseInt(hex[0] + hex[0], 16) || 0,
        parseInt(hex[1] + hex[1], 16) || 0,
        parseInt(hex[2] + hex[2], 16) || 0,
      ];
    } else if (hex.length >= 6) {
      result = [
        parseInt(hex.slice(0, 2), 16) || 0,
        parseInt(hex.slice(2, 4), 16) || 0,
        parseInt(hex.slice(4, 6), 16) || 0,
      ];
    }
  } else {
    const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (m) {
      result = [Number(m[1]) || 0, Number(m[2]) || 0, Number(m[3]) || 0];
    }
  }
  if (landmarkRgbCache.size > 512) landmarkRgbCache.clear();
  landmarkRgbCache.set(input, result);
  return result;
}

function quantizeRgbKey(input: string): string {
  const c = parseRgb(input);
  return `${(c[0] >> 1)},${(c[1] >> 1)},${(c[2] >> 1)}`;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function rgbStr(rgb: Rgb): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/**
 * Builds 100% opaque vertical gradients so overlapping strokes/shapes inside a monument
 * never double-blend dark seams. Atmospheric fade is applied exactly once afterward via
 * a single destination-in mask over the finished offscreen silhouette.
 */
function buildOpaquePalette(
  ctx: CanvasRenderingContext2D,
  biome: ActiveBiome,
  topY: number,
  baseY: number
): MonumentPalette {
  const skyMid = parseRgb(biome.palette.mid);
  const landFar = parseRgb(biome.palette.landFar);
  const landNear = parseRgb(biome.palette.landNear);

  const upperHaze = mixRgb(skyMid, landFar, 0.32);
  const midBody = mixRgb(skyMid, landFar, 0.64);
  const deepBody = mixRgb(landFar, landNear, 0.16);
  const recessTone = mixRgb(landFar, landNear, 0.38);
  // Matte atmospheric relief tone (zero bright sky-horizon glow)
  const rimTop = mixRgb(midBody, recessTone, 0.22);
  const rimLow = mixRgb(deepBody, recessTone, 0.32);

  const mainFill = ctx.createLinearGradient(0, topY, 0, baseY);
  mainFill.addColorStop(0, rgbStr(upperHaze));
  mainFill.addColorStop(0.28, rgbStr(midBody));
  mainFill.addColorStop(0.68, rgbStr(mixRgb(midBody, landFar, 0.72)));
  mainFill.addColorStop(1, rgbStr(deepBody));

  const shadeFill = ctx.createLinearGradient(0, topY, 0, baseY);
  shadeFill.addColorStop(0, rgbStr(mixRgb(upperHaze, recessTone, 0.4)));
  shadeFill.addColorStop(0.45, rgbStr(mixRgb(midBody, recessTone, 0.65)));
  shadeFill.addColorStop(1, rgbStr(recessTone));

  const rimFill = ctx.createLinearGradient(0, topY, 0, baseY);
  rimFill.addColorStop(0, rgbStr(rimTop));
  rimFill.addColorStop(0.6, rgbStr(mixRgb(rimTop, rimLow, 0.55)));
  rimFill.addColorStop(1, rgbStr(rimLow));

  return {
    mainFill,
    shadeFill,
    rimFill,
  };
}

// ---------------------------------------------------------------------------
// 1. ANCIENT CHINA — Heavenly Nine-Tiered Pagoda & Cloud Spire
// ---------------------------------------------------------------------------
function drawChinaPagoda(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 0;

  // Distant flanking palace pavilions rising softly out of horizon mist
  const drawWing = (sign: -1 | 1) => {
    const x = sign * 112;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(x - 62, baseY);
    ctx.lineTo(x - 56, -48);
    ctx.lineTo(x + 56, -48);
    ctx.lineTo(x + 62, baseY);
    ctx.closePath();
    ctx.fill();

    // Sweeping pavilion roof
    ctx.beginPath();
    ctx.moveTo(x - 80, -44);
    ctx.quadraticCurveTo(x - 42, -52, x - 34, -74);
    ctx.lineTo(x + 34, -74);
    ctx.quadraticCurveTo(x + 42, -52, x + 80, -44);
    ctx.quadraticCurveTo(x + 48, -38, x + 36, -42);
    ctx.lineTo(x - 36, -42);
    ctx.quadraticCurveTo(x - 48, -38, x - 80, -44);
    ctx.closePath();
    ctx.fill();

    // True sky cutout for arched gallery windows
    withCutout(ctx, () => {
      ctx.fillRect(x - 24, -36, 12, 24);
      ctx.fillRect(x + 12, -36, 12, 24);
    });
  };
  drawWing(-1);
  drawWing(1);

  // Solid lower terrace skirt anchoring foundation cleanly behind opaque far mountains
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-174, baseY - 1, 348, 45);

  // Broad imperial stone terrace foundation
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-124, baseY);
  ctx.lineTo(-108, -28);
  ctx.lineTo(108, -28);
  ctx.lineTo(124, baseY);
  ctx.closePath();
  ctx.fill();

  // Nine graceful tapering tiers with upturned sweeping eaves
  const tiers = 9;
  let y = -28;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const bodyHalfW = 54 - t * 34;
    const roofHalfW = bodyHalfW + 26 - t * 13;
    const tierH = 26 - t * 6.5;
    const roofH = 11 - t * 3;
    const tipLift = 9 - t * 3.5;

    // Tier wall
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-bodyHalfW, y - tierH, bodyHalfW * 2, tierH + 1);

    // Subtle shadow side (right third) for architectural form
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(bodyHalfW * 0.25, y - tierH, bodyHalfW * 0.75, tierH);

    // True arched central lantern bay sky cutout
    if (i < 7) {
      withCutout(ctx, () => {
        const archW = Math.max(4, bodyHalfW * 0.22);
        const archH = tierH * 0.54;
        ctx.beginPath();
        ctx.moveTo(-archW, y - 2);
        ctx.lineTo(-archW, y - 2 - archH * 0.65);
        ctx.quadraticCurveTo(0, y - 2 - archH * 1.15, archW, y - 2 - archH * 0.65);
        ctx.lineTo(archW, y - 2);
        ctx.closePath();
        ctx.fill();
      });
    }

    // Sweeping upturned roof eaves
    const eaveY = y - tierH;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-roofHalfW, eaveY - tipLift);
    ctx.quadraticCurveTo(-roofHalfW * 0.55, eaveY + 1, -bodyHalfW * 0.85, eaveY - roofH);
    ctx.lineTo(bodyHalfW * 0.85, eaveY - roofH);
    ctx.quadraticCurveTo(roofHalfW * 0.55, eaveY + 1, roofHalfW, eaveY - tipLift);
    ctx.quadraticCurveTo(roofHalfW * 0.72, eaveY + 6, bodyHalfW + 3, eaveY + 3);
    ctx.lineTo(-bodyHalfW - 3, eaveY + 3);
    ctx.quadraticCurveTo(-roofHalfW * 0.72, eaveY + 6, -roofHalfW, eaveY - tipLift);
    ctx.closePath();
    ctx.fill();

    // Soft sunlit rim tracing the left upturned roof ridge
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-roofHalfW + 1, eaveY - tipLift);
    ctx.quadraticCurveTo(-roofHalfW * 0.52, eaveY, -bodyHalfW * 0.8, eaveY - roofH + 0.5);
    ctx.stroke();

    y = eaveY - roofH + 2;
  }

  // Slender celestial finial spire crowned with rings (trimmed cleanly inside horizon envelope)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-8, y + 2);
  ctx.lineTo(-1.8, y - 50);
  ctx.lineTo(1.8, y - 50);
  ctx.lineTo(8, y + 2);
  ctx.closePath();
  ctx.fill();

  for (let r = 0; r < 4; r++) {
    const ry = y - 12 - r * 9;
    const rw = 9.5 - r * 1.5;
    ctx.fillRect(-rw, ry - 1.5, rw * 2, 3);
  }
  ctx.beginPath();
  ctx.arc(0, y - 52, 4, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 2. ANCIENT EGYPT — Great Celestial Pyramid, Obelisk & Sphinx Silhouette
// ---------------------------------------------------------------------------
function drawEgyptMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 0;
  const skirtY = 44;

  // Grounded sandstone plateau base anchoring pyramids firmly behind opaque far mountains
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-222, baseY - 1, 444, skirtY - baseY + 1);

  // Distant secondary pyramid on the right horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(42, baseY);
  ctx.lineTo(148, -214);
  ctx.lineTo(222, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(148, -214);
  ctx.lineTo(222, baseY);
  ctx.lineTo(162, baseY);
  ctx.closePath();
  ctx.fill();

  // Monumental Great Pyramid centered gracefully
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-212, baseY);
  ctx.lineTo(-14, -318);
  ctx.lineTo(182, baseY);
  ctx.closePath();
  ctx.fill();

  // Shaded eastern facet creating crisp sculptural volume
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-14, -318);
  ctx.lineTo(182, baseY);
  ctx.lineTo(22, baseY);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit limestone capstone shimmer & left ridge line
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-210, baseY - 2);
  ctx.lineTo(-14, -318);
  ctx.stroke();

  // Subtle horizontal masonry course bands across the shadow face
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const py = -318 + t * 318;
    const lx = -14 + t * 36;
    const rx = -14 + t * 194;
    ctx.beginPath();
    ctx.moveTo(lx, py);
    ctx.lineTo(rx, py);
    ctx.stroke();
  }

  // Towering sky-piercing obelisk on the left flank
  const ox = -176;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(ox - 16, baseY);
  ctx.lineTo(ox - 10, -228);
  ctx.lineTo(ox, -264);
  ctx.lineTo(ox + 10, -228);
  ctx.lineTo(ox + 16, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(ox, -264);
  ctx.lineTo(ox + 10, -228);
  ctx.lineTo(ox + 16, baseY);
  ctx.lineTo(ox + 2, baseY);
  ctx.closePath();
  ctx.fill();

  // Flanking carved temple pylon gateway with true sky cutout
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-132, -96, 84, 98);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-90, -96, 42, 98);
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-102, baseY);
    ctx.lineTo(-102, -52);
    ctx.quadraticCurveTo(-90, -68, -78, -52);
    ctx.lineTo(-78, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Soft distant Sphinx silhouette couched along lower center-right ridge
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-42, baseY);
  ctx.lineTo(-38, -24);
  ctx.lineTo(-10, -30);
  ctx.quadraticCurveTo(4, -68, 20, -74);
  ctx.lineTo(30, -74);
  ctx.quadraticCurveTo(42, -68, 40, -46);
  ctx.lineTo(60, -40);
  ctx.quadraticCurveTo(84, -36, 98, -24);
  ctx.lineTo(110, baseY);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 3. MAYAN HIGHLANDS — Temple of the Feathered Sun
// ---------------------------------------------------------------------------
function drawMayanMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 0;

  // Flanking distant jungle shrine silhouettes
  const drawSideShrine = (x: number, w: number, h: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(x - w, baseY);
    ctx.lineTo(x - w * 0.72, -h * 0.55);
    ctx.lineTo(x - w * 0.45, -h);
    ctx.lineTo(x + w * 0.45, -h);
    ctx.lineTo(x + w * 0.72, -h * 0.55);
    ctx.lineTo(x + w, baseY);
    ctx.closePath();
    ctx.fill();
  };
  drawSideShrine(-162, 58, 128);
  drawSideShrine(164, 52, 114);

  // Grounded stone terrace skirt preventing floating foundations on deep troughs
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-220, baseY - 1, 436, 45);

  // Monumental 7-tier stepped Mesoamerican pyramid
  const tiers = 7;
  const maxW = 192;
  const minW = 54;
  const tierH = 29;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const botW = maxW - t * (maxW - minW);
    const topW = botW - 14;
    const yb = baseY - i * tierH;
    const yt = yb - tierH;

    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-botW, yb + 1);
    ctx.lineTo(-topW, yt);
    ctx.lineTo(topW, yt);
    ctx.lineTo(botW, yb + 1);
    ctx.closePath();
    ctx.fill();

    // Right-side receding shadow step
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(topW * 0.42, yt);
    ctx.lineTo(topW, yt);
    ctx.lineTo(botW, yb + 1);
    ctx.lineTo(botW * 0.44, yb + 1);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit horizontal terrace rim
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(-topW, yt, topW * 1.4, 2.2);
  }

  // Grand central ceremonial stairway slicing up the pyramid face
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-42, baseY);
  ctx.lineTo(-22, -tiers * tierH);
  ctx.lineTo(22, -tiers * tierH);
  ctx.lineTo(42, baseY);
  ctx.closePath();
  ctx.fill();

  // Horizontal stair striations
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1;
  for (let s = 1; s < 14; s++) {
    const f = s / 14;
    const sy = -tiers * tierH * f;
    const sw = 42 - f * 20;
    ctx.beginPath();
    ctx.moveTo(-sw, sy);
    ctx.lineTo(sw, sy);
    ctx.stroke();
  }

  // Crowning sanctuary & soaring carved roof-comb
  const templeBase = -tiers * tierH;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-46, templeBase - 38, 92, 39);
  ctx.fillRect(-52, templeBase - 46, 104, 10);
  // Decorative stepped Mayan roof-comb
  ctx.beginPath();
  ctx.moveTo(-36, templeBase - 46);
  ctx.lineTo(-26, templeBase - 84);
  ctx.lineTo(0, templeBase - 94);
  ctx.lineTo(26, templeBase - 84);
  ctx.lineTo(36, templeBase - 46);
  ctx.closePath();
  ctx.fill();

  // Sanctuary doorway & carved sun-disc oculus cutout
  withCutout(ctx, () => {
    ctx.fillRect(-10, templeBase - 28, 20, 28);
    ctx.beginPath();
    ctx.arc(0, templeBase - 68, 12, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// 4. ANCIENT GREECE — Grand Marble Parthenon & Stepped Acropolis Terrace
// ---------------------------------------------------------------------------
function drawGreekMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Carved stepped marble retaining terrace & bastion wall (zero natural cliff)
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-224, -46, 448, 46 + baseY);
  ctx.fillRect(-206, -78, 412, 34);
  ctx.fillRect(-190, -104, 380, 28);

  // Shaded right terrace courses & vertical pilaster buttresses
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(92, -104, 98, 28);
  ctx.fillRect(108, -78, 98, 34);
  ctx.fillRect(126, -46, 98, 46 + baseY);
  for (let bx = -196; bx <= 196; bx += 44) {
    if (Math.abs(bx) < 38) continue;
    ctx.fillRect(bx - 5, -46, 10, 46 + baseY);
  }

  // Grand ceremonial central marble stairway ascending the terrace
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-34, -104, 68, 104 + baseY);
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.6;
  for (let sy = -96; sy <= 0; sy += 12) {
    ctx.beginPath();
    ctx.moveTo(-34, sy);
    ctx.lineTo(34, sy);
    ctx.stroke();
  }

  // Crisp sunlit marble cornice ledges marking each retaining tier
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-224, -46, 448, 3.5);
  ctx.fillRect(-206, -78, 412, 3.5);
  ctx.fillRect(-190, -104, 380, 3.5);

  // Grand stepped stylobate platform centered right of center
  const px = 28;
  const py = -104;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(px - 156, py - 18, 312, 19);
  ctx.fillRect(px - 146, py - 28, 292, 11);

  // Recessed temple cella shadow wall behind the open colonnade
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(px - 110, py - 122, 220, 94);

  // Monumental row of 10 classical Doric columns (open sky gaps at outer bays)
  const cols = 10;
  const span = 264;
  ctx.fillStyle = p.mainFill;
  for (let i = 0; i < cols; i++) {
    const cx = px - span / 2 + (i * span) / (cols - 1);
    ctx.beginPath();
    ctx.moveTo(cx - 8.5, py - 28);
    ctx.lineTo(cx - 6.8, py - 124);
    ctx.lineTo(cx + 6.8, py - 124);
    ctx.lineTo(cx + 8.5, py - 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 10, py - 130, 20, 6);
  }

  // Entablature frieze & classical triangular pediment
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(px - 146, py - 150, 292, 22);
  ctx.beginPath();
  ctx.moveTo(px - 156, py - 150);
  ctx.lineTo(px, py - 208);
  ctx.lineTo(px + 156, py - 150);
  ctx.closePath();
  ctx.fill();

  // True recessed/open pediment tympanum window showing clean sky mist through
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(px - 106, py - 157);
    ctx.lineTo(px, py - 194);
    ctx.lineTo(px + 106, py - 157);
    ctx.closePath();
    ctx.fill();
  });

  // Sunlit marble rim tracing the left pediment slope & entablature top
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px - 154, py - 150);
  ctx.lineTo(px, py - 207);
  ctx.stroke();

  // Carved marble guardian statue on a stepped pedestal on the left terrace
  const sx = -152;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(sx - 24, py - 24, 48, 25);
  ctx.beginPath();
  ctx.moveTo(sx - 18, py - 24);
  ctx.lineTo(sx - 12, py - 94);
  ctx.lineTo(sx - 18, py - 120);
  ctx.lineTo(sx - 8, py - 134);
  ctx.lineTo(sx, py - 160);
  ctx.lineTo(sx + 8, py - 134);
  ctx.lineTo(sx + 20, py - 116);
  ctx.lineTo(sx + 14, py - 24);
  ctx.closePath();
  ctx.fill();

  // Tall bronze spear rising cleanly into sky mist
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + 22, py - 24);
  ctx.lineTo(sx + 24, py - 204);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 5. ANGKOR TEMPLES — Colossal Five-Tower Lotus Sanctuary
// ---------------------------------------------------------------------------
function drawAngkorMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 0;

  const drawLotusTower = (x: number, bottomY: number, halfW: number, height: number) => {
    const tiers = 6;
    let y = bottomY;
    ctx.fillStyle = p.mainFill;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const w = halfW * (1 - t * 0.62);
      const h = (height / tiers) * (1.16 - t * 0.25);
      // Curved carved Angkor lotus tier silhouette
      ctx.beginPath();
      ctx.moveTo(x - w, y + 1);
      ctx.quadraticCurveTo(x - w * 1.06, y - h * 0.55, x - w * 0.72, y - h);
      ctx.lineTo(x + w * 0.72, y - h);
      ctx.quadraticCurveTo(x + w * 1.06, y - h * 0.55, x + w, y + 1);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical shadow rib on right flank
      ctx.fillStyle = p.shadeFill;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + 1);
      ctx.lineTo(x + w * 0.24, y - h);
      ctx.lineTo(x + w * 0.72, y - h);
      ctx.quadraticCurveTo(x + w * 1.06, y - h * 0.55, x + w, y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.mainFill;

      y -= h;
    }
    // Lotus-bud crown finial
    ctx.beginPath();
    ctx.moveTo(x - halfW * 0.34, y + 2);
    ctx.quadraticCurveTo(x - halfW * 0.42, y - 16, x, y - 34);
    ctx.quadraticCurveTo(x + halfW * 0.42, y - 16, x + halfW * 0.34, y + 2);
    ctx.closePath();
    ctx.fill();
  };

  // Broad horizontal gallery cloisters grounding the sanctuary cleanly behind far mountains
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-210, -48, 420, 92);
  ctx.fillRect(-156, -86, 312, 42);
  ctx.fillRect(-88, -120, 176, 38);

  // Outer wing towers
  drawLotusTower(-168, -48, 28, 128);
  drawLotusTower(168, -48, 28, 128);

  // Inner flanking towers
  drawLotusTower(-96, -84, 34, 174);
  drawLotusTower(96, -84, 34, 174);

  // Soaring colossal central lotus prang
  drawLotusTower(0, -108, 48, 206);

  // True sky colonnade openings along lower gallery
  withCutout(ctx, () => {
    for (let gx = -190; gx <= 190; gx += 24) {
      if (Math.abs(gx) < 20) continue;
      ctx.fillRect(gx - 5, -34, 10, 22);
    }
    ctx.fillRect(-16, -78, 32, 34);
  });
}

// ---------------------------------------------------------------------------
// 6. NORDIC FJORDS — Carved Runestone Ring-Gate & Dragon-Prow Great Hall
// ---------------------------------------------------------------------------
function drawNordicMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Massive stepped runestone causeway plinth anchoring all structures
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-214, -36, 428, 36 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(68, -36, 146, 36 + baseY);
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-214, -36, 428, 3.5);

  // Colossal carved concentric Runestone Ring-Gate (replaces World-Tree Yggdrasil)
  const gx = -32;
  const gy = -168;
  ctx.fillStyle = p.mainFill;
  // Wide battered stone portal piers
  ctx.beginPath();
  ctx.moveTo(gx - 124, -34);
  ctx.lineTo(gx - 108, gy + 12);
  ctx.lineTo(gx + 108, gy + 12);
  ctx.lineTo(gx + 124, -34);
  ctx.closePath();
  ctx.fill();

  // Outer carved monolith wheel crown
  ctx.beginPath();
  ctx.arc(gx, gy, 128, 0, Math.PI * 2);
  ctx.fill();

  // Shaded eastern arc of the ring-gate
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.arc(gx, gy, 128, -Math.PI * 0.35, Math.PI * 0.52);
  ctx.lineTo(gx + 124, -34);
  ctx.lineTo(gx + 34, -34);
  ctx.closePath();
  ctx.fill();

  // Stepped Nordic runic keystone finials crowning the ring arch
  ctx.fillStyle = p.mainFill;
  for (let i = -3; i <= 3; i++) {
    const ang = -Math.PI / 2 + i * 0.36;
    ctx.save();
    ctx.translate(gx + Math.cos(ang) * 130, gy + Math.sin(ang) * 130);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillRect(-9, -18, 18, 22);
    ctx.restore();
  }

  // True see-through circular sky portal punched clean through the ring-gate
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(gx, gy, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(gx - 54, gy, 108, Math.abs(gy) - 34);
  });

  // Subtle carved runic ring rim circling the open sky portal
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(gx, gy, 88, 0, Math.PI * 2);
  ctx.stroke();

  // Ornate carved Norse dragon-prow great hall rising on the left terrace
  const hx = -152;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(hx - 54, -92, 108, 58);
  ctx.beginPath();
  ctx.moveTo(hx - 74, -86);
  ctx.quadraticCurveTo(hx - 32, -138, hx, -162);
  ctx.quadraticCurveTo(hx + 32, -138, hx + 74, -86);
  ctx.closePath();
  ctx.fill();
  // Carved curving dragon-head prow finials
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 6, -158);
  ctx.quadraticCurveTo(hx - 24, -182, hx - 12, -196);
  ctx.moveTo(hx + 6, -158);
  ctx.quadraticCurveTo(hx + 24, -182, hx + 12, -196);
  ctx.stroke();
  withCutout(ctx, () => {
    ctx.fillRect(hx - 14, -76, 28, 30);
  });

  // Tall carved stave-hall spire standing cleanly on the right terrace
  const sx = 132;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(sx - 56, -86, 112, 52);
  const gables = [
    { hw: 74, base: -82, h: 36 },
    { hw: 52, base: -112, h: 34 },
    { hw: 32, base: -140, h: 36 },
  ];
  for (const g of gables) {
    ctx.beginPath();
    ctx.moveTo(sx - g.hw, g.base);
    ctx.quadraticCurveTo(sx - g.hw * 0.4, g.base - g.h * 0.35, sx, g.base - g.h);
    ctx.quadraticCurveTo(sx + g.hw * 0.4, g.base - g.h * 0.35, sx + g.hw, g.base);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(sx - 5, -172);
  ctx.lineTo(sx, -242);
  ctx.lineTo(sx + 5, -172);
  ctx.closePath();
  ctx.fill();
  // Crossbar stave-spire finial & timber shadow ribs
  ctx.fillRect(sx - 12, -214, 24, 5);
  ctx.fillStyle = p.shadeFill;
  for (let rx = -40; rx <= 40; rx += 16) {
    ctx.fillRect(sx + rx - 2, -80, 4, 44);
  }
}

// ---------------------------------------------------------------------------
// 7. INCAN ANDES — Stepped Cyclopean Citadel & Condor Sun Gate
// ---------------------------------------------------------------------------
function drawIncaMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped trapezoidal stone citadel bastions & masonry terraces (zero mountain ridge)
  const tiers = [
    { hwBot: 228, hwTop: 208, yBot: baseY, yTop: -46 },
    { hwBot: 196, hwTop: 174, yBot: -44, yTop: -96 },
    { hwBot: 162, hwTop: 138, yBot: -94, yTop: -144 },
    { hwBot: 124, hwTop: 98, yBot: -142, yTop: -176 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-t.hwBot, t.yBot);
    ctx.lineTo(-t.hwTop, t.yTop);
    ctx.lineTo(t.hwTop, t.yTop);
    ctx.lineTo(t.hwBot, t.yBot);
    ctx.closePath();
    ctx.fill();

    // Right-side receding shaded bastion face
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(t.hwTop * 0.25, t.yTop);
    ctx.lineTo(t.hwTop, t.yTop);
    ctx.lineTo(t.hwBot, t.yBot);
    ctx.lineTo(t.hwBot * 0.25, t.yBot);
    ctx.closePath();
    ctx.fill();

    // Sunlit stone terrace coping rim
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(-t.hwTop, t.yTop, t.hwTop * 2, 3.5);
  }

  // Carved angled trapezoidal bastion buttresses along lower terraces
  ctx.fillStyle = p.shadeFill;
  for (const bx of [-164, -98, 98, 164]) {
    ctx.beginPath();
    ctx.moveTo(bx - 16, baseY);
    ctx.lineTo(bx - 10, -46);
    ctx.lineTo(bx + 10, -46);
    ctx.lineTo(bx + 16, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Central monumental trapezoidal grand staircase
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-48, baseY);
  ctx.lineTo(-32, -174);
  ctx.lineTo(32, -174);
  ctx.lineTo(48, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 10; i++) {
    const f = i / 11;
    const sy = baseY - (baseY + 174) * f;
    const hw = 48 - f * 16;
    ctx.beginPath();
    ctx.moveTo(-hw, sy);
    ctx.lineTo(hw, sy);
    ctx.stroke();
  }

  // Flanking carved condor-wing stone parapets crowning the upper bastion
  const gateY = -172;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-162, gateY - 24);
  ctx.quadraticCurveTo(-96, gateY - 62, -46, gateY - 48);
  ctx.lineTo(-46, gateY + 14);
  ctx.lineTo(-118, gateY + 14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(162, gateY - 24);
  ctx.quadraticCurveTo(96, gateY - 62, 46, gateY - 48);
  ctx.lineTo(46, gateY + 14);
  ctx.lineTo(118, gateY + 14);
  ctx.closePath();
  ctx.fill();

  // Corner watchtower shrines on the middle citadel terrace
  for (const sx of [-152, 152]) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sx - 22, -94);
    ctx.lineTo(sx - 16, -152);
    ctx.lineTo(sx + 16, -152);
    ctx.lineTo(sx + 22, -94);
    ctx.closePath();
    ctx.fill();
    withCutout(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(sx - 7, -110);
      ctx.lineTo(sx - 5, -138);
      ctx.lineTo(sx + 5, -138);
      ctx.lineTo(sx + 7, -110);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Monumental trapezoidal Andean Sun Gate crowning the citadel
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-60, gateY + 12);
  ctx.lineTo(-50, gateY - 124);
  ctx.lineTo(50, gateY - 124);
  ctx.lineTo(60, gateY + 12);
  ctx.closePath();
  ctx.fill();

  // True open trapezoidal sky portal punched cleanly through the Sun Gate
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-25, gateY + 14);
    ctx.lineTo(-18, gateY - 72);
    ctx.lineTo(18, gateY - 72);
    ctx.lineTo(25, gateY + 14);
    ctx.closePath();
    ctx.fill();
  });

  // Carved sun-crest lintel crown
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-48, gateY - 108, 96, 10);
  ctx.beginPath();
  ctx.arc(0, gateY - 86, 9, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 8. ROSE CITY OF PETRA — Monolithic Treasury Facade & Temple Pylons
// ---------------------------------------------------------------------------
function drawPetraMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Symmetric carved monolithic temple pylons with battered walls & stepped cornices (zero canyon cliffs)
  for (const sign of [-1, 1] as const) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sign * 102, baseY);
    ctx.lineTo(sign * 112, -264);
    ctx.lineTo(sign * 188, -264);
    ctx.lineTo(sign * 204, baseY);
    ctx.closePath();
    ctx.fill();

    // Stepped Nabataean crowstep crenellations crowning each carved pylon
    for (let s = 0; s < 3; s++) {
      const topW = 80 - s * 18;
      ctx.fillRect(sign * 150 - topW / 2, -274 - s * 12, topW, 13);
    }

    // Recessed pylon shadow band
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(sign * 144, -264);
    ctx.lineTo(sign * 188, -264);
    ctx.lineTo(sign * 204, baseY);
    ctx.lineTo(sign * 148, baseY);
    ctx.closePath();
    ctx.fill();

    // Carved cornice moldings & sunlit inner vertical edge
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(sign === -1 ? -192 : 108, -264, 84, 5);
    ctx.fillRect(sign === -1 ? -196 : 104, -142, 92, 4);

    // Colonnaded side gallery wing extending outward from each pylon
    ctx.fillStyle = p.mainFill;
    const wingX = sign === -1 ? -238 : 196;
    ctx.fillRect(wingX, -112, 42, 112 + baseY);
    withCutout(ctx, () => {
      const wx = sign === -1 ? -224 : 210;
      ctx.fillRect(wx, -86, 14, 52);
    });
  }

  // Grand central recessed masonry wall connecting the twin temple pylons
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-108, -252, 216, 252 + baseY);

  // Lower monumental colonnade story
  ctx.fillStyle = p.mainFill;
  const cols = 6;
  for (let i = 0; i < cols; i++) {
    const cx = -84 + i * (168 / (cols - 1));
    ctx.fillRect(cx - 7, -124, 14, 124 + baseY);
  }

  // True open sanctuary doorway portal showing clean sky mist through
  withCutout(ctx, () => {
    ctx.fillRect(-20, -76, 40, 76 + baseY);
  });

  // Classical lower cornice & wide central pediment
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-104, -142, 208, 20);
  ctx.beginPath();
  ctx.moveTo(-98, -142);
  ctx.lineTo(0, -182);
  ctx.lineTo(98, -142);
  ctx.closePath();
  ctx.fill();

  // Upper broken pediment bays flanking the signature central Tholos urn dome
  const drawSideBay = (sign: -1 | 1) => {
    const bx = sign * 68;
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(bx - 22, -238, 44, 88);
    ctx.beginPath();
    ctx.moveTo(bx - sign * 22, -238);
    ctx.lineTo(bx + sign * 26, -258);
    ctx.lineTo(bx + sign * 26, -236);
    ctx.closePath();
    ctx.fill();
    withCutout(ctx, () => {
      ctx.fillRect(bx - 10, -220, 20, 52);
    });
  };
  drawSideBay(-1);
  drawSideBay(1);

  // Iconic central Tholos rotunda & towering urn finial
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-26, -234, 52, 82);
  ctx.beginPath();
  ctx.moveTo(-30, -234);
  ctx.quadraticCurveTo(0, -278, 30, -234);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -270, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Soft sunlit rim tracing inner left pylon edge
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-102, baseY);
  ctx.lineTo(-112, -264);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 9. ANCIENT INDIA — Grand Lotus Mahal & Sky Minarets
// ---------------------------------------------------------------------------
function drawIndiaMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 0;

  // Elevated grand marble plinth terrace anchored deeply behind far mountains
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-208, -32, 416, 76);

  // Soaring twin outer tapered minarets framing the sky panorama
  const drawMinaret = (x: number, h: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(x - 16, -32);
    ctx.lineTo(x - 8.5, -32 - h);
    ctx.lineTo(x + 8.5, -32 - h);
    ctx.lineTo(x + 16, -32);
    ctx.closePath();
    ctx.fill();

    // Balcony cornice rings
    for (const frac of [0.36, 0.68, 0.96]) {
      const by = -32 - h * frac;
      const bw = 17 - frac * 6.5;
      ctx.fillRect(x - bw, by - 3, bw * 2, 6);
    }
    // Delicate minaret domelet & spire
    const topY = -32 - h;
    ctx.beginPath();
    ctx.moveTo(x - 9, topY);
    ctx.quadraticCurveTo(x - 11, topY - 16, x, topY - 26);
    ctx.quadraticCurveTo(x + 11, topY - 16, x + 9, topY);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 1.2, topY - 40, 2.4, 15);
  };
  drawMinaret(-182, 224);
  drawMinaret(182, 224);

  // Main grand symmetrical palace facade
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-132, -138, 264, 107);

  // Shaded right facade wing for subtle architectural depth
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(46, -138, 86, 107);

  // Deep iconic central cusped iwan archway & flanking gallery alcoves
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-36, -32);
    ctx.lineTo(-36, -90);
    ctx.quadraticCurveTo(-24, -118, 0, -126);
    ctx.quadraticCurveTo(24, -118, 36, -90);
    ctx.lineTo(36, -32);
    ctx.closePath();
    ctx.fill();

    for (const ax of [-86, 86]) {
      ctx.beginPath();
      ctx.moveTo(ax - 18, -32);
      ctx.lineTo(ax - 18, -76);
      ctx.quadraticCurveTo(ax, -98, ax + 18, -76);
      ctx.lineTo(ax + 18, -32);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Twin flanking chhatri domed pavilions
  const drawOnionDome = (cx: number, by: number, rx: number, h: number, finialH: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.84, by + 2);
    ctx.bezierCurveTo(
      cx - rx * 1.18,
      by - h * 0.36,
      cx - rx * 0.96,
      by - h * 0.78,
      cx,
      by - h
    );
    ctx.bezierCurveTo(
      cx + rx * 0.96,
      by - h * 0.78,
      cx + rx * 1.18,
      by - h * 0.36,
      cx + rx * 0.84,
      by + 2
    );
    ctx.closePath();
    ctx.fill();
    // Spire finial
    ctx.fillRect(cx - 1.5, by - h - finialH, 3, finialH + 2);
    ctx.beginPath();
    ctx.arc(cx, by - h - finialH * 0.6, 3.6, 0, Math.PI * 2);
    ctx.fill();
  };

  for (const cx of [-82, 82]) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(cx - 22, -166, 44, 30);
    drawOnionDome(cx, -164, 25, 42, 20);
  }

  // Colossal central drum & scalloped lotus dome soaring half-sky high
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-54, -172, 108, 36);
  drawOnionDome(0, -170, 62, 98, 42);

  // Subtle sunlit highlight sweeping left curve of the central dome
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-52, -172);
  ctx.bezierCurveTo(-72, -206, -56, -246, -2, -267);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 10. BABYLON GARDENS — Colossal Hanging Ziggurat of Banners & Lanterns
// ---------------------------------------------------------------------------
function drawBabylonMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  const tiers = 6;
  const maxW = 216;
  const minW = 58;
  const tierH = 38;

  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const hw = maxW - t * (maxW - minW);
    const yb = -i * tierH;
    const yt = yb - tierH;
    const slabBottom = i === 0 ? baseY : yb + 1;

    // Massive terraced glazed-brick ziggurat slab
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-hw, yt, hw * 2, slabBottom - yt);

    // Subtle shaded right quadrant
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(hw * 0.35, yt, hw * 0.65, slabBottom - yt);

    // Repeating vaulted aqueduct arch bays truly cut open across each terrace face
    const archSpacing = 28;
    const count = Math.max(2, Math.floor((hw * 1.75) / archSpacing));
    withCutout(ctx, () => {
      for (let a = 0; a < count; a++) {
        const ax = -((count - 1) * archSpacing) / 2 + a * archSpacing;
        ctx.beginPath();
        ctx.moveTo(ax - 7, yb - 2);
        ctx.lineTo(ax - 7, yt + 16);
        ctx.quadraticCurveTo(ax, yt + 5, ax + 7, yt + 16);
        ctx.lineTo(ax + 7, yb - 2);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Ceremonial hanging silk banners & suspended bronze lantern chains (zero foliage)
    const bannerCount = Math.max(2, Math.floor(hw / 54));
    for (let b = 0; b < bannerCount; b++) {
      const bx = -hw + 18 + (bannerCount === 1 ? 0 : (b * (hw * 2 - 36)) / (bannerCount - 1));
      const bLen = 18 + ((b + i) % 2) * 8;
      // Vertical silk banner tapering to forked pennant
      ctx.fillStyle = p.mainFill;
      ctx.beginPath();
      ctx.moveTo(bx - 5, yt);
      ctx.lineTo(bx + 5, yt);
      ctx.lineTo(bx + 5, yt + bLen);
      ctx.lineTo(bx, yt + bLen - 5);
      ctx.lineTo(bx - 5, yt + bLen);
      ctx.closePath();
      ctx.fill();
    }

    // Slender architectural water-spout aqueduct ribbons along terrace outer corners
    if (i > 0) {
      ctx.fillStyle = p.rimFill;
      ctx.fillRect(-hw + 3, yt, 2.5, tierH);
      ctx.fillRect(hw - 5.5, yt, 2.5, tierH);
    }

    // Crisp horizontal crenellated parapet coping
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(-hw, yt - 1, hw * 2, 2.6);
  }

  // Towering domed star-observatory shrine crowning the ziggurat
  const topY = -tiers * tierH;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-48, topY - 36, 96, 38);
  ctx.beginPath();
  ctx.moveTo(-40, topY - 36);
  ctx.quadraticCurveTo(-36, topY - 82, 0, topY - 88);
  ctx.quadraticCurveTo(36, topY - 82, 40, topY - 36);
  ctx.closePath();
  ctx.fill();

  // Flanking slender bronze brazier obelisks crowning summit terrace
  for (const fx of [-48, 48]) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(fx - 4, topY - 58, 8, 26);
    ctx.fillStyle = p.rimFill;
    ctx.beginPath();
    ctx.arc(fx, topY - 62, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-2, topY - 114, 4, 28);
  ctx.fillStyle = p.rimFill;
  ctx.beginPath();
  ctx.arc(0, topY - 116, 4.8, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 11. ANCIENT ROME — Grand Amphitheatre & Sky Aqueduct
// ---------------------------------------------------------------------------
function drawRomanMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Soaring multi-tier stone aqueduct marching across the right ridge
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(10, -148, 232, 16);
  ctx.fillRect(10, -82, 232, 12);
  for (let ax = 28; ax <= 232; ax += 36) {
    ctx.fillRect(ax - 6, -138, 12, 138 + baseY);
  }
  // Upper & lower aqueduct arches carved cleanly to the sky
  withCutout(ctx, () => {
    for (let ax = 46; ax <= 214; ax += 36) {
      ctx.beginPath();
      ctx.moveTo(ax - 11, -82);
      ctx.lineTo(ax - 11, -118);
      ctx.quadraticCurveTo(ax, -134, ax + 11, -118);
      ctx.lineTo(ax + 11, -82);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ax - 11, baseY);
      ctx.lineTo(ax - 11, -46);
      ctx.quadraticCurveTo(ax, -68, ax + 11, -46);
      ctx.lineTo(ax + 11, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Monumental Colosseum amphitheatre dominating the left horizon
  const cx = -74;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(cx - 146, baseY);
  ctx.lineTo(cx - 142, -264);
  ctx.quadraticCurveTo(cx - 84, -276, cx - 10, -262);
  // Iconic ruined stepped eastern crown descending gracefully
  ctx.lineTo(cx + 22, -214);
  ctx.lineTo(cx + 56, -192);
  ctx.lineTo(cx + 88, -152);
  ctx.lineTo(cx + 124, -128);
  ctx.lineTo(cx + 138, baseY);
  ctx.closePath();
  ctx.fill();

  // Crowning triumphal attic arch & bronze finial rising above the Colosseum west crest
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(cx - 106, -296, 62, 34);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(cx - 72, -296, 28, 34);
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(cx - 114, -296);
  ctx.lineTo(cx - 75, -314);
  ctx.lineTo(cx - 36, -296);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 77, -330, 4, 18);

  // Subtle vertical curved shade on outer eastern flank
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(cx + 16, -218);
  ctx.lineTo(cx + 88, -152);
  ctx.lineTo(cx + 124, -128);
  ctx.lineTo(cx + 138, baseY);
  ctx.lineTo(cx + 24, baseY);
  ctx.closePath();
  ctx.fill();

  // Three stacked tiers of classic arched Roman arcades carved cleanly to the sky
  const rows = [
    { y: -12, h: 48, maxX: 112 },
    { y: -78, h: 46, maxX: 102 },
    { y: -144, h: 44, maxX: 74 },
  ];
  withCutout(ctx, () => {
    for (const row of rows) {
      for (let ox = -120; ox <= row.maxX; ox += 26) {
        ctx.beginPath();
        ctx.moveTo(cx + ox - 8, row.y);
        ctx.lineTo(cx + ox - 8, row.y - row.h * 0.62);
        ctx.quadraticCurveTo(cx + ox, row.y - row.h * 1.05, cx + ox + 8, row.y - row.h * 0.62);
        ctx.lineTo(cx + ox + 8, row.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Attic triumphal crest archway cutout
    ctx.beginPath();
    ctx.moveTo(cx - 86, -264);
    ctx.lineTo(cx - 86, -280);
    ctx.arc(cx - 75, -280, 11, Math.PI, Math.PI * 2);
    ctx.lineTo(cx - 64, -264);
    ctx.closePath();
    ctx.fill();
  });

  // Sunlit rim tracing cornice belts
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.8;
  for (const ly of [-70, -136, -202]) {
    ctx.beginPath();
    ctx.moveTo(cx - 142, ly);
    ctx.lineTo(cx + (ly < -190 ? 20 : 120), ly);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// 12. BAMBOO VALLEY — Grand Jade Pagoda Pavilion & Arched Moon-Bridge
// ---------------------------------------------------------------------------
function drawBambooMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping carved stone moon-bridge embankment spanning the horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-228, baseY);
  ctx.lineTo(-228, -44);
  ctx.quadraticCurveTo(0, -108, 228, -44);
  ctx.lineTo(228, baseY);
  ctx.closePath();
  ctx.fill();

  // Subtle shaded right half of the stone bridge flank
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(22, -88);
  ctx.quadraticCurveTo(132, -82, 228, -44);
  ctx.lineTo(228, baseY);
  ctx.lineTo(36, baseY);
  ctx.closePath();
  ctx.fill();

  // Grand open circular moon-bridge arch punched straight through to sky mist
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 6, 66, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(66, baseY);
    ctx.lineTo(-66, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Sunlit balustrade rim tracing the curving bridge crest
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-226, -44);
  ctx.quadraticCurveTo(0, -108, 226, -44);
  ctx.stroke();

  // Flanking tall carved octagonal jade lantern pillars
  for (const sign of [-1, 1] as const) {
    const lx = sign * 168;
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(lx - 14, -184, 28, 148 + baseY);
    ctx.fillRect(lx - 22, -196, 44, 14);
    // Flared carved stone lantern firebox & tiered cap
    ctx.fillRect(lx - 18, -228, 36, 34);
    ctx.beginPath();
    ctx.moveTo(lx - 34, -224);
    ctx.quadraticCurveTo(lx, -252, lx + 34, -224);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(lx - 3, -264, 6, 18);

    // Open carved lantern window pane
    withCutout(ctx, () => {
      ctx.fillRect(lx - 8, -218, 16, 16);
    });
  }

  // Towering three-tier Jade Mist Pavilion crowning the moon-bridge center
  const tiers = [
    { y: -88, bodyW: 112, bodyH: 56, eaveW: 158, eaveH: 30 },
    { y: -158, bodyW: 84, bodyH: 48, eaveW: 122, eaveH: 26 },
    { y: -218, bodyW: 54, bodyH: 42, eaveW: 88, eaveH: 26 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-t.bodyW / 2, t.y - t.bodyH, t.bodyW, t.bodyH + 14);
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(t.bodyW * 0.14, t.y - t.bodyH, t.bodyW * 0.36, t.bodyH + 14);

    // Open lattice gallery arches cut through each story
    withCutout(ctx, () => {
      const n = t.bodyW > 95 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const ax = n === 1 ? 0 : (i - 1) * 28;
        ctx.fillRect(ax - 7, t.y - t.bodyH + 14, 14, t.bodyH - 22);
      }
    });

    // Upturned sweeping tiled roof eave
    const ey = t.y - t.bodyH;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-t.eaveW / 2, ey - 10);
    ctx.quadraticCurveTo(-t.eaveW * 0.25, ey + 6, -t.bodyW * 0.34, ey - t.eaveH);
    ctx.lineTo(t.bodyW * 0.34, ey - t.eaveH);
    ctx.quadraticCurveTo(t.eaveW * 0.25, ey + 6, t.eaveW / 2, ey - 10);
    ctx.quadraticCurveTo(t.eaveW * 0.3, ey + 12, 0, ey + 6);
    ctx.quadraticCurveTo(-t.eaveW * 0.3, ey + 12, -t.eaveW / 2, ey - 10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-t.eaveW / 2 + 2, ey - 9);
    ctx.quadraticCurveTo(-t.eaveW * 0.24, ey + 5, -t.bodyW * 0.34, ey - t.eaveH + 1);
    ctx.stroke();
  }

  // Slender ceremonial bronze roof finial spire
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-3, -328, 6, 48);
  ctx.fillStyle = p.rimFill;
  ctx.beginPath();
  ctx.arc(0, -330, 6, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 13. KYOTO SHRINES — Colossal Floating O-Torii Gate
// ---------------------------------------------------------------------------
function drawKyotoToriiMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Massive tapering sacred pillars anchored deeply behind mountains
  ctx.fillStyle = p.mainFill;
  for (const sign of [-1, 1] as const) {
    const px = sign * 108;
    ctx.beginPath();
    ctx.moveTo(px - 24, baseY);
    ctx.lineTo(px - 15, -288);
    ctx.lineTo(px + 15, -288);
    ctx.lineTo(px + 24, baseY);
    ctx.closePath();
    ctx.fill();

    // Subtle shadow flank
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(px + 4, -288);
    ctx.lineTo(px + 15, -288);
    ctx.lineTo(px + 24, baseY);
    ctx.lineTo(px + 6, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.mainFill;
  }

  // Secondary lower tie-beam (nuki) projecting gracefully past both pillars
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-170, -242, 340, 24);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-170, -226, 340, 8);

  // Monumental doubly curved upper lintel (kasagi & shimaki) soaring to hero height (-318)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-222, -318);
  ctx.quadraticCurveTo(-114, -286, 0, -286);
  ctx.quadraticCurveTo(114, -286, 222, -318);
  ctx.lineTo(212, -282);
  ctx.quadraticCurveTo(110, -256, 0, -256);
  ctx.quadraticCurveTo(-110, -256, -212, -282);
  ctx.closePath();
  ctx.fill();

  // Sunlit sky-rim along the sweeping upper curve
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-220, -316);
  ctx.quadraticCurveTo(-112, -284, 0, -284);
  ctx.quadraticCurveTo(112, -284, 220, -316);
  ctx.stroke();

  // Central framed shrine plaque tablet (gakuzuka) suspended between beams
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-24, -270, 48, 48);
  withCutout(ctx, () => {
    ctx.fillRect(-15, -260, 30, 30);
  });

  // Soft distant shrine roofline resting peacefully beneath the central arch
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-88, -68);
  ctx.quadraticCurveTo(-26, -88, 0, -116);
  ctx.quadraticCurveTo(26, -88, 88, -68);
  ctx.lineTo(74, baseY);
  ctx.lineTo(-74, baseY);
  ctx.closePath();
  ctx.fill();
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-20, baseY);
    ctx.lineTo(-20, -36);
    ctx.arc(0, -36, 20, Math.PI, Math.PI * 2);
    ctx.lineTo(20, baseY);
    ctx.closePath();
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// 14. LANTERN VILLAGE — Colossal Sky Festival Lantern Tower
// ---------------------------------------------------------------------------
function drawLanternTowerMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Heavy sweeping curved timber legs supporting the great lantern
  ctx.fillStyle = p.mainFill;
  for (const sign of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(sign * 134, baseY);
    ctx.quadraticCurveTo(sign * 108, -110, sign * 76, -226);
    ctx.lineTo(sign * 52, -226);
    ctx.quadraticCurveTo(sign * 82, -112, sign * 104, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Crossed hanging ridge collar & sweeping flared pavilion canopy roof
  ctx.fillRect(-108, -232, 216, 16);
  ctx.beginPath();
  ctx.moveTo(-176, -242);
  ctx.quadraticCurveTo(-84, -248, -42, -296);
  ctx.lineTo(42, -296);
  ctx.quadraticCurveTo(84, -248, 176, -242);
  ctx.quadraticCurveTo(106, -224, 0, -228);
  ctx.quadraticCurveTo(-106, -224, -176, -242);
  ctx.closePath();
  ctx.fill();

  // Tall crowning festival roof finial
  ctx.fillRect(-4, -330, 8, 36);
  ctx.beginPath();
  ctx.arc(0, -332, 6, 0, Math.PI * 2);
  ctx.fill();

  // Giant ribbed ceremonial festival lantern suspended majestically inside the arch
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-34, -214, 68, 14);
  ctx.beginPath();
  ctx.ellipse(0, -138, 72, 66, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle carved matte inner paper ribs
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2;
  for (const dy of [-40, -16, 8, 32]) {
    const rw = Math.sqrt(Math.max(0, 1 - (dy / 66) ** 2)) * 70;
    ctx.beginPath();
    ctx.moveTo(-rw, -138 + dy);
    ctx.quadraticCurveTo(0, -138 + dy + 8, rw, -138 + dy);
    ctx.stroke();
  }

  // Central decorative emblem cutout inside the lantern face
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -138, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lower brass collar & swaying silhouette tassel drifting behind the ridge
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-30, -76, 60, 12);
  ctx.beginPath();
  ctx.moveTo(-12, -64);
  ctx.lineTo(-22, baseY);
  ctx.lineTo(22, baseY);
  ctx.lineTo(12, -64);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// 15. ANCIENT BATTLEGROUND — Colossal Guardian Blade & War Banners
// ---------------------------------------------------------------------------
function drawBattlegroundMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Flanking tall windswept war-banner standards planted behind the ridge
  const drawBanner = (x: number, h: number, dir: -1 | 1) => {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 3, -h, 6, h + baseY);
    ctx.beginPath();
    ctx.moveTo(x, -h + 12);
    ctx.quadraticCurveTo(x + dir * 48, -h + 26, x + dir * 82, -h + 10);
    ctx.quadraticCurveTo(x + dir * 64, -h + 52, x + dir * 88, -h + 84);
    ctx.quadraticCurveTo(x + dir * 36, -h + 72, x, -h + 106);
    ctx.closePath();
    ctx.fill();
  };
  drawBanner(-132, 242, -1);
  drawBanner(132, 256, 1);

  // Colossal weathered guardian greatsword tilted heroically into the sky
  ctx.save();
  ctx.rotate(-0.14);

  // Broad monumental blade plunging behind the opaque mountains (kept inside buffer bottom)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-36, baseY);
  ctx.lineTo(-26, -184);
  ctx.lineTo(26, -184);
  ctx.lineTo(36, baseY);
  ctx.closePath();
  ctx.fill();

  // Subtle recessed central fuller groove
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-5, -172, 10, 172 + baseY);

  // Wide sweeping winged crossguard
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-108, -196);
  ctx.quadraticCurveTo(-54, -172, 0, -178);
  ctx.quadraticCurveTo(54, -172, 108, -196);
  ctx.lineTo(96, -214);
  ctx.quadraticCurveTo(44, -198, 0, -206);
  ctx.quadraticCurveTo(-44, -198, -96, -214);
  ctx.closePath();
  ctx.fill();

  // Tall sculpted grip & radiant ring pommel soaring into sky mist
  ctx.fillRect(-13, -278, 26, 76);
  ctx.beginPath();
  ctx.arc(0, -296, 22, 0, Math.PI * 2);
  ctx.fill();
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -296, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();

  // Low weathered stone battlements flanking the base
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-208, -44, 118, 44 + baseY);
  ctx.fillRect(92, -38, 116, 38 + baseY);
}

// ---------------------------------------------------------------------------
// 16. WINDMILL MEADOWS — Grand Heritage Sky-Mill
// ---------------------------------------------------------------------------
function drawWindmillMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Soft distant vaulted barn/granary silhouette off the right shoulder
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(46, baseY);
  ctx.lineTo(46, -68);
  ctx.quadraticCurveTo(120, -124, 194, -68);
  ctx.lineTo(194, baseY);
  ctx.closePath();
  ctx.fill();

  // Towering tapered stone-and-timber mill tower
  const mx = -28;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(mx - 88, baseY);
  ctx.lineTo(mx - 42, -212);
  ctx.lineTo(mx + 42, -212);
  ctx.lineTo(mx + 88, baseY);
  ctx.closePath();
  ctx.fill();

  // Shaded right curvature for soft cylindrical volume
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(mx + 6, -212);
  ctx.lineTo(mx + 42, -212);
  ctx.lineTo(mx + 88, baseY);
  ctx.lineTo(mx + 14, baseY);
  ctx.closePath();
  ctx.fill();

  // Domed mill cap roof & upper wooden gallery rim
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(mx - 58, -112, 116, 10);
  ctx.beginPath();
  ctx.moveTo(mx - 46, -210);
  ctx.quadraticCurveTo(mx - 42, -264, mx, -268);
  ctx.quadraticCurveTo(mx + 42, -264, mx + 46, -210);
  ctx.closePath();
  ctx.fill();

  // Tall arched mill windows
  withCutout(ctx, () => {
    for (const wy of [-166, -138, -68]) {
      ctx.beginPath();
      ctx.arc(mx, wy, 9, Math.PI, 0);
      ctx.lineTo(mx + 9, wy + 18);
      ctx.lineTo(mx - 9, wy + 18);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Immense sweeping four-blade latticed sky-mill sails dominating the sky
  ctx.save();
  ctx.translate(mx, -212);
  ctx.rotate(0.58);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    // Primary spar (sized cleanly inside buffer top envelope)
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-3.5, 0, 7, 146);
    // Open timber lattice frame showing live sky cleanly between rungs
    ctx.strokeStyle = p.mainFill;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(4, 22, 28, 116);
    for (let r = 42; r <= 126; r += 20) {
      ctx.beginPath();
      ctx.moveTo(4, r);
      ctx.lineTo(32, r);
      ctx.stroke();
    }
  }
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 17. MOAI CLIFFS — Colossal Skyward Moai Monolith
// ---------------------------------------------------------------------------
function drawMoaiMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Smaller distant companion Moai profile standing silently along the right flank
  const drawProfile = (
    cx: number,
    scale: number,
    hasTopknot: boolean
  ) => {
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(scale, scale);

    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    // Broad grounded torso rising cleanly out of opaque sea-cliffs
    ctx.moveTo(-78, 0);
    ctx.lineTo(-68, -112);
    ctx.lineTo(-48, -138);
    // Back of tall monolithic skull
    ctx.lineTo(-54, -276);
    ctx.quadraticCurveTo(-36, -296, 8, -294);
    // Heavy iconic sculpted brow overhanging deep eye hollow
    ctx.lineTo(38, -278);
    ctx.lineTo(34, -246);
    ctx.lineTo(22, -238);
    // Long proud straight Moai nose
    ctx.lineTo(54, -184);
    ctx.lineTo(44, -172);
    ctx.lineTo(26, -172);
    // Carved serene lips & strong jutting stone chin
    ctx.lineTo(32, -158);
    ctx.lineTo(26, -148);
    ctx.lineTo(34, -134);
    ctx.lineTo(22, -118);
    ctx.lineTo(44, -92);
    ctx.lineTo(56, 0);
    ctx.closePath();
    ctx.fill();

    // Sculpted deep eye socket & cheek plane shadow
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(-18, -246);
    ctx.lineTo(32, -246);
    ctx.lineTo(18, -222);
    ctx.lineTo(-10, -226);
    ctx.closePath();
    ctx.fill();

    // Elongated carved Moai ear slab along side of face
    ctx.beginPath();
    ctx.moveTo(-34, -252);
    ctx.lineTo(-22, -252);
    ctx.lineTo(-24, -162);
    ctx.lineTo(-38, -168);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit ridge along brow and nose
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(8, -293);
    ctx.lineTo(37, -277);
    ctx.lineTo(23, -238);
    ctx.lineTo(53, -184);
    ctx.stroke();

    // Signature cylindrical red-stone topknot (pukao)
    if (hasTopknot) {
      ctx.fillStyle = p.mainFill;
      ctx.beginPath();
      ctx.ellipse(-6, -304, 48, 22, -0.05, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  // Ceremonial stepped stone ahu platform grounding all Moai statues across the horizon
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-204, -18, 408, baseY + 18);
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-182, -32, 364, 16);
  withCutout(ctx, () => {
    for (const gx of [-152, 152]) {
      ctx.beginPath();
      ctx.moveTo(gx - 12, baseY);
      ctx.lineTo(gx - 12, -2);
      ctx.arc(gx, -2, 12, Math.PI, Math.PI * 2);
      ctx.lineTo(gx + 12, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  drawProfile(-134, 0.62, false);
  drawProfile(136, 0.66, false);
  drawProfile(0, 1.02, true);
}

// ---------------------------------------------------------------------------
// 18. HIGHLAND KEEP — Colossal Stone Citadel & Twin Watchtowers
// ---------------------------------------------------------------------------
function drawCastleMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  const drawSpireTower = (x: number, w: number, wallH: number, roofH: number, flagDir: -1 | 1) => {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - w / 2, -wallH, w, wallH + baseY);
    // Shaded eastern turret curve
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(x + w * 0.14, -wallH, w * 0.36, wallH + baseY);
    // Corbelled parapet battlement band
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - w * 0.62, -wallH - 12, w * 1.24, 14);
    // Tall pointed slate turret cone
    ctx.beginPath();
    ctx.moveTo(x - w * 0.66, -wallH - 12);
    ctx.lineTo(x, -wallH - 12 - roofH);
    ctx.lineTo(x + w * 0.66, -wallH - 12);
    ctx.closePath();
    ctx.fill();
    // Fluttering swallowtail sky pennant
    const py = -wallH - 12 - roofH;
    ctx.fillRect(x - 1.5, py - 24, 3, 26);
    ctx.beginPath();
    ctx.moveTo(x, py - 24);
    ctx.lineTo(x + flagDir * 30, py - 18);
    ctx.lineTo(x + flagDir * 22, py - 12);
    ctx.lineTo(x + flagDir * 30, py - 6);
    ctx.lineTo(x, py - 4);
    ctx.closePath();
    ctx.fill();
  };

  // Curtain fortress wall linking outer ramparts
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-176, -138, 352, 138 + baseY);
  // Crenellations along upper rampart
  for (let cx = -168; cx <= 168; cx += 22) {
    ctx.fillRect(cx - 6, -152, 12, 16);
  }

  // Twin flanking watchtowers
  drawSpireTower(-154, 52, 186, 78, -1);
  drawSpireTower(154, 52, 186, 78, 1);

  // Towering central grand citadel keep
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-66, -214, 132, 214 + baseY);
  drawSpireTower(-46, 36, 224, 62, -1);
  drawSpireTower(46, 36, 224, 62, 1);
  drawSpireTower(0, 62, 232, 92, 1);

  // Narrow gothic arched lancet windows carved cleanly into keep facade
  withCutout(ctx, () => {
    for (const wx of [-102, -32, 0, 32, 102]) {
      ctx.beginPath();
      ctx.moveTo(wx - 6, -98);
      ctx.lineTo(wx - 6, -124);
      ctx.quadraticCurveTo(wx, -136, wx + 6, -124);
      ctx.lineTo(wx + 6, -98);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 19. PERSIAN OASIS — Grand Pishtaq Iwan, Dome & Windcatchers
// ---------------------------------------------------------------------------
function drawPersianMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Flanking tall slatted windcatcher towers (badgirs)
  const drawBadgir = (x: number, h: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 24, -h, 48, h + baseY);
    // Decorative cap cornice
    ctx.fillRect(x - 30, -h - 8, 60, 10);
    // Classic vertical wind-shaft louver vents
    withCutout(ctx, () => {
      for (let lx = -14; lx <= 14; lx += 9.5) {
        ctx.fillRect(x + lx - 2.2, -h + 12, 4.4, 58);
      }
    });
  };
  drawBadgir(-164, 212);
  drawBadgir(164, 212);

  // Sweeping symmetrical arched courtyard wing walls
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-146, -126, 292, 126 + baseY);

  // Soaring central bulbous Persian mosque dome behind the grand gateway
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-52, -192, 104, 70);
  ctx.beginPath();
  ctx.moveTo(-48, -190);
  ctx.bezierCurveTo(-72, -226, -54, -278, 0, -296);
  ctx.bezierCurveTo(54, -278, 72, -226, 48, -190);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-2, -322, 4, 28);

  // Highlight rim along left sweep of the turquoise-style dome
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-46, -192);
  ctx.bezierCurveTo(-68, -226, -50, -276, 0, -294);
  ctx.stroke();

  // Monumental rectangular Pishtaq gateway framing a soaring pointed iwan arch
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-68, -196, 136, 196 + baseY);
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-44, baseY);
    ctx.lineTo(-44, -122);
    ctx.quadraticCurveTo(-30, -168, 0, -180);
    ctx.quadraticCurveTo(30, -168, 44, -122);
    ctx.lineTo(44, baseY);
    ctx.closePath();
    ctx.fill();

    // Flanking double-story arcade niches
    for (const ax of [-106, 106]) {
      ctx.beginPath();
      ctx.moveTo(ax - 16, -68);
      ctx.lineTo(ax - 16, -104);
      ctx.quadraticCurveTo(ax, -118, ax + 16, -104);
      ctx.lineTo(ax + 16, -68);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 20. GREAT WALL — Colossal Mountain Watchtower & Serpent Ridge Wall
// ---------------------------------------------------------------------------
function drawGreatWallMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping serpentine fortified wall curtains plunging diagonally along both ridges
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-252, -16);
  ctx.quadraticCurveTo(-144, -126, -42, -138);
  ctx.lineTo(-42, baseY);
  ctx.lineTo(-252, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(42, -138);
  ctx.quadraticCurveTo(138, -96, 252, -166);
  ctx.lineTo(252, baseY);
  ctx.lineTo(42, baseY);
  ctx.closePath();
  ctx.fill();

  // Rhythmic crenellations marching along both curved wall parapets
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const lx = -236 + t * 184;
    const ly = -28 - Math.sin(t * Math.PI * 0.52) * 116;
    ctx.fillRect(lx - 6, ly - 12, 12, 14);

    const rx = 56 + t * 184;
    const ry = -138 + Math.sin(t * Math.PI * 0.45) * 42 - t * 66;
    ctx.fillRect(rx - 6, ry - 12, 12, 14);
  }

  // Towering multi-story central imperial watchtower commanding the pass
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-84, baseY);
  ctx.lineTo(-68, -196);
  ctx.lineTo(68, -196);
  ctx.lineTo(84, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(18, -196);
  ctx.lineTo(68, -196);
  ctx.lineTo(84, baseY);
  ctx.lineTo(24, baseY);
  ctx.closePath();
  ctx.fill();

  // Parapet crenellations crowning lower bastion deck
  ctx.fillStyle = p.mainFill;
  for (let cx = -64; cx <= 64; cx += 21) {
    ctx.fillRect(cx - 6, -210, 12, 16);
  }

  // Arched arrow-slit & sentry passage cutouts
  withCutout(ctx, () => {
    for (const wx of [-38, 0, 38]) {
      ctx.beginPath();
      ctx.moveTo(wx - 9, -124);
      ctx.lineTo(wx - 9, -158);
      ctx.quadraticCurveTo(wx, -172, wx + 9, -158);
      ctx.lineTo(wx + 9, -124);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Sweeping twin upturned watchtower timber roofs crowning the skyline
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-46, -248, 92, 42);
  for (const roof of [
    { y: -242, hw: 88, h: 24, lift: 10 },
    { y: -272, hw: 64, h: 24, lift: 8 },
  ]) {
    ctx.beginPath();
    ctx.moveTo(-roof.hw, roof.y - roof.lift);
    ctx.quadraticCurveTo(-roof.hw * 0.45, roof.y + 4, -roof.hw * 0.34, roof.y - roof.h);
    ctx.lineTo(roof.hw * 0.34, roof.y - roof.h);
    ctx.quadraticCurveTo(roof.hw * 0.45, roof.y + 4, roof.hw, roof.y - roof.lift);
    ctx.quadraticCurveTo(roof.hw * 0.56, roof.y + 8, 0, roof.y + 4);
    ctx.quadraticCurveTo(-roof.hw * 0.56, roof.y + 8, -roof.hw, roof.y - roof.lift);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// 21. OPEN SEAS — Colossal Leviathan Galleon & Sky-Sails
// ---------------------------------------------------------------------------
function drawOceanShipsMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping imperial treasure-ship hull rising majestically above the horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-188, -68); // soaring bow tip
  ctx.quadraticCurveTo(-132, -16, -68, 4);
  ctx.lineTo(132, 4);
  ctx.lineTo(168, -96); // high curved stern castle
  ctx.lineTo(148, -104);
  ctx.lineTo(144, -64);
  ctx.lineTo(106, -56);
  ctx.lineTo(-102, -46);
  ctx.lineTo(-162, -62);
  ctx.closePath();
  ctx.fill();

  // Submerged lower hull keel anchoring cleanly behind opaque ocean horizon
  ctx.fillRect(-108, 0, 242, baseY);

  // Extended curved bowsprit piercing into sky mist
  ctx.beginPath();
  ctx.moveTo(-172, -66);
  ctx.lineTo(-244, -124);
  ctx.lineTo(-238, -130);
  ctx.lineTo(-158, -74);
  ctx.closePath();
  ctx.fill();

  // Three soaring masts with billowing ribbed square sails
  const masts = [
    { x: -78, topY: -268, sails: [{ y: -158, w: 46, h: 66 }, { y: -232, w: 34, h: 52 }] },
    { x: 6, topY: -316, sails: [{ y: -178, w: 62, h: 86 }, { y: -268, w: 44, h: 64 }] },
    { x: 88, topY: -252, sails: [{ y: -148, w: 42, h: 58 }, { y: -214, w: 30, h: 46 }] },
  ];

  for (const m of masts) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(m.x - 3.5, m.topY, 7, -m.topY + 4);

    // Trailing fluttering masthead pennant
    ctx.beginPath();
    ctx.moveTo(m.x, m.topY);
    ctx.quadraticCurveTo(m.x + 28, m.topY - 8, m.x + 54, m.topY + 4);
    ctx.quadraticCurveTo(m.x + 26, m.topY + 12, m.x, m.topY + 12);
    ctx.closePath();
    ctx.fill();

    // Billowing sails curving heroically forward left
    for (const s of m.sails) {
      ctx.fillStyle = p.mainFill;
      ctx.beginPath();
      ctx.moveTo(m.x - s.w * 0.72, s.y);
      ctx.lineTo(m.x + s.w * 0.82, s.y);
      ctx.quadraticCurveTo(m.x + s.w * 0.56, s.y + s.h * 0.5, m.x + s.w * 0.86, s.y + s.h);
      ctx.lineTo(m.x - s.w * 0.78, s.y + s.h);
      ctx.quadraticCurveTo(m.x - s.w * 1.12, s.y + s.h * 0.5, m.x - s.w * 0.72, s.y);
      ctx.closePath();
      ctx.fill();

      // Subtle shaded back belly of the sail
      ctx.fillStyle = p.shadeFill;
      ctx.beginPath();
      ctx.moveTo(m.x + s.w * 0.14, s.y);
      ctx.lineTo(m.x + s.w * 0.82, s.y);
      ctx.quadraticCurveTo(m.x + s.w * 0.56, s.y + s.h * 0.5, m.x + s.w * 0.86, s.y + s.h);
      ctx.lineTo(m.x + s.w * 0.18, s.y + s.h);
      ctx.closePath();
      ctx.fill();

      // Horizontal sail yardarms & batten ribs
      ctx.strokeStyle = p.rimFill;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.x - s.w * 0.9, s.y + s.h * 0.5);
      ctx.lineTo(m.x + s.w * 0.65, s.y + s.h * 0.5);
      ctx.stroke();
    }
  }

  // Stern lantern window cutout
  withCutout(ctx, () => {
    ctx.fillRect(128, -82, 16, 20);
  });

  // Balancing harbor beacon lighthouse spire on the right flank
  const lx = 198;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(lx - 26, baseY);
  ctx.lineTo(lx - 15, -218);
  ctx.lineTo(lx + 15, -218);
  ctx.lineTo(lx + 26, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(lx + 2, -218);
  ctx.lineTo(lx + 15, -218);
  ctx.lineTo(lx + 26, baseY);
  ctx.lineTo(lx + 4, baseY);
  ctx.closePath();
  ctx.fill();
  // Lantern gallery cap & needle finial
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(lx - 20, -226, 40, 8);
  ctx.fillRect(lx - 13, -252, 26, 28);
  ctx.beginPath();
  ctx.moveTo(lx - 18, -252);
  ctx.lineTo(lx, -284);
  ctx.lineTo(lx + 18, -252);
  ctx.closePath();
  ctx.fill();
  withCutout(ctx, () => {
    ctx.fillRect(lx - 7, -246, 14, 16);
    ctx.beginPath();
    ctx.moveTo(lx - 10, baseY);
    ctx.lineTo(lx - 10, -2);
    ctx.arc(lx, -2, 10, Math.PI, Math.PI * 2);
    ctx.lineTo(lx + 10, baseY);
    ctx.closePath();
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// 22. GOLDEN FARMLANDS — Colossal Harvest Silo & Gambrel Sky-Barn
// ---------------------------------------------------------------------------
function drawFarmlandMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Towering domed cylindrical harvest grain silo rising half-sky high
  const sx = -102;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(sx - 44, -228, 88, 228 + baseY);
  ctx.beginPath();
  ctx.arc(sx, -228, 44, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical shade band & silo hoop rings
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(sx + 8, -228, 36, 228 + baseY);
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.8;
  for (let ry = -46; ry >= -214; ry -= 34) {
    ctx.beginPath();
    ctx.moveTo(sx - 44, ry);
    ctx.lineTo(sx + 44, ry);
    ctx.stroke();
  }
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(sx - 2, -296, 4, 28);

  // Monumental gambrel-roofed timber harvest barn flanking right
  const bx = 54;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(bx - 134, baseY);
  ctx.lineTo(bx - 134, -92);
  ctx.lineTo(bx - 148, -90);
  ctx.lineTo(bx - 92, -168);
  ctx.lineTo(bx, -214);
  ctx.lineTo(bx + 92, -168);
  ctx.lineTo(bx + 148, -90);
  ctx.lineTo(bx + 134, -92);
  ctx.lineTo(bx + 134, baseY);
  ctx.closePath();
  ctx.fill();

  // Soaring barn cupola lantern perched on the ridge
  ctx.fillRect(bx - 22, -238, 44, 30);
  ctx.beginPath();
  ctx.moveTo(bx - 30, -238);
  ctx.lineTo(bx, -268);
  ctx.lineTo(bx + 30, -238);
  ctx.closePath();
  ctx.fill();

  // Tall hayloft window & wide barn doorway carved cleanly to the sky
  withCutout(ctx, () => {
    ctx.fillRect(bx - 22, -164, 44, 38);
    ctx.fillRect(bx - 48, -82, 96, 82 + baseY * 0.25);
  });

  // Flanking crafted farmstead timber weather-vane & lantern pylons (zero natural plants)
  for (const sign of [-1, 1] as const) {
    const px = sign * 198;
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(px - 6, -214, 12, 214 + baseY);
    ctx.fillRect(px - 18, -214, 36, 8);
    ctx.fillRect(px - 12, -238, 24, 24);
    withCutout(ctx, () => {
      ctx.fillRect(px - 6, -232, 12, 12);
    });
    // Crossed compass weather-vane arms & finial
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(px - 15, -238);
    ctx.lineTo(px, -258);
    ctx.lineTo(px + 15, -238);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, -258);
    ctx.lineTo(px, -284);
    ctx.moveTo(px - 18, -274);
    ctx.lineTo(px + 18, -274);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// 23. HIMALAYAN MONASTERIES — Buttressed Dzong Sky-Fortress & Prayer Flags
// ---------------------------------------------------------------------------
function drawHimalayanMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Towering tapered masonry retaining walls & sky-bridge aqueduct base (zero natural cliff)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-222, baseY);
  ctx.lineTo(-206, -148);
  ctx.lineTo(206, -148);
  ctx.lineTo(222, baseY);
  ctx.closePath();
  ctx.fill();

  // Right-side receding masonry shadow bastion
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(46, -148);
  ctx.lineTo(206, -148);
  ctx.lineTo(222, baseY);
  ctx.lineTo(54, baseY);
  ctx.closePath();
  ctx.fill();

  // Monumental arched retaining buttress openings punched clean through to sky mist
  withCutout(ctx, () => {
    for (const ax of [-152, -88, 0, 88, 152]) {
      const hw = ax === 0 ? 22 : 18;
      const archTop = ax === 0 ? -104 : -92;
      ctx.beginPath();
      ctx.moveTo(ax - hw, baseY);
      ctx.lineTo(ax - hw, -46);
      ctx.quadraticCurveTo(ax, archTop, ax + hw, -46);
      ctx.lineTo(ax + hw, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Elevated deck coping rim separating substructure from monastery fortress
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-208, -150, 416, 4);

  // Towering slanted Himalayan fortress monastery walls stacked steeply upward
  const blocks = [
    { x: -138, w: 276, y: -148, h: 52 },
    { x: -108, w: 216, y: -196, h: 48 },
    { x: -64, w: 128, y: -242, h: 44 },
  ];
  for (const b of blocks) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y + 4);
    ctx.lineTo(b.x + 6, b.y - b.h);
    ctx.lineTo(b.x + b.w - 6, b.y - b.h);
    ctx.lineTo(b.x + b.w + 6, b.y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(b.x + b.w * 0.56, b.y - b.h);
    ctx.lineTo(b.x + b.w - 6, b.y - b.h);
    ctx.lineTo(b.x + b.w + 6, b.y + 4);
    ctx.lineTo(b.x + b.w * 0.58, b.y + 4);
    ctx.closePath();
    ctx.fill();

    // Rhythmic recessed Himalayan window openings
    withCutout(ctx, () => {
      const cols = Math.floor((b.w - 32) / 24);
      for (let i = 0; i < cols; i++) {
        const wx = b.x + 22 + i * 24;
        ctx.fillRect(wx, b.y - b.h * 0.62, 10, 12);
      }
    });

    // Subtle sunlit upper cornice rim
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(b.x + 6, b.y - b.h, b.w - 12, 3);
  }

  // Sweeping gilded sanctuary roof & towering stupa finial crowning the summit
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-78, -282);
  ctx.quadraticCurveTo(-24, -298, 0, -308);
  ctx.quadraticCurveTo(24, -298, 78, -282);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, -304);
  ctx.lineTo(0, -340);
  ctx.lineTo(16, -304);
  ctx.closePath();
  ctx.fill();

  // Flanking sacred stupas perched atop the elevated retaining deck
  for (const sx of [-166, 166]) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(sx - 20, -162, 40, 14);
    ctx.beginPath();
    ctx.arc(sx, -160, 18, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(sx - 2, -202, 4, 28);
  }

  // Sweeping sky prayer-flag festoons linking outer stupas to summit eaves
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-166, -198);
  ctx.quadraticCurveTo(-88, -226, -56, -282);
  ctx.moveTo(166, -198);
  ctx.quadraticCurveTo(88, -226, 56, -282);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 24. BOSPHORUS DOMES — Cascading Imperial Mosque & Four Sky Minarets
// ---------------------------------------------------------------------------
function drawBosphorusMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Four soaring slender pencil minarets framing the misty skyline
  const drawMinaret = (x: number, h: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 6.5, -h, 13, h + baseY);
    for (const frac of [0.46, 0.72]) {
      ctx.fillRect(x - 10, -h * frac - 3, 20, 6);
    }
    // Iconic sharply pointed Ottoman conical needle spire
    ctx.beginPath();
    ctx.moveTo(x - 7, -h);
    ctx.lineTo(x, -h - 62);
    ctx.lineTo(x + 7, -h);
    ctx.closePath();
    ctx.fill();
  };
  drawMinaret(-198, 232);
  drawMinaret(-142, 268);
  drawMinaret(142, 268);
  drawMinaret(198, 232);

  // Broad stepped sanctuary masonry piers
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-132, -112, 264, 112 + baseY);
  ctx.fillRect(-98, -162, 196, 56);

  // Cascading side semi-domes stepping up toward the grand central dome
  for (const sign of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(sign * 66, -158, 56, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sign * 96, -114, 38, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Colossal flattened central imperial dome
  ctx.beginPath();
  ctx.moveTo(-88, -160);
  ctx.bezierCurveTo(-92, -238, -46, -278, 0, -280);
  ctx.bezierCurveTo(46, -278, 92, -238, 88, -160);
  ctx.closePath();
  ctx.fill();

  // Soft sunlit rim curving across the great western dome lip
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-86, -164);
  ctx.bezierCurveTo(-90, -236, -44, -276, 0, -278);
  ctx.stroke();

  // Delicate crescent finial needle
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-1.8, -314, 3.6, 36);

  // Rhythmic arched clerestory windows encircling the dome drum & lower facade
  withCutout(ctx, () => {
    for (let wx = -64; wx <= 64; wx += 18) {
      ctx.fillRect(wx - 4, -182, 8, 16);
    }
    for (let wx = -96; wx <= 96; wx += 24) {
      ctx.beginPath();
      ctx.arc(wx, -66, 8, Math.PI, 0);
      ctx.lineTo(wx + 8, -34);
      ctx.lineTo(wx - 8, -34);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 25. VENETIAN LAGOON — Soaring Campanile & Clustered Basilica Domes
// ---------------------------------------------------------------------------
function drawVenetianMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Balancing arched Doge's quay arcade wing left of the Campanile
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-198, -84, 78, 84 + baseY);
  withCutout(ctx, () => {
    for (const ax of [-178, -148]) {
      ctx.beginPath();
      ctx.moveTo(ax - 9, -28);
      ctx.lineTo(ax - 9, -58);
      ctx.quadraticCurveTo(ax, -74, ax + 9, -58);
      ctx.lineTo(ax + 9, -28);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Iconic soaring square Campanile belltower commanding the left-center sky
  const tx = -112;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(tx - 26, -222, 52, 222 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(tx + 8, -222, 18, 222 + baseY);

  // Arched open belfry loggia gallery
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(tx - 30, -258, 60, 38);
  withCutout(ctx, () => {
    for (const lx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(tx + lx, -242, 4.5, Math.PI, 0);
      ctx.lineTo(tx + lx + 4.5, -226);
      ctx.lineTo(tx + lx - 4.5, -226);
      ctx.closePath();
      ctx.fill();
    }
  });
  // Steep pyramidal spire crowning the Campanile
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(tx - 32, -266, 64, 10);
  ctx.beginPath();
  ctx.moveTo(tx - 28, -266);
  ctx.lineTo(tx, -340);
  ctx.lineTo(tx + 28, -266);
  ctx.closePath();
  ctx.fill();

  // Grand Byzantine basilica arcade & five clustered scalloped domes on right
  const bx = 64;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(bx - 126, -112, 252, 112 + baseY);

  const domes = [
    { x: bx - 84, y: -112, r: 30, h: 42 },
    { x: bx + 84, y: -112, r: 30, h: 42 },
    { x: bx - 42, y: -112, r: 38, h: 56 },
    { x: bx + 42, y: -112, r: 38, h: 56 },
    { x: bx, y: -116, r: 46, h: 74 },
  ];
  for (const d of domes) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(d.x - d.r * 0.9, d.y + 4);
    ctx.bezierCurveTo(d.x - d.r * 1.15, d.y - d.h * 0.45, d.x - d.r * 0.85, d.y - d.h * 0.86, d.x, d.y - d.h);
    ctx.bezierCurveTo(d.x + d.r * 0.85, d.y - d.h * 0.86, d.x + d.r * 1.15, d.y - d.h * 0.45, d.x + d.r * 0.9, d.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(d.x - 1.5, d.y - d.h - 22, 3, 24);
  }

  // Graceful Venetian lagoon palace arches carved cleanly to the sky
  withCutout(ctx, () => {
    for (let ax = -102; ax <= 102; ax += 34) {
      ctx.beginPath();
      ctx.moveTo(bx + ax - 11, -34);
      ctx.lineTo(bx + ax - 11, -74);
      ctx.quadraticCurveTo(bx + ax, -94, bx + ax + 11, -74);
      ctx.lineTo(bx + ax + 11, -34);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 26. MOROCCAN KASBAH — Colossal Citadel Ksar & Tapered Minaret
// ---------------------------------------------------------------------------
function drawMoroccanMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  const drawTower = (x: number, w: number, h: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, baseY);
    ctx.lineTo(x - w * 0.42, -h);
    ctx.lineTo(x + w * 0.42, -h);
    ctx.lineTo(x + w * 0.56, baseY);
    ctx.closePath();
    ctx.fill();

    // Right sunlit shadow facet
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, -h);
    ctx.lineTo(x + w * 0.42, -h);
    ctx.lineTo(x + w * 0.56, baseY);
    ctx.lineTo(x + w * 0.16, baseY);
    ctx.closePath();
    ctx.fill();

    // Stepped Moroccan clay merlon battlements crowning each tower
    ctx.fillStyle = p.mainFill;
    const count = 4;
    for (let i = 0; i < count; i++) {
      const mx = x - w * 0.36 + (i * (w * 0.72)) / (count - 1);
      ctx.beginPath();
      ctx.moveTo(mx - 6, -h + 2);
      ctx.lineTo(mx - 6, -h - 8);
      ctx.lineTo(mx, -h - 14);
      ctx.lineTo(mx + 6, -h - 8);
      ctx.lineTo(mx + 6, -h + 2);
      ctx.closePath();
      ctx.fill();
    }
  };

  // Stacked desert citadel walls & stepped mud-brick terraces
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-196, -124, 392, 124 + baseY);
  ctx.fillRect(-118, -172, 236, 52);

  // Cluster of bold geometric Kasbah corner towers
  drawTower(-168, 62, 206);
  drawTower(-84, 54, 248);
  drawTower(92, 58, 224);
  drawTower(172, 60, 198);

  // Soaring square Maghrebi minaret with crowning triple-orb finial
  const mx = 0;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(mx - 28, -286, 56, 286 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(mx + 6, -286, 22, 286 + baseY);
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(mx - 16, -314, 32, 30);
  ctx.beginPath();
  ctx.arc(mx, -326, 8, 0, Math.PI * 2);
  ctx.arc(mx, -338, 5, 0, Math.PI * 2);
  ctx.fill();

  // Iconic keyhole horseshoe archway portal & recessed geometric window slits
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-26, baseY);
    ctx.lineTo(-26, -66);
    ctx.arc(0, -76, 30, Math.PI * 0.78, Math.PI * 2.22);
    ctx.lineTo(26, baseY);
    ctx.closePath();
    ctx.fill();

    for (const wx of [-168, -84, 0, 92, 172]) {
      ctx.fillRect(wx - 4, -158, 8, 18);
    }
  });
}

// ---------------------------------------------------------------------------
// 27. POLYNESIAN ATOLL VILLAGE — Giant Wayfinder Sail & Carved Tiki Pillars
// ---------------------------------------------------------------------------
function drawPolynesianMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping colossal crescent crab-claw woven wayfinder sail dominating sky
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-56, -26);
  ctx.quadraticCurveTo(-134, -156, -98, -320);
  ctx.quadraticCurveTo(-16, -266, 34, -220);
  ctx.quadraticCurveTo(96, -278, 142, -304);
  ctx.quadraticCurveTo(88, -142, 4, -36);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical woven-mat light striations across the great sail
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.8;
  for (let i = -3; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-24 + i * 16, -54);
    ctx.quadraticCurveTo(-12 + i * 24, -176, 20 + i * 28, -244);
    ctx.stroke();
  }

  // Grand double-hulled voyaging canoe silhouette grounded behind horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-162, -48);
  ctx.quadraticCurveTo(-96, 8, 18, 6);
  ctx.lineTo(148, -24);
  ctx.lineTo(176, -68);
  ctx.lineTo(148, -56);
  ctx.lineTo(116, -16);
  ctx.lineTo(-102, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-108, -12, 240, baseY + 14);

  // Carved monumental tiki mooring pillars & tall festival banner masts (zero palms)
  const drawTikiPillar = (x: number, dir: -1 | 1) => {
    // Timber totem body
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 18, -168, 36, 168 + baseY);

    // Shaded outer flank
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(dir === 1 ? x + 2 : x - 18, -168, 16, 168 + baseY);

    // Carved stepped ceremonial crown & brow ledges
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 24, -178, 48, 14);
    ctx.fillRect(x - 22, -138, 44, 9);
    ctx.fillRect(x - 20, -98, 40, 8);

    // Stylized geometric carved tiki mask cutouts
    withCutout(ctx, () => {
      ctx.fillRect(x - 12, -156, 8, 8);
      ctx.fillRect(x + 4, -156, 8, 8);
      ctx.fillRect(x - 10, -124, 20, 7);
    });

    // Tall festival banner mast rising above the tiki pillar with streaming pennants
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(x - 3, -258, 6, 84);
    ctx.beginPath();
    ctx.moveTo(x + dir * 3, -254);
    ctx.quadraticCurveTo(x + dir * 34, -242, x + dir * 56, -248);
    ctx.lineTo(x + dir * 42, -226);
    ctx.quadraticCurveTo(x + dir * 24, -220, x + dir * 3, -214);
    ctx.closePath();
    ctx.fill();

    // Sunlit crown rim
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(x - 24, -178, 48, 3.5);
  };

  drawTikiPillar(-178, -1);
  drawTikiPillar(178, 1);
}

// ---------------------------------------------------------------------------
// 28. MEKONG STILT VILLAGE — Towering Spirit Pavilion & Sweeping Lift-Nets
// ---------------------------------------------------------------------------
function drawMekongMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping graceful traditional bamboo river lift-net crane on left
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-162, baseY);
  ctx.quadraticCurveTo(-172, -168, -28, -296);
  ctx.stroke();

  // Delicate open rope lift-net mesh curving below the boom (live sky shows through)
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-188, -118);
  ctx.quadraticCurveTo(-110, -214, -28, -294);
  ctx.quadraticCurveTo(-52, -168, -42, -96);
  ctx.quadraticCurveTo(-118, -116, -188, -118);
  ctx.stroke();

  ctx.lineWidth = 1.3;
  for (const t of [0.25, 0.5, 0.75]) {
    const px = -188 + (-42 - -188) * t;
    const py = -118 + (-96 - -118) * t;
    ctx.beginPath();
    ctx.moveTo(-28, -294);
    ctx.quadraticCurveTo((px - 28) * 0.52, (py - 294) * 0.56, px, py);
    ctx.stroke();
  }

  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-28, -294);
  ctx.lineTo(-188, -118);
  ctx.moveTo(-28, -294);
  ctx.lineTo(-42, -96);
  ctx.stroke();

  // Majestic high-stilt multi-gabled river house dominating center-right
  const hx = 68;
  ctx.fillStyle = p.mainFill;
  for (let sx = -102; sx <= 102; sx += 34) {
    ctx.fillRect(hx + sx - 4, -84, 8, 84 + baseY);
  }
  ctx.fillRect(hx - 118, -148, 236, 68);

  // Stacked sweeping curved river-house gable roofs
  const roofs = [
    { y: -146, hw: 146, h: 48, lift: 18 },
    { y: -196, hw: 108, h: 46, lift: 16 },
    { y: -242, hw: 68, h: 44, lift: 14 },
  ];
  for (const r of roofs) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(hx - r.hw, r.y - r.lift);
    ctx.quadraticCurveTo(hx - r.hw * 0.42, r.y + 8, hx, r.y - r.h);
    ctx.quadraticCurveTo(hx + r.hw * 0.42, r.y + 8, hx + r.hw, r.y - r.lift);
    ctx.quadraticCurveTo(hx + r.hw * 0.56, r.y + 10, hx, r.y + 6);
    ctx.quadraticCurveTo(hx - r.hw * 0.56, r.y + 10, hx - r.hw, r.y - r.lift);
    ctx.closePath();
    ctx.fill();
  }

  // Open balcony gallery sky cutouts
  withCutout(ctx, () => {
    for (const ox of [-68, -24, 24, 68]) {
      ctx.fillRect(hx + ox - 12, -132, 24, 34);
    }
  });
}

// ---------------------------------------------------------------------------
// 29. SWISS ALPS — Alpine Clock-Tower Citadel, Cable Station & Stone Viaduct
// ---------------------------------------------------------------------------
function drawSwissAlpsMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Grand terraced masonry keep & iron cable-car summit station (zero mountain peak)
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-198, -118, 196, 118 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(-92, -118, 90, 118 + baseY);

  // Steep-pitched Alpine gable chalet wing on the left terrace
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-212, -118);
  ctx.lineTo(-144, -184);
  ctx.lineTo(-76, -118);
  ctx.closePath();
  ctx.fill();

  // Soaring central Gothic clock-tower spire rising half-sky high
  const tx = -42;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(tx - 40, -236, 80, 236 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(tx + 8, -236, 32, 236 + baseY);

  // Flanking corner turret pinnacles
  for (const sx of [-42, 42]) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(tx + sx - 10, -252, 20, 32);
    ctx.beginPath();
    ctx.moveTo(tx + sx - 13, -252);
    ctx.lineTo(tx + sx, -288);
    ctx.lineTo(tx + sx + 13, -252);
    ctx.closePath();
    ctx.fill();
  }

  // Towering central faceted clock-tower needle spire
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(tx - 44, -236);
  ctx.lineTo(tx, -342);
  ctx.lineTo(tx + 44, -236);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(tx, -342);
  ctx.lineTo(tx + 44, -236);
  ctx.lineTo(tx + 6, -236);
  ctx.closePath();
  ctx.fill();

  // Iconic open circular clock dial with radial hands carved cleanly through
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(tx, -196, 22, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(tx, -196);
  ctx.lineTo(tx, -212);
  ctx.moveTo(tx, -196);
  ctx.lineTo(tx + 12, -190);
  ctx.stroke();

  // Sunlit edge highlight along spire left face
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx - 42, -236);
  ctx.lineTo(tx, -340);
  ctx.stroke();

  // Slender cable-car suspension lines spanning from summit tower to viaduct pylon
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tx + 36, -220);
  ctx.quadraticCurveTo(106, -158, 194, -138);
  ctx.moveTo(tx + 36, -208);
  ctx.quadraticCurveTo(106, -146, 194, -126);
  ctx.stroke();
  // Gondola cabin silhouette suspended smoothly along cable
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(102, -162, 18, 14);
  ctx.fillRect(110, -172, 2, 12);

  // Far-right iron cable-car pylon mast
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(188, -144, 12, 76);

  // Soaring curved Alpine stone railway viaduct arching grandly across lower right
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-98, -62);
  ctx.quadraticCurveTo(64, -92, 232, -74);
  ctx.lineTo(232, baseY);
  ctx.lineTo(-98, baseY);
  ctx.closePath();
  ctx.fill();

  // Tall graceful Landwasser-style viaduct arches truly cut open to real sky mist
  withCutout(ctx, () => {
    for (let ax = -68; ax <= 196; ax += 44) {
      ctx.beginPath();
      ctx.moveTo(ax - 15, baseY);
      ctx.lineTo(ax - 15, -34);
      ctx.quadraticCurveTo(ax, -66, ax + 15, -34);
      ctx.lineTo(ax + 15, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 30. SAHARA CARAVAN — Colossal Mudbrick Gate, Watchtowers & Guardian Statues
// ---------------------------------------------------------------------------
function drawSaharaCaravanMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Flanking crenellated mudbrick curtain walls anchoring cleanly behind mountains (zero dunes)
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-236, -86, 472, 86 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(72, -86, 164, 86 + baseY);

  // Stepped triangular mudbrick merlons along the curtain parapet
  ctx.fillStyle = p.mainFill;
  for (let mx = -224; mx <= 214; mx += 22) {
    if (Math.abs(mx) < 126) continue;
    ctx.beginPath();
    ctx.moveTo(mx - 8, -86);
    ctx.lineTo(mx, -104);
    ctx.lineTo(mx + 8, -86);
    ctx.closePath();
    ctx.fill();
  }

  // Twin battered desert watchtowers framing the grand central horseshoe gate
  for (const sign of [-1, 1] as const) {
    const tx = sign * 118;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(tx - 44, baseY);
    ctx.lineTo(tx - 32, -264);
    ctx.lineTo(tx + 32, -264);
    ctx.lineTo(tx + 44, baseY);
    ctx.closePath();
    ctx.fill();

    // Right-side receding shadow facet
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(tx + 6, -264);
    ctx.lineTo(tx + 32, -264);
    ctx.lineTo(tx + 44, baseY);
    ctx.lineTo(tx + 10, baseY);
    ctx.closePath();
    ctx.fill();

    // Crenellated corner horn finials atop each tower
    ctx.fillStyle = p.mainFill;
    for (const fx of [-28, 0, 28]) {
      ctx.beginPath();
      ctx.moveTo(tx + fx - 8, -264);
      ctx.lineTo(tx + fx, -292);
      ctx.lineTo(tx + fx + 8, -264);
      ctx.closePath();
      ctx.fill();
    }

    // Slit watchtower embrasures punched cleanly through
    withCutout(ctx, () => {
      for (const wy of [-220, -168]) {
        ctx.fillRect(tx - 4, wy, 8, 22);
      }
    });

    ctx.fillStyle = p.rimFill;
    ctx.fillRect(tx - 34, -264, 68, 4);
  }

  // Grand central mudbrick fortress gate block spanning between the twin towers
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-92, -242, 184, 242 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(26, -242, 66, 242 + baseY);

  // Decorative scalloped crown parapet & central beacon domelet
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-36, -242);
  ctx.quadraticCurveTo(0, -304, 36, -242);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-2, -318, 4, 28);
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-94, -242, 188, 4);

  // Iconic grand horseshoe arch portal truly cut open to real sky mist
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-48, baseY);
    ctx.lineTo(-48, -118);
    ctx.quadraticCurveTo(-68, -172, 0, -196);
    ctx.quadraticCurveTo(68, -172, 48, -118);
    ctx.lineTo(48, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Two stylized silk-canopy carved stone guardian statues flanking outer gate walls
  for (const sx of [-196, 196]) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(sx - 18, -112, 36, 28);
    // Slender canopy posts & domed pavilion parasol
    ctx.fillRect(sx - 16, -162, 4, 52);
    ctx.fillRect(sx + 12, -162, 4, 52);
    ctx.beginPath();
    ctx.moveTo(sx - 24, -160);
    ctx.quadraticCurveTo(sx, -184, sx + 24, -160);
    ctx.closePath();
    ctx.fill();
    // Carved seated guardian statue silhouette under canopy
    ctx.beginPath();
    ctx.moveTo(sx - 9, -112);
    ctx.lineTo(sx - 6, -142);
    ctx.arc(sx, -148, 6, Math.PI, 0);
    ctx.lineTo(sx + 6, -142);
    ctx.lineTo(sx + 9, -112);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// 31. SCOTTISH HIGHLANDS — Megalithic Standing Stones & Glen Viaduct
// ---------------------------------------------------------------------------
function drawScottishHighlandsMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping multi-arch Highland stone viaduct curving quietly across lower ridge
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-244, -92);
  ctx.quadraticCurveTo(0, -118, 244, -84);
  ctx.lineTo(244, baseY);
  ctx.lineTo(-244, baseY);
  ctx.closePath();
  ctx.fill();

  withCutout(ctx, () => {
    for (let ax = -204; ax <= 204; ax += 48) {
      ctx.beginPath();
      ctx.moveTo(ax - 16, baseY);
      ctx.lineTo(ax - 16, -54);
      ctx.quadraticCurveTo(ax, -86, ax + 16, -54);
      ctx.lineTo(ax + 16, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Towering ancient Callanish-style megalithic standing-stone circle (trimmed cleanly inside horizon envelope)
  const stones = [
    { x: -136, w: 34, h: 178, lean: -0.07 },
    { x: -72, w: 38, h: 224, lean: 0.04 },
    { x: -8, w: 46, h: 264, lean: -0.02 },
    { x: 64, w: 36, h: 212, lean: 0.06 },
    { x: 138, w: 32, h: 168, lean: -0.05 },
  ];
  for (const s of stones) {
    ctx.save();
    ctx.translate(s.x, -86);
    ctx.rotate(s.lean);
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-s.w * 0.56, 20);
    ctx.lineTo(-s.w * 0.44, -s.h * 0.72);
    ctx.lineTo(-s.w * 0.14, -s.h);
    ctx.lineTo(s.w * 0.24, -s.h * 0.92);
    ctx.lineTo(s.w * 0.48, -s.h * 0.58);
    ctx.lineTo(s.w * 0.56, 20);
    ctx.closePath();
    ctx.fill();

    // Vertical chiseled slate shadow facet
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(s.w * 0.08, -s.h * 0.95);
    ctx.lineTo(s.w * 0.24, -s.h * 0.92);
    ctx.lineTo(s.w * 0.48, -s.h * 0.58);
    ctx.lineTo(s.w * 0.56, 20);
    ctx.lineTo(s.w * 0.12, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Massive horizontal stone lintel spanning the two central monoliths
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-98, -264, 118, 26);
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-96, -263);
  ctx.lineTo(18, -263);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 32. OPEN OCEAN — Colossal Trident Sea-Gate & Beacon Lighthouse Spire
// ---------------------------------------------------------------------------
function drawOceanWhaleMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Low fortified seawall mole connecting the mythic gate and beacon tower
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-224, -46, 448, 46 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(42, -46, 182, 46 + baseY);
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-224, -46, 448, 3.5);

  // Colossal mythic bronze Trident Sea-Gate arching left-center
  const gx = -56;
  ctx.fillStyle = p.mainFill;
  // Massive battered gateway piers
  ctx.beginPath();
  ctx.moveTo(gx - 122, baseY);
  ctx.lineTo(gx - 102, -214);
  ctx.lineTo(gx + 102, -214);
  ctx.lineTo(gx + 122, baseY);
  ctx.closePath();
  ctx.fill();

  // Horizontal sculpted crossbar lintel
  ctx.fillRect(gx - 128, -226, 256, 26);

  // Three soaring bronze trident spires crowning the sea-gate
  const prongs = [
    { ox: -84, h: 98, tipLean: -18 },
    { ox: 0, h: 128, tipLean: 0 },
    { ox: 84, h: 98, tipLean: 18 },
  ];
  for (const pr of prongs) {
    ctx.beginPath();
    ctx.moveTo(gx + pr.ox - 12, -222);
    ctx.quadraticCurveTo(gx + pr.ox + pr.tipLean * 0.5, -222 - pr.h * 0.65, gx + pr.ox + pr.tipLean, -222 - pr.h);
    ctx.lineTo(gx + pr.ox + pr.tipLean * 0.35 + 14, -222 - pr.h * 0.72);
    ctx.lineTo(gx + pr.ox + 12, -222);
    ctx.closePath();
    ctx.fill();
  }

  // Open towering vaulted sea-gate archway showing real horizon sky through
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(gx - 64, baseY);
    ctx.lineTo(gx - 64, -124);
    ctx.quadraticCurveTo(gx, -212, gx + 64, -124);
    ctx.lineTo(gx + 64, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Sunlit rim tracing left outer arch & prong edge
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gx - 120, -46);
  ctx.lineTo(gx - 102, -214);
  ctx.moveTo(gx - 10, -224);
  ctx.lineTo(gx, -348);
  ctx.stroke();

  // Tall historic stone coastal beacon lighthouse standing cleanly right
  const lx = 154;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(lx - 34, baseY);
  ctx.lineTo(lx - 18, -242);
  ctx.lineTo(lx + 18, -242);
  ctx.lineTo(lx + 34, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(lx + 4, -242);
  ctx.lineTo(lx + 18, -242);
  ctx.lineTo(lx + 34, baseY);
  ctx.lineTo(lx + 8, baseY);
  ctx.closePath();
  ctx.fill();

  // Gallery balcony, lantern glass room & copper dome cap
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(lx - 26, -248, 52, 8);
  ctx.fillRect(lx - 16, -280, 32, 34);
  ctx.beginPath();
  ctx.arc(lx, -280, 18, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(lx - 2, -314, 4, 18);

  // Open glowing beacon chamber cutout
  withCutout(ctx, () => {
    ctx.fillRect(lx - 9, -274, 18, 22);
  });

  // Subtle lighthouse horizontal masonry band rims
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(lx - 28, -112, 56, 3);
  ctx.fillRect(lx - 23, -176, 46, 3);
}

// ---------------------------------------------------------------------------
// 33. GOLDEN DESERT — Celestial Sun-Dial Astrolabe & Mirage Obelisk
// ---------------------------------------------------------------------------
function drawGoldenDesertMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped geometric sandstone observatory terrace grounding the monument
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-198, -32, 396, 32 + baseY);
  ctx.fillRect(-146, -64, 292, 34);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(46, -64, 100, 34);
  ctx.fillRect(68, -32, 130, 32 + baseY);
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-198, -32, 396, 3.5);
  ctx.fillRect(-146, -64, 292, 3.5);

  // Towering interlocking mythic celestial brass astrolabe rings
  const ax = 0;
  const ay = -194;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(ax, ay, 136, 0, Math.PI * 2);
  ctx.fill();

  // Open celestial sky ring cutouts inside the astrolabe wheel
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(ax, ay, 114, 0, Math.PI * 2);
    ctx.fill();
  });

  // Secondary tilted brass ecliptic ring crossing the open dial
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-0.46);
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, 128, 52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 128, 52, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner concentric sun-compass halo ring
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(ax, ay, 68, 0, Math.PI * 2);
  ctx.stroke();

  // Slender stepped sun-needle obelisk gnomon piercing the astrolabe heart
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-22, -62);
  ctx.lineTo(-12, -312);
  ctx.lineTo(0, -342);
  ctx.lineTo(12, -312);
  ctx.lineTo(22, -62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(0, -342);
  ctx.lineTo(12, -312);
  ctx.lineTo(22, -62);
  ctx.lineTo(3, -62);
  ctx.closePath();
  ctx.fill();

  // Flanking historic desert sundial pylons anchoring the terrace edges
  for (const sign of [-1, 1] as const) {
    const px = sign * 168;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(px - 18, -32);
    ctx.lineTo(px - 10, -142);
    ctx.lineTo(px + 10, -142);
    ctx.lineTo(px + 18, -32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.rimFill;
    ctx.beginPath();
    ctx.arc(px, -152, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit rim highlight crowning the astrolabe arc
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(ax, ay, 136, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 34. AFRICAN SAVANNA — Great Carved Stone Citadel & Solar Drum Monolith
// ---------------------------------------------------------------------------
function drawSavannaMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Grand sweeping Great Zimbabwe-inspired curved dry-stone enclosure wall
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-228, baseY);
  ctx.lineTo(-224, -124);
  ctx.quadraticCurveTo(-84, -146, 56, -138);
  ctx.lineTo(224, -112);
  ctx.lineTo(228, baseY);
  ctx.closePath();
  ctx.fill();

  // Shaded curving eastern enclosure flank
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(56, -138);
  ctx.lineTo(224, -112);
  ctx.lineTo(228, baseY);
  ctx.lineTo(68, baseY);
  ctx.closePath();
  ctx.fill();

  // Iconic geometric chevron masonry frieze carved across the upper enclosure wall
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let cx = -212; cx <= 198; cx += 28) {
    ctx.moveTo(cx, -112);
    ctx.lineTo(cx + 14, -126);
    ctx.lineTo(cx + 28, -112);
  }
  ctx.stroke();

  // Towering Great Conical Stone Tower anchoring the left citadel court
  const tx = -94;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(tx - 62, -122);
  ctx.quadraticCurveTo(tx - 44, -238, tx - 26, -296);
  ctx.lineTo(tx + 26, -296);
  ctx.quadraticCurveTo(tx + 44, -238, tx + 62, -122);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(tx + 4, -296);
  ctx.lineTo(tx + 26, -296);
  ctx.quadraticCurveTo(tx + 44, -238, tx + 62, -122);
  ctx.lineTo(tx + 12, -122);
  ctx.closePath();
  ctx.fill();

  // Sculpted stepped solar crown ring atop the conical tower
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(tx - 32, -308, 64, 14);
  ctx.fillRect(tx - 4, -338, 8, 32);
  ctx.fillStyle = p.rimFill;
  ctx.beginPath();
  ctx.arc(tx, -340, 8, 0, Math.PI * 2);
  ctx.fill();

  // Flanking carved mythic Solar Drum Monolith rising right of center
  const dx = 92;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(dx - 52, -118);
  ctx.quadraticCurveTo(dx - 64, -184, dx - 38, -242);
  ctx.lineTo(dx + 38, -242);
  ctx.quadraticCurveTo(dx + 64, -184, dx + 52, -118);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(dx + 10, -242);
  ctx.lineTo(dx + 38, -242);
  ctx.quadraticCurveTo(dx + 64, -184, dx + 52, -118);
  ctx.lineTo(dx + 14, -118);
  ctx.closePath();
  ctx.fill();

  // Open ceremonial keyhole gateway arch punched through the enclosure base
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-24, baseY);
    ctx.lineTo(-24, -64);
    ctx.quadraticCurveTo(-36, -98, 0, -108);
    ctx.quadraticCurveTo(36, -98, 24, -64);
    ctx.lineTo(24, baseY);
    ctx.closePath();
    ctx.fill();

    // Solar medallion aperture inside the drum monolith
    ctx.beginPath();
    ctx.arc(dx, -184, 18, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sunlit rim detailing the drum crown & outer wall coping
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(dx - 38, -242);
  ctx.lineTo(dx + 38, -242);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 35. ARCTIC ICEFIELDS — Boreal Ice-Palace & Celestial Glass Observatory
// ---------------------------------------------------------------------------
function drawArcticIcebergMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Grand symmetrical frost-marble palace plinth & colonnade gallery
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-208, -116, 416, 116 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(62, -116, 146, 116 + baseY);

  // Open Gothic-arched crystal colonnade across the palace base
  withCutout(ctx, () => {
    for (let ax = -168; ax <= 168; ax += 42) {
      ctx.beginPath();
      ctx.moveTo(ax - 11, -18);
      ctx.lineTo(ax - 11, -74);
      ctx.quadraticCurveTo(ax, -98, ax + 11, -74);
      ctx.lineTo(ax + 11, -18);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Towering flanking faceted frost-palace turret spires
  const drawFrostSpire = (cx: number, hw: number, towerH: number, spireH: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(cx - hw, -towerH, hw * 2, towerH - 112);
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(cx + hw * 0.16, -towerH, hw * 0.84, towerH - 112);

    // Sharp faceted needle roof spire
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(cx - hw - 6, -towerH);
    ctx.lineTo(cx, -towerH - spireH);
    ctx.lineTo(cx + hw + 6, -towerH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(cx, -towerH - spireH);
    ctx.lineTo(cx + hw + 6, -towerH);
    ctx.lineTo(cx + 2, -towerH);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - hw - 5, -towerH);
    ctx.lineTo(cx, -towerH - spireH);
    ctx.stroke();
  };

  drawFrostSpire(-164, 24, 178, 86);
  drawFrostSpire(164, 24, 178, 86);
  drawFrostSpire(-92, 28, 212, 108);
  drawFrostSpire(92, 28, 212, 108);

  // Central grand ribbed celestial glass observatory dome crowning the Ice-Palace
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-62, -206, 124, 94);
  ctx.beginPath();
  ctx.arc(0, -206, 62, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Tall sovereign central star-spire needle above the observatory dome
  ctx.beginPath();
  ctx.moveTo(-14, -264);
  ctx.lineTo(0, -342);
  ctx.lineTo(14, -264);
  ctx.closePath();
  ctx.fill();

  // Delicate curved observatory meridian ribs & open rose window cutout
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2;
  for (const rx of [-32, 0, 32]) {
    ctx.beginPath();
    ctx.moveTo(rx, -206);
    ctx.quadraticCurveTo(rx * 0.6, -252, 0, -268);
    ctx.stroke();
  }
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -162, 20, 0, Math.PI * 2);
    ctx.fill();
  });

  // Crisp cornice rim along the palace gallery deck
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-208, -118, 416, 4);
}

// ---------------------------------------------------------------------------
// 36. RED MESA CANYON — Stepped Sandstone Cliff-Fortress & Sky-Bridge Viaduct
// ---------------------------------------------------------------------------
function drawRedMesaMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Twin monumental stepped red-sandstone fortified keeps (zero natural rock buttes)
  const drawKeep = (cx: number, h: number, shadeRight: boolean) => {
    const tiers = [
      { hw: 76, yBot: baseY, yTop: -h * 0.38 },
      { hw: 62, yBot: -h * 0.36, yTop: -h * 0.72 },
      { hw: 46, yBot: -h * 0.7, yTop: -h },
    ];
    for (const t of tiers) {
      ctx.fillStyle = p.mainFill;
      ctx.fillRect(cx - t.hw, t.yTop, t.hw * 2, t.yBot - t.yTop);
      if (shadeRight) {
        ctx.fillStyle = p.shadeFill;
        ctx.fillRect(cx + t.hw * 0.25, t.yTop, t.hw * 0.75, t.yBot - t.yTop);
      }
      ctx.fillStyle = p.rimFill;
      ctx.fillRect(cx - t.hw, t.yTop, t.hw * 2, 3.5);
    }

    // Stepped geometric battlement crenellations crowning each fortress keep
    ctx.fillStyle = p.mainFill;
    for (let mx = -36; mx <= 36; mx += 18) {
      ctx.fillRect(cx + mx - 5, -h - 16, 10, 18);
    }

    // Slit desert fortress windows cut cleanly through upper story
    withCutout(ctx, () => {
      for (const wx of [-22, 0, 22]) {
        ctx.fillRect(cx + wx - 4, -h + 18, 8, 28);
      }
    });
  };

  drawKeep(-142, 268, true);
  drawKeep(142, 252, true);

  // Soaring high-elevation multi-arch masonry sky-bridge viaduct spanning between keeps
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-108, -214, 216, 46);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(16, -214, 92, 46);

  // Lower arched aqueduct gallery deck tying the two keeps across mid-height
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-108, -112, 216, 36);
  ctx.fillRect(-18, -172, 36, 172 + baseY);

  // Open sky-bridge arch spans punched completely through
  withCutout(ctx, () => {
    for (const ax of [-54, 54]) {
      ctx.beginPath();
      ctx.moveTo(ax - 22, -166);
      ctx.lineTo(ax - 22, -184);
      ctx.quadraticCurveTo(ax, -206, ax + 22, -184);
      ctx.lineTo(ax + 22, -166);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-64, -74);
    ctx.lineTo(-64, -92);
    ctx.quadraticCurveTo(-46, -108, -28, -92);
    ctx.lineTo(-28, -74);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(28, -74);
    ctx.lineTo(28, -92);
    ctx.quadraticCurveTo(46, -108, 64, -92);
    ctx.lineTo(64, -74);
    ctx.closePath();
    ctx.fill();
  });

  // Central carved watchtower finial rising cleanly from the sky-bridge apex
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-20, -296, 40, 84);
  ctx.beginPath();
  ctx.moveTo(-26, -296);
  ctx.lineTo(0, -326);
  ctx.lineTo(26, -296);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-108, -216, 216, 3.5);
  ctx.fillRect(-108, -114, 216, 3.5);
}

// ---------------------------------------------------------------------------
// 37. MISTY SWAMP — Tilted Sunken Gothic Abbey & Fog-Bell Spire
// ---------------------------------------------------------------------------
function drawMistySwampMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Dramatic subtly listing sunken Gothic abbey silhouetted above the mist
  ctx.save();
  ctx.translate(0, baseY);
  ctx.rotate(-0.045);
  ctx.translate(0, -baseY);

  // Broad abbey nave & flanked flying buttress piers
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-146, -148, 292, 148 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(42, -148, 104, 148 + baseY);

  // Sweeping side flying buttresses reaching gracefully outward
  for (const sign of [-1, 1] as const) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(sign * 176 - 14, -124, 28, 124 + baseY);
    ctx.beginPath();
    ctx.moveTo(sign * 144, -142);
    ctx.quadraticCurveTo(sign * 168, -138, sign * 178, -98);
    ctx.lineTo(sign * 178, -76);
    ctx.quadraticCurveTo(sign * 164, -114, sign * 144, -118);
    ctx.closePath();
    ctx.fill();
    // Buttress pinnacle spirelet
    ctx.beginPath();
    ctx.moveTo(sign * 176 - 12, -124);
    ctx.lineTo(sign * 176, -172);
    ctx.lineTo(sign * 176 + 12, -124);
    ctx.closePath();
    ctx.fill();
  }

  // Towering central Gothic bell tower & soaring needle spire
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-52, -242, 104, 102);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -242, 38, 102);

  // Corner spirelet pinnacles flanking the main steeple
  for (const sx of [-48, 48]) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sx - 9, -242);
    ctx.lineTo(sx, -284);
    ctx.lineTo(sx + 9, -242);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-48, -242);
  ctx.lineTo(0, -356);
  ctx.lineTo(48, -242);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(0, -356);
  ctx.lineTo(48, -242);
  ctx.lineTo(8, -242);
  ctx.closePath();
  ctx.fill();

  // Sharp Gothic lancet arch openings & suspended iron fog-bell inside belfry
  withCutout(ctx, () => {
    // Tall central nave lancet window
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.lineTo(-18, -98);
    ctx.quadraticCurveTo(0, -138, 18, -98);
    ctx.lineTo(18, -32);
    ctx.closePath();
    ctx.fill();

    // Flanking nave lancet bays
    for (const wx of [-92, 92]) {
      ctx.beginPath();
      ctx.moveTo(wx - 13, -42);
      ctx.lineTo(wx - 13, -96);
      ctx.quadraticCurveTo(wx, -124, wx + 13, -96);
      ctx.lineTo(wx + 13, -42);
      ctx.closePath();
      ctx.fill();
    }

    // Open upper belfry arch showing sky behind fog-bell
    ctx.beginPath();
    ctx.moveTo(-24, -158);
    ctx.lineTo(-24, -206);
    ctx.quadraticCurveTo(0, -234, 24, -206);
    ctx.lineTo(24, -158);
    ctx.closePath();
    ctx.fill();
  });

  // Suspended heavy iron fog-bell silhouette hanging cleanly inside open belfry arch
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-2, -220, 4, 24);
  ctx.beginPath();
  ctx.moveTo(-11, -172);
  ctx.quadraticCurveTo(-8, -198, 0, -200);
  ctx.quadraticCurveTo(8, -198, 11, -172);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit spire edge
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-46, -242);
  ctx.lineTo(0, -354);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 38. VOLCANIC CALDERA — Obsidian Forge-Citadel & Titan Anvil Spire
// ---------------------------------------------------------------------------
function drawVolcanoMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Massive brutalist stepped obsidian foundry bastion (zero natural volcano cone)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-228, baseY);
  ctx.lineTo(-212, -112);
  ctx.lineTo(212, -112);
  ctx.lineTo(228, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(46, -112);
  ctx.lineTo(212, -112);
  ctx.lineTo(228, baseY);
  ctx.lineTo(54, baseY);
  ctx.closePath();
  ctx.fill();

  // Twin towering angular iron smelter furnace stacks flanking the crucible hall
  for (const sign of [-1, 1] as const) {
    const sx = sign * 136;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sx - 44, -108);
    ctx.lineTo(sx - 28, -304);
    ctx.lineTo(sx + 28, -304);
    ctx.lineTo(sx + 44, -108);
    ctx.closePath();
    ctx.fill();

    // Heavy iron collar rings bracing each colossal stack
    ctx.fillStyle = p.shadeFill;
    for (const ry of [-152, -214, -274]) {
      ctx.fillRect(sx - 38, ry, 76, 12);
    }

    // Sloped steel chimney crown vent
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(sx - 34, -314, 68, 12);
    ctx.fillStyle = p.rimFill;
    ctx.fillRect(sx - 34, -314, 68, 3.5);
  }

  // Heavy elevated iron truss bridge gantry linking both smelter stacks
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-108, -218, 216, 22);
  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-108, -218, 216, 3.5);

  // Monumental forged mythic Titan Anvil spire crowning the center foundry
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-48, -108);
  ctx.lineTo(-32, -178);
  ctx.lineTo(32, -178);
  ctx.lineTo(48, -108);
  ctx.closePath();
  ctx.fill();
  // Broad iconic horned anvil top
  ctx.beginPath();
  ctx.moveTo(-92, -188);
  ctx.lineTo(-56, -212);
  ctx.lineTo(74, -212);
  ctx.lineTo(74, -178);
  ctx.lineTo(-54, -178);
  ctx.closePath();
  ctx.fill();

  // Tall forged blade/hammer obelisk rising behind the anvil heart
  ctx.beginPath();
  ctx.moveTo(-14, -212);
  ctx.lineTo(-10, -284);
  ctx.lineTo(0, -338);
  ctx.lineTo(10, -284);
  ctx.lineTo(14, -212);
  ctx.closePath();
  ctx.fill();

  // Open towering central crucible furnace bay punched straight through to sky glow
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-46, baseY);
    ctx.lineTo(-46, -42);
    ctx.quadraticCurveTo(0, -108, 46, -42);
    ctx.lineTo(46, baseY);
    ctx.closePath();
    ctx.fill();

    // Flanking forge vent embrasures
    for (const vx of [-144, 144]) {
      ctx.fillRect(vx - 16, -64, 32, 34);
    }
  });

  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-212, -114, 424, 3.5);
}

// ---------------------------------------------------------------------------
// 39. FLOODED MARSH — Sculpted Lantern-Lotus Pagoda & Arched Stilt Causeway
// ---------------------------------------------------------------------------
function drawFloodedMarshMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Elevated arched stone-and-timber stilt causeway spanning the horizon
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-226, -62, 452, 62 + baseY);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(58, -62, 168, 62 + baseY);

  // Rhythmic arched water-causeway bridge bays cut cleanly open to real sky mist
  withCutout(ctx, () => {
    for (let ax = -182; ax <= 182; ax += 52) {
      ctx.beginPath();
      ctx.moveTo(ax - 17, baseY);
      ctx.lineTo(ax - 17, -18);
      ctx.quadraticCurveTo(ax, -52, ax + 17, -18);
      ctx.lineTo(ax + 17, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  ctx.fillStyle = p.rimFill;
  ctx.fillRect(-226, -64, 452, 3.5);

  // Clearly crafted sculpted ceramic lotus-eave lantern pagoda (zero organic flower/reeds)
  const tiers = [
    { y: -62, hw: 118, h: 48 },
    { y: -124, hw: 88, h: 42 },
    { y: -182, hw: 58, h: 38 },
  ];
  for (const t of tiers) {
    // Structural timber drum core
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-t.hw * 0.56, t.y - t.h, t.hw * 1.12, t.h + 6);
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(t.hw * 0.16, t.y - t.h, t.hw * 0.4, t.h + 6);

    // Sculpted upturned ceramic lotus-petal roof eaves
    const ey = t.y - t.h;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(-t.hw, ey - 22);
    ctx.quadraticCurveTo(-t.hw * 0.64, ey + 6, -t.hw * 0.28, ey - 26);
    ctx.lineTo(t.hw * 0.28, ey - 26);
    ctx.quadraticCurveTo(t.hw * 0.64, ey + 6, t.hw, ey - 22);
    ctx.quadraticCurveTo(t.hw * 0.62, ey + 14, 0, ey + 8);
    ctx.quadraticCurveTo(-t.hw * 0.62, ey + 14, -t.hw, ey - 22);
    ctx.closePath();
    ctx.fill();

    // Open sanctuary lantern doorway arch
    withCutout(ctx, () => {
      ctx.fillRect(-12, t.y - t.h + 10, 24, t.h - 14);
    });

    // Hanging carved paper lanterns dangling beneath each upturned roof corner
    for (const sign of [-1, 1] as const) {
      ctx.fillStyle = p.rimFill;
      ctx.fillRect(sign * (t.hw - 8) - 1, ey - 10, 2, 16);
      ctx.beginPath();
      ctx.ellipse(sign * (t.hw - 8), ey + 12, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Towering gilded finial spire crowning the crafted pagoda
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-22, -242);
  ctx.quadraticCurveTo(0, -296, 22, -242);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-2.5, -334, 5, 52);
  ctx.fillStyle = p.rimFill;
  ctx.beginPath();
  ctx.arc(0, -336, 6, 0, Math.PI * 2);
  ctx.fill();

  // Flanking tall wooden mooring lantern posts at causeway edges
  for (const sign of [-1, 1] as const) {
    const px = sign * 186;
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(px - 4, -148, 8, 88);
    ctx.fillRect(px - 14, -152, 28, 6);
    ctx.fillStyle = p.rimFill;
    ctx.beginPath();
    ctx.ellipse(px, -134, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// 40. AUTUMN VALLEY — Grand Crimson Castle Keep & Wind-Bell Tower
// ---------------------------------------------------------------------------
function drawAutumnValleyMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Curved Japanese stone glacis (ishigaki) castle foundation
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-228, baseY);
  ctx.quadraticCurveTo(-194, -18, -172, -52);
  ctx.lineTo(188, -52);
  ctx.quadraticCurveTo(208, -16, 238, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(48, -52);
  ctx.lineTo(188, -52);
  ctx.quadraticCurveTo(208, -16, 238, baseY);
  ctx.lineTo(48, baseY);
  ctx.closePath();
  ctx.fill();

  // Outer left wing wall & curved tile parapet
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-194, -104, 72, 56);
  ctx.beginPath();
  ctx.moveTo(-210, -100);
  ctx.quadraticCurveTo(-158, -108, -110, -100);
  ctx.lineTo(-114, -112);
  ctx.lineTo(-204, -112);
  ctx.closePath();
  ctx.fill();

  // Arched castle courtyard gate cutout
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-174, -52);
    ctx.lineTo(-174, -80);
    ctx.quadraticCurveTo(-158, -96, -142, -80);
    ctx.lineTo(-142, -52);
    ctx.closePath();
    ctx.fill();
  });

  // Covered elevated gallery corridor connecting Keep to Wind-Bell Tower
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(28, -118, 94, 30);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(72, -118, 50, 30);
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(22, -116);
  ctx.quadraticCurveTo(75, -130, 128, -116);
  ctx.lineTo(122, -126);
  ctx.lineTo(28, -126);
  ctx.closePath();
  ctx.fill();
  withCutout(ctx, () => {
    for (const bx of [48, 72, 96]) {
      ctx.fillRect(bx - 6, -110, 12, 16);
    }
    ctx.beginPath();
    ctx.moveTo(46, -52);
    ctx.lineTo(46, -74);
    ctx.quadraticCurveTo(75, -92, 104, -74);
    ctx.lineTo(104, -52);
    ctx.closePath();
    ctx.fill();
  });

  // Tiered 4-story curved-eave Castle Keep (Tenshu) centered slightly left
  const kx = -44;
  const tiers = [
    { y: -52, h: 52, w: 150, ew: 196, rh: 18 },
    { y: -116, h: 48, w: 122, ew: 164, rh: 16 },
    { y: -176, h: 42, w: 94, ew: 132, rh: 16 },
    { y: -228, h: 38, w: 66, ew: 102, rh: 24 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(kx - t.w / 2, t.y - t.h, t.w, t.h + 4);
    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(kx + t.w * 0.08, t.y - t.h, t.w * 0.42, t.h + 4);

    // Sweeping upturned curved eave roof
    const ry = t.y - t.h;
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(kx - t.ew / 2, ry - 4);
    ctx.quadraticCurveTo(kx - t.w * 0.46, ry + 6, kx - t.w * 0.36, ry - t.rh);
    ctx.lineTo(kx + t.w * 0.36, ry - t.rh);
    ctx.quadraticCurveTo(kx + t.w * 0.46, ry + 6, kx + t.ew / 2, ry - 4);
    ctx.quadraticCurveTo(kx, ry + 10, kx - t.ew / 2, ry - 4);
    ctx.closePath();
    ctx.fill();

    // Shaded eastern roof slope
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(kx + t.w * 0.06, ry - t.rh);
    ctx.lineTo(kx + t.w * 0.36, ry - t.rh);
    ctx.quadraticCurveTo(kx + t.w * 0.46, ry + 6, kx + t.ew / 2, ry - 4);
    ctx.lineTo(kx + t.w * 0.06, ry + 4);
    ctx.closePath();
    ctx.fill();

    // Sunlit ridge & left eave highlight
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(kx - t.ew / 2 + 2, ry - 4);
    ctx.quadraticCurveTo(kx - t.w * 0.44, ry + 4, kx - t.w * 0.36, ry - t.rh);
    ctx.lineTo(kx + t.w * 0.16, ry - t.rh);
    ctx.stroke();
  }

  // Twin curved roof crest finials (shachihoko silhouette)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(kx - 22, -290);
  ctx.quadraticCurveTo(kx - 30, -310, kx - 18, -320);
  ctx.lineTo(kx - 14, -290);
  ctx.moveTo(kx + 22, -290);
  ctx.quadraticCurveTo(kx + 30, -310, kx + 18, -320);
  ctx.lineTo(kx + 14, -290);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(kx - 3, -326, 6, 38);

  // Carved keep clerestory window cutouts
  withCutout(ctx, () => {
    for (const wx of [kx - 42, kx - 14, kx + 14, kx + 42]) {
      ctx.fillRect(wx - 5, -84, 10, 14);
    }
    for (const wx of [kx - 26, kx, kx + 26]) {
      ctx.fillRect(wx - 5, -148, 10, 14);
    }
    ctx.fillRect(kx - 10, -252, 20, 12);
  });

  // Slender Wind-Bell Tower rising gracefully on the right
  const bx = 148;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(bx - 30, -184, 60, 134);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(bx + 4, -184, 26, 134);

  // Lower & belfry collar eaves
  for (const [ey, ew, rh] of [
    [-124, 96, 14],
    [-184, 90, 14],
    [-256, 104, 26],
  ]) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(bx - ew / 2, ey);
    ctx.quadraticCurveTo(bx - ew * 0.24, ey + 6, bx - ew * 0.22, ey - rh);
    ctx.lineTo(bx + ew * 0.22, ey - rh);
    ctx.quadraticCurveTo(bx + ew * 0.24, ey + 6, bx + ew / 2, ey);
    ctx.quadraticCurveTo(bx, ey + 8, bx - ew / 2, ey);
    ctx.closePath();
    ctx.fill();
  }

  // Open belfry pillars framing a suspended bronze wind-bell
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(bx - 28, -256, 56, 72);
  withCutout(ctx, () => {
    ctx.fillRect(bx - 19, -248, 38, 56);
  });
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(bx - 2, -252, 4, 22);
  ctx.beginPath();
  ctx.moveTo(bx - 11, -206);
  ctx.quadraticCurveTo(bx - 10, -234, bx, -234);
  ctx.quadraticCurveTo(bx + 10, -234, bx + 11, -206);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(bx - 2, -314, 4, 34);

  // Sunlit stone glacis & tower rim
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-224, baseY);
  ctx.quadraticCurveTo(-194, -18, -172, -52);
  ctx.moveTo(bx - 52, -256);
  ctx.quadraticCurveTo(bx - 25, -252, bx - 22, -282);
  ctx.lineTo(bx + 14, -282);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 41. ISLAND ARCHIPELAGO — Twin Harbor Colossus Gate & Island Beacon Fortress
// ---------------------------------------------------------------------------
function drawArchipelagoMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Massive stepped masonry sea-gate piers anchored into the horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-224, baseY);
  ctx.lineTo(-206, -152);
  ctx.lineTo(-108, -152);
  ctx.lineTo(-92, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(86, baseY);
  ctx.lineTo(102, -168);
  ctx.lineTo(204, -168);
  ctx.lineTo(222, baseY);
  ctx.closePath();
  ctx.fill();

  // Vaulted harbor sea-arch bridge connecting the twin colossus piers
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-132, -186, 260, 108);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(24, -186, 104, 108);
  ctx.fillRect(-132, -186, 40, baseY + 186);
  ctx.fillRect(156, -168, 66, baseY + 168);

  // Clean wide harbor arch sky-cutout under the bridge deck
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-88, baseY);
    ctx.lineTo(-88, -74);
    ctx.quadraticCurveTo(-2, -182, 84, -74);
    ctx.lineTo(84, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Heavy draped iron harbor chain dipping across the sea gate
  ctx.strokeStyle = p.shadeFill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-92, -32);
  ctx.quadraticCurveTo(-2, 16, 86, -32);
  ctx.stroke();

  // Crenellated bridge gallery cornice & merlons
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-214, -196, 424, 14);
  for (let mx = -198; mx <= 186; mx += 28) {
    ctx.fillRect(mx, -210, 14, 16);
  }

  // Left Island Beacon Lighthouse Spire with brass collar bands & open lantern room
  const lx = -148;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(lx - 38, -186);
  ctx.lineTo(lx - 22, -264);
  ctx.lineTo(lx + 22, -264);
  ctx.lineTo(lx + 38, -186);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(lx + 4, -264);
  ctx.lineTo(lx + 22, -264);
  ctx.lineTo(lx + 38, -186);
  ctx.lineTo(lx + 6, -186);
  ctx.closePath();
  ctx.fill();

  // Lantern deck, hollow gallery, and dome cupola
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(lx - 28, -270, 56, 8);
  ctx.fillRect(lx - 18, -296, 36, 26);
  withCutout(ctx, () => {
    ctx.fillRect(lx - 11, -290, 22, 16);
  });
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(lx, -296, 22, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(lx - 2.5, -330, 5, 22);

  // Brass tension rings along the lighthouse shaft
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  for (const [ry, hw] of [
    [-216, 31],
    [-242, 26],
    [-270, 28],
  ]) {
    ctx.beginPath();
    ctx.moveTo(lx - hw, ry);
    ctx.lineTo(lx + hw, ry);
    ctx.stroke();
  }

  // Right Bastion Watchtower Turret & arched parapet windows
  const rx = 148;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(rx - 38, -268, 76, 82);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(rx + 6, -268, 32, 82);
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(rx - 44, -278, 88, 12);
  for (let mx = rx - 40; mx <= rx + 30; mx += 20) {
    ctx.fillRect(mx, -292, 11, 14);
  }
  ctx.beginPath();
  ctx.moveTo(rx - 22, -278);
  ctx.lineTo(rx, -314);
  ctx.lineTo(rx + 22, -278);
  ctx.closePath();
  ctx.fill();

  // Arched sea-bastion & bridge arcade cutouts
  withCutout(ctx, () => {
    for (const bx of [-166, -130, 130, 166]) {
      ctx.beginPath();
      ctx.moveTo(bx - 8, -110);
      ctx.lineTo(bx - 8, -138);
      ctx.arc(bx, -138, 8, Math.PI, Math.PI * 2);
      ctx.lineTo(bx + 8, -110);
      ctx.closePath();
      ctx.fill();
    }
    for (const wx of [rx - 18, rx + 18]) {
      ctx.fillRect(wx - 5, -248, 10, 24);
    }
    for (const ax of [-44, 0, 44]) {
      ctx.beginPath();
      ctx.moveTo(ax - 9, -150);
      ctx.lineTo(ax - 9, -172);
      ctx.arc(ax, -172, 9, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 9, -150);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Sunlit western rim highlight
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-222, baseY);
  ctx.lineTo(-206, -152);
  ctx.moveTo(lx - 38, -186);
  ctx.lineTo(lx - 22, -264);
  ctx.moveTo(-214, -196);
  ctx.lineTo(80, -196);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 42. CACTUS DESERT — Adobe Watch-Fort & Brass Solar Wind-Tower
// ---------------------------------------------------------------------------
function drawCactusDesertMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped terraced Adobe Watch-Fort on the left horizon
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-226, baseY);
  ctx.lineTo(-212, -138);
  ctx.lineTo(-68, -138);
  ctx.lineTo(-56, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-194, -138);
  ctx.lineTo(-184, -220);
  ctx.lineTo(-104, -220);
  ctx.lineTo(-94, -138);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-132, -220);
  ctx.lineTo(-104, -220);
  ctx.lineTo(-94, -138);
  ctx.lineTo(-128, -138);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-108, -138, 42, baseY + 138);

  // Adobe parapet notches & recessed timber beam ends
  ctx.fillStyle = p.mainFill;
  for (let mx = -212; mx <= -80; mx += 26) {
    ctx.fillRect(mx, -150, 14, 14);
  }
  for (let mx = -184; mx <= -114; mx += 24) {
    ctx.fillRect(mx, -234, 12, 16);
  }
  ctx.fillStyle = p.rimFill;
  for (let tx = -196; tx <= -82; tx += 22) {
    ctx.fillRect(tx, -124, 5, 5);
  }
  for (let tx = -172; tx <= -116; tx += 18) {
    ctx.fillRect(tx, -206, 4, 4);
  }

  // Elevated masonry aqueduct wall linking fort to solar wind-tower
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-74, -102, 232, baseY + 102);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(102, -102, 56, baseY + 102);
  withCutout(ctx, () => {
    for (const ax of [-22, 26, 74]) {
      ctx.beginPath();
      ctx.moveTo(ax - 15, baseY);
      ctx.lineTo(ax - 15, -42);
      ctx.arc(ax, -42, 15, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 15, baseY);
      ctx.closePath();
      ctx.fill();
    }
    for (const wx of [-160, -128]) {
      ctx.beginPath();
      ctx.moveTo(wx - 8, -162);
      ctx.lineTo(wx - 8, -186);
      ctx.arc(wx, -186, 8, Math.PI, Math.PI * 2);
      ctx.lineTo(wx + 8, -162);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-162, -62);
    ctx.lineTo(-162, -98);
    ctx.arc(-144, -98, 18, Math.PI, Math.PI * 2);
    ctx.lineTo(-126, -62);
    ctx.closePath();
    ctx.fill();
  });

  // Towering Brass Solar Wind-Tower & Sun-Clock Monolith on the right
  const wx = 128;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(wx - 48, baseY);
  ctx.lineTo(wx - 28, -110);
  ctx.lineTo(wx - 16, -242);
  ctx.lineTo(wx + 16, -242);
  ctx.lineTo(wx + 28, -110);
  ctx.lineTo(wx + 48, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(wx + 2, -242);
  ctx.lineTo(wx + 16, -242);
  ctx.lineTo(wx + 28, -110);
  ctx.lineTo(wx + 48, baseY);
  ctx.lineTo(wx + 6, baseY);
  ctx.closePath();
  ctx.fill();

  // Open geometric truss cutouts inside the tapered tower
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(wx - 12, -124);
    ctx.lineTo(wx, -158);
    ctx.lineTo(wx + 12, -124);
    ctx.closePath();
    ctx.moveTo(wx - 9, -172);
    ctx.lineTo(wx, -204);
    ctx.lineTo(wx + 9, -172);
    ctx.closePath();
    ctx.fill();
  });

  // Vertical brass gnomon needle & wind-rotor hub
  const hubY = -242;
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(wx - 3, -326, 6, 84);
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(wx, hubY, 20, 0, Math.PI * 2);
  ctx.stroke();

  // Articulated 6-blade geometric wind-turbine rotor wheel
  ctx.fillStyle = p.mainFill;
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + 0.22;
    ctx.save();
    ctx.translate(wx, hubY);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-9, -76);
    ctx.lineTo(7, -82);
    ctx.lineTo(5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(wx, hubY, 14, 0, Math.PI * 2);
  ctx.fill();

  // Outer brass tension rim ring connecting rotor blades
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(wx, hubY, 54, 0, Math.PI * 2);
  ctx.stroke();

  // Sunlit western architectural ridges
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-224, baseY);
  ctx.lineTo(-212, -138);
  ctx.moveTo(-194, -138);
  ctx.lineTo(-184, -220);
  ctx.lineTo(-132, -220);
  ctx.moveTo(wx - 46, baseY);
  ctx.lineTo(wx - 16, -242);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 43. MIRROR SALT FLATS — Celestial Armillary Sphere & Mirror Portal Arch
// ---------------------------------------------------------------------------
function drawSaltFlatsMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Vast stepped horizontal stone terrace anchoring the mirror sanctuary
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-236, -6, 472, baseY + 6);
  ctx.fillRect(-194, -32, 388, 28);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(0, -6, 236, baseY + 6);
  ctx.fillRect(0, -32, 194, 28);

  // Twin slender flanking horizon calibration obelisks
  for (const ox of [-182, 182]) {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(ox - 18, -32);
    ctx.lineTo(ox - 11, -172);
    ctx.lineTo(ox, -206);
    ctx.lineTo(ox + 11, -172);
    ctx.lineTo(ox + 18, -32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(ox, -206);
    ctx.lineTo(ox + 11, -172);
    ctx.lineTo(ox + 18, -32);
    ctx.lineTo(ox + 2, -32);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox - 11, -172);
    ctx.lineTo(ox, -206);
    ctx.stroke();
  }

  // Towering monumental Mirror Portal Arch piers & lintel beam
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-114, -276, 228, 246);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(10, -276, 104, 246);

  // Stepped classical cornice crown
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-126, -288, 252, 14);
  ctx.fillRect(-98, -300, 196, 12);

  // Crisp hollow vaulted mirror portal carved straight to the sky
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-76, -32);
    ctx.lineTo(-76, -152);
    ctx.arc(0, -152, 76, Math.PI, Math.PI * 2);
    ctx.lineTo(76, -32);
    ctx.closePath();
    ctx.fill();
  });

  // Carved celestial brass armillary sphere framed inside & above the portal
  const cy = -152;
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, cy, 108, Math.PI * 1.02, Math.PI * 1.98);
  ctx.stroke();

  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, cy, 56, 20, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, cy, 24, 62, 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Vertical plumb-line axis & crowning cardinal spire needle
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-3, -328, 6, 296);
  ctx.beginPath();
  ctx.arc(0, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -334);
  ctx.lineTo(-9, -304);
  ctx.lineTo(9, -304);
  ctx.closePath();
  ctx.fill();

  // Sunlit western portal rim highlight
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-114, -32);
  ctx.lineTo(-114, -276);
  ctx.lineTo(-126, -276);
  ctx.moveTo(-126, -288);
  ctx.lineTo(20, -288);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 44. GIANT REDWOOD FOREST — Sky-High Timber Watchtower Spires & Suspension Bridges
// ---------------------------------------------------------------------------
function drawRedwoodForestMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  const drawTower = (cx: number, topY: number, baseHW: number, topHW: number, spireH: number) => {
    // Tapered heavy timber trestle silhouette
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(cx - baseHW, baseY);
    ctx.lineTo(cx - topHW, topY);
    ctx.lineTo(cx + topHW, topY);
    ctx.lineTo(cx + baseHW, baseY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(cx + 4, topY);
    ctx.lineTo(cx + topHW, topY);
    ctx.lineTo(cx + baseHW, baseY);
    ctx.lineTo(cx + 6, baseY);
    ctx.closePath();
    ctx.fill();

    // Open geometric timber truss cutouts inside the shaft
    const levels = 3;
    withCutout(ctx, () => {
      for (let i = 0; i < levels; i++) {
        const y0 = topY + 26 + i * 54;
        const y1 = y0 + 40;
        if (y1 > baseY - 12) continue;
        const frac = (y0 - topY) / (baseY - topY);
        const hw = Math.max(8, topHW + (baseHW - topHW) * frac - 12);
        ctx.beginPath();
        ctx.moveTo(cx - hw, y1);
        ctx.lineTo(cx, y0);
        ctx.lineTo(cx + hw, y1);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Horizontal watch-deck platform & gabled timber lantern roof
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(cx - topHW - 12, topY - 10, (topHW + 12) * 2, 12);
    ctx.fillRect(cx - topHW - 4, topY - 40, (topHW + 4) * 2, 30);
    withCutout(ctx, () => {
      ctx.fillRect(cx - topHW * 0.56, topY - 34, topHW * 1.12, 18);
    });

    // Steep pitched lookout roof & carved totem finial
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(cx - topHW - 18, topY - 38);
    ctx.lineTo(cx, topY - 38 - spireH);
    ctx.lineTo(cx + topHW + 18, topY - 38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(cx, topY - 38 - spireH);
    ctx.lineTo(cx + topHW + 18, topY - 38);
    ctx.lineTo(cx + 2, topY - 38);
    ctx.closePath();
    ctx.fill();

    // Vertical finial cross-bar totem crest
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(cx - 2.5, topY - 62 - spireH, 5, 28);
    ctx.fillRect(cx - 10, topY - 52 - spireH, 20, 4);

    // Sunlit left structural edge
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(cx - baseHW + 1, baseY);
    ctx.lineTo(cx - topHW, topY);
    ctx.moveTo(cx - topHW - 18, topY - 38);
    ctx.lineTo(cx, topY - 38 - spireH);
    ctx.stroke();
  };

  // Three soaring asymmetric timber watchtower citadels
  drawTower(-148, -206, 48, 28, 50);
  drawTower(-6, -238, 56, 32, 62);
  drawTower(144, -196, 46, 26, 48);

  // Twin graceful catenary suspension bridges linking the lookout decks
  const drawBridge = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2 + sag;
    ctx.strokeStyle = p.mainFill;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 2);
    ctx.quadraticCurveTo(midX, midY + 4, x1, y1 + 2);
    ctx.stroke();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 20);
    ctx.quadraticCurveTo(midX, midY - 12, x1, y1 - 20);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      const omt = 1 - t;
      const hx = omt * omt * x0 + 2 * omt * t * midX + t * t * x1;
      const topHy = omt * omt * (y0 - 20) + 2 * omt * t * (midY - 12) + t * t * (y1 - 20);
      const botHy = omt * omt * (y0 + 2) + 2 * omt * t * (midY + 4) + t * t * (y1 + 2);
      ctx.beginPath();
      ctx.moveTo(hx, topHy);
      ctx.lineTo(hx, botHy);
      ctx.stroke();
    }
  };
  drawBridge(-120, -182, -38, -192, 22);
  drawBridge(26, -192, 118, -172, 24);
}

// ---------------------------------------------------------------------------
// 45. BASALT SEA STACKS — Gothic Pipe-Organ Sea Cathedral & Bastion Seawall
// ---------------------------------------------------------------------------
function drawBasaltStacksMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Heavy stepped masonry bastion seawall anchored into the sea floor
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-224, -68, 448, baseY + 68);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(62, -68, 162, baseY + 68);

  // Flanking seawall buttress turrets
  for (const tx of [-204, 204]) {
    ctx.fillStyle = tx > 0 ? p.shadeFill : p.mainFill;
    ctx.fillRect(tx - 24, -138, 48, 74);
    ctx.beginPath();
    ctx.moveTo(tx - 28, -138);
    ctx.lineTo(tx, -176);
    ctx.lineTo(tx + 28, -138);
    ctx.closePath();
    ctx.fill();
  }

  // Arched sea-gate openings carved cleanly through the seawall
  withCutout(ctx, () => {
    for (const ax of [-136, 0, 136]) {
      const rw = ax === 0 ? 22 : 16;
      const top = ax === 0 ? -24 : -30;
      ctx.beginPath();
      ctx.moveTo(ax - rw, baseY);
      ctx.lineTo(ax - rw, top);
      ctx.arc(ax, top, rw, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + rw, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Main Gothic cathedral nave & stepped buttress shoulders
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-138, -198, 276, 132);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -198, 124, 132);

  // Clustered soaring pipe-organ cathedral spire towers
  const spires = [
    { x: -116, w: 30, top: -252 },
    { x: -78, w: 32, top: -294 },
    { x: -34, w: 34, top: -244 },
    { x: 16, w: 36, top: -272 },
    { x: 64, w: 34, top: -328 }, // Tallest iron-crowned beacon spire
    { x: 108, w: 30, top: -258 },
  ];
  for (const s of spires) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(s.x - s.w / 2, s.top + 38, s.w + 1, -68 - (s.top + 38));
    ctx.beginPath();
    ctx.moveTo(s.x - s.w * 0.56, s.top + 40);
    ctx.lineTo(s.x, s.top);
    ctx.lineTo(s.x + s.w * 0.56, s.top + 40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.shadeFill;
    ctx.fillRect(s.x + s.w * 0.1, s.top + 38, s.w * 0.4 + 1, -68 - (s.top + 38));
    ctx.beginPath();
    ctx.moveTo(s.x, s.top);
    ctx.lineTo(s.x + s.w * 0.56, s.top + 40);
    ctx.lineTo(s.x + 2, s.top + 40);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(s.x - s.w * 0.54, s.top + 40);
    ctx.lineTo(s.x, s.top);
    ctx.stroke();
  }

  // Hollow flying buttresses flanking the central nave
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-182, -138);
  ctx.quadraticCurveTo(-158, -196, -132, -206);
  ctx.moveTo(182, -138);
  ctx.quadraticCurveTo(158, -196, 132, -206);
  ctx.stroke();

  // Iconic hollow Gothic rose-window & tall lancet sky cutouts
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(-8, -138, 28, 0, Math.PI * 2);
    ctx.fill();
    for (const lx of [-86, 64]) {
      ctx.beginPath();
      ctx.moveTo(lx - 6, -98);
      ctx.lineTo(lx - 6, -162);
      ctx.lineTo(lx, -176);
      ctx.lineTo(lx + 6, -162);
      ctx.lineTo(lx + 6, -98);
      ctx.closePath();
      ctx.fill();
    }
  });
  // Delicate rose-window masonry spokes inside the circular cutout
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(-8 + Math.cos(a) * 28, -138 + Math.sin(a) * 28);
    ctx.lineTo(-8 - Math.cos(a) * 28, -138 - Math.sin(a) * 28);
    ctx.stroke();
  }
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(-8, -138, 6, 0, Math.PI * 2);
  ctx.fill();

  // Tall beacon finial above the dominant spire
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(62, -342, 4, 20);
}

// ---------------------------------------------------------------------------
// 46. NORTHERN TAIGA — Sculpted Stone & Brass Runestone Stag Statue & Watch-Hall
// ---------------------------------------------------------------------------
function drawNorthernTaigaMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Grounded stepped carved-stone plinth across the horizon ridge
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-194, -10, 388, baseY + 10);
  ctx.fillRect(-144, -34, 288, 26);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(12, -10, 182, baseY + 10);
  ctx.fillRect(12, -34, 132, 26);

  // Flanking angular carved runestone pylons with brass tension collars
  for (const px of [-174, 174]) {
    const isRight = px > 0;
    ctx.fillStyle = isRight ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(px - 26, -10);
    ctx.lineTo(px - 18, -172);
    ctx.lineTo(px, -214);
    ctx.lineTo(px + 18, -172);
    ctx.lineTo(px + 26, -10);
    ctx.closePath();
    ctx.fill();

    // Vertical slit runic cutout inside each stone pylon
    withCutout(ctx, () => {
      ctx.fillRect(px - 3.5, -148, 7, 84);
    });

    // Riveted brass collar bands across the stone monolith
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.6;
    for (const [by, hw] of [
      [-64, 23],
      [-126, 20],
      [-172, 18],
    ]) {
      ctx.beginPath();
      ctx.moveTo(px - hw, by);
      ctx.lineTo(px + hw, by);
      ctx.stroke();
    }
  }

  // Monumental Sculpted Angular Stone Stag Statue anchored on the plinth
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-104, -34); // rear hoof anchor
  ctx.lineTo(-92, -98); // angular hindquarters
  ctx.lineTo(-68, -124); // sculpted haunch ridge
  ctx.lineTo(18, -122); // taut stone backplane
  ctx.lineTo(42, -138); // broad armored chest crest
  ctx.lineTo(66, -198); // faceted proud neck
  ctx.lineTo(94, -206); // angular crown brow
  ctx.lineTo(122, -188); // chiseled muzzle
  ctx.lineTo(118, -174);
  ctx.lineTo(90, -168); // jaw plate
  ctx.lineTo(74, -102); // chest brisket
  ctx.lineTo(78, -34); // front leg anchor
  ctx.lineTo(54, -34);
  ctx.lineTo(42, -80);
  ctx.lineTo(-42, -78);
  ctx.lineTo(-62, -34);
  ctx.closePath();
  ctx.fill();

  // Chiseled right/underside facet shading proving sculpted masonry geometry
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-92, -98);
  ctx.lineTo(-42, -78);
  ctx.lineTo(-62, -34);
  ctx.lineTo(-104, -34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(42, -80);
  ctx.lineTo(74, -102);
  ctx.lineTo(78, -34);
  ctx.lineTo(54, -34);
  ctx.closePath();
  ctx.fill();

  // Riveted brass collar bands across the statue's neck, flank & ankles
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54, -162);
  ctx.lineTo(84, -158);
  ctx.moveTo(44, -136);
  ctx.lineTo(74, -122);
  ctx.moveTo(-18, -122);
  ctx.lineTo(-18, -78);
  ctx.moveTo(-96, -54);
  ctx.lineTo(-64, -54);
  ctx.moveTo(52, -54);
  ctx.lineTo(78, -54);
  ctx.stroke();

  // Sweeping Forged Brass & Stone Geometric Antler Truss Crown
  ctx.strokeStyle = p.mainFill;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(74, -204);
  ctx.lineTo(26, -248);
  ctx.lineTo(-28, -280);
  ctx.lineTo(-82, -296);
  ctx.moveTo(88, -204);
  ctx.lineTo(118, -248);
  ctx.lineTo(152, -278);
  ctx.stroke();

  // Riveted brass truss struts & calibrated geometric crown arc
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(38, -206, 108, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  ctx.lineWidth = 4.5;
  ctx.strokeStyle = p.mainFill;
  for (const [x0, y0, x1, y1] of [
    [26, -248, 22, -304],
    [-28, -280, -34, -320],
    [118, -248, 114, -298],
    [74, -204, 72, -314],
    [-28, -280, 12, -244],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Sunlit pedestal cornice line
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-144, -34);
  ctx.lineTo(20, -34);
  ctx.moveTo(-68, -124);
  ctx.lineTo(18, -122);
  ctx.lineTo(42, -138);
  ctx.lineTo(66, -198);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 47. BIOLUMINESCENT BAY — Sculpted Stone & Brass Astrolabe-Dome Lighthouse
// ---------------------------------------------------------------------------
function drawBioluminescentBayMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Broad heavy stone breakwater pier anchored into the horizon bay
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-228, baseY);
  ctx.lineTo(-206, -54);
  ctx.lineTo(206, -54);
  ctx.lineTo(228, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(28, -54);
  ctx.lineTo(206, -54);
  ctx.lineTo(228, baseY);
  ctx.lineTo(28, baseY);
  ctx.closePath();
  ctx.fill();

  // Three vaulted harbor tide-arches carved cleanly through the masonry pier
  withCutout(ctx, () => {
    for (const ax of [-124, 0, 124]) {
      const rw = ax === 0 ? 32 : 24;
      const top = ax === 0 ? -4 : -8;
      ctx.beginPath();
      ctx.moveTo(ax - rw, baseY);
      ctx.lineTo(ax - rw, top);
      ctx.arc(ax, top, rw, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + rw, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Flanking masonry mooring bollards along the breakwater deck
  for (const bx of [-168, 168]) {
    ctx.fillStyle = bx > 0 ? p.shadeFill : p.mainFill;
    ctx.fillRect(bx - 16, -92, 32, 38);
    ctx.fillRect(bx - 20, -98, 40, 8);
  }

  // Tapered carved-stone Lighthouse tower rising from the pier
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-64, -54);
  ctx.lineTo(-42, -196);
  ctx.lineTo(42, -196);
  ctx.lineTo(64, -54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(8, -196);
  ctx.lineTo(42, -196);
  ctx.lineTo(64, -54);
  ctx.lineTo(12, -54);
  ctx.closePath();
  ctx.fill();

  // Concentric riveted brass tension rings encircling the stone shaft
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.8;
  for (const [ry, hw] of [
    [-92, 58],
    [-132, 52],
    [-170, 46],
    [-196, 56],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-hw, ry);
    ctx.lineTo(hw, ry);
    ctx.stroke();
  }

  // Sweeping concentric forged brass astrolabe meridian rings behind the dome
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -218, 108, Math.PI * 0.96, Math.PI * 2.04);
  ctx.stroke();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, -218, 118, 30, -0.18, 0, Math.PI * 2);
  ctx.stroke();

  // Ribbed brass gallery collar & broad lantern dome
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-58, -204, 116, 12);
  ctx.fillRect(-46, -242, 92, 38);
  withCutout(ctx, () => {
    for (const wx of [-26, 0, 26]) {
      ctx.beginPath();
      ctx.moveTo(wx - 7, -206);
      ctx.lineTo(wx - 7, -230);
      ctx.arc(wx, -230, 7, Math.PI, Math.PI * 2);
      ctx.lineTo(wx + 7, -206);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Broad scalloped riveted brass dome cupola
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-54, -242);
  ctx.bezierCurveTo(-56, -296, 56, -296, 54, -242);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(6, -282);
  ctx.bezierCurveTo(38, -280, 55, -264, 54, -242);
  ctx.lineTo(6, -242);
  ctx.closePath();
  ctx.fill();

  // Tall sculpted compass-needle finial peaking smoothly in upper sky
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-3.5, -334, 7, 56);
  ctx.beginPath();
  ctx.moveTo(0, -324);
  ctx.lineTo(-10, -304);
  ctx.lineTo(10, -304);
  ctx.closePath();
  ctx.fill();

  // Sunlit western lighthouse & dome rib rims
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-226, baseY);
  ctx.lineTo(-206, -54);
  ctx.moveTo(-64, -54);
  ctx.lineTo(-42, -196);
  ctx.moveTo(-50, -242);
  ctx.bezierCurveTo(-50, -290, 12, -292, 16, -286);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 48. CRYSTAL TUNDRA — Sculpted Stone & Brass Prism Citadel & Meridian Ring
// ---------------------------------------------------------------------------
function drawCrystalTundraMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Sweeping riveted brass meridian calibration ring rising behind the citadel
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -176, 146, Math.PI * 0.94, Math.PI * 2.06);
  ctx.stroke();
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 138, -176 + Math.sin(a) * 138);
    ctx.lineTo(Math.cos(a) * 156, -176 + Math.sin(a) * 156);
    ctx.stroke();
  }

  // Stepped chamfered masonry bastion fortress plinth
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-214, baseY);
  ctx.lineTo(-194, -46);
  ctx.lineTo(194, -46);
  ctx.lineTo(214, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(20, -46);
  ctx.lineTo(194, -46);
  ctx.lineTo(214, baseY);
  ctx.lineTo(20, baseY);
  ctx.closePath();
  ctx.fill();

  // Carved stone prism tower helper (architectural spires with brass bands & lancets)
  const drawPrismTower = (
    cx: number,
    hw: number,
    wallTop: number,
    tipY: number,
    hasLancet: boolean
  ) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    ctx.moveTo(cx - hw, -46);
    ctx.lineTo(cx - hw * 0.86, wallTop);
    ctx.lineTo(cx, tipY);
    ctx.lineTo(cx + hw * 0.86, wallTop);
    ctx.lineTo(cx + hw, -46);
    ctx.closePath();
    ctx.fill();

    // Right chamfered shadow masonry facet
    ctx.fillStyle = p.shadeFill;
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.lineTo(cx + hw * 0.86, wallTop);
    ctx.lineTo(cx + hw, -46);
    ctx.lineTo(cx + 2, -46);
    ctx.closePath();
    ctx.fill();

    // Recessed horizontal brass tension collar bands
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.9, wallTop);
    ctx.lineTo(cx + hw * 0.9, wallTop);
    const midY = (-46 + wallTop) * 0.5;
    ctx.moveTo(cx - hw * 0.94, midY);
    ctx.lineTo(cx + hw * 0.94, midY);
    ctx.stroke();

    // Sunlit left bevel edge
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - hw, -46);
    ctx.lineTo(cx - hw * 0.86, wallTop);
    ctx.lineTo(cx, tipY);
    ctx.stroke();

    if (hasLancet) {
      withCutout(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.24, midY + 24);
        ctx.lineTo(cx - hw * 0.24, wallTop + 28);
        ctx.lineTo(cx, wallTop + 14);
        ctx.lineTo(cx + hw * 0.24, wallTop + 28);
        ctx.lineTo(cx + hw * 0.24, midY + 24);
        ctx.closePath();
        ctx.fill();
      });
    }
  };

  // Balanced architectural cluster of cut-stone & brass prism towers
  drawPrismTower(-154, 28, -138, -186, false);
  drawPrismTower(154, 28, -138, -186, false);
  drawPrismTower(-92, 34, -186, -248, true);
  drawPrismTower(92, 34, -186, -248, true);
  // Central sovereign prism observatory tower
  drawPrismTower(0, 48, -242, -326, true);

  // Brass observatory finial needle crowning the central tower
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-2.5, -340, 5, 20);
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -326, 7, 0, Math.PI * 2);
  ctx.stroke();

  // Arched fortress gateway cutout centered in the bastion plinth
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-26, baseY);
    ctx.lineTo(-26, -8);
    ctx.arc(0, -8, 26, Math.PI, Math.PI * 2);
    ctx.lineTo(26, baseY);
    ctx.closePath();
    ctx.fill();
    for (const gx of [-114, 114]) {
      ctx.fillRect(gx - 8, -22, 16, 26);
    }
  });
}

// ---------------------------------------------------------------------------
// BONUS 1. ANGEL COLOSSUS — Seraphic Winged Stone Statue & Halo Ring
// ---------------------------------------------------------------------------
function drawAngelStatueMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped carved-marble sanctuary plinth with central reliquary arch
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-162, -16, 324, baseY + 16);
  ctx.fillRect(-114, -46, 228, 32);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(10, -16, 152, baseY + 16);
  ctx.fillRect(10, -46, 104, 32);

  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-22, baseY);
    ctx.lineTo(-22, -4);
    ctx.arc(0, -4, 22, Math.PI, Math.PI * 2);
    ctx.lineTo(22, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Sweeping twin carved stone-and-brass feathered wings fanning wide across the sky
  for (const sign of [-1, 1] as const) {
    const isShade = sign > 0;
    ctx.fillStyle = isShade ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sign * 18, -172);
    ctx.quadraticCurveTo(sign * 88, -284, sign * 214, -304);
    ctx.quadraticCurveTo(sign * 194, -228, sign * 158, -172);
    ctx.quadraticCurveTo(sign * 124, -126, sign * 56, -88);
    ctx.lineTo(sign * 20, -118);
    ctx.closePath();
    ctx.fill();

    // Sculpted layered pinion notch cutouts along the trailing feather tips
    withCutout(ctx, () => {
      for (const [fx, fy, fw, fh] of [
        [168, -242, 26, 7],
        [142, -196, 28, 7],
        [108, -152, 24, 6],
      ]) {
        ctx.beginPath();
        ctx.moveTo(sign * (fx + fw), fy);
        ctx.lineTo(sign * fx, fy + fh);
        ctx.lineTo(sign * (fx + fw), fy + fh + 6);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Sunlit leading wing edge rim highlight
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sign * 24, -178);
    ctx.quadraticCurveTo(sign * 92, -284, sign * 210, -302);
    ctx.stroke();
  }

  // Seraphic robed marble statue column, shoulders & bowed sculpted head
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-48, -46);
  ctx.quadraticCurveTo(-36, -138, -32, -198);
  ctx.lineTo(-16, -214);
  ctx.lineTo(16, -214);
  ctx.lineTo(32, -198);
  ctx.quadraticCurveTo(36, -138, 48, -46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(6, -214);
  ctx.lineTo(16, -214);
  ctx.lineTo(32, -198);
  ctx.quadraticCurveTo(36, -138, 48, -46);
  ctx.lineTo(8, -46);
  ctx.closePath();
  ctx.fill();

  // Hooded noble stone head & raised praying hands spire
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.ellipse(0, -238, 17, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic open forged-brass halo ring circling the angel's crown
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -242, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -242, 50, Math.PI * 0.96, Math.PI * 2.04);
  ctx.stroke();

  // Upright brass sunburst sword/staff finial rising through the halo peak
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-3, -328, 6, 62);
  ctx.beginPath();
  ctx.moveTo(0, -340);
  ctx.lineTo(-8, -314);
  ctx.lineTo(8, -314);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// BONUS 2. EMPEROR COLOSSUS — Crowned Sovereign Statue & Imperial Scepter
// ---------------------------------------------------------------------------
function drawEmperorStatueMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Broad tiered imperial bastion dais flanked by ceremonial flame-free brass pylons
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-194, -12, 388, baseY + 12);
  ctx.fillRect(-132, -48, 264, 38);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -12, 180, baseY + 12);
  ctx.fillRect(14, -48, 118, 38);

  for (const px of [-166, 166]) {
    ctx.fillStyle = px > 0 ? p.shadeFill : p.mainFill;
    ctx.fillRect(px - 18, -104, 36, 94);
    ctx.fillRect(px - 24, -114, 48, 12);
    ctx.beginPath();
    ctx.moveTo(px - 14, -114);
    ctx.lineTo(px, -150);
    ctx.lineTo(px + 14, -114);
    ctx.closePath();
    ctx.fill();
  }

  // Sweeping imperial mantle cape billowing majestically behind the emperor
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-48, -206);
  ctx.quadraticCurveTo(-112, -138, -128, -48);
  ctx.lineTo(118, -48);
  ctx.quadraticCurveTo(106, -138, 48, -206);
  ctx.closePath();
  ctx.fill();

  // Armored sovereign torso, broad sculpted pauldrons & pleated battle skirt
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-58, -48);
  ctx.lineTo(-42, -132);
  ctx.lineTo(-68, -172);
  ctx.lineTo(-56, -214);
  ctx.lineTo(-20, -228);
  ctx.lineTo(20, -228);
  ctx.lineTo(56, -214);
  ctx.lineTo(68, -172);
  ctx.lineTo(42, -132);
  ctx.lineTo(58, -48);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(8, -228);
  ctx.lineTo(20, -228);
  ctx.lineTo(56, -214);
  ctx.lineTo(68, -172);
  ctx.lineTo(42, -132);
  ctx.lineTo(58, -48);
  ctx.lineTo(8, -48);
  ctx.closePath();
  ctx.fill();

  // Sculpted armored helmeted head & tall spiked imperial crown
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-19, -264, 38, 38);
  ctx.beginPath();
  ctx.moveTo(-24, -262);
  ctx.lineTo(-28, -290);
  ctx.lineTo(-12, -278);
  ctx.lineTo(0, -304);
  ctx.lineTo(12, -278);
  ctx.lineTo(28, -290);
  ctx.lineTo(24, -262);
  ctx.closePath();
  ctx.fill();

  // Soaring imperial halberd / scepter held upright on the right
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(82, -318, 7, 272);
  ctx.beginPath();
  ctx.moveTo(85.5, -342);
  ctx.lineTo(74, -308);
  ctx.lineTo(97, -308);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(89, -294);
  ctx.quadraticCurveTo(116, -280, 108, -244);
  ctx.lineTo(89, -256);
  ctx.closePath();
  ctx.fill();

  // Brass waist belt, chest medallion & pauldron rim highlights
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-42, -132);
  ctx.lineTo(42, -132);
  ctx.moveTo(-56, -214);
  ctx.lineTo(-20, -228);
  ctx.moveTo(-28, -290);
  ctx.lineTo(-12, -278);
  ctx.lineTo(0, -304);
  ctx.stroke();

  // True arched ceremonial gateway carved through the dais center
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-24, baseY);
    ctx.lineTo(-24, -2);
    ctx.arc(0, -2, 24, Math.PI, Math.PI * 2);
    ctx.lineTo(24, baseY);
    ctx.closePath();
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// BONUS 3. LION COLOSSUS — Crowned Guardian Lion Marble Monument
// ---------------------------------------------------------------------------
function drawLionStatueMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Monumental colonnaded marble temple pedestal
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-204, -18, 408, baseY + 18);
  ctx.fillRect(-156, -42, 312, 26);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(16, -18, 188, baseY + 18);
  ctx.fillRect(16, -42, 140, 26);

  withCutout(ctx, () => {
    for (const ax of [-126, -64, 0, 64, 126]) {
      ctx.beginPath();
      ctx.moveTo(ax - 15, baseY);
      ctx.lineTo(ax - 15, -2);
      ctx.arc(ax, -2, 15, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 15, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Noble seated guardian lion statue carved in commanding profile facing right
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-124, -42); // coiled tail & haunch base
  ctx.quadraticCurveTo(-136, -112, -96, -148);
  ctx.quadraticCurveTo(-68, -172, -32, -166);
  ctx.quadraticCurveTo(4, -214, 28, -264); // sweeping mane crest
  ctx.lineTo(74, -274); // noble brow
  ctx.lineTo(106, -242); // squared royal snout
  ctx.lineTo(102, -212);
  ctx.lineTo(76, -198); // chin mane tuft
  ctx.lineTo(94, -146); // broad heroic chest
  ctx.lineTo(116, -42); // stout front paw anchor
  ctx.lineTo(74, -42);
  ctx.lineTo(54, -112);
  ctx.lineTo(-42, -96);
  ctx.lineTo(-56, -42);
  ctx.closePath();
  ctx.fill();

  // Hollow sculptural arch between forelegs and seated flank
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-46, -42);
    ctx.lineTo(-34, -92);
    ctx.quadraticCurveTo(10, -112, 46, -90);
    ctx.lineTo(58, -42);
    ctx.closePath();
    ctx.fill();
  });

  // Sculpted angular shaded haunch & shoulder facets
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(-124, -42);
  ctx.quadraticCurveTo(-112, -108, -74, -138);
  ctx.lineTo(-42, -96);
  ctx.lineTo(-56, -42);
  ctx.closePath();
  ctx.fill();

  // Regal curved sculpted tail monument rising behind the haunch
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-114, -64);
  ctx.bezierCurveTo(-188, -112, -184, -206, -124, -228);
  ctx.stroke();
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(-118, -228, 12, 0, Math.PI * 2);
  ctx.fill();

  // Layered brass solar diadem crown crowning the lion's brow
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(28, -264);
  ctx.lineTo(22, -304);
  ctx.lineTo(44, -284);
  ctx.lineTo(58, -318);
  ctx.lineTo(72, -284);
  ctx.lineTo(88, -298);
  ctx.lineTo(76, -268);
  ctx.closePath();
  ctx.fill();

  // Sunlit mane collar & brow ridge highlight
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-32, -166);
  ctx.quadraticCurveTo(4, -214, 28, -264);
  ctx.lineTo(74, -274);
  ctx.moveTo(-156, -42);
  ctx.lineTo(24, -42);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

// ---------------------------------------------------------------------------
// BONUS 4. DRAGON COLOSSUS — Coiled Bronze & Stone Sky-Dragon Statue
// ---------------------------------------------------------------------------
function drawDragonStatueMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped temple dragon-gate pedestal
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-176, -12, 352, baseY + 12);
  ctx.fillRect(-122, -38, 244, 28);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(10, -12, 166, baseY + 12);
  ctx.fillRect(10, -38, 112, 28);

  // Central carved stone pillar supporting the coiled dragon sculpture
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-26, -242, 52, 206);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(4, -242, 22, 206);

  // Sweeping S-coiled bronze dragon body winding skyward around the pillar
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-98, -38);
  ctx.bezierCurveTo(-148, -112, 134, -108, 102, -172);
  ctx.bezierCurveTo(74, -228, -112, -206, -54, -264);
  ctx.quadraticCurveTo(-16, -296, 26, -282);
  ctx.stroke();

  // Inner coil dorsal highlight ridge
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-104, -56);
  ctx.bezierCurveTo(-142, -118, 116, -116, 94, -172);
  ctx.stroke();

  // Sculpted fierce dragon head facing right toward a forged brass celestial pearl
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(14, -298);
  ctx.lineTo(74, -296); // long snout
  ctx.lineTo(94, -278); // brow flare
  ctx.lineTo(66, -262); // lower jaw
  ctx.lineTo(22, -268);
  ctx.closePath();
  ctx.fill();

  // Twin swept-back bronze antlers & horn crest
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(18, -296);
  ctx.quadraticCurveTo(-24, -334, -72, -336);
  ctx.moveTo(30, -296);
  ctx.quadraticCurveTo(-4, -326, -34, -338);
  ctx.stroke();

  // Jaw fang recess & pedestal arch sky cutouts
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-26, baseY);
    ctx.lineTo(-26, -4);
    ctx.arc(0, -4, 26, Math.PI, Math.PI * 2);
    ctx.lineTo(26, baseY);
    ctx.closePath();
    ctx.fill();
  });

  // Sculpted brass ring pearl poised before the dragon's snout
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(146, -274, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(146, -274, 10, 0, Math.PI * 2);
  ctx.fill();
  // Supporting slender brass rod linking pearl ring cleanly to base
  ctx.fillRect(143, -246, 6, 236);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
}

// ---------------------------------------------------------------------------
// BONUS 5. STEAMPUNK CITADEL — Clockwork Gear Foundry, Stacks & Moored Airship
// ---------------------------------------------------------------------------
function drawSteampunkMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Giant interlocking toothed brass clockwork gear behind the main foundry
  const drawGear = (cx: number, cy: number, outerR: number, innerR: number, teeth: number) => {
    ctx.fillStyle = p.mainFill;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.82) / teeth) * Math.PI * 2;
      const rIn = innerR + 12;
      if (i === 0) ctx.moveTo(cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn);
      else ctx.lineTo(cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn);
      ctx.lineTo(cx + Math.cos(a1) * outerR, cy + Math.sin(a1) * outerR);
      ctx.lineTo(cx + Math.cos(a2) * outerR, cy + Math.sin(a2) * outerR);
      ctx.lineTo(cx + Math.cos(a3) * rIn, cy + Math.sin(a3) * rIn);
    }
    ctx.closePath();
    ctx.fill();

    // True hollow spoke sectors showing live sky through the turning brass wheel
    withCutout(ctx, () => {
      for (let i = 0; i < 6; i++) {
        const aStart = (i / 6) * Math.PI * 2 + 0.16;
        const aEnd = ((i + 1) / 6) * Math.PI * 2 - 0.16;
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, aStart, aEnd);
        ctx.arc(cx, cy, innerR * 0.38, aEnd, aStart, true);
        ctx.closePath();
        ctx.fill();
      }
    });

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 6, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawGear(-98, -148, 92, 66, 14);
  drawGear(148, -102, 56, 38, 10);

  // Heavy riveted brick-and-iron arched foundry base
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-206, -98, 412, baseY + 98);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(36, -98, 170, baseY + 98);

  // Twin tapered smokestack spires with riveted collars
  for (const [sx, topY] of [
    [-162, -264],
    [138, -242],
  ]) {
    ctx.fillStyle = sx > 0 ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sx - 20, -96);
    ctx.lineTo(sx - 12, topY);
    ctx.lineTo(sx + 12, topY);
    ctx.lineTo(sx + 20, -96);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(sx - 17, topY, 34, 9);
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx - 16, topY + 42);
    ctx.lineTo(sx + 16, topY + 42);
    ctx.moveTo(sx - 18, topY + 86);
    ctx.lineTo(sx + 18, topY + 86);
    ctx.stroke();
  }

  // Central domed copper clock-tower & mooring mast spire
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-46, -228, 92, 134);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(8, -228, 38, 134);
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(0, -228, 48, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-3.5, -334, 7, 68);

  // Moored rigid brass dirigible airship tethered gracefully on upper right
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.ellipse(98, -286, 68, 26, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(148, -296);
  ctx.lineTo(176, -314);
  ctx.lineTo(176, -264);
  ctx.lineTo(148, -278);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(78, -258, 34, 12);
  // Crisp taut mooring cable to the central dome spire
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -314);
  ctx.lineTo(32, -284);
  ctx.stroke();

  // Vaulted foundry arches & glowing round clock-face sky cutouts
  withCutout(ctx, () => {
    for (const ax of [-126, -42, 42, 126]) {
      ctx.beginPath();
      ctx.moveTo(ax - 18, baseY);
      ctx.lineTo(ax - 18, -32);
      ctx.arc(ax, -32, 18, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 18, baseY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, -172, 24, 0, Math.PI * 2);
    ctx.fill();
  });
  // Clock-tower hands sculpted inside the open clock cutout
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -172);
  ctx.lineTo(0, -190);
  ctx.moveTo(0, -172);
  ctx.lineTo(14, -168);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// BONUS 6. PHOENIX COLOSSUS — Rising Brass & Marble Phoenix Monument
// ---------------------------------------------------------------------------
function drawPhoenixStatueMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Tiered classical marble rotunda altar base
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-168, -14, 336, baseY + 14);
  ctx.fillRect(-104, -52, 208, 40);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(10, -14, 158, baseY + 14);
  ctx.fillRect(10, -52, 94, 40);

  withCutout(ctx, () => {
    for (const ax of [-64, 0, 64]) {
      ctx.beginPath();
      ctx.moveTo(ax - 16, baseY);
      ctx.lineTo(ax - 16, -8);
      ctx.arc(ax, -8, 16, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 16, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Sculpted brass urn basin cradling the rising phoenix statue
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-64, -98);
  ctx.quadraticCurveTo(-56, -52, -32, -52);
  ctx.lineTo(32, -52);
  ctx.quadraticCurveTo(56, -52, 64, -98);
  ctx.closePath();
  ctx.fill();

  // Dramatic soaring chevron-carved brass phoenix wings
  for (const sign of [-1, 1] as const) {
    ctx.fillStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sign * 14, -142);
    ctx.lineTo(sign * 102, -264);
    ctx.lineTo(sign * 212, -304);
    ctx.lineTo(sign * 176, -242);
    ctx.lineTo(sign * 198, -214);
    ctx.lineTo(sign * 146, -182);
    ctx.lineTo(sign * 158, -148);
    ctx.lineTo(sign * 78, -124);
    ctx.lineTo(sign * 24, -104);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sign * 18, -148);
    ctx.lineTo(sign * 102, -264);
    ctx.lineTo(sign * 208, -302);
    ctx.stroke();
  }

  // Sweeping sculpted tail-plume strut arcs rising gracefully behind the basin
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -184, 128, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();

  // Regal phoenix torso, curved skyward neck, sharp beak & crown crest plumes
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-22, -98);
  ctx.quadraticCurveTo(-24, -188, -12, -252);
  ctx.lineTo(-26, -288);
  ctx.lineTo(-8, -274);
  ctx.lineTo(0, -332);
  ctx.lineTo(10, -276);
  ctx.lineTo(28, -296);
  ctx.lineTo(16, -252);
  ctx.lineTo(36, -242); // proud forward beak
  ctx.lineTo(16, -228);
  ctx.quadraticCurveTo(26, -172, 22, -98);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// BONUS 7. GREEK GODDESS COLOSSUS — Draped Marble Statue with Spear & Shield
// ---------------------------------------------------------------------------
function drawGreekGoddessMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Stepped classical Doric marble temple plinth
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-176, -14, 352, baseY + 14);
  ctx.fillRect(-124, -52, 248, 40);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -14, 162, baseY + 14);
  ctx.fillRect(14, -52, 110, 40);

  withCutout(ctx, () => {
    for (const ax of [-104, -52, 0, 52, 104]) {
      ctx.beginPath();
      ctx.moveTo(ax - 12, baseY);
      ctx.lineTo(ax - 12, -8);
      ctx.arc(ax, -8, 12, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 12, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Grand sculpted crescent laurel halo arch framing the goddess against the sky
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -196, 112, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Flowing pleated peplos marble robe & sweeping shoulder mantle
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-64, -52);
  ctx.quadraticCurveTo(-56, -138, -42, -222);
  ctx.lineTo(-68, -210);
  ctx.lineTo(-76, -142);
  ctx.lineTo(-48, -142);
  ctx.lineTo(-34, -228);
  ctx.lineTo(36, -228);
  ctx.lineTo(54, -146);
  ctx.quadraticCurveTo(60, -96, 68, -52);
  ctx.closePath();
  ctx.fill();

  // Shaded right half & fluted robe drape highlights
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(4, -228);
  ctx.lineTo(36, -228);
  ctx.lineTo(54, -146);
  ctx.quadraticCurveTo(60, -96, 68, -52);
  ctx.lineTo(4, -52);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 1.9;
  for (const fx of [-38, -22, -8, 18, 34]) {
    ctx.beginPath();
    ctx.moveTo(fx * 0.72, -206);
    ctx.lineTo(fx, -54);
    ctx.stroke();
  }

  // Draped chiton waist girdle & diagonal aegis sash
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-36, -184);
  ctx.lineTo(38, -184);
  ctx.moveTo(-32, -224);
  ctx.lineTo(34, -186);
  ctx.stroke();

  // Left arm extending smoothly behind a grand bronze hoplite shield
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(82, -134, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.arc(82, -134, 52, -Math.PI * 0.45, Math.PI * 0.55);
  ctx.closePath();
  ctx.fill();

  withCutout(ctx, () => {
    // Clean concentric shield ring cutouts so the sky catches the emblem
    ctx.beginPath();
    ctx.arc(82, -134, 34, 0, Math.PI * 2);
    ctx.fill();
  });
  // Solid sculpted shield boss star inside the hollow emblem
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(82, -134, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(82, -168);
  ctx.lineTo(82, -100);
  ctx.moveTo(48, -134);
  ctx.lineTo(116, -134);
  ctx.stroke();

  // Raised right arm gripping towering vertical gilded spear
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-36, -218);
  ctx.lineTo(-92, -248);
  ctx.lineTo(-102, -234);
  ctx.lineTo(-42, -198);
  ctx.closePath();
  ctx.fill();

  // Towering spear shaft & flared triangular blade (y: -346..-52)
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-98, -322, 6, 270);
  ctx.beginPath();
  ctx.moveTo(-95, -348);
  ctx.lineTo(-108, -310);
  ctx.lineTo(-95, -302);
  ctx.lineTo(-82, -310);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-95, -348);
  ctx.lineTo(-95, -52);
  ctx.stroke();

  // Regal sculpted head, classical neck, & high crested Corinthian helm
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-10, -252, 20, 26);
  ctx.beginPath();
  ctx.ellipse(0, -268, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tall sweeping Corinthian helmet crest
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-18, -280);
  ctx.quadraticCurveTo(-24, -318, -4, -330);
  ctx.quadraticCurveTo(22, -334, 40, -296);
  ctx.lineTo(24, -278);
  ctx.quadraticCurveTo(10, -300, -4, -292);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -282);
  ctx.quadraticCurveTo(0, -332, 38, -298);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// BONUS 8. GRAND CATHEDRAL — Twin-Tower Gothic Facade, Rose Window & Buttresses
// ---------------------------------------------------------------------------
function drawCathedralMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Outer flying buttress piers supporting the cathedral nave
  for (const sign of [-1, 1] as const) {
    ctx.fillStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.fillRect(sign * 194 - 14, -142, 28, baseY + 142);
    // Pinnacle cap on outer buttress pier
    ctx.beginPath();
    ctx.moveTo(sign * 194 - 16, -142);
    ctx.lineTo(sign * 194, -196);
    ctx.lineTo(sign * 194 + 16, -142);
    ctx.closePath();
    ctx.fill();

    // Twin sweeping flying buttress arch ribs spanning to the bell towers
    ctx.strokeStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(sign * 194, -124);
    ctx.quadraticCurveTo(sign * 174, -158, sign * 150, -168);
    ctx.moveTo(sign * 194, -68);
    ctx.quadraticCurveTo(sign * 172, -102, sign * 150, -112);
    ctx.stroke();
  }

  // Broad lower Gothic facade body spanning between the twin bell towers
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-156, -154, 312, baseY + 154);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -154, 142, baseY + 154);

  // Central pointed nave gable & soaring open crossing flèche spire
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-64, -154);
  ctx.lineTo(0, -222);
  ctx.lineTo(64, -154);
  ctx.closePath();
  ctx.fill();

  // Tall needle crossing spire rising cleanly to -352
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-16, -198);
  ctx.lineTo(-4, -342);
  ctx.lineTo(0, -354);
  ctx.lineTo(4, -342);
  ctx.lineTo(16, -198);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-11, -322, 22, 3.5);
  ctx.fillRect(-2, -356, 4, 22);

  // Twin soaring Gothic west bell towers with stepped gables & slender spires
  for (const sign of [-1, 1] as const) {
    const tx = sign * 108;
    ctx.fillStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.fillRect(tx - 48, -264, 96, 114);
    // Stepped corner pinnacles
    for (const px of [tx - 42, tx + 42]) {
      ctx.beginPath();
      ctx.moveTo(px - 8, -264);
      ctx.lineTo(px, -310);
      ctx.lineTo(px + 8, -264);
      ctx.closePath();
      ctx.fill();
    }
    // Central tower spire
    ctx.beginPath();
    ctx.moveTo(tx - 32, -264);
    ctx.lineTo(tx, -326);
    ctx.lineTo(tx + 32, -264);
    ctx.closePath();
    ctx.fill();

    // Crisp vertical buttress ribs & cornice band
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx - 48, -154);
    ctx.lineTo(tx + 48, -154);
    ctx.moveTo(tx - 48, -206);
    ctx.lineTo(tx + 48, -206);
    ctx.stroke();
  }

  // True transparent sky cutouts: Rose Window, triple Gothic portals & tall lancets
  withCutout(ctx, () => {
    // Iconic central rose window
    ctx.beginPath();
    ctx.arc(0, -108, 34, 0, Math.PI * 2);
    ctx.fill();

    // Triple pointed cathedral portal arches
    for (const [px, pw, ph] of [
      [-64, 20, 56],
      [0, 30, 82],
      [64, 20, 56],
    ]) {
      ctx.beginPath();
      ctx.moveTo(px - pw, baseY);
      ctx.lineTo(px - pw, baseY - ph + 24);
      ctx.quadraticCurveTo(px - pw * 0.5, baseY - ph - 6, px, baseY - ph - 14);
      ctx.quadraticCurveTo(px + pw * 0.5, baseY - ph - 6, px + pw, baseY - ph + 24);
      ctx.lineTo(px + pw, baseY);
      ctx.closePath();
      ctx.fill();
    }

    // Tall paired lancet bell-tower sky openings
    for (const sign of [-1, 1] as const) {
      const tx = sign * 108;
      for (const lx of [tx - 17, tx + 17]) {
        ctx.beginPath();
        ctx.moveTo(lx - 9, -172);
        ctx.lineTo(lx - 9, -238);
        ctx.quadraticCurveTo(lx, -258, lx + 9, -238);
        ctx.lineTo(lx + 9, -172);
        ctx.closePath();
        ctx.fill();
      }
      // Mid-tier tower lancets
      ctx.beginPath();
      ctx.moveTo(tx - 13, -64);
      ctx.lineTo(tx - 13, -132);
      ctx.quadraticCurveTo(tx, -150, tx + 13, -132);
      ctx.lineTo(tx + 13, -64);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Delicate wheel-tracery spokes sculpted inside the hollow rose window
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -108, 12, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, -108 + Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * 34, -108 + Math.sin(a) * 34);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// BONUS 9. GIANT SKELETON — Monumental Titan Skull, Spine & Ribcage Relic
// ---------------------------------------------------------------------------
function drawGiantSkeletonMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Carved terraced stone reliquary plinth anchoring the giant remains
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-208, -8, 416, baseY + 8);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(18, -8, 190, baseY + 8);

  // Towering articulated vertebral spine column rising up to the skull
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-14, -228, 28, baseY + 228);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(2, -228, 12, baseY + 228);
  for (let vy = -196; vy <= -20; vy += 28) {
    ctx.fillStyle = p.mainFill;
    ctx.fillRect(-22, vy, 44, 12);
  }

  // Broad sweeping monumental ribcage arches curving boldly outward on both sides
  for (const sign of [-1, 1] as const) {
    const ribDefs: readonly [number, number, number][] = [
      [-186, 134, -158],
      [-152, 152, -118],
      [-118, 146, -82],
      [-84, 128, -48],
      [-50, 98, -16],
    ];
    for (const [startY, reachX, endY] of ribDefs) {
      ctx.strokeStyle = sign > 0 ? p.shadeFill : p.mainFill;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sign * 10, startY);
      ctx.bezierCurveTo(
        sign * reachX * 0.72,
        startY - 22,
        sign * reachX,
        startY + 42,
        sign * reachX * 0.62,
        endY + 28
      );
      ctx.stroke();

      ctx.strokeStyle = p.rimFill;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sign * 14, startY - 4);
      ctx.bezierCurveTo(
        sign * reachX * 0.7,
        startY - 26,
        sign * reachX * 0.96,
        startY + 34,
        sign * reachX * 0.64,
        endY + 22
      );
      ctx.stroke();
    }
    ctx.lineCap = 'butt';

    // Colossal upper clavicle & curved shoulder scapula ridge
    ctx.fillStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sign * 12, -206);
    ctx.lineTo(sign * 136, -214);
    ctx.lineTo(sign * 148, -196);
    ctx.lineTo(sign * 12, -184);
    ctx.closePath();
    ctx.fill();
  }

  // Towering raised skeletal giant arm emerging sharply on the left side
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-134, -206);
  ctx.lineTo(-182, -118);
  ctx.lineTo(-208, -238);
  ctx.lineTo(-190, -242);
  ctx.lineTo(-168, -148);
  ctx.lineTo(-120, -204);
  ctx.closePath();
  ctx.fill();
  // Spreading skeletal hand fingers reaching upward
  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  for (const [fx, fy] of [
    [-222, -268],
    [-208, -288],
    [-192, -286],
    [-178, -268],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-199, -238);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // Massive ancient titan skull rising majestically at the crown (-334..-202)
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-58, -262);
  ctx.quadraticCurveTo(-66, -328, 0, -334);
  ctx.quadraticCurveTo(66, -328, 58, -262);
  ctx.lineTo(42, -242);
  ctx.lineTo(36, -212);
  ctx.lineTo(-36, -212);
  ctx.lineTo(-42, -242);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(4, -334);
  ctx.quadraticCurveTo(66, -328, 58, -262);
  ctx.lineTo(42, -242);
  ctx.lineTo(36, -212);
  ctx.lineTo(4, -212);
  ctx.closePath();
  ctx.fill();

  // Monumental swept carved brow horns flanking the titan skull
  for (const sign of [-1, 1] as const) {
    ctx.fillStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.beginPath();
    ctx.moveTo(sign * 48, -294);
    ctx.quadraticCurveTo(sign * 92, -314, sign * 108, -346);
    ctx.quadraticCurveTo(sign * 88, -288, sign * 54, -270);
    ctx.closePath();
    ctx.fill();
  }

  // True transparent sky cutouts: deep hollow eye sockets, nasal cavity & jaw slits
  withCutout(ctx, () => {
    for (const sign of [-1, 1] as const) {
      ctx.beginPath();
      ctx.ellipse(sign * 24, -272, 16, 18, sign * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hollow triangular nasal bridge cavity
    ctx.beginPath();
    ctx.moveTo(0, -258);
    ctx.lineTo(-9, -238);
    ctx.lineTo(9, -238);
    ctx.closePath();
    ctx.fill();
    // Carved vertical tooth gaps along lower mandible
    for (const tx of [-22, -11, 0, 11, 22]) {
      ctx.fillRect(tx - 2.5, -226, 5, 16);
    }
  });

  // Sunlit brow & cheekbone highlight strokes
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -282, 54, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// BONUS 10. GIANT HAND — Monumental Sculpted Hand Emerging from Earth
// ---------------------------------------------------------------------------
function drawGiantHandMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Fractured stepped monolithic stone base cradling the emerging wrist
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-210, baseY);
  ctx.lineTo(-194, -14);
  ctx.lineTo(-136, -6);
  ctx.lineTo(-104, -34);
  ctx.lineTo(-42, -18);
  ctx.lineTo(28, -32);
  ctx.lineTo(96, -12);
  ctx.lineTo(156, -26);
  ctx.lineTo(212, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(16, baseY);
  ctx.lineTo(28, -32);
  ctx.lineTo(96, -12);
  ctx.lineTo(156, -26);
  ctx.lineTo(212, baseY);
  ctx.closePath();
  ctx.fill();

  // Monumental forearm, wrist cuff & broad sculpted open palm reaching skyward
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-74, baseY);
  ctx.lineTo(-68, -96);
  ctx.quadraticCurveTo(-92, -138, -92, -184);
  ctx.lineTo(-66, -206);
  ctx.lineTo(86, -196);
  ctx.quadraticCurveTo(96, -142, 74, -88);
  ctx.lineTo(68, baseY);
  ctx.closePath();
  ctx.fill();

  // Shaded right edge of palm and wrist for dramatic 3D form
  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(6, baseY);
  ctx.lineTo(14, -200);
  ctx.lineTo(86, -196);
  ctx.quadraticCurveTo(96, -142, 74, -88);
  ctx.lineTo(68, baseY);
  ctx.closePath();
  ctx.fill();

  // Subtle carved brass wrist cuff band separating forearm from the palm
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-70, -68);
  ctx.quadraticCurveTo(2, -56, 72, -68);
  ctx.stroke();

  // Five distinct articulated monumental fingers spreading boldly against open sky
  const drawFinger = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    wBase: number,
    wTip: number,
    shaded: boolean
  ) => {
    ctx.strokeStyle = shaded ? p.shadeFill : p.mainFill;
    ctx.lineWidth = wBase;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.lineWidth = wTip;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Knuckle joint ridge highlight
    ctx.strokeStyle = p.rimFill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1 - wTip * 0.42, y1);
    ctx.lineTo(x1 + wTip * 0.42, y1);
    ctx.stroke();
  };

  // Thumb sweeping powerfully outward left
  drawFinger(-78, -118, -126, -158, -156, -204, 34, 26, false);
  // Index finger reaching high left-center
  drawFinger(-64, -196, -80, -264, -88, -324, 30, 22, false);
  // Middle finger soaring tallest center
  drawFinger(-12, -202, -16, -278, -12, -346, 32, 23, false);
  // Ring finger arcing gracefully right-center
  drawFinger(38, -198, 56, -264, 72, -318, 29, 21, true);
  // Pinky finger extending lower right
  drawFinger(76, -182, 114, -226, 138, -266, 25, 18, true);

  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  // Sculpted sunlit palm crease arcs & outer silhouette rim lines
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-58, -154);
  ctx.quadraticCurveTo(-10, -138, 42, -162);
  ctx.moveTo(-46, -104);
  ctx.quadraticCurveTo(-16, -124, 8, -168);
  ctx.stroke();

  // Open geometric sky-ring medallion inset at wrist plinth center
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -12, 16, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// BONUS 11. ATLAS ASTROLABE — Kneeling Titan Bearing a Celestial Sphere
// ---------------------------------------------------------------------------
function drawAtlasSphereMonument(ctx: CanvasRenderingContext2D, p: MonumentPalette): void {
  const baseY = 40;

  // Tiered classical marble rotunda plinth
  ctx.fillStyle = p.mainFill;
  ctx.fillRect(-178, -14, 356, baseY + 14);
  ctx.fillRect(-124, -46, 248, 34);
  ctx.fillStyle = p.shadeFill;
  ctx.fillRect(14, -14, 164, baseY + 14);
  ctx.fillRect(14, -46, 110, 34);

  withCutout(ctx, () => {
    for (const ax of [-86, -28, 28, 86]) {
      ctx.beginPath();
      ctx.moveTo(ax - 14, baseY);
      ctx.lineTo(ax - 14, -6);
      ctx.arc(ax, -6, 14, Math.PI, Math.PI * 2);
      ctx.lineTo(ax + 14, baseY);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Heroic kneeling Atlas titan figure bracing the globe overhead
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.moveTo(-64, -46); // grounded left foot
  ctx.lineTo(-42, -108); // raised knee & thigh
  ctx.lineTo(-14, -148); // torso spine
  ctx.lineTo(28, -156); // broad forward shoulders
  ctx.lineTo(44, -98); // kneeling thigh
  ctx.lineTo(68, -46); // braced right knee/shin
  ctx.lineTo(18, -46);
  ctx.lineTo(12, -88);
  ctx.lineTo(-22, -88);
  ctx.lineTo(-26, -46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.shadeFill;
  ctx.beginPath();
  ctx.moveTo(4, -152);
  ctx.lineTo(28, -156);
  ctx.lineTo(44, -98);
  ctx.lineTo(68, -46);
  ctx.lineTo(18, -46);
  ctx.lineTo(12, -88);
  ctx.lineTo(4, -88);
  ctx.closePath();
  ctx.fill();

  // Bowed titan head tucked beneath the armillary globe
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.ellipse(2, -162, 16, 18, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Twin curved muscular arms lifting upward around the lower celestial globe
  for (const sign of [-1, 1] as const) {
    ctx.strokeStyle = sign > 0 ? p.shadeFill : p.mainFill;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sign * 26, -146);
    ctx.lineTo(sign * 88, -172);
    ctx.lineTo(sign * 78, -228);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  // Towering hollow celestial astrolabe / armillary sphere (cy = -256, r = 84)
  const cy = -256;
  const r = 84;
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Hollow the interior cleanly so sky pours through the monumental rings
  withCutout(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, cy, r - 12, 0, Math.PI * 2);
    ctx.fill();
  });

  // Crossed armillary meridian arcs, tilted ecliptic band & polar spire
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(0, cy, r - 6, 30, -0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, cy, 42, r - 6, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = p.mainFill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-r + 4, cy);
  ctx.lineTo(r - 4, cy);
  ctx.moveTo(0, cy - r - 12);
  ctx.lineTo(0, cy + r);
  ctx.stroke();

  // Central gilded celestial sun-node orb suspended inside the astrolabe
  ctx.fillStyle = p.mainFill;
  ctx.beginPath();
  ctx.arc(0, cy, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.rimFill;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, cy, 26, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Renders one towering, atmospheric mist-silhouette monument for all 48 realms
 * plus 11 mixed bonus colossal statues & monuments.
 * Drawn strictly behind 100% opaque far mountains so foreground peaks mask foundations cleanly.
 */
export const MONUMENT_STAGE_DURATION_TICKS = 45 * 60; // 2,700 ticks = 45 seconds at 60 FPS
export const MONUMENT_FADE_TICKS = 300; // 5s smooth fade in & 5s fade out

export function computeLandmarkPresence(
  tick: number,
  worldWidth: number,
  isTitle = false
): { centerX: number; fade: number; sinkOffset: number } {
  if (isTitle) {
    return {
      centerX: worldWidth * 0.54 + Math.sin(tick * 0.0016) * 14,
      fade: 0.94,
      sinkOffset: 0,
    };
  }
  const phaseTicks =
    ((tick % MONUMENT_STAGE_DURATION_TICKS) + MONUMENT_STAGE_DURATION_TICKS) %
    MONUMENT_STAGE_DURATION_TICKS;
  const u = phaseTicks / MONUMENT_STAGE_DURATION_TICKS;
  // Slow majestic drift across the center horizon (60% -> 40%) over 45 seconds
  const centerX = worldWidth * 0.6 + (worldWidth * 0.4 - worldWidth * 0.6) * u;
  const fadeSpan = MONUMENT_FADE_TICKS / MONUMENT_STAGE_DURATION_TICKS; // 5s fade in, 35s full hold, 5s fade out
  const fadeIn = smootherstep(u / fadeSpan);
  const fadeOut = smootherstep((1 - u) / fadeSpan);
  const fade = Math.min(fadeIn, fadeOut);
  const sinkOffset = (1 - fade) * 20;
  return { centerX, fade, sinkOffset };
}

export function drawColossalLandmark(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  tick: number,
  biome: ActiveBiome,
  isTitle = false,
  seed = 0,
  runScore = 0
): void {
  const arch = biome.architecture;
  if (!SUPPORTED_REALMS.has(arch)) return;

  const stage = Math.floor(Math.max(0, tick) / MONUMENT_STAGE_DURATION_TICKS);
  const landmarkId: ColossalLandmarkId = isTitle
    ? arch
    : resolveColossalLandmarkId(stage, seed, arch, runScore);

  // Lifted slightly above mountain troughs so towering crowns stand boldly half-sky tall
  // while 100% opaque far mountains cleanly overlap the lower foundations.
  const baseY = 552;
  const approxHeight = 356;
  const topY = baseY - approxHeight;

  const { centerX, fade, sinkOffset } = computeLandmarkPresence(tick, worldWidth, isTitle);

  if (fade <= 0.005) return;

  const effectiveBaseY = baseY + sinkOffset;

  // Keep height half-sky on every viewport; gently scale width on narrow phones
  const scaleX = Math.max(0.84, Math.min(1.12, worldWidth / 390));
  const scaleY = 1.06;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const buffer = getOffscreenBuffer(dpr);
  const drawTarget = buffer ? buffer.ctx : ctx;
  const clampedDpr = buffer ? cachedOffDpr : 1;

  if (buffer) {
    const monumentKey = `${landmarkId}|${clampedDpr}|${quantizeRgbKey(biome.palette.mid)}|${quantizeRgbKey(biome.palette.landFar)}|${quantizeRgbKey(biome.palette.landNear)}`;
    if (cachedMonumentKey === monumentKey) {
      // Cache hit: blit finished mist-masked monument in one drawImage call
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(centerX, effectiveBaseY);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(buffer.canvas, -BUFFER_ORIGIN_X, -BUFFER_ORIGIN_Y, BUFFER_W, BUFFER_H);
      ctx.restore();
      return;
    }
    cachedMonumentKey = monumentKey;
    drawTarget.save();
    drawTarget.setTransform(1, 0, 0, 1, 0, 0);
    drawTarget.clearRect(0, 0, buffer.canvas.width, buffer.canvas.height);
    drawTarget.setTransform(clampedDpr, 0, 0, clampedDpr, 0, 0);
    drawTarget.globalCompositeOperation = 'source-over';
    drawTarget.globalAlpha = 1;
    drawTarget.lineCap = 'butt';
    drawTarget.lineJoin = 'miter';
    drawTarget.translate(BUFFER_ORIGIN_X, BUFFER_ORIGIN_Y);
  } else {
    drawTarget.save();
    drawTarget.globalAlpha = fade * 0.52;
    drawTarget.translate(centerX, effectiveBaseY);
    drawTarget.scale(scaleX, scaleY);
  }

  const palette = buildOpaquePalette(drawTarget, biome, topY - baseY, 44);

  switch (landmarkId) {
    // Group 1 (1–10)
    case 'pagoda':
      drawChinaPagoda(drawTarget, palette);
      break;
    case 'egypt_pyramids':
      drawEgyptMonument(drawTarget, palette);
      break;
    case 'mayan_aztec':
      drawMayanMonument(drawTarget, palette);
      break;
    case 'greek_temples':
      drawGreekMonument(drawTarget, palette);
      break;
    case 'angkor_jungle':
      drawAngkorMonument(drawTarget, palette);
      break;
    case 'nordic_fjords':
      drawNordicMonument(drawTarget, palette);
      break;
    case 'inca_andes':
      drawIncaMonument(drawTarget, palette);
      break;
    case 'petra_canyons':
      drawPetraMonument(drawTarget, palette);
      break;
    case 'indian_palaces':
      drawIndiaMonument(drawTarget, palette);
      break;
    case 'babylon_gardens':
      drawBabylonMonument(drawTarget, palette);
      break;
    // Group 2 (11–20)
    case 'roman_aqueduct':
      drawRomanMonument(drawTarget, palette);
      break;
    case 'bamboo':
      drawBambooMonument(drawTarget, palette);
      break;
    case 'shrine':
      drawKyotoToriiMonument(drawTarget, palette);
      break;
    case 'lantern_village':
      drawLanternTowerMonument(drawTarget, palette);
      break;
    case 'battleground':
      drawBattlegroundMonument(drawTarget, palette);
      break;
    case 'windmill_meadows':
      drawWindmillMonument(drawTarget, palette);
      break;
    case 'easter_moai':
      drawMoaiMonument(drawTarget, palette);
      break;
    case 'medieval_castle':
      drawCastleMonument(drawTarget, palette);
      break;
    case 'persian_oasis':
      drawPersianMonument(drawTarget, palette);
      break;
    case 'great_wall':
      drawGreatWallMonument(drawTarget, palette);
      break;
    // Group 3 (21–30)
    case 'ocean_ships':
      drawOceanShipsMonument(drawTarget, palette);
      break;
    case 'farmland_crops':
      drawFarmlandMonument(drawTarget, palette);
      break;
    case 'himalayan_monasteries':
      drawHimalayanMonument(drawTarget, palette);
      break;
    case 'bosphorus_domes':
      drawBosphorusMonument(drawTarget, palette);
      break;
    case 'venetian_lagoon':
      drawVenetianMonument(drawTarget, palette);
      break;
    case 'moroccan_kasbah':
      drawMoroccanMonument(drawTarget, palette);
      break;
    case 'polynesian_atoll':
      drawPolynesianMonument(drawTarget, palette);
      break;
    case 'mekong_village':
      drawMekongMonument(drawTarget, palette);
      break;
    case 'swiss_alps':
      drawSwissAlpsMonument(drawTarget, palette);
      break;
    case 'sahara_caravan':
      drawSaharaCaravanMonument(drawTarget, palette);
      break;
    // Group 4 (31–40)
    case 'scottish_highlands':
      drawScottishHighlandsMonument(drawTarget, palette);
      break;
    case 'ocean_dolphins':
      drawOceanWhaleMonument(drawTarget, palette);
      break;
    case 'blank_desert':
      drawGoldenDesertMonument(drawTarget, palette);
      break;
    case 'african_savanna':
      drawSavannaMonument(drawTarget, palette);
      break;
    case 'arctic_glaciers':
      drawArcticIcebergMonument(drawTarget, palette);
      break;
    case 'red_canyon':
      drawRedMesaMonument(drawTarget, palette);
      break;
    case 'misty_swamp':
      drawMistySwampMonument(drawTarget, palette);
      break;
    case 'volcanic_caldera':
      drawVolcanoMonument(drawTarget, palette);
      break;
    case 'bamboo_marsh':
      drawFloodedMarshMonument(drawTarget, palette);
      break;
    case 'autumn_valley':
      drawAutumnValleyMonument(drawTarget, palette);
      break;
    // Group 5 (41–48)
    case 'archipelago':
      drawArchipelagoMonument(drawTarget, palette);
      break;
    case 'cactus_desert':
      drawCactusDesertMonument(drawTarget, palette);
      break;
    case 'salt_flats':
      drawSaltFlatsMonument(drawTarget, palette);
      break;
    case 'redwood_forest':
      drawRedwoodForestMonument(drawTarget, palette);
      break;
    case 'basalt_stacks':
      drawBasaltStacksMonument(drawTarget, palette);
      break;
    case 'northern_taiga':
      drawNorthernTaigaMonument(drawTarget, palette);
      break;
    case 'bioluminescent_bay':
      drawBioluminescentBayMonument(drawTarget, palette);
      break;
    case 'crystal_tundra':
      drawCrystalTundraMonument(drawTarget, palette);
      break;
    // Mixed bonus colossal statues & steampunk citadel
    case 'statue_angel':
      drawAngelStatueMonument(drawTarget, palette);
      break;
    case 'statue_emperor':
      drawEmperorStatueMonument(drawTarget, palette);
      break;
    case 'statue_lion':
      drawLionStatueMonument(drawTarget, palette);
      break;
    case 'statue_dragon':
      drawDragonStatueMonument(drawTarget, palette);
      break;
    case 'statue_steampunk':
      drawSteampunkMonument(drawTarget, palette);
      break;
    case 'statue_phoenix':
      drawPhoenixStatueMonument(drawTarget, palette);
      break;
    case 'statue_greek_goddess':
      drawGreekGoddessMonument(drawTarget, palette);
      break;
    case 'monument_cathedral':
      drawCathedralMonument(drawTarget, palette);
      break;
    case 'monument_giant_skeleton':
      drawGiantSkeletonMonument(drawTarget, palette);
      break;
    case 'statue_giant_hand':
      drawGiantHandMonument(drawTarget, palette);
      break;
    case 'statue_atlas_sphere':
      drawAtlasSphereMonument(drawTarget, palette);
      break;
  }

  drawTarget.restore();

  if (buffer) {
    // Apply ONE clean vertical mist-fade mask so silhouettes dissolve softly into the sky
    // with zero double-alpha seam darkening on overlapping architecture.
    drawTarget.save();
    drawTarget.setTransform(clampedDpr, 0, 0, clampedDpr, 0, 0);
    drawTarget.globalCompositeOperation = 'destination-in';
    const mask = drawTarget.createLinearGradient(0, BUFFER_ORIGIN_Y + (topY - baseY), 0, BUFFER_ORIGIN_Y + 46);
    mask.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    mask.addColorStop(0.24, 'rgba(0, 0, 0, 0.48)');
    mask.addColorStop(0.66, 'rgba(0, 0, 0, 0.62)');
    mask.addColorStop(1, 'rgba(0, 0, 0, 0.50)');
    drawTarget.fillStyle = mask;
    drawTarget.fillRect(0, 0, BUFFER_W, BUFFER_H);
    drawTarget.restore();

    // Stamp the finished monument in ONE pass behind the 100% opaque far mountains
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(centerX, effectiveBaseY);
    ctx.scale(scaleX, scaleY);
    ctx.drawImage(buffer.canvas, -BUFFER_ORIGIN_X, -BUFFER_ORIGIN_Y, BUFFER_W, BUFFER_H);
    ctx.restore();
  }
}
