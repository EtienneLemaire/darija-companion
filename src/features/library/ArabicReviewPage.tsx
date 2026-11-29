import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { itemsRepo } from '../../data';
import { suggestArabic } from '../../domain/translit/suggest';
import type { SuggestSources } from '../../domain/translit/types';
import type { Item, ItemType } from '../../domain/types';
import { useSearch, useSettings } from '../../hooks/data';
import { useArabicSources } from '../../hooks/useArabicSuggestion';
import { ArabicField, Button, EmptyState, Page, PageHeader, PageTitle, useToast } from '../../ui';
import s from './ArabicReview.module.css';

const TYPES: ItemType[] = ['word', 'verb', 'sentence'];

/**
 * "Proposer l'arabe" (ARABIC_TRANSLITERATION_PLAN.md §5.3): items without Arabic, one row each
 * with its suggestion. ✓ saves it (marked "suggéré"), ✎ edits it first. Nothing is saved before ✓.
 */
export function ArabicReviewPage() {
  const [params] = useSearchParams();
  const type = TYPES.includes(params.get('type') as ItemType) ? (params.get('type') as ItemType) : undefined;
  const items = useSearch(params.get('q') ?? '', {
    type,
    lessonId: params.get('lecon') ?? undefined,
    categoryId: params.get('theme') ?? undefined,
    incomplete: true,
  });
  const sources = useArabicSources();
  const settings = useSettings();
  const back = `/bibliotheque?${new URLSearchParams({ ...Object.fromEntries(params), incomplets: '1' }).toString()}`;

  return (
    <Page withHeader>
      <PageHeader backLabel="Bibliothèque" backTo={back} />
      <PageTitle>Proposer l'arabe</PageTitle>
      <p className={s.intro}>
        Vérifie chaque suggestion : ✓ l'enregistre (marquée « suggérée »), ✎ pour la corriger d'abord. Rien
        n'est enregistré sans ✓.
      </p>
      {items && items.length === 0 && (
        <EmptyState title="Tout a son écriture arabe">
          Aucun élément sans arabe dans cette sélection.
        </EmptyState>
      )}
      {sources && items && items.length > 0 && (
        <ul className={s.list}>
          {items.map((item) => (
            <ReviewRow key={item.id} item={item} sources={sources} />
          ))}
        </ul>
      )}
      {settings && !settings.suggestArabic && (
        <p className={s.intro}>Les suggestions sont désactivées dans les réglages.</p>
      )}
    </Page>
  );
}

function ReviewRow({ item, sources }: { item: Item; sources: SuggestSources }) {
  const toast = useToast();
  const suggested = useMemo(() => suggestArabic(item.darijaLatin, sources), [item.darijaLatin, sources]);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const value = text ?? suggested?.text ?? '';
  const estimated = text === null && !!suggested?.estimated;

  const accept = async () => {
    if (!value.trim() || saving) return;
    setSaving(true);
    try {
      await itemsRepo.update(item.id, {
        darijaArabic: value,
        // Unchanged suggestion → "suggested"; corrected by hand → the user's own.
        arabicOrigin: value.trim() === suggested?.text.trim() ? 'suggested' : null,
      });
      toast(`Arabe ajouté : ${item.darijaLatin}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className={s.row}>
      <div className={s.latin}>
        <span className={s.dj}>{item.darijaLatin}</span>
        <span className={s.fr}>{item.french}</span>
      </div>
      {editing ? (
        <ArabicField
          label={`Arabe pour ${item.darijaLatin}`}
          compact
          autoFocus
          value={value}
          onChange={setText}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void accept();
            }
          }}
        />
      ) : (
        <div className={`ar ${s.ar} ${estimated ? s.estimated : ''}`} lang="ar" dir="rtl">
          {value || '—'}
          {estimated && <span className={s.hint}>estimation</span>}
        </div>
      )}
      <div className={s.actions}>
        <Button
          size="sm"
          variant="secondary"
          aria-label={`Modifier l'arabe de ${item.darijaLatin}`}
          onClick={() => setEditing((v) => !v)}
        >
          ✎
        </Button>
        <Button
          size="sm"
          disabled={!value.trim() || saving}
          aria-label={`Accepter ${value} pour ${item.darijaLatin}`}
          onClick={() => void accept()}
        >
          ✓
        </Button>
      </div>
    </li>
  );
}
