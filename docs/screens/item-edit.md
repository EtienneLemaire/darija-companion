# Modifier l'élément — `/element/:itemId/modifier`

| | |
|---|---|
| Layer | L2 |
| Code | [ItemEditPage.tsx](../../src/features/library/ItemEditPage.tsx), [ItemPicker.tsx](../../src/features/library/ItemPicker.tsx), [AudioField.tsx](../../src/features/audio/AudioField.tsx) |
| Moment | Capture (completing, correcting, organising) |

## Goal

The full editor for one item: correct the main fields, record the pronunciation, and organise the item
(variants, conjugation, links, themes, lessons, archive / delete). Quick Add stays minimal because this page
exists.

## For the learner

- Completes an item later, calmly: Arabic (with suggestion), gender, notes, recording.
- Fixes a spelling without losing the teacher's form, and keeps several spellings as variants.
- Links a sentence to the words it uses and to a possible reply (used by Situations).
- Files the item into themes / situations and lessons.
- Archives an item (out of lists and reviews, nothing deleted) or deletes it permanently.

## For the teacher

- **Recording**: `AudioField` is where the phone is handed to the teacher to record the word ("Idéalement,
  fais-la enregistrer par ton prof"). The take is saved only with the "Enregistrer" button.
- **Teacher's form is protected**: the prof variant can't be edited or deleted; changing the displayed Darija
  shows "La forme du prof « … » est conservée."
- **"Vérifiée par le prof"** checkbox on sentences.

## Content and UX choices

Two save models on one page, labelled as such:

1. **Main fields — saved with the button.** Sens en français, Darija (forme affichée), gender picker (words),
   Arabic suggestion + Écriture arabe (hint while it's still the untouched suggestion: stays "suggérée"),
   pronunciation (`AudioField`), Notes du prof / Contexte, Vérifiée par le prof (sentences).
   A **sticky save bar** "Modifications non enregistrées · Enregistrer" appears only once something changed.
   Leaving with unsaved changes any way (back link, "Fiche" pill, tab bar, Android / browser back, swipe)
   asks for confirmation; saving leaves without asking.
2. **Sections — "enregistré aussitôt"** (tag on each section): Variantes et orthographes (radio = preferred
   form, add / edit / delete; changing preference never deletes), Conjugaison (verbs: all 8 persons × 2
   tenses, its own "Enregistrer la conjugaison" button, saved in one transaction; unsaved rows count as
   unsaved changes: the save bar appears, leaving asks, and the bar's "Enregistrer" saves them with the
   main fields), Mots et verbes utilisés + Réponse possible
   (sentences, search pickers), Éléments liés, Thèmes et situations (+ new theme inline), Leçons.
3. **Danger zone**: Archiver / Désarchiver (+ explanation), "Supprimer définitivement" (confirm listing what is
   lost).

Header: back label "Retour" (or "Annuler" when dirty) returns to wherever the user came from; pill
**"Fiche"** goes up to the fiche (back in history when the form was opened from it, otherwise replacing this
entry). Archiver does the same. "Supprimer définitivement" goes back past the deleted item's pages (fiche,
form) to the screen before them, or to the library when there is none.

## States

- Waits for both the item and its audio clip before rendering (so the form starts with the saved clip).
- Unknown id → Not Found.
- Opened with a suggestion from the fiche (`location.state.suggestedArabic`): the Arabic field starts filled
  and the page is dirty.

## Links

- **Arrives from:** [Bibliothèque](library.md) rows (phone), desktop panel "Modifier", [Fiche](item-detail.md)
  "Modifier" and "+ arabe · suggestion".
- **Leads to:** back to the caller, [Fiche](item-detail.md), the screen before the fiche after a permanent delete.

## Notes for later

- The page is long (up to 10 sections). As items gain features (audio per variant, images, examples…), it
  may split into the main form + per-section sheets, or tabs.
- The two save models are clear in the UI but easy to break: any new section must say which model it
  follows.
- Verb forms can be edited both here (full grid) and on the fiche (one missing person inline).
