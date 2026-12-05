import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { letterById } from '../../domain/arabic/letters';
import { markMissed } from '../../domain/writing/progress';
import { lettersUpTo, stepByNumber, type WritingStep } from '../../domain/writing/steps';
import { dotsPhrase } from '../../domain/writing/strokes';
import { lookAlikeChoices, recognitionQuestions } from '../../domain/writing/words';
import { updateWriting } from '../../platform/writingProgress';
import { Button, cx, LinkButton, Page, PageHeader, PageTitle } from '../../ui';
import { WRITING, wordsPath } from './paths';
import s from './Writing.module.css';

const QUESTIONS = 5;

/**
 * Reconnaître les points (Claude Design "Reconnaître les points"): the step's letters that share a body,
 * shown in a word form; the learner picks which one it is from its dots. Missed letters come back first
 * at the next review.
 */
export function RecognizePage() {
  const [params] = useSearchParams();
  const step = stepByNumber(Number(params.get('etape')));
  const [round, setRound] = useState(0);
  if (!step)
    return (
      <Page withHeader>
        <PageHeader backLabel="Écriture" backTo={WRITING} />
        <p className={s.intro}>Cette étape n’existe pas.</p>
      </Page>
    );
  return <Quiz key={round} step={step} onRestart={() => setRound((r) => r + 1)} />;
}

function Quiz({ step, onRestart }: { step: WritingStep; onRestart: () => void }) {
  // Look-alikes among the letters known so far, with at least one of this step's.
  const [choices] = useState(() => {
    const all = lookAlikeChoices(lettersUpTo(step.n));
    return all.filter(
      (id) => step.letters.includes(id) || all.some((o) => step.letters.includes(o) && sameBody(o, id)),
    );
  });
  const [qs] = useState(() => recognitionQuestions(choices, QUESTIONS));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const finished = i >= qs.length;
  const q = qs[Math.min(i, qs.length - 1)];

  if (qs.length === 0)
    return (
      <Page withHeader>
        <PageHeader backLabel="Écriture" backTo={WRITING} />
        <div className={s.stack}>
          <PageTitle>Quelle lettre ?</PageTitle>
          <p className={s.intro}>Les lettres de cette étape ne se ressemblent pas : rien à confondre ici.</p>
          <LinkButton to={wordsPath(step.n)} size="lg" block>
            Écrire tes premiers mots
          </LinkButton>
        </div>
      </Page>
    );

  const pick = (id: string) => {
    if (picked) return;
    setPicked(id);
    if (id !== q.answer) setMissed((m) => [...m, q.answer]);
  };
  const next = () => {
    if (i + 1 >= qs.length && missed.length) updateWriting((p) => markMissed(p, missed, Date.now()));
    setPicked(null);
    setI((n) => n + 1);
  };
  const right = picked === q.answer;
  const answer = letterById(q.answer)!;

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Écriture"
        backTo={WRITING}
        action={
          <span className={s.small}>{finished ? 'Terminé' : `Question ${i + 1} sur ${qs.length}`}</span>
        }
      />
      <div className={s.stack}>
        <header className={s.header}>
          <PageTitle>Quelle lettre ?</PageTitle>
          <p className={s.intro}>Même corps pour toutes : regarde seulement les points.</p>
        </header>

        {!finished ? (
          <>
            <div className={s.question}>
              <span className={cx('ar', s.questionGlyph)} lang="ar">
                {q.form}
              </span>
              <span className={s.small}>{q.where}</span>
            </div>
            <div
              className={s.choices}
              role="group"
              aria-label="Choisis la lettre"
              dir="rtl"
              style={{ gridTemplateColumns: `repeat(${choices.length}, minmax(0, 1fr))` }}
            >
              {choices.map((id) => {
                const l = letterById(id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    lang="ar"
                    aria-label={`${l.char}, ${dotsPhrase(id)}`}
                    className={cx(
                      s.choice,
                      picked && id === q.answer && s.choiceRight,
                      picked === id && id !== q.answer && s.choiceWrong,
                    )}
                    onClick={() => pick(id)}
                  >
                    {l.char}
                  </button>
                );
              })}
            </div>
            {picked && (
              <>
                <p role="status" className={cx(s.status, !right && s.statusMiss)}>
                  {right ? 'Oui' : 'Pas tout à fait'} : {dotsPhrase(q.answer)}, c’est{' '}
                  <span className={cx('ar', s.arInline)}>{answer.char}</span>.
                </p>
                <Button size="lg" block onClick={next}>
                  Suivant
                </Button>
              </>
            )}
          </>
        ) : (
          <div className={cx(s.card, s.cardLarge)}>
            <p className={s.score}>
              {qs.length - missed.length} sur {qs.length} reconnues
            </p>
            <p className={s.intro}>
              {missed.length
                ? 'Les lettres manquées reviennent en premier à ta prochaine révision.'
                : 'Tu ne les confonds plus.'}
            </p>
            <LinkButton to={wordsPath(step.n)} size="lg" block>
              Écrire tes premiers mots
            </LinkButton>
            <Button variant="secondary" block onClick={onRestart}>
              Recommencer
            </Button>
          </div>
        )}
      </div>
    </Page>
  );
}

function sameBody(a: string, b: string): boolean {
  return lookAlikeChoices([a, b]).length === 2;
}
