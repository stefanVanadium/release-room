import type { ReactNode } from 'react';
import { cx } from './cx';

const tones = {
  neutral: 'bg-black/5 text-ink-muted',
  brand: 'bg-brand-soft text-brand',
  success: 'bg-[#2F7D5B]/12 text-[#2F7D5B]',
  warning: 'bg-[#B7791F]/14 text-[#8a5a12]',
  danger: 'bg-[#B4452F]/12 text-[#B4452F]',
  hot: 'bg-accent-soft text-accent',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}
