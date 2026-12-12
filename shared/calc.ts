import type { PlatformRate, StreamPoint } from './types';

/** Payout for one clip: 0 below minViews, otherwise views/1000*rate capped at maxPayout. */
export function payout(views: number, cfg: Pick<PlatformRate, 'ratePer1k' | 'minViews' | 'maxPayout'>): number {
  if (views < cfg.minViews) return 0;
  return Math.min((views / 1000) * cfg.ratePer1k, cfg.maxPayout);
}

/**
 * Lift = (avg daily streams after) / (avg daily streams over the 28-day baseline) - 1.
 * Returns null when baseline is empty/zero or there are no points after.
 */
export function lift(baseline28: number[], after: number[]): number | null {
  if (baseline28.length === 0 || after.length === 0) return null;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const base = avg(baseline28);
  if (base === 0) return null;
  return avg(after) / base - 1;
}

/** Split a daily stream series at bountyStart (YYYY-MM-DD): last 28 days before vs. from start on. */
export function liftFromStreams(streams: StreamPoint[], startsAt: string, endsAt?: string): number | null {
  const start = startsAt.slice(0, 10);
  const end = endsAt?.slice(0, 10);
  const sorted = [...streams].sort((a, b) => a.date.localeCompare(b.date));
  const before = sorted.filter((p) => p.date < start).slice(-28).map((p) => p.streams);
  const after = sorted.filter((p) => p.date >= start && (!end || p.date <= end)).map((p) => p.streams);
  return lift(before, after);
}

/** Effective CPM = 1000 * spent / approvedViews; null at zero views. */
export function effectiveCpm(spent: number, approvedViews: number): number | null {
  if (approvedViews <= 0) return null;
  return (1000 * spent) / approvedViews;
}
