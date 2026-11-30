import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { darijaTerms } from '../../../domain/noteText';
import type { Lesson, LessonNote } from '../../../domain/types';
import { useNoteTermMatches } from '../../../hooks/data';
import { afterOverlaysClosed } from '../../../platform/backButton';
import { Button, EmptyState } from '../../../ui';
import { NoteCard } from './NoteCard';
import { noteHeadline } from './noteHelpers';
import { AskAboutNoteSheet, WordPeekSheet, type Peek } from './WordPeekSheet';
import s from './Notes.module.css';

interface LessonCourseProps {
  lesson: Lesson;
  notes: LessonNote[];
  showArabic: boolean;
  /** Opened from the Mémo: scrolled to and highlighted. */
  focusNoteId?: string;
  onEdit: (note: LessonNote) => void;
}

/**
 * The lesson's "Cours" tab: the context of the lesson, the teacher's note, then the notes taken in
 * class (grammar, traps, culture, tips, board photos). Darija in a note is tappable.
 */
export function LessonCourse({ lesson, notes, showArabic, focusNoteId, onEdit }: LessonCourseProps) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [peek, setPeek] = useState<Peek | null>(null);
  const [askAbout, setAskAbout] = useState<string | null>(null);
  const [openItem, setOpenItem] = useState<string | null>(null);

  const context = notes.filter((n) => n.kind === 'context');
  const others = notes.filter((n) => n.kind !== 'context');
  const terms = useMemo(
    () => notes.flatMap((n) => [...darijaTerms(n.body), ...n.examples.map((e) => e.darija)]),
    [notes],
  );
  const matches = useNoteTermMatches(terms);

  useEffect(() => {
    if (!focusNoteId) return;
    const el = document.getElementById(`note-${focusNoteId}`);
    el?.scrollIntoView({ block: 'start' });
  }, [focusNoteId, notes.length]);

  // "Voir la fiche" from the word sheet: navigate once the sheet's history entry is gone.
  useEffect(() => {
    if (peek || !openItem) return;
    setOpenItem(null);
    afterOverlaysClosed(() => navigate(`/element/${openItem}`));
  }, [peek, openItem, navigate]);

  const allCollapsed = others.length > 0 && others.every((n) => collapsed.has(n.id));
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const card = (note: LessonNote) => (
    <NoteCard
      key={note.id}
      note={note}
      matches={matches}
      showArabic={showArabic}
      collapsed={collapsed.has(note.id) && note.id !== focusNoteId}
      onToggle={() => toggle(note.id)}
      focused={note.id === focusNoteId}
      activeTerm={peek ? peek.darija : undefined}
      onTerm={(term) => setPeek({ darija: term, noteTitle: noteHeadline(note) })}
      onAddExample={(ex) => setPeek({ darija: ex.darija, french: ex.french, noteTitle: noteHeadline(note) })}
      onAsk={() => setAskAbout(noteHeadline(note))}
      onEdit={() => onEdit(note)}
    />
  );

  return (
    <div className={s.stack}>
      {context.map(card)}

      {lesson.notes && (
        <section className={s.teacher} aria-label="Note du prof">
          <span className={s.teacherTag}>Note du prof</span>
          <p className={s.teacherText}>{lesson.notes}</p>
        </section>
      )}

      {others.length > 0 ? (
        <>
          <div className={s.listHead}>
            <h2 className={s.listTitle}>NOTES DU COURS · {others.length}</h2>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(others.map((n) => n.id)))}
            >
              {allCollapsed ? 'Tout déplier' : 'Tout replier'}
            </Button>
          </div>
          {others.map(card)}
        </>
      ) : (
        context.length === 0 && (
          <EmptyState title="Pas encore de notes de cours">
            Ce que le prof explique : une règle, un piège, un point de culture, une photo du tableau. Les mots et
            les phrases vont dans « Éléments ».
          </EmptyState>
        )
      )}

      <WordPeekSheet
        peek={peek}
        lesson={lesson}
        match={peek ? matches?.get(peek.darija) : undefined}
        showArabic={showArabic}
        onClose={() => setPeek(null)}
        onOpenItem={(id) => {
          setOpenItem(id);
          setPeek(null);
        }}
      />
      <AskAboutNoteSheet about={askAbout} onClose={() => setAskAbout(null)} />
    </div>
  );
}
