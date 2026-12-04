import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { cardsRepo, toAskRepo } from '../../data';
import { reworkQuestion } from '../../domain/askText';
import { WEEKDAY_NAMES, WEEKDAY_SHORT } from '../../domain/lessonDay';
import { estimateMinutes } from '../../domain/queue';
import { genderOf, ITEM_TYPE_TAG } from '../../domain/types';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import { useForecast, useOpenQuestionItemIds, useRecentDays } from '../../hooks/data';
import {
  Button,
  DayDots,
  Icon,
  ItemRow,
  ListGroup,
  PageTitle,
  Section,
  StatTile,
  useToast,
  type DayDot,
} from '../../ui';
import { ItemSheet } from '../library/ItemSheet';
import { summarize, type StoredSession } from './session';
import s from './Review.module.css';

/**
 * "Fin de séance" (designed): counts, tomorrow's load, the last 7 days (no streak), items to
 * revisit with an "À demander" button each, finish, opt-in new cards.
 */
export function ReviewSummary({
  session,
  situationName,
  onFinish,
  onMore,
}: {
  session: StoredSession;
  situationName?: string;
  onFinish: () => void;
  onMore: (n: number) => void;
}) {
  const sum = summarize(session);
  const toast = useToast();
  const [openItemId, setOpenItemId] = useState<string>();
  const asked = useOpenQuestionItemIds();
  const minutes = Math.max(1, Math.round(((session.finishedAt ?? Date.now()) - session.startedAt) / 60_000));
  const rework = useLiveQuery(async () => {
    const entries = await Promise.all(sum.toRework.map((id) => cardsRepo.reviewEntry(id)));
    // One row per item, even if both directions were hard.
    const seen = new Set<string>();
    return entries
      .filter((e) => e && !seen.has(e.item.id) && seen.add(e.item.id))
      .map((e) => ({
        ...e!.item,
        head: verbHeadword(e!.item.darijaLatin, e!.mudari),
        headArabic: verbHeadwordArabic(e!.item.darijaArabic, e!.mudari),
      }));
  }, [sum.toRework.join(',')]);
  const mistakes = session.mode === 'mistakes';
  const more = session.mode === 'practice' || mistakes ? 0 : Math.min(5, session.moreNewAvailable);

  const ask = (item: NonNullable<typeof rework>[number]) =>
    void toAskRepo
      .add(reworkQuestion(item.head, item.headArabic, item.french), undefined, {
        itemId: item.id,
        reason: 'rework',
      })
      .then(() => toast('Ajouté à « À demander »'));

  return (
    <main className={s.summary}>
      <header className={s.summaryHead}>
        <div className={s.summaryEyebrow}>
          {mistakes
            ? 'Revoir mes erreurs'
            : situationName
              ? `Entraînement · ${situationName}`
              : 'Révision du jour'}
        </div>
        <PageTitle>Séance terminée</PageTitle>
        <div className={s.summaryMeta}>
          {sum.cards} carte{sum.cards > 1 ? 's' : ''} · {minutes} min
        </div>
      </header>

      <div className={s.stats}>
        <StatTile value={sum.goodOrEasy} label="Su" />
        <StatTile value={sum.hard} label="Hésité" tone="accent" />
        <StatTile value={sum.again} label="Oublié" tone="danger" />
      </div>

      <AheadCard />

      {rework && rework.length > 0 && (
        <Section title="À retravailler">
          <ListGroup>
            {rework.map((i) => {
              const noted = !!asked?.has(i.id);
              return (
                <ItemRow
                  key={i.id}
                  onClick={() => setOpenItemId(i.id)}
                  title={i.head}
                  gender={genderOf(i)}
                  subtitle={i.french}
                  arabic={i.darijaArabic}
                  tag={ITEM_TYPE_TAG[i.type]}
                  action={
                    <Button
                      size="xs"
                      variant="secondary"
                      pill
                      disabled={noted || asked === undefined}
                      aria-label={noted ? `Noté : ${i.head}` : `Demander au prof : ${i.head}`}
                      onClick={() => ask(i)}
                    >
                      {noted ? (
                        <>
                          <Icon name="check" size={14} strokeWidth={2.4} /> Noté
                        </>
                      ) : (
                        <>
                          <Icon name="ask" size={14} /> Demander au prof
                        </>
                      )}
                    </Button>
                  }
                />
              );
            })}
          </ListGroup>
        </Section>
      )}

      <div className={s.summaryActions}>
        <Button size="lg" block onClick={onFinish} autoFocus>
          Terminer
        </Button>
        {more > 0 && (
          <Button variant="secondary" size="md" block onClick={() => onMore(more)}>
            Ajouter {more} nouvelle{more > 1 ? 's' : ''} carte{more > 1 ? 's' : ''}
          </Button>
        )}
      </div>
      <ItemSheet itemId={openItemId} onClose={() => setOpenItemId(undefined)} />
    </main>
  );
}

/** Demain (cards, minutes) and the last 7 days, lesson days marked. */
function AheadCard() {
  const forecast = useForecast();
  const days = useRecentDays();
  if (!forecast || !days) return null;
  const done = days.filter((d) => d.done).length;
  const dots: DayDot[] = days.map((d) => ({
    label: d.lesson ? 'Leçon' : d.today ? 'Auj.' : WEEKDAY_SHORT[d.date.getDay()],
    name: d.today ? 'aujourd’hui' : `${WEEKDAY_NAMES[d.date.getDay()]} ${d.date.getDate()}`,
    done: d.done,
    lesson: d.lesson,
    today: d.today,
  }));
  return (
    <section className={s.ahead}>
      <div className={s.aheadRow}>
        <span className={s.aheadLabel}>Demain</span>
        <span className={s.aheadValue}>
          {forecast.cards === 0
            ? 'Rien de prévu'
            : `${forecast.cards} carte${forecast.cards > 1 ? 's' : ''} · environ ${estimateMinutes(forecast.cards)} min`}
        </span>
      </div>
      <div className={s.aheadDays}>
        <span className={s.aheadLabel}>Tes 7 derniers jours</span>
        <DayDots days={dots} />
        <p className={s.aheadNote}>
          {done} jour{done > 1 ? 's' : ''} sur 7.{done < 7 ? ' Un jour sauté ne casse rien.' : ''}
        </p>
      </div>
    </section>
  );
}
