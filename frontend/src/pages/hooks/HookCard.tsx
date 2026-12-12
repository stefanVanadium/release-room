import type { Hook } from '@rr/shared/types';
import { cx } from '../../components/cx';

const scoreLabels: { key: keyof Hook['scores']; label: string }[] = [
  { key: 'hook', label: 'Hook' },
  { key: 'energy', label: 'Energy' },
  { key: 'lyric', label: 'Lyric' },
  { key: 'trend', label: 'Trend' },
];

export const fmtWindow = (hook: Hook) => `${fmtTime(hook.startSec)}–${fmtTime(hook.endSec)}`;

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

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
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{hook.label}</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">{fmtWindow(hook)}</span>
            {hook.chosen && <span className="text-xs font-medium text-brand">chosen</span>}
          </div>
          <p className="mt-1 text-sm text-ink-muted">“{hook.lyricLine}”</p>
        </div>
        <div className="text-right">
          <div className="font-mono text-2xl font-semibold tabular-nums">{hook.score}</div>
          <div className="text-xs text-ink-muted">/100</div>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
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

      <footer className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onPlay}
          className="h-control rounded border border-line px-3 text-sm hover:bg-canvas"
        >
          Play
        </button>
        <button
          type="button"
          onClick={onChoose}
          disabled={choosing || hook.chosen}
          className="h-control rounded bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {hook.chosen ? 'Chosen' : 'Choose'}
        </button>
      </footer>
    </article>
  );
}
