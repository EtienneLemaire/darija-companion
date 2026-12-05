import { Link } from 'react-router-dom';
import { letterById } from '../../domain/arabic/letters';
import {
  currentStep,
  dueLetters,
  isStarted,
  isStepDone,
  learntCount,
  LEVEL_LABEL,
  levelOf,
  nextLetter,
  type WritingProgress,
} from '../../domain/writing/progress';
import { stepGlyphs, WRITING_STEPS, type WritingStep } from '../../domain/writing/steps';
import { useWritingProgress } from '../../platform/writingProgress';
import { cx, Icon, ItemRow, LinkButton, ListGroup, Page, PageHeader, PageTitle, Section } from '../../ui';
import { exercisePath, LANDMARKS, letterPath, PLACEMENT, reviewPath, wordsPath } from './paths';
import s from './Writing.module.css';

const chevron = <Icon name="chevronRight" size={16} />;

const wordsList = (step: WritingStep) => step.words.map((w) => w.latin).join(', ');

/**
 * Écrire l'arabe (Claude Design "Accueil — parcours en 7 étapes"): the step in progress, the letters to
 * rewrite today, the whole path. Progress is device-local (platform/writingProgress.ts).
 */
export function WritingPage() {
  const p = useWritingProgress();
  const step = currentStep(p);
  const due = dueLetters(p, Date.now());

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      <div className={s.stack}>
        <header className={s.header}>
          <PageTitle>Écrire l’arabe</PageTitle>
          <p className={s.intro}>
            Quelques lettres à la fois, à la main. Pour chaque lettre, l’aide diminue : d’abord guidé, puis en
            copie, puis de mémoire.
          </p>
        </header>

        {step ? <CurrentStep p={p} step={step} /> : <AllDone />}

        {due.length > 0 && (
          <section className={s.due} aria-labelledby="w-due">
            <h2 id="w-due" className={s.dueHead}>
              <span className={s.dueDot} aria-hidden="true" />À RÉVISER AUJOURD’HUI
            </h2>
            <div className={s.dueRow}>
              <span>{due.length === 1 ? '1 lettre' : `${due.length} lettres`} à réécrire de mémoire</span>
              <span className={cx('ar', s.dueLetters)} lang="ar">
                {due
                  .slice(0, 5)
                  .map((id) => letterById(id)?.char)
                  .join(' ')}
              </span>
            </div>
            <div>
              <LinkButton to={reviewPath} variant="dark">
                Réviser
              </LinkButton>
            </div>
          </section>
        )}

        <Section title="Le parcours · chaque étape finit par des mots">
          <ol className={s.path}>
            {WRITING_STEPS.map((st) => (
              <li key={st.n}>
                <StepRow p={p} step={st} current={st.n === step?.n} />
              </li>
            ))}
          </ol>
        </Section>

        <ListGroup>
          <ItemRow
            to={LANDMARKS}
            title={<span className={s.plainTitle}>Repères</span>}
            subtitle="Ce qui ne s’écrit pas, et les formes à part"
            trailing={chevron}
          />
          <ItemRow
            to={PLACEMENT}
            title={<span className={s.plainTitle}>Tu connais déjà des lettres ?</span>}
            subtitle="Fais le point pour sauter des étapes"
            trailing={chevron}
          />
        </ListGroup>
      </div>
    </Page>
  );
}

function CurrentStep({ p, step }: { p: WritingProgress; step: WritingStep }) {
  const id = nextLetter(p, step)!;
  const letter = letterById(id)!;
  const done = learntCount(p, step);
  const words = wordsList(step);
  return (
    <section className={s.hero} aria-labelledby="w-step">
      <p className={s.heroEyebrow}>
        ÉTAPE {step.n} SUR {WRITING_STEPS.length}
      </p>
      <div className={s.heroHead}>
        <h2 id="w-step" className={s.heroTitle}>
          {step.title}
        </h2>
        <span className={cx('ar', s.heroLetters)} lang="ar">
          {stepGlyphs(step)}
        </span>
      </div>
      <p className={s.heroText}>
        Prochaine lettre : <span className={cx('ar', s.arInline)}>{letter.char}</span>, en mode{' '}
        {LEVEL_LABEL[levelOf(p, id)].toLowerCase()}.
        {words && ` À la fin de l’étape, tu écriras tes premiers mots : ${words}.`}
      </p>
      <div className={s.dotsRow}>
        <div className={s.dots} role="img" aria-label={`${done} lettres sur ${step.letters.length} apprises`}>
          {step.letters.map((l, i) => (
            <span key={l} className={cx(s.dot, i < done && s.dotOn)} />
          ))}
        </div>
        <span aria-hidden="true">
          {done} lettre{done > 1 ? 's' : ''} sur {step.letters.length}
        </span>
      </div>
      {/* A letter never practised starts with its discovery; one already started goes straight to the exercise. */}
      <LinkButton to={isStarted(p, id) ? exercisePath(id) : letterPath(id)} variant="onDark" size="lg" block>
        Continuer avec <span className={cx('ar', s.arInline)}>{letter.char}</span>
      </LinkButton>
    </section>
  );
}

function AllDone() {
  return (
    <section className={s.hero} aria-labelledby="w-done">
      <p className={s.heroEyebrow}>PARCOURS TERMINÉ</p>
      <h2 id="w-done" className={s.heroTitle}>
        Tout l’alphabet est là
      </h2>
      <p className={s.heroText}>
        Les lettres reviennent dans tes révisions, de mémoire. Entre-temps, écris les mots de ton carnet.
      </p>
      <LinkButton to={wordsPath(WRITING_STEPS.length)} variant="onDark" size="lg" block>
        Écrire des mots
      </LinkButton>
    </section>
  );
}

function StepRow({ p, step, current }: { p: WritingProgress; step: WritingStep; current: boolean }) {
  const done = isStepDone(p, step);
  const n = learntCount(p, step);
  const words = wordsList(step);
  const status = done
    ? `Acquis${words ? ` · mot${step.words.length > 1 ? 's' : ''} : ${words}` : ''}`
    : current
      ? `En cours · ${n} sur ${step.letters.length}${words ? ` · mots : ${words}` : ''}`
      : `À venir${words ? ` · mots : ${words}` : ''}`;
  const content = (
    <>
      <span className={cx(s.stepTile, done && s.tileDone, current && s.tileNow)}>{step.n}</span>
      <span className={s.stepMain}>
        <span
          className={cx('ar', s.stepLetters, current && s.stepLettersNow, done && s.stepLettersDone)}
          lang="ar"
        >
          {stepGlyphs(step)}
        </span>
        <span className={s.smallText}>{step.about}</span>
        <span className={s.small}>{status}</span>
      </span>
    </>
  );
  // A finished step opens its words.
  return done ? (
    <Link to={wordsPath(step.n)} className={s.stepRow}>
      {content}
      {chevron}
    </Link>
  ) : (
    <div className={s.stepRow}>{content}</div>
  );
}
