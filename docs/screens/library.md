# Bibliothèque — `/bibliotheque`

| | |
|---|---|
| Layer | L1 · tab "Bibliothèque" |
| Code | [LibraryPage.tsx](../../src/features/library/LibraryPage.tsx) |
| Moment | Consolidate (look up), Capture (complete and tidy) |

## Goal

Everything in the notebook, across lessons: find an item in French, Darija (Latin) or Arabic, and filter the
notebook to the subset worth working on (to review, without Arabic, to check with the teacher, by lesson,
theme or status).

## For the learner

- "Did I already see this word?" in one search, tolerant of dashes, accents and Latin spelling variants.
- Finds what to complete: **Incomplets** (no Arabic), and in bulk **"Proposer l'arabe pour N éléments"**.
- Finds what to review (**À réviser**), what's recent, what's archived.
- When the word isn't in the notebook, continues the search in the English → Darija dictionary.

## For the teacher

- **À vérifier** (shown only when some exist) lists items that came from the dictionary and haven't been
  confirmed in class: a ready checklist to go through with the teacher.
- The lesson column / filter keeps the link to the lesson where the teacher taught each item.

## Content and UX choices

Header (both widths): title with a secondary **"Mémo"** button (→ [Mémo](memo.md), the notes of every
lesson), **search field**, **tabs Mots · N / Verbes · N / Phrases · N** (always one type;
default Mots), then **filter chips**:

| Chip | Effect |
|---|---|
| À réviser · N | status = due (accent only when N > 0, so 0 doesn't look like an active filter) |
| Incomplets · N | no Arabic |
| À vérifier · N | dictionary items not yet verified (hidden when 0 and not selected) |
| Récents | sort by recently added |
| Thème / Leçon / Statut | open a bottom-sheet picker; the chip shows the choice ("Leçon 07") |
| Archivés | archived only |
| Effacer les filtres | dashed, shown when any filter is on |

- **All filters live in the URL** (`q`, `type`, `statut`, `lecon`, `theme`, `incomplets`, `verifier`, `tri`,
  `archives`, `sel`), so other screens can deep-link ("Compléter" from a lesson) and Back keeps them.
  Changing a filter replaces the history entry (Back leaves the library, it doesn't undo filters); a filter
  picked in a sheet is applied once the sheet's own history entry is gone.
- Items of another type that match a filter carry a type tag.
- Pagination: 100 rows, then "Afficher plus (N)".
- With **Incomplets** on and Arabic suggestions enabled: "Proposer l'arabe pour N éléments" →
  [Proposer l'arabe](arabic-review.md) with the same filters.
- A search shows a last row **"Chercher « … » dans le dictionnaire"** ("Anglais → darija, à vérifier avec
  ton prof"). With no result at all, that row is the main content ("Rien dans ton carnet pour « … »").
- Status legend under the list.

**Phone (< 900 px):** list of `ItemRow`s (headword with `māḍī / muḍāriʿ` for verbs, gender, French · last
lesson, Arabic, audio mark, status dot). **A row opens the edit form** (`/element/:id/modifier`), not the
fiche: on the phone the library is the tidying tool.

**Desktop (≥ 900 px):** a table (Darija · Français · Arabe · Leçon · status) and a **side panel** with the
selected item's fiche (`ItemDetailView`) and pills "Ouvrir" / "Modifier". The first row is selected by
default. "+ Ajouter" in the title row opens Quick Add for the current type.

## States

- Empty notebook: "Rien ici pour l'instant" + "+ Ajouter un mot / un verbe / une phrase".
- No match with filters: "Rien avec ces filtres · Change ou efface les filtres."
- No match for a search: hint to try French, Darija or Arabic.

## Links

- **Arrives from:** the tab; Home search icon; [Leçon](lesson.md) "Compléter" (deep link); back from
  [Proposer l'arabe](arabic-review.md); [Dictionnaire](dictionary.md) "chercher dans ta bibliothèque";
  [Modifier](item-edit.md) after a permanent delete; back from [Mémo](memo.md).
- **Leads to:** [Modifier l'élément](item-edit.md) (phone), [Fiche](item-detail.md) (desktop "Ouvrir"),
  [Proposer l'arabe](arabic-review.md), [Dictionnaire](dictionary.md), [Ajout rapide](quick-add.md),
  [Mémo](memo.md).

## Notes for later

- Phone vs desktop open different screens for the same tap (edit vs fiche). Decide whether the phone row
  should open the fiche, like every other list in the app.
- The chip row already holds up to 9 chips; new filters (e.g. "avec audio", "sans audio" for recordings to
  make) will need grouping or a single "Filtres" sheet.
- The type tabs force one type at a time; an "Tout" tab doesn't exist here (it does on the Lesson page).
