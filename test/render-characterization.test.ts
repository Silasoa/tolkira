// An intentional output change runs `npx vitest run -u test/render-golden.test.ts`,
// then replaces the failing hashes from the failure output.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readHistory } from '../src/history.js';
import { renderReport, summarizeReport } from '../src/index.js';

// Legacy JSON without a pinned run time emits a zero timestamp, so no output
// date remains to stabilise here.

const fixtures = [
  {
    name: 'messages screenshot',
    fixture: 'messages/screenshot.ndjson',
    sha256: '779605236157ed196317e2a90abbc2ef9ed4b43cbd2252e7927197fcf96ce5c9',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'd4370ccff0ffacae186a08b069ebd664317f1c3d4a4bf872803b5a4bf3ea22a6',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: 'b311f581902b884a36b30d7394c9c597b6e01facb79554e44191e7d13ca77f18',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '94e77c9735b3d51cbb2cd7c59ee147e724665f3f49a837344c39d136b9ab412a',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'e7d6b647c1e1095c4c95e9a1d36f9ce80d95dccc0237fc797cb0e1bed85b2c3e',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '9cba5594972a5e3a6d89c6bc184b3c26226ee994b71241efe66f6ff448ba16a1',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '212a7739726879b94f949e0cea99999091ed42d648d36a428b1b05b68c1c9941',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '96544dd6ac90a1dc0a342a3216713847a9b6b6dd4cef082cad9c24f2dac22a46',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '8dce47ad96ed4b3ab6be852c8a23f2b2134e2e26a6a02736a5ea626ba266ee89',
  },
];

describe('render characterization', () => {
  it.each(fixtures)(
    'keeps the $name HTML byte-identical',
    async ({ fixture, sha256 }) => {
      const file = fileURLToPath(
        new URL(`./fixtures/${fixture}`, import.meta.url),
      );
      const html = await renderReport(file, { title: 'Characterization' });

      expect(createHash('sha256').update(html, 'utf8').digest('hex')).toBe(
        sha256,
      );
    },
  );

  it('keeps the outline summary minus example at the pre-change bytes', async () => {
    // Generated from 08a0449 with the same fixture and serialization:
    // `JSON.stringify(summary, null, 2) + '\n'` was 6,152 bytes.
    const file = fileURLToPath(
      new URL('./fixtures/messages/examples-tables.ndjson', import.meta.url),
    );
    const summary = await summarizeReport(file);
    for (const scenario of summary.scenarios) delete scenario.example;
    const json = `${JSON.stringify(summary, null, 2)}\n`;

    expect(Buffer.byteLength(json, 'utf8')).toBe(6152);
    expect(createHash('sha256').update(json, 'utf8').digest('hex')).toBe(
      '88c7fb2528ac1647267ab8cc141ab5ad8427797aab87418480c7916a21d1c6b4',
    );
  });

  it('keeps the default two-run Trends HTML byte-identical', async () => {
    const file = fileURLToPath(
      new URL('./fixtures/messages/screenshot.ndjson', import.meta.url),
    );
    const historyFile = fileURLToPath(
      new URL('./fixtures/history/two-runs.json', import.meta.url),
    );
    const history = await readHistory(historyFile);
    const html = await renderReport(file, {
      title: 'Characterization',
      history,
    });

    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(createHash('sha256').update(html, 'utf8').digest('hex')).toBe(
      'b88a77bf35ca302bba21057d669034bd85e61eb2031d41996e47e62c2228e50d',
    );
  });
});
