import {
  AdPacingState,
  canShowInterstitial,
  recordInterstitialShown,
  recordPlayButtonClick,
  recordRewardedWatched,
  shouldShowBannerForPhase,
} from '../game/adPolicy';
import { isNativeAndroid } from '../game/nativeBridge';
import { loadAdPacing, saveAdPacing } from '../game/storage';
import { GamePhase } from '../game/types';

export const GAMEPLAY_BANNER_HEIGHT_PX = 50;

const TEST_AD_UNIT_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
} as const;

export type PreviewAdKind = 'rewarded' | 'interstitial';

export interface PreviewAdState {
  kind: PreviewAdKind;
  startedAt: number;
  durationMs: number;
  rewardLabel?: string;
}

export interface AdSnapshot {
  enabled: boolean;
  isNative: boolean;
  isPreviewMode: boolean;
  bannerVisible: boolean;
  bannerHeightPx: number;
  rewardedReady: boolean;
  interstitialReady: boolean;
  previewAd: PreviewAdState | null;
  pacing: AdPacingState;
}

interface RewardedCallbacks {
  rewardLabel?: string;
  onBeforeShow?: () => void;
  onComplete: (rewarded: boolean) => void;
}

interface InterstitialCallbacks {
  onBeforeShow?: () => void;
  onProceed: () => void;
}

type AdListener = () => void;

function readEnvFlag(name: string, defaultValue: boolean): boolean {
  const raw = (import.meta.env as Record<string, string | undefined>)[name];
  if (raw === undefined || raw === '') return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'off') return false;
  if (normalized === 'true' || normalized === '1' || normalized === 'on') return true;
  return defaultValue;
}

function readEnvString(name: string): string {
  const raw = (import.meta.env as Record<string, string | undefined>)[name];
  return typeof raw === 'string' ? raw.trim() : '';
}

const adsEnabled = readEnvFlag('VITE_ADS_ENABLED', true);
const envBannerId = readEnvString('VITE_ADMOB_BANNER_ID');
const envRewardedId = readEnvString('VITE_ADMOB_REWARDED_ID');
const envInterstitialId = readEnvString('VITE_ADMOB_INTERSTITIAL_ID');
const hasLiveIds = Boolean(envBannerId && envRewardedId && envInterstitialId);
const testingMode = readEnvFlag('VITE_ADMOB_TESTING', import.meta.env.DEV || !hasLiveIds);

const RESOLVED_UNIT_IDS = {
  banner: testingMode ? TEST_AD_UNIT_IDS.banner : envBannerId || TEST_AD_UNIT_IDS.banner,
  rewarded: testingMode ? TEST_AD_UNIT_IDS.rewarded : envRewardedId || TEST_AD_UNIT_IDS.rewarded,
  interstitial: testingMode
    ? TEST_AD_UNIT_IDS.interstitial
    : envInterstitialId || TEST_AD_UNIT_IDS.interstitial,
};

type AdMobModule = typeof import('@capacitor-community/admob');

class AdService {
  private listeners = new Set<AdListener>();
  private initialized = false;
  private nativeReady = false;
  private admobMod: AdMobModule | null = null;
  private pacing: AdPacingState = loadAdPacing();

  private currentPhase: GamePhase = 'title';
  private bannerVisible = false;
  private nativeBannerCreated = false;
  private nativeBannerShowing = false;

  private rewardedReady = false;
  private rewardedLoading = false;
  private rewardedRetryAttempt = 0;
  private rewardedRetryTimer: number | null = null;

  private interstitialReady = false;
  private interstitialLoading = false;
  private interstitialRetryAttempt = 0;
  private interstitialRetryTimer: number | null = null;

  private activeRewardEarned = false;
  private activeRewardCallback: ((rewarded: boolean) => void) | null = null;
  private activeInterstitialCallback: (() => void) | null = null;
  private previewAd: PreviewAdState | null = null;
  private snapshotCache: AdSnapshot | null = null;
  private onlineListenerAttached = false;

  private isDeviceOnline(): boolean {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  private handleOnline = (): void => {
    if (!adsEnabled || !this.nativeReady) return;
    this.rewardedRetryAttempt = 0;
    this.interstitialRetryAttempt = 0;
    if (this.rewardedRetryTimer !== null) {
      window.clearTimeout(this.rewardedRetryTimer);
      this.rewardedRetryTimer = null;
    }
    if (this.interstitialRetryTimer !== null) {
      window.clearTimeout(this.interstitialRetryTimer);
      this.interstitialRetryTimer = null;
    }
    this.preloadRewarded();
    this.preloadInterstitial();
    this.syncBannerForPhase(this.currentPhase);
  };

  private notify(): void {
    this.snapshotCache = null;
    for (const listener of this.listeners) {
      listener();
    }
  }

  public subscribe = (listener: AdListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): AdSnapshot => {
    if (this.snapshotCache) return this.snapshotCache;
    const isNative = isNativeAndroid();
    const visible = adsEnabled && this.bannerVisible;
    this.snapshotCache = {
      enabled: adsEnabled,
      isNative,
      isPreviewMode: !isNative,
      bannerVisible: visible,
      bannerHeightPx: visible ? GAMEPLAY_BANNER_HEIGHT_PX : 0,
      rewardedReady: adsEnabled && (isNative ? this.rewardedReady : true),
      interstitialReady: adsEnabled && (isNative ? this.interstitialReady : true),
      previewAd: this.previewAd,
      pacing: this.pacing,
    };
    return this.snapshotCache;
  };

  public initialize(): void {
    if (this.initialized || !adsEnabled) return;
    this.initialized = true;
    this.pacing = loadAdPacing();

    if (!isNativeAndroid()) {
      this.rewardedReady = true;
      this.interstitialReady = true;
      this.bannerVisible = shouldShowBannerForPhase(this.currentPhase);
      this.notify();
      return;
    }

    if (!this.onlineListenerAttached && typeof window !== 'undefined') {
      this.onlineListenerAttached = true;
      window.addEventListener('online', this.handleOnline);
    }

    void this.initNativeAdMob();
  }

  private async initNativeAdMob(): Promise<void> {
    try {
      const mod = await import('@capacitor-community/admob');
      this.admobMod = mod;
      const {
        AdMob,
        MaxAdContentRating,
        RewardAdPluginEvents,
        InterstitialAdPluginEvents,
      } = mod;

      // Register listeners before preloading so no events are missed
      await AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
        this.rewardedLoading = false;
        this.rewardedReady = true;
        this.rewardedRetryAttempt = 0;
        this.notify();
      });

      await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
        this.rewardedLoading = false;
        this.rewardedReady = false;
        this.scheduleRewardedRetry();
        this.notify();
      });

      await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        this.activeRewardEarned = true;
      });

      await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        const earned = this.activeRewardEarned;
        const cb = this.activeRewardCallback;
        this.activeRewardEarned = false;
        this.activeRewardCallback = null;
        this.rewardedReady = false;
        if (earned) {
          this.pacing = recordRewardedWatched(this.pacing, Date.now());
          saveAdPacing(this.pacing);
        }
        this.notify();
        this.preloadRewarded();
        cb?.(earned);
      });

      await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
        const cb = this.activeRewardCallback;
        this.activeRewardEarned = false;
        this.activeRewardCallback = null;
        this.rewardedReady = false;
        this.notify();
        this.preloadRewarded();
        cb?.(false);
      });

      await AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        this.interstitialLoading = false;
        this.interstitialReady = true;
        this.interstitialRetryAttempt = 0;
        this.notify();
      });

      await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
        this.interstitialLoading = false;
        this.interstitialReady = false;
        this.scheduleInterstitialRetry();
        this.notify();
      });

      await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        const cb = this.activeInterstitialCallback;
        this.activeInterstitialCallback = null;
        this.interstitialReady = false;
        this.pacing = recordInterstitialShown(this.pacing, Date.now());
        saveAdPacing(this.pacing);
        this.notify();
        this.preloadInterstitial();
        cb?.();
      });

      await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        const cb = this.activeInterstitialCallback;
        this.activeInterstitialCallback = null;
        this.interstitialReady = false;
        this.notify();
        this.preloadInterstitial();
        cb?.();
      });

      await AdMob.initialize({
        initializeForTesting: testingMode,
        maxAdContentRating: MaxAdContentRating.General,
      });

      // Soft UMP privacy consent flow (non-blocking if unconfigured in dev)
      try {
        const consent = await AdMob.requestConsentInfo();
        if (consent.isConsentFormAvailable && consent.status === 'REQUIRED') {
          await AdMob.showConsentForm();
        }
      } catch {
        // Proceed gracefully if UMP form isn't configured for this test build
      }

      this.nativeReady = true;
      this.syncBannerForPhase(this.currentPhase);
      this.preloadRewarded();
      this.preloadInterstitial();
    } catch {
      this.nativeReady = false;
      this.bannerVisible = false;
      this.notify();
    }
  }

  private scheduleRewardedRetry(): void {
    if (this.rewardedRetryTimer !== null || !this.isDeviceOnline()) return;
    const delays = [5000, 15000, 45000, 60000];
    const delay = delays[Math.min(this.rewardedRetryAttempt, delays.length - 1)];
    this.rewardedRetryAttempt += 1;
    this.rewardedRetryTimer = window.setTimeout(() => {
      this.rewardedRetryTimer = null;
      if (this.isDeviceOnline()) this.preloadRewarded();
    }, delay);
  }

  private scheduleInterstitialRetry(): void {
    if (this.interstitialRetryTimer !== null || !this.isDeviceOnline()) return;
    const delays = [5000, 15000, 45000, 60000];
    const delay = delays[Math.min(this.interstitialRetryAttempt, delays.length - 1)];
    this.interstitialRetryAttempt += 1;
    this.interstitialRetryTimer = window.setTimeout(() => {
      this.interstitialRetryTimer = null;
      if (this.isDeviceOnline()) this.preloadInterstitial();
    }, delay);
  }

  private preloadRewarded(): void {
    if (!adsEnabled || !this.nativeReady || !this.admobMod || !this.isDeviceOnline()) return;
    if (this.rewardedReady || this.rewardedLoading) return;
    this.rewardedLoading = true;
    void this.admobMod.AdMob.prepareRewardVideoAd({
      adId: RESOLVED_UNIT_IDS.rewarded,
      isTesting: testingMode,
    }).catch(() => {
      this.rewardedLoading = false;
      this.rewardedReady = false;
      this.scheduleRewardedRetry();
    });
  }

  private preloadInterstitial(): void {
    if (!adsEnabled || !this.nativeReady || !this.admobMod || !this.isDeviceOnline()) return;
    if (this.interstitialReady || this.interstitialLoading) return;
    this.interstitialLoading = true;
    void this.admobMod.AdMob.prepareInterstitial({
      adId: RESOLVED_UNIT_IDS.interstitial,
      isTesting: testingMode,
    }).catch(() => {
      this.interstitialLoading = false;
      this.interstitialReady = false;
      this.scheduleInterstitialRetry();
    });
  }

  public syncBannerForPhase(phase: GamePhase): void {
    this.currentPhase = phase;
    const shouldShow = adsEnabled && shouldShowBannerForPhase(phase);
    const changed = this.bannerVisible !== shouldShow;
    this.bannerVisible = shouldShow;

    if (isNativeAndroid() && this.nativeReady && this.admobMod) {
      const { AdMob, BannerAdPosition, BannerAdSize } = this.admobMod;
      if (shouldShow && !this.nativeBannerShowing) {
        this.nativeBannerShowing = true;
        if (this.nativeBannerCreated) {
          void AdMob.resumeBanner().catch(() => {
            this.nativeBannerShowing = false;
          });
        } else {
          this.nativeBannerCreated = true;
          void AdMob.showBanner({
            adId: RESOLVED_UNIT_IDS.banner,
            adSize: BannerAdSize.BANNER,
            position: BannerAdPosition.BOTTOM_CENTER,
            margin: 0,
            isTesting: testingMode,
          }).catch(() => {
            this.nativeBannerCreated = false;
            this.nativeBannerShowing = false;
          });
        }
      } else if (!shouldShow && this.nativeBannerShowing) {
        this.nativeBannerShowing = false;
        void AdMob.hideBanner().catch(() => {});
      }
    }

    if (changed) {
      this.notify();
    }
  }

  public handlePlayButtonClick({ onBeforeShow, onProceed }: InterstitialCallbacks): void {
    if (this.previewAd || this.activeInterstitialCallback) {
      return;
    }

    this.pacing = recordPlayButtonClick(this.pacing);
    saveAdPacing(this.pacing);
    this.notify();

    if (!adsEnabled || !canShowInterstitial(this.pacing)) {
      onProceed();
      return;
    }

    if (isNativeAndroid()) {
      if (!this.nativeReady || !this.interstitialReady || !this.admobMod) {
        onProceed();
        return;
      }
      onBeforeShow?.();
      this.activeInterstitialCallback = onProceed;
      void this.admobMod.AdMob.showInterstitial().catch(() => {
        const cb = this.activeInterstitialCallback;
        this.activeInterstitialCallback = null;
        this.interstitialReady = false;
        this.notify();
        this.preloadInterstitial();
        cb?.();
      });
      return;
    }

    // Web preview simulation: standalone dismissible interstitial card
    onBeforeShow?.();
    this.activeInterstitialCallback = onProceed;
    this.previewAd = {
      kind: 'interstitial',
      startedAt: Date.now(),
      durationMs: 2000,
    };
    this.notify();
  }

  public canOfferRewardedRevive(): boolean {
    if (!adsEnabled) return false;
    if (this.previewAd) return false;
    if (isNativeAndroid()) {
      return this.nativeReady && this.rewardedReady;
    }
    return true;
  }

  public showRewardedRevive(callbacks: RewardedCallbacks): void {
    this.showRewardedPerk({
      rewardLabel: 'Claim Revive',
      ...callbacks,
    });
  }

  public showRewardedPerk({ rewardLabel, onBeforeShow, onComplete }: RewardedCallbacks): void {
    if (!adsEnabled || this.previewAd) {
      onComplete(false);
      return;
    }

    onBeforeShow?.();

    if (isNativeAndroid()) {
      if (!this.nativeReady || !this.rewardedReady || !this.admobMod) {
        onComplete(false);
        return;
      }
      this.activeRewardEarned = false;
      this.activeRewardCallback = onComplete;
      void this.admobMod.AdMob.showRewardVideoAd().catch(() => {
        const cb = this.activeRewardCallback;
        this.activeRewardEarned = false;
        this.activeRewardCallback = null;
        this.rewardedReady = false;
        this.notify();
        this.preloadRewarded();
        cb?.(false);
      });
      return;
    }

    // Web preview simulation: 3-second opt-in video preview
    this.activeRewardCallback = onComplete;
    this.previewAd = {
      kind: 'rewarded',
      startedAt: Date.now(),
      durationMs: 3000,
      rewardLabel: rewardLabel ?? 'Claim Reward',
    };
    this.notify();
  }

  public finishPreviewAd(completed: boolean): void {
    const active = this.previewAd;
    if (!active) return;

    this.previewAd = null;
    if (active.kind === 'rewarded') {
      const cb = this.activeRewardCallback;
      this.activeRewardCallback = null;
      if (completed) {
        this.pacing = recordRewardedWatched(this.pacing, Date.now());
        saveAdPacing(this.pacing);
      }
      this.notify();
      cb?.(completed);
      return;
    }

    const cb = this.activeInterstitialCallback;
    this.activeInterstitialCallback = null;
    this.pacing = recordInterstitialShown(this.pacing, Date.now());
    saveAdPacing(this.pacing);
    this.notify();
    cb?.();
  }

  public isTestingMode(): boolean {
    return testingMode;
  }
}

export const adService = new AdService();
