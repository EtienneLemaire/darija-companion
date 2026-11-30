# Écoute et répète — `/pratiquer/prononciation`

| | |
|---|---|
| Layer | Focus (`FocusLayout`), four states on one route: start → round → feedback → summary |
| Code | [PronunciationPage.tsx](../../src/features/pronunciation/PronunciationPage.tsx), [Game.tsx](../../src/features/pronunciation/Game.tsx), [Feedback.tsx](../../src/features/pronunciation/Feedback.tsx), [Summary.tsx](../../src/features/pronunciation/Summary.tsx), [CompareCard.tsx](../../src/features/pronunciation/CompareCard.tsx) · plan: [PRONUNCIATION_PLAN.md](../../PRONUNCIATION_PLAN.md) |
| Moment | Consolidate (say it aloud), Feed the next lesson |

## Goal

Make the learner **say words aloud after the teacher's recording**, and give measurable, limited feedback:
rhythm, doubled consonants, syllable count. Experimental. Never touches the review schedule.

## For the learner

- Listens to the teacher, repeats, sees their take next to the teacher's as syllable strips.
- Gets short French hints on what differed ("trop vite", a consonant not held, a slipped "e": `kteb`, not
  `keteb`), up to 4 tries per item in game mode, 8 items per series.
- Is told plainly what isn't judged: "Je ne juge pas les sons eux-mêmes (ع ح ق, kh…) : écoute aussi la
  différence."
- Chooses what to practise: Tout / Dernière leçon (only if it has recordings) / Mots / Phrases.

## For the teacher

- **Only the teacher's recordings are used**: the entry in Pratiquer is disabled until the teacher has
  recorded items ("Fais enregistrer des mots par ton prof pour commencer."). The learner's takes stay in
  memory, are never saved and never exported.
- Items not managed after 4 tries: "On le garde pour plus tard" + **"À demander au prof"** (preview of the
  question with what differed). The summary offers the same per item, so the teacher can model it at the
  next lesson.

## Content and UX choices

- **Start**: back to Pratiquer, badge "Expérimental", title, one-line promise, **Critères** card (the three
  measured things), filter chips, count ("8 éléments · jusqu'à 4 essais chacun"), **"Commencer"**, "Le micro
  reste ouvert pendant la série, puis se ferme." The mic opens once at Commencer, closes on the summary, on
  leaving and when the app goes to the background.
- **Round**: ✕ / series progress "3 / 8" / ⓘ (Critères sheet). Item headword (+ Arabic if shown by default),
  teacher and learner strips with a playhead, attempt dots "Essai 2 sur 4", a central control that goes
  "Ton prof parle" → mic "À toi · 0:02" (auto-stop: "Je m'arrête tout seul quand tu as fini") → "Je compare…",
  plus "Réécouter" and "Passer".
- **Feedback**: success hero or numbered findings, a "Conseil" line, replay teacher / self / both, retry,
  next, skip.
- **Summary** ("Série terminée"): "5 / 8" in game mode (or "8 éléments écoutés" in compare mode), a lead
  ("5 sur 8 comme le prof. 3 du premier coup. 3 à garder pour la prochaine leçon."), one row per item with
  dots and "À demander", **Terminer** / **Encore une série**.
- **Two modes, chosen by calibration**: "game" (pass / retry) only when a check is calibrated to block a
  round (`hasBlockingCheck()`); otherwise "compare" (listen and compare, no pass/fail). Today's thresholds
  are still the plan's uncalibrated starting values.
- History of results is in `localStorage` only (used to pick items).

## States

- No microphone (unsupported or denied): Commencer disabled / alert with the denial message; mid-series mic
  error → "Réessayer".
- No recording for the chosen filter: "Aucun enregistrement pour ce choix."

## Links

- **Arrives from:** [Pratiquer](practice.md) "Écoute et répète".
- **Leads to:** close → back to the screen it was opened from (Pratiquer when opened cold); [À demander](to-ask.md) (write).
- **Depends on:** recordings made in [Ajout rapide](quick-add.md) / [Modifier](item-edit.md); calibration in
  [`/dev/prononciation`](dev-tools.md).

## Notes for later

- Not reachable from a fiche or a lesson ("practise this word / this lesson's words aloud").
- Closing always returns to Pratiquer.
- If "recordings to make with the teacher" becomes a screen, it feeds this one directly.
