import type { PronunciationItem } from '../../data';
import { PASS_MARK } from '../../domain/audio/analysis';
import {
  attemptLabel,
  PLACE_TEXT,
  TEMPO_TEXT,
  UNCOUNTED_TEXT,
  VERDICT_TEXT,
} from '../../domain/pronunciation/messages';
import { MAX_ATTEMPTS, type Round, type SessionState } from '../../domain/pronunciation/session';
import { AttemptDots, Button, ClosenessMeter, Icon, type AttemptDot } from '../../ui';
import type { Analysed } from './format';
import { ItemHead } from './parts';
import s from './Pronunciation.module.css';

/**
 * After a take (PRONUNCIATION_PLAN.md §12): how close it sounds, one short message (with the passage
 * that differs most, when there is one), the two versions to replay, then retry / skip / next.
 */
export function Feedback({
  item,
  showArabic,
  round,
  mode,
  result,
  previous,
  hasTake,
  asked,
  askPreview,
  onAsk,
  onPlayTeacher,
  onPlaySelf,
  onPlayBoth,
  onPlaySpot,
  onRetry,
  onNext,
  onSkip,
}: {
  item: PronunciationItem;
  showArabic: boolean;
  round: Round;
  mode: SessionState['mode'];
  result: Analysed | null;
  /** Closeness of the previous take on this item. */
  previous?: number;
  hasTake: boolean;
  asked: boolean;
  askPreview: string;
  onAsk: () => void;
  onPlayTeacher: () => void;
  onPlaySelf: () => void;
  onPlayBoth: () => void;
  /** The passage that differs most: the teacher's, then the learner's. */
  onPlaySpot: () => void;
  onRetry: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const judged = mode === 'game' && result?.ok ? result : null;
  const passed = mode === 'game' && round.passed;
  const outOfTries = mode === 'game' && !round.passed && round.attempts >= MAX_ATTEMPTS;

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
            <span className={s.heroTitle}>{VERDICT_TEXT.same.title}</span>
            <span className={s.heroText}>{VERDICT_TEXT.same.text}</span>
          </span>
        </div>
      )}

      {judged && <ClosenessMeter value={judged.closeness} mark={PASS_MARK} previous={previous} />}

      {round.note && (
        <div role="status" className={s.note}>
          {UNCOUNTED_TEXT[round.note]}
        </div>
      )}

      {judged && !passed && (
        <div role="status" className={s.finding}>
          <span className={s.findingTitle}>{VERDICT_TEXT[judged.verdict].title}</span>
          <span>{judged.spot ? PLACE_TEXT[judged.spot.place] : VERDICT_TEXT[judged.verdict].text}</span>
          {judged.spot && (
            <button type="button" className={s.spotBtn} onClick={onPlaySpot}>
              <Icon name="play" size={16} />
              Écouter ce passage : prof, puis moi
            </button>
          )}
        </div>
      )}

      {judged?.tempo && (
        <div className={s.hint}>
          <Icon name="timer" size={18} className={s.hintIcon} />
          <span>
            <strong>Conseil</strong> · {TEMPO_TEXT[judged.tempo]}
          </span>
        </div>
      )}

      {outOfTries && (
        <div className={s.keep}>
          <div className={s.keepHead}>
            <AttemptDots dots={Array<AttemptDot>(MAX_ATTEMPTS).fill('missed')} />
            <span>On le garde pour plus tard.</span>
          </div>
          <p className={s.keepText}>Je peux l'ajouter à tes questions : « {askPreview} »</p>
          <Button variant="secondary" block onClick={onAsk} disabled={asked}>
            {asked ? 'Ajouté à « À demander »' : 'Demander au prof'}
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
