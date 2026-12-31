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
    sha256: '8d5c6893fef886d245c8250a5c8a9df7568a8b6403cbd826c2c3e38be8479d5c',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'ed6f2062c71a63fc00c0bddea6833e6917d9db937c8f6cd456550d26ae8ccd11',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: 'b7747b74fe3a6923744167c626334f6f80b6fe0ed3c3e52e4227a3c9ba2d0fc7',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: 'd5424eec3aaa6e572ccda19771598ffd4d5e71086e13bc7a4e8f2607842a9371',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '2d977a762c2efb59c949f3c07bf640db9ac3fc1e0fb2747b967baf50c68038c4',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '7c31b5f782b894e7c4e930cf24ed0482f3c7cc27149a19d61077139571a6bffd',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '7bd76b53579addd04a9b069a953c07dc27fcf3804b23d7e2539a54e72b3403de',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '953fa8d9262f677cca6a02341baf5442292cd3c3f996d35db3490ea50cb05194',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'fc76f108b21fae67dd7c7c1059140fb2b7b7efa6b383bb446307ced202befd20',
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
      'e2d67364275557933fa9550933d3b6dfb43ed17e6ed3e942e398fc5e1cf6299f',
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
          'f468ef01fd02866e933eafcfcc69bb6803d3488070326c547dedacfdb3ff47b0',
      },
      {
        name: 'static',
        fixture: 'screenshot.ndjson',
        static: true,
        sha256:
          'e84d71582f2c681eae5e7a907b88c922d447353e2af7d55c39b3f01a944ea896',
      },
      {
        name: 'German locale',
        fixture: 'screenshot.ndjson',
        locale: 'de',
        sha256:
          '51cc48e9c02637e3f079a3d05f3ea5cf7ab342dceaeb2e9d1baf61c781eb8620',
      },
      {
        name: 'baseline',
        fixture: 'screenshot.ndjson',
        baseline: true,
        sha256:
          '1f3dbe57285159fc9707333cea52a9f9151fecb7d7c4abe50d6753cb344034eb',
      },
      {
        name: 'history and Trends',
        fixture: 'screenshot.ndjson',
        history: true,
        sha256:
          '756efb29bd3cd2eca1c4956da96ff95ad03dd82a6dbd8c067266b981a1f3d262',
      },
      {
        name: 'attachments',
        fixture: 'attachments-presentation.ndjson',
        sha256:
          '02c9c750eff728b960ac0ccf599f9166c4ab6c28cd85e34fe46c8be9144d3b99',
      },
      {
        name: 'empty run',
        fixture: 'empty.ndjson',
        sha256:
          'e44adca3036ce5e8af4aaa09b8366639d037386de653381b6ac34c0a306b53a8',
      },
      {
        name: 'static + locale',
        fixture: 'screenshot.ndjson',
        static: true,
        locale: 'de',
        sha256:
          'c91d3ab7e9a6c1e6a2d479eb740e073c6cc14b162df9c2939f2da670c52a35fb',
      },
      {
        name: 'baseline + history',
        fixture: 'screenshot.ndjson',
        baseline: true,
        history: true,
        sha256:
          '9ace6e09ed398709fdda04e825501e21feeb8dbea990a183a84788024c41370e',
      },
      {
        name: 'static + attachments',
        fixture: 'attachments-presentation.ndjson',
        static: true,
        sha256:
          'd36fc7817ccf216839b5ee38fe0bd5e082b34cef782c77f2f5dbcf8eac7f79de',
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
