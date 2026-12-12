import { Sparkles, Trophy } from 'lucide-react';
import { useClipperCommunity } from '../../api';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';
import { fmtMoney, fmtNumber } from '../../components/format';
import { useT } from '../../lib/i18n';

export function LeaderboardCard({
  token,
  bountyId,
  currentHandle,
  onSubmitFirstClip,
}: {
  token: string;
  bountyId: string;
  currentHandle?: string;
  onSubmitFirstClip?: () => void;
}) {
  const t = useT();
  const community = useClipperCommunity(token, bountyId);

  const clipOfWeek = community.data?.clipOfWeek ?? null;
  const leaderboard = (community.data?.leaderboard ?? []).slice(0, 5);

  return (
    <Card title={t('clipper.communityTitle')}>
      {community.isLoading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="space-y-2.5 border-t border-[var(--line-glass)] pt-4">
            <Skeleton className="h-4 w-36" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </div>
      ) : community.isError ? (
        <ErrorState message={community.error.message} onRetry={() => community.refetch()} />
      ) : !clipOfWeek && leaderboard.length === 0 ? (
        <EmptyState
          className="py-6"
          title={t('clipper.leaderboardEmptyTitle')}
          description={t('clipper.leaderboardEmptyDesc')}
          action={
            onSubmitFirstClip ? (
              <Button type="button" variant="secondary" onClick={onSubmitFirstClip}>
                {t('clipper.leaderboardEmptyAction')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {clipOfWeek && (
            <div className="rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--acc)]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('clipper.clipOfWeek')}</span>
                </div>
                <Badge tone="neutral">{clipOfWeek.platform}</Badge>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium text-[var(--fg)]">
                  {clipOfWeek.handle}
                </span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--fg-2)]">
                  {t('clipper.views', { count: fmtNumber(clipOfWeek.views) })}
                </span>
              </div>
              <p className="mt-1.5 truncate text-xs text-[var(--fg-2)]">
                {clipOfWeek.url.replace(/^https?:\/\/(www\.)?/, '')}
              </p>
            </div>
          )}

          {leaderboard.length > 0 && (
            <div className={cx(clipOfWeek && 'border-t border-[var(--line-glass)] pt-4')}>
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-[var(--fg-3)]">
                <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('clipper.leaderboardTitle')}</span>
              </div>

              <ol className="divide-y divide-[var(--line-glass)]">
                {leaderboard.map((entry, idx) => {
                  const rank = idx + 1;
                  const isCurrent = Boolean(currentHandle) && entry.handle === currentHandle;
                  return (
                    <li
                      key={entry.handle}
                      className={cx(
                        'flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0',
                        isCurrent && '-mx-2 rounded-lg bg-[var(--glass-2)] px-2',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cx(
                            'w-5 shrink-0 font-mono text-xs tabular-nums',
                            rank === 1 ? 'font-semibold text-[var(--acc)]' : 'text-[var(--fg-3)]',
                          )}
                        >
                          #{rank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cx(
                                'truncate text-sm text-[var(--fg)]',
                                isCurrent && 'font-semibold',
                              )}
                            >
                              {entry.handle}
                            </span>
                            {isCurrent && (
                              <Badge tone="hot">{t('clipper.youBadge')}</Badge>
                            )}
                          </div>
                          <div className="font-mono text-xs tabular-nums text-[var(--fg-2)]">
                            {t('clipper.views', { count: fmtNumber(entry.views) })}
                          </div>
                        </div>
                      </div>

                      <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-[var(--fg)]">
                        {fmtMoney(entry.payout, true)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
