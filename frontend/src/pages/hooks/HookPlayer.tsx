import { useT } from '../../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { Hook } from '@rr/shared/types';
import { Button } from '../../components/Button';
import { fmtTime, fmtWindow } from '../../components/format';

/** Custom audio player for the hook list; plays only [startSec, endSec]. */
export function HookPlayer({
  src,
  hook,
  onToggle,
  onEnded,
}: {
  src: string;
  hook: Hook | null;
  onToggle: () => void;
  onEnded: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    if (!hook) {
      audio.pause();
      return;
    }
    if (audio.currentTime < hook.startSec || audio.currentTime >= hook.endSec) {
      audio.currentTime = hook.startSec;
      setCurrent(hook.startSec);
    }
    void audio.play().catch(() => onEnded());
  }, [hook, src, onEnded]);

  const span = hook ? Math.max(1, hook.endSec - hook.startSec) : 1;
  const elapsed = hook ? Math.min(span, Math.max(0, current - hook.startSec)) : 0;
  const pct = hook ? Math.round((elapsed / span) * 100) : 0;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        className="hidden"
        onTimeUpdate={() => {
          const audio = ref.current;
          if (!audio || !hook) return;
          setCurrent(audio.currentTime);
          if (audio.currentTime >= hook.endSec) {
            audio.pause();
            onEnded();
          }
        }}
        onEnded={onEnded}
      />

      <Button
        type="button"
        variant={hook ? 'primary' : 'secondary'}
        onClick={onToggle}
        disabled={!hook}
        aria-label={hook ? t("hooks.pausePreview") : t("hooks.playPreview")}
        className="w-24 shrink-0"
      >
        {hook ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {hook ? t("hooks.pause") : t("hooks.play")}
      </Button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="truncate font-medium text-ink">
            {hook ? `${hook.label} · “${hook.lyricLine}”` : t("hooks.pickAHookCardAboveTo")}
          </span>
          <span className="shrink-0 font-mono tabular-nums text-ink-muted">
            {hook ? `${fmtTime(hook.startSec + elapsed)} / ${fmtTime(hook.endSec)}` : '0:00 / 0:00'}
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={hook ? t("hooks.window", { window: fmtWindow(hook.startSec, hook.endSec) }) : t("hooks.noHookSelected")}
          onClick={(e) => {
            const audio = ref.current;
            if (!audio || !hook) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            const next = hook.startSec + ratio * span;
            audio.currentTime = next;
            setCurrent(next);
          }}
          className="h-2 w-full cursor-pointer overflow-hidden rounded-full bg-[var(--glass-2)] ring-1 ring-inset ring-[var(--line-glass)]"
        >
          <div className="h-full rounded-full bg-[var(--acc)] transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
