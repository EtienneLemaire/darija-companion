import { useState } from 'react';
import type { LetterExample } from '../../data';
import {
  displayForms,
  familyOf,
  HAMZA_SEATS,
  letterById,
  type ArabicLetter,
  type FormKey,
} from '../../domain/arabic/letters';
import { useLetterExamples } from '../../hooks/data';
import {
  ArabicForms,
  AudioButton,
  BottomSheet,
  FilterChip,
  ItemRow,
  ListGroup,
  SectionTitle,
  type FormCell,
} from '../../ui';
import s from './Alphabet.module.css';
import { useLetterAudio } from './letterAudio';

const FORM_LABEL: Record<FormKey, string> = {
  isolated: 'Isolée',
  initial: 'Début',
  medial: 'Milieu',
  final: 'Fin',
};
const MAX_EXAMPLES = 6;
const ZWJ = '‍';

/** The cells shown for a letter, and which cell a form found in a word belongs to. */
function formCells(l: ArabicLetter): { cells: Omit<FormCell, 'count'>[]; cellOf: (f: FormKey) => string } {
  const f = displayForms(l);
  if (l.endOnly)
    return {
      cells: [
        { key: 'isolated', label: 'Isolée', glyph: f.isolated },
        { key: 'final', label: 'Fin', glyph: f.final! },
      ],
      cellOf: (form) => (form === 'final' || form === 'medial' ? 'final' : 'isolated'),
    };
  if (!l.connectsNext)
    return {
      cells: [
        { key: 'start', label: 'Isolée · Début', glyph: f.isolated },
        { key: 'end', label: 'Milieu · Fin', glyph: f.final! },
      ],
      cellOf: (form) => (form === 'isolated' || form === 'initial' ? 'start' : 'end'),
    };
  return {
    cells: (['isolated', 'initial', 'medial', 'final'] as const).map((k) => ({
      key: k,
      label: FORM_LABEL[k],
      glyph: f[k]!,
    })),
    cellOf: (form) => form,
  };
}

function ruleFor(l: ArabicLetter): string {
  if (l.endOnly) return 'Seulement à la fin d’un mot.';
  if (!l.connectsNext)
    return l.id === 'dal'
      ? 'Ne s’attache jamais à la lettre suivante. Dans دار, aucune lettre ne se touche.'
      : 'Ne s’attache jamais à la lettre suivante.';
  return 'La forme « début » sert aussi en plein mot, après ا د ذ ر ز و.';
}

const countLabel = (n: number) => (n === 0 ? 'aucun mot' : n === 1 ? '1 mot' : `${n} mots`);

/** The word with the letter highlighted; ZWJ keeps the joins across the highlight. */
function Highlighted({ ex }: { ex: LetterExample }) {
  const ar = ex.item.darijaArabic!;
  const before = ex.form === 'final' || ex.form === 'medial' ? ZWJ : '';
  const after = ex.form === 'initial' || ex.form === 'medial' ? ZWJ : '';
  return (
    <>
      {ar.slice(0, ex.index)}
      {before}
      <mark className={s.hl}>
        {before}
        {ar.slice(ex.index, ex.index + ex.length)}
        {after}
      </mark>
      {after}
      {ar.slice(ex.index + ex.length)}
    </>
  );
}

interface LetterDetailProps {
  letter: ArabicLetter;
  onPick: (id: string) => void;
  /** The sheet already shows the name as its title. */
  showName?: boolean;
}

/** Letter fiche: same-shape family, name and sound, forms, hamza seats, notebook words. */
export function LetterDetail({ letter, onPick, showName = true }: LetterDetailProps) {
  const isHamza = letter.id === 'hamza';
  const examples = useLetterExamples(isHamza ? undefined : letter.char);
  const [filterState, setFilter] = useState<{ id: string; key: string } | null>(null);
  const filter = filterState?.id === letter.id ? filterState.key : null;

  const audio = useLetterAudio(letter.id);
  const family = familyOf(letter.id);
  const { cells, cellOf } = formCells(letter);
  const counted: FormCell[] = cells.map((c) => ({
    ...c,
    count: examples ? countLabel(examples.filter((e) => cellOf(e.form) === c.key).length) : '',
  }));
  const rows = (examples ?? []).filter((e) => !filter || cellOf(e.form) === filter).slice(0, MAX_EXAMPLES);
  const cellLabel = (form: FormKey) => cells.find((c) => c.key === cellOf(form))?.label.toLowerCase();

  return (
    <div className={s.detail}>
      {family.length > 0 && (
        <div className={s.familyBlock}>
          <div className={s.family} role="group" aria-label="Même forme, points différents">
            {family.map((id) => {
              const l = letterById(id)!;
              return (
                <FilterChip
                  key={id}
                  selected={id === letter.id}
                  aria-label={l.nameFr}
                  className={s.familyChip}
                  onClick={() => onPick(id)}
                >
                  <span className="ar" lang="ar">
                    {l.char}
                  </span>
                </FilterChip>
              );
            })}
          </div>
          {family.includes('nun') && (
            <span className={s.small}>ن et ي ne ressemblent aux autres qu’au début et au milieu.</span>
          )}
        </div>
      )}

      <div className={s.hero}>
        <div className={s.heroGlyph}>
          <span className="ar" lang="ar">
            {letter.char}
          </span>
        </div>
        <div className={s.heroText}>
          {(showName || letter.nameAr) && (
            <div className={s.heroNames}>
              {showName && <h2 className={s.heroName}>{letter.nameFr}</h2>}
              {letter.nameAr && (
                <span className={`ar ${s.heroNameAr}`} lang="ar">
                  {letter.nameAr}
                </span>
              )}
            </div>
          )}
          {letter.latin.length > 0 && (
            <div className={s.writes}>
              Tu l’écris<strong>{letter.latin.join(' · ')}</strong>
            </div>
          )}
          <span className={s.sound}>{letter.sound}</span>
          {audio.available && (
            <div className={s.listen}>
              <AudioButton playing={audio.playing} onClick={audio.toggle} label="Écouter le nom" />
            </div>
          )}
        </div>
      </div>

      {letter.note && <div className={s.note}>{letter.note}</div>}

      {!isHamza && (
        <div className={s.forms}>
          <ArabicForms
            cells={counted}
            selected={filter}
            onSelect={(key) => setFilter(filter === key ? null : { id: letter.id, key })}
            label="Formes : touche une forme pour filtrer tes mots"
          />
          <span className={s.rule}>{ruleFor(letter)}</span>
        </div>
      )}

      {isHamza && (
        <section className={s.block}>
          <SectionTitle small>Ses supports</SectionTitle>
          <ListGroup>
            {HAMZA_SEATS.map((q) => (
              <div key={q.char} className={s.seat}>
                <span className={`ar ${s.seatChar}`} lang="ar">
                  {q.char}
                </span>
                <span className={s.seatMain}>
                  <span className={s.seatTitle}>{q.title}</span>
                  <span className={s.small}>{q.use}</span>
                </span>
                <span className={s.seatEx}>
                  <span className="ar" lang="ar">
                    {q.example}
                  </span>
                  <span className={s.small}>{q.gloss}</span>
                </span>
              </div>
            ))}
          </ListGroup>
        </section>
      )}

      {!isHamza && (
        <section className={s.block}>
          <div className={s.blockHead}>
            <SectionTitle small>Dans ton carnet</SectionTitle>
            {filter ? (
              <FilterChip onClick={() => setFilter(null)}>Tout voir</FilterChip>
            ) : (
              examples &&
              examples.length > 0 && <span className={s.small}>Touche une forme pour filtrer</span>
            )}
          </div>
          {rows.length > 0 && (
            <ListGroup>
              {rows.map((ex) => (
                <ItemRow
                  key={ex.item.id}
                  to={`/element/${ex.item.id}`}
                  title={ex.item.darijaLatin}
                  subtitle={`${ex.item.french} · forme ${cellLabel(ex.form)}`}
                  arabic={<Highlighted ex={ex} />}
                />
              ))}
            </ListGroup>
          )}
          {examples && rows.length === 0 && (
            <div className={s.empty}>
              {filter
                ? 'Aucun mot de ton carnet avec cette forme.'
                : 'Aucun mot de ton carnet ne contient encore cette lettre.'}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/** Phone: the fiche in a bottom sheet (Android back closes it first). */
export function LetterSheet({
  letter,
  onPick,
  onClose,
}: {
  letter: ArabicLetter | undefined;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={!!letter} auto history={false} title={letter?.nameFr ?? ''} onClose={onClose}>
      {letter && <LetterDetail letter={letter} onPick={onPick} showName={false} />}
    </BottomSheet>
  );
}
