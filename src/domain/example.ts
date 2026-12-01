/**
 * "Dans une phrase" (REVIEW_V4_PLAN.md §2): one of the sentences linked to a word or verb, drawn at
 * random when its card is shown. Undefined when there is none (no block, no placeholder).
 */
export function pickExample<T>(examples: readonly T[], random: () => number = Math.random): T | undefined {
  if (!examples.length) return undefined;
  const i = Math.min(examples.length - 1, Math.floor(random() * examples.length));
  return examples[i];
}
