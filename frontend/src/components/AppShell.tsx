import { BarChart3, BookOpen, CalendarClock, Disc3, LayoutDashboard, Megaphone, Menu, Pin, PinOff, Radar, Settings, Sparkles } from 'lucide-react';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useT } from '../lib/i18n';
import { useCurrency } from '../lib/currency';
import { formatShortcut } from '../lib/platform';
import { useBounties, useRelease } from '../api';
import { ASK_COPILOT_EVENT, askCopilot } from './copilot';
import { ThemeToggle } from './ThemeToggle';
import { Skeleton } from './Skeleton';
import { TrackSelector } from './tracks/TrackSelector';
import { cx } from './cx';

export function CopilotSlot({ children }: { children?: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onAsk = () => setOpen(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener(ASK_COPILOT_EVENT, onAsk);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(ASK_COPILOT_EVENT, onAsk);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <aside className={cx('cop-slot glass', open && 'open')} aria-label="Copilot">
      {children ?? (
        <>
          <header
            onClick={() => setOpen((v) => !v)}
            className="flex cursor-pointer items-center gap-2.5 px-[18px] pb-3 pt-4 text-[13px] font-semibold"
          >
            <span
              className="h-[22px] w-[22px] shrink-0 rounded-full"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #fff, var(--acc) 40%, var(--acc-2) 75%)',
                boxShadow: '0 0 18px -2px var(--acc)',
              }}
            />
            <span>Copilot</span>
            <span className="ml-auto text-xs font-normal text-[var(--fg-3)]">{formatShortcut('J')}</span>
          </header>
          <div className="flex flex-1 items-center justify-center px-5 text-center text-xs text-[var(--fg-3)]">
            {t('copilot.connecting')}
          </div>
        </>
      )}
    </aside>
  );
}

const SIDE_PINNED_KEY = 'rr-side-pinned';

function readSidePinned(): boolean {
  try {
    return localStorage.getItem(SIDE_PINNED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AppShell({ copilot }: { copilot?: ReactNode }) {
  const t = useT();
  useCurrency();
  const { data: release } = useRelease();
  const { data: bounties } = useBounties();
  const reportTarget = bounties?.find((b) => b.status === 'active') ?? bounties?.[0];

  const [pinned, setPinned] = useState<boolean>(readSidePinned);
  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const leaveTimerRef = useRef<number | null>(null);

  const isExpanded = pinned || hovered || focusedWithin || mobileOpen;

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDE_PINNED_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleMouseEnter = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
    }
    leaveTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      leaveTimerRef.current = null;
    }, 120);
  };

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const groups = [
    {
      label: null,
      items: [{ to: '/', label: t('nav.overview'), icon: LayoutDashboard, end: true }],
    },
    {
      label: t('nav.release'),
      items: [
        { to: '/tracks', label: t('nav.tracks'), icon: Disc3, end: false },
        { to: '/hooks', label: t('nav.hooks'), icon: Sparkles, end: false },
        { to: '/bounties', label: t('nav.bounties'), icon: Megaphone, end: true },
        { to: reportTarget ? `/bounties/${reportTarget.id}/report` : '/bounties', label: t('nav.report'), icon: BarChart3, end: false },
      ],
    },
    {
      label: t('nav.plan'),
      items: [
        { to: '/timeline', label: t('nav.timeline'), icon: CalendarClock, end: false },
        { to: '/radar', label: t('nav.radar'), icon: Radar, end: false },
        { to: '/how-to', label: t('nav.howto'), icon: BookOpen, end: false },
      ],
    },
  ];

  return (
    <div className={cx('app-shell', pinned && 'is-pinned')}>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        className={cx('app-side glass', isExpanded && 'is-expanded', mobileOpen && 'is-mobile-open')}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={() => setFocusedWithin(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocusedWithin(false);
          }
        }}
      >
        <div className="flex items-center gap-2.5 px-1 pb-4 pt-1.5">
          <div
            className="h-[38px] w-[38px] shrink-0 rounded-lg"
            style={{
              background: 'radial-gradient(circle at 30% 30%, #f0a8d8, #8b5cf6 55%, #2a1650)',
              boxShadow: '0 8px 20px -6px rgba(139,92,246,.6)',
            }}
          />
          <div className="side-hide min-w-0 flex-1">
            <b className="block truncate text-[13px] font-semibold text-[var(--fg)]">{release?.title ?? 'Neon Hearts'}</b>
            <span className="block truncate text-xs text-[var(--fg-2)]">{release?.artist.name ?? 'Mara Vane'}</span>
          </div>
          <button
            type="button"
            onClick={togglePin}
            aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar'}
            aria-pressed={pinned}
            title={pinned ? 'Unpin sidebar' : 'Pin sidebar'}
            className="side-hide hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--fg-2)] transition-colors hover:bg-[var(--glass-2)] hover:text-[var(--fg)] md:inline-flex"
          >
            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="side-hide mb-2 px-1">
          <TrackSelector />
        </div>

        <nav className="flex flex-col gap-0.5">
          {groups.map((group, gi) => (
            <div key={group.label ?? gi} className="flex flex-col gap-0.5">
              {group.label && (
                <div className="side-hide px-2.5 pb-1 pt-3.5 text-[11px] font-semibold text-[var(--fg-3)]">
                  {group.label}
                </div>
              )}
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={label}
                  to={to}
                  end={end}
                  title={label}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cx(
                      'side-link flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13px] font-medium transition-colors',
                      isActive
                        ? 'text-[var(--fg)]'
                        : 'text-[var(--fg)]/85 hover:bg-[var(--glass-2)] hover:text-[var(--fg)]',
                    )
                  }
                  style={({ isActive }) =>
                    isActive
                      ? {
                          background: 'color-mix(in srgb, var(--acc) 16%, transparent)',
                          boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--acc) 22%, transparent)',
                        }
                      : undefined
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cx(
                          'h-[15px] w-[15px] shrink-0',
                          isActive ? 'text-[var(--acc)]' : 'text-[var(--fg-2)]',
                        )}
                      />
                      <span className="side-hide truncate">{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1 pt-2">
          <NavLink
            to="/settings"
            title={t('nav.settings')}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cx(
                'side-link flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13px] font-medium transition-colors',
                isActive
                  ? 'text-[var(--fg)]'
                  : 'text-[var(--fg)]/85 hover:bg-[var(--glass-2)] hover:text-[var(--fg)]',
              )
            }
            style={({ isActive }) =>
              isActive
                ? {
                    background: 'color-mix(in srgb, var(--acc) 16%, transparent)',
                    boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--acc) 22%, transparent)',
                  }
                : undefined
            }
          >
            {({ isActive }) => (
              <>
                <Settings
                  className={cx(
                    'h-[15px] w-[15px] shrink-0',
                    isActive ? 'text-[var(--acc)]' : 'text-[var(--fg-2)]',
                  )}
                />
                <span className="side-hide truncate">{t('nav.settings')}</span>
              </>
            )}
          </NavLink>
          <ThemeToggle />
        </div>
      </aside>

      <main className="app-main">
        <div className="mb-4 flex items-center justify-between md:justify-end">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] text-[var(--fg)] transition-colors hover:border-[var(--acc)] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => askCopilot()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 py-1.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--acc)] hover:text-[var(--fg)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--acc)]" />
            <span>{t('copilot.ask')}</span>
          </button>
        </div>
        <Suspense fallback={<Skeleton />}><Outlet /></Suspense>
      </main>

      <CopilotSlot>{copilot}</CopilotSlot>
    </div>
  );
}
