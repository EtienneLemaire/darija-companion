import { T } from './thresholds';
import { alignTakes, type Voiceprint } from './voice';

/**
 * Where a failed take moves away from the teacher's (PRONUNCIATION_PLAN.md §12). Pure. It never
 * changes the verdict: it reads the same alignment, finds its worst moment, and gives the passage to
 * replay in both recordings. It names no letter: that wasn't measured.
 */

/** Length of one voiceprint frame. */
const FRAME_MS = 20;

export type Place = 'start' | 'middle' | 'end';

/** Part of a recording, ms from its start. */
export interface Passage {
  fromMs: number;
  toMs: number;
}

export interface Spot {
  place: Place;
  teacher: Passage;
  learner: Passage;
}

/** What `findSpot` needs of a take. */
export interface Located {
  voice: Voiceprint;
  /** Length of the speech. */
  speechMs: number;
  /** Where the speech starts in the recording. */
  speechStartMs: number;
  /** Where the voiceprint starts in the recording (it keeps a margin before the speech). */
  voiceStartMs: number;
}

/** `halfMs` around `centre`, kept inside the speech. */
function passage(take: Located, frame: number, halfMs: number): Passage {
  const end = take.speechStartMs + take.speechMs;
  const centre = take.voiceStartMs + (frame + 0.5) * FRAME_MS;
  const fromMs = Math.max(take.speechStartMs, Math.min(centre - halfMs, end - 2 * halfMs));
  return { fromMs, toMs: Math.min(end, fromMs + 2 * halfMs) };
}

/** `undefined` when the difference isn't in one place (another word, or too little speech to tell). */
export function findSpot(teacher: Located, learner: Located, kind: 'word' | 'sentence'): Spot | undefined {
  // The margins around the speech are room noise, different in every recording.
  const inSpeech = (take: Located, frame: number) => {
    const first = Math.floor((take.speechStartMs - take.voiceStartMs) / FRAME_MS);
    return frame >= first && frame <= first + take.speechMs / FRAME_MS;
  };
  const steps = (alignTakes(teacher.voice, learner.voice) ?? []).filter(
    (s) => inSpeech(teacher, s.teacher) && inSpeech(learner, s.learner),
  );
  const half = (T.spotSmoothSteps - 1) / 2;
  if (steps.length < T.spotSmoothSteps) return undefined;

  let worst = 0;
  let worstCost = -Infinity;
  let far = 0;
  steps.forEach((_, i) => {
    const around = steps.slice(Math.max(0, i - half), i + half + 1);
    const cost = around.reduce((sum, s) => sum + s.cost, 0) / around.length;
    if (cost > T.spotFarCost) far++;
    if (cost > worstCost) [worst, worstCost] = [i, cost];
  });
  if (far / steps.length >= T.spotMaxShare) return undefined;

  const at = steps[worst];
  const centreMs = learner.voiceStartMs + (at.learner + 0.5) * FRAME_MS;
  const u = (centreMs - learner.speechStartMs) / learner.speechMs;
  const halfMs = kind === 'sentence' ? T.spotHalfSentenceMs : T.spotHalfWordMs;
  return {
    place: u < T.spotEdge ? 'start' : u > 1 - T.spotEdge ? 'end' : 'middle',
    teacher: passage(teacher, at.teacher, halfMs),
    learner: passage(learner, at.learner, halfMs),
  };
}
