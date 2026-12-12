import { useT } from '../../lib/i18n';
import type { CopilotMessage } from '../../api';
import { cx } from '../cx';
import { ConfirmCard } from './ConfirmCard';
import { ToolChip } from './ToolChip';

export function Message({
  message,
  loading,
  onRespondConfirm,
}: {
  message: CopilotMessage;
  loading?: boolean;
  onRespondConfirm: (callId: string, approve: boolean) => void;
}) {
  const t = useT();
  const isUser = message.role === 'user';

  return (
    <div className={cx('flex flex-col gap-1.5', isUser ? 'items-end' : 'items-start')}>
      <div
        className={cx(
          'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed',
          isUser
            ? 'rounded-br-md font-medium'
            : 'w-full rounded-bl-md border border-[var(--line-glass)] bg-[var(--glass-2)] text-[var(--fg)]',
        )}
        style={
          isUser
            ? {
                background: 'color-mix(in srgb, var(--acc) 22%, transparent)',
                boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--acc) 28%, transparent)',
                color: 'var(--fg)',
              }
            : undefined
        }
      >
        {!isUser && message.tools && message.tools.length > 0 && (
          <div className="mb-2 flex flex-col gap-1">
            {message.tools.map((t) => (
              <ToolChip key={t.callId} tool={t} />
            ))}
          </div>
        )}

        {message.text ? (
          <div className="whitespace-pre-wrap break-words">{message.text}</div>
        ) : message.streaming ? (
          <div className="flex items-center gap-1.5 py-0.5 text-xs text-[var(--fg-3)]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--acc)]" />
            <span>{t('copilot.thinking')}</span>
          </div>
        ) : null}

        {!isUser && message.confirm && (
          <ConfirmCard
            confirm={message.confirm}
            disabled={loading}
            onRespond={onRespondConfirm}
          />
        )}
      </div>
    </div>
  );
}
