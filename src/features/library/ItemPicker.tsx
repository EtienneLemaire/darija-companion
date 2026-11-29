import { useState } from 'react';
import type { Item, ItemType } from '../../domain/types';
import { useSearch } from '../../hooks/data';
import { FilterChip, SearchField } from '../../ui';
import s from './ItemEdit.module.css';

/**
 * Search picker over the library: selected items as removable chips, then a search field whose
 * results are "+" chips. Used for sentence ↔ word links, related items and the suggested answer.
 */
export function ItemPicker({
  label,
  placeholder = 'Chercher dans la bibliothèque',
  selected,
  onAdd,
  onRemove,
  types,
  excludeIds = [],
  single,
}: {
  label: string;
  placeholder?: string;
  selected: Item[];
  onAdd: (item: Item) => void;
  onRemove: (item: Item) => void;
  types?: ItemType[];
  excludeIds?: string[];
  /** Only one item can be chosen (hide the search while one is selected). */
  single?: boolean;
}) {
  const [query, setQuery] = useState('');
  const results = useSearch(query, { limit: 30 });
  const taken = new Set([...excludeIds, ...selected.map((i) => i.id)]);
  const options = (results ?? [])
    .filter((i) => (!types || types.includes(i.type)) && !taken.has(i.id))
    .slice(0, 8);

  return (
    <div className={s.picker}>
      {selected.length > 0 && (
        <div className={s.chips}>
          {selected.map((it) => (
            <FilterChip
              key={it.id}
              selected
              aria-label={`Retirer ${it.darijaLatin}`}
              onClick={() => onRemove(it)}
            >
              {it.darijaLatin} ×
            </FilterChip>
          ))}
        </div>
      )}
      {!(single && selected.length > 0) && (
        <>
          <SearchField value={query} onChange={setQuery} placeholder={placeholder} label={label} />
          {query.trim() && (
            <div className={s.chips}>
              {options.map((i) => (
                <FilterChip
                  key={i.id}
                  onClick={() => {
                    onAdd(i);
                    setQuery('');
                  }}
                >
                  + {i.darijaLatin} · {i.french}
                </FilterChip>
              ))}
              {results && options.length === 0 && <span className={s.none}>Aucun résultat.</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
