import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useT } from '../lib/i18n';

type Theme = 'dark' | 'light';

export function ThemeToggle() {
  const t = useT();
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  );
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const toggle = () => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('rr-theme', next);
    setTheme(next);
  };
  const Icon = theme === 'dark' ? Sun : Moon;
  const label = t(next === 'light' ? 'theme.light' : 'theme.dark');
  const action = t(next === 'light' ? 'theme.switchLight' : 'theme.switchDark');
  return (
    <button
      type="button"
      onClick={toggle}
      title={action}
      aria-label={`${label} — ${action}`}
      className="side-link flex w-full items-center gap-2.5 rounded-lg bg-[var(--glass-2)] px-2.5 py-2 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg)]"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="side-hide capitalize">{label}</span>
    </button>
  );
}
