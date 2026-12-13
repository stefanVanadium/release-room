import type { Bounty, BountySound, Hook, ReleaseResponse } from '@rr/shared/types';
import { fmtTime } from '../../components/format';

export type { BountySound };

export type SoundStat = {
  clips: number;
  views: number;
};

export type BountyWithSounds = Bounty & {
  sounds?: BountySound[];
  stats?: {
    bySound?: Record<string, SoundStat>;
  };
};

const DEFAULT_PREVIEW_URL = '/storage/neon-hearts.mp3';

export const MOCK_BOUNTY_SOUNDS: BountySound[] = [
  {
    id: 'snd-main',
    title: 'Neon Hearts — Main Hook (0:42)',
    artist: 'Mara Vane',
    previewUrl: DEFAULT_PREVIEW_URL,
    startSec: 42,
    endSec: 57,
  },
  {
    id: 'snd-acoustic',
    title: 'Neon Hearts — Acoustic Bridge (1:18)',
    artist: 'Mara Vane',
    previewUrl: DEFAULT_PREVIEW_URL,
    startSec: 78,
    endSec: 93,
  },
  {
    id: 'snd-sped',
    title: 'Neon Hearts — Sped-Up Outro (2:04)',
    artist: 'Mara Vane',
    previewUrl: DEFAULT_PREVIEW_URL,
    startSec: 124,
    endSec: 139,
  },
];

export const MOCK_BY_SOUND: Record<string, SoundStat> = {
  'snd-main': { clips: 18, views: 214500 },
  'snd-acoustic': { clips: 9, views: 89400 },
  'snd-sped': { clips: 14, views: 156200 },
};

export function buildBountySoundsFromHooks(
  hooks?: Hook[] | null,
  release?: Pick<ReleaseResponse, 'title' | 'audioUrl' | 'artist'> | null,
): BountySound[] {
  if (hooks && hooks.length >= 2 && release) {
    return hooks.slice(0, 3).map((hook) => ({
      id: hook.id,
      title: `${release.title} — ${hook.label} (${fmtTime(hook.startSec)})`,
      artist: release.artist.name,
      previewUrl: release.audioUrl,
      startSec: hook.startSec,
      endSec: hook.endSec,
    }));
  }
  return resolveBountySounds(undefined, release?.audioUrl);
}

export function resolveBountySounds(
  bounty?: Pick<BountyWithSounds, 'sounds'> | null,
  fallbackAudioUrl?: string,
): BountySound[] {
  if (bounty?.sounds && bounty.sounds.length > 0) return bounty.sounds;
  const url = fallbackAudioUrl || DEFAULT_PREVIEW_URL;
  return MOCK_BOUNTY_SOUNDS.map((sound) => ({ ...sound, previewUrl: url }));
}

export function resolveBySound(
  sounds: BountySound[],
  statsBySound?: Record<string, SoundStat>,
): Record<string, SoundStat> {
  const hasReal = statsBySound && Object.keys(statsBySound).length > 0;
  const source = hasReal ? statsBySound : MOCK_BY_SOUND;
  return Object.fromEntries(
    sounds.map((sound) => [sound.id, source[sound.id] ?? { clips: 0, views: 0 }]),
  );
}
