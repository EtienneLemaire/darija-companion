import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cardsRepo, itemsRepo, type RateResult, type ReviewEntry } from '../../data';
import { bestMatch, capSuggestion } from '../../domain/answerCheck';
import { lessonNumberLabel, todayIso } from '../../domain/dates';
import { hintFor } from '../../domain/hint';
import { pickExample } from '../../domain/example';
import { isLeechMoment } from '../../domain/leech';
import { DIRECTION_LABEL, genderOf, ITEM_TYPE_LABEL, type Item, type Rating } from '../../domain/types';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import { useCategory, useItemAudio, useSettings } from '../../hooks/data';
import {
  AnswerTiles,
  Button,
  Callout,
  EmptyState,
  GenderTag,
  Icon,
  IconButton,
  MissingChip,
  ProgressBar,
  RatingBar,
  ReviewCard,
  ReviewExample,
  TextField,
  useToast,
} from '../../ui';
import {
  applyRating,
  clearSession,
  dropFromQueue,
  readSession,
  sameRequest,
  skipCurrent,
  willReturn,
  writeSession,
  type SessionMode,
  type StoredSession,
} from './session';
import { useLeave } from '../../platform/navigation';
import { afterOverlaysClosed } from '../../platform/backButton';
import { ReviewSummary } from './ReviewSummary';
import { LeechPanel } from './LeechPanel';
import { ItemAudioButton } from '../audio/ItemAudioButton';
import { ItemSheet } from '../library/ItemSheet';
import s from './Review.module.css';

/**
 * Review session (designed "Révision"). Modes:
 * - /revision                  daily review: due cards, then new ones up to the daily limit
 * - /revision?nouvelles=5      5 more new cards, only when the learner asks
 * - /revision?situation=<id>   practice on a situation (cards that aren't due are not rescheduled)
 * - /revision?erreurs          "Revoir mes erreurs" before the lesson: nothing is rescheduled
 */
export function ReviewPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const leave = useLeave();
  const toast = useToast();
  const categoryId = params.get('situation') ?? undefined;
  const extraNew = Number(params.get('nouvelles')) || undefined;
  const mistakes = params.has('erreurs');
  const mode: SessionMode = mistakes ? 'mistakes' : categoryId ? 'practice' : extraNew ? 'extra' : 'daily';
  const category = useCategory(categoryId);

  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);
  /** "Cette carte résiste", shown after the rating was applied (page state only, REVIEW_V2_PLAN.md §4.2). */
  const [leech, setLeech] = useState<{ entry: ReviewEntry; lapses: number } | null>(null);

  // Resume today's unfinished session of the same kind, or plan a new one.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = readSession();
      if (stored && sameRequest(stored, mode, categoryId) && !stored.finishedAt) {
        if (!cancelled) {
          setSession(stored);
          setLoading(false);
        }
        return;
      }
      const plan = await cardsRepo.planSession({ categoryId, extraNew, mistakes: mode === 'mistakes' });
      if (cancelled) return;
      const fresh: StoredSession = {
        v: 1,
        day: todayIso(),
        mode,
        categoryId,
        startedAt: Date.now(),
        queue: plan.cardIds,
        index: 0,
        ratings: {},
        moreNewAvailable: plan.moreNewAvailable,
        finishedAt: plan.cardIds.length === 0 ? Date.now() : undefined,
      };
      if (plan.cardIds.length) writeSession(fresh);
      setSession(fresh);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, categoryId, extraNew]);

  // Back to the screen the session was opened from (the fallback when the app was opened here).
  const quit = () =>
    leave.back(
      mode === 'mistakes'
        ? '/pratiquer'
        : mode === 'practice' && categoryId
          ? `/pratiquer/situation/${categoryId}`
          : '/',
    );

  const onRated = useCallback(
    (cardId: string, rating: Rating, result?: RateResult, entry?: ReviewEntry) => {
      setSession((cur) => {
        if (!cur) return cur;
        const next = applyRating(cur, cardId, rating);
        writeSession(next);
        return next;
      });
      // A card that resists: only on a real (scheduled) rating, never in "Revoir mes erreurs".
      if (
        result &&
        entry &&
        result.scheduled &&
        mode !== 'mistakes' &&
        isLeechMoment(result.before, result.card)
      )
        setLeech({ entry, lapses: result.card.lapses });
    },
    [mode],
  );

  // "Ne plus réviser ce mot" (fiche drawer): the item is archived, the session moves on without a rating.
  const onStopReviewing = useCallback(
    async (itemId: string, darija: string) => {
      const ids = (await cardsRepo.of(itemId)).map((c) => c.id);
      setSession((cur) => {
        if (!cur) return cur;
        const next = skipCurrent(cur, ids);
        writeSession(next);
        return next;
      });
      toast(`Retiré de la révision : ${darija}`, {
        label: 'Annuler',
        onClick: () => void itemsRepo.unarchive(itemId).then(() => toast('Remis en révision')),
      });
    },
    [toast],
  );

  if (loading || !session) return <div className={s.screen} aria-busy="true" />;

  if (leech) {
    return (
      <div className={s.screen}>
        <TopBar onClose={quit} value={session.index - 1} max={session.queue.length} />
        <LeechPanel
          entry={leech.entry}
          lapses={leech.lapses}
          onContinue={() => setLeech(null)}
          onPause={async (until, message) => {
            await cardsRepo.pauseUntil(leech.entry.card.id, until);
            setSession((cur) => {
              if (!cur) return cur;
              const next = dropFromQueue(cur, leech.entry.card.id);
              writeSession(next);
              return next;
            });
            toast(message);
            setLeech(null);
          }}
        />
      </div>
    );
  }

  const done = session.index >= session.queue.length;
  if (done && session.queue.length === 0) {
    return (
      <div className={s.screen}>
        <TopBar onClose={quit} />
        <EmptyState
          title={
            mode === 'practice'
              ? 'Rien à tester pour cette situation'
              : mode === 'mistakes'
                ? 'Aucune erreur cette semaine'
                : 'Rien à réviser pour l’instant'
          }
          action={
            <div className={s.emptyActions}>
              {session.moreNewAvailable > 0 && (
                <Button
                  onClick={() =>
                    navigate(`/revision?nouvelles=${Math.min(5, session.moreNewAvailable)}`, {
                      replace: true,
                    })
                  }
                >
                  Ajouter {Math.min(5, session.moreNewAvailable)} nouvelles cartes
                </Button>
              )}
              <Button variant="secondary" onClick={quit}>
                Retour
              </Button>
            </div>
          }
        >
          {mode === 'practice'
            ? 'Ajoute le thème de la situation aux mots et phrases utiles, puis reviens.'
            : mode === 'mistakes'
              ? 'Les cartes oubliées ou hésitées pendant la semaine arrivent ici.'
              : session.moreNewAvailable > 0
                ? `Les cartes du jour sont faites. ${session.moreNewAvailable} nouvel${session.moreNewAvailable > 1 ? 's' : ''} élément${session.moreNewAvailable > 1 ? 's' : ''} attend${session.moreNewAvailable > 1 ? 'ent' : ''}, si tu veux.`
                : 'Ajoute des mots après ta leçon : ils arrivent ici automatiquement.'}
        </EmptyState>
      </div>
    );
  }

  if (done) {
    return (
      <ReviewSummary
        session={session}
        situationName={category?.name}
        onFinish={() => {
          clearSession();
          quit();
        }}
        onMore={(n) => {
          clearSession();
          navigate(`/revision?nouvelles=${n}`, { replace: true });
        }}
      />
    );
  }

  const cardId = session.queue[session.index];
  return (
    <div className={s.screen}>
      <TopBar onClose={quit} value={session.index} max={session.queue.length} />
      {mode === 'practice' && (
        <div className={s.modeLine}>
          Entraînement{category ? ` · ${category.name}` : ''} — les cartes pas encore dues ne changent pas de
          date.
        </div>
      )}
      {mode === 'mistakes' && (
        <div className={s.modeLine}>Revoir mes erreurs — tes dates de révision ne changent pas.</div>
      )}
      <CardView
        key={`${cardId}-${session.index}`}
        cardId={cardId}
        mode={mode}
        returns={willReturn(session, cardId)}
        onRated={onRated}
        onStopReviewing={onStopReviewing}
        onMissing={() => {
          toast('Carte introuvable, ignorée');
          onRated(cardId, 'good');
        }}
      />
    </div>
  );
}

function TopBar({ onClose, value, max }: { onClose: () => void; value?: number; max?: number }) {
  return (
    <div className={s.top}>
      <IconButton label="Quitter la révision" bare onClick={onClose}>
        <Icon name="close" size={22} />
      </IconButton>
      {max !== undefined && (
        <div className={s.progress}>
          <ProgressBar value={Math.min((value ?? 0) + 1, max)} max={max} />
        </div>
      )}
    </div>
  );
}

const PROMPT_LABEL = {
  fr_dj: 'Comment dire',
  dj_fr: 'Que veut dire',
  cloze: 'Complète la phrase',
} as const;

function CardView({
  cardId,
  mode,
  returns,
  onRated,
  onStopReviewing,
  onMissing,
}: {
  cardId: string;
  mode: SessionMode;
  /** "Oublié" brings the card back later in this session (it hasn't come back too often yet). */
  returns: boolean;
  onRated: (cardId: string, rating: Rating, result?: RateResult, entry?: ReviewEntry) => void;
  onStopReviewing: (itemId: string, darija: string) => Promise<void>;
  onMissing: () => void;
}) {
  const toast = useToast();
  const settings = useSettings();
  // Read once: the card must not change under the learner while it's on screen.
  const [entry, setEntry] = useState<ReviewEntry | null | undefined>(undefined);
  // "Dans une phrase": drawn once per entry, so it doesn't change while the card is on screen.
  const [example, setExample] = useState<Item | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [arabicShown, setArabicShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Typed answer and hint: CardView state only (REVIEW_V2_PLAN.md §2.1).
  const [typed, setTyped] = useState('');
  const [hinted, setHinted] = useState(false);
  const shownAt = useRef(Date.now());
  const hasAudio = !!useItemAudio(entry?.item.id);

  useEffect(() => {
    let cancelled = false;
    void cardsRepo.reviewEntry(cardId).then((e) => {
      if (cancelled) return;
      setEntry(e ?? null);
      setExample(e ? pickExample(e.examples) : undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  const onMissingRef = useRef(onMissing);
  onMissingRef.current = onMissing;
  useEffect(() => {
    if (entry === null) onMissingRef.current();
  }, [entry]);

  // The comparison is computed at the reveal, from what was typed (none after "Je ne sais pas").
  const check = useMemo(
    () => (entry && revealed && !gaveUp ? bestMatch(typed, entry.answers) : null),
    [entry, revealed, gaveUp, typed],
  );

  if (!entry) return <div className={s.cardArea} />;
  const { card, item, lesson, cloze, mudari } = entry;
  const showArabic = settings?.showArabicByDefault || arabicShown;
  const headLatin = verbHeadword(item.darijaLatin, mudari);
  const headArabic = verbHeadwordArabic(item.darijaArabic, mudari);
  // The answer is Darija on fr_dj and cloze cards: those can be typed and hinted.
  const darijaAnswer = card.direction !== 'dj_fr';

  const rate = async (rating: Rating) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await cardsRepo.rate(cardId, rating, {
        elapsedMs: Date.now() - shownAt.current,
        practice: mode === 'practice',
        noSchedule: mode === 'mistakes',
        hinted: hinted || undefined,
      });
      onRated(cardId, rating, result, entry);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur à l’enregistrement');
      setBusy(false);
    }
  };

  const stopReviewing = async () => {
    if (busy) return;
    setBusy(true);
    setSheetOpen(false);
    try {
      await itemsRepo.archive(item.id);
      // Once the sheet's history entry is gone, so the next card doesn't start under it.
      afterOverlaysClosed(() => void onStopReviewing(item.id, item.darijaLatin));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur à l’enregistrement');
      setBusy(false);
    }
  };

  const reveal = (giveUp: boolean) => {
    setGaveUp(giveUp);
    setRevealed(true);
  };

  const label = [
    DIRECTION_LABEL[card.direction],
    ITEM_TYPE_LABEL[item.type],
    lesson ? `Leçon ${lessonNumberLabel(lesson.number)}` : null,
    card.state === 'new' ? 'Nouveau' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  let prompt: ReactNode;
  let answer: ReactNode;
  let answerArabic: string | undefined;
  // The gender belongs to the Darija word: shown with it, so only after the reveal when it's the answer.
  const gender = <GenderTag gender={genderOf(item)} large />;
  if (card.direction === 'fr_dj') {
    prompt = item.french;
    answer = (
      <>
        {headLatin}
        {gender}
      </>
    );
    answerArabic = headArabic;
  } else if (card.direction === 'dj_fr') {
    prompt = (
      <>
        {headLatin}
        {gender}
        {headArabic && showArabic && (
          <div className={`ar ${s.promptAr}`} lang="ar">
            {headArabic}
          </div>
        )}
      </>
    );
    answer = item.french;
  } else {
    prompt = cloze ? (
      <>
        <span className={s.clozeText}>
          {cloze.before}
          <span className={s.blank} aria-label="mot manquant">
            ___
          </span>
          {cloze.after}
        </span>
        <span className={s.clozeFr}>{item.french}</span>
      </>
    ) : (
      item.french
    );
    answer = cloze ? (
      <>
        {cloze.before}
        <mark className={s.answerMark}>{cloze.answer}</mark>
        {cloze.after}
      </>
    ) : (
      item.darijaLatin
    );
    answerArabic = item.darijaArabic;
  }

  const note = [item.notes, lesson ? `Vu en Leçon ${lessonNumberLabel(lesson.number)}.` : null]
    .filter(Boolean)
    .join(' ');
  const hasHiddenArabic = !!item.darijaArabic && !showArabic && card.direction !== 'dj_fr';
  // AUDIO_PLAN.md §3.3: a Darija prompt may play with the prompt; a Darija answer only after the reveal.
  const autoPlay = !!settings?.autoPlayAudio;
  const promptAudio =
    hasAudio && card.direction === 'dj_fr' ? (
      <ItemAudioButton itemId={item.id} autoPlay={autoPlay} />
    ) : undefined;
  const answerAudio =
    hasAudio && card.direction !== 'dj_fr' && revealed ? (
      <ItemAudioButton itemId={item.id} autoPlay={autoPlay} />
    ) : undefined;

  // Hint (§3): first letter and length of the Darija answer — a verb's māḍī, a cloze card's word.
  const hint = darijaAnswer ? hintFor(cloze?.answer ?? item.darijaLatin) : undefined;
  const hintPill =
    hint && hinted ? (
      <div className={s.hintPill} role="note" aria-label={hint.ariaLabel}>
        <span className={s.hintLabel}>Indice</span>
        <span className={s.hintText} aria-hidden="true">
          {hint.text}
        </span>
        <span className={s.hintCaption} aria-hidden="true">
          {hint.caption}
        </span>
      </div>
    ) : undefined;
  // On dj_fr the hint is the Arabic script: same word, no cue to its meaning, so no cap.
  const arabicHint = !darijaAnswer && !!item.darijaArabic && !showArabic;

  const input = darijaAnswer ? (
    <TextField
      label="Ta réponse en darija"
      placeholder="Tape ce que tu dirais"
      hint="Facultatif. 3, 7, 9, ch / sh sont acceptés."
      latinDarija
      enterKeyHint="done"
      value={typed}
      onChange={setTyped}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          reveal(false);
        }
      }}
    />
  ) : undefined;

  const suggested = gaveUp ? undefined : capSuggestion(check?.suggestion, hinted);

  return (
    <>
      <div className={s.cardArea}>
        <div className={s.kind}>{label}</div>
        <ReviewCard
          promptLabel={PROMPT_LABEL[card.direction]}
          prompt={prompt}
          promptAudio={promptAudio}
          answerAudio={answerAudio}
          revealed={revealed}
          answer={answer}
          answerArabic={showArabic ? answerArabic : undefined}
          arabicControl={
            hasHiddenArabic ? (
              <Button variant="ghost" size="sm" onClick={() => setArabicShown(true)}>
                Afficher l'arabe
              </Button>
            ) : undefined
          }
          note={note || undefined}
          badge={
            item.darijaOrigin === 'dictionary' ? (
              <MissingChip>Dictionnaire · à vérifier</MissingChip>
            ) : undefined
          }
          input={input}
          hint={hintPill}
          example={
            example ? (
              <ReviewExample
                latin={example.darijaLatin}
                french={example.french}
                arabic={showArabic ? example.darijaArabic : undefined}
                audio={<ItemAudioButton itemId={example.id} />}
              />
            ) : undefined
          }
          comparison={
            check ? (
              <AnswerTiles
                verdict={check.verdict}
                line={check.line}
                ops={check.ops}
                explanation={check.explanation}
                note={check.variantNote}
                spoken={check.spoken}
              />
            ) : undefined
          }
        />
        {revealed && hinted && !gaveUp && (
          <Callout tone="note">
            Tu as utilisé un indice : la carte reviendra plus tôt. {'« Su »'} n’est pas proposé cette fois.
          </Callout>
        )}
        {/* Only after the reveal: the fiche shows both sides, so it would give the answer away. */}
        {revealed && (
          <Button variant="ghost" size="sm" className={s.hint} onClick={() => setSheetOpen(true)}>
            Voir la fiche
          </Button>
        )}
      </div>
      <div className={s.actions}>
        {!revealed ? (
          <div className={s.preReveal}>
            <div className={s.row}>
              {darijaAnswer && (
                <Button
                  variant="secondary"
                  size="lg"
                  className={s.half}
                  disabled={hinted}
                  onClick={() => setHinted(true)}
                >
                  Indice
                </Button>
              )}
              {arabicHint && (
                <Button variant="secondary" size="lg" className={s.half} onClick={() => setArabicShown(true)}>
                  Indice : afficher l'arabe
                </Button>
              )}
              <Button variant="secondary" size="lg" className={s.half} onClick={() => reveal(true)}>
                Je ne sais pas
              </Button>
            </div>
            <Button size="lg" block onClick={() => reveal(false)} autoFocus>
              Afficher la réponse
            </Button>
          </div>
        ) : gaveUp ? (
          <div className={s.gaveUp}>
            <div className={s.gaveUpText}>
              {returns
                ? 'Pas de souci : elle reviendra un peu plus loin dans la séance, puis bientôt.'
                : 'Pas de souci : elle reviendra à ta prochaine révision.'}
            </div>
            <Button size="lg" block disabled={busy} onClick={() => void rate('again')} autoFocus>
              Continuer
            </Button>
          </div>
        ) : (
          <RatingBar
            onRate={(r) => void rate(r)}
            suggested={suggested}
            suggestedLabel={hinted ? 'avec indice' : 'suggéré'}
            disabled={hinted ? ['good'] : undefined}
          />
        )}
      </div>
      <ItemSheet
        itemId={sheetOpen ? item.id : undefined}
        onClose={() => setSheetOpen(false)}
        onStopReviewing={() => void stopReviewing()}
      />
    </>
  );
}
