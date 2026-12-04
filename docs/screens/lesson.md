# Leçon — `/lecons/:lessonId`

| | |
|---|---|
| Layer | L2 under "Leçons" |
| Code | [LessonPage.tsx](../../src/features/lessons/LessonPage.tsx) |
| Moment | Capture (main), Feed the next lesson |

## Goal

The page the learner keeps open **during or right after the lesson**: everything seen that week in one
place, and a permanent bar to add more. Two tabs: **Cours** (what the teacher *explained*: context, rules,
traps, culture, board photos) and **Éléments** (the words, verbs and sentences to learn). It is also where the
open questions for the teacher are shown, on the latest lesson.

## For the learner

- Adds items one after another without leaving the page (sticky add bar, Quick Add pre-attached to this
  lesson).
- Writes down what the teacher explains as **notes** (Grammaire, Piège, Culture, Astuce, Contexte, or a
  photo of the board), with Darija words marked and example sentences. Taps a Darija word in a note to see
  it in the notebook, or to add it in two fields (Darija + French), filed in this lesson.
- The question icon ("Demander au prof") on a note turns a doubt into a question for the next lesson.
- Sees what's in the lesson, filtered by type, with each item's review status and whether it has Arabic.
- Knows what is left to complete (Arabic) and gets a direct link to complete it, explicitly "nothing urgent".
- Reads the teacher's note for the lesson.
- Sees "En cours" on the current lesson: inferred (the latest lesson, until the next lesson day), nothing to
  toggle.

## For the teacher

- **The capture surface for their teaching**: the teacher's words go in here, with their spelling.
- **"Note du prof"** keeps their advice for the week (Cours tab).
- **Notes** keep their explanations, with their spellings and examples; a photo keeps the board as written.
- On the **latest lesson**, the section **"À demander au prof"** lists the open questions, so at the start of
  the next lesson the learner has them on the same screen as the new material. Each can be ticked "demandé".

## Content and UX choices

1. Header: back "Mes leçons", action pill **"Modifier"** (→ lesson form).
2. Eyebrow "LEÇON 07" + an **"En cours"** badge on the current lesson only (`currentLesson()`, computed:
   one lesson at most); title; meta "long date · reference".
3. Segmented **Cours / Éléments · N** (`?onglet=cours|elements`, replace: switching never adds a Back
   step). Default: Cours when the lesson has notes or no items, else Éléments. `?note=<id>` (from the
   [Mémo](memo.md)) opens Cours, scrolled to that note, expanded and highlighted.

**Cours tab**

4. **Contexte** notes first, as a section with "N min de lecture".
5. **Note du prof** (the lesson's `notes` field), teal block, if any.
6. "NOTES DU COURS · N" with **Tout replier / Tout déplier** (titles only), then one card per note in
   writing order: kind eyebrow with icon (Grammaire and Astuce teal, Piège saffron, Culture grey), title,
   text (light markup: **bold**, lists, `[darija]` shown underlined and tappable), "Lire la suite" past
   ~220 characters, examples (Latin + French; Arabic when the notebook has it and *show Arabic* is on,
   otherwise "+ arabe"; a check when the example is in the notebook, a "+" to add it otherwise), footer
   "Liés : N éléments" + the **question icon** (labelled "Demander au prof" for screen readers and on hover;
   one per card, so no repeated text), pencil → editor. A board photo is a card with the
   photo (tap to enlarge), its caption and the time.
7. Empty: "Pas encore de notes de cours" (the words and sentences go in Éléments).

Sheets of the Cours tab:
- **Nouvelle note / Modifier la note**: type chips (Contexte, Grammaire, Culture, Piège, Astuce; Tableau
  with a photo), optional title, text with a toolbar (B, list, **Darija** wraps the selection in `[ ]`,
  **Exemple** turns the selection into an example, **camera**: the board photo, resized to 1600 px JPEG; a
  photo alone is a note of kind Tableau, title optional), a live preview once there is markup, examples
  (Darija + French, "Dans le carnet" when matched), photo (change / remove), "Enregistrer la note", and
  "Supprimer la note" when editing. The note being written is a `localStorage` draft (not the photo), so it
  survives Android killing the app; "+ Note" reopens it.
- **Mot touché dans une note**: "Touché dans la note « … »", the word big. In the notebook: French, Arabic,
  **"Voir la fiche"** (navigates once the sheet's history entry is gone). Not in it: "Pas encore dans ton
  carnet. Ajoute-le en deux champs, le reste peut attendre." → Darija + Français, "Rangé dans Leçon 07 · …",
  **Ajouter au carnet** (a word, or a sentence when it has a space) / Plus tard. Nothing is ever added
  without the tap.
- **Demander au prof**: one field prefilled with « note title » : → "Noter".

**Éléments tab**

8. Type chips **Tout · N / Mots · N / Verbes · N / Phrases · N**, the library's `TypeChips`, shown from 12
   items (a short lesson doesn't need them).
9. Item list (`ItemRow`): verbs shown as `kteb / ykteb`, gender tag on words, French subtitle, Arabic (or a
   "missing Arabic" mark), type tag, status dot. Row → [Fiche](item-detail.md).
10. Dashed callout when items lack Arabic: "2 mots, 1 phrase sans arabe. Rien d'urgent : à compléter quand tu
   as le temps." → **"Compléter"** opens the library filtered on this lesson + "Incomplets" (+ the type with
   the most missing, always passed: the library's default is "Tout").
**Both tabs**

11. "À demander au prof" section (latest lesson only, when questions are open) with "Tout voir".
12. **Sticky add bar**, the same on both tabs ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §3.3):
    **"+ Note"** and **"+ Ajouter"** (Quick Add filed in this lesson, Mot by default, Mot / Verbe / Phrase
    control in the sheet, Phrase inferred). The button of the current tab is the primary one. The board
    photo is taken from the note editor's camera.

There is no "Marquer la leçon comme terminée" any more: the current lesson is inferred, and filing into an
older lesson is the lesson chip in Quick Add.

Choices worth keeping:
- Only French + Darija (Latin) are needed to add something; the empty state says so ("le reste peut
  attendre").
- Arabic completion is framed as optional and later, never as an error.
- Notes never become answer keys or cards by themselves: a Darija word or example in a note is matched with
  the notebook (same matching as the dictionary, spelling variants included) and only added when the learner
  taps "Ajouter au carnet".

## States

- Not found → "Cette leçon n'existe pas (ou plus)."
- Empty lesson → "Leçon vide" with the explanation above; the add bar stays.
- Filter with no match → "Aucun élément".
- No note → "Pas encore de notes de cours" (Cours tab).

## Links

- **Arrives from:** [Mes leçons](lessons.md), Home "Continuer", the lesson form after create / save, the
  "Source" tile of a [Fiche](item-detail.md), a [Mémo](memo.md) row and the library search's "Notes de cours"
  group (`?note=`).
- **Leads to:** [Lesson form](lesson-form.md), [Fiche](item-detail.md), [Ajout rapide](quick-add.md),
  [Bibliothèque](library.md) (Compléter), [À demander](to-ask.md) (Tout voir; a note's question icon writes
  to it).

## Notes for later

- Pedagogy rule not yet surfaced here: invite a **first review right after capture** ("Réviser les mots de
  cette leçon"), so the "review within the hour" happens. Today the learner has to go back to Home.
- A "recordings to make with the teacher" view (items of this lesson without audio) would fit here, since
  the phone is handed to the teacher during the lesson.
- The open questions only appear on the **latest** lesson; if lessons are ever created in advance, "latest"
  and "current" may differ.
