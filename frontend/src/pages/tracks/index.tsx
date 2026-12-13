import { Calendar, Check, Sparkles, Upload } from 'lucide-react';
import { useState } from 'react';
import { useHooks, useReleases } from '../../api';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';
import { TrackSelector } from '../../components/tracks/TrackSelector';
import { UploadTrackModal } from '../../components/tracks/UploadTrackModal';
import { useT } from '../../lib/i18n';
import { selectTrack, useActiveTrackId } from '../../lib/tracks';

export function TracksPage() {
  const t = useT();
  const releasesQuery = useReleases();
  const hooksQuery = useHooks();
  const activeId = useActiveTrackId();
  const [modalOpen, setModalOpen] = useState(false);

  const tracks = releasesQuery.data ?? [];
  const activeTrack = tracks.find((track) => track.id === activeId) ?? tracks[0];

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--fg)]">{t('tracks.heading')}</h1>
            <Badge tone="brand">
              {tracks.length === 1
                ? t('tracks.countOne', { count: tracks.length })
                : t('tracks.countMany', { count: tracks.length })}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--fg-2)]">
            {t('tracks.subtitle')}
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{t('tracks.upload')}</span>
        </Button>
      </header>

      <Card title={t('tracks.selectorPreview')} className="!overflow-visible relative z-10">
        <div className="max-w-[232px]">
          <TrackSelector />
        </div>
      </Card>

      {releasesQuery.isLoading ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass flex min-h-[140px] flex-col justify-between rounded-[18px] p-5">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="space-y-2.5 pt-3">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-9 w-full rounded-full" />
              </div>
            </div>
          ))}
        </section>
      ) : releasesQuery.isError ? (
        <ErrorState
          message={releasesQuery.error instanceof Error ? releasesQuery.error.message : t('tracks.loadError')}
          onRetry={() => void releasesQuery.refetch()}
        />
      ) : tracks.length === 0 ? (
        <EmptyState
          title={t('tracks.emptyTitle')}
          description={t('tracks.emptyDesc')}
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{t('tracks.upload')}</span>
            </Button>
          }
        />
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tracks.map((track) => {
            const isActive = track.id === activeTrack?.id;
            const activeHooksCount = isActive ? hooksQuery.data?.length : undefined;
            return (
              <Card
                key={track.id}
                title={track.title}
                actions={<Badge tone="success">{t('tracks.ready')}</Badge>}
                className={cx('min-h-[140px]', isActive && 'ring-1 ring-[var(--acc)]')}
              >
                <div className="flex flex-col gap-3">
                  <div className="text-xs font-medium text-[var(--fg-2)]">{track.artist.name}</div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--fg-2)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[var(--fg-3)]" aria-hidden="true" />
                      {track.releaseDate}
                    </span>
                    {activeHooksCount !== undefined && (
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--acc)]" aria-hidden="true" />
                        {activeHooksCount === 1
                          ? t('tracks.hooksCountOne', { count: activeHooksCount })
                          : t('tracks.hooksCount', { count: activeHooksCount })}
                      </span>
                    )}
                  </div>

                  <div className="pt-1">
                    <Button
                      variant={isActive ? 'secondary' : 'primary'}
                      onClick={() => selectTrack(track.id)}
                      className="w-full"
                      disabled={isActive}
                    >
                      {isActive ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--acc)]" aria-hidden="true" />
                          <span>{t('tracks.active')}</span>
                        </>
                      ) : (
                        <span>{t('tracks.select')}</span>
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      <UploadTrackModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
