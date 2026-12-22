// @vitest-environment node
/// <reference types="node" />
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CompareResult } from '../../src/domain/audio/analysis';
import { createAnalysisCore } from '../../src/platform/analysisCore';
import { readWav } from './takes';
import { loadVoiceModel } from './voice';

/**
 * Your own recordings against the thresholds: takes saved from the dev lab (`/dev/prononciation`) in
 * `fixtures-local/pronunciation/<date>/` (git-ignored). Prints the distances and what was accepted;
 * skipped when there is nothing. Files: `<itemId>__ref.wav`, `<itemId>__<ok|wrong>__<n>.wav`.
 */
const ROOT = join(process.cwd(), 'fixtures-local', 'pronunciation');
const days = existsSync(ROOT) ? readdirSync(ROOT) : [];

describe.skipIf(days.length === 0)('pronunciation calibration (fixtures-local)', () => {
  it.each(days)('report for %s', async (day) => {
    const dir = join(ROOT, day);
    const embed = await loadVoiceModel();
    const core = createAnalysisCore(async () => embed);
    const rows: Array<{ take: string; label: string; distance?: string; verdict: string; spot?: string }> =
      [];
    for (const file of readdirSync(dir)) {
      const m = /^(.+)__(ok|wrong)__\d+\.wav$/.exec(file);
      if (!m) continue;
      await core.handle({ type: 'teacher', key: m[1], samples: readWav(join(dir, `${m[1]}__ref.wav`)) });
      const samples = readWav(join(dir, file));
      const r = (await core.handle({ type: 'compare', key: m[1], samples, kind: 'word' })) as CompareResult;
      rows.push({
        take: file,
        label: m[2],
        distance: r.ok ? r.distance.toFixed(3) : undefined,
        verdict: r.ok ? r.verdict : r.reason,
        spot: r.ok && r.spot ? `${r.spot.place} ${Math.round(r.spot.learner.fromMs)} ms` : undefined,
      });
    }
    console.table(rows);
    for (const label of ['ok', 'wrong']) {
      const all = rows.filter((r) => r.label === label);
      console.log(`${label} : ${all.filter((r) => r.verdict === 'same').length}/${all.length} acceptées`);
    }
    expect(rows.length).toBeGreaterThan(0);
  });
});
