import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AvatarFrameId,
  ChimePackId,
  CosmeticCategory,
  CosmeticItem,
  CosmeticsSaveData,
  countOwnedCosmetics,
  DAILY_CHEST_LIMIT,
  DAILY_CHEST_REWARD_ORBS,
  DAILY_DISCOUNT_PERCENT,
  FlightTrailId,
  getAvatarFrameStyle,
  getCatalogForCategory,
  getDiscountedPrice,
  getEquippedKeyForCategory,
  getLocalDateKey,
  isCosmeticOwned,
  OrbThemeId,
  RippleStyleId,
  SkyChoiceId,
  TailCharmId,
} from '../game/cosmetics';
import { getSkinById, isSkinOwned } from '../game/rules';
import { DRAGON_SKINS, DragonSkinId } from '../game/types';
import {
  CheckGlyph,
  CloseIcon,
  DragonSwatch,
  OrbGlyph,
  PlaqueCorners,
  ScrollDivider,
  ShopGlyph,
} from './DragonEmblem';

interface ShopModalProps {
  selectedSkin: DragonSkinId;
  ownedSkins: DragonSkinId[];
  orbBalance: number;
  cosmetics: CosmeticsSaveData;
  onSelectSkin: (id: DragonSkinId) => void;
  onBuySkin: (id: DragonSkinId) => { ok: boolean; reason?: string };
  onSelectCosmetic: (category: CosmeticCategory, id: string) => void;
  onBuyCosmetic: (category: CosmeticCategory, id: string) => { ok: boolean; reason?: string };
  onPreviewChime: (pack: ChimePackId) => void;
  onWatchDailyChest: () => void;
  onWatchTrialCoat: () => void;
  onWatchDailyDiscount: () => void;
  externalFeedback?: { id: number; text: string } | null;
  closing?: boolean;
  onClose: () => void;
  bannerOffsetPx?: number;
}

type PrimaryTab = 'coats' | 'style' | 'perks';
type StyleSection = CosmeticCategory | 'loadout';
type CoatFilter = 'all' | 'classic' | 'mythic' | 'owned';

const STYLE_CATEGORIES: ReadonlyArray<{ id: CosmeticCategory; label: string }> = [
  { id: 'trails', label: 'Trails' },
  { id: 'charms', label: 'Charms' },
  { id: 'orbs', label: 'Orbs' },
  { id: 'skies', label: 'Skies' },
  { id: 'chimes', label: 'Chimes' },
  { id: 'frames', label: 'Frames' },
  { id: 'ripples', label: 'Ripples' },
];

const SHOP_SECTION_NOTES: Record<
  'coats' | 'perks' | StyleSection,
  { title: string; detail: string }
> = {
  coats: { title: 'Coats', detail: "Change your dragon's scale colors and patterns." },
  trails: { title: 'Trails', detail: 'Particles that drift behind your dragon as you fly.' },
  charms: { title: 'Charms', detail: 'Decorative talisman that hangs from your tail tip.' },
  orbs: { title: 'Orbs', detail: 'Shape and glow of collectible light orbs in the sky.' },
  skies: { title: 'Skies', detail: 'Background sky theme and atmosphere for every flight.' },
  chimes: { title: 'Chimes', detail: 'Sound played when collecting orbs. Tap speaker to preview.' },
  frames: { title: 'Frames', detail: 'Border ring around your badge and leaderboard entry.' },
  ripples: { title: 'Ripples', detail: 'Burst effect shown when you flap or collect an orb.' },
  loadout: { title: 'Equipped', detail: 'Overview of all 8 cosmetic slots you currently wear.' },
  perks: { title: 'Perks', detail: 'Optional daily bonuses, trial coats, and ad stamp rewards.' },
};

const SKY_SWATCH_GRADIENTS: Record<SkyChoiceId, string> = {
  auto: 'linear-gradient(180deg, #2b265c 0%, #6c4982 54%, #e89582 100%)',
  copper_dawn: 'linear-gradient(180deg, #2e3366 0%, #875776 52%, #f2b179 100%)',
  jade_morning: 'linear-gradient(180deg, #1c5391 0%, #4a8eb8 56%, #ecd0a5 100%)',
  vermilion_sunset: 'linear-gradient(180deg, #321a50 0%, #8e385f 52%, #eb754c 100%)',
  emerald_aurora: 'linear-gradient(180deg, #081826 0%, #123347 56%, #5ef5b8 100%)',
  lantern_amber: 'linear-gradient(180deg, #1d1438 0%, #522949 54%, #c97149 100%)',
};

function PlayFilmGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="4.5" width="19" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
      <path d="M10 9.1L15.6 12L10 14.9V9.1Z" fill="currentColor" />
    </svg>
  );
}

function ListenGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 9.5H8.5L13 5.5V18.5L8.5 14.5H5V9.5Z"
        fill="currentColor"
      />
      <path
        d="M16 9.3C17.2 10.6 17.2 13.4 16 14.7M18.6 7C21 9.5 21 14.5 18.6 17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CosmeticPreview({ category, item }: { category: CosmeticCategory; item: CosmeticItem }) {
  if (category === 'skies') {
    const id = item.id as SkyChoiceId;
    return (
      <div
        className="w-12 h-11 rounded-lg relative overflow-hidden border border-[#ffe6bc]/24 shrink-0"
        style={{ background: SKY_SWATCH_GRADIENTS[id] }}
        aria-hidden="true"
      >
        <div
          className="absolute w-3.5 h-3.5 rounded-full"
          style={{
            background: id === 'emerald_aurora' ? '#dcfff5' : '#fff3c4',
            right: 8,
            top: id === 'emerald_aurora' ? 9 : 14,
            boxShadow: '0 0 10px rgba(255, 240, 190, 0.7)',
          }}
        />
        <div className="absolute bottom-0 left-0 right-0 h-3 bg-[#120d26]/65 rounded-t-[60%]" />
      </div>
    );
  }

  if (category === 'frames') {
    const id = item.id as AvatarFrameId;
    const style = getAvatarFrameStyle(id, true);
    return (
      <div className="w-12 h-11 flex items-center justify-center shrink-0" aria-hidden="true">
        <div
          className="w-11 h-11 rounded-full p-[3px] flex items-center justify-center"
          style={style}
        >
          <div className="w-full h-full rounded-full bg-[#191336] flex items-center justify-center">
            <span
              className="text-xs font-bold text-[#ffd98a]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              龍
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="silk-well w-12 h-11 rounded-lg flex items-center justify-center shrink-0 relative overflow-hidden"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 50%, ${item.accent}26 0%, rgba(9, 6, 22, 0.78) 76%)`,
      }}
      aria-hidden="true"
    >
      {category === 'trails' && <TrailPreviewSvg id={item.id as FlightTrailId} />}
      {category === 'charms' && <CharmPreviewSvg id={item.id as TailCharmId} />}
      {category === 'orbs' && <OrbPreviewSvg id={item.id as OrbThemeId} />}
      {category === 'chimes' && <ChimePreviewSvg color={item.accent} />}
      {category === 'ripples' && <RipplePreviewSvg id={item.id as RippleStyleId} />}
    </div>
  );
}

function TrailPreviewSvg({ id }: { id: FlightTrailId }) {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7" fill="none">
        <path d="M5 18 Q18 11 35 15" stroke="#ffe6bc" strokeOpacity="0.45" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'sakura_petals') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7">
        <ellipse cx="10" cy="20" rx="4.2" ry="2.2" transform="rotate(-25 10 20)" fill="#ff9ebb" />
        <ellipse cx="20" cy="14" rx="4.6" ry="2.4" transform="rotate(18 20 14)" fill="#ffe2ec" />
        <ellipse cx="30" cy="11" rx="3.8" ry="2" transform="rotate(-12 30 11)" fill="#ff9ebb" />
      </svg>
    );
  }
  if (id === 'gold_ink') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7" fill="none">
        <path d="M4 21 Q16 8 36 14" stroke="#ffd166" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
        <path d="M8 23 Q20 15 33 18" stroke="#a4641f" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'jade_mist') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7">
        <circle cx="11" cy="18" r="6" fill="#6ee7d8" fillOpacity="0.38" />
        <circle cx="20" cy="14" r="7.5" fill="#6ee7d8" fillOpacity="0.5" />
        <circle cx="29" cy="13" r="5" fill="#d2fff5" fillOpacity="0.52" />
      </svg>
    );
  }
  if (id === 'firefly_sparks') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7">
        <circle cx="10" cy="19" r="2.2" fill="#ffd166" />
        <circle cx="19" cy="12" r="2.8" fill="#fff7c2" />
        <circle cx="27" cy="17" r="2.1" fill="#ffc532" />
        <circle cx="32" cy="9" r="1.7" fill="#fff3b8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 30" className="w-9 h-7">
      <path d="M12 12 L13.4 16.6 L18 18 L13.4 19.4 L12 24 L10.6 19.4 L6 18 L10.6 16.6 Z" fill="#c49aff" />
      <path d="M27 7 L28.2 10.8 L32 12 L28.2 13.2 L27 17 L25.8 13.2 L22 12 L25.8 10.8 Z" fill="#eef3ff" />
    </svg>
  );
}

function CharmPreviewSvg({ id }: { id: TailCharmId }) {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7" fill="none">
        <path d="M10 15 Q20 12 30 15" stroke="#ffe6bc" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'silk_tassel') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7">
        <line x1="20" y1="4" x2="20" y2="11" stroke="#ffd166" strokeWidth="2" />
        <circle cx="20" cy="12" r="3.4" fill="#ffd166" />
        <polygon points="15,26 20,13 25,26" fill="#d93838" />
      </svg>
    );
  }
  if (id === 'paper_lantern') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7">
        <line x1="20" y1="4" x2="20" y2="8" stroke="#ffd98a" strokeWidth="1.6" />
        <rect x="13" y="8" width="14" height="16" rx="5" fill="#ff9d3b" />
        <circle cx="20" cy="16" r="3.5" fill="#fff9d6" />
        <rect x="16" y="7" width="8" height="2.4" fill="#3a1e42" />
        <rect x="16" y="23" width="8" height="2.4" fill="#3a1e42" />
      </svg>
    );
  }
  if (id === 'twin_ribbons') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7" fill="none">
        <path d="M32 13 Q20 6 7 12" stroke="#5de2c5" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M32 17 Q19 24 8 18" stroke="#ffd166" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'celestial_pearl') {
    return (
      <svg viewBox="0 0 40 30" className="w-9 h-7" fill="none">
        <path d="M26 9 A8.5 8.5 0 1 0 26 21" stroke="#ffd98a" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="20" cy="15" r="4.5" fill="#eafcff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 30" className="w-9 h-7">
      <polygon points="21,4 30,13 21,22 12,13" fill="#ffd166" />
      <polygon points="21,4 30,13 21,22" fill="#ff6f91" />
      <path d="M12 13 Q6 17 4 24" stroke="#ffe8a8" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function OrbPreviewSvg({ id }: { id: OrbThemeId }) {
  if (id === 'origami_stars') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <polygon points="18,4 21.5,13.5 31.5,18 21.5,22.5 18,32 14.5,22.5 4.5,18 14.5,13.5" fill="#ffd98a" />
        <polygon points="18,5 21.5,18 18,22 14.5,18" fill="#fffdf4" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'crescent_moons') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <path d="M24 8 A11 11 0 1 0 24 28 A8.5 8.5 0 1 1 24 8 Z" fill="#e4eeff" />
        <circle cx="23.5" cy="15" r="2.2" fill="#ffd166" />
      </svg>
    );
  }
  if (id === 'lotus_blooms') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="18"
            cy="11.5"
            rx="3.8"
            ry="6.6"
            fill={deg % 120 === 0 ? '#ff9ebb' : '#fff0dc'}
            transform={`rotate(${deg} 18 18)`}
          />
        ))}
        <circle cx="18" cy="18" r="3.8" fill="#fffdf4" />
      </svg>
    );
  }
  if (id === 'lantern_beads') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <rect x="9" y="8" width="18" height="20" rx="7" fill="#ffaa44" />
        <rect x="13.5" y="6" width="9" height="2.8" fill="#3a1e42" />
        <rect x="13.5" y="27" width="9" height="2.8" fill="#3a1e42" />
        <circle cx="18" cy="18" r="4" fill="#fff8d6" />
      </svg>
    );
  }
  if (id === 'crystal_gems') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <polygon points="18,4 29,18 18,32 7,18" fill="#6ee7d8" />
        <polygon points="18,4 24,16 18,19 12,16" fill="#ffffff" opacity="0.72" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8">
      <circle cx="18" cy="18" r="10.5" fill="#ffb347" />
      <polygon points="18,11 19.9,16.1 25,18 19.9,19.9 18,25 16.1,19.9 11,18 16.1,16.1" fill="#fffdf4" />
    </svg>
  );
}

function ChimePreviewSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
      <line x1="8" y1="12" x2="8" y2="18" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="14" y1="7" x2="14" y2="23" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="20" y1="10" x2="20" y2="20" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="26" y1="6" x2="26" y2="24" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function RipplePreviewSvg({ id }: { id: RippleStyleId }) {
  if (id === 'petal_puff') {
    return (
      <svg viewBox="0 0 36 30" className="w-8 h-7">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse key={deg} cx="18" cy="6" rx="3.4" ry="2" fill="#ff9ebb" transform={`rotate(${deg} 18 15)`} />
        ))}
      </svg>
    );
  }
  if (id === 'water_drop') {
    return (
      <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
        <circle cx="18" cy="15" r="10" stroke="#6ee7d8" strokeWidth="1.8" opacity="0.72" />
        <circle cx="18" cy="15" r="5" stroke="#d8fff9" strokeWidth="1.6" opacity="0.9" />
      </svg>
    );
  }
  if (id === 'ink_splash') {
    return (
      <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
        <path d="M9 15 A9 9 0 1 1 25 22" stroke="#8e84c9" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M9 15 A9 9 0 1 1 25 22" stroke="#ffd98a" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'spark_bloom') {
    return (
      <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="18"
            y1="8"
            x2="18"
            y2="3"
            stroke="#ffd166"
            strokeWidth="2"
            strokeLinecap="round"
            transform={`rotate(${deg} 18 15)`}
          />
        ))}
      </svg>
    );
  }
  if (id === 'moon_halo') {
    return (
      <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
        <path d="M11 8 A10 10 0 1 1 13 24" stroke="#e6f0ff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 30" className="w-8 h-7" fill="none">
      <circle cx="18" cy="15" r="9.5" stroke="#ffe9b8" strokeWidth="2" />
    </svg>
  );
}

export function ShopModal({
  selectedSkin,
  ownedSkins,
  orbBalance,
  cosmetics,
  onSelectSkin,
  onBuySkin,
  onSelectCosmetic,
  onBuyCosmetic,
  onPreviewChime,
  onWatchDailyChest,
  onWatchTrialCoat,
  onWatchDailyDiscount,
  externalFeedback = null,
  closing = false,
  onClose,
  bannerOffsetPx = 0,
}: ShopModalProps) {
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('coats');
  const [styleSection, setStyleSection] = useState<StyleSection>('trails');
  const [coatFilter, setCoatFilter] = useState<CoatFilter>('all');
  const [toastText, setToastText] = useState<string | null>(null);
  const [previewingChime, setPreviewingChime] = useState<ChimePackId | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const chimeTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (chimeTimerRef.current !== null) window.clearTimeout(chimeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (externalFeedback?.text) {
      showToast(externalFeedback.text);
    }
  }, [externalFeedback?.id, externalFeedback?.text, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const resetScrollTop = () => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  };

  const today = getLocalDateKey();
  const discount = cosmetics.perks.discount?.dateKey === today ? cosmetics.perks.discount : null;
  const chestsUsed = cosmetics.perks.dailyChestDate === today ? cosmetics.perks.dailyChestCount : 0;
  const chestsRemaining = Math.max(0, DAILY_CHEST_LIMIT - chestsUsed);
  const stamps = cosmetics.perks.totalAdStamps;
  const totalSummary = countOwnedCosmetics(cosmetics);
  const totalOwnedAll = ownedSkins.length + totalSummary.owned;
  const totalItemsAll = DRAGON_SKINS.length + totalSummary.total;
  const activeSkin = getSkinById(selectedSkin);
  const trialSkin = cosmetics.perks.trialCoatId ? getSkinById(cosmetics.perks.trialCoatId) : null;

  const hasUnownedCoats = DRAGON_SKINS.some((s) => !isSkinOwned(s.id, ownedSkins));
  const hasAnyUnownedPaidItem =
    DRAGON_SKINS.some((s) => s.shopPrice > 0 && !isSkinOwned(s.id, ownedSkins)) ||
    STYLE_CATEGORIES.some(({ id }) =>
      getCatalogForCategory(id).some((item) => item.price > 0 && !isCosmeticOwned(cosmetics, id, item.id))
    );

  const visibleSkins = DRAGON_SKINS.filter((skin) => {
    if (coatFilter === 'owned') return isSkinOwned(skin.id, ownedSkins);
    if (coatFilter === 'classic') return skin.tier === 'classic';
    if (coatFilter === 'mythic') return skin.tier === 'mythic';
    return true;
  });

  const handleCoatAction = (skinId: DragonSkinId, name: string, owned: boolean, price: number) => {
    if (owned) {
      onSelectSkin(skinId);
      showToast(`Equipped ${name}`);
      return;
    }
    if (orbBalance < price) {
      showToast(`Need ${price - orbBalance} more orbs · Check Perks`);
      return;
    }
    const result = onBuySkin(skinId);
    if (result.ok) {
      showToast(`Purchased & equipped ${name}`);
    } else {
      showToast(result.reason ?? `Need ${Math.max(0, price - orbBalance)} more orbs`);
    }
  };

  const handleCosmeticAction = (
    category: CosmeticCategory,
    item: CosmeticItem,
    owned: boolean,
    price: number
  ) => {
    if (owned) {
      onSelectCosmetic(category, item.id);
      showToast(`Equipped ${item.name}`);
      return;
    }
    if (orbBalance < price) {
      showToast(`Need ${price - orbBalance} more orbs · Check Perks`);
      return;
    }
    const result = onBuyCosmetic(category, item.id);
    if (result.ok) {
      showToast(`Purchased & equipped ${item.name}`);
    } else {
      showToast(result.reason ?? `Need ${Math.max(0, price - orbBalance)} more orbs`);
    }
  };

  const triggerChimePreview = (item: CosmeticItem) => {
    const pack = item.id as ChimePackId;
    onPreviewChime(pack);
    setPreviewingChime(pack);
    if (chimeTimerRef.current !== null) {
      window.clearTimeout(chimeTimerRef.current);
    }
    chimeTimerRef.current = window.setTimeout(() => {
      setPreviewingChime(null);
      chimeTimerRef.current = null;
    }, 850);
    showToast(`Playing ${item.name}`);
  };

  const jumpToDiscountItem = () => {
    if (!discount) return;
    if (discount.category === 'coats') {
      setPrimaryTab('coats');
      setCoatFilter('all');
    } else {
      setPrimaryTab('style');
      setStyleSection(discount.category);
    }
    resetScrollTop();
  };

  const getCategoryCounts = (category: CosmeticCategory) => {
    const list = getCatalogForCategory(category);
    let owned = 0;
    for (const item of list) {
      if (isCosmeticOwned(cosmetics, category, item.id)) owned += 1;
    }
    return { owned, total: list.length };
  };

  const stampTargets: Array<{ category: CosmeticCategory; item: CosmeticItem }> = [
    { category: 'charms', item: getCatalogForCategory('charms').find((i) => i.id === 'lantern_kite')! },
    { category: 'trails', item: getCatalogForCategory('trails').find((i) => i.id === 'starlight_ink')! },
    { category: 'frames', item: getCatalogForCategory('frames').find((i) => i.id === 'aurora_prism')! },
  ];

  const discountLabel = discount
    ? discount.category === 'coats'
      ? getSkinById(discount.itemId as DragonSkinId).name
      : getCatalogForCategory(discount.category).find((i) => i.id === discount.itemId)?.name ?? 'Item'
    : null;

  const isDiscountItemAlreadyOwned = discount
    ? discount.category === 'coats'
      ? isSkinOwned(discount.itemId as DragonSkinId, ownedSkins)
      : isCosmeticOwned(cosmetics, discount.category, discount.itemId)
    : false;

  const perksAvailableCount = chestsRemaining > 0 || (!discount && hasAnyUnownedPaidItem);
  const activeNote =
    primaryTab === 'style'
      ? SHOP_SECTION_NOTES[styleSection]
      : SHOP_SECTION_NOTES[primaryTab];

  return (
    <div
      className={`absolute inset-0 z-30 flex modal-backdrop modal-sheet-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={{ paddingBottom: bannerOffsetPx > 0 ? `${bannerOffsetPx}px` : undefined }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className={`lacquer-panel modal-sheet-panel shop-panel px-4 pt-3 flex flex-col ${
          closing ? 'sheet-exit' : 'sheet-enter'
        }`}
        style={{
          paddingBottom: bannerOffsetPx > 0 ? '14px' : 'max(16px, var(--safe-bottom))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col flex-1 min-h-0">
          <div className="sheet-handle" aria-hidden="true" />

          {/* Header */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="silk-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                <ShopGlyph className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="shop-title"
                  className="text-xl font-bold text-[#fff6e5] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Dragon Shop
                </h2>
                <p className="text-[11px] font-medium tabular-nums text-[#ffe6bc]/72 truncate">
                  {totalOwnedAll}/{totalItemsAll} owned · Cosmetics only
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className="silk-well px-2.5 h-10 rounded-xl flex items-center gap-1.5"
                aria-label={`${orbBalance} Spirit Orbs`}
              >
                <OrbGlyph className="w-4 h-4" />
                <span className="text-sm font-bold tabular-nums text-[#fff6e5]">
                  {orbBalance}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dragon shop"
                className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          <ScrollDivider className="shop-divider mt-2.5" />

          <div className="shop-body-layout flex flex-col flex-1 min-h-0">
          <div className="shop-sidebar shrink-0">
          {/* Primary 3-tab navigation — always visible, zero overflow */}
          <div
            className="silk-well mt-2.5 grid grid-cols-3 gap-1 p-1 rounded-2xl"
            role="tablist"
            aria-label="Shop sections"
          >
            {(
              [
                { id: 'coats', label: 'Coats' },
                { id: 'style', label: 'Style' },
                { id: 'perks', label: perksAvailableCount ? 'Perks · Free' : 'Perks' },
              ] as const
            ).map((entry) => {
              const active = primaryTab === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setPrimaryTab(entry.id);
                    resetScrollTop();
                  }}
                  className={`min-h-[40px] px-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                    active ? 'brass-cta' : 'text-[#ffe6bc]/80 hover:text-[#fff8ec]'
                  }`}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>

          {/* Coats sub-filter */}
          {primaryTab === 'coats' && (
            <div
              className="shop-filter-grid mt-2 grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0c091c]/44 border border-[#ffe0ae]/12"
              role="tablist"
              aria-label="Coat filter"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'classic', label: 'Classic' },
                  { id: 'mythic', label: 'Mythic' },
                  { id: 'owned', label: 'Owned' },
                ] as const
              ).map((entry) => {
                const active = coatFilter === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setCoatFilter(entry.id);
                      resetScrollTop();
                    }}
                    className={`min-h-[34px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                      active
                        ? 'text-[#ffd98a] bg-[#ffd98a]/14 border border-[#ffd98a]/28'
                        : 'text-[#ffe6bc]/72 hover:text-[#fff8ec] border border-transparent'
                    }`}
                  >
                    {entry.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Style symmetrical 4x2 category grid — all 7 categories + Equipped overview */}
          {primaryTab === 'style' && (
            <div
              className="shop-style-grid mt-2 grid grid-cols-4 gap-1.5"
              role="tablist"
              aria-label="Style categories"
            >
              {STYLE_CATEGORIES.map((entry) => {
                const active = styleSection === entry.id;
                const counts = getCategoryCounts(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setStyleSection(entry.id);
                      resetScrollTop();
                    }}
                    className={`min-h-[44px] px-1.5 py-1 rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                      active
                        ? 'bg-[#ffd98a]/16 border border-[#ffd98a]/52 text-[#fff8ec]'
                        : 'bg-[#0c091c]/42 border border-[#ffe0ae]/12 text-[#ffe6bc]/76 hover:text-[#fff8ec]'
                    }`}
                  >
                    <span className="text-[11px] font-bold leading-tight">{entry.label}</span>
                    <span
                      className={`text-[10px] tabular-nums leading-tight mt-0.5 ${
                        active ? 'text-[#ffd98a]' : 'text-[#ffe6bc]/54'
                      }`}
                    >
                      {counts.owned}/{counts.total}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={styleSection === 'loadout'}
                onClick={() => {
                  setStyleSection('loadout');
                  resetScrollTop();
                }}
                className={`min-h-[44px] px-1.5 py-1 rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                  styleSection === 'loadout'
                    ? 'bg-[#6ee7d8]/14 border border-[#6ee7d8]/48 text-[#fff8ec]'
                    : 'bg-[#0c091c]/42 border border-[#ffe0ae]/12 text-[#ffe6bc]/76 hover:text-[#fff8ec]'
                }`}
              >
                <span className="text-[11px] font-bold leading-tight">Equipped</span>
                <span
                  className={`text-[10px] leading-tight mt-0.5 ${
                    styleSection === 'loadout' ? 'text-[#6ee7d8]' : 'text-[#ffe6bc]/54'
                  }`}
                >
                  All 8
                </span>
              </button>
            </div>
          )}

          {/* Selected section note — pinned right above items */}
          <p
            data-testid="shop-section-note"
            className="mt-2 px-1 pb-1.5 border-b border-[#ffe0ae]/12 text-[11px] leading-snug text-[#ffe6bc]/72"
          >
            <span className="font-bold text-[#ffd98a]">{activeNote.title}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#ffe6bc]/40">
              ·
            </span>
            <span>{activeNote.detail}</span>
          </p>
          </div>

          {/* Scrollable content body with non-shifting toast overlay */}
          <div className="shop-scroll-area relative mt-2 flex-1 min-h-0 flex flex-col">
            <div
              ref={scrollBodyRef}
              className="scroll-lacquer overflow-y-auto pr-1 flex-1 min-h-0 pb-2"
            >
              {/* COATS TAB */}
              {primaryTab === 'coats' && (
                <div className="shop-items-grid space-y-2">
                  {trialSkin && (
                    <div className="shop-full-span px-3 py-2 rounded-2xl bg-[#6ee7d8]/10 border border-[#6ee7d8]/32 flex items-center gap-2.5">
                      <DragonSwatch skin={trialSkin} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#6ee7d8] truncate">
                          Trial active: {trialSkin.name}
                        </div>
                        <div className="text-[11px] text-[#ffe6bc]/76">
                          Applies to your next 1 flight
                        </div>
                      </div>
                    </div>
                  )}

                  {visibleSkins.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[#ffe6bc]/66">
                      No coats match this filter.
                    </div>
                  ) : (
                    visibleSkins.map((skin) => {
                      const owned = isSkinOwned(skin.id, ownedSkins);
                      const isActive = skin.id === selectedSkin;
                      const isTrial = !owned && cosmetics.perks.trialCoatId === skin.id;
                      const { price, hasDiscount } = getDiscountedPrice(
                        skin.shopPrice,
                        'coats',
                        skin.id,
                        discount,
                        today
                      );
                      const canAfford = orbBalance >= price;
                      const shortBy = Math.max(0, price - orbBalance);

                      return (
                        <div
                          key={skin.id}
                          className="p-2.5 rounded-2xl flex items-center gap-2.5 transition-colors"
                          style={{
                            background: isActive
                              ? 'linear-gradient(90deg, rgba(255, 217, 138, 0.14) 0%, rgba(255, 217, 138, 0.05) 100%)'
                              : 'rgba(12, 9, 28, 0.36)',
                            border: isActive
                              ? '1px solid rgba(255, 217, 138, 0.45)'
                              : '1px solid rgba(255, 224, 174, 0.11)',
                          }}
                        >
                          <div
                            className="silk-well w-[68px] h-11 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                            style={{
                              backgroundImage: `radial-gradient(circle at 55% 48%, ${skin.body}28 0%, rgba(9, 6, 22, 0.72) 74%)`,
                            }}
                          >
                            <DragonSwatch skin={skin} />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-bold text-[#fff8ec] truncate">
                              {skin.name}
                            </div>
                            <div className="text-[11px] text-[#ffe6bc]/72 mt-0.5 flex items-center gap-1.5 truncate">
                              <span className="shrink-0">
                                {skin.tier === 'mythic' ? 'Mythic' : 'Classic'}
                              </span>
                              {hasDiscount && !owned && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#6ee7d8] font-semibold shrink-0">30% off</span>
                                </>
                              )}
                              {!owned && !canAfford && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums text-[#ffb3c6]/90 shrink-0">
                                    Need {shortBy}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {owned ? (
                            isActive ? (
                              <span className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-[#ffd98a] shrink-0 whitespace-nowrap">
                                <CheckGlyph className="w-3.5 h-3.5" />
                                Active
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Equip ${skin.name}`}
                                onClick={() => handleCoatAction(skin.id, skin.name, true, price)}
                                className="lacquer-button min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                              >
                                Equip
                              </button>
                            )
                          ) : isTrial ? (
                            <span className="min-h-[40px] px-2.5 flex items-center text-xs font-bold text-[#6ee7d8] shrink-0 whitespace-nowrap">
                              Trial
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-label={
                                canAfford
                                  ? `Buy ${skin.name} for ${price} orbs`
                                  : `Buy ${skin.name} for ${price} orbs, need ${shortBy} more`
                              }
                              onClick={() => handleCoatAction(skin.id, skin.name, false, price)}
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 tabular-nums cursor-pointer shrink-0 whitespace-nowrap transition-opacity focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                                canAfford ? 'brass-cta' : 'silk-well text-[#ffe6bc]/68 opacity-75'
                              }`}
                            >
                              <OrbGlyph className="w-3.5 h-3.5" />
                              {hasDiscount && (
                                <span className="line-through opacity-60 text-[10px] font-medium">
                                  {skin.shopPrice}
                                </span>
                              )}
                              <span>{price}</span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* STYLE -> LOADOUT OVERVIEW */}
              {primaryTab === 'style' && styleSection === 'loadout' && (
                <div className="shop-items-grid space-y-2">
                  <div className="p-2.5 rounded-2xl bg-[#0c091c]/38 border border-[#ffe0ae]/12 flex items-center gap-3">
                    <div
                      className="silk-well w-12 h-11 rounded-lg flex items-center justify-center shrink-0 overflow-hidden"
                      style={{
                        backgroundImage: `radial-gradient(circle at 55% 48%, ${activeSkin.body}28 0%, rgba(9, 6, 22, 0.72) 74%)`,
                      }}
                    >
                      <div className="scale-[0.78]">
                        <DragonSwatch skin={activeSkin} />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-medium text-[#ffe6bc]/66">
                        Coat{trialSkin ? ' · Trial' : ''}
                      </div>
                      <div className="text-sm font-bold text-[#fff8ec] truncate">
                        {activeSkin.name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryTab('coats');
                        resetScrollTop();
                      }}
                      className="lacquer-button min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Change
                    </button>
                  </div>

                  {STYLE_CATEGORIES.map(({ id, label }) => {
                    const equippedKey = getEquippedKeyForCategory(id);
                    const equippedId = cosmetics.equipped[equippedKey];
                    const item =
                      getCatalogForCategory(id).find((entry) => entry.id === equippedId) ??
                      getCatalogForCategory(id)[0];

                    return (
                      <div
                        key={id}
                        className="p-2.5 rounded-2xl bg-[#0c091c]/38 border border-[#ffe0ae]/12 flex items-center gap-3"
                      >
                        <CosmeticPreview category={id} item={item} />
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-medium text-[#ffe6bc]/66">{label}</div>
                          <div className="text-sm font-bold text-[#fff8ec] truncate">
                            {item.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setStyleSection(id);
                            resetScrollTop();
                          }}
                          className="lacquer-button min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Change
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* STYLE -> SPECIFIC CATEGORY */}
              {primaryTab === 'style' && styleSection !== 'loadout' && (
                <div className="shop-items-grid space-y-2">
                  {getCatalogForCategory(styleSection).map((item) => {
                    const owned = isCosmeticOwned(cosmetics, styleSection, item.id);
                    const equippedKey = getEquippedKeyForCategory(styleSection);
                    const isActive = cosmetics.equipped[equippedKey] === item.id;
                    const { price, hasDiscount } = getDiscountedPrice(
                      item.price,
                      styleSection,
                      item.id,
                      discount,
                      today
                    );
                    const canAfford = orbBalance >= price;
                    const shortBy = Math.max(0, price - orbBalance);
                    const isChime = styleSection === 'chimes';
                    const isPlaying = isChime && previewingChime === item.id;

                    return (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-2xl flex items-center gap-2.5 transition-colors"
                        style={{
                          background: isActive
                            ? 'linear-gradient(90deg, rgba(255, 217, 138, 0.14) 0%, rgba(255, 217, 138, 0.05) 100%)'
                            : 'rgba(12, 9, 28, 0.36)',
                          border: isActive
                            ? '1px solid rgba(255, 217, 138, 0.45)'
                            : '1px solid rgba(255, 224, 174, 0.11)',
                        }}
                      >
                        <CosmeticPreview category={styleSection} item={item} />

                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-[#fff8ec] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[#ffe6bc]/72 mt-0.5 leading-snug">
                            <span className="line-clamp-1">{item.subtitle}</span>
                            {!owned && (hasDiscount || item.adStamps || !canAfford) && (
                              <span className="flex items-center gap-1.5 mt-0.5">
                                {hasDiscount && (
                                  <span className="text-[#6ee7d8] font-semibold">30% off</span>
                                )}
                                {hasDiscount && (item.adStamps || !canAfford) && (
                                  <span aria-hidden="true">·</span>
                                )}
                                {item.adStamps ? (
                                  <span className="tabular-nums text-[#ffd98a]/88">
                                    Or {Math.min(stamps, item.adStamps)}/{item.adStamps} ads
                                  </span>
                                ) : (
                                  !canAfford && (
                                    <span className="tabular-nums text-[#ffb3c6]/90">
                                      Need {shortBy}
                                    </span>
                                  )
                                )}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isChime && (
                            <button
                              type="button"
                              onClick={() => triggerChimePreview(item)}
                              aria-label={`Listen to ${item.name}`}
                              className={`w-9 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                                isPlaying
                                  ? 'bg-[#6ee7d8]/22 text-[#6ee7d8] border border-[#6ee7d8]/52'
                                  : 'silk-well text-[#ffd98a] hover:text-[#fff8ec]'
                              }`}
                            >
                              <ListenGlyph className="w-4 h-4" />
                            </button>
                          )}

                          {owned ? (
                            isActive ? (
                              <span className="min-h-[40px] px-2 flex items-center gap-1 text-xs font-bold text-[#ffd98a] shrink-0 whitespace-nowrap">
                                <CheckGlyph className="w-3.5 h-3.5" />
                                Active
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Equip ${item.name}`}
                                onClick={() => handleCosmeticAction(styleSection, item, true, price)}
                                className="lacquer-button min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                              >
                                Equip
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              aria-label={
                                canAfford
                                  ? `Buy ${item.name} for ${price} orbs`
                                  : `Buy ${item.name} for ${price} orbs, need ${shortBy} more`
                              }
                              onClick={() => handleCosmeticAction(styleSection, item, false, price)}
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 tabular-nums cursor-pointer shrink-0 whitespace-nowrap transition-opacity focus-visible:outline-2 focus-visible:outline-[#ffd98a] ${
                                canAfford ? 'brass-cta' : 'silk-well text-[#ffe6bc]/68 opacity-75'
                              }`}
                            >
                              <OrbGlyph className="w-3.5 h-3.5" />
                              {hasDiscount && (
                                <span className="line-through opacity-60 text-[10px] font-medium">
                                  {item.price}
                                </span>
                              )}
                              <span>{price}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PERKS TAB */}
              {primaryTab === 'perks' && (
                <div className="shop-items-grid space-y-2.5">
                  {/* Daily Orb Chest */}
                  <div className="p-3 rounded-2xl bg-[#0c091c]/44 border border-[#ffe0ae]/14 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#fff8ec]">Daily Orb Chest</div>
                      <div className="text-[11px] text-[#ffe6bc]/74 mt-0.5 tabular-nums">
                        +{DAILY_CHEST_REWARD_ORBS} orbs · {chestsRemaining}/{DAILY_CHEST_LIMIT} left today
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={chestsRemaining <= 0}
                      onClick={onWatchDailyChest}
                      className="brass-cta min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                    >
                      {chestsRemaining > 0 && <PlayFilmGlyph />}
                      <span>{chestsRemaining > 0 ? 'Watch Ad' : 'Tomorrow'}</span>
                    </button>
                  </div>

                  {/* Try a Mythic Coat for 1 run */}
                  <div className="p-3 rounded-2xl bg-[#0c091c]/44 border border-[#ffe0ae]/14 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2.5">
                      {trialSkin && (
                        <div className="silk-well w-12 h-9 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                          <div className="scale-[0.72]">
                            <DragonSwatch skin={trialSkin} />
                          </div>
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#fff8ec]">Try a Mythic Coat</div>
                        <div className="text-[11px] text-[#ffe6bc]/74 mt-0.5 truncate">
                          {!hasUnownedCoats
                            ? 'You already own every dragon coat'
                            : trialSkin
                              ? `Active: ${trialSkin.name} · 1 flight`
                              : 'Borrow an unowned mythic for 1 flight'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!hasUnownedCoats}
                      onClick={onWatchTrialCoat}
                      className="brass-cta min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                    >
                      {hasUnownedCoats && <PlayFilmGlyph />}
                      <span>
                        {!hasUnownedCoats ? 'All owned' : trialSkin ? 'Reroll' : 'Watch Ad'}
                      </span>
                    </button>
                  </div>

                  {/* Daily 30% Off Shop Discount */}
                  <div className="p-3 rounded-2xl bg-[#0c091c]/44 border border-[#ffe0ae]/14 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#fff8ec]">
                        Daily {DAILY_DISCOUNT_PERCENT}% Off
                      </div>
                      <div className="text-[11px] text-[#ffe6bc]/74 mt-0.5 truncate">
                        {discount && discountLabel
                          ? isDiscountItemAlreadyOwned
                            ? `${discountLabel} already owned`
                            : `${discountLabel} · ${DAILY_DISCOUNT_PERCENT}% off today`
                          : hasAnyUnownedPaidItem
                            ? 'Unlock a daily discount on 1 unowned item'
                            : 'You already own every paid item'}
                      </div>
                    </div>
                    {discount ? (
                      isDiscountItemAlreadyOwned ? (
                        <span className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-[#ffd98a] shrink-0 whitespace-nowrap">
                          <CheckGlyph className="w-3.5 h-3.5" />
                          Owned
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={jumpToDiscountItem}
                          className="lacquer-button min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#6ee7d8] border-[#6ee7d8]/45 cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                        >
                          View item
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={!hasAnyUnownedPaidItem}
                        onClick={onWatchDailyDiscount}
                        className="brass-cta min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                      >
                        {hasAnyUnownedPaidItem && <PlayFilmGlyph />}
                        <span>{hasAnyUnownedPaidItem ? 'Watch Ad' : 'All owned'}</span>
                      </button>
                    )}
                  </div>

                  <ScrollDivider className="shop-full-span my-2" />

                  {/* Ad Stamp Rewards */}
                  <div className="shop-full-span px-1">
                    <div className="text-xs font-semibold text-[#ffd98a] tabular-nums">
                      Ad Stamp Rewards · {stamps} watched
                    </div>
                    <p className="text-[11px] text-[#ffe6bc]/68 mt-0.5">
                      Optional revives and perk ads each add 1 stamp. You can also unlock these with orbs.
                    </p>
                  </div>

                  {stampTargets.map(({ category, item }) => {
                    const target = item.adStamps ?? 1;
                    const unlocked = isCosmeticOwned(cosmetics, category, item.id);
                    const equipped =
                      cosmetics.equipped[getEquippedKeyForCategory(category)] === item.id;
                    const pct = unlocked
                      ? 100
                      : Math.min(100, Math.round((Math.min(stamps, target) / target) * 100));

                    return (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-2xl bg-[#0c091c]/38 border border-[#ffe0ae]/12 flex items-center gap-3"
                      >
                        <CosmeticPreview category={category} item={item} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-[#fff8ec] truncate">
                            {item.name}
                          </div>
                          {unlocked ? (
                            <div className="text-[11px] text-[#6ee7d8] mt-0.5">Unlocked</div>
                          ) : (
                            <div className="mt-1.5 h-1.5 rounded-full bg-[#fff2dc]/12 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  background: 'linear-gradient(90deg, #d9992b 0%, #ffe28a 100%)',
                                }}
                              />
                            </div>
                          )}
                        </div>
                        {unlocked ? (
                          equipped ? (
                            <span className="min-h-[38px] text-xs font-bold text-[#ffd98a] px-2 shrink-0 flex items-center gap-1 whitespace-nowrap">
                              <CheckGlyph className="w-3.5 h-3.5" />
                              Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCosmetic(category, item.id);
                                showToast(`Equipped ${item.name}`);
                              }}
                              className="lacquer-button min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              Equip
                            </button>
                          )
                        ) : (
                          <span className="text-xs font-semibold tabular-nums text-[#ffe6bc]/78 px-2 shrink-0 whitespace-nowrap">
                            {Math.min(stamps, target)}/{target}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Non-shifting floating feedback toast */}
            {toastText && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-2 px-3.5 py-2 rounded-xl bg-[#120d26]/95 border border-[#ffd98a]/48 text-xs font-semibold text-[#fff6e5] shadow-[0_8px_24px_rgba(4,2,14,0.72)] whitespace-nowrap max-w-[92%] truncate toast-enter"
              >
                {toastText}
              </div>
            )}
          </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shop-done-btn brass-cta mt-2.5 w-full min-h-[44px] rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#fff6e5]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
