import { GamePhase } from './types';

/**
 * Bottom banner ad is shown exclusively during active gameplay so the start
 * screen and all menu/overlay screens stay full-bleed and uncluttered.
 */
export function shouldShowBannerForPhase(phase: GamePhase): boolean {
  return phase === 'playing';
}

export interface AdPolicyConfig {
  /** Number of Play / new-game clicks that trigger a separate interstitial ad. */
  playClicksPerInterstitial: number;
}

export const AD_POLICY_DEFAULTS: AdPolicyConfig = {
  playClicksPerInterstitial: 6,
};

export interface AdPacingState {
  /** Independent counter of Play / Fly again / Restart clicks since the last interstitial ad. */
  playClicksSinceInterstitial: number;
  /** Timestamp of the last interstitial ad shown (separate from rewarded ads). */
  lastInterstitialShownAt: number;
  /** Timestamp of the last rewarded ad completed (separate from interstitial ads). */
  lastRewardedWatchedAt: number;
}

export function createDefaultAdPacing(): AdPacingState {
  return {
    playClicksSinceInterstitial: 0,
    lastInterstitialShownAt: 0,
    lastRewardedWatchedAt: 0,
  };
}

function toSafeNonNegInt(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function normalizeAdPacing(input: Partial<AdPacingState> | null | undefined): AdPacingState {
  if (!input || typeof input !== 'object') {
    return createDefaultAdPacing();
  }
  return {
    playClicksSinceInterstitial: toSafeNonNegInt(input.playClicksSinceInterstitial),
    lastInterstitialShownAt: toSafeNonNegInt(input.lastInterstitialShownAt),
    lastRewardedWatchedAt: toSafeNonNegInt(input.lastRewardedWatchedAt),
  };
}

/**
 * Pure gate deciding whether the standalone interstitial ad should appear.
 * Triggers strictly after every 6 Play button clicks (6 new game plays),
 * completely independent of the bottom banner and rewarded ads.
 */
export function canShowInterstitial(
  pacing: AdPacingState,
  policy: AdPolicyConfig = AD_POLICY_DEFAULTS
): boolean {
  return pacing.playClicksSinceInterstitial >= policy.playClicksPerInterstitial;
}

export function recordPlayButtonClick(pacing: AdPacingState): AdPacingState {
  return {
    playClicksSinceInterstitial: pacing.playClicksSinceInterstitial + 1,
    lastInterstitialShownAt: pacing.lastInterstitialShownAt,
    lastRewardedWatchedAt: pacing.lastRewardedWatchedAt,
  };
}

export function recordInterstitialShown(pacing: AdPacingState, nowMs: number): AdPacingState {
  return {
    playClicksSinceInterstitial: 0,
    lastInterstitialShownAt: Math.max(0, Math.floor(nowMs)),
    lastRewardedWatchedAt: pacing.lastRewardedWatchedAt,
  };
}

/**
 * Rewarded ads are tracked completely separately and do NOT affect the
 * interstitial Play-button counter or cooldown.
 */
export function recordRewardedWatched(pacing: AdPacingState, nowMs: number): AdPacingState {
  return {
    playClicksSinceInterstitial: pacing.playClicksSinceInterstitial,
    lastInterstitialShownAt: pacing.lastInterstitialShownAt,
    lastRewardedWatchedAt: Math.max(0, Math.floor(nowMs)),
  };
}
