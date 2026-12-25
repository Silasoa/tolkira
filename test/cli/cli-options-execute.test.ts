import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildRunManifest,
  serializeRunManifest,
  type ManifestArtifact,
} from '../../src/report/artifacts.js';
import { parseCliArgs } from '../../src/cli/args.js';
import type { CliPlan } from '../../src/cli/plan.js';
import type { HistoryRun } from '../../src/history.js';
import type { ResolvedInputs } from '../../src/input/load.js';
import type { GeneratedReport } from '../../src/run.js';
import type { ReportSummary, StatusCounts } from '../../src/summary.js';
import { oneLine } from '../../src/text.js';
import type {
  CliFailure,
  CliOptions,
  CliOptionsResult,
} from '../../src/cli/options.js';

const mocks = vi.hoisted(() => ({
  writeAtomic:
    vi.fn<(file: string, content: string | Uint8Array) => Promise<void>>(),
  writeAtomicChunks: vi.fn<() => Promise<void>>(),
  renderPdf: vi.fn<(html: string, options?: unknown) => Promise<Uint8Array>>(),
  resolveInputFiles: vi.fn<() => Promise<ResolvedInputs>>(),
  scanInputBytes: vi.fn<() => Promise<{ bytes: number }>>(),
  generateReportFromResolved: vi.fn<() => Promise<GeneratedReport>>(),
  generateReportChunksFromResolved: vi.fn<() => Promise<never>>(),
  summarizeRunFromResolved:
    vi.fn<
      () => Promise<{ summary: ReportSummary; skippedAttachments: number }>
    >(),
  readHistory: vi.fn<(file: string, limit?: number) => Promise<HistoryRun[]>>(),
  writeHistory:
    vi.fn<
      (file: string, history: HistoryRun[], limit?: number) => Promise<void>
    >(),
  renderEmail: vi.fn<(summary: ReportSummary, options?: unknown) => string>(),
}));

vi.mock('../../src/output.js', () => ({
  writeAtomic: mocks.writeAtomic,
  writeAtomicChunks: mocks.writeAtomicChunks,
}));
vi.mock('../../src/pdf.js', () => ({
  renderPdf: mocks.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));
vi.mock('../../src/input/load.js', () => ({
  resolveInputFiles: mocks.resolveInputFiles,
  scanInputBytes: mocks.scanInputBytes,
}));
vi.mock('../../src/run.js', () => ({
  generateReportFromResolved: mocks.generateReportFromResolved,
  generateReportChunksFromResolved: mocks.generateReportChunksFromResolved,
  summarizeRunFromResolved: mocks.summarizeRunFromResolved,
}));
vi.mock('../../src/history.js', () => ({
  readHistory: mocks.readHistory,
  writeHistory: mocks.writeHistory,
}));
vi.mock('../../src/email.js', () => ({ renderEmail: mocks.renderEmail }));

import { executePlan } from '../../src/cli/execute.js';

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

function counts(total: number, passed: number, failed: number): StatusCounts {
  return {
    total,
    passed,
    failed,
    skipped: 0,
    pending: 0,
    undefined: 0,
    ambiguous: 0,
    unknown: 0,
  };
}

const mainSummary: ReportSummary = {
  schemaVersion: 2,
  status: 'failed',
  durationMs: 12,
  counts: {
    features: 1,
    scenarios: counts(2, 1, 1),
    steps: counts(2, 1, 1),
  },
  attachments: { total: 1, bytes: 8509 },
  scenarios: [],
};

const historyRuns: HistoryRun[] = [
  {
    id: 'a'.repeat(64),
    recordedAt: '2026-01-05T09:30:00.000Z',
    title: 'Previous',
    status: 'passed',
    counts: {
      features: 1,
      scenarios: counts(1, 1, 0),
      steps: counts(1, 1, 0),
    },
    durationMs: 5,
    attachments: { total: 0, bytes: 0 },
  },
];

const generated: GeneratedReport = {
  html: '<html>generated</html>',
  summary: mainSummary,
  skippedAttachments: 0,
  inputFiles: 1,
  inputBytes: 1234,
};

function plan(overrides: Partial<CliPlan> = {}): CliPlan {
  return {
    mode: 'generate',
    inputs: ['input.ndjson'],
    metadata: {},
    json: false,
    static: false,
    maxSizeMb: 10,
    writes: ['report'],
    stdout: { machine: null, confirmations: ['report'] },
    exitCodes: { success: 0, failure: 1 },
    ...overrides,
  };
}

function summaryPlan(overrides: Partial<CliPlan> = {}): CliPlan {
  return plan({
    mode: 'summary',
    writes: [],
    stdout: { machine: null, confirmations: [] },
    ...overrides,
  });
}

function reportAndPdfPlan(): CliPlan {
  return plan({
    report: 'report.html',
    pdf: 'run.pdf',
    writes: ['report', 'pdf'],
    stdout: { machine: null, confirmations: ['report', 'pdf'] },
  });
}

function makeIO() {
  let stdout = '';
  let stderr = '';
  return {
    port: {
      stdout: (text: string) => {
        stdout += text;
      },
      stderr: (text: string) => {
        stderr += text;
      },
    },
    read: () => ({ stdout, stderr }),
  };
}

function denied(): Error {
  return Object.assign(new Error('denied'), { code: 'EACCES' });
}

function failWrite(file: string, error?: Error): void {
  const cause = error ?? denied();
  mocks.writeAtomic.mockImplementation(async (target) => {
    if (target === file) throw cause;
  });
}

function writtenText(file: string): string {
  const call = mocks.writeAtomic.mock.calls.find(([target]) => target === file);
  expect(call, `${file} was written`).toBeDefined();
  const content = call?.[1];
  expect(typeof content, `${file} content is text`).toBe('string');
  return typeof content === 'string' ? content : '';
}

function writtenIndexKinds(file: string): string[] {
  const text = writtenText(file);
  const section = text.slice(text.indexOf('## Artifacts'));
  return [...section.matchAll(/^- ([\w-]+): /gm)].map(
    (match) => match[1] ?? '',
  );
}

async function captureExecuteErrors<T>(
  action: () => Promise<T>,
): Promise<{ result: T; errors: Error[] }> {
  const OriginalError = Error;
  const errors: Error[] = [];
  class CapturingError extends OriginalError {
    constructor(message?: string, options?: ErrorOptions) {
      super(message, options);
      errors.push(this);
    }
  }
  vi.stubGlobal('Error', CapturingError);
  try {
    const result = await action();
    return { result, errors };
  } finally {
    vi.unstubAllGlobals();
  }
}

function expectedManifest(artifacts: ManifestArtifact[]): string {
  return serializeRunManifest(
    buildRunManifest(mainSummary, 0, artifacts, 'out/manifest.json'),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.resolveInputFiles.mockResolvedValue({
    files: [{ file: 'input.ndjson', explicit: true }],
  });
  mocks.scanInputBytes.mockResolvedValue({ bytes: 0 });
  mocks.readHistory.mockResolvedValue(historyRuns);
  mocks.generateReportFromResolved.mockResolvedValue({ ...generated });
  mocks.summarizeRunFromResolved.mockResolvedValue({
    summary: mainSummary,
    skippedAttachments: 0,
  });
  mocks.writeAtomic.mockResolvedValue(undefined);
  mocks.writeAtomicChunks.mockResolvedValue(undefined);
  mocks.writeHistory.mockResolvedValue(undefined);
  mocks.renderEmail.mockReturnValue('<email>');
  mocks.renderPdf.mockResolvedValue(PDF_BYTES);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

type OptionsModule = typeof import('../../src/cli/options.js');

let optionsModule: Promise<OptionsModule> | undefined;

function loadOptions(): Promise<OptionsModule> {
  optionsModule ??= import('../../src/cli/options.js');
  return optionsModule;
}

function parseCliArgsErrorMessage(argv: string[]): string {
  try {
    parseCliArgs(argv);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected parseCliArgs to fail');
}

const optionsSourceUrl = new URL('../../src/cli/options.ts', import.meta.url);
const planSourceUrl = new URL('../../src/cli/plan.ts', import.meta.url);

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

describe('src/cli/options.ts module contract', () => {
  it('exists, owns resolveLocale and moves planOptions/fail/fromError out of plan.ts', () => {
    expect(existsSync(optionsSourceUrl), 'src/cli/options.ts exists').toBe(
      true,
    );
    const optionsSource = readFileSync(optionsSourceUrl, 'utf8');
    expect(
      namedImports(optionsSource, '../render/i18n.js'),
      'options.ts imports resolveLocale',
    ).toContain('resolveLocale');

    const planSource = readFileSync(planSourceUrl, 'utf8');
    for (const name of ['planOptions', 'fail', 'fromError']) {
      expect(
        namedImports(planSource, './options.js'),
        `plan.ts imports ${name}`,
      ).toContain(name);
      expect(planSource, `plan.ts defines ${name}`).not.toMatch(
        new RegExp(`\\bfunction\\s+${name}\\s*\\(`),
      );
    }
    expect(
      namedImports(planSource, '../render/i18n.js'),
      'plan.ts drops resolveLocale',
    ).not.toContain('resolveLocale');
  });

  it('exposes planOptions and the exact failure helpers', async () => {
    const mod = await loadOptions();
    expect(typeof mod.planOptions).toBe('function');
    expect(typeof mod.fail).toBe('function');
    expect(typeof mod.fromError).toBe('function');

    const messageFailure: CliFailure = {
      ok: false,
      kind: 'message',
      message: 'boom',
    };
    expect(mod.fail('boom')).toEqual(messageFailure);
    expect(mod.fromError(new Error('boom'))).toEqual(messageFailure);
    expect(mod.fromError('plain')).toEqual({
      ok: false,
      kind: 'message',
      message: 'plain',
    });
  });

  it('returns actions, usage, options, locales and failures from planOptions', async () => {
    const mod = await loadOptions();
    const help: CliOptionsResult = mod.planOptions(['--help']);
    expect(help).toEqual({ ok: true, action: 'help' });
    expect(mod.planOptions([])).toEqual({ ok: false, kind: 'usage' });

    const result: CliOptionsResult = mod.planOptions([
      'input.ndjson',
      '--out',
      'report.html',
    ]);
    expect(result).toEqual({
      ok: true,
      options: {
        inputs: ['input.ndjson'],
        json: false,
        details: false,
        static: false,
        report: 'report.html',
      },
    });
    if (result.ok && 'options' in result) {
      const options: CliOptions = result.options;
      expect(options.report).toBe('report.html');
      expect(options.locale).toBeUndefined();
    }

    expect(
      mod.planOptions([
        'input.ndjson',
        '--out',
        'report.html',
        '--locale',
        'de',
      ]),
    ).toEqual({
      ok: true,
      options: {
        inputs: ['input.ndjson'],
        json: false,
        details: false,
        static: false,
        report: 'report.html',
        locale: 'de',
      },
    });

    const unsupported: CliFailure = {
      ok: false,
      kind: 'message',
      message: 'Unsupported locale "fr". Supported locales: en, de.',
    };
    expect(
      mod.planOptions([
        'input.ndjson',
        '--out',
        'report.html',
        '--locale',
        'fr',
      ]),
    ).toEqual(unsupported);
    expect(mod.planOptions(['input.ndjson', '--out='])).toEqual({
      ok: false,
      kind: 'message',
      message: '--out requires a file path',
    });
    expect(mod.planOptions(['input.ndjson', '--static'])).toEqual({
      ok: false,
      kind: 'message',
      message: '--static requires --out or --pdf',
    });
    expect(mod.planOptions(['--bogus'])).toEqual({
      ok: false,
      kind: 'message',
      message: parseCliArgsErrorMessage(['--bogus']),
    });
  });
});

type WriteFailureCase = [
  label: string,
  value: CliPlan,
  file: string,
  error: Error,
  stderr: string,
  attempted: string[],
];

const WRITE_FAILURES: WriteFailureCase[] = [
  [
    'report with code',
    reportAndPdfPlan(),
    'report.html',
    denied(),
    'tolkira: Cannot write report to report.html (EACCES)\n',
    ['report.html'],
  ],
  [
    'report without code',
    reportAndPdfPlan(),
    'report.html',
    new Error('disk full'),
    'tolkira: Cannot write report to report.html\n',
    ['report.html'],
  ],
  [
    'PDF',
    reportAndPdfPlan(),
    'run.pdf',
    denied(),
    'tolkira: Cannot write PDF to run.pdf (EACCES)\n',
    ['report.html', 'run.pdf'],
  ],
  [
    'email',
    summaryPlan({ email: 'email.html' }),
    'email.html',
    denied(),
    'tolkira: Cannot write email to email.html (EACCES)\n',
    ['email.html'],
  ],
  [
    'CI output',
    summaryPlan({ ci: 'markdown', ciOut: 'ci.md' }),
    'ci.md',
    denied(),
    'tolkira: Cannot write CI output to ci.md (EACCES)\n',
    ['ci.md'],
  ],
  [
    'index',
    summaryPlan({ index: 'index.md' }),
    'index.md',
    denied(),
    'tolkira: Cannot write index to index.md (EACCES)\n',
    ['index.md'],
  ],
];

describe('executePlan write failure wrappers', () => {
  it.each(WRITE_FAILURES)(
    'wraps %s write failures with the exact message and stops',
    async (_label, value, file, error, stderr, attempted) => {
      const io = makeIO();
      failWrite(file, error);

      const code = await executePlan(value, io.port);

      expect(code).toBe(1);
      expect(io.read()).toEqual({ stdout: '', stderr });
      expect(mocks.writeAtomic.mock.calls.map(([target]) => target)).toEqual(
        attempted,
      );
    },
  );

  it('one-lines the report target path in write failure messages', async () => {
    const io = makeIO();
    failWrite('bad\nname.html');
    const value = plan({
      report: 'bad\nname.html',
      pdf: 'run.pdf',
      writes: ['report', 'pdf'],
      stdout: { machine: null, confirmations: [] },
    });

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    expect(io.read().stderr).toBe(
      `tolkira: Cannot write report to ${oneLine('bad\nname.html')} (EACCES)\n`,
    );
  });

  it('wraps PDF render failures before any PDF write', async () => {
    const io = makeIO();
    mocks.renderPdf.mockRejectedValueOnce(new Error('render failed'));

    const code = await executePlan(reportAndPdfPlan(), io.port);

    expect(code).toBe(1);
    expect(io.read()).toEqual({
      stdout: '',
      stderr: 'tolkira: Cannot render PDF for run.pdf: render failed\n',
    });
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
    ]);
  });

  it('keeps email render errors raw before the write wrapper', async () => {
    const io = makeIO();
    mocks.renderEmail.mockImplementationOnce(() => {
      throw new Error('email render failed');
    });

    const code = await executePlan(
      summaryPlan({ email: 'email.html' }),
      io.port,
    );

    expect(code).toBe(1);
    expect(io.read()).toEqual({
      stdout: '',
      stderr: 'tolkira: email render failed\n',
    });
    expect(mocks.writeAtomic).not.toHaveBeenCalled();
  });

  it('wraps manifest failures without a code suffix and preserves cause', async () => {
    const io = makeIO();
    const cause = denied();
    failWrite('manifest.json', cause);

    const { result: code, errors } = await captureExecuteErrors(() =>
      executePlan(summaryPlan({ manifest: 'manifest.json' }), io.port),
    );

    expect(code).toBe(1);
    expect(io.read()).toEqual({
      stdout: '',
      stderr: 'tolkira: Cannot write manifest to manifest.json\n',
    });
    expect(io.read().stderr).not.toContain('(EACCES)');
    const wrapped = errors.find((error) =>
      error.message.startsWith('Cannot write manifest'),
    );
    expect(wrapped).toBeInstanceOf(Error);
    expect(wrapped?.message).toBe('Cannot write manifest to manifest.json');
    expect(wrapped?.cause).toBe(cause);
  });
});

describe('executePlan artifact order and manifest bytes', () => {
  it('keeps summary-mode manifest artifacts, index links and manifest bytes', async () => {
    const io = makeIO();
    const value = plan({
      mode: 'summary',
      email: 'out/email.html',
      ci: 'markdown',
      ciOut: 'out/ci.md',
      index: 'out/index.md',
      manifest: 'out/manifest.json',
      writes: ['email', 'ci-markdown', 'index', 'manifest'],
      stdout: {
        machine: null,
        confirmations: ['email', 'index', 'manifest'],
      },
    });

    const code = await executePlan(value, io.port);

    expect(code, io.read().stderr).toBe(0);
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'out/email.html',
      'out/ci.md',
      'out/index.md',
      'out/manifest.json',
    ]);
    expect(writtenIndexKinds('out/index.md')).toEqual([
      'email',
      'ci-markdown',
      'manifest',
    ]);
    const manifestText = writtenText('out/manifest.json');
    expect(manifestText).toBe(
      expectedManifest([
        { kind: 'email', path: 'out/email.html' },
        { kind: 'ci-markdown', path: 'out/ci.md' },
        { kind: 'index', path: 'out/index.md' },
      ]),
    );
    expect(manifestText.endsWith('\n')).toBe(true);
    const parsed = JSON.parse(manifestText) as {
      schemaVersion: number;
      artifacts: Array<{ kind: string; path: string }>;
    };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.artifacts).toEqual([
      { kind: 'email', path: 'email.html' },
      { kind: 'ci-markdown', path: 'ci.md' },
      { kind: 'index', path: 'index.md' },
    ]);
  });

  it('keeps generate-mode manifest artifacts, index links and manifest bytes', async () => {
    const io = makeIO();
    mocks.generateReportFromResolved.mockResolvedValue({
      ...generated,
      history: historyRuns,
    });
    const value = plan({
      report: 'out/report.html',
      pdf: 'out/run.pdf',
      email: 'out/email.html',
      history: 'out/history.json',
      ci: 'markdown',
      ciOut: 'out/ci.md',
      index: 'out/index.md',
      manifest: 'out/manifest.json',
      writes: [
        'report',
        'pdf',
        'email',
        'history',
        'ci-markdown',
        'index',
        'manifest',
      ],
      stdout: {
        machine: null,
        confirmations: ['report', 'pdf', 'email', 'index', 'manifest'],
      },
    });

    const code = await executePlan(value, io.port);

    expect(code, io.read().stderr).toBe(0);
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'out/report.html',
      'out/run.pdf',
      'out/email.html',
      'out/ci.md',
      'out/index.md',
      'out/manifest.json',
    ]);
    expect(mocks.writeHistory).toHaveBeenCalledWith(
      'out/history.json',
      historyRuns,
      undefined,
    );
    expect(writtenIndexKinds('out/index.md')).toEqual([
      'report',
      'pdf',
      'email',
      'history',
      'ci-markdown',
      'manifest',
    ]);
    const manifestText = writtenText('out/manifest.json');
    expect(manifestText).toBe(
      expectedManifest([
        { kind: 'report', path: 'out/report.html' },
        { kind: 'pdf', path: 'out/run.pdf' },
        { kind: 'email', path: 'out/email.html' },
        { kind: 'history', path: 'out/history.json' },
        { kind: 'ci-markdown', path: 'out/ci.md' },
        { kind: 'index', path: 'out/index.md' },
      ]),
    );
    expect(manifestText.endsWith('\n')).toBe(true);
    const parsed = JSON.parse(manifestText) as {
      artifacts: Array<{ kind: string; path: string }>;
    };
    expect(parsed.artifacts).toEqual([
      { kind: 'report', path: 'report.html' },
      { kind: 'pdf', path: 'run.pdf' },
      { kind: 'email', path: 'email.html' },
      { kind: 'history', path: 'history.json' },
      { kind: 'ci-markdown', path: 'ci.md' },
      { kind: 'index', path: 'index.md' },
    ]);
  });
});
