import { useT, useLang, locale } from '../../lib/i18n';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Bounty, Platform, ReleaseTask, ReportResponse } from '@rr/shared/types';
import { useBounties, useBounty, useHooks, useRelease, useReport, useTimeline, useToggleTask } from '../../api';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { fmtMoney, fmtPercent, fmtTime } from '../../components/format';
import './overview.css';

const CLIP_GRADIENTS = [
  'radial-gradient(circle at 70% 20%, #f0a8d8, #7c3aed 55%, #1e1033)',
  'radial-gradient(circle at 30% 30%, #c9a7ff, #4c1d95 60%, #120a22)',
  'radial-gradient(circle at 60% 70%, #fbcfe8, #a855f7 50%, #1a0f2e)',
  'radial-gradient(circle at 40% 20%, #e9d5ff, #6d28d9 55%, #0f0a1c)',
];

function daysSince(iso: string) {
  const ms = new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

function platformLabel(p: Platform) {
  if (p === 'tiktok') return 'TikTok';
  if (p === 'instagram') return 'Reels';
  return 'Shorts';
}

function buildSparkPath(values: number[]) {
  if (values.length === 0) return { line: 'M0 22 L100 22', area: 'M0 22 L100 22 L100 26 L0 26Z' };
  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * 100;
    const y = 22 - ((v - min) / span) * 19;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const line = `M${coords.join(' L')}`;
  return { line, area: `${line} L100 26 L0 26Z` };
}

function eyebrowText(offset: number, t: ReturnType<typeof useT>) {
  if (offset === 0) return t("overview.live");
  if (offset > 0) return t("overview.dayAfter", { count: offset });
  return t("overview.dayBefore", { count: Math.abs(offset) });
}

function taskDayLabel(task: ReleaseTask, offset: number, t: ReturnType<typeof useT>) {
  if (task.done) return t("overview.checked");
  if (task.offsetDays === offset) return t("overview.today");
  if (task.offsetDays < offset) return t("overview.overdue");
  if (task.offsetDays > 0) return t("overview.day", { count: task.offsetDays });
  if (task.offsetDays === 0) return t("overview.release");
  return t("overview.before", { count: Math.abs(task.offsetDays) });
}

function StatsBar({
  bounty,
  report,
  loading,
  error,
  onRetry,
}: {
  bounty: Bounty;
  report: ReportResponse | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const [lang] = useLang();
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const gradId = useId();

  if (loading) {
    return (
      <section className="ov-stats glass" aria-label={t("overview.campaignStatistics")}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ov-st">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-2 h-8 w-24" />
            <Skeleton className="mt-2 h-3 w-28" />
            <Skeleton className="mt-3 h-6 w-full" />
          </div>
        ))}
      </section>
    );
  }

  if (error) {
    return (
      <div className="mt-8">
        <ErrorState message={error.message} onRetry={onRetry} />
      </div>
    );
  }

  const viewsTotal = report ? report.views.reduce((sum, p) => sum + p.views, 0) : 0;
  const pct = bounty.budget > 0 ? Math.min(100, Math.round((100 * bounty.spent) / bounty.budget)) : 0;
  const viewsSpark = buildSparkPath((report?.views ?? []).map((p) => p.views));
  const streamsSpark = buildSparkPath((report?.streams ?? []).slice(-14).map((p) => p.streams));

  return (
    <section className="ov-stats glass" aria-label={t("overview.campaignStatistics")}>
      <div className="ov-st">
        <div className="ov-st-l">{t("overview.approvedViews")}</div>
        <div className="ov-st-v">{fmtCompact(viewsTotal)}</div>
        <div className="ov-st-h">
          <span className="ov-up">{report?.topClippers.length ?? 0}</span> {t("overview.activeCreators")}
        </div>
        <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--acc)" stopOpacity=".35" />
              <stop offset="1" stopColor="var(--acc)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={viewsSpark.area} fill={`url(#${gradId})`} />
          <path d={viewsSpark.line} fill="none" stroke="var(--acc)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="ov-st">
        <div className="ov-st-l">{t("overview.streamingLift")}</div>
        <div className="ov-st-v">{report ? fmtPercent(report.lift) : '—'}</div>
        <div className="ov-st-h">{t("overview.vsLast28Days")}</div>
        <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
          <path d={streamsSpark.area} fill={`url(#${gradId})`} />
          <path d={streamsSpark.line} fill="none" stroke="var(--acc)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="ov-st">
        <div className="ov-st-l">{t("overview.budgetPaid")}</div>
        <div className="ov-st-v">{fmtMoney(bounty.spent, true)}</div>
        <div className="ov-st-h">
          {t("overview.of")} {fmtMoney(bounty.budget)} · {pct}%
        </div>
        <svg viewBox="0 0 100 26" aria-hidden="true">
          <rect y="14" width="100" height="5" rx="2.5" fill="var(--line-glass)" />
          <rect y="14" width={pct} height="5" rx="2.5" fill="var(--acc)" />
        </svg>
      </div>

      <div className="ov-st">
        <div className="ov-st-l">{t("overview.effectiveCPM")}</div>
        <div className="ov-st-v">{report && report.cpm !== null ? fmtMoney(report.cpm, true) : '—'}</div>
        <div className="ov-st-h">{t("overview.per1000Views")}</div>
        <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 6 L20 9 L40 12 L60 15 L80 18 L100 19" fill="none" stroke="var(--fg-3)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </section>
  );
}

function TopClipsSection({
  bountyId,
  coverUrl,
  report,
  loading,
  error,
  onRetry,
}: {
  bountyId: string;
  coverUrl: string;
  report: ReportResponse | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const [lang] = useLang();
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const top = report?.topClippers.slice(0, 4) ?? [];

  return (
    <section aria-label={t("overview.topClips")}>
      <h2 className="ov-h2">
        {t("overview.topClips")} <Link to={`/bounties/${bountyId}`}>{t("overview.seeAll")}</Link>
      </h2>

      {loading ? (
        <div className="ov-clips">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <Skeleton className="aspect-[4/5] w-full rounded-[14px]" />
              <Skeleton className="mt-2.5 h-4 w-24" />
              <Skeleton className="mt-1 h-3 w-28" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={onRetry} />
      ) : top.length === 0 ? (
        <EmptyState
          title={t("overview.noApprovedClipsYet")}
          description={t("overview.approveTheFirstBountyClipsTo")}
          action={
            <Link to={`/bounties/${bountyId}`} className="ov-btn ov-btn-p">
              {t("overview.openBounty")}
            </Link>
          }
        />
      ) : (
        <div className="ov-clips">
          {top.map((item, idx) => (
            <Link key={item.clipper.id} to={`/bounties/${bountyId}`} className="ov-clip">
              <div className="ov-th" style={{ background: CLIP_GRADIENTS[idx % CLIP_GRADIENTS.length] }}>
                <img src={coverUrl} alt="" className="ov-th-img" loading={idx < 2 ? "eager" : "lazy"} fetchPriority={idx === 0 ? "high" : undefined} />
                <span className="ov-th-rk">#{idx + 1}</span>
                <span className="ov-th-v">{fmtCompact(item.views)}</span>
              </div>
              <b>{item.clipper.handle}</b>
              <span className="ov-clip-meta">
                {platformLabel(item.clipper.platform)} · {fmtMoney(item.payout, true)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function TodaySection({ offset }: { offset: number }) {
  const [lang] = useLang();
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const timeline = useTimeline();
  const toggleTask = useToggleTask();

  const tasks = (timeline.data ?? [])
    .slice()
    .sort((a, b) => Number(a.done) - Number(b.done) || a.offsetDays - b.offsetDays)
    .slice(0, 4);

  return (
    <section aria-label={t("overview.today")}>
      <h2 className="ov-h2">
        {t("overview.today")} <Link to="/timeline">{t('nav.timeline')}</Link>
      </h2>

      {timeline.isLoading ? (
        <div className="ov-list glass py-3 space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : timeline.isError ? (
        <ErrorState message={timeline.error.message} onRetry={() => void timeline.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState title={t("overview.noTimelineTasks")} description={t("overview.addReleaseStepsOnTheTimeline")} />
      ) : (
        <div className="ov-list glass">
          {tasks.map((task) => {
            const isNow = !task.done && task.offsetDays <= offset;
            return (
              <div key={task.id} className={`ov-it${isNow ? ' ov-now' : ''}`}>
                <button
                  type="button"
                  className="ov-ck"
                  aria-pressed={task.done}
                  aria-label={task.done ? t("overview.uncheck", { title: task.title }) : t("overview.check", { title: task.title })}
                  disabled={toggleTask.isPending}
                  onClick={() => toggleTask.mutate(task.id)}
                >
                  {task.done && (
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M2 6.5L4.8 9.2L10 3.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
                <span className={task.done ? 'ov-it-done' : undefined}>{task.title}</span>
                <span className="ov-it-day">{taskDayLabel(task, offset, t)}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ActiveCampaignSections({
  bounty,
  coverUrl,
}: {
  bounty: Bounty;
  coverUrl: string;
}) {
  const report = useReport(bounty.id);

  return (
    <>
      <StatsBar
        bounty={bounty}
        report={report.data}
        loading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
      />
      <TopClipsSection
        bountyId={bounty.id}
        coverUrl={coverUrl}
        report={report.data}
        loading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
      />
    </>
  );
}

function ActiveHeroLead({ bounty }: { bounty: Bounty }) {
  const [lang] = useLang();
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const report = useReport(bounty.id);
  const detail = useBounty(bounty.id);

  const viewsTotal = report.data ? report.data.views.reduce((s, p) => s + p.views, 0) : null;
  const pendingCount = detail.data ? detail.data.submissions.filter((s) => s.status === 'submitted').length : null;
  const days = report.data?.views.length ?? 0;

  return (
    <p className="ov-lead">
      {viewsTotal !== null ? (
        <>
          <b>{fmtCompact(viewsTotal)} {t("overview.views")}</b> {t("overview.approved")}{days > 0 ? t("overview.inDays", { count: days }) : ''}
          {report.data?.lift !== null && report.data?.lift !== undefined ? (
            <>
              {' '}
              {t("overview.and")} <b>{fmtPercent(report.data.lift)}</b> {t('overview.streaming')}
            </>
          ) : (
            '.'
          )}
        </>
      ) : (
        <>{t("overview.activeCampaign", { title: bounty.title })}</>
      )}
      {pendingCount !== null && pendingCount > 0 ? t("overview.pending", { count: pendingCount }) : ''}
    </p>
  );
}

export function OverviewPage() {
  const [lang] = useLang();
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const release = useRelease();
  const hooks = useHooks();
  const bounties = useBounties();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  const chosen = hooks.data?.find((h) => h.chosen) ?? hooks.data?.[0] ?? null;
  const active = bounties.data?.find((b) => b.status === 'active') ?? null;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !chosen) return;
    const onTime = () => {
      if (audio.currentTime >= chosen.endSec) {
        audio.pause();
        setPlaying(false);
      }
    };
    const onEnded = () => setPlaying(false);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, [chosen]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !chosen) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.currentTime = chosen.startSec;
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const loading = release.isLoading || hooks.isLoading || bounties.isLoading;
  const error = release.error ?? hooks.error ?? bounties.error;
  const retry = () => {
    if (release.isError) void release.refetch();
    if (hooks.isError) void hooks.refetch();
    if (bounties.isError) void bounties.refetch();
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="ov-hero">
          <div className="ov-hero-copy space-y-3">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-12 w-80" />
            <Skeleton className="h-5 w-96" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-10 w-40 rounded-full" />
              <Skeleton className="h-10 w-36 rounded-full" />
            </div>
          </div>
          <Skeleton className="ov-art" />
        </div>
        <Skeleton className="h-32 rounded-[18px]" />
        <div className="ov-clips">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-[14px]" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={retry} />;
  }

  if (!release.data) {
    return <EmptyState title={t("overview.noRelease")} description={t("overview.runDevResetThenDevStart")} />;
  }

  const offset = daysSince(release.data.releaseDate);

  return (
    <div>
      {release.data.audioUrl && <audio ref={audioRef} src={release.data.audioUrl} preload="none" />}

      <section className="ov-hero">
        <div className="ov-hero-copy">
          <div className="ov-eyebrow">
            <span className="ov-pulse" />
            {eyebrowText(offset, t)}
          </div>
          <h1 className="ov-h1">
            {release.data.title} <span>{active ? t("overview.growing") : t("overview.ready")}</span>
          </h1>
          {active ? (
            <ActiveHeroLead bounty={active} />
          ) : (
            <p className="ov-lead">
              {t("overview.readyLead", { title: release.data.title, artist: release.data.artist.name })}
            </p>
          )}
          <div className="ov-act">
            {active ? (
              <Link to={`/bounties/${active.id}`} className="ov-btn ov-btn-p">
                {t("overview.reviewClips")}
              </Link>
            ) : (
              <Link to="/bounties/new" className="ov-btn ov-btn-p">
                {t("overview.launchBounty")}
              </Link>
            )}
            <Link to="/hooks" className="ov-btn">
              {t('shared.hookStudio')}
            </Link>
          </div>
        </div>

        <div className="ov-art">
          <img src={release.data.coverUrl} alt={release.data.title} className="ov-art-img" fetchPriority="high" />
          {chosen && (
            <button
              type="button"
              className="ov-play glass"
              onClick={togglePlay}
            >
              <span className="sr-only">
                {playing ? t("overview.pauseHookPreview") : t("overview.playHook", { time: fmtTime(chosen.startSec) })} —{" "}
              </span>
              <div className="ov-play-meta">
                <b>Hook {fmtTime(chosen.startSec)}</b>
                <span>„{chosen.lyricLine}”</span>
              </div>
              <div className="ov-bars" data-paused={!playing} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
            </button>
          )}
        </div>
      </section>

      {active ? (
        <ActiveCampaignSections bounty={active} coverUrl={release.data.coverUrl} />
      ) : (
        <div className="mt-10">
          <EmptyState
            title={t("overview.noActiveCampaign")}
            description={
              chosen
                ? t("overview.startHook", { time: fmtTime(chosen.startSec) })
                : t("overview.chooseAHookInHookStudio")
            }
            action={
              <Link to="/bounties/new" className="ov-btn ov-btn-p">
                {t("overview.launchBounty")}
              </Link>
            }
          />
        </div>
      )}

      <TodaySection offset={offset} />
    </div>
  );
}
