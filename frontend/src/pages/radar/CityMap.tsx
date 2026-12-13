import { useMemo, useState } from 'react';
import { geoBounds, geoConicConformal, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { CityInsight } from '@rr/shared/types';
import worldData from 'world-atlas/countries-110m.json';
import { locale, TranslationKey, useLang, useT } from '../../lib/i18n';

const W = 600;
const H = 440;
// shortcut: static coordinates for the mock cities; add a row when the API returns a new cityKey.
const CITY_GEO: Record<string, { lng: number; lat: number; country: string }> = {
  'radar.city.bucharest': { lng: 26.1, lat: 44.43, country: 'Romania' },
  'radar.city.berlin': { lng: 13.4, lat: 52.52, country: 'Germany' },
  'radar.city.london': { lng: -0.13, lat: 51.51, country: 'United Kingdom' },
  'radar.city.clujNapoca': { lng: 23.6, lat: 46.77, country: 'Romania' },
  'radar.city.warsaw': { lng: 21.01, lat: 52.23, country: 'Poland' },
};

type Country = Feature<Geometry, { name: string }>;
const topology = worldData as unknown as Topology;
const allCountries = (
  feature(topology, topology.objects.countries as GeometryCollection) as unknown as FeatureCollection<Geometry, { name: string }>
).features;
const europe = allCountries.filter((f) => {
  const [[x0, y0], [x1, y1]] = geoBounds(f);
  return y1 > 30 && y0 < 72 && (x0 > x1 || (x1 > -25 && x0 < 45));
});

const projection = geoConicConformal()
  .parallels([40, 60])
  .rotate([-12, 0])
  .fitExtent(
    [[8, 8], [W - 8, H - 8]],
    { type: 'MultiPoint', coordinates: [[-10, 36], [32, 36], [-10, 61], [32, 61], [12, 61], [12, 36]] },
  );
const path = geoPath(projection);
const countryPaths = europe.map((f: Country) => ({ name: f.properties.name, d: path(f) ?? '' }));

export default function CityMap({ cities }: { cities: CityInsight[] }) {
  const t = useT();
  const [lang] = useLang();
  const fmt = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));
  const [active, setActive] = useState<string | null>(null);

  const points = useMemo(() => {
    const maxStreams = Math.max(1, ...cities.map((c) => c.streams));
    const maxGrowth = Math.max(1, ...cities.map((c) => c.growth7d));
    return cities.flatMap((c) => {
      const geo = CITY_GEO[c.cityKey];
      const xy = geo && projection([geo.lng, geo.lat]);
      if (!geo || !xy) return [];
      return [{
        c, country: geo.country, x: xy[0], y: xy[1],
        r: 6 + 20 * Math.sqrt(c.streams / maxStreams),
        opacity: 0.3 + 0.55 * (c.growth7d / maxGrowth),
      }];
    });
  }, [cities]);

  const hot = new Set(points.map((p) => p.country));
  const label = (key: string) => t(key as TranslationKey);
  const summary = t('radar.map.aria', { cities: points.map((p) => label(p.c.cityKey)).join(', ') });
  const current = points.find((p) => p.c.cityKey === active);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[var(--line-glass)]">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="block h-auto w-full">
        {countryPaths.map((p) => (
          <path key={p.name} d={p.d} fill="var(--glass-2)" stroke="var(--line-glass)" strokeWidth={0.6} />
        ))}
        {countryPaths.filter((p) => hot.has(p.name)).map((p) => (
          <path key={`hot-${p.name}`} d={p.d} fill="var(--acc)" fillOpacity={0.14} stroke="var(--acc)" strokeOpacity={0.35} strokeWidth={0.6} />
        ))}
        {points.map((p) => {
          const name = label(p.c.cityKey);
          return (
            <circle
              key={p.c.cityKey}
              cx={p.x}
              cy={p.y}
              r={p.r}
              fill="var(--acc)"
              fillOpacity={p.opacity}
              stroke="var(--acc)"
              strokeWidth={active === p.c.cityKey ? 2.5 : 1}
              tabIndex={0}
              role="img"
              aria-label={`${name}: ${fmt(p.c.streams)} ${t('radar.streams')}, +${p.c.growth7d}% ${t('radar.growth7d')}`}
              className="cursor-pointer outline-none"
              onMouseEnter={() => setActive(p.c.cityKey)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(p.c.cityKey)}
              onBlur={() => setActive(null)}
            />
          );
        })}
      </svg>
      {current && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-[var(--line-glass)] bg-[var(--bg)] px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${(current.x / W) * 100}%`, top: `${((current.y - current.r - 4) / H) * 100}%` }}
        >
          <div className="font-semibold text-[var(--fg)]">{label(current.c.cityKey)}</div>
          <div className="font-mono tabular-nums text-ink-muted">
            {fmt(current.c.streams)} {t('radar.streams')} · +{current.c.growth7d}%
          </div>
        </div>
      )}
    </div>
  );
}
