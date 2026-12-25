import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { compareBaseline, readBaseline } from '../../src/baseline.js';
import { summarizeReport } from '../../src/index.js';
import type { SummaryScenarioIdentity } from '../../src/summary.js';
import { fixturePath, messagesFixture } from '../helpers/fixtures.js';
import {
  baselineBlock,
  cleanupTempDirs,
  cli,
  makeTempDir,
  mixedBaseline,
  mixedFeatures,
  parsedSummary,
  projectSummary,
  summarizeWithBaseline,
  validBaseline,
  writeLegacyRun,
  writeText,
  type BaselineScenario,
  type BaselineSummary,
} from '../helpers/baseline-helpers.js';
import { listsOf } from '../helpers/baseline-s4-helpers.js';

afterEach(cleanupTempDirs);

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function currentRow(
  name: string,
  overrides: Partial<SummaryScenarioIdentity> = {},
): SummaryScenarioIdentity {
  return {
    id: `id:${name}`,
    feature: 'Checkout',
    name,
    uri: 'features/checkout.feature',
    status: 'failed',
    executed: true,
    ...overrides,
  };
}

function baselineRow(
  name: string,
  overrides: Partial<BaselineScenario> = {},
): BaselineScenario {
  return {
    feature: 'Checkout',
    name,
    uri: 'features/checkout.feature',
    status: 'failed',
    executed: true,
    ...overrides,
  };
}

function emptyBaseline(): BaselineSummary {
  return { schemaVersion: 2, status: 'passed', scenarios: [] };
}

describe('summary baseline named lists', () => {
  it('adds newFailures and fixed in fixed block and entry key order', () => {
    const comparison = compareBaseline(
      {
        schemaVersion: 2,
        status: 'failed',
        scenarios: [
          baselineRow('new one', { status: 'passed' }),
          baselineRow('fixed one', { status: 'failed' }),
          baselineRow('absent one', { example: '#1.1' }),
        ],
      },
      [
        currentRow('new one', { status: 'failed', example: '#1.2' }),
        currentRow('fixed one', { status: 'passed' }),
        currentRow('unmatched new', { status: 'undefined' }),
        currentRow('unmatched added', { status: 'passed' }),
      ],
    );
    const block = comparison.block;

    expect(Object.keys(block)).toEqual([
      'status',
      'counts',
      'newFailures',
      'fixed',
      'notInThisRun',
    ]);
    const lists = listsOf(block);
    expect(lists.newFailures).toEqual([
      {
        feature: 'Checkout',
        name: 'new one',
        uri: 'features/checkout.feature',
        status: 'failed',
        executed: true,
        example: '#1.2',
      },
      {
        feature: 'Checkout',
        name: 'unmatched new',
        uri: 'features/checkout.feature',
        status: 'undefined',
        executed: true,
      },
    ]);
    expect(lists.fixed).toEqual([
      {
        feature: 'Checkout',
        name: 'fixed one',
        uri: 'features/checkout.feature',
        status: 'passed',
        executed: true,
      },
    ]);
    expect(Object.keys(lists.newFailures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'status',
      'executed',
      'example',
    ]);
    expect(Object.keys(lists.newFailures[1] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'status',
      'executed',
    ]);
    expect(Object.keys(lists.fixed[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'status',
      'executed',
    ]);
    expect(block.counts.newFailures).toBe(2);
    expect(block.counts.fixed).toBe(1);
    expect(block.notInThisRun).toHaveLength(1);
    expect(JSON.stringify(block)).not.toContain('"id"');
  });

  it('decides membership across statuses, unexecuted rows and baseline failures', () => {
    const baseline: BaselineSummary = {
      schemaVersion: 2,
      status: 'failed',
      scenarios: [
        baselineRow('new from pass', { status: 'passed' }),
        baselineRow('new from unexecuted baseline', {
          status: 'failed',
          executed: false,
        }),
        baselineRow('still failing', { status: 'failed' }),
        baselineRow('fixed failed', { status: 'failed' }),
        baselineRow('fixed undefined', { status: 'undefined' }),
        baselineRow('fixed ambiguous', { status: 'ambiguous' }),
        baselineRow('failed after baseline skip', { status: 'skipped' }),
        baselineRow('fixed to skipped', { status: 'failed' }),
        baselineRow('matched unexecuted', { status: 'failed' }),
        baselineRow('passed after baseline skip', { status: 'skipped' }),
        baselineRow('passed after baseline unexecuted', {
          status: 'unknown',
          executed: false,
        }),
      ],
    };
    const current: SummaryScenarioIdentity[] = [
      currentRow('new from pass', { status: 'failed' }),
      currentRow('new from unexecuted baseline', { status: 'ambiguous' }),
      currentRow('still failing', { status: 'failed' }),
      currentRow('fixed failed', { status: 'passed' }),
      currentRow('fixed undefined', { status: 'passed' }),
      currentRow('fixed ambiguous', { status: 'passed' }),
      currentRow('failed after baseline skip', { status: 'failed' }),
      currentRow('fixed to skipped', { status: 'skipped' }),
      currentRow('matched unexecuted', {
        status: 'failed',
        executed: false,
      }),
      currentRow('passed after baseline skip', { status: 'passed' }),
      currentRow('passed after baseline unexecuted', { status: 'passed' }),
      currentRow('unmatched undefined', { status: 'undefined' }),
      currentRow('unmatched failing', { status: 'failed' }),
      currentRow('unmatched passed', { status: 'passed' }),
      currentRow('unmatched skipped', { status: 'skipped' }),
      currentRow('unmatched pending', { status: 'pending' }),
      currentRow('unmatched unexecuted failed', {
        status: 'failed',
        executed: false,
      }),
    ];

    const block = compareBaseline(baseline, current).block;
    const { newFailures, fixed } = listsOf(block);

    expect(newFailures.map((row) => row.name)).toEqual([
      'failed after baseline skip',
      'new from pass',
      'new from unexecuted baseline',
      'unmatched failing',
      'unmatched undefined',
    ]);
    expect(newFailures.map((row) => row.status)).toEqual([
      'failed',
      'failed',
      'ambiguous',
      'failed',
      'undefined',
    ]);
    expect(fixed.map((row) => row.name)).toEqual([
      'fixed ambiguous',
      'fixed failed',
      'fixed undefined',
    ]);
    expect(fixed.map((row) => row.status)).toEqual([
      'passed',
      'passed',
      'passed',
    ]);
    for (const row of [...newFailures, ...fixed]) {
      expect(row.executed).toBe(true);
      expect(row).not.toHaveProperty('id');
      expect(row).not.toHaveProperty('change');
      expect(row).not.toHaveProperty('baseStatus');
    }
    expect(block.counts).toMatchObject({
      newFailures: 5,
      fixed: 3,
      stillFailing: 1,
      notInThisRun: 0,
      added: 3,
      ambiguous: 0,
    });
  });

  it('keeps ambiguous groups out of both lists', () => {
    const baseline: BaselineSummary = {
      schemaVersion: 2,
      status: 'failed',
      scenarios: [
        baselineRow('duplicate', { status: 'failed' }),
        baselineRow('duplicate', { status: 'passed' }),
      ],
    };
    const block = compareBaseline(baseline, [
      currentRow('duplicate', { status: 'failed' }),
      currentRow('duplicate', { status: 'passed' }),
    ]).block;

    expect(block.counts.ambiguous).toBe(1);
    expect(listsOf(block)).toEqual({ newFailures: [], fixed: [] });
  });

  it('sorts by feature, name, numeric example, missing example then URI', () => {
    const rows: SummaryScenarioIdentity[] = [
      currentRow('z', {
        feature: 'Beta',
        uri: 'features/b.feature',
        example: '#1.1',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/a.feature',
        example: '#1.10',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/a.feature',
        example: '#1.2',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/0.feature',
        example: '#1.2',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/0.feature',
      }),
      currentRow('a', {
        feature: 'Alpha',
        uri: 'features/z.feature',
      }),
      currentRow('a', {
        feature: 'alpha',
        uri: 'features/a.feature',
      }),
    ];

    const { newFailures } = listsOf(
      compareBaseline(emptyBaseline(), rows).block,
    );

    expect(
      newFailures.map((row) => [
        row.feature,
        row.name,
        row.example ?? 'none',
        row.uri,
      ]),
    ).toEqual([
      ['Alpha', 'a', 'none', 'features/z.feature'],
      ['Alpha', 'b', '#1.2', 'features/0.feature'],
      ['Alpha', 'b', '#1.2', 'features/a.feature'],
      ['Alpha', 'b', '#1.10', 'features/a.feature'],
      ['Alpha', 'b', 'none', 'features/0.feature'],
      ['Beta', 'z', '#1.1', 'features/b.feature'],
      ['alpha', 'a', 'none', 'features/a.feature'],
    ]);
  });

  it('sorts fixed rows with the same comparator', () => {
    const current: SummaryScenarioIdentity[] = [
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/b.feature',
        status: 'passed',
        example: '#1.10',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/a.feature',
        status: 'passed',
        example: '#1.2',
      }),
      currentRow('b', {
        feature: 'Alpha',
        uri: 'features/c.feature',
        status: 'passed',
      }),
      currentRow('a', {
        feature: 'Alpha',
        uri: 'features/z.feature',
        status: 'passed',
      }),
    ];
    const baseline: BaselineSummary = {
      schemaVersion: 2,
      status: 'failed',
      scenarios: current.map((row) => ({
        feature: row.feature,
        name: row.name,
        uri: row.uri,
        status: 'failed',
        executed: true,
        ...(row.example === undefined ? {} : { example: row.example }),
      })),
    };

    const { fixed } = listsOf(compareBaseline(baseline, current).block);

    expect(fixed.map((row) => [row.name, row.example ?? 'none'])).toEqual([
      ['a', 'none'],
      ['b', '#1.2'],
      ['b', '#1.10'],
      ['b', 'none'],
    ]);
  });

  it.each([50, 51, 60])(
    'caps newFailures at 50 and fixed at 50 for %i rows while counts stay complete',
    (total) => {
      const failing = Array.from({ length: total }, (_, index) =>
        currentRow(`row ${String(index).padStart(2, '0')}`),
      );
      const newBlock = compareBaseline(emptyBaseline(), failing).block;
      const newLists = listsOf(newBlock);
      expect(newBlock.counts.newFailures).toBe(total);
      expect(newLists.newFailures).toHaveLength(Math.min(50, total));
      expect(newLists.newFailures[0]?.name).toBe('row 00');
      expect(newLists.newFailures.at(-1)?.name).toBe(
        `row ${String(Math.min(50, total) - 1).padStart(2, '0')}`,
      );
      if (total > 50) {
        expect(newLists.newFailures.map((row) => row.name)).not.toContain(
          'row 50',
        );
      }

      const passing: SummaryScenarioIdentity[] = failing.map((row) => ({
        ...row,
        status: 'passed',
      }));
      const fixedBaseline: BaselineSummary = {
        schemaVersion: 2,
        status: 'failed',
        scenarios: failing.map((row) => ({
          feature: row.feature,
          name: row.name,
          uri: row.uri,
          status: 'failed',
          executed: true,
        })),
      };
      const fixedBlock = compareBaseline(fixedBaseline, passing).block;
      const fixedLists = listsOf(fixedBlock);
      expect(fixedBlock.counts.fixed).toBe(total);
      expect(fixedLists.fixed).toHaveLength(Math.min(50, total));
      expect(fixedLists.fixed[0]?.name).toBe('row 00');
      expect(fixedLists.fixed.at(-1)?.name).toBe(
        `row ${String(Math.min(50, total) - 1).padStart(2, '0')}`,
      );
    },
  );

  it('emits one fixed entry for a retried scenario by its final attempt', async () => {
    const file = messagesFixture('retry-evidence.ndjson');
    const current = await summarizeReport(file);
    const baseline = projectSummary(current);
    const row = baseline.scenarios[0];
    expect(row).toBeDefined();
    if (!row) return;
    row.status = 'failed';

    const summary = await summarizeWithBaseline(file, { baseline });
    const lists = listsOf(baselineBlock(summary));

    expect(lists.newFailures).toEqual([]);
    expect(lists.fixed).toEqual([
      {
        feature: row.feature,
        name: 'Retries an upload',
        uri: row.uri,
        status: 'passed',
        executed: true,
      },
    ]);
    expect(summary.scenarios).toHaveLength(1);
    expect(summary.scenarios[0]?.change).toBe('fixed');
  });

  it('accepts old baselines and ignores nested named lists in new baseline documents', async () => {
    const dir = await makeTempDir();
    const oldFile = await writeText(
      dir,
      'old-baseline.json',
      JSON.stringify(validBaseline()),
    );
    const oldBaseline = await readBaseline(oldFile);
    expect(oldBaseline.scenarios).toHaveLength(1);

    const current = currentRow('pays by card');
    const oldLists = listsOf(compareBaseline(oldBaseline, [current]).block);
    expect(oldLists.newFailures.map((row) => row.name)).toEqual([
      'pays by card',
    ]);
    expect(oldLists.fixed).toEqual([]);

    const nested = {
      schemaVersion: 2,
      status: 'failed',
      scenarios: [
        baselineRow('pays by card', { status: 'passed', executed: true }),
      ],
      baseline: {
        status: 'passed',
        counts: {
          newFailures: 99,
          fixed: 99,
          stillFailing: 0,
          other: 0,
          notInThisRun: 0,
          added: 0,
          ambiguous: 0,
        },
        newFailures: [
          {
            feature: 'Ignored',
            name: 'ignored new failure',
            uri: 'features/ignored.feature',
            status: 'failed',
            executed: true,
          },
        ],
        fixed: [
          {
            feature: 'Ignored',
            name: 'ignored fixed',
            uri: 'features/ignored.feature',
            status: 'passed',
            executed: true,
          },
        ],
        notInThisRun: [],
      },
    };
    const newFile = await writeText(
      dir,
      'new-baseline.json',
      JSON.stringify(nested),
    );
    const newBaseline = await readBaseline(newFile);
    const newLists = listsOf(compareBaseline(newBaseline, [current]).block);

    expect(newLists.newFailures.map((row) => row.name)).toEqual([
      'pays by card',
    ]);
    expect(newLists.fixed).toEqual([]);
    expect(JSON.stringify(newLists)).not.toContain('Ignored');
  });

  it('emits the named lists through the CLI --json with schema 2 and no baseline path', async () => {
    const dir = await makeTempDir();
    const current = await writeLegacyRun(dir, 'mixed.json', mixedFeatures());
    const baseline = await writeText(
      dir,
      'mixed-baseline.json',
      JSON.stringify(mixedBaseline(), null, 2),
    );

    const result = await cli([current, '--baseline', baseline, '--json']);

    expect(result.code, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).not.toContain('mixed-baseline.json');
    const summary = parsedSummary(result.stdout);
    expect(summary.schemaVersion).toBe(2);
    const block = baselineBlock(summary);
    expect(Object.keys(block)).toEqual([
      'status',
      'counts',
      'newFailures',
      'fixed',
      'notInThisRun',
    ]);
    const lists = listsOf(block);
    expect(lists.newFailures).toEqual([
      {
        feature: 'Checkout',
        name: 'new one',
        uri: 'features/checkout.feature',
        status: 'failed',
        executed: true,
      },
      {
        feature: 'Checkout',
        name: 'new two',
        uri: 'features/checkout.feature',
        status: 'failed',
        executed: true,
      },
    ]);
    expect(lists.fixed).toEqual([
      {
        feature: 'Checkout',
        name: 'fixed one',
        uri: 'features/checkout.feature',
        status: 'passed',
        executed: true,
      },
    ]);
    expect(block.counts).toMatchObject({
      newFailures: 2,
      fixed: 1,
      stillFailing: 3,
      notInThisRun: 1,
    });
  });
});

describe('no-baseline summary identity', () => {
  it('keeps the default summary bytes and carries no baseline lists', async () => {
    const summary = await summarizeReport(fixturePath('legacy', 'failed.json'));
    const serialized = `${JSON.stringify(summary, null, 2)}\n`;

    expect(summary.schemaVersion).toBe(2);
    expect(sha256(serialized)).toBe(
      'd73149989b1b3c8a889a23784da964f2f5f20eead3fff9b56a3c6e49e669a4f0',
    );
    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'scenarios',
    ]);
    expect(serialized).not.toContain('"baseline"');
    expect(serialized).not.toContain('newFailures');
  });
});
