import { cx } from './cx';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded bg-black/10', className ?? 'h-6 w-full')} />;
}
