import type { ReactNode } from 'react';
import s from './Tabs.module.css';
import { cx } from './cx';

export interface Option<T extends string> {
  value: T;
  label: ReactNode;
}

interface ChoiceProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Underline tabs. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
  compact,
}: ChoiceProps<T> & { compact?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={cx(s.tabs, compact && s.tabsCompact)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={s.tab}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Segmented control. `pill` = separate rounded pills; `sunken` = iOS-style track. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  variant = 'pill',
}: ChoiceProps<T> & { variant?: 'pill' | 'sunken' }) {
  return (
    <div role="radiogroup" aria-label={label} className={variant === 'pill' ? s.pills : s.sunken}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={variant === 'pill' ? s.pill : s.sunkenItem}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
