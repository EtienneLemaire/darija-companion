/** "Plus tard" timestamps of the Home cards, kept in localStorage (PWA_PLAN.md §5, §8). */
export const INSTALL_HINT_KEY = 'darija.installHint.dismissedAt';
export const BACKUP_REMINDER_KEY = 'darija.backupReminder.dismissedAt';

export function readDismissedAt(key: string): number | undefined {
  try {
    const n = Number(localStorage.getItem(key));
    return n > 0 ? n : undefined;
  } catch {
    return undefined;
  }
}

export function dismissNow(key: string, now = Date.now()): void {
  try {
    localStorage.setItem(key, String(now));
  } catch {
    /* storage full or blocked: the card just comes back */
  }
}
