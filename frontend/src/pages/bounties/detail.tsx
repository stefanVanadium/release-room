import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertTriangle, Check, RotateCcw, X } from 'lucide-react';
import type { SubmissionStatus, SubmissionWithClipper } from '@rr/shared/types';
import { useBounty, useReviewSubmission } from '../../api';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';
import { budgetMoney, compact, money, number, shortDate } from './wizard/fields';

type Filter = 'all' | SubmissionStatus | 'flagged';

const STATUS_TONE: Record<SubmissionStatus, 'warning' | 'success' | 'danger'> = {
  submitted: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function BountyDetailPage() {
  const { id = '' } = useParams();
  const bounty = useBounty(id);
  const review = useReviewSubmission();
  const [filter, setFilter] = useState<Filter>('all');
  const [undo, setUndo] = useState<{ submission: SubmissionWithClipper; previous: SubmissionStatus } | null>(null);

  const rows: SubmissionWithClipper[] = useMemo(() => bounty.data?.submissions ?? [], [bounty.data]);
  const filtered = rows.filter((s) =>
    filter === 'all' ? true : filter === 'flagged' ? s.flagged : s.status === filter,
  );

  if (bounty.isLoading) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (bounty.isError) return <ErrorState message={bounty.error.message} onRetry={() => bounty.refetch()} />;
  const b = bounty.data!;

  const approved = rows.filter((s) => s.status === 'approved');
  const totalViews = rows.reduce((n, s) => n + s.views, 0);
  const pending = rows.filter((s) => s.status === 'submitted').length;
  const flagged = rows.filter((s) => s.flagged).length;

  const setStatus = (s: SubmissionWithClipper, status: SubmissionStatus) => {
    setUndo({ submission: s, previous: s.status });
    review.mutate({ id: s.id, status: status === 'submitted' ? 'rejected' : status });
  };

  const columns: Column<SubmissionWithClipper>[] = [
    {
      key: 'clipper',
      header: 'Clipper',
      render: (s) => (
        <div className="min-w-0">
          <div className="font-medium">@{s.clipper.handle}</div>
          <div className="text-xs text-ink-muted">{number(s.clipper.followers)} followers</div>
        </div>
      ),
    },
    { key: 'platform', header: 'Platform', render: (s) => <Badge>{s.platform}</Badge> },
    {
      key: 'url',
      header: 'Clip',
      render: (s) => (
        <a href={s.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
          open
        </a>
      ),
    },
    { key: 'views', header: 'Views', align: 'right', render: (s) => number(s.views) },
    {
      key: 'bot',
      header: 'Bot score',
      align: 'right',
      render: (s) =>
        s.flagged ? (
          <span className="inline-flex items-center gap-1 font-medium text-red-700">
            <AlertTriangle className="h-4 w-4" aria-hidden /> {s.botScore} flagged
          </span>
        ) : (
          <span className="text-ink-muted">{s.botScore}</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <Badge tone={STATUS_TONE[s.status]}>{s.status[0].toUpperCase() + s.status.slice(1)}</Badge>,
    },
    {
      key: 'payout',
      header: 'Payout',
      align: 'right',
      render: (s) => {
        // approved below minViews pays 0 — say "not qualified" instead of looking like we paid nothing
        if (s.payout === 0) return <span title="under the platform min views" className="text-ink-muted">below min views</span>;
        if (s.payout !== null) return money(s.payout);
        return <span className="text-ink-muted">≈ {money(s.estimatedPayout)}</span>;
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          {s.status !== 'approved' && (
            <Button
              variant="secondary"
              className="h-8 px-2"
              disabled={review.isPending}
              onClick={() => setStatus(s, 'approved')}
              aria-label={`Approve @${s.clipper.handle}`}
            >
              <Check className="h-4 w-4" /> Approve
            </Button>
          )}
          {s.status !== 'rejected' && (
            <Button
              variant="ghost"
              className="h-8 px-2 text-red-700"
              disabled={review.isPending}
              onClick={() => setStatus(s, 'rejected')}
              aria-label={`Reject @${s.clipper.handle}`}
            >
              <X className="h-4 w-4" /> Reject
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-wide text-ink-muted">{b.status} · ends {shortDate(b.endsAt)}</div>
          <h1 className="text-xl font-semibold">{b.title}</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/bounties"><Button variant="secondary">All bounties</Button></Link>
          <Link to={`/bounties/${b.id}/report`}><Button variant="secondary">Report</Button></Link>
        </div>
      </div>
      <p className="max-w-3xl text-sm text-ink-muted">{b.brief}</p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Budget spent" value={budgetMoney(b.spent)} hint={`of ${budgetMoney(b.budget)}`} />
        <Kpi label="Approved" value={number(approved.length)} hint={`${pending} waiting`} />
        <Kpi label="Views (all clips)" value={compact(totalViews)} />
        <Kpi label="Flagged" value={number(flagged)} hint={flagged ? 'review before approving' : 'none'} />
      </div>

      {review.isError && <ErrorState message={review.error.message} onRetry={() => review.reset()} />}

      {undo && !review.isPending && (
        <div className="flex items-center justify-between gap-3 rounded border border-line bg-white px-3 py-2 text-sm shadow-sm">
          <span>
            @{undo.submission.clipper.handle} set to <b>{undo.submission.status}</b>.
          </span>
          <Button
            variant="ghost"
            className="h-8"
            onClick={() => {
              review.mutate({ id: undo.submission.id, status: undo.previous === 'submitted' ? 'rejected' : undo.previous });
              setUndo(null);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Undo
          </Button>
        </div>
      )}

      <Card
        title="Clips"
        actions={
          <div className="flex flex-wrap gap-1">
            {(['all', 'submitted', 'approved', 'rejected', 'flagged'] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`h-8 rounded px-2 text-xs ${filter === f ? 'bg-brand-soft font-medium text-brand' : 'text-ink-muted hover:bg-black/5'}`}
              >
                {f}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title="No clips here" description={rows.length === 0 ? 'Share the clipper link so creators can submit.' : 'Nothing matches this filter.'} />
        ) : (
          <Table columns={columns} rows={filtered} rowKey={(s) => s.id} />
        )}
      </Card>
    </div>
  );
}
