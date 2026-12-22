/**
 * One pronunciation series as a pure reducer (PRONUNCIATION_PLAN.md §3.2). The page draws the items
 * (picker), plays and records; this only decides what happens next. Held in memory only.
 */

export const MAX_ATTEMPTS = 4;
export const MAX_UNCOUNTED = 2;
export const SESSION_LENGTH = 8;

export type Phase = 'loading' | 'listening' | 'recording' | 'analysing' | 'feedback' | 'summary';

/** Why a take wasn't judged (not counted as an attempt). */
export type Uncounted = 'silent' | 'partial' | 'failed';

/** What the reducer needs of an analysis result. */
export type TakeOutcome = { ok: false; reason: Uncounted } | { ok: true; passed: boolean };

export interface RoundResult {
  itemId: string;
  /** Counted attempts. */
  attempts: number;
  passed: boolean;
  skipped: boolean;
  stars: 0 | 1 | 2 | 3;
}

export interface Round {
  itemId: string;
  /** Counted attempts so far. */
  attempts: number;
  /** Uncounted takes in a row. */
  uncounted: number;
  passed: boolean;
  /** The last take wasn't judged: why. */
  note?: Uncounted;
}

export interface SessionState {
  /** 'compare' = listen-and-compare fallback (§3.6): no attempts, stars or score. */
  mode: 'game' | 'compare';
  target: number;
  phase: Phase;
  round: Round | null;
  results: RoundResult[];
}

export type SessionEvent =
  | { type: 'roundStart'; itemId: string }
  /** The clip loaded and is usable. */
  | { type: 'clipReady' }
  /** The clip is too long or unusable: dropped, the page draws another item. */
  | { type: 'clipSkipped' }
  | { type: 'listened' }
  | { type: 'stopped' }
  | { type: 'analysed'; outcome: TakeOutcome }
  | { type: 'retry' }
  /** App went to the background: restart the round at listening, no attempt counted. */
  | { type: 'interrupted' }
  | { type: 'next' }
  | { type: 'skip' }
  /** No item left to draw. */
  | { type: 'poolEmpty' };

export function initialSession(mode: SessionState['mode'] = 'game', target = SESSION_LENGTH): SessionState {
  return { mode, target, phase: 'loading', round: null, results: [] };
}

export function starsFor(attempts: number, passed: boolean): RoundResult['stars'] {
  if (!passed) return 0;
  return attempts <= 1 ? 3 : attempts === 2 ? 2 : 1;
}

/** The round can't go on: passed, or out of attempts (game mode). */
export function roundOver(state: SessionState): boolean {
  const r = state.round;
  if (!r || state.mode === 'compare') return false;
  return r.passed || r.attempts >= MAX_ATTEMPTS;
}

function finishRound(state: SessionState, skipped: boolean): SessionState {
  const r = state.round;
  if (!r) return state;
  const passed = state.mode === 'game' && r.passed && !skipped;
  const results = [
    ...state.results,
    {
      itemId: r.itemId,
      attempts: r.attempts,
      passed,
      skipped: skipped && !r.passed,
      stars: starsFor(r.attempts, passed),
    },
  ];
  return { ...state, results, round: null, phase: results.length >= state.target ? 'summary' : 'loading' };
}

export function sessionReducer(state: SessionState, ev: SessionEvent): SessionState {
  const r = state.round;
  switch (ev.type) {
    case 'roundStart':
      if (state.phase !== 'loading' || r) return state;
      return { ...state, round: { itemId: ev.itemId, attempts: 0, uncounted: 0, passed: false } };
    case 'clipReady':
      return r && state.phase === 'loading' ? { ...state, phase: 'listening' } : state;
    case 'clipSkipped':
      return state.phase === 'loading' ? { ...state, round: null } : state;
    case 'listened':
      return state.phase === 'listening' ? { ...state, phase: 'recording' } : state;
    case 'stopped':
      return state.phase === 'recording' ? { ...state, phase: 'analysing' } : state;
    case 'analysed': {
      if (!r || state.phase !== 'analysing') return state;
      const o = ev.outcome;
      if (state.mode === 'compare')
        return { ...state, phase: 'feedback', round: { ...r, note: o.ok ? undefined : o.reason } };
      if (!o.ok && r.uncounted < MAX_UNCOUNTED)
        return { ...state, phase: 'feedback', round: { ...r, uncounted: r.uncounted + 1, note: o.reason } };
      // Counted: a judged take, or the third unjudged one in a row (so the loop can't get stuck).
      return {
        ...state,
        phase: 'feedback',
        round: {
          ...r,
          attempts: r.attempts + 1,
          uncounted: 0,
          passed: o.ok && o.passed,
          note: o.ok ? undefined : o.reason,
        },
      };
    }
    case 'retry':
      if (!r || state.phase !== 'feedback' || roundOver(state)) return state;
      return { ...state, phase: 'listening' };
    case 'interrupted':
      if (!r || !['listening', 'recording', 'analysing'].includes(state.phase)) return state;
      return { ...state, phase: 'listening' };
    case 'next':
      if (!r || state.phase !== 'feedback') return state;
      return finishRound(state, state.mode === 'game' && !r.passed && r.attempts < MAX_ATTEMPTS);
    case 'skip':
      if (!r || state.phase === 'summary') return state;
      return finishRound(state, !r.passed);
    case 'poolEmpty':
      return state.phase === 'loading' && !r ? { ...state, phase: 'summary' } : state;
  }
}

export function sessionScore(state: SessionState) {
  const passed = state.results.filter((x) => x.passed).length;
  return {
    passed,
    played: state.results.length,
    stars: state.results.reduce((n, x) => n + x.stars, 0),
    firstTry: state.results.filter((x) => x.passed && x.attempts === 1).length,
    missed: state.results.length - passed,
  };
}
