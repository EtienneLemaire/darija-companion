# Écoute et répète — `/pratiquer/prononciation`

| | |
|---|---|
| Layer | Focus (`FocusLayout`), four states on one route: start → round → feedback → summary |
| Code | [PronunciationPage.tsx](../../src/features/pronunciation/PronunciationPage.tsx), [Game.tsx](../../src/features/pronunciation/Game.tsx), [Feedback.tsx](../../src/features/pronunciation/Feedback.tsx), [Summary.tsx](../../src/features/pronunciation/Summary.tsx), [CompareCard.tsx](../../src/features/pronunciation/CompareCard.tsx) · plan: [PRONUNCIATION_PLAN.md](../../PRONUNCIATION_PLAN.md) |
| Moment | Consolidate (say it aloud), Feed the next lesson |

## Goal

Make the learner **say words aloud after the teacher's recording**, and say whether it
**sounds like the teacher**. Experimental. Never touches the review schedule.

## For the learner

- Listens to the teacher, repeats, sees how close it sounds on a meter: "Comme le prof", "Presque" or "Pas
  encore", with the previous try marked to see the progress. Up to 4 tries per item, 8 items per series.
- Can always hear both versions one after the other ("Les deux"): the ear finds *what* differs.
- Is told plainly what can slip through: a single different letter (ح said h), a doubled consonant too short.
- Chooses what to practise: Tout / Dernière leçon (only if it has recordings) / Mots / Phrases.

## For the teacher

- **Only the teacher's recordings are used**: the entry in Pratiquer is disabled until the teacher has
  recorded items ("Fais enregistrer des mots par ton prof pour commencer."). The learner's takes stay in
  memory, are never saved and never exported.
- Items not managed after 4 tries: "On le garde pour plus tard" + **"À demander au prof"** (preview of the
  question). The summary offers the same per item, so the teacher can model it at the
  next lesson.

## Content and UX choices

- **Start**: back to Pratiquer, badge "Expérimental", title, one-line promise, **Ce que je compare** card (what
  is compared, what can slip through), filter chips, count ("8 éléments · jusqu'à 4 essais chacun"), **"Commencer"**, "Le micro
  reste ouvert pendant la série, puis se ferme." The mic opens once at Commencer, closes on the summary, on
  leaving and when the app goes to the background.
- **Round**: ✕ / series progress "3 / 8" / ⓘ (Critères sheet, same text). Item headword (+ Arabic if shown by default),
  teacher and learner strips with a playhead, attempt dots "Essai 2 sur 4", a central control that goes
  "Ton prof parle" → mic "À toi · 0:02" (auto-stop: "Je m'arrête tout seul quand tu as fini") → "Je compare…",
  plus "Réécouter" and "Passer".
- **Feedback**: success hero or one short message, the closeness meter (pass mark, previous try), a "Conseil"
  line on speed only (never blocks), replay teacher / self / both, retry, next, skip. It never says *where* the
  difference is: measured, that was right only half the time.
- **Summary** ("Série terminée"): "5 / 8" in game mode (or "8 éléments écoutés" in compare mode), a lead
  ("5 sur 8 comme le prof. 3 du premier coup. 3 à garder pour la prochaine leçon."), one row per item with
  dots and "À demander", **Terminer** / **Encore une série**.
- **Two modes**: "game" (pass / retry), and "compare" (listen and compare, no pass/fail) when the device can't
  run the speech model. It loads while the learner reads the start screen.
- History of results is in `localStorage` only (used to pick items).

## States

- No microphone (unsupported or denied): Commencer disabled / alert with the denial message; mid-series mic
  error → "Réessayer".
- No recording for the chosen filter: "Aucun enregistrement pour ce choix."

## Links

- **Arrives from:** [Pratiquer](practice.md) "Écoute et répète".
- **Leads to:** close → back to the screen it was opened from (Pratiquer when opened cold); [À demander](to-ask.md) (write).
- **Depends on:** recordings made in [Ajout rapide](quick-add.md) / [Modifier](item-edit.md); thresholds checked in
  [`/dev/prononciation`](dev-tools.md).

## Notes for later

- Not reachable from a fiche or a lesson ("practise this word / this lesson's words aloud").
- Closing always returns to Pratiquer.
- If "recordings to make with the teacher" becomes a screen, it feeds this one directly.
