import type { Bounty } from '@rr/shared/types';

export type BountySound = {
  id: string;
  title: string;
  artist: string;
  previewUrl: string;
};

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
  },
  {
    id: 'snd-acoustic',
    title: 'Neon Hearts — Acoustic Bridge (1:18)',
    artist: 'Mara Vane',
    previewUrl: DEFAULT_PREVIEW_URL,
  },
  {
    id: 'snd-sped',
    title: 'Neon Hearts — Sped-Up Outro (2:04)',
    artist: 'Mara Vane',
    previewUrl: DEFAULT_PREVIEW_URL,
  },
];

export const MOCK_BY_SOUND: Record<string, SoundStat> = {
  'snd-main': { clips: 18, views: 214500 },
  'snd-acoustic': { clips: 9, views: 89400 },
  'snd-sped': { clips: 14, views: 156200 },
};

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
