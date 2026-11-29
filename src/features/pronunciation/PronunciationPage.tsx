import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasBlockingCheck, MIC_PROCESSING } from '../../domain/audio/analysis';
import { eligible, matchesFilter, type PoolFilter } from '../../domain/pronunciation/picker';
import { MAX_ATTEMPTS, SESSION_LENGTH } from '../../domain/pronunciation/session';
import { usePronunciationPool } from '../../hooks/data';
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
  const navigate = useNavigate();
  const pool = usePronunciationPool();
  const [filter, setFilter] = useState<PoolFilter>('all');
  const [game, setGame] = useState<{ key: number; filter: PoolFilter } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const recorder = useRef<Recorder | null>(null);
  const mode = hasBlockingCheck() ? 'game' : 'compare';

  // close() releases the stream; the recorder can open again (« Encore une série »).
  const closeMic = useCallback(() => recorder.current?.close(), []);
  // Leaving the screen (back button included) closes the mic.
  useEffect(() => closeMic, [closeMic]);

  const history = useMemo(() => readHistory(), [game?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const latestLessonId = pool?.latestLessonId;
  const lessonHasClips = !!pool?.items.some((i) => matchesFilter(i, 'lesson', latestLessonId));
  const available = pool ? eligible(pool.items, filter, history, latestLessonId).length : 0;
  const total = Math.min(SESSION_LENGTH, available);
  const quit = () => navigate('/pratiquer', { replace: true });

  const start = async (f: PoolFilter) => {
    if (opening) return;
    setError(null);
    setOpening(true);
    try {
      recorder.current ??= createRecorder();
      await recorder.current.open({ processing: MIC_PROCESSING });
      setGame((g) => ({ key: (g?.key ?? 0) + 1, filter: f }));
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

  if (game && pool && recorder.current)
    return (
      <Game
        key={game.key}
        pool={pool.items}
        filter={game.filter}
        latestLessonId={latestLessonId}
        recorder={recorder.current}
        mode={mode}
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
        <p className={s.lead}>
          Ton prof dit un mot, tu le répètes, et je te dis si le rythme et les syllabes collent.
        </p>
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
              : mode === 'game'
                ? `${total} élément${total > 1 ? 's' : ''} · jusqu'à ${MAX_ATTEMPTS} essais chacun`
                : `${total} élément${total > 1 ? 's' : ''} à écouter et répéter`}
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
