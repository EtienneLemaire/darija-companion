import { useEffect, useState } from 'react';
import { plainText, readingMinutes } from '../../../domain/noteText';
import { NOTE_KIND_LABEL, type Item, type LessonNote, type NoteExample, type NoteKind } from '../../../domain/types';
import { useNotePhoto } from '../../../hooks/data';
import { photoUrl } from '../../../platform/image';
import { BottomSheet, cx, Icon, IconButton, MissingChip } from '../../../ui';
import { linkedCount, NOTE_KIND_ICON, noteHeadline } from './noteHelpers';
import { NoteText } from './NoteText';
import s from './Notes.module.css';

/** Long enough to be clamped behind "Lire la suite". */
const LONG = 220;

export function NoteEyebrow({ kind }: { kind: NoteKind }) {
  return (
    <span className={cx(s.eyebrow, s[`eyebrow_${kind}`])}>
      <Icon name={NOTE_KIND_ICON[kind]} size={16} />
      {NOTE_KIND_LABEL[kind]}
    </span>
  );
}

interface NoteCardProps {
  note: LessonNote;
  matches: Map<string, Item> | undefined;
  showArabic: boolean;
  collapsed: boolean;
  onToggle: () => void;
  focused?: boolean;
  activeTerm?: string;
  onTerm: (term: string) => void;
  onAddExample: (example: NoteExample) => void;
  onAsk: () => void;
  onEdit: () => void;
}

export function NoteCard(props: NoteCardProps) {
  const { note } = props;
  if (note.kind === 'context') return <ContextCard {...props} />;
  if (note.kind === 'board') return <BoardCard {...props} />;
  return <TextCard {...props} />;
}

function TextCard({
  note,
  matches,
  showArabic,
  collapsed,
  onToggle,
  focused,
  activeTerm,
  onTerm,
  onAddExample,
  onAsk,
  onEdit,
}: NoteCardProps) {
  const [expanded, setExpanded] = useState(!!focused);
  useEffect(() => {
    if (focused) setExpanded(true);
  }, [focused]);
  const long = plainText(note.body).length > LONG;
  const linked = linkedCount(note, matches);
  const bodyId = `note-${note.id}-body`;

  return (
    <article id={`note-${note.id}`} className={cx(s.card, focused && s.cardFocus)} aria-label={noteHeadline(note)}>
      <div className={s.cardMain}>
        <div className={s.cardHead}>
          <NoteEyebrow kind={note.kind} />
          <IconButton label="Modifier la note" bare className={s.edit} onClick={onEdit}>
            <Icon name="edit" size={18} />
          </IconButton>
        </div>
        {(note.title || collapsed) && (
          <h3 className={s.cardTitle}>
            <button type="button" className={s.titleButton} aria-expanded={!collapsed} onClick={onToggle}>
              {noteHeadline(note)}
              {collapsed && <Icon name="chevronDown" size={18} />}
            </button>
          </h3>
        )}
        {!collapsed && note.body && (
          <>
            <NoteText
              id={bodyId}
              body={note.body}
              onTerm={onTerm}
              activeTerm={activeTerm}
              clamp={long && !expanded}
            />
            {long && !expanded && (
              <button type="button" className={s.more} aria-controls={bodyId} onClick={() => setExpanded(true)}>
                Lire la suite
              </button>
            )}
          </>
        )}
      </div>
      {!collapsed && note.examples.length > 0 && (
        <div className={s.examples}>
          {note.examples.map((ex, i) => {
            const hit = matches?.get(ex.darija);
            return (
              <div key={i} className={s.example}>
                <div className={s.exampleText}>
                  <span className={s.exampleDj}>{ex.darija}</span>
                  {(ex.french || hit?.french) && <span className={s.exampleFr}>{ex.french ?? hit?.french}</span>}
                </div>
                {hit?.darijaArabic && showArabic ? (
                  <span className={cx('ar', s.exampleAr)} lang="ar" dir="rtl">
                    {hit.darijaArabic}
                  </span>
                ) : (
                  !hit?.darijaArabic && <MissingChip />
                )}
                {hit ? (
                  <span className={s.known} role="img" aria-label="Déjà dans ton carnet">
                    <Icon name="check" size={20} />
                  </span>
                ) : (
                  <IconButton label={`Ajouter « ${ex.darija} » au carnet`} onClick={() => onAddExample(ex)}>
                    <Icon name="plus" size={20} />
                  </IconButton>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!collapsed && (
        <div className={s.cardFoot}>
          <span>{linked > 0 ? `Liés : ${linked} élément${linked > 1 ? 's' : ''}` : ''}</span>
          {/* Repeated on every note: the icon, its label for screen readers and on hover. */}
          <IconButton label="Demander au prof" bare onClick={onAsk}>
            <Icon name="ask" size={20} />
          </IconButton>
        </div>
      )}
    </article>
  );
}

function ContextCard({ note, onTerm, activeTerm, onEdit, focused }: NoteCardProps) {
  return (
    <section id={`note-${note.id}`} className={cx(s.context, focused && s.cardFocus)} aria-label="Contexte">
      <div className={s.cardHead}>
        <NoteEyebrow kind="context" />
        <span className={s.readTime}>
          {readingMinutes(note.body)} min de lecture
          <IconButton label="Modifier le contexte" bare className={s.edit} onClick={onEdit}>
            <Icon name="edit" size={18} />
          </IconButton>
        </span>
      </div>
      {note.title && <h3 className={s.cardTitle}>{note.title}</h3>}
      <NoteText body={note.body} onTerm={onTerm} activeTerm={activeTerm} />
    </section>
  );
}

function BoardCard({ note, onEdit, focused, onTerm, activeTerm, collapsed, onToggle }: NoteCardProps) {
  const [viewing, setViewing] = useState(false);
  const time = new Date(note.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return (
    <article id={`note-${note.id}`} className={cx(s.card, s.photoCard, focused && s.cardFocus)} aria-label={noteHeadline(note)}>
      {!collapsed && <NotePhotoView noteId={note.id} onOpen={() => setViewing(true)} />}
      <div className={s.photoCaption}>
        {collapsed ? (
          <button type="button" className={cx(s.titleButton, s.photoTitle)} aria-expanded={false} onClick={onToggle}>
            {noteHeadline(note)}
            <Icon name="chevronDown" size={18} />
          </button>
        ) : (
          <span className={s.photoTitle}>{note.title ?? 'Photo du tableau'}</span>
        )}
        <span className={s.photoTime}>
          {time}
          <IconButton label="Modifier la note" bare className={s.edit} onClick={onEdit}>
            <Icon name="edit" size={18} />
          </IconButton>
        </span>
      </div>
      {!collapsed && note.body && (
        <div className={s.photoText}>
          <NoteText body={note.body} onTerm={onTerm} activeTerm={activeTerm} />
        </div>
      )}
      <BottomSheet open={viewing} title={note.title ?? 'Photo du tableau'} onClose={() => setViewing(false)}>
        <NotePhotoView noteId={note.id} full />
      </BottomSheet>
    </article>
  );
}

/** A note's stored photo (object URL revoked on unmount). */
export function NotePhotoView({ noteId, onOpen, full }: { noteId: string; onOpen?: () => void; full?: boolean }) {
  const photo = useNotePhoto(noteId);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!photo) return;
    const u = photoUrl(photo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);

  if (photo === null)
    return (
      <div className={s.photoPlaceholder}>
        <Icon name="camera" size={28} />
        Photo du tableau
      </div>
    );
  if (!url || !photo) return <div className={s.photoPlaceholder} aria-busy="true" />;
  const img = (
    <img
      src={url}
      alt="Photo du tableau"
      width={photo.width}
      height={photo.height}
      className={full ? s.viewer : s.photo}
    />
  );
  return onOpen ? (
    <button type="button" className={s.photoOpen} aria-label="Agrandir la photo" onClick={onOpen}>
      {img}
    </button>
  ) : (
    img
  );
}
