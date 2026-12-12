import type { ReactNode } from 'react';
import { cx } from './cx';

const tones = {
  neutral: 'bg-[var(--glass-2)] text-[var(--fg-2)] ring-1 ring-inset ring-[var(--line-glass)]',
  brand: 'bg-brand-soft text-brand [[data-theme=light]_&]:text-violet-800',
  success: 'bg-emerald-500/15 text-emerald-400 [[data-theme=light]_&]:text-emerald-800',
  warning: 'bg-amber-500/15 text-amber-400 [[data-theme=light]_&]:text-amber-800',
  danger: 'bg-rose-500/15 text-rose-400 [[data-theme=light]_&]:text-rose-800',
  hot: 'bg-accent-soft text-[var(--acc)] [[data-theme=light]_&]:text-violet-800',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}
