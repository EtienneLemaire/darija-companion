import { useState } from 'react';
import type { ArabicSuggestion as Suggestion, CandidateSource } from '../domain/translit/types';
import { buildText } from '../domain/translit/suggest';
import s from './ArabicSuggestion.module.css';
import { cx } from './cx';

const SOURCE_LABEL: Record<CandidateSource, string> = {
  notebook: 'Carnet',
  doda: 'DODa',
  rules: 'estimation',
};

interface Props {
  suggestion: Suggestion;
  /** Called with the Arabic text when the user taps the suggestion. Nothing is saved here. */
  onApply: (arabic: string) => void;
  /** Small version for verb-form rows. */
  compact?: boolean;
}

/**
 * Suggested Arabic script (ARABIC_TRANSLITERATION_PLAN.md §5.1): `الفلوس · Suggestion`, tap to
 * fill the field. A word with several candidates is underlined; tapping it lists them with
 * their source (Carnet / DODa / estimation). Presentational: no data access.
 */
export function ArabicSuggestion(props: Props) {
  // Per-word choices belong to one input text: start over when the Latin changes.
  const sig = props.suggestion.words.map((w) => w.latin).join(' ');
  return <SuggestionChip key={sig} {...props} />;
}

function SuggestionChip({ suggestion, onApply, compact }: Props) {
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [open, setOpen] = useState<number | null>(null);
  const { words } = suggestion;
  const text = buildText(
    words,
    words.map((_, i) => choices[i]),
  );
  const ambiguous = words.some((w) => w.kind === 'word' && w.candidates.length > 1);
  const estimated = words.every(
    (w, i) => w.kind === 'punct' || w.candidates[choices[i] ?? 0]?.source === 'rules',
  );
  const label = estimated ? 'Estimation' : 'Suggestion';
  const apply = () => onApply(text);

  if (!ambiguous || compact) {
    return (
      <button
        type="button"
        className={cx(s.chip, compact && s.compact, estimated && s.estimated)}
        onClick={apply}
        aria-label={`Utiliser la suggestion ${text}`}
      >
        <span className={cx(s.ar, 'ar')} lang="ar" dir="rtl">
          {text}
        </span>
        <span className={s.label}>· {label}</span>
      </button>
    );
  }

  const openWord = open !== null ? words[open] : undefined;
  return (
    <div className={s.wrap}>
      <div
        className={cx(s.chip, s.split, estimated && s.estimated)}
        role="group"
        aria-label="Suggestion, mot par mot"
      >
        <span className={cx(s.ar, 'ar')} lang="ar" dir="rtl">
          {words.map((w, i) => {
            const c = w.candidates[choices[i] ?? 0];
            const space = i > 0 && w.kind === 'word' ? ' ' : '';
            if (w.kind === 'punct' || w.candidates.length < 2) {
              return (
                <span key={i} className={cx(c?.source === 'rules' && w.kind === 'word' && s.guess)}>
                  {space}
                  {c?.arabic}
                </span>
              );
            }
            return (
              <span key={i}>
                {space}
                <button
                  type="button"
                  className={cx(s.word, open === i && s.wordOpen)}
                  aria-expanded={open === i}
                  aria-label={`Autres écritures pour ${w.latin}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  {c?.arabic}
                </button>
              </span>
            );
          })}
        </span>
        <button type="button" className={s.use} onClick={apply} aria-label={`Utiliser la suggestion ${text}`}>
          · {label}
        </button>
      </div>
      {openWord && open !== null && (
        <div className={s.options} role="listbox" aria-label={`Écritures pour ${openWord.latin}`}>
          <span className={s.optionsTitle}>{openWord.latin}</span>
          {openWord.candidates.map((c, ci) => (
            <button
              key={c.arabic}
              type="button"
              role="option"
              aria-selected={(choices[open] ?? 0) === ci}
              className={cx(s.option, (choices[open] ?? 0) === ci && s.optionSelected)}
              onClick={() => {
                setChoices({ ...choices, [open]: ci });
                setOpen(null);
              }}
            >
              <span className="ar" lang="ar" dir="rtl">
                {c.arabic}
              </span>
              <span className={s.source}>{SOURCE_LABEL[c.source]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
