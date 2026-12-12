import { useSyncExternalStore } from 'react';
import { getLang, translate, type TranslationKey } from './i18n';

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
export const DEFAULT_RELEASE_ID = 'release-1';

const STORAGE_KEY = 'rr_active_release_v1';
const RELEASE_PARAM = 'release';

const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);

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
  const value = new URLSearchParams(window.location.search).get(RELEASE_PARAM);
  return value && value.trim() ? value.trim() : null;
}

function syncReleaseQueryParam(id: string) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(RELEASE_PARAM) === id) return;
  url.searchParams.set(RELEASE_PARAM, id);
  window.history.replaceState(window.history.state, '', url.toString());
}

function readStoredActiveId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

function persistActiveId(id: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

function loadInitialActiveId(): string {
  return readReleaseQueryParam() ?? readStoredActiveId() ?? DEFAULT_RELEASE_ID;
}

let activeReleaseId: string = loadInitialActiveId();
const listeners = new Set<() => void>();

function setActiveReleaseId(nextId: string) {
  if (activeReleaseId === nextId) return;
  activeReleaseId = nextId;
  persistActiveId(nextId);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const queryId = readReleaseQueryParam();
    if (queryId) {
      setActiveReleaseId(queryId);
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      const next = loadInitialActiveId();
      if (next !== activeReleaseId) {
        activeReleaseId = next;
        listeners.forEach((listener) => listener());
      }
    }
  });
}

/** Return the current active release ID synchronously. */
export function getActiveTrackId(): string {
  return activeReleaseId;
}

/** Subscribe to the active release ID. */
export function useActiveTrackId(): string {
  return useSyncExternalStore(subscribe, getActiveTrackId, () => DEFAULT_RELEASE_ID);
}

/** Set the active release by ID and sync localStorage + ?release= query param. */
export function selectTrack(id: string) {
  const trimmed = id.trim();
  if (!trimmed) return;
  syncReleaseQueryParam(trimmed);
  setActiveReleaseId(trimmed);
}
