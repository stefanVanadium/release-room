import { useT } from '../../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, MessageSquare, Play, Square } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router';
import type { Bounty, Hook, Submission, SubmissionComment } from '@rr/shared/types';
import { useClipperHome, useClipperSubmissions, useHooks, useRelease, useSubmitClip } from '../../api';
import { SponsorBadge } from '../bounties/sponsor';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { cx } from '../../components/cx';
import { fmtDate, fmtMoney, fmtNumber, fmtRate, fmtWindow } from '../../components/format';
import { BountyMessagesCard } from './BountyMessagesCard';
import { LeaderboardCard } from './LeaderboardCard';


const CLIP_HOSTS = ['tiktok.com', 'instagram.com', 'youtube.com', 'youtu.be'];

/** Client-side mirror of the backend rule; the server still validates. */
function hostError(raw: string, t: ReturnType<typeof useT>): string | null {
  if (!raw.trim()) return t('clipper.paste');
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return t('clipper.invalid');
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|vm)\./, '');
  const ok = CLIP_HOSTS.some((h) => host === h || host.endsWith('.' + h));
  return ok ? null : t('clipper.host');
}

const statusTone = { submitted: 'warning', approved: 'success', rejected: 'danger' } as const;

function SubmissionRow({ sub }: { sub: Submission & { comments?: SubmissionComment[] } }) {
  const t = useT();

  return (
    <li className="border-b border-[var(--line-glass)] py-3 last:border-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--fg)]">{sub.url.replace(/^https?:\/\/(www\.)?/, '')}</div>
          <div className="text-xs text-[var(--fg-2)]">
            {fmtDate(sub.submittedAt)} · {t('clipper.views', { count: fmtNumber(sub.views) })}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone={statusTone[sub.status]}>{t(`clipper.${sub.status}`)}</Badge>
          <span className="font-mono text-sm tabular-nums text-[var(--fg)]">
            {sub.payout === null ? (
              <span className="text-[var(--fg-2)]">≈ {fmtMoney(sub.estimatedPayout, true)}</span>
            ) : (
              fmtMoney(sub.payout, true)
            )}
          </span>
        </div>
      </div>
      {sub.comments && sub.comments.length > 0 && (
        <ul className="mt-2 space-y-1">
          {sub.comments.map((c) => (
            <li key={c.id} className="flex items-start gap-1.5 text-xs text-[var(--fg-2)]">
              {c.reaction === 'heart' ? (
                <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden="true" />
              ) : (
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden="true" />
              )}
              {c.body && <p className="min-w-0 break-words">{c.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function HookPlayer({ src, hook }: { src: string; hook: Hook }) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!playing) {
      el.pause();
      return;
    }
    if (el.currentTime < hook.startSec || el.currentTime >= hook.endSec) el.currentTime = hook.startSec;
    el.play().catch(() => {
      setFailed(true);
      setPlaying(false);
    });
  }, [playing, hook.startSec, hook.endSec]);

  if (failed) {
    return (
      <p className="text-sm text-ink-muted">
        {t('clipper.window', { window: fmtWindow(hook.startSec, hook.endSec) })}
      </p>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Button
        variant="secondary"
        className="!h-11 w-11 !px-0"
        aria-label={playing ? t('clipper.stop') : t('clipper.play')}
        onClick={() => setPlaying((p) => !p)}
      >
        {playing ? <Square className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
      </Button>
      <div className="text-sm">
        <div className="font-mono font-medium tabular-nums">{fmtWindow(hook.startSec, hook.endSec)}</div>
        <div className="text-xs text-ink-muted">{hook.lyricLine}</div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="none"
        onTimeUpdate={(e) => {
          if (e.currentTarget.currentTime >= hook.endSec) setPlaying(false);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function SubmitForm({
  token,
  bounty,
  exhausted,
  inputRef,
}: {
  token: string;
  bounty: Bounty;
  exhausted: boolean;
  inputRef?: React.RefObject<HTMLInputElement>;
}) {
  const t = useT();
  const submit = useSubmitClip(token);
  const [platform, setPlatform] = useState(bounty.platforms[0]?.platform ?? 'tiktok');
  const [url, setUrl] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched ? hostError(url, t) : null;
  const rate = bounty.platforms.find((p) => p.platform === platform);

  if (exhausted) {
    return (
      <Card title={t('clipper.closed')}>
        <p className="text-sm text-ink-muted">
          {t('clipper.closedDesc')}
        </p>
      </Card>
    );
  }

  const doSubmit = () => {
    setTouched(true);
    if (hostError(url, t) || submit.isPending) return;
    submit.mutate(
      { bountyId: bounty.id, url: url.trim() },
      { onSuccess: () => { setUrl(''); setTouched(false); } },
    );
  };

  return (
    <Card title={t('clipper.sendTitle')}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          doSubmit();
        }}
      >
        <label className="block text-sm">
          <span className="mb-1.5 block text-xs font-medium text-[var(--fg-2)]">{t('clipper.platform')}</span>
          <select
            className="h-11 w-full rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] focus:border-[var(--acc)]"
            value={platform}
            onChange={(e) => setPlatform(e.target.value as typeof platform)}
          >
            {bounty.platforms.map((p) => (
              <option key={p.platform} value={p.platform} className="bg-[var(--bg)] text-[var(--fg)]">
                {p.platform} — {t('clipper.rateViews', { rate: fmtRate(p.ratePer1k) })}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1.5 block text-xs font-medium text-[var(--fg-2)]">{t('clipper.link')}</span>
          <input
            ref={inputRef}
            className={cx(
              'h-11 w-full rounded-xl border bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)]',
              error ? 'border-rose-400' : 'border-[var(--line-glass)]',
            )}
            placeholder="https://tiktok.com/@you/video/..."
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => setTouched(true)}
          />
        </label>
        {error && <p className="text-sm text-rose-400 [[data-theme=light]_&]:text-rose-700">{error}</p>}
        {submit.isError && <ErrorState message={submit.error.message} onRetry={doSubmit} />}
        {submit.isSuccess && submit.data && (
          <p className="text-sm text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
            {t('clipper.sent', { amount: fmtMoney(submit.data.estimatedPayout, true) })}
          </p>
        )}

        <Button type="submit" className="!h-11 w-full" disabled={submit.isPending}>
          {submit.isPending ? t('clipper.sending') : t('clipper.send')}
        </Button>

        {rate && (
          <p className="text-xs text-ink-muted">
            {t('clipper.paidFrom', { views: fmtNumber(rate.minViews), amount: fmtRate(rate.maxPayout) })}
          </p>
        )}
      </form>
    </Card>
  );
}

export function ClipperPage() {
  const t = useT();
  const { token = '' } = useParams();
  const clipInputRef = useRef<HTMLInputElement>(null);
  const [searchParams] = useSearchParams();
  const home = useClipperHome(token);
  const subs = useClipperSubmissions(token);
  const bountyParam = searchParams.get('bounty');
  const bounty = (bountyParam ? home.data?.bounties.find((b) => b.id === bountyParam) : undefined) ?? home.data?.bounties[0];
  const release = useRelease(bounty?.releaseId);
  const hooks = useHooks(bounty?.releaseId);
  const mySubs = (subs.data ?? []).filter((sub) => !bounty || sub.bountyId === bounty.id);
  const hook = useMemo(
    () => hooks.data?.find((h) => h.id === bounty?.hookId) ?? hooks.data?.find((h) => h.chosen) ?? hooks.data?.[0],
    [hooks.data, bounty?.hookId],
  );

  if (home.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-14" />
        <Skeleton className="h-32" />
        <Skeleton className="h-40" />
        <Skeleton className="h-56" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (home.isError) {
    const linkIsDead = /not found|404/i.test(home.error.message);
    return (
      <div className="space-y-4">
        {linkIsDead ? (
          <EmptyState
            title={t('clipper.dead')}
            description={t('clipper.deadDesc')}
          />
        ) : (
          <ErrorState message={home.error.message} onRetry={() => home.refetch()} />
        )}
      </div>
    );
  }

  const exhausted = !bounty || bounty.status !== 'active' || bounty.spent >= bounty.budget;
  const paid = mySubs.filter((s) => s.status === 'approved').reduce((a, s) => a + (s.payout ?? 0), 0);
  const pending = mySubs
    .filter((s) => s.status === 'submitted')
    .reduce((a, s) => a + s.estimatedPayout, 0);
  const myViews = mySubs.reduce((a, s) => a + s.views, 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">{t('clipper.hello', { name: home.data?.clipper.handle ?? '' })}</h1>
        <p className="text-sm text-ink-muted">{t('clipper.instructions')}</p>
      </div>

      {mySubs.length > 0 && (
        <Card title={t('clipper.earnings')}>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t('clipper.clips')}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">{mySubs.length}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t('clipper.viewsLabel')}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">{fmtNumber(myViews)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t('clipper.paid')}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">{fmtMoney(paid, true)}</dd>
              {pending > 0 && (
                <dd className="text-xs text-ink-muted">{t('clipper.waiting', { amount: fmtMoney(pending, true) })}</dd>
              )}
            </div>
          </dl>
        </Card>
      )}

      {bounty ? (
        <Card title={bounty.title}>
          <p className="text-sm text-ink-muted">{bounty.brief}</p>
          {bounty.sponsor && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-[var(--glass-2)] px-3 py-2 text-xs">
              <SponsorBadge sponsor={bounty.sponsor} />
              {bounty.sponsor.requiredMention && (
                <span className="text-ink-muted">
                  {t('clipper.sponsorMention')} <span className="font-medium text-brand">{bounty.sponsor.requiredMention}</span>
                </span>
              )}
            </div>
          )}
          {bounty.rules.length > 0 && (
            <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-ink-muted">
              {bounty.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-ink-muted">
            {bounty.status === 'active' ? t('clipper.ends', { date: fmtDate(bounty.endsAt) }) : t('clipper.closed')}
          </p>
        </Card>
      ) : (
        <Card title={t('clipper.noCampaign')}>
          <p className="text-sm text-ink-muted">{t('clipper.nothing')}</p>
        </Card>
      )}

      <Card title={t('clipper.sound')}>
        {release.isLoading || hooks.isLoading ? (
          <Skeleton className="h-24" />
        ) : release.isError || hooks.isError ? (
          <ErrorState
            message={(release.error ?? hooks.error)?.message}
            onRetry={() => {
              if (release.isError) void release.refetch();
              if (hooks.isError) void hooks.refetch();
            }}
          />
        ) : release.data && hook ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={release.data.coverUrl}
                alt=""
                className="h-14 w-14 rounded object-cover"
                onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{release.data.title}</div>
                <div className="truncate text-xs text-ink-muted">{release.data.artist.name}</div>
              </div>
            </div>
            <HookPlayer src={release.data.audioUrl} hook={hook} />
          </div>
        ) : (
          <EmptyState className="py-6" title={t('clipper.trackUnavailable')} />
        )}
      </Card>

      {bounty && <SubmitForm key={bounty.id} token={token} bounty={bounty} exhausted={exhausted} inputRef={clipInputRef} />}

      <Card title={mySubs.length > 0 ? t('clipper.yourClipsCount', { count: mySubs.length }) : t('clipper.yourClips')}>
        {subs.isLoading ? (
          <Skeleton className="h-20" />
        ) : subs.isError ? (
          <ErrorState message={subs.error.message} onRetry={() => subs.refetch()} />
        ) : mySubs.length === 0 ? (
          <EmptyState title={t('clipper.noneSent')} description={t('clipper.noneDesc')} />
        ) : (
          <ul>
            {mySubs.map((sub) => (
              <SubmissionRow key={sub.id} sub={sub} />
            ))}
          </ul>
        )}
      </Card>

      {bounty && (
        <BountyMessagesCard
          token={token}
          bountyId={bounty.id}
          clipperHandle={home.data?.clipper.handle ?? ''}
        />
      )}

      {bounty && (
        <LeaderboardCard
          token={token}
          bountyId={bounty.id}
          currentHandle={home.data?.clipper.handle ?? ''}
          onSubmitFirstClip={() => {
            clipInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            clipInputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
