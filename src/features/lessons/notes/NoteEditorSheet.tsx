import { useEffect, useRef, useState } from 'react';
import { notesRepo } from '../../../data';
import { toggleList, toggleWrap, type TextEdit } from '../../../domain/noteText';
import { NOTE_KIND_LABEL, type LessonNote, type NoteKind, type PhotoInput } from '../../../domain/types';
import { useNoteTermMatches } from '../../../hooks/data';
import { photoUrl, preparePhoto } from '../../../platform/image';
import {
  BottomSheet,
  Button,
  cx,
  FilterChip,
  Icon,
  IconButton,
  TextField,
  useAsyncAction,
  useToast,
} from '../../../ui';
import { NotePhotoView } from './NoteCard';
import { NoteText } from './NoteText';
import { clearNoteDraft, noteDraftHasContent, readNoteDraft, writeNoteDraft, type NoteDraft } from './noteDraft';
import s from './Notes.module.css';

/** Chips of the editor, in the design's order. "Tableau" only shows with a photo. */
const KINDS: NoteKind[] = ['context', 'grammar', 'culture', 'trap', 'tip', 'board'];

type ExampleRow = NoteDraft['examples'][number];

interface NoteEditorSheetProps {
  lessonId: string;
  /** Edit this note; absent = new note. */
  note?: LessonNote;
  /** New note from the "Photo" button: the photo already picked. */
  photo?: PhotoInput;
  /** New note: the kind preselected. */
  kind?: NoteKind;
  onClose: () => void;
}

/** "Nouvelle note" / "Modifier la note": type, title, text with a small toolbar, examples, photo. */
export function NoteEditorSheet({ lessonId, note, photo: initialPhoto, kind, onClose }: NoteEditorSheetProps) {
  const toast = useToast();
  const [draft, setDraft] = useState<NoteDraft>(
    () =>
      readNoteDraft(lessonId, note?.id) ??
      (note
        ? {
            lessonId,
            noteId: note.id,
            kind: note.kind,
            title: note.title ?? '',
            body: note.body,
            examples: note.examples.map((e) => ({ darija: e.darija, french: e.french ?? '' })),
          }
        : {
            lessonId,
            kind: kind ?? (initialPhoto ? 'board' : 'grammar'),
            title: '',
            body: '',
            examples: [],
          }),
  );
  // undefined = keep the stored photo; null = remove it; PhotoInput = new photo.
  const [photo, setPhoto] = useState<PhotoInput | null | undefined>(initialPhoto);
  const [hasStoredPhoto, setHasStoredPhoto] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingSelection = useRef<TextEdit | null>(null);
  const matches = useNoteTermMatches(draft.examples.map((e) => e.darija.trim()).filter(Boolean));

  useEffect(() => {
    if (note) void notesRepo.photo(note.id).then((p) => setHasStoredPhoto(!!p));
  }, [note]);

  // Keep the draft while typing (survives Android killing the WebView mid-lesson).
  useEffect(() => {
    if (noteDraftHasContent(draft)) writeNoteDraft(draft);
  }, [draft]);

  // Restore the selection after a toolbar edit re-rendered the textarea.
  useEffect(() => {
    const sel = pendingSelection.current;
    const el = textRef.current;
    if (sel && el) {
      el.focus();
      el.setSelectionRange(sel.start, sel.end);
      pendingSelection.current = null;
    }
  }, [draft.body]);

  const set = (patch: Partial<NoteDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setExample = (i: number, patch: Partial<ExampleRow>) =>
    setDraft((d) => ({ ...d, examples: d.examples.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));

  const applyEdit = (edit: (value: string, start: number, end: number) => TextEdit) => {
    const el = textRef.current;
    const start = el?.selectionStart ?? draft.body.length;
    const end = el?.selectionEnd ?? draft.body.length;
    const next = edit(draft.body, start, end);
    pendingSelection.current = next;
    set({ body: next.value });
  };

  const addExampleFromSelection = () => {
    const el = textRef.current;
    const selected = el ? draft.body.slice(el.selectionStart, el.selectionEnd).replace(/[[\]*]/g, '').trim() : '';
    setDraft((d) => ({ ...d, examples: [...d.examples, { darija: selected, french: '' }] }));
    requestAnimationFrame(() => {
      const fields = document.querySelectorAll<HTMLInputElement>('[data-example-field]');
      fields[selected ? fields.length - 1 : fields.length - 2]?.focus();
    });
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const p = await preparePhoto(file);
      setPhoto(p);
      if (!note && !noteDraftHasContent(draft)) set({ kind: 'board' });
    } catch {
      toast("Impossible de lire cette image");
    }
  };

  const showsPhoto = photo ? true : photo === null ? false : hasStoredPhoto;
  const canSave = noteDraftHasContent(draft) || showsPhoto;
  const kinds = KINDS.filter((k) => k !== 'board' || showsPhoto || draft.kind === 'board');

  const action = useAsyncAction();
  const save = async () => {
    const input = {
      kind: draft.kind,
      title: draft.title,
      body: draft.body,
      examples: draft.examples.map((e) => ({ darija: e.darija, french: e.french })),
    };
    if (note) await notesRepo.update(note.id, input, { photo });
    else await notesRepo.create(lessonId, input, { photo: photo ?? undefined });
    clearNoteDraft();
    toast(note ? 'Note enregistrée' : 'Note ajoutée');
    onClose();
  };

  const remove = async () => {
    if (!note || !window.confirm('Supprimer cette note ?')) return;
    await notesRepo.delete(note.id);
    clearNoteDraft();
    toast('Note supprimée');
    onClose();
  };

  const hasMarkup = /\[[^\]\n]+\]|\*\*.+?\*\*|^\s*[-•]\s/m.test(draft.body);

  return (
    <BottomSheet
      open
      title={note ? 'Modifier la note' : 'Nouvelle note'}
      onClose={onClose}
      footer={
        <div className={s.footer}>
          <Button size="lg" block disabled={!canSave || action.busy} onClick={() => void action.run(save)}>
            Enregistrer la note
          </Button>
          {note && (
            <Button variant="ghost" size="sm" onClick={() => void remove()}>
              Supprimer la note
            </Button>
          )}
        </div>
      }
    >
      <div className={s.form}>
        <div className={s.block} role="group" aria-labelledby="note-kind-label">
          <span id="note-kind-label" className={s.label}>
            Type
          </span>
          <div className={s.chips}>
            {kinds.map((k) => (
              <FilterChip key={k} selected={draft.kind === k} onClick={() => set({ kind: k })}>
                {NOTE_KIND_LABEL[k]}
              </FilterChip>
            ))}
          </div>
        </div>

        <TextField label="Titre (facultatif)" value={draft.title} onChange={(v) => set({ title: v })} />

        <div className={s.block}>
          <label htmlFor="note-text" className={s.label}>
            Texte
          </label>
          <div className={s.editor}>
            <div role="toolbar" aria-label="Mise en forme" className={s.toolbar}>
              <button
                type="button"
                className={cx(s.tool, s.toolBold)}
                aria-label="Gras"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEdit((v, a, b) => toggleWrap(v, a, b, '**', '**'))}
              >
                B
              </button>
              <button
                type="button"
                className={s.tool}
                aria-label="Liste"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEdit(toggleList)}
              >
                <Icon name="list" size={18} />
              </button>
              <button
                type="button"
                className={cx(s.tool, s.toolDarija)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEdit((v, a, b) => toggleWrap(v, a, b, '[', ']'))}
              >
                Darija
              </button>
              <button
                type="button"
                className={s.tool}
                onMouseDown={(e) => e.preventDefault()}
                onClick={addExampleFromSelection}
              >
                Exemple
              </button>
              <button
                type="button"
                className={cx(s.tool, s.toolEnd)}
                aria-label="Ajouter une photo"
                onClick={() => fileRef.current?.click()}
              >
                <Icon name="camera" size={20} />
              </button>
            </div>
            <textarea
              id="note-text"
              ref={textRef}
              className={s.textarea}
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
              aria-describedby="note-text-hint"
            />
            {hasMarkup && (
              <div className={s.preview} aria-label="Aperçu">
                <NoteText body={draft.body} />
              </div>
            )}
          </div>
          <span id="note-text-hint" className={s.hint}>
            Sélectionne un mot puis « Darija » : il est relié à ton carnet, ou proposé à l'ajout.
          </span>
        </div>

        <div className={s.block}>
          <span className={s.label}>Exemples</span>
          <div className={s.group}>
            {draft.examples.map((ex, i) => {
              const hit = matches?.get(ex.darija.trim());
              return (
                <div key={i} className={s.exampleEdit}>
                  <div className={s.exampleFields}>
                    <TextField
                      label={`Exemple ${i + 1} en darija`}
                      compact
                      latinDarija
                      data-example-field
                      value={ex.darija}
                      onChange={(v) => setExample(i, { darija: v })}
                      hint={hit ? 'Dans le carnet' : undefined}
                    />
                    <TextField
                      label="Français"
                      compact
                      data-example-field
                      value={ex.french}
                      placeholder={hit?.french}
                      onChange={(v) => setExample(i, { french: v })}
                    />
                  </div>
                  <IconButton
                    label={`Retirer l'exemple ${i + 1}`}
                    bare
                    onClick={() => setDraft((d) => ({ ...d, examples: d.examples.filter((_, j) => j !== i) }))}
                  >
                    <Icon name="close" size={18} />
                  </IconButton>
                </div>
              );
            })}
            <button
              type="button"
              className={s.addRow}
              onClick={() => setDraft((d) => ({ ...d, examples: [...d.examples, { darija: '', french: '' }] }))}
            >
              <Icon name="plus" size={18} />
              Ajouter un exemple
            </button>
          </div>
        </div>

        {showsPhoto && (
          <div className={s.photoEdit}>
            <span className={s.label}>Photo</span>
            {photo ? <PickedPhoto photo={photo} /> : note && <NotePhotoView noteId={note.id} />}
            <div className={s.chips}>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                Changer
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPhoto(null)}>
                Retirer la photo
              </Button>
            </div>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className={s.hiddenInput}
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            void pickPhoto(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </BottomSheet>
  );
}

function PickedPhoto({ photo }: { photo: PhotoInput }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const u = photoUrl(photo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  return url ? (
    <img src={url} alt="Photo choisie" width={photo.width} height={photo.height} className={s.photo} />
  ) : null;
}
