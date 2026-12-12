import { Link } from 'react-router';
import { useBounties, useHooks, useRelease } from '../../api';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { fmtWindow } from '../hooks/HookCard';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function daysUntil(iso: string) {
  const ms = new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

export function OverviewPage() {
  const release = useRelease();
  const hooks = useHooks();
  const bounties = useBounties();
  const loading = release.isLoading || hooks.isLoading || bounties.isLoading;
  const error = release.error ?? hooks.error ?? bounties.error;
  const retry = () => {
    if (release.isError) void release.refetch();
    if (hooks.isError) void hooks.refetch();
    if (bounties.isError) void bounties.refetch();
  };

  const chosen = hooks.data?.find((h) => h.chosen) ?? null;
  const active = bounties.data?.find((b) => b.status === 'active') ?? null;

  if (loading || error) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Release Room</h1>
            <p className="text-sm text-ink-muted">Release dashboard.</p>
          </div>
          <Link to="/hooks" className="inline-flex h-control items-center rounded border border-line bg-white px-4 text-sm font-medium hover:bg-canvas">
            View hooks
          </Link>
        </div>
        {error ? (
          <ErrorState message={error.message} onRetry={retry} />
        ) : (
          <>
            <Skeleton className="h-28" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  if (!release.data) {
    return <EmptyState title="No release" description="Seed has not run — run `./dev reset`, then `./dev start`." />;
  }

  const t = daysUntil(release.data.releaseDate);
  const spent = active ? Math.round((100 * active.spent) / active.budget) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Release Room</h1>
          <p className="text-sm text-ink-muted">Release dashboard.</p>
        </div>
        <Link to="/hooks" className="inline-flex h-control items-center rounded border border-line bg-white px-4 text-sm font-medium hover:bg-canvas">
          View hooks
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <img src={release.data.coverUrl} alt={release.data.title} className="h-20 w-20 rounded object-cover" />
          <div className="min-w-0">
            <div className="text-lg font-semibold">{release.data.title}</div>
            <div className="text-sm text-ink-muted">{release.data.artist.name} · {fmtDate(release.data.releaseDate)}</div>
          </div>
          <div className="ml-auto text-right">
            <div className="font-mono text-2xl font-semibold tabular-nums">{t === 0 ? 'today' : t > 0 ? `T-${t}` : `T+${-t}`}</div>
            <div className="text-xs text-ink-muted">{t === 0 ? 'release day' : t > 0 ? 'days until release' : 'days since release'}</div>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Chosen hook"
          value={chosen ? `${chosen.score}/100` : '—'}
          hint={chosen ? `${chosen.label} · ${fmtWindow(chosen)}` : 'Pick a hook in Hook Studio'}
        />
        <Kpi
          label="Active bounty"
          value={active ? active.title : '—'}
          hint={active ? `${usd(active.spent)} of ${usd(active.budget)} · ${active.platforms.length} platforms` : 'No active campaign'}
        />
        <Kpi
          label="Budget spent"
          value={active ? `${spent}%` : '—'}
          hint={active ? `ends ${fmtDate(active.endsAt)}` : undefined}
        />
      </div>

      {active && (
        <div className="flex justify-end">
          <Link to={`/bounties/${active.id}/report`} className="inline-flex h-control items-center rounded border border-line bg-white px-4 text-sm font-medium hover:bg-canvas">
            Campaign report
          </Link>
        </div>
      )}

      {!active && (
        <EmptyState
          title="No active campaign"
          description="Launch a bounty on the chosen hook to start clipping."
          action={
            <Link to="/bounties/new" className="inline-flex h-control items-center rounded bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover">
              Launch bounty
            </Link>
          }
        />
      )}
    </div>
  );
}
