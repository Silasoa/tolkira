// Intentional output change: run
// `npx vitest run -u test/render/render-golden.test.ts` and update hashes.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readHistory } from '../../src/history.js';
import { renderReport, summarizeReport } from '../../src/index.js';
import { projectSummary } from '../helpers/baseline-helpers.js';
import { CHUNK_OPTION_CASES } from '../helpers/chunk-fixtures.js';
import { fixturePath, messagesFixture } from '../helpers/fixtures.js';

// Legacy JSON without a pinned run time emits a zero timestamp, so no output
// date remains to stabilise here.

const fixtures = [
  {
    name: 'messages screenshot',
    fixture: 'messages/screenshot.ndjson',
    sha256: 'b3c03880529763aac455ad203ca54da22e304848006d244b5ae681022aa6a4f1',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '1a8fc0a791cf61386fc6f7f937948b1b8a2f7ebd16b75d4df1445515d179dc3c',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '5a8a677009782855ed4f1da8528822ff3a57ec5cad266623f445062b703c8681',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '69a07dacc2933d87744f1f399536a51fc9b1177a1243e708ed3d82fc25d3e84d',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '72ef10f512ab9a539e4bb83b43a69bee26571ba1efb1b386bbbc4ee423528ce5',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: 'ba9d71813514026e43112598abe96e8d1416747bf9475c49e03af8f93458b7ae',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: 'bddb3b13df64dfae1ee34c62830174f4e9ec47491ada7b6f45ba5605e76709a7',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '4260595e3e4332e9d95997a49cada6a9d27a9c0614086c8a8749b526cd4a899e',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '1128342cb634345c1d81e4874e965c3079e2a15b87b13180fd3268040a03495e',
  },
];

describe('render characterization', () => {
  it.each(fixtures)(
    'keeps the $name HTML byte-identical',
    async ({ fixture, sha256 }) => {
      const file = fileURLToPath(
        new URL(`../fixtures/${fixture}`, import.meta.url),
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
      new URL('../fixtures/messages/examples-tables.ndjson', import.meta.url),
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
      new URL('../fixtures/messages/screenshot.ndjson', import.meta.url),
    );
    const historyFile = fileURLToPath(
      new URL('../fixtures/history/two-runs.json', import.meta.url),
    );
    const history = await readHistory(historyFile);
    const html = await renderReport(file, {
      title: 'Characterization',
      history,
    });

    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(createHash('sha256').update(html, 'utf8').digest('hex')).toBe(
      '268ca8a17bdb295f17bb6ff1de5ab737126995d1e73df9b4437fc62502409ef3',
    );
  });

  it('keeps the option variants at the pinned pre-change bytes', async () => {
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const baseline = projectSummary(
      await summarizeReport(messagesFixture('screenshot.ndjson')),
    );
    const optionRows = [
      {
        name: 'default',
        fixture: 'screenshot.ndjson',
        sha256:
          '2373165cc7a012662cb6bdb1ae0a47326c59fe28bc16484065690ae7df245f4a',
      },
      {
        name: 'static',
        fixture: 'screenshot.ndjson',
        static: true,
        sha256:
          '6bb55e7f7307097b84306b55cd15d6389f8c3d4f839a52a4e830a10594ccb0ed',
      },
      {
        name: 'German locale',
        fixture: 'screenshot.ndjson',
        locale: 'de',
        sha256:
          'b04b561888c70ca1d71c975cc351282c7138aa3bf922771c7853b2a9a5c86d35',
      },
      {
        name: 'baseline',
        fixture: 'screenshot.ndjson',
        baseline: true,
        sha256:
          '7921a510a8ef18a04d1af64e4ec40ba9349049b3f367b93461b3ffda21126f0f',
      },
      {
        name: 'history and Trends',
        fixture: 'screenshot.ndjson',
        history: true,
        sha256:
          '61751bd27035bd9534484fcb14a56bb82093cc4602809650233123421115ccdf',
      },
      {
        name: 'attachments',
        fixture: 'attachments-presentation.ndjson',
        sha256:
          'f98aaf94dd25220a66feb6a72451a0b95b460ca19334e5e2bbdec03c103ec4fc',
      },
      {
        name: 'empty run',
        fixture: 'empty.ndjson',
        sha256:
          '8ef2865af92e900cb3a38a4be75df464c10fd2d03acd404e85610bd1c0f500e1',
      },
      {
        name: 'static + locale',
        fixture: 'screenshot.ndjson',
        static: true,
        locale: 'de',
        sha256:
          'afd095423e0290b19503878f4bc2bdede968a1562c4e7e398d3666cd00583b5f',
      },
      {
        name: 'baseline + history',
        fixture: 'screenshot.ndjson',
        baseline: true,
        history: true,
        sha256:
          '901a7e810e28ebf8a424e542d4e277121a17125727360835cdcaeef9598efc50',
      },
      {
        name: 'static + attachments',
        fixture: 'attachments-presentation.ndjson',
        static: true,
        sha256:
          '55f234f46b61bb4d7245e15f38e964d4a60e06bbd61d417225d68674e635ce5f',
      },
    ];

    expect(optionRows.map((row) => row.name).sort()).toEqual(
      CHUNK_OPTION_CASES.map((c) => c.name).sort(),
    );

    for (const row of optionRows) {
      const file = messagesFixture(row.fixture);
      const needsBaseline = row.baseline === true;
      const needsHistory = row.history === true;
      const renderOptions = {
        title: 'Chunk parity',
        ...(row.static === true ? { static: true } : {}),
        ...(row.locale !== undefined ? { locale: row.locale } : {}),
        ...(needsHistory ? { history } : {}),
        ...(needsBaseline ? { baseline } : {}),
      };
      const html = await renderReport(file, renderOptions);

      expect(
        createHash('sha256').update(html, 'utf8').digest('hex'),
        row.name,
      ).toBe(row.sha256);
    }
  });
});
