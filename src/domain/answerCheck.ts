import type { Rating } from './types';

/**
 * Typed-answer comparison (REVIEW_V2_PLAN.md §2.2). Pure and script-agnostic at its core:
 * text → units → Levenshtein alignment → verdict. The comparison only *suggests* a rating;
 * the learner always picks one.
 *
 * Latin Darija units: lower-case, accents stripped, punctuation dropped; the digraphs
 * `ch sh kh gh` are one unit, every other letter or digit is one unit, a space is a word gap.
 * `-`, `'` and `’` inside a word are ignored (`l-flous` = `lflous`).
 *
 * Optional vowels cost nothing: a schwa `e` anywhere, and the helping vowel before the article,
 * written `a` in the course and `e` by many teachers (`ad-dar` = `ed-dar` = `d-dar` = `ddar`,
 * `al-khobz` = `l-khobz`).
 */

export type OpKind = 'ok' | 'equiv' | 'wrong' | 'missing' | 'extra' | 'gap';

export interface AlignOp {
  op: OpKind;
  /** What the learner typed at this position (absent for `missing` and a free schwa). */
  typed?: string;
  /** What was expected (absent for `extra`). */
  expected?: string;
}

export type Verdict = 'perfect' | 'close' | 'wrong';

export interface AcceptedAnswer {
  text: string;
  /** A variant (another spelling, another speaker), not the main answer. */
  variant?: boolean;
}

export interface AnswerCheck {
  ops: AlignOp[];
  /** Counted errors (wrong + missing + extra; equivalences and a free schwa cost nothing). */
  errors: number;
  verdict: Verdict;
  /** "Parfait", "Presque : 1 lettre manquante", "Pas tout à fait". */
  line: string;
  suggestion: Rating;
  /** At most one teaching line, e.g. « ou » s'écrit avec deux lettres… */
  explanation?: string;
  /** The answer the typed text was compared with. */
  answer: string;
  /** "Variante : flouss" when the closest answer isn't the main one. */
  variantNote?: string;
  /** Screen-reader sentence: "Tu as tapé flus, la réponse est flous : il manque un « o »." */
  spoken: string;
}

const GAP = ' ';
const DIGRAPHS = new Set(['ch', 'sh', 'kh', 'gh']);

/** Units that are the same sound in the course's spelling conventions. */
const CANON: Record<string, string> = { sh: 'ch', x: 'ch', '5': 'kh', '9': 'q' };
const canon = (u: string) => (u.endsWith('?') ? 'a?' : (CANON[u] ?? u));

/** Lower-case, strip accents, drop in-word separators and punctuation, collapse spaces. */
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-'’‘`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * The helping vowel before the article: `a` / `e` opening a word, before `l-` or a sun-letter
 * article (`ad-dar`, `es-sba7`, or written joined, `eddar`).
 */
const ARTICLE_VOWEL = /^[ae](?=(?:l|sh|ch|[tdrzsnj])-|(sh|ch|[tdrzsnj])\1)/;
/** Internal unit for that vowel (`a?` / `e?`): free to add or drop, shown as the bare letter. */
const OPTIONAL = '?';
const shown = (u: string) => (u.endsWith(OPTIONAL) ? u.slice(0, -1) : u);

/** `l-flous` → `l f l o u s`; `chrab` → `ch r a b`; spaces become a single gap unit. */
export function toUnits(text: string): string[] {
  const out: string[] = [];
  const raw = text.normalize('NFD').toLowerCase().replace(/[̀-ͯ]/g, '').split(/\s+/);
  for (const word of raw) {
    const s = normalizeAnswer(word);
    if (!s) continue;
    if (out.length) out.push(GAP);
    const optionalVowel = ARTICLE_VOWEL.test(word.replace(/^[^a-z0-9]+/, ''));
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === ' ') {
        out.push(GAP);
        continue;
      }
      const two = s.slice(i, i + 2);
      if (DIGRAPHS.has(two)) {
        out.push(two);
        i++;
      } else out.push(i === 0 && optionalVowel ? c + OPTIONAL : c);
    }
  }
  return out;
}

/** Cost of inserting / deleting a unit: a word gap, a schwa `e` and the article's vowel are free. */
const isFree = (u: string) => u === 'e' || u.endsWith(OPTIONAL);
const indelCost = (u: string) => (u === GAP || isFree(u) ? 0 : 1);
const subCost = (a: string, b: string) => (a === b || canon(a) === canon(b) ? 0 : 1);

/** Levenshtein over units, with the alignment. `typed` and `expected` are unit arrays. */
export function align(typed: string[], expected: string[]): AlignOp[] {
  const n = typed.length;
  const m = expected.length;
  // d[i][j] = cost of aligning typed[0..i) with expected[0..j)
  const d: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) d[i][0] = d[i - 1][0] + indelCost(typed[i - 1]);
  for (let j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + indelCost(expected[j - 1]);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const t = typed[i - 1];
      const e = expected[j - 1];
      const sub = t === GAP || e === GAP ? (t === e ? 0 : Infinity) : subCost(t, e);
      d[i][j] = Math.min(d[i - 1][j - 1] + sub, d[i - 1][j] + indelCost(t), d[i][j - 1] + indelCost(e));
    }
  }
  // Walk back, preferring a substitution on ties (keeps the two rows aligned column by column).
  const ops: AlignOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const t = typed[i - 1];
    const e = expected[j - 1];
    if (i > 0 && j > 0) {
      const sub = t === GAP || e === GAP ? (t === e ? 0 : Infinity) : subCost(t, e);
      if (d[i][j] === d[i - 1][j - 1] + sub) {
        ops.push(
          t === GAP
            ? { op: 'gap' }
            : { op: t === e ? 'ok' : sub === 0 ? 'equiv' : 'wrong', typed: shown(t), expected: shown(e) },
        );
        i--;
        j--;
        continue;
      }
    }
    if (j > 0 && d[i][j] === d[i][j - 1] + indelCost(e)) {
      ops.push(
        e === GAP
          ? { op: 'gap' }
          : isFree(e)
            ? { op: 'equiv', expected: shown(e) }
            : { op: 'missing', expected: e },
      );
      j--;
      continue;
    }
    ops.push(
      t === GAP ? { op: 'gap' } : isFree(t) ? { op: 'equiv', typed: shown(t) } : { op: 'extra', typed: t },
    );
    i--;
  }
  ops.reverse();
  // Collapse runs of gaps (a gap on both sides, or on one side only) into one.
  return ops.filter((o, k) => o.op !== 'gap' || (k > 0 && ops[k - 1].op !== 'gap' && k < ops.length - 1));
}

const isError = (o: AlignOp) => o.op === 'wrong' || o.op === 'missing' || o.op === 'extra';

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function closeLine(ops: AlignOp[], errors: number): string {
  if (errors > 1) return `Presque : ${errors} différences`;
  const e = ops.find(isError)!;
  if (e.op === 'missing') return 'Presque : 1 lettre manquante';
  if (e.op === 'extra') return 'Presque : 1 lettre en trop';
  return 'Presque : 1 lettre différente';
}

const EDGE_PUNCTUATION = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/**
 * The expected word around op index `k`, as written (`l-flous`, not `lflous`): the n-th word of
 * the expected text, n = word gaps before `k`. Tokens without a letter (`/`, `!`) don't count.
 */
function expectedWordAt(ops: AlignOp[], k: number, expected: string): string {
  const n = ops.slice(0, k).filter((o) => o.op === 'gap').length;
  const words = expected
    .split(/\s+/)
    .map((w) => w.replace(EDGE_PUNCTUATION, ''))
    .filter((w) => normalizeAnswer(w));
  return words[n] ?? '';
}

interface ExplanationRule {
  id: string;
  /** Returns the explanation when the rule applies to the error at index k. */
  test: (ops: AlignOp[], k: number, expected: string) => string | undefined;
}

const pair = (o: AlignOp, a: string[], b: string[]) =>
  o.op === 'wrong' &&
  ((a.includes(o.typed!) && b.includes(o.expected!)) || (b.includes(o.typed!) && a.includes(o.expected!)));

/** Teaching lines, first match wins (REVIEW_V2_PLAN.md §2.2). Each has a unit test. */
export const EXPLANATION_RULES: ExplanationRule[] = [
  {
    id: 'ou',
    test: (ops, k) => {
      const o = ops[k];
      if (o.op !== 'missing' && o.op !== 'extra') return undefined;
      const unit = o.expected ?? o.typed;
      const prev = ops[k - 1]?.expected;
      const next = ops[k + 1]?.expected;
      const ou = (unit === 'o' && next === 'u') || (unit === 'u' && prev === 'o');
      return ou && o.op === 'missing'
        ? '« ou » s’écrit avec deux lettres dans la graphie du cours.'
        : undefined;
    },
  },
  {
    id: 'double',
    test: (ops, k, expected) => {
      const o = ops[k];
      if (o.op !== 'missing' && o.op !== 'extra') return undefined;
      const unit = o.expected ?? o.typed;
      const neighbours = [ops[k - 1], ops[k + 1]].map((n) => n?.expected ?? n?.typed);
      if (!neighbours.includes(unit)) return undefined;
      return o.op === 'missing'
        ? `Lettre doublée : ${expectedWordAt(ops, k, expected)}.`
        : `Pas de lettre doublée : ${expectedWordAt(ops, k, expected)}.`;
    },
  },
  {
    id: 'h7',
    test: (ops, k) => (pair(ops[k], ['h'], ['7']) ? '7 (ح) et h sont deux sons différents.' : undefined),
  },
  {
    id: 'kq',
    test: (ops, k) =>
      pair(ops[k], ['k'], ['q', '9']) ? 'k (ك) et q / 9 (ق) sont deux sons différents.' : undefined,
  },
  {
    id: 'ain',
    test: (ops, k) =>
      (ops[k].op === 'missing' && ops[k].expected === '3') || pair(ops[k], ['a', "'"], ['3'])
        ? 'Le 3 (ع) est une vraie lettre : il s’écrit.'
        : undefined,
  },
];

function explain(ops: AlignOp[], expected: string): string | undefined {
  for (const rule of EXPLANATION_RULES)
    for (let k = 0; k < ops.length; k++) {
      if (!isError(ops[k])) continue;
      const text = rule.test(ops, k, expected);
      if (text) return text;
    }
  return undefined;
}

function spokenError(o: AlignOp): string {
  if (o.op === 'missing') return `il manque un « ${o.expected} »`;
  if (o.op === 'extra') return `« ${o.typed} » en trop`;
  return `« ${o.typed} » au lieu de « ${o.expected} »`;
}

/** Compare a typed answer with one expected answer. Returns null for an empty field. */
export function checkAnswer(typed: string, expected: string): AnswerCheck | null {
  const t = toUnits(typed);
  if (t.length === 0) return null;
  const e = toUnits(expected);
  const ops = align(t, e);
  const errors = ops.filter(isError).length;
  const size = e.filter((u) => u !== GAP).length;
  const verdict: Verdict =
    errors === 0 ? 'perfect' : errors <= 2 && errors <= 0.25 * size ? 'close' : 'wrong';
  const line =
    verdict === 'perfect' ? 'Parfait' : verdict === 'close' ? closeLine(ops, errors) : 'Pas tout à fait';
  const suggestion: Rating = verdict === 'perfect' ? 'good' : verdict === 'close' ? 'hard' : 'again';
  const errs = ops.filter(isError);
  const spoken =
    `Tu as tapé ${typed.trim()}, la réponse est ${expected}` +
    (errs.length === 0
      ? ' : c’est juste.'
      : errs.length <= 2
        ? ` : ${errs.map(spokenError).join(', ')}.`
        : ` : ${plural(errs.length, 'différence', 'différences')}.`);
  return {
    ops,
    errors,
    verdict,
    line,
    suggestion,
    // Only a near miss gets a teaching line: on an unrelated answer it would be noise.
    explanation: verdict === 'close' ? explain(ops, expected) : undefined,
    answer: expected,
    spoken,
  };
}

/** Compare with every accepted answer and keep the closest (the first one on a tie). */
export function bestMatch(typed: string, answers: AcceptedAnswer[]): AnswerCheck | null {
  let best: { check: AnswerCheck; answer: AcceptedAnswer } | null = null;
  for (const answer of answers) {
    const check = checkAnswer(typed, answer.text);
    if (!check) return null;
    if (!best || check.errors < best.check.errors) best = { check, answer };
  }
  if (!best) return null;
  return best.answer.variant ? { ...best.check, variantNote: `Variante : ${best.answer.text}` } : best.check;
}

/** A hint caps the rating at Hésité: the suggestion follows. */
export function capSuggestion(r: Rating | undefined, hinted: boolean): Rating | undefined {
  if (!hinted) return r;
  return r === 'again' ? 'again' : 'hard';
}
