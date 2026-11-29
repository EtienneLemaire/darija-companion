import type { PronunciationItem } from '../../data';
import {
  attemptLabel,
  findingLine,
  findingMessage,
  shownFindings,
  SUCCESS,
  UNCOUNTED_TEXT,
} from '../../domain/pronunciation/messages';
import { MAX_ATTEMPTS, type Round, type SessionState } from '../../domain/pronunciation/session';
import { AttemptDots, Button, Icon, TakeStrips, type AttemptDot } from '../../ui';
import type { Analysed } from './format';
import { ItemHead } from './parts';
import s from './Pronunciation.module.css';
import { stripsView } from './strips';

/**
 * After a take (PRONUNCIATION_PLAN.md §3.3): the strips, at most 2 short messages (erreur first,
 * numbered like the markers), the teacher's version to replay, then retry / skip / next.
 */
export function Feedback({
  item,
  showArabic,
  round,
  mode,
  result,
  hasTake,
  asked,
  askPreview,
  onAsk,
  onPlayTeacher,
  onPlaySelf,
  onPlayBoth,
  onRetry,
  onNext,
  onSkip,
}: {
  item: PronunciationItem;
  showArabic: boolean;
  round: Round;
  mode: SessionState['mode'];
  result: Analysed | null;
  hasTake: boolean;
  asked: boolean;
  askPreview: string;
  onAsk: () => void;
  onPlayTeacher: () => void;
  onPlaySelf: () => void;
  onPlayBoth: () => void;
  onRetry: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const judged = result?.ok ? result : null;
  const shown = judged ? shownFindings(judged.findings) : [];
  const errors = shown.filter((f) => f.level === 'erreur');
  const hints = mode === 'compare' ? shown : shown.filter((f) => f.level === 'conseil');
  const passed = mode === 'game' && round.passed;
  const outOfTries = mode === 'game' && !round.passed && round.attempts >= MAX_ATTEMPTS;
  const view = judged ? stripsView(judged.strips, mode === 'game' ? shown : []) : null;

  const replay = (
    <div role="group" aria-label="Réécouter" className={s.replay}>
      <button type="button" className={s.replayBtn} onClick={onPlayTeacher}>
        <Icon name="play" size={16} />
        Le prof
      </button>
      <button type="button" className={s.replayBtn} onClick={onPlaySelf} disabled={!hasTake}>
        <Icon name="play" size={16} />
        Moi
      </button>
      <button type="button" className={s.replayBtn} onClick={onPlayBoth}>
        <Icon name="play" size={16} />
        Les deux
      </button>
    </div>
  );

  return (
    <>
      <ItemHead item={item} showArabic={showArabic} />

      {passed && (
        <div role="status" className={s.hero}>
          <span className={s.heroIcon} aria-hidden="true">
            <Icon name="check" size={22} strokeWidth={2.2} />
          </span>
          <span className={s.heroBody}>
            <span className={s.heroTitle}>{SUCCESS.title}</span>
            <span className={s.heroText}>{SUCCESS.text}</span>
          </span>
        </div>
      )}

      {view && (
        <TakeStrips
          title={view.title}
          aside={
            typeof view.aside === 'string' ? (
              view.aside
            ) : (
              <>
                prof <strong>{view.aside.teacher}</strong> · toi{' '}
                <strong className={view.aside.learner !== view.aside.teacher ? s.differs : undefined}>
                  {view.aside.learner}
                </strong>
              </>
            )
          }
          teacher={view.teacher}
          learner={view.learner}
          marks={view.marks}
          band={view.band}
          legend={view.legend}
        />
      )}

      {round.note && (
        <div role="status" className={s.note}>
          {UNCOUNTED_TEXT[round.note]}
        </div>
      )}

      {mode === 'game' &&
        errors.map((f, i) => {
          const m = findingMessage(f);
          return (
            <div key={i} role="status" className={s.finding}>
              <span className={s.findingNum} aria-hidden="true">
                {i + 1}
              </span>
              <span className={s.findingBody}>
                <span className={s.findingTitle}>{m.title}</span>
                <span>{m.text}</span>
              </span>
            </div>
          );
        })}

      {hints.map((f, i) => (
        <div key={i} className={s.hint}>
          <Icon name="timer" size={18} className={s.hintIcon} />
          <span>
            <strong>Conseil</strong> · {findingLine(f)}
          </span>
        </div>
      ))}

      {outOfTries && (
        <div className={s.keep}>
          <div className={s.keepHead}>
            <AttemptDots dots={Array<AttemptDot>(MAX_ATTEMPTS).fill('missed')} />
            <span>On le garde pour plus tard.</span>
          </div>
          <p className={s.keepText}>Je peux l'ajouter à tes questions : « {askPreview} »</p>
          <Button variant="secondary" block onClick={onAsk} disabled={asked}>
            {asked ? 'Ajouté à « À demander »' : 'À demander au prof'}
          </Button>
        </div>
      )}

      <div className={s.grow} />

      {outOfTries ? (
        <div className={s.footRow}>
          <button type="button" className={s.textBtn} onClick={onPlayBoth}>
            <Icon name="play" size={16} />
            Les deux
          </button>
          <Button size="lg" block onClick={onNext}>
            Suivant
          </Button>
        </div>
      ) : (
        <div className={s.foot}>
          {replay}
          {mode === 'game' && (
            <div className={s.attempts}>
              <AttemptDots dots={feedbackDots(round)} />
              <span>
                {passed
                  ? `Réussi au ${attemptLabel(round.attempts)}`
                  : `Prochain essai : ${round.attempts + 1} sur ${MAX_ATTEMPTS}`}
              </span>
            </div>
          )}
          {passed ? (
            <Button size="lg" block onClick={onNext}>
              Suivant
            </Button>
          ) : mode === 'compare' ? (
            <div className={s.footRow}>
              <Button variant="secondary" size="lg" className={s.flex1} onClick={onRetry}>
                Réessayer
              </Button>
              <Button size="lg" className={s.flex1} onClick={onNext}>
                Suivant
              </Button>
            </div>
          ) : (
            <div className={s.footRow}>
              <button type="button" className={s.textBtn} onClick={onSkip}>
                Passer
              </button>
              <Button size="lg" block onClick={onRetry}>
                Réessayer
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function feedbackDots(round: Round): AttemptDot[] {
  return Array.from({ length: MAX_ATTEMPTS }, (_, i) => {
    if (round.passed) return i < round.attempts - 1 ? 'used' : i === round.attempts - 1 ? 'passed' : 'empty';
    return i < round.attempts ? 'used' : i === round.attempts ? 'current' : 'empty';
  });
}
