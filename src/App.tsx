import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { GameplayAdBanner, ReviveOfferModal, WebAdPreviewOverlay } from './components/AdOverlays';
import { useCachedValue, useModalPresence } from './components/AnimatedPresence';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HowToPlayModal } from './components/HowToPlayModal';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OpeningSplash } from './components/OpeningSplash';
import { ProfileModal } from './components/ProfileModal';
import { ShopModal } from './components/ShopModal';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { StoryPrologueModal } from './components/StoryPrologueModal';
import { TitleOverlay } from './components/TitleOverlay';
import { AvatarFrameId, CosmeticCategory, resolveAvatarFrameId } from './game/cosmetics';
import { DragonEngine } from './game/engine';
import { attachNativeLifecycle } from './game/nativeBridge';
import { DEFAULT_PORTRAIT_ID, PortraitId } from './game/portraits';
import { CheckGlyph, TrophyGlyph } from './components/DragonEmblem';
import {
  clearPendingBestSync,
  isPendingEntryEligibleForUid,
  isPendingEntryReadyForRetry,
  loadCosmeticsData,
  loadHasSeenGuide,
  loadHasSeenStory,
  loadLocalProfile,
  loadPendingBestSyncs,
  loadPersistentStats,
  markPendingSyncAttempt,
  purgePendingSyncsForUid,
  saveHasSeenGuide,
  saveHasSeenStory,
  saveLocalProfile,
  savePendingBestSync,
} from './game/storage';
import { DragonSkinId, GameMode, GamePhase, HudState, PersistentStats, RunSnapshot } from './game/types';
import { adService } from './lib/adService';
import { auth } from './lib/firebase';
import {
  deletePlayerAccountCloud,
  saveAvatarFrameCloud,
  savePlayerProfileCloud,
  signInWithGoogle,
  signOutPlayer,
  submitRunScoreCloud,
  submitTailRecordCloud,
  syncOrCreatePlayer,
  syncWalletAndSkinCloud,
} from './lib/onlineService';

function makeInitialHud(): HudState {
  const stats = loadPersistentStats();
  return {
    phase: 'title',
    mode: stats.mode,
    score: 0,
    bestScore: stats.mode === 'classic' ? stats.bestClassic : stats.bestZen,
    bestTail: stats.bestTail,
    tailLength: 0,
    gotForTail: 0,
    lives: 3,
    combo: [],
    comboCount: 0,
    magnetRatio: 0,
    muted: stats.muted,
    skin: stats.skin,
    orbBalance: stats.orbBalance,
    totalStars: stats.totalStars,
    ownedSkins: stats.ownedSkins,
    newSkinUnlocked: null,
    snapshot: null,
    distanceMeters: 0,
    reviveUsed: false,
    cosmetics: loadCosmeticsData(),
    activeTask: null,
    activeSparkBuff: null,
    activeTrialMod: null,
    slowMoRatio: 0,
    shieldCharges: 0,
    tasksCompleted: 0,
    taskToast: null,
    tierToast: null,
    highFlyerActive: false,
  };
}

function DragonDriftApp() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DragonEngine | null>(null);

  const adSnapshot = useSyncExternalStore(
    adService.subscribe,
    adService.getSnapshot,
    adService.getSnapshot
  );

  const [hud, setHud] = useState<HudState>(makeInitialHud);
  const [introDone, setIntroDone] = useState(false);
  const [coatsOpen, setCoatsOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideMode, setGuideMode] = useState<'onboarding' | 'reference'>('onboarding');
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyMode, setStoryMode] = useState<'onboarding' | 'replay'>('onboarding');
  const [shopFeedback, setShopFeedback] = useState<{ id: number; text: string } | null>(null);
  const [bestSavedToast, setBestSavedToast] = useState<{
    id: number;
    score: number;
    mode: GameMode;
  } | null>(null);
  const [cloudSyncedToast, setCloudSyncedToast] = useState<{
    id: number;
    text: string;
  } | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [scoreSyncState, setScoreSyncState] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');

  const initialLocalProfile = loadLocalProfile();
  const [displayName, setDisplayName] = useState<string>(
    initialLocalProfile.displayName || 'Sky Drifter'
  );
  const [portraitId, setPortraitId] = useState<PortraitId>(
    initialLocalProfile.portraitId || DEFAULT_PORTRAIT_ID
  );
  const [playerId, setPlayerId] = useState<string>(initialLocalProfile.playerId || '');
  const [bestClassic, setBestClassic] = useState<number>(() => loadPersistentStats().bestClassic);
  const [bestZen, setBestZen] = useState<number>(() => loadPersistentStats().bestZen);

  const coatsOpenRef = useRef(false);
  const leaderboardOpenRef = useRef(false);
  const profileOpenRef = useRef(false);
  const guideOpenRef = useRef(false);
  const guideModeRef = useRef<'onboarding' | 'reference'>('onboarding');
  const storyOpenRef = useRef(false);
  const storyModeRef = useRef<'onboarding' | 'replay'>('onboarding');
  const inFlightSyncRef = useRef<Promise<number> | null>(null);
  const phaseRef = useRef<GamePhase>('title');
  const authUserRef = useRef<User | null>(null);
  const displayNameRef = useRef(displayName);
  const portraitIdRef = useRef(portraitId);
  const playerIdRef = useRef(playerId);
  const avatarFrameRef = useRef<AvatarFrameId>(hud.cosmetics.equipped.avatarFrame);
  const handlePlayClickRef = useRef<() => void>(() => {});

  useEffect(() => {
    coatsOpenRef.current = coatsOpen;
  }, [coatsOpen]);

  useEffect(() => {
    leaderboardOpenRef.current = leaderboardOpen;
  }, [leaderboardOpen]);

  useEffect(() => {
    profileOpenRef.current = profileOpen;
  }, [profileOpen]);

  useEffect(() => {
    guideOpenRef.current = guideOpen;
  }, [guideOpen]);

  useEffect(() => {
    guideModeRef.current = guideMode;
  }, [guideMode]);

  useEffect(() => {
    storyOpenRef.current = storyOpen;
  }, [storyOpen]);

  useEffect(() => {
    storyModeRef.current = storyMode;
  }, [storyMode]);

  // First-time mandatory prologue right after the opening logo finishes (skip on ?autostart=1)
  useEffect(() => {
    if (!introDone) return;
    if (loadHasSeenStory()) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return;
    setStoryMode('onboarding');
    setStoryOpen(true);
  }, [introDone]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    displayNameRef.current = displayName;
  }, [displayName]);

  useEffect(() => {
    portraitIdRef.current = portraitId;
  }, [portraitId]);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  useEffect(() => {
    avatarFrameRef.current = hud.cosmetics.equipped.avatarFrame;
  }, [hud.cosmetics.equipped.avatarFrame]);

  const syncStatsSummary = useCallback((stats: PersistentStats) => {
    setBestClassic(stats.bestClassic);
    setBestZen(stats.bestZen);
  }, []);

  const showBestSavedToast = useCallback((score: number, mode: GameMode) => {
    setBestSavedToast({ id: Date.now(), score: Math.round(score), mode });
  }, []);

  const showCloudSyncedToast = useCallback((count: number) => {
    const text =
      count > 1
        ? `Synced ${count} offline records to cloud`
        : 'Offline progress synced to cloud';
    setCloudSyncedToast({ id: Date.now(), text });
  }, []);

  useEffect(() => {
    if (!bestSavedToast) return;
    const timer = window.setTimeout(() => {
      setBestSavedToast((prev) => (prev?.id === bestSavedToast.id ? null : prev));
    }, 2900);
    return () => window.clearTimeout(timer);
  }, [bestSavedToast]);

  useEffect(() => {
    if (!cloudSyncedToast) return;
    const timer = window.setTimeout(() => {
      setCloudSyncedToast((prev) => (prev?.id === cloudSyncedToast.id ? null : prev));
    }, 2900);
    return () => window.clearTimeout(timer);
  }, [cloudSyncedToast]);

  useEffect(() => {
    adService.initialize();
  }, []);

  const hasPreviewAd = Boolean(adSnapshot.previewAd);

  useEffect(() => {
    adService.syncBannerForPhase(introDone && !hasPreviewAd ? hud.phase : 'title');
  }, [hasPreviewAd, hud.phase, introDone]);

  const [bannerReservePx, setBannerReservePx] = useState(0);
  const showGameplayBanner = introDone && adSnapshot.bannerVisible && !hasPreviewAd;

  useEffect(() => {
    engineRef.current?.setBottomReservePx(showGameplayBanner ? bannerReservePx : 0);
  }, [bannerReservePx, showGameplayBanner]);

  const anyOverlayOpen =
    !introDone ||
    coatsOpen ||
    leaderboardOpen ||
    profileOpen ||
    guideOpen ||
    storyOpen ||
    Boolean(adSnapshot.previewAd);

  useEffect(() => {
    engineRef.current?.setInputBlocked(anyOverlayOpen);
  }, [anyOverlayOpen]);

  const flushPendingSyncs = useCallback(
    async (
      user: User,
      options?: {
        force?: boolean;
        statsOverride?: PersistentStats;
        identityOverride?: {
          displayName: string;
          playerId: string;
          portraitId: PortraitId;
          frameId: AvatarFrameId;
        };
      }
    ): Promise<number> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 0;
      }
      if (inFlightSyncRef.current) {
        return inFlightSyncRef.current;
      }

      const task = (async () => {
        const pending = loadPendingBestSyncs();
        const nowMs = Date.now();
        const entries = (['classic', 'zen'] as const)
          .map((mode) => pending[mode])
          .filter(
            (entry): entry is NonNullable<typeof entry> =>
              Boolean(entry) &&
              isPendingEntryEligibleForUid(entry!, user.uid) &&
              isPendingEntryReadyForRetry(entry!, nowMs, Boolean(options?.force))
          );

        if (entries.length === 0) return 0;

        const latestStats =
          options?.statsOverride ??
          engineRef.current?.getPersistentStats() ??
          loadPersistentStats();
        const identity = options?.identityOverride ?? {
          displayName: displayNameRef.current,
          playerId: playerIdRef.current,
          portraitId: portraitIdRef.current,
          frameId: avatarFrameRef.current,
        };

        try {
          await syncWalletAndSkinCloud(user.uid, {
            orbBalance: latestStats.orbBalance,
            totalOrbsEarned: latestStats.totalStars,
            ownedSkins: latestStats.ownedSkins,
            selectedSkin: latestStats.skin,
            bestClassic: latestStats.bestClassic,
            bestZen: latestStats.bestZen,
            bestTail: latestStats.bestTail,
            displayName: identity.displayName,
            portraitId: identity.portraitId,
            frameId: identity.frameId,
          });
        } catch (err) {
          console.error('Failed to sync wallet before flushing pending records:', err);
          for (const entry of entries) {
            markPendingSyncAttempt(entry.mode, Date.now());
          }
          return 0;
        }

        let syncedCount = 0;
        for (const entry of entries) {
          const playerPayload = {
            displayName: identity.displayName,
            playerId: identity.playerId,
            portraitId: identity.portraitId,
            frameId: identity.frameId,
            skinId: latestStats.skin,
            orbBalance: latestStats.orbBalance,
            totalOrbsEarned: latestStats.totalStars,
            ownedSkins: latestStats.ownedSkins,
            bestClassic: latestStats.bestClassic,
            bestZen: latestStats.bestZen,
            bestTail: latestStats.bestTail,
          };

          try {
            let clearedScore: number | undefined;
            let clearedTail: number | undefined;

            if (entry.score >= 1) {
              const recoverySnapshot: RunSnapshot = {
                score: entry.score,
                bestScore: entry.score,
                isNewBest: true,
                tailLength: entry.tailLength,
                bestTail: Math.max(latestStats.bestTail, entry.tailLength),
                isNewBestTail: entry.tailLength > 0,
                harmonyCount: 0,
                starsCollected: 0,
                lanternsCollected: 0,
                distanceMeters: 0,
                mode: entry.mode,
                orbsEarned: 0,
              };
              await submitRunScoreCloud(user.uid, recoverySnapshot, playerPayload, {
                recordedAtMs: entry.scoreRecordedAt || entry.savedAt,
                skipWalletSync: true,
              });
              clearedScore = entry.score;
            }

            if (entry.tailLength >= 1) {
              const sameMoment =
                entry.score >= 1 &&
                Math.abs((entry.tailRecordedAt || entry.savedAt) - (entry.scoreRecordedAt || entry.savedAt)) <
                  3600_000;
              if (!sameMoment) {
                await submitTailRecordCloud(
                  user.uid,
                  entry.mode,
                  entry.tailLength,
                  {
                    displayName: identity.displayName,
                    playerId: identity.playerId,
                    portraitId: identity.portraitId,
                    frameId: identity.frameId,
                    skinId: latestStats.skin,
                  },
                  entry.tailRecordedAt || entry.savedAt
                );
              }
              clearedTail = entry.tailLength;
            }

            clearPendingBestSync(entry.mode, {
              maxScoreCleared: clearedScore,
              maxTailCleared: clearedTail,
              uid: user.uid,
            });
            syncedCount += 1;
          } catch (err) {
            markPendingSyncAttempt(entry.mode, Date.now());
            console.error(`Failed to flush pending ${entry.mode} sync:`, err);
          }
        }

        if (syncedCount > 0) {
          setScoreSyncState('saved');
          showCloudSyncedToast(syncedCount);
        }
        return syncedCount;
      })();

      inFlightSyncRef.current = task;
      try {
        return await task;
      } finally {
        if (inFlightSyncRef.current === task) {
          inFlightSyncRef.current = null;
        }
      }
    },
    [showCloudSyncedToast]
  );

  // Auth listener & automatic seamless offline-to-cloud hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) return;

      const engine = engineRef.current;
      const localStats = engine ? engine.getPersistentStats() : loadPersistentStats();
      const localProf = loadLocalProfile();

      try {
        const localCosmetics = loadCosmeticsData();
        const cloud = await syncOrCreatePlayer(user, localStats, {
          displayName: localProf.displayName || user.displayName || 'Sky Drifter',
          portraitId: localProf.portraitId || DEFAULT_PORTRAIT_ID,
          frameId: localCosmetics.equipped.avatarFrame,
        });
        setDisplayName(cloud.displayName);
        setPortraitId(cloud.portraitId);
        setPlayerId(cloud.playerId);
        saveLocalProfile(cloud.displayName, cloud.portraitId, cloud.playerId);
        setBestClassic(cloud.bestClassic);
        setBestZen(cloud.bestZen);
        engineRef.current?.applyCloudStats(cloud);

        const latestStats = engineRef.current?.getPersistentStats() ?? {
          ...localStats,
          bestClassic: Math.max(localStats.bestClassic, cloud.bestClassic),
          bestZen: Math.max(localStats.bestZen, cloud.bestZen),
          bestTail: Math.max(localStats.bestTail, cloud.bestTail),
          orbBalance: cloud.orbBalance,
          totalStars: Math.max(localStats.totalStars, cloud.totalOrbsEarned),
          ownedSkins: cloud.ownedSkins,
          skin: cloud.selectedSkin,
        };

        // Also seed offline high scores earned before sign-in so they are posted to leaderboards
        const now = Date.now();
        const merged = cloud.offlineMerged;
        if (merged && merged.classicScore > 0) {
          savePendingBestSync({
            mode: 'classic',
            score: merged.classicScore,
            tailLength: merged.bestTail > 0 ? merged.bestTail : localStats.bestTail,
            savedAt: now,
            targetUid: user.uid,
          });
        }
        if (merged && merged.zenScore > 0) {
          savePendingBestSync({
            mode: 'zen',
            score: merged.zenScore,
            tailLength: merged.bestTail > 0 ? merged.bestTail : localStats.bestTail,
            savedAt: now,
            targetUid: user.uid,
          });
        }
        // Handle legacy tail-only offline record improvements
        if (merged && merged.bestTail > 0 && merged.classicScore === 0 && merged.zenScore === 0) {
          const pendingMap = loadPendingBestSyncs();
          const preferredMode: GameMode =
            pendingMap.classic || latestStats.mode === 'classic' ? 'classic' : 'zen';
          if (!pendingMap[preferredMode] || pendingMap[preferredMode]!.tailLength < merged.bestTail) {
            savePendingBestSync({
              mode: preferredMode,
              score: pendingMap[preferredMode]?.score ?? 0,
              tailLength: merged.bestTail,
              savedAt: now,
              targetUid: user.uid,
            });
          }
        }

        await flushPendingSyncs(user, {
          force: true,
          statsOverride: latestStats,
          identityOverride: {
            displayName: cloud.displayName,
            playerId: cloud.playerId,
            portraitId: cloud.portraitId,
            frameId: cloud.frameId,
          },
        });
      } catch (error) {
        console.error('Failed to sync Dragon Drift cloud profile:', error);
      }
    });
    return unsub;
  }, [flushPendingSyncs]);

  // Auto-retry queued offline scores when connection returns or app returns to foreground
  useEffect(() => {
    const handleReconnect = () => {
      const user = authUserRef.current;
      if (user) {
        void flushPendingSyncs(user, { force: true });
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const user = authUserRef.current;
        if (user) {
          void flushPendingSyncs(user);
        }
      }
    };
    window.addEventListener('online', handleReconnect);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleReconnect);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushPendingSyncs]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const engine = new DragonEngine(container, canvas, {
      onHudUpdate: (nextHud) => {
        phaseRef.current = nextHud.phase;
        setHud(nextHud);
      },
      canOfferRevive: () => adService.canOfferRewardedRevive(),
      onRequestStart: () => handlePlayClickRef.current(),
      onRunComplete: (snapshot, stats, reason, meta) => {
        syncStatsSummary(stats);
        const now = Date.now();
        const user = authUserRef.current;

        if (reason === 'early_exit' && meta.isNewBest) {
          showBestSavedToast(snapshot.score, snapshot.mode);
        }

        // Persist every new best Light or best Tail into the durable pending queue
        // so offline, signed-out, or interrupted runs seamlessly sync later.
        const shouldQueueRecord =
          meta.isNewBest ||
          snapshot.isNewBestTail ||
          (!user && reason === 'gameover' && (snapshot.score > 0 || snapshot.tailLength > 0));
        if (shouldQueueRecord) {
          savePendingBestSync({
            mode: snapshot.mode,
            score: meta.isNewBest || (!user && reason === 'gameover') ? snapshot.score : 0,
            tailLength: snapshot.tailLength,
            savedAt: now,
            targetUid: user?.uid ?? null,
          });
        }

        if (!user) {
          if (reason !== 'checkpoint') {
            setScoreSyncState('idle');
          }
          return;
        }
        if (!meta.shouldSyncCloud) {
          if (reason === 'early_exit') {
            setScoreSyncState('saved');
          }
          return;
        }
        if (reason !== 'checkpoint') {
          setScoreSyncState('syncing');
        }
        void submitRunScoreCloud(
          user.uid,
          snapshot,
          {
            displayName: displayNameRef.current,
            playerId: playerIdRef.current,
            portraitId: portraitIdRef.current,
            frameId: avatarFrameRef.current,
            skinId: stats.skin,
            orbBalance: stats.orbBalance,
            totalOrbsEarned: stats.totalStars,
            ownedSkins: stats.ownedSkins,
            bestClassic: stats.bestClassic,
            bestZen: stats.bestZen,
            bestTail: stats.bestTail,
          },
          { recordedAtMs: now }
        )
          .then(() => {
            if (meta.isNewBest || snapshot.isNewBestTail) {
              clearPendingBestSync(snapshot.mode, {
                maxScoreCleared: meta.isNewBest ? snapshot.score : undefined,
                maxTailCleared: snapshot.isNewBestTail ? snapshot.tailLength : undefined,
                uid: user.uid,
              });
            }
            if (reason !== 'checkpoint') {
              setScoreSyncState('saved');
            }
          })
          .catch((error) => {
            console.error('Failed to submit online score:', error);
            if (reason === 'gameover' && (snapshot.score > 0 || snapshot.tailLength > 0)) {
              savePendingBestSync({
                mode: snapshot.mode,
                score: snapshot.score,
                tailLength: snapshot.tailLength,
                savedAt: now,
                targetUid: user.uid,
              });
            }
            markPendingSyncAttempt(snapshot.mode, Date.now());
            if (reason !== 'checkpoint') {
              setScoreSyncState('error');
            }
          });
      },
    });
    engineRef.current = engine;

    const detachNative = attachNativeLifecycle({
      onPause: () => engine.handleAppBackground(),
      onResume: () => engine.handleAppForeground(),
      onBackButton: () => {
        if (storyOpenRef.current) {
          if (storyModeRef.current === 'replay') {
            setStoryOpen(false);
          }
          return true;
        }
        if (guideOpenRef.current) {
          if (guideModeRef.current === 'onboarding') {
            saveHasSeenGuide(true);
          }
          setGuideOpen(false);
          return true;
        }
        if (profileOpenRef.current) {
          setProfileOpen(false);
          return true;
        }
        if (leaderboardOpenRef.current) {
          setLeaderboardOpen(false);
          return true;
        }
        if (coatsOpenRef.current) {
          setCoatsOpen(false);
          return true;
        }
        const phase = phaseRef.current;
        if (phase === 'playing') {
          engine.pauseGame();
          return true;
        }
        if (phase === 'paused') {
          engine.resumeGame();
          return true;
        }
        if (phase === 'revive_offer') {
          engine.declineRevive();
          return true;
        }
        if (phase === 'gameover') {
          engine.returnToTitle();
          return true;
        }
        return false;
      },
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(false);
    }

    return () => {
      detachNative();
      engine.dispose();
      engineRef.current = null;
    };
  }, [syncStatsSummary, showBestSavedToast]);

  const startNewRun = useCallback(() => {
    setCoatsOpen(false);
    setLeaderboardOpen(false);
    setProfileOpen(false);
    setScoreSyncState('idle');
    engineRef.current?.resumeAudioAfterAd();
    engineRef.current?.startGame();
  }, []);

  const openGuideReference = useCallback(() => {
    setGuideMode('reference');
    setGuideOpen(true);
  }, []);

  const openStoryReplay = useCallback(() => {
    setGuideOpen(false);
    setCoatsOpen(false);
    setLeaderboardOpen(false);
    setProfileOpen(false);
    setStoryMode('replay');
    setStoryOpen(true);
  }, []);

  const handleCompleteStory = useCallback(() => {
    saveHasSeenStory(true);
    setStoryOpen(false);
  }, []);

  const handlePlayClick = useCallback(() => {
    if (!loadHasSeenGuide()) {
      setCoatsOpen(false);
      setLeaderboardOpen(false);
      setProfileOpen(false);
      setGuideMode('onboarding');
      setGuideOpen(true);
      return;
    }
    adService.handlePlayButtonClick({
      onBeforeShow: () => {
        engineRef.current?.suspendAudioForAd();
      },
      onProceed: () => {
        startNewRun();
      },
    });
  }, [startNewRun]);

  const handleCompleteOnboardingGuide = useCallback(() => {
    saveHasSeenGuide(true);
    setGuideOpen(false);
    adService.handlePlayButtonClick({
      onBeforeShow: () => {
        engineRef.current?.suspendAudioForAd();
      },
      onProceed: () => {
        startNewRun();
      },
    });
  }, [startNewRun]);

  useEffect(() => {
    handlePlayClickRef.current = handlePlayClick;
  }, [handlePlayClick]);

  const handleGameOverPlayAgain = () => {
    handlePlayClick();
  };

  const handleGameOverTitle = () => {
    engineRef.current?.returnToTitle();
  };

  const handleWatchReviveAd = () => {
    adService.showRewardedRevive({
      onBeforeShow: () => {
        engineRef.current?.suspendAudioForAd();
      },
      onComplete: (rewarded) => {
        if (rewarded) {
          engineRef.current?.recordAdStamp();
          const revived = engineRef.current?.reviveRun();
          if (!revived) {
            engineRef.current?.declineRevive();
          }
        } else {
          engineRef.current?.declineRevive();
        }
      },
    });
  };

  const pushShopFeedback = useCallback((text: string) => {
    setShopFeedback({ id: Date.now(), text });
  }, []);

  const handleWatchDailyChest = () => {
    adService.showRewardedPerk({
      rewardLabel: 'Claim +35 Orbs',
      onBeforeShow: () => engineRef.current?.suspendAudioForAd(),
      onComplete: (rewarded) => {
        engineRef.current?.resumeAudioAfterAd();
        if (rewarded) {
          const result = engineRef.current?.claimDailyChest();
          if (result?.ok) {
            pushWalletCloud();
            pushShopFeedback(`+${result.orbs} Spirit Orbs added`);
          }
        }
      },
    });
  };

  const handleWatchTrialCoat = () => {
    adService.showRewardedPerk({
      rewardLabel: 'Unlock Coat Trial',
      onBeforeShow: () => engineRef.current?.suspendAudioForAd(),
      onComplete: (rewarded) => {
        engineRef.current?.resumeAudioAfterAd();
        if (rewarded) {
          const result = engineRef.current?.activateTrialCoat();
          if (result?.ok && result.skinName) {
            pushShopFeedback(`Trying ${result.skinName} for next flight`);
          } else {
            pushShopFeedback('You already own all dragon coats');
          }
        }
      },
    });
  };

  const handleWatchDailyDiscount = () => {
    adService.showRewardedPerk({
      rewardLabel: 'Unlock 30% Off',
      onBeforeShow: () => engineRef.current?.suspendAudioForAd(),
      onComplete: (rewarded) => {
        engineRef.current?.resumeAudioAfterAd();
        if (rewarded) {
          const result = engineRef.current?.unlockDailyDiscount();
          if (result?.ok && result.label) {
            pushShopFeedback(`30% off unlocked: ${result.label}`);
          } else if (result?.ok) {
            pushShopFeedback('Today’s 30% discount is active');
          } else {
            pushShopFeedback('All shop items are already owned');
          }
        }
      },
    });
  };

  const handleModeChange = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const pushWalletCloud = (skinOverride?: DragonSkinId) => {
    const user = authUserRef.current;
    const engine = engineRef.current;
    if (!user || !engine) return;
    const stats = engine.getPersistentStats();
    void syncWalletAndSkinCloud(user.uid, {
      orbBalance: stats.orbBalance,
      totalOrbsEarned: stats.totalStars,
      ownedSkins: stats.ownedSkins,
      selectedSkin: skinOverride ?? stats.skin,
      bestClassic: stats.bestClassic,
      bestZen: stats.bestZen,
      bestTail: stats.bestTail,
      displayName: displayNameRef.current,
      portraitId: portraitIdRef.current,
      frameId: avatarFrameRef.current,
    }).catch((err) => console.error('Cloud shop sync failed:', err));
  };

  const syncAvatarFrameToCloud = (frameId: AvatarFrameId) => {
    avatarFrameRef.current = frameId;
    const user = authUserRef.current;
    const engine = engineRef.current;
    if (!user || !engine) return;
    const stats = engine.getPersistentStats();
    void saveAvatarFrameCloud(user.uid, frameId, {
      displayName: displayNameRef.current,
      playerId: playerIdRef.current,
      portraitId: portraitIdRef.current,
      skinId: stats.skin,
    }).catch((err) => console.error('Cloud frame sync failed:', err));
  };

  const handleSelectSkin = (id: DragonSkinId) => {
    const ok = engineRef.current?.setSkin(id);
    if (ok) {
      pushWalletCloud(id);
    }
  };

  const handleBuySkin = (id: DragonSkinId): { ok: boolean; reason?: string } => {
    const res = engineRef.current?.purchaseSkin(id) ?? { ok: false, reason: 'Unavailable' };
    if (res.ok) {
      pushWalletCloud(id);
    }
    return res;
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google Sign-In. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutPlayer();
      setPlayerId('');
      setScoreSyncState('idle');
    } catch (error) {
      console.error('Sign-out error:', error);
    }
  };

  const handleDeleteAccount = async () => {
    const user = authUserRef.current;
    if (!user) return;
    const deletedUid = user.uid;
    await deletePlayerAccountCloud(user);
    purgePendingSyncsForUid(deletedUid);
    setPlayerId('');
    setDisplayName('Sky Drifter');
    setPortraitId(DEFAULT_PORTRAIT_ID);
    saveLocalProfile('Sky Drifter', DEFAULT_PORTRAIT_ID, '');
    setScoreSyncState('idle');
    setProfileOpen(false);
  };

  const handleSaveProfile = async (nextName: string, nextPortrait: PortraitId) => {
    const user = authUserRef.current;
    const engine = engineRef.current;
    if (user && engine) {
      const stats = engine.getPersistentStats();
      const saved = await savePlayerProfileCloud(
        user.uid,
        nextName,
        nextPortrait,
        avatarFrameRef.current,
        stats.skin,
        {
          bestClassic: stats.bestClassic,
          bestZen: stats.bestZen,
          bestTail: stats.bestTail,
        }
      );
      setDisplayName(saved.displayName);
      setPortraitId(nextPortrait);
      if (saved.playerId) {
        setPlayerId(saved.playerId);
      }
      saveLocalProfile(saved.displayName, nextPortrait, saved.playerId || playerIdRef.current);
      return;
    }

    setDisplayName(nextName);
    setPortraitId(nextPortrait);
    saveLocalProfile(nextName, nextPortrait);
  };

  const pauseOpen = hud.phase === 'paused';
  const reviveOpen = hud.phase === 'revive_offer' && !adSnapshot.previewAd;
  const gameOverOpen = hud.phase === 'gameover' && Boolean(hud.snapshot) && !leaderboardOpen;
  const shopOpen = coatsOpen && hud.phase === 'title';
  const lbOpen = leaderboardOpen && (hud.phase === 'title' || hud.phase === 'gameover');
  const profOpen = profileOpen && hud.phase === 'title' && authReady;
  const previewAdOpen = Boolean(adSnapshot.previewAd);

  const pausePresence = useModalPresence(pauseOpen);
  const revivePresence = useModalPresence(reviveOpen);
  const gameOverPresence = useModalPresence(gameOverOpen);
  const shopPresence = useModalPresence(shopOpen);
  const leaderboardPresence = useModalPresence(lbOpen);
  const profilePresence = useModalPresence(profOpen);
  const guidePresence = useModalPresence(guideOpen);
  const storyPresence = useModalPresence(storyOpen);
  const previewAdPresence = useModalPresence(previewAdOpen);

  const cachedPauseRun = useCachedValue(
    pauseOpen ? { score: hud.score, tailLength: hud.tailLength } : null,
    pausePresence.mounted
  );
  const cachedReviveRun = useCachedValue(
    reviveOpen ? { score: hud.score, tailLength: hud.tailLength } : null,
    revivePresence.mounted
  );
  const cachedGameOverSnapshot = useCachedValue(
    hud.phase === 'gameover' ? hud.snapshot : null,
    gameOverPresence.mounted
  );
  const cachedPreviewAd = useCachedValue(adSnapshot.previewAd, previewAdPresence.mounted);

  const gameplayBannerOffsetPx = showGameplayBanner ? adSnapshot.bannerHeightPx : 0;

  return (
    <div className="portrait-shell">
      <main className="portrait-stage overflow-hidden select-none bg-[#161433]">
      {/* Isolated full-bleed canvas host: live scenery fills behind both sides of the active banner */}
      <div
        ref={containerRef}
        data-testid="game-canvas-host"
        className="absolute inset-0 w-full h-full overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          tabIndex={0}
          aria-label="Dragon Drift game sky. Hold anywhere or press Space to rise, release to sink."
          className="block w-full h-full outline-none cursor-pointer"
          style={{ touchAction: 'none' }}
        />
      </div>

      {/* Title Screen */}
      {hud.phase === 'title' && (
        <TitleOverlay
          mode={hud.mode}
          bestScore={hud.bestScore}
          bestTail={hud.bestTail}
          orbBalance={hud.orbBalance}
          skin={hud.skin}
          muted={hud.muted}
          signedIn={Boolean(authUser)}
          displayName={displayName}
          portraitId={portraitId}
          frameId={hud.cosmetics.equipped.avatarFrame}
          onStart={handlePlayClick}
          onModeChange={handleModeChange}
          onOpenCoats={() => setCoatsOpen(true)}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenGuide={openGuideReference}
          onToggleMute={() => engineRef.current?.toggleMute()}
          bannerOffsetPx={0}
        />
      )}

      {/* Active HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'revive_offer') && (
        <HudOverlay
          hud={hud}
          bannerOffsetPx={gameplayBannerOffsetPx}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseGame()}
        />
      )}

      {/* Pause Modal */}
      {pausePresence.mounted && cachedPauseRun && (
        <PauseModal
          score={cachedPauseRun.score}
          tailLength={cachedPauseRun.tailLength}
          closing={pausePresence.closing}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handlePlayClick}
          onOpenGuide={openGuideReference}
          onTitle={() => engineRef.current?.returnToTitle()}
          bannerOffsetPx={adSnapshot.bannerHeightPx}
        />
      )}

      {/* Opt-In Second Chance Revive Offer (Classic mode, max once per run) */}
      {revivePresence.mounted && cachedReviveRun && (
        <ReviveOfferModal
          score={cachedReviveRun.score}
          tailLength={cachedReviveRun.tailLength}
          closing={revivePresence.closing}
          onWatchAd={handleWatchReviveAd}
          onDecline={() => engineRef.current?.declineRevive()}
        />
      )}

      {/* Game Over Modal */}
      {gameOverPresence.mounted && cachedGameOverSnapshot && (
        <GameOverModal
          snapshot={cachedGameOverSnapshot}
          orbBalance={hud.orbBalance}
          signedIn={Boolean(authUser)}
          scoreSyncState={scoreSyncState}
          closing={gameOverPresence.closing}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onPlayAgain={handleGameOverPlayAgain}
          onTitle={handleGameOverTitle}
          bannerOffsetPx={adSnapshot.bannerHeightPx}
        />
      )}

      {/* Multi-Category Dragon Shop Modal */}
      {shopPresence.mounted && (
        <ShopModal
          selectedSkin={hud.skin}
          ownedSkins={hud.ownedSkins}
          orbBalance={hud.orbBalance}
          cosmetics={hud.cosmetics}
          closing={shopPresence.closing}
          onSelectSkin={handleSelectSkin}
          onBuySkin={handleBuySkin}
          onSelectCosmetic={(category: CosmeticCategory, id: string) => {
            const ok = engineRef.current?.selectCosmetic(category, id);
            if (ok && category === 'frames') {
              syncAvatarFrameToCloud(resolveAvatarFrameId(id));
            }
          }}
          onBuyCosmetic={(category: CosmeticCategory, id: string) => {
            const res =
              engineRef.current?.purchaseCosmetic(category, id) ?? {
                ok: false,
                reason: 'Unavailable',
              };
            if (res.ok && category === 'frames') {
              syncAvatarFrameToCloud(resolveAvatarFrameId(id));
            }
            return res;
          }}
          onPreviewChime={(pack) => engineRef.current?.previewChimePack(pack)}
          onWatchDailyChest={handleWatchDailyChest}
          onWatchTrialCoat={handleWatchTrialCoat}
          onWatchDailyDiscount={handleWatchDailyDiscount}
          externalFeedback={shopFeedback}
          onClose={() => {
            setShopFeedback(null);
            setCoatsOpen(false);
          }}
          bannerOffsetPx={adSnapshot.bannerHeightPx}
        />
      )}

      {/* Online Leaderboard Modal (accessible from Title & Game Over) */}
      {leaderboardPresence.mounted && (
        <LeaderboardModal
          initialMode={hud.mode}
          currentUid={authUser?.uid ?? null}
          signedIn={Boolean(authUser)}
          currentProfile={{
            displayName,
            portraitId,
            frameId: hud.cosmetics.equipped.avatarFrame,
          }}
          closing={leaderboardPresence.closing}
          onSignIn={() => void handleSignIn()}
          onClose={() => setLeaderboardOpen(false)}
          bannerOffsetPx={adSnapshot.bannerHeightPx}
        />
      )}

      {/* Custom Player Profile & Google Sign-In Modal */}
      {profilePresence.mounted && (
        <ProfileModal
          signedIn={Boolean(authUser)}
          currentUid={authUser?.uid ?? null}
          playerId={playerId}
          email={authUser?.email ?? null}
          displayName={displayName}
          portraitId={portraitId}
          frameId={hud.cosmetics.equipped.avatarFrame}
          orbBalance={hud.orbBalance}
          bestClassic={bestClassic}
          bestZen={bestZen}
          bestTail={hud.bestTail}
          ownedSkins={hud.ownedSkins}
          ownedSkinsCount={hud.ownedSkins.length}
          authBusy={authBusy}
          authError={authError}
          closing={profilePresence.closing}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onDeleteAccount={handleDeleteAccount}
          onSaveProfile={handleSaveProfile}
          onClose={() => setProfileOpen(false)}
          bannerOffsetPx={0}
        />
      )}

      {/* Active-gameplay-only centered 350x50 banner framed in antique gold over live scenery */}
      <GameplayAdBanner
        visible={showGameplayBanner}
        isPreviewMode={adSnapshot.isPreviewMode}
        onReserveHeightChange={setBannerReservePx}
      />

      {/* Web preview simulator for rewarded & interstitial ads */}
      {previewAdPresence.mounted && cachedPreviewAd && (
        <WebAdPreviewOverlay
          ad={cachedPreviewAd}
          closing={previewAdPresence.closing}
          onFinish={(completed) => adService.finishPreviewAd(completed)}
        />
      )}

      {/* First-Time & Replayable How to Play Guide */}
      {guidePresence.mounted && (
        <HowToPlayModal
          mode={guideMode}
          closing={guidePresence.closing}
          onComplete={handleCompleteOnboardingGuide}
          onClose={() => setGuideOpen(false)}
          onReplayStory={openStoryReplay}
          bannerOffsetPx={hud.phase === 'title' ? 0 : adSnapshot.bannerHeightPx}
        />
      )}

      {/* First-Time Mandatory & Replayable Animated Story Prologue */}
      {storyPresence.mounted && (
        <StoryPrologueModal
          mode={storyMode}
          muted={hud.muted}
          closing={storyPresence.closing}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSlideCue={(idx) => engineRef.current?.playStoryCue(idx)}
          onComplete={handleCompleteStory}
          onClose={() => setStoryOpen(false)}
        />
      )}

      {/* Brief confirmation toast when leaving early with a saved high score */}
      {bestSavedToast && (
        <div
          key={bestSavedToast.id}
          role="status"
          aria-live="polite"
          data-testid="best-saved-toast"
          className="best-saved-toast pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full px-3.5 py-1.5 whitespace-nowrap"
          style={{
            top: 'calc(max(10px, var(--safe-top)) + 54px)',
            background:
              'linear-gradient(180deg, rgba(44, 31, 68, 0.94) 0%, rgba(20, 14, 38, 0.96) 100%)',
            border: '1px solid rgba(255, 217, 138, 0.72)',
            boxShadow:
              '0 8px 22px rgba(6, 3, 18, 0.56), inset 0 1px 0 rgba(255, 244, 212, 0.28)',
          }}
        >
          <TrophyGlyph className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-bold tracking-wide text-[#fff6e5]">
            New best saved
          </span>
          <span className="text-xs font-bold tabular-nums text-[#ffd98a] pl-1.5 border-l border-[#ffd98a]/35">
            {bestSavedToast.score.toLocaleString()}
          </span>
        </div>
      )}

      {/* Brief confirmation toast when offline records finish syncing to the cloud */}
      {cloudSyncedToast && (
        <div
          key={cloudSyncedToast.id}
          role="status"
          aria-live="polite"
          data-testid="cloud-synced-toast"
          className="best-saved-toast pointer-events-none absolute left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full px-3.5 py-1.5 whitespace-nowrap"
          style={{
            top: bestSavedToast
              ? 'calc(max(10px, var(--safe-top)) + 96px)'
              : 'calc(max(10px, var(--safe-top)) + 54px)',
            background:
              'linear-gradient(180deg, rgba(20, 48, 46, 0.94) 0%, rgba(12, 26, 30, 0.96) 100%)',
            border: '1px solid rgba(110, 231, 216, 0.68)',
            boxShadow:
              '0 8px 22px rgba(6, 3, 18, 0.56), inset 0 1px 0 rgba(210, 255, 248, 0.24)',
          }}
        >
          <CheckGlyph className="w-3.5 h-3.5 shrink-0 text-[#6ee7d8]" />
          <span className="text-xs font-bold tracking-wide text-[#e8fffb]">
            {cloudSyncedToast.text}
          </span>
        </div>
      )}

      {/* Fast company logo fade-in/fade-out opening animation */}
      {!introDone && <OpeningSplash onComplete={() => setIntroDone(true)} />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DragonDriftApp />
    </ErrorBoundary>
  );
}
