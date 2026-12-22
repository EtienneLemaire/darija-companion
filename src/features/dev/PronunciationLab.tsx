import { useEffect, useRef, useState } from 'react';
import { CLOSE, PASS, T, type CompareResult } from '../../domain/audio/analysis';
import { encodeWav } from '../../domain/audio/wav';
import { todayIso } from '../../domain/dates';
import { useItemAudio, usePronunciationPool } from '../../hooks/data';
import { createAnalysisClient, type AnalysisClient } from '../../platform/analysis';
import { player } from '../../platform/player';
import { createRecorder, type MicProcessing, type Recorder } from '../../platform/recorder';
import { Button, FilterChip, Page, PageHeader, PageTitle, Section } from '../../ui';
import s from './UiGallery.module.css';

/**
 * Pronunciation lab, dev only: record a take against an item's clip, see the distance, and save WAVs
 * to check the thresholds on real voices (`fixtures-local/pronunciation/<date>/`, git-ignored, read by
 * `tests/unit/pronunciation-calibration.test.ts`).
 */
const LABELS = { ok: 'Bien dit', wrong: 'Mal dit exprès' } as const;

interface LabResult {
  teacher: Float32Array;
  learner: Float32Array;
  result: CompareResult & { elapsedMs: number };
}

function download(name: string, data: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PronunciationLab() {
  const pool = usePronunciationPool();
  const [chosen, setChosen] = useState('');
  const item = pool?.items.find((i) => i.id === chosen) ?? pool?.items[0];
  const clip = useItemAudio(item?.id);
  const [processing, setProcessing] = useState<MicProcessing>('default');
  const [label, setLabel] = useState<keyof typeof LABELS>('ok');
  const [recording, setRecording] = useState(false);
  const [lab, setLab] = useState<LabResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(1);
  const rec = useRef<Recorder | null>(null);
  const client = useRef<AnalysisClient | null>(null);

  useEffect(() => {
    client.current = createAnalysisClient();
    return () => {
      client.current?.dispose();
      rec.current?.close();
    };
  }, []);

  const attempt = async (run: () => Promise<void>) => {
    setError(null);
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const start = () =>
    attempt(async () => {
      rec.current?.close();
      rec.current = createRecorder();
      await rec.current.open({ processing });
      await rec.current.start();
      setRecording(true);
    });

  const stop = () =>
    attempt(async () => {
      const r = rec.current;
      if (!r || !clip || !item || !client.current) return;
      setRecording(false);
      const take = await r.stop();
      r.close();
      const { decodeForAnalysis } = await import('../../platform/audioCodec');
      const teacher = await decodeForAnalysis(clip);
      const learner = await decodeForAnalysis(take);
      // The client takes the samples away with it: give it copies.
      await client.current.teacher(item.id, teacher.slice());
      const kind = item.type === 'sentence' ? 'sentence' : 'word';
      setLab({ teacher, learner, result: await client.current.compare(item.id, learner.slice(), kind) });
    });

  const save = () => {
    if (!lab || !item) return;
    download(`${item.id}__ref.wav`, encodeWav(lab.teacher, T.sampleRate));
    download(`${item.id}__${label}__${count}.wav`, encodeWav(lab.learner, T.sampleRate));
    setCount((n) => n + 1);
  };

  return (
    <Page>
      <PageHeader backLabel="Réglages" backTo="/reglages" />
      <PageTitle>Labo prononciation</PageTitle>

      <Section title="Prise">
        <div className={s.demoBody}>
          <label>
            Élément{' '}
            <select value={item?.id ?? ''} onChange={(e) => setChosen(e.target.value)}>
              {pool?.items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.darijaLatin} — {i.french}
                </option>
              ))}
            </select>
          </label>
          {pool?.items.length === 0 && <p>Aucun élément enregistré.</p>}
          <div className={s.row}>
            {(['default', 'raw'] as const).map((m) => (
              <FilterChip key={m} selected={processing === m} onClick={() => setProcessing(m)}>
                Micro {m}
              </FilterChip>
            ))}
          </div>
          <div className={s.row}>
            <Button
              variant="secondary"
              disabled={!clip}
              onClick={() => clip && void player.play(clip, 'lab')}
            >
              Écouter le prof
            </Button>
            {recording ? (
              <Button onClick={() => void stop()}>Arrêter</Button>
            ) : (
              <Button disabled={!clip} onClick={() => void start()}>
                Enregistrer
              </Button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
        </div>
      </Section>

      {lab && (
        <Section title="Résultat">
          <div className={s.demoBody}>
            <p>
              {lab.result.ok
                ? `${lab.result.verdict} · distance ${lab.result.distance.toFixed(3)} (comme le prof ≤ ${PASS}, presque ≤ ${CLOSE})${lab.result.tempo ? ` · ${lab.result.tempo}` : ''}${lab.result.spot ? ` · écart : ${lab.result.spot.place}, ${Math.round(lab.result.spot.learner.fromMs)}–${Math.round(lab.result.spot.learner.toMs)} ms` : ''}`
                : `Non jugée : ${lab.result.reason}`}{' '}
              · {lab.result.elapsedMs} ms
            </p>
            <div className={s.row}>
              {(Object.keys(LABELS) as Array<keyof typeof LABELS>).map((l) => (
                <FilterChip key={l} selected={label === l} onClick={() => setLabel(l)}>
                  {LABELS[l]}
                </FilterChip>
              ))}
            </div>
            <Button size="sm" variant="secondary" onClick={save}>
              Télécharger la prise et le clip du prof (WAV)
            </Button>
            <p>
              À ranger dans <code>fixtures-local/pronunciation/{todayIso()}/</code> (ignoré par git).
            </p>
          </div>
        </Section>
      )}
    </Page>
  );
}
