import { formatMoney } from '../lib/currency';
import { getLang, locale } from '../lib/i18n';

// Shared display formatting used throughout the release workspace.
const number = {
  en: new Intl.NumberFormat('en-US'),
  ro: new Intl.NumberFormat('ro-RO'),
};
const compact = {
  en: new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }),
  ro: new Intl.NumberFormat('ro-RO', { notation: 'compact', maximumFractionDigits: 1 }),
};

export const fmtNumber = (n: number) => number[getLang()].format(Math.round(n));
export const fmtCompact = (n: number) => compact[getLang()].format(n);
/** Budgets / planned money: $3,000 (no cents). Paid money: pass paid=true for $1,291.13 */
export const fmtMoney = (n: number, paid = false) =>
  formatMoney(n, { minimumFractionDigits: paid ? 2 : 0, maximumFractionDigits: paid ? 2 : 0 });
/** Rates: $1.50 / $2 */
export const fmtRate = (n: number) =>
  formatMoney(n, { maximumFractionDigits: 2 });
/** +73.7% ; null → — */
export const fmtPercent = (ratio: number | null, signed = true) =>
  ratio === null ? '—' : new Intl.NumberFormat(locale(getLang()), { style: 'percent', signDisplay: signed ? 'exceptZero' : 'auto', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ratio);
/** 12 Dec */
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(getLang() === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'short' });
/** 0:42 */
export const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
/** 0:42–0:57 */
export const fmtWindow = (start: number, end: number) => `${fmtTime(start)}–${fmtTime(end)}`;
/** T-14 / T / T+30 */
export const fmtOffset = (days: number) => (days === 0 ? 'T' : days < 0 ? `T${days}` : `T+${days}`);

/** Chart colors, from Lilac Glass theme tokens (work in both dark and light) */
export const chart = {
  primary: 'var(--acc)',
  secondary: 'var(--acc-2)',
  accent: 'var(--chart-accent)',
  muted: 'var(--fg-2)',
  grid: 'var(--chart-grid)',
  positive: 'var(--chart-positive)',
  negative: 'var(--chart-negative)',
} as const;
