import { useState } from 'react';
import { isStepDone } from '../../domain/writing/progress';
import { stepGlyphs, WRITING_STEPS } from '../../domain/writing/steps';
import { useWritingProgress } from '../../platform/writingProgress';
import { cx, Icon, LinkButton, Page, PageHeader, PageTitle } from '../../ui';
import { dictationPath, letterPath, WRITING } from './paths';
import s from './Writing.module.css';

/**
 * Faire le point (Claude Design "Faire le point — sauter des étapes"): the learner ticks the groups they
 * can already write without a model; a short dictation checks them. Steps already learnt start ticked.
 */
export function PlacementPage() {
  const p = useWritingProgress();
  const [known, setKnown] = useState<Set<number>>(
    () => new Set(WRITING_STEPS.filter((st) => isStepDone(p, st)).map((st) => st.n)),
  );
  const toggle = (n: number) =>
    setKnown((k) => {
      const next = new Set(k);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  const checked = WRITING_STEPS.filter((st) => known.has(st.n)).map((st) => st.n);
  const first = WRITING_STEPS.find((st) => !known.has(st.n));
  const count = checked.length;
  const summary =
    count === 0
      ? 'Rien de coché : tu commenceras à l’étape 1, c’est très bien aussi.'
      : first
        ? `${count} groupe${count > 1 ? 's' : ''} à vérifier. Si la dictée confirme, tu reprendras à l’étape ${first.n}.`
        : 'Tout est coché : la dictée vérifiera chaque groupe, puis tu passeras aux mots.';

  return (
    <Page withHeader>
      <PageHeader backLabel="Écriture" backTo={WRITING} />
      <div className={s.stack}>
        <header className={s.header}>
          <PageTitle>Faire le point</PageTitle>
          <p className={s.intro}>
            Touche les groupes que tu sais déjà écrire sans modèle. Une courte dictée vérifiera.
          </p>
        </header>

        <div className={s.groups} role="group" aria-label="Groupes de lettres déjà connus">
          {WRITING_STEPS.map((st) => (
            <button
              key={st.n}
              type="button"
              className={s.group}
              aria-pressed={known.has(st.n)}
              onClick={() => toggle(st.n)}
            >
              <span className={s.box} aria-hidden="true">
                {known.has(st.n) && <Icon name="check" size={16} strokeWidth={2.5} />}
              </span>
              <span className={s.groupLabel}>Étape {st.n}</span>
              <span className={cx('ar', s.groupLetters)} lang="ar">
                {stepGlyphs(st)}
              </span>
            </button>
          ))}
        </div>

        <p role="status" className={s.intro}>
          {summary}
        </p>

        <div className={s.cta}>
          <LinkButton
            to={count ? dictationPath(checked) : letterPath(WRITING_STEPS[0].letters[0])}
            size="lg"
            block
          >
            {count ? 'Commencer la dictée' : 'Commencer à l’étape 1'}
          </LinkButton>
          <p className={s.small}>
            On te dicte deux lettres de chaque groupe coché. Ce que tu écris juste est validé ; le reste
            reprend à la bonne étape.
          </p>
        </div>
      </div>
    </Page>
  );
}
