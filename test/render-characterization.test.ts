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
    sha256: 'd6eee6bab98b2a75cb51a44ea1d94f1550d6c8f08ab63003628be38bededae26',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '776c076d3be049c0059608fd13c5a35a7c298713df3c4db9c1e25faeb8933f7f',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '1a0fdc485ce6441ae09594d48639e2ab9c44aa01f84844afeab33f68b991abdc',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '310be963d80aa3ae783535098d10ce37c3985a09500ee608fc5bf370afa81ddb',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '085d73cd9ad384bcbd0d580af205584fcb41c5fec5e4e3d26fbf194932d1139d',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '623ed6a678540be2dad1867d961a3bb6b3323ea6073fd0a92c79053e0c23478c',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '030eb4c498bf79351da6888aec621045300d4f70f2cad9472944f8846c2f4740',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '6f0f55271719da114d7615c1316ec4d6ae96e4e21d0ec8734febf4074dd735b9',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'd413fef87688e13c8d350aba57a6e8732052cfbb9576a52f6c8729d62624282d',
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
      '074f8515366ad99c6ebca729f045af6b1fef180b3b3b9053f112830ec3d1d8bd',
    );
  });
});
