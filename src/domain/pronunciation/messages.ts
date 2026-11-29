import type { Finding, Position } from '../audio/analysis/compare';
import type { Uncounted } from './session';

/**
 * Findings → short, kind French messages (PRONUNCIATION_PLAN.md §3.3). At most 2 shown, erreur first.
 * Positions are said as début / milieu / fin, never as a letter.
 */

export const MAX_SHOWN = 2;

export const POSITION_TEXT: Record<Position, string> = {
  debut: 'au début',
  milieu: 'au milieu',
  fin: 'vers la fin',
};

export interface FindingMessage {
  /** Bold first line: what differs. */
  title: string;
  /** What to do. */
  text: string;
}

export function findingMessage(f: Finding): FindingMessage {
  const pos = POSITION_TEXT[f.position];
  switch (f.kind) {
    case 'extraSyllable':
      return f.cluster
        ? {
            title: `Une voyelle en trop ${pos}`,
            text: `Dis « ${f.cluster} » d'un seul coup, sans « e » entre les deux.`,
          }
        : {
            title: `Une syllabe en trop ${pos}`,
            text: `Le prof en fait ${f.teacherCount}, tu en fais ${f.learnerCount}.`,
          };
    case 'missingSyllable':
      return {
        title: `Il manque une syllabe ${pos}`,
        text: `Le prof en fait ${f.teacherCount}, tu en fais ${f.learnerCount}.`,
      };
    case 'shortGeminate':
      return { title: `Le « ${f.geminate} » est trop court`, text: 'Tiens le son un peu plus longtemps.' };
    case 'extraPause':
      return { title: 'Pas de pause ici', text: 'Enchaîne comme le prof.' };
    case 'stretched':
      return { title: 'Tu allonges ce passage', text: 'Le prof le dit plus court.' };
    case 'tooFast':
      return { title: 'Un peu rapide', text: 'Prends le temps du prof.' };
    case 'tooSlow':
      return { title: 'Plus lent que le prof', text: "C'est normal au début." };
  }
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One line: « Un peu rapide : prends le temps du prof. » */
export function findingLine(f: Finding): string {
  const m = findingMessage(f);
  return `${m.title} : ${lowerFirst(m.text)}`;
}

/** Short form, for À demander and the summary: « une voyelle en trop au début ». */
export function findingShort(f: Finding): string {
  const pos = POSITION_TEXT[f.position];
  switch (f.kind) {
    case 'extraSyllable':
      return f.cluster ? `une voyelle en trop ${pos}` : `une syllabe en trop ${pos}`;
    case 'missingSyllable':
      return `une syllabe en moins ${pos}`;
    case 'shortGeminate':
      return `le « ${f.geminate} » trop court`;
    case 'extraPause':
      return `une pause en trop ${pos}`;
    case 'stretched':
      return `un passage trop long ${pos}`;
    case 'tooFast':
      return 'trop rapide';
    case 'tooSlow':
      return 'trop lent';
  }
}

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The findings shown: erreur first, then by position, at most 2. */
export function shownFindings(findings: Finding[]): Finding[] {
  return [...findings]
    .sort((a, b) => (a.level === b.level ? a.at - b.at : a.level === 'erreur' ? -1 : 1))
    .slice(0, MAX_SHOWN);
}

/** Full question for the À demander list. */
export function askText(latin: string, finding?: Finding | null): string {
  return finding
    ? `Prononciation de « ${latin} » : ${findingShort(finding)} ?`
    : `Prononciation de « ${latin} » ?`;
}

export const SUCCESS = { title: 'Comme le prof', text: 'Rythme, longueurs et syllabes : ça colle.' } as const;

export const UNCOUNTED_TEXT: Record<Uncounted, string> = {
  silent: "Je n'ai rien entendu, rapproche-toi du micro.",
  partial: "Je n'ai entendu qu'un bout, réessaie en entier.",
  align: "Je n'arrive pas à comparer cette fois. Écoute les deux et réessaie.",
};

/** Attempt label in the summary: « 1er essai », « 2e essai ». */
export const attemptLabel = (n: number) => (n === 1 ? '1er essai' : `${n}e essai`);
