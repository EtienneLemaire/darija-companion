// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import type { CompareResult } from '../../src/domain/audio/analysis';
import { createAnalysisCore } from '../../src/platform/analysisCore';
import type { Embed } from '../../src/platform/voiceModel';
import { silence } from './synth';
import { oneWrongSound, readWav } from './takes';
import { loadVoiceModel } from './voice';

// The shipped model on real voices (tests/fixtures/voices): the same word by someone else passes,
// another word doesn't. The measurements behind the thresholds are in PRONUNCIATION_PLAN.md §12.
const WORDS = ['seven', 'open', 'cancel'];
const voice = (word: string, speaker: string) => readWav(`tests/fixtures/voices/${word}-${speaker}.wav`);

describe('the shipped voice model', () => {
  let embed: Embed;
  beforeAll(async () => {
    embed = await loadVoiceModel();
  });
  const compare = async (teacher: Float32Array, learner: Float32Array) => {
    const core = createAnalysisCore(async () => embed);
    expect(await core.handle({ type: 'teacher', key: 'k', samples: teacher })).toMatchObject({
      usable: true,
    });
    return (await core.handle({
      type: 'compare',
      key: 'k',
      samples: learner,
      kind: 'word',
    })) as CompareResult;
  };

  it.each(WORDS)('« %s » said by another person passes', async (word) => {
    expect(await compare(voice(word, 'a'), voice(word, 'b'))).toMatchObject({ ok: true, verdict: 'same' });
    expect(await compare(voice(word, 'b'), voice(word, 'a'))).toMatchObject({ ok: true, verdict: 'same' });
  });

  it.each(WORDS)('another word than « %s » does not', async (word) => {
    for (const other of WORDS.filter((w) => w !== word)) {
      const r = await compare(voice(word, 'a'), voice(other, 'b'));
      expect(r.ok && r.verdict === 'same').toBe(false);
    }
  });

  it('one wrong sound: the passage to replay holds it', async () => {
    const { samples, wrongMs } = oneWrongSound();
    const r = await compare(voice('seven', 'a'), samples);
    expect(r).toMatchObject({ ok: true, spot: expect.anything() });
    const { learner } = (r.ok ? r.spot : undefined)!;
    expect(learner.fromMs).toBeLessThan(wrongMs);
    expect(learner.toMs).toBeGreaterThan(wrongMs);
  });

  it('nothing said → silent', async () => {
    expect(await compare(voice('open', 'a'), silence(1200))).toMatchObject({ ok: false, reason: 'silent' });
  });

  it('a model that fails to load is an error, not a verdict', async () => {
    const core = createAnalysisCore(() => Promise.reject(new Error('no wasm')));
    await expect(core.handle({ type: 'ready' })).rejects.toThrow('no wasm');
  });
});
