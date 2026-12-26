import { useEffect, useRef, useState } from 'react';
import { GAMEPLAY_BANNER_HEIGHT_PX, PreviewAdState } from '../lib/adService';
import { CloseIcon, PlaqueCorners, ScrollDivider, SealStamp } from './DragonEmblem';

function PlayFilmGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="4.5"
        width="19"
        height="15"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path d="M10 9.1L15.6 12L10 14.9V9.1Z" fill="currentColor" />
    </svg>
  );
}

interface GameplayAdBannerProps {
  visible: boolean;
  isPreviewMode: boolean;
  onReserveHeightChange?: (px: number) => void;
}

/**
 * Transparent tap-blocking bottom strip shown exclusively during active gameplay.
 * Live world water/ground scenery continues scrolling across both sides while the
 * centered ad rests inside a subtle antique-gold lacquer plaque:
 * - On web preview: exact 350x50 centered (fluid width only if viewport < 350px).
 * - On native Android: centered 320x50 backing frame behind AdMob BANNER (320x50 dp).
 */
export function GameplayAdBanner({
  visible,
  isPreviewMode,
  onReserveHeightChange,
}: GameplayAdBannerProps) {
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!onReserveHeightChange) return;
    if (!visible) {
      onReserveHeightChange(0);
      return;
    }
    const el = stripRef.current;
    if (!el) return;

    const report = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      onReserveHeightChange(h > 0 ? h : GAMEPLAY_BANNER_HEIGHT_PX);
    };
    report();

    if (typeof ResizeObserver === 'undefined') {
      return () => onReserveHeightChange(0);
    }
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => {
      observer.disconnect();
      onReserveHeightChange(0);
    };
  }, [onReserveHeightChange, visible]);

  if (!visible) return null;

  return (
    <div
      ref={stripRef}
      data-testid="gameplay-ad-banner"
      aria-label="Advertisement"
      className="absolute bottom-0 left-0 right-0 z-40 flex items-start justify-center pointer-events-auto"
      style={{
        height: `calc(${GAMEPLAY_BANNER_HEIGHT_PX}px + var(--safe-bottom))`,
        paddingBottom: 'var(--safe-bottom)',
      }}
    >
      {isPreviewMode ? (
        <div
          data-testid="gameplay-ad-banner-slot"
          className="w-full max-w-[350px] h-[50px] rounded-[10px] px-3 flex items-center justify-between gap-2.5"
          style={{
            background:
              'linear-gradient(180deg, rgba(24, 19, 54, 0.94) 0%, rgba(12, 9, 28, 0.96) 100%)',
            border: '1px solid rgba(255, 217, 138, 0.44)',
            boxShadow:
              '0 4px 18px rgba(5, 3, 14, 0.52), inset 0 1px 0 rgba(255, 240, 200, 0.18)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0 text-[11px]">
            <span className="font-bold tracking-[0.04em] text-[#ffd98a] shrink-0">
              Ad
            </span>
            <span aria-hidden="true" className="text-[#ffe6bc]/35 shrink-0">
              ·
            </span>
            <span className="font-medium text-[#fff2dc]/90 truncate tabular-nums">
              Test Banner 350×50
            </span>
          </div>
          <span className="text-[10px] font-medium text-[#ffe6bc]/58 shrink-0 whitespace-nowrap">
            Preview
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="w-[320px] max-w-full h-[50px] rounded-[10px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(24, 19, 54, 0.88) 0%, rgba(12, 9, 28, 0.92) 100%)',
            border: '1px solid rgba(255, 217, 138, 0.38)',
            boxShadow: '0 4px 16px rgba(5, 3, 14, 0.45)',
          }}
        >
          <span className="sr-only">Banner ad space</span>
        </div>
      )}
    </div>
  );
}

interface ReviveOfferModalProps {
  score: number;
  tailLength: number;
  closing?: boolean;
  onWatchAd: () => void;
  onDecline: () => void;
}

export function ReviveOfferModal({
  score,
  tailLength,
  closing = false,
  onWatchAd,
  onDecline,
}: ReviveOfferModalProps) {
  return (
    <div
      className={`absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 modal-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="revive-title"
        className={`revive-card lacquer-panel w-full max-w-[342px] rounded-3xl px-5 py-5 sm:px-6 sm:py-7 text-center max-h-full overflow-y-auto scroll-lacquer ${
          closing ? 'card-exit' : 'card-enter'
        }`}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col items-center">
          <SealStamp label="再" className="mb-2.5 w-7 h-7" />
          <h2
            id="revive-title"
            className="text-2xl font-bold text-[#fff6e5]"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            Second chance?
          </h2>
          <p className="mt-1.5 text-sm font-medium text-[#ffe6bc]/82 tabular-nums">
            Light {score} · Tail {tailLength}
          </p>
          <p className="mt-2.5 text-xs text-[#ffe6bc]/74 leading-relaxed max-w-[260px]">
            Watch a short ad to restore 1 heart, clear nearby storm clouds, and continue this flight.
          </p>

          <ScrollDivider className="w-full mt-4" />

          <div className="revive-actions-row mt-5 w-full flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="revive-watch-btn"
              onClick={onWatchAd}
              className="brass-cta w-full min-h-[52px] px-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <PlayFilmGlyph className="w-4 h-4 shrink-0" />
              <span>Watch Ad · Revive</span>
            </button>
            <button
              type="button"
              data-testid="revive-decline-btn"
              onClick={onDecline}
              className="w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#ffe6bc]/76 hover:text-[#fff8ec] cursor-pointer transition-colors whitespace-nowrap"
            >
              No thanks
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface WebAdPreviewOverlayProps {
  ad: PreviewAdState;
  closing?: boolean;
  onFinish: (completed: boolean) => void;
}

/**
 * Faithful non-native browser preview simulating Android AdMob rewarded and
 * interstitial formats without delaying real devices or blocking layout QA.
 */
export function WebAdPreviewOverlay({ ad, closing = false, onFinish }: WebAdPreviewOverlayProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (closing) return;
    setElapsedMs(0);
    const interval = window.setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - ad.startedAt));
    }, 60);
    return () => window.clearInterval(interval);
  }, [ad.startedAt, closing]);

  const progress = Math.min(1, elapsedMs / Math.max(1, ad.durationMs));
  const remainingSec = Math.max(0, Math.ceil((ad.durationMs - elapsedMs) / 1000));
  const finished = elapsedMs >= ad.durationMs;
  const isRewarded = ad.kind === 'rewarded';

  useEffect(() => {
    if (closing) return;
    if (!finished) return;
    if (!isRewarded) return;
    const autoClose = window.setTimeout(() => {
      onFinish(true);
    }, 280);
    return () => window.clearTimeout(autoClose);
  }, [closing, finished, isRewarded, onFinish]);

  return (
    <div
      data-testid={`web-ad-preview-${ad.kind}`}
      className={`absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-5 ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={{
        background: 'rgba(6, 5, 18, 0.96)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isRewarded ? 'Rewarded ad preview' : 'Interstitial ad preview'}
        className={`lacquer-panel w-full max-w-[348px] rounded-3xl px-5 py-5 sm:px-6 sm:py-6 text-center max-h-full overflow-y-auto scroll-lacquer ${
          closing ? 'card-exit' : 'card-enter'
        }`}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col items-center">
          <div className="w-full flex items-center justify-between gap-2 mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#ffd98a]">
              {isRewarded ? 'Rewarded Ad Preview' : 'Interstitial Preview'}
            </span>
            {!isRewarded && finished ? (
              <button
                type="button"
                aria-label="Close ad preview"
                onClick={() => onFinish(true)}
                className="lacquer-button w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <CloseIcon />
              </button>
            ) : (
              <span className="text-[11px] font-semibold tabular-nums text-[#ffe6bc]/72">
                {finished ? 'Ready' : `${remainingSec}s`}
              </span>
            )}
          </div>

          <div className="silk-well w-full py-10 px-4 rounded-2xl flex flex-col items-center justify-center gap-2.5 border border-[#ffd98a]/24">
            <div className="w-12 h-12 rounded-2xl bg-[#ffd98a]/14 border border-[#ffd98a]/35 flex items-center justify-center text-[#ffd98a]">
              <PlayFilmGlyph className="w-6 h-6" />
            </div>
            <p
              className="text-lg font-bold text-[#fff6e5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isRewarded ? 'Simulated Reward Video' : 'Interstitial Ad Break'}
            </p>
            <p className="text-xs text-[#ffe6bc]/72 leading-relaxed max-w-[240px]">
              {isRewarded
                ? 'On Android, your Google AdMob rewarded video plays here.'
                : 'Appears every 6 new games. Separate from banner and rewarded ads.'}
            </p>
          </div>

          {/* Smooth progress bar */}
          <div className="mt-4 w-full h-1.5 rounded-full bg-[#fff2dc]/12 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${Math.round(progress * 100)}%`,
                background: 'linear-gradient(90deg, #e0a63b 0%, #ffe28a 100%)',
              }}
            />
          </div>

          <div className="mt-4 w-full flex flex-col gap-2">
            {isRewarded ? (
              finished ? (
                <button
                  type="button"
                  onClick={() => onFinish(true)}
                  className="brass-cta w-full min-h-[46px] rounded-2xl text-sm font-bold cursor-pointer"
                >
                  {ad.rewardLabel ?? 'Claim Reward'}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="web-ad-close-early"
                  onClick={() => onFinish(false)}
                  className="lacquer-button w-full min-h-[44px] rounded-2xl text-xs font-semibold text-[#ffe6bc]/82 cursor-pointer"
                >
                  Close early (no reward)
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={!finished}
                data-testid="web-interstitial-close"
                onClick={() => onFinish(true)}
                className="lacquer-button w-full min-h-[46px] rounded-2xl text-sm font-semibold text-[#fff2dc] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {finished ? 'Continue' : `Continue in ${remainingSec}s`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
