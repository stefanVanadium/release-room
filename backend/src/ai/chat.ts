import Anthropic from '@anthropic-ai/sdk';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { randomUUID } from 'node:crypto';
import { PassThrough } from 'node:stream';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { Services } from '../services';
import { tools } from './tools';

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
    const schema = zodToJsonSchema(input, { target: 'jsonSchema7', $refStrategy: 'none' });
    return { name, description, input_schema: { ...schema, type: 'object' as const } };
  });

  async function execute(call: Call, emit: Emit): Promise<Result> {
    const tool = byName.get(call.name);
    if (!tool) return toolResult(call, 'Unealtă necunoscută.', true);
    try {
      const result = await tool.run(call.input, { services });
      emit('tool', { callId: call.id, name: call.name, input: call.input, status: 'done' });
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

  function runTurn(
    reply: FastifyReply,
    id: string,
    conversation: Conversation,
    resume: (emit: Emit) => Promise<void>,
  ) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      return streamReply(reply, async (emit) => {
        emit('error', { code: 'AI_UNAVAILABLE', message: 'Configurează ANTHROPIC_API_KEY.' });
      });
    }
    conversation.busy = true;
    return streamReply(reply, async (emit, signal) => {
      try {
        emit('meta', { conversationId: id });
        await resume(emit);
        await advance(conversation, new Anthropic({ apiKey, maxRetries: 0 }), emit, signal);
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
    return runTurn(reply, id, conversation, async () => {
      conversations.set(id, conversation);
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
