import { parseIsoDate, todayIso } from './dates';

/**
 * The weekday of the lesson (REVIEW_V2_PLAN.md §6.1), 0 = Sunday … 6 = Saturday (Date#getDay).
 * Set in Réglages, or inferred from the recorded lessons.
 */

export const WEEKDAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/** Short labels for the 7-day dots, indexed like Date#getDay. */
export const WEEKDAY_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

/**
 * The weekday shared by at least 2 of the last 3 lessons; with a single lesson, its weekday;
 * otherwise null. `lessonDates` are YYYY-MM-DD, in any order.
 */
export function inferLessonWeekday(lessonDates: string[]): number | null {
  const last = [...new Set(lessonDates)].sort().reverse().slice(0, 3);
  if (last.length === 0) return null;
  const days = last.map((d) => parseIsoDate(d).getDay());
  if (days.length === 1) return days[0];
  const counts = new Map<number, number>();
  for (const d of days) counts.set(d, (counts.get(d) ?? 0) + 1);
  // The most recent lesson's weekday wins a tie (cannot happen with 3 lessons and a >= 2 rule).
  for (const d of days) if ((counts.get(d) ?? 0) >= 2) return d;
  return null;
}

export function effectiveLessonWeekday(
  settings: { lessonWeekday?: number | null },
  lessonDates: string[],
): number | null {
  return settings.lessonWeekday ?? inferLessonWeekday(lessonDates);
}

/**
 * The next lesson: today if today is the lesson day and no lesson is recorded for today yet,
 * else the next such weekday. Midnight, local time.
 */
export function nextLessonDate(weekday: number, today: Date, lessonDates: string[]): Date {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayRecorded = lessonDates.includes(todayIso(d));
  let ahead = (weekday - d.getDay() + 7) % 7;
  if (ahead === 0 && todayRecorded) ahead = 7;
  d.setDate(d.getDate() + ahead);
  return d;
}

/** Whole days between two local midnights. */
export function daysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** "Aujourd'hui" / "Demain" / "Dans 3 jours". */
export function daysLeftLabel(days: number): string {
  if (days <= 0) return 'Aujourd’hui';
  if (days === 1) return 'Demain';
  return `Dans ${days} jours`;
}

/** "Mardi · dans 6 jours" (Leçons' "Prochaine leçon" card); null when the lesson day is unknown. */
export function nextLessonTitle(next: { weekday: number | null; daysLeft?: number } | undefined): string | null {
  if (!next || next.weekday === null) return null;
  const name = WEEKDAY_NAMES[next.weekday];
  const day = name.charAt(0).toUpperCase() + name.slice(1);
  return next.daysLeft === undefined ? day : `${day} · ${daysLeftLabel(next.daysLeft).toLowerCase()}`;
}

/**
 * The lesson being captured (SIMPLIFICATION_PLAN.md §3.2): the latest lesson by date, until the next
 * lesson day after it (that day included, the new lesson hasn't been created yet: none). `weekday`:
 * the effective lesson weekday; unknown, the lesson stays current for 7 days. Replaces the stored
 * "En cours" status, which nothing writes any more.
 */
export function currentLesson<L extends { date: string; number: number }>(
  lessons: L[],
  today: Date,
  weekday: number | null,
): L | null {
  if (lessons.length === 0) return null;
  const latest = lessons.reduce((a, b) =>
    b.date > a.date || (b.date === a.date && b.number > a.number) ? b : a,
  );
  const held = parseIsoDate(latest.date);
  const ahead = weekday === null ? 7 : (weekday - held.getDay() + 7) % 7 || 7;
  const next = new Date(held.getFullYear(), held.getMonth(), held.getDate() + ahead);
  return daysBetween(today, next) > 0 ? latest : null;
}
