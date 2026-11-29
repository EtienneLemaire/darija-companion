import { formatShortDate, lessonNumberLabel } from '../../domain/dates';
import { LESSON_STATUS_LABEL } from '../../domain/types';
import { useLessonSummaries } from '../../hooks/data';
import { EmptyState, LessonCard, LinkButton, Page, PageTitle } from '../../ui';
import s from './Lessons.module.css';

export function LessonListPage() {
  const summaries = useLessonSummaries();

  return (
    <Page>
      <div className={s.titleRow}>
        <PageTitle>Mes leçons</PageTitle>
        <LinkButton to="/lecons/nouvelle" size="sm">
          + Nouvelle leçon
        </LinkButton>
      </div>

      {summaries?.length === 0 && (
        <EmptyState
          title="Pas encore de leçon"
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
            badge={lesson.status === 'in_progress' ? LESSON_STATUS_LABEL.in_progress : undefined}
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
