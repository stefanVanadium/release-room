export interface BountyMessage {
  id: string;
  bountyId: string;
  authorRole: 'artist' | 'clipper';
  authorName: string;
  body: string;
  createdAt: string;
}

export interface ClipFeedback {
  submissionId: string;
  comment?: string;
  reaction?: 'heart' | 'fire' | 'clap';
  authorName: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  handle: string;
  views: number;
  payout: number;
  clips: number;
  isCurrent?: boolean;
}

export interface ClipOfTheWeek {
  handle: string;
  platform: string;
  url: string;
  views: number;
  note: string;
}

// shortcut: mock local până la legarea cu API-ul #35 (TanStack Query refetchInterval: 10_000)
export function getMockBountyMessages(bountyId: string, artistName = 'Mara Vane'): BountyMessage[] {
  return [
    {
      id: `${bountyId}-msg-1`,
      bountyId,
      authorRole: 'artist',
      authorName: artistName,
      body: 'Clean cuts right on the chorus drop are performing best so far. Keep the hook unedited for the first 8 seconds.',
      createdAt: '2026-12-10T14:20:00Z',
    },
    {
      id: `${bountyId}-msg-2`,
      bountyId,
      authorRole: 'clipper',
      authorName: '@nora.edits',
      body: 'Posted a rooftop transition on TikTok — the bridge build-up works great with text overlays.',
      createdAt: '2026-12-11T09:45:00Z',
    },
    {
      id: `${bountyId}-msg-3`,
      bountyId,
      authorRole: 'artist',
      authorName: artistName,
      body: 'Saw it, love the pacing! Reviewing the overnight batch now and locking payouts before Friday.',
      createdAt: '2026-12-11T16:10:00Z',
    },
  ];
}

// shortcut: mock local până la legarea cu API-ul #35 (TanStack Query refetchInterval: 10_000)
export function getMockClipFeedback(
  submissionId: string,
  index: number,
  artistName = 'Mara Vane',
): ClipFeedback | null {
  if (index === 0) {
    return {
      submissionId,
      reaction: 'fire',
      comment: 'Super tight cut on the beat drop — sharing this to stories.',
      authorName: artistName,
      createdAt: '2026-12-11T11:30:00Z',
    };
  }
  if (index === 1) {
    return {
      submissionId,
      reaction: 'heart',
      comment: 'Great framing and clean captions.',
      authorName: artistName,
      createdAt: '2026-12-11T15:05:00Z',
    };
  }
  return null;
}

// shortcut: mock local până la legarea cu API-ul #35 (TanStack Query refetchInterval: 10_000)
export function getMockLeaderboard(currentHandle?: string): LeaderboardEntry[] {
  const normalized = currentHandle?.replace(/^@/, '').toLowerCase();
  const base: Omit<LeaderboardEntry, 'rank' | 'isCurrent'>[] = [
    { handle: '@nora.edits', views: 184_200, payout: 420, clips: 4 },
    { handle: '@luca.cuts', views: 142_600, payout: 315, clips: 3 },
    { handle: '@sara.loops', views: 98_400, payout: 210, clips: 3 },
    { handle: '@matei.vfx', views: 71_900, payout: 155, clips: 2 },
    { handle: '@elena.wav', views: 54_300, payout: 118, clips: 2 },
  ];

  const hasCurrent = normalized
    ? base.some((entry) => entry.handle.replace(/^@/, '').toLowerCase() === normalized)
    : false;

  const list = hasCurrent || !currentHandle
    ? base
    : [
        ...base.slice(0, 4),
        {
          handle: currentHandle.startsWith('@') ? currentHandle : `@${currentHandle}`,
          views: 54_300,
          payout: 118,
          clips: 2,
        },
      ];

  return list.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    isCurrent: normalized ? entry.handle.replace(/^@/, '').toLowerCase() === normalized : false,
  }));
}

// shortcut: mock local până la legarea cu API-ul #35 (TanStack Query refetchInterval: 10_000)
export function getMockClipOfTheWeek(): ClipOfTheWeek {
  return {
    handle: '@nora.edits',
    platform: 'TikTok',
    url: 'https://tiktok.com/@nora.edits/video/7448912031',
    views: 184_200,
    note: 'Best hook timing this week — instant retention in the first 3 seconds.',
  };
}
