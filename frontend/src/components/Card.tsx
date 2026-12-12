import type { ReactNode } from 'react';
import { cx } from './cx';

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded border border-line bg-white shadow-sm', className)}>
      {(title || actions) && (
        <header className="flex min-h-row items-center justify-between gap-3 border-b border-line px-4">
          <h2 className="text-sm font-semibold">{title}</h2>
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}
