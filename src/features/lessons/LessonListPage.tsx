import { formatShortDate, lessonNumberLabel } from '../../domain/dates';
import { useCurrentLesson, useLessonSummaries, useMemoEntries } from '../../hooks/data';
import { EmptyState, Icon, ItemRow, LessonCard, LinkButton, ListGroup, Page, PageTitle } from '../../ui';
import { NextLessonCard } from './NextLessonCard';
import s from './Lessons.module.css';

export function LessonListPage() {
  const summaries = useLessonSummaries();
  const notes = useMemoEntries()?.length ?? 0;
  const current = useCurrentLesson();

  return (
    <Page>
      <div className={s.titleRow}>
        <PageTitle>Mes leçons</PageTitle>
        <LinkButton to="/lecons/nouvelle" size="sm">
          + Nouvelle leçon
        </LinkButton>
      </div>

      {!!summaries?.length && <NextLessonCard />}
      {notes > 0 && (
        <ListGroup>
          <ItemRow
            to="/bibliotheque/memo"
            title={`Toutes mes notes de cours · ${notes}`}
            trailing={<Icon name="chevronRight" size={16} />}
          />
        </ListGroup>
      )}

      {summaries?.length === 0 && (
        <EmptyState
          title="Aucune leçon"
          action={
            <LinkButton to="/lecons/nouvelle" size="md">
              Créer ma première leçon
            </LinkButton>
          }
        >
          Une leçon regroupe les mots, verbes et phrases vus en cours. Ils restent dans ta bibliothèque même
          si tu supprimes la leçon.
        </EmptyState>
      )}

      <div className={s.list}>
        {summaries?.map(({ lesson, itemCount, incompleteCount }) => (
          <LessonCard
            key={lesson.id}
            to={`/lecons/${lesson.id}`}
            number={lessonNumberLabel(lesson.number)}
            title={lesson.title}
            badge={lesson.id === current?.id ? 'En cours' : undefined}
            meta={[
              formatShortDate(lesson.date),
              `${itemCount} élément${itemCount > 1 ? 's' : ''}`,
              incompleteCount ? `${incompleteCount} à compléter` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </div>
    </Page>
  );
}
