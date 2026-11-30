import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cardsRepo, type ReviewEntry } from '../../data';
import { lessonNumberLabel, todayIso } from '../../domain/dates';
import { DIRECTION_LABEL, genderOf, ITEM_TYPE_LABEL, type Rating } from '../../domain/types';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import { useCategory, useItemAudio, useSettings } from '../../hooks/data';
import {
  Button,
  EmptyState,
  GenderTag,
  Icon,
  IconButton,
  MissingChip,
  ProgressBar,
  RatingBar,
  ReviewCard,
  useToast,
} from '../../ui';
import {
  applyRating,
  clearSession,
  readSession,
  sameRequest,
  writeSession,
  type SessionMode,
  type StoredSession,
} from './session';
import { ReviewSummary } from './ReviewSummary';
import { ItemAudioButton } from '../audio/ItemAudioButton';
import { ItemSheet } from '../library/ItemSheet';
import s from './Review.module.css';

/**
 * Review session (designed "Révision"). Modes:
 * - /revision                  daily review: due cards, then new ones up to the daily limit
 * - /revision?nouvelles=5      5 more new cards, only when the learner asks
 * - /revision?situation=<id>   practice on a situation (cards that aren't due are not rescheduled)
 */
export function ReviewPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const categoryId = params.get('situation') ?? undefined;
  const extraNew = Number(params.get('nouvelles')) || undefined;
  const mode: SessionMode = categoryId ? 'practice' : extraNew ? 'extra' : 'daily';
  const category = useCategory(categoryId);

  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);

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
      const plan = await cardsRepo.planSession({ categoryId, extraNew });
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

  const quit = () =>
    navigate(mode === 'practice' && categoryId ? `/pratiquer/situation/${categoryId}` : '/', {
      replace: true,
    });

  const onRated = useCallback((cardId: string, rating: Rating) => {
    setSession((cur) => {
      if (!cur) return cur;
      const next = applyRating(cur, cardId, rating);
      writeSession(next);
      return next;
    });
  }, []);

  if (loading || !session) return <div className={s.screen} aria-busy="true" />;

  const done = session.index >= session.queue.length;
  if (done && session.queue.length === 0) {
    return (
      <div className={s.screen}>
        <TopBar onClose={quit} />
        <EmptyState
          title={mode === 'practice' ? 'Rien à tester pour cette situation' : 'Rien à réviser pour l’instant'}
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
      <CardView
        key={`${cardId}-${session.index}`}
        cardId={cardId}
        practice={mode === 'practice'}
        onRated={onRated}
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

const PROMPT_LABEL = { fr_dj: 'Comment dire', dj_fr: 'Que veut dire', cloze: 'Complète la phrase' } as const;

function CardView({
  cardId,
  practice,
  onRated,
  onMissing,
}: {
  cardId: string;
  practice: boolean;
  onRated: (cardId: string, rating: Rating) => void;
  onMissing: () => void;
}) {
  const toast = useToast();
  const settings = useSettings();
  // Read once: the card must not change under the learner while it's on screen.
  const [entry, setEntry] = useState<ReviewEntry | null | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [arabicShown, setArabicShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const shownAt = useRef(Date.now());
  const hasAudio = !!useItemAudio(entry?.item.id);

  useEffect(() => {
    let cancelled = false;
    void cardsRepo.reviewEntry(cardId).then((e) => {
      if (!cancelled) setEntry(e ?? null);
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

  if (!entry) return <div className={s.cardArea} />;
  const { card, item, lesson, cloze, mudari } = entry;
  const showArabic = settings?.showArabicByDefault || arabicShown;
  const headLatin = verbHeadword(item.darijaLatin, mudari);
  const headArabic = verbHeadwordArabic(item.darijaArabic, mudari);

  const rate = async (rating: Rating) => {
    if (busy) return;
    setBusy(true);
    try {
      await cardsRepo.rate(cardId, rating, { elapsedMs: Date.now() - shownAt.current, practice });
      onRated(cardId, rating);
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
        />
        {/* Only after the reveal: the fiche shows both sides, so it would give the answer away. */}
        {revealed && (
          <Button variant="ghost" size="sm" className={s.hint} onClick={() => setSheetOpen(true)}>
            Voir la fiche
          </Button>
        )}
        {!revealed && card.direction === 'dj_fr' && item.darijaArabic && !showArabic && (
          <Button variant="ghost" size="sm" className={s.hint} onClick={() => setArabicShown(true)}>
            Indice : afficher l'arabe
          </Button>
        )}
      </div>
      <div className={s.actions}>
        {!revealed ? (
          <div className={s.row}>
            <Button variant="secondary" size="lg" onClick={() => reveal(true)}>
              Je ne sais pas
            </Button>
            <Button size="lg" className={s.grow} onClick={() => reveal(false)} autoFocus>
              Afficher la réponse
            </Button>
          </div>
        ) : gaveUp ? (
          <div className={s.gaveUp}>
            <div className={s.gaveUpText}>Pas de souci : elle reviendra en fin de séance, puis bientôt.</div>
            <Button size="lg" block disabled={busy} onClick={() => void rate('again')} autoFocus>
              Continuer
            </Button>
          </div>
        ) : (
          <RatingBar onRate={(r) => void rate(r)} />
        )}
      </div>
      <ItemSheet itemId={sheetOpen ? item.id : undefined} onClose={() => setSheetOpen(false)} />
    </>
  );
}
