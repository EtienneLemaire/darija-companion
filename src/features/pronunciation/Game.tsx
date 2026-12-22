import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { toAskRepo, type PronunciationItem } from '../../data';
import { MIC_PROCESSING, T, type Passage, type Verdict } from '../../domain/audio/analysis';
import { createAutoStop, type AutoStop } from '../../domain/audio/autostop';
import { askText } from '../../domain/pronunciation/messages';
import { createPicker, type PoolFilter } from '../../domain/pronunciation/picker';
import {
  initialSession,
  MAX_ATTEMPTS,
  sessionReducer,
  SESSION_LENGTH,
  type SessionState,
} from '../../domain/pronunciation/session';
import { useItemAudioFor, useSettings } from '../../hooks/data';
import type { AnalysisClient, TeacherInfo } from '../../platform/analysis';
import { player, type PlayableClip } from '../../platform/player';
import { readHistory, recordResult, recordSkip } from '../../platform/pronunciationHistory';
import { RecorderError, type Recorder, type Recording } from '../../platform/recorder';
import {
  AttemptDots,
  BottomSheet,
  Button,
  Callout,
  Icon,
  IconButton,
  SeriesProgress,
  TakeStrips,
  useToast,
  type StripBar,
} from '../../ui';
import { cx } from '../../ui/cx';
import { DENIED_MESSAGE } from '../audio/AudioField';
import { CompareCard } from './CompareCard';
import { attemptDots, type Analysed } from './format';
import { ItemHead } from './parts';
import { Feedback } from './Feedback';
import s from './Pronunciation.module.css';
import { Summary } from './Summary';

const TEACHER_KEY = 'pron-prof';
const SELF_KEY = 'pron-moi';
/** The take starts this long after the teacher's clip ends (§3.2). */
const START_DELAY_MS = 150;
/** « Les deux »: teacher, then the learner, this far apart. */
const BOTH_GAP_MS = 400;

const micMessage = (e: unknown) =>
  e instanceof RecorderError && e.kind === 'denied'
    ? DENIED_MESSAGE
    : e instanceof Error
      ? e.message
      : 'Micro indisponible.';

/** One passage of a clip. Its times count from the clip as played (after the trim, if it has one). */
const cut = (c: PlayableClip, p: Passage): PlayableClip => ({
  data: c.data,
  mime: c.mime,
  trimStartMs: (c.trimStartMs ?? 0) + p.fromMs,
  trimEndMs: (c.trimStartMs ?? 0) + p.toMs,
});

const clock = (ms: number) => {
  const sec = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

interface LiveRun {
  start: number;
  end: number;
}

export function Game({
  pool,
  filter,
  latestLessonId,
  recorder,
  client,
  mode,
  onQuit,
  onAgain,
  onFinished,
}: {
  pool: PronunciationItem[];
  filter: PoolFilter;
  latestLessonId?: string;
  recorder: Recorder;
  client: AnalysisClient;
  mode: SessionState['mode'];
  onQuit: () => void;
  onAgain: () => void;
  onFinished: () => void;
}) {
  const toast = useToast();
  const settings = useSettings();
  const items = useMemo(() => new Map(pool.map((i) => [i.id, i])), [pool]);

  // The series: lazy weighted draws, a pure reducer for the rounds.
  const picker = useRef<ReturnType<typeof createPicker> | null>(null);
  picker.current ??= createPicker(pool, { filter, history: readHistory(), latestLessonId });
  const [state, dispatch] = useReducer(sessionReducer, undefined, () =>
    initialSession(mode, Math.max(1, Math.min(SESSION_LENGTH, picker.current!.remaining))),
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  const round = state.round;
  const itemId = round?.itemId;
  const item = itemId ? items.get(itemId) : undefined;
  const speaker = item?.voice ? `${item.voice} parle` : 'Ton prof parle';
  const kind = item?.type === 'sentence' ? 'sentence' : 'word';
  // undefined while loading, never the previous item's answer: a stale "no recording" would skip
  // the round at once, then the next one, and so on through the whole pool.
  const clip = useItemAudioFor(itemId);

  const [teacher, setTeacher] = useState<{ itemId: string; info: TeacherInfo } | null>(null);
  const [take, setTake] = useState<Recording | null>(null);
  const [result, setResult] = useState<Analysed | null>(null);
  /** Closeness of the take before this one, on the same item. */
  const [previous, setPrevious] = useState<number | undefined>();
  const [lastVerdict, setLastVerdict] = useState<Map<string, Verdict>>(new Map());
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [micReady, setMicReady] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const [skips, setSkips] = useState(0);
  const [listenNonce, setListenNonce] = useState(0);
  const [progress, setProgress] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);

  // ---- Draw the next item (once per slot: StrictMode runs effects twice).
  const drawn = useRef('');
  useEffect(() => {
    if (state.phase !== 'loading' || state.round) return;
    const slot = `${state.results.length}:${skips}`;
    if (drawn.current === slot) return;
    drawn.current = slot;
    const next = picker.current!.next();
    dispatch(next ? { type: 'roundStart', itemId: next.id } : { type: 'poolEmpty' });
  }, [state.phase, state.round, state.results.length, skips]);

  // ---- Load the round's clip: too long or unusable → dropped without a word (§3.5).
  useEffect(() => {
    if (state.phase !== 'loading' || !itemId || clip === undefined) return;
    let cancelled = false;
    const it = items.get(itemId);
    const skip = (reason: 'long' | 'unusable') => {
      if (cancelled) return;
      if (it) recordSkip(itemId, reason, it.updatedAt);
      setSkips((n) => n + 1);
      dispatch({ type: 'clipSkipped' });
    };
    void (async () => {
      await Promise.resolve(); // after a StrictMode remount, only the live run acts
      if (cancelled) return;
      if (!clip || !it) return skip('unusable');
      if (clip.durationMs > T.maxClipMs) return skip('long');
      try {
        const { decodeForAnalysis } = await import('../../platform/audioCodec');
        const samples = await decodeForAnalysis(clip);
        if (cancelled) return;
        const info = await client.teacher(itemId, samples);
        if (cancelled) return;
        if (!info.usable) return skip('unusable');
        setTeacher({ itemId, info });
        setTake(null);
        setResult(null);
        setPrevious(undefined);
        dispatch({ type: 'clipReady' });
      } catch {
        skip('unusable');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.phase, itemId, clip, items, client]);

  // ---- Recording: live level → auto-stop and the learner's live strip.
  const takeToken = useRef(0);
  const recStart = useRef(0);
  const autoStop = useRef<AutoStop | null>(null);
  const floorDb = useRef(Infinity);
  const runs = useRef<LiveRun[]>([]);
  const speechAt = useRef<number | null>(null);
  const stopping = useRef(false);
  const [liveBars, setLiveBars] = useState<StripBar[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const stopTakeRef = useRef<() => Promise<void>>(async () => undefined);

  const onLevel = useCallback((rms: number) => {
    const t = performance.now() - recStart.current;
    const db = 20 * Math.log10(rms + 1e-9);
    floorDb.current = Math.min(db, floorDb.current + 0.05);
    if (db > -50 && db > floorDb.current + 15) {
      speechAt.current ??= t;
      const last = runs.current[runs.current.length - 1];
      if (last && t - last.end < 60) last.end = t;
      else runs.current.push({ start: t, end: t });
    }
    if (autoStop.current?.push(rms, t)) void stopTakeRef.current();
  }, []);

  const finish = useCallback((res: Analysed, forItem: string) => {
    setResult(res);
    if (res.ok) setLastVerdict((m) => new Map(m).set(forItem, res.verdict));
    dispatch({
      type: 'analysed',
      outcome: res.ok ? { ok: true, passed: res.verdict === 'same' } : { ok: false, reason: res.reason },
    });
  }, []);

  stopTakeRef.current = async () => {
    const st = stateRef.current;
    const it = st.round ? items.get(st.round.itemId) : undefined;
    if (stopping.current || st.phase !== 'recording' || !it) return;
    stopping.current = true;
    const token = ++takeToken.current;
    dispatch({ type: 'stopped' });
    const rec: Recording | null = await recorder.stop().catch(() => null);
    if (token !== takeToken.current) return;
    setTake(rec);
    if (!rec) return finish({ ok: false, reason: 'silent', elapsedMs: 0 }, it.id);
    try {
      const { decodeForAnalysis } = await import('../../platform/audioCodec');
      const samples = await decodeForAnalysis(rec);
      if (token !== takeToken.current) return;
      const res = await client.compare(it.id, samples, it.type === 'sentence' ? 'sentence' : 'word');
      if (token === takeToken.current) finish(res, it.id);
    } catch {
      if (token === takeToken.current) finish({ ok: false, reason: 'failed', elapsedMs: 0 }, it.id);
    }
  };

  /** Abandon whatever is in flight (skip, background, leaving). */
  const abandon = useCallback(() => {
    takeToken.current++;
    player.stop();
    recorder.cancel();
  }, [recorder]);

  // ---- Listening: the teacher's clip, then the take starts 150 ms after it ends.
  useEffect(() => {
    if (
      state.phase !== 'listening' ||
      !micReady ||
      micError ||
      !clip ||
      !teacher ||
      teacher.itemId !== itemId
    )
      return;
    let cancelled = false;
    let raf = 0;
    let timer = 0;
    let started = false;
    let begun = false;
    const info = teacher.info;
    const t0 = performance.now();
    setProgress(0);
    const tick = () => {
      setProgress((performance.now() - t0 - info.spanStartMs) / Math.max(1, info.spanMs));
      raf = requestAnimationFrame(tick);
    };
    const begin = () => {
      if (begun) return;
      begun = true;
      cancelAnimationFrame(raf);
      setProgress(1);
      timer = window.setTimeout(async () => {
        try {
          await recorder.start({ onLevel });
          if (cancelled) return recorder.cancel();
          recStart.current = performance.now();
          // The cue appears only now that the take has started (nothing said before it is lost).
          dispatch({ type: 'listened' });
        } catch (e) {
          if (!cancelled) setMicError(micMessage(e));
        }
      }, START_DELAY_MS);
    };
    const unsub = player.subscribe((k) => {
      if (k === TEACHER_KEY) started = true;
      else if (started && !cancelled) {
        started = false;
        begin();
      }
    });
    player
      .play(clip, TEACHER_KEY)
      .then(() => {
        if (!cancelled) raf = requestAnimationFrame(tick);
      })
      .catch(() => {
        // Autoplay refused or undecodable: go on to the take anyway.
        if (!cancelled) begin();
      });
    return () => {
      cancelled = true;
      unsub();
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      player.stop(TEACHER_KEY);
    };
  }, [state.phase, micReady, micError, clip, teacher, itemId, listenNonce, recorder, onLevel]);

  useEffect(() => {
    if (state.phase !== 'recording') return;
    stopping.current = false;
    autoStop.current = createAutoStop(kind === 'sentence' ? 1500 : 1000);
    floorDb.current = Infinity;
    runs.current = [];
    speechAt.current = null;
    setLiveBars([]);
    setElapsed(0);
    const spanMs = teacher?.info.spanMs ?? 1000;
    const cap = window.setTimeout(() => void stopTakeRef.current(), Math.max(4000, 3 * spanMs));
    const iv = window.setInterval(() => {
      const now = performance.now() - recStart.current;
      setElapsed(now);
      const origin = speechAt.current;
      if (origin === null) return;
      setLiveBars(
        runs.current.map((r, i) => ({
          from: (r.start - origin) / spanMs,
          to: (Math.max(r.end, r.start + 30) - origin) / spanMs,
          tone: i === runs.current.length - 1 && now - r.end < 120 ? 'learnerLive' : 'learner',
        })),
      );
    }, 100);
    return () => {
      clearTimeout(cap);
      clearInterval(iv);
    };
  }, [state.phase, kind, teacher]);

  // ---- Analysing: a spinner only if it takes longer than 150 ms.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (state.phase !== 'analysing') return;
    const t = window.setTimeout(() => setSlow(true), 150);
    return () => clearTimeout(t);
  }, [state.phase]);

  // ---- Background: close the mic; coming back reopens it and restarts the round at listening.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        abandon();
        recorder.close();
        setMicReady(false);
        dispatch({ type: 'interrupted' });
      } else if (stateRef.current.phase !== 'summary') {
        recorder
          .open({ processing: MIC_PROCESSING })
          .then(() => setMicReady(true))
          .catch((e) => setMicError(micMessage(e)));
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [abandon, recorder]);

  // Leaving: nothing keeps playing or recording (the page closes the mic).
  useEffect(() => () => abandon(), [abandon]);

  // ---- End of the series: mic closed, history written.
  useEffect(() => {
    if (state.phase === 'summary') onFinished();
  }, [state.phase, onFinished]);
  const recorded = useRef(0);
  useEffect(() => {
    for (; recorded.current < state.results.length; recorded.current++) {
      const r = state.results[recorded.current];
      recordResult(r.itemId, mode === 'game' ? r.stars : 1);
    }
  }, [state.results, mode]);

  // ---- Playback on the feedback screen.
  const bothTimer = useRef(0);
  const playTeacher = () => {
    clearTimeout(bothTimer.current);
    if (clip) void player.play(clip, TEACHER_KEY).catch(() => undefined);
  };
  const playSelf = () => {
    clearTimeout(bothTimer.current);
    if (take) void player.play({ data: take.data, mime: take.mime }, SELF_KEY).catch(() => undefined);
  };
  /** The teacher, then the learner: whole, or only the passage that differs. */
  const playPair = (prof: PlayableClip, self: PlayableClip | null) => {
    clearTimeout(bothTimer.current);
    let started = false;
    const unsub = player.subscribe((k) => {
      if (k === TEACHER_KEY) started = true;
      else if (started) {
        unsub();
        if (k === null && self)
          bothTimer.current = window.setTimeout(
            () => void player.play(self, SELF_KEY).catch(() => undefined),
            BOTH_GAP_MS,
          );
      }
    });
    void player.play(prof, TEACHER_KEY).catch(() => unsub());
  };
  const playBoth = () => clip && playPair(clip, take);
  const playSpot = () => {
    const spot = result?.ok ? result.spot : undefined;
    if (clip && take && spot) playPair(cut(clip, spot.teacher), cut(take, spot.learner));
  };
  useEffect(() => () => clearTimeout(bothTimer.current), []);

  const ask = async (id: string) => {
    const it = items.get(id);
    if (!it || asked.has(id)) return;
    try {
      await toAskRepo.add(askText(it.darijaLatin));
      setAsked((a) => new Set(a).add(id));
      toast('Ajouté à « À demander »');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur à l’enregistrement');
    }
  };

  const skip = () => {
    abandon();
    dispatch({ type: 'skip' });
  };
  const retry = () => {
    player.stop();
    setTake(null);
    if (result?.ok) setPrevious(result.closeness);
    setResult(null);
    dispatch({ type: 'retry' });
  };
  const next = () => {
    player.stop();
    dispatch({ type: 'next' });
  };
  const reopenMic = () => {
    setMicError(null);
    recorder
      .open({ processing: MIC_PROCESSING })
      .then(() => setMicReady(true))
      .catch((e) => setMicError(micMessage(e)));
  };

  if (state.phase === 'summary')
    return (
      <Summary
        results={state.results}
        items={items}
        mode={mode}
        lastVerdict={lastVerdict}
        asked={asked}
        onAsk={(id) => void ask(id)}
        onQuit={onQuit}
        onAgain={onAgain}
      />
    );

  const total = state.target;
  const done = state.results.length;
  const showArabic = !!settings?.showArabicByDefault;

  return (
    <div className={s.screen}>
      <div className={s.top}>
        <IconButton label="Quitter la série" bare onClick={onQuit} className={s.edgeLeft}>
          <Icon name="close" size={22} />
        </IconButton>
        <SeriesProgress total={total} done={done} label={`${Math.min(done + 1, total)} / ${total}`} />
        <IconButton label="Ce que je compare" bare onClick={() => setInfoOpen(true)} className={s.edgeRight}>
          <Icon name="info" size={20} />
        </IconButton>
      </div>

      {!round || !item || state.phase === 'loading' ? (
        <div className={s.loading} aria-busy="true" />
      ) : state.phase === 'feedback' ? (
        <Feedback
          item={item}
          showArabic={showArabic}
          round={round}
          mode={mode}
          result={result}
          previous={previous}
          hasTake={!!take}
          asked={asked.has(item.id)}
          askPreview={askText(item.darijaLatin)}
          onAsk={() => void ask(item.id)}
          onPlayTeacher={playTeacher}
          onPlaySelf={playSelf}
          onPlayBoth={playBoth}
          onPlaySpot={playSpot}
          onRetry={retry}
          onNext={next}
          onSkip={skip}
        />
      ) : (
        <>
          <ItemHead item={item} showArabic={showArabic} large />
          <TakeStrips
            teacher={(teacher?.info.runs ?? []).map((n) => ({
              ...n,
              tone: state.phase === 'listening' && n.to > progress ? 'teacherAhead' : 'teacher',
            }))}
            learner={state.phase === 'listening' ? null : liveBars}
            playhead={
              state.phase === 'listening'
                ? progress > 0 && progress < 1
                  ? { row: 'teacher', at: progress }
                  : undefined
                : state.phase === 'recording' && speechAt.current !== null
                  ? {
                      row: 'learner',
                      at: (elapsed - speechAt.current) / Math.max(1, teacher?.info.spanMs ?? 1),
                    }
                  : undefined
            }
          />
          <div className={s.grow} />
          {micError ? (
            <Callout
              role="alert"
              actions={
                <Button size="sm" onClick={reopenMic}>
                  Réessayer
                </Button>
              }
            >
              {micError}
            </Callout>
          ) : (
            <div className={s.bottom}>
              {mode === 'game' && (
                <div className={s.attempts}>
                  <AttemptDots dots={attemptDots(round.attempts)} />
                  <span>
                    Essai {Math.min(round.attempts + 1, MAX_ATTEMPTS)} sur {MAX_ATTEMPTS}
                  </span>
                </div>
              )}
              <div className={s.controls}>
                <button
                  type="button"
                  className={s.roundBtn}
                  disabled={state.phase !== 'listening'}
                  onClick={() => setListenNonce((n) => n + 1)}
                >
                  <span className={cx(s.roundIcon, state.phase !== 'listening' && s.roundIconOff)}>
                    <Icon name="replay" size={22} />
                  </span>
                  Réécouter
                </button>
                {state.phase === 'listening' ? (
                  <div className={s.center}>
                    <div className={s.status} role="status" aria-label={speaker}>
                      <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" className={s.ring}>
                        <circle cx="48" cy="48" r="45" className={s.ringBg} />
                        <circle
                          cx="48"
                          cy="48"
                          r="45"
                          className={s.ringFg}
                          strokeDasharray={`${Math.max(0, Math.min(1, progress)) * 283} 283`}
                          transform="rotate(-90 48 48)"
                        />
                      </svg>
                      <Icon name="speaker" size={34} className={s.statusIcon} />
                    </div>
                    <span className={s.statusLabel}>{speaker}</span>
                  </div>
                ) : state.phase === 'recording' ? (
                  <div className={s.center}>
                    <button
                      type="button"
                      className={s.mic}
                      aria-label="J'ai fini"
                      onClick={() => void stopTakeRef.current()}
                    >
                      <span className={s.halo2} />
                      <span className={s.halo1} />
                      <span className={s.micCore} />
                      <Icon name="mic" size={34} className={s.micIcon} />
                    </button>
                    <span className={cx(s.statusLabel, s.statusLabelMic)} role="timer">
                      À toi · {clock(elapsed)}
                    </span>
                  </div>
                ) : (
                  <div className={s.center}>
                    <div className={s.status} role="status" aria-label="J'écoute ta prise">
                      {slow && <span className={s.spinner} />}
                    </div>
                    <span className={s.statusLabel}>{slow ? 'Je compare…' : ' '}</span>
                  </div>
                )}
                <button type="button" className={s.roundBtn} onClick={skip}>
                  <span className={cx(s.roundIcon, s.roundIconBare)}>
                    <Icon name="skip" size={22} />
                  </span>
                  Passer
                </button>
              </div>
              {state.phase === 'recording' && (
                <p className={s.small}>Je m'arrête tout seul quand tu as fini.</p>
              )}
            </div>
          )}
        </>
      )}

      <BottomSheet open={infoOpen} title="Critères" onClose={() => setInfoOpen(false)} auto>
        <CompareCard bare />
      </BottomSheet>
    </div>
  );
}
