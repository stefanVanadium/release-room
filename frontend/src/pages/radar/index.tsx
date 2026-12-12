import { Flame, TrendingDown, TrendingUp } from 'lucide-react';
import { useRadar } from '../../api';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';

const num = (n: number) => n.toLocaleString('en-US');

function Delta({ uses, delta }: { uses: number; delta: number }) {
  const pct = uses > 0 ? Math.round((delta / uses) * 100) : 0;
  const positive = delta >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={cx('inline-flex items-center gap-1 font-mono text-xs tabular-nums', positive ? 'text-green-700' : 'text-red-700')}
      title={`${num(delta)} uses in the last 24h`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span aria-hidden>{positive ? '+' : '−'}{num(Math.abs(delta))}</span>
      <span className="text-ink-muted">({positive ? '+' : '−'}{Math.abs(pct)}% in 24h)</span>
    </span>
  );
}

export function RadarPage() {
  const radar = useRadar();
  const sounds = [...(radar.data ?? [])].sort((a, b) => b.delta24h - a.delta24h);
  const highlights = sounds.slice(0, 5);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold">Sound radar</h1>
        <p className="text-sm text-ink-muted">Sounds in the label catalogue and how fast they are being picked up.</p>
      </header>

      {radar.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : radar.isError ? (
        <ErrorState message={radar.error.message} onRetry={() => radar.refetch()} />
      ) : sounds.length === 0 ? (
        <EmptyState title="No sounds tracked" description="The radar fills in from the daily snapshot of sound usage." />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sounds.map((sound) => (
              <div key={sound.id} className="rounded border border-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{sound.soundName}</div>
                    <div className="truncate text-xs text-ink-muted">{sound.artist}</div>
                  </div>
                  {sound.delta24h > 0 && <Flame className="h-4 w-4 shrink-0 text-amber-600" aria-label="rising" />}
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-semibold tabular-nums">{num(sound.uses)}</span>
                  <span className="text-xs text-ink-muted">uses</span>
                </div>
                <div className="mt-2">
                  <Delta uses={sound.uses} delta={sound.delta24h} />
                </div>
              </div>
            ))}
          </div>

          <Card title="Recent highlights">
            <ul className="divide-y divide-line">
              {highlights.map((sound) => (
                <li key={sound.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{sound.soundName}</div>
                    <div className="truncate text-xs text-ink-muted">{sound.artist}</div>
                  </div>
                  <Delta uses={sound.uses} delta={sound.delta24h} />
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
