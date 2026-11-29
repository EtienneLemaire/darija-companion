import { Link, useParams } from 'react-router-dom';
import { useAllQuestions, useCategory, useSituation } from '../../hooks/data';
import {
  EmptyState,
  ExampleCard,
  LinkButton,
  Page,
  PageHeader,
  PageTitle,
  Section,
  VerifiedBadge,
  WordChip,
} from '../../ui';
import { NotFound } from '../../app/NotFound';
import { AskBox, AskList } from './AskBox';
import s from './Practice.module.css';

/**
 * "Préparer une situation" (designed): a curated view over the learner's own library —
 * vocabulary, verbs, useful sentences, questions you might hear with a suggested answer,
 * then a test on these items and a note for what's missing (spec Journey C).
 */
export function SituationPage() {
  const { categoryId } = useParams();
  const category = useCategory(categoryId);
  const view = useSituation(categoryId);
  const questions = useAllQuestions();

  if (category === undefined) return null;
  if (!category) return <NotFound what="Cette situation" />;
  const open = (questions ?? []).filter((q) => q.categoryId === category.id && q.doneAt === undefined);

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      <header className={s.header}>
        <div className={s.eyebrow}>Situation</div>
        <PageTitle>{category.description ?? category.name}</PageTitle>
        <div className={s.meta}>
          Tiré de ta bibliothèque · {view?.total ?? 0} élément{(view?.total ?? 0) > 1 ? 's' : ''}
        </div>
      </header>

      {view && view.total === 0 && (
        <EmptyState title="Rien pour cette situation, pour l'instant">
          Ajoute la situation « {category.name} » aux mots et phrases utiles : dans « Ajouter des détails » à
          l'ajout, ou « Modifier » sur une fiche.
        </EmptyState>
      )}

      {view && view.words.length > 0 && (
        <Section title="Vocabulaire" small>
          <div className={s.chips}>
            {view.words.map((w) => (
              <WordChip key={w.id} to={`/element/${w.id}`} darija={w.darijaLatin} french={w.french} />
            ))}
          </div>
        </Section>
      )}

      {view && view.verbs.length > 0 && (
        <Section title="Verbes" small>
          <div className={s.chips}>
            {view.verbs.map((w) => (
              <WordChip key={w.id} to={`/element/${w.id}`} darija={w.darijaLatin} french={w.french} />
            ))}
          </div>
        </Section>
      )}

      {view && view.sentences.length > 0 && (
        <Section title="Phrases utiles" small>
          {view.sentences.map((x) => (
            <ExampleCard
              key={x.id}
              to={`/element/${x.id}`}
              darija={x.darijaLatin}
              arabic={x.darijaArabic}
              french={x.french}
              verified={x.type === 'sentence' && x.verified}
            />
          ))}
        </Section>
      )}

      {view && view.questions.length > 0 && (
        <Section title="Tu pourrais entendre" small>
          {view.questions.map(({ question, answer }) => (
            <div key={question.id} className={s.qa}>
              <ExampleCard
                to={`/element/${question.id}`}
                darija={question.darijaLatin}
                arabic={question.darijaArabic}
                french={question.french}
                verified={question.type === 'sentence' && question.verified}
              />
              {answer && (
                <Link className={s.answer} to={`/element/${answer.id}`}>
                  <span className={s.answerLabel}>Réponse possible</span>
                  {answer.type === 'sentence' && answer.verified && <VerifiedBadge />}
                  <b>{answer.darijaLatin}</b>
                  <span className={s.answerFr}>{answer.french}</span>
                </Link>
              )}
            </div>
          ))}
        </Section>
      )}

      {view && view.total > 0 && (
        <LinkButton to={`/revision?situation=${category.id}`} size="lg" block>
          Me tester sur cette situation
        </LinkButton>
      )}

      <AskBox categoryId={category.id} />
      {open.length > 0 && (
        <Section title="Déjà noté" small>
          <AskList items={open} />
        </Section>
      )}
    </Page>
  );
}
