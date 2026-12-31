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
    sha256: '5e318b0b8113835abd14eac472df578d0be89efa6820743f16075db1e40a00b1',
  },
  {
    name: 'messages all statuses',
    fixture: 'messages/all-statuses.ndjson',
    sha256: '98dc01ba7e7f932db3b988900407742758ba25322af48e7e9c93c8954d7d0d33',
  },
  {
    name: 'messages empty statuses',
    fixture: 'messages/empty-statuses.ndjson',
    sha256: '64af35e6b78e046349828eb5fcd92ba496c56d9c0cf98bcb844c6e74969d976a',
  },
  {
    name: 'messages examples tables',
    fixture: 'messages/examples-tables.ndjson',
    sha256: '880b1f349b34ed6d9f3c1f527ae05fbd04ee096b2761ecf0cef5836e521ac9bc',
  },
  {
    name: 'legacy happy',
    fixture: 'legacy/happy.json',
    sha256: '01e91040100c16df452291b6498115e1fec1030bf2b348d8ad35539388c4551d',
  },
  {
    name: 'legacy failed',
    fixture: 'legacy/failed.json',
    sha256: 'f2afb2a7fb851350d07ebb17075cb4c316dea5ee4d3caa3097979db8cb834166',
  },
  {
    name: 'playwright real run',
    fixture: 'playwright/real-run.json',
    sha256: 'aef53d4b2137e35044598e71fef22871755c685bb39a6e799a6b9eb16e57c8fa',
  },
  {
    name: 'playwright two files',
    fixture: 'playwright/two-files.json',
    sha256: '8c056582e798810ffed3000b8597f30d3a87d72ddb87b5185eb652fb6f03790e',
  },
  {
    name: 'playwright skipped no steps',
    fixture: 'playwright/skipped-no-steps.json',
    sha256: 'b9a48292b49bcf6771d32f903bdf18786e0b9b31d2170aa281ee22b70808ef8c',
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
      '0abbb66367f86e31ebf5cca0ccb93ecdf235d22b343a8b65a5f67ccf2bade5e6',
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
          'a0665bf7eb701abf67d30f6fee169dd34908dd09f1b839e391b019fc8f380977',
      },
      {
        name: 'static',
        fixture: 'screenshot.ndjson',
        static: true,
        sha256:
          'cfb0762db8f27633834b28a60d47754295cbc88a7fc4b1415df8528266a15a05',
      },
      {
        name: 'German locale',
        fixture: 'screenshot.ndjson',
        locale: 'de',
        sha256:
          '6c811da10e5fbcabf847f4a773b35e874ba1a810bd08b94f6e7673a26ffd9d88',
      },
      {
        name: 'baseline',
        fixture: 'screenshot.ndjson',
        baseline: true,
        sha256:
          'fafe9bd916abf73c38ef101f2d482e7a6046f1c41ecb180def829c510b78e155',
      },
      {
        name: 'history and Trends',
        fixture: 'screenshot.ndjson',
        history: true,
        sha256:
          'd082d6161e11a9538e8844164c685579b7e269612a0c495741b77b1801e3276e',
      },
      {
        name: 'attachments',
        fixture: 'attachments-presentation.ndjson',
        sha256:
          'daa95f7aa90ceffa1686945884f4897c7bc6a354ebe9a301eccda96dbf5b524e',
      },
      {
        name: 'empty run',
        fixture: 'empty.ndjson',
        sha256:
          'fd39112e8c3683f183aa1b79d86d19a1416f6858a7000caa4b1d5909c7295f8c',
      },
      {
        name: 'static + locale',
        fixture: 'screenshot.ndjson',
        static: true,
        locale: 'de',
        sha256:
          '1a94ef789970e3f6a57e46850fca13ffa4d4312a4afb30f85e1e11651c1811d7',
      },
      {
        name: 'baseline + history',
        fixture: 'screenshot.ndjson',
        baseline: true,
        history: true,
        sha256:
          '57968d20b37f1f71d31332cb41979bbb5ddb266dac3837920e416c3ff65258c1',
      },
      {
        name: 'static + attachments',
        fixture: 'attachments-presentation.ndjson',
        static: true,
        sha256:
          'e2ff9ea2510f3794752e350365d0147cbd2019b68a7086c14d30ad4a90398cc7',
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
