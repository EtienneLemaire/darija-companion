import { useEffect, useMemo, useRef, useState } from 'react';
import {
  analyseTake,
  compareTakes,
  prepareTake,
  T,
  teacherUsable,
  type CompareResult,
  type TakeAnalysis,
} from '../../domain/audio/analysis';
import { align, type Alignment } from '../../domain/audio/analysis/dtw';
import { encodeWav } from '../../domain/audio/wav';
import { findingLine } from '../../domain/pronunciation/messages';
import { spellingHints } from '../../domain/pronunciation/spelling';
import { todayIso } from '../../domain/dates';
import { useItemAudio, usePronunciationPool } from '../../hooks/data';
import { player } from '../../platform/player';
import { createRecorder, type MicProcessing, type Recorder } from '../../platform/recorder';
import { Button, FilterChip, Page, PageHeader, PageTitle, Section } from '../../ui';
import s from './UiGallery.module.css';

/**
 * Pronunciation lab (PRONUNCIATION_PLAN.md §6), dev only: record a take against an item's clip and
 * see everything the analysis sees, then download WAVs for the calibration fixtures
 * (`fixtures-local/pronunciation/<date>/`, git-ignored: voices never go into git).
 */

const LABELS = [
  'ok',
  'teacher-ok',
  'epenthesis',
  'missing',
  'short-gem',
  'fast',
  'slow',
  'pause',
  'stretched',
] as const;

interface LabResult {
  teacher: TakeAnalysis | null;
  learner: TakeAnalysis | null;
  teacherSamples: Float32Array;
  learnerSamples: Float32Array;
  alignment: Alignment | null;
  result: CompareResult | null;
  timings: Record<string, number>;
}

function download(name: string, data: ArrayBuffer | string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PronunciationLab() {
  const pool = usePronunciationPool();
  const [itemId, setItemId] = useState<string>('');
  const item = pool?.items.find((i) => i.id === itemId);
  const clip = useItemAudio(itemId || undefined);
  const [processing, setProcessing] = useState<MicProcessing>('default');
  const [label, setLabel] = useState<(typeof LABELS)[number]>('ok');
  const [recording, setRecording] = useState(false);
  const [lab, setLab] = useState<LabResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(1);
  const rec = useRef<Recorder | null>(null);

  useEffect(() => {
    if (!itemId && pool?.items[0]) setItemId(pool.items[0].id);
  }, [pool, itemId]);
  useEffect(() => () => rec.current?.close(), []);

  const start = async () => {
    setError(null);
    try {
      rec.current?.close();
      rec.current = createRecorder();
      await rec.current.open({ processing });
      await rec.current.start();
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const stop = async () => {
    const r = rec.current;
    if (!r || !clip || !item) return;
    setRecording(false);
    try {
      const take = await r.stop();
      r.close();
      const { decodeForAnalysis } = await import('../../platform/audioCodec');
      const timings: Record<string, number> = {};
      const time = <X,>(k: string, f: () => X): X => {
        const t0 = performance.now();
        const out = f();
        timings[k] = Math.round(performance.now() - t0);
        return out;
      };
      const teacherSamples = await decodeForAnalysis(clip);
      const learnerSamples = await decodeForAnalysis(take);
      const tp = prepareTake(teacherSamples);
      const lp = prepareTake(learnerSamples);
      const teacher = time('analyse prof', () => (tp ? analyseTake(tp) : null));
      const learner = time('analyse toi', () => (lp ? analyseTake(lp) : null));
      const alignment = time('dtw', () =>
        teacher && learner ? align(teacher.features.mfcc, learner.features.mfcc) : null,
      );
      const result = time('compare (total)', () =>
        teacher
          ? compareTakes(teacher, learner, spellingHints(item.darijaLatin), {
              kind: item.type === 'sentence' ? 'sentence' : 'word',
            })
          : null,
      );
      setLab({ teacher, learner, teacherSamples, learnerSamples, alignment, result, timings });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const hints = useMemo(() => (item ? spellingHints(item.darijaLatin) : null), [item]);

  return (
    <Page>
      <PageHeader backLabel="Réglages" backTo="/reglages" />
      <PageTitle>Labo prononciation</PageTitle>

      <Section title="Prise">
        <div className={s.demoBody}>
          <label>
            Élément{' '}
            <select value={itemId} onChange={(e) => setItemId(e.target.value)}>
              {pool?.items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.darijaLatin} — {i.french}
                </option>
              ))}
            </select>
          </label>
          {pool?.items.length === 0 && <p>Aucun élément enregistré.</p>}
          {hints && (
            <p>
              Groupes de voyelles écrits : {hints.vowelGroups} · géminées :{' '}
              {hints.geminates
                .map((g) => `${g.text}@${g.interval}${g.checkable ? '' : ' (non vérifiée)'}`)
                .join(', ') || '—'}{' '}
              · groupes : {hints.clusters.map((c) => `${c.text}@${c.interval}`).join(', ') || '—'}
            </p>
          )}
          <div className={s.row}>
            {(['default', 'raw'] as const).map((m) => (
              <FilterChip key={m} selected={processing === m} onClick={() => setProcessing(m)}>
                Micro {m}
              </FilterChip>
            ))}
          </div>
          <div className={s.row}>
            {LABELS.map((l) => (
              <FilterChip key={l} selected={label === l} onClick={() => setLabel(l)}>
                {l}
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

      {lab && item && (
        <>
          <Section title="Résultat">
            <div className={s.demoBody}>
              {lab.result ? (
                lab.result.ok ? (
                  <>
                    <p>
                      r = {lab.result.r.toFixed(2)} · coût d'alignement = {lab.result.cost.toFixed(2)} (max{' '}
                      {T.maxAlignCost}) · parole prof {lab.result.teacherSpanMs} ms / toi{' '}
                      {lab.result.learnerSpanMs} ms · placement{' '}
                      {lab.result.reliablePlacement ? 'fiable' : 'non fiable'}
                    </p>
                    <ul>
                      {lab.result.findings.map((f, i) => (
                        <li key={i}>
                          [{f.level}] {findingLine(f)}
                        </li>
                      ))}
                      {!lab.result.findings.length && <li>Aucune différence.</li>}
                    </ul>
                  </>
                ) : (
                  <p>
                    Non jugée : {lab.result.reason}
                    {lab.result.cost !== undefined ? ` (coût ${lab.result.cost.toFixed(2)})` : ''}
                  </p>
                )
              ) : (
                <p>Clip du prof : aucune parole détectée.</p>
              )}
              <p>
                Clip du prof {teacherUsable(lab.teacher) ? 'utilisable' : 'inutilisable'} · bruit de fond{' '}
                {lab.teacher?.features.noiseDb.toFixed(1)} dBFS · noyaux prof{' '}
                {lab.teacher?.nuclei.length ?? 0} / toi {lab.learner?.nuclei.length ?? 0}
              </p>
              <p>
                Temps :{' '}
                {Object.entries(lab.timings)
                  .map(([k, v]) => `${k} ${v} ms`)
                  .join(' · ')}
              </p>
              <div className={s.row}>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    download(
                      `${item.id}__${label}__${processing}__${count}.wav`,
                      encodeWav(lab.learnerSamples, T.sampleRate),
                      'audio/wav',
                    );
                    setCount((n) => n + 1);
                  }}
                >
                  Télécharger ma prise (WAV)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    download(`${item.id}__ref.wav`, encodeWav(lab.teacherSamples, T.sampleRate), 'audio/wav');
                    download(
                      `${item.id}__ref.json`,
                      JSON.stringify({ latin: item.darijaLatin, type: item.type }),
                      'application/json',
                    );
                  }}
                >
                  Télécharger le clip du prof (WAV + JSON)
                </Button>
              </div>
              <p>
                À ranger dans <code>fixtures-local/pronunciation/{todayIso()}/</code> (ignoré par git).
              </p>
            </div>
          </Section>

          <Section title="Prof">
            <TakePlot a={lab.teacher} />
          </Section>
          <Section title="Toi">
            <TakePlot a={lab.learner} />
          </Section>
          <Section title="Chemin DTW">
            <PathPlot al={lab.alignment} />
          </Section>
        </>
      )}
    </Page>
  );
}

/** Energy (grey), band energy (teal), voicing (tint), speech span, nuclei extents and peaks. */
function TakePlot({ a }: { a: TakeAnalysis | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !a) return;
    const f = a.features;
    const w = (c.width = Math.max(300, f.n * 2));
    const h = (c.height = 160);
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    const x = (t: number) => (t / f.n) * w;
    const y = (db: number) => h - ((db + 80) / 80) * h;
    g.fillStyle = '#e1eeee';
    for (let t = 0; t < f.n; t++) if (f.voiced[t]) g.fillRect(x(t), 0, x(1), h);
    g.fillStyle = 'rgba(194,106,18,.25)';
    for (const nu of a.nuclei) g.fillRect(x(nu.start), 0, x(nu.end - nu.start), h);
    const line = (vals: ArrayLike<number>, color: string) => {
      g.strokeStyle = color;
      g.beginPath();
      for (let t = 0; t < f.n; t++) g[t ? 'lineTo' : 'moveTo'](x(t), y(vals[t]));
      g.stroke();
    };
    line(f.energyDb, '#9aa8a5');
    line(a.smooth, '#0e5e63');
    g.strokeStyle = '#172221';
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(0, y(f.speechDb));
    g.lineTo(w, y(f.speechDb));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#172221';
    g.fillRect(x(a.span.start), h - 4, x(a.span.end - a.span.start), 4);
    g.fillStyle = '#7a3f07';
    for (const nu of a.nuclei) g.fillRect(x(nu.peak), 0, 2, 10);
  }, [a]);
  if (!a) return <p>Aucune parole.</p>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <canvas ref={ref} />
      <p>
        {a.nuclei.length} noyaux · intervalles :{' '}
        {a.intervals
          .map((iv) => `${(iv.end - iv.start) * 10} ms${iv.silence ? ' (silence)' : ''}`)
          .join(' · ')}
      </p>
    </div>
  );
}

function PathPlot({ al }: { al: Alignment | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !al) return;
    const n = al.learnerMin.length;
    const m = al.teacherOf.length;
    const size = 200;
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f3f5f4';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = '#c9d2d0';
    g.beginPath();
    g.moveTo(0, size);
    g.lineTo(size, 0);
    g.stroke();
    g.fillStyle = '#0e5e63';
    for (const [i, j] of al.path) g.fillRect((i / n) * size, size - (j / m) * size, 1.5, 1.5);
  }, [al]);
  if (!al) return <p>Pas d'alignement.</p>;
  return (
    <>
      <canvas ref={ref} aria-label="Chemin d'alignement (prof en x, toi en y)" />
      <p>Coût moyen {al.cost.toFixed(2)} · prof en x, toi en y.</p>
    </>
  );
}
