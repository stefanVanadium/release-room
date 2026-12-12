import { useNavigate } from 'react-router';
import { MapPin, TrendingUp } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { locale, useLang, useT } from '../../lib/i18n';

type CityKey = 'radar.city.bucharest' | 'radar.city.berlin' | 'radar.city.london' | 'radar.city.clujNapoca' | 'radar.city.warsaw';
type CountryKey = 'radar.country.romania' | 'radar.country.germany' | 'radar.country.uk' | 'radar.country.poland';
export type CityRecommendationKey =
  | 'radar.rec.bookShow'
  | 'radar.rec.launchCityBounty'
  | 'radar.rec.sparkAds'
  | 'radar.rec.qrDrop';

export interface HotCity {
  city: string;
  cityKey: CityKey;
  country: string;
  countryKey: CountryKey;
  streams: number;
  growth7d: number;
  ugcClips: number;
  localCreators: number;
  hasScheduledShow: boolean;
}

const HOT_CITIES: HotCity[] = [
  {
    city: 'Bucharest',
    cityKey: 'radar.city.bucharest',
    country: 'Romania',
    countryKey: 'radar.country.romania',
    streams: 142_800,
    growth7d: 44,
    ugcClips: 38,
    localCreators: 19,
    hasScheduledShow: false,
  },
  {
    city: 'Berlin',
    cityKey: 'radar.city.berlin',
    country: 'Germany',
    countryKey: 'radar.country.germany',
    streams: 118_400,
    growth7d: 36,
    ugcClips: 29,
    localCreators: 9,
    hasScheduledShow: true,
  },
  {
    city: 'London',
    cityKey: 'radar.city.london',
    country: 'UK',
    countryKey: 'radar.country.uk',
    streams: 98_200,
    growth7d: 22,
    ugcClips: 31,
    localCreators: 16,
    hasScheduledShow: false,
  },
  {
    city: 'Cluj-Napoca',
    cityKey: 'radar.city.clujNapoca',
    country: 'Romania',
    countryKey: 'radar.country.romania',
    streams: 74_600,
    growth7d: 52,
    ugcClips: 18,
    localCreators: 14,
    hasScheduledShow: true,
  },
  {
    city: 'Warsaw',
    cityKey: 'radar.city.warsaw',
    country: 'Poland',
    countryKey: 'radar.country.poland',
    streams: 61_900,
    growth7d: 33,
    ugcClips: 19,
    localCreators: 8,
    hasScheduledShow: false,
  },
];

const REC_TONE: Record<CityRecommendationKey, 'hot' | 'brand' | 'neutral'> = {
  'radar.rec.bookShow': 'hot',
  'radar.rec.launchCityBounty': 'brand',
  'radar.rec.sparkAds': 'hot',
  'radar.rec.qrDrop': 'neutral',
};

export function getCityRecommendations(city: HotCity): CityRecommendationKey[] {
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

  return (
    <Card
      title={t('radar.whereItsHot')}
      actions={<span className="text-xs text-ink-muted">{t('radar.topCities', { count: HOT_CITIES.length })}</span>}
    >
      <ul className="divide-y divide-[var(--line-glass)]">
        {HOT_CITIES.map((c) => {
          const recs = getCityRecommendations(c);
          const displayCity = t(c.cityKey);
          return (
            <li
              key={`${c.city}-${c.country}`}
              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden />
                  <span className="text-sm font-semibold text-[var(--fg)]">{displayCity}</span>
                  <span className="text-xs text-ink-muted">{t(c.countryKey)}</span>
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
    </Card>
  );
}
