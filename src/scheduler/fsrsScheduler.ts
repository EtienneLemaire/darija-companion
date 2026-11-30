import {
  createEmptyCard,
  fsrs,
  Rating as FsrsRating,
  State,
  type Card as FsrsCard,
  type Grade,
} from 'ts-fsrs';
import type { CardState, Rating } from '../domain/types';
import type { IntervalPreview, SchedulableCard, Scheduler, ScheduleOutcome } from './types';

/** What we keep in `cards.schedulerState`: the ts-fsrs card, dates as epoch ms (JSON-safe). */
interface StoredFsrs {
  v: 1;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  due: number;
  last_review?: number;
}

const GRADE: Record<Rating, Grade> = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
};

const STATE: Record<number, CardState> = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'relearning',
};

function isStored(x: unknown): x is StoredFsrs {
  return (
    typeof x === 'object' &&
    x !== null &&
    (x as StoredFsrs).v === 1 &&
    typeof (x as StoredFsrs).stability === 'number' &&
    typeof (x as StoredFsrs).due === 'number'
  );
}

/**
 * One 10-minute step, to learn and to relearn (REVIEW_V3_PLAN.md §3). A 1-minute step only tested
 * short-term memory and brought the same card back within the session; "Su" on a new card now
 * graduates it (~2 days), the next day's review is what makes it stick.
 */
const LEARNING_STEPS = ['10m'] as const;
const RELEARNING_STEPS = ['10m'] as const;

function toFsrs(card: SchedulableCard, now: number): FsrsCard {
  const s = card.schedulerState;
  if (card.state !== 'new' && isStored(s)) {
    const steps = s.state === State.Relearning ? RELEARNING_STEPS : LEARNING_STEPS;
    return {
      stability: s.stability,
      difficulty: s.difficulty,
      scheduled_days: s.scheduled_days,
      // A card stored mid-way through older, longer steps (1 min / 10 min) resumes at the last step.
      learning_steps: Math.min(s.learning_steps, steps.length - 1),
      reps: s.reps,
      lapses: s.lapses,
      state: s.state as State,
      due: new Date(s.due),
      last_review: s.last_review !== undefined ? new Date(s.last_review) : undefined,
    };
  }
  // Never reviewed (or state was reset): a fresh FSRS card.
  return createEmptyCard(new Date(Math.min(card.due, now)));
}

function fromFsrs(c: FsrsCard): StoredFsrs {
  return {
    v: 1,
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    due: c.due.getTime(),
    last_review: c.last_review ? c.last_review.getTime() : undefined,
  };
}

export function createFsrsScheduler(
  options: { requestRetention?: number; maximumIntervalDays?: number } = {},
): Scheduler {
  const engine = fsrs({
    request_retention: options.requestRetention ?? 0.9,
    maximum_interval: options.maximumIntervalDays ?? 3 * 365,
    // Fuzz spreads review intervals (>= ~3 days) by a few percent, so cards learnt together don't
    // keep coming back as the same pack day after day. It is seeded by the review time, reps and
    // memory state: same card + now → same interval (a preview only matches a rating at the same `now`).
    enable_fuzz: true,
    enable_short_term: true,
    learning_steps: [...LEARNING_STEPS],
    relearning_steps: [...RELEARNING_STEPS],
  });

  return {
    name: 'fsrs',

    preview(card, now) {
      const log = engine.repeat(toFsrs(card, now), new Date(now));
      const out = {} as Record<Rating, IntervalPreview>;
      for (const r of Object.keys(GRADE) as Rating[]) {
        const due = log[GRADE[r]].card.due.getTime();
        out[r] = { due, interval: Math.max(0, due - now) };
      }
      return out;
    },

    rate(card, rating, now): ScheduleOutcome {
      const { card: next } = engine.next(toFsrs(card, now), new Date(now), GRADE[rating]);
      return {
        state: STATE[next.state] ?? 'review',
        due: next.due.getTime(),
        // Our counters keep counting across resets of the FSRS memory state.
        reps: card.reps + 1,
        lapses: card.lapses + (rating === 'again' && card.state === 'review' ? 1 : 0),
        lastReviewedAt: now,
        schedulerState: fromFsrs(next),
      };
    },
  };
}
