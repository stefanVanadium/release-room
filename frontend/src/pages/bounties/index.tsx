import { Link } from 'react-router';
import { useBounties } from '../../api';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';
import type { Bounty } from '@rr/shared/types';
import { fmtDate, fmtMoney } from '../../components/format';
import { PLATFORM_LABEL } from './wizard/fields';

export { BountyNewPage } from './wizard';
export { BountyDetailPage } from './detail';

const STATUS_TONE = { draft: 'neutral', active: 'success', ended: 'warning' } as const;

const columns: Column<Bounty>[] = [
  {
    key: 'title',
    header: 'Bounty',
    render: (b) => (
      <Link to={`/bounties/${b.id}`} className="font-medium text-brand hover:underline">
        {b.title}
      </Link>
    ),
  },
  { key: 'status', header: 'Status', render: (b) => <Badge tone={STATUS_TONE[b.status]}>{b.status[0].toUpperCase() + b.status.slice(1)}</Badge> },
  { key: 'platforms', header: 'Platforms', render: (b) => b.platforms.map((p) => PLATFORM_LABEL[p.platform]).join(', ') },
  {
    key: 'budget',
    header: 'Budget',
    align: 'right',
    render: (b) => `${fmtMoney(b.spent, true)} / ${fmtMoney(b.budget)}`,
  },
  { key: 'ends', header: 'Ends', align: 'right', render: (b) => fmtDate(b.endsAt) },
];

export function BountiesPage() {
  const bounties = useBounties();
  const list = (bounties.data ?? []).slice().sort((a, b) => a.endsAt.localeCompare(b.endsAt));

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Bounties</h1>
        <Link
          to="/bounties/new"
          className="inline-flex h-control items-center justify-center gap-2 rounded-full bg-[var(--acc)] px-4 text-sm font-medium text-[var(--onacc)] transition hover:brightness-105"
        >
          New bounty
        </Link>
      </div>
      <Card className="min-w-0">
        {bounties.isLoading ? (
          <Skeleton className="h-40" />
        ) : bounties.isError ? (
          <ErrorState message={bounties.error.message} onRetry={() => bounties.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="No bounties yet" description="No active campaigns yet — start one to reward clips." />
        ) : (
          <Table columns={columns} rows={list} rowKey={(b) => b.id} />
        )}
      </Card>
    </div>
  );
}
