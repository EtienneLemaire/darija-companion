import { describe, expect, it } from 'vitest';
import { createFsrsScheduler, formatInterval, formatDueRelative } from '../../src/scheduler';
import type { SchedulableCard } from '../../src/scheduler';

const NOW = new Date(2026, 10, 28, 9, 0, 0).getTime();
const DAY = 86_400_000;
const fresh = (): SchedulableCard => ({ state: 'new', due: NOW, reps: 0, lapses: 0 });

describe('fsrsScheduler', () => {
  const sch = createFsrsScheduler();

  it('previews increasing intervals again < hard < good < easy', () => {
    const p = sch.preview(fresh(), NOW);
    expect(p.again.interval).toBeLessThan(p.hard.interval);
    expect(p.hard.interval).toBeLessThanOrEqual(p.good.interval);
    expect(p.good.interval).toBeLessThan(p.easy.interval);
    expect(p.again.interval).toBeLessThan(15 * 60_000); // learning step
    expect(p.easy.interval).toBeGreaterThanOrEqual(DAY);
  });

  it('is deterministic and the preview matches what rate() stores', () => {
    const p = sch.preview(fresh(), NOW);
    const r1 = sch.rate(fresh(), 'easy', NOW);
    const r2 = sch.rate(fresh(), 'easy', NOW);
    expect(r1).toEqual(r2);
    expect(r1.due).toBe(p.easy.due);
    expect(r1.state).toBe('review');
    expect(r1.reps).toBe(1);
    expect(r1.lastReviewedAt).toBe(NOW);
  });

  it('round-trips its state through JSON (IndexedDB / backup) and grows intervals on success', () => {
    let card: SchedulableCard = fresh();
    let now = NOW;
    let lastInterval = 0;
    for (let i = 0; i < 4; i++) {
      const out = sch.rate(card, 'good', now);
      card = JSON.parse(JSON.stringify({ ...card, ...out })) as SchedulableCard;
      if (out.state === 'review') {
        expect(out.due - now).toBeGreaterThanOrEqual(lastInterval);
        lastInterval = out.due - now;
      }
      now = out.due;
    }
    expect(card.state).toBe('review');
    expect(card.reps).toBe(4);
  });

  it('a lapse on a review card counts and relearns', () => {
    let card: SchedulableCard = { ...fresh(), ...sch.rate(fresh(), 'easy', NOW) };
    const out = sch.rate(card, 'again', card.due);
    card = { ...card, ...out };
    expect(card.lapses).toBe(1);
    expect(card.state).toBe('relearning');
    expect(card.due - out.lastReviewedAt).toBeLessThan(DAY);
  });

  it('fuzzes review intervals so cards learnt together drift apart', () => {
    // The same mature card, reviewed at different moments, gets different 'good' intervals in days.
    let card: SchedulableCard = fresh();
    let now = NOW;
    for (let i = 0; i < 3; i++) {
      card = { ...card, ...sch.rate(card, 'good', now) };
      now = card.due;
    }
    const days = new Set<number>();
    for (let m = 0; m < 20; m++) {
      const out = sch.rate(card, 'good', now + m * 60_000);
      days.add(Math.round((out.due - now) / DAY));
    }
    expect(days.size).toBeGreaterThan(1);
  });

  it('treats a reset card (state new, old schedulerState) as fresh', () => {
    const reviewed = { ...fresh(), ...sch.rate(fresh(), 'easy', NOW) };
    const reset: SchedulableCard = { ...reviewed, state: 'new', due: NOW + DAY };
    const freshThen: SchedulableCard = { ...fresh(), due: NOW + DAY };
    expect(sch.preview(reset, NOW + DAY).easy.interval).toBe(sch.preview(freshThen, NOW + DAY).easy.interval);
  });
});

describe('formatInterval', () => {
  it('formats short and long intervals in French', () => {
    expect(formatInterval(30_000)).toBe('< 1 min');
    expect(formatInterval(10 * 60_000)).toBe('10 min');
    expect(formatInterval(5 * 3_600_000)).toBe('5 h');
    expect(formatInterval(3 * DAY)).toBe('3 j');
    expect(formatInterval(62 * DAY)).toBe('2 mois');
    expect(formatInterval(548 * DAY)).toBe('1,5 an');
  });

  it('formats a due date relative to now', () => {
    expect(formatDueRelative(NOW - 1, NOW)).toBe('maintenant');
    expect(formatDueRelative(NOW + DAY, NOW)).toBe('demain');
    expect(formatDueRelative(NOW + 3 * DAY, NOW)).toBe('dans 3 jours');
  });
});
