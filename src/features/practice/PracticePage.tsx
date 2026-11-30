import { daysLeftLabel, WEEKDAY_NAMES } from '../../domain/lessonDay';
import {
  useMistakeCount,
  useNextLesson,
  useOpenQuestions,
  usePronunciationPool,
  useSituationSummaries,
} from '../../hooks/data';
import { isRecordingSupported } from '../../platform/recorder';
import { Badge, FeatureRow, Icon, ItemRow, ListGroup, Page, PageTitle, Section } from '../../ui';
import { ReviewHero } from '../home/ReviewHero';
import s from './Practice.module.css';

/**
 * Practise hub: daily review, before the lesson (mistakes, questions for the teacher), situations,
 * sentence builder, dictionary, pronunciation, alphabet, numbers.
 */
export function PracticePage() {
  const situations = useSituationSummaries();

  return (
    <Page>
      <PageTitle>Pratiquer</PageTitle>
      <ReviewHero />
      <BeforeLesson />

      <Section title="Situations">
        <ListGroup>
          {situations?.map(({ category, count }) => (
            <ItemRow
              key={category.id}
              to={`/pratiquer/situation/${category.id}`}
              title={category.name}
              subtitle={
                category.description && category.description !== category.name
                  ? category.description
                  : undefined
              }
              trailing={
                <span className={s.count}>
                  {count} élément{count > 1 ? 's' : ''}
                  <Icon name="chevronRight" size={16} />
                </span>
              }
            />
          ))}
        </ListGroup>
        {situations?.length === 0 && (
          <p className={s.soon}>Aucune situation. Ajoute-en une dans Réglages › Thèmes et situations.</p>
        )}
      </Section>

      <Section title="S'exprimer">
        <ListGroup>
          <ItemRow
            to="/pratiquer/constructeur"
            title="Constructeur de phrases"
            subtitle="« Je veux… », « Où est… ? » avec les mots que tu connais"
            trailing={<Icon name="chevronRight" size={16} />}
          />
          <ItemRow
            to="/dictionnaire"
            title="Dictionnaire anglais → darija"
            subtitle="Comment on dit… ? Des propositions à vérifier"
            trailing={<Icon name="chevronRight" size={16} />}
          />
        </ListGroup>
      </Section>

      <Section title="Prononciation">
        <PronunciationEntry />
      </Section>

      <Section title="Écriture">
        <ListGroup>
          <ItemRow
            to="/pratiquer/alphabet"
            title="Alphabet arabe"
            subtitle="Les lettres, leurs 4 formes et leur nom"
            trailing={<Icon name="chevronRight" size={16} />}
          />
          <ItemRow
            to="/pratiquer/nombres"
            title="Nombres"
            subtitle="Compter, dire un prix, en dirhams et en ryal"
            trailing={<Icon name="chevronRight" size={16} />}
          />
        </ListGroup>
      </Section>
    </Page>
  );
}

/**
 * "Avant ta leçon de jeudi" (REVIEW_V2_PLAN.md §6.3): this week's mistakes, reviewed without
 * changing any date, and the questions for the teacher.
 */
function BeforeLesson() {
  const next = useNextLesson();
  const mistakes = useMistakeCount();
  const questions = useOpenQuestions();
  const known = next !== undefined && next.weekday !== null;
  const leeches = questions?.filter((q) => q.reason === 'leech').length ?? 0;
  const n = questions?.length ?? 0;

  return (
    <Section
      title={known ? `Avant ta leçon de ${WEEKDAY_NAMES[next.weekday!]}` : 'Avant ta prochaine leçon'}
      aside={known && next.daysLeft !== undefined ? <Badge>{daysLeftLabel(next.daysLeft)}</Badge> : undefined}
    >
      <ListGroup>
        <ItemRow
          to={mistakes ? '/revision?erreurs' : undefined}
          title={mistakes === 0 ? <span className={s.off}>Revoir mes erreurs</span> : 'Revoir mes erreurs'}
          subtitle={
            mistakes === undefined
              ? undefined
              : mistakes === 0
                ? 'Aucune erreur cette semaine.'
                : `${mistakes} carte${mistakes > 1 ? 's' : ''} oubliée${mistakes > 1 ? 's' : ''} ou hésitée${mistakes > 1 ? 's' : ''} cette semaine. Tes dates ne changent pas.`
          }
          trailing={mistakes ? <Icon name="chevronRight" size={16} /> : undefined}
        />
        <ItemRow
          to="/a-demander"
          title="À demander au prof"
          subtitle={
            questions === undefined
              ? undefined
              : n
                ? `${n} question${n > 1 ? 's' : ''}${
                    leeches
                      ? `, dont ${leeches} carte${leeches > 1 ? 's' : ''} qui résiste${leeches > 1 ? 'nt' : ''}`
                      : ''
                  }`
                : 'Rien de noté pour l’instant'
          }
          trailing={<Icon name="chevronRight" size={16} />}
        />
      </ListGroup>
    </Section>
  );
}

/** PRONUNCIATION_PLAN.md §2: always shown; disabled without a recording or a microphone. */
function PronunciationEntry() {
  const pool = usePronunciationPool();
  const n = pool?.items.length;
  const mic = isRecordingSupported();
  const subtitle = !mic
    ? 'Micro indisponible sur cet appareil.'
    : n === undefined
      ? undefined
      : n === 0
        ? 'Fais enregistrer des mots par ton prof pour commencer.'
        : n === 1
          ? '1 élément enregistré par ton prof'
          : `${n} mots et phrases enregistrés par ton prof`;
  return (
    <FeatureRow
      to="/pratiquer/prononciation"
      icon={mic ? 'wave' : 'micOff'}
      title="Écoute et répète"
      badge={<Badge tone="neutral">Expérimental</Badge>}
      subtitle={subtitle}
      disabled={!mic || n === 0}
    />
  );
}
