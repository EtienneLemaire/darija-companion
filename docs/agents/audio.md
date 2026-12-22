# Audio and pronunciation rules

Background: [PRONUNCIATION_PLAN.md](../../PRONUNCIATION_PLAN.md) §12.

## Recording and playback

- `src/platform/recorder.ts` is the only code touching `getUserMedia` / `MediaRecorder`. Session mode
  (`open()` / `close()`) keeps one stream for many takes. E2E uses the dev-only fake `window.__darijaFakeRecorder`.
- `audioCodec.ts`: decode → trim → Opus 24 kbps via WebCodecs, lazily imported. `player.ts`: one shared player.
- Trimming, normalising and the WebM muxer are pure code in `src/domain/audio/`, with no dependency.
- To play an item, use `audioRepo.toPlay` (hooks `useItemAudio`, `useItemAudioFor`): its own recording, else a bundled voice.
  `forItem` is its own recording only (edit form, backup).
- Bundled voices ([voices.ts](../../src/data/starter/voices.ts)): native speakers from Lingua Libre (CC BY-SA 4.0 / CC0,
  must stay credited in Réglages › À propos) for words of the Moroccan starter set. Never written to the DB nor exported,
  never used for the Algerian set or the learner's own words.
- Forms save the take with the item (`itemsRepo.create/update` `audio` option), never on stop.
- The mic needs a secure context. On the phone, run `adb reverse tcp:5173 tcp:5173` and open
  `http://localhost:5173`, not the LAN address.

## Pronunciation game

- The learner's take is compared with the teacher's clip by a bundled model (`src/assets/voice/voice.onnx`, built by
  [scripts/voice-model](../../scripts/voice-model/README.md)), run by `onnxruntime-web` in
  `src/platform/analysisWorker.ts`, then aligned and scored in `src/domain/audio/analysis`.
- `PASS` / `CLOSE` in `thresholds.ts` are measured for that exact model file: a new model means measuring again.
- Game logic (session reducer, picker, French messages) is in `src/domain/pronunciation`. History is in
  `localStorage` only.
- To calibrate with own recordings: `/dev/prononciation` writes WAVs to git-ignored `fixtures-local/pronunciation/`,
  reported by `tests/unit/pronunciation-calibration.test.ts`.
