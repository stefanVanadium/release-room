import { useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { useClipperMessages, usePostClipperMessage } from '../../api';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtDate } from '../../components/format';
import { useT } from '../../lib/i18n';

export function BountyMessagesCard({
  token,
  bountyId,
  clipperHandle: _clipperHandle,
}: {
  token: string;
  bountyId: string;
  clipperHandle?: string;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesQuery = useClipperMessages(token, bountyId);
  const postMessage = usePostClipperMessage(token, bountyId);
  const [draft, setDraft] = useState('');

  const messages = messagesQuery.data ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || postMessage.isPending) return;
    postMessage.mutate(text, {
      onSuccess: () => setDraft(''),
    });
  };

  return (
    <Card
      title={t('clipper.messagesTitle')}
      actions={<Badge tone="neutral">{messagesQuery.isLoading ? '—' : messages.length}</Badge>}
    >
      {messagesQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : messagesQuery.isError ? (
        <ErrorState message={messagesQuery.error.message} onRetry={() => messagesQuery.refetch()} />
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

      {postMessage.isError && (
        <div className="mt-4">
          <ErrorState
            message={postMessage.error.message}
            onRetry={() => {
              const text = draft.trim();
              if (text) {
                postMessage.mutate(text, { onSuccess: () => setDraft('') });
              } else {
                postMessage.reset();
              }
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
          disabled={messagesQuery.isLoading || postMessage.isPending}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)] disabled:opacity-60"
        />
        <Button
          type="submit"
          variant="primary"
          className="!h-11 shrink-0 px-3.5"
          disabled={messagesQuery.isLoading || postMessage.isPending || !draft.trim()}
          aria-label={t('clipper.messageSend')}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{t('clipper.messageSend')}</span>
        </Button>
      </form>
    </Card>
  );
}
