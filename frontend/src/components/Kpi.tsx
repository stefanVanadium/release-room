import type { ReactNode } from 'react';

export function Kpi({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="glass rounded-[18px] p-5 transition-colors hover:bg-[var(--glass-2)]">
      <div className="text-xs text-[var(--fg-2)]">{label}</div>
      <div className="mt-1.5 font-sans text-2xl font-semibold tracking-tight tabular-nums text-[var(--fg)]">{value}</div>
      {hint && <div className="mt-1 text-xs text-[var(--fg-3)]">{hint}</div>}
    </div>
  );
}
