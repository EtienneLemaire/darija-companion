import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { DIALECT_LABEL, starterRepo, type Dialect } from '../../data';
import type { ItemType } from '../../domain/types';
import { useNotebookEmpty } from '../../hooks/data';
import { useLeave } from '../../platform/navigation';
import { Button, Page, PageTitle, useToast } from '../../ui';
import { markWelcomeDone, welcomeDone } from './welcome';
import s from './Welcome.module.css';

const DIALECTS: readonly Dialect[] = ['ma', 'dz'];

/**
 * First opening: offers the Vocabulaire de départ, Moroccan or Algerian, or "plus tard" (it stays
 * in Réglages). Home redirects here while the notebook is empty and the screen wasn't answered.
 */
export function WelcomePage() {
  const empty = useNotebookEmpty();
  const leave = useLeave();
  const toast = useToast();
  const [counts, setCounts] = useState<Record<ItemType, number> | null>(null);
  const [busy, setBusy] = useState<Dialect | null>(null);
  // Decided once: adding the set empties nothing but fills the notebook, which must not redirect mid-way.
  const [offered] = useState(() => !welcomeDone());

  useEffect(() => {
    let live = true;
    void starterRepo.counts().then((c) => live && setCounts(c));
    return () => {
      live = false;
    };
  }, []);

  if (empty === undefined) return null;
  if (!offered || (!empty && busy === null)) return <Navigate to="/" replace />;

  const done = () => {
    markWelcomeDone();
    leave.up('/');
  };

  const add = async (dialect: Dialect) => {
    setBusy(dialect);
    try {
      const r = await starterRepo.add(dialect);
      toast(`${r.added} élément${r.added > 1 ? 's' : ''} ajouté${r.added > 1 ? 's' : ''} à ton carnet`);
      done();
    } catch (e) {
      toast(e instanceof Error ? `Ajout impossible : ${e.message}` : 'Ajout impossible');
      setBusy(null);
    }
  };

  return (
    <Page className={s.page}>
      <div className={s.head}>
        <PageTitle large>Ahlan&nbsp;!</PageTitle>
        <p className={s.lead}>Bienvenue dans ton carnet de darija.</p>
      </div>

      <div className={s.card}>
        <p className={s.text}>
          Pour commencer à parler, ajoute un vocabulaire de départ :{' '}
          {counts
            ? `${counts.word} mots, ${counts.verb} verbes et ${counts.sentence} phrases`
            : 'des mots, des verbes et des phrases'}{' '}
          de tous les jours, classés par thème. Ils entrent en révision petit à petit, après les mots de tes
          leçons.
        </p>
        <p className={s.question}>Quelle darija apprends-tu&nbsp;?</p>
        <div className={s.choices}>
          {DIALECTS.map((d) => (
            <Button key={d} size="lg" block disabled={busy !== null} onClick={() => void add(d)}>
              {busy === d ? 'Ajout…' : DIALECT_LABEL[d]}
            </Button>
          ))}
        </div>
        <p className={s.note}>
          Écrits par l’application, pas par un prof : fais-les vérifier en cours, et corrige-les si ton prof les
          dit autrement.
        </p>
      </div>

      <div className={s.later}>
        <Button variant="ghost" block disabled={busy !== null} onClick={done}>
          Importer plus tard
        </Button>
        <p className={s.note}>Disponible à tout moment dans Réglages › Vocabulaire de départ.</p>
      </div>
    </Page>
  );
}
