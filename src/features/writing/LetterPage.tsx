import { useParams } from 'react-router-dom';
import { displayForms, letterById, type FormKey } from '../../domain/arabic/letters';
import { stepOfLetter } from '../../domain/writing/steps';
import { dotsShort, lookAlikes, strokeSteps } from '../../domain/writing/strokes';
import { useLetterExamples } from '../../hooks/data';
import {
  ArabicForms,
  AudioButton,
  cx,
  ItemRow,
  LinkButton,
  ListGroup,
  Page,
  PageHeader,
  Section,
  type FormCell,
} from '../../ui';
import { useLetterAudio } from '../alphabet/letterAudio';
import { NotFound } from '../../app/NotFound';
import { exercisePath, WRITING } from './paths';
import s from './Writing.module.css';

const FORMS: { key: FormKey; label: string }[] = [
  { key: 'isolated', label: 'Seule' },
  { key: 'initial', label: 'Début' },
  { key: 'medial', label: 'Milieu' },
  { key: 'final', label: 'Fin' },
];

/**
 * Découvrir une lettre (Claude Design "Découvrir une lettre"): the letter big, its sound, the order of the
 * strokes, its forms in a word (with the learner's own words) and the letters with the same body.
 */
export function LetterPage() {
  const { letterId } = useParams();
  const letter = letterById(letterId);
  const step = letterId ? stepOfLetter(letterId) : undefined;
  if (!letter || !step) return <NotFound />;
  return <LetterView id={letter.id} />;
}

function LetterView({ id }: { id: string }) {
  const letter = letterById(id)!;
  const step = stepOfLetter(id)!;
  const audio = useLetterAudio(id);
  const examples = useLetterExamples(letter.char);
  const strokes = strokeSteps(id);
  const family = lookAlikes(id);
  const forms = displayForms(letter);
  const cells: FormCell[] = FORMS.filter((f) => forms[f.key]).map((f) => {
    const ex = examples?.find((e) => e.form === f.key);
    return { key: f.key, label: f.label, glyph: forms[f.key]!, count: ex ? ex.item.darijaLatin : '—' };
  });
  const pos = step.letters.indexOf(id) + 1;

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Écriture"
        backTo={WRITING}
        action={
          <span className={s.small}>
            Étape {step.n} · {pos} sur {step.letters.length}
          </span>
        }
      />
      <div className={s.stack}>
        <section className={cx(s.card, s.letterHero)} aria-labelledby="w-letter">
          <span className={cx('ar', s.bigGlyph)} lang="ar">
            {letter.char}
          </span>
          <h1 id="w-letter" className={s.letterName}>
            {letter.nameFr}
          </h1>
          <p className={cx(s.intro, s.center)}>
            {letter.latin.length > 0 && (
              <>
                Tu l’écris <strong className={s.strong}>{letter.latin.join(' · ')}</strong> en latin.{' '}
              </>
            )}
            {letter.sound}
          </p>
          {audio.available && (
            <AudioButton playing={audio.playing} onClick={audio.toggle} label="Écouter le nom" />
          )}
        </section>

        <Section title="L’ordre des traits">
          <ol className={cx(s.strokes, strokes.length === 1 && s.strokesOne)}>
            {strokes.map((st, i) => (
              <li key={i} className={s.stroke}>
                <span className={s.strokeNum}>{i + 1}</span>
                <span className={cx('ar', s.strokeGlyph)} lang="ar">
                  {st.glyph}
                </span>
                <span className={s.smallText}>{st.text}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section title={`Ses ${cells.length} formes dans un mot`}>
          <ArabicForms cells={cells} label={`Formes de ${letter.nameFr}`} />
          <p className={s.small}>
            {letter.connectsNext
              ? 'Au début et au milieu, la lettre s’attache à la suivante et perd souvent sa fin.'
              : 'Elle ne s’attache jamais à la lettre suivante : après elle, le mot reprend avec une forme de début.'}
          </p>
          {examples && examples.length > 0 && (
            <ListGroup>
              {examples.slice(0, 3).map((ex) => (
                <ItemRow
                  key={ex.item.id}
                  to={`/element/${ex.item.id}`}
                  title={ex.item.darijaLatin}
                  subtitle={ex.item.french}
                  arabic={ex.item.darijaArabic}
                />
              ))}
            </ListGroup>
          )}
        </Section>

        {family.length > 1 && (
          <Section title="Ne la confonds pas">
            <div className={s.card}>
              <div
                className={s.lookAlikes}
                dir="rtl"
                style={{ gridTemplateColumns: `repeat(${family.length}, minmax(0, 1fr))` }}
              >
                {family.map((other) => {
                  const l = letterById(other)!;
                  const f = displayForms(l);
                  return (
                    <div key={other} className={cx(s.lookAlike, other === id && s.lookAlikeOn)}>
                      <span className={cx('ar', s.lookAlikeGlyph)} lang="ar">
                        {f.initial ?? l.char}
                      </span>
                      <span className={s.lookAlikeLabel}>{dotsShort(other)}</span>
                    </div>
                  );
                })}
              </div>
              <p className={s.smallText}>
                En début de mot, ces lettres ont le même corps. Regarde le nombre de points et leur place :
                c’est tout ce qui change.
              </p>
            </div>
          </Section>
        )}

        <LinkButton to={exercisePath(id)} size="lg" block>
          M’exercer à écrire <span className={cx('ar', s.arInline)}>{letter.char}</span>
        </LinkButton>
      </div>
    </Page>
  );
}
