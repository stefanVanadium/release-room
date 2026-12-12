import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stream = vi.hoisted(() => vi.fn(() => {
  throw new Error('Anthropic SDK must not be called in offline fallback mode');
}));
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    beta = { messages: { stream } };
  },
}));

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('../app');

beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', '');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('OPENROUTER_API_KEY', '');
  vi.stubEnv('DEMO_REPLAY', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  stream.mockClear();
});

describe('AI offline fallback without API keys', () => {
  it('recommends a city from mock insights for the radar question', async () => {
    vi.stubEnv('DEMO_REPLAY', '1');
    const app = buildApp();
    try {
      for (const [message, lang, city] of [['Unde să cânt?', 'ro', 'București'], ['Where should I play a show?', 'en', 'Bucharest']]) {
        const result = await app.inject({ method: 'POST', url: '/api/ai/chat', payload: { conversationId: null, message, context: { route: '/radar', lang } } });
        expect(result.statusCode).toBe(200);
        expect(result.body).toContain('"name":"get_city_insights"');
        expect(result.body).toContain(city);
        expect(result.body.toLowerCase()).toContain('mock');
        expect(result.body).toContain('44%');
        expect(result.body).toContain('event: done');
      }
    } finally { await app.close(); }
  });

  it('completes all demo prompts and tools over SSE with 200 OK and event: done', async () => {
    const app = buildApp();
    try {
      let conversationId: string | null = null;

      const chat = async (message: string, route = '/', lang: 'ro' | 'en' = 'ro') => {
        const res = await app.inject({
          method: 'POST',
          url: '/api/ai/chat',
          payload: { conversationId, message, context: { route, currency: 'EUR', lang } },
        });
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toContain('text/event-stream');
        expect(res.body).not.toContain('event: error');
        const metaMatch = res.body.match(/event: meta\ndata: (.+)/);
        expect(metaMatch).not.toBeNull();
        conversationId = JSON.parse(metaMatch![1]).conversationId;
        return res.body;
      };

      const confirmAll = async (initialBody: string) => {
        let body = initialBody;
        expect(body).toContain('event: confirm');
        while (body.includes('event: confirm')) {
          const confirmMatch = body.match(/event: confirm\ndata: (.+)/);
          const { callId } = JSON.parse(confirmMatch![1]);
          const res = await app.inject({
            method: 'POST',
            url: '/api/ai/confirm',
            payload: { conversationId, callId, approve: true },
          });
          expect(res.statusCode).toBe(200);
          expect(res.headers['content-type']).toContain('text/event-stream');
          expect(res.body).not.toContain('event: error');
          body = res.body;
        }
        expect(body).toContain('event: done');
        return body;
      };

      // 1. Simple release/timeline question
      const today = await chat('Ce am de făcut azi pentru lansare?');
      expect(today).toContain('"name":"get_release"');
      expect(today).toContain('"name":"list_timeline"');
      expect(today).toContain('event: done');

      // 2. Hook recommendation + choose_hook
      const hooks = await chat('Care hook e cel mai bun pentru TikTok?', '/hooks');
      expect(hooks).toContain('"name":"list_hooks"');
      expect(hooks).toContain('event: done');

      const chosen = await confirmAll(await chat('Alege hook-ul recomandat', '/hooks'));
      expect(chosen).toContain('"name":"choose_hook"');

      // 3. create_bounty
      const created = await confirmAll(await chat('Lansează un bounty de 500 € pe TikTok și Reels', '/bounties/new'));
      expect(created).toContain('"name":"create_bounty"');
      expect(created).toContain('event: navigate');

      // 4. review_submission
      const reviewed = await confirmAll(await chat('Aprobă clipurile peste 10k views', '/bounties/bounty-1'));
      expect(reviewed).toContain('"name":"review_submission"');

      // 5. analyze_clips (both report prompt and top clips prompt)
      const report = await chat('Cum merge campania?', '/bounties/bounty-1/report');
      expect(report).toContain('"name":"get_report"');
      expect(report).toContain('"name":"analyze_clips"');
      expect(report).toContain('event: done');

      const topClips = await chat('Ce clipuri au adus cele mai multe views?', '/bounties/bounty-1/report');
      expect(topClips).toContain('"name":"analyze_clips"');
      expect(topClips).toContain('event: done');

      // 6. draft_brief
      const brief = await chat('Scrie un brief pentru bounty', '/bounties/bounty-1');
      expect(brief).toContain('"name":"draft_brief"');
      expect(brief).toContain('event: done');

      // 7. toggle_task
      const toggled = await confirmAll(await chat('Bifează următorul task', '/timeline'));
      expect(toggled).toContain('"name":"toggle_task"');

      // 8. Sound Radar & unknown fallback still close cleanly with done
      const radar = await chat('Ce trenduri merg pe Sound Radar?', '/radar');
      expect(radar).toContain('"name":"get_radar"');
      expect(radar).toContain('event: done');

      const unknown = await chat('Întrebare liberă fără scenariu', '/');
      expect(unknown).toContain('event: text');
      expect(unknown).toContain('event: done');

      expect(stream).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
