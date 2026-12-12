import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, Square, Upload, X } from 'lucide-react';
import { useParams } from 'react-router';
import { useClipperHome, useHooks, useRelease } from '../../api';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MAX_MB = 200;

function SoundPreview({ src, start, end }: { src: string; start: number; end: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!playing) {
      el.pause();
      return;
    }
    if (el.currentTime < start || el.currentTime >= end) el.currentTime = start;
    el.play().catch(() => {
      setFailed(true);
      setPlaying(false);
    });
  }, [playing, start, end]);

  if (failed) return <p className="text-xs text-ink-muted">Sound preview unavailable in this browser.</p>;

  return (
    <div className="flex items-center gap-3">
      <Button
        variant="secondary"
        className="h-11 w-11 px-0"
        aria-label={playing ? 'Stop sound' : 'Play sound'}
        onClick={() => setPlaying((p) => !p)}
      >
        {playing ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <span className="font-mono text-sm tabular-nums">
        {mmss(start)}–{mmss(end)}
      </span>
      <audio
        ref={ref}
        src={src}
        preload="none"
        onTimeUpdate={(e) => {
          if (e.currentTarget.currentTime >= end) setPlaying(false);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function Consent({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-brand"
      />
      <span className="text-sm text-ink">{children}</span>
    </label>
  );
}

export function DropPage() {
  const { token = '' } = useParams();
  const home = useClipperHome(token);
  const release = useRelease();
  const hooks = useHooks();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ownRights, setOwnRights] = useState(false);
  const [allowRepost, setAllowRepost] = useState(false);
  const [handle, setHandle] = useState('');
  const [sent, setSent] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const bounty = home.data?.bounties[0];
  const hook = hooks.data?.find((h) => h.chosen) ?? hooks.data?.[0];

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(selected: File | null) {
    setFileError(null);
    if (!selected) return;
    if (!selected.type.startsWith('video/')) {
      setFileError('Pick a video file (mp4, mov, webm).');
      return;
    }
    if (selected.size > MAX_MB * 1024 * 1024) {
      setFileError(`That file is over ${MAX_MB} MB. Trim it and try again.`);
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(selected));
    setFile(selected);
  }

  function clear() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setFile(null);
    setFileError(null);
  }

  if (home.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (home.isError) {
    return <ErrorState message={home.error.message} onRetry={() => home.refetch()} />;
  }

  if (sent) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <CheckCircle2 className="h-8 w-8 text-green-700" />
          <h1 className="text-lg font-semibold">Clip received</h1>
          <p className="max-w-sm text-sm text-ink-muted">
            Thanks{handle.trim() ? `, @${handle.trim().replace(/^@/, '')}` : ''}. The label reviews it before it goes
            into the campaign pool. You will be credited if it gets reposted.
          </p>
          <p className="mt-2 text-xs text-ink-muted">Demo build: the video stays on your device, nothing is uploaded.</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-ink-muted">Live clip drop</p>
        <h1 className="text-lg font-semibold">{bounty?.title ?? 'Drop a clip with the new sound'}</h1>
        <p className="text-sm text-ink-muted">
          Film a short video using this sound, upload it here and the label may feature it.
        </p>
      </div>

      <Card title="The sound">
        {release.data && hook ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img src={release.data.coverUrl} alt="" className="h-14 w-14 rounded object-cover" />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{release.data.title}</div>
                <div className="truncate text-xs text-ink-muted">{release.data.artist.name}</div>
              </div>
            </div>
            <SoundPreview src={release.data.audioUrl} start={hook.startSec} end={hook.endSec} />
            <p className="text-xs text-ink-muted">{hook.lyricLine}</p>
          </div>
        ) : (
          <Skeleton className="h-20" />
        )}
      </Card>

      <Card title="1. Your clip">
        {preview ? (
          <div className="space-y-2">
            <video src={preview} controls className="max-h-72 w-full rounded bg-black" />
            <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="truncate">{file?.name}</span>
              <Button variant="ghost" className="h-9 px-2" onClick={clear}>
                <X className="h-4 w-4" /> Remove
              </Button>
            </div>
          </div>
        ) : (
          <label
            className={cx(
              'flex cursor-pointer flex-col items-center gap-2 rounded border border-dashed px-4 py-8 text-center transition',
              fileError ? 'border-red-400 bg-red-50' : 'border-line bg-canvas/60 hover:bg-canvas',
            )}
          >
            <Upload className="h-5 w-5 text-ink-muted" />
            <span className="text-sm font-medium">Choose a video</span>
            <span className="text-xs text-ink-muted">mp4, mov or webm · up to {MAX_MB} MB</span>
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
        {fileError && <p className="mt-2 text-sm text-red-700">{fileError}</p>}
      </Card>

      <Card title="2. Your credit">
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-ink-muted">Handle (optional)</span>
          <input
            className="h-11 w-full rounded border border-line bg-white px-3 text-sm"
            placeholder="@yourhandle"
            autoCapitalize="off"
            autoCorrect="off"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
          />
        </label>
      </Card>

      <Card title="3. Permission">
        <div className="divide-y divide-line">
          <Consent checked={ownRights} onChange={setOwnRights}>
            I filmed this video and I own the rights to it. It does not contain other people&apos;s music or footage.
          </Consent>
          <Consent checked={allowRepost} onChange={setAllowRepost}>
            The label may repost the clip on its channels and use it in the campaign, with credit to me.
          </Consent>
        </div>
      </Card>

      <Button
        className="h-12 w-full"
        disabled={!file || !ownRights || !allowRepost}
        onClick={() => setSent(true)}
      >
        Send the clip
      </Button>
      <p className="pb-4 text-center text-xs text-ink-muted">
        You can ask for deletion at any time. No account needed.
      </p>
    </div>
  );
}
