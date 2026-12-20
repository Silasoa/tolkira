import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import {
  buildHistoryRun,
  generateReport,
  readHistory,
  summarizeReport,
  writeHistory,
  type HistoryRun,
  type ReportSummary,
  type StatusCounts,
} from '../src/index.js';
import {
  defaultMeta,
  messagesEnvelopes,
  writeEnvelopes,
} from './details-fixtures.js';

const dirs: string[] = [];
const NOW = new Date('2026-12-20T00:00:00.000Z');

type Entry = HistoryRun & { revision?: string };

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-history-revision-s6-'),
  );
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

function revisionOf(value: unknown): string | undefined {
  const field = (value as { revision?: unknown }).revision;
  return typeof field === 'string' ? field : undefined;
}

function hasRevision(value: unknown): boolean {
  return Object.hasOwn(value as object, 'revision');
}

function loneSurrogate(text: string): boolean {
  return /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
    text,
  );
}

function counts(overrides: Partial<StatusCounts> = {}): StatusCounts {
  return {
    total: 1,
    passed: 1,
    failed: 0,
    skipped: 0,
    pending: 0,
    undefined: 0,
    ambiguous: 0,
    unknown: 0,
    ...overrides,
  };
}

function makeEntry(index: number, overrides: Partial<Entry> = {}): Entry {
  return {
    id: `id-${String(index).padStart(4, '0')}`,
    recordedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    title: 'Nightly',
    status: 'passed',
    counts: {
      features: 1,
      scenarios: counts(),
      steps: counts(),
    },
    durationMs: 1000 + index,
    attachments: { total: 0, bytes: 0 },
    ...overrides,
  };
}

function sidecar(runs: unknown[], schemaVersion = 1): string {
  return JSON.stringify({ schemaVersion, runs });
}

function baseSummary(): ReportSummary {
  return {
    schemaVersion: 2,
    status: 'passed',
    durationMs: 1234.5,
    counts: {
      features: 1,
      scenarios: counts(),
      steps: counts(),
    },
    attachments: { total: 2, bytes: 4096 },
    scenarios: [
      {
        name: 'Scenario',
        uri: 'features/ci.feature',
        feature: 'CI feature',
        status: 'passed',
        executed: true,
        durationMs: 1,
        attempt: 0,
        tags: [],
        attachments: 0,
        steps: [],
      },
    ],
  };
}

function detailsSummary(revision: string): ReportSummary {
  const summary = baseSummary();
  summary.warnings = { skippedAttachments: 0 };
  summary.flaky = 0;
  summary.startedAt = '2026-12-20T00:00:00.000Z';
  summary.finishedAt = '2026-12-20T00:00:01.000Z';
  summary.environment = { ci: { revision } };
  return summary;
}

async function writeCiInput(
  dir: string,
  revision: string,
  name = 'ci.ndjson',
): Promise<string> {
  return writeEnvelopes(
    dir,
    name,
    messagesEnvelopes({
      uri: 'features/ci.feature',
      featureName: 'CI',
      meta: {
        ...defaultMeta(),
        ci: {
          name: 'GitHub Actions',
          url: 'https://ci.example.com/runs/42',
          git: {
            remote: 'https://github.com/acme/tolkira.git',
            revision,
            branch: 'main',
            tag: 'v1.0.0',
          },
        },
      },
      scenarios: [
        {
          id: 'ci-scenario',
          name: 'CI scenario',
          pickleLocation: { line: 3, column: 3 },
          attempts: [{ status: 'PASSED' }],
        },
      ],
    }),
  );
}

describe('S6 history revision builder and schema', () => {
  it('pins the default history id and bytes without details or revision', async () => {
    const run = buildHistoryRun(baseSummary(), 'Nightly', NOW);

    expect(run.id).toBe(
      'b22030ea0eb45751b4d6f788cdfba5b462ebda46fdc454d98ff6f86686458335',
    );
    expect(Object.keys(run)).toEqual([
      'id',
      'recordedAt',
      'title',
      'status',
      'counts',
      'durationMs',
      'attachments',
      'flaky',
    ]);
    expect(hasRevision(run)).toBe(false);
    expect(revisionOf(run)).toBeUndefined();

    const dir = await tempDir();
    const file = path.join(dir, 'history.json');
    await writeHistory(file, [run]);
    const text = await readFile(file, 'utf8');
    expect(text).toBe(
      `${JSON.stringify({ schemaVersion: 1, runs: [run] }, null, 2)}\n`,
    );
    const parsed = JSON.parse(text) as { runs: unknown[] };
    expect(hasRevision(parsed.runs[0])).toBe(false);
  });

  it('derives revision only when present and changes the aggregate id only then', () => {
    const base = buildHistoryRun(baseSummary(), 'Nightly', NOW);

    const withoutRevision = buildHistoryRun(detailsSummary(''), 'Nightly', NOW);
    expect(hasRevision(withoutRevision)).toBe(false);
    expect(withoutRevision.id).toBe(base.id);

    const withRevision = buildHistoryRun(
      detailsSummary('abc123'),
      'Nightly',
      NOW,
    );
    expect(revisionOf(withRevision)).toBe('abc123');
    expect(Object.keys(withRevision)).toEqual([
      'id',
      'recordedAt',
      'title',
      'status',
      'counts',
      'durationMs',
      'attachments',
      'flaky',
      'revision',
    ]);
    expect(withRevision.id).not.toBe(base.id);
    expect(withRevision.id).toBe(
      buildHistoryRun(
        detailsSummary('  abc123  '),
        'Nightly',
        new Date('2026-12-21T12:34:56.000Z'),
      ).id,
    );
    expect(withRevision.id).not.toBe(
      buildHistoryRun(detailsSummary('abc124'), 'Nightly', NOW).id,
    );
  });

  it.each([
    ['trims surrounding whitespace', '  abc123  ', 'abc123'],
    ['strips ANSI CSI', '\u001b[31mabc123\u001b[0m', 'abc123'],
    ['strips an OSC sequence', '\u001b]0;title\u0007abc123', 'abc123'],
    ['strips C1 CSI sequences', '\u009b31mabc123\u009b0m', 'abc123'],
    [
      'strips bidi marks',
      '\u061c\u200e\u200fabc123\u202e\u2066\u2069',
      'abc123',
    ],
    ['strips C0 and C1 controls', 'abc\u0000\u007f\u0085\u009f123', 'abc123'],
    ['strips tabs and line breaks', '\t\r\n  abc123 \n\t', 'abc123'],
    ['keeps exactly 200 code points', 'r'.repeat(200), 'r'.repeat(200)],
    [
      'keeps exactly 200 astral code points',
      '😀'.repeat(200),
      '😀'.repeat(200),
    ],
    ['omits whitespace only', ' \t\r\n ', undefined],
    [
      'omits controls only',
      '\u001b[31m\u001b[0m\u202e\u0000\t\r\n ',
      undefined,
    ],
    ['omits an empty string', '', undefined],
  ])('builder %s', (_name, raw, expected) => {
    const run = buildHistoryRun(detailsSummary(raw), 'Nightly', NOW);

    expect(hasRevision(run)).toBe(expected !== undefined);
    expect(revisionOf(run)).toBe(expected);
  });

  it('caps revision at 200 code points without splitting surrogates', async () => {
    const over = buildHistoryRun(
      detailsSummary('a'.repeat(201)),
      'Nightly',
      NOW,
    );
    const overRevision = revisionOf(over);
    expect(overRevision).toBeDefined();
    expect(Array.from(overRevision ?? '')).toHaveLength(200);
    expect(overRevision?.startsWith('a'.repeat(199))).toBe(true);

    const astral = buildHistoryRun(
      detailsSummary(`a${'😀'.repeat(200)}`),
      'Nightly',
      NOW,
    );
    const astralRevision = revisionOf(astral) ?? '';
    expect(Array.from(astralRevision).length).toBeLessThanOrEqual(200);
    expect(Array.from(astralRevision).length).toBeGreaterThan(0);
    expect(loneSurrogate(astralRevision)).toBe(false);

    const dir = await tempDir();
    const file = path.join(dir, 'history.json');
    await writeHistory(file, [astral]);
    const [stored] = await readHistory(file);
    expect(revisionOf(stored)).toBe(astralRevision);
  });

  it('reads valid revision values, preserves old entries and ignores unknown fields', async () => {
    const maxAstral = '😀'.repeat(200);
    const file = path.join(await tempDir(), 'runs.json');
    const old = makeEntry(0);
    const newer = makeEntry(1, { revision: maxAstral });
    await writeFile(
      file,
      sidecar([
        { ...old, future: { revision: 'ignored' } },
        { ...newer, extra: true },
      ]),
      'utf8',
    );
    const before = await readFile(file, 'utf8');

    const runs = await readHistory(file);

    expect(runs).toHaveLength(2);
    expect(hasRevision(runs[0])).toBe(false);
    expect(revisionOf(runs[1])).toBe(maxAstral);
    expect(Object.hasOwn(runs[1] ?? {}, 'extra')).toBe(false);
    await expect(readFile(file, 'utf8')).resolves.toBe(before);

    const schemaTwo = path.join(await tempDir(), 'schema-two.json');
    await writeFile(
      schemaTwo,
      sidecar([makeEntry(0, { revision: 'release-2026.12' })], 2),
      'utf8',
    );
    const [schemaTwoRun] = await readHistory(schemaTwo);
    expect(revisionOf(schemaTwoRun)).toBe('release-2026.12');
  });

  const invalidRevisions: Array<[string, unknown]> = [
    ['a number', 42],
    ['null', null],
    ['a boolean', true],
    ['an object', { value: 'abc123' }],
    ['an array', ['abc123']],
    ['empty string', ''],
    ['201 code points', 'r'.repeat(201)],
    ['201 astral code points', '😀'.repeat(201)],
  ];

  it.each(invalidRevisions)(
    'reader rejects %s revision without rewriting the file',
    async (_name, revision) => {
      const dir = await tempDir();
      const file = path.join(dir, 'invalid-revision.json');
      await writeFile(
        file,
        sidecar([{ ...makeEntry(0), revision }], 1),
        'utf8',
      );
      const before = await readFile(file, 'utf8');
      const beforeStat = await stat(file);

      await expect(readHistory(file)).rejects.toThrow(/Invalid history file/);
      await expect(readHistory(file)).rejects.toThrow(/revision/);
      await expect(readFile(file, 'utf8')).resolves.toBe(before);
      expect((await stat(file)).mtimeMs).toBe(beforeStat.mtimeMs);
    },
  );

  it.each(invalidRevisions)(
    'writer rejects %s revision and keeps the target untouched',
    async (_name, revision) => {
      const dir = await tempDir();
      const file = path.join(dir, 'history.json');
      await writeFile(file, sidecar([makeEntry(0)]), 'utf8');
      const before = await readFile(file, 'utf8');
      const beforeStat = await stat(file);

      await expect(
        writeHistory(file, [{ ...makeEntry(1), revision } as Entry]),
      ).rejects.toThrow(`Cannot write history file ${file}:`);
      await expect(
        writeHistory(file, [{ ...makeEntry(1), revision } as Entry]),
      ).rejects.toThrow(/revision/);
      await expect(readFile(file, 'utf8')).resolves.toBe(before);
      expect((await stat(file)).mtimeMs).toBe(beforeStat.mtimeMs);
      expect(
        (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
      ).toEqual([]);
    },
  );

  it('writes valid revisions, keeps their field order and preserves schema 1/2', async () => {
    const dir = await tempDir();
    const schemaOne = path.join(dir, 'new.json');
    const entry = makeEntry(0, { flaky: 0, revision: '😀'.repeat(200) });
    await writeHistory(schemaOne, [entry]);

    const written = JSON.parse(await readFile(schemaOne, 'utf8')) as {
      schemaVersion: number;
      runs: Array<Record<string, unknown>>;
    };
    expect(written.schemaVersion).toBe(1);
    expect(Object.keys(written.runs[0] ?? {})).toEqual([
      'id',
      'recordedAt',
      'title',
      'status',
      'counts',
      'durationMs',
      'attachments',
      'flaky',
      'revision',
    ]);
    expect(written.runs[0]?.revision).toBe('😀'.repeat(200));
    await expect(readHistory(schemaOne)).resolves.toHaveLength(1);

    const schemaTwo = path.join(dir, 'existing-schema-two.json');
    await writeFile(schemaTwo, sidecar([makeEntry(0)], 2), 'utf8');
    await writeHistory(schemaTwo, [
      makeEntry(0),
      makeEntry(1, { revision: 'release-1' }),
    ]);
    const upgraded = JSON.parse(await readFile(schemaTwo, 'utf8')) as {
      schemaVersion: number;
      runs: unknown[];
    };
    expect(upgraded.schemaVersion).toBe(2);
    expect(revisionOf(upgraded.runs[1])).toBe('release-1');
  });
});

describe('S6 history revision API and CLI parity', () => {
  it('shares the entry builder between generateReport({details:true,history}) and buildHistoryRun', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const dir = await tempDir();
    const input = await writeCiInput(
      dir,
      '  \u001b[31mabcdef1234567890\u001b[0m\u202e  ',
    );

    const detailed = await generateReport(input, {
      details: true,
      history: [],
      title: 'Nightly',
    });
    const details = await summarizeReport(input, { details: true });
    expect(detailed.summary).toEqual(details);
    expect(revisionOf(detailed.history?.[0])).toBe('abcdef1234567890');
    expect(detailed.history?.[0]).toStrictEqual(
      buildHistoryRun(details, 'Nightly', NOW),
    );

    const plain = await generateReport(input, {
      history: [],
      title: 'Nightly',
    });
    expect(hasRevision(plain.history?.[0])).toBe(false);
    expect(plain.history?.[0]).toStrictEqual(
      buildHistoryRun(await summarizeReport(input), 'Nightly', NOW),
    );

    const withoutCi = await writeEnvelopes(
      dir,
      'without-ci.ndjson',
      messagesEnvelopes({
        uri: 'features/no-ci.feature',
        scenarios: [
          {
            id: 'no-ci',
            name: 'No CI',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const noCi = await generateReport(withoutCi, {
      details: true,
      history: [],
      title: 'Nightly',
    });
    expect(hasRevision(noCi.history?.[0])).toBe(false);
  });

  it('writes the sanitized revision through the CLI history sidecar, matching buildHistoryRun', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const dir = await tempDir();
    const input = await writeCiInput(
      dir,
      '  \u001b[31mabcdef1234567890\u001b[0m\u202e  ',
    );
    const report = path.join(dir, 'report.html');
    const history = path.join(dir, 'history.json');

    const run = await cli([
      input,
      '--out',
      report,
      '--history',
      history,
      '--details',
      '--json',
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const stdout = JSON.parse(run.stdout) as ReportSummary;
    expect(stdout.environment?.ci?.revision).toBe('abcdef1234567890');
    const stored = JSON.parse(await readFile(history, 'utf8')) as {
      schemaVersion: number;
      runs: unknown[];
    };
    expect(stored.schemaVersion).toBe(1);
    expect(stored.runs).toHaveLength(1);
    expect(revisionOf(stored.runs[0])).toBe('abcdef1234567890');
    expect(stored.runs[0]).toStrictEqual(
      buildHistoryRun(
        await summarizeReport(input, { details: true }),
        'Tolkira report',
        NOW,
      ),
    );
    expect(await exists(report)).toBe(true);

    const plainReport = path.join(dir, 'plain.html');
    const plainHistory = path.join(dir, 'plain-history.json');
    const plain = await cli([
      input,
      '--out',
      plainReport,
      '--history',
      plainHistory,
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    const plainStored = JSON.parse(await readFile(plainHistory, 'utf8')) as {
      runs: unknown[];
    };
    expect(hasRevision(plainStored.runs[0])).toBe(false);
    expect(plainStored.runs[0]).toStrictEqual(
      buildHistoryRun(await summarizeReport(input), 'Tolkira report', NOW),
    );
  });

  it('omits revision through the CLI when the details summary sanitizes it to empty', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const dir = await tempDir();
    const input = await writeCiInput(
      dir,
      '\u001b[31m\u001b[0m\u202e\u0000 \t\r\n',
    );
    const history = path.join(dir, 'history.json');
    const report = path.join(dir, 'report.html');

    const run = await cli([
      input,
      '--out',
      report,
      '--history',
      history,
      '--details',
      '--json',
    ]);

    expect(run.code, run.stderr).toBe(0);
    const stored = JSON.parse(await readFile(history, 'utf8')) as {
      runs: unknown[];
    };
    expect(stored.runs).toHaveLength(1);
    expect(hasRevision(stored.runs[0])).toBe(false);
  });

  it('rejects --out --history --details without a machine or CI surface before reads or writes', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const report = path.join(dir, 'report.html');
    const history = path.join(dir, 'history.json');

    const rejected = await cli([
      missing,
      '--out',
      report,
      '--history',
      history,
      '--details',
    ]);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
    expect(rejected.stderr).not.toMatch(/no such file/i);
    const first = rejected.stderr.split('\n')[0] ?? '';
    expect(first).toContain('--details');
    for (const flag of ['--json', '--ci', '--manifest', '--index']) {
      expect(first).toContain(flag);
    }
    expect(await exists(report)).toBe(false);
    expect(await exists(history)).toBe(false);

    const input = await writeCiInput(dir, 'abc123');
    await writeFile(history, sidecar([makeEntry(0)]), 'utf8');
    const before = await readFile(history, 'utf8');
    const existing = await cli([
      input,
      '--out',
      report,
      '--history',
      history,
      '--details',
    ]);
    expect(existing.code).toBe(2);
    expect(existing.stdout).toBe('');
    expect(existing.stderr).not.toMatch(/no such file/i);
    await expect(readFile(history, 'utf8')).resolves.toBe(before);
    expect(await exists(report)).toBe(false);
  });

  it.each([
    { label: '--json', extra: ['--json'], surface: 'json' },
    {
      label: '--ci markdown',
      extra: ['--ci', 'markdown'],
      surface: 'ci',
    },
    { label: '--manifest', extra: ['--manifest'], surface: 'manifest' },
    { label: '--index', extra: ['--index'], surface: 'index' },
  ] as const)(
    'accepts --out --history --details with $label',
    async ({ extra, surface }) => {
      const dir = await tempDir();
      const input = await writeCiInput(dir, 'abc123');
      const report = path.join(dir, 'report.html');
      const history = path.join(dir, 'history.json');
      const argv = [
        input,
        '--out',
        report,
        '--history',
        history,
        '--details',
        ...extra,
      ];
      if (surface === 'manifest') argv.push(path.join(dir, 'run.json'));
      if (surface === 'index') argv.push(path.join(dir, 'index.md'));

      const run = await cli(argv);

      expect(run.code, run.stderr).toBe(0);
      expect(run.stderr).toBe('');
      expect(await exists(report)).toBe(true);
      const stored = JSON.parse(await readFile(history, 'utf8')) as {
        runs: unknown[];
      };
      expect(stored.runs).toHaveLength(1);
      expect(revisionOf(stored.runs.at(-1))).toBe('abc123');
      if (surface === 'json') {
        expect(JSON.parse(run.stdout)).toMatchObject({
          schemaVersion: 2,
          environment: { ci: { revision: 'abc123' } },
        });
      }
      if (surface === 'ci') {
        expect(run.stdout).toContain('| Test time |');
      }
      if (surface === 'manifest') {
        const manifest = JSON.parse(
          await readFile(path.join(dir, 'run.json'), 'utf8'),
        ) as { schemaVersion: number };
        expect(manifest.schemaVersion).toBe(1);
      }
      if (surface === 'index') {
        expect(await readFile(path.join(dir, 'index.md'), 'utf8')).toMatch(
          /^\|\s*Test time\s*\|/m,
        );
      }
    },
  );

  it.each([
    ['an empty string', ''],
    ['an over-cap value', 'r'.repeat(201)],
  ])(
    'rejects a history file with %s revision through the CLI without rewriting it',
    async (_name, revision) => {
      const dir = await tempDir();
      const input = await writeCiInput(dir, 'abc123');
      const history = path.join(dir, 'history.json');
      const report = path.join(dir, 'report.html');
      await writeFile(
        history,
        sidecar([{ ...makeEntry(0), revision }]),
        'utf8',
      );
      const before = await readFile(history, 'utf8');

      const run = await cli([input, '--out', report, '--history', history]);

      expect(run.code).toBe(1);
      expect(run.stdout).toBe('');
      expect(run.stderr).toContain(`Invalid history file ${history}:`);
      expect(run.stderr).toContain('revision');
      await expect(readFile(history, 'utf8')).resolves.toBe(before);
      expect(await exists(report)).toBe(false);
    },
  );
});
