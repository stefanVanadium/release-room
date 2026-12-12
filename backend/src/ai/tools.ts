import { z } from 'zod';
import { createBountyBody, HttpError, messageBody, type Services } from '../services';

type ToolContext = { services: Services; releaseId?: string };

export type ToolDef = {
  name: string;
  description: string;
  input: z.ZodObject;
  mutates: boolean;
  run(input: unknown, ctx: ToolContext): Promise<unknown>;
};

function defineTool<Input extends z.ZodObject>(
  name: string,
  description: string,
  input: Input,
  mutates: boolean,
  run: (input: z.output<Input>, services: Services, releaseId?: string) => unknown,
): ToolDef {
  return {
    name, description, input, mutates,
    async run(value, { services, releaseId }) {
      return run(input.parse(value), services, releaseId);
    },
  };
}

const empty = z.object({});
const id = z.object({ id: z.string().min(1) });
const hookId = z.object({ hookId: z.string().min(1) });
const bountyId = z.object({ bountyId: z.string().min(1) });
const createBountyInput = createBountyBody.pick({ hookId: true, budget: true, platforms: true });

export const tools: ToolDef[] = [
  defineTool('get_release', 'Get the current release and artist.', empty, false,
    (_, services, releaseId) => releaseId ? services.getReleaseById(releaseId) : services.getRelease()),
  defineTool('list_hooks', 'List hooks and their scores.', empty, false,
    (_, services, releaseId) => services.listHooks(releaseId)),
  defineTool('choose_hook', 'Select a hook for its release.', hookId, true,
    ({ hookId }, services, releaseId) => {
      if (releaseId && !services.listHooks(releaseId).some((hook) => hook.id === hookId)) throw new HttpError(400, 'unknown hookId for current release');
      return services.chooseHook(hookId);
    }),
  defineTool('list_bounties', 'List bounties.', empty, false,
    (_, services, releaseId) => services.listBounties(releaseId)),
  defineTool('get_bounty', 'Get a bounty and its submissions.', id, false,
    ({ id }, services) => services.getBountyDetail(id)),
  defineTool('draft_brief', 'Draft editable creator-facing text for an existing bounty.', bountyId, false,
    ({ bountyId }, services) => {
      const bounty = services.getBountyDetail(bountyId);
      const sections = [bounty.title, bounty.brief];
      if (bounty.platforms.length) sections.push(`Platforms: ${bounty.platforms.map(({ platform }) => platform).join(', ')}`);
      if (bounty.rules.length) sections.push(`Rules:\n${bounty.rules.map((rule) => `- ${rule}`).join('\n')}`);
      return { bountyId, brief: sections.join('\n\n') };
    }),
  defineTool('create_bounty', 'Launch a seven-day bounty from a hook with a budget and platform payout settings.', createBountyInput, true,
    (input, services, releaseId) => {
      const release = releaseId ? services.getReleaseById(releaseId) : services.getRelease();
      const hook = services.listHooks(release.id).find((hook) => hook.id === input.hookId);
      if (!hook) throw new HttpError(400, 'unknown hookId for current release');
      const now = Date.now();
      return services.createBounty({
        ...input,
        releaseId: release.id,
        title: release.title + ' clip challenge',
        brief: 'Make a clip using the selected hook for ' + release.title + '.',
        status: 'active',
        rules: [],
        startsAt: new Date(now).toISOString(),
        endsAt: new Date(now + 7 * 86400000).toISOString(),
      });
    }),
  defineTool('post_bounty_message', 'Post an artist message to a bounty community.', bountyId.extend(messageBody.shape), true,
    ({ bountyId, body }, services) => services.postBountyMessage(bountyId, { body })),
  defineTool('review_submission', 'Approve or reject a submission. Approval records its payout.',
    id.extend({ decision: z.enum(['approve', 'reject']), reason: z.string().optional() }), true,
    ({ id, decision }, services) => services.reviewSubmission(id, decision === 'approve' ? 'approved' : 'rejected')),
  defineTool('get_report', 'Get views, stream lift, effective CPM and top clippers.', bountyId, false,
    ({ bountyId }, services) => services.getReport(bountyId)),
  defineTool('list_timeline', 'List release timeline tasks.', empty, false,
    (_, services, releaseId) => services.listTimeline(releaseId)),
  defineTool('toggle_task', 'Toggle completion of a release timeline task.', id, true,
    ({ id }, services, releaseId) => {
      if (releaseId && !services.listTimeline(releaseId).some((task) => task.id === id)) throw new HttpError(400, 'unknown task for current release');
      return services.toggleTask(id);
    }),
  defineTool('navigate', 'Navigate to an internal app route.', z.object({ route: z.string().regex(/^(?:\/|\/(?:hooks|timeline|radar|how-to|settings|bounties(?:\/new|\/[A-Za-z0-9_-]+(?:\/report)?)?))$/) }), false,
    ({ route }) => ({ route })),
  defineTool('analyze_clips', 'Analyze the clips for a bounty.', bountyId, false,
    ({ bountyId }, services) => {
      const { submissions } = services.getBountyDetail(bountyId);
      return submissions.map(({ id, platform, views, status }) => ({ id, platform, views, status }));
    }),
  defineTool('get_radar', 'Get Sound Radar snapshots.', empty, false,
    (_, services) => services.getRadar()),
  defineTool('get_city_insights', 'Get city insights (streams, 7d growth, UGC clips, local creators) behind the Radar "Where it\'s hot" card.', empty, false,
    (_, services) => services.getCityInsights()),
];
