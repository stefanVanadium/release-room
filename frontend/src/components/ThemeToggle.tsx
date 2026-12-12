import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

type Theme = 'sunset' | 'dusk';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || 'sunset');
  const next: Theme = theme === 'sunset' ? 'dusk' : 'sunset';
  const toggle = () => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('rr-theme', next);
    setTheme(next);
  };
  const Icon = theme === 'sunset' ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggle}
      title={`Switch to ${next}`}
      aria-label={`Switch to ${next} theme`}
      className="flex h-control w-full items-center justify-center gap-2 rounded px-2 text-sm font-medium text-ink-muted transition hover:bg-black/5 hover:text-ink lg:justify-start lg:px-3"
    >
      <Icon className="h-4 w-4 shrink-0" /> <span className="hidden capitalize lg:inline">{next}</span>
    </button>
  );
}
