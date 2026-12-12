import { useT, useLang, locale } from '../../lib/i18n';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { useParams } from 'react-router';
import {
  Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { BountyDetailResponse, BountyStatus, ReportResponse, StreamPoint } from '@rr/shared/types';
import { useBounty, useReport } from '../../api';
import { Badge } from '../../components/Badge';
import { Button, ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Kpi } from '../../components/Kpi';
import { Skeleton } from '../../components/Skeleton';
import { Table } from '../../components/Table';
import { chart, fmtMoney, fmtPercent } from '../../components/format';
import { resolveBountySounds, resolveBySound, type BountyWithSounds, type SoundStat } from '../bounties/sounds';
import { SponsorBadge, type BountySponsor } from '../bounties/sponsor';
import { buildReportCsv, downloadReportCsv } from './exportCsv';

type BountyDetailExtended = BountyDetailResponse & Pick<BountyWithSounds, 'sounds' | 'stats'> & { sponsor?: BountySponsor };
type ReportSponsorImpact = { clipCount: number; views: number };
type ReportExtended = ReportResponse & {
  sponsor?: ReportSponsorImpact;
  stats?: { bySound?: Record<string, SoundStat> };
};

const axis = { fontSize: 11, fill: 'var(--fg)' } as const;

const tooltipContentStyle = {
  backgroundColor: 'rgb(var(--surface) / 0.96)',
  border: '1px solid var(--edge)',
  borderRadius: '0.75rem',
  boxShadow: '0 10px 30px -10px rgba(0, 0, 0, 0.45)',
  color: 'var(--fg)',
  backdropFilter: 'blur(12px)',
};
const tooltipLabelStyle = { color: 'var(--fg-2)', marginBottom: 2 };
const tooltipItemStyle = { color: 'var(--fg)', fontWeight: 600 };

const STATUS_TONE: Record<BountyStatus, 'neutral' | 'success' | 'warning'> = {
  draft: 'neutral',
  active: 'success',
  ended: 'warning',
};

/** Daily average of the 28 points before bountyStart — the flat line the lift is measured against. */
function baselineAvg(streams: StreamPoint[], startsAt: string): number | null {
  const start = startsAt.slice(0, 10);
  const before = streams.filter((p) => p.date < start).slice(-28);
  if (before.length === 0) return null;
  return before.reduce((a, p) => a + p.streams, 0) / before.length;
}

export function ReportPage() {
  const [lang] = useLang();
  const fmtNumber = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' });

  const t = useT();
  const { id = '' } = useParams();
  const report = useReport(id);
  const bounty = useBounty(id);

  const bountyData = bounty.data as BountyDetailExtended | undefined;
  const reportData = report.data as ReportExtended | undefined;
  const sponsor = bountyData?.sponsor;
  const reportSponsor = reportData?.sponsor;
  const approvedSubmissions = (bountyData?.submissions ?? []).filter((s) => s.status === 'approved');
  const sponsorClipCount = reportSponsor?.clipCount ?? approvedSubmissions.length;
  const sponsorViews = reportSponsor?.views ?? approvedSubmissions.reduce((sum, s) => sum + s.views, 0);
  const sounds = resolveBountySounds(bountyData);
  const bySound = resolveBySound(sounds, reportData?.stats?.bySound ?? bountyData?.stats?.bySound);
  const soundRows = sounds.map((sound) => {
    const stat = bySound[sound.id] ?? { clips: 0, views: 0 };
    return { sound, ...stat };
  });
  const soundTotalViews = soundRows.reduce((sum, row) => sum + row.views, 0);

  const views = report.data?.views ?? [];
  const streams = report.data?.streams ?? [];
  const cpm = report.data?.cpm ?? null;
  const topClippers = report.data?.topClippers ?? [];
  const totalViews = views.reduce((a, p) => a + p.views, 0);
  const startsAt = bounty.data?.startsAt ?? '';
  const base = startsAt ? baselineAvg(streams, startsAt) : null;
  const lift = report.data?.lift ?? null;
  const startLabel = startsAt ? startsAt.slice(0, 10) : '';
  const budgetPct = bounty.data && bounty.data.budget > 0 ? Math.round((100 * bounty.data.spent) / bounty.data.budget) : null;

  const clipperHandles: Record<string, string> = {};
  for (const row of topClippers) {
    clipperHandles[row.clipper.id] = row.clipper.handle;
  }

  const handleExportCsv = () => {
    const title = bounty.data?.title ?? t('report.campaignReport');
    const csv = buildReportCsv({
      title,
      startsAt: bounty.data?.startsAt,
      endsAt: bounty.data?.endsAt,
      status: bounty.data?.status,
      totalViews,
      cpm,
      lift,
      spent: bounty.data?.spent,
      budget: bounty.data?.budget,
      submissions: bountyData?.submissions ?? [],
      clipperHandles,
      soundRows,
      soundTotalViews,
    });
    downloadReportCsv(title, csv);
  };

  return (
    <div className="report-page space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          {bounty.isLoading ? (
            <>
              <Skeleton className="h-8 w-64" />
              <Skeleton className="mt-1.5 h-5 w-48" />
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{bounty.data?.title ?? t("report.campaignReport")}</h1>
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                {bounty.data ? (
                  <>
                    <span>
                      {fmtDate(bounty.data.startsAt)} → {fmtDate(bounty.data.endsAt)}
                    </span>
                    <Badge tone={STATUS_TONE[bounty.data.status]}>{t(`report.status.${bounty.data.status}`)}</Badge>
                  </>
                ) : (
                  t("report.viewsCostAndStreamingLiftFor")
                )}
              </p>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={!bounty.data && !report.data}
          >
            <Download className="h-4 w-4" /> {t('report.exportCsv')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => window.print()}
            disabled={!bounty.data && !report.data}
          >
            <Printer className="h-4 w-4" /> {t('report.print')}
          </Button>
          <ButtonLink to={`/bounties/${id}`} variant="secondary">
            <ArrowLeft className="h-4 w-4" /> {t("report.allClips")}
          </ButtonLink>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {report.isLoading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)
        ) : report.isError ? (
          <div className="col-span-full">
            <ErrorState message={report.error.message} onRetry={() => report.refetch()} />
          </div>
        ) : (
          <>
            <Kpi label={t("report.views")} value={fmtCompact(totalViews)} hint={t("report.viewDays", { count: views.length })} />
            <Kpi
              label={t("report.effectiveCPM")}
              value={cpm === null ? '—' : fmtMoney(cpm, true)}
              hint={t("report.spentPer1000ApprovedViews")}
            />
            <Kpi
              label={t("report.streamingLift")}
              value={fmtPercent(lift)}
              hint={t("report.dailyStreamsVs28DayBaseline")}
            />
            <Kpi
              label={t("report.budgetUsed")}
              value={budgetPct === null ? '—' : `${budgetPct}%`}
              hint={
                bounty.data
                  ? t("report.paidOf", { spent: fmtMoney(bounty.data.spent), budget: fmtMoney(bounty.data.budget) })
                  : undefined
              }
            />
          </>
        )}
      </div>

      <Card
        title={t('report.sponsorImpact')}
        actions={sponsor ? <SponsorBadge sponsor={sponsor} /> : undefined}
      >
        {bounty.isLoading || report.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : bounty.isError || report.isError ? (
          <ErrorState
            message={(bounty.error ?? report.error)?.message}
            onRetry={() => {
              if (bounty.isError) void bounty.refetch();
              if (report.isError) void report.refetch();
            }}
          />
        ) : !sponsor && !reportSponsor ? (
          <EmptyState
            className="py-6"
            title={t('report.noSponsorTitle')}
            description={t('report.noSponsorDesc')}
          />
        ) : (
          <div className="space-y-3">
            {sponsor?.requiredMention && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-ink-muted">{t('report.requiredMention')}</span>
                <Badge tone="brand">{sponsor.requiredMention}</Badge>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-4 py-3">
                <div className="text-xs text-[var(--fg-2)]">{t('report.approvedClips')}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
                  {fmtNumber(sponsorClipCount)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-4 py-3">
                <div className="text-xs text-[var(--fg-2)]">{t('report.viewsDelivered')}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
                  {fmtCompact(sponsorViews)}
                </div>
              </div>
              {sponsor && (
                <div className="rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-4 py-3">
                  <div className="text-xs text-[var(--fg-2)]">{t('report.cofundedBudget')}</div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
                    {fmtMoney(sponsor.budgetUsd)}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {report.isError ? (
        <ErrorState message={report.error.message} onRetry={() => void report.refetch()} />
      ) : report.data && views.length === 0 && streams.length === 0 ? (
        <EmptyState
          title={t("report.noDataYet")}
          description={t("report.theReportFillsInOnceClips")}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title={t("report.clipViewsPerDay")}>
            {report.isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : views.length === 0 ? (
              <EmptyState title={t("report.noViewsYet")} description={t("report.approvedClipsAppearHereDayBy")} />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={views} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chart.primary} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={chart.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="date" tickFormatter={fmtDate} tick={axis} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tickFormatter={fmtCompact} tick={axis} tickLine={false} axisLine={false} width={52} />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(value: number) => [fmtNumber(value), t("report.views2")]}
                    labelFormatter={(value: string) => fmtDate(value)}
                  />
                  <Area type="monotone" dataKey="views" stroke={chart.primary} strokeWidth={2} fill="url(#viewsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card title={t("report.streamingVsBaseline")}>
            {report.isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : streams.length === 0 ? (
              <EmptyState title={t("report.noStreamingData")} description={t("report.runTheSeedToGet28")} />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={streams} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="streamsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chart.primary} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={chart.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="date" tickFormatter={fmtDate} tick={axis} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tickFormatter={fmtCompact} tick={axis} tickLine={false} axisLine={false} width={52} />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(value: number) => [fmtNumber(value), t("report.streams")]}
                    labelFormatter={(value: string) => fmtDate(value)}
                  />
                  {base !== null && (
                    <ReferenceLine
                      y={Math.round(base)}
                      stroke={chart.muted}
                      strokeDasharray="4 4"
                      label={{ value: t("report.baseline"), position: 'insideTopLeft', fill: 'var(--fg)', fontSize: 11 }}
                    />
                  )}
                  {startLabel && startLabel >= (streams[0]?.date ?? '') && (
                    <ReferenceLine
                      x={startLabel}
                      stroke={chart.primary}
                      strokeDasharray="3 3"
                      strokeOpacity={0.7}
                      label={{ value: t("report.bountyStart"), position: 'insideTopRight', fill: 'var(--fg)', fontSize: 11 }}
                    />
                  )}
                  <Area type="monotone" dataKey="streams" stroke={chart.primary} strokeWidth={2} fill="url(#streamsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      <Card
        title={t('report.performanceBySound')}
        actions={<span className="text-xs text-ink-muted tabular-nums">{t('report.soundViewsTotal', { count: fmtCompact(soundTotalViews) })}</span>}
      >
        {report.isLoading || bounty.isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : report.isError || bounty.isError ? (
          <ErrorState
            message={(report.error ?? bounty.error)?.message}
            onRetry={() => {
              if (report.isError) void report.refetch();
              if (bounty.isError) void bounty.refetch();
            }}
          />
        ) : soundRows.length === 0 || soundTotalViews === 0 ? (
          <EmptyState
            className="py-6"
            title={t('report.noSoundDataTitle')}
            description={t('report.noSoundDataDesc')}
          />
        ) : (
          <div className="space-y-2.5">
            {soundRows.map(({ sound, clips, views: soundViews }) => {
              const share = soundTotalViews > 0 ? soundViews / soundTotalViews : 0;
              const barPct = Math.max(0, Math.min(100, share * 100));
              return (
                <div
                  key={sound.id}
                  className="space-y-1.5 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--fg)]">{sound.title}</span>
                      <span className="ml-2 text-xs text-ink-muted">{sound.artist}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                      <span className="text-ink-muted">
                        <strong className="font-semibold text-[var(--fg)]">{fmtNumber(clips)}</strong> {t('sounds.clips')}
                      </span>
                      <span className="text-ink-muted">
                        <strong className="font-semibold text-[var(--fg)]">{fmtCompact(soundViews)}</strong> {t('sounds.views')}
                      </span>
                      <span className="font-semibold text-[var(--fg)]">{fmtPercent(share, false)}</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line-glass)]">
                    <div className="h-full rounded-full bg-[var(--acc)]" style={{ width: `${barPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title={t("report.topClippers")}>
        {report.isLoading ? (
          <Skeleton className="h-32" />
        ) : report.isError ? (
          <ErrorState message={report.error.message} onRetry={() => report.refetch()} />
        ) : topClippers.length === 0 ? (
          <EmptyState title={t("report.noApprovedClips")} description={t("report.approveClipsOnTheBountyPage")} />
        ) : (
          <Table
            rows={topClippers}
            rowKey={(row) => row.clipper.id}
            columns={[
              { key: 'handle', header: t("report.clipper"), render: (row) => <span className="font-medium">@{row.clipper.handle}</span> },
              {
                key: 'platform',
                header: t("report.platform"),
                render: (row) => <Badge tone="brand">{row.clipper.platform}</Badge>,
              },
              { key: 'views', header: t("report.views"), align: 'right', render: (row) => fmtNumber(row.views) },
              { key: 'payout', header: t("report.paid"), align: 'right', render: (row) => fmtMoney(row.payout, true) },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
