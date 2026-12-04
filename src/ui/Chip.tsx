import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import s from './Chip.module.css';
import { cx } from './cx';
import { Icon } from './Icon';

export function ChipLink({ accent, className, ...rest }: LinkProps & { accent?: boolean }) {
  return <Link className={cx(s.chip, accent && s.chipAccent, className)} {...rest} />;
}

interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  tone?: 'default' | 'accent' | 'dashed';
}

/** Toggle chip. `selected` renders the dark "on" state from the design. */
export function FilterChip({
  selected,
  tone = 'default',
  className,
  type = 'button',
  ...rest
}: FilterChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        s.filter,
        selected && s.filterSelected,
        !selected && tone === 'accent' && s.filterAccent,
        !selected && tone === 'dashed' && s.filterDashed,
        className,
      )}
      {...rest}
    />
  );
}

export function TypeTag({ children }: { children: ReactNode }) {
  return <span className={s.typeTag}>{children}</span>;
}

export function Badge({
  tone = 'accent',
  large,
  children,
}: {
  tone?: 'accent' | 'tint' | 'neutral';
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        s.badge,
        tone === 'accent' && s.badgeAccent,
        tone === 'tint' && s.badgeTint,
        tone === 'neutral' && s.badgeNeutral,
        large && s.badgeLarge,
      )}
    >
      {children}
    </span>
  );
}

export function VerifiedBadge() {
  return <span className={s.verified}>Vérifiée par le prof</span>;
}

/** Dashed "+ arabe" incompleteness marker. */
export function MissingChip({ children = '+ arabe' }: { children?: ReactNode }) {
  return <span className={s.missing}>{children}</span>;
}

export function LessonChip({
  label,
  empty,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; empty?: boolean }) {
  return (
    <button type="button" className={cx(s.lessonChip, empty && s.lessonChipEmpty)} {...rest}>
      <Icon name="book" size={14} strokeWidth={2} />
      <span>{label}</span>
    </button>
  );
}

export type TypeFilter = 'all' | 'word' | 'verb' | 'sentence';

const TYPE_FILTER_LABEL: Record<TypeFilter, string> = {
  all: 'Tout',
  word: 'Mots',
  verb: 'Verbes',
  sentence: 'Phrases',
};

/**
 * "Tout · 30 / Mots · 12 / Verbes · 6 / Phrases · 12" (library and lesson page). Only worth showing on
 * a long list: callers hide it under ~12 items.
 */
export function TypeChips({
  value,
  counts,
  onChange,
}: {
  value: TypeFilter;
  counts?: Partial<Record<TypeFilter, number>>;
  onChange: (t: TypeFilter) => void;
}) {
  return (
    <div className={s.typeChips} role="group" aria-label="Type d'élément">
      {(Object.keys(TYPE_FILTER_LABEL) as TypeFilter[]).map((t) => (
        <FilterChip key={t} selected={value === t} onClick={() => onChange(t)}>
          {TYPE_FILTER_LABEL[t]}
          {counts?.[t] !== undefined ? ` · ${counts[t]}` : ''}
        </FilterChip>
      ))}
    </div>
  );
}
