import { Moon, Sun } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useT } from '../lib/i18n';
import { Outlet } from 'react-router';
import { Skeleton } from './Skeleton';

/** Mobile layout for /c/:token and /drop: no sidebar, single column, Lilac glass, touch targets >= 40px. */
export function ClipperLayout() {
  const t = useT();
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  );
  const next = theme === 'dark' ? 'light' : 'dark';
  const toggleTheme = () => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('rr-theme', next);
    setTheme(next);
  };
  const Icon = theme === 'dark' ? Sun : Moon;

  return (
    <div className="relative z-[1] mx-auto min-h-screen max-w-md px-3 pb-10 pt-3">
      <header className="glass flex items-center justify-between gap-3 rounded-[18px] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="h-7 w-7 shrink-0 rounded-lg"
            style={{
              background: 'radial-gradient(circle at 30% 30%, #f0a8d8, #8b5cf6 55%, #2a1650)',
              boxShadow: '0 6px 16px -4px rgba(139,92,246,.6)',
            }}
          />
          <span className="text-sm font-semibold tracking-tight text-[var(--fg)]">Release Room</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t(next === 'light' ? 'theme.switchLight' : 'theme.switchDark')}
          title={t(next === 'light' ? 'theme.switchLight' : 'theme.switchDark')}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--glass-2)] text-[var(--fg-2)] ring-1 ring-inset ring-[var(--line-glass)] transition-colors hover:text-[var(--fg)]"
        >
          <Icon className="h-4 w-4" />
        </button>
      </header>
      <main className="mt-3">
        <Suspense fallback={<Skeleton />}><Outlet /></Suspense>
      </main>
    </div>
  );
}
