import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useT, type Translate } from '../../lib/i18n';
import { formatMoney } from '../../lib/currency';
import type { CopilotPendingConfirm } from '../../api';

function formatConfirm(confirm: CopilotPendingConfirm, t: Translate): {
  title: string;
  detail: string;
  approveLabel: string;
  rejectLabel: string;
} {
  const input = confirm.input ?? {};

  if (confirm.name === 'choose_hook') {
    const hookId = String(input.hookId ?? '');
    return {
      title: t('confirm.hookTitle'),
      detail: hookId ? t('confirm.hookId', { id: hookId }) : confirm.summary,
      approveLabel: t('confirm.hookAction'),
      rejectLabel: t('confirm.decline'),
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
    const budget = typeof input.budget === 'number' ? formatMoney(input.budget) : '';
    const platforms = Array.isArray(input.platforms)
      ? input.platforms.map(formatPlatform).filter(Boolean).join(', ')
      : '';
    const hookId = input.hookId ? t('confirm.hookId', { id: String(input.hookId) }) : '';
    const parts = [budget, platforms, hookId].filter(Boolean);
    return {
      title: t('confirm.bountyTitle'),
      detail: parts.length ? parts.join(' · ') : confirm.summary,
      approveLabel: budget ? t('confirm.bountyWithBudget', { budget }) : t('confirm.bountyAction'),
      rejectLabel: t('confirm.decline'),
    };
  }

  if (confirm.name === 'review_submission') {
    const decision = String(input.decision ?? 'approve');
    const id = String(input.id ?? '');
    const isApprove = decision === 'approve';
    return {
      title: isApprove ? t('confirm.approveTitle') : t('confirm.rejectTitle'),
      detail: [confirm.summary || t('confirm.clipId', { id }), input.reason].filter(Boolean).join(' — '),
      approveLabel: isApprove ? t('confirm.approveAction') : t('confirm.rejectAction'),
      rejectLabel: t('confirm.decline'),
    };
  }

  if (confirm.name === 'toggle_task') {
    const id = String(input.id ?? '');
    return {
      title: t('confirm.taskTitle'),
      detail: id ? t('confirm.taskId', { id }) : confirm.summary,
      approveLabel: t('confirm.taskAction'),
      rejectLabel: t('confirm.decline'),
    };
  }

  return {
    title: t('confirm.title'),
    detail: confirm.summary || confirm.name,
    approveLabel: t('confirm.action'),
    rejectLabel: t('confirm.decline'),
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
  const t = useT();
  const { title, detail, approveLabel, rejectLabel } = formatConfirm(confirm, t);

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
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 [[data-theme=light]_&]:text-emerald-700" />
              <span>{t('confirm.approved')}</span>
            </>
          ) : (
            <>
              <XCircle className="h-3.5 w-3.5 text-[var(--fg-3)]" />
              <span>{t('confirm.declined')}</span>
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
