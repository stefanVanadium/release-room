import { useSyncExternalStore } from 'react';
import { getLang, translate, type TranslationKey } from './i18n';

export type TrackRelease = {
  id: string;
  title: string;
  artist: string;
  releaseDate: string;
  status: 'ready' | 'analyzing';
  fileName?: string;
  fileSizeBytes?: number;
  hooksCount: number;
};

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const STORAGE_KEY = 'rr_tracks_v1';
const RELEASE_PARAM = 'release';

const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);

const SEED_TRACK: TrackRelease = {
  id: 'release-1',
  title: 'Glass Halo',
  artist: 'Mara Vane',
  releaseDate: '2026-12-20',
  status: 'ready',
  hooksCount: 3,
};

type TracksStoreState = {
  tracks: TrackRelease[];
  activeId: string;
  isLoading: boolean;
  error: string | null;
};

export type AudioFileErrorKey =
  | 'tracks.errorFormat'
  | 'tracks.errorMime'
  | 'tracks.errorEmpty'
  | 'tracks.errorSize';

/**
 * Validate an audio file for track upload (.mp3 or .wav, up to 25 MB).
 * Returns null when valid or an i18n translation key for the error.
 */
export function validateAudioFileCode(file: { name: string; size: number; type?: string }): AudioFileErrorKey | null {
  const lowerName = file.name.trim().toLowerCase();
  const hasValidExt = lowerName.endsWith('.mp3') || lowerName.endsWith('.wav');
  if (!hasValidExt) {
    return 'tracks.errorFormat';
  }

  const mime = file.type?.trim().toLowerCase();
  if (mime && !ALLOWED_MIME_TYPES.has(mime)) {
    return 'tracks.errorMime';
  }

  if (!(file.size > 0)) {
    return 'tracks.errorEmpty';
  }

  if (file.size > MAX_AUDIO_BYTES) {
    return 'tracks.errorSize';
  }

  return null;
}

/**
 * Validate an audio file for track upload (.mp3 or .wav, up to 25 MB).
 * Returns null when valid or a user-facing error message.
 */
export function validateAudioFile(
  file: { name: string; size: number; type?: string },
  translateKey?: (key: TranslationKey) => string,
): string | null {
  const code = validateAudioFileCode(file);
  if (!code) return null;
  return translateKey ? translateKey(code) : translate(getLang(), code);
}

function readReleaseQueryParam(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const value = params.get(RELEASE_PARAM);
  return value && value.trim() ? value.trim() : null;
}

function syncReleaseQueryParam(id: string) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(RELEASE_PARAM) === id) return;
  url.searchParams.set(RELEASE_PARAM, id);
  window.history.replaceState(window.history.state, '', url.toString());
}

function isTrackRelease(value: unknown): value is TrackRelease {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.artist === 'string' &&
    typeof v.releaseDate === 'string' &&
    (v.status === 'ready' || v.status === 'analyzing') &&
    typeof v.hooksCount === 'number'
  );
}

function loadInitialState(): TracksStoreState {
  let tracks: TrackRelease[] = [SEED_TRACK];
  let storedActiveId = SEED_TRACK.id;
  let error: string | null = null;

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { tracks?: unknown; activeId?: unknown };
        if (Array.isArray(parsed.tracks)) {
          tracks = parsed.tracks.filter(isTrackRelease);
        }
        if (typeof parsed.activeId === 'string') {
          storedActiveId = parsed.activeId;
        }
      }
    } catch {
      error = translate(getLang(), 'tracks.loadError');
    }
  }

  const queryId = readReleaseQueryParam();
  const preferredId = queryId && tracks.some((t) => t.id === queryId) ? queryId : storedActiveId;
  const activeId = tracks.some((t) => t.id === preferredId) ? preferredId : (tracks[0]?.id ?? '');

  return { tracks, activeId, isLoading: false, error };
}

function persistState(next: TracksStoreState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tracks: next.tracks, activeId: next.activeId }),
    );
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

let state: TracksStoreState = loadInitialState();
const listeners = new Set<() => void>();

function setState(next: TracksStoreState) {
  state = next;
  persistState(state);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): TracksStoreState {
  return state;
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const queryId = readReleaseQueryParam();
    if (queryId && queryId !== state.activeId && state.tracks.some((t) => t.id === queryId)) {
      setState({ ...state, activeId: queryId });
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      state = loadInitialState();
      listeners.forEach((listener) => listener());
    }
  });
}

/** Return the reactive list of all track releases. */
export function useTracks(): TrackRelease[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot).tracks;
}

/** Return the currently active track release, if any. */
export function useActiveTrack(): TrackRelease | undefined {
  const { tracks, activeId } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return tracks.find((t) => t.id === activeId) ?? tracks[0];
}

/** Reload tracks from storage, clearing transient errors. */
export function retryLoadTracks() {
  state = { ...state, isLoading: true, error: null };
  listeners.forEach((listener) => listener());
  const next = loadInitialState();
  if (next.error) {
    setState({ tracks: [SEED_TRACK], activeId: SEED_TRACK.id, isLoading: false, error: null });
    return;
  }
  state = { ...next, isLoading: false, error: null };
  listeners.forEach((listener) => listener());
}

/** Return tracks store state including loading/error status and retry handler. */
export function useTracksState() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const activeTrack = snapshot.tracks.find((t) => t.id === snapshot.activeId) ?? snapshot.tracks[0];
  return {
    tracks: snapshot.tracks,
    activeTrack,
    isLoading: snapshot.isLoading,
    error: snapshot.error,
    retry: retryLoadTracks,
  };
}

/** Set the active track by ID and sync localStorage + ?release= query param. */
export function selectTrack(id: string) {
  if (!state.tracks.some((t) => t.id === id)) return;
  syncReleaseQueryParam(id);
  if (state.activeId === id) return;
  setState({ ...state, activeId: id });
}

export type UploadMockTrackInput = {
  title: string;
  artist: string;
  releaseDate: string;
  file: { name: string; size: number; type?: string };
};

/**
 * Create a track in 'analyzing' state, select it, and transition to 'ready' after ~600ms.
 * Ready to be replaced with POST /api/releases/upload.
 */
export function uploadMockTrack({ title, artist, releaseDate, file }: UploadMockTrackInput): TrackRelease {
  const error = validateAudioFile(file);
  if (error) {
    throw new Error(error);
  }

  const id = `release-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const newTrack: TrackRelease = {
    id,
    title: title.trim(),
    artist: artist.trim() || 'Mara Vane',
    releaseDate,
    status: 'analyzing',
    fileName: file.name,
    fileSizeBytes: file.size,
    hooksCount: 0,
  };

  setState({
    ...state,
    tracks: [newTrack, ...state.tracks],
    activeId: id,
    isLoading: false,
    error: null,
  });
  syncReleaseQueryParam(id);

  window.setTimeout(() => {
    setState({
      ...state,
      tracks: state.tracks.map((track) =>
        track.id === id ? { ...track, status: 'ready', hooksCount: 3 } : track,
      ),
    });
  }, 600);

  return newTrack;
}
