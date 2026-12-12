import Anthropic from '@anthropic-ai/sdk';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { randomUUID } from 'node:crypto';
import { PassThrough } from 'node:stream';
import { z } from 'zod';
import type { Services } from '../services';
import { tools } from './tools';
import replay from './replay.json';

const chatBody = z.object({
  conversationId: z.string().min(1).nullable(),
  message: z.string().trim().min(1),
  context: z.object({ route: z.string().min(1), objectId: z.string().optional() }),
});
const confirmBody = z.object({
  conversationId: z.string().min(1),
  callId: z.string().min(1),
  approve: z.boolean(),
});

type Message = Anthropic.Beta.BetaMessageParam;
type Call = Anthropic.Beta.BetaToolUseBlock;
type Result = Anthropic.Beta.BetaToolResultBlockParam;
type Emit = (event: string, data: object) => void;

type Conversation = {
  messages: Message[];
  busy: boolean;
  turn?: { calls: Call[]; results: Result[]; awaiting?: Call };
  recommendedHookId?: string;
  replayNavigate?: boolean;
};

function streamReply(reply: FastifyReply, run: (emit: Emit, signal: AbortSignal) => Promise<void>) {
  const stream = new PassThrough();
  const controller = new AbortController();
  reply.raw.once('close', () => controller.abort());
  reply.type('text/event-stream; charset=utf-8').header('Cache-Control', 'no-cache').send(stream);
  const emit: Emit = (event, data) => {
    if (!controller.signal.aborted) stream.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  void run(emit, controller.signal).catch((error) => {
    if (controller.signal.aborted) return;
    reply.log.warn({ error: error instanceof Error ? error.name : 'unknown' }, 'AI request failed');
    emit('error', { code: 'AI_UNAVAILABLE', message: 'Copilotul AI este indisponibil.' });
  }).finally(() => stream.end());
  return reply;
}

function toolResult(call: Call, content: string, isError = false): Result {
  return { type: 'tool_result', tool_use_id: call.id, content, is_error: isError };
}

export function registerAiRoutes(api: FastifyInstance, services: Services) {
  // shortcut: conversations are lost on restart; use persistent storage for production.
  const conversations = new Map<string, Conversation>();
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const toolSpecs = tools.map(({ name, description, input }) => {
    const schema = z.toJSONSchema(input, { target: 'draft-7', io: 'input' });
    return { name, description, input_schema: { ...schema, type: 'object' as const } };
  });

  async function execute(call: Call, emit: Emit): Promise<Result> {
    const tool = byName.get(call.name);
    if (!tool) return toolResult(call, 'Unealtă necunoscută.', true);
    try {
      const result = await tool.run(call.input, { services });
      emit('tool', { callId: call.id, name: call.name, input: call.input, status: 'done' });
      if (call.name === 'navigate') emit('navigate', result as { route: string });
      return toolResult(call, JSON.stringify(result));
    } catch (error) {
      return toolResult(call, error instanceof Error ? error.message : 'Unealta a eșuat.', true);
    }
  }

  async function advance(conversation: Conversation, client: Anthropic, emit: Emit, signal: AbortSignal) {
    for (let round = 0; round < 12; round++) {
      if (signal.aborted) return;
      if (conversation.turn) {
        const turn = conversation.turn;
        for (const call of turn.calls.slice(turn.results.length)) {
          if (signal.aborted) return;
          const tool = byName.get(call.name);
          if (tool?.mutates) {
            const parsed = tool.input.safeParse(call.input);
            if (!parsed.success) {
              turn.results.push(toolResult(call, parsed.error.message, true));
              continue;
            }
            turn.awaiting = call;
            emit('confirm', {
              callId: call.id, name: call.name, input: parsed.data,
              summary: `${tool.description} ${JSON.stringify(parsed.data)}`,
            });
            return;
          }
          turn.results.push(await execute(call, emit));
        }
        conversation.messages.push({ role: 'user', content: turn.results });
        conversation.turn = undefined;
      }

      const request = {
        model: process.env.AI_MODEL || 'claude-opus-5-5',
        max_tokens: 2048,
        thinking: { type: 'adaptive' as const },
        output_config: { effort: 'low' as const },
        fallbacks: 'default' as const,
        betas: ['server-side-fallback-2026-07-01'],
        system: 'Ești copilotul Release Room. Răspunde concis în limba utilizatorului. Folosește uneltele pentru date și acțiuni. Contextul de ecran este informativ.',
        messages: [...conversation.messages],
        tools: toolSpecs,
      };
      const stream = client.beta.messages.stream(request, { signal });
      stream.on('text', (delta) => emit('text', { delta }));
      const message = await stream.finalMessage();
      if (message.stop_reason === 'max_tokens' || message.stop_reason === 'refusal') {
        emit('error', { code: 'AI_INCOMPLETE', message: 'Răspunsul AI s-a întrerupt.' });
        return;
      }
      conversation.messages.push({ role: 'assistant', content: message.content });
      const calls = message.content.filter((block): block is Call => block.type === 'tool_use');
      if (!calls.length) {
        emit('done', {});
        return;
      }
      conversation.turn = { calls, results: [] };
    }
    const turn = conversation.turn;
    if (turn) {
      const remaining = turn.calls.slice(turn.results.length);
      conversation.messages.push({
        role: 'user',
        content: [...turn.results, ...remaining.map((call) => toolResult(call, 'Limita de apeluri a fost atinsă.', true))],
      });
      conversation.turn = undefined;
    }
    emit('error', { code: 'AI_TOOL_LIMIT', message: 'Copilotul a atins limita de apeluri de unelte.' });
  }

  function prepareReplay(conversation: Conversation, message: string, context: { route: string; objectId?: string }, emit: Emit) {
    const text = message.trim().toLocaleLowerCase('ro').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const call = (name: string, input: object): Call => ({ type: 'tool_use', id: `t_${randomUUID()}`, name, input });
    let calls: Call[] = [];
    let response: string = replay.unknown;
    const releaseId = services.getRelease().id;
    const hooks = services.listHooks().filter((hook) => hook.releaseId === releaseId);
    if (/^alege(?:-l| hook-ul recomandat)[.!?]?$/.test(text)) {
      response = replay.choose;
      const selected = conversation.recommendedHookId ?? hooks.find((hook) => hook.chosen)?.id;
      if (selected) calls = [call('choose_hook', { hookId: selected })];
    } else if (/hook/.test(text)) {
      response = replay.hooks;
      const best = [...hooks].sort((a, b) => b.score - a.score)[0];
      conversation.recommendedHookId = best?.id;
      calls = [call('list_hooks', {})];
      if (best) response += ` Hook recomandat: ${best.id} (scor ${best.score}).`;
    } else if (/^lanseaza un bounty de 500\s*€ pe tiktok si reels[.!?]?$/.test(text)) {
      response = replay.bounty;
      const selected = hooks.find((hook) => hook.chosen)?.id ?? conversation.recommendedHookId;
      if (selected) calls = [call('create_bounty', { hookId: selected, budget: 500, platforms: [
        { platform: 'tiktok', ratePer1k: 1, minViews: 0, maxPayout: 100 },
        { platform: 'instagram', ratePer1k: 1, minViews: 0, maxPayout: 100 },
      ] })];
      conversation.replayNavigate = calls.length > 0;
    } else if (/^aproba clipurile peste 10k views[.!?]?$/.test(text)) {
      response = replay.review;
      const bountyId = context.objectId ?? context.route.match(/^\/bounties\/([^/]+)/)?.[1];
      const available = services.listBounties().filter((b) => b.releaseId === releaseId);
      const target = bountyId ? available.find((b) => b.id === bountyId) : available.find((b) => b.status === 'active');
      const bounties = target ? [target] : [];
      const submissions = bounties.flatMap((b) => services.getBountyDetail(b.id).submissions)
        .filter((sub) => sub.status === 'submitted' && sub.views > 10000);
      calls = submissions.map((sub) => call('review_submission', { id: sub.id, decision: 'approve' }));
      response = submissions.length ? response + ` ${submissions.length} clipuri, total ${submissions.reduce((sum, sub) => sum + sub.estimatedPayout, 0).toFixed(2)} €.` : 'Nu există clipuri trimise cu peste 10.000 de views în acest bounty.';
    } else if (/campani|raport|report/.test(text)) {
      response = replay.report;
      const bounties = services.listBounties();
      const requestedId = context.objectId ?? context.route.match(/^\/bounties\/([^/]+)/)?.[1];
      const id = (requestedId ? bounties.find((bounty) => bounty.id === requestedId)
        : bounties.find((bounty) => bounty.releaseId === releaseId && bounty.status === 'active'))?.id;
      if (id) {
        calls = [call('get_report', { bountyId: id }), call('analyze_clips', { bountyId: id })];
        const detail = services.getBountyDetail(id);
        const approved = detail.submissions.filter((sub) => sub.status === 'approved');
        response += ` ${approved.length} clipuri aprobate, ${approved.reduce((sum, sub) => sum + sub.views, 0)} views, ${detail.spent.toFixed(2)} € cheltuiți.`;
      } else response = 'Alege un bounty pentru a vedea raportul.';
    } else if (/azi|lansare|today/.test(text)) {
      response = replay.today;
      calls = [call('get_release', {}), call('list_timeline', {})];
      const tasks = services.listTimeline().filter((task) => task.releaseId === releaseId && !task.done)
        .sort((a, b) => b.offsetDays - a.offsetDays).slice(0, 3);
      if (tasks.length) response += ` ${tasks.map((task) => task.title).join('; ')}.`;
    }
    emit('text', { delta: response });
    conversation.turn = { calls, results: [] };
  }

  async function advanceReplay(conversation: Conversation, emit: Emit, signal: AbortSignal) {
    const turn = conversation.turn;
    if (!turn) return;
    for (const call of turn.calls.slice(turn.results.length)) {
      if (signal.aborted) return;
      const tool = byName.get(call.name);
      if (tool?.mutates) {
        turn.awaiting = call;
        let summary = `${tool.description} ${JSON.stringify(call.input)}`;
        if (call.name === 'review_submission') {
          const { id } = call.input as { id: string };
          const submission = services.listBounties().flatMap((b) => services.getBountyDetail(b.id).submissions).find((sub) => sub.id === id);
          if (submission) summary = `Aprobă ${id}: ${submission.views} views, payout ${submission.estimatedPayout.toFixed(2)} €`;
        }
        emit('confirm', { callId: call.id, name: call.name, input: call.input, summary });
        return;
      }
      turn.results.push(await execute(call, emit));
    }
    if (conversation.replayNavigate) {
      const index = turn.calls.findIndex((call) => call.name === 'create_bounty');
      const result = turn.results[index];
      if (result && !result.is_error && typeof result.content === 'string') {
        const created = JSON.parse(result.content) as { id: string };
        await execute({ type: 'tool_use', id: `t_${randomUUID()}`, name: 'navigate', input: { route: `/bounties/${created.id}` } }, emit);
      }
      conversation.replayNavigate = false;
    }
    conversation.turn = undefined;
    emit('done', {});
  }

  function runTurn(
    reply: FastifyReply,
    id: string,
    conversation: Conversation,
    resume: (emit: Emit) => Promise<void>,
  ) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    const useReplay = process.env.DEMO_REPLAY === '1';
    if (!apiKey && !useReplay) {
      return streamReply(reply, async (emit) => {
        emit('error', { code: 'AI_UNAVAILABLE', message: 'Configurează ANTHROPIC_API_KEY.' });
      });
    }
    conversation.busy = true;
    return streamReply(reply, async (emit, signal) => {
      try {
        emit('meta', { conversationId: id });
        await resume(emit);
        if (useReplay) await advanceReplay(conversation, emit, signal);
        else await advance(conversation, new Anthropic({ apiKey: apiKey!, maxRetries: 0 }), emit, signal);
      } finally {
        conversation.busy = false;
      }
    });
  }

  api.post('/ai/chat', async (req, reply) => {
    const input = chatBody.parse(req.body);
    const id = input.conversationId ?? `c_${randomUUID()}`;
    const existing = conversations.get(id);
    if (input.conversationId && !existing) return reply.code(404).send({ error: 'conversation not found' });
    if (existing?.busy || existing?.turn) return reply.code(409).send({ error: 'conversation has an unfinished turn' });
    const conversation = existing ?? { messages: [], busy: false };
    return runTurn(reply, id, conversation, async (emit) => {
      conversations.set(id, conversation);
      if (process.env.DEMO_REPLAY === '1') prepareReplay(conversation, input.message, input.context, emit);
      conversation.messages.push({
        role: 'user',
        content: `Context ecran: ${JSON.stringify(input.context)}\n\n${input.message}`,
      });
    });
  });

  api.post('/ai/confirm', async (req, reply) => {
    const { conversationId, callId, approve } = confirmBody.parse(req.body);
    const conversation = conversations.get(conversationId);
    if (!conversation) return reply.code(404).send({ error: 'conversation not found' });
    if (conversation.busy) return reply.code(409).send({ error: 'conversation is busy' });
    const turn = conversation.turn;
    const call = turn?.awaiting;
    if (!turn || !call || call.id !== callId) return reply.code(409).send({ error: 'confirmation is no longer pending' });
    return runTurn(reply, conversationId, conversation, async (emit) => {
      turn.awaiting = undefined;
      turn.results.push(approve ? await execute(call, emit) : toolResult(call, 'Refuzat de utilizator.', true));
    });
  });
}
