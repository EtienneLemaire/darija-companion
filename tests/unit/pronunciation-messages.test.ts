import { describe, expect, it } from 'vitest';
import { askText, attemptLabel, VERDICT_TEXT } from '../../src/domain/pronunciation/messages';

describe('pronunciation messages', () => {
  it('one message per verdict', () => {
    expect(Object.values(VERDICT_TEXT).map((m) => m.title)).toEqual([
      'Comme le prof',
      'Presque',
      'Pas encore',
    ]);
  });
  it('À demander text and attempt labels', () => {
    expect(askText('kteb')).toBe('Prononciation de « kteb » ?');
    expect([attemptLabel(1), attemptLabel(3)]).toEqual(['1er essai', '3e essai']);
  });
});
