import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { contextualForms } from '../../domain/arabic/forms';
import { letterById } from '../../domain/arabic/letters';
import { knownLettersUpTo } from '../../domain/writing/progress';
import { stepByNumber, WRITING_STEPS, type WordPart } from '../../domain/writing/steps';
import { joinsSentence, partsSentences, writableWith } from '../../domain/writing/words';
import { useWritableWords } from '../../hooks/data';
import { useWritingProgress } from '../../platform/writingProgress';
import {
  Button,
  cx,
  ItemRow,
  ListGroup,
  Page,
  PageHeader,
  PageTitle,
  Section,
  WritingPad,
  type WritingPadHandle,
} from '../../ui';
import { LANDMARKS, WRITING } from './paths';
import s from './Writing.module.css';

interface Word {
  key: string;
  latin: string;
  french: string;
  arabic: string;
  parts?: WordPart[];
  /** From the learner's notebook (their own Arabic, not a suggestion). */
  mine: boolean;
}

/**
 * Tes premiers mots (Claude Design "Premiers mots — fin de l'étape 2"): words written only with the
 * letters of the steps so far. The learner's own words first (Arabic they typed or confirmed, never a
 * suggestion), then the step's built-in words.
 */
export function WordsPage() {
  const [params] = useSearchParams();
  const step = stepByNumber(Number(params.get('etape'))) ?? WRITING_STEPS[WRITING_STEPS.length - 1];
  const progress = useWritingProgress();
  // Only the letters actually learnt: a step's page can be opened before the earlier steps are done.
  const letters = useMemo(() => knownLettersUpTo(progress, step.n), [progress, step.n]);
  const notebook = useWritableWords(letters);
  const words = useMemo<Word[]>(() => {
    const allowed = new Set(letters);
    const own: Word[] = (notebook ?? []).map((it) => ({
      key: it.id,
      latin: it.darijaLatin,
      french: it.french,
      arabic: it.darijaArabic!,
      mine: true,
    }));
    const seen = new Set(own.map((w) => w.arabic));
    // This step's words first, then the earlier ones.
    const builtIn: Word[] = WRITING_STEPS.filter((st) => st.n <= step.n)
      .reverse()
      .flatMap((st) => st.words)
      .filter((w) => writableWith(w.arabic, allowed) && !seen.has(w.arabic))
      .map((w) => ({ key: w.arabic, ...w, mine: false }));
    return [...own, ...builtIn];
  }, [notebook, letters, step.n]);
  const [chosen, setChosen] = useState<string | null>(null);
  const word = words.find((w) => w.key === chosen) ?? words[0];

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Écriture"
        backTo={WRITING}
        action={<span className={s.small}>Fin de l’étape {step.n}</span>}
      />
      <div className={s.stack}>
        <header className={s.header}>
          <PageTitle>Tes premiers mots</PageTitle>
          <p className={s.intro}>
            Avec les lettres que tu as apprises
            {step.n === 1 ? ' à l’étape 1' : ` dans les étapes 1 à ${step.n}`}, tu peux déjà écrire ces mots.
          </p>
        </header>

        {notebook !== undefined && !word && (
          <p className={s.intro}>Pas encore de mot à écrire avec ces lettres : continue le parcours.</p>
        )}
        {word && <WordCard key={word.key} word={word} />}

        {words.length > 1 && (
          <Section title="Les autres mots">
            <ListGroup>
              {words
                .filter((w) => w.key !== word?.key)
                .map((w) => (
                  <ItemRow
                    key={w.key}
                    title={w.latin}
                    subtitle={w.mine ? `${w.french} · de ton carnet` : w.french}
                    arabic={w.arabic}
                    onClick={() => {
                      setChosen(w.key);
                      window.scrollTo(0, 0);
                    }}
                  />
                ))}
            </ListGroup>
          </Section>
        )}
        <p className={s.small}>
          Les mots de ton carnet sont proposés quand tu as confirmé leur forme arabe et que tu connais toutes
          leurs lettres.
        </p>
      </div>
    </Page>
  );
}

function WordCard({ word }: { word: Word }) {
  const pad = useRef<WritingPadHandle>(null);
  const [compared, setCompared] = useState(false);
  const [msg, setMsg] = useState('');
  const letters = contextualForms(word.arabic);
  const notes = [...(word.parts ? partsSentences(word.parts) : []), joinsSentence(word.arabic)].filter(
    Boolean,
  );
  const again = (text: string) => {
    pad.current?.clear();
    setCompared(false);
    setMsg(text);
  };

  return (
    <>
      <section className={cx(s.card, s.cardLarge)} aria-labelledby="w-word">
        <div className={s.wordHead}>
          <div>
            <h2 id="w-word" className={s.wordLatin}>
              {word.latin}
            </h2>
            <span className={s.small}>{word.french}</span>
          </div>
          <span className={cx('ar', s.wordArabic)} lang="ar">
            {word.arabic}
          </span>
        </div>
        {word.mine && <span className={s.tag}>De ton carnet</span>}
        <div className={s.breakdown}>
          <p className={s.eyebrow}>
            {word.parts ? 'Ce que tu entends, ce que tu écris' : 'Les lettres du mot'}
          </p>
          <div className={s.sounds}>
            {word.parts
              ? word.parts.map(([sound, id], k) => (
                  <div key={k} className={cx(s.sound, !id && s.soundSilent)}>
                    <span className={s.soundLatin}>{sound}</span>
                    {id ? (
                      <span className={cx('ar', s.soundAr)} lang="ar">
                        {letterById(id)!.char}
                      </span>
                    ) : (
                      <span className={s.soundNone}>pas écrit</span>
                    )}
                  </div>
                ))
              : letters.map((l, k) => (
                  <div key={k} className={s.sound}>
                    <span className={s.soundLatin}>{l.letter.latin[0] ?? l.letter.nameFr}</span>
                    <span className={cx('ar', s.soundAr)} lang="ar">
                      {l.letter.char}
                    </span>
                  </div>
                ))}
          </div>
          <p className={s.smallText}>
            {notes.join(' ')} <Link to={LANDMARKS}>Voir les repères</Link>
          </p>
        </div>
      </section>

      <Section title={`À toi · recopie « ${word.latin} »`}>
        {msg && (
          <p role="status" className={s.status}>
            {msg}
          </p>
        )}
        <WritingPad
          ref={pad}
          height={220}
          glyphSize={120}
          ink={6}
          corner={word.arabic}
          model={compared ? word.arabic : null}
          label="Zone d’écriture du mot"
        />
        {!compared ? (
          <div className={s.two}>
            <Button variant="secondary" block onClick={() => pad.current?.clear()}>
              Effacer
            </Button>
            <Button block onClick={() => setCompared(true)}>
              Comparer au modèle
            </Button>
          </div>
        ) : (
          <div className={s.two} role="group" aria-label="Ton essai">
            <Button
              variant="secondary"
              block
              onClick={() => again('Encore une fois, en regardant le modèle en haut.')}
            >
              À refaire
            </Button>
            <Button
              block
              onClick={() => again('Bien. Choisis un autre mot dans la liste, ou réécris celui-ci.')}
            >
              Ça va
            </Button>
          </div>
        )}
      </Section>
    </>
  );
}
