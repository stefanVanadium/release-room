import type { ReactNode } from 'react';
import { cx } from './cx';

const tones = {
  neutral: 'bg-[var(--glass-2)] text-[var(--fg-2)] ring-1 ring-inset ring-[var(--line-glass)]',
  brand: 'bg-brand-soft text-brand',
  success: 'bg-emerald-500/15 text-emerald-400',
  warning: 'bg-amber-500/15 text-amber-400',
  danger: 'bg-rose-500/15 text-rose-400',
  hot: 'bg-accent-soft text-[var(--acc)]',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}
