import { describe, expect, it } from 'vitest';
import type { Finding } from '../../src/domain/audio/analysis';
import type { CheckName } from '../../src/domain/audio/analysis/thresholds';
import {
  askText,
  findingLine,
  findingMessage,
  findingShort,
  shownFindings,
} from '../../src/domain/pronunciation/messages';

const f = (kind: CheckName, extra: Partial<Finding> = {}): Finding => ({
  kind,
  level: ['extraSyllable', 'missingSyllable', 'shortGeminate'].includes(kind) ? 'erreur' : 'conseil',
  position: 'debut',
  at: 0.1,
  from: 0,
  to: 0.2,
  ...extra,
});

const ALL: CheckName[] = [
  'extraSyllable',
  'missingSyllable',
  'shortGeminate',
  'extraPause',
  'stretched',
  'tooFast',
  'tooSlow',
];

describe('pronunciation messages', () => {
  it('every finding kind has a French message and a short form', () => {
    for (const k of ALL) {
      const m = findingMessage(f(k, { teacherCount: 2, learnerCount: 3, geminate: 'mm' }));
      expect(m.title.length).toBeGreaterThan(3);
      expect(m.text.length).toBeGreaterThan(3);
      expect(findingShort(f(k, { geminate: 'mm' })).length).toBeGreaterThan(3);
    }
  });

  it('cluster vs generic extra syllable', () => {
    expect(findingLine(f('extraSyllable', { cluster: 'kt' }))).toBe(
      "Une voyelle en trop au début : dis « kt » d'un seul coup, sans « e » entre les deux.",
    );
    expect(findingLine(f('extraSyllable', { position: 'fin', teacherCount: 2, learnerCount: 3 }))).toBe(
      'Une syllabe en trop vers la fin : le prof en fait 2, tu en fais 3.',
    );
    expect(findingMessage(f('shortGeminate', { geminate: 'll' })).title).toBe('Le « ll » est trop court');
  });

  it('at most 2 shown, erreur first', () => {
    const shown = shownFindings([
      f('tooFast', { at: 0.5 }),
      f('missingSyllable', { at: 0.9, position: 'fin' }),
      f('extraPause', { at: 0.2 }),
      f('shortGeminate', { at: 0.4, geminate: 'mm' }),
    ]);
    expect(shown.map((x) => x.kind)).toEqual(['shortGeminate', 'missingSyllable']);
  });

  it('À demander text with and without a finding', () => {
    expect(askText('kteb', f('extraSyllable', { cluster: 'kt' }))).toBe(
      'Prononciation de « kteb » : une voyelle en trop au début ?',
    );
    expect(askText('kteb')).toBe('Prononciation de « kteb » ?');
  });
});
