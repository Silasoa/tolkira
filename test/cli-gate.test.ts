import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRunManifest, serializeRunManifest } from '../src/artifacts.js';
import { runCli } from '../src/cli.js';
import { summarizeReport, type ReportSummary } from '../src/index.js';
import { fixturePath } from './fixtures.js';

type GateStatus =
  | 'passed'
  | 'failed'
  | 'skipped'
  | 'pending'
  | 'undefined'
  | 'ambiguous'
  | 'unknown';

interface ManifestGate {
  failOn: string[];
  triggered: boolean;
}

interface ManifestDocument {
  schemaVersion: number;
  tool: { name: string; version: string };
  status: string;
  counts: ReportSummary['counts'];
  attachments: ReportSummary['attachments'];
  warnings: { skippedAttachments: number };
  gate?: ManifestGate;
  artifacts: Array<{ kind: string; path: string }>;
  failures: Array<Record<string, unknown>>;
}

const allStatuses = fixturePath('messages', 'all-statuses.ndjson');
const skippedOnly = fixturePath('messages', 'skipped-only.ndjson');
const emptyMixed = fixturePath('messages', 'empty-mixed.ndjson');
const emptyNone = fixturePath('messages', 'empty-none.ndjson');
const allUnexecuted = fixturePath('messages', 'empty-all-unexecuted.ndjson');
const legacyFailed = fixturePath('legacy', 'failed.json');
const legacyHappy = fixturePath('legacy', 'happy.json');
const historyFixture = fixturePath('history', 'two-runs.json');

const dirs: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-cli-gate-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

function firstLine(text: string): string {
  return text.split('\n')[0] ?? '';
}

async function readManifest(file: string): Promise<ManifestDocument> {
  return JSON.parse(await readFile(file, 'utf8')) as ManifestDocument;
}

function statusRunNdjson(statuses: readonly GateStatus[]): string {
  const uri = 'features/gate.feature';
  const featureChildren = statuses.map((status, index) => ({
    scenario: {
      id: `gate-scenario-${index}`,
      tags: [],
      location: { line: 3 + index, column: 3 },
      keyword: 'Scenario',
      name: `${status} scenario ${index + 1}`,
      description: '',
      steps: [
        {
          id: `gate-step-${index}`,
          location: { line: 4 + index, column: 5 },
          keyword: 'Given ',
          keywordType: 'Context',
          text: 'a step',
        },
      ],
      examples: [],
    },
  }));
  const lines: string[] = [
    JSON.stringify({
      gherkinDocument: {
        feature: {
          tags: [],
          location: { line: 1, column: 1 },
          language: 'en',
          keyword: 'Feature',
          name: 'Gate feature',
          description: '',
          children: featureChildren,
        },
        comments: [],
        uri,
      },
    }),
  ];
  for (const [index, status] of statuses.entries()) {
    lines.push(
      JSON.stringify({
        pickle: {
          id: `gate-pickle-${index}`,
          uri,
          location: { line: 3 + index, column: 3 },
          astNodeIds: [`gate-scenario-${index}`],
          tags: [],
          name: `${status} scenario ${index + 1}`,
          language: 'en',
          steps: [
            {
              id: `gate-pickle-step-${index}`,
              text: 'a step',
              type: 'Context',
              astNodeIds: [`gate-step-${index}`],
            },
          ],
        },
      }),
    );
  }
  lines.push(
    JSON.stringify({
      testRunStarted: { id: 'gate-run', timestamp: { seconds: 0, nanos: 0 } },
    }),
  );
  for (const [index] of statuses.entries()) {
    lines.push(
      JSON.stringify({
        testCase: {
          id: `gate-test-case-${index}`,
          pickleId: `gate-pickle-${index}`,
          testSteps: [
            {
              id: `gate-test-step-${index}`,
              pickleStepId: `gate-pickle-step-${index}`,
            },
          ],
        },
      }),
    );
  }
  for (const [index, status] of statuses.entries()) {
    const startedId = `gate-started-${index}`;
    const seconds = index * 2 + 1;
    lines.push(
      JSON.stringify({
        testCaseStarted: {
          id: startedId,
          testCaseId: `gate-test-case-${index}`,
          timestamp: { seconds, nanos: 0 },
          attempt: 0,
        },
      }),
    );
    lines.push(
      JSON.stringify({
        testStepFinished: {
          testCaseStartedId: startedId,
          testStepId: `gate-test-step-${index}`,
          testStepResult: {
            status: status.toUpperCase(),
            duration: { seconds: 0, nanos: 1_000_000 },
            ...(status === 'failed' ? { message: 'boom' } : {}),
          },
          timestamp: { seconds, nanos: 1_000_000 },
        },
      }),
    );
    lines.push(
      JSON.stringify({
        testCaseFinished: {
          testCaseStartedId: startedId,
          timestamp: { seconds, nanos: 2_000_000 },
          willBeRetried: false,
        },
      }),
    );
  }
  lines.push(
    JSON.stringify({
      testRunFinished: {
        testRunStartedId: 'gate-run',
        timestamp: {
          seconds: Math.max(1, statuses.length * 2),
          nanos: 0,
        },
        success: statuses.every((status) => status === 'passed'),
      },
    }),
  );
  return `${lines.join('\n')}\n`;
}

async function writeStatusRun(
  dir: string,
  name: string,
  statuses: readonly GateStatus[],
): Promise<string> {
  const file = path.join(dir, name);
  await writeFile(file, statusRunNdjson(statuses), 'utf8');
  return file;
}

// A failed test-run hook with one started-but-unexecuted scenario row: overall
// status is failed, no scenario failed, the row stays unexecuted/unknown.
const hookOnlyFailedNdjson = [
  JSON.stringify({
    gherkinDocument: {
      feature: {
        tags: [],
        location: { line: 1, column: 1 },
        language: 'en',
        keyword: 'Feature',
        name: 'Hook-only failure',
        description: '',
        children: [
          {
            scenario: {
              id: 'hook-only-scenario',
              tags: [],
              location: { line: 4, column: 3 },
              keyword: 'Scenario',
              name: 'Never executed',
              description: '',
              steps: [],
              examples: [],
            },
          },
        ],
      },
      comments: [],
      uri: 'features/hook-only-failure.feature',
    },
  }),
  JSON.stringify({
    pickle: {
      id: 'hook-only-pickle',
      uri: 'features/hook-only-failure.feature',
      location: { line: 4, column: 3 },
      astNodeIds: ['hook-only-scenario'],
      tags: [],
      name: 'Never executed',
      language: 'en',
      steps: [],
    },
  }),
  JSON.stringify({
    testRunStarted: {
      id: 'hook-only-run',
      timestamp: { seconds: 0, nanos: 0 },
    },
  }),
  JSON.stringify({
    testCase: {
      id: 'hook-only-test-case',
      pickleId: 'hook-only-pickle',
      testSteps: [],
    },
  }),
  JSON.stringify({
    testCaseStarted: {
      id: 'hook-only-started',
      testCaseId: 'hook-only-test-case',
      timestamp: { seconds: 0, nanos: 1_000_000 },
      attempt: 0,
    },
  }),
  JSON.stringify({
    testCaseFinished: {
      testCaseStartedId: 'hook-only-started',
      timestamp: { seconds: 0, nanos: 2_000_000 },
      willBeRetried: false,
    },
  }),
  JSON.stringify({
    testRunHookStarted: {
      testRunStartedId: 'hook-only-run',
      id: 'hook-only-hook-start',
      hookId: 'hook-only-hook-definition',
      timestamp: { seconds: 0, nanos: 3_000_000 },
    },
  }),
  JSON.stringify({
    testRunHookFinished: {
      testRunHookStartedId: 'hook-only-hook-start',
      timestamp: { seconds: 0, nanos: 4_000_000 },
      result: {
        status: 'FAILED',
        message: 'after-all failed',
        duration: { seconds: 0, nanos: 1_000_000 },
      },
    },
  }),
  JSON.stringify({
    testRunFinished: {
      testRunStartedId: 'hook-only-run',
      timestamp: { seconds: 0, nanos: 5_000_000 },
      success: false,
    },
  }),
].join('\n');

async function writeHookOnlyFailed(dir: string): Promise<string> {
  const file = path.join(dir, 'hook-only-failed.ndjson');
  await writeFile(file, `${hookOnlyFailedNdjson}\n`, 'utf8');
  return file;
}

const SINGLE_STATUS_CASES: ReadonlyArray<[GateStatus, string]> = [
  ['failed', allStatuses],
  ['undefined', allStatuses],
  ['ambiguous', allStatuses],
  ['pending', allStatuses],
  ['skipped', skippedOnly],
  ['unknown', emptyNone],
];

describe('--fail-on grammar and validation', () => {
  it.each(SINGLE_STATUS_CASES)(
    'accepts --fail-on %s and exits 3 after the same --json bytes',
    async (status, input) => {
      const plain = await cli([input, '--json']);
      expect(plain.code, plain.stderr).toBe(0);
      expect(plain.stderr).toBe('');

      const gated = await cli([input, '--json', '--fail-on', status]);

      expect(gated.code).toBe(3);
      expect(gated.stdout).toBe(plain.stdout);
      expect(gated.stderr).toBe(
        `tolkira: fail-on gate triggered (${status})\n`,
      );
    },
  );

  it('accepts all six statuses in any order and reports canonical order', async () => {
    const dir = await tempDir();
    const input = await writeStatusRun(dir, 'all-six.ndjson', [
      'passed',
      'failed',
      'undefined',
      'ambiguous',
      'pending',
      'skipped',
      'unknown',
    ]);
    const manifest = path.join(dir, 'run.json');
    const plain = await cli([input, '--json']);
    expect(plain.code, plain.stderr).toBe(0);

    const gated = await cli([
      input,
      '--json',
      '--manifest',
      manifest,
      '--fail-on',
      'skipped,unknown,pending,ambiguous,undefined,failed',
    ]);

    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe(
      'tolkira: fail-on gate triggered ' +
        '(failed, undefined, ambiguous, pending, skipped, unknown)\n',
    );
    const document = await readManifest(manifest);
    expect(document.gate).toEqual({
      failOn: [
        'failed',
        'undefined',
        'ambiguous',
        'pending',
        'skipped',
        'unknown',
      ],
      triggered: true,
    });
  });

  it.each([
    ['empty value', ''],
    ['whitespace only', ' '],
    ['leading space', ' failed'],
    ['trailing space', 'failed '],
    ['space after comma', 'failed, skipped'],
    ['tab after comma', 'failed,\tskipped'],
    ['uppercase status', 'FAILED'],
    ['mixed-case status', 'Failed'],
    ['duplicate status', 'failed,failed'],
    ['empty middle token', 'failed,,skipped'],
    ['leading comma', ',failed'],
    ['trailing comma', 'failed,'],
    ['passed', 'passed'],
    ['passed with valid status', 'failed,passed'],
    ['unknown status', 'broken'],
    ['unknown status with valid status', 'failed,error'],
    ['semicolon separator', 'failed;skipped'],
    ['space separator', 'failed skipped'],
  ])(
    'rejects invalid --fail-on value (%s) before reads or writes',
    async (label, value) => {
      const dir = await tempDir();
      const missing = path.join(dir, 'missing.ndjson');
      const report = path.join(dir, 'report.html');
      const manifest = path.join(dir, 'manifest.json');

      const result = await cli([
        missing,
        '--out',
        report,
        '--json',
        '--manifest',
        manifest,
        '--fail-on',
        value,
      ]);

      expect(result.code, label).toBe(2);
      expect(result.stdout, label).toBe('');
      const errorLine = firstLine(result.stderr);
      expect(errorLine, label).toContain('--fail-on');
      expect(result.stderr, label).not.toMatch(/Unknown option/i);
      expect(result.stderr, label).not.toMatch(/no such file/i);
      expect(await exists(report), label).toBe(false);
      expect(await exists(manifest), label).toBe(false);
    },
  );

  it('rejects empty --fail-on= and missing --fail-on values', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const manifest = path.join(dir, 'manifest.json');

    for (const argv of [
      [missing, '--json', '--manifest', manifest, '--fail-on='],
      [missing, '--json', '--manifest', manifest, '--fail-on'],
    ]) {
      const result = await cli(argv);
      expect(result.code).toBe(2);
      expect(result.stdout).toBe('');
      expect(firstLine(result.stderr)).toContain('--fail-on');
      expect(result.stderr).not.toMatch(/Unknown option/i);
      expect(result.stderr).not.toMatch(/no such file/i);
      expect(await exists(manifest)).toBe(false);
    }
  });

  it('validates --fail-on before reading inputs or history and writing outputs', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const report = path.join(dir, 'report.html');
    const history = path.join(dir, 'history.json');
    await writeFile(history, '{', 'utf8');

    const result = await cli([
      missing,
      '--out',
      report,
      '--history',
      history,
      '--fail-on',
      'failed,passed',
    ]);

    expect(result.code).toBe(2);
    expect(result.stdout).toBe('');
    expect(firstLine(result.stderr)).toContain('--fail-on');
    expect(result.stderr).not.toMatch(/Unknown option/i);
    expect(result.stderr).not.toMatch(/no such file/i);
    // The usage text itself names --history; check for a history read error instead.
    expect(result.stderr).not.toMatch(/Invalid history file/i);
    expect(await exists(report)).toBe(false);
    expect(await readFile(history, 'utf8')).toBe('{');
  });

  it('sanitizes and caps an invalid --fail-on value in the error message', async () => {
    const value = `\u001b[31m\u202e${'x'.repeat(199)}😀tail\u2066\u0007`;
    const result = await cli([legacyFailed, '--json', '--fail-on', value]);

    expect(result.code).toBe(2);
    expect(result.stdout).toBe('');
    const error = firstLine(result.stderr);
    expect(error).toContain('--fail-on');
    expect(error).toContain(`"${'x'.repeat(199)}😀"`);
    expect(error).not.toContain('tail');
    for (const control of ['\u001b', '\u202e', '\u2066', '\u0007']) {
      expect(error).not.toContain(control);
    }
    expect(result.stderr).not.toMatch(/Unknown option/i);
  });

  it('does not treat --fail-on as an output surface', async () => {
    const result = await cli([legacyFailed, '--fail-on', 'failed']);

    expect(result.code).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).not.toMatch(/Unknown option/i);
    expect(result.stderr).toContain('Usage: tolkira');
  });
});

describe('--fail-on trigger decision table', () => {
  it('matches each executed scenario status and ignores non-matching statuses', async () => {
    const dir = await tempDir();
    const cases: Array<[string, GateStatus]> = [
      ['failed-only.ndjson', 'failed'],
      ['skipped-only.ndjson', 'skipped'],
      ['pending-only.ndjson', 'pending'],
      ['undefined-only.ndjson', 'undefined'],
      ['ambiguous-only.ndjson', 'ambiguous'],
      ['unknown-only.ndjson', 'unknown'],
    ];
    for (const [name, status] of cases) {
      const input = await writeStatusRun(dir, name, [status]);
      const plain = await cli([input, '--json']);

      expect(plain.code, name).toBe(0);
      expect(plain.stderr, name).toBe('');
      const summary = JSON.parse(plain.stdout) as ReportSummary;
      expect(summary.status, name).toBe(status);
      expect(summary.scenarios[0]?.executed, name).toBe(true);

      const matching = await cli([input, '--json', '--fail-on', status]);
      expect(matching.code, name).toBe(3);
      expect(matching.stdout, name).toBe(plain.stdout);
      expect(matching.stderr, name).toBe(
        `tolkira: fail-on gate triggered (${status})\n`,
      );
    }

    const passed = await writeStatusRun(dir, 'passed-only.ndjson', ['passed']);
    const mismatchLines: Array<[GateStatus, GateStatus]> = [
      ['failed', 'skipped'],
      ['skipped', 'failed'],
      ['pending', 'failed'],
      ['undefined', 'failed'],
      ['ambiguous', 'failed'],
      ['unknown', 'failed'],
    ];
    for (const [runStatus, failOnStatus] of mismatchLines) {
      const input = await writeStatusRun(dir, `${runStatus}-mismatch.ndjson`, [
        runStatus,
      ]);
      const run = await cli([input, '--json', '--fail-on', failOnStatus]);
      expect(run.code, `${runStatus} vs ${failOnStatus}`).toBe(0);
      expect(run.stderr, `${runStatus} vs ${failOnStatus}`).toBe('');
    }
    const passedRun = await cli([passed, '--json', '--fail-on', 'failed']);
    expect(passedRun.code).toBe(0);
    expect(passedRun.stderr).toBe('');
  });

  it('matches an executed scenario whose status is unknown', async () => {
    const dir = await tempDir();
    const input = await writeStatusRun(dir, 'executed-unknown.ndjson', [
      'unknown',
    ]);
    const plain = await cli([input, '--json']);
    expect(plain.code, plain.stderr).toBe(0);
    const summary = JSON.parse(plain.stdout) as ReportSummary;
    expect(summary.status).toBe('unknown');
    expect(summary.scenarios[0]).toMatchObject({
      status: 'unknown',
      executed: true,
    });

    const gated = await cli([input, '--json', '--fail-on', 'unknown']);
    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (unknown)\n');
  });

  it('follows the passed/skipped decision table and reports multiple matches once in canonical order', async () => {
    const dir = await tempDir();
    const input = await writeStatusRun(dir, 'passed-skipped.ndjson', [
      'passed',
      'skipped',
    ]);
    const plain = await cli([input, '--json']);
    expect(plain.code, plain.stderr).toBe(0);
    expect((JSON.parse(plain.stdout) as ReportSummary).status).toBe('skipped');

    const skippedGate = await cli([input, '--json', '--fail-on', 'skipped']);
    expect(skippedGate.code).toBe(3);
    expect(skippedGate.stdout).toBe(plain.stdout);
    expect(skippedGate.stderr).toBe(
      'tolkira: fail-on gate triggered (skipped)\n',
    );

    const manifest = path.join(dir, 'failed-mismatch.json');
    const failedGate = await cli([
      input,
      '--json',
      '--manifest',
      manifest,
      '--fail-on',
      'failed',
    ]);
    expect(failedGate.code).toBe(0);
    expect(failedGate.stderr).toBe('');
    expect(failedGate.stdout).toBe(plain.stdout);
    expect((await readManifest(manifest)).gate).toEqual({
      failOn: ['failed'],
      triggered: false,
    });

    const allStatusesPlain = await cli([allStatuses, '--json']);
    expect(allStatusesPlain.code, allStatusesPlain.stderr).toBe(0);
    const multiManifest = path.join(dir, 'multi.json');
    const multi = await cli([
      allStatuses,
      '--json',
      '--manifest',
      multiManifest,
      '--fail-on',
      'skipped,failed',
    ]);
    expect(multi.code).toBe(3);
    expect(multi.stdout).toBe(allStatusesPlain.stdout);
    expect(multi.stderr).toBe(
      'tolkira: fail-on gate triggered (failed, skipped)\n',
    );
    expect((await readManifest(multiManifest)).gate).toEqual({
      failOn: ['failed', 'skipped'],
      triggered: true,
    });
  });

  it('triggers the pinned docs example statuses in canonical order', async () => {
    const dir = await tempDir();
    const manifest = path.join(dir, 'docs-example.json');
    const plain = await cli([allStatuses, '--json']);
    expect(plain.code, plain.stderr).toBe(0);

    const gated = await cli([
      allStatuses,
      '--json',
      '--manifest',
      manifest,
      '--fail-on',
      'failed,undefined,ambiguous',
    ]);

    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe(
      'tolkira: fail-on gate triggered (failed, undefined, ambiguous)\n',
    );
    expect((await readManifest(manifest)).gate).toEqual({
      failOn: ['failed', 'undefined', 'ambiguous'],
      triggered: true,
    });
  });

  it('does not trigger pending-only runs for undefined', async () => {
    const dir = await tempDir();
    const input = await writeStatusRun(dir, 'pending-only.ndjson', ['pending']);
    const manifest = path.join(dir, 'run.json');

    const gate = await cli([
      input,
      '--json',
      '--manifest',
      manifest,
      '--fail-on',
      'undefined',
    ]);

    expect(gate.code).toBe(0);
    expect(gate.stderr).toBe('');
    expect((await readManifest(manifest)).gate).toEqual({
      failOn: ['undefined'],
      triggered: false,
    });

    const matched = await cli([input, '--json', '--fail-on', 'pending']);
    expect(matched.code).toBe(3);
    expect(matched.stderr).toBe('tolkira: fail-on gate triggered (pending)\n');
  });

  it('matches a failed run-level hook as failed and not unknown', async () => {
    const dir = await tempDir();
    const input = await writeHookOnlyFailed(dir);
    const plainManifest = path.join(dir, 'plain.json');
    const plain = await cli([input, '--json', '--manifest', plainManifest]);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    const summary = JSON.parse(plain.stdout) as ReportSummary;
    expect(summary.status).toBe('failed');
    expect(summary.counts.scenarios.failed).toBe(0);
    expect(summary.scenarios[0]).toMatchObject({
      status: 'unknown',
      executed: false,
    });
    const plainDocument = await readManifest(plainManifest);
    expect(plainDocument.status).toBe('failed');
    expect(plainDocument.failures).toEqual([]);
    expect(plainDocument).not.toHaveProperty('gate');

    const failedManifest = path.join(dir, 'failed.json');
    const failedGate = await cli([
      input,
      '--json',
      '--manifest',
      failedManifest,
      '--fail-on',
      'failed',
    ]);
    expect(failedGate.code).toBe(3);
    expect(failedGate.stdout).toBe(plain.stdout);
    expect(failedGate.stderr).toBe(
      'tolkira: fail-on gate triggered (failed)\n',
    );
    const failedDocument = await readManifest(failedManifest);
    expect(failedDocument.failures).toEqual([]);
    expect(failedDocument.gate).toEqual({
      failOn: ['failed'],
      triggered: true,
    });

    const unknownManifest = path.join(dir, 'unknown.json');
    const unknownGate = await cli([
      input,
      '--json',
      '--manifest',
      unknownManifest,
      '--fail-on',
      'unknown',
    ]);
    expect(unknownGate.code).toBe(0);
    expect(unknownGate.stderr).toBe('');
    expect(unknownGate.stdout).toBe(plain.stdout);
    expect((await readManifest(unknownManifest)).gate).toEqual({
      failOn: ['unknown'],
      triggered: false,
    });

    const bothManifest = path.join(dir, 'both.json');
    const bothGate = await cli([
      input,
      '--json',
      '--manifest',
      bothManifest,
      '--fail-on',
      'failed,unknown',
    ]);
    expect(bothGate.code).toBe(3);
    expect(bothGate.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect((await readManifest(bothManifest)).gate).toEqual({
      failOn: ['failed', 'unknown'],
      triggered: true,
    });
  });

  it('matches zero-executed/no-failed-hook runs as unknown and never via unexecuted rows', async () => {
    const dir = await tempDir();
    const emptyPlain = await cli([emptyNone, '--json']);
    expect(emptyPlain.code, emptyPlain.stderr).toBe(0);
    expect((JSON.parse(emptyPlain.stdout) as ReportSummary).status).toBe(
      'unknown',
    );

    const unknownGate = await cli([
      emptyNone,
      '--json',
      '--fail-on',
      'unknown',
    ]);
    expect(unknownGate.code).toBe(3);
    expect(unknownGate.stdout).toBe(emptyPlain.stdout);
    expect(unknownGate.stderr).toBe(
      'tolkira: fail-on gate triggered (unknown)\n',
    );

    const failedManifest = path.join(dir, 'empty-failed.json');
    const failedGate = await cli([
      emptyNone,
      '--json',
      '--manifest',
      failedManifest,
      '--fail-on',
      'failed',
    ]);
    expect(failedGate.code).toBe(0);
    expect(failedGate.stderr).toBe('');
    expect((await readManifest(failedManifest)).gate).toEqual({
      failOn: ['failed'],
      triggered: false,
    });

    const unexecutedPlain = await cli([allUnexecuted, '--json']);
    expect(unexecutedPlain.code, unexecutedPlain.stderr).toBe(0);
    const unexecutedSummary = JSON.parse(
      unexecutedPlain.stdout,
    ) as ReportSummary;
    expect(unexecutedSummary.status).toBe('unknown');
    expect(unexecutedSummary.scenarios.length).toBeGreaterThan(0);
    expect(
      unexecutedSummary.scenarios.every(
        (scenario) => !scenario.executed && scenario.status === 'unknown',
      ),
    ).toBe(true);
    const unexecutedFailed = await cli([
      allUnexecuted,
      '--json',
      '--fail-on',
      'failed',
    ]);
    expect(unexecutedFailed.code).toBe(0);
    expect(unexecutedFailed.stderr).toBe('');
    const unexecutedUnknown = await cli([
      allUnexecuted,
      '--json',
      '--fail-on',
      'unknown',
    ]);
    expect(unexecutedUnknown.code).toBe(3);
    expect(unexecutedUnknown.stderr).toBe(
      'tolkira: fail-on gate triggered (unknown)\n',
    );

    const mixedPlain = await cli([emptyMixed, '--json']);
    expect(mixedPlain.code, mixedPlain.stderr).toBe(0);
    const mixedSummary = JSON.parse(mixedPlain.stdout) as ReportSummary;
    expect(mixedSummary.status).toBe('passed');
    expect(
      mixedSummary.scenarios.some(
        (scenario) => !scenario.executed && scenario.status === 'unknown',
      ),
    ).toBe(true);
    const mixedManifest = path.join(dir, 'mixed.json');
    const mixedGate = await cli([
      emptyMixed,
      '--json',
      '--manifest',
      mixedManifest,
      '--fail-on',
      'unknown',
    ]);
    expect(mixedGate.code).toBe(0);
    expect(mixedGate.stderr).toBe('');
    expect(mixedGate.stdout).toBe(mixedPlain.stdout);
    expect((await readManifest(mixedManifest)).gate).toEqual({
      failOn: ['unknown'],
      triggered: false,
    });

    const nonMatchingStatuses = await cli([
      allStatuses,
      '--json',
      '--fail-on',
      'unknown',
    ]);
    expect(nonMatchingStatuses.code).toBe(0);
    expect(nonMatchingStatuses.stderr).toBe('');
  });
});

describe('--fail-on exit codes, outputs and precedence', () => {
  it('keeps failing tests at exit 0 when the gate is absent', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const manifest = path.join(dir, 'run.json');

    const run = await cli([
      legacyFailed,
      '--out',
      report,
      '--json',
      '--manifest',
      manifest,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(await exists(report)).toBe(true);
    const summary = JSON.parse(run.stdout) as ReportSummary;
    expect(summary.status).toBe('failed');
    const document = await readManifest(manifest);
    expect(document).not.toHaveProperty('gate');
    expect(Object.keys(document)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'artifacts',
      'failures',
    ]);
  });

  it('writes HTML, JSON, CI, email and history unchanged and manifest plus gate before exiting 3', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00.000Z'));
    const plainDir = await tempDir('tolkira-gate-plain-');
    const gateDir = await tempDir('tolkira-gate-on-');
    await copyFile(historyFixture, path.join(plainDir, 'history.json'));
    await copyFile(historyFixture, path.join(gateDir, 'history.json'));

    const argvFor = (dir: string, extra: string[]) => [
      legacyFailed,
      '--out',
      path.join(dir, 'report.html'),
      '--email',
      path.join(dir, 'email.html'),
      '--history',
      path.join(dir, 'history.json'),
      '--ci',
      'markdown',
      '--ci-out',
      path.join(dir, 'summary.md'),
      '--manifest',
      path.join(dir, 'run.json'),
      '--json',
      ...extra,
    ];

    const plain = await cli(argvFor(plainDir, []));
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    const gated = await cli(argvFor(gateDir, ['--fail-on', 'failed']));

    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(JSON.parse(gated.stdout)).toMatchObject({
      status: 'failed',
      schemaVersion: 2,
    });
    for (const name of [
      'report.html',
      'email.html',
      'history.json',
      'summary.md',
    ]) {
      const plainBytes = await readFile(path.join(plainDir, name));
      const gateBytes = await readFile(path.join(gateDir, name));
      expect(gateBytes, name).toEqual(plainBytes);
    }

    const plainManifest = await readManifest(path.join(plainDir, 'run.json'));
    const gateManifest = await readManifest(path.join(gateDir, 'run.json'));
    expect(Object.keys(gateManifest)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'gate',
      'artifacts',
      'failures',
    ]);
    expect(gateManifest.gate).toEqual({
      failOn: ['failed'],
      triggered: true,
    });
    const { gate, ...withoutGate } = gateManifest;
    expect(gate).toBeDefined();
    expect(withoutGate).toEqual(plainManifest);
  });

  it('keeps JSON and CI stdout pure when the gate triggers', async () => {
    const dir = await tempDir();
    const plainJson = await cli([legacyFailed, '--json']);
    expect(plainJson.code, plainJson.stderr).toBe(0);
    const gatedJson = await cli([
      legacyFailed,
      '--json',
      '--fail-on',
      'failed',
    ]);
    expect(gatedJson.code).toBe(3);
    expect(gatedJson.stdout).toBe(plainJson.stdout);
    expect(gatedJson.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(JSON.parse(gatedJson.stdout)).toMatchObject({ status: 'failed' });

    for (const format of ['github', 'azure', 'markdown'] as const) {
      const plain = await cli([legacyFailed, '--ci', format]);
      expect(plain.code, format).toBe(0);
      expect(plain.stderr, format).toBe('');
      const gated = await cli([
        legacyFailed,
        '--ci',
        format,
        '--fail-on',
        'failed',
      ]);
      expect(gated.code, format).toBe(3);
      expect(gated.stdout, format).toBe(plain.stdout);
      expect(gated.stderr, format).toBe(
        'tolkira: fail-on gate triggered (failed)\n',
      );
      expect(gated.stdout, format).not.toContain('fail-on gate');
      expect(gated.stdout, format).not.toContain(
        'tolkira: fail-on gate triggered',
      );
    }

    const report = path.join(dir, 'report.html');
    const plainReport = await cli([legacyFailed, '--out', report]);
    expect(plainReport.code, plainReport.stderr).toBe(0);
    const gatedReport = await cli([
      legacyFailed,
      '--out',
      report,
      '--fail-on',
      'failed',
    ]);
    expect(gatedReport.code).toBe(3);
    expect(gatedReport.stdout).toBe(plainReport.stdout);
    expect(gatedReport.stdout).toBe(`Report written to ${report}\n`);
    expect(gatedReport.stderr).toBe(
      'tolkira: fail-on gate triggered (failed)\n',
    );
  });

  it('records gate fields on the manifest in fixed order for triggered and untriggered runs', async () => {
    const dir = await tempDir();
    const allPlain = await cli([allStatuses, '--json']);
    expect(allPlain.code, allPlain.stderr).toBe(0);
    const triggeredManifest = path.join(dir, 'triggered.json');
    const triggered = await cli([
      allStatuses,
      '--json',
      '--manifest',
      triggeredManifest,
      '--fail-on',
      'skipped,failed',
    ]);
    expect(triggered.code).toBe(3);
    expect(triggered.stdout).toBe(allPlain.stdout);
    expect(triggered.stderr).toBe(
      'tolkira: fail-on gate triggered (failed, skipped)\n',
    );
    const triggeredDoc = await readManifest(triggeredManifest);
    expect(Object.keys(triggeredDoc)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'gate',
      'artifacts',
      'failures',
    ]);
    expect(Object.keys(triggeredDoc.gate ?? {})).toEqual([
      'failOn',
      'triggered',
    ]);
    expect(triggeredDoc.gate).toEqual({
      failOn: ['failed', 'skipped'],
      triggered: true,
    });

    const happyPlain = await cli([legacyHappy, '--json']);
    expect(happyPlain.code, happyPlain.stderr).toBe(0);
    const untriggeredManifest = path.join(dir, 'untriggered.json');
    const untriggered = await cli([
      legacyHappy,
      '--json',
      '--manifest',
      untriggeredManifest,
      '--fail-on',
      'skipped,failed',
    ]);
    expect(untriggered.code).toBe(0);
    expect(untriggered.stderr).toBe('');
    expect(untriggered.stdout).toBe(happyPlain.stdout);
    const untriggeredDoc = await readManifest(untriggeredManifest);
    expect(Object.keys(untriggeredDoc)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'gate',
      'artifacts',
      'failures',
    ]);
    expect(untriggeredDoc.gate).toEqual({
      failOn: ['failed', 'skipped'],
      triggered: false,
    });
  });

  it('keeps the default manifest byte-identical without --fail-on', async () => {
    const dir = await tempDir();
    const manifest = path.join(dir, 'run.json');
    const run = await cli([legacyFailed, '--manifest', manifest]);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(`Manifest written to ${manifest}\n`);
    const summary = await summarizeReport(legacyFailed);
    const expected = serializeRunManifest(
      buildRunManifest(summary, 0, [], manifest),
    );
    const text = await readFile(manifest, 'utf8');
    expect(text).toBe(expected);
    expect(text).not.toContain('"gate"');
  });

  it('combines --fail-on with --details without changing the detail summary', async () => {
    const dir = await tempDir();
    const plain = await cli([legacyFailed, '--json', '--details']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(JSON.parse(plain.stdout)).toHaveProperty('warnings');
    const manifest = path.join(dir, 'details.json');
    const gated = await cli([
      legacyFailed,
      '--json',
      '--details',
      '--manifest',
      manifest,
      '--fail-on',
      'failed',
    ]);
    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    const document = await readManifest(manifest);
    expect(Object.keys(document)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'gate',
      'artifacts',
      'failures',
    ]);
    expect(document.gate).toEqual({
      failOn: ['failed'],
      triggered: true,
    });
    expect(document.failures[0]).toMatchObject({ line: 11 });
  });

  it('combines --baseline with --fail-on without changing the report or baseline', async () => {
    const dir = await tempDir();
    const baseline = path.join(dir, 'baseline.json');
    await writeFile(
      baseline,
      JSON.stringify(await summarizeReport(legacyHappy), null, 2),
      'utf8',
    );
    const baselineBytes = await readFile(baseline);
    const report = path.join(dir, 'report.html');

    const plain = await cli([
      legacyFailed,
      '--baseline',
      baseline,
      '--out',
      report,
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    const plainReport = await readFile(report);

    const gated = await cli([
      legacyFailed,
      '--baseline',
      baseline,
      '--out',
      report,
      '--fail-on',
      'failed',
    ]);

    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(await readFile(report)).toEqual(plainReport);
    expect(plainReport.toString('utf8')).toContain('Compared with baseline');
    expect(await readFile(baseline)).toEqual(baselineBytes);
  });

  it('lets usage, input and write failures override the gate', async () => {
    const dir = await tempDir();

    const usage = await cli([
      legacyFailed,
      '--json',
      '--ci',
      'github',
      '--fail-on',
      'failed',
    ]);
    expect(usage.code).toBe(2);
    expect(usage.stdout).toBe('');
    expect(usage.stderr).not.toMatch(/Unknown option/i);
    expect(usage.stderr).not.toContain('fail-on gate triggered');
    expect(usage.stderr).toContain('--json and --ci github');

    const malformed = path.join(dir, 'malformed.ndjson');
    await writeFile(malformed, '{"not":"an envelope"}\n', 'utf8');
    const malformedManifest = path.join(dir, 'malformed.json');
    const parseFailure = await cli([
      malformed,
      '--json',
      '--manifest',
      malformedManifest,
      '--fail-on',
      'failed',
    ]);
    expect(parseFailure.code).toBe(1);
    expect(parseFailure.stdout).toBe('');
    expect(parseFailure.stderr).not.toContain('fail-on gate triggered');
    expect(await exists(malformedManifest)).toBe(false);

    const report = path.join(dir, 'report.html');
    const manifestDir = path.join(dir, 'manifest-dir');
    await mkdir(manifestDir);
    const writeFailure = await cli([
      allStatuses,
      '--out',
      report,
      '--json',
      '--manifest',
      manifestDir,
      '--fail-on',
      'failed',
    ]);
    expect(writeFailure.code).toBe(1);
    expect(writeFailure.stdout).toBe('');
    expect(writeFailure.stderr).toContain(
      `Cannot write manifest to ${manifestDir}`,
    );
    expect(writeFailure.stderr).not.toContain('fail-on gate triggered');
    expect(await exists(report)).toBe(true);
  });
});
