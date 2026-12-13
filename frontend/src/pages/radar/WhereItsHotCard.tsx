import { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router';
import { MapPin, TrendingUp } from 'lucide-react';
import type { CityInsight } from '@rr/shared/types';
import { useCityInsights } from '../../api';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { locale, TranslationKey, useLang, useT } from '../../lib/i18n';

const CityMap = lazy(() => import('./CityMap'));

export type CityRecommendationKey =
  | 'radar.rec.bookShow'
  | 'radar.rec.launchCityBounty'
  | 'radar.rec.sparkAds'
  | 'radar.rec.qrDrop';

const REC_TONE: Record<CityRecommendationKey, 'hot' | 'brand' | 'neutral'> = {
  'radar.rec.bookShow': 'hot',
  'radar.rec.launchCityBounty': 'brand',
  'radar.rec.sparkAds': 'hot',
  'radar.rec.qrDrop': 'neutral',
};

export function getCityRecommendations(city: CityInsight): CityRecommendationKey[] {
  const recs: CityRecommendationKey[] = [];
  if (city.growth7d >= 30 && !city.hasScheduledShow) recs.push('radar.rec.bookShow');
  if (city.localCreators >= 12) recs.push('radar.rec.launchCityBounty');
  if (city.ugcClips >= 25) recs.push('radar.rec.sparkAds');
  if (city.hasScheduledShow) recs.push('radar.rec.qrDrop');
  return recs.slice(0, 2);
}

export function WhereItsHotCard() {
  const navigate = useNavigate();
  const [lang] = useLang();
  const t = useT();
  const fmt = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));
  const { data, isLoading, isError, error, refetch } = useCityInsights();
  const cities = data ?? [];

  return (
    <Card
      title={t('radar.whereItsHot')}
      actions={<span className="text-xs text-ink-muted">{t('radar.topCities', { count: cities.length })}</span>}
    >
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : cities.length === 0 ? (
        <EmptyState title={t('radar.city.empty')} description={t('radar.city.emptyDesc')} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <Suspense fallback={<Skeleton className="aspect-[600/440] w-full" />}>
          <CityMap cities={cities} />
        </Suspense>
        <ul className="divide-y divide-[var(--line-glass)]">
          {cities.map((c) => {
            const recs = getCityRecommendations(c);
            const displayCity = t(c.cityKey as TranslationKey);
            return (
              <li
                key={c.cityKey}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden />
                    <span className="text-sm font-semibold text-[var(--fg)]">{displayCity}</span>
                    <span className="text-xs text-ink-muted">{t(c.countryKey as TranslationKey)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recs.map((rec) => (
                      <Badge key={rec} tone={REC_TONE[rec] ?? 'neutral'}>
                        {t(rec)}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6 lg:justify-end">
                  <div className="flex flex-wrap items-baseline gap-4 sm:gap-5">
                    <div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[var(--fg)]">
                        {fmt(c.streams)}
                      </div>
                      <div className="text-[11px] text-ink-muted">{t('radar.streams')}</div>
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                        <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                        +{c.growth7d}%
                      </div>
                      <div className="text-[11px] text-ink-muted">{t('radar.growth7d')}</div>
                    </div>
                    <div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[var(--fg)]">
                        {fmt(c.ugcClips)}
                      </div>
                      <div className="text-[11px] text-ink-muted">{t('radar.ugcClips')}</div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate(`/bounties/new?city=${encodeURIComponent(displayCity)}`)}
                  >
                    {t('radar.launchCityBounty')}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        </div>
      )}
    </Card>
  );
}