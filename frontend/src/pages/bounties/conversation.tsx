import { useState } from 'react';
import type { BountyMessage, SubmissionComment } from '@rr/shared/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLang, useT } from '../../lib/i18n';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';

async function request<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`/api${path}`, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const inputClass = 'w-full rounded-lg border border-line bg-[var(--glass-2)] px-3 py-2 text-sm text-ink';

export function BountyConversation({ bountyId }: { bountyId: string }) {
  const [lang] = useLang();
  const t = useT();
  const ro = lang === 'ro';
  const [body, setBody] = useState('');
  const qc = useQueryClient();
  const key = ['bounty-messages', bountyId];
  const messages = useQuery({ queryKey: key, queryFn: () => request<BountyMessage[]>(`/bounties/${bountyId}/messages`), refetchInterval: 10_000 });
  const send = useMutation({
    mutationFn: (text: string) => request<BountyMessage>(`/bounties/${bountyId}/messages`, { body: text }),
    onSuccess: () => { setBody(''); return qc.invalidateQueries({ queryKey: key }); },
  });
  return (
    <Card title={ro ? 'Mesaje' : 'Messages'}>
      {messages.isLoading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : messages.isError ? (
        <ErrorState
          message={messages.error instanceof Error ? messages.error.message : t('conversation.loadError')}
          onRetry={() => void messages.refetch()}
        />
      ) : messages.data?.length === 0 ? (
        <EmptyState
          className="py-6"
          title={t('conversation.emptyTitle')}
          description={t('conversation.emptyDesc')}
        />
      ) : (
        !!messages.data?.length && (
          <ul className="max-h-80 space-y-3 overflow-y-auto">
            {messages.data.map((message) => (
              <li key={message.id} className="rounded-lg bg-[var(--glass-2)] p-3 text-sm">
                <div className="flex flex-wrap gap-x-2 text-xs text-ink-muted">
                  <strong className="text-ink">{message.authorName}</strong>
                  <span>{message.authorRole === 'artist' ? 'Artist' : 'Creator'}</span>
                  <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString(lang)}</time>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words">{message.body}</p>
              </li>
            ))}
          </ul>
        )
      )}
      <form className="mt-3 flex items-stretch gap-2" onSubmit={(event) => { event.preventDefault(); if (body.trim()) send.mutate(body.trim()); }}>
        <label className="flex min-w-0 flex-1"><span className="sr-only">{ro ? 'Mesaj' : 'Message'}</span><textarea className={`${inputClass} block w-full`} rows={2} maxLength={2000} disabled={send.isPending} value={body} onChange={(event) => setBody(event.target.value)} placeholder={ro ? 'Scrie un mesaj…' : 'Write a message…'} /></label>
        <Button type="submit" className="h-auto self-stretch px-5" disabled={!body.trim() || send.isPending}>{send.isPending ? (ro ? 'Se trimite…' : 'Sending…') : (ro ? 'Trimite' : 'Send')}</Button>
      </form>
      {send.isError && (
        <div className="mt-3">
          <ErrorState
            message={send.error instanceof Error ? send.error.message : t('conversation.sendError')}
            onRetry={() => {
              if (body.trim()) send.mutate(body.trim());
              else send.reset();
            }}
          />
        </div>
      )}
    </Card>
  );
}

export function ClipFeedback({ submissionId, bountyId, comments = [] }: { submissionId: string; bountyId: string; comments?: SubmissionComment[] }) {
  const [lang] = useLang();
  const ro = lang === 'ro';
  const [body, setBody] = useState('');
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: (payload: { body?: string; reaction?: 'heart' }) => request(`/submissions/${submissionId}/comments`, payload),
    onSuccess: (_, payload) => { if (payload.body) setBody(''); return qc.invalidateQueries({ queryKey: ['bounty', bountyId] }); },
  });
  return (
    <details className="min-w-52 text-left text-sm">
      <summary className="cursor-pointer text-brand">Feedback ({comments.length})</summary>
      {comments.length === 0 ? <p className="mt-2 text-xs text-ink-muted">{ro ? 'Niciun feedback încă.' : 'No feedback yet.'}</p> : <ul className="mt-2 space-y-2">{comments.map((comment) => <li key={comment.id} className="whitespace-normal break-words text-xs"><time className="text-ink-muted" dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString(lang)}</time>{comment.reaction === 'heart' && ' ❤️'}{comment.body && <p className="whitespace-pre-wrap">{comment.body}</p>}</li>)}</ul>}
      <form className="mt-2 space-y-2" onSubmit={(event) => { event.preventDefault(); if (body.trim()) send.mutate({ body: body.trim() }); }}>
        <label><span className="sr-only">{ro ? 'Comentariu' : 'Comment'}</span><textarea className={inputClass} rows={2} maxLength={2000} disabled={send.isPending} value={body} onChange={(event) => setBody(event.target.value)} placeholder={ro ? 'Scrie un comentariu…' : 'Write a comment…'} /></label>
        <div className="flex gap-2"><Button type="submit" className="h-8 px-3" disabled={!body.trim() || send.isPending}>{send.isPending ? (ro ? 'Se trimite…' : 'Sending…') : (ro ? 'Trimite' : 'Send')}</Button><Button type="button" variant="secondary" className="h-8 px-3" disabled={send.isPending} onClick={() => send.mutate({ reaction: 'heart' })} aria-label={ro ? 'Trimite o inimă' : 'Send a heart'}>❤️</Button></div>
      </form>
      {send.isError && <p role="alert" className="mt-2 text-xs text-rose-500">{ro ? 'Feedbackul nu a putut fi trimis.' : 'Could not send feedback.'}</p>}
    </details>
  );
}
