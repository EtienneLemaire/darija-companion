import s from './ArabicForms.module.css';
import { cx } from './cx';

export interface FormCell {
  key: string;
  /** "Isolée", "Début", "Milieu · Fin"… */
  label: string;
  /** The form, drawn with tatweel (ـبـ). */
  glyph: string;
  /** Small line under the label ("2 mots"). */
  count?: string;
}

interface ArabicFormsProps {
  cells: FormCell[];
  /** With `onSelect`, cells are toggle buttons (filter the notebook examples). */
  selected?: string | null;
  onSelect?: (key: string) => void;
  label?: string;
}

/** A letter's forms side by side, read right to left: isolated on the right, end on the left. */
export function ArabicForms({ cells, selected, onSelect, label = 'Formes de la lettre' }: ArabicFormsProps) {
  return (
    <div
      className={s.grid}
      role="group"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${cells.length || 1}, minmax(0, 1fr))` }}
    >
      {cells.map((c) => {
        const inner = (
          <>
            <span className={cx('ar', s.glyph)} lang="ar">
              {c.glyph}
            </span>
            <span className={s.label}>{c.label}</span>
            {c.count !== undefined && <span className={s.count}>{c.count}</span>}
          </>
        );
        return onSelect ? (
          <button
            key={c.key}
            type="button"
            className={cx(s.cell, selected === c.key && s.on)}
            aria-pressed={selected === c.key}
            onClick={() => onSelect(c.key)}
          >
            {inner}
          </button>
        ) : (
          <div key={c.key} className={s.cell}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
