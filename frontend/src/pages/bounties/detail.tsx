import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { AlertTriangle, ArrowLeft, Check, ExternalLink, RotateCcw, X } from 'lucide-react';
import type { SubmissionStatus, SubmissionWithClipper } from '@rr/shared/types';
import { useBounty, useReviewSubmission } from '../../api';
import { Badge } from '../../components/Badge';
import { Button, ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';
import { fmtCompact, fmtDate, fmtMoney, fmtNumber } from '../../components/format';
import { PLATFORM_LABEL } from './wizard/fields';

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
          <div className="flex items-center gap-1.5 font-medium">
            <span className="truncate">@{s.clipper.handle}</span>
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open clip by @${s.clipper.handle}`}
              title="Open clip"
              className="shrink-0 text-[var(--acc)] hover:opacity-80"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
          <div className="text-xs text-ink-muted">{fmtCompact(s.clipper.followers)} followers</div>
        </div>
      ),
    },
    { key: 'platform', header: 'Platform', render: (s) => <Badge>{PLATFORM_LABEL[s.platform]}</Badge> },
    { key: 'views', header: 'Views', align: 'right', render: (s) => fmtCompact(s.views) },
    {
      key: 'bot',
      header: 'Bot',
      align: 'right',
      render: (s) =>
        s.flagged ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-rose-300 [[data-theme='light']_&]:text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {s.botScore}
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
      className: 'whitespace-nowrap',
      render: (s) => {
        // approved below minViews pays 0 — say "not qualified" instead of looking like we paid nothing
        if (s.payout === 0) return <span title="under the platform min views" className="whitespace-nowrap text-ink-muted">&lt; min</span>;
        if (s.payout !== null) return fmtMoney(s.payout, true);
        return <span className="whitespace-nowrap text-ink-muted">≈ {fmtMoney(s.estimatedPayout, true)}</span>;
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      className: 'whitespace-nowrap',
      render: (s) => s.status === 'approved' ? (
        <Check className="ml-auto h-4 w-4 text-emerald-400 [[data-theme='light']_&]:text-emerald-600" aria-label="Approved" />
      ) : (
        <div className="flex flex-nowrap justify-end gap-1">
          <Button
            variant="secondary"
            className="h-8 px-2"
            disabled={review.isPending}
            onClick={() => setStatus(s, 'approved')}
            aria-label={`Approve @${s.clipper.handle}`}
          >
            <Check className="h-4 w-4" /> Approve
          </Button>
          {s.status !== 'rejected' && (
            <Button
              variant="ghost"
              className="h-8 px-2 text-rose-300 [[data-theme='light']_&]:text-rose-700"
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

  const renderColumn = (key: string, submission: SubmissionWithClipper) =>
    columns.find((column) => column.key === key)!.render(submission);

  return (
    <div className="min-w-0 space-y-6">
      <ButtonLink to="/bounties" variant="secondary">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Bounties
      </ButtonLink>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-ink-muted">{b.status} · ends {fmtDate(b.endsAt)}</div>
          <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">{b.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/bounties/${b.id}/report`} variant="secondary">Report</ButtonLink>
        </div>
      </div>
      <p className="max-w-3xl text-sm text-ink-muted">{b.brief}</p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Budget spent" value={fmtMoney(b.spent, true)} hint={`of ${fmtMoney(b.budget)}`} />
        <Kpi label="Approved" value={fmtNumber(approved.length)} hint={`${pending} waiting`} />
        <Kpi label="Views (all clips)" value={fmtCompact(totalViews)} />
        <Kpi label="Flagged" value={fmtNumber(flagged)} hint={flagged ? 'review before approving' : 'none'} />
      </div>

      {review.isError && <ErrorState message={review.error.message} onRetry={() => review.reset()} />}

      {undo && !review.isPending && (
        <div className="flex items-center justify-between gap-3 surface rounded-xl border border-line px-4 py-3 text-sm">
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
        className="min-w-0 [&>header]:flex-wrap [&>header]:py-2"
        actions={
          <div role="group" aria-label="Filter clips" className="flex flex-wrap gap-1">
            {(['all', 'submitted', 'approved', 'rejected', 'flagged'] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`h-8 rounded-full px-3 text-xs ${filter === f ? 'bg-brand-soft font-medium text-brand' : 'text-ink-muted hover:bg-[var(--glass-2)]'}`}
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
          <>
            <div className="hidden min-w-0 overflow-x-auto lg:block"><Table columns={columns} rows={filtered} rowKey={(s) => s.id} /></div>
            <div className="space-y-3 lg:hidden">
              {filtered.map((s) => (
                <div key={s.id} className="min-w-0 space-y-3 rounded-xl border border-line bg-[var(--glass-2)] p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    {renderColumn('clipper', s)} {renderColumn('platform', s)}
                  </div>
                  <dl className="grid grid-cols-2 gap-2">
                    {columns.filter((column) => ['views', 'bot', 'status', 'payout'].includes(column.key)).map((column) => (
                      <div key={column.key} className="min-w-0">
                        <dt className="text-xs text-ink-muted">{column.header}</dt>
                        <dd>{column.render(s)}</dd>
                      </div>
                    ))}
                  </dl>
                  {renderColumn('actions', s)}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
