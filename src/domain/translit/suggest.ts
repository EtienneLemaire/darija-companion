/**
 * suggestArabic(latin, sources) — ARABIC_TRANSLITERATION_PLAN.md §4.
 *
 * Per word, candidates come from, in priority: the user's notebook, the DODa lexicon, and only
 * when both are silent, the letter rules. A suggestion is never saved by itself: the caller
 * shows it and the user taps it.
 */
import { lookupKey } from './key.ts';
import {
  addArticle,
  CLOSING_PUNCT,
  convertPunct,
  isLongImperfective,
  isSeparateNegation,
  joinedPreposition,
  negationKey,
  OPENING_PUNCT,
  skeletonKey,
  splitArticle,
  splitImperfective,
  stripNegation,
  tokenize,
} from './morphology.ts';
import { rulesTransliterate } from './rules.ts';
import type { ArabicSuggestion, Candidate, SuggestSources, WordSuggestion } from './types.ts';

const MAX_CANDIDATES = 3;

function fromNotebook(key: string, src: SuggestSources): Candidate[] {
  return (src.notebook?.words.get(key) ?? []).map((arabic, i) => ({
    arabic,
    source: 'notebook' as const,
    score: 100 - i,
  }));
}

function fromLexicon(key: string, src: SuggestSources): Candidate[] {
  return (src.lexicon?.words[key] ?? []).map((arabic, i) => ({
    arabic,
    source: 'doda' as const,
    score: 50 - i,
  }));
}

const lookup = (key: string, src: SuggestSources) => [...fromNotebook(key, src), ...fromLexicon(key, src)];

/** Same Arabic once, in first-seen order; tagged `notebook` if the notebook has it. */
function merge(list: Candidate[]): Candidate[] {
  const out: Candidate[] = [];
  for (const c of list) {
    const same = out.find((o) => o.arabic === c.arabic);
    if (!same) out.push({ ...c });
    else if (c.source === 'notebook' && same.source !== 'notebook') {
      same.source = 'notebook';
      same.score = Math.max(same.score, c.score);
    }
  }
  return out.slice(0, MAX_CANDIDATES);
}

/**
 * Notebook, then DODa, for one key. `kanbghi`: ك + the conjugated stem (كنبغي) goes before DODa's
 * long spelling (كانبغي) when the stem is known.
 */
function lookupWord(key: string, src: SuggestSources): Candidate[] {
  const whole = lookup(key, src);
  const imp = splitImperfective(key);
  if (imp && (!whole.length || whole.some((c) => isLongImperfective(c.arabic)))) {
    const derived = lookup(imp.stemKey, src)
      .filter((c) => c.arabic.startsWith(imp.person))
      .map((c) => ({ ...c, arabic: imp.prefix + c.arabic }));
    if (derived.length) {
      return [
        ...whole.filter((c) => c.source === 'notebook'),
        ...derived,
        ...whole.filter((c) => c.source !== 'notebook'),
      ];
    }
  }
  return whole;
}

const withArticle = (list: Candidate[]) => list.map((c) => ({ ...c, arabic: addArticle(c.arabic) }));

/** Candidates for one Latin word (no spaces, no surrounding punctuation). Never empty. */
export function wordCandidates(word: string, src: SuggestSources): Candidate[] {
  const key = lookupKey(word);
  if (!key) return [{ arabic: word, source: 'rules', score: 0 }];
  const article = splitArticle(word);
  const baseKey = article ? lookupKey(article.rest) : key;
  let found: Candidate[];

  if (article) {
    // `l-flous`: look up `flous`, write ال + word. DODa's informal joined spelling (لفلوس) comes after.
    const whole = lookupWord(key, src);
    found = [
      ...whole.filter((c) => c.source === 'notebook'),
      ...withArticle(lookupWord(baseKey, src)),
      ...whole.filter((c) => c.source !== 'notebook' && c.arabic.startsWith('ال')),
    ];
    if (!found.length) found = whole;
  } else {
    found = lookupWord(key, src);
    // `lflous` with no hyphen: ال + `flous` when `flous` is known and `lflous` is not.
    if (!found.length && /^l/i.test(word) && key.length > 2)
      found = withArticle(lookupWord(key.slice(1), src));
  }

  if (!found.length) {
    // `3ndich`: DODa writes the negation joined (ماعنديش) → look up `ma3ndich`, drop ما.
    const neg = negationKey(key);
    if (neg) found = lookupWord(neg, src).map((c) => ({ ...c, arabic: stripNegation(c.arabic) }));
  }

  if (merge(found).length < MAX_CANDIDATES) {
    // `sarf` → `srf`: DODa often leaves the short vowel out. Only fills the remaining places.
    const skel = skeletonKey(baseKey);
    if (skel) {
      const extra = lookupWord(skel, src).map((c) => ({ ...c, score: c.score - 30 }));
      found = [...found, ...(article ? withArticle(extra) : extra)];
    }
  }

  if (!found.length) {
    const arabic = article ? addArticle(rulesTransliterate(article.rest)) : rulesTransliterate(word);
    found = [{ arabic: arabic || word, source: 'rules', score: 0 }];
  }
  return merge(found);
}

/** Join positions into text: closing punctuation against the previous word, opening against the next. */
export function buildText(words: WordSuggestion[], choices: ReadonlyArray<number | undefined> = []): string {
  let out = '';
  let glueNext = false;
  words.forEach((w, i) => {
    const c = w.candidates[choices[i] ?? 0] ?? w.candidates[0];
    const text = c?.arabic ?? '';
    if (!text) return;
    const closing = w.kind === 'punct' && CLOSING_PUNCT.has(w.latin);
    if (out && !closing && !glueNext) out += ' ';
    out += text;
    glueNext = w.kind === 'punct' && OPENING_PUNCT.has(w.latin);
  });
  return out;
}

/** Suggest the Arabic script for a Latin Darija text. `null` when there is no word to convert. */
export function suggestArabic(latin: string, sources: SuggestSources): ArabicSuggestion | null {
  const tokens = tokenize(latin);
  if (!tokens.some((t) => t.kind === 'word')) return null;

  // The exact text is already in the notebook (an item or sentence typed again).
  const whole = sources.notebook?.texts.get(lookupKey(latin));
  if (whole) {
    return {
      words: [
        {
          latin: latin.trim(),
          kind: 'word',
          candidates: [{ arabic: whole, source: 'notebook', score: 100 }],
        },
      ],
      text: whole,
      wholeFromNotebook: true,
      estimated: false,
    };
  }

  const words: WordSuggestion[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    if (t.kind === 'punct') {
      words.push({
        latin: t.text,
        kind: 'punct',
        candidates: [{ arabic: convertPunct(t.text), source: 'rules', score: 0 }],
      });
      continue;
    }
    const prep = joinedPreposition(t.text, next);
    if (prep && next) {
      words.push({
        latin: `${t.text} ${next.text}`,
        kind: 'word',
        candidates: wordCandidates(next.text, sources).map((c) => ({ ...c, arabic: prep + c.arabic })),
      });
      i++;
      continue;
    }
    let candidates = wordCandidates(t.text, sources);
    if (isSeparateNegation(t.text, next)) {
      candidates = merge([
        { arabic: 'ما', source: candidates[0]?.source === 'notebook' ? 'notebook' : 'doda', score: 60 },
        ...candidates,
      ]);
    }
    words.push({ latin: t.text, kind: 'word', candidates });
  }

  const wordPositions = words.filter((w) => w.kind === 'word');
  return {
    words,
    text: buildText(words),
    wholeFromNotebook: false,
    estimated: wordPositions.every((w) => w.candidates[0]?.source === 'rules'),
  };
}
