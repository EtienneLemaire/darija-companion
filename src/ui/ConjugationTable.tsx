import { PERSONS } from '../domain/schemas';
import type { Person } from '../domain/types';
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

/** One tense of a verb: person / form / arabic, or "non saisi" + dashed "+". */
export function ConjugationTable({
  forms,
  onAdd,
}: {
  forms: ConjugationForm[];
  /** Called with the person to add; omit to hide the "+" buttons. */
  onAdd?: (person: Person) => void;
}) {
  return (
    <div className={s.table}>
      {conjugationRows(forms).map((r) => (
        <div key={r.key} className={s.row}>
          <div className={s.person}>{r.label}</div>
          {r.form ? (
            <>
              <div className={s.form}>{r.form.darijaLatin}</div>
              {r.form.darijaArabic && (
                <div className={cx('ar', s.ar)} lang="ar">
                  {r.form.darijaArabic}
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
