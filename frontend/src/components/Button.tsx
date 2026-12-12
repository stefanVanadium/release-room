import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' };

const variants = {
  primary:
    'bg-[var(--acc)] text-[var(--onacc)] shadow-[0_10px_30px_-8px_color-mix(in_srgb,var(--acc)_70%,transparent),inset_0_1px_0_rgba(255,255,255,.4)] hover:brightness-105',
  secondary: 'bg-[var(--glass-2)] text-[var(--fg)] ring-1 ring-inset ring-[var(--line-glass)] hover:bg-[var(--glass)]',
  ghost: 'text-[var(--fg-2)] hover:bg-[var(--glass-2)] hover:text-[var(--fg)]',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
};

export function Button({ variant = 'primary', className, ...props }: Props) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex h-control items-center justify-center gap-2 rounded-full px-4 text-[13px] font-medium transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        className,
      )}
    />
  );
}
