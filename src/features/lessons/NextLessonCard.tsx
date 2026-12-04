import { nextLessonTitle } from '../../domain/lessonDay';
import { useMistakeCount, useNextLesson, useOpenQuestions } from '../../hooks/data';
import { Icon, ItemRow, LinkButton, ListGroup } from '../../ui';
import { AskBox, AskList } from '../practice/AskBox';
import s from './Lessons.module.css';

/**
 * "Prochaine leçon" (SIMPLIFICATION_PLAN.md §2.1), pinned at the top of Leçons: the one place to
 * prepare the next lesson — the open questions for the teacher and this week's mistakes.
 */
export function NextLessonCard() {
  const next = useNextLesson();
  const questions = useOpenQuestions();
  const mistakes = useMistakeCount();
  if (questions === undefined) return null;
  const title = nextLessonTitle(next);
  const n = questions.length;

  return (
    <section className={s.next} aria-labelledby="next-lesson-title">
      <div className={s.nextHead}>
        <span className={s.number}>PROCHAINE LEÇON</span>
        <h2 id="next-lesson-title" className={s.nextTitle}>
          {title ?? 'À préparer'}
        </h2>
      </div>
      {n > 0 ? (
        <>
          <AskList items={questions.slice(0, 3)} />
          <LinkButton variant="ghost" size="xs" to="/a-demander" className={s.nextAll}>
            Tout voir ({n})
          </LinkButton>
        </>
      ) : (
        <AskBox lead="Note ici ce que tu veux demander" />
      )}
      {!!mistakes && (
        <ListGroup>
          <ItemRow
            to="/revision?erreurs"
            title="Revoir mes erreurs"
            subtitle={`${mistakes} carte${mistakes > 1 ? 's' : ''} à revoir cette semaine`}
            trailing={<Icon name="chevronRight" size={16} />}
          />
        </ListGroup>
      )}
    </section>
  );
}
