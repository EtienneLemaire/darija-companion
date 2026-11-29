const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date (local time) as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Parse YYYY-MM-DD as a local date (not UTC). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Samedi 28 novembre" */
export function formatLongDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseIsoDate(date) : date;
  return capitalize(
    new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(d),
  );
}

/** "Mardi 24 nov." */
export function formatShortDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseIsoDate(date) : date;
  return capitalize(
    new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }).format(d),
  );
}

/** Monday 00:00 (local) of the week containing `now`. */
export function startOfWeek(now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

/** 8 → "08" */
export function lessonNumberLabel(n: number): string {
  return pad(n);
}
