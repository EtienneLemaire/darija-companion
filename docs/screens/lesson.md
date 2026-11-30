# Leçon — `/lecons/:lessonId`

| | |
|---|---|
| Layer | L2 under "Leçons" |
| Code | [LessonPage.tsx](../../src/features/lessons/LessonPage.tsx) |
| Moment | Capture (main), Feed the next lesson |

## Goal

The page the learner keeps open **during or right after the lesson**: everything seen that week in one
place, and a permanent bar to add more. It is also where the open questions for the teacher are shown, on the
latest lesson.

## For the learner

- Adds items one after another without leaving the page (sticky add bar, Quick Add pre-attached to this
  lesson).
- Sees what's in the lesson, filtered by type, with each item's review status and whether it has Arabic.
- Knows what is left to complete (Arabic) and gets a direct link to complete it, explicitly "nothing urgent".
- Reads the teacher's note for the lesson.
- Marks the lesson finished (or reopens it), which controls where Home's quick add files new items.

## For the teacher

- **The capture surface for their teaching**: the teacher's words go in here, with their spelling.
- **"Note du prof"** keeps their advice for the week.
- On the **latest lesson**, the section **"À demander au prof"** lists the open questions, so at the start of
  the next lesson the learner has them on the same screen as the new material. Each can be ticked "demandé".

## Content and UX choices

1. Header: back "Mes leçons", action pill **"Modifier"** (→ lesson form).
2. Eyebrow "LEÇON 07" + status badge (En cours / Terminée); title; meta "long date · reference".
3. Teacher's note block ("Note du prof : …"), if any.
4. Segmented filter **Tout · N / Mots · N / Verbes · N / Phrases · N** (hidden while the lesson is empty).
5. Item list (`ItemRow`): verbs shown as `kteb / ykteb`, gender tag on words, French subtitle, Arabic (or a
   "missing Arabic" mark), type tag, status dot. Row → [Fiche](item-detail.md).
6. Dashed callout when items lack Arabic: "2 mots, 1 phrase sans arabe. Rien d'urgent : à compléter quand tu
   as le temps." → **"Compléter"** opens the library filtered on this lesson + "Incomplets" (+ the type with
   the most missing).
7. "À demander au prof" section (latest lesson only, when questions are open) with "Tout voir".
8. Ghost button "Marquer la leçon comme terminée" / "Rouvrir la leçon".
9. **Sticky add bar**: "Ajouter à cette leçon" + **"+ Mot"** (primary) / Verbe / Phrase.

Choices worth keeping:
- Only French + Darija (Latin) are needed to add something; the empty state says so ("le reste peut
  attendre").
- Arabic completion is framed as optional and later, never as an error.

## States

- Not found → "Cette leçon n'existe pas (ou plus)."
- Empty lesson → "Leçon vide" with the explanation above; the add bar stays.
- Filter with no match → "Aucun élément".

## Links

- **Arrives from:** [Mes leçons](lessons.md), Home "Continuer", the lesson form after create / save, the
  "Source" tile of a [Fiche](item-detail.md).
- **Leads to:** [Lesson form](lesson-form.md), [Fiche](item-detail.md), [Ajout rapide](quick-add.md),
  [Bibliothèque](library.md) (Compléter), [À demander](to-ask.md).

## Notes for later

- Pedagogy rule not yet surfaced here: invite a **first review right after capture** ("Réviser les mots de
  cette leçon"), so the "review within the hour" happens. Today the learner has to go back to Home.
- A "recordings to make with the teacher" view (items of this lesson without audio) would fit here, since
  the phone is handed to the teacher during the lesson.
- The open questions only appear on the **latest** lesson; if lessons are ever created in advance, "latest"
  and "current" may differ.
