import type { ReactNode } from 'react';
import { cx } from './cx';

const tones = {
  neutral: 'bg-black/5 text-ink-muted',
  brand: 'bg-brand-soft text-brand',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}
