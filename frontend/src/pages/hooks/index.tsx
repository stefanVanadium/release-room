import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useChooseHook, useHooks, useRelease } from '../../api';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { HookCard, fmtWindow } from './HookCard';
import { HookPlayer } from './HookPlayer';

export function HooksPage() {
  const hooks = useHooks();
  const release = useRelease();
  const choose = useChooseHook();
  const [playingId, setPlayingId] = useState<string | null>(null);

  const stop = useCallback(() => setPlayingId(null), []);
  const playing = hooks.data?.find((h) => h.id === playingId) ?? null;
  const chosen = hooks.data?.find((h) => h.chosen) ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Hook Studio</h1>
        <p className="text-sm text-ink-muted">
          {release.data ? `${release.data.title} — ${release.data.artist.name}` : 'Pick the 15-second window from the track.'}
        </p>
      </div>

      {chosen && (
        <Card
          title={`Chosen hook · ${chosen.label} ${fmtWindow(chosen)}`}
          actions={
            <Link
              to="/bounties/new"
              className="inline-flex h-control items-center rounded bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Launch bounty
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">“{chosen.lyricLine}” — score {chosen.score}/100</p>
        </Card>
      )}

      {hooks.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded border border-line bg-white p-4">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-16 w-full" />
            </div>
          ))}
        </div>
      ) : hooks.isError ? (
        <ErrorState message={hooks.error.message} onRetry={() => hooks.refetch()} />
      ) : !hooks.data?.length ? (
        <EmptyState title="No hooks found" description="Data is missing — run `./dev reset`, then `./dev start`." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {hooks.data.map((hook) => (
            <HookCard
              key={hook.id}
              hook={hook}
              active={hook.id === playingId}
              onPlay={() => setPlayingId((id) => (id === hook.id ? null : hook.id))}
              onChoose={() => choose.mutate(hook.id)}
              choosing={choose.isPending && choose.variables === hook.id}
            />
          ))}
        </div>
      )}

      {choose.isError && <ErrorState message={choose.error.message} onRetry={() => choose.reset()} />}

      <Card title="Player">
        {release.isLoading ? (
          <Skeleton className="h-8" />
        ) : release.isError ? (
          <ErrorState message={release.error.message} onRetry={() => release.refetch()} />
        ) : release.data ? (
          <div className="space-y-2">
            <HookPlayer src={release.data.audioUrl} hook={playing} onEnded={stop} />
            <p className="text-xs text-ink-muted">
              {playing ? `Window ${fmtWindow(playing)} (${playing.label})` : 'Pick a card to preview the hook.'}
            </p>
          </div>
        ) : (
          <EmptyState title="Audio unavailable" />
        )}
      </Card>
    </div>
  );
}
