import { AvatarFrameId } from '../game/cosmetics';
import { PortraitId } from '../game/portraits';
import { getSkinById } from '../game/rules';
import { DragonSkinId, GameMode } from '../game/types';
import { HelpIcon, MuteIcon, OrbGlyph, ShopGlyph, TitleCrest, TrophyGlyph } from './DragonEmblem';
import { ProfileAvatar } from './ProfileAvatar';

interface TitleOverlayProps {
  mode: GameMode;
  bestScore: number;
  bestTail?: number;
  orbBalance: number;
  skin: DragonSkinId;
  muted: boolean;
  signedIn: boolean;
  displayName: string;
  portraitId: PortraitId;
  frameId?: AvatarFrameId;
  onStart: () => void;
  onModeChange: (mode: GameMode) => void;
  onOpenCoats: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
  bannerOffsetPx?: number;
}

export function TitleOverlay({
  mode,
  bestScore,
  bestTail = 0,
  orbBalance,
  skin,
  muted,
  signedIn,
  displayName,
  portraitId,
  frameId = 'brass',
  onStart,
  onModeChange,
  onOpenCoats,
  onOpenLeaderboard,
  onOpenProfile,
  onOpenGuide,
  onToggleMute,
  bannerOffsetPx = 0,
}: TitleOverlayProps) {
  const activeSkin = getSkinById(skin);

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center pointer-events-none"
      style={{
        paddingTop: 'max(10px, var(--safe-top))',
        paddingBottom: `calc(max(12px, var(--safe-bottom)) + ${bannerOffsetPx}px)`,
        paddingLeft: 'max(14px, var(--safe-left))',
        paddingRight: 'max(14px, var(--safe-right))',
      }}
    >
      <div className="w-full max-w-[1160px] flex-1 min-h-0 flex flex-col items-center justify-between">
        {/* Top Bar: Lacquered profile medallion on left, Orb purse + Ranks + Audio on right */}
        <div className="w-full flex items-center justify-between gap-2 shrink-0 title-enter">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenProfile();
            }}
            className="pointer-events-auto lacquer-button min-h-[44px] pl-1.5 pr-3 rounded-2xl flex items-center gap-2 cursor-pointer max-w-[186px] min-w-0 focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
            aria-label="Open player profile"
          >
            <ProfileAvatar portraitId={portraitId} frameId={frameId} size="xs" highlighted={signedIn} />
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-[#fff6e5] truncate leading-tight">
                {signedIn ? displayName : 'Sign in'}
              </div>
              {bestScore > 0 || bestTail > 0 ? (
                <div className="text-[10px] font-semibold tabular-nums text-[#ffd98a] leading-tight truncate">
                  {bestScore > 0 ? `Best ${bestScore}` : ''}
                  {bestScore > 0 && bestTail > 0 ? ' · ' : ''}
                  {bestTail > 0 ? `Tail ${bestTail}` : ''}
                </div>
              ) : (
                <div className="text-[10px] font-medium text-[#ffe6bc]/65 leading-tight">
                  Profile
                </div>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCoats();
              }}
              aria-label={`Spirit orbs balance: ${orbBalance}. Open Dragon Shop`}
              className="pointer-events-auto lacquer-button min-h-[44px] pl-2.5 pr-3 rounded-2xl flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
            >
              <OrbGlyph className="w-4 h-4" />
              <span className="text-xs font-bold tabular-nums text-[#fff6e5]">
                {orbBalance}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open high scores leaderboard"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
            >
              <TrophyGlyph className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="title-guide-btn"
              aria-label="How to play"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGuide();
              }}
              className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
            >
              <HelpIcon />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
            >
              <MuteIcon muted={muted} />
            </button>
          </div>
        </div>

        {/* Upper calm negative-space lockup — keeps center sky open for the live dragon */}
        <div className="flex flex-col items-center shrink-0 title-enter title-delay-1">
          <TitleCrest />
        </div>

        {/* Open sky breathing room for the gliding dragon */}
        <div className="title-spacer" aria-hidden="true" />

        {/* Lower Thumb-Zone Action Cluster */}
        <div className="short-title-actions flex flex-col items-center gap-2 sm:gap-3 w-full max-w-[336px] pointer-events-auto shrink-0 title-enter title-delay-2">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="short-play-btn vermilion-cta w-full min-h-[48px] sm:min-h-[56px] px-7 rounded-2xl text-[20px] sm:text-[22px] font-bold tracking-wide flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe5a8] cursor-pointer whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span className="w-1.5 h-1.5 rotate-45 bg-[#ffe6ae]/85 shrink-0" aria-hidden="true" />
            <span>Play</span>
            <span className="w-1.5 h-1.5 rotate-45 bg-[#ffe6ae]/85 shrink-0" aria-hidden="true" />
          </button>

          {/* Handcrafted mode tablet + Dragon Shop plaque */}
          <div className="flex items-center justify-center gap-2.5 w-full">
            <div
              className="silk-well mode-switch-track relative grid grid-cols-2 items-center p-1 rounded-2xl flex-1"
              role="tablist"
              aria-label="Flight mode"
            >
              <span
                aria-hidden="true"
                className={`mode-switch-thumb ${mode === 'zen' ? 'is-zen' : ''}`}
              >
                <span
                  className={`mode-switch-layer mode-switch-brass ${
                    mode === 'classic' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <span
                  className={`mode-switch-layer mode-switch-jade ${
                    mode === 'zen' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </span>
              {(['classic', 'zen'] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onModeChange(m)}
                    className={`short-mode-btn mode-switch-btn relative z-10 min-h-[40px] sm:min-h-[42px] px-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#fff6e0] ${
                      active
                        ? m === 'zen'
                          ? 'text-[#0b261e]'
                          : 'text-[#221329]'
                        : 'text-[#fff0d8]/82 hover:text-[#fff8ec]'
                    }`}
                  >
                    {m === 'classic' ? 'Classic' : 'Zen'}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenCoats}
              className="short-shop-btn lacquer-button min-h-[48px] sm:min-h-[50px] px-3.5 rounded-2xl text-sm font-bold text-[#fff2dc] flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
            >
              <ShopGlyph className="w-4 h-4" />
              <span>Shop</span>
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#ffe6bc]/80 shrink-0"
                style={{ backgroundColor: activeSkin.body }}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Quiet unboxed flight hint */}
          <p className="text-[11px] sm:text-xs font-medium text-[#fff2db]/84 hud-text-shadow text-center whitespace-nowrap title-enter title-delay-3">
            Hold to rise · Release to sink · Match 3 orbs
          </p>
        </div>
      </div>
    </div>
  );
}
