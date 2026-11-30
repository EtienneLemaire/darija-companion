import { useEffect, useRef, useState } from 'react';
import { LETTERS } from '../../domain/arabic/letters';
import type { AudioInput } from '../../domain/types';
import { shareBinaryFiles } from '../../platform/files';
import { player } from '../../platform/player';
import { createRecorder, type Recorder } from '../../platform/recorder';
import { Button, Page, PageHeader, PageTitle, Section } from '../../ui';
import s from './UiGallery.module.css';

/**
 * Temporary, dev only: record the name of every letter once, then share one file per letter
 * (`<letter id>.webm`) to bundle in the alphabet sheet. Same processing as the notebook clips
 * (trim, normalise, Opus 24 kbps), mic processing off. Takes live in memory only.
 */

const fileName = (id: string, clip: AudioInput) => `${id}.${clip.mime.includes('mp4') ? 'm4a' : 'webm'}`;

const toFile = (id: string, clip: AudioInput) => ({ name: fileName(id, clip), data: clip.data, mime: clip.mime });

export function AlphabetStudio() {
  const [takes, setTakes] = useState<Record<string, AudioInput>>({});
  const [recording, setRecording] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recorder | null>(null);

  useEffect(() => () => rec.current?.close(), []);

  const start = async (id: string) => {
    setError(null);
    try {
      if (!rec.current) {
        rec.current = createRecorder();
        await rec.current.open({ processing: 'raw' });
      }
      await rec.current.start();
      setRecording(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const stop = async () => {
    const id = recording;
    const r = rec.current;
    if (!id || !r) return;
    setRecording(null);
    try {
      const { processRecording } = await import('../../platform/audioCodec');
      const out = await processRecording(await r.stop());
      if (!out.ok) return setError('Prise silencieuse, recommence.');
      if (out.take.clip.trimStartMs !== undefined)
        setError('Ce navigateur ne sait pas ré-encoder : le fichier gardera les silences.');
      setTakes((t) => ({ ...t, [id]: out.take.clip }));
      void player.play(out.take.clip, `studio-${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const send = (entries: [string, AudioInput][]) => {
    setError(null);
    shareBinaryFiles(entries.map(([id, clip]) => toFile(id, clip))).catch((e: Error) => setError(e.message));
  };

  const done = Object.keys(takes).length;

  return (
    <Page>
      <PageHeader backLabel="Réglages" backTo="/reglages" />
      <PageTitle>Studio alphabet</PageTitle>
      <Section title={`Noms des lettres · ${done} / ${LETTERS.length}`}>
        <div className={s.demoBody}>
          <p>
            Dis le nom de chaque lettre. Les prises restent en mémoire : envoie-les avant de quitter la
            page.
          </p>
          <Button disabled={done === 0 || recording !== null} onClick={() => send(Object.entries(takes))}>
            Tout envoyer ({done})
          </Button>
          {error && <p role="alert">{error}</p>}
          {LETTERS.map((l) => {
            const take = takes[l.id];
            const isRec = recording === l.id;
            return (
              <div key={l.id} className={s.row} style={{ alignItems: 'center' }}>
                <span lang="ar" dir="rtl" style={{ fontSize: '1.75rem', minWidth: '2.5rem', textAlign: 'center' }}>
                  {l.char}
                </span>
                <span style={{ flex: 1 }}>
                  {take ? '✓ ' : ''}
                  {l.nameFr} {l.nameAr && <span lang="ar">{l.nameAr}</span>}
                </span>
                {isRec ? (
                  <Button size="sm" onClick={() => void stop()}>
                    Arrêter
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant={take ? 'secondary' : 'primary'}
                    disabled={recording !== null}
                    onClick={() => void start(l.id)}
                  >
                    {take ? 'Refaire' : 'Enregistrer'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!take}
                  onClick={() => take && void player.play(take, `studio-${l.id}`)}
                >
                  Écouter
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!take}
                  onClick={() => take && send([[l.id, take]])}
                >
                  ↓
                </Button>
              </div>
            );
          })}
        </div>
      </Section>
    </Page>
  );
}
