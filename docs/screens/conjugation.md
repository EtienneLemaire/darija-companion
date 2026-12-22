# Conjugaison — `/pratiquer/conjugaison`

| | |
|---|---|
| Layer | Focus (`FocusLayout`), two states on one route: series → summary |
| Code | [ConjugationPage.tsx](../../src/features/practice/ConjugationPage.tsx), [conjugationPractice.ts](../../src/domain/conjugationPractice.ts) (questions, series, comparison), [conjugationHistory.ts](../../src/platform/conjugationHistory.ts) |
| Moment | Consolidate (use the verb tables), Feed the next lesson |

## Goal

Find the right form of a verb for a person and a tense, instead of only reading its table on the
[fiche](item-detail.md). Never touches the review schedule.

## For the learner

- One question at a time: the verb in French, the person ("nous · 7na"), the tense ("inaccompli (présent)").
  Says it aloud or types it, reveals, rates themselves (Oublié / Hésité / Su).
- **Indice**: the `howa` form, the base the others are built on. After it, "Su" is greyed out, as in the review.
- **Je ne sais pas**: reveals and counts as forgotten. A forgotten form comes back once, at the end.
- After the reveal, the prefix and ending are coloured as on the fiche, with "Base (howa) : kteb" to compare.
- The typed answer is compared letter by letter and only *suggests* a rating.

## For the teacher

- **Only the forms saved in the notebook are asked**; the app never builds one. The teacher's spelling is the
  answer.
- **"Demander au prof"** on each form after the reveal and in the summary: « Conjugaison : kteb — écrire, 7na,
  accompli : ktebna ? », with "(ma version : …)" when the typed answer differed.

## Content and UX choices

- **French infinitive + person, not a conjugated French verb** ("écrire · nous", not "nous écrivons"): the
  notebook usually has the bare inaccompli (`nketbou`), while "nous écrivons" is `kanketbou` in everyday
  Moroccan.
- **`howa` is never asked**: it is the dictionary form, already learnt on the verb's cards. `nta` / `nti` are one
  question when their forms are identical.
- **Which verbs**: those in a lesson or already started in the review. When there is none, every verb with
  forms (a notebook with only the Vocabulaire de départ).
- **Which forms**: 8 per series, shared between the verbs, not the same verb twice in a row when possible.
  Forgotten first, then hesitated, never asked, and known (oldest first). The last rating of each form is kept in
  `localStorage` (`darija.conjugation.v1`, not in backups) for this choice only: no due date.
- **Another person's form is never "Presque"**, even one letter away: "C'est la forme de ntouma".
- `ka-` / `ta-` are accepted when the notebook has the bare form, and the other way round, with a line saying so.
- Starts at once: no start screen, no tense or verb filter, no setting.
- Arabic only when it is shown by default, after the reveal.
- **Summary**: "5 formes sues sur 6" (first ratings), "À retravailler", **Terminer** / **Encore une série**.

## States

- Loading: empty screen.
- No verb with a form other than `howa`: the Pratiquer row is greyed; opened directly, "Pas encore de formes à
  pratiquer" says how to add some.
- The series lives in the page only: leaving drops it (ratings already given are kept).

## Links

- **Arrives from:** [Pratiquer](practice.md) "Conjugaison".
- **Leads to:** close / Terminer → back to the screen it was opened from (Pratiquer when opened cold);
  [À demander](to-ask.md) (write).

## Notes for later

- Not reachable from a verb's fiche ("m'exercer sur ce verbe").
- Forms have no recording, so there is nothing to listen to after the reveal.
- A next step is the form inside a sentence (`bghit n…`, `ghadi n…`), from the learner's own sentences.
