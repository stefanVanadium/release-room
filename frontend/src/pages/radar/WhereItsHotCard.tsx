import { useNavigate } from 'react-router';
import { MapPin, TrendingUp } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { locale, useLang } from '../../lib/i18n';

export interface HotCity {
  city: string;
  country: string;
  streams: number;
  growth7d: number;
  ugcClips: number;
  localCreators: number;
  hasScheduledShow: boolean;
}

const HOT_CITIES: HotCity[] = [
  {
    city: 'Bucharest',
    country: 'Romania',
    streams: 142_800,
    growth7d: 44,
    ugcClips: 38,
    localCreators: 19,
    hasScheduledShow: false,
  },
  {
    city: 'Berlin',
    country: 'Germany',
    streams: 118_400,
    growth7d: 36,
    ugcClips: 29,
    localCreators: 9,
    hasScheduledShow: true,
  },
  {
    city: 'London',
    country: 'UK',
    streams: 98_200,
    growth7d: 22,
    ugcClips: 31,
    localCreators: 16,
    hasScheduledShow: false,
  },
  {
    city: 'Cluj-Napoca',
    country: 'Romania',
    streams: 74_600,
    growth7d: 52,
    ugcClips: 18,
    localCreators: 14,
    hasScheduledShow: true,
  },
  {
    city: 'Warsaw',
    country: 'Poland',
    streams: 61_900,
    growth7d: 33,
    ugcClips: 19,
    localCreators: 8,
    hasScheduledShow: false,
  },
];

const REC_TONE: Record<string, 'hot' | 'brand' | 'neutral'> = {
  'Book a show': 'hot',
  'Launch city bounty': 'brand',
  'Spark Ads': 'hot',
  'QR drop at show': 'neutral',
};

export function getCityRecommendations(city: HotCity): string[] {
  const recs: string[] = [];
  if (city.growth7d >= 30 && !city.hasScheduledShow) recs.push('Book a show');
  if (city.localCreators >= 12) recs.push('Launch city bounty');
  if (city.ugcClips >= 25) recs.push('Spark Ads');
  if (city.hasScheduledShow) recs.push('QR drop at show');
  return recs.slice(0, 2);
}

export function WhereItsHotCard() {
  const navigate = useNavigate();
  const [lang] = useLang();
  const fmt = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));

  return (
    <Card
      title="Where it's hot"
      actions={<span className="text-xs text-ink-muted">Top 5 cities</span>}
    >
      <ul className="divide-y divide-[var(--line-glass)]">
        {HOT_CITIES.map((c) => {
          const recs = getCityRecommendations(c);
          return (
            <li
              key={`${c.city}-${c.country}`}
              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden />
                  <span className="text-sm font-semibold text-[var(--fg)]">{c.city}</span>
                  <span className="text-xs text-ink-muted">{c.country}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recs.map((rec) => (
                    <Badge key={rec} tone={REC_TONE[rec] ?? 'neutral'}>
                      {rec}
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
                    <div className="text-[11px] text-ink-muted">streams</div>
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                      +{c.growth7d}%
                    </div>
                    <div className="text-[11px] text-ink-muted">7d growth</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-[var(--fg)]">
                      {fmt(c.ugcClips)}
                    </div>
                    <div className="text-[11px] text-ink-muted">UGC clips</div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => navigate(`/bounties/new?city=${encodeURIComponent(c.city)}`)}
                >
                  Launch city bounty
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
