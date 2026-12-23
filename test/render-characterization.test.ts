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
    sha256: '0d03c2cec5041e97d692e6fcb25adf9c761ae678848deef3a553fdcd1f008213',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '317fbeff821d9b4310e339dac93d7e246747f663f0269918b53fa28a2a6112d4',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '2bb1b6f75ed7930c7d19a1071bb6e9ed4936bb08097dc1c9a70f1a970c7984a9',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: 'b14699fda7f9140d9f64fbde191b9db3a74b3d7db500012ac5d05894d58f930e',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '79bfda0bd1def37c2f3b8cda77d19427984c3c5d1ec467024302a80060dd9385',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '451b8c6f329735a3e55720dcb66ab0ada30ff9353e82b8674a46b1982c23f81a',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: 'e2aea786d6ce002a9a9757286b55c131dc4a060c38e0de43592719ef3952a56c',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '5476b3a35ff231d54aa2cf731724b0024a97b68facd09a0518bd47d008036613',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '1b1b03a8a1c6017c7b0995dea4a760f257a34317b1f3b6309c127581635b103e',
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
      'b0eb4812a00dc95cd816a9ffc6b5c97e8cacf88ef37d920e860f831bb91e025d',
    );
  });
});
