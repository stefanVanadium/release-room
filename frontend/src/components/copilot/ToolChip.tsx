import { Check, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import type { CopilotToolCall } from '../../api';

const TOOL_LABELS: Record<string, string> = {
  get_release: 'Lansare & KPI',
  list_hooks: 'Lista hook-uri',
  choose_hook: 'Alege hook',
  list_bounties: 'Lista bounties',
  get_bounty: 'Detalii bounty',
  create_bounty: 'Creează bounty',
  review_submission: 'Review clip',
  get_report: 'Raport campanie',
  list_timeline: 'Timeline lansare',
  toggle_task: 'Bifează task',
  get_radar: 'Sound Radar',
  analyze_clips: 'Analiză clipuri',
  draft_brief: 'Brief clipperi',
  tweak_template: 'Ajustare template',
  navigate: 'Navigare',
};

export function ToolChip({ tool }: { tool: CopilotToolCall }) {
  const [expanded, setExpanded] = useState(false);
  const label = TOOL_LABELS[tool.name] ?? tool.name;
  const hasInput = Object.keys(tool.input ?? {}).length > 0;

  return (
    <div className="rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] text-[11px] text-[var(--fg-2)]">
      <button
        type="button"
        onClick={() => hasInput && setExpanded((v) => !v)}
        className="flex w-full items-center gap-1.5 px-2 py-1 text-left transition-colors hover:text-[var(--fg)]"
      >
        {tool.status === 'error' ? (
          <AlertCircle className="h-3 w-3 shrink-0 text-rose-400" />
        ) : (
          <Check className="h-3 w-3 shrink-0 text-[var(--acc)]" />
        )}
        <span className="truncate font-medium">{label}</span>
        {hasInput && (
          <span className="ml-auto text-[var(--fg-3)]">
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </span>
        )}
      </button>
      {expanded && hasInput && (
        <pre className="overflow-x-auto border-t border-[var(--line-glass)] px-2 py-1.5 font-mono text-[10px] text-[var(--fg-3)]">
          {JSON.stringify(tool.input, null, 2)}
        </pre>
      )}
    </div>
  );
}
