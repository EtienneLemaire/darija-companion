import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { lessonsRepo } from '../../data';
import { formatLongDate, lessonNumberLabel } from '../../domain/dates';
import { genderOf, ITEM_TYPE_TAG, LESSON_STATUS_LABEL, type ItemType } from '../../domain/types';
import {
  useLessonItems,
  useLessonSummary,
  useLessons,
  useMudari,
  useOpenQuestions,
  useStatusMap,
} from '../../hooks/data';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import {
  ActionPill,
  Badge,
  Button,
  Callout,
  LinkButton,
  Section,
  EmptyState,
  ItemRow,
  ListGroup,
  Page,
  PageHeader,
  PageTitle,
  Segmented,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { AskList } from '../practice/AskBox';
import { NotFound } from '../../app/NotFound';
import s from './Lessons.module.css';

type Filter = 'all' | ItemType;

export function LessonPage() {
  const { lessonId } = useParams();
  const summary = useLessonSummary(lessonId);
  const items = useLessonItems(lessonId);
  const quickAdd = useQuickAdd();
  const [filter, setFilter] = useState<Filter>('all');
  const lessons = useLessons();
  const questions = useOpenQuestions();
  const statuses = useStatusMap((items ?? []).map((i) => i.id));
  const mudari = useMudari((items ?? []).filter((i) => i.type === 'verb').map((i) => i.id));

  const incomplete = useMemo(() => {
    const c = { word: 0, verb: 0, sentence: 0 };
    for (const i of items ?? []) if (!i.darijaArabic) c[i.type]++;
    return c;
  }, [items]);

  const counts = useMemo(() => {
    const c = { all: 0, word: 0, verb: 0, sentence: 0 };
    for (const i of items ?? []) {
      c.all++;
      c[i.type]++;
    }
    return c;
  }, [items]);

  if (summary === undefined && items === undefined) return null;
  if (!summary) return <NotFound what="Cette leçon" />;
  const { lesson } = summary;
  const visible = (items ?? []).filter((i) => filter === 'all' || i.type === filter);
  const add = (type: ItemType) => quickAdd.open({ type, lessonId: lesson.id });
  // "À demander" notes are shown on the most recent lesson: that's where you'll ask them.
  const isLatest = lessons?.[0]?.id === lesson.id;
  const missing = incomplete.word + incomplete.verb + incomplete.sentence;
  const missingType = (['word', 'verb', 'sentence'] as const).reduce((a, b) =>
    incomplete[b] > incomplete[a] ? b : a,
  );
  const missingLabel = (['word', 'verb', 'sentence'] as const)
    .filter((t) => incomplete[t] > 0)
    .map((t) => {
      const n = incomplete[t];
      const noun = t === 'word' ? 'mot' : t === 'verb' ? 'verbe' : 'phrase';
      return `${n} ${noun}${n > 1 ? 's' : ''}`;
    })
    .join(', ');

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Mes leçons"
        backTo="/lecons"
        action={<ActionPill to={`/lecons/${lesson.id}/modifier`}>Modifier</ActionPill>}
      />

      <header className={s.header}>
        <div className={s.eyebrow}>
          <span className={s.number}>LEÇON {lessonNumberLabel(lesson.number)}</span>
          <Badge tone={lesson.status === 'in_progress' ? 'accent' : 'neutral'}>
            {LESSON_STATUS_LABEL[lesson.status]}
          </Badge>
        </div>
        <PageTitle>{lesson.title}</PageTitle>
        <div className={s.meta}>
          {[formatLongDate(lesson.date), lesson.reference].filter(Boolean).join(' · ')}
        </div>
      </header>

      {lesson.notes && (
        <div className={s.note}>
          <b>Note du prof : </b>
          {lesson.notes}
        </div>
      )}

      {counts.all > 0 && (
        <Segmented<Filter>
          label="Filtrer les éléments"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Tout · ${counts.all}` },
            { value: 'word', label: `Mots · ${counts.word}` },
            { value: 'verb', label: `Verbes · ${counts.verb}` },
            { value: 'sentence', label: `Phrases · ${counts.sentence}` },
          ]}
        />
      )}

      {items && counts.all === 0 ? (
        <EmptyState title="Leçon vide">
          Ajoute les mots, verbes et phrases vus en cours avec les boutons ci-dessous. Le français et la
          darija suffisent ; le reste peut attendre.
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="Aucun élément" />
      ) : (
        <ListGroup>
          {visible.map((i) => (
            <ItemRow
              key={i.id}
              to={`/element/${i.id}`}
              title={verbHeadword(i.darijaLatin, mudari?.get(i.id))}
              gender={genderOf(i)}
              subtitle={i.french}
              arabic={verbHeadwordArabic(i.darijaArabic, mudari?.get(i.id))}
              showMissingArabic
              tag={ITEM_TYPE_TAG[i.type]}
              status={statuses?.get(i.id)}
            />
          ))}
        </ListGroup>
      )}

      {missing > 0 && (
        <Callout
          tone="dashed"
          row
          actions={
            <LinkButton
              variant="secondary"
              size="sm"
              to={`/bibliotheque?lecon=${lesson.id}&incomplets=1${missingType === 'word' ? '' : `&type=${missingType}`}`}
            >
              Compléter
            </LinkButton>
          }
        >
          {missingLabel} sans arabe.
          <br />
          <span className="muted">Rien d'urgent : à compléter quand tu as le temps.</span>
        </Callout>
      )}

      {isLatest && questions && questions.length > 0 && (
        <Section
          title="À demander au prof"
          small
          aside={
            <LinkButton variant="ghost" size="xs" to="/a-demander">
              Tout voir
            </LinkButton>
          }
        >
          <AskList items={questions} />
        </Section>
      )}

      <Button
        variant="ghost"
        size="sm"
        className={s.statusToggle}
        onClick={() =>
          void lessonsRepo.setStatus(lesson.id, lesson.status === 'in_progress' ? 'completed' : 'in_progress')
        }
      >
        {lesson.status === 'in_progress' ? 'Marquer la leçon comme terminée' : 'Rouvrir la leçon'}
      </Button>

      <div className={s.spacer} aria-hidden="true" />
      <div className={s.addBar}>
        <div className={s.addInner}>
          <span className={s.addLabel}>Ajouter à cette leçon</span>
          <Button size="sm" onClick={() => add('word')}>
            + Mot
          </Button>
          <Button size="sm" variant="subtle" onClick={() => add('verb')}>
            Verbe
          </Button>
          <Button size="sm" variant="subtle" onClick={() => add('sentence')}>
            Phrase
          </Button>
        </div>
      </div>
    </Page>
  );
}
