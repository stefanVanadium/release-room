import { useT } from '../../lib/i18n';
import { Link } from 'react-router';
import { useBounties } from '../../api';
import { Badge } from '../../components/Badge';
import { ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';

import { fmtDate, fmtMoney } from '../../components/format';
import { SponsorBadge, sponsorSplit, type BountyWithSponsor } from './sponsor';
import { PLATFORM_LABEL } from './wizard/fields';

export { BountyNewPage } from './wizard';
export { BountyDetailPage } from './detail';

const STATUS_TONE = { draft: 'neutral', active: 'success', ended: 'warning' } as const;


export function BountiesPage() {
  const t = useT();
  const columns: Column<BountyWithSponsor>[] = [
    {
      key: 'title',
      header: t('bounties.heading'),
      render: (b) => (
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/bounties/${b.id}`} className="font-medium text-brand hover:underline">
            {b.title}
          </Link>
          {b.sponsor && <SponsorBadge sponsor={b.sponsor} />}
        </div>
      ),
    },
    { key: 'status', header: t('bounties.status'), render: (b) => <Badge tone={STATUS_TONE[b.status]}>{t(`bounties.${b.status}`)}</Badge> },
    { key: 'platforms', header: t('bounties.platforms'), render: (b) => b.platforms.map((p) => PLATFORM_LABEL[p.platform]).join(', ') },
    {
      key: 'budget',
      header: t('bounties.budget'),
      align: 'right',
      render: (b) => {
        const split = b.sponsor ? sponsorSplit(b.budget, b.sponsor) : null;
        return (
          <div className="tabular-nums">
            <div>{fmtMoney(b.spent, true)} / {fmtMoney(b.budget)}</div>
            {split && (
              <div className="text-xs text-ink-muted">
                {t('sponsor.budgetSplit', {
                  artist: fmtMoney(split.artistBudget),
                  brand: fmtMoney(split.brandBudget),
                })}
              </div>
            )}
          </div>
        );
      },
    },
    { key: 'ends', header: t('bounties.ends'), align: 'right', render: (b) => fmtDate(b.endsAt) },
  ];

  const bounties = useBounties();
  const list = ((bounties.data ?? []) as BountyWithSponsor[]).slice().sort((a, b) => a.endsAt.localeCompare(b.endsAt));

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('bounties.heading')}</h1>
        <ButtonLink to="/bounties/new">{t('bounties.new')}</ButtonLink>
      </div>
      <Card className="min-w-0">
        {bounties.isLoading ? (
          <Skeleton className="h-40" />
        ) : bounties.isError ? (
          <ErrorState message={bounties.error.message} onRetry={() => bounties.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title={t('bounties.empty')} description={t('bounties.emptyDescription')} />
        ) : (
          <Table columns={columns} rows={list} rowKey={(b) => b.id} />
        )}
      </Card>
    </div>
  );
}
