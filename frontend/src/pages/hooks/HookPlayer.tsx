import { useEffect, useRef } from 'react';
import type { Hook } from '@rr/shared/types';

/** One audio element for the whole list; plays only the hook window [startSec, endSec]. */
export function HookPlayer({ src, hook, onEnded }: { src: string; hook: Hook | null; onEnded: () => void }) {
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    if (!hook) {
      audio.pause();
      return;
    }
    // If the server ships a pre-cut clip, it starts at 0 and the window is the whole clip.
    if (audio.currentTime < hook.startSec || audio.currentTime > hook.endSec) {
      audio.currentTime = hook.startSec;
    }
    void audio.play().catch(() => onEnded());
  }, [hook, src, onEnded]);

  return (
    <audio
      ref={ref}
      src={src}
      preload="metadata"
      onTimeUpdate={() => {
        const audio = ref.current;
        if (audio && hook && audio.currentTime >= hook.endSec) {
          audio.pause();
          onEnded();
        }
      }}
      onEnded={onEnded}
      className="w-full"
      controls
    />
  );
}
