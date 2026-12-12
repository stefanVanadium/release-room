import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { fmtDate } from '../../components/format';
import { useT } from '../../lib/i18n';
import { getMockBountyMessages, type BountyMessage } from './engagementMock';

export function BountyMessagesCard({
  bountyId,
  artistName,
  clipperHandle,
}: {
  bountyId: string;
  artistName?: string;
  clipperHandle?: string;
}) {
  const t = useT();
  const [messages, setMessages] = useState<BountyMessage[]>(() =>
    getMockBountyMessages(bountyId, artistName),
  );
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setMessages(getMockBountyMessages(bountyId, artistName));
  }, [bountyId, artistName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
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
  };

  return (
    <Card
      title={t('clipper.messagesTitle')}
      actions={<Badge tone="neutral">{messages.length}</Badge>}
    >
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

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex items-center gap-2 border-t border-[var(--line-glass)] pt-4"
      >
        <input
          type="text"
          aria-label={t('clipper.messagePlaceholder')}
          placeholder={t('clipper.messagePlaceholder')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)]"
        />
        <Button
          type="submit"
          variant="primary"
          className="h-11 shrink-0 px-3.5"
          disabled={!draft.trim()}
          aria-label={t('clipper.messageSend')}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{t('clipper.messageSend')}</span>
        </Button>
      </form>
    </Card>
  );
}
