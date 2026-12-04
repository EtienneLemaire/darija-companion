import { useState } from 'react';
import { useAllQuestions, useCategories } from '../../hooks/data';
import { previousPath } from '../../platform/navigation';
import { EmptyState, Page, PageHeader, PageTitle, Section } from '../../ui';
import { AskBox, AskList } from './AskBox';
import s from './Practice.module.css';

/** "À demander": what to ask at the next lesson, grouped by situation / theme. */
export function ToAskPage() {
  // Back returns to the caller (Leçons, a lesson…); opened directly, it goes up to Leçons.
  const [backLabel] = useState(() => callerLabel(previousPath()));
  const all = useAllQuestions();
  const categories = useCategories();
  if (!all) return null;
  const open = all.filter((t) => t.doneAt === undefined);
  const done = all.filter((t) => t.doneAt !== undefined).slice(0, 20);
  const name = (id?: string) => categories?.find((c) => c.id === id)?.name ?? 'Général';
  const groups = [...new Set(open.map((t) => t.categoryId ?? ''))];

  return (
    <Page withHeader>
      <PageHeader backLabel={backLabel} fallback="/lecons" />
      <PageTitle>À demander</PageTitle>
      <p className={s.soon}>Les premières s'affichent aussi dans « Prochaine leçon », en haut de Leçons.</p>
      <AskBox lead="Une question pour le prof ?" />
      {open.length === 0 && <EmptyState title="Aucune question" />}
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

function callerLabel(prev: string | undefined): string {
  const path = prev?.split(/[?#]/)[0];
  if (!path) return 'Leçons';
  if (path === '/') return 'Accueil';
  if (/^\/lecons\/[^/]+$/.test(path) && path !== '/lecons/nouvelle') return 'Leçon';
  if (path.startsWith('/pratiquer/situation/')) return 'Situation';
  if (path.startsWith('/pratiquer')) return 'Pratiquer';
  if (path.startsWith('/dictionnaire')) return 'Dictionnaire';
  if (path.startsWith('/bibliotheque') || path.startsWith('/element/')) return 'Retour';
  return path === '/lecons' ? 'Leçons' : 'Retour';
}
