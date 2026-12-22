import { useState } from 'react';
import { categoriesRepo } from '../../data';
import { practisable } from '../../domain/conjugationPractice';
import { WEEKDAY_NAMES } from '../../domain/lessonDay';
import {
  useConjugationPool,
  useMistakeCount,
  useNextLesson,
  useOpenQuestions,
  usePronunciationPool,
  useSituationSummaries,
} from '../../hooks/data';
import { isRecordingSupported } from '../../platform/recorder';
import { Button, Icon, ItemRow, ListGroup, Page, PageTitle, Section, TextField, useToast } from '../../ui';
import { ReviewRow } from '../home/ReviewHero';
import s from './Practice.module.css';

const chevron = <Icon name="chevronRight" size={16} />;

/**
 * Practise hub (SIMPLIFICATION_PLAN.md §5.1): the day's review in one row, preparing the next lesson,
 * then the exercises and the references. Home and the sidebar keep the full review card.
 */
export function PracticePage() {
  return (
    <Page>
      <PageTitle>Pratiquer</PageTitle>
      <ListGroup>
        <ReviewRow />
      </ListGroup>
      <BeforeLesson />

      <Section title="S'entraîner">
        <ListGroup>
          <Situations />
          <ItemRow
            to="/pratiquer/constructeur"
            title="Constructeur de phrases"
            subtitle="« Je veux… », « Où est… ? » avec les mots que tu connais"
            trailing={chevron}
          />
          <ConjugationEntry />
          <PronunciationEntry />
          <ItemRow
            to="/pratiquer/ecriture"
            title="Écrire l’arabe"
            subtitle="Les lettres à la main, quelques-unes à la fois"
            trailing={chevron}
          />
        </ListGroup>
      </Section>

      <Section title="Référence">
        <ListGroup>
          <ItemRow
            to="/pratiquer/alphabet"
            title="Alphabet arabe"
            subtitle="Les lettres, leurs 4 formes et leur nom"
            trailing={chevron}
          />
          <ItemRow
            to="/pratiquer/nombres"
            title="Nombres"
            subtitle="Compter, dire un prix, en dirhams et en ryal"
            trailing={chevron}
          />
        </ListGroup>
      </Section>
    </Page>
  );
}

/**
 * Situations with items, then the empty ones folded in a quiet row, then "+ Nouvelle situation":
 * situations are created where they are used (SIMPLIFICATION_PLAN.md §6.1).
 */
function Situations() {
  const situations = useSituationSummaries();
  const toast = useToast();
  const [showEmpty, setShowEmpty] = useState(false);
  const [name, setName] = useState<string | null>(null);
  if (!situations) return null;
  const full = situations.filter((x) => x.count > 0);
  const empty = situations.filter((x) => x.count === 0);
  const shown = showEmpty ? [...full, ...empty] : full;

  const create = async () => {
    if (!name?.trim()) return setName(null);
    try {
      await categoriesRepo.create(name, { isSituation: true });
      toast('Situation ajoutée');
      setName(null);
      setShowEmpty(true);
    } catch {
      toast('Ce nom existe déjà');
    }
  };

  return (
    <>
      {shown.map(({ category, count }) => (
        <ItemRow
          key={category.id}
          to={`/pratiquer/situation/${category.id}`}
          title={category.name}
          subtitle={
            category.description && category.description !== category.name ? category.description : undefined
          }
          trailing={
            <span className={s.count}>
              {count ? `${count} élément${count > 1 ? 's' : ''}` : 'vide'}
              {chevron}
            </span>
          }
        />
      ))}
      {!showEmpty && empty.length > 0 && (
        <ItemRow
          onClick={() => setShowEmpty(true)}
          title={
            <span className={s.off}>
              + {empty.length} situation{empty.length > 1 ? 's' : ''} vide{empty.length > 1 ? 's' : ''}
            </span>
          }
        />
      )}
      {name === null ? (
        <ItemRow onClick={() => setName('')} title={<span className={s.off}>+ Nouvelle situation</span>} />
      ) : (
        <form
          className={s.newSituation}
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <TextField
            label="Nouvelle situation"
            placeholder="ex. Chez le médecin"
            compact
            autoFocus
            value={name}
            onChange={setName}
          />
          <div className={s.row}>
            <Button type="submit" size="sm" disabled={!name.trim()}>
              Ajouter
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setName(null)}>
              Annuler
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

/**
 * "Avant ta leçon de jeudi" (REVIEW_V2_PLAN.md §6.3): the way to Leçons' "Prochaine leçon" card,
 * where the questions live (SIMPLIFICATION_PLAN.md §2.1), and this week's mistakes.
 */
function BeforeLesson() {
  const next = useNextLesson();
  const mistakes = useMistakeCount();
  const questions = useOpenQuestions();
  const known = next !== undefined && next.weekday !== null;
  const leeches = questions?.filter((q) => q.reason === 'leech').length ?? 0;
  const n = questions?.length ?? 0;

  return (
    <Section title={known ? `Avant ta leçon de ${WEEKDAY_NAMES[next.weekday!]}` : 'Avant ta prochaine leçon'}>
      <ListGroup>
        <ItemRow
          to="/lecons"
          title={
            known ? `Préparer ma leçon de ${WEEKDAY_NAMES[next.weekday!]}` : 'Préparer ma prochaine leçon'
          }
          subtitle={
            questions === undefined
              ? undefined
              : n
                ? `${n} question${n > 1 ? 's' : ''} pour le prof${
                    leeches
                      ? `, dont ${leeches} carte${leeches > 1 ? 's' : ''} qui résiste${leeches > 1 ? 'nt' : ''}`
                      : ''
                  }`
                : 'Ce que tu veux demander au prof'
          }
          trailing={chevron}
        />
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
          trailing={mistakes ? chevron : undefined}
        />
      </ListGroup>
    </Section>
  );
}

/** Always shown; disabled while no verb has a form other than `howa`. */
function ConjugationEntry() {
  const pool = useConjugationPool();
  const n = pool && practisable(pool).length;
  const off = n === 0;
  return (
    <ItemRow
      to={off ? undefined : '/pratiquer/conjugaison'}
      title={off ? <span className={s.off}>Conjugaison</span> : 'Conjugaison'}
      subtitle={
        n === undefined
          ? undefined
          : off
            ? 'Ajoute des formes (ana, nta…) à un verbe pour commencer.'
            : `Retrouver la bonne forme, avec ${n > 1 ? `${n} verbes` : '1 verbe'} de ton carnet`
      }
      trailing={off ? undefined : chevron}
    />
  );
}

/**
 * PRONUNCIATION_PLAN.md §2: always shown; disabled without a recording or a microphone. "Expérimental"
 * is said on the pronunciation page itself.
 */
function PronunciationEntry() {
  const pool = usePronunciationPool();
  const n = pool?.items.length;
  const mic = isRecordingSupported();
  const subtitle = !mic
    ? 'Micro indisponible sur cet appareil.'
    : n === undefined
      ? undefined
      : n === 0
        ? 'Fais enregistrer des mots par ton prof ou un natif pour commencer.'
        : n === 1
          ? '1 élément enregistré'
          : `${n} mots et phrases enregistrés`;
  const disabled = !mic || n === 0;
  return (
    <ItemRow
      to={disabled ? undefined : '/pratiquer/prononciation'}
      title={disabled ? <span className={s.off}>Écoute et répète</span> : 'Écoute et répète'}
      subtitle={subtitle}
      trailing={disabled ? undefined : chevron}
    />
  );
}
