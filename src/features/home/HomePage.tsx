import { Link } from 'react-router-dom';
import { formatLongDate, formatShortDate, lessonNumberLabel } from '../../domain/dates';
import type { ItemType } from '../../domain/types';
import {
  useBackupReminder,
  useLessonSummaries,
  useSituationSummaries,
  useWeekReviewDays,
} from '../../hooks/data';
import {
  Callout,
  ChipLink,
  EmptyState,
  Icon,
  IconLink,
  LessonCard,
  LinkButton,
  Page,
  PageTitle,
  QuickAddGrid,
  QuickAddTile,
  Section,
  WeekDots,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { ReviewHero } from './ReviewHero';
import s from './HomePage.module.css';

export function HomePage() {
  const summaries = useLessonSummaries();
  // Only situations with something in them, fullest first: an empty one opens an empty page.
  const situations = useSituationSummaries()
    ?.filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);
  const week = useWeekReviewDays();
  const backup = useBackupReminder();
  const quickAdd = useQuickAdd();

  const latest = summaries?.[0];
  // From Home, new items go to the latest lesson if it is still in progress.
  const defaultLessonId = latest?.lesson.status === 'in_progress' ? latest.lesson.id : null;
  const add = (type: ItemType) => quickAdd.open({ type, lessonId: defaultLessonId });

  return (
    <Page>
      <div className={s.top}>
        <div className={s.greeting}>
          <div className={s.date}>{formatLongDate(new Date())}</div>
          <PageTitle large>Ahlan.</PageTitle>
        </div>
        <div className={s.topActions}>
          <Link to="/dictionnaire" className={s.translate}>
            <span aria-hidden="true" className={s.translateEn}>
              EN
            </span>
            <Icon name="chevronRight" size={14} strokeWidth={2} className={s.translateArrow} />
            <span aria-hidden="true" lang="ar" className={`ar ${s.translateAr}`}>
              ع
            </span>
            <span>Dictionnaire</span>
          </Link>
          <IconLink to="/bibliotheque" label="Rechercher">
            <Icon name="search" size={20} />
          </IconLink>
        </div>
      </div>

      <ReviewHero />

      {backup?.due && (
        <Callout
          tone="accent"
          row
          actions={
            <LinkButton to="/reglages" variant="accentOutline" size="sm">
              Sauvegarder
            </LinkButton>
          }
        >
          {backup.lastBackupAt
            ? 'Dernière sauvegarde il y a plus de deux semaines.'
            : 'Pas encore de sauvegarde.'}
          <br />
          <span className="muted">Un export JSON, et tes leçons sont à l’abri.</span>
        </Callout>
      )}

      <Section title="Continuer">
        {summaries === undefined ? null : latest ? (
          <LessonCard
            to={`/lecons/${latest.lesson.id}`}
            number={lessonNumberLabel(latest.lesson.number)}
            title={latest.lesson.title}
            meta={[
              formatShortDate(latest.lesson.date),
              `${latest.itemCount} élément${latest.itemCount > 1 ? 's' : ''}`,
              latest.incompleteCount ? `${latest.incompleteCount} à compléter` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ) : (
          <EmptyState
            title="Aucune leçon"
            action={
              <LinkButton to="/lecons/nouvelle" size="sm">
                Créer ma première leçon
              </LinkButton>
            }
          >
            Crée la leçon de la semaine, puis ajoute les mots vus en cours.
          </EmptyState>
        )}
      </Section>

      <Section title="Ajout rapide">
        <QuickAddGrid>
          <QuickAddTile label="Mot" onClick={() => add('word')} />
          <QuickAddTile label="Verbe" onClick={() => add('verb')} />
          <QuickAddTile label="Phrase" onClick={() => add('sentence')} />
        </QuickAddGrid>
      </Section>

      {situations && situations.length > 0 && (
        <Section title="Situations">
          <div className={s.chips}>
            {situations.slice(0, 4).map(({ category: c }) => (
              <ChipLink key={c.id} to={`/pratiquer/situation/${c.id}`}>
                {c.name}
              </ChipLink>
            ))}
          </div>
        </Section>
      )}

      {week && <WeekDots days={week} />}
    </Page>
  );
}
