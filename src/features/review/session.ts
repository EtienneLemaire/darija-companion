import { todayIso } from '../../domain/dates';
import type { Rating } from '../../domain/types';

/** `mistakes`: "Revoir mes erreurs" before the lesson; ratings are logged, never rescheduled. */
export type SessionMode = 'daily' | 'extra' | 'practice' | 'mistakes';

/**
 * A review session in progress. Ratings are written to the database as they happen; this only
 * remembers the queue and position, in localStorage, so a session interrupted by Android killing
 * the app resumes where it stopped (same day only).
 */
export interface StoredSession {
  v: 1;
  day: string;
  mode: SessionMode;
  categoryId?: string;
  startedAt: number;
  queue: string[];
  index: number;
  /** All ratings given per card, in order. */
  ratings: Record<string, Rating[]>;
  moreNewAvailable: number;
  finishedAt?: number;
}

const KEY = 'darija.reviewSession';

export function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    if (s?.v !== 1 || !Array.isArray(s.queue) || s.day !== todayIso()) return null;
    return s;
  } catch {
    return null;
  }
}

export function writeSession(s: StoredSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* best effort */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function sameRequest(s: StoredSession, mode: SessionMode, categoryId?: string): boolean {
  return s.mode === mode && (s.categoryId ?? null) === (categoryId ?? null);
}

/** Apply a rating: move on, and put "Oublié" cards back at the end of the queue. */
export function applyRating(s: StoredSession, cardId: string, rating: Rating): StoredSession {
  const queue = rating === 'again' ? [...s.queue, cardId] : s.queue;
  const ratings = { ...s.ratings, [cardId]: [...(s.ratings[cardId] ?? []), rating] };
  const index = s.index + 1;
  return { ...s, queue, ratings, index, finishedAt: index >= queue.length ? Date.now() : undefined };
}

/**
 * Remove the copies of a card still ahead in the queue ("Mettre en pause": the "Oublié" rating put
 * it back at the end). Cards already shown stay, so the index doesn't move.
 */
export function dropFromQueue(s: StoredSession, cardId: string): StoredSession {
  const queue = [...s.queue.slice(0, s.index), ...s.queue.slice(s.index).filter((id) => id !== cardId)];
  return { ...s, queue, finishedAt: s.index >= queue.length ? (s.finishedAt ?? Date.now()) : undefined };
}

export interface SessionSummary {
  cards: number;
  goodOrEasy: number;
  hard: number;
  again: number;
  /** Cards to revisit: rated "Oublié" or "Hésité" at least once. */
  toRework: string[];
}

/** Each card counts once, by its weakest rating of the session. */
export function summarize(s: StoredSession): SessionSummary {
  const out: SessionSummary = { cards: 0, goodOrEasy: 0, hard: 0, again: 0, toRework: [] };
  for (const [cardId, rs] of Object.entries(s.ratings)) {
    out.cards++;
    if (rs.includes('again')) out.again++;
    else if (rs.includes('hard')) out.hard++;
    else out.goodOrEasy++;
    if (rs.includes('again') || rs.includes('hard')) out.toRework.push(cardId);
  }
  return out;
}
