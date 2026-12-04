import { useMemo } from 'react';
import {
  conjugationParts,
  referenceStem,
  type ConjugationPart,
  type Reference,
  type Script,
} from '../domain/conjugation';
import { PERSONS } from '../domain/schemas';
import type { Person, Tense } from '../domain/types';
import s from './ConjugationTable.module.css';
import { cx } from './cx';

export interface ConjugationForm {
  person: Person;
  darijaLatin: string;
  darijaArabic?: string;
}

interface Row {
  key: string;
  label: string;
  persons: Person[];
  form?: ConjugationForm;
}

/** nta / nti share one row when their forms are identical (often in the accompli). */
// eslint-disable-next-line react-refresh/only-export-components
export function conjugationRows(forms: ConjugationForm[]): Row[] {
  const by = new Map(forms.map((f) => [f.person, f]));
  const nta = by.get('nta');
  const nti = by.get('nti');
  const merge =
    !!nta && !!nti && nta.darijaLatin === nti.darijaLatin && nta.darijaArabic === nti.darijaArabic;
  const rows: Row[] = [];
  for (const p of PERSONS) {
    if (merge && p === 'nti') continue;
    if (merge && p === 'nta') {
      rows.push({ key: 'nta-nti', label: 'nta / nti', persons: ['nta', 'nti'], form: nta });
      continue;
    }
    rows.push({ key: p, label: p, persons: [p], form: by.get(p) });
  }
  return rows;
}

/**
 * A conjugated form, its parts coloured: what marks the person (prefix, ending) stands out from the stem.
 * Plain text when `parts` is null. The word is read once by screen readers, not in pieces.
 */
export function ConjugatedForm({ text, parts }: { text: string; parts: ConjugationPart[] | null }) {
  if (!parts) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">
        {parts.map((p, i) => (
          <span key={i} className={s[p.kind]}>
            {p.text}
          </span>
        ))}
      </span>
      <span className="visually-hidden">{text}</span>
    </>
  );
}

function partsOf(text: string, person: Person, tense: Tense, script: Script, ref: Reference | null) {
  return ref ? conjugationParts(text, person, tense, script, ref) : null;
}

/** One tense of a verb: person / form / arabic, or "non saisi" + dashed "+". */
export function ConjugationTable({
  forms,
  tense,
  onAdd,
  filledOnly,
}: {
  forms: ConjugationForm[];
  tense: Tense;
  /** Only the persons with a form (the fiche); the missing ones are added from elsewhere. */
  filledOnly?: boolean;
  /** Called with the person to add; omit to hide the "+" buttons. */
  onAdd?: (person: Person) => void;
}) {
  const howa = forms.find((f) => f.person === 'howa');
  const howaLatin = howa?.darijaLatin;
  const howaArabic = howa?.darijaArabic;
  const refLatin = useMemo(
    () => (howaLatin ? referenceStem(howaLatin, tense, 'latin') : null),
    [howaLatin, tense],
  );
  const refArabic = useMemo(
    () => (howaArabic ? referenceStem(howaArabic, tense, 'arabic') : null),
    [howaArabic, tense],
  );
  return (
    <div className={s.table}>
      {conjugationRows(forms)
        .filter((r) => !filledOnly || r.form)
        .map((r) => (
          <div key={r.key} className={s.row}>
            <div className={s.person}>
              {r.label}
              {r.key === 'howa' && r.form && (refLatin || refArabic) && <span className={s.base}>base</span>}
            </div>
            {r.form ? (
              <>
                <div className={s.form}>
                  <ConjugatedForm
                    text={r.form.darijaLatin}
                    parts={partsOf(r.form.darijaLatin, r.persons[0], tense, 'latin', refLatin)}
                  />
                </div>
                {r.form.darijaArabic && (
                  <div className={cx('ar', s.ar)} lang="ar">
                    <ConjugatedForm
                      text={r.form.darijaArabic}
                      parts={partsOf(r.form.darijaArabic, r.persons[0], tense, 'arabic', refArabic)}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={s.missing}>non saisi</div>
                {onAdd && (
                  <button
                    type="button"
                    className={s.add}
                    aria-label={`Ajouter la forme pour ${r.label}`}
                    onClick={() => onAdd(r.persons[0])}
                  >
                    +
                  </button>
                )}
              </>
            )}
          </div>
        ))}
    </div>
  );
}
