---
name: darija-pedagogy
description: Learning-design rules for building teaching features in the Darija Companion app — how Darija is shown (Latin first, Arabic optional, French gloss without article), how verbs are presented (māḍī / muḍāriʿ dictionary form), how repetition is scheduled (hour / day / week), and which exercise types and content fit a French speaker who has one lesson a week with a teacher. Use this skill whenever you add or change a feature meant to help the user learn or remember: review cards and their directions, exercises (quiz, cloze, sentence builder, situations, writing, keyboard, alphabet), how items, verbs or sentences are displayed, pronunciation and audio recordings, sample/seed content, lesson flows, the "À demander" list, review settings or scheduling — even if the request doesn't mention pedagogy.
---

# Darija pedagogy for app features

The app is not the teacher. The learner (a French speaker) has **one lesson a week with a human teacher**;
the app is the notebook and the practice between lessons. Every learning feature should help with one of
three things:

1. **Capture** what the teacher taught, fast, right after the lesson.
2. **Make it stick** through spaced repetition and active practice during the week.
3. **Feed the next lesson**: collect doubts and things the learner couldn't say (the *À demander* list).

A feature that adds a lot of new material on its own, or that replaces the teacher's version with the app's,
works against this. The teacher's words and spellings are the reference; the app never overrides them
(this is why Arabic suggestions are marked `arabicOrigin: 'suggested'` and never become an answer key).

Read the plan for the area you touch ([IMPLEMENTATION_PLAN.md](../../../IMPLEMENTATION_PLAN.md) and the
`*_PLAN.md` files). This skill gives the learning reasons behind them and the rules for new features.

## How Darija is shown

**Latin Darija is the primary form** (`darijaLatin`, required). It's how the learner learns and types words, so
it's the one shown big, the one asked for in `fr_dj` cards, and the one searched. **Arabic script**
(`darijaArabic`) is valuable but optional: show it secondary, never require it to create or review an item,
and respect the `showArabicByDefault` setting. A feature that only works with Arabic must degrade gracefully
when it's missing (hide itself, as the review-writing plan does).

Latin conventions used across the app (keep new content and parsing consistent with them):
`3` ع, `7` ح, `q` ق (accept `9`), `kh` خ (accept `5`), `gh` غ, `sh` ش (accept `ch`, `x`), `ou`, doubled
consonants written double. Matching and search may normalise these (see `src/domain/search-normalize.ts`
and `src/domain/translit/key.ts`); stored and displayed text is never rewritten.

**No article, on either side.** A word is shown and stored bare: `mdrasa — école`, not
`al-mdrasa — l'école`. The article belongs to sentences. When generating, seeding or suggesting content, strip
French `le / la / l' / les / un / une` from word glosses and the Darija article from words. Sentences keep
their articles, of course.

**The Darija article is written `al-`**, as the learner is taught: `al-khobz`, `al-flous`, `Win al-mafta7 ?`.
Before a sun letter it assimilates and is written `a` + the doubled letter: `ad-dar`, `as-sba7`, `ash-shta`,
`at-tnin` (sun letters: t, d, r, z, s, sh, n, j and the emphatics). The `a` is the helping vowel (the alif of
ال); the learner writes it `a`, since Arabic has no `e`, though many teachers write `ed-dar`. Content written
by Claude uses this spelling, never `l-flous` or `d-dar`. Matching, duplicate checks and typed answers still
accept the other spellings (`l-flous` ≡ `al-flous` ≡ `flous`; `ad-dar` ≡ `ed-dar` ≡ `d-dar` ≡ `dar`).

Irregular plurals are worth showing when known (`ktab`, pl. `ktoub`), usually in `notes` or as a variant.

### Verbs: dictionary form

A verb is presented like in an Arabic dictionary, with two forms in the 3rd person masculine singular:

- **al-māḍī** — past, "he did": `kteb` (app tense `accompli`, person `howa`)
- **al-muḍāriʿ** — present / imperfect, "he does": `ykteb` (app tense `inaccompli`, person `howa`)

Display: **`kteb / ykteb` — écrire**. The French gloss is the infinitive. Wherever a verb appears as a
headword (library row, item page, card prompt or answer, picker), show this pair when both forms exist, and
fall back to `darijaLatin` alone otherwise. The full conjugation table (`ConjugationTable`) is detail, shown
on demand, not on the card.

When a feature explains verb use, the minimum is: everyday present adds `ka-` / `ta-` (`kaykteb`), the bare
muḍāriʿ follows `bgha`, `khass`… (`bghit nkteb`), and the future adds `ghadi` (`ghadi ykteb`).

## Repetition

The learning rule: **review within the hour, after a day, after a week**, then at growing intervals. Each
review just before forgetting makes the memory last much longer.

- The scheduler (`src/scheduler`, ts-fsrs behind the `Scheduler` interface) is the single source of when a
  card is due. A new feature that wants to "repeat" something creates or rates cards; it doesn't run its own
  timer or calendar.
- One 10-minute learning step, then FSRS takes over ("Su" on a new card → ~2 days). The "within the hour"
  review relies on the learner doing a session right after capturing the lesson, so features around lesson
  capture should invite a first review immediately ("Réviser les mots de cette leçon").
- **One direction of a word at a time** ([REVIEW_V3_PLAN.md](../../../REVIEW_V3_PLAN.md)): a new word starts
  with DJ→FR, its FR→DJ card comes once DJ→FR is learnt; one card per item per day. New cards: words being
  learnt first, then the newest (latest lesson). An "Oublié" card comes back at most twice in a session.
- **New cards are ~80 % words / 20 % verbs** ([REVIEW_V4_PLAN.md](../../../REVIEW_V4_PLAN.md)), across the
  day's sessions (5 a day: word, word, verb, word, word), so verbs of older lessons aren't stuck behind
  the newest words; sentences are introduced only once no new word or verb is left. They mostly reach the
  learner as **"Dans une phrase"**: after the reveal of a word or verb card, one sentence linked to it
  (never before: it would give the answer away). A sentence shows there only once the learner linked it.
- The learner chooses what's worth learning: "Ne plus réviser ce mot" (fiche drawer in review) archives an
  item. Don't add features that push items the learner set aside back into review.
- Practice that isn't a real review (situations, extra drills) only logs, it doesn't reschedule — keep it
  that way so extra practice doesn't distort the schedule.
- Limit new material: `dailyNewLimit` (default 5) protects the learner from a pile of due cards. Due reviews
  come before new items. A feature should never bypass this limit silently.
- The weekly rhythm is the lesson: day 0 capture + first review, day 1 review, short daily sessions, and just
  before the next lesson a quick recap plus the *À demander* list. Home-screen features should support this
  rhythm (e.g. surface "this week's lesson" words and open questions before the lesson day).

## Exercise types and what they're for

Prefer **active recall**: ask before showing. Producing a word (`fr_dj`) is harder and more useful for
speaking than recognising it (`dj_fr`); both directions exist because they are separate memories.

| Exercise | Purpose | Notes |
|---|---|---|
| Flashcard `fr_dj` / `dj_fr` | Core memory | Prompt shows only the question; answer revealed by tap; learner self-rates |
| Cloze | Words in context | One hidden word per known sentence |
| Sentence builder | Reuse words in new sentences | Frame + slot (`Bghit ___`), built from the learner's own items |
| Conjugation | Say the right person of a known verb | Verb + person + tense, saved forms only, `howa` is the hint and never asked; self-rated, no schedule |
| Situations | Chunks for real scenes (café, souk, taxi, directions, family) | Phrases > lone words; a short dialogue is the end goal |
| Writing in Arabic | Optional script practice | Visual comparison only, never grades the card |
| Alphabet / keyboard | Learn letters while using them | Letter names and forms from `src/domain/arabic/letters.ts` |

Guidelines for any new exercise:
- **Use the learner's own notebook first.** Words they met in class are the ones worth practising; generic
  content is a fallback (and a seed for an empty base).
- **Phrases and chunks matter** (`3afak`, `bshal hadi?`, `ma fhemtsh`). Sentences deserve to be first-class,
  not an afterthought to words.
- **Say it aloud.** Prompts like *« Dis-le à voix haute »* stay, with or without a recording: the learner
  speaks first, then listens to the reference (see *Pronunciation and audio* below). Don't add features that
  claim to judge more than was measured.
- **Feedback is short, kind and in French.** Show the right form, what differed, and bring the item back
  later rather than lecturing.
- **Self-rating stays with the learner** (the app shows Oublié / Hésité / Su). Automatic checks can inform,
  not decide: a typed answer compared with the answer may only *suggest* a rating (a ring around a button), a
  hint *caps* it at Hésité (Su greyed out), and nothing is ever rated for the learner.
- **A card that keeps being forgotten needs another approach, not more repetition**: after 4 lapses the review
  offers to ask the teacher (*À demander*), add a trick, edit the fiche or pause the card until the lesson.
- **Every exercise has an exit to *À demander*** when the learner meets a doubt ("je ne sais pas comment on
  dit…"), so the doubt reaches the teacher.

## Pronunciation and audio

Items can carry one recording of the right pronunciation ([AUDIO_PLAN.md](../../../AUDIO_PLAN.md)). The
learning rules behind it:

- **A native speaker's voice is the reference**: the teacher, or any native of the variety being learnt (family,
  friend, neighbour). The easiest is handing the phone to one of them. Encourage that in the UI (*« Idéalement,
  fais-la enregistrer par ton prof ou un natif. »*); never present the learner's own take as the model.
- **Published native recordings are allowed, as a stand-in.** Only real people saying that very word in Darija
  (not MSA), as a clean single take, in the same variety as the item (Moroccan or Algerian), with a licence that
  allows it and the speaker credited. The UI says whose voice it is and where they're from when known. It never
  replaces a recording the learner made, and theirs replaces it. Unsure of the word or the variety: leave it out.
- **No generated audio.** No text-to-speech: it would be MSA-flavoured and teach sounds nobody makes.
- **Audio is optional everywhere.** An item without a recording works exactly as before; no exercise or card may
  require one, and features that use audio hide themselves when there is none.
- **Active recall before listening.** On a card whose answer is the Darija (`fr_dj`, `cloze`), the recording
  is only available after the reveal, otherwise it gives the answer away. On a card whose prompt is the Darija
  (`dj_fr`), it may play with the prompt. Flow: say it → reveal → listen → self-rate.
- **Listening to the learner is limited to what was measured.** *Écoute et répète* compares the sounds of
  the learner's take with the teacher's clip, with a small speech model on the device (no transcription). It
  says « comme le prof », « presque » or « pas encore »; it never rates a card, never touches the schedule,
  and self-rating on cards stays with the learner. It says plainly that one wrong letter can slip through,
  and never names a letter: it only replays the passage that differs most, as a lead. Any new check needs numbers on real recordings first
  ([PRONUNCIATION_PLAN.md](../../../PRONUNCIATION_PLAN.md) §12). Learner takes stay in memory: never stored,
  never exported.
- **Don't cut sounds.** Automatic trimming keeps generous margins: Darija endings are often quiet (final `h`,
  `7`, `3`, unreleased stops), and a clipped ending teaches a wrong form.
- **Shared recordings are someone's voice.** A notebook shared with other learners carries the voice of
  the teacher or another native; the UI reminds the learner to ask them first. Shared content arrives as new cards through
  `dailyNewLimit`, never with the sender's review state.

## Content written by Claude (seed, examples, templates, suggestions)

Darija varies by region and Claude knows Modern Standard Arabic far better, so MSA words leak in easily.

- Use everyday Moroccan words; never present an MSA word as Darija.
- Content that ships in the app (seeds, templates, examples) should be frequent, simple and safe: greetings
  and politeness (`salam`, `labas`, `3afak`, `shukran`, `bslama`), question words (`shno`, `shkoun`, `fin`,
  `imta`, `3lash`, `kifash`, `bshal`), `kayn / makaynsh`, `3ndi`, `bgha / ybghi`, numbers and prices, food,
  getting around.
- If unsure of a word, leave it out or flag it for the user to check with the teacher; don't guess.
- Generated content never overwrites what the learner entered.

## Things a French speaker benefits from

Worth surfacing in tips, notes or grammar callouts:
- French loanwords are common (`tomobil`, `frigo`, `tobis`) — quick wins; mixing French is normal.
- No "to be" in the present: `ana mzyan`.
- "To have" is `3nd-` + suffix: `3ndi`, `ma 3ndish`.
- Negation is a frame like *ne … pas*: `ma … sh` (`ma fhemtsh`).
- Possession by suffix (`ktabi`) or `dyal` (`al-ktab dyali`).
- Prices are often said in *ryal* (1 dirham = 20 ryal).

## Checklist for a new learning feature

- Latin first, Arabic optional and secondary, French in French.
- Words without articles; verbs as `māḍī / muḍāriʿ`.
- Repetition goes through cards and the scheduler; new items respect `dailyNewLimit`.
- Active recall before reveal; learner self-rates.
- Built on the learner's own items; the teacher's version is never overridden.
- A path to *À demander* for doubts.
- Audio, if any, is a native speaker's recording (the teacher or another): optional, after the reveal when it would give the answer, never
  generated and never used to grade.
- Works offline, with no network.
