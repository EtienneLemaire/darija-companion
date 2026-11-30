/** Home cards that nudge the learner (PWA_PLAN.md §5, §8). Pure rules; storage lives in the UI. */

const DAY = 86_400_000;

/** True while a "Plus tard" tapped at `dismissedAt` still holds. */
export function dismissedRecently(dismissedAt: number | undefined, days: number, now = Date.now()): boolean {
  return dismissedAt !== undefined && Number.isFinite(dismissedAt) && now - dismissedAt < days * DAY;
}

export const INSTALL_HINT_SNOOZE_DAYS = 14;
export const BACKUP_REMINDER_SNOOZE_DAYS = 7;

/** "Installe Darija Companion" card: a phone browser tab, not dismissed in the last 14 days. */
export function installHintVisible(o: {
  runtime: 'apk' | 'pwa' | 'browser';
  mobile: boolean;
  dismissedAt?: number;
  now?: number;
}): boolean {
  return (
    o.runtime === 'browser' && o.mobile && !dismissedRecently(o.dismissedAt, INSTALL_HINT_SNOOZE_DAYS, o.now)
  );
}

/**
 * Backup reminder: the last export (or, if never, the first item) is older than `days`, and the
 * notebook holds at least `minItems` items (nothing much to lose before that).
 */
export function backupReminderDue(
  o: { now: number; lastBackupAt?: number; firstItemAt?: number; itemCount: number },
  { days = 14, minItems = 20 }: { days?: number; minItems?: number } = {},
): boolean {
  const reference = o.lastBackupAt ?? o.firstItemAt;
  return reference !== undefined && o.itemCount >= minItems && o.now - reference > days * DAY;
}
