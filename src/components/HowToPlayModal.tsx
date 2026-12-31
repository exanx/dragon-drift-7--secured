import { useEffect, useRef, useState } from 'react';
import { CloseIcon, PlaqueCorners, ScrollDivider, SealStamp, StoryIcon } from './DragonEmblem';
import {
  ENEMY_GUIDE_ENTRIES,
  FieldGuideCard,
  FieldGuideTab,
  INCIDENT_GUIDE_GROUPS,
  ITEM_GUIDE_ENTRIES,
  ORB_GUIDE_ENTRIES,
} from './FieldGuideData';

interface GuideStep {
  seal: string;
  title: string;
  subtitle: string;
  body: string;
  controls: string;
  renderArt: () => React.ReactNode;
}

const GUIDE_TABS: readonly { id: FieldGuideTab; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'orbs', label: 'Orbs' },
  { id: 'items', label: 'Items' },
  { id: 'enemies', label: 'Enemies' },
  { id: 'incidents', label: 'Incidents' },
];

function RiseGlideArt() {
  return (
    <svg viewBox="0 0 280 120" className="w-full h-[112px]" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="guide-sky-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f2459" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#120c26" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="guide-path" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.2" />
          <stop offset="55%" stopColor="#ffd98a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#6ee7d8" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="280" height="120" rx="12" fill="url(#guide-sky-glow)" />
      {/* Gentle waves */}
      <path
        d="M0 100 Q35 93 70 100 T140 100 T210 100 T280 100 V120 H0 Z"
        fill="#1a2c4f"
        fillOpacity="0.8"
      />
      <path
        d="M0 100 Q35 93 70 100 T140 100 T210 100 T280 100"
        stroke="#6ee7d8"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      {/* Storm cloud hazard */}
      <g transform="translate(178, 18)">
        <ellipse cx="26" cy="24" rx="22" ry="12" fill="#2c2440" stroke="#7d729e" strokeOpacity="0.55" strokeWidth="1" />
        <circle cx="15" cy="19" r="10" fill="#32284a" />
        <circle cx="29" cy="15" r="12" fill="#3a2e54" />
        <circle cx="42" cy="21" r="9" fill="#2c2440" />
        <path d="M25 28 L20 39 H26 L22 49" stroke="#ffd98a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Flight arc */}
      <path
        d="M22 82 C68 82, 82 34, 138 56 S216 74, 258 46"
        stroke="url(#guide-path)"
        strokeWidth="2.8"
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
      {/* Up arrow hint */}
      <path d="M84 44 L84 26 M78 32 L84 26 L90 32" stroke="#ffd98a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="84" y="21" textAnchor="middle" fill="#ffe6bc" fontSize="9" fontWeight="700" fontFamily="Manrope, sans-serif">
        Hold
      </text>
      {/* Down arrow hint */}
      <path d="M168 62 L168 80 M162 74 L168 80 L174 74" stroke="#9ef0e4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="168" y="92" textAnchor="middle" fill="#9ef0e4" fontSize="9" fontWeight="700" fontFamily="Manrope, sans-serif">
        Release
      </text>
      {/* Dragon gliding */}
      <g transform="translate(124, 48)">
        <circle cx="0" cy="0" r="11" fill="#e03c38" stroke="#ffd98a" strokeWidth="1.5" />
        <circle cx="-12" cy="4" r="7" fill="#c9252b" stroke="#ffd98a" strokeOpacity="0.65" strokeWidth="1.1" />
        <circle cx="-21" cy="10" r="5" fill="#9e1820" stroke="#ffd98a" strokeOpacity="0.5" strokeWidth="0.9" />
        <path d="M-3 -9 L-9 -17 M2 -10 L1 -18" stroke="#ffd98a" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="4" cy="-2" r="2" fill="#fff8ec" />
      </g>
    </svg>
  );
}

function HarmonyArt() {
  return (
    <svg viewBox="0 0 280 120" className="w-full h-[112px]" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="guide-orb-gold" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff8d8" />
          <stop offset="55%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#c97a16" />
        </radialGradient>
        <radialGradient id="guide-burst" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="280" height="120" rx="12" fill="#16102d" fillOpacity="0.72" />
      <circle cx="140" cy="56" r="52" fill="url(#guide-burst)" />
      <path d="M44 56 H236" stroke="#ffd98a" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="4 4" />
      {[44, 92, 140, 188, 236].map((cx, i) => (
        <g key={cx}>
          <circle cx={cx} cy="56" r="16.5" fill="none" stroke="#ffd98a" strokeOpacity={0.32 + i * 0.1} strokeWidth="1.2" />
          <circle cx={cx} cy="56" r="12" fill="url(#guide-orb-gold)" stroke="#241328" strokeWidth="1.4" />
          <path
            d={`M${cx} 48.5 L${cx + 1.9} 54.1 L${cx + 7.5} 56 L${cx + 1.9} 57.9 L${cx} 63.5 L${cx - 1.9} 57.9 L${cx - 7.5} 56 L${cx - 1.9} 54.1 Z`}
            fill="#fffdf4"
          />
        </g>
      ))}
      <text x="140" y="99" textAnchor="middle" fill="#ffd98a" fontSize="11" fontWeight="700" fontFamily="Manrope, sans-serif">
        5 Same-Color Orbs = Harmony Burst + Tail Growth
      </text>
    </svg>
  );
}

function LanternModesArt() {
  return (
    <svg viewBox="0 0 280 120" className="w-full h-[112px]" fill="none" aria-hidden="true">
      <rect x="0" y="0" width="280" height="120" rx="12" fill="#16102d" fillOpacity="0.72" />
      <g transform="translate(56, 24)">
        <path d="M18 0 V8" stroke="#ffd98a" strokeWidth="1.6" />
        <rect x="8" y="8" width="20" height="4" rx="2" fill="#ffd98a" />
        <ellipse cx="18" cy="27" rx="16" ry="18" fill="#e03c38" stroke="#ffd98a" strokeWidth="1.4" />
        <ellipse cx="18" cy="27" rx="7" ry="15" fill="#ffd166" fillOpacity="0.45" />
        <rect x="10" y="43" width="16" height="4" rx="2" fill="#ffd98a" />
        <path d="M18 47 V58 M14 54 L18 59 L22 54" stroke="#ffd98a" strokeWidth="1.4" strokeLinecap="round" />
        <text x="18" y="76" textAnchor="middle" fill="#ffe6bc" fontSize="10" fontWeight="700" fontFamily="Manrope, sans-serif">
          Lanterns
        </text>
      </g>
      <g transform="translate(140, 32)">
        <path
          d="M0 10 C0 4, 8 1, 12 7 C16 1, 24 4, 24 10 C24 18, 12 25, 12 25 C12 25, 0 18, 0 10 Z"
          transform="translate(-12, 4)"
          fill="#ff6f91"
          stroke="#ffd98a"
          strokeWidth="1.2"
        />
        <text x="0" y="52" textAnchor="middle" fill="#ffd98a" fontSize="10" fontWeight="700" fontFamily="Manrope, sans-serif">
          Classic
        </text>
        <text x="0" y="66" textAnchor="middle" fill="#ffe6bc" fillOpacity="0.72" fontSize="9" fontFamily="Manrope, sans-serif">
          3 Hearts
        </text>
      </g>
      <g transform="translate(216, 32)">
        <circle cx="0" cy="17" r="15" fill="#6ee7d8" fillOpacity="0.2" stroke="#6ee7d8" strokeWidth="1.5" />
        <path d="M-8 19 Q-4 12 0 19 T8 19" stroke="#6ee7d8" strokeWidth="2" strokeLinecap="round" />
        <text x="0" y="52" textAnchor="middle" fill="#6ee7d8" fontSize="10" fontWeight="700" fontFamily="Manrope, sans-serif">
          Zen
        </text>
        <text x="0" y="66" textAnchor="middle" fill="#ffe6bc" fillOpacity="0.72" fontSize="9" fontFamily="Manrope, sans-serif">
          Endless Calm
        </text>
      </g>
    </svg>
  );
}

const GUIDE_STEPS: readonly GuideStep[] = [
  {
    seal: '飛',
    title: 'Rise & Glide',
    subtitle: 'One gentle control',
    body: 'Hold anywhere on the sky to soar upward, then release to float down smoothly. Slip between storm clouds and skim above the water.',
    controls: 'Touch & Hold · Space / Up Arrow / W',
    renderArt: () => <RiseGlideArt />,
  },
  {
    seal: '和',
    title: 'Match 5 in a Row',
    subtitle: 'Grow your celestial tail',
    body: 'Collect 5 orbs of the same color without picking up another color in between to trigger a Harmony burst, bonus points, and a new tail segment.',
    controls: 'Watch your 5 orb-streak sockets at top left',
    renderArt: () => <HarmonyArt />,
  },
  {
    seal: '燈',
    title: 'Lanterns & Modes',
    subtitle: 'Play your way, saved anywhere',
    body: 'Catch sky lanterns for extra Light and orbs, finish optional Spark & Trial perks for shields or slow-mo, and sign in anytime to sync offline scores straight to the cloud.',
    controls: 'Classic (3 hearts) · Zen (no hazards)',
    renderArt: () => <LanternModesArt />,
  },
];

interface HowToPlayModalProps {
  mode: 'onboarding' | 'reference';
  closing?: boolean;
  onComplete: () => void;
  onClose: () => void;
  onReplayStory?: () => void;
  bannerOffsetPx?: number;
}

export function HowToPlayModal({
  mode,
  closing = false,
  onComplete,
  onClose,
  onReplayStory,
  bannerOffsetPx = 0,
}: HowToPlayModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<FieldGuideTab>('basics');
  const [fieldGuideUnlocked, setFieldGuideUnlocked] = useState(mode === 'reference');
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const step = GUIDE_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;
  const showFieldGuideTabs = mode === 'reference' || fieldGuideUnlocked;
  const isCodexTab = showFieldGuideTabs && activeTab !== 'basics';

  const switchTab = (tab: FieldGuideTab) => {
    setActiveTab(tab);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (mode === 'onboarding') {
          onComplete();
        } else {
          onClose();
        }
        return;
      }
      if (!isCodexTab) {
        if (e.key === 'ArrowRight' && !isLast) {
          e.preventDefault();
          setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1));
        } else if (e.key === 'ArrowLeft' && !isFirst) {
          e.preventDefault();
          setStepIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCodexTab, isFirst, isLast, mode, onClose, onComplete]);

  return (
    <div
      data-testid="how-to-play-modal"
      className={`absolute inset-0 z-40 flex items-center justify-center p-3 sm:p-5 modal-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={bannerOffsetPx > 0 ? { paddingBottom: `${12 + bannerOffsetPx}px` } : undefined}
      onClick={mode === 'reference' ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        className={`guide-card lacquer-panel short-modal-card w-full ${
          isCodexTab ? 'max-w-[520px]' : 'max-w-[366px]'
        } rounded-3xl px-4 py-4 sm:px-6 sm:py-5 text-center max-h-full flex flex-col overflow-hidden transition-[max-width] duration-200 ${
          closing ? 'card-exit' : 'card-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <PlaqueCorners />

        {/* Anchored Header */}
        <div className="relative w-full flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-semibold tracking-wide text-[#ffd98a] tabular-nums">
            {isCodexTab
              ? `Field Guide · ${GUIDE_TABS.find((t) => t.id === activeTab)?.label ?? ''}`
              : `How to Play · ${stepIndex + 1} / ${GUIDE_STEPS.length}`}
          </span>
          {mode === 'reference' ? (
            <button
              type="button"
              aria-label="Close how to play guide"
              onClick={onClose}
              className="lacquer-button w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            >
              <CloseIcon />
            </button>
          ) : (
            <button
              type="button"
              data-testid="guide-skip-btn"
              onClick={onComplete}
              className="min-h-[36px] px-2.5 text-xs font-semibold text-[#ffe6bc]/76 hover:text-[#fff8ec] cursor-pointer transition-colors whitespace-nowrap"
            >
              Skip
            </button>
          )}
        </div>

        {/* Hairline Field Guide Tab Strip (shown in reference mode or when opened from onboarding) */}
        {showFieldGuideTabs && (
          <div
            role="tablist"
            aria-label="Field Guide sections"
            className="relative mt-2.5 flex items-center justify-between gap-1 border-b border-[#ffd98a]/15 overflow-x-auto no-scrollbar shrink-0"
          >
            {GUIDE_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`guide-tab-${tab.id}`}
                  onClick={() => switchTab(tab.id)}
                  className={`relative px-2 py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                    selected ? 'text-[#ffd98a]' : 'text-[#ffe6bc]/62 hover:text-[#fff6e5]'
                  }`}
                >
                  {tab.label}
                  {selected && (
                    <span
                      className="absolute left-1 right-1 bottom-0 h-[2px] rounded-full"
                      style={{
                        background: 'linear-gradient(90deg, #e5b864 0%, #ffe29e 100%)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content Region */}
        <div
          ref={scrollBodyRef}
          className="relative mt-3 flex-1 min-h-0 overflow-y-auto scroll-lacquer pr-0.5"
        >
          {activeTab === 'basics' && (
            <div className="guide-body-layout w-full flex flex-col items-center">
              <div className="guide-art-col w-full flex flex-col items-center">
                <div className="w-full grid grid-cols-3 gap-1.5 mb-3" aria-hidden="true">
                  {GUIDE_STEPS.map((_, idx) => (
                    <span
                      key={idx}
                      className="h-[3px] rounded-full transition-opacity duration-200"
                      style={{
                        background:
                          idx <= stepIndex
                            ? 'linear-gradient(90deg, #e5b864 0%, #ffe29e 100%)'
                            : 'rgba(255, 232, 194, 0.16)',
                      }}
                    />
                  ))}
                </div>

                <div className="silk-well w-full rounded-2xl p-1.5 overflow-hidden">
                  {step.renderArt()}
                </div>
              </div>

              <div className="guide-text-col mt-3.5 w-full flex flex-col items-center">
                <SealStamp label={step.seal} className="short-modal-seal mb-2 w-7 h-7" />
                <h2
                  id="guide-title"
                  className="text-2xl font-bold text-[#fff6e5]"
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                >
                  {step.title}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-[#ffd98a]/90">
                  {step.subtitle}
                </p>
                <p className="mt-2 text-xs sm:text-[13px] text-[#ffe6bc]/84 leading-relaxed max-w-[300px]">
                  {step.body}
                </p>
                <p className="mt-2 text-[11px] font-medium text-[#9ef0e4]/90">
                  {step.controls}
                </p>

                <ScrollDivider className="guide-divider-portrait w-full mt-3.5" />

                <div className="mt-3.5 w-full flex items-center gap-2.5">
                  {!isFirst && (
                    <button
                      type="button"
                      data-testid="guide-back-btn"
                      onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                      className="lacquer-button min-h-[44px] px-4 rounded-2xl text-sm font-semibold text-[#fff2db] cursor-pointer whitespace-nowrap"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={isLast ? 'guide-finish-btn' : 'guide-next-btn'}
                    onClick={() => {
                      if (isLast) {
                        if (mode === 'onboarding') {
                          onComplete();
                        } else {
                          onClose();
                        }
                      } else {
                        setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1));
                      }
                    }}
                    className="vermilion-cta flex-1 min-h-[44px] px-5 rounded-2xl text-base font-bold cursor-pointer whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {isLast
                      ? mode === 'onboarding'
                        ? 'Start Flight'
                        : 'Got it'
                      : 'Next'}
                  </button>
                </div>

                {mode === 'onboarding' && isLast && !fieldGuideUnlocked && (
                  <button
                    type="button"
                    data-testid="guide-open-codex-btn"
                    onClick={() => {
                      setFieldGuideUnlocked(true);
                      switchTab('orbs');
                    }}
                    className="mt-2 min-h-[34px] px-3 rounded-xl text-xs font-semibold text-[#ffd98a]/88 hover:text-[#fff6e5] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Browse Field Guide
                  </button>
                )}

                {mode === 'reference' && onReplayStory && (
                  <button
                    type="button"
                    data-testid="guide-replay-story-btn"
                    onClick={onReplayStory}
                    className="mt-2 min-h-[36px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#ffe6bc]/80 hover:text-[#fff6e5] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
                  >
                    <StoryIcon />
                    <span>Replay Story</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'orbs' && (
            <div className="space-y-2.5 text-left pb-1">
              <div className="px-1">
                <h2
                  id="guide-title"
                  className="text-lg font-bold text-[#fff6e5]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Orbs & Streaks
                </h2>
                <p className="text-[11.5px] text-[#ffe6bc]/74">
                  Match 5 same-color orbs in a row to trigger a Harmony Burst and grow your tail.
                </p>
              </div>
              {ORB_GUIDE_ENTRIES.map((entry) => (
                <FieldGuideCard key={entry.id} entry={entry} />
              ))}
            </div>
          )}

          {activeTab === 'items' && (
            <div className="space-y-2.5 text-left pb-1">
              <div className="px-1">
                <h2
                  id="guide-title"
                  className="text-lg font-bold text-[#fff6e5]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Special Sky Items
                </h2>
                <p className="text-[11.5px] text-[#ffe6bc]/74">
                  Rare encounters drift across both Classic and Zen skies.
                </p>
              </div>
              {ITEM_GUIDE_ENTRIES.map((entry) => (
                <FieldGuideCard key={entry.id} entry={entry} />
              ))}
            </div>
          )}

          {activeTab === 'enemies' && (
            <div className="space-y-2.5 text-left pb-1">
              <div className="px-1">
                <h2
                  id="guide-title"
                  className="text-lg font-bold text-[#fff6e5]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Enemies & Mythical Creatures
                </h2>
                <p className="text-[11.5px] text-[#ffe6bc]/74">
                  Classic mode only—Zen skies remain serene and hazard-free. Rarer creatures awaken deeper in a run.
                </p>
              </div>
              {ENEMY_GUIDE_ENTRIES.map((entry) => (
                <FieldGuideCard key={entry.id} entry={entry} />
              ))}
            </div>
          )}

          {activeTab === 'incidents' && (
            <div className="space-y-3 text-left pb-1">
              <div className="px-1">
                <h2
                  id="guide-title"
                  className="text-lg font-bold text-[#fff6e5]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Random Sky Incidents
                </h2>
                <p className="text-[11.5px] text-[#ffe6bc]/74">
                  Unusual moments appear rarely between calm stretches of flight—and never stack on top of waves. Deeper runs unveil the full set.
                </p>
              </div>
              {INCIDENT_GUIDE_GROUPS.map((group) => (
                <div key={group.title} className="silk-well rounded-2xl p-3 space-y-2">
                  <div>
                    <h3
                      className="text-sm font-bold leading-snug"
                      style={{ color: group.accent, fontFamily: 'var(--font-display)' }}
                    >
                      {group.title}
                    </h3>
                    <p className="text-[10.5px] text-[#ffe6bc]/65">{group.subtitle}</p>
                  </div>
                  <div className="space-y-1.5 border-t border-[#ffd98a]/10 pt-2">
                    {group.items.map((item) => (
                      <div key={item.name} className="flex flex-col gap-0.5">
                        <div className="flex items-baseline justify-between gap-2 flex-wrap">
                          <span className="text-[11.5px] font-bold text-[#fff6e5]">
                            {item.name}
                          </span>
                          <span className="text-[9.5px] font-semibold text-[#9ef0e4]/85">
                            {item.mode}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-[#ffe6bc]/75 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shared compact footer when browsing Field Guide tabs */}
        {isCodexTab && (
          <div className="relative mt-3 pt-2.5 border-t border-[#ffd98a]/12 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => switchTab('basics')}
              className="lacquer-button min-h-[42px] px-4 rounded-2xl text-xs font-semibold text-[#fff2db] cursor-pointer whitespace-nowrap"
            >
              Basics
            </button>
            <button
              type="button"
              onClick={mode === 'onboarding' ? onComplete : onClose}
              className="vermilion-cta flex-1 min-h-[42px] px-5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {mode === 'onboarding' ? 'Start Flight' : 'Got it'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

