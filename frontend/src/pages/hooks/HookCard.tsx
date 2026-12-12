import { Pause, Play } from 'lucide-react';
import type { Hook } from '@rr/shared/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { cx } from '../../components/cx';
import { fmtWindow } from '../../components/format';

const scoreLabels: { key: keyof Hook['scores']; label: string }[] = [
  { key: 'hook', label: 'Hook' },
  { key: 'energy', label: 'Energy' },
  { key: 'lyric', label: 'Lyric' },
  { key: 'trend', label: 'Trend' },
];

export function HookCard({
  hook, active, onPlay, onChoose, choosing,
}: {
  hook: Hook; active: boolean; onPlay: () => void; onChoose: () => void; choosing: boolean;
}) {
  return (
    <article
      className={cx(
        'flex flex-col gap-3 rounded border bg-white p-4 shadow-sm transition hover:-translate-y-0.5',
        active ? 'border-brand ring-1 ring-brand' : 'border-line',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold capitalize">{hook.label}</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">{fmtWindow(hook.startSec, hook.endSec)}</span>
            {hook.chosen && <Badge tone="brand">Chosen</Badge>}
          </div>
          <p className="mt-1 text-sm text-ink-muted">“{hook.lyricLine}”</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-2xl font-semibold tabular-nums">{hook.score}</div>
          <div className="text-xs text-ink-muted">/100</div>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {scoreLabels.map(({ key, label }) => (
          <div key={String(key)} className="flex items-center gap-2">
            <dt className="w-14 shrink-0 text-xs text-ink-muted">{label}</dt>
            <dd className="flex flex-1 items-center gap-2">
              <div className="h-1.5 flex-1 rounded bg-black/10">
                <div className="h-1.5 rounded bg-brand" style={{ width: `${hook.scores[key]}%` }} />
              </div>
              <span className="w-7 text-right font-mono text-xs tabular-nums">{hook.scores[key]}</span>
            </dd>
          </div>
        ))}
      </dl>

      <footer className="mt-auto flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onPlay} className="px-3">
          {active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {active ? 'Pause' : 'Play'}
        </Button>
        <Button type="button" variant="primary" onClick={onChoose} disabled={choosing || hook.chosen} className="px-3">
          {hook.chosen ? 'Chosen' : 'Choose'}
        </Button>
      </footer>
    </article>
  );
}
