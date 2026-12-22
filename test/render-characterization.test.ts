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
    sha256: 'a1aac1a76ee8d49384da978f01fd798e6e43620acfcd223756dccd4ee239d068',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'a0e96c9594181a4faaf90468049a5a411dfd5d57f9e8063a83e1acf4f0446d87',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '9779231c93a85ac9d75337320139f846bde73f03fdfe843355fbb64387f63bce',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '8be16b8ee37afec4861f2af24851c4064477c54f63d13d492237dbf0bfc275ce',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'df1f7203e14fc4609b158bb4974e80b5365875c345a0e8249a7ddd6f2f10c088',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '0055cbd8deb951d88b1c4386d29cdace8c53225c20bb3759b3efa929f790758a',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '30b6015ab70c0c3519b9dd463e85bda3949de048a5b5e5988b925affc6df018c',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '105d5ee5457e2cae4816719afa0c9a864993d413f18b36b1f24fa3561f6417ef',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '37b91ab929a306148756f39fca9b69fd0d212d6627fd0bb1a1c66c073767072e',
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
      'a8c89b4a0289699966d68cc53aec14678c366dc7daa01b764e8c9c9f43614d05',
    );
  });
});
