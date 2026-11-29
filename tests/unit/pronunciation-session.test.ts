import { describe, expect, it } from 'vitest';
import {
  initialSession,
  roundOver,
  sessionReducer,
  sessionScore,
  type SessionEvent,
  type SessionState,
} from '../../src/domain/pronunciation/session';

const play = (s: SessionState, ...events: SessionEvent[]) => events.reduce(sessionReducer, s);
const take = (passed: boolean): SessionEvent[] => [
  { type: 'listened' },
  { type: 'stopped' },
  { type: 'analysed', outcome: { ok: true, passed } },
];
const start = (s: SessionState, id = 'a'): SessionState =>
  play(s, { type: 'roundStart', itemId: id }, { type: 'clipReady' });

describe('pronunciation session', () => {
  it('passing ends the round; stars per attempt', () => {
    let s = start(initialSession());
    s = play(s, ...take(true));
    expect(s.phase).toBe('feedback');
    expect(roundOver(s)).toBe(true);
    expect(play(s, { type: 'retry' }).phase).toBe('feedback'); // no retry once passed
    s = play(s, { type: 'next' });
    expect(s.results[0]).toMatchObject({ passed: true, attempts: 1, stars: 3 });

    s = start(s, 'b');
    s = play(s, ...take(false), { type: 'retry' }, ...take(true), { type: 'next' });
    expect(s.results[1].stars).toBe(2);

    s = start(s, 'c');
    s = play(s, ...take(false), { type: 'retry' }, ...take(false), { type: 'retry' }, ...take(true), {
      type: 'next',
    });
    expect(s.results[2].stars).toBe(1);
  });

  it('4 attempts at most', () => {
    let s = start(initialSession());
    for (let i = 0; i < 4; i++) s = play(s, ...take(false), { type: 'retry' });
    expect(s.round?.attempts).toBe(4);
    expect(s.phase).toBe('feedback');
    expect(roundOver(s)).toBe(true);
    s = play(s, { type: 'next' });
    expect(s.results[0]).toMatchObject({ passed: false, skipped: false, stars: 0, attempts: 4 });
  });

  it('skip = 0★, from any phase', () => {
    const s = play(start(initialSession()), { type: 'listened' }, { type: 'skip' });
    expect(s.results[0]).toMatchObject({ skipped: true, stars: 0, attempts: 0 });
    expect(s.phase).toBe('loading');
  });

  it('unjudged takes are not counted, at most 2 in a row', () => {
    let s = start(initialSession());
    const silent: SessionEvent[] = [
      { type: 'listened' },
      { type: 'stopped' },
      { type: 'analysed', outcome: { ok: false, reason: 'silent' } },
    ];
    s = play(s, ...silent);
    expect(s.round).toMatchObject({ attempts: 0, uncounted: 1, note: 'silent' });
    s = play(s, { type: 'retry' }, ...silent, { type: 'retry' });
    expect(s.round).toMatchObject({ attempts: 0, uncounted: 2 });
    s = play(s, ...silent);
    expect(s.round).toMatchObject({ attempts: 1, uncounted: 0, passed: false, note: 'silent' });
  });

  it('an interruption restarts the round at listening without counting', () => {
    const s = play(start(initialSession()), { type: 'listened' }, { type: 'interrupted' });
    expect(s.phase).toBe('listening');
    expect(s.round?.attempts).toBe(0);
  });

  it('a skipped clip lets the page draw the next item; an empty pool ends the series', () => {
    let s = play(initialSession(), { type: 'roundStart', itemId: 'long' }, { type: 'clipSkipped' });
    expect(s.phase).toBe('loading');
    expect(s.round).toBeNull();
    expect(s.results).toEqual([]);
    s = start(s, 'ok');
    expect(s.round?.itemId).toBe('ok');
    s = play(s, ...take(true), { type: 'next' }, { type: 'poolEmpty' });
    expect(s.phase).toBe('summary');
    expect(sessionScore(s)).toMatchObject({ passed: 1, played: 1, stars: 3 });
  });

  it('the series ends after `target` items', () => {
    let s = initialSession('game', 2);
    s = play(start(s, 'a'), { type: 'skip' });
    s = play(start(s, 'b'), ...take(true), { type: 'next' });
    expect(s.phase).toBe('summary');
  });

  it('compare mode: no attempts and no stars, retry always possible', () => {
    let s = start(initialSession('compare'));
    s = play(s, ...take(true));
    expect(s.round?.attempts).toBe(0);
    expect(roundOver(s)).toBe(false);
    s = play(s, { type: 'retry' });
    expect(s.phase).toBe('listening');
    s = play(s, ...take(true), { type: 'next' });
    expect(s.results[0]).toMatchObject({ stars: 0, passed: false, attempts: 0 });
  });
});
