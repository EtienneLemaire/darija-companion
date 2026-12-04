# Révision — `/revision` (+ end-of-session summary)

| | |
|---|---|
| Layer | Focus (`FocusLayout`: no nav, no update toast) |
| Code | [ReviewPage.tsx](../../src/features/review/ReviewPage.tsx), [LeechPanel.tsx](../../src/features/review/LeechPanel.tsx), [ReviewSummary.tsx](../../src/features/review/ReviewSummary.tsx), [session.ts](../../src/features/review/session.ts), [ItemSheet.tsx](../../src/features/library/ItemSheet.tsx) (fiche drawer), [answerCheck.ts](../../src/domain/answerCheck.ts), [hint.ts](../../src/domain/hint.ts), [leech.ts](../../src/domain/leech.ts) |
| Moment | Consolidate: the core of "make it stick" |
| Plan | [REVIEW_V2_PLAN.md](../../REVIEW_V2_PLAN.md) (typed answer, hint, card that resists, summary, mistakes), [REVIEW_V3_PLAN.md](../../REVIEW_V3_PLAN.md) (one direction at a time, newest first, fewer repeats, "Ne plus réviser"), [REVIEW_V4_PLAN.md](../../REVIEW_V4_PLAN.md) (80 % words / 20 % verbs, "Dans une phrase") |

## Goal

The spaced-repetition session: show each card's question, let the learner recall, reveal, self-rate, and let
the scheduler (FSRS) decide when it comes back. Short daily sessions, interrupted and resumed freely.

## For the learner

- **Active recall**: only the question is shown; the answer is revealed on tap.
- **Optional typed answer** on `fr_dj` and cloze cards (the answer is Darija): field "Ta réponse en darija",
  never autofocused (the keyboard doesn't open by itself), Enter reveals. Under it: "Ou dis-le à voix haute,
  puis affiche la réponse." `dj_fr` cards keep the plain "Dis-le à voix haute" block.
- **Compared answer**: after the reveal, the typed text is aligned letter by letter with the closest accepted
  answer (main Darija, a verb's `kteb / ykteb` or `kteb`, variants — "Variante : …"), in two tile rows
  *Toi* / *Juste*. `ch = sh = x`, `kh = 5`, `q = 9`, hyphens and a schwa `e` cost nothing. Verdict *Parfait* /
  *Presque : …* / *Pas tout à fait*, with at most one teaching line on a near miss (« ou », doubled letter,
  7 / h, k / q, the 3).
- **Self-rating** with three buttons (**Oublié / Hésité / Su** = FSRS again / hard / good; no "easy"), 64 px.
  The comparison only **suggests** (a ring + "suggéré", "Suggestion entourée, à toi de choisir"): the learner
  always taps one; the suggestion never takes the focus.
- **Indice** (`fr_dj` / cloze): first letter and length (`f····` · 5 lettres, sentences: N mots), one level.
  After it "Su" is greyed out (still focusable, with a title), Hésité is suggested "avec indice", a note says
  the card will come back sooner, and the log records `hinted`. On `dj_fr`, the hint is "Indice : afficher
  l'arabe" and caps nothing.
- **"Je ne sais pas"**: reveals the answer without a comparison, rates it "again", and reassures ("Pas de
  souci : elle reviendra un peu plus loin dans la séance, puis bientôt.", or "… à ta prochaine révision." once
  it has come back twice). A forgotten card comes back after 5 other cards (or at the end of a shorter queue),
  at most twice per session; then it waits for its next review.
- **Cette carte résiste**: when a rating takes the card's lapses to 4, 8, 12… (only on a scheduled rating,
  never in "Revoir mes erreurs"), a screen offers to change approach, **three choices in view**
  ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §6.2): **Demander au prof** (primary; writes to
  *À demander* with the item, reason `leech`; "Déjà dans « À demander »" when an open question exists),
  **Ajouter une astuce** (sheet, saved as the item's note, shown after the reveal next time), **Continuer**.
  Behind **"Autres options"**: **Modifier la fiche** (item edit; the session resumes on the next card) and
  **Mettre en pause** (until the day after the next lesson, or 7 days without a lesson day; FSRS state
  untouched, no log; the re-queued copy leaves the session). Page state only: skipped if the app is killed
  there.
- **"Dans une phrase"** (word and verb cards, after the reveal, also after "Je ne sais pas"): one sentence
  linked to the item ("Mots et verbes utilisés" of the sentence; archived ones left out), drawn at random when
  the card is shown and kept while it stays on screen: the Latin Darija, the French under it, the Arabic only
  when the card shows Arabic, and the sentence's recording (never auto-played). No linked sentence, no block.
  Never before the reveal (it would give the answer away), never on sentence / cloze cards, display only (not
  tappable, no highlight of the word: "Voir la fiche" lists every example). Every mode.
- Says the word aloud, then hears the teacher's recording (after the reveal when the Darija is the answer).
- **"Voir la fiche"** once the answer is shown: the item's fiche, read-only, in a bottom sheet over the card.
  Never before the reveal. Android back / ✕ "Fermer" closes the drawer, not the session. Its footer
  **"Ne plus réviser ce mot"** / "cette phrase" archives the item (kept in Bibliothèque › Archives) and moves
  on without a rating; the toast "Retiré de la révision : …" offers **Annuler** (unarchive).
- Ends with a summary: what was known, hesitated, forgotten, tomorrow's load, the last 7 days, and the items to
  rework.

## For the teacher

- The teacher's recording is the audio played. On `fr_dj` and cloze cards it's only available **after the
  reveal**; on `dj_fr` it can play with the prompt (auto-play is a setting).
- Dictionary items show "Dictionnaire · à vérifier" on the card.
- Card note: the item's note (the learner's *astuce*) + "Vu en Leçon 07."
- Cards that resist and words to rework arrive in *À demander* with their Darija, Arabic and French, ready to
  ask: "daba (دابا) — maintenant : je n'arrive pas à la retenir, une astuce ?".

## Modes (URL)

| URL | Mode | Content | Schedule |
|---|---|---|---|
| `/revision` | daily | due cards, then new ones up to what's left of `dailyNewLimit`, capped by "Cartes par séance"; one card per item, and none of an item that already had another card rated today | rated normally |
| `/revision?nouvelles=N` | extra | N more new cards, only when the learner asked | rated normally |
| `/revision?situation=<id>` | practice | cards of a situation's items | due cards rated normally; cards not due **don't move** (line on screen says so) |
| `/revision?erreurs` | mistakes | cards rated Oublié / Hésité in the last 7 days (outside practice), most misses first, capped by "Cartes par séance" | **nothing moves**: `practice` logs only (line "Revoir mes erreurs — tes dates de révision ne changent pas."); no leech screen |

## Content and UX choices

- **Which new cards** (REVIEW_V3_PLAN.md): a new word starts with Darija → Français; its Français → Darija card
  comes once that one is learnt (interval ≥ 4 days). FR→DJ cards of words being learnt come first, then the
  newest items (latest lesson date, else the day added).
  REVIEW_V4_PLAN.md: in the daily and extra sessions, new cards are ~80 % words / 20 % verbs (`VERB_SHARE`):
  before each new-card slot a verb is due when `verbs < round(0.2 × (words + verbs + 1))`, counting today's
  introductions and the cards already picked (5 a day: word, word, verb, word, word; an extra session
  continues the split). Each type keeps the order above; when one type runs out, the other takes the slot.
  Sentences and cloze cards come only once no new word or verb is left. Due cards, practice and mistakes are
  not reshaped; the counts on Home don't change.

- Top bar: ✕ "Quitter la révision" + progress bar.
- Card label: direction · type · Leçon N · Nouveau. Prompt labels (12 px uppercase): "Comment dire",
  "Que veut dire", "Complète la phrase". Prompt 36 px.
- Actions before the reveal: **[Indice] [Je ne sais pas]**, then **Afficher la réponse** (autofocused).
- Arabic follows `showArabicByDefault`; otherwise "Afficher l'arabe" after the reveal. Gender tag is shown with
  the Darija (so after the reveal on `fr_dj`).
- The card is read once (`cardsRepo.reviewEntry`, which also carries `examples`: the item's linked live
  sentences, empty on sentence cards) and doesn't change under the learner while on screen. Typed text and hint live in the
  card's state only.
- Session queue and position are stored in `localStorage` (same day only). Ratings are written as they happen.
- **Summary** ("Séance terminée"): eyebrow "Révision du jour" / "Entraînement · <situation>" / "Revoir mes
  erreurs", "N cartes · M min", tinted stat tiles **Su / Hésité / Oublié** (each card once by its worst
  rating), a card **Demain** ("N cartes · environ M min": due by the end of tomorrow + new up to the limit) and
  **Tes 7 derniers jours** (rolling, "Auj." last, lesson days labelled "Leçon" with a ring; "N jours sur 7. Un
  jour sauté ne casse rien." — never a streak), list **À retravailler** (a row opens the read-only fiche
  drawer; its **Demander au prof** button writes "flous (فلوس) — argent : à revoir avec toi", reason `rework`, and
  turns into *Noté*), **Terminer** and, when available (not in mistakes / practice), "Ajouter N nouvelles
  cartes".
- Empty session: "Rien à réviser pour l'instant" (+ "Ajouter N nouvelles cartes"), "Rien à tester pour cette
  situation", or "Aucune erreur cette semaine".

## Links

- **Arrives from:** Home hero, Pratiquer hero, desktop sidebar card, [Situation](situation.md) "Me tester sur
  cette situation", [Pratiquer](practice.md) "Revoir mes erreurs".
- **Leads to:** close / Terminer → back to the screen the session was opened from (when opened cold: Home,
  the situation in practice mode, [Pratiquer](practice.md) in mistakes mode). "Ajouter N nouvelles cartes"
  replaces the session's history entry and always starts a new session;
  "Voir la fiche" and summary rows → [Fiche](item-detail.md) read-only in a drawer; "Modifier la fiche" →
  [Modifier](item-edit.md) (back resumes the session); [À demander](to-ask.md) (write only: drawer, "Demander
  au prof", summary rows); "Ajouter N nouvelles cartes" → `/revision?nouvelles=N`.

## Notes for later

- The `darija-pedagogy` skill still names four ratings (Encore / Difficile / Bien / Facile); the UI has three.
- Chips and examples in the drawer don't open other fiches (it would turn the session into browsing).
- Leech threshold 4, then every 4: to revisit after a few weeks. The schwa rule (`ktb` = `kteb`) to check on
  real typing.
- Planned: Arabic writing on the same field (*Latin / عربي* switch, [REVIEW_WRITING_PLAN.md](../../REVIEW_WRITING_PLAN.md)),
  reusing `answerCheck` and `AnswerTiles dir="rtl"`; an in-app Arabic keyboard
  ([ARABIC_KEYBOARD_PLAN.md](../../ARABIC_KEYBOARD_PLAN.md)).
- Closing always goes to Home (or the situation / Pratiquer): if review is launched from more places, it
  should return to its caller.
