import { useT } from '../../lib/i18n';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useChooseHook, useHooks, useRelease } from '../../api';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtWindow } from '../../components/format';
import { HookCard } from './HookCard';
import { HookPlayer } from './HookPlayer';
import { StarterClipsPanel } from './StarterClipsPanel';

export function HooksPage() {
  const t = useT();
  const hooks = useHooks();
  const release = useRelease();
  const choose = useChooseHook();
  const [selectedHookId, setSelectedHookId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = useCallback(() => setIsPlaying((p) => !p), []);
  const endPlay = useCallback(() => setIsPlaying(false), []);
  const selectedHook = hooks.data?.find((h) => h.id === selectedHookId) ?? null;
  const chosen = hooks.data?.find((h) => h.chosen) ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{t('shared.hookStudio')}</h1>
        <p className="text-sm text-ink-muted">
          {release.data ? `${release.data.title} — ${release.data.artist.name}` : t("hooks.pickThe15SecondWindowFrom")}
        </p>
      </div>

      {hooks.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass space-y-3 rounded-[18px] p-4">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-16 w-full" />
            </div>
          ))}
        </div>
      ) : hooks.isError ? (
        <ErrorState message={hooks.error.message} onRetry={() => hooks.refetch()} />
      ) : !hooks.data?.length ? (
        <EmptyState title={t("hooks.noHooksFound")} description={t("hooks.dataIsMissingRunDevReset")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {hooks.data.map((hook, index) => (
            <HookCard
              key={hook.id}
              hook={hook}
              index={index}
              active={hook.id === selectedHookId && isPlaying}
              onPlay={() => {
                if (selectedHookId === hook.id) {
                  setIsPlaying((p) => !p);
                } else {
                  setSelectedHookId(hook.id);
                  setIsPlaying(true);
                }
              }}
              onChoose={() => choose.mutate(hook.id)}
              choosing={choose.isPending && choose.variables === hook.id}
            />
          ))}
        </div>
      )}

      {choose.isError && <ErrorState message={choose.error.message} onRetry={() => choose.reset()} />}

      {chosen && (
        <>
          <Card
            title={t("hooks.chosenTitle", { label: chosen.label, window: fmtWindow(chosen.startSec, chosen.endSec) })}
            actions={
              <Link
                to="/bounties/new"
                className="my-1 inline-flex min-h-[40px] items-center rounded-full bg-[var(--acc)] px-4 py-2 text-[13px] font-medium text-[var(--onacc)] shadow-[0_10px_30px_-8px_color-mix(in_srgb,var(--acc)_70%,transparent),inset_0_1px_0_rgba(255,255,255,.4)] transition hover:brightness-105"
              >
                {t("hooks.launchBounty")}
              </Link>
            }
          >
            <p className="text-sm text-ink-muted">
              {chosen.lyricLine?.trim() && <>“{chosen.lyricLine}” — </>}{t("hooks.score")} <span className="font-mono tabular-nums text-ink">{chosen.score}/100</span>
            </p>
          </Card>

          <StarterClipsPanel hookId={chosen.id} hookLabel={chosen.label} />
        </>
      )}

      <div className={selectedHook ? "sticky bottom-20 z-20 sm:bottom-3" : "sm:sticky sm:bottom-3 sm:z-20"}>
        <Card title={t("hooks.previewPlayer")}>
          {release.isLoading ? (
            <Skeleton className="h-10" />
          ) : release.isError ? (
            <ErrorState message={release.error.message} onRetry={() => release.refetch()} />
          ) : release.data ? (
            <HookPlayer
              src={release.data.audioUrl}
              hook={selectedHook}
              isPlaying={isPlaying}
              onToggle={togglePlay}
              onEnded={endPlay}
            />
          ) : (
            <EmptyState title={t("hooks.audioUnavailable")} />
          )}
        </Card>
      </div>
    </div>
  );
}
