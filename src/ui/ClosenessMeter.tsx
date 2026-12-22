import s from './ClosenessMeter.module.css';
import { cx } from './cx';

const pct = (x: number) => `${Math.round(Math.max(0, Math.min(1, x)) * 100)}%`;

/** How close the learner's take sounds to the teacher's: a bar, the pass mark, the previous try. */
export function ClosenessMeter({
  value,
  mark,
  previous,
}: {
  /** 0–1. */
  value: number;
  /** Where « comme le prof » starts. */
  mark: number;
  previous?: number;
}) {
  return (
    <section className={s.card}>
      <div
        className={s.track}
        role="meter"
        aria-label="Ressemblance avec le prof"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
      >
        <span
          className={cx(s.fill, value >= mark && s.passed)}
          style={{ width: `max(12px, ${pct(value)})` }}
        />
        {previous !== undefined && <span className={s.previous} style={{ left: pct(previous) }} />}
        <span className={s.mark} style={{ left: pct(mark) }} />
      </div>
      <div className={s.labels}>
        <span>{previous !== undefined && <span className={s.previousLabel}>essai d'avant</span>}</span>
        <span className={s.markLabel} style={{ left: pct(mark) }}>
          comme le prof
        </span>
      </div>
    </section>
  );
}
