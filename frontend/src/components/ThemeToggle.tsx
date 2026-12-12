import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

type Theme = 'dark' | 'light';

export function ThemeToggle() {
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
  return (
    <button
      type="button"
      onClick={toggle}
      title={`Switch to ${next}`}
      aria-label={`Switch to ${next} theme`}
      className="side-link flex w-full items-center gap-2.5 rounded-lg bg-[var(--glass-2)] px-2.5 py-2 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg)]"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="side-hide capitalize">{next} mode</span>
    </button>
  );
}
