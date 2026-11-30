import { useEffect, useState } from 'react';
import { player, type PlayableClip } from '../../platform/player';

// The name of each letter, recorded once (dev Studio alphabet) and bundled: `<letter id>.webm`.
// `?no-inline`: the clips are ~2 KB, under Vite's inline limit, and a data: URL can't be fetched
// under the CSP (`connect-src 'self'`). Letters without a file simply have no audio.
const URLS: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../../assets/letters/*.webm', {
      eager: true,
      query: '?no-inline',
      import: 'default',
    }),
  ).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webm'.length), url]),
);

const cache = new Map<string, Promise<PlayableClip>>();

export const hasLetterAudio = (id: string): boolean => id in URLS;

/** The letter's clip, fetched once (precached by the service worker, so offline too). */
export function letterClip(id: string): Promise<PlayableClip> | undefined {
  const url = URLS[id];
  if (!url) return undefined;
  let clip = cache.get(id);
  if (!clip) {
    clip = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((data) => ({ data, mime: 'audio/webm' }));
    clip.catch(() => cache.delete(id));
    cache.set(id, clip);
  }
  return clip;
}

const keyOf = (id: string) => `letter:${id}`;

/** Play the letter's name; a no-op for letters without a recording. */
export async function playLetter(id: string): Promise<void> {
  const clip = letterClip(id);
  if (!clip) return;
  try {
    await player.play(await clip, keyOf(id));
  } catch {
    /* autoplay refused or undecodable: the fiche button stays available */
  }
}

/** ▶ / ⏸ state for one letter; the grid tile and the fiche button share it. */
export function useLetterAudio(id: string) {
  const key = keyOf(id);
  const [playing, setPlaying] = useState(() => player.playing() === key);
  useEffect(() => {
    setPlaying(player.playing() === key);
    return player.subscribe((k) => setPlaying(k === key));
  }, [key]);
  const toggle = () => {
    if (player.playing() === key) player.stop(key);
    else void playLetter(id);
  };
  return { available: hasLetterAudio(id), playing, toggle };
}
