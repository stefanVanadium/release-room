// Contract: PLAN.md §2. Changes only through lead.

export type Platform = 'tiktok' | 'instagram' | 'youtube';
export type HookLabel = 'drop' | 'chorus' | 'pre-chorus' | 'verse';
export type BountyStatus = 'draft' | 'active' | 'ended';
export type SubmissionStatus = 'submitted' | 'approved' | 'rejected';

export interface Artist { id: string; name: string; imageUrl: string }

export interface Release {
  id: string; artistId: string; title: string; releaseDate: string;
  coverUrl: string; audioUrl: string; lyrics: string;
}

export interface HookScores { hook: number; energy: number; lyric: number; trend: number }

export interface Hook {
  id: string; releaseId: string; startSec: number; endSec: number;
  label: HookLabel; score: number; scores: HookScores; lyricLine: string; chosen: boolean;
}

export interface PlatformRate { platform: Platform; ratePer1k: number; minViews: number; maxPayout: number }

export interface Sponsor { name: string; logoUrl?: string; budgetUsd: number; requiredMention: string }
export interface BountySound { id: string; title: string; artist: string; previewUrl: string; startSec?: number; endSec?: number }
export interface SoundStats { bySound: Record<string, { clips: number; views: number }> }

export interface Bounty {
  id: string; releaseId: string; hookId: string; title: string; brief: string;
  status: BountyStatus; platforms: PlatformRate[]; rules: string[];
  budget: number; spent: number; startsAt: string; endsAt: string;
  sponsor?: Sponsor; sounds?: BountySound[]; clipExamples?: string[];
  youtubeUrl?: string;
}

export interface Clipper { id: string; handle: string; platform: Platform; followers: number; token?: string }

export interface Submission {
  id: string; bountyId: string; clipperId: string; url: string; platform: Platform;
  views: number; likes: number; botScore: number; flagged: boolean;
  status: SubmissionStatus; estimatedPayout: number;
  payout: number | null; // set ONLY on approve
  submittedAt: string; soundId?: string | null;
}

export interface ViewPoint { bountyId: string; date: string; views: number }
export interface StreamPoint { releaseId: string; date: string; streams: number }

export interface ReleaseTask {
  id: string; releaseId: string; phase: string; title: string;
  offsetDays: number; required: boolean; done: boolean;
}

export interface SoundSnapshot {
  id: string; soundName: string; artist: string; uses: number; delta24h: number; date: string;
}

// ---- API request/response types (prefix /api) ----

export interface ReleaseResponse extends Release { artist: Artist }

/** POST /bounties body: Bounty without id/spent */
export type CreateBountyBody = Omit<Bounty, 'id' | 'spent'>;

export interface BountyMessage { id: string; bountyId: string; authorRole: 'artist' | 'clipper'; authorName: string; body: string; createdAt: string }
export interface SubmissionComment { id: string; submissionId: string; body?: string; reaction?: 'heart'; createdAt: string }
export interface CommunityResponse {
  leaderboard: { handle: string; views: number; payout: number }[];
  clipOfWeek: { id: string; url: string; handle: string; views: number; platform: Platform } | null;
}
export type SubmissionWithClipper = Submission & { clipper: Clipper; comments: SubmissionComment[] };

/** GET /bounties/:id */
export interface BountyDetailResponse extends Bounty { submissions: SubmissionWithClipper[]; stats?: SoundStats; demoClipperToken?: string }

/** POST /submissions/:id/review body */
export interface ReviewBody { status: 'approved' | 'rejected' }

export interface TopClipper { clipper: Clipper; views: number; payout: number }

/** GET /bounties/:id/report */
export interface ReportResponse {
  views: ViewPoint[];
  streams: StreamPoint[];
  cpm: number | null;   // 1000 * spent / approvedViews, null at zero approved views
  lift: number | null;  // null when baseline is 0 or there are no post-start points
  topClippers: TopClipper[];
  sponsor?: { clipCount: number; views: number };
  stats?: SoundStats;
}

/** GET /c/:token */
export interface ClipperHomeResponse { clipper: Clipper; bounties: Bounty[] }

/** POST /c/:token/submissions body */
export interface CreateSubmissionBody { bountyId: string; url: string; soundId?: string }

/** GET /timeline */
export type TimelineResponse = ReleaseTask[];

/** GET /radar */
export type RadarResponse = SoundSnapshot[];

/** GET /radar/city-insights — "Where it's hot" Radar card data (mock). */
export interface CityInsight {
  cityKey: string;
  countryKey: string;
  streams: number;
  growth7d: number;
  ugcClips: number;
  localCreators: number;
  hasScheduledShow: boolean;
}
export type CityInsightsResponse = CityInsight[];
