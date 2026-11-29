import { SKIP_CHECKS_VERSION, type PronunciationHistory } from '../domain/pronunciation/picker';

/**
 * Per-item pronunciation results, only to choose items (PRONUNCIATION_PLAN.md §3.5). Device-local:
 * `localStorage`, not in backups.
 */
const KEY = 'darija.pronunciation.v1';

export function readHistory(): PronunciationHistory {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as PronunciationHistory) : {};
  } catch {
    return {};
  }
}

function write(h: PronunciationHistory) {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* storage full: history is only a hint */
  }
}

export function recordResult(itemId: string, stars: number, now = Date.now()) {
  const h = readHistory();
  h[itemId] = { lastAt: now, stars };
  write(h);
}

export function recordSkip(
  itemId: string,
  reason: 'long' | 'unusable',
  itemUpdatedAt: number,
  now = Date.now(),
) {
  const h = readHistory();
  h[itemId] = {
    lastAt: now,
    stars: h[itemId]?.stars ?? 0,
    skipped: { reason, itemUpdatedAt, v: SKIP_CHECKS_VERSION },
  };
  write(h);
}
