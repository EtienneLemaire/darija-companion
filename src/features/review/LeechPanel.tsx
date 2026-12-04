import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { itemsRepo, toAskRepo, type ReviewEntry } from '../../data';
import { leechQuestion } from '../../domain/askText';
import { lessonNumberLabel } from '../../domain/dates';
import { WEEKDAY_NAMES } from '../../domain/lessonDay';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import { useNextLesson, useOpenQuestionItemIds } from '../../hooks/data';
import { BottomSheet, Button, Icon, TextArea, useToast } from '../../ui';
import s from './Review.module.css';

const DAY = 86_400_000;
const PAUSE_DAYS_WITHOUT_LESSON = 7;

const PROMPT_LABEL = { fr_dj: 'Comment dire', dj_fr: 'Que veut dire', cloze: 'Complète la phrase' } as const;

/**
 * "Cette carte résiste" (REVIEW_V2_PLAN.md §4): shown after the rating that made a card's lapses
 * reach a multiple of 4. Repeating won't help: ask the teacher, add a trick, edit the fiche, or
 * pause the card until the next lesson.
 */
export function LeechPanel({
  entry,
  lapses,
  onContinue,
  onPause,
}: {
  entry: ReviewEntry;
  lapses: number;
  onContinue: () => void;
  onPause: (until: number, message: string) => Promise<void>;
}) {
  const { item, card, mudari, firstLesson } = entry;
  const navigate = useNavigate();
  const toast = useToast();
  const asked = useOpenQuestionItemIds();
  const nextLesson = useNextLesson();
  const [moreOpen, setMoreOpen] = useState(false);
  const [trickOpen, setTrickOpen] = useState(false);
  const [trick, setTrick] = useState(item.notes ?? '');
  const [busy, setBusy] = useState(false);

  const darija = verbHeadword(item.darijaLatin, mudari);
  const arabic = verbHeadwordArabic(item.darijaArabic, mudari);
  const alreadyAsked = !!asked?.has(item.id);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur');
      setBusy(false);
    }
  };

  const ask = () =>
    run(async () => {
      await toAskRepo.add(leechQuestion(darija, arabic, item.french), undefined, {
        itemId: item.id,
        reason: 'leech',
      });
      toast('Ajouté à « À demander »');
      onContinue();
    });

  const saveTrick = () =>
    run(async () => {
      await itemsRepo.update(item.id, { notes: trick });
      setTrickOpen(false);
      toast('Astuce enregistrée');
      onContinue();
    });

  const pause = () =>
    run(async () => {
      if (nextLesson?.date && nextLesson.weekday !== null) {
        // Back the day after the lesson: the teacher's answer comes first.
        await onPause(
          nextLesson.date.getTime() + DAY,
          `En pause jusqu’à ${WEEKDAY_NAMES[nextLesson.weekday]}`,
        );
      } else {
        const d = new Date();
        const until = new Date(d.getFullYear(), d.getMonth(), d.getDate() + PAUSE_DAYS_WITHOUT_LESSON);
        await onPause(until.getTime(), `En pause pour ${PAUSE_DAYS_WITHOUT_LESSON} jours`);
      }
    });

  const prompt = card.direction === 'dj_fr' ? darija : item.french;
  const since = firstLesson ? ` depuis la Leçon ${lessonNumberLabel(firstLesson.number)}` : '';

  return (
    <div className={s.leech}>
      <div className={s.leechCard}>
        <div className={s.leechPrompt}>
          <div className={s.leechLabel}>{PROMPT_LABEL[card.direction]}</div>
          <div className={s.leechPromptText}>{prompt}</div>
        </div>
        <div className={s.leechAnswer}>
          <div className={s.leechDarija}>{card.direction === 'dj_fr' ? item.french : darija}</div>
          {arabic && card.direction !== 'dj_fr' && (
            <div className={`ar ${s.leechAr}`} lang="ar">
              {arabic}
            </div>
          )}
        </div>
      </div>

      <section className={s.leechPanel} aria-labelledby="leech-title">
        <h1 id="leech-title" className={s.leechTitle}>
          Cette carte résiste
        </h1>
        <p className={s.leechText}>
          {lapses} oublis{since}. La répéter encore ne suffira sans doute pas : change d’approche.
        </p>
        <Button variant="dark" size="lg" block disabled={busy || alreadyAsked} onClick={() => void ask()}>
          {alreadyAsked ? 'Déjà dans « À demander »' : 'Demander au prof'}
        </Button>
        <div className={s.leechOptions}>
          <LeechOption
            title="Ajouter une astuce"
            subtitle="Une image, un mot français qui y ressemble"
            onClick={() => setTrickOpen(true)}
          />
          {/* Three choices in view (SIMPLIFICATION_PLAN.md §6.2); the rarer two fold away. */}
          {moreOpen ? (
            <>
              <LeechOption
                title="Modifier la fiche"
                subtitle="Ajouter une phrase d’exemple"
                onClick={() => navigate(`/element/${item.id}/modifier`)}
              />
              <LeechOption
                title="Mettre en pause"
                subtitle={
                  nextLesson?.weekday != null
                    ? 'Elle ne reviendra pas avant ta prochaine leçon'
                    : `Elle ne reviendra pas avant ${PAUSE_DAYS_WITHOUT_LESSON} jours`
                }
                onClick={() => void pause()}
              />
            </>
          ) : (
            <button
              type="button"
              className={s.leechMore}
              aria-expanded={false}
              onClick={() => setMoreOpen(true)}
            >
              Autres options
            </button>
          )}
        </div>
      </section>

      <div className={s.leechFoot}>
        <Button variant="secondary" size="lg" block onClick={onContinue} autoFocus>
          Continuer
        </Button>
      </div>

      <BottomSheet
        open={trickOpen}
        title="Ajouter une astuce"
        onClose={() => setTrickOpen(false)}
        auto
        footer={
          <Button size="lg" block disabled={busy || !trick.trim()} onClick={() => void saveTrick()}>
            Enregistrer
          </Button>
        }
      >
        <TextArea
          label="Ton astuce"
          hint="Elle s’affichera avec la réponse la prochaine fois."
          value={trick}
          onChange={setTrick}
          rows={4}
          autoFocus
        />
      </BottomSheet>
    </div>
  );
}

function LeechOption({ title, subtitle, onClick }: { title: string; subtitle: string; onClick: () => void }) {
  return (
    <button type="button" className={s.leechOption} onClick={onClick}>
      <span className={s.leechOptionMain}>
        <span className={s.leechOptionTitle}>{title}</span>
        <span className={s.leechOptionSub}>{subtitle}</span>
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  );
}
