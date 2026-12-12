import { useT } from '../../lib/i18n';
import { Pause, Play } from 'lucide-react';
import type { Hook } from '@rr/shared/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { cx } from '../../components/cx';
import { fmtWindow } from '../../components/format';



const hookTones = [
  {
    card: 'border-l-4 border-l-[#8B5CF6]',
    tag: 'bg-[#8B5CF6]/15 text-[#C4B5FD] ring-1 ring-inset ring-[#8B5CF6]/30 [[data-theme=light]_&]:bg-[#EDE9FE] [[data-theme=light]_&]:text-[#5B21B6]',
    bar: 'bg-[#8B5CF6]',
  },
  {
    card: 'border-l-4 border-l-[#A855F7]',
    tag: 'bg-[#A855F7]/15 text-[#D8B4FE] ring-1 ring-inset ring-[#A855F7]/30 [[data-theme=light]_&]:bg-[#F3E8FF] [[data-theme=light]_&]:text-[#6B21A8]',
    bar: 'bg-[#A855F7]',
  },
  {
    card: 'border-l-4 border-l-[#D946EF]',
    tag: 'bg-[#D946EF]/15 text-[#F0ABFC] ring-1 ring-inset ring-[#D946EF]/30 [[data-theme=light]_&]:bg-[#FAE8FF] [[data-theme=light]_&]:text-[#86198F]',
    bar: 'bg-[#D946EF]',
  },
];

export function HookCard({
  hook, index, active, onPlay, onChoose, choosing,
}: {
  hook: Hook; index: number; active: boolean; onPlay: () => void; onChoose: () => void; choosing: boolean;
}) {
  const t = useT();
  const scoreLabels: { key: keyof Hook['scores']; label: string }[] = [
    { key: 'hook', label: 'Hook' },
    { key: 'energy', label: t("hooks.energy") },
    { key: 'lyric', label: t("hooks.lyric") },
    { key: 'trend', label: t("hooks.trend") },
  ];
  const tone = hookTones[index % hookTones.length];
  return (
    <article
      className={cx(
        'glass flex flex-col gap-3 rounded-[18px] border p-4 transition',
        tone.card,
        active ? 'border-brand ring-1 ring-brand' : 'border-[var(--line-glass)]',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-medium', tone.tag)}>
              Hook #{index + 1}
            </span>
            <span className="text-sm font-semibold capitalize">{hook.label}</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">{fmtWindow(hook.startSec, hook.endSec)}</span>
            {hook.chosen && <Badge tone="brand">{t("hooks.chosen")}</Badge>}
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
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--glass-2)] ring-1 ring-inset ring-[var(--line-glass)]">
                <div className={cx('h-full rounded-full', tone.bar)} style={{ width: `${hook.scores[key]}%` }} />
              </div>
              <span className="w-7 text-right font-mono text-xs tabular-nums">{hook.scores[key]}</span>
            </dd>
          </div>
        ))}
      </dl>

      <footer className="mt-auto flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onPlay} className="px-3">
          {active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {active ? t("hooks.pause") : t("hooks.play")}
        </Button>
        <Button type="button" variant="primary" onClick={onChoose} disabled={choosing || hook.chosen} className="px-3">
          {hook.chosen ? t("hooks.chosen") : t("hooks.choose")}
        </Button>
      </footer>
    </article>
  );
}
