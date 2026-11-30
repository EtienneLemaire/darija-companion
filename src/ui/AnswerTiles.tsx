import type { AlignOp, Verdict } from '../domain/answerCheck';
import s from './AnswerTiles.module.css';
import { cx } from './cx';

/** Above this many columns, tiles shrink to 28 px (a 360–390 px screen fits ~7 tiles of 36 px). */
const LARGE_MAX = 7;

/**
 * Typed answer compared letter by letter (REVIEW_V2_PLAN.md §2.3): verdict line, then two aligned
 * rows *Toi* / *Juste*. Each column is a vertical pair (typed over expected); columns are grouped
 * by word and only wrap at word gaps, so both rows stay aligned across lines.
 * Presentational: the alignment comes from `domain/answerCheck`.
 */
export function AnswerTiles({
  verdict,
  line,
  ops,
  explanation,
  note,
  spoken,
  dir = 'ltr',
}: {
  verdict: Verdict;
  line: string;
  ops: AlignOp[];
  explanation?: string;
  /** e.g. "Variante : flouss". */
  note?: string;
  /** Visually hidden sentence for screen readers. */
  spoken: string;
  /** `rtl` for Arabic (REVIEW_WRITING_PLAN.md). */
  dir?: 'ltr' | 'rtl';
}) {
  const words: AlignOp[][] = [[]];
  for (const o of ops) {
    if (o.op === 'gap') words.push([]);
    else words[words.length - 1].push(o);
  }
  const columns = ops.filter((o) => o.op !== 'gap').length;
  const small = columns > LARGE_MAX;

  return (
    <div className={s.box} data-testid="answer-tiles">
      <div className={s.head}>
        <span className={cx(s.verdict, s[verdict])}>{line}</span>
        <span className={s.caption}>Ta saisie</span>
      </div>
      <p className={s.srOnly}>{spoken}</p>
      <div className={cx(s.rows, small && s.small)} dir={dir} aria-hidden="true">
        <div className={s.labels}>
          <span>Toi</span>
          <span>Juste</span>
        </div>
        {words.map((w, i) => (
          <div key={i} className={s.word}>
            {w.map((o, k) => (
              <div key={k} className={s.col}>
                <Tile kind={typedKind(o)}>{o.typed}</Tile>
                <Tile kind={expectedKind(o)}>{o.expected}</Tile>
              </div>
            ))}
          </div>
        ))}
      </div>
      {explanation && <div className={s.explanation}>{explanation}</div>}
      {note && <div className={s.note}>{note}</div>}
    </div>
  );
}

type TileKind = 'good' | 'diff' | 'hole' | 'extra' | 'none';

function typedKind(o: AlignOp): TileKind {
  if (o.op === 'ok' || o.op === 'equiv') return o.typed ? 'good' : 'none';
  if (o.op === 'wrong') return 'diff';
  if (o.op === 'missing') return 'hole';
  return 'extra';
}

function expectedKind(o: AlignOp): TileKind {
  if (o.op === 'ok' || o.op === 'equiv') return o.expected ? 'good' : 'none';
  if (o.op === 'wrong' || o.op === 'missing') return 'diff';
  return 'none';
}

function Tile({ kind, children }: { kind: TileKind; children?: string }) {
  return <span className={cx(s.tile, s[kind])}>{kind === 'none' || kind === 'hole' ? '' : children}</span>;
}
