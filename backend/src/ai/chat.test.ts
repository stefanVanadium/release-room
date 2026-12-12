import { afterEach, describe, expect, it, vi } from 'vitest';

const stream = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    beta = { messages: { stream } };
  },
}));

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('../app');

const payload = { conversationId: null, message: 'Aprobă clipul', context: { route: '/bounties/bounty-1', currency: 'USD' } };

afterEach(() => {
  vi.unstubAllEnvs();
  stream.mockReset();
});

describe('AI chat', () => {
  it('rejects invalid chat and confirmation input', async () => {
    const app = buildApp();
    try {
      const invalidCurrency = await app.inject({ method: 'POST', url: '/api/ai/chat', payload: { ...payload, context: { route: '/', currency: 'GBP' } } });
      expect(invalidCurrency.statusCode).toBe(400);
      for (const url of ['/api/ai/chat', '/api/ai/confirm']) {
        const response = await app.inject({ method: 'POST', url, payload: {} });
        expect(response.statusCode).toBe(400);
      }
    } finally {
      await app.close();
    }
  });

  it('emits AI_UNAVAILABLE without a key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('DEMO_REPLAY', '0');
    const app = buildApp();
    try {
      const response = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      expect(response.headers['content-type']).toContain('text/event-stream');
      expect(response.body).toContain('event: error\ndata: {"code":"AI_UNAVAILABLE"');
      expect(stream).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('waits for confirmation, writes payout once, and resumes the turn', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const app = buildApp();
    try {
      const detail = async () => (await app.inject('/api/bounties/bounty-1')).json();
      const before = (await detail()).submissions.find((submission: { status: string }) => submission.status === 'submitted');
      expect(before.payout).toBeNull();
      stream.mockReturnValueOnce({
        on: vi.fn(),
        finalMessage: async () => ({
          stop_reason: 'tool_use',
          content: [{
            type: 'tool_use', id: 'toolu_review', name: 'review_submission',
            input: { id: before.id, decision: 'approve' },
          }],
        }),
      }).mockReturnValueOnce({
        on: vi.fn(),
        finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Aprobat.' }] }),
      });

      const chat = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      expect(chat.body).toContain('event: confirm');
      expect(chat.body).toContain(`Aprobă ${before.clipper.handle}: ${before.views} views, ${before.estimatedPayout.toFixed(2)} USD`);
      expect(chat.body).not.toContain('event: done');
      expect((await detail()).submissions).toContainEqual(expect.objectContaining({ id: before.id, payout: null }));
      const conversationId = JSON.parse(chat.body.split('\n')[1].slice('data: '.length)).conversationId;
      const confirm = () => app.inject({
        method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: 'toolu_review', approve: true },
      });
      const confirmed = await confirm();
      expect(confirmed.body).toContain('event: tool');
      expect(confirmed.body).toContain('event: done');
      expect((await detail()).submissions).toContainEqual(expect.objectContaining({
        id: before.id, status: 'approved', payout: before.estimatedPayout,
      }));
      expect((await confirm()).statusCode).toBe(409);
      expect(stream).toHaveBeenCalledTimes(2);
      expect(stream.mock.calls[0][0].system).toContain(new Date().toISOString().slice(0, 10));
      expect(stream.mock.calls[0][0].system).toContain('release-1');
      expect(stream.mock.calls[0][0].system).toContain('\"currency\":\"USD\"');
      expect(stream.mock.calls[1][0].system).toContain('\"currency\":\"USD\"');
      expect(stream.mock.calls[0][0]).toMatchObject({
        model: 'claude-opus-5-5', output_config: { effort: 'low' }, fallbacks: 'default',
      });
      expect(stream.mock.calls[1][0].messages.at(-1)).toMatchObject({
        role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_review', is_error: false }],
      });
    } finally {
      await app.close();
    }
  });
  it('returns a read-only brief from live bounty data and instructs the model to verify facts', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_REPLAY', '0');
    const app = buildApp();
    try {
      const detail = (await app.inject('/api/bounties/bounty-1')).json();
      stream.mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'draft', name: 'draft_brief', input: { bountyId: detail.id } }] }) })
        .mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'end_turn', content: [] }) });
      const response = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      expect(response.body).toContain('"name":"draft_brief"');
      expect(response.body).not.toContain('event: confirm');
      const request = stream.mock.calls[0][0];
      expect(request.tools).toContainEqual(expect.objectContaining({ name: 'draft_brief' }));
      for (const route of ['/', '/hooks', '/bounties', '/bounties/new', '/bounties/:id', '/bounties/:id/report', '/timeline', '/radar', '/how-to', '/settings']) expect(request.system).toContain(route);
      expect(request.system).toContain('Contextul paginii indică doar locația');
      expect(request.system).toContain('consultă uneltele pentru cifre și statusuri actuale');
      expect(request.system).toContain('necunoscute când nu sunt disponibile');
      const result = JSON.parse(stream.mock.calls[1][0].messages.at(-1).content[0].content);
      expect(result.bountyId).toBe(detail.id);
      expect(result.brief).toContain(detail.title);
      expect(result.brief).toContain(detail.brief);
      for (const platform of detail.platforms) expect(result.brief).toContain(platform.platform);
      for (const rule of detail.rules) expect(result.brief).toContain(rule);
      expect((await app.inject('/api/bounties/bounty-1')).json()).toEqual(detail);
      const { tools } = await import('./tools');
      const draft = tools.find((tool) => tool.name === 'draft_brief')!;
      expect(draft.mutates).toBe(false);
      expect(draft.input.safeParse({ bountyId: '' }).success).toBe(false);
    } finally { await app.close(); }
  });

  it('requires confirmation before posting a bounty message', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_REPLAY', '0');
    const app = buildApp();
    try {
      stream.mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'post', name: 'post_bounty_message', input: { bountyId: 'bounty-1', body: 'Hello creators' } }] }) })
        .mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'end_turn', content: [] }) });
      const before = (await app.inject('/api/bounties/bounty-1/messages')).json();
      const chat = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      expect(chat.body).toContain('event: confirm');
      expect((await app.inject('/api/bounties/bounty-1/messages')).json()).toEqual(before);
      const conversationId = JSON.parse(chat.body.split('\n')[1].slice(6)).conversationId;
      await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: 'post', approve: true } });
      expect((await app.inject('/api/bounties/bounty-1/messages')).json()).toContainEqual(expect.objectContaining({ body: 'Hello creators', authorRole: 'artist' }));
    } finally { await app.close(); }
  });

  it('scopes reads and confirmation to the selected release', async () => {
    vi.stubEnv('DEMO_REPLAY', '1');
    const app = buildApp();
    try {
      const send = (message: string, context: object, conversationId: string | null = null) => app.inject({ method: 'POST', url: '/api/ai/chat', payload: { conversationId, message, context } });
      const context = { route: '/hooks', releaseId: 'release-2', lang: 'en' };
      expect((await send('hello', { ...context, releaseId: 'missing' })).statusCode).toBe(404);
      const start = await send('Which hook?', context);
      expect(start.body).toContain('hook-6');
      const conversationId = JSON.parse(start.body.split('\n')[1].slice(6)).conversationId;
      const choose = await send('Choose it', context, conversationId);
      expect(choose.body).toContain('event: confirm');
      expect(choose.body).toContain('hook-6');
      expect((await send('Choose it', { ...context, releaseId: 'release-1' }, conversationId)).statusCode).toBe(409);
      const callId = JSON.parse(choose.body.match(/event: confirm\ndata: (.+)/)![1]).callId;
      await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId, approve: true } });
      const hooks = (await app.inject('/api/hooks')).json();
      expect(hooks.find((h: { id: string }) => h.id === 'hook-6').chosen).toBe(true);
      expect(hooks.find((h: { id: string }) => h.id === 'hook-1').chosen).toBe(true);
      const bounty = await send('Launch a €500 bounty on TikTok and Reels', context, conversationId);
      const bountyCall = JSON.parse(bounty.body.match(/event: confirm\ndata: (.+)/)![1]);
      expect(bountyCall.input.hookId).toBe('hook-6');
      await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: bountyCall.callId, approve: true } });
      expect((await app.inject('/api/bounties')).json()).toContainEqual(expect.objectContaining({ releaseId: 'release-2', hookId: 'hook-6', budget: 500 }));
    } finally { await app.close(); }
  });

  it('scopes live tool results and rejects a hook from another release', async () => {
    vi.stubEnv('DEMO_REPLAY', '0');
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const app = buildApp();
    try {
      stream.mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'tool_use', content: [
        { type: 'tool_use', id: 'list', name: 'list_hooks', input: {} },
        { type: 'tool_use', id: 'choose', name: 'choose_hook', input: { hookId: 'hook-1' } },
      ] }) }).mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'end_turn', content: [] }) });
      const chat = await app.inject({ method: 'POST', url: '/api/ai/chat', payload: { ...payload, context: { route: '/hooks', releaseId: 'release-2' } } });
      expect(stream.mock.calls[0][0].system).toContain('release-2');
      const conversationId = JSON.parse(chat.body.split('\n')[1].slice(6)).conversationId;
      await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: 'choose', approve: true } });
      const results = stream.mock.calls[1][0].messages.at(-1).content;
      expect(JSON.parse(results[0].content).every((hook: { releaseId: string }) => hook.releaseId === 'release-2')).toBe(true);
      expect(results[1].is_error).toBe(true);
      expect((await app.inject('/api/hooks')).json().find((hook: { id: string }) => hook.id === 'hook-1').chosen).toBe(true);
    } finally { await app.close(); }
  });

  it('replays the scenario offline with real tools and confirmations', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('DEMO_REPLAY', '1');
    const app = buildApp();
    try {
      let conversationId: string | null = null;
      const send = async (message: string, route = '/') => {
        const res = await app.inject({ method: 'POST', url: '/api/ai/chat', payload: { conversationId, message, context: { route } } });
        expect(res.statusCode).toBe(200);
        conversationId = JSON.parse(res.body.split('\n')[1].slice(6)).conversationId;
        return res.body;
      };
      const confirm = async (body: string, approve = true) => {
        const data = JSON.parse(body.match(/event: confirm\ndata: (.+)/)![1]);
        const res = await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: data.callId, approve } });
        return res.body;
      };
      expect(await send('Ce am de făcut azi pentru lansare?')).toContain('"name":"list_timeline"');
      expect(await send('Care hook e cel mai bun pentru TikTok?')).toContain('"name":"list_hooks"');
      const choose = await send('Alege-l');
      expect(choose).toContain('event: confirm');
      expect(await confirm(choose)).toContain('"name":"choose_hook"');
      const bounty = await send('Lansează un bounty de 500 € pe TikTok și Reels');
      expect(bounty).toContain('event: confirm');
      const created = await confirm(bounty);
      expect(created).toContain('"name":"create_bounty"');
      expect(created).toContain('event: navigate');
      expect(await send('Nu aprobă clipurile peste 10k views', '/bounties/bounty-1')).not.toContain('event: confirm');
      expect(await send('Lansează un bounty de 900 € pe TikTok și Reels')).not.toContain('event: confirm');
      let review = await send('Aprobă clipurile peste 10k views', '/bounties/bounty-1');
      expect(review).toContain('event: confirm');
      while (review.includes('event: confirm')) review = await confirm(review);
      expect(review).toContain('event: done');
      const report = await send('Cum merge campania?');
      expect(report).toContain('"name":"get_report"');
      expect(report).toContain('"name":"analyze_clips"');
      expect(stream).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it('accepts English demo suggestions and keeps mutations behind confirmation', async () => {
    vi.stubEnv('DEMO_REPLAY', '1');
    const app = buildApp();
    try {
      const send = async (message: string) => (await app.inject({
        method: 'POST',
        url: '/api/ai/chat',
        payload: { ...payload, message, context: { route: '/bounties/bounty-1', lang: 'en', currency: 'USD' } },
      })).body;
      const todayEn = await send('What should I do for the release today?');
      expect(todayEn).toContain('Neon Hearts');
      expect(todayEn).toContain('Today’s priority');
      expect(await send('Launch a €500 bounty on TikTok and Reels')).toContain('event: confirm');
      expect(await send('Approve clips over 10k views')).toMatch(/Approve .* views, .* USD/);
      expect(await send('Do not approve clips over 10k views')).not.toContain('event: confirm');
    } finally { await app.close(); }
  });

  it('rejects external navigation and emits valid navigation for provider calls', async () => {
    const { tools } = await import('./tools');
    const navigate = tools.find((tool) => tool.name === 'navigate')!;
    for (const route of ['//evil.test', '/bounties/../settings', 'https://evil.test', '/missing']) {
      expect(navigate.input.safeParse({ route }).success).toBe(false);
    }
    expect(navigate.input.safeParse({ route: '/bounties/bounty-1/report' }).success).toBe(true);
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_REPLAY', '0');
    stream.mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'nav', name: 'navigate', input: { route: '/hooks' } }] }) })
      .mockReturnValueOnce({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'end_turn', content: [] }) });
    const app = buildApp();
    try {
      const res = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      expect(res.body).toContain('event: navigate\ndata: {"route":"/hooks"}');
    } finally { await app.close(); }
  });

  it('navigates once after a live bounty creation and never after refusal', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_REPLAY', '0');
    const app = buildApp();
    try {
      const hooks = (await app.inject('/api/hooks')).json();
      const call = { type: 'tool_use', id: 'create', name: 'create_bounty', input: { hookId: hooks[0].id, budget: 500, platforms: [{ platform: 'tiktok', ratePer1k: 1, minViews: 0, maxPayout: 100 }] } };
      const answer = (content: object[]) => ({ on: vi.fn(), finalMessage: async () => ({ stop_reason: 'tool_use', content }) });
      stream.mockReturnValueOnce(answer([call]));
      const start = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      const conversationId = JSON.parse(start.body.split('\n')[1].slice(6)).conversationId;
      stream.mockImplementationOnce((request: { messages: { content: { content: string }[] }[] }) => {
        const result = request.messages.at(-1)!.content[0];
        const id = JSON.parse(result.content).id;
        return answer([{ type: 'tool_use', id: 'nav', name: 'navigate', input: { route: `/bounties/${id}` } }]);
      }).mockReturnValueOnce(answer([]));
      const accepted = await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId, callId: 'create', approve: true } });
      expect(accepted.body.match(/event: navigate/g)).toHaveLength(1);
      stream.mockReturnValueOnce(answer([call])).mockReturnValueOnce(answer([]));
      const again = await app.inject({ method: 'POST', url: '/api/ai/chat', payload });
      const otherId = JSON.parse(again.body.split('\n')[1].slice(6)).conversationId;
      const refused = await app.inject({ method: 'POST', url: '/api/ai/confirm', payload: { conversationId: otherId, callId: 'create', approve: false } });
      expect(refused.body).not.toContain('event: navigate');
    } finally { await app.close(); }
  });

});
