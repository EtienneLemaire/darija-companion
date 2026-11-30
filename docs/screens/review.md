# Révision — `/revision` (+ end-of-session summary)

| | |
|---|---|
| Layer | Focus (`FocusLayout`: no nav, no update toast) |
| Code | [ReviewPage.tsx](../../src/features/review/ReviewPage.tsx), [ReviewSummary.tsx](../../src/features/review/ReviewSummary.tsx), [session.ts](../../src/features/review/session.ts), [ItemSheet.tsx](../../src/features/library/ItemSheet.tsx) (fiche drawer) |
| Moment | Consolidate: the core of "make it stick" |

## Goal

The spaced-repetition session: show each card's question, let the learner recall, reveal, self-rate, and let
the scheduler (FSRS) decide when it comes back. Short daily sessions, interrupted and resumed freely.

## For the learner

- **Active recall**: only the question is shown; the answer is revealed on tap.
- **Self-rating** with three buttons (**Oublié / Hésité / Su** = FSRS again / hard / good; there's no
  "easy"); the app never grades.
- **"Je ne sais pas"**: reveals the answer without asking for a rating, rates it "again", and reassures ("Pas
  de souci : elle reviendra en fin de séance, puis bientôt."). Forgotten cards come back at the end of the
  session.
- Says the word aloud, then hears the teacher's recording (after the reveal when the Darija is the answer).
- **"Voir la fiche"** once the answer is shown (also after "Je ne sais pas"): the item's fiche, read-only, in a
  bottom sheet over the card (conjugation, examples, related words, note, audio) to understand the word, not
  just see the answer. Never before the reveal: the fiche shows both sides. The card waits underneath, still
  to be rated; Android back / ✕ "Fermer" closes the drawer, not the session.
- Ends with a summary: what was known, hesitated, forgotten, and the items to rework.

## For the teacher

- The teacher's recording is the audio played. On `fr_dj` and cloze cards it's only available **after the
  reveal** (it would give the answer away); on `dj_fr` it can play with the prompt (auto-play is a setting).
- Dictionary items show "Dictionnaire · à vérifier" on the card: the learner is reviewing something the
  teacher hasn't confirmed yet.
- Card note: the item's note + "Vu en Leçon 07."

## Modes (URL)

| URL | Mode | Content | Schedule |
|---|---|---|---|
| `/revision` | daily | due cards, then new ones up to what's left of `dailyNewLimit`, capped by "Cartes par séance" | rated normally |
| `/revision?nouvelles=N` | extra | N more new cards, only when the learner asked | rated normally |
| `/revision?situation=<id>` | practice | cards of a situation's items | due cards rated normally; cards not due **don't move** (line on screen says so) |

## Content and UX choices

- Top bar: ✕ "Quitter la révision" + progress bar.
- Card label: direction · type · Leçon N · Nouveau. Prompt labels: "Comment dire" (fr → dj), "Que veut dire"
  (dj → fr), "Complète la phrase" (cloze: sentence with one blank + French).
- Arabic follows `showArabicByDefault`; otherwise "Afficher l'arabe" after the reveal, or "Indice : afficher
  l'arabe" before it on `dj_fr` cards. Gender tag is shown with the Darija (so after the reveal on `fr_dj`).
- The card is read once and doesn't change under the learner while on screen.
- Session queue and position are stored in `localStorage` (same day only), so the session survives Android
  killing the WebView and resumes where it stopped. Ratings are written to the DB as they happen.
- **Summary** ("Séance terminée"): eyebrow "Révision du jour" / "Entraînement · <situation>", "N cartes · M
  min", stat tiles **Je savais / Hésité / Oublié** (each card counted once by its worst rating), list
  **À retravailler** (a row opens the same read-only fiche drawer, without leaving the summary), buttons **Terminer** and, when available, "Ajouter N nouvelles cartes".
- Empty session: "Rien à réviser pour l'instant" (+ "Ajouter N nouvelles cartes" if some wait) or, in
  practice mode, "Rien à tester pour cette situation" with how to fill it.

## Links

- **Arrives from:** Home hero, Pratiquer hero, desktop sidebar card, [Situation](situation.md) "Me tester sur
  cette situation".
- **Leads to:** close → Home (or back to the situation in practice mode); "Voir la fiche" and summary rows →
  [Fiche](item-detail.md) read-only in a drawer; [À demander](to-ask.md) (write only, from the drawer);
  "Ajouter N nouvelles cartes" → `/revision?nouvelles=N`.

## Notes for later

- The `darija-pedagogy` skill still names four ratings (Encore / Difficile / Bien / Facile); the UI has three.
  Align one or the other.
- *À demander* is reachable only through the fiche drawer (after the reveal), not straight from the card.
- Chips and examples in the drawer don't open other fiches (it would turn the session into browsing).
- Planned: **"Écrire en arabe"** on `fr_dj` cards ([REVIEW_WRITING_PLAN.md](../../REVIEW_WRITING_PLAN.md)) and
  an in-app Arabic keyboard ([ARABIC_KEYBOARD_PLAN.md](../../ARABIC_KEYBOARD_PLAN.md)): a visual comparison,
  never a grade. This adds an input layer (keyboard overlay) inside a focus screen.
- Closing always goes to Home (or the situation): if review is launched from more places (a lesson, a fiche),
  it should return to its caller.
