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
- When it isn't a pass, is told **where** it moves away from the teacher ("vers le début / le milieu / la fin") and can
  replay just that passage, teacher then self. The ear finds *what* differs; no letter is named.
- Can always hear both versions one after the other ("Les deux").
- Is told plainly what can slip through: a single different letter (ح said h), a doubled consonant too short.
- Chooses what to practise: Tout / Dernière leçon (only if it has recordings) / Mots / Phrases.

## For the teacher

- **The notebook's recordings come first**, by the teacher or another native speaker (the screen says "prof" for
  both). A word of the Moroccan Vocabulaire de départ without one uses its bundled voice (Lingua Libre), and the
  round then names the speaker ("Fenakhay parle"). With neither: the entry in Pratiquer is disabled until there is a recording ("Fais enregistrer des mots par ton prof ou un natif
  pour commencer."). The learner's takes stay in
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
  "Ton prof parle" (or the speaker's name) → mic "À toi · 0:02" (auto-stop: "Je m'arrête tout seul quand tu as fini") → "Je compare…",
  plus "Réécouter" and "Passer".
- **Feedback**: success hero or one short message, the closeness meter (pass mark, previous try), a "Conseil"
  line on speed only (never blocks), replay teacher / self / both, retry, next, skip. When the
  difference is mostly in one place, the message says where and offers **"Écouter ce passage : prof, puis moi"**
  (0.3 s of each); when the whole word is off, it says nothing about the place. Measured: the passage is the right one
  94 % of the time on altered clean words, less on real mistakes, so it's worded as a lead ("surtout vers").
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
