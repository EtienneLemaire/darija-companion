# Writing in Arabic during review

Companion to [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). Second of three writing plans:
[ALPHABET_PLAN.md](ALPHABET_PLAN.md) → **Review writing** (this one) →
[ARABIC_KEYBOARD_PLAN.md](ARABIC_KEYBOARD_PLAN.md).

**Goal:** on a review card, the learner can type the answer in Arabic script before revealing it. When the
answer is revealed, the app shows what they wrote next to the correct Arabic, letter by letter.

> **Update after [REVIEW_V2_PLAN.md](REVIEW_V2_PLAN.md) shipped:** the review now has an optional *typed Latin*
> answer with a script-agnostic comparison core in `src/domain/answerCheck.ts` (units → Levenshtein → verdict
> → suggested rating) and the tile UI `src/ui/AnswerTiles.tsx` (`dir` prop). This plan should reuse them:
> add an Arabic unit splitter and equivalence table next to `answerCheck` instead of a separate
> `arabic/compare.ts`, render with `AnswerTiles dir="rtl"`, and make Arabic a *Latin / عربي* switch on the
> same field rather than a second button. The comparison may then *suggest* a rating like the Latin one (the
> learner still taps). §2–§4 below predate this and are to be revised.

**Decided:**
- **Optional.** A switch on the review's answer field (Latin / عربي). Ignoring it changes nothing in today's review.
- **Visual only.** The comparison never rates the card, never changes FSRS scheduling and isn't saved. The
  learner still taps Encore / Difficile / Bien / Facile.
- **Lenient.** Spelling variants that don't matter for a learner count as correct (§3.2).

**Non-goals:** grading, saving attempts or writing statistics (maybe later, §8), handwriting recognition,
writing on cloze cards (v1).

---

## 1. Which cards

The "Écrire en arabe" button appears when all of these are true:

1. The card's direction is `fr_dj` (French shown, Darija expected). This covers words, verbs and sentences.
2. The item has `darijaArabic`.
3. The Arabic isn't marked as a suggestion. Once `arabicOrigin: 'suggested'` exists
   ([ARABIC_TRANSLITERATION_PLAN.md §6](ARABIC_TRANSLITERATION_PLAN.md)), those items get no button. A guess
   must never be the answer key. Today all Arabic was typed by the learner, so nothing is excluded yet.
4. The setting is on (§5).

Not in v1:
- `dj_fr` cards (writing the Latin prompt in Arabic, i.e. transcription). It's a good exercise, but it clashes
  with the existing "Indice : afficher l'arabe".
- `cloze` cards. The Arabic of the hidden word alone isn't stored.

**Accepted answers:** the item's `darijaArabic` plus the Arabic of its variants. The comparison picks the
closest one and says "Variante : …" when it isn't the main spelling. If `cardsRepo.reviewEntry` doesn't return
variants yet, it gains `arabicAnswers: string[]` (main first).

## 2. Flow on the card ([ReviewPage.tsx](src/features/review/ReviewPage.tsx) `CardView`)

```
Before reveal                        After reveal
┌────────────────────────────┐       ┌────────────────────────────┐
│ COMMENT DIRE               │       │ COMMENT DIRE               │
│ l'argent                   │       │ l'argent                   │
│                            │       │ ─────────────────────────  │
│ ┌────────────────────────┐ │       │ l-flous                    │
│ │                 الفلوص │ │       │ ✓ Presque : 1 lettre       │
│ └────────────────────────┘ │       │ Toi   [ص][و][ل][ف][ل][ا]   │
│                            │       │ Juste [س][و][ل][ف][ل][ا]   │
│                            │       │       الفلوس               │
└────────────────────────────┘       └────────────────────────────┘
 [Je ne sais pas] [Afficher la réponse]   Tu t'en es souvenu·e ?  [Encore][…]
```

1. Before reveal, a ghost button **"✍ Écrire en arabe"** sits under the prompt.
2. Tap it → a RTL Arabic field appears in the card and gets focus. "Dis-le à voix haute" becomes
   "Écris-le, puis affiche la réponse". Phase W uses the system keyboard. The in-app keyboard replaces it in
   [ARABIC_KEYBOARD_PLAN.md](ARABIC_KEYBOARD_PLAN.md).
3. **"Afficher la réponse"**: if the field isn't empty, the comparison block appears in the answer area
   (§4), above the usual answer. **The correct Arabic is always shown in this case**, even if
   `showArabicByDefault` is off: you can't compare without it.
4. **"Je ne sais pas"**: no comparison, the normal "gave up" flow.
5. Empty field + reveal: same as today.
6. If the learner opened the field and never typed: nothing changes.

The typed text lives in `CardView` state only. A killed app loses it, which is fine (the session resumes on
the card).

## 3. The comparison (`src/domain/arabic/compare.ts`, pure)

### 3.1 Cleaning, on both sides
- Unicode NFC. Remove tashkeel (U+064B–U+065F, U+0670) and tatweel (U+0640).
- Remove punctuation (، ؟ . ! ,). Collapse whitespace. Spaces are kept as a separator token (sentences).

### 3.2 Equivalent letters, which count as correct
| Group | Letters |
|---|---|
| alif | ا أ إ آ ٱ |
| ta marbuta / ha | ة ه |
| final ya | ي ى ئ |
| waw | و ؤ |
| gaf | ڭ ك ق *only when the answer has ڭ* (informal writing) |
| lam-alif | لا and ل + ا (the same text, but the in-app keyboard has one key for it) |

An equivalent letter shows as correct (green). Under the tiles, a small line says
*"أ ≈ ا : variante acceptée"* so the learner still sees the difference.

### 3.3 Alignment
- Levenshtein alignment by character over the cleaned strings (substitution = 1, insertion = 1, deletion = 1,
  equivalent = 0). Inputs are short (a word or a sentence ≤ ~80 letters), so plain O(n·m) is fine.
- Output: a list of `{ op: 'ok' | 'equiv' | 'wrong' | 'missing' | 'extra', typed?: char, expected?: char }`.
- Verdict, shown as one line, never as a rating:
  - 0 errors → **"Parfait !"**
  - 1–2 errors, or ≤ 20 % of the letters → **"Presque : N lettre(s)"**
  - more → **"À revoir"**
- `bestMatch(typed, answers[])` runs the alignment against each accepted answer and keeps the fewest errors.

## 4. Showing the comparison (`src/ui/ArabicCompare.tsx`, presentational)

Coloured spans *inside* a shaped Arabic word can break letter joining in some WebViews, so the comparison is
shown as **letter tiles**, not as coloured text:

- **Two rows of tiles**, read right to left, aligned column by column: *Toi* (what was typed) and *Juste*
  (the answer). Each tile holds one isolated letter.
  - ok / equiv → both tiles neutral green
  - wrong → red typed tile and accent expected tile
  - missing → dashed empty tile in *Toi*, accent tile in *Juste*
  - extra → red tile in *Toi*, empty slot in *Juste*
  - a space → a narrow gap column
- Under the tiles, the correct answer **shaped normally** (`.ar`, large), so the learner sees the real word.
- Tap a red or accent tile → a small popover with the letter's name from `letters.ts` ("ṣād · s emphatique")
  and a link *"Voir dans l'alphabet"* → `/pratiquer/alphabet?lettre=sad`. Following the link leaves the session,
  which resumes from `localStorage`. The popover says so: "La révision reprendra ici."
- Long sentences: the tile rows wrap by word, never inside a word.
- Colours use the existing tokens: `--primary-tint` (ok), `--danger-bg`/`--danger-text` (wrong),
  `--accent-bg`/`--accent-text` (expected), `--border-dashed` (missing).

## 5. Setting

- `settingsSchema` gets `offerArabicWriting: z.boolean()`, `DEFAULT_SETTINGS.offerArabicWriting = true`.
  `settingsRepo.get()` already merges defaults over stored values, so no migration is needed. Settings aren't in
  the backup.
- Réglages › Révision, next to the cloze checkbox: *"Proposer d'écrire la réponse en arabe"*.

## 6. Files

```
src/domain/arabic/compare.ts            clean, equivalents, align, verdict, bestMatch
src/ui/ArabicCompare.tsx (+ .module.css) tile rows, verdict line, letter popover
src/features/review/ReviewPage.tsx      writing state in CardView, button, field, comparison in the answer
src/ui/Review.tsx                       ReviewCard: optional `writing` slot (prompt area) and `comparison` slot (answer area); new hidden text
src/data/repositories/cards.ts          reviewEntry → arabicAnswers (if variants aren't already returned)
src/domain/schemas.ts, types.ts         offerArabicWriting
src/features/settings/SettingsPage.tsx  checkbox
```

## 7. Tests

- **Unit** (`tests/unit/arabic-compare.test.ts`):
  - identical → Parfait; with tashkeel on one side → Parfait
  - `الفلوص` vs `الفلوس` → 1 wrong
  - `الفلس` vs `الفلوس` → 1 missing
  - `اكلت` vs `أكلت` → equiv, Parfait with the "variante acceptée" note
  - `خضره` vs `خضرة` → Parfait
  - sentence with a missing word → missing letters plus a gap column
  - `bestMatch` picks the variant
- **E2E** (`review.spec.ts`): fr_dj card for *l'argent* → "Écrire en arabe" → type `الفلوص` (the Playwright
  keyboard) → Afficher la réponse → "Presque : 1 lettre", one red tile → rate Bien → next card, and the rating
  went through normally. Plus: the setting off → no button.
- **On the phone**: the tiles fit on a 360 px wide screen for a 3-word sentence, and the system keyboard doesn't
  hide the reveal button (`adjustResize` already in place).

## 8. Phases

| # | Content | Done when |
|---|---|---|
| W1 | `compare.ts` + unit tests | Tests green |
| W2 | Button, field (system keyboard), comparison tiles, verdict, setting | E2E green; usable on the phone |
| W3 | Letter popover with the alphabet link | Tapping a red tile shows its name; the link opens the right letter |
| W4 | Switch the field to the in-app keyboard | See [ARABIC_KEYBOARD_PLAN.md](ARABIC_KEYBOARD_PLAN.md) |

Later ideas (not planned): writing on `dj_fr` cards (transcription), a "Écrire" practice mode that only shows
cards with Arabic, counting writing attempts in the session summary.

## 9. Risks and open questions

- **The notebook's Arabic is the answer key.** A typo in the notebook will mark the learner wrong. The
  comparison block gets a small *"Corriger l'arabe de la fiche"* link to the item's edit page. It leaves the
  session too (resumes, as above).
- **Darija has no fixed spelling** (عافاك / عفاك). Variants cover the known cases, and the result is only
  visual, so a "mistake" costs nothing.
- **Time on card**: writing makes `elapsedMs` longer in the review log. It isn't used by the scheduler today. If
  FSRS optimisation later uses it, writing cards might need a flag in the log.
