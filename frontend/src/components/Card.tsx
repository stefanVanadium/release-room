import type { ReactNode } from 'react';
import { cx } from './cx';

export function Card({
  title,
  actions,
  media,
  children,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  media?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('glass overflow-hidden rounded-[18px]', className)}>
      {media && <div className="overflow-hidden border-b border-[var(--line-glass)]">{media}</div>}
      {(title || actions) && (
        <header className="flex min-h-row items-center justify-between gap-3 border-b border-[var(--line-glass)] px-5">
          <h2 className="text-sm font-semibold text-[var(--fg)]">{title}</h2>
          {actions}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
