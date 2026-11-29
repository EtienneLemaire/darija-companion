import type { ReactNode } from 'react';
import type { Rating } from '../domain/types';
import s from './Review.module.css';
import { cx } from './cx';

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={s.progressRow}>
      <div
        className={s.track}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label="Progression"
      >
        <div className={s.fill} style={{ width: `${pct}%` }} />
      </div>
      <div className={s.count}>
        {value} / {max}
      </div>
    </div>
  );
}

export function ReviewCard({
  promptLabel,
  prompt,
  revealed,
  answer,
  answerArabic,
  arabicControl,
  note,
}: {
  promptLabel: string;
  prompt: ReactNode;
  revealed: boolean;
  answer?: ReactNode;
  answerArabic?: string;
  /** e.g. the "Afficher l'arabe" button when Arabic is hidden by default. */
  arabicControl?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <section className={s.card}>
      <div className={s.prompt}>
        <div className={s.promptLabel}>{promptLabel}</div>
        <div className={s.promptText}>{prompt}</div>
      </div>
      {revealed ? (
        <div className={s.answer}>
          <div className={s.answerText}>{answer}</div>
          {answerArabic && (
            <div className={cx('ar', s.answerAr)} lang="ar">
              {answerArabic}
            </div>
          )}
          {arabicControl}
          {note && <div className={s.answerNote}>{note}</div>}
        </div>
      ) : (
        <div className={s.hidden}>
          Dis-le à voix haute,
          <br />
          puis affiche la réponse.
        </div>
      )}
    </section>
  );
}

const RATING_LABEL: Record<Rating, string> = {
  again: 'Encore',
  hard: 'Difficile',
  good: 'Bien',
  easy: 'Facile',
};

export function RatingBar({
  previews,
  onRate,
}: {
  /** Interval preview per rating, e.g. { again: '< 10 min', hard: '1 j', … }. */
  previews: Record<Rating, string>;
  onRate: (r: Rating) => void;
}) {
  return (
    <div className={s.ratingWrap}>
      <div className={s.ratingQ}>Tu t'en es souvenu·e ?</div>
      <div className={s.ratings}>
        {(['again', 'hard', 'good', 'easy'] as const).map((r) => (
          <button key={r} type="button" className={cx(s.rate, s[r])} onClick={() => onRate(r)}>
            {RATING_LABEL[r]}
            <span>{previews[r]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
