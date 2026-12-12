import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtDate } from '../../components/format';
import { useT } from '../../lib/i18n';
import { getMockBountyMessages, type BountyMessage } from './engagementMock';

export function BountyMessagesCard({
  bountyId,
  artistName,
  clipperHandle,
  isLoading = false,
  error = null,
  onRetry,
  initialMessages,
  onSendMessage,
}: {
  bountyId: string;
  artistName?: string;
  clipperHandle?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  initialMessages?: BountyMessage[];
  onSendMessage?: (body: string) => Promise<void> | void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<BountyMessage[]>(() =>
    initialMessages ?? getMockBountyMessages(bountyId, artistName),
  );
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setMessages(initialMessages ?? getMockBountyMessages(bountyId, artistName));
    setSendError(null);
  }, [bountyId, artistName, initialMessages]);

  const sendText = async (text: string) => {
    setSendError(null);
    setSending(true);
    try {
      await onSendMessage?.(text);
      const authorName = clipperHandle
        ? clipperHandle.startsWith('@')
          ? clipperHandle
          : `@${clipperHandle}`
        : t('clipper.youHandle');
      const next: BountyMessage = {
        id: `${bountyId}-local-${Date.now()}`,
        bountyId,
        authorRole: 'clipper',
        authorName,
        body: text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, next]);
      setDraft('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t('clipper.messageSendError'));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    void sendText(text);
  };

  return (
    <Card
      title={t('clipper.messagesTitle')}
      actions={<Badge tone="neutral">{isLoading ? '—' : messages.length}</Badge>}
    >
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : messages.length === 0 ? (
        <EmptyState
          className="py-6"
          title={t('clipper.messagesEmptyTitle')}
          description={t('clipper.messagesEmptyDesc')}
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => inputRef.current?.focus()}
            >
              {t('clipper.messagesEmptyAction')}
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-[var(--line-glass)]">
          {messages.map((msg) => (
            <li key={msg.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-xs font-medium text-[var(--fg)]">
                    {msg.authorName}
                  </span>
                  {msg.authorRole === 'artist' && (
                    <Badge tone="hot">{t('clipper.artistBadge')}</Badge>
                  )}
                </div>
                <span className="shrink-0 text-xs text-[var(--fg-3)]">
                  {fmtDate(msg.createdAt)}
                </span>
              </div>
              <p className="mt-1.5 break-words text-sm text-[var(--fg-2)]">{msg.body}</p>
            </li>
          ))}
        </ul>
      )}

      {sendError && (
        <div className="mt-4">
          <ErrorState
            message={sendError}
            onRetry={() => {
              const text = draft.trim();
              if (text) void sendText(text);
              else setSendError(null);
            }}
          />
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex items-center gap-2 border-t border-[var(--line-glass)] pt-4"
      >
        <input
          ref={inputRef}
          type="text"
          aria-label={t('clipper.messagePlaceholder')}
          placeholder={t('clipper.messagePlaceholder')}
          value={draft}
          disabled={isLoading || sending}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)] disabled:opacity-60"
        />
        <Button
          type="submit"
          variant="primary"
          className="h-11 shrink-0 px-3.5"
          disabled={isLoading || sending || !draft.trim()}
          aria-label={t('clipper.messageSend')}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{t('clipper.messageSend')}</span>
        </Button>
      </form>
    </Card>
  );
}
