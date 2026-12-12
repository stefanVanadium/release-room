import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stream = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    beta = { messages: { stream } };
  },
}));

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('../app');

const FILLER_RE = /\b(sigur|cu plăcere|ca asistent ai|am verificat|am comparat scorurile|am pregătit brief-ul)\b/i;

function extractReplyText(sseBody: string): string {
  return [...sseBody.matchAll(/event: text\ndata: (.+)/g)]
    .map((m) => JSON.parse(m[1]).delta as string)
    .join('');
}

beforeEach(() => {
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('DEMO_REPLAY', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  stream.mockReset();
});

describe('Copilot response quality', () => {
  it('answers all 5 artist questions with real active-release data and zero filler', async () => {
    const app = buildApp();
    try {
      const ask = async (message: string, route = '/', releaseId = 'release-1') => {
        const res = await app.inject({
          method: 'POST',
          url: '/api/ai/chat',
          payload: {
            conversationId: null,
            message,
            context: { route, releaseId, currency: 'EUR', lang: 'ro' },
          },
        });
        expect(res.statusCode).toBe(200);
        expect(res.body).toContain('event: done');
        const text = extractReplyText(res.body);
        expect(text).not.toMatch(FILLER_RE);
        expect(text.split('\n').length).toBeLessThanOrEqual(4);
        expect(text.length).toBeLessThanOrEqual(420);
        return text;
      };

      const release = (await app.inject('/api/releases')).json().find((r: { id: string }) => r.id === 'release-1');
      const timeline = ((await app.inject('/api/timeline')).json() as { releaseId: string; done: boolean; title: string; offsetDays: number }[])
        .filter((t) => t.releaseId === 'release-1');
      const openTasks = timeline.filter((t) => !t.done).sort((a, b) => a.offsetDays - b.offsetDays);

      // Q1: Release status & urgent tasks
      const q1 = await ask('Cum stăm cu lansarea? Ce arde acum?', '/');
      expect(q1).toContain(release.title);
      expect(q1).toContain(release.artist.name);
      expect(q1).toContain(`${openTasks.length} task-uri restante`);
      expect(q1).toContain(openTasks[0].title);
      expect(q1).toContain(openTasks[1].title);

      // Q2: TikTok hook recommendation & reasoning
      const hooks = ((await app.inject('/api/hooks')).json() as {
        id: string; releaseId: string; label: string; score: number; startSec: number; endSec: number; lyricLine: string;
      }[]).filter((h) => h.releaseId === 'release-1');
      const bestHook = [...hooks].sort((a, b) => b.score - a.score)[0];
      const q2 = await ask('Ce hook să aleg pentru TikTok și de ce?', '/hooks');
      expect(q2).toContain(release.title);
      expect(q2).toContain(bestHook.id);
      expect(q2).toContain(bestHook.label);
      expect(q2).toContain(`${bestHook.score}/100`);
      expect(q2).toContain('0:42–0:57');
      expect(q2).toContain(bestHook.lyricLine);

      // Q3: Top creators/clips by views & budget spent/remaining
      const detail = (await app.inject('/api/bounties/bounty-1')).json();
      const report = (await app.inject('/api/bounties/bounty-1/report')).json();
      const topCreator = report.topClippers[0];
      const q3 = await ask('Care creatori/clipuri au adus cele mai multe views și cât am cheltuit din buget?', '/bounties/bounty-1/report');
      expect(q3).toContain(release.title);
      expect(q3).toContain(topCreator.clipper.handle);
      expect(q3).toContain(Math.round(topCreator.views).toLocaleString('en-US'));
      expect(q3).toContain(`${detail.spent.toFixed(2)} EUR`);
      expect(q3).toContain(`${detail.budget.toFixed(2)} EUR`);

      // Q4: Sound Radar trends with 24h growth
      const radar = (await app.inject('/api/radar')).json() as { soundName: string; delta24h: number }[];
      const topRadar = [...radar].sort((a, b) => b.delta24h - a.delta24h).slice(0, 2);
      const q4 = await ask('Ce trenduri merg pe Sound Radar acum?', '/radar');
      expect(q4).toContain(release.title);
      for (const sound of topRadar) {
        expect(q4).toContain(sound.soundName);
        expect(q4).toContain(`+${Math.round(sound.delta24h).toLocaleString('en-US')}`);
      }

      // Q5: Concise creator brief anchored in track & hook
      const q5 = await ask('Fă-mi un brief scurt pentru creatori pe piesa asta.', '/bounties/bounty-1');
      expect(q5).toContain(release.title);
      expect(q5).toContain(release.artist.name);
      expect(q5).toContain('0:42–0:57');
      expect(q5).toContain('tiktok');
      expect(q5).toContain(`${detail.budget.toFixed(2)} EUR`);

      // Also stays anchored when switching to release-2
      const q1Release2 = await ask('Cum stăm cu lansarea? Ce arde acum?', '/', 'release-2');
      expect(q1Release2).toContain('After Hours Ballroom');
      expect(q1Release2).not.toContain('Neon Hearts');
    } finally {
      await app.close();
    }
  });

  it('instructs the live model to answer concisely with real tool data and zero filler', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_REPLAY', '0');
    stream.mockReturnValueOnce({
      on: vi.fn(),
      finalMessage: async () => ({ stop_reason: 'end_turn', content: [] }),
    });

    const app = buildApp();
    try {
      await app.inject({
        method: 'POST',
        url: '/api/ai/chat',
        payload: {
          conversationId: null,
          message: 'Cum stăm cu lansarea?',
          context: { route: '/', releaseId: 'release-1', currency: 'EUR', lang: 'ro' },
        },
      });
      const system = stream.mock.calls[0][0].system as string;
      expect(system).toContain('3–4 propoziții sau 3 bullet-uri scurte');
      expect(system).toContain('ZERO umplutură');
      expect(system).toContain('ZERO cifre sau nume inventate');
      expect(system).toContain('Neon Hearts');
    } finally {
      await app.close();
    }
  });
});
