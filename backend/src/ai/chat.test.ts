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

const payload = { conversationId: null, message: 'Aprobă clipul', context: { route: '/bounties/bounty-1' } };

afterEach(() => {
  vi.unstubAllEnvs();
  stream.mockReset();
});

describe('AI chat', () => {
  it('rejects invalid chat and confirmation input', async () => {
    const app = buildApp();
    try {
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
});
