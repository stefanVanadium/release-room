import { BarChart3, BookOpen, CalendarClock, LayoutDashboard, Megaphone, Radar, Sparkles } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useBounties } from '../api';
import { ThemeToggle } from './ThemeToggle';
import { cx } from './cx';

export function AppShell() {
  const { data: bounties } = useBounties();
  const reportTarget = bounties?.find((b) => b.status === 'active') ?? bounties?.[0];
  const items = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/hooks', label: 'Hook Studio', icon: Sparkles },
    { to: '/bounties', label: 'Bounties', icon: Megaphone, end: true },
    { to: reportTarget ? `/bounties/${reportTarget.id}/report` : '/bounties', label: 'Report', icon: BarChart3 },
    { to: '/timeline', label: 'Timeline', icon: CalendarClock },
    { to: '/radar', label: 'Radar', icon: Radar },
    { to: '/how-to', label: 'How it works', icon: BookOpen },
  ];
  return (
    <div className="flex min-h-screen">
      <aside className="glass sticky top-0 flex h-screen w-14 shrink-0 flex-col rounded-none border-y-0 border-l-0 lg:w-56">
        <div className="flex h-row items-center justify-center gap-2 border-b border-line/60 px-2 font-semibold lg:justify-start lg:px-4">
          <span className="h-3 w-3 shrink-0 rounded-sm bg-brand" /> <span className="hidden lg:inline">Release Room</span>
        </div>
        <nav className="flex flex-col gap-1 p-2">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={label}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                cx(
                  'flex h-control items-center justify-center gap-2 rounded px-2 text-sm font-medium transition lg:justify-start lg:px-3',
                  isActive ? 'bg-brand-soft text-brand' : 'text-ink-muted hover:bg-black/5 hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" /> <span className="hidden lg:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto p-2">
          <ThemeToggle />
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-6">
        <Outlet />
      </main>
    </div>
  );
}
