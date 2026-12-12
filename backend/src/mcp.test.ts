import { expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

it('exposes route tools through MCP and preserves route responses', async () => {
  const client = new Client({ name: 'test', version: '1' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--import', 'tsx', 'src/mcp.ts'],
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { DB_PATH: ':memory:', NODE_ENV: 'test' },
    stderr: 'pipe',
  });
  try {
    await client.connect(transport);
    const listed = await client.listTools();
    expect(listed.tools.map((tool) => tool.name)).toEqual(expect.arrayContaining([
      'draft_brief', 'post_bounty_message', 'generate_starter_clips', 'list_clipper_messages',
      'post_clipper_message', 'list_releases', 'get_release_track',
    ]));
    const releases = await client.callTool({ name: 'list_releases', arguments: {} });
    const content = releases.content as { type: string; text: string }[];
    const list = JSON.parse(content[0].text);
    expect(list.length).toBeGreaterThan(0);
    const track = await client.callTool({ name: 'get_release_track', arguments: { releaseId: list[0].id } });
    expect(JSON.parse((track.content as { text: string }[])[0].text).id).toBe(list[0].id);
    const missing = await client.callTool({ name: 'get_release_track', arguments: { releaseId: 'missing' } });
    expect(missing.isError).toBe(true);
    expect(JSON.parse((missing.content as { text: string }[])[0].text).error).toBe('release not found');
    const invalidToken = await client.callTool({ name: 'post_clipper_message', arguments: { token: 'invalid', bountyId: 'bounty-1', body: 'Hello' } });
    expect(invalidToken.isError).toBe(true);
    expect(JSON.parse((invalidToken.content as { text: string }[])[0].text).error).toBe('clipper not found');
  } finally {
    await client.close();
  }
});
