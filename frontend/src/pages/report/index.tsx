import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import {
  Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { StreamPoint } from '@rr/shared/types';
import { useBounty, useReport } from '../../api';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { Table } from '../../components/Table';

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
/** Round money ($2, $150) or non-round with cents ($1.50): never `$2.00`, never a squeezed `$1.5`. */
const usd0 = (n: number) => (Number.isInteger(n) ? usd(n).replace(/\.00$/, '') : usd(n));
const num = (n: number) => n.toLocaleString('en-US');
const compact = (n: number) => n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const axis = { fontSize: 11, fill: '#6b6760' } as const;

/** Daily average of the 28 points before bountyStart — the flat line the lift is measured against. */
function baselineAvg(streams: StreamPoint[], startsAt: string): number | null {
  const start = startsAt.slice(0, 10);
  const before = streams.filter((p) => p.date < start).slice(-28);
  if (before.length === 0) return null;
  return before.reduce((a, p) => a + p.streams, 0) / before.length;
}

export function ReportPage() {
  const { id = '' } = useParams();
  const report = useReport(id);
  const bounty = useBounty(id);

  const views = report.data?.views ?? [];
  const streams = report.data?.streams ?? [];
  const cpm = report.data?.cpm ?? null;
  const topClippers = report.data?.topClippers ?? [];
  const totalViews = views.reduce((a, p) => a + p.views, 0);
  const startsAt = bounty.data?.startsAt ?? '';
  const base = startsAt ? baselineAvg(streams, startsAt) : null;
  const lift = report.data?.lift ?? null;
  const startLabel = startsAt ? startsAt.slice(0, 10) : '';

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{bounty.data?.title ?? 'Campaign report'}</h1>
          <p className="text-sm text-ink-muted">
            {bounty.data
              ? `${day(bounty.data.startsAt)} → ${day(bounty.data.endsAt)} · ${bounty.data.status}`
              : 'Views, cost and streaming lift for this bounty.'}
          </p>
        </div>
        <Link
          to={`/bounties/${id}`}
          className="inline-flex h-control items-center gap-1 rounded px-2 text-sm font-medium text-brand hover:bg-brand-soft"
        >
          <ArrowLeft className="h-4 w-4" /> All clips
        </Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {report.isLoading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)
        ) : report.isError ? (
          <div className="col-span-full">
            <ErrorState message={report.error.message} onRetry={() => report.refetch()} />
          </div>
        ) : (
          <>
            <Kpi label="Views" value={compact(totalViews)} hint={`${views.length} days of clipper views`} />
            <Kpi
              label="Effective CPM"
              value={cpm === null ? '—' : usd(cpm)}
              hint="spent per 1,000 approved views"
            />
            <Kpi
              label="Streaming lift"
              value={lift === null ? '—' : `${lift >= 0 ? '+' : ''}${(lift * 100).toFixed(0)}%`}
              hint="daily streams vs 28-day baseline"
            />
            <Kpi
              label="Budget used"
              value={bounty.data ? `${usd0(Math.round(bounty.data.spent))} / ${usd0(bounty.data.budget)}` : '—'}
              hint={
                bounty.data
                  ? `${usd(bounty.data.spent)} of ${usd(bounty.data.budget)} paid to clippers`
                  : undefined
              }
            />
          </>
        )}
      </div>

      {report.data && views.length === 0 && streams.length === 0 ? (
        <EmptyState
          title="No data yet"
          description="The report fills in once clips are approved and the campaign starts collecting views."
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Clip views per day">
            {report.isLoading ? (
              <Skeleton className="h-64" />
            ) : views.length === 0 ? (
              <EmptyState title="No views yet" description="Approved clips appear here day by day." />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={views} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0a5fd8" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#0a5fd8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e6e1d8" />
                  <XAxis dataKey="date" tickFormatter={day} tick={axis} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tickFormatter={compact} tick={axis} tickLine={false} axisLine={false} width={52} />
                  <Tooltip
                    formatter={(value: number) => [num(value), 'views']}
                    labelFormatter={(value: string) => day(value)}
                  />
                  <Area type="monotone" dataKey="views" stroke="#0a5fd8" strokeWidth={2} fill="url(#viewsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card title="Streaming vs baseline">
            {report.isLoading ? (
              <Skeleton className="h-64" />
            ) : streams.length === 0 ? (
              <EmptyState title="No streaming data" description="Run the seed to get 28 days of baseline plus the days after launch." />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={streams} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="streamsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0a5fd8" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#0a5fd8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e6e1d8" />
                  <XAxis dataKey="date" tickFormatter={day} tick={axis} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tickFormatter={compact} tick={axis} tickLine={false} axisLine={false} width={52} />
                  <Tooltip
                    formatter={(value: number) => [num(value), 'streams']}
                    labelFormatter={(value: string) => day(value)}
                  />
                  {base !== null && (
                    <ReferenceLine
                      y={Math.round(base)}
                      stroke="#6b6760"
                      strokeDasharray="4 4"
                      label={{ value: 'baseline', position: 'insideTopLeft', fill: '#6b6760', fontSize: 11 }}
                    />
                  )}
                  {startLabel && startLabel >= (streams[0]?.date ?? '') && (
                    <ReferenceLine
                      x={startLabel}
                      stroke="#0a5fd8"
                      strokeDasharray="3 3"
                      strokeOpacity={0.7}
                      label={{ value: 'bounty start', position: 'insideTopRight', fill: '#0a5fd8', fontSize: 11 }}
                    />
                  )}
                  <Area type="monotone" dataKey="streams" stroke="#0a5fd8" strokeWidth={2} fill="url(#streamsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      <Card title="Top clippers">
        {report.isLoading ? (
          <Skeleton className="h-32" />
        ) : report.isError ? (
          <ErrorState message={report.error.message} onRetry={() => report.refetch()} />
        ) : topClippers.length === 0 ? (
          <EmptyState title="No approved clips" description="Approve clips on the bounty page and the ranking fills in." />
        ) : (
          <Table
            rows={topClippers}
            rowKey={(row) => row.clipper.id}
            columns={[
              { key: 'handle', header: 'Clipper', render: (row) => <span className="font-medium">@{row.clipper.handle}</span> },
              {
                key: 'platform',
                header: 'Platform',
                render: (row) => <Badge tone="brand">{row.clipper.platform}</Badge>,
              },
              { key: 'views', header: 'Views', align: 'right', render: (row) => num(row.views) },
              { key: 'payout', header: 'Paid', align: 'right', render: (row) => usd(row.payout) },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
