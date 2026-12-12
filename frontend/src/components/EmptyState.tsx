import type { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  illustration,
  action,
}: {
  title: string;
  description?: string;
  illustration?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="glass flex flex-col items-center gap-2.5 rounded-[18px] border border-dashed border-[var(--edge)] px-6 py-10 text-center">
      {illustration}
      <div className="text-sm font-semibold text-[var(--fg)]">{title}</div>
      {description && <p className="max-w-sm text-sm text-[var(--fg-2)]">{description}</p>}
      {action}
    </div>
  );
}
