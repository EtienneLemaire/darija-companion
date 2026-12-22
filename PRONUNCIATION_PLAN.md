# Pronunciation practice (« Prononciation »)

Companion to [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [AUDIO_PLAN.md](AUDIO_PLAN.md). Builds on the
teacher recordings (`audioClips`) and turns AUDIO_PLAN §10 *"Moi" recording to compare* into a game.

> **The analysis changed (December 2026): read §12 first.** The rhythm and syllable checks of §3.3, §4 and §6
> were measured on real voices and carried no information, so they were removed. The game flow (§2, §3.1, §3.2,
> §3.4–3.6) still holds; "no ML model, no new dependency" below does not.

**Goal:** a new practice mode in *Pratiquer*. The app plays the teacher's recording of a random item, the
learner repeats it, the app says what differs, and the learner tries again: **up to 4 attempts per item**, and
*Passer* is always available. A session is a short series of items with a score at the end.

**What the app checks:** only three things that signal processing measures reliably when comparing two voices:

1. **Rhythm and duration:** too fast, too slow, an extra pause, a stretched passage.
2. **Doubled consonants:** `mmi`, `3llem`. Is the long consonant held as long as the teacher holds it?
3. **Extra (or missing) vowels:** the French reflex `keteb` for `kteb`, `ma fhemtesh` for `ma fhemtsh`.

**What it does not check:** which sound was said (ع, ح, ق, غ, kh…), intonation, voice quality. The screen says
so once, in one line. Passing means *the rhythm and syllables match the teacher*, not *the pronunciation is
correct*.

**Constraints (unchanged):** offline, no backend, no network, no ML model, no new dependency, French UI, UI
never imports the DB, everything bundled. No Dexie version bump, no backup format change.

**Non-goals:** speech recognition, phoneme scoring, any effect on the review schedule, storing or exporting
the learner's takes, generated audio, resuming a game after Android kills the WebView (a game is short; it is
held in memory only).

---

## 1. Decisions in short

| Question | Decision | Why |
|---|---|---|
| How to compare | Frame features (energy, voicing, MFCC) + DTW alignment of the learner's take onto the teacher's clip | Works across two different voices when only timing and syllable structure are judged; pure code, no model |
| Which checks | Tempo / pauses / stretched parts, geminates, syllable count (extra or missing vowel) | The three measures that survive the voice difference (see §4.6 for thresholds) |
| Syllable count | **The counts decide**; alignment only says *where* the difference is | A small alignment error must never turn a correct take into "one extra + one missing" |
| Where the "expected" comes from | The teacher's clip, plus the item's Latin spelling for geminates and consonant clusters | The teacher's version is the reference; spelling only helps place and name the problem |
| Durations | Every ratio uses the **speech span** (bounds without padding, §4.3), never the padded clip length | The 120 + 250 ms trim margins would otherwise swamp a short word's duration |
| Thresholds | Constants calibrated in phase 0 on real recordings, checked on a held-out half, with teacher takes as the ground truth for "correct" | Synthetic tests check the code, not whether the numbers suit real speech; tuning and scoring on the same takes flatters them |
| If calibration fails | A check that fails becomes a hint (`conseil`) or is left out; if no blocking check survives, the mode ships as **listen and compare** with no verdict (§3.6) | Never ship a pass/fail that fails correct takes |
| Effect on cards | None. No `reviewLog` row, no rating, no rescheduling | Extra practice must not distort the schedule (darija-pedagogy) |
| Learner takes | Memory only (object URL), dropped on the next attempt or when leaving | darija-pedagogy: never stored, never exported |
| Microphone | One stream opened at *Commencer* and kept for the session, one `MediaRecorder` per take | No 100–400 ms mic start-up eating the first consonant; the gain control doesn't reset on every take |
| Mic processing | Default constraints vs raw (no auto gain, no noise suppression): chosen in phase 0 | Auto gain flattens the dips between syllables; measure before deciding |
| Clip length | Checked when a round loads its clip; clips > 12 s are skipped then | No `durationMs` index exists; filtering at load time needs no schema change |
| Per-item history | `localStorage` `darija.pronunciation.v1` | Only for choosing items; device-local, not in backups |
| Where the analysis runs | A bundled Web Worker; decoding stays on the main thread (`OfflineAudioContext`) | Keeps the UI animation smooth on 10 s sentences |
| Screen | Full-screen route `/pratiquer/prononciation` in `FocusLayout` (like `/revision`) | A mic loop needs focus; the back button leaves the session |

## 2. Entry point

[PracticePage.tsx](src/features/practice/PracticePage.tsx): a new section between *S'exprimer* and
*Écriture*:

```
Prononciation
  Écoute et répète                                   ›
  12 mots et phrases enregistrés par ton prof
```

- Count from `useItemIdsWithAudio()`, minus archived items. It may include clips that turn out too long or
  unusable (§3.5); the subtitle stays true ("enregistrés"), and the start screen shows the real session length.
- No recording yet: the row is shown but disabled, subtitle *« Fais enregistrer des mots par ton prof pour
  commencer. »* (audio stays optional everywhere; the mode hides its content, not its existence, so the
  learner learns it exists).
- Microphone unsupported (`isRecordingSupported()` false): subtitle *« Micro indisponible sur cet appareil. »*,
  disabled.

## 3. The game

### 3.1 Start screen

- Title *Écoute et répète*, one line: *« Écoute ton prof, répète, et je te dis si le rythme et les syllabes
  collent. »*
- Choice (segmented control): **Tout** / **Dernière leçon** (hidden if the latest lesson has no recording) /
  **Mots** / **Phrases**.
- Session length: 8 items (fewer if fewer are available).
- Small print, once: *« Je compare le rythme, les longueurs et les syllabes, pas les sons eux-mêmes : écoute
  aussi la différence. »*
- Button **Commencer**. It opens the mic for the session (`recorder.open()`, §5), which asks the permission
  the first time, with the existing `RecorderError` messages.
- The stream is closed on the summary, on leaving the screen (back button included), and on
  `visibilitychange` → hidden. Coming back to the app reopens it and restarts the current round at *Listening*,
  without counting an attempt. No mic-in-use indicator may stay on after leaving.

### 3.2 One round (one item)

```
┌───────────────────────────────┐
│ 3 / 8                 ★ 7     │
│                               │
│        kteb / ykteb           │  Latin big, Arabic per showArabicByDefault, French small
│          écrire               │
│                               │
│   🔊  (ton prof)  ▓▓▓▓░░       │  1. teacher clip plays automatically
│                               │
│   🎙  À toi !   ● 0:01         │  2. take starts when the clip ends
│                               │
│  Essai 2 / 4        Passer ›  │
└───────────────────────────────┘
```

State machine (pure reducer, `src/domain/pronunciation/session.ts`):

```
loading ──(clip ok)──▶ listening ──(clip ended + 150 ms)──▶ recording ──(auto-stop | tap)──▶ analysing ──▶ feedback
   │                       ▲                                                                                │
   │ (clip > 12 s or       └────────────────────── Réessayer (attempt < 4, not passed) ─────────────────────┘
   │  unusable: next item)
feedback ──(passed | attempt = 4 | Passer)──▶ next item ──▶ … ──▶ summary
```

- **Loading:** the round loads its clip (`useItemAudio`) and decodes it for analysis. A clip > 12 s or
  unusable (§4.7) is dropped from this session without a word, and the next item is drawn (§3.5).
- **Listening:** the teacher clip plays through the shared player. *Réécouter* is available. Fallback clips
  (`trimStartMs` / `trimEndMs`) play their kept part, as in review.
- **Recording:** a new `MediaRecorder` on the already open stream starts 150 ms after the clip ends. The cue
  (pulsing mic, *« À toi ! »*) appears only once it has started, so nothing the learner says before the cue is
  lost. No beep and no vibration: both land in the take, and a vibration can even trip the auto-stop. Stops on:
  - the existing auto-stop (`createAutoStop(silenceMs)`): **1.0 s** of silence after speech for words,
    **1.5 s** for sentences (a beginner pauses to find the next word);
  - a tap on the mic;
  - a cap of `max(4 s, 3 × teacher speech span)`.
- **Analysing:** < 300 ms for a word. A spinner only if it takes longer than 150 ms.
- **Feedback:** see §3.3. Buttons: **Réessayer (2/4)** (primary), *Écouter le prof*, *M'écouter*,
  *Les deux* (teacher then learner, 400 ms apart), **Passer**.
- A retry plays the teacher clip again before recording. That's the "restart": listen → repeat each time.
- **Not counted as an attempt** (message shown, attempt counter unchanged):
  - nothing detected: *« Je n'ai rien entendu, rapproche-toi du micro. »*;
  - the take's speech span is under 35 % of the teacher's: *« Je n'ai entendu qu'un bout, réessaie en entier. »*;
  - alignment failed (§4.5 confidence guard): *« Je n'arrive pas à comparer cette fois. Écoute les deux et
    réessaie. »*
  After 2 uncounted takes in a row on the same item, the next one counts whatever happens, so the loop can't get
  stuck.

**Passed** = no finding of level `erreur` (§3.3). **After 4 attempts without passing:** *« On le garde pour
plus tard. »* plus an **À demander au prof** button. It adds a full question to the list (`toAskRepo.add`),
built from the item and the last finding's short form (`messages.ts`), so the doubt reaches the next lesson:
*« Prononciation de « kteb » : une voyelle en trop au début ? »*, or *« Prononciation de « kteb » ? »* when the
item was skipped without a finding.

Stars per item: passed on attempt 1 → 3★, attempt 2 → 2★, attempt 3 or 4 → 1★, not passed or skipped → 0★.

### 3.3 Feedback

At most **2 messages**, most important first, short, kind, in French. Each is tied to a spot on the strips
below.

**The strips:** two rows aligned in time through the DTW path (the learner's row is warped onto the teacher's
time axis):

```
prof   ▁▁●▁▁▁▁▁●▁▁       ● = syllable (vowel nucleus), ▁ = consonant / silence
toi    ▁●▁●▁▁▁▁●▁▁       the extra ● is drawn in the warning colour, numbered ①
```

Doubled consonants show as the gap between two ● with the teacher's length marked. The learner's shorter gap is
highlighted.

| Finding | Level | Example message |
|---|---|---|
| Extra syllable, in a spelled consonant cluster (placement reliable, §4.4) | erreur | *« Une voyelle en trop au début : dis « kt » d'un seul coup, sans « e » entre les deux. »* |
| Extra syllable, elsewhere or placement unreliable | erreur | *« Une syllabe en trop vers la fin : le prof en fait 2, tu en fais 3. »* |
| Missing syllable | erreur | *« Il manque une syllabe au milieu : le prof en fait 3, tu en fais 2. »* |
| Geminate too short (spelled double) | erreur | *« Le « mm » de « mmi » est trop court : tiens le son un peu plus longtemps. »* |
| Extra pause (sentences) | conseil | *« Pas de pause ici : enchaîne comme le prof. »* |
| Stretched passage | conseil | *« Tu allonges ce passage : le prof le dit plus court. »* |
| Too fast | conseil | *« Un peu rapide : prends le temps du prof. »* |
| Too slow | conseil | *« Plus lent que le prof, c'est normal au début. »* (only for sentences, never blocks) |
| Nothing found | — | *« Rythme, longueurs et syllabes : comme le prof ! »* |

The levels above are the starting point; phase 0 may move a check from `erreur` to `conseil` or remove it
(§6). Positions are said as *au début / au milieu / vers la fin* (of the word or sentence), from the position on
the teacher's time axis (thirds of the speech span). Never "the 3rd letter": time doesn't map reliably to
letters.

### 3.4 Summary

*« 6 sur 8 · 17 ★ »*, then the list of items. Each row shows its stars and, if not passed, the last
message. Every row has *À demander* (same text as §3.2). Buttons: **Encore une série** / **Terminer** (back to
*Pratiquer*).

### 3.5 Choosing the items

From non-archived items that have a clip, filtered by the start-screen choice, and not marked skipped in the
history (below). Weighted random without repetition in a session:

- weight 1;
- ×2 if the item belongs to the latest lesson;
- ×2 if its last result was 0★, ×0.5 if 3★;
- ×0.25 if practised in the last 24 h.

The picker is lazy: it draws the next item when a round starts. If the round finds the clip too long (> 12 s)
or unusable (§4.7), it records `skipped` in the history and draws again. The session ends at 8 played items or
when the pool runs out.

History (`localStorage` `darija.pronunciation.v1`):
`{ [itemId]: { lastAt, stars, skipped?: { reason: 'long' | 'unusable', itemUpdatedAt } } }`. A skipped item
comes back into the pool once its `updatedAt` moves (saving a new recording bumps it), so a re-recorded clip
gets another chance.

Uses a seedable RNG so the picker is unit-tested. Due cards and `dailyNewLimit` are untouched: this mode
creates no cards.

### 3.6 Fallback: listen and compare

If phase 0 leaves no `erreur` check (§6), the same screen ships without a verdict: listen → repeat → *Les deux*
and the strips, *Réessayer* without a counter, *Suivant*, no stars and no score. That is the AUDIO_PLAN §10
shadowing mode, with the strips as a visual aid. `conseil` hints that passed calibration may still be shown.

## 4. Analysis (`src/domain/audio/analysis/`)

Pure functions on `Float32Array` at **16 kHz** mono: no Web Audio types, unit-testable in Node, run inside the
worker.

### 4.1 Pipeline

```
teacher clip (stored)   learner take (Recording)
   │  decodeForAnalysis()  (platform: OfflineAudioContext at 16 kHz, honours trimStartMs/trimEndMs)
   ▼                         ▼
findSpeechBounds + finalise (existing, 16 kHz)   → same trim + normalisation for both; padding kept
   ▼
frameFeatures()      10 ms hop: energy dB, band energy 300–3000 Hz, voicing + F0 (YIN), MFCC c1–c12
   ▼
speechSpan()  nuclei()  segments()   unpadded speech span, syllable nuclei with their extent, consonant intervals
   ▼
align()   DTW on MFCC (+ deltas), cepstral mean normalised per take
   ▼
compare(teacher, learner, spelling) → Finding[]
```

The padding stays in the samples (both ends are silence on both takes, which suits the fixed DTW endpoints),
but no duration is ever measured on it: tempo, the 35 % check, positions and every local ratio use the speech
span (§4.3).

Teacher features are computed once per item per session and cached in memory.

### 4.2 Frame features (`features.ts`, `fft.ts`, `mfcc.ts`, `yin.ts`)

- Radix-2 FFT, 512 points, Hann window, 25 ms analysis window, 10 ms hop.
- **Energy:** RMS dB (as `frameEnergies`, but with overlapping windows).
- **Band energy:** dB of the 300–3000 Hz power. That's where vowels are strong and most consonants weak, so it
  makes the syllable envelope.
- **Voicing / F0:** YIN, F0 range 70–400 Hz, aperiodicity threshold 0.15. YIN needs its integration window plus
  the longest lag (1 / 70 Hz ≈ 14.3 ms), so each YIN frame reads **40 ms** of signal centred on the hop. A frame
  is voiced if aperiodicity < threshold and energy > speech threshold.
- **MFCC:** 26 mel filters 80–7600 Hz, DCT → c1–c12 (c0 dropped), **cepstral mean normalisation per take**
  (removes the microphone and room difference between the class and home), plus deltas over ±2 frames.

### 4.3 Speech span and syllable nuclei (`nuclei.ts`)

**Speech span:** first to last frame above the `findSpeechBounds` threshold, with no padding
(`padBeforeMs = padAfterMs = 0`). This is "the duration of what was said", for both takes.

**Nuclei**, adapted from de Jong & Wempe (2009), *Praat script to detect syllable nuclei*:

1. Smooth band energy with a 30 ms moving average.
2. Candidates: local maxima that are voiced, above `peak − 25 dB` and above `noise floor + 10 dB`.
3. Two neighbouring candidates are separate nuclei only if the envelope dips at least **3 dB** below the lower of
   the two between them, or an unvoiced frame lies between them. Otherwise keep the higher one.
4. Minimum distance 60 ms; minimum voiced run around a nucleus 40 ms (a short epenthetic `e` is ~40–60 ms, so
   this one matters for calibration).
5. **Extent:** a nucleus covers the contiguous voiced frames around its peak where the smoothed band energy is
   ≥ `peak − 6 dB` (calibrated), never past the dip that separates it from its neighbour.

Output: nuclei (peak time, strength, start, end) and **intervals** between nucleus extents: the onset (speech
span start → first nucleus start), the gaps between nuclei (end of one → start of the next), the coda (last
nucleus end → speech span end). Each interval has a start, end, and whether it contains a silence ≥ 50 ms (a stop
closure or a pause).

### 4.4 Spelling hints (`src/domain/pronunciation/spelling.ts`)

From `darijaLatin` only (the teacher's spelling; the text is never rewritten):

- Normalise for parsing only: lower case, drop hyphens and apostrophes (`l-lil` → `llil`, so the assimilated
  article shows its geminate). Spaces are kept as word boundaries.
- Tokenise into units: digraphs `kh gh sh ch ou` count as one, digits `3 7 9 5` are consonants, `a e i o u` and
  `ou` are vowels.
- **Geminates:** two identical consonant units in a row (`mm`, `ll`, `tt`, `shsh`), **also across a space**
  (`bghit tkhdem`: speech doesn't pause there). Each geminate records the index of the vowel group before it,
  which gives the expected interval index (`mmi` → onset = interval 0; `3llem` → interval 1), and its kind:
  *stop* (`b t d k g q 9`) or *continuant* (the others). **A stop geminate at the very start of the take is
  never checked:** its closure is silence, which can't be told from the silence before the word.
- **Clusters:** 2+ consonant units with no vowel between them **within a word** (`kt` in `kteb`, `fh` / `mtsh` in
  `ma fhemtsh`) and their interval index.
- **Placement is reliable** only when the spelled vowel-group count equals the teacher's nucleus count. If not,
  geminates fall back to the longest consonant interval (§4.6) and clusters lose their index: their findings use
  the generic message (§3.3).
- **Spelled vowel groups:** a hint only. Darija writing doesn't map 1:1 to syllables, so the teacher's clip always
  decides the expected syllable count.

Sentences: units and intervals are counted across the whole sentence.

### 4.5 Alignment (`dtw.ts`)

- DTW on the MFCC + delta vectors, Euclidean distance, steps (1,0) (0,1) (1,1), endpoints fixed (both takes are
  trimmed the same way), Sakoe-Chiba band of 40 % of the longer take.
- No slope constraint (it would hide the compressions and stretches we want to measure). Local slope is read
  afterwards, smoothed over 50 ms of teacher time.
- **Mapping functions:** `toTeacherTime(learnerFrame)`, `toLearnerSpan(teacherStart, teacherEnd)`.
- **Confidence guard:** mean path cost normalised by path length. Above `MAX_ALIGN_COST` (calibrated) →
  `{ ok: false, reason: 'align' }`, the take is not judged (§3.2).
- Size: 12 s × 2 takes = 1200 × 1200 frames, band-limited to ~0.6 M cells, a few ms in the worker.

### 4.6 Comparison rules (`compare.ts`) and starting thresholds

`r` = learner speech span / teacher speech span (global tempo, §4.3). Every local duration compares `learner`
against `teacher × r`, so a slow but even learner is not flagged everywhere.

| Check | Rule (starting value, calibrated in phase 0) | Finding |
|---|---|---|
| Syllable count | Count nuclei on both takes. **Equal counts → no syllable finding**, whatever the alignment says. Different counts → match the two nucleus sequences in order (small DP: cost = distance between the learner nucleus mapped to teacher time and the teacher nucleus, plus a fixed insertion / deletion cost) to find *which* nuclei are extra or missing | `extraSyllable` / `missingSyllable` (erreur), with position; tagged `cluster` if it falls in a spelled cluster's interval and placement is reliable (§4.4) |
| Geminate | For each checkable spelled geminate (§4.4): teacher interval `i`, or the longest consonant interval if placement is unreliable. `dT`, `dL` = interval lengths between nucleus extents (learner interval found through `toLearnerSpan`). `ratio = dL / (dT × r)`; flag if `ratio < 0.6` **and** `dL < dT − 40 ms` | `shortGeminate` (erreur) |
| Extra pause | Learner silence ≥ **200 ms** mapped onto a teacher span without a silence ≥ 100 ms | `extraPause` (conseil) |
| Stretched passage | A teacher span of ≥ 80 ms with smoothed local ratio > **2.2** and ≥ 150 ms longer than expected | `stretched` (conseil) |
| Tempo | `r < 0.65` → `tooFast`; `r > 1.8` (sentences only) → `tooSlow` | conseil |

Order: erreur before conseil, then by position; at most 2 shown (§3.3). All constants, and the level of each
check (`erreur` / `conseil` / off), live in one `thresholds.ts`, with the calibration results written next to
each value as a comment.

### 4.7 Limits

- Clips > 12 s: skipped by the round in v1 (alignment and messages get vague on long sentences).
- Very short items (one syllable, < 300 ms of speech span, e.g. `la`): only tempo and geminates are checked.
- Stop geminates at the start of the take: not checked (§4.4).
- Teacher clips recorded in a noisy café: if the teacher clip itself gives < 1 nucleus or a noise floor above
  −35 dBFS, the round skips it as `unusable` (§3.5) and the dev lab lists it as "clip inutilisable".

## 5. Platform and code layout

| File | Change |
|---|---|
| `src/domain/audio/analysis/fft.ts`, `mfcc.ts`, `yin.ts`, `features.ts` | new: frame features |
| `src/domain/audio/analysis/nuclei.ts`, `dtw.ts`, `compare.ts`, `thresholds.ts` | new: speech span, nuclei, alignment, findings |
| `src/domain/pronunciation/spelling.ts` | new: geminates and clusters from the Latin spelling |
| `src/domain/pronunciation/session.ts` | new: round/session reducer (loading, attempts, stars, uncounted takes) |
| `src/domain/pronunciation/picker.ts` | new: weighted, seedable, lazy item choice with skips |
| `src/domain/pronunciation/messages.ts` | new: `Finding` → French message, short form for *À demander*, position wording |
| `src/platform/recorder.ts` | **session mode:** `open(opts)` / `close()` keep one stream for many takes; while open, `start()` reuses it and `stop()` doesn't release it. Option `processing: 'default' \| 'raw'` (raw = `autoGainControl` and `noiseSuppression` off), chosen in phase 0. The existing one-shot use (AudioField) is unchanged. Dev-only scripted fake for e2e (§7) |
| `src/platform/audioCodec.ts` | `decodeForAnalysis(clip): Promise<Float32Array>` at 16 kHz (shared decode helper, trim offsets honoured) |
| `src/platform/analysisWorker.ts` | new: worker entry (`new Worker(new URL(...), { type: 'module' })`, bundled by Vite), runs §4.1 after decode; samples are transferred, not copied |
| `src/platform/pronunciationHistory.ts` | new: `localStorage` `darija.pronunciation.v1` |
| `src/hooks/data.ts` | `usePronunciationPool(filter)`: items with a clip (id, Latin, Arabic, French, lessonId, updatedAt), no bytes. Rounds load their clip with the existing `useItemAudio` |
| `src/ui/TakeStrips.tsx` | new, presentational: the two aligned strips + markers |
| `src/features/pronunciation/PronunciationPage.tsx` (+ `.module.css`) | new: start, round, feedback, summary, fallback mode (§3.6) |
| `src/features/practice/PracticePage.tsx` | *Prononciation* section (§2) |
| `src/app/App.tsx` | route `pratiquer/prononciation` under `FocusLayout`; `dev/prononciation` under `AppLayout` |
| `src/features/dev/PronunciationLab.tsx` | new, dev only (§6) |
| `.claude/skills/darija-pedagogy/SKILL.md` | rule change (§8) |
| `AUDIO_PLAN.md` | non-goals and §10: point to this plan |
| `CLAUDE.md` | one line in Architecture: `src/domain/audio/analysis` + worker; recorder session mode |

No Dexie version bump, no backup format change: nothing new is stored in IndexedDB, and the 12 s filter reads
`durationMs` from the clip the round loads anyway.

## 6. Dev lab (`/dev/prononciation`) and calibration

The thresholds in §4.6 are educated guesses. Before the game ships, they are measured on real recordings in a
dev-only screen (visible on the dev server, or after the 5 taps on the version line, like the other dev tools):

- Pick an item with a clip → record a take (choice of *default* / *raw* mic processing) → see everything: both
  waveforms, energy and band-energy curves, voicing, speech spans, detected nuclei with their extents,
  intervals, the DTW path as a small matrix image, `r`, local ratios, align cost, the raw findings, and the time
  taken.
- **Download WAV** of the take and of the decoded teacher clip (dev only). Files go into a **git-ignored**
  folder `fixtures-local/pronunciation/<yyyy-mm-dd>/` named `<itemId>__<label>__<mode>__<n>.wav`, where the
  label is `ok`, `teacher-ok`, `epenthesis`, `missing`, `short-gem`, `fast`, `slow`, `pause` or `stretched`,
  and the mode is `default` or `raw`. The teacher's voice and the learner's voice never go into git.
- `tests/unit/pronunciation-calibration.test.ts` runs every fixture through the analysis and prints a confusion
  table per check and per mode (expected label vs findings), plus the overall pass rate of correct takes. It is
  skipped when the folder is missing, so CI and fresh clones stay green.

### Calibration protocol

Recorded at home on the phone via `adb reverse`, **every take in both mic modes**, on **two days at least a week
apart**: day 1 is for tuning the thresholds, day 2 is only for checking them (never tuned on).

| Set | Items | Takes per item, per day | Gives |
|---|---|---|---|
| Initial clusters | 5 items with a cluster (`kteb`, `bghit`, `fhemt`, `dkhel`…) | correct ×2, with a short extra `e` ×2 | 10 ok, 10 errors |
| Geminates | 5 items with a medial or continuant geminate (`mmi`, `3llem`, `7mmam`…) | correct ×2, single consonant ×2 | 10 ok, 10 errors |
| Missing syllable | 5 items of 2+ syllables | a vowel swallowed ×2 | 10 errors |
| Sentences | 5 sentences of 2–4 s | correct ×2, too fast ×2, extra pause ×2, one word stretched ×2 | 10 ok, 10 errors per check |
| Teacher ground truth | ~10 of the items above | a **second teacher take** ×1, recorded in the dev lab during a lesson (once, not per day) | 10 `teacher-ok` |

About 90 learner takes per day and mode, roughly 45 minutes. Use the learner's own items (with the teacher's
clips); the words above only show the kinds needed. When making a deliberate error, keep it natural: a short,
light `e` as a French speaker would say it, not an exaggerated one, or the catch rate will look better than real
use. `tooSlow` needs no set: it is `r` alone and never blocks.

**Ship criteria** (measured on day 2 only, written in `thresholds.ts`):

- **Per check:** catches ≥ 8 of 10 deliberate errors and flags ≤ 1 of 10 correct takes.
- **Overall:** ≥ 9 of 10 correct takes pass (no `erreur` finding at all), counting the learner's `ok` takes and
  the `teacher-ok` takes. If a set of checks breaks this, the worst one is moved to `conseil` until it holds.
- A check that misses its own criterion goes out as `conseil` (never blocks passing) or is left out of v1.
- **No `erreur` check left:** the mode ships as the listen-and-compare fallback (§3.6).
- **Mic mode:** the one with the better overall result ships; on a tie, `default` (same as the teacher clips).

## 7. Tests

**Unit (`tests/unit`)**, synthetic signals generated in the test (harmonic tone bursts = "vowels", noise bursts
and silences = "consonants"):

- `analysis-yin.test.ts`: 150 Hz harmonic tone → F0 150 ± 2 Hz, voiced; 75 Hz tone → found (40 ms frame);
  white noise → unvoiced.
- `analysis-mfcc.test.ts`: same signal at two gains → identical MFCCs after CMN; FFT against a known DFT.
- `analysis-nuclei.test.ts`: 3 tone bursts → 3 nuclei with extents matching the bursts; a 50 ms extra burst
  between noise → 4; two bursts with no dip → 1; bursts below `peak − 25 dB` ignored; speech span excludes the
  padding.
- `analysis-dtw.test.ts`: identical sequences → diagonal path; a copy stretched ×1.5 → slope ≈ 1.5; one segment
  stretched ×3 → found by local ratio; random noise vs signal → cost above the guard.
- `analysis-compare.test.ts`:
  - teacher with a 180 ms closure vs learner with 60 ms (spelled `tt`, medial) → `shortGeminate`;
  - the same at the start of the take → no finding (initial stop geminate not checked);
  - learner with an extra burst at the start (spelled `kt…`) → `extraSyllable` tagged `cluster`, position
    *début*; same with a spelled vowel count ≠ teacher nuclei → untagged (generic message);
  - equal nucleus counts with a deliberately skewed alignment → no syllable finding;
  - learner uniformly ×1.3 slower → nothing; 200 ms pause inserted → `extraPause`;
  - a short word with 120 + 250 ms padding on both takes, learner speech ×0.6 → `tooFast` (`r` ignores padding).
- `pronunciation-spelling.test.ts`: `mmi`, `3llem`, `kteb`, `ma fhemtsh`, `l-lil` (hyphen dropped → geminate),
  `bghit tkhdem` (geminate across a space), clusters stay within a word, stop vs continuant kind, digraphs
  (`sh`, `kh`, `gh`, `ch`), digits as consonants, `ou` as a vowel.
- `pronunciation-session.test.ts`: 4 attempts max, pass ends the round, skip = 0★, uncounted takes (max 2 in a
  row), stars per attempt, loading → skipped clip draws the next item, fallback mode has no attempts or stars.
- `pronunciation-picker.test.ts`: seeded RNG, no repeat, weights (latest lesson, last result, recency), skipped
  items excluded until `updatedAt` moves, filter modes, session shorter than 8 when the pool runs out.
- `pronunciation-messages.test.ts`: every finding kind has a French message and a short form; at most 2; erreur
  first; *À demander* text with and without a finding.

**E2E (`tests/e2e/pronunciation.spec.ts`).** Analysis is covered by unit tests; the e2e checks the flow only, so
it must not depend on mic timing:

- The recorder has a **dev-only scripted fake**: when `import.meta.env.DEV` and
  `window.__darijaFakeRecorder` is set (by `page.addInitScript`), `open()` / `start()` succeed without
  `getUserMedia` and each `stop()` returns the next WAV from the script. It is stripped from the production build.
- A clip for the test comes from importing `tests/e2e/fixtures/pronunciation-backup.json` (format v2, one item
  with a synthetic tone clip in base64) through Réglages, since the dev sample data has no recordings.
- Committed WAVs under `tests/e2e/fixtures/`: synthetic tones only, no voice.

Cases:

- *Pratiquer* shows the section; disabled with only the sample data (no recordings).
- After the import: start → clip plays → recording → feedback shown → *Réessayer* increments the attempt (the
  scripted take is a full-length one, so it always counts) → after the 4th the *À demander* button appears →
  *Passer* → summary.
- A scripted silent take → *« Je n'ai rien entendu… »*, attempt counter unchanged.
- Screens spec: start screen, round (recording), feedback with strips, summary.

**On the phone (manual):** the cue appears only once the take has started and the first consonant is never cut;
auto-stop after ~1 s (words) / ~1.5 s (sentences) feels natural; analysis < 300 ms for a word; back button,
leaving the screen and switching apps all close the mic (no mic-in-use indicator left); with Bluetooth
headphones the teacher clip still sounds right (§11); calibration criteria from §6 met.

## 8. darija-pedagogy skill: rule change

Replace the bullet *"Nothing listens to the learner…"* in
[SKILL.md](.claude/skills/darija-pedagogy/SKILL.md) with:

> - **Listening to the learner is limited to what's measurable.** The *Prononciation* mode compares the
>   learner's take with the teacher's clip for rhythm, consonant length and syllable count only, by signal
>   processing (no speech recognition, no model). It gives hints and a game score; it never rates a card,
>   never touches the schedule, and self-rating on cards stays with the learner. It says plainly that it
>   doesn't judge the sounds themselves, and a check only blocks a round if it passed calibration on real
>   recordings. Learner takes stay in memory: never stored, never exported.

## 9. Phases

0. **Analysis core + dev lab + calibration.** `src/domain/audio/analysis`, spelling, worker,
   `decodeForAnalysis`, recorder session mode and `raw` option, `/dev/prononciation`, the calibration test.
   *Done when:* the §6 protocol has been recorded on two days plus the teacher takes, the mic mode is chosen,
   and each check has its verdict (ship as erreur / as conseil / leave out), or the verdict is "fallback only"
   (§3.6).
1. **The game.** Picker, session reducer, messages, `PronunciationPage`, `TakeStrips`, *Pratiquer* entry,
   history in `localStorage`, skill update. *Done when:* a session of 8 runs on the phone with the checks that
   passed calibration (or the fallback mode).
2. **Polish.** *Dernière leçon* filter, summary with *À demander*, the *Les deux* playback, screens and e2e.

Phase 0 changes nothing visible for the learner and can be merged on its own (installing it on the phone to
record calibration takes needs a version bump, like any APK). Phases 1 and 2 each need a version bump.

## 10. Later

- **Missing ending** check (energy of the last 200 ms vs the teacher's): dropped final `h`, `7`, `3`.
  Rated "fair" in the analysis; try it in the lab first.
- **Intonation** for questions vs statements (F0 in semitones relative to each speaker's mean, overlaid curves).
  F0 is already computed.
- **Slow playback** of the teacher clip (0.75×, `preservesPitch`) for long sentences.
- **Teacher double take per item** (record every item twice) to calibrate per item: the teacher-vs-teacher
  distance gives the tolerance for that item. Phase 0 only uses a few for ground truth.
- **Minimal-pair listening game** (7/h, 3/a, q/k, gh/r) from the learner's own recorded items: judges what the
  learner hears, which can be scored reliably.

## 11. Risks and open questions

- **Speaker difference fools the nuclei detector** (e.g. the learner's voiced consonants make extra dips). This
  is the main risk; phase 0 exists for it. If syllable counting is unreliable, fall back to the cluster-only
  check (an extra nucleus inside a spelled cluster interval), and failing that to §3.6.
- **Auto gain and noise suppression** reshape the energy envelope (flatter dips between syllables, pumping in
  silences). The teacher clips were recorded with them on. Phase 0 compares both mic modes on the same takes
  (§6) instead of guessing.
- **The teacher's own epenthesis:** some speakers put a short vowel in clusters (`k(e)teb`). Fine: the teacher's
  clip is the reference, so the learner is compared with what the teacher actually did, not with the spelling.
- **Spelling without doubles:** if the teacher wrote `mi` for `mmi`, no geminate check runs for that item.
  Accepted: no guessing.
- **Bluetooth headphones:** with the mic stream open for the session, Android may switch a Bluetooth headset to
  its call profile, so the teacher clip plays in phone-call quality. Check on the phone; if it happens, close
  the stream while the clip plays when the output is Bluetooth, and accept the start-up delay there.
- **WebView `OfflineAudioContext` at 16 kHz:** if a WebView refuses that rate, decode at 48 kHz and downsample
  by 3 in the worker (simple low-pass + decimate).
- **Feeling judged:** messages stay kind, *trop lent* never blocks, only calibrated checks block, the disclaimer
  is always reachable (ⓘ on the round screen), and *Passer* is always there.
- **Open:** session length 8, and whether the take should start automatically on retries or wait for a tap.
  Start with automatic and 8, adjust after a week of use.

## 12. What the game does now

### Why the first version failed

It counted bursts of energy ("syllables") and never compared the sounds. Its thresholds had never been measured.
On 40 Arabic words said by 12 people (teacher and learner always different), it passed the right word 23 % of the
time and another word 24 % of the time. Two more causes: takes without silence around the speech were called silent,
and teacher clips with some background noise were dropped from the game without a word.

### Now

1. Both takes are trimmed and normalised the same way (`prepareTake`); a loud take without silence is kept whole.
2. A small speech model in the analysis worker turns each into one vector per 20 ms
   ([scripts/voice-model](scripts/voice-model/README.md); `src/platform/voiceModel.ts`, WebAssembly through
   `onnxruntime-web`).
3. `voiceDistance` aligns them (speaking slower costs little) and averages the **worst quarter** of the path: one
   wrong sound is short and would vanish in a plain average.
4. Distance ≤ `PASS` → « Comme le prof »; ≤ `CLOSE` → « Presque » (retry); above → « Pas encore ». A meter shows it,
   with the previous try. Speed is only a tip.

If the model can't run on a device, the series falls back to listen and compare (§3.6).

### Measured (shipped file, learner ≠ teacher; words and people not used to build it)

| Accepted at `PASS` | same word | one letter apart | another word |
|---|---|---|---|
| **Old version**, clean words | 23 % | – | 24 % |
| Clean words (Arabic Speech Commands) | 95 % | – | 4 % |
| Moroccan words (Lingua Libre; only 26 files, 7 people) | 92 % | 39 % | 5 % |
| Words cut out of sentences (MSWC, rough) | 69 % | 26 % | 2 % |

Same clean words, altered (measured before compression, at 0.48): 0.7 × speed 87 %, 1.4 × speed 79 %, loud noise
(10 dB) 79 %. A phone's bandwidth changed nothing.

### Where it differs (`locate.ts`)

When a take isn't a pass, the same alignment gives the passage that moves away the most: « vers le début / le milieu /
la fin », and 0.3 s to replay in both recordings (0.6 s in a sentence, not measured). It never changes the verdict. The
hint is dropped when most of the word differs.

A first try (start / middle / end, checked against the spelling of rough clips) was right half the time and wasn't
shown. Checked again on clean words (Arabic Speech Commands, learner ≠ teacher) that passed, then had 0.10–0.18 s
replaced, cut or added in the learner's own voice, so the right answer is known:

| Of the takes that no longer pass | |
|---|---|
| The passage holds the altered sound (app code, teacher clip trimmed as saved, 181 hints) | 94 % |
| A random passage of the same length | 47 % |
| A hint is given | about 80 % |
| A hint is given for another word altogether (should be rare) | 16 % |

The same edit with the *same* sound pasted back makes 1.5 % of takes fail: the edit itself isn't what is heard. On real
mistakes (rough MSWC clips, one letter apart, not a pass) the spot is within a quarter of the word of the letter 67 %
of the time, 41 % at random: a lead, hence « vers » and a passage to listen to.

### Limits

- **One wrong letter often passes** (about 1 in 3): ح said h, a doubled consonant held too short. The screen says so.
- **It can't name the wrong letter**, only the passage (above). A dropped sound is harder to place than a wrong one.
- No learner of Darija was in the data, only native speakers. Check with the lab (`/dev/prononciation`): save takes
  « bien dit » and « mal dit exprès » in `fixtures-local/pronunciation/<date>/`, then run
  `tests/unit/pronunciation-calibration.test.ts`.

Tried without gain: bigger models (Whisper base, HuBERT base), and judging the distance relative to the teacher's
other words.

## Learning checklist (darija-pedagogy)

- The teacher's clip is the reference; the spelling only helps place and name problems; nothing is rewritten.
- Latin first, Arabic per the setting, French gloss small; verbs shown as `māḍī / muḍāriʿ`.
- No effect on cards, ratings or the schedule; no new cards, `dailyNewLimit` untouched; self-rating stays with
  the learner.
- Audio stays optional: the mode is disabled without recordings; items without a clip are never involved.
- Feedback: short, kind, French, with the teacher's version replayable; the pass threshold is measured (§12).
- A path to *À demander* after 4 attempts and from the summary, with a complete question.
- Learner takes are never stored or exported; everything runs on the device, offline.
