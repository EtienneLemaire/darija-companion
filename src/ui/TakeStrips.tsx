import type { CSSProperties, ReactNode } from 'react';
import s from './TakeStrips.module.css';
import { cx } from './cx';

/**
 * Pronunciation strips (designed "Écoute et répète"): the teacher's clip and the learner's take on
 * one time axis, syllables as bars, consonants as thin bars, numbered markers on what differs.
 * Positions are fractions (0–1) of the teacher's speech. Presentational only.
 */

export type StripTone =
  /** Teacher syllable (already heard, or all of them). */
  | 'teacher'
  /** Teacher syllable still ahead of the playhead. */
  | 'teacherAhead'
  | 'learner'
  /** Learner sound while recording. */
  | 'learnerLive'
  /** Extra syllable: outlined in the warning colour. */
  | 'extra'
  /** Consonant (thin bar). */
  | 'consonant'
  | 'consonantLearner'
  /** The learner's consonant, too short. */
  | 'consonantShort'
  /** The teacher's length, dashed, on the learner's row. */
  | 'consonantGhost';

export interface StripBar {
  from: number;
  to: number;
  tone: StripTone;
}

export interface StripMark {
  n: number;
  at: number;
  row: 'teacher' | 'learner';
}

export type StripLegend =
  'positions' | Array<{ swatch: 'syllable' | 'consonant' | 'short' | 'ghost'; label: string }>;

const pct = (x: number) => `${Math.max(0, Math.min(1, x)) * 100}%`;

function Track({ bars, marks, playhead }: { bars: StripBar[]; marks: StripMark[]; playhead?: number }) {
  return (
    <div className={s.track}>
      <span className={s.base} />
      {bars.map((b, i) => (
        <span
          key={i}
          className={cx(s.bar, s[b.tone])}
          style={{ left: pct(b.from), width: `max(6px, ${pct(b.to - b.from)})` }}
        />
      ))}
      {marks.map((m) => (
        <span key={m.n} className={s.mark} style={{ left: `calc(${pct(m.at)} - 10px)` }}>
          {m.n}
        </span>
      ))}
      {playhead !== undefined && <span className={s.playhead} style={{ left: pct(playhead) }} />}
    </div>
  );
}

export function TakeStrips({
  title,
  aside,
  teacher,
  learner,
  placeholder = 'à toi juste après',
  playhead,
  marks = [],
  band,
  legend = 'positions',
  label = 'Comparaison avec le prof',
}: {
  title?: ReactNode;
  aside?: ReactNode;
  teacher: StripBar[];
  /** null: the learner hasn't spoken yet (dashed placeholder). */
  learner: StripBar[] | null;
  placeholder?: string;
  playhead?: { row: 'teacher' | 'learner'; at: number };
  marks?: StripMark[];
  /** Highlight behind both rows (where the first difference is). */
  band?: { from: number; to: number };
  legend?: StripLegend;
  label?: string;
}) {
  return (
    <section className={cx(s.card, title !== undefined && s.cardResult)} aria-label={label}>
      {title !== undefined && (
        <div className={s.head}>
          <span className={s.title}>{title}</span>
          {aside && <span className={s.aside}>{aside}</span>}
        </div>
      )}
      <div className={s.rows}>
        {band && (
          <span
            aria-hidden="true"
            className={s.band}
            style={{ '--from': band.from, '--to': band.to } as CSSProperties}
          />
        )}
        <div className={s.row}>
          <span className={s.who}>Prof</span>
          <Track
            bars={teacher}
            marks={marks.filter((m) => m.row === 'teacher')}
            playhead={playhead?.row === 'teacher' ? playhead.at : undefined}
          />
        </div>
        <div className={s.row}>
          <span className={cx(s.who, learner && s.whoActive)}>Toi</span>
          {learner ? (
            <Track
              bars={learner}
              marks={marks.filter((m) => m.row === 'learner')}
              playhead={playhead?.row === 'learner' ? playhead.at : undefined}
            />
          ) : (
            <div className={s.placeholder}>{placeholder}</div>
          )}
        </div>
      </div>
      {legend === 'positions' ? (
        <div aria-hidden="true" className={s.positions}>
          <span>début</span>
          <span>milieu</span>
          <span>fin</span>
        </div>
      ) : (
        <div aria-hidden="true" className={s.legend}>
          {legend.map((l) => (
            <span key={l.label}>
              <span className={cx(s.swatch, s[`swatch_${l.swatch}`])} />
              {l.label}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export type AttemptDot = 'current' | 'empty' | 'used' | 'passed' | 'missed';

/** The 4 attempts of a round. */
export function AttemptDots({ dots, small }: { dots: AttemptDot[]; small?: boolean }) {
  return (
    <span className={cx(s.dots, small && s.dotsSmall)} aria-hidden="true">
      {dots.map((d, i) => (
        <span key={i} className={cx(s.dot, s[`dot_${d}`])} />
      ))}
    </span>
  );
}

/** One segment per item of the series. */
export function SeriesProgress({ total, done, label }: { total: number; done: number; label: string }) {
  return (
    <>
      <div
        className={s.series}
        style={{ gridTemplateColumns: `repeat(${Math.max(1, total)}, minmax(0, 1fr))` }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Progression de la série"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cx(s.segment, i < done ? s.segmentDone : i === done && s.segmentCurrent)}
          />
        ))}
      </div>
      <span className={s.seriesCount}>{label}</span>
    </>
  );
}
