# The speech model of « Écoute et répète »

`src/assets/voice/voice.onnx` (9.6 MB, committed) turns 16 kHz sound into one 64-number vector per 20 ms.
Two people saying the same sound get close vectors; the game aligns the learner's with the teacher's
([voice.ts](../../src/domain/audio/analysis/voice.ts)).

It is the first 3 layers of the encoder of OpenAI's Whisper tiny (MIT), then a small matrix learnt by
`train.py`: it aligns recordings of the same word by different people, some slowed down, sped up or noisy, and
keeps what tells sounds apart rather than what changes with the voice, the microphone, the noise or the speed.

Not part of `npm run build`: run it only to change the model (about 3 minutes, on a CPU), then **measure again** and
update `PASS` / `CLOSE` in [thresholds.ts](../../src/domain/audio/analysis/thresholds.ts).

```
pip install torch transformers onnx onnxruntime librosa soundfile scipy numba
python scripts/voice-model/train.py <mswc_dir> <noise_dir> src/assets/voice/voice.onnx
```

- `<mswc_dir>`: [Multilingual Spoken Words Corpus](https://huggingface.co/datasets/MLCommons/ml_spoken_words)
  (CC BY 4.0), `data/wav/ar/train/audio/0.tar.gz`, extracted. The committed model left out every word and clip of the
  test set below; `train.py` doesn't know about a test set, so do the same before measuring on that corpus.
- `<noise_dir>`: `background_noise/` of the
  [Arabic Speech Commands Dataset](https://doi.org/10.5281/zenodo.4662481) (CC BY 4.0). One file in two is used,
  the others stay unheard for tests.

The measurements are in [PRONUNCIATION_PLAN.md](../../PRONUNCIATION_PLAN.md) §12.
