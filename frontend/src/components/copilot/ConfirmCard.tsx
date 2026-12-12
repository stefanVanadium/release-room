import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import type { CopilotPendingConfirm } from '../../api';

function formatConfirm(confirm: CopilotPendingConfirm): {
  title: string;
  detail: string;
  approveLabel: string;
  rejectLabel: string;
} {
  const input = confirm.input ?? {};

  if (confirm.name === 'choose_hook') {
    const hookId = String(input.hookId ?? '');
    return {
      title: 'Alege hook-ul oficial',
      detail: hookId ? `Hook selectat: ${hookId}` : confirm.summary,
      approveLabel: 'Alege hook-ul',
      rejectLabel: 'Nu acum',
    };
  }

const PLATFORM_LABELS: Record<string, string> = {
  tiktok: 'TikTok',
  instagram: 'Reels',
  youtube: 'YouTube Shorts',
};

function formatPlatform(entry: unknown): string {
  const raw =
    typeof entry === 'string'
      ? entry
      : entry && typeof entry === 'object' && 'platform' in entry
        ? String((entry as { platform: unknown }).platform)
        : '';
  return PLATFORM_LABELS[raw.toLowerCase()] ?? raw;
}

  if (confirm.name === 'create_bounty') {
    const budget = input.budget != null ? `${input.budget} €` : '';
    const platforms = Array.isArray(input.platforms)
      ? input.platforms.map(formatPlatform).filter(Boolean).join(', ')
      : '';
    const hookId = input.hookId ? `hook ${String(input.hookId)}` : '';
    const parts = [budget, platforms, hookId].filter(Boolean);
    return {
      title: 'Lansează bounty nou',
      detail: parts.length ? parts.join(' · ') : confirm.summary,
      approveLabel: budget ? `Lansează (${budget})` : 'Lansează bounty',
      rejectLabel: 'Nu acum',
    };
  }

  if (confirm.name === 'review_submission') {
    const decision = String(input.decision ?? 'approve');
    const id = String(input.id ?? '');
    const isApprove = decision === 'approve';
    return {
      title: isApprove ? 'Aprobă submisia' : 'Respinge submisia',
      detail: id ? `Clip ${id}${input.reason ? ` — ${String(input.reason)}` : ''}` : confirm.summary,
      approveLabel: isApprove ? 'Aprobă clipul' : 'Respinge clipul',
      rejectLabel: 'Nu acum',
    };
  }

  if (confirm.name === 'toggle_task') {
    const id = String(input.id ?? '');
    return {
      title: 'Actualizează task-ul',
      detail: id ? `Task: ${id}` : confirm.summary,
      approveLabel: 'Actualizează',
      rejectLabel: 'Nu acum',
    };
  }

  return {
    title: 'Confirmă acțiunea',
    detail: confirm.summary || confirm.name,
    approveLabel: 'Confirmă',
    rejectLabel: 'Nu acum',
  };
}

export function ConfirmCard({
  confirm,
  disabled,
  onRespond,
}: {
  confirm: CopilotPendingConfirm;
  disabled?: boolean;
  onRespond: (callId: string, approve: boolean) => void;
}) {
  const { title, detail, approveLabel, rejectLabel } = formatConfirm(confirm);

  return (
    <div
      className="mt-2 rounded-xl border p-3 text-xs"
      style={{
        borderColor: 'color-mix(in srgb, var(--acc) 35%, transparent)',
        background: 'color-mix(in srgb, var(--acc) 10%, var(--glass-2))',
      }}
    >
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--acc)]" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[var(--fg)]">{title}</div>
          <p className="mt-0.5 break-words text-[var(--fg-2)]">{detail}</p>
        </div>
      </div>

      {confirm.decision ? (
        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--fg-2)]">
          {confirm.decision === 'approved' ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Aprobat</span>
            </>
          ) : (
            <>
              <XCircle className="h-3.5 w-3.5 text-[var(--fg-3)]" />
              <span>Refuzat</span>
            </>
          )}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRespond(confirm.callId, true)}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--acc)', color: 'var(--onacc)' }}
          >
            {approveLabel}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRespond(confirm.callId, false)}
            className="rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 py-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg)] disabled:opacity-50"
          >
            {rejectLabel}
          </button>
        </div>
      )}
    </div>
  );
}
