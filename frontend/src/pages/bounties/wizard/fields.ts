import type { Platform, PlatformRate } from '@rr/shared/types';

export const PLATFORMS: Platform[] = ['tiktok', 'instagram', 'youtube'];

export const PLATFORM_LABEL: Record<Platform, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  youtube: 'YouTube',
};

/** Default rates per 1k views, seeded from research/12 (≈ $1–3 / 1k). */
export const DEFAULT_RATES: PlatformRate[] = [
  { platform: 'tiktok', ratePer1k: 1.5, minViews: 1000, maxPayout: 150 },
  { platform: 'instagram', ratePer1k: 1.2, minViews: 1000, maxPayout: 120 },
  { platform: 'youtube', ratePer1k: 2, minViews: 500, maxPayout: 150 },
];

export const RULE_PRESETS = [
  'Only the original sound may be used',
  'Clips must stay live for at least 7 days',
  'No other logos or watermarks',
  'No hate speech, no explicit content',
  'Original edit, no re-upload of someone else’s clip',
  'Creator must be 18+',
];

export function money(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function number(n: number): string {
  return n.toLocaleString('en-US');
}

/** Budgets: whole dollars. Paid money: two decimals. */
export function budgetMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return '$' + Math.round(n).toLocaleString('en-US');
}

/** Contract (qa/polish.md): views in KPI/tables stay compact above 100k → "1.9M". */
export function compact(n: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Contract: short dates as "12 Dec". */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function mmss(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Cheapest possible approval per config: minViews threshold reached exactly. */
export function minPayout(rate: PlatformRate): number {
  return Math.min((rate.minViews / 1000) * rate.ratePer1k, rate.maxPayout);
}

export function validPlatformRow(r: PlatformRate): boolean {
  return (
    Number.isFinite(r.ratePer1k) && r.ratePer1k >= 0.5 && r.ratePer1k <= 10 &&
    Number.isFinite(r.minViews) && r.minViews > 0 &&
    Number.isFinite(r.maxPayout) && r.maxPayout >= 1 &&
    minPayout(r) > 0
  );
}
