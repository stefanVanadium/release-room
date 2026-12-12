import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' };

const variants = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border border-line bg-white text-ink hover:bg-canvas',
  ghost: 'text-ink hover:bg-black/5',
  danger: 'bg-[#B4452F] text-[#fff] hover:bg-[#9a3a27]',
};

export function Button({ variant = 'primary', className, ...props }: Props) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex h-control items-center justify-center gap-2 rounded px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        className,
      )}
    />
  );
}
