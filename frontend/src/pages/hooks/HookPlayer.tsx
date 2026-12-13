import { useT } from '../../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { Hook } from '@rr/shared/types';
import { Button } from '../../components/Button';
import { fmtTime, fmtWindow } from '../../components/format';

/** Custom audio player for the hook list; plays only [startSec, endSec]. */
export function HookPlayer({
  src,
  hook,
  isPlaying,
  onToggle,
  onEnded,
}: {
  src: string;
  hook: Hook | null;
  isPlaying: boolean;
  onToggle: () => void;
  onEnded: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const audio = ref.current;
    if (!audio || !hook) return;
    audio.currentTime = hook.startSec;
    setCurrent(hook.startSec);
  }, [hook?.id, hook?.startSec, src]);

  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    if (!hook || !isPlaying) {
      audio.pause();
      return;
    }
    if (audio.currentTime < hook.startSec || audio.currentTime >= hook.endSec) {
      audio.currentTime = hook.startSec;
      setCurrent(hook.startSec);
    }
    void audio.play().catch(() => onEnded());
  }, [isPlaying, hook, src, onEnded]);

  const span = hook ? Math.max(1, hook.endSec - hook.startSec) : 1;
  const elapsed = hook ? Math.min(span, Math.max(0, current - hook.startSec)) : 0;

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

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant={isPlaying ? 'primary' : 'secondary'}
          onClick={onToggle}
          disabled={!hook}
          aria-label={isPlaying ? t("hooks.pausePreview") : t("hooks.playPreview")}
          className="w-24 shrink-0"
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {isPlaying ? t("hooks.pause") : t("hooks.play")}
        </Button>

        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            const audio = ref.current;
            if (!audio || !hook) return;
            audio.currentTime = hook.startSec;
            setCurrent(hook.startSec);
          }}
          disabled={!hook}
          title="Restart (0:00)"
          className="shrink-0 px-3"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Restart </span>
          <span className="font-mono text-xs tabular-nums">0:00</span>
        </Button>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="truncate font-medium text-ink">
            {hook ? (hook.lyricLine?.trim() ? `${hook.label} · “${hook.lyricLine}”` : hook.label) : t("hooks.pickAHookCardAboveTo")}
          </span>
          <span className="shrink-0 font-mono tabular-nums text-ink-muted">
            {hook ? `${fmtTime(elapsed)} / ${fmtTime(span)}` : '0:00 / 0:00'}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={span}
          step={0.1}
          value={elapsed}
          disabled={!hook}
          aria-label={hook ? t("hooks.window", { window: fmtWindow(hook.startSec, hook.endSec) }) : t("hooks.noHookSelected")}
          onChange={(e) => {
            const audio = ref.current;
            if (!audio || !hook) return;
            const next = hook.startSec + Number(e.target.value);
            audio.currentTime = next;
            setCurrent(next);
          }}
          className="h-2 w-full cursor-pointer accent-[var(--acc)] disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
    </div>
  );
}
