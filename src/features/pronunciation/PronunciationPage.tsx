import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MIC_PROCESSING } from '../../domain/audio/analysis';
import { eligible, matchesFilter, type PoolFilter } from '../../domain/pronunciation/picker';
import { MAX_ATTEMPTS, SESSION_LENGTH, type SessionState } from '../../domain/pronunciation/session';
import { usePronunciationPool } from '../../hooks/data';
import { createAnalysisClient, type AnalysisClient } from '../../platform/analysis';
import { useLeave } from '../../platform/navigation';
import { readHistory } from '../../platform/pronunciationHistory';
import { createRecorder, isRecordingSupported, RecorderError, type Recorder } from '../../platform/recorder';
import { Badge, Button, Callout, FilterChip, Icon, IconButton } from '../../ui';
import { DENIED_MESSAGE } from '../audio/AudioField';
import { CompareCard } from './CompareCard';
import { Game } from './Game';
import s from './Pronunciation.module.css';

const FILTERS: Array<{ value: PoolFilter; label: string }> = [
  { value: 'all', label: 'Tout' },
  { value: 'lesson', label: 'Dernière leçon' },
  { value: 'words', label: 'Mots' },
  { value: 'sentences', label: 'Phrases' },
];

/**
 * « Écoute et répète » (PRONUNCIATION_PLAN.md §3): start screen, then a series of rounds. The mic
 * is opened once at « Commencer » and closed on the summary, on leaving, and when the app goes to
 * the background. Nothing here touches the review schedule.
 */
export function PronunciationPage() {
  const leave = useLeave();
  const pool = usePronunciationPool();
  const [filter, setFilter] = useState<PoolFilter>('all');
  const [game, setGame] = useState<{ key: number; filter: PoolFilter; mode: SessionState['mode'] } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const recorder = useRef<Recorder | null>(null);

  // close() releases the stream; the recorder can open again (« Encore une série »).
  const closeMic = useCallback(() => recorder.current?.close(), []);
  // Leaving the screen (back button included) closes the mic.
  useEffect(() => closeMic, [closeMic]);

  // The speech model loads while the learner reads this screen. A device that can't run it still gets
  // the series, to listen and compare by ear.
  const analysis = useRef<{ client: AnalysisClient; works: Promise<boolean> } | null>(null);
  const startAnalysis = useCallback(() => {
    const client = createAnalysisClient();
    const works = client.ready().then(
      () => true,
      () => false,
    );
    return { client, works };
  }, []);
  useEffect(() => {
    analysis.current = startAnalysis();
    return () => {
      analysis.current?.client.dispose();
      analysis.current = null;
    };
  }, [startAnalysis]);

  const history = useMemo(() => readHistory(), [game?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const latestLessonId = pool?.latestLessonId;
  const lessonHasClips = !!pool?.items.some((i) => matchesFilter(i, 'lesson', latestLessonId));
  const available = pool ? eligible(pool.items, filter, history, latestLessonId).length : 0;
  const total = Math.min(SESSION_LENGTH, available);
  const quit = () => leave.back('/pratiquer');

  const start = async (f: PoolFilter) => {
    if (opening) return;
    setError(null);
    setOpening(true);
    try {
      recorder.current ??= createRecorder();
      await recorder.current.open({ processing: MIC_PROCESSING });
      analysis.current ??= startAnalysis();
      const mode = (await analysis.current.works) ? 'game' : 'compare';
      setGame((g) => ({ key: (g?.key ?? 0) + 1, filter: f, mode }));
    } catch (e) {
      setError(
        e instanceof RecorderError && e.kind === 'denied'
          ? DENIED_MESSAGE
          : e instanceof Error
            ? e.message
            : 'Micro indisponible.',
      );
    } finally {
      setOpening(false);
    }
  };

  if (game && pool && recorder.current && analysis.current)
    return (
      <Game
        key={game.key}
        pool={pool.items}
        filter={game.filter}
        latestLessonId={latestLessonId}
        recorder={recorder.current}
        client={analysis.current.client}
        mode={game.mode}
        onQuit={quit}
        onAgain={() => void start(game.filter)}
        onFinished={closeMic}
      />
    );

  return (
    <div className={s.screen}>
      <div className={s.top}>
        <IconButton label="Retour à Pratiquer" bare onClick={quit} className={s.edgeLeft}>
          <Icon name="chevronLeft" size={22} />
        </IconButton>
      </div>

      <div className={s.intro}>
        <span className={s.tag}>
          <Badge tone="neutral">Expérimental</Badge>
        </span>
        <h1 className={s.h1}>Écoute et répète</h1>
        <p className={s.lead}>Ton prof ou un natif dit un mot, tu le répètes, et je te dis si ça sonne pareil.</p>
      </div>

      <CompareCard />

      <div className={s.choice}>
        <span className={s.label}>À pratiquer</span>
        <div className={s.chips}>
          {FILTERS.filter((f) => f.value !== 'lesson' || lessonHasClips).map((f) => (
            <FilterChip key={f.value} selected={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className={s.grow} />

      <div className={s.startFoot}>
        {error && (
          <Callout role="alert" tone="accent">
            {error}
          </Callout>
        )}
        <p className={s.small}>
          {pool === undefined
            ? ' '
            : total === 0
              ? 'Aucun enregistrement pour ce choix.'
              : `${total} élément${total > 1 ? 's' : ''} · jusqu'à ${MAX_ATTEMPTS} essais chacun`}
        </p>
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!pool || total === 0 || opening || !isRecordingSupported()}
          onClick={() => void start(filter)}
        >
          Commencer
        </Button>
        <p className={s.small}>Le micro reste ouvert pendant la série, puis se ferme.</p>
      </div>
    </div>
  );
}
