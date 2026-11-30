import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { cardsRepo } from '../../data';
import { genderOf, ITEM_TYPE_TAG } from '../../domain/types';
import { verbHeadword } from '../../domain/verbs';
import { Button, ItemRow, ListGroup, PageTitle, Section, StatTile } from '../../ui';
import { ItemSheet } from '../library/ItemSheet';
import { summarize, type StoredSession } from './session';
import s from './Review.module.css';

/** "Fin de séance" (designed): counts, items to revisit, finish, opt-in new cards. */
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
  const [openItemId, setOpenItemId] = useState<string>();
  const minutes = Math.max(1, Math.round(((session.finishedAt ?? Date.now()) - session.startedAt) / 60_000));
  const rework = useLiveQuery(async () => {
    const entries = await Promise.all(sum.toRework.map((id) => cardsRepo.reviewEntry(id)));
    // One row per item, even if both directions were hard.
    const seen = new Set<string>();
    return entries
      .filter((e) => e && !seen.has(e.item.id) && seen.add(e.item.id))
      .map((e) => ({ ...e!.item, head: verbHeadword(e!.item.darijaLatin, e!.mudari) }));
  }, [sum.toRework.join(',')]);
  const more = session.mode === 'practice' ? 0 : Math.min(5, session.moreNewAvailable);

  return (
    <main className={s.summary}>
      <header className={s.summaryHead}>
        <div className={s.summaryEyebrow}>
          {situationName ? `Entraînement · ${situationName}` : 'Révision du jour'}
        </div>
        <PageTitle>Séance terminée</PageTitle>
        <div className={s.summaryMeta}>
          {sum.cards} carte{sum.cards > 1 ? 's' : ''} · {minutes} min
        </div>
      </header>

      <div className={s.stats}>
        <StatTile value={sum.goodOrEasy} label="Je savais" />
        <StatTile value={sum.hard} label="Hésité" tone="accent" />
        <StatTile value={sum.again} label="Oublié" tone="danger" />
      </div>

      {rework && rework.length > 0 && (
        <Section title="À retravailler">
          <ListGroup>
            {rework.map((i) => (
              <ItemRow
                key={i.id}
                onClick={() => setOpenItemId(i.id)}
                title={i.head}
                gender={genderOf(i)}
                subtitle={i.french}
                arabic={i.darijaArabic}
                tag={ITEM_TYPE_TAG[i.type]}
              />
            ))}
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
