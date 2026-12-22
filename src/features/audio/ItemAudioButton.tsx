import { useEffect, useRef } from 'react';
import { useItemAudio } from '../../hooks/data';
import { AudioButton } from '../../ui';
import s from './ItemAudioButton.module.css';
import { useClipPlayback } from './useClipPlayback';

/**
 * The item's recording, if it has one (nothing is shown otherwise: audio is optional).
 * `autoPlay` plays it once as soon as it's loaded. `credit` names the speaker of a bundled voice, with
 * a link to the original (`'text'`: no link, for a drawer the learner shouldn't leave).
 */
export function ItemAudioButton({
  itemId,
  autoPlay = false,
  credit,
}: {
  itemId: string;
  autoPlay?: boolean;
  credit?: 'link' | 'text';
}) {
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
  const button = <AudioButton playing={playing} durationMs={clip.durationMs} onClick={toggle} />;
  const { voice } = clip;
  if (!voice || !credit) return button;
  const text = `Voix : ${voice.by} (Maroc)`;
  return (
    <>
      {button}
      {credit === 'link' ? (
        <a className={s.credit} href={voice.source} target="_blank" rel="noreferrer" title={voice.license}>
          {text}
        </a>
      ) : (
        <span className={s.credit}>{text}</span>
      )}
    </>
  );
}
