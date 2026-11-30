import { Fragment, useMemo, type ReactNode } from 'react';
import { parseNote, type Inline } from '../../../domain/noteText';
import { cx } from '../../../ui';
import s from './Notes.module.css';

interface NoteTextProps {
  body: string;
  /** Tap on a [darija] term. Without it, terms are only styled. */
  onTerm?: (term: string) => void;
  /** The term whose sheet is open (highlighted). */
  activeTerm?: string;
  clamp?: boolean;
  id?: string;
}

/** A note's text, from its light markup (src/domain/noteText.ts). */
export function NoteText({ body, onTerm, activeTerm, clamp, id }: NoteTextProps) {
  const blocks = useMemo(() => parseNote(body), [body]);
  const inline = (nodes: Inline[]): ReactNode =>
    nodes.map((n, i) => {
      if (n.t === 'text') return <Fragment key={i}>{n.v}</Fragment>;
      if (n.t === 'bold') return <strong key={i}>{inline(n.children)}</strong>;
      return onTerm ? (
        <button
          key={i}
          type="button"
          className={cx(s.dj, n.v === activeTerm && s.djActive)}
          onClick={() => onTerm(n.v)}
        >
          {n.v}
        </button>
      ) : (
        <span key={i} className={s.dj}>
          {n.v}
        </span>
      );
    });

  return (
    <div id={id} className={cx(s.text, clamp && s.clamp)}>
      {blocks.map((b, i) =>
        b.t === 'p' ? (
          <p key={i}>
            {b.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(line)}
              </Fragment>
            ))}
          </p>
        ) : (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
