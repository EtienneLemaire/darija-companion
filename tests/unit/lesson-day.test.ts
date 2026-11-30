import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  daysLeftLabel,
  effectiveLessonWeekday,
  inferLessonWeekday,
  nextLessonDate,
} from '../../src/domain/lessonDay';
import { isLeechMoment } from '../../src/domain/leech';
import { todayIso } from '../../src/domain/dates';

// 2026-11-26 is a Thursday (4).
describe('inferLessonWeekday', () => {
  it('three Thursdays → Thursday', () => {
    expect(inferLessonWeekday(['2026-11-12', '2026-11-19', '2026-11-26'])).toBe(4);
  });
  it('2 of the last 3 share a day', () => {
    expect(inferLessonWeekday(['2026-11-26', '2026-11-17', '2026-11-12', '2026-10-01'])).toBe(4);
  });
  it('mixed days → null', () => {
    expect(inferLessonWeekday(['2026-11-24', '2026-11-26', '2026-11-28'])).toBeNull();
  });
  it('one lesson → its weekday; none → null', () => {
    expect(inferLessonWeekday(['2026-11-24'])).toBe(2);
    expect(inferLessonWeekday([])).toBeNull();
  });
  it('the setting overrides the inference', () => {
    expect(effectiveLessonWeekday({ lessonWeekday: 1 }, ['2026-11-26'])).toBe(1);
    expect(effectiveLessonWeekday({ lessonWeekday: null }, ['2026-11-26'])).toBe(4);
  });
});

describe('nextLessonDate', () => {
  const monday = new Date(2026, 10, 30, 15);
  it('the next such weekday', () => {
    expect(todayIso(nextLessonDate(4, monday, []))).toBe('2026-12-03');
    expect(daysBetween(monday, nextLessonDate(4, monday, []))).toBe(3);
  });
  it('today when today is the lesson day and no lesson is recorded yet', () => {
    expect(todayIso(nextLessonDate(1, monday, []))).toBe('2026-11-30');
  });
  it('next week when today’s lesson is already recorded', () => {
    expect(todayIso(nextLessonDate(1, monday, ['2026-11-30']))).toBe('2026-12-07');
  });
  it('labels', () => {
    expect(daysLeftLabel(0)).toBe('Aujourd’hui');
    expect(daysLeftLabel(1)).toBe('Demain');
    expect(daysLeftLabel(3)).toBe('Dans 3 jours');
  });
});

describe('isLeechMoment', () => {
  it('at the 4th and 8th lapse, not the 5th', () => {
    expect(isLeechMoment({ lapses: 3 }, { lapses: 4 })).toBe(true);
    expect(isLeechMoment({ lapses: 4 }, { lapses: 5 })).toBe(false);
    expect(isLeechMoment({ lapses: 7 }, { lapses: 8 })).toBe(true);
    expect(isLeechMoment({ lapses: 4 }, { lapses: 4 })).toBe(false);
  });
});
