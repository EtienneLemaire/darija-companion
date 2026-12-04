import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { formatLongDate, lessonNumberLabel } from '../../domain/dates';
import {
  genderOf,
  ITEM_TYPE_TAG,
  type LessonNote,
  type NoteKind,
  type PhotoInput,
} from '../../domain/types';
import {
  useCurrentLesson,
  useLessonItems,
  useLessonNotes,
  useLessonSummary,
  useLessons,
  useMudari,
  useOpenQuestions,
  useSettings,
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
  TypeChips,
  type TypeFilter,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { AskList } from '../practice/AskBox';
import { NotFound } from '../../app/NotFound';
import { LessonCourse } from './notes/LessonCourse';
import { NoteEditorSheet } from './notes/NoteEditorSheet';
import s from './Lessons.module.css';

type Filter = TypeFilter;
type Tab = 'cours' | 'elements';

interface EditorState {
  note?: LessonNote;
  photo?: PhotoInput;
  kind?: NoteKind;
}

export function LessonPage() {
  const { lessonId } = useParams();
  const summary = useLessonSummary(lessonId);
  const items = useLessonItems(lessonId);
  const notes = useLessonNotes(lessonId);
  const settings = useSettings();
  const [params, setParams] = useSearchParams();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const current = useCurrentLesson();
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
  if (items === undefined || notes === undefined) return null;
  const { lesson } = summary;
  const focusNoteId = params.get('note') ?? undefined;
  // The tab is in the URL (survives a reload, Back keeps it). Default: the notes when there are
  // some, else the items when there are some.
  const param = params.get('onglet');
  const tab: Tab =
    focusNoteId || param === 'cours'
      ? 'cours'
      : param === 'elements'
        ? 'elements'
        : notes.length > 0 || items.length === 0
          ? 'cours'
          : 'elements';
  const setTab = (t: Tab) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set('onglet', t);
        next.delete('note');
        return next;
      },
      { replace: true },
    );
  const visible = (items ?? []).filter((i) => filter === 'all' || i.type === filter);
  // One "+ Ajouter" (SIMPLIFICATION_PLAN.md §3.3): the sheet infers Mot / Phrase, the learner picks Verbe.
  const add = () => quickAdd.open({ lessonId: lesson.id });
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
          {current?.id === lesson.id && <Badge tone="accent">En cours</Badge>}
        </div>
        <PageTitle>{lesson.title}</PageTitle>
        <div className={s.meta}>
          {[formatLongDate(lesson.date), lesson.reference].filter(Boolean).join(' · ')}
        </div>
      </header>

      <Segmented<Tab>
        label="Contenu de la leçon"
        variant="sunken"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'cours', label: 'Cours' },
          { value: 'elements', label: `Éléments · ${counts.all}` },
        ]}
      />

      {tab === 'cours' && (
        <LessonCourse
          lesson={lesson}
          notes={notes}
          showArabic={!!settings?.showArabicByDefault}
          focusNoteId={focusNoteId}
          onEdit={(note) => setEditor({ note })}
        />
      )}

      {/* Same chips as the library, only on a long lesson (SIMPLIFICATION_PLAN.md §5.2). */}
      {tab === 'elements' && (counts.all >= 12 || filter !== 'all') && (
        <TypeChips value={filter} counts={counts} onChange={setFilter} />
      )}

      {tab !== 'elements' ? null : counts.all === 0 ? (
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

      {tab === 'elements' && missing > 0 && (
        <Callout
          tone="dashed"
          row
          actions={
            <LinkButton
              variant="secondary"
              size="sm"
              to={`/bibliotheque?lecon=${lesson.id}&incomplets=1&type=${missingType}`}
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

      <div className={s.spacer} aria-hidden="true" />
      <div className={s.addBar}>
        {/* The same bar on both tabs; the main action follows the tab. A board photo is a note. */}
        <div className={s.addInner}>
          <Button
            size="sm"
            variant={tab === 'cours' ? 'primary' : 'secondary'}
            className={s.addMain}
            onClick={() => setEditor({})}
          >
            + Note
          </Button>
          <Button
            size="sm"
            variant={tab === 'cours' ? 'secondary' : 'primary'}
            className={s.addMain}
            onClick={add}
          >
            + Ajouter
          </Button>
        </div>
      </div>
      {editor && (
        <NoteEditorSheet
          lessonId={lesson.id}
          note={editor.note}
          photo={editor.photo}
          kind={editor.kind}
          onClose={() => setEditor(null)}
        />
      )}
    </Page>
  );
}
