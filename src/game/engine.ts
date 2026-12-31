import { DragonAudio } from './audio';
import {
  AvatarFrameId,
  ChimePackId,
  CosmeticCategory,
  CosmeticsSaveData,
  DAILY_CHEST_LIMIT,
  DAILY_CHEST_REWARD_ORBS,
  DAILY_DISCOUNT_PERCENT,
  FlightTrailId,
  getCatalogForCategory,
  getDiscountedPrice,
  getLocalDateKey,
  isCosmeticOwned,
  OrbThemeId,
  RippleStyleId,
  SkyChoiceId,
  TailCharmId,
} from './cosmetics';
import {
  clampAuthoritativeOrbs,
  clampAuthoritativeScore,
  clampAuthoritativeTail,
  validateRunIntegrity,
} from './integrity';
import { configureNativeDisplay, hideNativeSplash, triggerNativeHaptic } from './nativeBridge';
import { DragonRenderer } from './renderer';
import {
  applyRunRecordUpdate,
  computeDragonX,
  computePlayfieldOriginX,
  computeTitleDragonY,
  computeViewportLayout,
  createInitialState,
  getDifficultyParams,
  getSkinPrice,
  isSkinOwned,
  reviveSimulation,
  stepSimulation,
} from './rules';
import {
  loadCosmeticsData,
  loadPersistentStats,
  saveBestScore,
  saveBestTail,
  saveCosmeticsData,
  saveMode,
  saveMuted,
  saveOrbBalance,
  saveOwnedSkins,
  saveSkin,
  saveTotalStars,
} from './storage';
import { SLOW_MO_DURATION_TICKS } from './tasks';
import {
  CANONICAL_PLAY_WIDTH,
  DRAGON_SKINS,
  DragonSkinId,
  GameEvent,
  GameMode,
  GamePhase,
  HudState,
  MAGNET_DURATION_TICKS,
  PersistentStats,
  RunCompletionReason,
  RunPersistenceMeta,
  RunSnapshot,
  SimState,
  WORLD_HEIGHT,
} from './types';

export interface DragonEngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onRunComplete?: (
    snapshot: RunSnapshot,
    stats: PersistentStats,
    reason: RunCompletionReason,
    meta: RunPersistenceMeta
  ) => void;
  canOfferRevive?: () => boolean;
  onRequestStart?: () => void;
}

const FIXED_STEP_SEC = 1 / 60;

export class DragonEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private container: HTMLElement;
  private renderer = new DragonRenderer();
  private audio: DragonAudio;
  private callbacks: DragonEngineCallbacks;
  private stats: PersistentStats;
  private cosmetics: CosmeticsSaveData;

  private phase: GamePhase = 'title';
  private sim: SimState;
  private runStartBest = 0;
  private runStartBestTail = 0;
  private newlyUnlockedSkin: DragonSkinId | null = null;
  private runSnapshot: RunSnapshot | null = null;
  private gameOverDelayTimer = 0;
  private awaitingGameOverModal = false;

  private hold = false;
  private activePointerIds = new Set<number>();
  private wakeLock: WakeLockSentinel | null = null;
  private worldWidth = 360;
  private viewScale = 1;
  private skyPadTop = 0;
  private waterPadBottom = 0;
  private bottomReservePx = 0;
  private rafId = 0;
  private lastNow = 0;
  private accumulator = 0;
  private sceneryTick = 0;
  private worldSeed = Math.random() * 1000;
  private dragonGlideX = 0;
  private dragonGlideY = 0;
  private hitstopSec = 0;
  private trauma = 0;
  private resizeObserver: ResizeObserver | null = null;
  private canvasRect: DOMRect | null = null;
  private lastHudKey = '';
  private inputBlocked = false;
  private splashHidden = false;
  private disposed = false;
  private zenBestDirty = false;
  private lastZenSaveMs = 0;
  private checkpointedOrbs = 0;
  private lastSyncedBestCloud = 0;

  constructor(container: HTMLElement, canvas: HTMLCanvasElement, callbacks: DragonEngineCallbacks) {
    this.container = container;
    this.canvas = canvas;
    // Standard opaque 2D context avoids flickering/tearing beneath HTML overlays on older Android GPUs
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.stats = loadPersistentStats();
    this.cosmetics = loadCosmeticsData();
    this.audio = new DragonAudio(this.stats.muted, this.cosmetics.equipped.chimePack);
    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: this.getBestForMode(this.stats.mode),
      seed: this.worldSeed,
    });

    this.handleResize();
    this.attachEvents();
    this.syncBodyState();
    void configureNativeDisplay();
    this.emitHud(true);

    this.lastNow = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private getBestForMode(mode: GameMode): number {
    return mode === 'classic' ? this.stats.bestClassic : this.stats.bestZen;
  }

  private getHighestBest(): number {
    return Math.max(this.stats.bestClassic, this.stats.bestZen);
  }

  private getActiveSkinId(): DragonSkinId {
    return this.cosmetics.perks.trialCoatId ?? this.stats.skin;
  }

  public getHudState(): HudState {
    return {
      phase: this.phase,
      mode: this.stats.mode,
      score: this.sim.score,
      bestScore: this.getBestForMode(this.stats.mode),
      bestTail: this.stats.bestTail,
      tailLength: this.sim.tailSegments.length,
      gotForTail: this.sim.gotForTail,
      lives: this.sim.lives,
      combo: [...this.sim.combo],
      comboCount: this.sim.comboCount,
      magnetRatio: Math.max(0, Math.min(1, this.sim.magnetTicks / MAGNET_DURATION_TICKS)),
      muted: this.audio.isMuted(),
      skin: this.getActiveSkinId(),
      orbBalance: this.stats.orbBalance,
      totalStars: this.stats.totalStars,
      ownedSkins: [...this.stats.ownedSkins],
      newSkinUnlocked: this.newlyUnlockedSkin,
      snapshot: this.runSnapshot,
      distanceMeters: Math.floor(this.sim.distance),
      reviveUsed: this.sim.reviveUsed,
      cosmetics: {
        equipped: { ...this.cosmetics.equipped },
        owned: {
          trails: [...this.cosmetics.owned.trails],
          charms: [...this.cosmetics.owned.charms],
          orbs: [...this.cosmetics.owned.orbs],
          skies: [...this.cosmetics.owned.skies],
          chimes: [...this.cosmetics.owned.chimes],
          frames: [...this.cosmetics.owned.frames],
          ripples: [...this.cosmetics.owned.ripples],
        },
        perks: {
          ...this.cosmetics.perks,
          discount: this.cosmetics.perks.discount
            ? { ...this.cosmetics.perks.discount }
            : null,
        },
      },
      activeTask: this.sim.activeTask ? { ...this.sim.activeTask } : null,
      activeSparkBuff: this.sim.activeSparkBuff ? { ...this.sim.activeSparkBuff } : null,
      activeTrialMod: this.sim.activeTrialMod ? { ...this.sim.activeTrialMod } : null,
      slowMoRatio: Math.max(0, Math.min(1, this.sim.slowMoTicks / SLOW_MO_DURATION_TICKS)),
      shieldCharges: this.sim.shieldCharges,
      tasksCompleted: this.sim.tasksCompleted,
      taskToast: this.sim.taskToast
        ? {
            tier: this.sim.taskToast.tier,
            title: this.sim.taskToast.title,
            reward: this.sim.taskToast.reward,
          }
        : null,
      tierToast: this.sim.tierToast
        ? {
            score: this.sim.tierToast.score,
            label: this.sim.tierToast.label,
          }
        : null,
      highFlyerActive:
        this.sim.activeTask?.id === 'high_flyer' && this.sim.y < WORLD_HEIGHT * 0.5,
    };
  }

  public getPersistentStats(): PersistentStats {
    return {
      ...this.stats,
      ownedSkins: [...this.stats.ownedSkins],
    };
  }

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.releaseHeldInputs();
    }
  }

  public setBottomReservePx(px: number): void {
    const next = Math.max(0, Math.round(px));
    if (next === this.bottomReservePx) return;
    this.bottomReservePx = next;
    this.handleResize();
  }

  public startGame(fromUserGesture = true): void {
    this.maybePersistEarlyExit();
    if (fromUserGesture) {
      this.audio.playStart();
    }
    this.releaseHeldInputs();
    this.renderer.clearEffects();

    const modeBest = this.getBestForMode(this.stats.mode);
    this.runStartBest = modeBest;
    this.runStartBestTail = this.stats.bestTail;
    this.checkpointedOrbs = 0;
    this.lastSyncedBestCloud = 0;
    this.newlyUnlockedSkin = null;
    this.runSnapshot = null;
    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.hitstopSec = 0;
    this.trauma = 0;
    this.accumulator = 0;

    const prevPhase = this.phase;
    const prevY =
      prevPhase === 'title'
        ? computeTitleDragonY(this.worldWidth, this.sceneryTick)
        : this.sim.y;
    const canonicalWorldDragonX = computePlayfieldOriginX(this.worldWidth) + computeDragonX(CANONICAL_PLAY_WIDTH);
    const prevX = prevPhase === 'title' ? this.worldWidth * 0.5 : canonicalWorldDragonX;

    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: modeBest,
      worldWidth: CANONICAL_PLAY_WIDTH,
      seed: this.worldSeed,
    });

    // Smoothly glide the dragon from its previous visual spot into the centered fair flight lane
    this.dragonGlideX = prevX - canonicalWorldDragonX;
    this.dragonGlideY = prevY - this.sim.y;

    this.phase = 'playing';
    this.syncBodyState();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.releaseHeldInputs();
    this.audio.suspend();
    this.syncBodyState();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastNow = performance.now();
    this.accumulator = 0;
    this.audio.resume();
    this.syncBodyState();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  /** Called when Android app moves to background (Home button, call, screen lock). */
  public handleAppBackground(): void {
    this.persistRunRecords('checkpoint');
    this.flushZenBestIfDirty();
    this.releaseHeldInputs();
    this.releaseWakeLock();
    if (this.phase === 'playing') {
      this.pauseGame();
    } else {
      this.audio.suspend();
    }
  }

  private flushZenBestIfDirty(): void {
    if (!this.zenBestDirty) return;
    this.zenBestDirty = false;
    this.lastZenSaveMs = performance.now();
    saveBestScore('zen', this.stats.bestZen);
  }

  /** Called when Android app returns to foreground. */
  public handleAppForeground(): void {
    this.lastNow = performance.now();
    if (this.phase === 'playing') {
      this.audio.resume();
      void this.acquireWakeLock();
    } else if (this.phase === 'title') {
      this.audio.resume();
    }
  }

  public suspendAudioForAd(): void {
    this.releaseHeldInputs();
    this.audio.suspend();
  }

  public resumeAudioAfterAd(): void {
    this.lastNow = performance.now();
    this.audio.resume();
  }

  /** Resumes the exact same Classic flight after completing a rewarded revive ad. */
  public reviveRun(): boolean {
    if (this.phase !== 'revive_offer') return false;
    if (!reviveSimulation(this.sim, CANONICAL_PLAY_WIDTH)) return false;

    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.hitstopSec = 0;
    this.trauma = 0;
    this.accumulator = 0;
    this.lastNow = performance.now();
    this.releaseHeldInputs();

    this.phase = 'playing';
    this.audio.resume();
    this.audio.playPearl();
    triggerNativeHaptic('pearl', [14, 22, 18]);

    const dx = computeDragonX(CANONICAL_PLAY_WIDTH);
    this.renderer.spawnRing(dx, this.sim.y, '#ffd166', 110, 3.6);
    this.renderer.spawnBurst(dx, this.sim.y, '#ffe89a', 26, 4.0);
    this.renderer.spawnFloatingText(dx + 12, this.sim.y - 34, 'Second chance!', '#ffe89a', 20);

    this.syncBodyState();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
    return true;
  }

  public declineRevive(): void {
    if (this.phase !== 'revive_offer') return;
    this.finalizeGameOver();
  }

  private finalizeGameOver(): void {
    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.persistRunRecords();
    this.phase = 'gameover';
    this.audio.resume();
    this.syncBodyState();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.maybePersistEarlyExit();
    const prevX =
      computePlayfieldOriginX(this.worldWidth) +
      computeDragonX(CANONICAL_PLAY_WIDTH) +
      this.dragonGlideX;
    const prevY = this.sim.y + this.dragonGlideY;
    const titleY = computeTitleDragonY(this.worldWidth, this.sceneryTick);
    this.dragonGlideX = prevX - this.worldWidth * 0.5;
    this.dragonGlideY = prevY - titleY;

    this.phase = 'title';
    this.releaseHeldInputs();
    this.renderer.clearEffects();
    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.runSnapshot = null;
    this.newlyUnlockedSkin = null;
    this.audio.resume();
    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: this.getBestForMode(this.stats.mode),
      worldWidth: this.worldWidth,
      seed: this.worldSeed,
    });
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    if (!next) {
      this.audio.unlock();
      this.audio.resume();
    }
    this.stats.muted = next;
    saveMuted(next);
    this.emitHud(true);
  }

  public setMode(mode: GameMode): void {
    if (this.stats.mode === mode) return;
    this.stats.mode = mode;
    saveMode(mode);
    if (this.phase === 'title') {
      this.sim.mode = mode;
      this.sim.bestScore = this.getBestForMode(mode);
    }
    this.emitHud(true);
  }

  public setSkin(skinId: DragonSkinId): boolean {
    if (!isSkinOwned(skinId, this.stats.ownedSkins)) return false;
    this.stats.skin = skinId;
    if (this.cosmetics.perks.trialCoatId) {
      this.cosmetics.perks.trialCoatId = null;
      saveCosmeticsData(this.cosmetics);
    }
    saveSkin(skinId);
    this.emitHud(true);
    return true;
  }

  public purchaseSkin(skinId: DragonSkinId): { ok: boolean; reason?: string } {
    if (isSkinOwned(skinId, this.stats.ownedSkins)) {
      this.setSkin(skinId);
      return { ok: true };
    }
    const basePrice = getSkinPrice(skinId);
    const { price } = getDiscountedPrice(basePrice, 'coats', skinId, this.cosmetics.perks.discount);
    if (this.stats.orbBalance < price) {
      return { ok: false, reason: 'Not enough spirit orbs' };
    }
    this.stats.orbBalance -= price;
    this.stats.ownedSkins = Array.from(new Set<DragonSkinId>([...this.stats.ownedSkins, skinId]));
    this.stats.skin = skinId;
    if (this.cosmetics.perks.trialCoatId === skinId) {
      this.cosmetics.perks.trialCoatId = null;
      saveCosmeticsData(this.cosmetics);
    }
    saveOrbBalance(this.stats.orbBalance);
    saveOwnedSkins(this.stats.ownedSkins);
    saveSkin(skinId);
    this.audio.playCombo();
    triggerNativeHaptic('pearl', [12, 16, 22]);
    this.emitHud(true);
    return { ok: true };
  }

  private applyEquippedCosmetic(category: CosmeticCategory, itemId: string): void {
    switch (category) {
      case 'trails':
        this.cosmetics.equipped.trail = itemId as FlightTrailId;
        break;
      case 'charms':
        this.cosmetics.equipped.charm = itemId as TailCharmId;
        break;
      case 'orbs':
        this.cosmetics.equipped.orbTheme = itemId as OrbThemeId;
        break;
      case 'skies':
        this.cosmetics.equipped.skyChoice = itemId as SkyChoiceId;
        break;
      case 'chimes':
        this.cosmetics.equipped.chimePack = itemId as ChimePackId;
        break;
      case 'frames':
        this.cosmetics.equipped.avatarFrame = itemId as AvatarFrameId;
        break;
      case 'ripples':
        this.cosmetics.equipped.rippleStyle = itemId as RippleStyleId;
        break;
    }
  }

  public selectCosmetic(category: CosmeticCategory, itemId: string): boolean {
    if (!isCosmeticOwned(this.cosmetics, category, itemId)) return false;
    this.applyEquippedCosmetic(category, itemId);
    if (category === 'chimes') {
      const pack = itemId as ChimePackId;
      this.audio.setChimePack(pack);
      this.audio.playPreviewChime(pack);
    }
    saveCosmeticsData(this.cosmetics);
    this.emitHud(true);
    return true;
  }

  public purchaseCosmetic(
    category: CosmeticCategory,
    itemId: string
  ): { ok: boolean; reason?: string } {
    if (isCosmeticOwned(this.cosmetics, category, itemId)) {
      this.selectCosmetic(category, itemId);
      return { ok: true };
    }
    const catalog = getCatalogForCategory(category);
    const item = catalog.find((c) => c.id === itemId);
    if (!item) return { ok: false, reason: 'Item unavailable' };

    const { price } = getDiscountedPrice(
      item.price,
      category,
      itemId,
      this.cosmetics.perks.discount
    );
    if (this.stats.orbBalance < price) {
      return { ok: false, reason: 'Not enough spirit orbs' };
    }

    this.stats.orbBalance -= price;
    saveOrbBalance(this.stats.orbBalance);

    const list = this.cosmetics.owned[category] as string[];
    if (!list.includes(itemId)) {
      list.push(itemId);
    }
    this.applyEquippedCosmetic(category, itemId);
    if (category === 'chimes') {
      const pack = itemId as ChimePackId;
      this.audio.setChimePack(pack);
      this.audio.playPreviewChime(pack);
    } else {
      this.audio.playCombo();
    }
    triggerNativeHaptic('pearl', [12, 16, 22]);
    saveCosmeticsData(this.cosmetics);
    this.emitHud(true);
    return { ok: true };
  }

  public previewChimePack(pack: ChimePackId): void {
    this.audio.playPreviewChime(pack);
  }

  public playStoryCue(slideIndex: number): void {
    this.audio.playStoryCue(slideIndex);
  }

  public recordAdStamp(): void {
    this.cosmetics.perks.totalAdStamps += 1;
    saveCosmeticsData(this.cosmetics);
    this.emitHud(true);
  }

  public claimDailyChest(): { ok: boolean; orbs: number; remaining: number } {
    const today = getLocalDateKey();
    const curCount = this.cosmetics.perks.dailyChestDate === today ? this.cosmetics.perks.dailyChestCount : 0;
    if (curCount >= DAILY_CHEST_LIMIT) {
      return { ok: false, orbs: 0, remaining: 0 };
    }
    this.cosmetics.perks.dailyChestDate = today;
    this.cosmetics.perks.dailyChestCount = curCount + 1;
    this.cosmetics.perks.totalAdStamps += 1;
    this.stats.orbBalance += DAILY_CHEST_REWARD_ORBS;
    this.stats.totalStars += DAILY_CHEST_REWARD_ORBS;
    saveOrbBalance(this.stats.orbBalance);
    saveTotalStars(this.stats.totalStars);
    saveCosmeticsData(this.cosmetics);
    this.audio.playLantern();
    triggerNativeHaptic('pearl', [12, 18, 22]);
    this.emitHud(true);
    return {
      ok: true,
      orbs: DAILY_CHEST_REWARD_ORBS,
      remaining: Math.max(0, DAILY_CHEST_LIMIT - (curCount + 1)),
    };
  }

  public activateTrialCoat(): { ok: boolean; skinName?: string } {
    const unownedMythics = DRAGON_SKINS.filter(
      (s) => s.tier === 'mythic' && !isSkinOwned(s.id, this.stats.ownedSkins)
    );
    const pool = unownedMythics.length > 0 ? unownedMythics : DRAGON_SKINS.filter((s) => !isSkinOwned(s.id, this.stats.ownedSkins));
    this.cosmetics.perks.totalAdStamps += 1;
    if (pool.length === 0) {
      saveCosmeticsData(this.cosmetics);
      this.emitHud(true);
      return { ok: false };
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.cosmetics.perks.trialCoatId = chosen.id;
    saveCosmeticsData(this.cosmetics);
    this.audio.playPearl();
    triggerNativeHaptic('pearl', [12, 16, 22]);
    this.emitHud(true);
    return { ok: true, skinName: chosen.name };
  }

  public unlockDailyDiscount(): { ok: boolean; label?: string } {
    const today = getLocalDateKey();
    this.cosmetics.perks.totalAdStamps += 1;
    if (this.cosmetics.perks.discount && this.cosmetics.perks.discount.dateKey === today) {
      saveCosmeticsData(this.cosmetics);
      this.emitHud(true);
      return { ok: true };
    }

    const candidates: Array<{ category: 'coats' | CosmeticCategory; itemId: string; name: string }> = [];
    for (const skin of DRAGON_SKINS) {
      if (skin.shopPrice > 0 && !isSkinOwned(skin.id, this.stats.ownedSkins)) {
        candidates.push({ category: 'coats', itemId: skin.id, name: skin.name });
      }
    }
    const categories: CosmeticCategory[] = ['trails', 'charms', 'orbs', 'skies', 'chimes', 'frames', 'ripples'];
    for (const cat of categories) {
      for (const item of getCatalogForCategory(cat)) {
        if (item.price > 0 && !isCosmeticOwned(this.cosmetics, cat, item.id)) {
          candidates.push({ category: cat, itemId: item.id, name: item.name });
        }
      }
    }
    if (candidates.length === 0) {
      saveCosmeticsData(this.cosmetics);
      this.emitHud(true);
      return { ok: false };
    }
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    this.cosmetics.perks.discount = {
      dateKey: today,
      category: picked.category,
      itemId: picked.itemId,
      percentOff: DAILY_DISCOUNT_PERCENT,
    };
    saveCosmeticsData(this.cosmetics);
    this.audio.playLantern();
    triggerNativeHaptic('lantern', 18);
    this.emitHud(true);
    return { ok: true, label: picked.name };
  }

  public applyCloudStats(cloud: {
    orbBalance: number;
    totalOrbsEarned: number;
    ownedSkins: DragonSkinId[];
    selectedSkin: DragonSkinId;
    bestClassic: number;
    bestZen: number;
    bestTail: number;
    frameId?: AvatarFrameId;
  }): void {
    const cleanBestClassic = clampAuthoritativeScore(cloud.bestClassic);
    const cleanBestZen = clampAuthoritativeScore(cloud.bestZen);
    const cleanTotalEarned = clampAuthoritativeOrbs(cloud.totalOrbsEarned);
    const cleanOrbBalance = Math.min(cleanTotalEarned, clampAuthoritativeOrbs(cloud.orbBalance));
    this.stats.totalStars = Math.max(this.stats.totalStars, cleanTotalEarned);
    this.stats.orbBalance = Math.min(this.stats.totalStars, cleanOrbBalance);
    this.stats.ownedSkins = Array.from(
      new Set<DragonSkinId>(['vermilion', ...this.stats.ownedSkins, ...cloud.ownedSkins])
    );
    this.stats.bestClassic = Math.max(this.stats.bestClassic, cleanBestClassic);
    this.stats.bestZen = Math.max(this.stats.bestZen, cleanBestZen);
    const highestBest = Math.max(this.stats.bestClassic, this.stats.bestZen);
    this.stats.bestTail = Math.min(
      Math.max(this.stats.bestTail, clampAuthoritativeTail(cloud.bestTail)),
      Math.floor(highestBest / 10)
    );
    if (isSkinOwned(cloud.selectedSkin, this.stats.ownedSkins)) {
      this.stats.skin = cloud.selectedSkin;
    }
    if (cloud.frameId && isCosmeticOwned(this.cosmetics, 'frames', cloud.frameId)) {
      this.cosmetics.equipped.avatarFrame = cloud.frameId;
      saveCosmeticsData(this.cosmetics);
    }

    saveOrbBalance(this.stats.orbBalance);
    saveTotalStars(this.stats.totalStars);
    saveOwnedSkins(this.stats.ownedSkins);
    saveBestScore('classic', this.stats.bestClassic);
    saveBestScore('zen', this.stats.bestZen);
    saveBestTail(this.stats.bestTail);
    saveSkin(this.stats.skin);

    if (this.phase === 'title') {
      this.sim.bestScore = this.getBestForMode(this.stats.mode);
    }
    this.emitHud(true);
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
    if (this.phase === 'playing') {
      void this.acquireWakeLock();
    } else {
      this.releaseWakeLock();
    }
  }

  private async acquireWakeLock(): Promise<void> {
    if (this.disposed || this.wakeLock || typeof navigator === 'undefined') return;
    if (!('wakeLock' in navigator) || document.hidden) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (this.disposed || this.phase !== 'playing') {
        void sentinel.release().catch(() => undefined);
        return;
      }
      this.wakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLock === sentinel) {
          this.wakeLock = null;
        }
      });
    } catch {
      // Wake Lock may be denied by battery saver or browser policy
    }
  }

  private releaseWakeLock(): void {
    if (!this.wakeLock) return;
    const sentinel = this.wakeLock;
    this.wakeLock = null;
    void sentinel.release().catch(() => undefined);
  }

  private releaseHeldInputs(): void {
    this.hold = false;
    this.activePointerIds.clear();
  }

  private handleResize = (): void => {
    const rect = this.container.getBoundingClientRect();
    const cssW = Math.max(240, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);
    const isCoarseMobile =
      cssW < 768 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    const isLowCore =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;
    const maxDpr = isCoarseMobile || isLowCore ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvasRect = this.canvas.getBoundingClientRect();

    // Responsive camera framing: fills every screen edge-to-edge while preserving
    // identical canonical playfield physics and lookahead sightlines above any
    // non-playable bottom banner scenery strip.
    const layout = computeViewportLayout(cssW, cssH, this.bottomReservePx);
    this.viewScale = layout.viewScale;
    this.worldWidth = layout.worldWidth;
    this.skyPadTop = layout.skyPadTop;
    this.waterPadBottom = layout.waterPadBottom;
    this.ctx.setTransform(
      dpr * this.viewScale,
      0,
      0,
      dpr * this.viewScale,
      0,
      dpr * this.viewScale * this.skyPadTop
    );

    // Prevent blank screen if the user rotates their phone or resizes while paused
    if (this.phase === 'paused') {
      this.renderer.render(this.ctx, this.worldWidth, this.sim, {
        isTitle: false,
        hold: false,
        skinId: this.getActiveSkinId(),
        sceneryTick: this.sceneryTick,
        shakeX: 0,
        shakeY: 0,
        dragonOffsetX: this.dragonGlideX,
        dragonOffsetY: this.dragonGlideY,
        skyPadTop: this.skyPadTop,
        waterPadBottom: this.waterPadBottom,
        cosmetics: this.cosmetics.equipped,
      });
    }
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvasRect ?? this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / Math.max(0.01, this.viewScale),
      y: (clientY - rect.top) / Math.max(0.01, this.viewScale) - this.skyPadTop,
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.inputBlocked) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.bottomReservePx > 0) {
      const rect = this.canvasRect ?? this.canvas.getBoundingClientRect();
      if (e.clientY >= rect.bottom - this.bottomReservePx) return;
    }
    e.preventDefault();
    this.audio.unlock();
    this.activePointerIds.add(e.pointerId);
    this.hold = true;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    const pos = this.screenToWorld(e.clientX, e.clientY);
    this.renderer.spawnTouchRipple(pos.x, pos.y);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.activePointerIds.clear();
      this.hold = false;
      return;
    }
    this.activePointerIds.delete(e.pointerId);
    this.hold = this.activePointerIds.size > 0;
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.activePointerIds.delete(e.pointerId);
    this.hold = this.activePointerIds.size > 0;
  };

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private static isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.inputBlocked || DragonEngine.isEditableTarget(e.target)) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.audio.unlock();
        this.hold = true;
      } else if (this.phase === 'title' && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (this.callbacks.onRequestStart) {
          this.callbacks.onRequestStart();
        } else {
          this.startGame();
        }
      } else if (this.phase === 'gameover' && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (this.callbacks.onRequestStart) {
          this.callbacks.onRequestStart();
        } else {
          this.startGame();
        }
      }
      return;
    }

    if (e.code === 'Enter' && !e.repeat) {
      if (this.phase === 'title' || this.phase === 'gameover') {
        e.preventDefault();
        if (this.callbacks.onRequestStart) {
          this.callbacks.onRequestStart();
        } else {
          this.startGame();
        }
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      this.toggleMute();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.hold = false;
    }
  };

  private onWindowBlur = (): void => {
    this.releaseHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.persistRunRecords('checkpoint');
      this.flushZenBestIfDirty();
      this.releaseHeldInputs();
      this.releaseWakeLock();
    } else {
      this.lastNow = performance.now();
      if (this.phase === 'playing') {
        void this.acquireWakeLock();
      }
    }
  };

  private onPageHide = (): void => {
    this.persistRunRecords('checkpoint');
    this.flushZenBestIfDirty();
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pagehide', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'ambient_note':
          this.audio.playAmbientNote(ev.noteIndex);
          break;
        case 'star': {
          this.audio.playStar(ev.pitchIndex, ev.comboStep);
          triggerNativeHaptic('orb', 8);
          this.renderer.spawnBurst(ev.x, ev.y, ev.col, ev.isWild ? 16 : 9, ev.isWild ? 3.4 : 2.7);
          const pts = ev.points ?? 1;
          const ptColor = ev.isWild ? '#fff2bd' : pts >= 2 ? '#ffe27a' : ev.isCloud ? '#eef6ff' : '#fffdf4';
          if (ev.isWild) {
            this.renderer.spawnRing(ev.x, ev.y, '#ffe89c', 52, 2.2);
          }
          this.renderer.spawnFloatingText(
            ev.x,
            ev.y - 12,
            ev.isWild ? `Wild +${pts}` : `+${pts}`,
            ptColor,
            ev.isWild || pts >= 2 ? 17 : 15
          );
          break;
        }
        case 'combo':
          this.audio.playCombo();
          triggerNativeHaptic('combo', [16, 20, 28]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.032);
          this.trauma = Math.min(1, this.trauma + 0.28);
          this.renderer.spawnRing(ev.x, ev.y, ev.col, 96, 3.6);
          this.renderer.spawnBurst(ev.x, ev.y, ev.col, 34, 4.4);
          this.renderer.spawnFloatingText(ev.x + 8, ev.y - 34, `Harmony +${ev.bonus}`, ev.col, 22);
          break;
        case 'tail_grow':
          this.audio.playTailGrow();
          this.renderer.spawnRing(ev.x, ev.y, ev.col, 56, 2.2);
          this.renderer.spawnFloatingText(ev.x, ev.y - 26, 'Tail grew', '#ffe8a3', 15);
          break;
        case 'lantern':
          this.audio.playLantern();
          triggerNativeHaptic('lantern', 18);
          this.renderer.spawnRing(ev.x, ev.y, '#ffd166', 76, 3);
          this.renderer.spawnBurst(ev.x, ev.y, '#ffc532', 20, 3.6);
          this.renderer.spawnFloatingText(ev.x, ev.y - 22, `+${ev.bonus}`, '#ffe08a', 21);
          break;
        case 'pearl':
          this.audio.playPearl();
          triggerNativeHaptic('pearl', [14, 18, 22]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.038);
          this.renderer.spawnRing(ev.x, ev.y, '#bff4ff', 92, 3.5);
          this.renderer.spawnBurst(ev.x, ev.y, '#eafcff', 28, 3.9);
          this.renderer.spawnFloatingText(
            ev.x,
            ev.y - 26,
            ev.healed ? 'Magnet · +1 ♥' : `Magnet · +${ev.bonus}`,
            '#d9f8ff',
            18
          );
          break;
        case 'cloud_warn':
          this.audio.playGaleWarn();
          this.renderer.spawnGaleWarning(ev.y, ev.style);
          break;
        case 'task_start':
          if (ev.tier === 'trial') {
            this.audio.playTrialStart();
            triggerNativeHaptic('lantern', [10, 14, 18]);
          } else {
            this.audio.playSparkStart();
            triggerNativeHaptic('orb', 10);
          }
          break;
        case 'task_complete': {
          this.audio.playTaskComplete(ev.tier);
          triggerNativeHaptic('combo', ev.tier === 'trial' ? [14, 18, 24, 16] : [12, 16]);
          const dx = computeDragonX(CANONICAL_PLAY_WIDTH);
          const col = ev.tier === 'trial' ? '#ffd978' : '#e4f0ff';
          this.renderer.spawnRing(dx, this.sim.y, col, ev.tier === 'trial' ? 98 : 70, 3);
          this.renderer.spawnBurst(dx, this.sim.y, col, ev.tier === 'trial' ? 24 : 14, 3.8);
          const floatMsg =
            ev.bonusScore > 0
              ? `+${ev.bonusScore}`
              : ev.bonusOrbs > 0
              ? `+${ev.bonusOrbs} Orbs`
              : ev.rewardLabel;
          this.renderer.spawnFloatingText(dx + 16, this.sim.y - 36, floatMsg, col, 18);
          break;
        }
        case 'task_reset':
          this.audio.playTaskReset();
          break;
        case 'task_expire':
          // Optional perks fade silently when ignored — no harsh sound or shake
          break;
        case 'near_miss':
          this.audio.playNearMiss();
          triggerNativeHaptic('orb', 12);
          this.renderer.spawnRing(ev.x, ev.y, '#cfe8ff', 44, 1.8);
          this.renderer.spawnFloatingText(ev.x + 12, ev.y - 24, `Close ${ev.count}/${ev.target}`, '#e6f4ff', 15);
          break;
        case 'shield_block':
          this.audio.playShieldBlock();
          triggerNativeHaptic('pearl', [18, 22, 16]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.04);
          this.trauma = Math.min(1, this.trauma + 0.22);
          this.renderer.spawnRing(ev.x, ev.y, '#ffe082', 94, 3.6);
          this.renderer.spawnBurst(ev.x, ev.y, '#fff3bf', 26, 4.1);
          this.renderer.spawnFloatingText(ev.x + 12, ev.y - 32, 'Shielded!', '#ffe69a', 19);
          break;
        case 'ring_pass':
          this.audio.playRingPass(ev.isGolden);
          triggerNativeHaptic(ev.isGolden ? 'combo' : 'orb', ev.isGolden ? [14, 16, 20] : 12);
          if (ev.isGolden) {
            this.hitstopSec = Math.max(this.hitstopSec, 0.026);
            this.trauma = Math.min(1, this.trauma + 0.16);
          }
          this.renderer.spawnRing(
            ev.x,
            ev.y,
            ev.isGolden ? '#ffd86b' : '#7ef2d9',
            ev.isGolden ? 96 : 68,
            ev.isGolden ? 3.2 : 2.4
          );
          this.renderer.spawnBurst(
            ev.x,
            ev.y,
            ev.isGolden ? '#ffe58f' : '#8ef5df',
            ev.isGolden ? 26 : 14,
            ev.isGolden ? 4 : 2.9
          );
          this.renderer.spawnFloatingText(
            ev.x,
            ev.y - 28,
            ev.isGolden ? `Gate x3 +${ev.bonus}` : `Ring +${ev.bonus}`,
            ev.isGolden ? '#ffe68a' : '#a4f8e6',
            ev.isGolden ? 21 : 17
          );
          break;
        case 'comet_catch':
          this.audio.playCometCatch();
          triggerNativeHaptic('lantern', [12, 16]);
          this.renderer.spawnRing(ev.x, ev.y, '#fff3bf', 82, 3);
          this.renderer.spawnBurst(ev.x, ev.y, '#ffe89a', 26, 4.1);
          this.renderer.spawnFloatingText(
            ev.x,
            ev.y - 26,
            `Comet +${ev.bonus}`,
            '#fff1b0',
            19
          );
          break;
        case 'graze':
          this.audio.playGraze();
          triggerNativeHaptic('orb', 10);
          this.renderer.spawnRing(ev.x, ev.y, '#fff4cf', 52, 2.1);
          this.renderer.spawnFloatingText(ev.x + 14, ev.y - 28, `Graze +${ev.bonus}`, '#fff0be', 16);
          break;
        case 'ascent_start':
          this.audio.playAscentStart();
          triggerNativeHaptic('combo', [16, 18, 26]);
          this.trauma = Math.min(1, this.trauma + 0.18);
          this.renderer.spawnRing(ev.x, ev.y, '#ffe078', 118, 3.8);
          this.renderer.spawnBurst(ev.x, ev.y, '#ffea9f', 32, 4.5);
          this.renderer.spawnFloatingText(
            ev.x + 12,
            ev.y - 42,
            'Celestial Ascent · 2x',
            '#ffe892',
            21
          );
          break;
        case 'tail_burst':
          this.audio.playTailBurst();
          triggerNativeHaptic('combo', [14, 22]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.028);
          this.trauma = Math.min(1, this.trauma + 0.2);
          this.renderer.spawnRing(ev.x - 16, ev.y, '#ffcf6b', 128, 3.4);
          this.renderer.spawnBurst(ev.x - 12, ev.y, '#ffe08a', 24, 4.1);
          if (ev.clearedOniX !== undefined && ev.clearedOniY !== undefined) {
            this.renderer.spawnRing(ev.clearedOniX, ev.clearedOniY, '#ffb4c6', 76, 2.8);
            this.renderer.spawnBurst(ev.clearedOniX, ev.clearedOniY, '#ffd2dc', 20, 3.8);
          }
          this.renderer.spawnFloatingText(
            ev.x + 10,
            ev.y - 34,
            `Tail Burst +${ev.bonus}`,
            '#ffdf82',
            19
          );
          break;
        case 'incident_start':
          this.audio.playWaveStart(true);
          triggerNativeHaptic('orb', 12);
          break;
        case 'incident_end':
          break;
        case 'wave_start':
          this.audio.playWaveStart(ev.isZen);
          triggerNativeHaptic(ev.isZen ? 'orb' : 'combo', ev.isZen ? 12 : [12, 18, 12]);
          if (!ev.isZen) {
            this.trauma = Math.min(1, this.trauma + 0.1);
          }
          break;
        case 'wave_clear': {
          this.audio.playWaveClear(ev.isZen);
          triggerNativeHaptic('combo', [14, 18, 22]);
          const dx = computeDragonX(CANONICAL_PLAY_WIDTH);
          this.renderer.spawnRing(dx, this.sim.y, '#ffe07d', 124, 3.6);
          this.renderer.spawnBurst(dx, this.sim.y, '#fff0b3', 32, 4.4);
          this.renderer.spawnFloatingText(
            dx + 12,
            this.sim.y - 38,
            ev.isZen ? `Flurry Clear +${ev.bonus}` : `Wave ${ev.wave} Clear +${ev.bonus}`,
            '#ffe892',
            21
          );
          break;
        }
        case 'milestone': {
          this.audio.playMilestone();
          if (this.sim.mode === 'classic') {
            this.audio.playTierHornPulse();
          }
          triggerNativeHaptic('combo', [14, 18, 22, 16]);
          this.trauma = Math.min(1, this.trauma + 0.16);
          const dx = computeDragonX(CANONICAL_PLAY_WIDTH);
          this.renderer.spawnRing(dx, this.sim.y, '#ffd166', 112, 3.2);
          this.renderer.spawnBurst(dx, this.sim.y, '#ffe28a', 24, 3.8);
          const formatted = ev.score.toLocaleString();
          this.renderer.spawnFloatingText(
            CANONICAL_PLAY_WIDTH * 0.5,
            138,
            `${formatted} · ${ev.label}`,
            '#ffe89a',
            22
          );
          break;
        }
        case 'tier_up': {
          this.audio.playTierHornPulse();
          triggerNativeHaptic('combo', [12, 18, 12]);
          this.trauma = Math.min(1, this.trauma + 0.1);
          break;
        }
        case 'cloud_hit':
          this.audio.playCloudHit(ev.fatal);
          triggerNativeHaptic(ev.fatal ? 'fatal' : 'hit', ev.fatal ? [50, 30, 80] : 48);
          this.hitstopSec = Math.max(this.hitstopSec, ev.fatal ? 0.075 : 0.05);
          this.trauma = Math.min(1, this.trauma + (ev.fatal ? 0.72 : 0.48));
          // Vermilion + antique-gold ember flash burst
          this.renderer.spawnRing(ev.x, ev.y, '#ff5a49', ev.fatal ? 116 : 78, 3.8);
          this.renderer.spawnRing(ev.x, ev.y, '#ffe29e', ev.fatal ? 82 : 52, 2.2);
          this.renderer.spawnBurst(ev.x, ev.y, '#ff7e57', ev.fatal ? 34 : 18, 4.3);
          if (ev.fatal) {
            this.awaitingGameOverModal = true;
            this.gameOverDelayTimer = 0.55;
            this.hold = false;
          }
          break;
      }
    }
  }

  private maybePersistEarlyExit(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused' && this.phase !== 'revive_offer') {
      return;
    }
    const isNewBest = this.sim.score > this.runStartBest && this.sim.score > 0;
    const isNewBestTail =
      Math.max(this.sim.tailSegments.length, this.sim.peakTail) > this.runStartBestTail;
    const shouldPersistZen = this.sim.mode === 'zen' && this.sim.score > 0;
    const hasCheckpointedBest = this.checkpointedOrbs > 0;
    if (isNewBest || isNewBestTail || shouldPersistZen || hasCheckpointedBest) {
      this.persistRunRecords('early_exit');
    }
  }

  private persistRunRecords(reason: RunCompletionReason = 'gameover'): void {
    if (this.sim.recordsPersisted) return;

    if (reason === 'checkpoint') {
      if (this.phase !== 'playing' && this.phase !== 'paused' && this.phase !== 'revive_offer') {
        return;
      }
      if (this.sim.score <= this.runStartBest || this.sim.score <= 0) {
        return;
      }
    } else {
      this.sim.recordsPersisted = true;
    }

    const update = applyRunRecordUpdate(
      this.sim,
      this.stats,
      this.runStartBest,
      this.checkpointedOrbs
    );

    // O(1) cold-boundary verification: reject implausible/tampered runs silently before saving or syncing.
    const integrity = validateRunIntegrity(this.sim, update.snapshot);
    if (!integrity.valid) {
      return;
    }

    if (update.bestChanged) {
      if (this.stats.mode === 'classic') {
        this.stats.bestClassic = update.nextStats.bestClassic;
      } else {
        this.stats.bestZen = update.nextStats.bestZen;
        this.zenBestDirty = false;
      }
      saveBestScore(this.stats.mode, this.sim.score);
    } else if (this.stats.mode === 'zen') {
      this.zenBestDirty = false;
    }

    if (update.tailChanged) {
      this.stats.bestTail = update.nextStats.bestTail;
      saveBestTail(update.nextStats.bestTail);
    }

    if (update.orbDelta > 0) {
      this.stats.totalStars = update.nextStats.totalStars;
      this.stats.orbBalance = update.nextStats.orbBalance;
      saveTotalStars(this.stats.totalStars);
      saveOrbBalance(this.stats.orbBalance);
    }

    this.checkpointedOrbs = update.nextCheckpointedOrbs;

    if (update.newlyUnlockedSkin) {
      this.newlyUnlockedSkin = update.newlyUnlockedSkin;
    }

    if (reason === 'checkpoint') {
      // Keep the run resumable and trial coat active; only push to cloud if score rose
      if (this.sim.score > this.lastSyncedBestCloud) {
        this.lastSyncedBestCloud = this.sim.score;
        this.callbacks.onRunComplete?.(update.snapshot, this.getPersistentStats(), 'checkpoint', {
          isNewBest: update.isNewBest,
          shouldSyncCloud: true,
          orbDelta: update.orbDelta,
          bestChanged: update.bestChanged,
          tailChanged: update.tailChanged,
        });
      }
      return;
    }

    // Consume 1-run mythic coat trial cleanly once the run concludes
    if (this.cosmetics.perks.trialCoatId) {
      this.cosmetics.perks.trialCoatId = null;
      saveCosmeticsData(this.cosmetics);
    }

    const shouldSyncCloud =
      reason === 'gameover' ||
      this.sim.mode === 'zen' ||
      this.sim.score > this.lastSyncedBestCloud ||
      update.orbDelta > 0 ||
      update.tailChanged;
    if (shouldSyncCloud && this.sim.score > this.lastSyncedBestCloud) {
      this.lastSyncedBestCloud = this.sim.score;
    }

    this.runSnapshot = update.snapshot;
    this.callbacks.onRunComplete?.(update.snapshot, this.getPersistentStats(), reason, {
      isNewBest: update.isNewBest,
      shouldSyncCloud,
      orbDelta: update.orbDelta,
      bestChanged: update.bestChanged,
      tailChanged: update.tailChanged,
    });
  }

  private emitHud(force = false): void {
    const magBucket = Math.round((this.sim.magnetTicks / MAGNET_DURATION_TICKS) * 20);
    const task = this.sim.activeTask;
    const taskProg = task
      ? task.unit === 'time'
        ? Math.floor(task.progress / 6)
        : task.progress
      : 0;
    const taskExp = task ? Math.ceil(task.expiresTicks / 60) : 0;
    const highFlyer = task?.id === 'high_flyer' && this.sim.y < WORLD_HEIGHT * 0.5 ? 1 : 0;
    const disc = this.cosmetics.perks.discount;
    const comboLen = this.sim.combo.length;
    const comboKey =
      comboLen === 0
        ? ''
        : comboLen === 1
        ? this.sim.combo[0]
        : this.sim.combo.join(',');
    const key =
      this.phase + '|' +
      this.stats.mode + '|' +
      this.sim.score + '|' +
      this.sim.bestScore + '|' +
      this.stats.bestTail + '|' +
      this.sim.tailSegments.length + '|' +
      this.sim.gotForTail + '|' +
      this.sim.lives + '|' +
      comboKey + '|' +
      this.sim.comboCount + '|' +
      magBucket + '|' +
      (this.audio.isMuted() ? 1 : 0) + '|' +
      this.stats.skin + '|' +
      this.stats.orbBalance + '|' +
      this.stats.ownedSkins.length + '|' +
      (this.newlyUnlockedSkin ?? '') + '|' +
      (this.sim.reviveUsed ? 1 : 0) + '|' +
      this.cosmetics.perks.totalAdStamps + '|' +
      this.cosmetics.perks.dailyChestDate + '|' +
      this.cosmetics.perks.dailyChestCount + '|' +
      (disc?.dateKey ?? '') + '|' +
      (disc?.category ?? '') + '|' +
      (disc?.itemId ?? '') + '|' +
      (this.cosmetics.perks.trialCoatId ?? '') + '|' +
      this.cosmetics.equipped.trail + '|' +
      this.cosmetics.equipped.charm + '|' +
      this.cosmetics.equipped.orbTheme + '|' +
      this.cosmetics.equipped.skyChoice + '|' +
      this.cosmetics.equipped.chimePack + '|' +
      this.cosmetics.equipped.avatarFrame + '|' +
      this.cosmetics.equipped.rippleStyle + '|' +
      (task?.id ?? '') + '|' +
      (task?.tier ?? '') + '|' +
      taskProg + '|' +
      (task?.resetFlashTicks ? 1 : 0) + '|' +
      taskExp + '|' +
      highFlyer + '|' +
      (this.sim.activeSparkBuff?.id ?? '') + '|' +
      (this.sim.activeSparkBuff ? this.sim.activeSparkBuff.endScore - this.sim.score : 0) + '|' +
      (this.sim.activeTrialMod?.id ?? '') + '|' +
      (this.sim.activeTrialMod ? this.sim.activeTrialMod.endScore - this.sim.score : 0) + '|' +
      Math.ceil(this.sim.slowMoTicks / 12) + '|' +
      this.sim.shieldCharges + '|' +
      (this.sim.taskToast?.title ?? '') + '|' +
      (this.sim.tierToast?.label ?? '');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(this.getHudState());
  }

  private loop = (now: number): void => {
    if (this.disposed) return;

    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (document.hidden) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    const clampedDt = Math.max(0, Math.min(rawDt, 0.05));

    // Decay screen shake smoothly in real dt
    this.trauma = Math.max(0, this.trauma - clampedDt * 2.2);
    const shakeMag = this.trauma * this.trauma * 9.5;
    const shakeX = shakeMag > 0.05 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.05 ? (Math.random() * 2 - 1) * shakeMag : 0;

    // Exponentially decay any visual dragon glide offset (title <-> play/restart)
    if (Math.abs(this.dragonGlideX) > 0.1 || Math.abs(this.dragonGlideY) > 0.1) {
      const decay = Math.exp(-clampedDt * 8.2);
      this.dragonGlideX *= decay;
      this.dragonGlideY *= decay;
    } else {
      this.dragonGlideX = 0;
      this.dragonGlideY = 0;
    }

    if (this.phase === 'title') {
      this.sceneryTick += clampedDt * 60;
      this.renderer.tickEffects(clampedDt * 60);
    } else if (this.phase === 'playing') {
      const sceneryRate = 1 + (getDifficultyParams(this.sim.score, CANONICAL_PLAY_WIDTH).speedFactor - 1) * 0.25;
      this.sceneryTick += clampedDt * 60 * sceneryRate;
      this.renderer.tickEffects(clampedDt * 60);

      if (this.hitstopSec > 0) {
        this.hitstopSec = Math.max(0, this.hitstopSec - clampedDt);
      } else {
        this.accumulator += clampedDt;
        while (this.accumulator >= FIXED_STEP_SEC) {
          const { events } = stepSimulation(this.sim, this.hold, CANONICAL_PLAY_WIDTH);
          this.handleEvents(events);
          this.accumulator -= FIXED_STEP_SEC;
        }
      }

      if (this.awaitingGameOverModal) {
        this.gameOverDelayTimer -= clampedDt;
        if (this.gameOverDelayTimer <= 0) {
          this.awaitingGameOverModal = false;
          const canRevive =
            this.sim.mode === 'classic' &&
            !this.sim.reviveUsed &&
            (this.callbacks.canOfferRevive?.() ?? false);
          if (canRevive) {
            this.phase = 'revive_offer';
            this.audio.suspend();
            this.syncBodyState();
            this.emitHud(true);
          } else {
            this.finalizeGameOver();
          }
        }
      } else {
        // Throttle Zen best persistence to avoid synchronous localStorage writes every frame
        if (this.stats.mode === 'zen' && this.sim.score > this.stats.bestZen) {
          this.stats.bestZen = this.sim.score;
          this.zenBestDirty = true;
          if (now - this.lastZenSaveMs > 4000) {
            this.flushZenBestIfDirty();
          }
        }
        this.emitHud(false);
      }
    } else if (this.phase === 'gameover' || this.phase === 'revive_offer') {
      this.sceneryTick += clampedDt * 60;
      this.renderer.tickEffects(clampedDt * 60);
    }

    if (this.phase !== 'paused') {
      this.renderer.render(this.ctx, this.worldWidth, this.sim, {
        isTitle: this.phase === 'title',
        hold: this.hold,
        skinId: this.getActiveSkinId(),
        sceneryTick: this.sceneryTick,
        shakeX,
        shakeY,
        dragonOffsetX: this.dragonGlideX,
        dragonOffsetY: this.dragonGlideY,
        skyPadTop: this.skyPadTop,
        waterPadBottom: this.waterPadBottom,
        cosmetics: this.cosmetics.equipped,
      });
      if (!this.splashHidden) {
        this.splashHidden = true;
        void hideNativeSplash();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
    this.persistRunRecords('checkpoint');
    this.flushZenBestIfDirty();
    this.releaseWakeLock();
    this.renderer.dispose();
    this.audio.dispose();
  }
}
