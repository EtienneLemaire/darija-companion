import type { ReactNode } from 'react';
import s from './Callout.module.css';
import { cx } from './cx';

interface CalloutProps {
  tone?: 'accent' | 'dashed' | 'note';
  /** Text and action side by side. */
  row?: boolean;
  children: ReactNode;
  actions?: ReactNode;
  role?: string;
  className?: string;
}

/** accent: duplicate warning, review status · dashed: "Il te manque un mot ?" · note: teacher note. */
export function Callout({ tone = 'accent', row, children, actions, role, className }: CalloutProps) {
  return (
    <div className={cx(s.callout, s[tone], row && s.row, className)} role={role}>
      <div>{children}</div>
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  );
}
