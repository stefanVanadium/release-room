import { ChevronDown, Disc3, Plus } from 'lucide-react';
import { useState } from 'react';
import { useReleases } from '../../api';
import { useT } from '../../lib/i18n';
import { selectTrack, useActiveTrackId } from '../../lib/tracks';
import { UploadTrackModal } from './UploadTrackModal';

export function TrackSelector() {
  const t = useT();
  const releasesQuery = useReleases();
  const activeId = useActiveTrackId();
  const [modalOpen, setModalOpen] = useState(false);

  const releases = releasesQuery.data ?? [];
  const activeRelease = releases.find((r) => r.id === activeId) ?? releases[0];

  const countLabel =
    releases.length === 1
      ? t('tracks.countOne', { count: 1 })
      : t('tracks.countMany', { count: releases.length });

  return (
    <>
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--acc)]/15 text-[var(--acc)]">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[var(--fg)]">
              {activeRelease
                ? activeRelease.title
                : releasesQuery.isLoading
                  ? '…'
                  : t('tracks.emptyTitle')}
            </div>
            <div className="truncate text-[11px] text-[var(--fg-2)]">
              {releasesQuery.isError
                ? t('tracks.loadError')
                : activeRelease
                  ? `${activeRelease.artist.name} · ${activeRelease.releaseDate}`
                  : releasesQuery.isLoading
                    ? t('tracks.analyzing')
                    : countLabel}
            </div>
          </div>
        </div>

        <div className="relative">
          <select
            aria-label={t('tracks.selectActive')}
            value={activeRelease?.id ?? ''}
            disabled={releasesQuery.isLoading || releases.length === 0}
            onChange={(event) => selectTrack(event.target.value)}
            className="w-full appearance-none rounded-lg border border-[var(--line-glass)] bg-[var(--glass)] py-1.5 pl-2.5 pr-7 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--acc)] focus:border-[var(--acc)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {releases.length === 0 ? (
              <option value="">
                {releasesQuery.isError ? t('tracks.loadError') : t('tracks.emptyTitle')}
              </option>
            ) : (
              releases.map((release) => (
                <option key={release.id} value={release.id}>
                  {release.title} ({release.artist.name})
                </option>
              ))
            )}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-2)]"
            aria-hidden="true"
          />
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line-glass)] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--acc)] hover:bg-[var(--glass)] hover:text-[var(--fg)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--acc)]" aria-hidden="true" />
          <span>{t('tracks.upload')}</span>
        </button>
      </div>

      <UploadTrackModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
