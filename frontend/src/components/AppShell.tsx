import { BarChart3, BookOpen, CalendarClock, LayoutDashboard, Megaphone, Radar, Sparkles } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useBounties } from '../api';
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
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-white">
        <div className="flex h-row items-center gap-2 border-b border-line px-4 font-semibold">
          <span className="h-3 w-3 rounded-sm bg-brand" /> Release Room
        </div>
        <nav className="flex flex-col gap-1 p-2">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={label}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex h-control items-center gap-2 rounded px-3 text-sm font-medium transition',
                  isActive ? 'bg-brand-soft text-brand' : 'text-ink-muted hover:bg-black/5 hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}
