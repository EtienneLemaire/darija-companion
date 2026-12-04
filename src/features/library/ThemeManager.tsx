import { useState } from 'react';
import { categoriesRepo } from '../../data';
import { useCategories, useCategoryCounts } from '../../hooks/data';
import { Button, FilterChip, TextField, useToast } from '../../ui';
import s from './Library.module.css';

/**
 * Themes and situations: rename, delete, create (as a theme or a situation), with item counts.
 * Opened from the library's Filtres sheet, next to the Thème filter (SIMPLIFICATION_PLAN.md §6.1);
 * situations are also created on Pratiquer and renamed / deleted on their page.
 */
export function ThemeManager() {
  const categories = useCategories();
  const counts = useCategoryCounts();
  const toast = useToast();
  const [name, setName] = useState('');
  const [situation, setSituation] = useState(false);

  return (
    <div className={s.manager}>
      <ul className={s.themes}>
        {categories?.map((c) => (
          <li key={c.id} className={s.themeRow}>
            <span className={s.themeName}>
              {c.name}
              {c.isSituation && <span className={s.themeTag}>situation</span>}
              <span className={s.themeCount}>{counts?.get(c.id) ?? 0}</span>
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                const next = window.prompt('Nouveau nom', c.name);
                if (next && next.trim() && next.trim() !== c.name)
                  void categoriesRepo.rename(c.id, next).catch(() => toast('Ce nom existe déjà'));
              }}
            >
              Renommer
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                if (
                  window.confirm(
                    `Supprimer « ${c.name} » ? Les éléments sont gardés, seul le thème disparaît.`,
                  )
                )
                  void categoriesRepo.delete(c.id);
              }}
            >
              Supprimer
            </Button>
          </li>
        ))}
      </ul>
      <form
        className={s.addTheme}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          void categoriesRepo
            .create(name, { isSituation: situation })
            .then(() => {
              setName('');
              toast(situation ? 'Situation ajoutée' : 'Thème ajouté');
            })
            .catch(() => toast('Ce nom existe déjà'));
        }}
      >
        <TextField label="Nouveau thème ou situation" compact value={name} onChange={setName} />
        <div className={s.chips}>
          <FilterChip selected={!situation} onClick={() => setSituation(false)}>
            Thème
          </FilterChip>
          <FilterChip selected={situation} onClick={() => setSituation(true)}>
            Situation
          </FilterChip>
          <Button type="submit" size="sm" disabled={!name.trim()}>
            Ajouter
          </Button>
        </div>
      </form>
    </div>
  );
}
