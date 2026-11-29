import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { player, type PlayableClip } from '../../platform/player';

/** Play / stop one clip through the shared player; `playing` follows the player. */
export function useClipPlayback(clip: PlayableClip | null | undefined) {
  const key = useId();
  const [playing, setPlaying] = useState(() => player.playing() === key);
  const clipRef = useRef(clip);
  clipRef.current = clip;

  useEffect(() => player.subscribe((k) => setPlaying(k === key)), [key]);
  // Leaving the screen (or the clip changing) stops it.
  useEffect(() => () => player.stop(key), [key, clip]);

  const play = useCallback(async () => {
    const c = clipRef.current;
    if (!c) return;
    try {
      await player.play(c, key);
    } catch {
      /* autoplay refused or undecodable: the button stays available */
    }
  }, [key]);

  const toggle = useCallback(() => {
    if (player.playing() === key) player.stop(key);
    else void play();
  }, [key, play]);

  return { playing, play, toggle, stop: () => player.stop(key) };
}
