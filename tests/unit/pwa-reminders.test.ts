import { describe, expect, it } from 'vitest';
import { itemsRepo } from '../../src/data';
import { backupRepo } from '../../src/data';
import { backupReminderDue, dismissedRecently, installHintVisible } from '../../src/domain/reminders';

const DAY = 86_400_000;
const now = 1_800_000_000_000;

describe('install hint (PWA_PLAN.md §5)', () => {
  it('shows only in a phone browser tab', () => {
    expect(installHintVisible({ runtime: 'browser', mobile: true, now })).toBe(true);
    expect(installHintVisible({ runtime: 'browser', mobile: false, now })).toBe(false);
    expect(installHintVisible({ runtime: 'pwa', mobile: true, now })).toBe(false);
    expect(installHintVisible({ runtime: 'apk', mobile: true, now })).toBe(false);
  });

  it('"Plus tard" hides it for 14 days', () => {
    const o = { runtime: 'browser' as const, mobile: true, now };
    expect(installHintVisible({ ...o, dismissedAt: now - 13 * DAY })).toBe(false);
    expect(installHintVisible({ ...o, dismissedAt: now - 15 * DAY })).toBe(true);
  });

  it('ignores a garbage timestamp', () => {
    expect(dismissedRecently(Number.NaN, 14, now)).toBe(false);
    expect(dismissedRecently(undefined, 14, now)).toBe(false);
  });
});

describe('backup reminder (PWA_PLAN.md §8)', () => {
  it('needs 20 items and 14 days since the last export', () => {
    const base = { now, itemCount: 20 };
    expect(backupReminderDue({ ...base, lastBackupAt: now - 15 * DAY })).toBe(true);
    expect(backupReminderDue({ ...base, lastBackupAt: now - 13 * DAY })).toBe(false);
    expect(backupReminderDue({ ...base, itemCount: 19, lastBackupAt: now - 15 * DAY })).toBe(false);
  });

  it('counts from the first item when there was never an export', () => {
    expect(backupReminderDue({ now, itemCount: 30, firstItemAt: now - 20 * DAY })).toBe(true);
    expect(backupReminderDue({ now, itemCount: 30, firstItemAt: now - 2 * DAY })).toBe(false);
    expect(backupReminderDue({ now, itemCount: 0 })).toBe(false);
  });

  it('the repository applies the 20-item threshold', async () => {
    const later = Date.now() + 15 * DAY;
    for (let i = 0; i < 19; i++)
      await itemsRepo.create({ type: 'word', french: `mot ${i}`, darijaLatin: `kelma${i}` });
    expect((await backupRepo.needsReminder(later)).due).toBe(false);
    await itemsRepo.create({ type: 'word', french: 'mot 19', darijaLatin: 'kelma19' });
    expect((await backupRepo.needsReminder(later)).due).toBe(true);
  });
});
