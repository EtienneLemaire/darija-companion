# Tes premiers mots — `/pratiquer/ecriture/mots?etape=N`

| | |
|---|---|
| Layer | L3 under [Écrire l’arabe](writing.md) |
| Code | [WordsPage.tsx](../../src/features/writing/WordsPage.tsx), `itemsRepo.writableWith` |
| Moment | Consolidate |

## Goal

Write whole words with the letters of the steps so far, and see why the Arabic is shorter than the Latin.

## For the learner

- The word (Latin big, French, Arabic); "De ton carnet" when it is theirs.
- **Ce que tu entends, ce que tu écris**: sound by sound, the letter or "pas écrit" for a short vowel
  (b · a · n · t → ب · pas écrit · ن · ت), then one line on short vowels, doubled consonants and the joins.
  Notebook words show their letters only (the app doesn't split their Latin into sounds).
- A pad to copy the word, model drawn over it on compare, **À refaire / Ça va** (no rating stored).
- **Les autres mots**: tap one to write it.

## Content and UX choices

- The learner's own words first: not archived, not sentences, one word, Arabic typed or confirmed (never
  `arabicOrigin: 'suggested'`), only letters already reached. Then the steps' built-in words (dar; bant,
  bab, zit, bit; khobz, 7bib; 7lib, bzzaf, fin), short vowels written `a`.

## Links

- **Arrives from:** [Quelle lettre ?](writing-recognize.md), [S’exercer](writing-exercise.md), a finished
  step in [Écrire l’arabe](writing.md).
- **Leads to:** [Repères](writing-landmarks.md).
