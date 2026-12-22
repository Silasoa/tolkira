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
    sha256: '13217bafe70d829313ddb4be842b13a444a8f769e081a6572c8ee76d16643176',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '55fd2b199a1436cad8b5c332e5b11b2676d7bdb6432a9d2470ca9065c6352a39',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '97cf8d4af27baf486955b66232c0ee0550f30433da2bcc8a2aaa5c39a66c2e12',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '74d872274e5e3319c2d981a7801fb9999e69df26fb2786ec00e9b79aee38bd4b',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '9c79213084be20e1f19ce73d346c119a619b2c31a7732f09407eb7892448b279',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '82d5a77870d740b25e0540f1adcbcea535f35d6abf3b85417a2c78688ac82c19',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '2054ae65d4cb8bb4ef73cf24211f10770c937193bc626444b2325b2b770ea043',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: 'ccaac3faa60d92a1341ad4785c494808dd704515ef848fb81724c7cc2ebcbff3',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '5afe903c5b15c4986d3ff1be5a5c5b0113703f6c1bd4a0a88f27867525f610c0',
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
      '3b4410ae41e5c5ed595b8066f884a7f3ae1721760cd81757ad292e6718f63505',
    );
  });
});
