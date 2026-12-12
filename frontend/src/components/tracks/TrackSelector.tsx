import { ChevronDown, Disc3, Plus } from 'lucide-react';
import { useState } from 'react';
import { selectTrack, useActiveTrack, useTracks } from '../../lib/tracks';
import { UploadTrackModal } from './UploadTrackModal';

export function TrackSelector() {
  const tracks = useTracks();
  const activeTrack = useActiveTrack();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] p-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--acc)]/15 text-[var(--acc)]">
            <Disc3 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[var(--fg)]">{activeTrack.title}</div>
            <div className="truncate text-[11px] text-[var(--fg-2)]">
              {activeTrack.artist} · {activeTrack.status === 'analyzing' ? 'Analyzing...' : `${activeTrack.hooksCount} hooks`}
            </div>
          </div>
        </div>

        <div className="relative">
          <select
            aria-label="Select active track"
            value={activeTrack.id}
            onChange={(event) => selectTrack(event.target.value)}
            className="w-full appearance-none rounded-lg border border-[var(--line-glass)] bg-[var(--glass)] py-1.5 pl-2.5 pr-7 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--acc)] focus:border-[var(--acc)] focus:outline-none"
          >
            {tracks.map((track) => (
              <option key={track.id} value={track.id}>
                {track.title} ({track.status === 'analyzing' ? 'Analyzing...' : track.artist})
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-2)]" />
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line-glass)] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--acc)] hover:bg-[var(--glass)] hover:text-[var(--fg)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--acc)]" />
          <span>Upload track</span>
        </button>
      </div>

      <UploadTrackModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
