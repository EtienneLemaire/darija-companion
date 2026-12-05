/**
 * The welcome screen (`/bienvenue`) is offered once, at the first opening: while the notebook is
 * empty and the learner hasn't answered it yet. The answer is kept in localStorage (device-local,
 * not in backups); a learner who restores a backup instead never sees it again either, since the
 * notebook is no longer empty.
 */
export const WELCOME_DONE_KEY = 'darija.welcome.doneAt';

export function welcomeDone(): boolean {
  try {
    return localStorage.getItem(WELCOME_DONE_KEY) !== null;
  } catch {
    return true;
  }
}

export function markWelcomeDone(now = Date.now()): void {
  try {
    localStorage.setItem(WELCOME_DONE_KEY, String(now));
  } catch {
    /* storage blocked: the screen comes back while the notebook stays empty */
  }
}
