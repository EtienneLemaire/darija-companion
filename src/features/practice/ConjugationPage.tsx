import { useState } from 'react';
import { toAskRepo } from '../../data';
import { capSuggestion } from '../../domain/answerCheck';
import { conjugationQuestion } from '../../domain/askText';
import {
  checkForm,
  personDarija,
  personFrench,
  pickSeries,
  questionParts,
  TENSE_FRENCH,
  type ConjugationQuestion,
  type PracticeVerb,
} from '../../domain/conjugationPractice';
import { TENSE_LABEL, type Rating } from '../../domain/types';
import { useConjugationPool, useOpenQuestions, useSettings } from '../../hooks/data';
import { readConjugationHistory, recordConjugation } from '../../platform/conjugationHistory';
import { useLeave } from '../../platform/navigation';
import {
  AnswerTiles,
  Button,
  ConjugatedForm,
  EmptyState,
  Icon,
  IconButton,
  MissingChip,
  PageTitle,
  ProgressBar,
  RatingBar,
  ReviewCard,
  Section,
  TextField,
  useToast,
} from '../../ui';
import s from './Conjugation.module.css';

/**
 * « Conjugaison » (docs/screens/conjugation.md): verb + person + tense → the form, 8 at a time, from the
 * forms saved in the notebook. The learner rates themselves; nothing touches the review schedule.
 */
export function ConjugationPage() {
  const pool = useConjugationPool();
  const leave = useLeave();
  const quit = () => leave.back('/pratiquer');
  const [series, setSeries] = useState(0);
  if (!pool) return <div className={s.screen} aria-busy="true" />;
  return <Series key={series} pool={pool} onQuit={quit} onAgain={() => setSeries((n) => n + 1)} />;
}

function Series({
  pool,
  onQuit,
  onAgain,
}: {
  pool: PracticeVerb[];
  onQuit: () => void;
  onAgain: () => void;
}) {
  // Drawn once: the series must not change under the learner.
  const [questions] = useState(() => pickSeries(pool, readConjugationHistory()));
  const [queue, setQueue] = useState(questions);
  const [index, setIndex] = useState(0);
  /** First rating of each question: what the summary counts. */
  const [first, setFirst] = useState<Record<string, Rating>>({});

  if (!questions.length)
    return (
      <div className={s.screen}>
        <TopBar onClose={onQuit} />
        <EmptyState
          title="Pas encore de formes à pratiquer"
          action={
            <Button variant="secondary" onClick={onQuit}>
              Retour
            </Button>
          }
        >
          Ouvre la fiche d’un verbe et ajoute les formes vues en cours (ana, nta, 7na…) : elles arrivent ici.
        </EmptyState>
      </div>
    );

  if (index >= queue.length)
    return <Summary questions={questions} ratings={first} onQuit={onQuit} onAgain={onAgain} />;

  const q = queue[index];
  const again = first[q.key] !== undefined;
  return (
    <div className={s.screen}>
      <TopBar onClose={onQuit} value={index + 1} max={queue.length} />
      <QuestionView
        key={index}
        q={q}
        onRated={(rating) => {
          recordConjugation(q.key, rating);
          if (!again) setFirst((f) => ({ ...f, [q.key]: rating }));
          // A forgotten form comes back once, at the end of the series.
          if (rating === 'again' && !again) setQueue((cur) => [...cur, q]);
          setIndex((i) => i + 1);
        }}
      />
    </div>
  );
}

function TopBar({ onClose, value, max }: { onClose: () => void; value?: number; max?: number }) {
  return (
    <div className={s.top}>
      <IconButton label="Quitter la conjugaison" bare onClick={onClose}>
        <Icon name="close" size={22} />
      </IconButton>
      {max !== undefined && (
        <div className={s.grow}>
          <ProgressBar value={value ?? 0} max={max} />
        </div>
      )}
    </div>
  );
}

const tenseText = (q: ConjugationQuestion) =>
  `${TENSE_LABEL[q.tense].toLowerCase()} (${TENSE_FRENCH[q.tense]})`;

function QuestionView({ q, onRated }: { q: ConjugationQuestion; onRated: (r: Rating) => void }) {
  const settings = useSettings();
  const [typed, setTyped] = useState('');
  const [hinted, setHinted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  const reveal = (giveUp: boolean) => {
    setGaveUp(giveUp);
    setRevealed(true);
  };
  const check = revealed && !gaveUp ? checkForm(typed, q) : null;

  return (
    <>
      <div className={s.cardArea}>
        <ReviewCard
          promptLabel="Comment dire"
          prompt={
            <>
              {q.verb.french}
              <span className={s.person}>
                {personFrench(q.persons)} <span className={s.darija}>· {personDarija(q.persons)}</span>
              </span>
              <span className={s.tense}>{tenseText(q)}</span>
            </>
          }
          revealed={revealed}
          answer={<ConjugatedForm text={q.form.darijaLatin} parts={questionParts(q)} />}
          answerArabic={settings?.showArabicByDefault ? q.form.darijaArabic : undefined}
          note={q.base ? `Base (howa) : ${q.base}` : undefined}
          badge={
            q.verb.darijaOrigin === 'dictionary' ? (
              <MissingChip>Dictionnaire · à vérifier</MissingChip>
            ) : undefined
          }
          hint={
            hinted && q.base ? (
              <div className={s.hintPill} role="note">
                Base (howa) : <b>{q.base}</b>
              </div>
            ) : undefined
          }
          input={
            <TextField
              label="Ta réponse en darija"
              placeholder="Tape la forme"
              hint="Facultatif. 3, 7, 9, ch / sh sont acceptés."
              latinDarija
              enterKeyHint="done"
              value={typed}
              onChange={setTyped}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  reveal(false);
                }
              }}
            />
          }
          comparison={
            check ? (
              <AnswerTiles
                verdict={check.verdict}
                line={check.line}
                ops={check.ops}
                explanation={check.explanation}
                note={check.variantNote}
                spoken={check.spoken}
              />
            ) : undefined
          }
        />
        {revealed && <AskButton q={q} mine={check?.errors ? typed : undefined} />}
      </div>
      <div className={s.actions}>
        {!revealed ? (
          <>
            <div className={s.row}>
              {q.base && (
                <Button
                  variant="secondary"
                  size="lg"
                  className={s.half}
                  disabled={hinted}
                  onClick={() => setHinted(true)}
                >
                  Indice
                </Button>
              )}
              <Button variant="secondary" size="lg" className={s.half} onClick={() => reveal(true)}>
                Je ne sais pas
              </Button>
            </div>
            <Button size="lg" block onClick={() => reveal(false)} autoFocus>
              Afficher la réponse
            </Button>
          </>
        ) : gaveUp ? (
          <Button size="lg" block onClick={() => onRated('again')} autoFocus>
            Continuer
          </Button>
        ) : (
          <RatingBar
            onRate={onRated}
            suggested={capSuggestion(check?.suggestion, hinted)}
            suggestedLabel={hinted ? 'avec indice' : 'suggéré'}
            disabled={hinted ? ['good'] : undefined}
          />
        )}
      </div>
    </>
  );
}

/** « Demander au prof » for one form, then « Noté ». */
function AskButton({ q, mine }: { q: ConjugationQuestion; mine?: string }) {
  const toast = useToast();
  const open = useOpenQuestions();
  const text = (typed?: string) =>
    conjugationQuestion({
      verb: q.verb.darijaLatin,
      french: q.verb.french,
      person: personDarija(q.persons),
      tense: TENSE_LABEL[q.tense].toLowerCase(),
      form: q.form.darijaLatin,
      mine: typed,
    });
  // Asked with or without « ma version »: the same question.
  const noted = !!open?.some((o) => o.text.startsWith(text()));
  return (
    <Button
      variant="ghost"
      size="sm"
      className={s.ask}
      disabled={noted}
      aria-label={`${noted ? 'Noté' : 'Demander au prof'} : ${q.form.darijaLatin}`}
      onClick={() => void toAskRepo.add(text(mine)).then(() => toast('Ajouté à « À demander »'))}
    >
      <Icon name={noted ? 'check' : 'ask'} size={14} /> {noted ? 'Noté' : 'Demander au prof'}
    </Button>
  );
}

function Summary({
  questions,
  ratings,
  onQuit,
  onAgain,
}: {
  questions: ConjugationQuestion[];
  ratings: Record<string, Rating>;
  onQuit: () => void;
  onAgain: () => void;
}) {
  const rework = questions.filter((q) => ratings[q.key] !== 'good');
  const known = questions.length - rework.length;
  return (
    <main className={s.screen}>
      <TopBar onClose={onQuit} />
      <header className={s.head}>
        <div className={s.eyebrow}>Conjugaison</div>
        <PageTitle>Série terminée</PageTitle>
        <p className={s.lead}>
          {rework.length === 0
            ? 'Toutes les formes sont sues.'
            : `${known} forme${known > 1 ? 's' : ''} sue${known > 1 ? 's' : ''} sur ${questions.length}. Les autres reviendront en premier.`}
        </p>
      </header>
      {rework.length > 0 && (
        <Section title="À retravailler">
          <ul className={s.list}>
            {rework.map((q) => (
              <li key={q.key}>
                <span className={s.itemText}>
                  <b className={s.form}>
                    <ConjugatedForm text={q.form.darijaLatin} parts={questionParts(q)} />
                  </b>
                  <span className={s.itemSub}>
                    {q.verb.french} · {personDarija(q.persons)} · {TENSE_FRENCH[q.tense]}
                  </span>
                </span>
                <AskButton q={q} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      <div className={s.foot}>
        <Button size="lg" block onClick={onQuit} autoFocus>
          Terminer
        </Button>
        <Button variant="secondary" block onClick={onAgain}>
          Encore une série
        </Button>
      </div>
    </main>
  );
}
