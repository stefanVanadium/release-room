import { Check, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useT, type TranslationKey } from '../../lib/i18n';
import type { CopilotToolCall } from '../../api';

const toolLabels: Record<string, TranslationKey> = {
  get_release: 'tool.get_release',
  list_hooks: 'tool.list_hooks',
  choose_hook: 'tool.choose_hook',
  list_bounties: 'tool.list_bounties',
  get_bounty: 'tool.get_bounty',
  create_bounty: 'tool.create_bounty',
  review_submission: 'tool.review_submission',
  get_report: 'tool.get_report',
  list_timeline: 'tool.list_timeline',
  toggle_task: 'tool.toggle_task',
  get_radar: 'tool.get_radar',
  analyze_clips: 'tool.analyze_clips',
  draft_brief: 'tool.draft_brief',
  tweak_template: 'tool.tweak_template',
  navigate: 'tool.navigate',
};

export function ToolChip({ tool }: { tool: CopilotToolCall }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const label = Object.hasOwn(toolLabels, tool.name) ? t(toolLabels[tool.name]) : tool.name;
  const hasInput = Object.keys(tool.input ?? {}).length > 0;

  return (
    <div className="rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] text-[11px] text-[var(--fg-2)]">
      <button
        type="button"
        onClick={() => hasInput && setExpanded((v) => !v)}
        className="flex w-full items-center gap-1.5 px-2 py-1 text-left transition-colors hover:text-[var(--fg)]"
      >
        {tool.status === 'error' ? (
          <AlertCircle className="h-3 w-3 shrink-0 text-rose-400 [[data-theme=light]_&]:text-rose-700" />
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
