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
  badge,
  promptAudio,
  answerAudio,
}: {
  promptLabel: string;
  prompt: ReactNode;
  /** Shown with the prompt (a Darija prompt's recording). */
  promptAudio?: ReactNode;
  /** Shown with the answer only (the recording would give a Darija answer away before). */
  answerAudio?: ReactNode;
  revealed: boolean;
  answer?: ReactNode;
  answerArabic?: string;
  /** e.g. the "Afficher l'arabe" button when Arabic is hidden by default. */
  arabicControl?: ReactNode;
  note?: ReactNode;
  /** Shown with the answer, e.g. "Dictionnaire · à vérifier". */
  badge?: ReactNode;
}) {
  return (
    <section className={s.card}>
      <div className={s.prompt}>
        <div className={s.promptLabel}>{promptLabel}</div>
        <div className={s.promptText}>{prompt}</div>
        {promptAudio && <div className={s.audioRow}>{promptAudio}</div>}
      </div>
      {revealed ? (
        <div className={s.answer}>
          <div className={s.answerText}>{answer}</div>
          {answerArabic && (
            <div className={cx('ar', s.answerAr)} lang="ar">
              {answerArabic}
            </div>
          )}
          {answerAudio && <div className={s.audioRow}>{answerAudio}</div>}
          {arabicControl}
          {note && <div className={s.answerNote}>{note}</div>}
          {badge && <div className={s.answerBadge}>{badge}</div>}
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

/**
 * Three self-ratings, named after what happened rather than a grade, and no interval shown:
 * the scheduler handles the calendar. "Facile" is not offered (it sends a card far away, too far
 * for a learner with one lesson a week); `easy` stays a valid Rating for older review logs.
 */
const RATING_CHOICES: Array<{ rating: Rating; label: string }> = [
  { rating: 'again', label: 'Oublié' },
  { rating: 'hard', label: 'Hésité' },
  { rating: 'good', label: 'Su' },
];

export function RatingBar({ onRate }: { onRate: (r: Rating) => void }) {
  return (
    <div className={s.ratingWrap}>
      <div className={s.ratingQ}>Tu t'en es souvenu·e ?</div>
      <div className={s.ratings}>
        {RATING_CHOICES.map(({ rating, label }) => (
          <button key={rating} type="button" className={cx(s.rate, s[rating])} onClick={() => onRate(rating)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
