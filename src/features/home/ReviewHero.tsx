import { useNavigate } from 'react-router-dom';
import { useCardCounts } from '../../hooks/data';
import { Button, HeroCard } from '../../ui';

const SECONDS_PER_CARD = 30;

function describe(counts: { due: number; newToday: number }) {
  const total = counts.due + counts.newToday;
  const minutes = Math.max(1, Math.round((total * SECONDS_PER_CARD) / 60));
  return { total, minutes };
}

/** "Révision du jour": due cards + today's new ones, with a time estimate (~30 s per card). */
export function ReviewHero() {
  const counts = useCardCounts();
  const navigate = useNavigate();
  if (!counts) return <HeroCard eyebrow="Révision du jour" title="…" />;

  const { newToday, freshTotal } = counts;
  const { total, minutes } = describe(counts);
  const title =
    total > 0
      ? `${total} carte${total > 1 ? 's' : ''} à revoir`
      : freshTotal > 0
        ? 'Révision du jour faite'
        : 'Rien à réviser';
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
