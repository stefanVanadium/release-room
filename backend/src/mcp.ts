// backend/.env is optional (gitignored); exported variables win over it
try { process.loadEnvFile(); } catch {}
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { tools } from './ai/tools';
import { openDb } from './db';
import { seedIfEmpty } from './seed';
import { createServices } from './services';

// stdio transport owns stdout; never console.log here (it would corrupt the protocol).
async function main() {
  const db = openDb();
  seedIfEmpty(db);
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

  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});