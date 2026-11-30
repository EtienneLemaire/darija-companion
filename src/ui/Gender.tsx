import { GENDER_ABBR, GENDER_LABEL, type Gender } from '../domain/types';
import { GENDERS } from '../domain/schemas';
import { FilterChip } from './Chip';
import s from './Gender.module.css';
import { cx } from './cx';

/** Dictionary-style "m." / "f." after a Darija word; read as "masculin" / "féminin". */
export function GenderTag({ gender, large }: { gender?: Gender; large?: boolean }) {
  if (!gender) return null;
  return (
    <span className={cx(s.tag, large && s.large)}>
      <span aria-hidden="true">{GENDER_ABBR[gender]}</span>
      <span className="visually-hidden">{GENDER_LABEL[gender]}</span>
    </span>
  );
}

/** "Genre": Masculin / Féminin, tap again to unset (not set = not known yet). */
export function GenderPicker({
  value,
  onChange,
}: {
  value: Gender | undefined;
  onChange: (value: Gender | undefined) => void;
}) {
  return (
    <div className={s.picker} role="group" aria-labelledby="gender-label">
      <span id="gender-label" className={s.label}>
        Genre
      </span>
      <div className={s.chips}>
        {GENDERS.map((g) => (
          <FilterChip key={g} selected={value === g} onClick={() => onChange(value === g ? undefined : g)}>
            {g === 'm' ? 'Masculin (m.)' : 'Féminin (f.)'}
          </FilterChip>
        ))}
      </div>
      <span className={s.hint}>Pas sûr ? Laisse vide et demande à ton prof.</span>
    </div>
  );
}
