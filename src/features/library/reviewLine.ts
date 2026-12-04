import type { useItemCards } from '../../hooks/data';
import { formatDueRelative } from '../../scheduler/format';

/** "Révision : dans 3 jours" — plain text on the fiche and on the edit page (SIMPLIFICATION_PLAN.md §4.3). */
export function reviewLine(data: ReturnType<typeof useItemCards>, now = Date.now()): string {
  if (!data) return '';
  const { cards, status } = data;
  if (status === 'new') return 'Révision : pas encore commencée';
  if (status === 'due') return 'Révision : à faire aujourd’hui';
  const scheduled = cards.filter((c) => c.state !== 'new' && c.direction !== 'cloze');
  if (!scheduled.length) return 'Révision : pas encore commencée';
  return `Révision : ${formatDueRelative(Math.min(...scheduled.map((c) => c.due)), now)}`;
}
