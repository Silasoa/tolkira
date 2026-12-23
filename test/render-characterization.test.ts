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
    sha256: 'f87c57858dac563a36b4b47322aebba9902633be02a32badc5032f1b21c6d001',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'ff42b5d04dbb039a529de7b56973f2a61456dfd354902925eddf51eb1ca49112',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: 'de10084f122f26a9db3208ac571552c967894201475201be3ad6c51e4a759fa8',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '8adcfd9b80d99ca74e8b0bcaaa0766fb7ea4b50d718da19c7b5892299751a2d4',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'a45bb067380e5124e4b45352690f23095d2077988f8e65af2bda627a1cb653bf',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '48e6d365c2e7ec6e79ff30bd9406cac3c1261c37789b33a8d6c39ce46d71d533',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '18b2bbffb132bb44b827af49490b55ccf68845a4a21ecee054367a4f53888f53',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: 'dea5aa81a09e514df9cef10999b3e8de7bf59c0cca6e9614fbd42fde31a0c26f',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'e2b11eb7e1fcf84d1e04ae61a6cecad7f50323ebf64aebd6a88d961e50438a3f',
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
      '84945db5941e739992147f12e1fae9266d0964555e08930c65a7488bebf184a2',
    );
  });
});
