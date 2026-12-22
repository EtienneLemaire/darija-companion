import type { Place, Tempo, Verdict } from '../audio/analysis';
import type { Uncounted } from './session';

/** What the game says after a take (PRONUNCIATION_PLAN.md §12): short, kind, in French. */
export interface Message {
  /** Bold first line. */
  title: string;
  /** What to do. */
  text: string;
}

export const VERDICT_TEXT: Record<Verdict, Message> = {
  same: { title: 'Comme le prof', text: 'Ça sonne pareil.' },
  close: { title: 'Presque', text: 'Écoute les deux à la suite, puis réessaie.' },
  different: { title: 'Pas encore', text: 'Réécoute le prof, puis redis-le en entier.' },
};

/** Instead of the verdict's text when the difference is mostly in one place. « Vers »: it's a lead. */
export const PLACE_TEXT: Record<Place, string> = {
  start: "C'est surtout vers le début que ça s'éloigne du prof.",
  middle: "C'est surtout vers le milieu que ça s'éloigne du prof.",
  end: "C'est surtout vers la fin que ça s'éloigne du prof.",
};

export const TEMPO_TEXT: Record<Tempo, string> = {
  tooFast: 'Un peu rapide : prends le temps du prof.',
  tooSlow: "Plus lent que le prof : c'est normal au début.",
};

export const UNCOUNTED_TEXT: Record<Uncounted, string> = {
  silent: "Je n'ai rien entendu, rapproche-toi du micro.",
  partial: "Je n'ai entendu qu'un bout, réessaie en entier.",
  failed: "Je n'arrive pas à comparer cette fois. Écoute les deux et réessaie.",
};

/** Full question for the À demander list. */
export const askText = (latin: string) => `Prononciation de « ${latin} » ?`;

/** Attempt label in the summary: « 1er essai », « 2e essai ». */
export const attemptLabel = (n: number) => (n === 1 ? '1er essai' : `${n}e essai`);
