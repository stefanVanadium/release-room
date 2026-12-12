import type { ReactNode } from 'react';
import { cx } from './cx';

export function EmptyState({
  title,
  description,
  illustration,
  action,
  className,
}: {
  title: string;
  description?: string;
  illustration?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'glass flex flex-col items-center gap-2.5 rounded-[18px] border border-dashed border-[var(--edge)] px-6 py-10 text-center',
        className,
      )}
    >
      {illustration}
      <div className="text-sm font-semibold text-[var(--fg)]">{title}</div>
      {description && <p className="max-w-sm text-sm text-[var(--fg-2)]">{description}</p>}
      {action}
    </div>
  );
}
