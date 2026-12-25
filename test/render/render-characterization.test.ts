// An intentional output change runs `npx vitest run -u test/render-golden.test.ts`,
// then replaces the failing hashes from the failure output.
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
    sha256: '2bd2dd92150954bdf379ccb03ff0054b73170c43136716b3962e8a57c50e06f8',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'e0f874b93b83510932dc31e5fc8224b37c1b14bab2a641266cbb23b3c82ae5fd',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '87a1d2ef650ec65d9f86c4333fa7d66d72bf80141af2db68b79bfbde0a674149',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '92122f590dd14a3f093046c7645703e223beda04e8617577741e3b00751b261e',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '8e6837159ba9d196be76945a66da8bbe8a615f6db0cafd751a2c45dfbaf0fb7d',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: 'cbc3c9c9fe9dc68aecb20286252b10d5ed85475f63e90a688ae37037cf75fd16',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '6c638526102b3984f5b5ac77de088611bae4bc97b9ceb5e3639a74a3d601c350',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: '2c4c9744fc4dcc02758e60787d49c8334f079bfbe15c8858ef734cb3dc5150a4',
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
      'c72ef3afe66fa43ae44821c98b7a64d69a02a9d84b57e7f89a1b0b202c9442cf',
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
          'd0a91ae3f5692bfbd59efe47d8fb393cf57255e40f0de29c218eda44237c2794',
      },
      {
        name: 'static',
        fixture: 'screenshot.ndjson',
        static: true,
        sha256:
          'd4a7cd4ca622ae0d32382a1c5be965f93203bf7a68e82ba4b18deefb5b0fee12',
      },
      {
        name: 'German locale',
        fixture: 'screenshot.ndjson',
        locale: 'de',
        sha256:
          '74ae11e4904ade9483c2c97579a47d2b8ffc6eaf686282510997b1741269eba9',
      },
      {
        name: 'baseline',
        fixture: 'screenshot.ndjson',
        baseline: true,
        sha256:
          'd60835c0ed915ee48773f08214031bd0e5a4434948d1f1bb88a60126cb9218fb',
      },
      {
        name: 'history and Trends',
        fixture: 'screenshot.ndjson',
        history: true,
        sha256:
          'f5a442486b2ddf5f6f14d283458c4454c82607bfb54bc416faa34ae7bf5d1d5a',
      },
      {
        name: 'attachments',
        fixture: 'attachments-presentation.ndjson',
        sha256:
          'e6f474fd0c3f6d5a4919b8f05ad2b97cd45ef9fa5cbe67bd16c6a284a2560945',
      },
      {
        name: 'empty run',
        fixture: 'empty.ndjson',
        sha256:
          '1d1349cf31a99a0c7f073ece8dda9e9921ffde27d6531708f687fd578906ba85',
      },
      {
        name: 'static + locale',
        fixture: 'screenshot.ndjson',
        static: true,
        locale: 'de',
        sha256:
          'd97ceea86f2417c199fb2f136ae9aead76b44bb11b024a7bb2ce1b7809134c60',
      },
      {
        name: 'baseline + history',
        fixture: 'screenshot.ndjson',
        baseline: true,
        history: true,
        sha256:
          'c14921c18cef88ff132624e5b7d43b9eb94c73e018d7b23ee5e383c8b90137c2',
      },
      {
        name: 'static + attachments',
        fixture: 'attachments-presentation.ndjson',
        static: true,
        sha256:
          '24f5c4d22f676a8d00a87fe03ac1755f332963193b17f67530b0f9f778176dbf',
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
