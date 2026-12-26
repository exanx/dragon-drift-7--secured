import { useCallback, useEffect, useState } from 'react';
import { AvatarFrameId } from '../game/cosmetics';
import { PortraitId } from '../game/portraits';
import { getSkinById } from '../game/rules';
import { GameMode } from '../game/types';
import { fetchLeaderboard, LeaderboardMetric, LeaderboardRow } from '../lib/onlineService';
import {
  formatPeriodLabel,
  getDateKey,
  getPeriodKey,
  LeaderboardPeriod,
  shiftDateKey,
} from '../lib/periods';
import {
  CalendarGlyph,
  ChevronGlyph,
  CloseIcon,
  PlaqueCorners,
  RankMedallion,
  RefreshGlyph,
  ScrollDivider,
  TrophyGlyph,
} from './DragonEmblem';
import { ProfileAvatar } from './ProfileAvatar';

interface LeaderboardModalProps {
  initialMode: GameMode;
  currentUid: string | null;
  signedIn: boolean;
  currentProfile?: {
    displayName: string;
    portraitId: PortraitId;
    frameId: AvatarFrameId;
  };
  closing?: boolean;
  onSignIn: () => void;
  onClose: () => void;
  bannerOffsetPx?: number;
}

const PERIOD_TABS: Array<{ id: LeaderboardPeriod; label: string }> = [
  { id: 'all', label: 'All-Time' },
  { id: 'month', label: 'Monthly' },
  { id: 'week', label: 'Weekly' },
  { id: 'day', label: 'Date' },
];

export function LeaderboardModal({
  initialMode,
  currentUid,
  signedIn,
  currentProfile,
  closing = false,
  onSignIn,
  onClose,
  bannerOffsetPx = 0,
}: LeaderboardModalProps) {
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [metric, setMetric] = useState<LeaderboardMetric>('score');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => getDateKey());
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const periodKey = getPeriodKey(period, selectedDate);
  const periodLabel = formatPeriodLabel(period, periodKey);
  const todayKey = getDateKey();

  const loadRows = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchLeaderboard(mode, period, periodKey, 25, metric);
      setRows(data);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load rankings right now.';
      if (msg.toLowerCase().includes('quota')) {
        setErrorMsg('Daily leaderboard quota reached. Please try again tomorrow.');
      } else {
        setErrorMsg('Could not reach the online leaderboard right now.');
      }
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [mode, period, periodKey, metric]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleShiftPeriod = (direction: -1 | 1) => {
    if (period === 'day') {
      const next = shiftDateKey(selectedDate, direction);
      if (next <= todayKey) setSelectedDate(next);
    } else if (period === 'week') {
      const next = shiftDateKey(selectedDate, direction * 7);
      if (next <= todayKey) setSelectedDate(next);
    } else if (period === 'month') {
      const [y, m] = selectedDate.split('-').map(Number);
      const dt = new Date(y, m - 1 + direction, 1);
      const nextKey = getDateKey(dt);
      if (nextKey <= todayKey) {
        setSelectedDate(nextKey);
      }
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
        aria-labelledby="leaderboard-title"
        className={`lacquer-panel modal-sheet-panel lb-panel px-4 pt-3 pb-4 flex flex-col ${
          closing ? 'sheet-exit' : 'sheet-enter'
        }`}
        style={{ paddingBottom: bannerOffsetPx > 0 ? '16px' : 'max(18px, var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col flex-1 min-h-0">
          <div className="sheet-handle" aria-hidden="true" />
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="silk-well w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                <TrophyGlyph className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="leaderboard-title"
                  className="text-2xl font-bold text-[#fff6e5] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  High Scores
                </h2>
                <p className="text-xs font-medium text-[#ffe6bc]/72 truncate">
                  Global Dragon Drift rankings
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadRows()}
                aria-label="Refresh leaderboard"
                className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
              >
                <span className={loading ? 'animate-spin flex' : 'flex'}>
                  <RefreshGlyph className="w-4 h-4" />
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close high scores"
                className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          <ScrollDivider className="mt-3.5" />

          <div className="lb-body-layout flex flex-col flex-1 min-h-0">
          <div className="lb-controls-col shrink-0">
          {/* Mode + Metric toggle */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div
              className="silk-well flex items-center p-1 rounded-2xl flex-1"
              role="tablist"
              aria-label="Leaderboard mode"
            >
              {(['classic', 'zen'] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(m)}
                    className={`flex-1 min-h-[36px] px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? m === 'zen'
                          ? 'jade-cta'
                          : 'brass-cta'
                        : 'text-[#fff0d8]/82 hover:text-[#fff8ec]'
                    }`}
                  >
                    {m === 'classic' ? 'Classic' : 'Zen'}
                  </button>
                );
              })}
            </div>

            <div
              className="silk-well flex items-center p-1 rounded-2xl shrink-0"
              role="tablist"
              aria-label="Ranking metric"
            >
              {(
                [
                  { id: 'score', label: 'Light' },
                  { id: 'tail', label: 'Tail' },
                ] as const
              ).map((item) => {
                const active = metric === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMetric(item.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? item.id === 'tail'
                          ? 'jade-cta'
                          : 'brass-cta'
                        : 'text-[#fff0d8]/82 hover:text-[#fff8ec]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Period tabs */}
          <div
            className="lb-period-grid silk-well mt-2.5 grid grid-cols-4 gap-1 p-1 rounded-2xl"
            role="tablist"
            aria-label="Leaderboard timeframe"
          >
            {PERIOD_TABS.map((tab) => {
              const active = period === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPeriod(tab.id)}
                  className="min-h-[34px] px-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  style={
                    active
                      ? {
                          background: 'linear-gradient(180deg, #dc3438 0%, #a81820 100%)',
                          color: '#fff8ec',
                          border: '1px solid rgba(255, 217, 138, 0.72)',
                          boxShadow: 'inset 0 1px 0 rgba(255, 240, 208, 0.3)',
                        }
                      : {
                          color: '#ffe6bc',
                          border: '1px solid transparent',
                        }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Date / Period selector bar */}
          <div className="mt-2.5 flex items-center justify-between gap-2 px-1 min-h-[36px]">
            {period !== 'all' ? (
              <button
                type="button"
                onClick={() => handleShiftPeriod(-1)}
                aria-label="Previous period"
                className="lacquer-button w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
              >
                <ChevronGlyph direction="left" className="w-4 h-4" />
              </button>
            ) : (
              <span className="w-8 shrink-0" />
            )}

            <div className="flex items-center justify-center gap-2 min-w-0">
              {period === 'day' ? (
                <label className="silk-well px-3 py-1 rounded-xl flex items-center gap-2 text-xs font-semibold text-[#ffd98a] cursor-pointer">
                  <CalendarGlyph className="w-3.5 h-3.5 shrink-0" />
                  <input
                    type="date"
                    value={selectedDate}
                    max={todayKey}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    aria-label="Select leaderboard date"
                    className="bg-transparent border-b border-[#ffd98a]/40 text-xs font-semibold text-[#fff6e5] focus:outline-none focus:border-[#ffd98a] [color-scheme:dark] cursor-pointer"
                  />
                </label>
              ) : (
                <span className="text-xs font-semibold text-[#ffd98a] truncate tracking-[0.02em]">
                  {periodLabel}
                </span>
              )}
            </div>

            {period !== 'all' ? (
              <button
                type="button"
                onClick={() => handleShiftPeriod(1)}
                disabled={periodKey === getPeriodKey(period, todayKey)}
                aria-label="Next period"
                className="lacquer-button w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
              >
                <ChevronGlyph direction="right" className="w-4 h-4" />
              </button>
            ) : (
              <span className="w-8 shrink-0" />
            )}
          </div>

          </div>

          {/* Rankings List */}
          <div className="lb-list-col mt-2 flex-1 min-h-[120px] scroll-lacquer overflow-y-auto pr-1">
            {loading ? (
              <div className="py-12 text-center text-sm text-[#ffe6bc]/72">
                Gathering celestial flights...
              </div>
            ) : errorMsg ? (
              <div className="py-10 px-4 text-center">
                <p className="text-sm text-[#ffb3c6]">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => void loadRows()}
                  className="mt-3 lacquer-button px-4 py-2 rounded-xl text-xs font-semibold text-[#fff2dc] cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : rows.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <p className="text-sm font-semibold text-[#fff6e5]">
                  {metric === 'tail' ? 'No tail records yet' : 'No flights recorded yet'}
                </p>
                <p className="mt-1 text-xs text-[#ffe6bc]/72">
                  Fly in {mode === 'classic' ? 'Classic' : 'Zen'} mode to claim the #1{' '}
                  {metric === 'tail' ? 'tail length' : 'lantern'}!
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 pb-1">
                {rows.map((row, idx) => {
                  const rank = idx + 1;
                  const isMe = currentUid !== null && row.uid === currentUid;
                  const skin = getSkinById(row.skinId);
                  const shownName = isMe && currentProfile ? currentProfile.displayName : row.displayName;
                  const shownPortrait = isMe && currentProfile ? currentProfile.portraitId : row.portraitId;
                  const shownFrame = isMe && currentProfile ? currentProfile.frameId : row.frameId;

                  return (
                    <div
                      key={row.entryId}
                      className="py-2.5 px-2.5 rounded-2xl flex items-center gap-3 transition-colors"
                      style={{
                        background: isMe
                          ? 'linear-gradient(90deg, rgba(255, 217, 138, 0.16) 0%, rgba(255, 217, 138, 0.05) 100%)'
                          : rank <= 3
                          ? 'rgba(255, 224, 174, 0.045)'
                          : 'rgba(12, 9, 28, 0.28)',
                        border: isMe
                          ? '1px solid rgba(255, 217, 138, 0.45)'
                          : rank === 1
                          ? '1px solid rgba(255, 217, 138, 0.24)'
                          : '1px solid rgba(255, 224, 174, 0.08)',
                      }}
                    >
                      <RankMedallion rank={rank} />

                      <ProfileAvatar
                        portraitId={shownPortrait}
                        frameId={shownFrame}
                        size="sm"
                        highlighted={isMe || rank === 1}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-[#fff8ec] truncate">
                            {shownName}
                          </span>
                          {isMe && (
                            <span className="text-[10px] font-bold uppercase tracking-wide text-[#ff9390] shrink-0">
                              You
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#ffe6bc]/70 truncate">
                          <span
                            className="w-2 h-2 rounded-full border border-[#ffe6bc]/55 shrink-0"
                            style={{ backgroundColor: skin.body }}
                          />
                          {row.playerId && (
                            <>
                              <span className="tabular-nums text-[#ffd98a]/82 shrink-0">
                                {row.playerId}
                              </span>
                              <span>·</span>
                            </>
                          )}
                          <span className="truncate">{skin.name}</span>
                          <span>·</span>
                          <span className="tabular-nums shrink-0">
                            {metric === 'tail'
                              ? `Light ${row.score}`
                              : `Tail ${row.tailLength}`}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-lg font-bold tabular-nums leading-none ${
                            metric === 'tail' ? 'text-[#6ee7d8]' : 'text-[#ffd98a]'
                          }`}
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {metric === 'tail' ? row.tailLength : row.score}
                        </div>
                        <div className="mt-0.5 text-[10px] font-medium text-[#ffe6bc]/62">
                          {metric === 'tail' ? 'Tail' : 'Light'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </div>

          {/* Footer sign-in callout for guests */}
          {!signedIn && (
            <div className="mt-3 pt-3 border-t border-[#ffd98a]/18 flex items-center justify-between gap-3">
              <p className="text-xs text-[#ffe6bc]/80 leading-snug">
                Sign in with Google to post your scores & custom profile.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="vermilion-cta min-h-[40px] px-4 rounded-xl text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap"
              >
                Sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
