import { useState } from 'react';
import { toAskRepo } from '../../data';
import type { ToAsk } from '../../domain/types';
import { Button, Callout, Checkbox, Icon, TextField, useToast } from '../../ui';
import s from './Practice.module.css';

/** Dashed callout "Il te manque un mot ? Demander au prof" → a question in the *À demander* list. */
export function AskBox({
  categoryId,
  lead = 'Il te manque un mot ?',
  prefill = '',
}: {
  categoryId?: string;
  lead?: string;
  /** Start of the question when the field opens, e.g. « kteb / ykteb » : */
  prefill?: string;
}) {
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);

  const add = async () => {
    if (!text?.trim() || text.trim() === prefill.trim()) return;
    await toAskRepo.add(text, categoryId);
    toast('Noté pour la prochaine leçon');
    setText(null);
  };

  if (text !== null)
    return (
      <form
        className={s.askForm}
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <TextField
          label="À demander au prof"
          placeholder="ex. Comment dit-on « l'addition » ?"
          autoFocus
          value={text}
          onChange={setText}
        />
        <div className={s.row}>
          <Button type="submit" size="sm" disabled={!text.trim() || text.trim() === prefill.trim()}>
            Ajouter
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setText(null)}>
            Annuler
          </Button>
        </div>
      </form>
    );

  return (
    <Callout
      tone="dashed"
      row
      actions={
        <Button variant="secondary" size="sm" onClick={() => setText(prefill)}>
          <Icon name="ask" size={16} />
          Demander au prof
        </Button>
      }
    >
      {lead}
      <br />
      <span className="muted">Note-le pour la prochaine leçon.</span>
    </Callout>
  );
}

/** Open questions with a "Demandé" checkbox (lesson page, À demander page). */
export function AskList({ items, showDone }: { items: ToAsk[]; showDone?: boolean }) {
  const toast = useToast();
  return (
    <ul className={s.askList}>
      {items
        .filter((t) => showDone || t.doneAt === undefined)
        .map((t) => (
          <li key={t.id} className={t.doneAt ? s.askDone : undefined}>
            <Checkbox
              label={t.text}
              checked={t.doneAt !== undefined}
              onChange={(v) =>
                void (v
                  ? toAskRepo.markDone(t.id).then(() => toast('Marqué comme demandé'))
                  : toAskRepo.reopen(t.id))
              }
            />
            <button
              type="button"
              className={s.askRemove}
              aria-label={`Supprimer : ${t.text}`}
              onClick={() => {
                if (window.confirm(`Supprimer « ${t.text} » ?`)) void toAskRepo.remove(t.id);
              }}
            >
              ×
            </button>
          </li>
        ))}
    </ul>
  );
}
