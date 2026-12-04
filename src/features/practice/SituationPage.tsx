import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { categoriesRepo } from '../../data';
import { useAllQuestions, useCategory, useSituation } from '../../hooks/data';
import { afterOverlaysClosed } from '../../platform/backButton';
import { useLeave } from '../../platform/navigation';
import {
  ActionPill,
  BottomSheet,
  Button,
  EmptyState,
  ExampleCard,
  LinkButton,
  Page,
  PageHeader,
  PageTitle,
  Section,
  VerifiedBadge,
  WordChip,
  useToast,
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
  const [menu, setMenu] = useState(false);

  if (category === undefined) return null;
  if (!category) return <NotFound what="Cette situation" />;
  const open = (questions ?? []).filter((q) => q.categoryId === category.id && q.doneAt === undefined);

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Pratiquer"
        backTo="/pratiquer"
        action={<ActionPill onClick={() => setMenu(true)}>Gérer</ActionPill>}
      />
      <SituationMenu
        open={menu}
        onClose={() => setMenu(false)}
        category={category}
        count={view?.total ?? 0}
      />
      <header className={s.header}>
        <div className={s.eyebrow}>Situation</div>
        <PageTitle>{category.name}</PageTitle>
        <div className={s.meta}>
          {category.description ? `${category.description} · ` : ''}
          {view?.total ?? 0} élément{(view?.total ?? 0) > 1 ? 's' : ''} de ta bibliothèque
        </div>
      </header>

      {view && view.total === 0 && (
        <EmptyState title="Situation vide">
          Ajoute la situation « {category.name} » aux mots et phrases utiles : dans « Ajouter des détails » à
          l'ajout, ou « Modifier » sur une fiche.
        </EmptyState>
      )}

      {view && view.words.length > 0 && (
        <Section title="Mots" small>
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
        <Section title="À comprendre" small>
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

/**
 * Renommer / Supprimer, where the situation is used (SIMPLIFICATION_PLAN.md §6.1; was in Réglages).
 * Same confirmations as before. Deleting leaves once the sheet's history entry is gone.
 */
function SituationMenu({
  open,
  onClose,
  category,
  count,
}: {
  open: boolean;
  onClose: () => void;
  category: { id: string; name: string };
  count: number;
}) {
  const toast = useToast();
  const leave = useLeave();
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (open || !deleting) return;
    setDeleting(false);
    afterOverlaysClosed(() => {
      void categoriesRepo.delete(category.id).then(() => toast('Situation supprimée'));
      leave.up('/pratiquer');
    });
  }, [open, deleting, category.id, leave, toast]);

  return (
    <BottomSheet open={open} auto title={category.name} onClose={onClose}>
      <div className={s.menu}>
        <Button
          variant="secondary"
          block
          onClick={() => {
            const next = window.prompt('Nouveau nom', category.name);
            if (next && next.trim() && next.trim() !== category.name)
              void categoriesRepo
                .rename(category.id, next)
                .then(() => toast('Situation renommée'))
                .catch(() => toast('Ce nom existe déjà'));
            onClose();
          }}
        >
          Renommer
        </Button>
        <Button
          variant="danger"
          block
          onClick={() => {
            if (
              !window.confirm(
                `Supprimer « ${category.name} » ? Les éléments sont gardés, seul le thème disparaît.` +
                  (count ? ` (${count} élément${count > 1 ? 's' : ''})` : ''),
              )
            )
              return;
            setDeleting(true);
            onClose();
          }}
        >
          Supprimer
        </Button>
      </div>
    </BottomSheet>
  );
}
