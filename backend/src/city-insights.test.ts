import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');
const { openDb } = await import('./db');
const { createServices } = await import('./services');
const { tools } = await import('./ai/tools');

describe('get_city_insights (#34)', () => {
  it('serves the mock city insights over the GET route and the AI tool', async () => {
    const app = buildApp();
    const response = await app.inject('/api/radar/city-insights');
    expect(response.statusCode).toBe(200);
    const cities = response.json() as Record<string, unknown>[];
    expect(cities).toHaveLength(5);
    expect(cities[0]).toMatchObject({ cityKey: 'radar.city.bucharest', countryKey: 'radar.country.romania' });
    for (const city of cities) {
      expect(typeof city.cityKey).toBe('string');
      expect(typeof city.countryKey).toBe('string');
      expect(city.streams).toBeGreaterThan(0);
      expect(typeof city.growth7d).toBe('number');
      expect(typeof city.ugcClips).toBe('number');
      expect(typeof city.localCreators).toBe('number');
      expect(typeof city.hasScheduledShow).toBe('boolean');
    }

    const services = createServices(openDb());
    const tool = tools.find((entry) => entry.name === 'get_city_insights');
    expect(tool).toBeDefined();
    expect(await tool?.run({}, { services })).toEqual(cities);
  });
});