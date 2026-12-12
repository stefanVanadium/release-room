import { useEffect, useState } from 'react';
import { ArrowUpRight, Film, Loader2, Sparkles } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button, ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';
import { useT } from '../../lib/i18n';

export interface StarterClip {
  id: string;
  style: string;
  url: string;
  durationSec: number;
}

export function StarterClipsPanel({ hookId, hookLabel }: { hookId: string; hookLabel?: string }) {
  const t = useT();
  const [clips, setClips] = useState<StarterClip[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMock, setIsMock] = useState(false);

  useEffect(() => {
    setClips([]);
    setSelectedIds([]);
    setError(null);
    setIsMock(false);
  }, [hookId]);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/hooks/${encodeURIComponent(hookId)}/clips`, {
        method: 'POST',
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `HTTP ${res.status}`);
      }
      const data = (await res.json()) as { clips?: StarterClip[] };
      const nextClips = Array.isArray(data?.clips) ? data.clips : [];
      setClips(nextClips);
      setSelectedIds([]);
      setIsMock(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('starterClips.errorDesc'));
    } finally {
      setLoading(false);
    }
  }

  function toggleClip(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  const bountyHref =
    selectedIds.length > 0
      ? `/bounties/new?clipExamples=${encodeURIComponent(selectedIds.join(','))}`
      : '/bounties/new';

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>{t('starterClips.title')}</span>
          {hookLabel && <span className="text-xs font-normal capitalize text-[var(--fg-2)]">({hookLabel})</span>}
          {isMock && <Badge tone="neutral">{t('starterClips.previewMock')}</Badge>}
        </span>
      }
      actions={
        <div className="my-1.5 flex flex-wrap items-center gap-2">
          {clips.length > 0 && (
            <ButtonLink to={bountyHref} variant="secondary" className="px-3">
              <span>
                {t('starterClips.launchBounty')}
                {selectedIds.length > 0 ? ` (${t('starterClips.selectedCount', { count: selectedIds.length })})` : ''}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          )}
          <Button type="button" variant="primary" onClick={handleGenerate} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{loading ? t('starterClips.generating') : t('starterClips.generateButton')}</span>
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="glass flex min-h-[160px] flex-col gap-3 rounded-[16px] border border-[var(--line-glass)] p-3"
            >
              <Skeleton className="aspect-video min-h-[160px] w-full rounded-[12px]" />
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-8" />
              </div>
              <Skeleton className="mt-auto h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={handleGenerate} />
      ) : clips.length === 0 ? (
        <EmptyState
          title={t('starterClips.emptyTitle')}
          description={t('starterClips.emptyDesc')}
          action={
            <Button type="button" variant="primary" onClick={handleGenerate}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('starterClips.generateAction')}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clips.map((clip) => {
            const selected = selectedIds.includes(clip.id);
            return (
              <article
                key={clip.id}
                className={cx(
                  'glass flex min-h-[160px] flex-col gap-3 rounded-[16px] border p-3 transition',
                  selected ? 'border-[var(--acc)]' : 'border-[var(--line-glass)]',
                )}
              >
                {clip.url ? (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={clip.url}
                    className="aspect-video w-full rounded-[12px] border border-[var(--line-glass)] bg-[var(--glass-2)] object-cover"
                  />
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-center">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line-glass)] bg-[var(--glass)] text-[var(--acc)]">
                      <Film className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="text-xs font-medium text-[var(--fg)]">{clip.style}</div>
                    <div className="font-mono text-[11px] tabular-nums text-[var(--fg-2)]">{clip.durationSec}s</div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-[var(--fg)]">{clip.style}</span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--fg-2)]">
                    {clip.durationSec}s
                  </span>
                </div>

                <label className="mt-auto flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-2.5 py-2 text-xs text-[var(--fg)] transition hover:border-[var(--acc)]">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleClip(clip.id)}
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                  <span>{t('starterClips.useAsExample')}</span>
                </label>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}
