/**
 * Lesson note text: plain text with a light markup the editor's toolbar writes for the learner.
 *
 * - `**gras**`
 * - `[ghali]` — a Darija word or chunk: shown underlined, tappable, matched with the notebook
 * - a line starting with `- ` is a list item; a blank line separates paragraphs
 *
 * Stored as typed; nothing here rewrites it.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'bold'; children: Inline[] }
  | { t: 'darija'; v: string };

export type Block = { t: 'p'; lines: Inline[][] } | { t: 'list'; items: Inline[][] };

const INLINE = /\*\*(.+?)\*\*|\[([^\][\n]+)\]/g;
const LIST_LINE = /^\s*[-•]\s+/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'bold', children: parseInline(m[1]) });
    else {
      const v = m[2].trim();
      out.push(v ? { t: 'darija', v } : { t: 'text', v: m[0] });
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

export function parseNote(body: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ t: 'p', lines: para.map(parseInline) });
    if (list.length) blocks.push({ t: 'list', items: list.map(parseInline) });
    para = [];
    list = [];
  };
  for (const raw of body.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
    } else if (LIST_LINE.test(line)) {
      if (para.length) flush();
      list.push(line.replace(LIST_LINE, ''));
    } else {
      if (list.length) flush();
      para.push(line.trim());
    }
  }
  flush();
  return blocks;
}

/** Darija terms marked in the text, in order, without duplicates. */
export function darijaTerms(body: string): string[] {
  const seen = new Set<string>();
  const walk = (nodes: Inline[]): void => {
    for (const n of nodes) {
      if (n.t === 'darija') seen.add(n.v);
      else if (n.t === 'bold') walk(n.children);
    }
  };
  for (const b of parseNote(body)) for (const line of b.t === 'p' ? b.lines : b.items) walk(line);
  return [...seen];
}

/** The text without markup (search, reading time). */
export function plainText(body: string): string {
  return body
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\][\n]+)\]/g, '$1')
    .replace(/^\s*[-•]\s+/gm, '');
}

/** "1 min de lecture" — at least one minute (≈ 200 words a minute). */
export function readingMinutes(body: string): number {
  const words = plainText(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export interface TextEdit {
  value: string;
  start: number;
  end: number;
}

/**
 * Wrap the selection in `open` / `close` (toolbar "B" and "Darija"). Already wrapped: unwrap. An
 * empty selection inserts the markers with the caret between them. Spaces around the selection stay
 * outside the markers.
 */
export function toggleWrap(value: string, start: number, end: number, open: string, close: string): TextEdit {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(value[s])) s++;
  while (e > s && /\s/.test(value[e - 1])) e--;
  const before = value.slice(0, s);
  const sel = value.slice(s, e);
  const after = value.slice(e);
  if (before.endsWith(open) && after.startsWith(close)) {
    return {
      value: before.slice(0, -open.length) + sel + after.slice(close.length),
      start: s - open.length,
      end: e - open.length,
    };
  }
  if (sel.startsWith(open) && sel.endsWith(close) && sel.length >= open.length + close.length) {
    const inner = sel.slice(open.length, sel.length - close.length);
    return { value: before + inner + after, start: s, end: s + inner.length };
  }
  return { value: before + open + sel + close + after, start: s + open.length, end: e + open.length };
}

/** Toggle "- " on every line touched by the selection (toolbar "Liste"). */
export function toggleList(value: string, start: number, end: number): TextEdit {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const nl = value.indexOf('\n', Math.max(end - (end > start && value[end - 1] === '\n' ? 1 : 0), start));
  const lineEnd = nl === -1 ? value.length : nl;
  const lines = value.slice(lineStart, lineEnd).split('\n');
  const allList = lines.every((l) => !l.trim() || LIST_LINE.test(l));
  const next = lines.map((l) => (allList ? l.replace(LIST_LINE, '') : l.trim() && !LIST_LINE.test(l) ? `- ${l}` : l));
  const block = next.join('\n');
  const out = value.slice(0, lineStart) + block + value.slice(lineEnd);
  return { value: out, start: lineStart, end: lineStart + block.length };
}
