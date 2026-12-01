import type { ReactNode } from 'react';
import type { Rating } from '../domain/types';
import s from './Review.module.css';
import { cx } from './cx';
import { Icon } from './Icon';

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
  input,
  hint,
  comparison,
  example,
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
  /**
   * Optional typed answer (REVIEW_V2_PLAN.md §2.1), under the prompt. When set, the dashed
   * "Dis-le à voix haute" block becomes a tinted line under the field.
   */
  input?: ReactNode;
  /** The hint pill, under the prompt (before the reveal). */
  hint?: ReactNode;
  /** The typed answer compared with the answer (AnswerTiles), between the Arabic and the note. */
  comparison?: ReactNode;
  /** "Dans une phrase" (ReviewExample), last in the answer: never before the reveal. */
  example?: ReactNode;
}) {
  return (
    <section className={s.card}>
      <div className={s.prompt}>
        <div className={s.promptLabel}>{promptLabel}</div>
        <div className={s.promptText}>{prompt}</div>
        {promptAudio && <div className={s.audioRow}>{promptAudio}</div>}
        {!revealed && hint}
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
          {comparison}
          {note && <div className={s.answerNote}>{note}</div>}
          {badge && <div className={s.answerBadge}>{badge}</div>}
          {example}
        </div>
      ) : input ? (
        <div className={s.inputArea}>
          {input}
          <div className={s.sayLine}>
            <Icon name="mic" size={16} />
            Ou dis-le à voix haute, puis affiche la réponse.
          </div>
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
 * "Dans une phrase" (REVIEW_V4_PLAN.md §2): a sentence that uses the card's word or verb, under the
 * answer. Display only: not tappable, no highlight of the word.
 */
export function ReviewExample({
  latin,
  french,
  arabic,
  audio,
}: {
  latin: string;
  french: string;
  /** Only when the card shows Arabic. */
  arabic?: string;
  /** The sentence's recording (never auto-played). */
  audio?: ReactNode;
}) {
  return (
    <div className={s.example}>
      <div className={s.promptLabel}>Dans une phrase</div>
      <div className={s.exampleLatin}>{latin}</div>
      {arabic && (
        <div className={cx('ar', s.exampleAr)} lang="ar">
          {arabic}
        </div>
      )}
      <div className={s.exampleFr}>{french}</div>
      {audio && <div className={s.audioRow}>{audio}</div>}
    </div>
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

/** Why a rating is greyed out (title on the disabled button). */
const DISABLED_REASON: Partial<Record<Rating, string>> = {
  good: 'Pas proposé après un indice',
};

/**
 * `suggested`: a ring around one button (typed answer compared, or capped by a hint); the learner
 * still taps one, and the suggestion never takes the focus (Enter must not accept it blindly).
 * `disabled`: shown but inert (aria-disabled, still focusable, with a title saying why).
 */
export function RatingBar({
  onRate,
  suggested,
  suggestedLabel = 'suggéré',
  disabled = [],
}: {
  onRate: (r: Rating) => void;
  suggested?: Rating;
  suggestedLabel?: string;
  disabled?: Rating[];
}) {
  return (
    <div className={s.ratingWrap}>
      <div className={cx(s.ratingQ, suggested && s.ratingQSplit)}>
        <span>Tu t'en es souvenu·e ?</span>
        {suggested && <span className={s.ratingCaption}>Suggestion entourée, à toi de choisir</span>}
      </div>
      <div className={s.ratings}>
        {RATING_CHOICES.map(({ rating, label }) => {
          const off = disabled.includes(rating);
          const isSuggested = suggested === rating && !off;
          return (
            <button
              key={rating}
              type="button"
              className={cx(s.rate, s[rating], isSuggested && s.suggested, off && s.disabled)}
              aria-disabled={off || undefined}
              title={off ? DISABLED_REASON[rating] : undefined}
              aria-label={isSuggested ? `${label} (${suggestedLabel})` : undefined}
              onClick={() => {
                if (!off) onRate(rating);
              }}
            >
              {label}
              {isSuggested && <span className={s.rateSub}>{suggestedLabel}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
