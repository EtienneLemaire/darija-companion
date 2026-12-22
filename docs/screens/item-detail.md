# Fiche élément — `/element/:itemId`

| | |
|---|---|
| Layer | L2, lights the "Bibliothèque" tab · also rendered in the desktop library's side panel · read-only in a bottom sheet over [Révision](review.md) |
| Code | [ItemDetailPage.tsx](../../src/features/library/ItemDetailPage.tsx), [ItemDetailView.tsx](../../src/features/library/ItemDetailView.tsx), [ItemSheet.tsx](../../src/features/library/ItemSheet.tsx) (drawer) |
| Moment | Consolidate |

## Goal

Everything known about one word, verb or sentence: its forms, how it's used, where it was learned, and
where it is in the review schedule. The reference card the learner comes back to.

## For the learner

- Sees the item the way it's learned: **Latin Darija big**, Arabic secondary, French gloss; verbs as
  `kteb / ykteb`; gender for words.
- Hears the word: its own recording, or, for a word of the Moroccan Vocabulaire de départ that has none, a native
  speaker's bundled voice, credited next to the button ("Voix : Fenakhay (Maroc)", linked to the original; plain
  text in the review drawer). Recording the word in [Modifier](item-edit.md) replaces it.
- Explores: conjugation, examples using the word, words used in a sentence, related items, possible reply.
- Knows its review state ("3 révisions · prochaine dans 4 jours") and can reset it.
- Adds a missing conjugated form inline, or the Arabic from a suggestion.
- Sees at a glance what changes from one person to another in the conjugation: prefix and ending coloured
  (**n**·kteb, **y**·ketb·**o**), compared with the `howa` form tagged « base ».

## For the teacher

- **"Forme du prof"** badge / line: the teacher's spelling is kept as a variant and is never overwritten, even
  when the learner prefers another display form.
- **Dictionary items** carry a dashed callout "Dictionnaire · à vérifier avec le prof" with **"Vérifié"**
  and **"Demander au prof"** (adds « On dit « … » pour « … » ? » to *À demander*).
- **Suggested Arabic** is marked "arabe suggéré" with "Confirmer": it's never treated as the teacher's
  version until the learner confirms it.
- **Coloured conjugation** never changes the teacher's forms: the colouring is derived from the typed text,
  and a form the app isn't sure about is shown plain.
- **"Demander au prof"** on a tense's conjugation line: adds « Conjugaison de kteb / ykteb (Accompli) » to
  *À demander* (« Déjà dans À demander » once asked).
- "Note du prof" (word / verb) or "Contexte" (sentence); "Vérifiée par le prof" badge on sentences.

## Content and UX choices

1. Header (full page only): back "Retour" (history), pill **"Modifier"**.
2. **Hero**: French + type label; Darija headword (+ gender tag); Arabic; if no Arabic and a suggestion exists,
   a button "+ arabe · suggestion : …" that opens the edit form with the field pre-filled (nothing saved
   yet); badges row (audio button, Forme du prof, arabe suggéré + Confirmer, vérifiée, Archivé); variants.
3. Dictionary callout (see above); Archived callout with "Désarchiver".
4. **Conjugaison** (verbs): segmented Accompli / Inaccompli + `ConjugationTable` (`filledOnly`) with only the
   filled forms, then one line **"Ajouter une forme · Demander au prof"** instead of a "non saisi +" row per
   missing person ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §4.2). "Ajouter une forme" shows the
   missing persons as chips; one opens an inline mini-form (Latin, Arabic suggestion, Arabic). No form in
   the tense: "Aucune forme saisie pour ce temps." Hint: "Seules les formes vues en cours sont affichées." Forms are coloured ([CONJUGATION_COLORS_PLAN.md](../../CONJUGATION_COLORS_PLAN.md),
   `src/domain/conjugation.ts`): prefix and ending in `--accent-text` bold, stem and `ka-` / `ta-` preverb
   plain; Arabic changes colour only (letters stay joined); screen readers read the whole word once. `howa`
   carries a muted « base » tag.
5. Note / Contexte; Réponse possible (sentence linked as an answer); Mots et verbes utilisés (sentence);
   Exemples (sentences using this item); Liés.
6. Info tiles **Source** (lesson links) and **Thème**.
7. **Review status**, plain text: "Révision : dans 3 jours" / "à faire aujourd'hui" / "pas encore
   commencée" (no button, no coloured box). Resetting moved to [Modifier](item-edit.md) › Révision et
   archivage (§4.3).

## Read-only variant (review drawer)

`ItemDetailView readOnly`, in `ItemSheet` (bottom sheet "Fiche", ✕ "Fermer", back closes it), opened from
Révision ("Voir la fiche" after the reveal, "À retravailler" rows). Same content, minus everything that edits
the item or leaves the session: no "+ arabe · suggestion", no "Confirmer" (the "arabe suggéré" badge stays),
no "Vérifié" (dictionary callout keeps "Demander au prof"), no Archived callout, no "+" in the conjugation,
chips / examples / lessons not linked, no review status / "Réinitialiser" (the review screen owns the
schedule). Opened from a review card, its footer has **"Ne plus réviser ce mot"** / "cette phrase" (archives the
item, see [Révision](review.md)). Ends instead with an AskBox "Une question sur ce mot / verbe / cette phrase ?", the field
pre-filled with « headword » : .

## States

- Unknown id → Not Found "Cet élément".
- Missing parts simply don't render (no empty sections).

## Links

- **Arrives from:** [Leçon](lesson.md) rows, [Situation](situation.md) chips / cards,
  [Constructeur](sentence-builder.md) examples, [Alphabet](alphabet.md) and
  [Nombres](numbers.md) "Dans ton carnet", [Dictionnaire](dictionary.md) "Déjà dans ton carnet", desktop
  library "Ouvrir", [Bibliothèque](library.md) rows (phone too), [Modifier](item-edit.md) "Fiche", and from itself (related chips, examples). Read-only
  drawer: [Révision](review.md) "Voir la fiche" and summary "À retravailler" rows.
- **Leads to:** [Modifier](item-edit.md), [Leçon](lesson.md) (Source), other fiches, [À demander](to-ask.md)
  (write only).

## Notes for later

- The fiche links only to other fiches and lessons. Practising this one item ("me tester sur ce mot",
  "écoute et répète") isn't possible from here.
- Back is history-based ("Retour"), which suits the many entry points; a deep link opened cold goes back to
  the library.
- Coloured conjugation still needs a check on a real iPhone (Arabic joins across colours) and the teacher's
  review of the ending tables; vowel moves in the stem (plan §8) are not done yet.
