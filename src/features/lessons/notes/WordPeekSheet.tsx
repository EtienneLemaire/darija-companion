import { useState } from 'react';
import { itemsRepo, toAskRepo } from '../../../data';
import { lessonNumberLabel } from '../../../domain/dates';
import type { Item, ItemType, Lesson } from '../../../domain/types';
import {
  BottomSheet,
  Button,
  Callout,
  cx,
  MissingChip,
  TextField,
  useAsyncAction,
  useToast,
} from '../../../ui';
import s from './Notes.module.css';

export interface Peek {
  /** The Darija as written in the note. */
  darija: string;
  /** French written with an example. */
  french?: string;
  /** Headline of the note it was touched in. */
  noteTitle: string;
}

interface WordPeekSheetProps {
  peek: Peek | null;
  lesson: Lesson;
  /** The notebook item for this Darija, when there is one (undefined: not found or loading). */
  match: Item | undefined;
  showArabic: boolean;
  onClose: () => void;
  /** "Voir la fiche": the parent closes the sheet, then navigates (afterOverlaysClosed). */
  onOpenItem: (itemId: string) => void;
}

/** A chunk with a space is a sentence; a lone word a word (the learner can change it in the fiche). */
const typeFor = (darija: string): ItemType => (/\s/.test(darija.trim()) ? 'sentence' : 'word');

/**
 * "Mot touché dans une note": the fiche's essentials when the word is in the notebook, otherwise a
 * two-field add (Darija + French) filed in this lesson. Never adds anything by itself.
 */
export function WordPeekSheet(props: WordPeekSheetProps) {
  const { peek, onClose } = props;
  return (
    <BottomSheet open={!!peek} auto title={peek?.darija ?? ''} onClose={onClose}>
      {peek && (
        <PeekBody key={peek.darija} {...props} peek={peek} />
      )}
    </BottomSheet>
  );
}

function PeekBody({ peek, lesson, match, showArabic, onClose, onOpenItem }: WordPeekSheetProps & { peek: Peek }) {
  const toast = useToast();
  const action = useAsyncAction();
  const [darija, setDarija] = useState(peek.darija);
  const [french, setFrench] = useState(peek.french ?? '');
  const label = `Leçon ${lessonNumberLabel(lesson.number)} · ${lesson.title}`;

  const add = () =>
    action.run(async () => {
      await itemsRepo.create(
        { type: typeFor(darija), darijaLatin: darija, french },
        { lessonId: lesson.id },
      );
      toast('Ajouté au carnet');
      onClose();
    });

  return (
    <div className={s.form}>
      <div className={s.peekHead}>
        <span className={s.peekFrom}>Touché dans la note « {peek.noteTitle} »</span>
        <div className={s.peekWord}>
          <span className={s.peekLatin}>{match?.darijaLatin ?? peek.darija}</span>
          {match?.darijaArabic && showArabic ? (
            <span className={cx('ar', s.peekAr)} lang="ar" dir="rtl">
              {match.darijaArabic}
            </span>
          ) : (
            <MissingChip />
          )}
        </div>
        {match && <span className={s.peekFr}>{match.french}</span>}
      </div>

      {match ? (
        <div className={s.footer}>
          <Button size="lg" block onClick={() => onOpenItem(match.id)}>
            Voir la fiche
          </Button>
          <Button variant="secondary" block onClick={onClose}>
            Fermer
          </Button>
        </div>
      ) : (
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Callout>Pas encore dans ton carnet. Ajoute-le en deux champs, le reste peut attendre.</Callout>
          <TextField label="Darija" latinDarija value={darija} onChange={setDarija} />
          <TextField
            label="Français"
            placeholder={typeFor(darija) === 'word' ? 'ex. cher' : 'ex. C’est trop cher'}
            value={french}
            onChange={setFrench}
            hint={`Rangé dans ${label}.`}
            autoFocus={!peek.french}
          />
          <div className={s.footer}>
            <Button type="submit" size="lg" block disabled={!darija.trim() || !french.trim() || action.busy}>
              Ajouter au carnet
            </Button>
            <Button variant="secondary" block onClick={onClose}>
              Plus tard
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** "Pas clair ? À demander": a question about a note, for the next lesson. */
export function AskAboutNoteSheet({ about, onClose }: { about: string | null; onClose: () => void }) {
  return (
    <BottomSheet open={about !== null} auto title="À demander au prof" onClose={onClose}>
      {about !== null && <AskBody key={about} about={about} onClose={onClose} />}
    </BottomSheet>
  );
}

function AskBody({ about, onClose }: { about: string; onClose: () => void }) {
  const toast = useToast();
  const action = useAsyncAction();
  const prefill = `« ${about} » : `;
  const [text, setText] = useState(prefill);
  const ok = text.trim() && text.trim() !== prefill.trim();
  return (
    <form
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        void action.run(async () => {
          await toAskRepo.add(text);
          toast('Noté pour la prochaine leçon');
          onClose();
        });
      }}
    >
      <TextField
        label="Ta question"
        placeholder="ex. Quand est-ce qu'on dit ghla ?"
        autoFocus
        value={text}
        onChange={setText}
        hint="Elle apparaîtra dans « À demander », en haut de ta prochaine leçon."
      />
      <Button type="submit" size="lg" block disabled={!ok || action.busy}>
        Noter
      </Button>
    </form>
  );
}
