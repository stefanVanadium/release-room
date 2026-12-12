import { Link } from 'react-router';
import { useBounties } from '../../api';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';
import type { Bounty } from '@rr/shared/types';
import { money, number } from './wizard/fields';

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
  { key: 'status', header: 'Status', render: (b) => <Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge> },
  { key: 'platforms', header: 'Platforms', render: (b) => b.platforms.map((p) => p.platform).join(', ') },
  {
    key: 'budget',
    header: 'Budget',
    align: 'right',
    render: (b) => `${money(b.spent)} / ${money(b.budget)}`,
  },
  { key: 'ends', header: 'Ends', align: 'right', render: (b) => b.endsAt.slice(0, 10) },
];

export function BountiesPage() {
  const bounties = useBounties();
  const list = (bounties.data ?? []).slice().sort((a, b) => a.endsAt.localeCompare(b.endsAt));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Bounties</h1>
        <Link
          to="/bounties/new"
          className="inline-flex h-control items-center justify-center gap-2 rounded bg-brand px-4 text-sm font-medium text-white transition hover:bg-brand-hover"
        >
          New bounty
        </Link>
      </div>
      <Card>
        {bounties.isLoading ? (
          <Skeleton className="h-40" />
        ) : bounties.isError ? (
          <ErrorState message={bounties.error.message} onRetry={() => bounties.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="No bounties yet" description={`${number(0)} active campaigns — start one to reward clips.`} />
        ) : (
          <Table columns={columns} rows={list} rowKey={(b) => b.id} />
        )}
      </Card>
    </div>
  );
}
