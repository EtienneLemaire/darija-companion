import type { ReactNode } from 'react';
import s from './HeroCard.module.css';
import { cx } from './cx';

/** Teal "Révision du jour" card. `compact` is the sidebar version. */
export function HeroCard({
  eyebrow,
  title,
  detail,
  action,
  compact,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <section className={cx(s.hero, compact && s.compact)}>
      <div className={s.text}>
        <div className={s.eyebrow}>{eyebrow}</div>
        <div className={s.title}>{title}</div>
        {detail && <div className={s.detail}>{detail}</div>}
      </div>
      {action}
    </section>
  );
}
