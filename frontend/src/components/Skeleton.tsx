import { cx } from './cx';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-[var(--glass-2)]', className ?? 'h-6 w-full')} />;
}
