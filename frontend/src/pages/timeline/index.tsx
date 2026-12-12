import { useT, useLang, locale } from '../../lib/i18n';
import { Check, TriangleAlert } from 'lucide-react';
import { useRelease, useTimeline, useToggleTask } from '../../api';
import type { ReleaseTask } from '@rr/shared/types';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtOffset } from '../../components/format';
import { cx } from '../../components/cx';

const PHASE_RO: Record<string, string> = {
  'Pre-release': 'Pre-lansare',
  Release: 'Lansare',
  'Post-release': 'Post-lansare',
};

const TASK_TITLE_RO: Record<string, string> = {
  'Lock master and metadata': 'Blochează master-ul și metadatele',
  'Upload to distributor': 'Încarcă la distribuitor',
  'Pitch to editorial playlists': 'Trimite pitch către playlist-urile editoriale',
  'Set up pre-save campaign': 'Configurează campania de pre-save',
  'Brief creators for teaser clips': 'Trimite brief creatorilor pentru clipuri teaser',
  'Publish teaser on socials': 'Publică teaser-ul pe rețelele sociale',
  'Release day post and story': 'Postare și story în ziua lansării',
  'Pin official sound on TikTok': 'Fixează sunetul oficial pe TikTok',
  'Notify mailing list': 'Notifică lista de email',
  'Pick hook from first-week data': 'Alege hook-ul din datele primei săptămâni',
  'Launch clipping bounty': 'Lansează bounty-ul de clipping',
  'Review clips and flag bots': 'Verifică clipurile și marchează boții',
  'Pay out approved clippers': 'Plătește clipperii aprobați',
  'Campaign report to the label': 'Trimite raportul campaniei către label',
};

function TaskRow({ task, onToggle, pending }: { task: ReleaseTask; onToggle: () => void; pending: boolean }) {
  const [lang] = useLang();
  const t = useT();
  const title = lang === 'ro' ? (TASK_TITLE_RO[task.title] ?? task.title) : task.title;
  return (
    <li className="flex min-h-row items-center gap-3 border-b border-[var(--line-glass)] last:border-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={title}
        disabled={pending}
        onClick={onToggle}
        className={cx(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-50',
          task.done
            ? 'border-[var(--acc)] bg-[var(--acc)] text-[var(--onacc)]'
            : 'border-[var(--line-glass)] bg-[var(--glass-2)] hover:border-[var(--acc)]/50',
        )}
      >
        {task.done && <Check className="h-4 w-4" />}
      </button>
      <span className={cx('min-w-0 flex-1 text-sm', task.done && 'text-ink-muted line-through')}>{title}</span>
      {task.required && !task.done && (
        <Badge tone="warning">
          <TriangleAlert className="mr-1 h-3 w-3" /> {t("timeline.required")}
        </Badge>
      )}
      <span className="w-14 shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted">{fmtOffset(task.offsetDays)}</span>
    </li>
  );
}

export function TimelinePage() {
  const [lang] = useLang();
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' });

  const t = useT();
  const timeline = useTimeline();
  const release = useRelease();
  const toggle = useToggleTask();

  const tasks = timeline.data ?? [];

  const phases: { phase: string; tasks: ReleaseTask[] }[] = [];
  for (const task of tasks) {
    const group = phases.find((g) => g.phase === task.phase);
    if (group) group.tasks.push(task);
    else phases.push({ phase: task.phase, tasks: [task] });
  }

  const activePhases = phases.filter((g) => g.tasks.some((t) => !t.done));
  const activeTasks = activePhases.flatMap((g) => g.tasks);
  const activeDone = activeTasks.filter((t) => t.done).length;
  const completedPhases = phases.filter((g) => g.tasks.length > 0 && g.tasks.every((t) => t.done));

  const renderPhaseCard = (group: { phase: string; tasks: ReleaseTask[] }) => (
    <Card
      key={group.phase}
      title={lang === 'ro' ? (PHASE_RO[group.phase] ?? group.phase) : group.phase}
      actions={
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {group.tasks.filter((t) => t.done).length}/{group.tasks.length}
        </span>
      }
    >
      <ul>
        {group.tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            pending={toggle.isPending && toggle.variables === task.id}
            onToggle={() => toggle.mutate(task.id)}
          />
        ))}
      </ul>
    </Card>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{t("timeline.releaseTimeline")}</h1>
          <p className="text-sm text-ink-muted">
            {release.data ? t("timeline.releases", { title: release.data.title, date: fmtDate(release.data.releaseDate) }) : t("timeline.tasksPerPhaseRelativeToRelease")}
          </p>
        </div>
        {activeTasks.length > 0 && (
          <div className="text-sm text-ink-muted">
            <span className="font-mono tabular-nums text-ink">{activeDone}</span> / <span className="font-mono tabular-nums">{activeTasks.length}</span> {t("timeline.done")}
          </div>
        )}
      </header>

      {timeline.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : timeline.isError ? (
        <ErrorState message={timeline.error.message} onRetry={() => timeline.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={t("timeline.noTasksYet")}
          description={t("timeline.theT14T30Checklist")}
        />
      ) : (
        <div className="space-y-6">
          {activePhases.length > 0 && (
            <div className="grid gap-4 xl:grid-cols-2">
              {activePhases.map(renderPhaseCard)}
            </div>
          )}
          {completedPhases.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t("timeline.completed")}</h2>
                <span className="font-mono text-xs tabular-nums text-ink-muted">{completedPhases.length}</span>
              </div>
              <div className="grid gap-4 opacity-80 xl:grid-cols-2">
                {completedPhases.map(renderPhaseCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {toggle.isError && <ErrorState message={toggle.error.message} onRetry={() => toggle.reset()} />}
    </div>
  );
}
