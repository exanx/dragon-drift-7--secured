import { DragonSkinId } from './types';

export type CosmeticCategory =
  | 'trails'
  | 'charms'
  | 'orbs'
  | 'skies'
  | 'chimes'
  | 'frames'
  | 'ripples';

export type ShopTab = 'coats' | CosmeticCategory | 'perks';

export type FlightTrailId =
  | 'none'
  | 'sakura_petals'
  | 'gold_ink'
  | 'jade_mist'
  | 'firefly_sparks'
  | 'starlight_ink';

export type TailCharmId =
  | 'none'
  | 'silk_tassel'
  | 'paper_lantern'
  | 'twin_ribbons'
  | 'celestial_pearl'
  | 'lantern_kite';

export type OrbThemeId =
  | 'classic'
  | 'origami_stars'
  | 'crescent_moons'
  | 'lotus_blooms'
  | 'lantern_beads'
  | 'crystal_gems';

export type SkyChoiceId =
  | 'auto'
  | 'copper_dawn'
  | 'jade_morning'
  | 'vermilion_sunset'
  | 'emerald_aurora'
  | 'lantern_amber';

export type ChimePackId =
  | 'guzheng'
  | 'bamboo_flute'
  | 'wind_chimes'
  | 'koto'
  | 'singing_bowl'
  | 'music_box';

export type AvatarFrameId =
  | 'brass'
  | 'vermilion_lacquer'
  | 'jade_carving'
  | 'moonlit_silver'
  | 'lotus_bloom'
  | 'aurora_prism';

export type RippleStyleId =
  | 'gold_ring'
  | 'ink_splash'
  | 'petal_puff'
  | 'water_drop'
  | 'spark_bloom'
  | 'moon_halo';

export interface CosmeticItem<T extends string = string> {
  id: T;
  name: string;
  subtitle: string;
  price: number;
  adStamps?: number; // Optional stamp unlock threshold (can also be bought with orbs)
  accent: string;
  secondary?: string;
}

export interface EquippedCosmetics {
  trail: FlightTrailId;
  charm: TailCharmId;
  orbTheme: OrbThemeId;
  skyChoice: SkyChoiceId;
  chimePack: ChimePackId;
  avatarFrame: AvatarFrameId;
  rippleStyle: RippleStyleId;
}

export interface OwnedCosmetics {
  trails: FlightTrailId[];
  charms: TailCharmId[];
  orbs: OrbThemeId[];
  skies: SkyChoiceId[];
  chimes: ChimePackId[];
  frames: AvatarFrameId[];
  ripples: RippleStyleId[];
}

export interface ShopDiscountState {
  dateKey: string;
  category: 'coats' | CosmeticCategory;
  itemId: string;
  percentOff: number;
}

export interface AdPerksState {
  totalAdStamps: number;
  dailyChestDate: string;
  dailyChestCount: number;
  trialCoatId: DragonSkinId | null;
  discount: ShopDiscountState | null;
}

export interface CosmeticsSaveData {
  equipped: EquippedCosmetics;
  owned: OwnedCosmetics;
  perks: AdPerksState;
}

export const DAILY_CHEST_LIMIT = 3;
export const DAILY_CHEST_REWARD_ORBS = 35;
export const DAILY_DISCOUNT_PERCENT = 30;

export const FLIGHT_TRAILS: readonly CosmeticItem<FlightTrailId>[] = [
  { id: 'none', name: 'Clear Air', subtitle: 'Pure silent sky wake', price: 0, accent: '#ffe6bc' },
  { id: 'sakura_petals', name: 'Sakura Petals', subtitle: 'Drifting blush blossoms', price: 120, accent: '#ff9ebb', secondary: '#ffe8f0' },
  { id: 'gold_ink', name: 'Golden Calligraphy', subtitle: 'Warm brushed ink strokes', price: 260, accent: '#ffd166', secondary: '#a4641f' },
  { id: 'jade_mist', name: 'Jade Mist', subtitle: 'Curling sea-jade clouds', price: 480, accent: '#6ee7d8', secondary: '#2c8f83' },
  { id: 'firefly_sparks', name: 'Firefly Sparks', subtitle: 'Floating amber lantern motes', price: 780, accent: '#ffc532', secondary: '#fff3b8' },
  { id: 'starlight_ink', name: 'Starlight Dust', subtitle: 'Violet stardust & sparkles', price: 1250, adStamps: 3, accent: '#c49aff', secondary: '#eef3ff' },
];

export const TAIL_CHARMS: readonly CosmeticItem<TailCharmId>[] = [
  { id: 'none', name: 'Natural Tip', subtitle: 'Unadorned dragon tail', price: 0, accent: '#ffe6bc' },
  { id: 'silk_tassel', name: 'Crimson Tassel', subtitle: 'Braided bell & silk fringe', price: 110, accent: '#d93838', secondary: '#ffd166' },
  { id: 'paper_lantern', name: 'Mini Lantern', subtitle: 'Glowing pocket sky lantern', price: 240, accent: '#ff9d3b', secondary: '#fff5c8' },
  { id: 'twin_ribbons', name: 'Imperial Ribbons', subtitle: 'Twin fluttering silk streamers', price: 420, accent: '#5de2c5', secondary: '#ffd166' },
  { id: 'celestial_pearl', name: 'Moon Pearl', subtitle: 'Pearl inside a brass crescent', price: 700, accent: '#e6f8ff', secondary: '#ffd98a' },
  { id: 'lantern_kite', name: 'Golden Kite', subtitle: 'Tiny diamond festival kite', price: 1100, adStamps: 2, accent: '#ffd166', secondary: '#ff6f91' },
];

export const ORB_THEMES: readonly CosmeticItem<OrbThemeId>[] = [
  { id: 'classic', name: 'Spirit Orbs', subtitle: 'Classic glowing medallions', price: 0, accent: '#ffb347', secondary: '#6ee7d8' },
  { id: 'origami_stars', name: 'Origami Stars', subtitle: 'Folded paper geometric stars', price: 140, accent: '#ffd98a', secondary: '#fff5e0' },
  { id: 'crescent_moons', name: 'Crescent Moons', subtitle: 'Tilted moon arcs & starlight', price: 300, accent: '#e4eeff', secondary: '#ffd166' },
  { id: 'lotus_blooms', name: 'Lotus Blooms', subtitle: 'Layered glowing blossoms', price: 540, accent: '#ff9ebb', secondary: '#fff2d8' },
  { id: 'lantern_beads', name: 'Glass Lanterns', subtitle: 'Mini ribbed lantern beads', price: 860, accent: '#ffaa44', secondary: '#fff6cc' },
  { id: 'crystal_gems', name: 'Sky Crystals', subtitle: 'Faceted radiant prisms', price: 1200, accent: '#8cf5e8', secondary: '#ffffff' },
];

export const SKY_CHOICES: readonly CosmeticItem<SkyChoiceId>[] = [
  { id: 'auto', name: 'Natural Cycle', subtitle: 'Classic dawn-to-night flow', price: 0, accent: '#e89582', secondary: '#2b265c' },
  { id: 'copper_dawn', name: 'Copper Dawn', subtitle: 'Start at rose-copper sunrise', price: 180, accent: '#f2b179', secondary: '#875776' },
  { id: 'jade_morning', name: 'Jade Morning', subtitle: 'Start in bright cerulean air', price: 180, accent: '#4a8eb8', secondary: '#ecd0a5' },
  { id: 'vermilion_sunset', name: 'Vermilion Sunset', subtitle: 'Start at crimson dusk', price: 380, accent: '#eb754c', secondary: '#8e385f' },
  { id: 'emerald_aurora', name: 'Emerald Aurora', subtitle: 'Start beneath teal auroras', price: 680, accent: '#5ef5b8', secondary: '#123347' },
  { id: 'lantern_amber', name: 'Amber Night', subtitle: 'Start in warm lantern night', price: 680, accent: '#c97149', secondary: '#1d1438' },
];

export const CHIME_PACKS: readonly CosmeticItem<ChimePackId>[] = [
  { id: 'guzheng', name: 'Guzheng', subtitle: 'Warm signature harp tones', price: 0, accent: '#ffd98a' },
  { id: 'bamboo_flute', name: 'Bamboo Flute', subtitle: 'Soft airy breathy melody', price: 150, accent: '#8ed8a0' },
  { id: 'wind_chimes', name: 'Glass Chimes', subtitle: 'Crisp shimmering overtones', price: 280, accent: '#a8e6ff' },
  { id: 'koto', name: 'Silk Koto', subtitle: 'Quick bright plucked notes', price: 460, accent: '#ff9ebb' },
  { id: 'singing_bowl', name: 'Singing Bowl', subtitle: 'Long calm harmonic hum', price: 740, accent: '#e6b85c' },
  { id: 'music_box', name: 'Celestial Box', subtitle: 'Sparkling high celesta bells', price: 1050, accent: '#d6b8ff' },
];

export const AVATAR_FRAMES: readonly CosmeticItem<AvatarFrameId>[] = [
  { id: 'brass', name: 'Antique Brass', subtitle: 'Classic hammered gold ring', price: 0, accent: '#d49d46', secondary: '#7d531d' },
  { id: 'vermilion_lacquer', name: 'Lacquer Seal', subtitle: 'Cinnabar red & gold rim', price: 120, accent: '#d93838', secondary: '#ffd166' },
  { id: 'jade_carving', name: 'Imperial Jade', subtitle: 'Carved celadon & gilt edge', price: 260, accent: '#48c9a9', secondary: '#e8d294' },
  { id: 'moonlit_silver', name: 'Moonlit Silver', subtitle: 'Frosted celestial silver rim', price: 480, accent: '#dbeaff', secondary: '#7a8fc7' },
  { id: 'lotus_bloom', name: 'Lotus Gold', subtitle: 'Rose-blossom royal double rim', price: 820, accent: '#ff9ebb', secondary: '#ffd98a' },
  { id: 'aurora_prism', name: 'Aurora Prism', subtitle: 'Iridescent teal-gold-violet', price: 1400, adStamps: 4, accent: '#6ee7d8', secondary: '#c49aff' },
];

export const RIPPLE_STYLES: readonly CosmeticItem<RippleStyleId>[] = [
  { id: 'gold_ring', name: 'Gold Ring', subtitle: 'Clean expanding warm circle', price: 0, accent: '#ffe9b8' },
  { id: 'ink_splash', name: 'Ink Brush', subtitle: 'Sumi-e indigo & gold brush', price: 110, accent: '#8e84c9', secondary: '#ffd98a' },
  { id: 'petal_puff', name: 'Petal Puff', subtitle: 'Blooming sakura petal ring', price: 240, accent: '#ff9ebb', secondary: '#ffe8f0' },
  { id: 'water_drop', name: 'Dew Ripple', subtitle: 'Twin jade concentric waves', price: 420, accent: '#6ee7d8', secondary: '#d8fff9' },
  { id: 'spark_bloom', name: 'Spark Bloom', subtitle: 'Fine radial gold sparks', price: 660, accent: '#ffc532', secondary: '#fff6cc' },
  { id: 'moon_halo', name: 'Moon Halo', subtitle: 'Silver-pearl crescent arc', price: 950, accent: '#e6f0ff', secondary: '#9fbaff' },
];

export const DEFAULT_AVATAR_FRAME_ID: AvatarFrameId = 'brass';

export const AVATAR_FRAME_IDS: readonly AvatarFrameId[] = [
  'brass',
  'vermilion_lacquer',
  'jade_carving',
  'moonlit_silver',
  'lotus_bloom',
  'aurora_prism',
];

export function isValidAvatarFrameId(value: string | null | undefined): value is AvatarFrameId {
  return typeof value === 'string' && (AVATAR_FRAME_IDS as readonly string[]).includes(value);
}

export function resolveAvatarFrameId(
  value: unknown,
  fallback: AvatarFrameId = DEFAULT_AVATAR_FRAME_ID
): AvatarFrameId {
  return typeof value === 'string' && isValidAvatarFrameId(value) ? value : fallback;
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  trail: 'none',
  charm: 'none',
  orbTheme: 'classic',
  skyChoice: 'auto',
  chimePack: 'guzheng',
  avatarFrame: DEFAULT_AVATAR_FRAME_ID,
  rippleStyle: 'gold_ring',
};

export function createDefaultCosmeticsData(): CosmeticsSaveData {
  return {
    equipped: { ...DEFAULT_EQUIPPED_COSMETICS },
    owned: {
      trails: ['none'],
      charms: ['none'],
      orbs: ['classic'],
      skies: ['auto'],
      chimes: ['guzheng'],
      frames: ['brass'],
      ripples: ['gold_ring'],
    },
    perks: {
      totalAdStamps: 0,
      dailyChestDate: '',
      dailyChestCount: 0,
      trialCoatId: null,
      discount: null,
    },
  };
}

export function getCatalogForCategory(category: CosmeticCategory): readonly CosmeticItem[] {
  switch (category) {
    case 'trails': return FLIGHT_TRAILS;
    case 'charms': return TAIL_CHARMS;
    case 'orbs': return ORB_THEMES;
    case 'skies': return SKY_CHOICES;
    case 'chimes': return CHIME_PACKS;
    case 'frames': return AVATAR_FRAMES;
    case 'ripples': return RIPPLE_STYLES;
  }
}

export function getEquippedKeyForCategory(category: CosmeticCategory): keyof EquippedCosmetics {
  switch (category) {
    case 'trails': return 'trail';
    case 'charms': return 'charm';
    case 'orbs': return 'orbTheme';
    case 'skies': return 'skyChoice';
    case 'chimes': return 'chimePack';
    case 'frames': return 'avatarFrame';
    case 'ripples': return 'rippleStyle';
  }
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDiscountedPrice(
  basePrice: number,
  category: 'coats' | CosmeticCategory,
  itemId: string,
  discount: ShopDiscountState | null,
  todayKey: string = getLocalDateKey()
): { price: number; hasDiscount: boolean } {
  if (
    basePrice > 0 &&
    discount &&
    discount.dateKey === todayKey &&
    discount.category === category &&
    discount.itemId === itemId &&
    discount.percentOff > 0 &&
    discount.percentOff < 100
  ) {
    const discounted = Math.max(1, Math.round(basePrice * (1 - discount.percentOff / 100)));
    return { price: discounted, hasDiscount: true };
  }
  return { price: basePrice, hasDiscount: false };
}

export function isCosmeticOwned(
  data: CosmeticsSaveData,
  category: CosmeticCategory,
  itemId: string
): boolean {
  const def = getCatalogForCategory(category);
  const item = def.find((x) => x.id === itemId);
  if (!item) return false;
  if (item.price === 0) return true;
  if (item.adStamps && data.perks.totalAdStamps >= item.adStamps) return true;
  return (data.owned[category] as readonly string[]).includes(itemId);
}

export function normalizeCosmeticsData(input: Partial<CosmeticsSaveData> | null | undefined): CosmeticsSaveData {
  const base = createDefaultCosmeticsData();
  if (!input || typeof input !== 'object') return base;

  const perksRaw = input.perks ?? base.perks;
  const stamps = Number(perksRaw.totalAdStamps);
  const chestCount = Number(perksRaw.dailyChestCount);
  const safePerks: AdPerksState = {
    totalAdStamps: Number.isFinite(stamps) && stamps > 0 ? Math.floor(stamps) : 0,
    dailyChestDate: typeof perksRaw.dailyChestDate === 'string' ? perksRaw.dailyChestDate : '',
    dailyChestCount: Number.isFinite(chestCount) && chestCount > 0 ? Math.floor(chestCount) : 0,
    trialCoatId: typeof perksRaw.trialCoatId === 'string' ? (perksRaw.trialCoatId as DragonSkinId) : null,
    discount:
      perksRaw.discount &&
      typeof perksRaw.discount.dateKey === 'string' &&
      typeof perksRaw.discount.itemId === 'string' &&
      typeof perksRaw.discount.category === 'string'
        ? {
            dateKey: perksRaw.discount.dateKey,
            category: perksRaw.discount.category,
            itemId: perksRaw.discount.itemId,
            percentOff: Math.max(0, Math.min(80, Number(perksRaw.discount.percentOff) || 0)),
          }
        : null,
  };

  const ownedRaw = input.owned ?? base.owned;
  const mergeOwned = <T extends string>(cat: CosmeticCategory, defId: T): T[] => {
    const validIds = new Set(getCatalogForCategory(cat).map((i) => i.id));
    const result = new Set<T>([defId]);
    const list = ownedRaw[cat];
    if (Array.isArray(list)) {
      for (const id of list) {
        if (typeof id === 'string' && validIds.has(id)) {
          result.add(id as T);
        }
      }
    }
    return Array.from(result);
  };

  const safeOwned: OwnedCosmetics = {
    trails: mergeOwned<FlightTrailId>('trails', 'none'),
    charms: mergeOwned<TailCharmId>('charms', 'none'),
    orbs: mergeOwned<OrbThemeId>('orbs', 'classic'),
    skies: mergeOwned<SkyChoiceId>('skies', 'auto'),
    chimes: mergeOwned<ChimePackId>('chimes', 'guzheng'),
    frames: mergeOwned<AvatarFrameId>('frames', 'brass'),
    ripples: mergeOwned<RippleStyleId>('ripples', 'gold_ring'),
  };

  const tempData: CosmeticsSaveData = {
    equipped: { ...DEFAULT_EQUIPPED_COSMETICS },
    owned: safeOwned,
    perks: safePerks,
  };

  const eqRaw = input.equipped ?? base.equipped;
  const pickEq = <T extends string>(cat: CosmeticCategory, candidate: unknown, fallback: T): T => {
    if (typeof candidate === 'string' && isCosmeticOwned(tempData, cat, candidate)) {
      return candidate as T;
    }
    return fallback;
  };

  tempData.equipped = {
    trail: pickEq<FlightTrailId>('trails', eqRaw.trail, 'none'),
    charm: pickEq<TailCharmId>('charms', eqRaw.charm, 'none'),
    orbTheme: pickEq<OrbThemeId>('orbs', eqRaw.orbTheme, 'classic'),
    skyChoice: pickEq<SkyChoiceId>('skies', eqRaw.skyChoice, 'auto'),
    chimePack: pickEq<ChimePackId>('chimes', eqRaw.chimePack, 'guzheng'),
    avatarFrame: pickEq<AvatarFrameId>('frames', eqRaw.avatarFrame, 'brass'),
    rippleStyle: pickEq<RippleStyleId>('ripples', eqRaw.rippleStyle, 'gold_ring'),
  };

  return tempData;
}

export function getSkyStartOffsetForChoice(choice: SkyChoiceId): number {
  // DAY_NIGHT_CYCLE_TICKS maps: [0.00, 0.25) dawn, [0.25, 0.50) day, [0.50, 0.75) dusk, [0.75, 1.00) night
  switch (choice) {
    case 'copper_dawn': return 0.03;
    case 'jade_morning': return 0.27;
    case 'vermilion_sunset': return 0.52;
    case 'emerald_aurora': return 0.77;
    case 'lantern_amber': return 0.76;
    case 'auto':
    default: return 0.08;
  }
}

export function getSkyThemeIdForChoice(choice: SkyChoiceId): string | null {
  switch (choice) {
    case 'copper_dawn': return 'copper_dawn';
    case 'jade_morning': return 'jade_morning';
    case 'vermilion_sunset': return 'vermilion_sunset';
    case 'emerald_aurora': return 'emerald_aurora';
    case 'lantern_amber': return 'lantern_amber';
    case 'auto':
    default: return null;
  }
}

export function countOwnedCosmetics(data: CosmeticsSaveData): { owned: number; total: number } {
  const categories: CosmeticCategory[] = [
    'trails',
    'charms',
    'orbs',
    'skies',
    'chimes',
    'frames',
    'ripples',
  ];
  let owned = 0;
  let total = 0;
  for (const cat of categories) {
    const list = getCatalogForCategory(cat);
    total += list.length;
    for (const item of list) {
      if (isCosmeticOwned(data, cat, item.id)) {
        owned += 1;
      }
    }
  }
  return { owned, total };
}

export function getAvatarFrameStyle(frameId: AvatarFrameId, highlighted: boolean): {
  background: string;
  boxShadow: string;
} {
  switch (frameId) {
    case 'vermilion_lacquer':
      return {
        background: 'linear-gradient(145deg, #ffd166 0%, #c92c2c 48%, #5e1116 100%)',
        boxShadow: highlighted
          ? '0 0 18px rgba(217, 56, 56, 0.42), 0 3px 8px rgba(6, 3, 18, 0.65)'
          : '0 2px 8px rgba(120, 18, 22, 0.5)',
      };
    case 'jade_carving':
      return {
        background: 'linear-gradient(145deg, #dffdf3 0%, #3ca88d 48%, #164f45 100%)',
        boxShadow: highlighted
          ? '0 0 18px rgba(110, 231, 216, 0.38), 0 3px 8px rgba(6, 3, 18, 0.65)'
          : '0 2px 8px rgba(20, 82, 72, 0.5)',
      };
    case 'moonlit_silver':
      return {
        background: 'linear-gradient(145deg, #ffffff 0%, #b7c8eb 45%, #4a5a85 100%)',
        boxShadow: highlighted
          ? '0 0 18px rgba(208, 226, 255, 0.42), 0 3px 8px rgba(6, 3, 18, 0.65)'
          : '0 2px 8px rgba(48, 62, 102, 0.5)',
      };
    case 'lotus_bloom':
      return {
        background: 'linear-gradient(145deg, #fff0f5 0%, #e876a2 48%, #d49d46 100%)',
        boxShadow: highlighted
          ? '0 0 18px rgba(255, 158, 187, 0.44), 0 3px 8px rgba(6, 3, 18, 0.65)'
          : '0 2px 8px rgba(130, 42, 78, 0.5)',
      };
    case 'aurora_prism':
      return {
        background: 'linear-gradient(135deg, #6ee7d8 0%, #ffd98a 38%, #c49aff 72%, #58b8ff 100%)',
        boxShadow: '0 0 18px rgba(110, 231, 216, 0.42), 0 0 8px rgba(196, 154, 255, 0.35)',
      };
    case 'brass':
    default:
      return {
        background: highlighted
          ? 'linear-gradient(145deg, #fff1c2 0%, #d49d46 52%, #7d531d 100%)'
          : 'linear-gradient(145deg, rgba(255, 220, 150, 0.8) 0%, rgba(212, 164, 90, 0.48) 58%, rgba(26, 18, 44, 0.9) 100%)',
        boxShadow: highlighted
          ? '0 0 16px rgba(255, 217, 138, 0.34), 0 3px 8px rgba(6, 3, 18, 0.65)'
          : '0 2px 6px rgba(6, 3, 18, 0.55)',
      };
  }
}
