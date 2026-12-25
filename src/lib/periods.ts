import { GameMode } from '../game/types';

export type LeaderboardPeriod = 'all' | 'month' | 'week' | 'day';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Format a local calendar Date as YYYY-MM-DD */
export function getDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Format a local calendar Date as YYYY-MM */
export function getMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

/** ISO week key YYYY-Www based on the local calendar date */
export function getWeekKey(date: Date = new Date()): string {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${pad2(weekNo)}`;
}

export function getPeriodKey(
  period: LeaderboardPeriod,
  selectedDate: string = getDateKey()
): string {
  switch (period) {
    case 'all':
      return 'all';
    case 'month': {
      // Derive month from selected date when valid, else current month
      const match = /^(\d{4}-\d{2})-\d{2}$/.exec(selectedDate);
      return match ? match[1] : getMonthKey();
    }
    case 'week': {
      const parsed = parseDateKey(selectedDate);
      return getWeekKey(parsed ?? new Date());
    }
    case 'day':
      return /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : getDateKey();
  }
}

export function parseDateKey(dateKey: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return d;
}

export function buildBucketKey(
  mode: GameMode,
  period: LeaderboardPeriod,
  periodKey: string
): string {
  return `${mode}_${period}_${periodKey}`;
}

export function buildEntryId(uid: string, bucketKey: string): string {
  return `${uid}_${bucketKey}`;
}

export function formatPeriodLabel(period: LeaderboardPeriod, periodKey: string): string {
  if (period === 'all') return 'All-Time Champions';
  if (period === 'month') {
    const m = /^(\d{4})-(\d{2})$/.exec(periodKey);
    if (!m) return periodKey;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }
  if (period === 'week') {
    return `Week ${periodKey.replace('-W', ' · W')}`;
  }
  const d = parseDateKey(periodKey);
  if (!d) return periodKey;
  const todayKey = getDateKey();
  if (periodKey === todayKey) {
    return `Today · ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = parseDateKey(dateKey) ?? new Date();
  base.setDate(base.getDate() + deltaDays);
  return getDateKey(base);
}
