import { useT } from '../../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertTriangle, ArrowLeft, Check, Copy, ExternalLink, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { BountyDetailResponse, SubmissionStatus, SubmissionWithClipper } from '@rr/shared/types';
import { useBounty, useHooks, useRelease, useReviewSubmission } from '../../api';
import { Badge } from '../../components/Badge';
import { Button, ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { Table, type Column } from '../../components/Table';

import { fmtCompact, fmtDate, fmtMoney, fmtNumber, fmtWindow } from '../../components/format';
import { buildBountySoundsFromHooks, resolveBountySounds, resolveBySound, type BountySound, type BountyWithSounds, type SoundStat } from './sounds';
import { SponsorBadge, sponsorSplit, type BountySponsor } from './sponsor';
import { PLATFORM_LABEL } from './wizard/fields';
import { BountyConversation, ClipFeedback } from './conversation';

type BountyDetailExtended = BountyDetailResponse & Pick<BountyWithSounds, 'sounds' | 'stats'> & {
  sponsor?: BountySponsor;
};

type Filter = 'all' | SubmissionStatus | 'flagged';

const STATUS_TONE: Record<SubmissionStatus, 'warning' | 'success' | 'danger'> = {
  submitted: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function BountyDetailPage() {
  const t = useT();
  const { id = '' } = useParams();
  const bounty = useBounty(id);
  const release = useRelease(bounty.data?.releaseId);
  const hooks = useHooks(bounty.data?.releaseId);
  const review = useReviewSubmission();
  const [filter, setFilter] = useState<Filter>('all');
  const [copied, setCopied] = useState(false);
  const [undo, setUndo] = useState<{ submission: SubmissionWithClipper; previous: SubmissionStatus; next: 'approved' | 'rejected' } | null>(null);

  const rows: SubmissionWithClipper[] = useMemo(() => bounty.data?.submissions ?? [], [bounty.data]);
  const filtered = rows.filter((s) =>
    filter === 'all' ? true : filter === 'flagged' ? s.flagged : s.status === filter,
  );

  if (bounty.isLoading) {
    return (
      <div className="min-w-0 space-y-6" aria-busy="true">
        <Skeleton className="h-10 w-32 rounded-full" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }
  if (bounty.isError || !bounty.data) {
    return (
      <ErrorState
        message={bounty.error?.message}
        onRetry={() => void bounty.refetch()}
      />
    );
  }
  const b = bounty.data as BountyDetailExtended;
  const split = b.sponsor ? sponsorSplit(b.budget, b.sponsor) : null;
  // Bounties launched without sounds (e.g. from Copilot) fall back to the release's own hooks, not the demo mock.
  const sameRelease = release.data?.id === b.releaseId;
  // shortcut: bounties saved before 13.12 08:00 stored the Neon Hearts demo sounds for any track; treat those as missing.
  const storedSounds = b.sounds?.length && !(release.data && b.sounds.every((s) => !s.title.startsWith(release.data.title))) ? b.sounds : undefined;
  const sounds = storedSounds || !sameRelease ? resolveBountySounds(b, release.data?.audioUrl) : buildBountySoundsFromHooks(hooks.data, release.data);
  const bySound = resolveBySound(sounds, b.stats?.bySound);

  const approved = rows.filter((s) => s.status === 'approved');
  const totalViews = rows.reduce((n, s) => n + s.views, 0);
  const pending = rows.filter((s) => s.status === 'submitted').length;
  const flagged = rows.filter((s) => s.flagged).length;
  const clipperToken = b.submissions.find((s) => s.clipper.token)?.clipper.token ?? b.demoClipperToken;
  const clipperPath = clipperToken ? `/c/${encodeURIComponent(clipperToken)}?bounty=${encodeURIComponent(b.id)}` : null;

  const setStatus = (s: SubmissionWithClipper, status: SubmissionStatus) => {
    const next = status === 'submitted' ? 'rejected' : status;
    setUndo({ submission: s, previous: s.status, next });
    review.mutate({ id: s.id, status: next });
  };

  const columns: Column<SubmissionWithClipper>[] = [
    {
      key: 'clipper',
      header: t('detail.clipper'),
      render: (s) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="truncate">@{s.clipper.handle}</span>
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              aria-label={t('detail.openBy', { name: s.clipper.handle })}
              title={t('detail.open')}
              className="shrink-0 text-[var(--acc)] hover:opacity-80"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
          <div className="text-xs text-ink-muted">{t('detail.followers', { count: fmtCompact(s.clipper.followers) })}</div>
        </div>
      ),
    },
    { key: 'platform', header: t('detail.platform'), render: (s) => <Badge>{PLATFORM_LABEL[s.platform]}</Badge> },
    { key: 'views', header: t('detail.views'), align: 'right', render: (s) => fmtCompact(s.views) },
    {
      key: 'bot',
      header: 'Bot',
      align: 'right',
      render: (s) =>
        s.flagged ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-rose-300 [[data-theme='light']_&]:text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {s.botScore}
          </span>
        ) : (
          <span className="text-ink-muted">{s.botScore}</span>
        ),
    },
    {
      key: 'status',
      header: t('detail.status'),
      render: (s) => <Badge tone={STATUS_TONE[s.status]}>{t(`detail.${s.status}`)}</Badge>,
    },
    {
      key: 'payout',
      header: t('detail.payout'),
      align: 'right',
      className: 'whitespace-nowrap',
      render: (s) => {
        // approved below minViews pays 0 — say "not qualified" instead of looking like we paid nothing
        if (s.payout === 0) return <span title={t('detail.underMin')} className="whitespace-nowrap text-ink-muted">{t('detail.belowMinimumShort')}</span>;
        if (s.payout !== null) return fmtMoney(s.payout, true);
        return <span className="whitespace-nowrap text-ink-muted">≈ {fmtMoney(s.estimatedPayout, true)}</span>;
      },
    },
    {
      key: 'feedback',
      header: 'Feedback',
      render: (s) => <ClipFeedback submissionId={s.id} bountyId={id} comments={s.comments} />,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      className: 'whitespace-nowrap',
      render: (s) => s.status === 'approved' ? (
        <Check className="ml-auto h-4 w-4 text-emerald-400 [[data-theme='light']_&]:text-emerald-600" aria-label={t('detail.approved')} />
      ) : (
        <div className="flex flex-nowrap justify-end gap-1">
          <Button
            variant="secondary"
            className="h-8 px-2"
            disabled={review.isPending}
            onClick={() => setStatus(s, 'approved')}
            aria-label={t('detail.approveBy', { name: s.clipper.handle })}
          >
            <Check className="h-4 w-4" aria-hidden="true" /> {t('detail.approve')}
          </Button>
          {s.status !== 'rejected' && (
            <Button
              variant="ghost"
              className="h-8 px-2 text-rose-300 [[data-theme='light']_&]:text-rose-700"
              disabled={review.isPending}
              onClick={() => setStatus(s, 'rejected')}
              aria-label={t('detail.rejectBy', { name: s.clipper.handle })}
            >
              <X className="h-4 w-4" aria-hidden="true" /> {t('detail.reject')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const renderColumn = (key: string, submission: SubmissionWithClipper) =>
    columns.find((column) => column.key === key)!.render(submission);

  return (
    <div className="min-w-0 space-y-6">
      <ButtonLink to="/bounties" variant="secondary">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('bounties.heading')}
      </ButtonLink>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-ink-muted">{t('detail.ends', { status: t(`bounties.${b.status}`), date: fmtDate(b.endsAt) })}</span>
            {b.sponsor && <SponsorBadge sponsor={b.sponsor} />}
          </div>
          <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">{b.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/bounties/${b.id}/report`} variant="secondary">{t('detail.report')}</ButtonLink>
        </div>
      </div>
      <p className="max-w-3xl text-sm text-ink-muted">{b.brief}</p>

      {clipperPath && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[var(--glass-2)] px-4 py-2.5 text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-ink-muted">{t('detail.clipperLink')}</span>
          <Link to={clipperPath} className="truncate font-mono text-xs text-brand hover:underline">
            {clipperPath}
          </Link>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="h-8 shrink-0 px-3 text-xs"
          onClick={async () => {
            if (!navigator.clipboard) return;
            try {
              await navigator.clipboard.writeText(`${window.location.origin}${clipperPath}`);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? t('detail.copied') : t('detail.copy')}
        </Button>
      </div>}

      {b.platforms.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {b.platforms.map((p) => (
            <Badge key={p.platform} tone="neutral">
              {t('detail.rateMinViews', {
                platform: PLATFORM_LABEL[p.platform],
                rate: fmtMoney(p.ratePer1k, true),
                minViews: fmtCompact(p.minViews),
              })}
            </Badge>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={t('detail.budgetSpent')}
          value={fmtMoney(b.spent, true)}
          hint={
            split ? (
              <span className="tabular-nums">
                {t('detail.of', { amount: fmtMoney(b.budget) })} ·{' '}
                {t('sponsor.budgetSplit', {
                  artist: fmtMoney(split.artistBudget),
                  brand: fmtMoney(split.brandBudget),
                })}
              </span>
            ) : (
              t('detail.of', { amount: fmtMoney(b.budget) })
            )
          }
        />
        <Kpi label={t('detail.approved')} value={fmtNumber(approved.length)} hint={t('detail.waiting', { count: fmtNumber(pending) })} />
        <Kpi
          label={t('detail.viewsAll')}
          value={fmtCompact(totalViews)}
          hint={
            b.platforms.length > 0
              ? t('detail.minViews', {
                  count: (() => {
                    const mins = b.platforms.map((p) => p.minViews);
                    const lo = Math.min(...mins);
                    const hi = Math.max(...mins);
                    return lo === hi ? fmtCompact(lo) : `${fmtCompact(lo)}–${fmtCompact(hi)}`;
                  })(),
                })
              : undefined
          }
        />
        <Kpi label={t('detail.flagged')} value={fmtNumber(flagged)} hint={flagged ? t('detail.reviewBefore') : t('detail.none')} />
      </div>

      {b.sponsor && split && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-[var(--glass-2)] px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              {t('sponsor.artist')} <strong className="font-semibold">{fmtMoney(split.artistBudget)}</strong>
            </span>
            <span className="text-ink-muted">+</span>
            <span>
              {t('sponsor.brandWithName', { name: b.sponsor.name })}{' '}
              <strong className="font-semibold">{fmtMoney(split.brandBudget)}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-ink-muted">{t('sponsor.requiredMention')}</span>
            <Badge tone="brand">{b.sponsor.requiredMention}</Badge>
          </div>
        </div>
      )}

      {b.youtubeUrl && (
        <Card className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {release.data?.coverUrl && (
                <img
                  src={release.data.coverUrl}
                  alt={release.data.title}
                  className="h-12 w-12 shrink-0 rounded-lg border border-line object-cover"
                />
              )}
              <div className="min-w-0">
                <div className="truncate font-semibold text-[var(--fg)]">{release.data?.title ?? b.title}</div>
                {release.data?.artist?.name && (
                  <div className="truncate text-xs text-ink-muted">{release.data.artist.name}</div>
                )}
              </div>
            </div>
            <a
              href={b.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-[var(--glass-2)] px-3 text-sm font-medium text-[var(--fg)] transition hover:bg-[var(--glass)]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {t('detail.listenOnYoutube')}
            </a>
          </div>
        </Card>
      )}

      <BountySoundsCard sounds={sounds} bySound={bySound} />

      {review.isError && <ErrorState message={review.error.message} onRetry={() => review.reset()} />}

      {undo && !review.isPending && !review.isError && (
        <div className="flex items-center justify-between gap-3 surface rounded-xl border border-line px-4 py-3 text-sm">
          <span>
            {t('detail.changed', { name: undo.submission.clipper.handle, status: t(`detail.${undo.next}`) })}
          </span>
          <Button
            variant="ghost"
            className="h-8"
            onClick={() => {
              review.mutate({ id: undo.submission.id, status: undo.previous === 'submitted' ? 'rejected' : undo.previous });
              setUndo(null);
            }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('detail.undo')}
          </Button>
        </div>
      )}

      <Card
        title={t('detail.clips')}
        className="min-w-0 [&>header]:flex-wrap [&>header]:py-2"
        actions={
          <div role="group" aria-label={t('detail.filter')} className="flex flex-wrap gap-1">
            {(['all', 'submitted', 'approved', 'rejected', 'flagged'] as Filter[]).map((f) => (
              <button
                type="button"
                key={t(`detail.${f}`)}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`h-8 rounded-full px-3 text-xs ${filter === f ? 'bg-brand-soft font-medium text-brand' : 'text-ink-muted hover:bg-[var(--glass-2)]'}`}
              >
                {t(`detail.${f}`)}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title={t('detail.empty')} description={rows.length === 0 ? t('detail.emptyDesc') : t('detail.noMatch')} />
        ) : (
          <>
            <div className="hidden min-w-0 overflow-x-auto lg:block"><Table columns={columns} rows={filtered} rowKey={(s) => s.id} /></div>
            <div className="space-y-3 lg:hidden">
              {filtered.map((s) => (
                <div key={s.id} className="min-w-0 space-y-3 rounded-xl border border-line bg-[var(--glass-2)] p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    {renderColumn('clipper', s)} {renderColumn('platform', s)}
                  </div>
                  <dl className="grid grid-cols-2 gap-2">
                    {columns.filter((column) => ['views', 'bot', 'status', 'payout'].includes(column.key)).map((column) => (
                      <div key={column.key} className="min-w-0">
                        <dt className="text-xs text-ink-muted">{column.header}</dt>
                        <dd>{column.render(s)}</dd>
                      </div>
                    ))}
                  </dl>
                  {renderColumn('feedback', s)}
                  {renderColumn('actions', s)}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
      <BountyConversation key={id} bountyId={id} />
    </div>
  );
}

function BountySoundsCard({
  sounds,
  bySound,
}: {
  sounds: BountySound[];
  bySound: Record<string, SoundStat>;
}) {
  const t = useT();
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSoundIdRef = useRef<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeSrc, setActiveSrc] = useState<string | undefined>(sounds[0]?.previewUrl);

  useEffect(() => () => audioRef.current?.pause(), []);

  const togglePlay = (sound: BountySound) => {
    const el = audioRef.current;
    if (!el) return;
    if (playingId === sound.id) {
      el.pause();
      setPlayingId(null);
      return;
    }
    const startSec = sound.startSec ?? 0;
    const srcChanged = activeSrc !== sound.previewUrl;
    if (srcChanged) {
      setActiveSrc(sound.previewUrl);
      el.src = sound.previewUrl;
    }
    const needsSeek =
      srcChanged ||
      lastSoundIdRef.current !== sound.id ||
      (sound.endSec != null && el.currentTime >= sound.endSec);
    lastSoundIdRef.current = sound.id;
    setPlayingId(sound.id);
    if (needsSeek && (srcChanged || el.readyState < 1)) {
      const onMeta = () => {
        el.removeEventListener('loadedmetadata', onMeta);
        el.currentTime = startSec;
        el.play().catch(() => setPlayingId(null));
      };
      el.addEventListener('loadedmetadata', onMeta);
      el.load();
    } else {
      if (needsSeek) el.currentTime = startSec;
      el.play().catch(() => setPlayingId(null));
    }
  };

  return (
    <Card
      title={t('sounds.title')}
      actions={
        <span className="text-xs text-ink-muted tabular-nums">
          {sounds.length === 1
            ? t('sounds.countOne', { count: sounds.length })
            : t('sounds.count', { count: sounds.length })}
        </span>
      }
    >
      <audio
        ref={audioRef}
        src={activeSrc}
        preload="none"
        onEnded={() => setPlayingId(null)}
        onTimeUpdate={(e) => {
          const active = sounds.find((s) => s.id === playingId);
          if (active?.endSec != null && e.currentTarget.currentTime >= active.endSec) {
            e.currentTarget.pause();
            setPlayingId(null);
          }
        }}
      />
      {sounds.length === 0 ? (
        <EmptyState
          className="py-6"
          title={t('sounds.emptyTitle')}
          description={t('sounds.emptyDesc')}
        />
      ) : (
        <div className="space-y-2">
          {sounds.map((sound) => {
            const stat = bySound[sound.id] ?? { clips: 0, views: 0 };
            const isPlaying = playingId === sound.id;
            return (
              <div
                key={sound.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-[var(--glass-2)] px-3 py-2.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!h-8 !w-8 shrink-0 rounded-full !px-0"
                    onClick={() => togglePlay(sound)}
                    aria-label={isPlaying ? t('sounds.pause', { title: sound.title }) : t('sounds.play', { title: sound.title })}
                    aria-pressed={isPlaying}
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
                  </Button>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--fg)]">{sound.title}</div>
                    <div className="truncate text-xs text-ink-muted">
                      {sound.artist}
                      {sound.startSec != null && sound.endSec != null && (
                        <> · <span className="font-mono tabular-nums">{fmtWindow(sound.startSec, sound.endSec)}</span></>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-xs tabular-nums">
                  <span>
                    <strong className="font-semibold text-[var(--fg)]">{fmtNumber(stat.clips)}</strong>{' '}
                    <span className="text-ink-muted">{t('sounds.clips')}</span>
                  </span>
                  <span>
                    <strong className="font-semibold text-[var(--fg)]">{fmtCompact(stat.views)}</strong>{' '}
                    <span className="text-ink-muted">{t('sounds.views')}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
