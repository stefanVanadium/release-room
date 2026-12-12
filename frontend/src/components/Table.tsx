import type { ReactNode } from 'react';
import { cx } from './cx';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export function Table<T>({ columns, rows, rowKey }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  return (
    <div className="w-full max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--line-glass)] text-xs text-[var(--fg-3)]">
            {columns.map((c) => (
              <th key={c.key} className={cx('h-control whitespace-nowrap px-2.5 font-medium', c.align === 'right' ? 'text-right' : 'text-left')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="h-row border-b border-[var(--line-glass)] last:border-0 transition-colors hover:bg-[var(--row-hover)]">
              {columns.map((c) => (
                <td key={c.key} className={cx('px-2.5 tabular-nums text-[var(--fg)]', c.align === 'right' && 'text-right', c.className)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
