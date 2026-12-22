/**
 * One player for the whole app (AUDIO_PLAN.md §3.2): starting a clip stops the previous one.
 * Re-encoded clips play in a shared HTMLAudioElement. Fallback clips (original take + trim
 * offsets, §4.4) play their kept part through Web Audio, which can start and stop at an exact
 * time even in a WebM file the browser can't seek in.
 */

export interface PlayableClip {
  data: ArrayBuffer;
  mime: string;
  trimStartMs?: number;
  trimEndMs?: number;
}

type Listener = (playingKey: string | null) => void;

let audio: HTMLAudioElement | null = null;
let url: string | null = null;
let ctx: AudioContext | null = null;
let source: AudioBufferSourceNode | null = null;
/** Fade at both ends of a kept part, so that cutting inside a sound doesn't click. */
const CUT_FADE_S = 0.008;
let playing: string | null = null;
const listeners = new Set<Listener>();

function setPlaying(key: string | null) {
  playing = key;
  listeners.forEach((l) => l(key));
}

function releaseUrl() {
  if (url) URL.revokeObjectURL(url);
  url = null;
}

function stopAll() {
  if (audio) {
    audio.onended = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  releaseUrl();
  if (source) {
    source.onended = null;
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source = null;
  }
}

export const player = {
  /** Play `clip`; `key` names the button that started it (to show ⏸ on that one only). */
  async play(clip: PlayableClip, key: string): Promise<void> {
    stopAll();
    setPlaying(key);
    try {
      if (clip.trimStartMs !== undefined) {
        ctx ??= new AudioContext();
        if (ctx.state === 'suspended') await ctx.resume();
        const buffer = await ctx.decodeAudioData(clip.data.slice(0));
        if (playing !== key) return; // another clip started meanwhile
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        const start = clip.trimStartMs / 1000;
        const end = clip.trimEndMs !== undefined ? clip.trimEndMs / 1000 : buffer.duration;
        node.onended = () => {
          if (source === node) {
            source = null;
            setPlaying(null);
          }
        };
        source = node;
        const length = Math.max(0.01, Math.min(end, buffer.duration) - start);
        const gain = ctx.createGain();
        const at = ctx.currentTime;
        const fade = Math.min(CUT_FADE_S, length / 2);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(1, at + fade);
        gain.gain.setValueAtTime(1, at + length - fade);
        gain.gain.linearRampToValueAtTime(0, at + length);
        node.connect(gain).connect(ctx.destination);
        node.start(at, start, length);
        return;
      }
      audio ??= new Audio();
      url = URL.createObjectURL(new Blob([clip.data], { type: clip.mime }));
      audio.src = url;
      audio.onended = () => {
        releaseUrl();
        setPlaying(null);
      };
      await audio.play();
    } catch (e) {
      stopAll();
      setPlaying(null);
      throw e;
    }
  },

  stop(key?: string): void {
    if (key !== undefined && playing !== key) return;
    stopAll();
    setPlaying(null);
  },

  playing(): string | null {
    return playing;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
