/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyseTake,
  compareTakes,
  prepareTake,
  teacherUsable,
  type TakeAnalysis,
} from '../../src/domain/audio/analysis';
import type { CheckName } from '../../src/domain/audio/analysis/thresholds';
import { decodeWav } from '../../src/domain/audio/wav';
import { spellingHints } from '../../src/domain/pronunciation/spelling';

/**
 * Calibration report (PRONUNCIATION_PLAN.md §6): runs every recorded take in
 * `fixtures-local/pronunciation/<date>/` (git-ignored, downloaded from the dev lab) through the
 * analysis and prints, per day and mic mode, a confusion table per check and the pass rate of
 * correct takes. Skipped when the folder is missing, so CI and fresh clones stay green.
 *
 * Files: `<itemId>__ref.wav` + `<itemId>__ref.json` ({ latin, type }) for the teacher clip,
 * `<itemId>__<label>__<default|raw>__<n>.wav` for the takes.
 */

const ROOT = join(process.cwd(), 'fixtures-local', 'pronunciation');

const EXPECTED: Record<string, CheckName | null> = {
  ok: null,
  'teacher-ok': null,
  epenthesis: 'extraSyllable',
  missing: 'missingSyllable',
  'short-gem': 'shortGeminate',
  fast: 'tooFast',
  slow: 'tooSlow',
  pause: 'extraPause',
  stretched: 'stretched',
};

const toArrayBuffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

function load(file: string): TakeAnalysis | null {
  const { samples } = decodeWav(toArrayBuffer(readFileSync(file)));
  const prepared = prepareTake(samples);
  return prepared ? analyseTake(prepared) : null;
}

const days = existsSync(ROOT)
  ? readdirSync(ROOT).filter((d) => statSync(join(ROOT, d)).isDirectory())
  : [];

describe.skipIf(days.length === 0)('pronunciation calibration (fixtures-local)', () => {
  it.each(days)('report for %s', (day) => {
    const dir = join(ROOT, day);
    const files = readdirSync(dir);
    const refs = new Map<string, { a: TakeAnalysis | null; latin: string; type: string }>();
    for (const f of files.filter((x) => x.endsWith('__ref.wav'))) {
      const id = f.slice(0, -'__ref.wav'.length);
      const meta = JSON.parse(readFileSync(join(dir, `${id}__ref.json`), 'utf8')) as { latin: string; type: string };
      refs.set(id, { a: load(join(dir, f)), ...meta });
    }

    // rows[mode][check] = { caught, missed, falseAlarm, correctTakes }
    type Row = { caught: number; errors: number; flagged: number; correct: number };
    const table: Record<string, Record<string, Row>> = {};
    const pass: Record<string, { passed: number; total: number }> = {};
    const unusable: string[] = [];

    for (const f of files) {
      const m = /^(.+)__([a-z-]+)__(default|raw)__\d+\.wav$/.exec(f);
      if (!m) continue;
      const [, id, label, mode] = m;
      const ref = refs.get(id);
      if (!ref || !(label in EXPECTED)) continue;
      if (!teacherUsable(ref.a)) {
        unusable.push(id);
        continue;
      }
      const res = compareTakes(ref.a!, load(join(dir, f)), spellingHints(ref.latin), {
        kind: ref.type === 'sentence' ? 'sentence' : 'word',
      });
      const found = new Set(res.ok ? res.findings.map((x) => x.kind) : []);
      const expected = EXPECTED[label];
      table[mode] ??= {};
      for (const check of Object.values(EXPECTED).filter((x): x is CheckName => !!x)) {
        const row = (table[mode][check] ??= { caught: 0, errors: 0, flagged: 0, correct: 0 });
        if (expected === check) {
          row.errors++;
          if (found.has(check)) row.caught++;
        } else if (expected === null) {
          row.correct++;
          if (found.has(check)) row.flagged++;
        }
      }
      if (expected === null) {
        pass[mode] ??= { passed: 0, total: 0 };
        pass[mode].total++;
        if (res.ok && !res.findings.some((x) => x.level === 'erreur')) pass[mode].passed++;
      }
    }

    for (const [mode, rows] of Object.entries(table)) {
      console.log(`\n${day} · micro ${mode}`);
      console.table(
        Object.fromEntries(
          Object.entries(rows).map(([check, r]) => [
            check,
            { 'erreurs repérées': `${r.caught}/${r.errors}`, 'bonnes prises signalées': `${r.flagged}/${r.correct}` },
          ]),
        ),
      );
      const p = pass[mode];
      if (p) console.log(`Bonnes prises sans erreur : ${p.passed}/${p.total}`);
    }
    if (unusable.length) console.log(`Clips inutilisables : ${[...new Set(unusable)].join(', ')}`);
    expect(refs.size).toBeGreaterThan(0);
  });
});
