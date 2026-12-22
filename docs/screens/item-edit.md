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
  fais-la enregistrer par ton prof ou un natif"). The take is saved only with the "Enregistrer" button.
  Only the item's own recording shows here, never the starter set's bundled voice: the field stays an invitation to
  record, and a take replaces that voice.
- **Teacher's form is protected**: the prof variant can't be edited or deleted; changing the displayed Darija
  shows "La forme du prof « … » est conservée."
- **"Vérifiée par le prof"** checkbox on sentences.

## Content and UX choices

One save model per surface ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §4.2): the form saves with
the bar; each section sheet saves itself.

1. **Main fields, first — saved with the bar.** Sens en français, Darija (forme affichée), gender picker
   (words), Arabic suggestion + Écriture arabe (hint while it's still the untouched suggestion: stays
   "suggérée"), pronunciation (`AudioField`), Notes du prof / Contexte, Vérifiée par le prof (sentences).
   A **sticky save bar** "Modifications non enregistrées · Enregistrer" appears only once something changed.
   Leaving with unsaved changes any way (back link, "Fiche" pill, tab bar, Android / browser back, swipe)
   asks for confirmation; saving leaves without asking.
2. **Collapsed rows**, each with a one-line summary, each opening its section in a `BottomSheet` (its own
   history entry: Back closes it):

   | Row | Summary | Sheet |
   |---|---|---|
   | Variantes | the other spellings, or "Aucune autre forme" | radio = preferred form, add / edit / delete; changing preference never deletes. "Enregistré aussitôt." |
   | Conjugaison (verbs) | "N formes saisies" / "Modifications non enregistrées" | all 8 persons × 2 tenses, its own "Enregistrer la conjugaison" (one transaction). Its rows live on the page: closing the sheet keeps them, they count as unsaved changes (the save bar appears, leaving asks, the bar's "Enregistrer" saves them with the main fields) |
   | Liés | linked items (and the reply, for a sentence) | Mots et verbes utilisés + Réponse possible (sentences), Éléments liés. "Enregistré aussitôt." |
   | Thèmes | "Café, Nourriture" | theme / situation chips, "+ Thème" inline. "Enregistré aussitôt." |
   | Leçons | "Leçon 07, Leçon 08" | lesson chips. "Enregistré aussitôt." |
   | Révision et archivage | "Révision : dans 3 jours" / "Archivé" | the review line + **"Réinitialiser la révision"** (confirm; history kept; moved from the fiche, §4.3), Archiver / Désarchiver, "Supprimer définitivement" (confirm listing what is lost) |

Header: back label "Retour" (or "Annuler" when dirty) returns to wherever the user came from; pill
**"Fiche"** goes up to the fiche (back in history when the form was opened from it, otherwise replacing this
entry). Archiver does the same, once its sheet's history entry is gone. "Supprimer définitivement" goes back
past the deleted item's pages (fiche, form) to the screen before them, or to the library when there is none.

## States

- Waits for both the item and its audio clip before rendering (so the form starts with the saved clip).
- Unknown id → Not Found.
- Opened with a suggestion from the fiche (`location.state.suggestedArabic`): the Arabic field starts filled
  and the page is dirty.

## Links

- **Arrives from:** [Fiche](item-detail.md) "Modifier" and "+ arabe · suggestion", desktop library panel
  "Modifier", [Révision](review.md) › Cette carte résiste › Autres options › "Modifier la fiche".
- **Leads to:** back to the caller, [Fiche](item-detail.md), the screen before the fiche after a permanent delete.

## Notes for later

- A new section becomes a row + sheet, and says which save model it follows (instant, or its own button).
- Verb forms can be edited both here (full grid) and on the fiche (one missing person inline).
