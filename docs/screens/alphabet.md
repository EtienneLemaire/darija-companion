# Alphabet arabe — `/pratiquer/alphabet` (+ letter fiche)

| | |
|---|---|
| Layer | L2 under "Pratiquer"; letter fiche = local overlay (bottom sheet on phone, side panel ≥ 900 px), open letter in the URL `?lettre=ayn` |
| Code | [AlphabetPage.tsx](../../src/features/alphabet/AlphabetPage.tsx), [LetterSheet.tsx](../../src/features/alphabet/LetterSheet.tsx), [letters.ts](../../src/domain/arabic/letters.ts), [letterAudio.ts](../../src/features/alphabet/letterAudio.ts) (names recorded in `src/assets/letters/<id>.webm`) |
| Moment | Consolidate (script, optional) |

## Goal

Learn the Arabic letters **while using them**: the whole alphabet on one screen, each letter's four forms,
and the learner's own words that contain it.

## For the learner

- Sees all 28 letters in order, read right to left, plus the letters used for Darija (e.g. gāf, "souvent ك ou
  ق") and the signs (not counted among the 28).
- Switches the form shown on the whole grid: Isolée / Début / Milieu / Fin, with visual cues: grey = the form
  doesn't change here, frame = only the dots distinguish it.
- Hears a letter's name when tapping its tile, and again with **"Écouter le nom"** in the fiche. Letters
  without a recording (tā marbūṭa, alif maqṣūra, hamza) have no button and stay silent.
- Opens a letter: its name, Latin equivalent, forms, joining rule ("Ne s'attache jamais à la lettre
  suivante"), family (same shape, different dots), hamza seats, and **"Dans ton carnet"**: up to 6 of their
  words with the letter highlighted, filterable by form.

## For the teacher

Indirect: the notebook examples are the teacher's words in the teacher's spelling, so script practice
reinforces the course rather than generic vocabulary.

## Content and UX choices

- Phone: back "Pratiquer", title, segmented form switch (Fin · Milieu · Début · Isolée, laid out right to
  left), a hint that changes with the form, then three sections (28 letters / Lettres du darija / Signes).
  Tap a tile → bottom sheet.
- Desktop: grid + permanent side panel (ʿayn open by default); two sections (base / "Darija et signes").
- The open letter is in the URL so other screens can link to a letter. On the phone, opening a letter is its
  own history entry: Back, ✕ "Fermer", the backdrop and Escape all close it the same way, and the next Back
  leaves the alphabet. Switching letter inside the sheet replaces the entry.
- Letter names are bundled clips (one per letter id, recorded with the dev *Studio alphabet*), precached
  by the service worker so they play offline. Opening a fiche from the URL doesn't play anything: only a tap
  on a tile does.
- No exercise and no scheduling here: reference + discovery.

## Links

- **Arrives from:** [Pratiquer](practice.md).
- **Leads to:** [Fiche](item-detail.md) (examples), other letters (family chips).
- **Could be linked to from:** any screen via `/pratiquer/alphabet?lettre=<id>` (none does yet).

## Notes for later

- No *À demander* exit, unlike the number fiche.
- Planned writing features ([REVIEW_WRITING_PLAN.md](../../REVIEW_WRITING_PLAN.md),
  [ARABIC_KEYBOARD_PLAN.md](../../ARABIC_KEYBOARD_PLAN.md)) reuse this order and the letter names; the keyboard's
  long-press shows the same name and forms. A link from a mistaken letter in review writing to its fiche here
  is a natural connection.
- Lives under "Écriture" in Pratiquer, but it's reference material, like Nombres and the dictionary.
