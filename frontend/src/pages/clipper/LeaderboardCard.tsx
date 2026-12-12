import { useMemo } from 'react';
import { Sparkles, Trophy } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { cx } from '../../components/cx';
import { fmtMoney, fmtNumber } from '../../components/format';
import { useT } from '../../lib/i18n';
import { getMockClipOfTheWeek, getMockLeaderboard } from './engagementMock';

export function LeaderboardCard({ currentHandle }: { currentHandle?: string }) {
  const t = useT();
  const clipOfWeek = useMemo(() => getMockClipOfTheWeek(), []);
  const leaderboard = useMemo(() => getMockLeaderboard(currentHandle), [currentHandle]);

  return (
    <Card title={t('clipper.communityTitle')}>
      <div className="space-y-4">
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
          <p className="mt-1.5 text-xs text-[var(--fg-2)]">{clipOfWeek.note}</p>
        </div>

        <div className="border-t border-[var(--line-glass)] pt-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-[var(--fg-3)]">
            <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('clipper.leaderboardTitle')}</span>
          </div>

          <ol className="divide-y divide-[var(--line-glass)]">
            {leaderboard.map((entry) => (
              <li
                key={entry.handle}
                className={cx(
                  'flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0',
                  entry.isCurrent && '-mx-2 rounded-lg bg-[var(--glass-2)] px-2',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cx(
                      'w-5 shrink-0 font-mono text-xs tabular-nums',
                      entry.rank === 1 ? 'font-semibold text-[var(--acc)]' : 'text-[var(--fg-3)]',
                    )}
                  >
                    #{entry.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cx(
                          'truncate text-sm',
                          entry.isCurrent ? 'font-semibold text-[var(--fg)]' : 'text-[var(--fg)]',
                        )}
                      >
                        {entry.handle}
                      </span>
                      {entry.isCurrent && (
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
            ))}
          </ol>
        </div>
      </div>
    </Card>
  );
}
