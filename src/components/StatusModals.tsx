import { useState } from 'react';
import { isSkinOwned } from '../game/rules';
import { DRAGON_SKINS, DragonSkinId, RunSnapshot } from '../game/types';
import {
  CheckGlyph,
  CloseIcon,
  DragonSwatch,
  OrbGlyph,
  PlaqueCorners,
  ScrollDivider,
  SealStamp,
  ShopGlyph,
  TrophyGlyph,
} from './DragonEmblem';

interface PauseModalProps {
  score: number;
  tailLength: number;
  closing?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenGuide?: () => void;
  onTitle: () => void;
  bannerOffsetPx?: number;
}

export function PauseModal({
  score,
  tailLength,
  closing = false,
  onResume,
  onRestart,
  onOpenGuide,
  onTitle,
  bannerOffsetPx = 0,
}: PauseModalProps) {
  return (
    <div
      className={`absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 modal-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={bannerOffsetPx > 0 ? { paddingBottom: `${12 + bannerOffsetPx}px` } : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className={`pause-card lacquer-panel short-modal-card w-full max-w-[330px] rounded-3xl px-5 py-5 sm:px-6 sm:py-7 text-center max-h-full overflow-y-auto scroll-lacquer ${
          closing ? 'card-exit' : 'card-enter'
        }`}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col items-center">
          <SealStamp label="靜" className="short-modal-seal mb-2.5 w-7 h-7" />
          <h2
            id="pause-title"
            className="text-3xl font-bold text-[#fff6e5]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Paused
          </h2>
          <p className="mt-1.5 text-sm font-medium text-[#ffe6bc]/80 tabular-nums">
            Light {score} · Tail {tailLength}
          </p>

          <ScrollDivider className="short-modal-divider w-full mt-4" />

          <div className="short-modal-actions mt-5 w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="short-modal-btn vermilion-cta w-full min-h-[52px] rounded-2xl text-base font-bold cursor-pointer whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Resume
            </button>
            <div className="short-pause-secondary flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="short-modal-btn lacquer-button w-full min-h-[48px] rounded-2xl text-sm font-semibold text-[#fff2db] cursor-pointer whitespace-nowrap"
              >
                Restart
              </button>
              {onOpenGuide && (
                <button
                  type="button"
                  data-testid="pause-guide-btn"
                  onClick={onOpenGuide}
                  className="short-modal-btn lacquer-button w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#ffd98a] cursor-pointer whitespace-nowrap"
                >
                  How to Play
                </button>
              )}
              <button
                type="button"
                onClick={onTitle}
                className="short-modal-btn lacquer-button w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#ffe6bc]/86 cursor-pointer transition-colors hover:text-[#fff8ec] whitespace-nowrap"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  snapshot: RunSnapshot;
  orbBalance: number;
  signedIn: boolean;
  scoreSyncState: 'idle' | 'syncing' | 'saved' | 'error';
  closing?: boolean;
  onOpenLeaderboard: () => void;
  onPlayAgain: () => void;
  onTitle: () => void;
  bannerOffsetPx?: number;
}

export function GameOverModal({
  snapshot,
  orbBalance,
  signedIn,
  scoreSyncState,
  closing = false,
  onOpenLeaderboard,
  onPlayAgain,
  onTitle,
  bannerOffsetPx = 0,
}: GameOverModalProps) {
  return (
    <div
      className={`absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 modal-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={bannerOffsetPx > 0 ? { paddingBottom: `${12 + bannerOffsetPx}px` } : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className={`gameover-card lacquer-panel short-modal-card w-full max-w-[366px] rounded-3xl px-5 py-5 sm:px-6 sm:py-7 text-center max-h-full overflow-y-auto scroll-lacquer ${
          closing ? 'card-exit' : 'card-enter'
        }`}
      >
        <PlaqueCorners />

        <div className="relative">
          <div className="flex flex-col items-center">
            <SealStamp label="龍" className="short-modal-seal mb-2.5 w-7 h-7" />
            <h2
              id="gameover-title"
              className="text-3xl font-bold text-[#fff6e5]"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              The dragon rests
            </h2>

            {(snapshot.isNewBest || snapshot.isNewBestTail) && (
              <p className="mt-1.5 text-sm font-semibold text-[#ffd98a] hud-text-shadow">
                {snapshot.isNewBest && snapshot.isNewBestTail
                  ? 'New best Light & Tail'
                  : snapshot.isNewBest
                  ? 'New best Light'
                  : 'New best Tail'}
              </p>
            )}
          </div>

          <ScrollDivider className="short-modal-divider mt-4" />

          {/* Ceremonial stat ledger with gold hairline dividers */}
          <div className="mt-4 py-3.5 border-y border-[#ffd98a]/22 grid grid-cols-4 divide-x divide-[#ffd98a]/18">
            <div className="px-1.5">
              <div
                className="text-xl font-bold tabular-nums text-[#fff9ec]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {snapshot.score}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#ffe6bc]/74">
                Light
              </div>
            </div>
            <div className="px-1.5">
              <div
                className="text-xl font-bold tabular-nums text-[#ffd98a]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {snapshot.bestScore}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#ffe6bc]/74">
                Best
              </div>
            </div>
            <div className="px-1.5">
              <div
                className="text-xl font-bold tabular-nums text-[#6ee7d8]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {snapshot.tailLength}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#ffe6bc]/74">
                Tail
              </div>
            </div>
            <div className="px-1.5">
              <div
                data-testid="gameover-best-tail"
                className="text-xl font-bold tabular-nums text-[#9ef0e4]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {snapshot.bestTail}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#ffe6bc]/74">
                Best Tail
              </div>
            </div>
          </div>

          <p className="mt-3.5 text-xs font-medium text-[#ffe6bc]/78 tabular-nums">
            {snapshot.harmonyCount} Harmony · {snapshot.lanternsCollected} Lanterns · {snapshot.distanceMeters}m
          </p>

          {/* Silk orb-tally ribbon */}
          <div className="silk-well mt-3.5 px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#ffe6bc]/88 flex items-center gap-2">
              <OrbGlyph className="w-4 h-4" />
              Orbs collected
            </span>
            <span className="text-sm font-bold tabular-nums text-[#ffd98a]">
              +{snapshot.orbsEarned}{' '}
              <span className="text-[11px] font-medium text-[#ffe6bc]/66">
                ({orbBalance} total)
              </span>
            </span>
          </div>

          {signedIn && scoreSyncState !== 'idle' && (
            <p className="mt-2.5 text-[11px] font-medium text-[#ffe6bc]/70">
              {scoreSyncState === 'syncing'
                ? 'Posting flight to online rankings...'
                : scoreSyncState === 'saved'
                ? 'Score saved to global rankings'
                : 'Could not sync online ranking right now'}
            </p>
          )}

          <div className="gameover-actions-row mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="vermilion-cta w-full min-h-[54px] rounded-2xl text-lg font-bold flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <span className="w-1.5 h-1.5 rotate-45 bg-[#ffe6ae]/85 shrink-0" aria-hidden="true" />
              <span>Fly again</span>
              <span className="w-1.5 h-1.5 rotate-45 bg-[#ffe6ae]/85 shrink-0" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="lacquer-button flex-1 min-h-[46px] rounded-2xl text-sm font-semibold text-[#ffd98a] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <TrophyGlyph className="w-4 h-4" />
                Ranks
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="lacquer-button flex-1 min-h-[46px] rounded-2xl text-sm font-semibold text-[#ffe6bc]/88 cursor-pointer whitespace-nowrap"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CoatModalProps {
  selected: DragonSkinId;
  ownedSkins: DragonSkinId[];
  orbBalance: number;
  onSelect: (id: DragonSkinId) => void;
  onBuy: (id: DragonSkinId) => { ok: boolean; reason?: string };
  closing?: boolean;
  onClose: () => void;
  bannerOffsetPx?: number;
}

type ShopFilter = 'all' | 'classic' | 'mythic' | 'owned';

export function CoatModal({
  selected,
  ownedSkins,
  orbBalance,
  onSelect,
  onBuy,
  closing = false,
  onClose,
  bannerOffsetPx = 0,
}: CoatModalProps) {
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const visibleSkins = DRAGON_SKINS.filter((skin) => {
    if (filter === 'owned') return isSkinOwned(skin.id, ownedSkins);
    if (filter === 'classic') return skin.tier === 'classic';
    if (filter === 'mythic') return skin.tier === 'mythic';
    return true;
  });

  const handleAction = (skinId: DragonSkinId, name: string, owned: boolean, price: number) => {
    if (owned) {
      onSelect(skinId);
      setNotice(`Equipped ${name}`);
      return;
    }
    const result = onBuy(skinId);
    if (result.ok) {
      setNotice(`Purchased & equipped ${name}!`);
    } else {
      setNotice(result.reason ?? `Need ${price - orbBalance} more orbs`);
    }
  };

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
        aria-labelledby="coats-title"
        className={`lacquer-panel modal-sheet-panel px-4 pt-3 pb-4 flex flex-col ${
          closing ? 'sheet-exit' : 'sheet-enter'
        }`}
        style={{ paddingBottom: bannerOffsetPx > 0 ? '16px' : 'max(18px, var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col flex-1 min-h-0">
          <div className="sheet-handle" aria-hidden="true" />
          {/* Header with handcrafted satchel medallion & live Spirit Orb purse */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="silk-well w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                <ShopGlyph className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="coats-title"
                  className="text-2xl font-bold text-[#fff6e5] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Dragon Shop
                </h2>
                <p className="text-xs font-medium tabular-nums text-[#ffe6bc]/72 mt-0.5">
                  {ownedSkins.length}/{DRAGON_SKINS.length} coats owned
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="silk-well px-2.5 py-1.5 rounded-xl flex items-center gap-1.5">
                <OrbGlyph className="w-4 h-4" />
                <span className="text-sm font-bold tabular-nums text-[#fff6e5]">
                  {orbBalance}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dragon shop"
                className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          <ScrollDivider className="mt-3.5" />

          {/* Filter tabs */}
          <div
            className="silk-well mt-3 grid grid-cols-4 gap-1 p-1 rounded-2xl"
            role="tablist"
            aria-label="Shop filter"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'classic', label: 'Classic' },
                { id: 'mythic', label: 'Mythic' },
                { id: 'owned', label: 'Owned' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    active ? 'brass-cta' : 'text-[#ffe6bc]/80 hover:text-[#fff8ec]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {notice && (
            <div className="mt-2.5 text-center text-xs font-semibold text-[#ffd98a]">
              {notice}
            </div>
          )}

          {/* Gallery showcase list */}
          <div className="mt-2.5 scroll-lacquer overflow-y-auto pr-1 flex-1 min-h-0">
            <div className="space-y-2 pb-1">
              {visibleSkins.map((skin) => {
                const owned = isSkinOwned(skin.id, ownedSkins);
                const isActive = skin.id === selected;
                const canAfford = orbBalance >= skin.shopPrice;
                const shortBy = Math.max(0, skin.shopPrice - orbBalance);

                return (
                  <div
                    key={skin.id}
                    className="p-2.5 rounded-2xl flex items-center gap-3 transition-colors"
                    style={{
                      background: isActive
                        ? 'linear-gradient(90deg, rgba(255, 217, 138, 0.14) 0%, rgba(255, 217, 138, 0.05) 100%)'
                        : 'rgba(12, 9, 28, 0.34)',
                      border: isActive
                        ? '1px solid rgba(255, 217, 138, 0.45)'
                        : '1px solid rgba(255, 224, 174, 0.1)',
                    }}
                  >
                    {/* Velvet showcase alcove */}
                    <div
                      className="silk-well rounded-xl px-1.5 py-1 flex items-center justify-center shrink-0 relative overflow-hidden"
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
                      <div className="text-[11px] text-[#ffe6bc]/72 mt-0.5 flex items-center gap-1.5">
                        <span>{skin.tier === 'mythic' ? 'Mythic form' : 'Classic coat'}</span>
                        {!owned && !canAfford && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums text-[#ffb3c6]/90">
                              Need {shortBy}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {owned ? (
                      isActive ? (
                        <span className="min-h-[36px] px-2.5 rounded-xl flex items-center gap-1 text-xs font-bold text-[#ffd98a] shrink-0 whitespace-nowrap">
                          <CheckGlyph className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAction(skin.id, skin.name, true, skin.shopPrice)}
                          className="lacquer-button min-h-[36px] px-3.5 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Equip
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleAction(skin.id, skin.name, false, skin.shopPrice)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 tabular-nums cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 whitespace-nowrap ${
                          canAfford ? 'brass-cta' : 'silk-well text-[#ffe6bc]'
                        }`}
                      >
                        <OrbGlyph className="w-3.5 h-3.5" />
                        {skin.shopPrice}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="brass-cta mt-4 w-full min-h-[48px] rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
