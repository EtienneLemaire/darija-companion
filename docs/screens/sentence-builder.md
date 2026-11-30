# Constructeur de phrases — `/pratiquer/constructeur`

| | |
|---|---|
| Layer | L2 under "Pratiquer" |
| Code | [SentenceBuilderPage.tsx](../../src/features/practice/SentenceBuilderPage.tsx), [templates.ts](../../src/domain/templates.ts) |
| Moment | Consolidate (reuse words), Feed the next lesson |

## Goal

Make the learner **produce** new sentences with the words they know, through a fixed frame ("Je veux ___",
"Je vais ___", "Où est ___ ?", "J'ai ___", "Tu peux me donner ___ ?"), then compare with sentences the
teacher validated.

## For the learner

- Picks a frame and a known word; sees the French intention ("Comment dire : Je veux du pain").
- Assembles the Darija themselves, typing or tapping chips of known words.
- Compares their version with saved examples, especially those using the chosen word.
- Sends their attempt to the teacher when unsure.

## For the teacher

- **"Demander au prof de vérifier"** adds "Comment dire « … » ? (ma version : …)" to *À demander*: the learner
  brings an actual attempt for the teacher to correct.
- Examples show "Pas encore vérifiée par le prof" when not validated; the page says plainly that nothing is
  corrected automatically.

## Content and UX choices

Three numbered steps on one page:

1. **Modèle** — radio chips of the templates.
2. **Slot** (label from the template, e.g. "une chose") — `ItemPicker` over words and verbs, plus up to 12
   chips of known words (reviewed items first). The French intention updates live.
3. **En darija** — "Ma phrase" field + chips of known Darija words (the chosen word first) to append. Button
   **"Voir les exemples enregistrés"**.

After reveal: "Ta version", then examples matching the template (badge "avec « … »" when they use the word),
or "Aucune phrase « … » enregistrée pour l'instant", then the ask button.

Nothing is generated or graded; the builder only shows the learner's own saved sentences.

## Links

- **Arrives from:** [Pratiquer](practice.md).
- **Leads to:** [Fiche](item-detail.md) (examples), [À demander](to-ask.md) (write).

## Notes for later

- No way to save the learner's sentence as a new item (it would go through Quick Add, as "à vérifier").
- Templates are a fixed list in code; more frames (negation `ma … sh`, `3ndi`, `kayn`) would fit the
  pedagogy notes.
