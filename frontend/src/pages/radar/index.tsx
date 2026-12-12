import { useT, useLang, locale } from '../../lib/i18n';
import { Flame, TrendingDown, TrendingUp } from 'lucide-react';
import { useRadar, useRelease } from '../../api';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtNumber } from '../../components/format';
import { cx } from '../../components/cx';
import { SoundMap } from './SoundMap';

function Delta({ uses, delta }: { uses: number; delta: number }) {
  const [lang] = useLang();
  const fmtNumber = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));

  const t = useT();
  const pct = uses > 0 ? Math.round((delta / uses) * 100) : 0;
  const positive = delta >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 font-mono text-xs tabular-nums',
        positive
          ? 'text-emerald-400 [[data-theme=light]_&]:text-emerald-700'
          : 'text-rose-400 [[data-theme=light]_&]:text-rose-700',
      )}
      title={t("radar.delta", { count: fmtNumber(delta) })}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span aria-hidden>{positive ? '+' : '−'}{fmtNumber(Math.abs(delta))}</span>
      <span className="text-ink-muted">({positive ? '+' : '−'}{Math.abs(pct)}% {t("radar.in24h")})</span>
    </span>
  );
}

export function RadarPage() {
  const [lang] = useLang();
  const fmtNumber = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));

  const t = useT();
  const radar = useRadar();
  const release = useRelease();
  const sounds = [...(radar.data ?? [])].sort((a, b) => b.delta24h - a.delta24h);
  const highlights = sounds.slice(0, 5);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{t("radar.soundRadar")}</h1>
        <p className="text-sm text-ink-muted">{t("radar.soundsInTheLabelCatalogueAnd")}</p>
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
        <EmptyState title={t("radar.noSoundsTracked")} description={t("radar.theRadarFillsInFromThe")} />
      ) : (
        <>
          <SoundMap sounds={sounds} currentArtist={release.data?.artist?.name} />

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sounds.map((sound) => (
              <Card key={sound.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--fg)]">{sound.soundName}</div>
                    <div className="truncate text-xs text-ink-muted">{sound.artist}</div>
                  </div>
                  {sound.delta24h > 0 && (
                    <Flame className="h-4 w-4 shrink-0 text-amber-400 [[data-theme=light]_&]:text-amber-600" aria-label={t("radar.rising")} />
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-mono text-xl font-semibold tabular-nums text-[var(--fg)]">{fmtNumber(sound.uses)}</span>
                  <span className="text-xs text-ink-muted">{t("radar.uses")}</span>
                </div>
                <div className="mt-2">
                  <Delta uses={sound.uses} delta={sound.delta24h} />
                </div>
              </Card>
            ))}
          </div>

          <Card title={t("radar.recentHighlights")}>
            <ul className="divide-y divide-[var(--line-glass)]">
              {highlights.map((sound) => (
                <li key={sound.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--fg)]">{sound.soundName}</div>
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
