const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Short interval label for the rating buttons: "< 1 min", "10 min", "5 h", "3 j", "2 mois", "1,5 an". */
export function formatInterval(ms: number): string {
  if (ms < MIN) return '< 1 min';
  if (ms < HOUR) return `${Math.round(ms / MIN)} min`;
  if (ms < DAY) return `${Math.round(ms / HOUR)} h`;
  const days = Math.round(ms / DAY);
  if (days < 31) return `${days} j`;
  if (days < 365) return `${Math.round(days / 30)} mois`;
  const years = Math.round((days / 365) * 10) / 10;
  return `${String(years).replace('.', ',')} an${years >= 2 ? 's' : ''}`;
}

/** "aujourd'hui", "demain", "dans 3 jours", "dans 2 mois" — for the review status callout. */
export function formatDueRelative(due: number, now: number): string {
  if (due <= now) return 'maintenant';
  const startOfDay = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return 'demain';
  if (days < 31) return `dans ${days} jours`;
  if (days < 365) return `dans ${Math.round(days / 30)} mois`;
  return `dans ${Math.round(days / 365)} an${days >= 730 ? 's' : ''}`;
}
