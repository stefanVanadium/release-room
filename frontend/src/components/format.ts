// Shared display formatting (contract from qa/polish.md). Use these in pages; do not call toLocaleString directly.
const nf = new Intl.NumberFormat('en-US');
const compactNf = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** 1,895,164 */
export const fmtNumber = (n: number) => nf.format(Math.round(n));
/** 1.9M — for KPIs and axes */
export const fmtCompact = (n: number) => compactNf.format(n);
/** Budgets / planned money: $3,000 (no cents). Paid money: pass paid=true for $1,291.13 */
export const fmtMoney = (n: number, paid = false) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: paid ? 2 : 0, maximumFractionDigits: paid ? 2 : 0 }).format(n);
/** Rates: $1.50 / $2 */
export const fmtRate = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n);
/** +73.7% ; null → — */
export const fmtPercent = (ratio: number | null, signed = true) =>
  ratio === null ? '—' : `${signed && ratio > 0 ? '+' : ''}${(ratio * 100).toFixed(1)}%`;
/** 12 Dec */
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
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
  accent: '#f0a8d8',
  muted: 'var(--fg-2)',
  grid: 'var(--line-glass)',
  positive: '#34d399',
  negative: '#fb7185',
} as const;
