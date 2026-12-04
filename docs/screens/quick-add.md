# Ajout rapide — global bottom sheet (no route)

| | |
|---|---|
| Layer | Global overlay, hosted once by `QuickAddProvider` around all routes; opened with `useQuickAdd().open({ type, lessonId?, prefill? })` |
| Code | [QuickAddSheet.tsx](../../src/features/capture/QuickAddSheet.tsx), [QuickAddContext.tsx](../../src/features/capture/QuickAddContext.tsx), [draft.ts](../../src/features/capture/draft.ts) |
| Moment | Capture, the heart of the app |

## Goal

Get a word, verb or sentence from the teacher's mouth into the notebook in a few seconds, several in a row,
without ever losing what was typed.

## For the learner

- Types two fields — **Sens en français** and **Darija (lettres latines)** — and saves. Enter moves from French
  to Darija, Enter again saves and starts the next one.
- Doesn't decide the type first ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §3.1): the sheet opens
  as **Mot** and switches to **Phrase** by itself when what is typed looks like a sentence; a verb is picked
  in the **Mot / Verbe / Phrase** control.
- Everything else is optional, folded under **"Ajouter des détails"** (gender, Arabic with suggestion,
  conjugation, linked words, theme, notes).
- Is warned of a duplicate while typing and can link the existing item to this lesson instead of creating a
  copy.
- Never loses input: the draft is in `localStorage`, survives Android killing the app, and is offered again
  ("Brouillon restauré · Effacer").

## For the teacher

- **Recording right in the sheet** (`AudioField`): during the lesson, the learner can hand the phone over and
  the teacher records the word as it's added.
- The verb hint reads "Māḍī (il a fait), comme vue en cours", and a verb always offers its second form,
  **"Muḍāriʿ (il …)"** (optional, same value as the grid's inaccompli · howa): the dictionary form
  `kteb / ykteb` (darija-pedagogy). The conjugation grid says "seulement les formes vues": only what the
  teacher taught is entered.
- From the dictionary, the hint "C'est toi qui l'écris : c'est la question de la carte" leaves the French to
  the learner, and the item is saved as **"Dictionnaire · à vérifier"** for the teacher to confirm.

## Content and UX choices

- Title per type: "Nouveau mot / Nouveau verbe / Nouvelle phrase", with examples as placeholders (`s-sarf`,
  `bgha`, `Bshhal hadi ?`).
- **Type control** "Mot / Verbe / Phrase" (segmented, under the lesson chip; not shown with a dictionary
  prefill). Until the learner touches it, the type follows `inferItemType()` (`src/domain/itemType.ts`):
  **Phrase** when either field ends with `? ! .`, the Darija has 3+ words or the French 4+ words (so
  "pomme de terre", "salle de bain", "bit l-ma" stay words); otherwise **Mot**. A verb is never inferred (a
  French infinitive is one word). Once touched, the type stays for the rest of the session (a lesson's verb
  list). A restored draft keeps its type (`typeChosen`).
- **Lesson chip** at the top ("Leçon 07 · Au marché" / "Sans leçon"), tap to change; the lesson and the
  chosen themes are kept between saves.
- Duplicate callout: "Déjà dans ta bibliothèque : … (Leçon 03). Rien ne sera écrasé." → **"Lier à cette
  leçon"** (when relevant) / **"Créer quand même"**.
- Details toggle shows a summary when closed ("2 ajoutés · arabe suggéré", or what can be added).
- Themes: 6 shown (selected first), "Voir tout (N)", "+ Thème" inline.
- Footer: one **"Enregistrer"**: it saves, clears the fields (keeping lesson, themes and a picked type),
  focuses French and shows "Enregistré : *français*". **"Fermer"** at the top ends the session. Callers that
  want a single save pass `closeOnSave` (the dictionary's "Ajouter au carnet": one word looked up, one word
  saved, back to the dictionary).
- Opening with a `prefill` while an unsaved draft exists asks first ("Remplacer le brouillon en cours ?" →
  Garder mon brouillon / Remplacer par « … »).
- Closing keeps a non-empty draft (closed) for next time; an empty one is dropped.

## Who opens it, with which lesson

| Caller | Type | Lesson pre-selected |
|---|---|---|
| Home "+ Ajouter un mot" | Mot, inferred | the current lesson (`currentLesson()`: latest lesson until the next lesson day), else none |
| Lesson add bar "+ Ajouter" | Mot, inferred | this lesson |
| Library "+ Ajouter" (desktop header) | Mot, inferred | none |
| Library empty state "+ Ajouter" | the type chip's, if one (preset) | none |
| Dictionary "Ajouter au carnet" | word or verb (from the entry), `closeOnSave` | the current lesson; prefilled Darija, Arabic, muḍāriʿ, note "Anglais : … · Dictionnaire DODa" |

## Links

- **Arrives from:** see table above.
- **Leads to:** stays on the calling screen; saving shows a toast "Enregistré : …". No navigation to the new
  item.

## Notes for later

- The sheet can't be deep-linked (no URL state); if a future screen wants "add this", it must go through
  `useQuickAdd().open()`.
- After saving there's no link to the new item or to "review it now"; the pedagogy rule "first review right
  after capture" would fit as a toast action.
- Not reachable from Pratiquer or the review summary.
