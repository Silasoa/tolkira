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
    sha256: 'fa80f7c089b46e053b85244d1cc8cf6003ef4c5774dd1198183d8e9f3d46e2e8',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '1dbd267c05be79369bb53a2bd949b6eed95de90adb67eaf340e786ba52c13780',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: 'bc4cadafa7f9aa3cd065cd5dfc12025385cfdd96ba96ae8e60ab12f37ddf69f0',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: 'b7037e341aae95df4734191bbe9e3cebba46d24674a6fb3aa986772bd5b05790',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '6cccd67af5d375063f367d59f53f3913e6fa1d2ef4133b8a2ffeee8dd2646a14',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: 'ba8d28ad69b5b9435e4c4c9391d8345ce3a9ca2f1593d8ad9235ef17d2ad5118',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: 'cabb278e17c06af88bc220c56d903ec6c4acd1d9ffcc82a705f040071473be2f',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '2b0f4432cf94db43beb1bd0015a5b203d80e9331db0e9344c062ab5cf8c3088f',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'a7d096a78e9ac535fd402b620e4091d71f1bb490b78eeec2adc3f89a4533339c',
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
      'e61f53fa74997678ee64293565de8d15e246739ec91c582651de03f172300746',
    );
  });
});
