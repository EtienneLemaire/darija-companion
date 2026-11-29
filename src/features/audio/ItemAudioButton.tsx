import { useEffect, useRef } from 'react';
import { useItemAudio } from '../../hooks/data';
import { AudioButton } from '../../ui';
import { useClipPlayback } from './useClipPlayback';

/**
 * The item's recording, if it has one (nothing is shown otherwise: audio is optional).
 * `autoPlay` plays it once as soon as it's loaded.
 */
export function ItemAudioButton({ itemId, autoPlay = false }: { itemId: string; autoPlay?: boolean }) {
  const clip = useItemAudio(itemId);
  const { playing, play, toggle } = useClipPlayback(clip);
  const autoPlayed = useRef(false);

  useEffect(() => {
    if (autoPlay && clip && !autoPlayed.current) {
      autoPlayed.current = true;
      void play();
    }
  }, [autoPlay, clip, play]);

  if (!clip) return null;
  return <AudioButton playing={playing} durationMs={clip.durationMs} onClick={toggle} />;
}
