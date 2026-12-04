# Bibliothèque — `/bibliotheque`

| | |
|---|---|
| Layer | L1 · tab "Bibliothèque" |
| Code | [LibraryPage.tsx](../../src/features/library/LibraryPage.tsx) |
| Moment | Consolidate (look up), Capture (complete and tidy) |

## Goal

**The** search of the app ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §1): "how do I say X?" in
one list — the notebook, then the lesson notes, then the English → Darija dictionary. And everything in the
notebook, filtered to the subset worth working on (without Arabic, to check with the teacher, by lesson,
theme or status).

## For the learner

- "Did I already see this word?" in one search, tolerant of dashes, accents and Latin spelling variants.
- Finds what the teacher explained about it: the "Notes de cours" group.
- Finds what to complete: **Incomplets** (no Arabic), and in bulk **"Proposer l'arabe pour N éléments"**.
- Finds what to review, what's recent, what's archived (Filtres).
- When the word isn't in the notebook, continues the search in the English → Darija dictionary.

## For the teacher

- **À vérifier** (shown only when some exist) lists items that came from the dictionary and haven't been
  confirmed in class: a ready checklist to go through with the teacher.
- The lesson column / filter keeps the link to the lesson where the teacher taught each item.

## Content and UX choices

Header (both widths), at most 6 controls before the first word (§5.2):

1. Title "Bibliothèque" (desktop: "+ Ajouter", Quick Add with the type inferred).
2. **Search field** (`?focus=1`, from Home's search icon, focuses it on arrival; the param goes with the first
   change).
3. **Type chips** `TypeChips` "Tout · N / Mots · N / Verbes · N / Phrases · N" (shared with the lesson page).
   Default **Tout**, so a search spans every type; hidden under 12 items (shown anyway when a `type` is in the
   URL).
4. **At most two contextual chips**, each only when its count is above 0 (or it is on): **Incomplets · N**
   (no Arabic), **À vérifier · N** (dictionary items not yet verified).
5. **"Filtres"** chip ("Filtres · 2" with the number of active ones) → a sheet with Récents, Archivés,
   "Effacer les filtres", Statut (À réviser, En apprentissage, Acquis, Nouveau), Thème (with **"Gérer les thèmes"**:
   the theme manager — rename, delete, create a theme or a situation, with item counts — in the same sheet;
   it used to live in Réglages) and Leçon. Choices are a draft applied when the sheet closes ("Voir les
   résultats", Back, backdrop).

- **All filters live in the URL** (`q`, `type`, `statut`, `lecon`, `theme`, `incomplets`, `verifier`, `tri`,
  `archives`, `sel`), so other screens can deep-link ("Compléter" from a lesson → `?lecon=&incomplets=1&type=`)
  and Back keeps them. Changing a filter replaces the history entry (Back leaves the library, it doesn't undo
  filters); the Filtres sheet applies its choices once its own history entry is gone.
- Items of another type than the chosen one carry a type tag.
- Pagination: 100 rows, then "Afficher plus (N)".
- With **Incomplets** on and Arabic suggestions enabled: "Proposer l'arabe pour N éléments" →
  [Proposer l'arabe](arabic-review.md) with the same filters.
- A search shows, after the items: **"Notes de cours"** — up to 3 lesson notes matching the title, text,
  examples or `[darija]` (accents and case ignored, `notesRepo.search`), each opening its lesson at the note
  (`/lecons/:id?note=`), and "Voir les N notes" → `/bibliotheque/memo?q=` when there are more; then the
  last row **"Chercher « … » dans le dictionnaire"** ("Anglais → darija, à vérifier avec ton prof"). With
  no item at all: "Rien dans ton carnet pour « … »", then the notes, then the dictionary row.
- Status legend under the list.

**Phone (< 900 px):** list of `ItemRow`s (headword with `māḍī / muḍāriʿ` for verbs, gender, French · last
lesson, Arabic, audio mark, status dot). **A row opens the fiche** (`/element/:id`), like every other list;
the fiche has "Modifier". Tidying the missing Arabic is Incomplets → "Proposer l'arabe".

**Desktop (≥ 900 px):** a table (Darija · Français · Arabe · Leçon · status) and a **side panel** with the
selected item's fiche (`ItemDetailView`) and pills "Ouvrir" / "Modifier". The first row is selected by
default.

## States

- Empty notebook: "Rien ici pour l'instant" + "+ Ajouter" (the current type chip preset, if one).
- No match with filters: "Rien avec ces filtres · Change ou efface les filtres."
- No match for a search: hint to try French, Darija or Arabic.

## Links

- **Arrives from:** the tab; Home search icon (focused); [Leçon](lesson.md) "Compléter" (deep link); back
  from [Proposer l'arabe](arabic-review.md); [Dictionnaire](dictionary.md) "chercher dans ta bibliothèque";
  [Modifier](item-edit.md) after a permanent delete.
- **Leads to:** [Fiche](item-detail.md) (row; desktop "Ouvrir"), [Modifier](item-edit.md) (desktop pill),
  [Leçon](lesson.md) (a note), [Mémo](memo.md) ("Voir les N notes"), [Proposer l'arabe](arabic-review.md),
  [Dictionnaire](dictionary.md), [Ajout rapide](quick-add.md).

## Notes for later

- New filters (e.g. "avec audio", "sans audio" for recordings to make) go into the Filtres sheet.
- The notes group could also show which notebook items a note mentions.
