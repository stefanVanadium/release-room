// backend/.env is optional (gitignored); exported variables win over it
try { process.loadEnvFile(); } catch {}
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { tools } from './ai/tools';
import { openDb } from './db';
import { buildApp } from './app';
import { createServices, messageBody } from './services';

// stdio transport owns stdout; never console.log here (it would corrupt the protocol).
async function main() {
  const db = openDb();
  const app = buildApp({ db, logger: false });
  const services = createServices(db);

  const server = new McpServer({ name: 'release-room', version: '0.0.0' });

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.input,
        // mutates tools lean on the MCP client's confirmation (Claude Desktop asks per call).
        annotations: tool.mutates ? { readOnlyHint: false } : { readOnlyHint: true },
      },
      async (args) => {
        try {
          const result = await tool.run(args, { services });
          return { content: [{ type: 'text', text: JSON.stringify(result) }] };
        } catch (error) {
          return {
            content: [{ type: 'text', text: error instanceof Error ? error.message : 'Tool failed.' }],
            isError: true,
          };
        }
      },
    );
  }

  const id = z.string().refine((value) => value.trim().length > 0);
  const clipper = z.object({ token: id, bountyId: id });
  const messagesPath = (args: Record<string, string>) =>
    `/api/c/${encodeURIComponent(args.token)}/bounties/${encodeURIComponent(args.bountyId)}/messages`;
  const routeTools = [
    {
      name: 'generate_starter_clips', description: 'Generate starter clips for a hook.', readOnlyHint: false,
      input: z.object({ hookId: id }),
      request: (args: Record<string, string>) => ({ method: 'POST' as const, url: `/api/hooks/${encodeURIComponent(args.hookId)}/clips` }),
    },
    {
      name: 'list_clipper_messages', description: 'List messages for a clipper bounty.', readOnlyHint: true,
      input: clipper,
      request: (args: Record<string, string>) => ({ method: 'GET' as const, url: messagesPath(args) }),
    },
    {
      name: 'post_clipper_message', description: 'Post a clipper message to a bounty.', readOnlyHint: false,
      input: clipper.extend({ body: messageBody.shape.body }),
      request: (args: Record<string, string>) => ({ method: 'POST' as const, url: messagesPath(args), payload: { body: args.body } }),
    },
    {
      name: 'list_releases', description: 'List releases.', readOnlyHint: true, input: z.object({}),
      request: () => ({ method: 'GET' as const, url: '/api/releases' }),
    },
    {
      name: 'get_release_track', description: 'Get a release and its track metadata.', readOnlyHint: true,
      input: z.object({ releaseId: id }),
      request: (args: Record<string, string>) => ({ method: 'GET' as const, url: `/api/releases/${encodeURIComponent(args.releaseId)}` }),
    },
  ];
  for (const tool of routeTools) {
    server.registerTool(tool.name, { description: tool.description, inputSchema: tool.input, annotations: { readOnlyHint: tool.readOnlyHint } }, async (args: Record<string, string>) => {
      try {
        const response = await app.inject(tool.request(args));
        return { content: [{ type: 'text' as const, text: response.body }], ...(response.statusCode >= 400 ? { isError: true } : {}) };
      } catch (error) {
        return { content: [{ type: 'text' as const, text: error instanceof Error ? error.message : 'Tool failed.' }], isError: true };
      }
    });
  }
  server.server.onclose = () => { void app.close(); };
  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
