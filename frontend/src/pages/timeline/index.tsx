import { Check, TriangleAlert } from 'lucide-react';
import { useRelease, useTimeline, useToggleTask } from '../../api';
import type { ReleaseTask } from '@rr/shared/types';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';

const tLabel = (offsetDays: number) => (offsetDays === 0 ? 'T' : offsetDays < 0 ? `T${offsetDays}` : `T+${offsetDays}`);

function TaskRow({ task, onToggle, pending }: { task: ReleaseTask; onToggle: () => void; pending: boolean }) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-2 last:border-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        disabled={pending}
        onClick={onToggle}
        className={cx(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded border transition disabled:opacity-50',
          task.done ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-canvas',
        )}
      >
        {task.done && <Check className="h-4 w-4" />}
      </button>
      <span className={cx('min-w-0 flex-1 text-sm', task.done && 'text-ink-muted line-through')}>{task.title}</span>
      {task.required && (
        <Badge tone="warning">
          <TriangleAlert className="mr-1 h-3 w-3" /> required
        </Badge>
      )}
      <span className="w-14 shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted">{tLabel(task.offsetDays)}</span>
    </li>
  );
}

export function TimelinePage() {
  const timeline = useTimeline();
  const release = useRelease();
  const toggle = useToggleTask();

  const tasks = timeline.data ?? [];
  const done = tasks.filter((t) => t.done).length;

  const phases: { phase: string; tasks: ReleaseTask[] }[] = [];
  for (const task of tasks) {
    const group = phases.find((g) => g.phase === task.phase);
    if (group) group.tasks.push(task);
    else phases.push({ phase: task.phase, tasks: [task] });
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Release timeline</h1>
          <p className="text-sm text-ink-muted">
            {release.data ? `${release.data.title} · releases ${new Date(release.data.releaseDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Tasks per phase, relative to release day.'}
          </p>
        </div>
        {tasks.length > 0 && (
          <div className="text-sm text-ink-muted">
            <span className="font-mono tabular-nums text-ink">{done}</span> / {tasks.length} done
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
          title="No tasks yet"
          description="The T-14 → T+30 checklist is generated from the release template when a release is created."
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {phases.map((group) => (
            <Card
              key={group.phase}
              title={group.phase}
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
          ))}
        </div>
      )}

      {toggle.isError && <ErrorState message={toggle.error.message} onRetry={() => toggle.reset()} />}
    </div>
  );
}
