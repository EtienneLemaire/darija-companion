import type { CardState, Rating } from '../domain/types';

/** The scheduling fields of a stored card (see `cardSchema`). */
export interface SchedulableCard {
  state: CardState;
  due: number;
  reps: number;
  lapses: number;
  lastReviewedAt?: number;
  schedulerState?: unknown;
}

/** New scheduling fields after a rating. */
export interface ScheduleOutcome {
  state: CardState;
  due: number;
  reps: number;
  lapses: number;
  lastReviewedAt: number;
  schedulerState: unknown;
}

export interface IntervalPreview {
  /** When the card would be due again (epoch ms). */
  due: number;
  /** due - now, in ms. */
  interval: number;
}

/**
 * Scheduling behind an interface (spec §6) so the algorithm can change without touching the UI.
 * Implementations are pure: same card + rating + now → same outcome.
 */
export interface Scheduler {
  readonly name: string;
  preview(card: SchedulableCard, now: number): Record<Rating, IntervalPreview>;
  rate(card: SchedulableCard, rating: Rating, now: number): ScheduleOutcome;
}
