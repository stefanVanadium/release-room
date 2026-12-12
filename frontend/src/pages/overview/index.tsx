import { Link } from 'react-router';
import type { Bounty } from '@rr/shared/types';
import { useBounties, useHooks, useRelease, useReport } from '../../api';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { fmtCompact, fmtDate, fmtMoney, fmtOffset, fmtPercent, fmtRate, fmtWindow } from '../../components/format';

function daysSince(iso: string) {
  const ms = new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

function ActiveCampaignBlock({ bounty }: { bounty: Bounty }) {
  const report = useReport(bounty.id);
  const viewsTotal = report.data ? report.data.views.reduce((sum, p) => sum + p.views, 0) : null;
  const pct = bounty.budget > 0 ? Math.min(100, Math.round((100 * bounty.spent) / bounty.budget)) : 0;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Approved views"
          value={viewsTotal !== null ? fmtCompact(viewsTotal) : '—'}
          hint={report.data ? `CPM ${report.data.cpm !== null ? fmtMoney(report.data.cpm, true) : '—'}` : 'Loading report…'}
        />
        <Kpi
          label="Streaming lift"
          value={report.data ? fmtPercent(report.data.lift) : '—'}
          hint="daily streams vs 28-day baseline"
        />
        <Kpi
          label="Budget spent"
          value={fmtMoney(bounty.spent, true)}
          hint={`of ${fmtMoney(bounty.budget)} · ${pct}% used`}
        />
        <Kpi
          label="Ends"
          value={fmtDate(bounty.endsAt)}
          hint={`${bounty.platforms.length} platforms active`}
        />
      </div>

      <Card
        title="Active campaign"
        actions={
          <div className="flex items-center gap-2">
            <Link
              to={`/bounties/${bounty.id}/report`}
              className="inline-flex h-control items-center rounded border border-line bg-white px-4 text-sm font-medium text-ink transition hover:bg-canvas"
            >
              Campaign report
            </Link>
            <Link
              to={`/bounties/${bounty.id}`}
              className="inline-flex h-control items-center rounded bg-brand px-4 text-sm font-medium text-on-brand transition hover:bg-brand-hover"
            >
              Review clips
            </Link>
          </div>
        }
      >
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold">{bounty.title}</span>
              <Badge tone="success">Active</Badge>
            </div>
            <p className="text-sm text-ink-muted">{bounty.brief}</p>
            <div className="flex flex-wrap gap-2">
              {bounty.platforms.map((p) => (
                <Badge key={p.platform} tone="neutral">
                  {p.platform} · {fmtRate(p.ratePer1k)}/1k (cap {fmtMoney(p.maxPayout)})
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded border border-line bg-canvas/50 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">Budget progress</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {fmtMoney(bounty.spent, true)} / {fmtMoney(bounty.budget)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-black/10">
              <div className="h-full rounded bg-brand transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Started {fmtDate(bounty.startsAt)}</span>
              <span>Ends {fmtDate(bounty.endsAt)}</span>
            </div>
          </div>
        </div>
      </Card>
    </>
  );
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

  const header = (
    <div className="sky-vivid flex items-center justify-between gap-3 rounded-lg px-5 py-4">
      <div>
        <h1 className="text-xl font-semibold text-on-sky">Release Room</h1>
        <p className="text-sm text-on-sky/80">Release overview and active clipping campaign.</p>
      </div>
      <Link
        to="/hooks"
        className="inline-flex h-control items-center rounded border border-line bg-white px-4 text-sm font-medium text-ink transition hover:bg-canvas"
      >
        Hook Studio
      </Link>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        {header}
        <Skeleton className="h-28" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-44" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        {header}
        <ErrorState message={error.message} onRetry={retry} />
      </div>
    );
  }

  if (!release.data) {
    return <EmptyState title="No release" description="Seed has not run — run `./dev reset`, then `./dev start`." />;
  }

  const offset = daysSince(release.data.releaseDate);

  return (
    <div className="space-y-4">
      {header}

      <section className="sky-vivid relative overflow-hidden rounded border border-white/40 px-6 py-8 text-on-sky shadow-sm">
        <div className="flex flex-wrap items-end gap-5">
          <img src={release.data.coverUrl} alt={release.data.title} className="h-28 w-28 rounded object-cover shadow-lg ring-1 ring-white/50" />
          <div className="min-w-0 space-y-2">
            <div className="text-xs font-medium uppercase tracking-wide opacity-80">Release</div>
            <div className="text-3xl font-semibold leading-tight">{release.data.title}</div>
            <div className="text-sm opacity-90">
              {release.data.artist.name} · Released {fmtDate(release.data.releaseDate)}
            </div>
            {chosen && (
              <div className="glass inline-flex items-center gap-2 rounded px-3 py-1 text-xs font-medium text-ink">
                Hook {chosen.score}/100 · {chosen.label} {fmtWindow(chosen.startSec, chosen.endSec)}
              </div>
            )}
          </div>
          <div className="glass ml-auto rounded px-4 py-3 text-right text-ink">
            <div className="font-mono text-3xl font-semibold tabular-nums">{fmtOffset(offset)}</div>
            <div className="text-xs text-ink-muted">
              {offset === 0 ? 'release day' : offset > 0 ? 'days since release' : 'days until release'}
            </div>
          </div>
        </div>
      </section>

      {active ? (
        <ActiveCampaignBlock bounty={active} />
      ) : (
        <EmptyState
          title="No active campaign"
          description={
            chosen
              ? `Launch a bounty on ${chosen.label} (${fmtWindow(chosen.startSec, chosen.endSec)}) to start clipping.`
              : 'Pick a hook in Hook Studio and launch a bounty to start clipping.'
          }
          action={
            <Link
              to="/bounties/new"
              className="inline-flex h-control items-center rounded bg-brand px-4 text-sm font-medium text-on-brand transition hover:bg-brand-hover"
            >
              Launch bounty
            </Link>
          }
        />
      )}
    </div>
  );
}
