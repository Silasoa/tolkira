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
    sha256: 'b8a830cea3ea321626ccf92e9518ee026eab1b955d7d8ae64fadf0436fd43e93',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: 'e0ac835dbb633070794246d09e465bc9f7d38a960621eed368d18f3a8b06f9e5',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: 'c3e8dec4b9569e6ff15988dabcb8475003f84d9d5ed516d6c807c4a6c05ef8e7',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '723deb5deda3950d6b61ef0b091c9b150e0f435566d77ec90a5c2115f9a592f9',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: 'eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: '6f45cc37f7416c46ffb1af9aecb278142e57ca29e2c038c7b5d4bf2d75a2af42',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: '20c03266f6c69f57db384cf66cbfc5d5e73c9da0beec0527be13d18f5a852bc4',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '4943afd50cfd69b865e41d9df08c836b4f3f244d995d7a6eb785971442ac7354',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'c035220aad650fc71c853845f6c5dc6e60df0fb83a280c58f5b9fc4552ced00d',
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
      'a7ab0158bfecf2fe6e4e43db6c79b3c15483ca827345a77f90b9e10916380563',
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
          '955286aec982b3ef59ed6ef2c266889b4d6e6aeb29f09af638f6c4f08ece4eae',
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
          'dfc471853d7b3cbf6cd9766414b17dfb50b36ed25acfef3859d4d3886661b70e',
      },
      {
        name: 'baseline',
        fixture: 'screenshot.ndjson',
        baseline: true,
        sha256:
          '7652a2685d2b6d24bc79bb34abfafde91cf1c1afcbff1e2019caaaf10f3c4ebe',
      },
      {
        name: 'history and Trends',
        fixture: 'screenshot.ndjson',
        history: true,
        sha256:
          '92f082825601a6db4ec2ad0ca5ca014e13987046b4d9a78f0cfd25a6a245497d',
      },
      {
        name: 'attachments',
        fixture: 'attachments-presentation.ndjson',
        sha256:
          'd5c24f45fae6c646cd5552b980e08b0bae78954d6d3c38791af435785d21035e',
      },
      {
        name: 'empty run',
        fixture: 'empty.ndjson',
        sha256:
          '1b7abc12ba2ce5ce0fa167fbb825eeddd40c523f76b093524693467deceff0ef',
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
          'c7e33bd31529688c889b4334ce2f3928b2ea2c484069d0e88af53ccf1c6afae7',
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
