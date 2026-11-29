import { useOpenQuestions, useSituationSummaries } from '../../hooks/data';
import { Icon, ItemRow, ListGroup, Page, PageTitle, Section } from '../../ui';
import { ReviewHero } from '../home/ReviewHero';
import s from './Practice.module.css';

/** Practise hub: daily review, situations, sentence builder, questions for the next lesson, alphabet. */
export function PracticePage() {
  const situations = useSituationSummaries();
  const questions = useOpenQuestions();

  return (
    <Page>
      <PageTitle>Pratiquer</PageTitle>
      <ReviewHero />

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
            to="/a-demander"
            title="À demander au prof"
            subtitle={
              questions === undefined
                ? undefined
                : questions.length
                  ? `${questions.length} question${questions.length > 1 ? 's' : ''} pour la prochaine leçon`
                  : 'Rien de noté pour l’instant'
            }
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

      <Section title="Écriture">
        <ListGroup>
          <ItemRow
            to="/pratiquer/alphabet"
            title="Alphabet arabe"
            subtitle="Les lettres, leurs 4 formes et leur nom"
            trailing={<Icon name="chevronRight" size={16} />}
          />
        </ListGroup>
      </Section>
    </Page>
  );
}
