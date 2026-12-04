import type { PronunciationItem } from '../../data';
import type { Finding } from '../../domain/audio/analysis';
import { attemptLabel, capitalise, findingShort } from '../../domain/pronunciation/messages';
import { MAX_ATTEMPTS, type RoundResult, type SessionState } from '../../domain/pronunciation/session';
import { AttemptDots, Button, Icon, IconButton, type AttemptDot } from '../../ui';
import { cx } from '../../ui/cx';
import { headword } from './format';
import s from './Pronunciation.module.css';

/** End of the series (PRONUNCIATION_PLAN.md §3.4, designed "Bilan"). */
export function Summary({
  results,
  items,
  mode,
  lastFinding,
  asked,
  onAsk,
  onQuit,
  onAgain,
}: {
  results: RoundResult[];
  items: Map<string, PronunciationItem>;
  mode: SessionState['mode'];
  lastFinding: Map<string, Finding | null>;
  asked: Set<string>;
  onAsk: (itemId: string) => void;
  onQuit: () => void;
  onAgain: () => void;
}) {
  const passed = results.filter((r) => r.passed).length;
  const firstTry = results.filter((r) => r.passed && r.attempts === 1).length;
  const missed = results.length - passed;

  const title =
    results.length === 0
      ? 'Rien à écouter'
      : mode === 'game'
        ? `${passed} / ${results.length}`
        : `${results.length} élément${results.length > 1 ? 's' : ''} écouté${results.length > 1 ? 's' : ''}`;
  const lead =
    results.length === 0
      ? "Aucun enregistrement n'a pu être utilisé. Fais réenregistrer ces mots par ton prof, au calme."
      : mode === 'game'
        ? [
            `${passed} sur ${results.length} comme le prof.`,
            firstTry ? `${firstTry} du premier coup.` : null,
            missed ? `${missed} à garder pour la prochaine leçon.` : null,
          ]
            .filter(Boolean)
            .join(' ')
        : 'Écoute encore la différence, et note ce que tu veux demander au prof.';

  return (
    <div className={s.screen}>
      <div className={s.top}>
        <IconButton label="Fermer" bare onClick={onQuit} className={s.edgeLeft}>
          <Icon name="close" size={22} />
        </IconButton>
      </div>

      <div className={s.intro}>
        <span className={s.label}>Série terminée</span>
        <h1 className={s.h1}>{title}</h1>
        <p className={s.lead}>{lead}</p>
      </div>

      {results.length > 0 && (
        <ul className={s.results}>
          {results.map((r, i) => {
            const it = items.get(r.itemId);
            if (!it) return null;
            const finding = lastFinding.get(r.itemId);
            const showAsk = mode === 'compare' || !r.passed;
            const note = finding
              ? capitalise(findingShort(finding))
              : r.attempts === 0
                ? 'Passé sans essai'
                : 'Pas encore réussi';
            return (
              <li key={`${r.itemId}-${i}`} className={s.resultRow}>
                <div className={s.resultMain}>
                  <span className={s.resultText}>
                    <span className={s.resultDj}>{headword(it)}</span>
                    <span className={s.resultFr}>{it.french}</span>
                  </span>
                  {mode === 'game' && (
                    <span className={s.resultScore}>
                      <AttemptDots small dots={summaryDots(r)} />
                      <span className={cx(s.resultLabel, !r.passed && s.resultLabelMissed)}>
                        {r.passed ? attemptLabel(r.attempts) : r.skipped ? 'Passé' : 'Pas encore'}
                      </span>
                    </span>
                  )}
                </div>
                {showAsk && (
                  <div className={s.resultNote}>
                    <span>
                      {mode === 'game' ? note : finding ? capitalise(findingShort(finding)) : it.darijaLatin}
                    </span>
                    <button
                      type="button"
                      className={s.askBtn}
                      onClick={() => onAsk(r.itemId)}
                      disabled={asked.has(r.itemId)}
                    >
                      {asked.has(r.itemId) ? 'Ajouté' : 'Demander au prof'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className={s.grow} />

      <div className={s.footRow}>
        <Button variant="secondary" size="lg" className={s.flex1} onClick={onQuit}>
          Terminer
        </Button>
        <Button size="lg" className={s.flex14} onClick={onAgain}>
          Encore une série
        </Button>
      </div>
    </div>
  );
}

function summaryDots(r: RoundResult): AttemptDot[] {
  return Array.from({ length: MAX_ATTEMPTS }, (_, i) => {
    if (r.passed) return i < r.attempts - 1 ? 'used' : i === r.attempts - 1 ? 'passed' : 'empty';
    return i < r.attempts ? 'missed' : 'empty';
  });
}
