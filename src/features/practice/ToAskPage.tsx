import { useAllQuestions, useCategories } from '../../hooks/data';
import { EmptyState, Page, PageHeader, PageTitle, Section } from '../../ui';
import { AskBox, AskList } from './AskBox';
import s from './Practice.module.css';

/** "À demander": what to ask at the next lesson, grouped by situation / theme. */
export function ToAskPage() {
  const all = useAllQuestions();
  const categories = useCategories();
  if (!all) return null;
  const open = all.filter((t) => t.doneAt === undefined);
  const done = all.filter((t) => t.doneAt !== undefined).slice(0, 20);
  const name = (id?: string) => categories?.find((c) => c.id === id)?.name ?? 'Général';
  const groups = [...new Set(open.map((t) => t.categoryId ?? ''))];

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      <PageTitle>À demander</PageTitle>
      <p className={s.soon}>Les questions ouvertes s'affichent aussi sur la page de ta dernière leçon.</p>
      <AskBox lead="Une question pour le prof ?" />
      {open.length === 0 && <EmptyState title="Rien à demander pour l'instant" />}
      {groups.map((g) => (
        <Section key={g || 'none'} title={name(g || undefined)} small>
          <AskList items={open.filter((t) => (t.categoryId ?? '') === g)} />
        </Section>
      ))}
      {done.length > 0 && (
        <Section title="Déjà demandé" small>
          <AskList items={done} showDone />
        </Section>
      )}
    </Page>
  );
}
