import { Link } from 'react-router';
import { useBounties, useHooks, useRelease } from '../../api';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' });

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
            <p className="text-sm text-ink-muted">Lansarea din dashboard.</p>
          </div>
          <Link to="/hooks">
            <Button variant="secondary">Vezi hook-urile</Button>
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
    return <EmptyState title="Nicio lansare" description="Seed-ul nu a rulat — rulează `./dev reset`, apoi `./dev start`." />;
  }

  const t = daysUntil(release.data.releaseDate);
  const spent = active ? Math.round((100 * active.spent) / active.budget) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Release Room</h1>
          <p className="text-sm text-ink-muted">Lansarea din dashboard.</p>
        </div>
        <Link to="/hooks">
          <Button variant="secondary">Vezi hook-urile</Button>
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
            <div className="font-mono text-2xl font-semibold tabular-nums">{t === 0 ? 'azi' : t > 0 ? `T-${t}` : `T+${-t}`}</div>
            <div className="text-xs text-ink-muted">zile până la lansare</div>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Hook ales"
          value={chosen ? `${chosen.score}/100` : '—'}
          hint={chosen ? `${chosen.label} · ${chosen.startSec}s–${chosen.endSec}s` : 'Alege un hook în Hook Studio'}
        />
        <Kpi
          label="Bounty activ"
          value={active ? active.title : '—'}
          hint={active ? `$${active.spent.toLocaleString('en-US')} din $${active.budget.toLocaleString('en-US')} · ${active.platforms.length} platforme` : 'Nicio campanie activă'}
        />
        <Kpi
          label="Buget consumat"
          value={active ? `${spent}%` : '—'}
          hint={active ? `se încheie ${fmtDate(active.endsAt)}` : undefined}
        />
        <Kpi
          label="Raport"
          value={active ? 'vezi' : '—'}
          hint={
            active ? (
              <Link to={`/bounties/${active.id}/report`} className="text-brand hover:underline">
                Lift streaming și top clipperi
              </Link>
            ) : undefined
          }
        />
      </div>

      {!active && (
        <EmptyState
          title="Nicio campanie activă"
          description="Lansează un bounty pe hook-ul ales ca să începi clipping-ul."
          action={
            <Link to="/bounties/new">
              <Button>Lansează bounty</Button>
            </Link>
          }
        />
      )}
    </div>
  );
}
