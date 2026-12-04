import { useNavigate } from 'react-router-dom';
import { useCardCounts } from '../../hooks/data';
import { estimateMinutes } from '../../domain/queue';
import { Button, HeroCard, Icon, ItemRow, LinkButton } from '../../ui';

function describe(counts: { due: number; newToday: number }) {
  const total = counts.due + counts.newToday;
  return { total, minutes: estimateMinutes(total) };
}

/** "Révision du jour": due cards + today's new ones, with a time estimate (~30 s per card). */
export function ReviewHero() {
  const counts = useCardCounts();
  const navigate = useNavigate();
  if (!counts) return <HeroCard eyebrow="Révision du jour" title="…" />;

  const { newToday, freshTotal } = counts;
  const { total, minutes } = describe(counts);
  const title =
    total > 0 ? `${total} carte${total > 1 ? 's' : ''}` : freshTotal > 0 ? 'À jour' : 'Rien à réviser';
  const detail =
    total > 0
      ? [
          `Environ ${minutes} minute${minutes > 1 ? 's' : ''}`,
          newToday ? `dont ${newToday} nouvelle${newToday > 1 ? 's' : ''}` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : freshTotal > 0
        ? `${freshTotal} élément${freshTotal > 1 ? 's' : ''} en attente, quand tu veux.`
        : 'Ajoute des mots après ta leçon pour commencer.';

  return (
    <HeroCard
      eyebrow="Révision du jour"
      title={title}
      detail={detail}
      action={
        total > 0 || freshTotal > 0 ? (
          <Button
            variant="onDark"
            size="md"
            block
            onClick={() =>
              navigate(total > 0 ? '/revision' : `/revision?nouvelles=${Math.min(5, freshTotal)}`)
            }
          >
            {total > 0 ? 'Commencer la révision' : `Ajouter ${Math.min(5, freshTotal)} nouvelles cartes`}
          </Button>
        ) : undefined
      }
    />
  );
}

/** Compact version for the desktop sidebar. */
export function SidebarReview() {
  const counts = useCardCounts();
  const navigate = useNavigate();
  if (!counts) return null;
  const { total, minutes } = describe(counts);
  return (
    <HeroCard
      compact
      eyebrow="Révision du jour"
      title={total ? `${total} carte${total > 1 ? 's' : ''} · ~${minutes} min` : 'Rien à réviser'}
      action={
        total > 0 ? (
          <Button variant="onDark" size="sm" block onClick={() => navigate('/revision')}>
            Commencer
          </Button>
        ) : undefined
      }
    />
  );
}

/**
 * One row for Pratiquer (SIMPLIFICATION_PLAN.md §5.1): "Révision du jour · 6 cartes ›", or "à jour"
 * with a link to add new cards. Home and the sidebar keep the full card.
 */
export function ReviewRow() {
  const counts = useCardCounts();
  if (!counts) return <ItemRow title="Révision du jour" />;
  const { freshTotal } = counts;
  const { total, minutes } = describe(counts);
  if (total > 0)
    return (
      <ItemRow
        to="/revision"
        title={`Révision du jour · ${total} carte${total > 1 ? 's' : ''}`}
        subtitle={`Environ ${minutes} minute${minutes > 1 ? 's' : ''}`}
        trailing={<Icon name="chevronRight" size={16} />}
      />
    );
  const extra = Math.min(5, freshTotal);
  return (
    <ItemRow
      title={freshTotal > 0 ? 'Révision du jour · à jour' : 'Révision du jour · rien à réviser'}
      action={
        extra > 0 ? (
          <LinkButton variant="ghost" size="xs" to={`/revision?nouvelles=${extra}`}>
            Ajouter {extra} nouvelle{extra > 1 ? 's' : ''} carte{extra > 1 ? 's' : ''}
          </LinkButton>
        ) : undefined
      }
    />
  );
}
