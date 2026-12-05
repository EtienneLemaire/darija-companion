import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { letterById } from '../../domain/arabic/letters';
import {
  currentStep,
  dictationFor,
  dueLetters,
  isLearnt,
  isStarted,
  LEVEL_LABEL,
  LEVELS,
  levelOf,
  markKnown,
  rateTry,
  setLevel,
  TRIES_PER_SITTING,
  validatedGroups,
  type HelpLevel,
} from '../../domain/writing/progress';
import { stepByNumber, stepOfLetter } from '../../domain/writing/steps';
import { dotsPhrase, judgeQuestion, strokesOf } from '../../domain/writing/strokes';
import { lookAlikeChoices } from '../../domain/writing/words';
import { readWriting, updateWriting, useWritingProgress } from '../../platform/writingProgress';
import {
  AudioButton,
  Button,
  cx,
  FilterChip,
  Icon,
  LinkButton,
  Page,
  PageHeader,
  PageTitle,
  Section,
  Segmented,
  WritingPad,
  type WritingPadHandle,
} from '../../ui';
import { useLetterAudio } from '../alphabet/letterAudio';
import { exercisePath, letterPath, recognizePath, WRITING, wordsPath } from './paths';
import s from './Writing.module.css';

const LEVEL_OPTIONS = LEVELS.map((v) => ({ value: v, label: LEVEL_LABEL[v] }));

type Mode = { kind: 'letter'; id: string } | { kind: 'review' } | { kind: 'dictation'; steps: number[] };
type Medium = 'ecran' | 'cahier';

function modeFrom(params: URLSearchParams): Mode | null {
  const id = params.get('lettre');
  if (id) return letterById(id) && stepOfLetter(id) ? { kind: 'letter', id } : null;
  if (params.has('revision')) return { kind: 'review' };
  const d = params.get('dictee');
  if (d !== null) {
    const steps = d
      .split(',')
      .map(Number)
      .filter((n) => stepByNumber(n));
    return steps.length ? { kind: 'dictation', steps } : null;
  }
  return null;
}

/**
 * S'exercer (Claude Design "S'exercer — l'aide baisse lettre par lettre"): write, compare with the model,
 * judge it yourself. `?lettre=nun`: three tries, the help fades after two successes in a row.
 * `?revision`: the learnt letters due today, from memory. `?dictee=1,3`: « Faire le point ».
 */
export function ExercisePage() {
  const [params] = useSearchParams();
  const mode = modeFrom(params);
  // The queue is fixed when the screen opens, so rating a letter doesn't reshuffle it.
  const [queue] = useState(() =>
    !mode
      ? []
      : mode.kind === 'letter'
        ? Array.from({ length: TRIES_PER_SITTING }, () => mode.id)
        : mode.kind === 'review'
          ? dueLetters(readWriting(), Date.now())
          : dictationFor(mode.steps),
  );
  const [sitting, setSitting] = useState(0);
  if (!mode)
    return (
      <Page withHeader>
        <PageHeader backLabel="Écriture" backTo={WRITING} />
        <p className={s.intro}>Cet exercice n’existe pas.</p>
      </Page>
    );
  return <Exercise key={sitting} mode={mode} queue={queue} onRestart={() => setSitting((n) => n + 1)} />;
}

function Exercise({ mode, queue, onRestart }: { mode: Mode; queue: string[]; onRestart: () => void }) {
  const p = useWritingProgress();
  const pad = useRef<WritingPadHandle>(null);
  const [i, setI] = useState(0);
  const [compared, setCompared] = useState(false);
  const [medium, setMedium] = useState<Medium>('ecran');
  const [msg, setMsg] = useState('');
  const [right, setRight] = useState<string[]>([]);
  const done = i >= queue.length;
  const id = queue[Math.min(i, queue.length - 1)];
  const letter = id ? letterById(id) : undefined;
  const fixedMemory = mode.kind !== 'letter' || isLearnt(p, id);
  const level: HelpLevel = fixedMemory ? 'memoire' : levelOf(p, id);
  const audio = useLetterAudio(id ?? '');

  const wipe = () => pad.current?.clear();
  const next = () => {
    wipe();
    setCompared(false);
    setI((n) => n + 1);
  };
  const rate = (ok: boolean) => {
    const now = Date.now();
    if (ok) setRight((r) => [...r, id]);
    if (mode.kind === 'dictation') {
      setMsg('');
      if (i + 1 >= queue.length) {
        const all = new Set(ok ? [...right, id] : right);
        const groups = validatedGroups(mode.steps, all);
        updateWriting((cur) =>
          markKnown(
            cur,
            groups.flatMap((n) => stepByNumber(n)!.letters),
            now,
          ),
        );
      }
      return next();
    }
    let out = { levelUp: undefined as HelpLevel | undefined, learnt: false };
    updateWriting((cur) => {
      const r = rateTry(cur, id, ok, now);
      out = { levelUp: r.levelUp, learnt: !!r.learnt };
      return r.progress;
    });
    setMsg(
      out.learnt
        ? `${letter!.char} est apprise : elle reviendra dans tes révisions, de mémoire.`
        : out.levelUp
          ? `Deux réussites de suite : on passe en mode ${LEVEL_LABEL[out.levelUp].toLowerCase()} pour ${letter!.char}.`
          : '',
    );
    next();
  };

  const back =
    mode.kind === 'letter'
      ? { label: letter!.nameFr, to: letterPath(id) }
      : { label: 'Écriture', to: WRITING };
  const counter = done
    ? 'Fini pour aujourd’hui'
    : mode.kind === 'letter'
      ? `Essai ${i + 1} sur ${queue.length}`
      : `Lettre ${i + 1} sur ${queue.length}`;

  if (queue.length === 0)
    return (
      <Page withHeader>
        <PageHeader backLabel={back.label} backTo={back.to} />
        <div className={s.stack}>
          <PageTitle>Rien à réviser</PageTitle>
          <p className={s.intro}>Aucune lettre à réécrire aujourd’hui. Elles reviendront le moment venu.</p>
          <LinkButton to={WRITING} size="lg" block>
            Retour à l’écriture
          </LinkButton>
        </div>
      </Page>
    );

  return (
    <Page withHeader>
      <PageHeader
        backLabel={back.label}
        backTo={back.to}
        action={<span className={s.small}>{counter}</span>}
      />
      <div className={s.stack}>
        {done ? (
          <>
            <PageTitle>{mode.kind === 'dictation' ? 'Dictée terminée' : 'Bien joué'}</PageTitle>
            {msg && (
              <p role="status" className={s.status}>
                {msg}
              </p>
            )}
            <Done mode={mode} right={right} total={queue.length} onRestart={onRestart} />
          </>
        ) : (
          <>
            <PageTitle>{heading(mode, level, medium, letter!.char, letter!.nameFr)}</PageTitle>

            {mode.kind === 'letter' && !fixedMemory && (
              <Section title="Aide pour cette lettre">
                <Segmented<HelpLevel>
                  label={`Aide pour ${letter!.char}`}
                  options={LEVEL_OPTIONS}
                  value={level}
                  onChange={(v) => {
                    wipe();
                    setCompared(false);
                    setMsg('');
                    updateWriting((cur) => setLevel(cur, id, v, Date.now()));
                  }}
                />
                <p className={s.small}>
                  Deux essais réussis de suite, et l’aide baisse d’un cran. Tu peux aussi la changer toi-même.
                </p>
              </Section>
            )}

            <div className={s.chips} role="group" aria-label="Où écris-tu ?">
              <FilterChip selected={medium === 'ecran'} onClick={() => setMedium('ecran')}>
                À l’écran
              </FilterChip>
              <FilterChip selected={medium === 'cahier'} onClick={() => setMedium('cahier')}>
                Sur mon cahier
              </FilterChip>
            </div>

            {msg && (
              <p role="status" className={s.status}>
                {msg}
              </p>
            )}

            {level === 'guide' && medium === 'ecran' && <GuideTips id={id} />}
            {level === 'copie' && (
              <div className={s.copyModel}>
                <span className={cx('ar', s.copyGlyph)} lang="ar">
                  {letter!.char}
                </span>
                <span className={s.smallText}>
                  Le modèle reste là. Écris la lettre toi-même, sans repasser dessus.
                </span>
              </div>
            )}
            {level === 'memoire' && (
              <div className={s.prompt}>
                <span>
                  Écris la lettre <strong className={s.strong}>{letter!.nameFr}</strong>
                  {letter!.latin.length > 0 && (
                    <> : tu l’écris « {letter!.latin.join(' » ou « ')} » en latin</>
                  )}
                  . Le modèle n’apparaît qu’après.
                </span>
                {audio.available && (
                  <AudioButton playing={audio.playing} onClick={audio.toggle} label="Écouter le nom" />
                )}
              </div>
            )}

            {medium === 'ecran' ? (
              <WritingPad
                ref={pad}
                label="Zone d’écriture : dessine la lettre au doigt, au stylet ou à la souris"
                guide={level === 'guide' ? letter!.char : undefined}
                model={compared ? letter!.char : null}
                direction
              />
            ) : (
              <div className={s.paper}>
                {compared ? (
                  <>
                    <span className={cx('ar', s.paperGlyph)} lang="ar">
                      {letter!.char}
                    </span>
                    <p className={s.small}>Le modèle, à poser à côté de ta page.</p>
                  </>
                ) : (
                  <>
                    <Icon name="edit" size={40} />
                    <p className={s.intro}>
                      {level === 'memoire' ? (
                        <>Écris la lettre {letter!.nameFr} trois fois sur ton cahier</>
                      ) : (
                        <>
                          Écris <span className={cx('ar', s.arInline)}>{letter!.char}</span> trois fois sur
                          ton cahier
                        </>
                      )}
                      , sur une ligne, de droite à gauche. Puis compare.
                    </p>
                  </>
                )}
              </div>
            )}

            {!compared ? (
              <div className={s.two}>
                <Button variant="secondary" block onClick={wipe} disabled={medium === 'cahier'}>
                  Effacer
                </Button>
                <Button block onClick={() => setCompared(true)}>
                  Comparer au modèle
                </Button>
              </div>
            ) : (
              <>
                <p className={s.intro}>{judgeQuestion(id)}</p>
                <div className={s.two} role="group" aria-label="Ton essai">
                  <Button variant="secondary" block onClick={() => rate(false)}>
                    À refaire
                  </Button>
                  <Button block onClick={() => rate(true)}>
                    Ça va
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Page>
  );
}

function heading(mode: Mode, level: HelpLevel, medium: Medium, char: string, name: string): string {
  if (mode.kind === 'dictation') return `Dictée : ${name}`;
  const paper = medium === 'cahier' ? ' sur ton cahier' : '';
  if (level === 'memoire') return `Écris ${name} de mémoire${paper}`;
  if (level === 'copie') return `Recopie ${char}${paper}`;
  return medium === 'cahier' ? `Écris ${char} sur ton cahier` : `Repasse sur ${char}`;
}

function GuideTips({ id }: { id: string }) {
  const letter = letterById(id)!;
  const dotted = (strokesOf(id)?.dots ?? 0) > 0;
  return (
    <div className={s.tips}>
      <div className={s.tip}>
        <strong>1</strong> ·{' '}
        {dotted ? 'Le corps, de droite à gauche' : `Tout ${letter.nameFr}, d’un seul geste`}
      </div>
      {dotted && (
        <div className={s.tip}>
          <strong>2</strong> · Puis {dotsPhrase(id)}
        </div>
      )}
    </div>
  );
}

function Done({
  mode,
  right,
  total,
  onRestart,
}: {
  mode: Mode;
  right: string[];
  total: number;
  onRestart: () => void;
}) {
  const p = useWritingProgress();

  if (mode.kind === 'dictation') {
    const groups = validatedGroups(mode.steps, new Set(right));
    const step = currentStep(p);
    return (
      <div className={cx(s.card, s.cardLarge)}>
        <p className={s.intro}>
          {groups.length
            ? `Étape${groups.length > 1 ? 's' : ''} validée${groups.length > 1 ? 's' : ''} : ${groups.join(', ')}.`
            : 'Aucune étape validée cette fois.'}{' '}
          {step ? `Tu reprends à l’étape ${step.n}.` : 'Tout le parcours est validé.'}
        </p>
        <LinkButton to={WRITING} size="lg" block>
          Voir mon parcours
        </LinkButton>
      </div>
    );
  }

  if (mode.kind === 'review')
    return (
      <div className={cx(s.card, s.cardLarge)}>
        <p className={s.intro}>
          {right.length} sur {total} réécrite{right.length > 1 ? 's' : ''} sans aide.
          {right.length < total && ' Les autres reviennent dans dix minutes.'}
        </p>
        <LinkButton to={WRITING} size="lg" block>
          Retour à l’écriture
        </LinkButton>
      </div>
    );

  const id = mode.id;
  const letter = letterById(id)!;
  const step = stepOfLetter(id)!;
  const other = step.letters.find((l) => l !== id && !isLearnt(p, l));
  const nextUp = other
    ? {
        to: isStarted(p, other) ? exercisePath(other) : letterPath(other),
        label: (
          <>
            Lettre suivante : <span className={cx('ar', s.arInline)}>{letterById(other)!.char}</span>
          </>
        ),
      }
    : lookAlikeChoices(step.letters).length >= 2
      ? { to: recognizePath(step.n), label: <>Continuer : reconnaître les points</> }
      : { to: wordsPath(step.n), label: <>Continuer : tes premiers mots</> };
  return (
    <div className={cx(s.card, s.cardLarge)}>
      <p className={s.intro}>
        {total} essais pour <span className={cx('ar', s.arInline)}>{letter.char}</span> aujourd’hui.{' '}
        {isLearnt(p, id)
          ? 'Elle reviendra dans tes révisions, de mémoire.'
          : `L’aide est en mode ${LEVEL_LABEL[levelOf(p, id)].toLowerCase()} : reprends-la quand tu veux.`}
      </p>
      <LinkButton to={nextUp.to} size="lg" block>
        {nextUp.label}
      </LinkButton>
      <Button variant="secondary" block onClick={onRestart}>
        Recommencer
      </Button>
    </div>
  );
}
