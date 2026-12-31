import React, { useEffect, useRef } from 'react';
import { DragonRenderer } from '../game/renderer';
import type { EnemyPortraitId } from '../game/types';

export type FieldGuideTab = 'basics' | 'orbs' | 'items' | 'enemies' | 'incidents';

export interface GuideCardEntry {
  id: string;
  name: string;
  tag: string;
  tagTone: 'gold' | 'jade' | 'rose' | 'violet';
  summary: string;
  tip: string;
  renderIcon: () => React.ReactNode;
}

let sharedPortraitRenderer: DragonRenderer | null = null;
function getPortraitRenderer(): DragonRenderer {
  if (!sharedPortraitRenderer) {
    sharedPortraitRenderer = new DragonRenderer();
  }
  return sharedPortraitRenderer;
}

function EnemyPortraitCanvas({ id, label }: { id: EnemyPortraitId; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 48;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    getPortraitRenderer().renderEnemyPortrait(ctx, id, size, size);
  }, [id]);

  return (
    <canvas
      ref={canvasRef}
      width={48}
      height={48}
      role="img"
      aria-label={`${label} portrait`}
      className="w-12 h-12 block"
    />
  );
}

export interface IncidentGuideGroup {
  title: string;
  subtitle: string;
  accent: string;
  items: {
    name: string;
    mode: 'Classic & Zen' | 'Classic only' | 'Classic / Zen flyby';
    desc: string;
  }[];
}

function tagClass(tone: GuideCardEntry['tagTone']): string {
  switch (tone) {
    case 'jade':
      return 'text-[#9ef0e4]';
    case 'rose':
      return 'text-[#ff9cb6]';
    case 'violet':
      return 'text-[#d8beff]';
    default:
      return 'text-[#ffd98a]';
  }
}

export function FieldGuideCard({ entry }: { entry: GuideCardEntry }) {
  return (
    <div className="silk-well rounded-2xl p-3 flex items-start gap-3 text-left">
      <div className="w-12 h-12 rounded-xl bg-[#120d26]/80 border border-[#ffd98a]/15 flex items-center justify-center shrink-0 overflow-hidden">
        {entry.renderIcon()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <h3
            className="text-sm font-bold text-[#fff6e5] leading-snug"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {entry.name}
          </h3>
          <span className={`text-[10px] font-semibold tracking-wide ${tagClass(entry.tagTone)}`}>
            {entry.tag}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] leading-relaxed text-[#ffe6bc]/82">
          {entry.summary}
        </p>
        <p className="mt-1 text-[10.5px] font-medium leading-snug text-[#9ef0e4]/88">
          {entry.tip}
        </p>
      </div>
    </div>
  );
}

// ---------- ORB SVG EMBLEMS ----------
function SpiritOrbIcon({ fill, core, glow }: { fill: string; core: string; glow: string }) {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill={glow} fillOpacity="0.22" />
      <circle cx="20" cy="20" r="10.5" fill={fill} stroke="#241328" strokeWidth="1.5" />
      <path d="M20 13 L21.8 18.2 L27 20 L21.8 21.8 L20 27 L18.2 21.8 L13 20 L18.2 18.2 Z" fill={core} />
    </svg>
  );
}

function WildOrbIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fg-wild" x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffb347" />
          <stop offset="50%" stopColor="#ff6f91" />
          <stop offset="100%" stopColor="#6ee7d8" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="16" fill="url(#fg-wild)" fillOpacity="0.26" />
      <circle cx="20" cy="20" r="10.5" fill="url(#fg-wild)" stroke="#fff6e5" strokeWidth="1.4" />
      <path d="M20 12 L22 18 L28 20 L22 22 L20 28 L18 22 L12 20 L18 18 Z" fill="#fffdf6" />
    </svg>
  );
}

function CloudOrbIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="15" fill="#d9f0ff" fillOpacity="0.18" />
      <ellipse cx="20" cy="22" rx="11" ry="6.5" fill="#eef6ff" stroke="#8ec8ff" strokeWidth="1.2" />
      <circle cx="15" cy="18" r="5" fill="#ffffff" />
      <circle cx="22" cy="16.5" r="6" fill="#f4f9ff" />
      <circle cx="27" cy="20" r="4" fill="#eef6ff" />
    </svg>
  );
}

function DecoyOrbIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <circle
        cx="20"
        cy="20"
        r="10.5"
        stroke="#ffd166"
        strokeOpacity="0.72"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      <circle cx="20" cy="20" r="4" stroke="#ffe6bc" strokeOpacity="0.3" strokeWidth="1" />
    </svg>
  );
}

// ---------- ITEM SVG EMBLEMS ----------
function RingIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <ellipse cx="19" cy="20" rx="6" ry="14" stroke="#6ee7d8" strokeWidth="3.2" />
      <ellipse cx="22" cy="20" rx="4.5" ry="12" stroke="#ffd98a" strokeOpacity="0.75" strokeWidth="1.4" />
      <circle cx="19" cy="6" r="2.2" fill="#ffd98a" />
    </svg>
  );
}

function CometIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <path d="M12 18 L34 8 L20 26 Z" fill="#ffd98a" fillOpacity="0.45" />
      <path d="M14 20 L31 11" stroke="#fff6d6" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="13" cy="23" r="6" fill="#ffd166" stroke="#fff8e0" strokeWidth="1.4" />
      <circle cx="11.5" cy="21.5" r="2" fill="#ffffff" />
    </svg>
  );
}

function PearlIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="14" fill="#bff4ff" fillOpacity="0.22" />
      <circle cx="20" cy="20" r="9.5" fill="#d9f8ff" stroke="#7bdff2" strokeWidth="1.6" />
      <ellipse cx="16.8" cy="16.5" rx="3" ry="2.2" fill="#ffffff" transform="rotate(-25 16.8 16.5)" />
      <path d="M20 13 V27 M13 20 H27" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}

function LanternIcon() {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none" aria-hidden="true">
      <path d="M20 4 V9" stroke="#ffd98a" strokeWidth="1.6" />
      <rect x="14" y="9" width="12" height="3" rx="1.2" fill="#ffd98a" />
      <ellipse cx="20" cy="21" rx="10" ry="10.5" fill="#e03c38" stroke="#ffd98a" strokeWidth="1.4" />
      <ellipse cx="20" cy="21" rx="4.5" ry="9" fill="#ffd166" fillOpacity="0.45" />
      <rect x="15" y="30" width="10" height="2.8" rx="1.2" fill="#ffd98a" />
      <path d="M20 32.8 V36.5" stroke="#ffd98a" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export const ORB_GUIDE_ENTRIES: readonly GuideCardEntry[] = [
  {
    id: 'spirit_orbs',
    name: 'Amber, Rose & Jade Orbs',
    tag: 'Match 5',
    tagTone: 'gold',
    summary: 'Core sky orbs that score Light and fill your 5 orb-streak sockets at top left.',
    tip: 'Tip: Grab 5 of the same color in a row for a Harmony Burst, bonus Light, and +1 tail segment.',
    renderIcon: () => <SpiritOrbIcon fill="#ffb347" core="#fffdf4" glow="#ffd166" />,
  },
  {
    id: 'wild_orb',
    name: 'Rainbow Wild Orb',
    tag: 'Streak Saver',
    tagTone: 'violet',
    summary: 'A rare shimmering orb that automatically matches whatever color streak you currently hold.',
    tip: 'Tip: Save your streak line when a Wild Orb appears—it can instantly finish a 5-orb Harmony Burst.',
    renderIcon: () => <WildOrbIcon />,
  },
  {
    id: 'cloud_orb',
    name: 'Featherlight Cloud Orb',
    tag: 'Perk Special',
    tagTone: 'jade',
    summary: 'Luminous white orbs that appear during Featherlight Sky Trials without breaking your color streak.',
    tip: 'Tip: Collect them back-to-back to shrink your dragon silhouette briefly for easier dodging.',
    renderIcon: () => <CloudOrbIcon />,
  },
  {
    id: 'mirage_decoy',
    name: 'Mirage Echo Orb',
    tag: 'Harmless Decoy',
    tagTone: 'rose',
    summary: 'During Firefly Mirage skies, dashed glowing rings drift beside real orbs and vanish on touch.',
    tip: 'Tip: Look for the solid bright star core to spot real orbs—decoys never hurt you or break your streak.',
    renderIcon: () => <DecoyOrbIcon />,
  },
];

export const ITEM_GUIDE_ENTRIES: readonly GuideCardEntry[] = [
  {
    id: 'cloud_ring',
    name: 'Jade Cloud Ring & Golden Gate',
    tag: 'Streak Bonus',
    tagTone: 'jade',
    summary: 'Thread straight through a floating Jade Ring for bonus Light and Celestial Ascent charge. Every 3rd ring in a row opens a Golden Gate worth double plus extra Spirit Orbs.',
    tip: 'Tip: Missing a ring resets the ring streak gently with no damage penalty.',
    renderIcon: () => <RingIcon />,
  },
  {
    id: 'sky_comet',
    name: 'Shooting Star Comet',
    tag: 'Rare Catch',
    tagTone: 'gold',
    summary: 'A bright comet streaking diagonally downward across the sky. Catching it bursts bonus Light, extra Spirit Orbs, and Ascent charge.',
    tip: 'Tip: Watch for the high-angle streak entering from the right edge so you can climb to intercept it.',
    renderIcon: () => <CometIcon />,
  },
  {
    id: 'sky_pearl',
    name: 'Luminous Sky Pearl',
    tag: 'Heal + Magnet',
    tagTone: 'jade',
    summary: 'Restores 1 missing heart in Classic (or awards bonus Light at full hearts) and activates a temporary orb magnet pulse.',
    tip: 'Tip: Even in Classic storms, save your focus for Pearls when you are down to your last heart.',
    renderIcon: () => <PearlIcon />,
  },
  {
    id: 'festival_lantern',
    name: 'Golden Festival Lantern',
    tag: 'Bonus Treasure',
    tagTone: 'gold',
    summary: 'A warm drifting sky lantern carrying extra Light, Spirit Orbs, and Ascent charge whenever you sweep through it.',
    tip: 'Tip: Pair lanterns with Sky Trials or Celestial Ascent for doubled rewards.',
    renderIcon: () => <LanternIcon />,
  },
];

export const ENEMY_GUIDE_ENTRIES: readonly GuideCardEntry[] = [
  {
    id: 'oni_scout',
    name: 'Scout Oni',
    tag: 'Classic · Oni Rank',
    tagTone: 'gold',
    summary: 'Drifts smoothly across the sky with a gentle vertical sway—the baseline rhythm of Classic flight.',
    tip: 'Dodge: Skim slightly above or below to earn a bonus Near-Miss Graze once skies warm up.',
    renderIcon: () => <EnemyPortraitCanvas id="scout" label="Scout Oni" />,
  },
  {
    id: 'oni_enraged',
    name: 'Enraged Oni',
    tag: 'Classic · Oni Rank',
    tagTone: 'rose',
    summary: 'Crimson-horned dragon weaving up and down in wider sweeping arcs across its lane.',
    tip: 'Dodge: Watch its peak turning point and slip through the lane behind its swing.',
    renderIcon: () => <EnemyPortraitCanvas id="enraged" label="Enraged Oni" />,
  },
  {
    id: 'oni_swift',
    name: 'Swift Oni',
    tag: 'Classic · Oni Rank',
    tagTone: 'rose',
    summary: 'Sounds a brief warning horn on the right edge, locks its altitude once, then dashes straight across.',
    tip: 'Dodge: Move off the warning line after the horn—it never homes mid-dash.',
    renderIcon: () => <EnemyPortraitCanvas id="swift" label="Swift Oni" />,
  },
  {
    id: 'cinder_crow',
    name: 'Cinder Crow',
    tag: 'Classic · Mythical',
    tagTone: 'gold',
    summary: 'Three-eyed obsidian sun crow trailing warm embers. Enters level, tucks its wings with a glint, and carves one curved swoop arc.',
    tip: 'Dodge: Hold steady on the opposite side of its swoop curve as its wings tuck.',
    renderIcon: () => <EnemyPortraitCanvas id="crow" label="Cinder Crow" />,
  },
  {
    id: 'spirit_moth',
    name: 'Spirit Moth',
    tag: 'Classic · Mythical',
    tagTone: 'violet',
    summary: 'Translucent moon-silver moth drifting in a graceful double-wave flutter surrounded by starlight dust.',
    tip: 'Dodge: Wait for the wide wave crest and thread smoothly underneath its luminous body.',
    renderIcon: () => <EnemyPortraitCanvas id="moth" label="Spirit Moth" />,
  },
  {
    id: 'tempest_carp',
    name: 'Tempest Carp',
    tag: 'Classic · Mythical',
    tagTone: 'jade',
    summary: 'Armored cobalt-and-brass sky koi that launches from low or high edges in a sweeping parabolic leap.',
    tip: 'Dodge: Read the angle of its nose as it enters—its arc stays completely predictable.',
    renderIcon: () => <EnemyPortraitCanvas id="carp" label="Tempest Carp" />,
  },
  {
    id: 'mirror_crane',
    name: 'Mirror Crane',
    tag: 'Classic · Mythical',
    tagTone: 'rose',
    summary: 'Ivory sacred crane that pauses mid-sky with a crimson eye-flare telegraph, locks altitude once, and darts straight left.',
    tip: 'Dodge: Bait the lock while it hovers, then rise or dip cleanly before it darts.',
    renderIcon: () => <EnemyPortraitCanvas id="crane" label="Mirror Crane" />,
  },
  {
    id: 'eclipse_kirin',
    name: 'Eclipse Kirin',
    tag: 'Classic · Mythical',
    tagTone: 'gold',
    summary: 'Crowned midnight-indigo dragon-stag with molten-gold antlers bounding upward in rhythmic hoof-ring hops.',
    tip: 'Dodge: Slip cleanly beneath its stride when it arches high into the sky. Only one ever stalks the sky at once.',
    renderIcon: () => <EnemyPortraitCanvas id="kirin" label="Eclipse Kirin" />,
  },
];

export const INCIDENT_GUIDE_GROUPS: readonly IncidentGuideGroup[] = [
  {
    title: 'Sky & Weather Shifts',
    subtitle: 'Short atmospheric turns with unmistakable visual cues',
    accent: '#9ef0e4',
    items: [
      { name: 'Sakura Squall', mode: 'Classic & Zen', desc: 'Swirling rose petals sweep the sky while new orbs match Rose for fast streaks.' },
      { name: 'Sunshower Prism', mode: 'Classic & Zen', desc: 'Silver rain and a soft rainbow guarantee two Rainbow Wild Orbs.' },
      { name: 'Lantern Release', mode: 'Classic & Zen', desc: 'Warm lanterns rise across the horizon alongside 3 bonus collectible lanterns.' },
      { name: 'Crosswind Gust', mode: 'Classic & Zen', desc: 'Tilted wind streaks gently nudge your climb or drift for a brief stretch.' },
      { name: 'Thunderhead Flash', mode: 'Classic only', desc: 'Storm clouds dim the sky while rhythmic lightning flashes keep enemies readable.' },
    ],
  },
  {
    title: 'Treasure & Blessing Showers',
    subtitle: 'High-value orb ribbons, arches, and rare rescues',
    accent: '#ffd98a',
    items: [
      { name: 'Meteor Orb Cascade', mode: 'Classic & Zen', desc: 'A diagonal ribbon of 14 tightly spaced orbs streaks downward like falling stars.' },
      { name: 'Triple Ring Arch', mode: 'Classic & Zen', desc: 'Three Jade Rings form a curved slalom ending in a Golden Gate.' },
      { name: 'Jade Tide', mode: 'Classic & Zen', desc: 'A gentle curving stream of 6 bonus jade orbs drifts across the sky.' },
      { name: 'Pearl Shrine', mode: 'Classic & Zen', desc: 'A healing Sky Pearl drifts in surrounded by a matching halo of 6 orbs.' },
      { name: 'Golden Twin Comets', mode: 'Classic & Zen', desc: 'Two opposite-arc comets cross the sky at once for double rewards.' },
    ],
  },
  {
    title: 'Mythic & Squad Encounters',
    subtitle: 'Special squadrons appearing deeper in your journey',
    accent: '#ff9cb6',
    items: [
      { name: 'Tribe Parade', mode: 'Classic / Zen flyby', desc: 'Classic briefly sends a matched squadron of dragons flying in formation.' },
      { name: 'Solar Eclipse', mode: 'Classic only', desc: 'Darkened sun ring summons your highest unlocked mythic foe with bonus orb Light.' },
      { name: 'Cinder Crow Flock', mode: 'Classic only', desc: 'Up to 3 Cinder Crows swoop through in a staggered high-low-high rhythm.' },
      { name: 'Koi Sky Fountain', mode: 'Classic only', desc: 'Pair of leaping Tempest Carp toss a shimmering arc of orbs overhead.' },
      { name: 'Mirror Crane Duel', mode: 'Classic only', desc: 'A Mirror Crane shows its dart sightline—grazing it awards a Double Graze bonus.' },
    ],
  },
  {
    title: 'Gravity & Playfield Twists',
    subtitle: 'Playful physics surprises and peaceful breathers',
    accent: '#d8beff',
    items: [
      { name: 'Cloud Drift', mode: 'Classic & Zen', desc: 'Rising mist motes soften gravity so your dragon hovers much more floatily.' },
      { name: 'Eye of the Storm', mode: 'Classic only', desc: 'Pauses hazards briefly while golden orbs gather safely in the center lane.' },
      { name: 'Tailwind Rush', mode: 'Classic & Zen', desc: 'Smooth speed burst where every orb collected earns extra bonus Light.' },
      { name: 'Mirror Color Flip', mode: 'Classic & Zen', desc: 'Transforms orbs on screen to match your streak color for effortless Harmony bursts.' },
      { name: 'Firefly Mirage', mode: 'Classic & Zen', desc: 'Golden fireflies glow while dashed echo decoys float harmlessly beside real orbs.' },
    ],
  },
];
