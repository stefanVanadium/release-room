import { useEffect, useRef, useState } from 'react';
import { useT, useLang, locale } from '../../lib/i18n';
import { Flame, TrendingDown, TrendingUp } from 'lucide-react';
import { useRadar, useRelease } from '../../api';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtNumber } from '../../components/format';
import { cx } from '../../components/cx';
import { SoundMap } from './SoundMap';
import { WhereItsHotCard } from './WhereItsHotCard';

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
  const [filter, setFilter] = useState<'all' | 'mine' | 'track'>('all');
  const [showAll, setShowAll] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const highlightTimer = useRef<number | null>(null);
  const scrollTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current);
      if (scrollTimer.current !== null) window.clearTimeout(scrollTimer.current);
    };
  }, []);

  const currentArtist = release.data?.artist?.name;
  const mineLabel = currentArtist ?? 'Mara Vane';
  const sortedSounds = [...(radar.data ?? [])].sort(
    (a, b) => b.delta24h - a.delta24h || b.uses - a.uses,
  );
  const isMine = (artist: string) =>
    artist.trim().toLowerCase() === mineLabel.trim().toLowerCase();
  const trackTitle = release.data?.title;
  const isTrack = (name: string) => Boolean(trackTitle && name.toLowerCase().includes(trackTitle.toLowerCase()));
  const filteredSounds =
    filter === 'mine' ? sortedSounds.filter((s) => isMine(s.artist)) : filter === 'track' ? sortedSounds.filter((s) => isTrack(s.soundName)) : sortedSounds;
  const visibleSounds = showAll ? filteredSounds : filteredSounds.slice(0, 6);
  const highlights = sortedSounds.slice(0, 5);

  const handleSelectSound = (id: string) => {
    const inFiltered = filteredSounds.some((s) => s.id === id);
    const activeList = inFiltered ? filteredSounds : sortedSounds;
    const index = activeList.findIndex((s) => s.id === id);

    if (!inFiltered) {
      setFilter('all');
    }
    if (index >= 6) {
      setShowAll(true);
    }

    if (highlightTimer.current !== null) {
      window.clearTimeout(highlightTimer.current);
    }
    setHighlightedId(id);
    highlightTimer.current = window.setTimeout(() => {
      setHighlightedId(null);
      highlightTimer.current = null;
    }, 1500);

    if (scrollTimer.current !== null) {
      window.clearTimeout(scrollTimer.current);
    }
    scrollTimer.current = window.setTimeout(() => {
      scrollTimer.current = null;
      document.getElementById(`sound-card-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 50);
  };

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
      ) : sortedSounds.length === 0 ? (
        <EmptyState title={t("radar.noSoundsTracked")} description={t("radar.theRadarFillsInFromThe")} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-full bg-[var(--glass-2)] p-1 ring-1 ring-inset ring-[var(--line-glass)]"
              role="group"
              aria-label={t('radar.filterSounds')}
            >
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setShowAll(false);
                }}
                aria-pressed={filter === 'all'}
                className={cx(
                  'rounded-full px-3 py-1 text-xs font-medium transition',
                  filter === 'all'
                    ? 'bg-[var(--acc)] text-[var(--onacc)]'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg)]',
                )}
              >
                {t('radar.filterAll')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter('mine');
                  setShowAll(false);
                }}
                aria-pressed={filter === 'mine'}
                className={cx(
                  'rounded-full px-3 py-1 text-xs font-medium transition',
                  filter === 'mine'
                    ? 'bg-[var(--acc)] text-[var(--onacc)]'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg)]',
                )}
              >
                {mineLabel}
              </button>
{trackTitle && (
              <button
                type="button"
                onClick={() => {
                  setFilter('track');
                  setShowAll(false);
                }}
                aria-pressed={filter === 'track'}
                className={cx(
                  'max-w-48 truncate rounded-full px-3 py-1 text-xs font-medium transition',
                  filter === 'track'
                    ? 'bg-[var(--acc)] text-[var(--onacc)]'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg)]',
                )}
              >
                {trackTitle}
              </button>
)}
            </div>
          </div>

          {filteredSounds.length > 0 && <SoundMap sounds={filteredSounds} currentArtist={currentArtist} onSelectSound={handleSelectSound} />}

          <WhereItsHotCard />


          {filteredSounds.length === 0 ? (
            <EmptyState title={t("radar.noSoundsTracked")} description={t("radar.theRadarFillsInFromThe")} />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleSounds.map((sound) => (
                  <div
                    key={sound.id}
                    id={`sound-card-${sound.id}`}
                    className={cx(
                      'rounded-[18px] transition-shadow',
                      highlightedId === sound.id && 'ring-1 ring-[var(--acc)]',
                    )}
                  >
                    <Card>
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
                  </div>
                ))}
              </div>

              {filteredSounds.length > 6 && (
                <div className="flex justify-center">
                  <Button type="button" variant="secondary" onClick={() => setShowAll((v) => !v)}>
                    {showAll ? t('radar.showLess') : t('radar.showAllCount', { count: filteredSounds.length })}
                  </Button>
                </div>
              )}
            </>
          )}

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
