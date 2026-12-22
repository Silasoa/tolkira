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
    sha256: 'aa209125ddd37aad8c401105df8349d96d9e7cd250e394ca33ab693c87ed58cb',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '03d4653710df0ff490e559f042b36036bfa194536a523e2cfe555303ef699ae3',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '5ad7ab083db5fa825f84256f692bd0a1a81590cad7f268dc22110694cd2a7a68',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '4ca77f1d215c94d6cda89f9ca9933064f0f88c2d717cfc4c5d45341a8673e033',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'ffcf2c9d14f1412b7d8019d85c4ed8ca5d6d536acc246fd29ff89837752856e5',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: 'f0548413b49785ff8b2bf4f8652ec7b1fc20ae214508f5c73b1ff7004cc41268',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '68b9a9940feff06a78a659986a2e20b99852deb49aafaa4e8ebe9402dfa4024b',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: 'd280d923b7fd00db4bc8adbe00159919f6d704f94b4919b2833cea5fdf7d2fdc',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '79a3ffb7bcbbec4f4cce4e3f8baab72719ea4f8a028fd03343cb192dcc33a643',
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
      '25fae5b248b38a5d5cdf22ac685851fcc135fead79268cf2f8b1550001e1478a',
    );
  });
});
