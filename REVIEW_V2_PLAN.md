# Review v2: typed answer, hint, cards that resist, end of session, mistakes before the lesson

Source design: [Révision — v2 & vtest](https://claude.ai/code/artifact/ed67a795-bc76-4e09-953b-532b6fda38bc),
page **v2 · Révision retravaillée** (6 phone screens). The **vtest · Scène du jour** page is a separate
exploration and is out of scope here.

**Goal:** make the daily review more honest and more useful between two lessons, without taking the rating
away from the learner:

| # | Design screen | What changes |
|---|---|---|
| 1 | Question — taper ou dire | An optional field to type the answer. "Dis-le à voix haute" stays the default path. |
| 2 | Réponse comparée, note suggérée | The typed answer is compared letter by letter (`flus` against `flous`). The app circles a suggested rating; the learner still taps one. |
| 3 | Indice — Hésité au plus | "Indice" shows the first letter and the length. "Su" is greyed out after a hint, so Hésité is the best possible rating. |
| 4 | Carte qui résiste | After 4 lapses the card offers "Demander au prof", "Ajouter une astuce", "Modifier la fiche" or "Mettre en pause". |
| 5 | Fin de séance | Tomorrow's load, the last 7 days with the lesson day marked (no streak to lose), an "À demander" button on each word to rework. |
| 6 | Pratiquer — avant la leçon | A "Revoir mes erreurs" session before the lesson that doesn't change any review date. |

**Decided:**
- **The learner rates, always.** The comparison and the hint only *suggest* (a ring around a button) or
  *cap* (Su disabled after a hint). Nothing is rated automatically.
- **Typing is optional.** No autofocus on the field; the keyboard never opens by itself. An empty field
  behaves exactly like today.
- **No Dexie version bump.** Every new stored field is optional and not indexed (same approach as `gender`,
  `arabicOrigin`). Zod schemas change, so backup validation follows automatically.
- **The scheduler stays the only clock.** "Revoir mes erreurs" only writes `practice` logs; "Mettre en pause"
  moves `card.due` without going through FSRS and without a review log.
- **No streak.** The 7-day dots show what was done; nothing counts consecutive days.

**Non-goals:** the *Scène du jour* page, the Practice hub redesign seen in the mock-up (situations as chips,
"dont N phrases à trous" in the hero), turning cloze cards on by default, typing on `dj_fr` cards, typing in
Arabic (that is [REVIEW_WRITING_PLAN.md](REVIEW_WRITING_PLAN.md), which will reuse this plan's comparison, §2.4).

---

## 0. Design → code mapping

The design's tokens are the design system's names; the app's tokens in
[src/styles/tokens.css](src/styles/tokens.css) have the same values under other names. Use the app's.

| Design | App |
|---|---|
| `--paper`, `--surface`, `--surface-sunken` | `--bg`, `--surface`, `--surface-sunken` |
| `--ink`, `--ink-soft`, `--muted` | `--text`, `--text-2`, `--muted` |
| `--line`, `--line-soft`, `--line-strong`, `--line-dashed` | `--border`, `--border-subtle`, `--border-input`, `--border-dashed` |
| `--teal`, `--teal-deep`, `--teal-soft`, `--teal-on-muted` | `--primary`, `--primary-strong`, `--primary-tint`, `--primary-tint-2` |
| `--saffron`, `--saffron-soft`, `--saffron-ink`, `--saffron-deep`, `--saffron-line` | `--accent-dot`, `--accent-bg`, `--accent-text`, `--accent-text-strong`, `--accent-border` |
| `--again-soft`, `--again-ink` | `--danger-bg`, `--danger-text` |
| `--radius-md / lg / xl` (12 / 16 / 24) | `--r-md`, `--r-xl`, `--r-3xl` |
| `DarijaCompanion.Button` primary / secondary / dark / inverse | `Button` `primary` / `secondary` / `dark` / `onDark` |
| `DarijaCompanion.Field` | `TextField` with `latinDarija` (turns off autocapitalise / autocorrect / spellcheck) |
| `DarijaCompanion.Chip`, `.dc-tag-progress` | `Chip` / `Badge` (accent tone) |
| `.dc-list` + `.dc-lex` | `ListGroup` + `ItemRow` |
| `.mini-btn` | `Button size="xs" variant="secondary" pill` |
| `.dc-rate` (64 px buttons) | `RatingBar` (56 px today: move to 64 px, as in the design) |

All new strings are French; they are quoted in the sections below exactly as the design writes them.

---

## 1. Data changes (no Dexie bump)

| Where | Change | Why |
|---|---|---|
| `reviewLogSchema` | `hinted: z.boolean().optional()` | Keep track of hinted ratings (explains a `hard` later; may matter if FSRS parameters are ever optimised). |
| `toAskSchema` | `itemId: id.optional()`, `reason: z.enum(['leech', 'rework']).optional()` | "Noté" state on the summary rows, "dont 1 carte qui résiste" on Pratiquer, and a link from the question to the fiche. |
| `settingsSchema` | `lessonWeekday: z.number().int().min(0).max(6).nullable()`, default `null` (= automatic) | "Avant ta leçon de jeudi", "pas avant ta prochaine leçon" (§6.1). |
| `ReviewEntry` ([cards.ts](src/data/repositories/cards.ts)) | `answers: string[]`: accepted Latin answers, main first | Typed answer comparison (§2.2). |
| `StoredSession` ([session.ts](src/features/review/session.ts)) | `mode` gains `'mistakes'` | §6.2. Stays `v: 1`: an older stored session is still valid. |

- [backup.ts](src/data/backup.ts): the `toAsk` merge (≈ line 478) remaps `categoryId`; check that item ids are
  kept as-is on import (otherwise remap `itemId` the same way).
- Unit tests: a backup with the new fields round-trips; a backup without them still imports.

---

## 2. Question and compared answer (screens 1 and 2)

### 2.1 Question screen ([ReviewPage.tsx](src/features/review/ReviewPage.tsx) `CardView`, [Review.tsx](src/ui/Review.tsx) `ReviewCard`)

```
┌──────────────────────────────┐
│ ✕  ━━━━━━━━━━━──────── 7 / 18 │
│ Français → Darija · Mot · Leçon 08
│ ┌──────────────────────────┐ │
│ │       COMMENT DIRE        │ │
│ │          argent           │ │
│ │ Ta réponse en darija      │ │
│ │ [Tape ce que tu dirais  ] │ │
│ │ Facultatif. 3, 7, 9, ch / sh sont acceptés.
│ │ 🎙 Ou dis-le à voix haute, puis affiche la réponse.
│ └──────────────────────────┘ │
│ [  Indice  ] [Je ne sais pas] │
│ [    Afficher la réponse    ] │
└──────────────────────────────┘
```

- **Which cards get the field:** `fr_dj` and `cloze` (the answer is Darija). Not `dj_fr` (the answer is
  French): those keep today's "Dis-le à voix haute, puis affiche la réponse."
- `ReviewCard` gets an optional `input?: ReactNode` slot rendered in the prompt area, under the prompt. When
  it's set, the dashed "hidden" block is replaced by the tinted line with the mic icon (`Callout`-like, primary
  tint): *"Ou dis-le à voix haute, puis affiche la réponse."* `ui/` stays presentational: the field's state
  lives in `CardView`.
- Field: `TextField` `latinDarija`, label *"Ta réponse en darija"*, placeholder *"Tape ce que tu dirais"*,
  hint *"Facultatif. 3, 7, 9, ch / sh sont acceptés."*, `enterKeyHint="done"`; Enter reveals.
- Prompt label restyled as in the design: 12 px, uppercase, `letter-spacing: .08em`; prompt 36 px.
- Actions, bottom: a row **[Indice] [Je ne sais pas]** (secondary, equal width), then **Afficher la réponse**
  (primary, `lg`, block, keeps `autoFocus`). On `dj_fr` cards the "Indice" slot is today's
  "Indice : afficher l'arabe" (only when Arabic exists and is hidden); it doesn't cap the rating (§3).
- The typed text lives in `CardView` state only (lost if Android kills the app; the session resumes on the
  card, which is fine).
- Phone keyboard: when the field has focus, "Afficher la réponse" must stay visible (Android `adjustResize`
  is in place; check the iOS PWA, where the layout may need `visualViewport` / `100dvh`).

### 2.2 The comparison (`src/domain/answerCheck.ts`, pure)

**Accepted answers** (`ReviewEntry.answers`, built in `cardsRepo.reviewEntry`):
- word / sentence: `darijaLatin`, then each variant's `darijaLatin` (the `variants` table);
- verb: the headword `kteb / ykteb`, the māḍī alone (`kteb`), then variants;
- cloze: `cloze.answer` only.

**Units.** Each side is lower-cased, accents stripped, punctuation dropped, and split into units: the
digraphs `ch sh kh gh` count as one unit, every other letter or digit is one unit, a space is a word gap.
`-`, `'` and `’` inside a word are ignored (`l-flous` = `lflous`), as in
[search-normalize.ts](src/domain/search-normalize.ts).

**Equivalent units, shown as correct:** `sh = ch = x`, `kh = 5`, `q = 9` (the conventions in the
`darija-pedagogy` skill). A schwa `e` present on one side only costs nothing either (as in
[translit/key.ts](src/domain/translit/key.ts) `lookupKey`): to confirm on real answers (§9).

**Not equivalent, counted as an error but explained:** `u` vs `ou`, a single vs doubled consonant, `h` vs
`7`, a missing `3`, `k` vs `q`/`9`.

**Alignment:** Levenshtein over units (substitution, insertion, deletion = 1; equivalent = 0). Inputs are
short, O(n·m) is fine. Output: `{ op: 'ok' | 'equiv' | 'wrong' | 'missing' | 'extra', typed?, expected? }[]`.
`bestMatch(typed, answers)` keeps the answer with the fewest errors (and says *"Variante : …"* when it isn't
the main one).

**Verdict and suggestion:**

| Errors | Line shown | Suggested rating |
|---|---|---|
| 0 | *"Parfait"* | Su |
| ≤ 2 and ≤ 25 % of the expected units | *"Presque : 1 lettre manquante"* / *"… en trop"* / *"… différente"* / *"Presque : 2 différences"* | Hésité |
| more | *"Pas tout à fait"* | Oublié |
| empty field | (no comparison block) | none |

**Explanation line** (at most one, first rule that applies), e.g. *"« ou » s'écrit avec deux lettres dans la
graphie du cours."*, *"Lettre doublée : bzzaf."*, *"7 (ح) et h sont deux sons différents."*. These rules live
next to the alignment as a small table, each with a unit test.

### 2.3 Answer screen

```
┌──────────────────────────────┐
│          COMMENT DIRE         │
│             argent            │
│ ───────────────────────────── │
│             flous             │   ← answer (primary), Arabic under it (setting)
│             فلوس              │
│ ┌──────────────────────────┐  │
│ │ Presque : 1 lettre manquante        Ta saisie │
│ │ Toi    [f][l][ ][u][s]                        │
│ │ Juste  [f][l][o][u][s]                        │
│ │ « ou » s'écrit avec deux lettres …            │
│ └──────────────────────────┘  │
│          Vu en Leçon 08.       │
│ Tu t'en es souvenu·e ?   Suggestion entourée, à toi de choisir
│ [Oublié] ((Hésité · suggéré)) [Su]                            │
└──────────────────────────────┘
```

- `ReviewCard` gets a `comparison?: ReactNode` slot, shown in the answer area between the Arabic and the note.
- New presentational `src/ui/AnswerTiles.tsx` (+ `.module.css`): verdict line (accent text for "Presque",
  primary for "Parfait", danger for "Pas tout à fait"), *"Ta saisie"* on the right, two tile rows **Toi** /
  **Juste**, the explanation line.
  - Tiles: ok / equiv → `--primary-tint` on `--primary-strong`; wrong / expected → `--accent-bg`,
    `--accent-text`, 1.5 px `--accent-border`; missing → empty dashed tile (`--border-dashed`) in *Toi*;
    extra → `--danger-bg` tile in *Toi*, empty slot in *Juste*.
  - **Wrapping:** a 360–390 px screen fits ~7 tiles of 36 px. Render each aligned column as a vertical pair
    (typed over expected) and let the pairs wrap with `flex-wrap`, breaking only at word gaps, so the two rows
    stay aligned across lines. The *Toi* / *Juste* labels sit at the start of the first line only. Tiles
    shrink to 28 px for answers longer than one line.
  - Accessible text: a visually hidden sentence ("Tu as tapé flus, la réponse est flous : il manque un o").
  - `dir` prop (`ltr` now, `rtl` for the Arabic writing plan).
- `RatingBar` gains `suggested?: Rating`, `suggestedLabel?: string` (*"suggéré"*, *"avec indice"*),
  `disabled?: Rating[]`.
  - Suggested: ring `box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--text)` and the small second line.
  - Disabled: `aria-disabled="true"`, opacity .38, click ignored, still focusable with a title explaining why.
  - The question line gets a right-hand caption *"Suggestion entourée, à toi de choisir"* when there is a
    suggestion. No autofocus on the suggested button (Enter must not accept it blindly).
- "Je ne sais pas" is unchanged (no comparison, "Continuer" rates `again`).

### 2.4 Link with [REVIEW_WRITING_PLAN.md](REVIEW_WRITING_PLAN.md)

That plan (Arabic writing, not built yet) planned its own `compare.ts` and tile UI, "visual only". With this
plan: the alignment core (units → ops → verdict) is script-agnostic and lives in `answerCheck.ts`; the Arabic
plan adds an Arabic unit splitter and its equivalence table, and reuses `AnswerTiles` with `dir="rtl"`. In the
UI, Arabic becomes a *Latin / عربي* switch on the same field rather than a second button. Update that plan's
"Decided" and §2 when this ships.

---

## 3. Hint (screen 3)

- `src/domain/hint.ts` (pure): `hintFor(answer)`:
  - word: first letter, then `·` per remaining letter, separators kept: `flous` → `f····`, `l-flous` →
    `l-·····`; caption *"5 lettres"*;
  - verb: on the māḍī (`darijaLatin`), not the `kteb / ykteb` pair;
  - sentence: first letter of the first word, every other letter dotted, spaces kept; caption *"N mots"*;
  - cloze: on `cloze.answer`.
- Shown in the prompt area as an accent pill: **Indice** `f····` *5 lettres*, with
  `aria-label="Indice : commence par f, 5 lettres"`. The "Indice" button is then disabled (one level only).
- After the reveal:
  - a neutral info line (`Callout`): *"Tu as utilisé un indice : la carte reviendra plus tôt. « Su » n'est
    pas proposé cette fois."*;
  - `RatingBar disabled={['good']}`; suggested = the comparison's suggestion capped at Hésité
    (`suggestedLabel` *"avec indice"*), or Hésité when nothing was typed.
- `cardsRepo.rate(..., { hinted: true })` writes `hinted` in the log.
- On `dj_fr` the Arabic-script hint keeps today's behaviour: no cap (it shows the same word, not a cue to its
  meaning).

---

## 4. A card that resists (screen 4)

### 4.1 When
- `src/domain/leech.ts`: `LEECH_LAPSES = 4`; `isLeechMoment(before, after)` is true when `after.lapses`
  crossed a multiple of 4 (4, 8, 12…). The design note says Anki uses 8; 4 suits one lesson a week.
- Checked in `CardView.rate()` on the `RateResult`: only when `scheduled` is true (so never in situation
  practice on a non-due card, nor in "Revoir mes erreurs"). Applies to "Je ne sais pas" too (it rates
  `again`).
- `lapses` only grows on `again` from the `review` state ([fsrsScheduler.ts](src/scheduler/fsrsScheduler.ts)),
  which is the right definition: a card that had been learnt and was forgotten.

### 4.2 Screen

Shown by `ReviewPage` after the rating has been applied to the session (so leaving to edit the fiche resumes
on the next card). Kept in page state only, not in `StoredSession`: if the app is killed on this screen, it is
simply skipped (it comes back at the next multiple of 4).

```
│ Comment dire            daba │
│ maintenant              دابا │
│ ┌ accent panel ─────────────┐ │
│ │ Cette carte résiste        │ │
│ │ 4 oublis depuis la Leçon 06. La répéter encore ne suffira
│ │ sans doute pas : change d'approche.                     │
│ │ [■ Demander au prof      ] │ │
│ │ Ajouter une astuce       › │ │
│ │ Modifier la fiche        › │ │
│ │ Mettre en pause          › │ │
│ └───────────────────────────┘ │
│ [ Continuer sans rien changer ]│
```

- Compact card (prompt left, Darija + Arabic right), then the accent panel (`--accent-bg`, title
  `--accent-text-strong`, text `--accent-text`).
- *"N oublis depuis la Leçon 06."*: the item's **first** lesson (`reviewEntry` returns the latest one today;
  add `firstLesson`). Without a lesson: *"N oublis."*
- **Demander au prof** (`Button variant="dark" size="lg" block`): `toAskRepo.add(text, undefined,
  { itemId, reason: 'leech' })` with `text` = *"daba (دابا) — maintenant : je n'arrive pas à la retenir, une
  astuce ?"* (`src/domain/askText.ts`, shared with §5). Toast *"Ajouté à « À demander »"*, then continue. If an
  open question already exists for the item: disabled, *"Déjà dans « À demander »"*.
- **Ajouter une astuce** — *"Une image, un mot français qui y ressemble"*: `BottomSheet` with a `TextArea`
  *"Ton astuce"* pre-filled with `item.notes`; saved with `itemsRepo.update(id, { notes })`. The note already
  shows on the card after the reveal, so the trick appears next time. Then continue.
- **Modifier la fiche** — *"Ajouter une phrase d'exemple"*: `navigate('/element/:id/modifier')`. The edit page
  goes back in history after saving, the review resumes from `localStorage` on the next card.
- **Mettre en pause** — *"Elle ne reviendra pas avant ta prochaine leçon"*: `cardsRepo.pauseUntil(cardId,
  nextLessonStart)` (§6.1) sets `due` and `updatedAt` only (FSRS state untouched, no review log), and a new
  `dropFromQueue(session, cardId)` removes the copy that `applyRating` re-queued at the end. Toast *"En pause
  jusqu'à jeudi"*. Only this card, not the item's other direction.
- **Continuer sans rien changer** (secondary, block).

The design also notes an invisible rule: *two new words of the same category are never introduced on the same
day*. It isn't part of this request: see §9.

---

## 5. End of session (screen 5, [ReviewSummary.tsx](src/features/review/ReviewSummary.tsx))

- Stat tiles: rename *"Je savais"* → **"Su"** (same word as the button). Tiles get a tinted background per tone,
  as in the design (`StatTile` tone → tile background; check the gallery in [UiGallery.tsx](src/features/dev/UiGallery.tsx)).
- New card under the tiles:
  - **Demain** — *"9 cartes · environ 5 min"*: `cardsRepo.forecast(day)` = cards due before the end of
    tomorrow (same filters as `dueCards`, cloze per setting) + `min(dailyNewLimit, fresh items)`, 30 s per card
    as in [ReviewHero.tsx](src/features/home/ReviewHero.tsx) (move `SECONDS_PER_CARD` to a shared place).
  - **Tes 7 derniers jours**: 7 dots, the 6 previous days + today (rolling, not Monday–Sunday). Labels are
    short weekdays (*Lun … Dim*), today is *"Auj."*; a day with a lesson (a `lessons.date` in the window) is
    labelled **"Leçon"** with a ring. Under it: *"6 jours sur 7. Un jour sauté ne casse rien."* (only the first
    sentence at 7/7). No streak anywhere.
  - Data: `cardsRepo.reviewDays(from, days)` (generalises `reviewDaysOfWeek`, which becomes a wrapper; practice
    logs count, they are practice too) and `lessonsRepo.datesBetween(from, to)`.
  - UI: new presentational `DayDots` in [Cards.tsx](src/ui/Cards.tsx) next to `WeekDots`
    (`days: { label, done, lesson, today }[]`).
- **À retravailler**: each row gets a trailing **"À demander"** mini button that adds
  *"flous (فلوس) — argent : à revoir avec toi"* with `{ itemId, reason: 'rework' }` and turns into
  *"Noté"* (disabled, check icon). A row whose item already has an open question shows *"Noté"* from the start.
  - `ItemRow` with `onClick` renders a `<button>`: a button inside it is invalid. Add an `action?: ReactNode`
    prop rendered **beside** the clickable area (wrapper `div`, row button + action), and use it here.
  - Tapping the row still opens the read-only fiche drawer.
- "Terminer" / "Ajouter N nouvelles cartes" unchanged. In "Revoir mes erreurs" mode the eyebrow is
  *"Revoir mes erreurs"* and the "Ajouter…" button is hidden.

---

## 6. Before the lesson (screen 6)

### 6.1 Lesson day (`src/domain/lessonDay.ts`, pure)
- `inferLessonWeekday(lessonDates)`: the weekday shared by at least 2 of the last 3 lessons; with one lesson,
  its weekday; otherwise `null`.
- `effectiveLessonWeekday(settings, lessonDates)`: `settings.lessonWeekday ?? inferLessonWeekday(...)`.
- `nextLessonDate(weekday, today, lessonDates)`: today if today is the lesson day and no lesson is recorded
  for today yet, else the next such weekday.
- Réglages › Révision: select *"Jour de ta leçon"*: *"Automatique (jeudi)"* / *lundi … dimanche*.
- Without a known day: the Practice section title is *"Avant ta prochaine leçon"* (no "Dans N jours" tag) and
  "Mettre en pause" pauses for 7 days (*"En pause pour 7 jours"*).

### 6.2 "Revoir mes erreurs" session
- URL `/revision?erreurs` → `SessionMode 'mistakes'`.
- `cardsRepo.mistakeCards(now)`: cards with at least one **non-practice** log rated `again` or `hard` in the
  last 7 days; archived items skipped; cloze only when enabled. Order: most misses first, then most recent;
  capped by `sessionSize`; `groupByDirection`.
- `cardsRepo.rate(..., { noSchedule: true })`: always logs with `practice: true`, never touches the card, even
  when it is due (it stays due for the daily review). Today `practice` only spares non-due cards: keep that
  behaviour for situations.
- Screen: same `CardView` (typing, hint, comparison work the same), the mode line *"Revoir mes erreurs — tes
  dates de révision ne changent pas."* (like the situation line), no leech screen. Closing goes back to
  `/pratiquer`.
- Practice logs never feed the next mistakes list (`!practice` filter), so the session doesn't reproduce itself.

### 6.3 Pratiquer ([PracticePage.tsx](src/features/practice/PracticePage.tsx))

New section right after the hero:

```
┌────────────────────────────────────────┐
│ Avant ta leçon de jeudi   [Dans 3 jours] │
│ Revoir mes erreurs                     › │
│ 11 cartes oubliées ou hésitées cette semaine. Tes dates ne changent pas.
│ ─────────────────────────────────────── │
│ À demander au prof                     › │
│ 4 questions, dont 1 carte qui résiste    │
└────────────────────────────────────────┘
```

- Tag: *"Aujourd'hui"* / *"Demain"* / *"Dans N jours"* (accent `Badge`).
- "Revoir mes erreurs" with 0 cards: disabled, subtitle *"Aucune erreur cette semaine."*
- "À demander au prof" **moves** here from "S'exprimer" (no duplicate). Subtitle: *"N questions"* plus
  *", dont N carte(s) qui résiste(nt)"* when open questions have `reason: 'leech'`; *"Rien de noté pour
  l'instant"* when empty.
- Hooks: `useMistakeCount()`, `useNextLesson()` (weekday + date + days left), and `useOpenQuestions()` (exists).
- The rest of the hub is unchanged (situations list, sections).

---

## 7. Files

```
src/domain/answerCheck.ts               units, equivalences, align, verdict, suggestion, explanations, bestMatch
src/domain/hint.ts                      hintFor
src/domain/leech.ts                     LEECH_LAPSES, isLeechMoment
src/domain/lessonDay.ts                 infer / effective weekday, nextLessonDate
src/domain/askText.ts                   question texts for "Demander au prof" and "À demander"
src/domain/schemas.ts, types.ts         reviewLog.hinted, toAsk.itemId/reason, settings.lessonWeekday
src/data/repositories/cards.ts          reviewEntry.answers/firstLesson, rate({hinted, noSchedule}), pauseUntil,
                                        mistakeCards, forecast, reviewDays
src/data/repositories/toAsk.ts          add(text, categoryId, {itemId, reason}), openForItem
src/data/repositories/lessons.ts        datesBetween
src/hooks/data.ts                       useMistakeCount, useNextLesson, useOpenQuestionItemIds
src/ui/Review.tsx (+ .module.css)       ReviewCard input/comparison slots, RatingBar suggested/disabled, 64 px
src/ui/AnswerTiles.tsx (+ .module.css)  verdict + aligned tile pairs
src/ui/Cards.tsx                        DayDots, StatTile tinted tiles
src/ui/ListGroup.tsx                    ItemRow `action`
src/features/review/ReviewPage.tsx      field, hint, comparison, leech screen, mistakes mode
src/features/review/LeechPanel.tsx      the "Cette carte résiste" screen + astuce sheet
src/features/review/ReviewSummary.tsx   Su, Demain, 7 jours, À demander buttons
src/features/review/session.ts          'mistakes' mode, dropFromQueue
src/features/practice/PracticePage.tsx  "Avant ta leçon" section
src/features/settings/SettingsPage.tsx  Jour de ta leçon
src/data/devSeed.ts                     a review card with lapses = 3 (e.g. daba) for the leech e2e
```

Docs, updated **in the same change as each screen** (CLAUDE.md rule):
- [docs/screens/review.md](docs/screens/review.md): question / answer / hint / leech / summary, modes table
  gains `/revision?erreurs`, links gain item edit and *À demander* (now written straight from the review).
- [docs/screens/practice.md](docs/screens/practice.md): new section, *À demander* moved.
- [docs/screens/to-ask.md](docs/screens/to-ask.md): two new sources (carte qui résiste, fin de séance).
- [docs/screens/settings.md](docs/screens/settings.md): *Jour de ta leçon*.
- [docs/screens/README.md](docs/screens/README.md): link graph (Pratiquer → Révision erreurs, Révision → Modifier
  la fiche) and *À demander* sources.
- `.claude/skills/darija-pedagogy/SKILL.md`: "Automatic checks can inform, not decide" stays true; add that a
  typed answer may *suggest* a rating, a hint caps it at Hésité, and leeches go to *À demander*.
- [REVIEW_WRITING_PLAN.md](REVIEW_WRITING_PLAN.md): §2.4 above.

---

## 8. Tests

**Unit**
- `answer-check.test.ts`: `flous`/`flous` → Parfait, Su; `flus`/`flous` → 1 missing `o`, Presque, the "ou"
  explanation, Hésité; `lflous`/`l-flous` and `chrab`/`shrab`, `9ahwa`/`qahwa` → Parfait; `bzaf`/`bzzaf` → 1
  missing, doubled-letter note; something unrelated → Pas tout à fait, Oublié; `bestMatch` picks a variant;
  verb `bgha` accepted for `bgha / ybghi`; sentence with a missing word; empty → no suggestion.
- `hint.test.ts`: word, hyphenated word, verb, sentence, cloze.
- `review-repo.test.ts`: leech at the 4th and 8th lapse, not the 5th, never in practice; `pauseUntil` keeps
  `schedulerState`; `rate({ noSchedule })` on a due card leaves it due and logs `practice`; `mistakeCards`
  window and `!practice` filter; `forecast`; `reviewDays` across a month boundary.
- `lesson-day.test.ts`: inference (3 Thursdays, mixed days, one lesson, none), override, lesson recorded today.
- `session`: `dropFromQueue`; a stored v1 session without the new mode still reads.
- `schemas` / `library-backup`: new optional fields round-trip; old backups import.

**E2E** (`review.spec.ts`, `loadSample()`)
- Type a wrong answer → tiles visible, ring on Hésité, rating Su still works and the next card shows.
- Indice → pill `x····`, after reveal Su is disabled.
- Leech: the seeded card with 3 lapses → *Je ne sais pas* → *Cette carte résiste* → *Demander au prof* → the
  question is on `/a-demander`.
- Summary → *À demander* on a row → *Noté*.
- Pratiquer → *Revoir mes erreurs* → mode line → finish → back on `/pratiquer`.
- `screens.spec.ts`: screenshots of question with field, compared answer, hint, leech, summary, Pratiquer.

**On the phone:** field + keyboard on a 360 px screen (Android APK and iOS PWA); tiles for a 3-word sentence;
the 64 px rating buttons.

---

## 9. Phases

| # | Content | Done when |
|---|---|---|
| R1 | `answerCheck.ts`, `hint.ts` + unit tests | Tests green |
| R2 | Field, comparison tiles, suggested rating, hint + cap, `hinted` log, review spec | E2E green; usable on the phone |
| R3 | Leech screen: À demander (`toAsk.itemId/reason`), astuce sheet, edit, pause (needs R5's lesson day, or 7 days until then) | Leech e2e green |
| R4 | Summary: Su, Demain, 7 derniers jours, À demander buttons, `ItemRow action` | Screenshots match the design |
| R5 | Lesson day + setting, `mistakeCards`, `noSchedule`, `/revision?erreurs`, Pratiquer section | E2E green |

R1 → R2 are one coherent ship; R3–R5 are independent of each other once R2 is in.

## 10. Open questions

1. **Astuce = `item.notes`?** Simplest and already shown after the reveal. A separate `mnemonic` field would
   let it show differently (e.g. before the reveal as a cue, which would then need to cap at Hésité too).
   Proposed: `notes`.
2. **Pause one card or the whole item?** Proposed: the card (the design says *cette carte*).
3. **Threshold 4, then every 4?** To revisit after a few weeks of real use.
4. **"Cette semaine" = last 7 days or since the last lesson?** Proposed: last 7 days (simple, always the same
   size). "Since the last lesson" would match the lesson rhythm better.
5. **Schwa `e` free?** `ktb` for `kteb` as Parfait. Proposed yes, check on real typing.
6. **Design notes not in this request** (separate decisions): cloze cards on by default (existing sentences
   would need `ensureClozeCards` on first launch), never introducing two new words of the same category on the
   same day (`buildQueue`), "dont N phrases à trous" in the hero, situations as chips on Pratiquer.
