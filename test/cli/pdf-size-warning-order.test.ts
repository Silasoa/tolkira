import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaselineSummary } from '../../src/baseline.js';
import type { CliPlan } from '../../src/cli/plan.js';
import type { HistoryRun } from '../../src/history.js';
import type { ResolvedInputs } from '../../src/input/load.js';
import type { GeneratedReport } from '../../src/run.js';
import type {
  ReportSummary,
  StatusCounts,
  SummaryStatus,
} from '../../src/summary.js';
import {
  ATTACHMENT_HINT,
  INPUT_WARN_BYTES,
  attachmentWarning,
  earlyInputWarning,
  formatMegabytes,
} from '../../src/cli/warnings.js';

interface GeneratedChunks {
  chunks: string[];
  bytes: number;
  summary: ReportSummary;
  skippedAttachments: number;
  inputFiles: number;
  inputBytes: number;
  history?: HistoryRun[];
}

const mocks = vi.hoisted(() => ({
  writeAtomic:
    vi.fn<(file: string, content: string | Uint8Array) => Promise<void>>(),
  writeAtomicChunks:
    vi.fn<
      (
        file: string,
        chunks: Iterable<string> | AsyncIterable<string>,
      ) => Promise<void>
    >(),
  renderPdf:
    vi.fn<
      (html: string, options?: { timeoutMs?: number }) => Promise<Uint8Array>
    >(),
  resolveInputFiles: vi.fn<(inputs: string[]) => Promise<ResolvedInputs>>(),
  scanInputBytes:
    vi.fn<(files: ResolvedInputs['files']) => Promise<{ bytes: number }>>(),
  generateReportFromResolved:
    vi.fn<
      (
        resolved: ResolvedInputs,
        options: Record<string, unknown>,
      ) => Promise<GeneratedReport>
    >(),
  generateReportChunksFromResolved:
    vi.fn<
      (
        resolved: ResolvedInputs,
        options: Record<string, unknown>,
      ) => Promise<GeneratedChunks>
    >(),
  summarizeRunFromResolved:
    vi.fn<
      (
        resolved: ResolvedInputs,
        baseline?: BaselineSummary,
      ) => Promise<{ summary: ReportSummary; skippedAttachments: number }>
    >(),
  readHistory: vi.fn<(file: string, limit?: number) => Promise<HistoryRun[]>>(),
  writeHistory:
    vi.fn<
      (file: string, history: HistoryRun[], limit?: number) => Promise<void>
    >(),
  readBaseline: vi.fn<(file: string) => Promise<BaselineSummary>>(),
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
vi.mock('../../src/baseline.js', () => ({
  readBaseline: mocks.readBaseline,
}));
vi.mock('../../src/email.js', () => ({ renderEmail: mocks.renderEmail }));

import { executePlan } from '../../src/cli/execute.js';

const FROZEN = new Date('2026-11-26T12:00:00.000Z');
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
const ABOVE_ONE_MIB = 1_048_577;
const TWO_MIB = 2 * 1024 * 1024;
const PDF_WARNING_TAIL =
  'large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.';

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

function summary(status: SummaryStatus = 'failed'): ReportSummary {
  return {
    schemaVersion: 2,
    status,
    durationMs: 12,
    counts: {
      features: 1,
      scenarios: counts(2, 1, 1),
      steps: counts(2, 1, 1),
    },
    attachments: { total: 1, bytes: 8509 },
    scenarios: [
      {
        name: 'Failing scenario',
        uri: 'features/screenshot.feature',
        feature: 'Screenshot attachment',
        status: 'failed',
        executed: true,
        durationMs: 10,
        attempt: 0,
        tags: ['@failing'],
        attachments: 0,
        steps: [],
      },
    ],
  };
}

const mainSummary = summary();

const resolved: ResolvedInputs = {
  files: [{ file: 'input.ndjson', explicit: true }],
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

const baseline: BaselineSummary = {
  schemaVersion: 2,
  status: 'passed',
  scenarios: [],
};

const generated: GeneratedReport = {
  html: '<html>generated</html>',
  summary: mainSummary,
  skippedAttachments: 0,
  inputFiles: 1,
  inputBytes: 1234,
};

const generatedChunks: GeneratedChunks = {
  chunks: ['<html>', 'generated', '</html>'],
  bytes: Buffer.byteLength(generated.html, 'utf8'),
  summary: mainSummary,
  skippedAttachments: 0,
  inputFiles: generated.inputFiles,
  inputBytes: generated.inputBytes,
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

function makeIO(events: string[] = []) {
  let stdout = '';
  let stderr = '';
  return {
    port: {
      stdout: (text: string) => {
        stdout += text;
        events.push(`stdout:${text}`);
      },
      stderr: (text: string) => {
        stderr += text;
        events.push(`stderr:${text}`);
      },
    },
    read: () => ({ stdout, stderr }),
  };
}

function denied(): Error {
  return Object.assign(new Error('denied'), { code: 'EACCES' });
}

function failWriteOn(failAt: string): void {
  mocks.writeAtomic.mockImplementation(async (file) => {
    if (file === failAt) throw denied();
  });
}

function pdfWarning(size: string, threshold: string): string {
  return `tolkira: warning: PDF is ${size} MB, above the ${threshold} MB threshold; ${PDF_WARNING_TAIL}\n`;
}

let events: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  events = [];
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);

  mocks.resolveInputFiles.mockResolvedValue(resolved);
  mocks.scanInputBytes.mockResolvedValue({ bytes: 0 });
  mocks.readHistory.mockResolvedValue([]);
  mocks.readBaseline.mockResolvedValue(baseline);
  mocks.generateReportFromResolved.mockImplementation(async () => {
    events.push('generate');
    return { ...generated };
  });
  mocks.generateReportChunksFromResolved.mockImplementation(async () => {
    events.push('generate-chunks');
    return { ...generatedChunks, chunks: [...generatedChunks.chunks] };
  });
  mocks.writeAtomicChunks.mockImplementation(async (file) => {
    events.push(`write-chunks:${file}`);
  });
  mocks.summarizeRunFromResolved.mockImplementation(async () => {
    events.push('summarize');
    return { summary: mainSummary, skippedAttachments: 0 };
  });
  mocks.writeAtomic.mockImplementation(async (file) => {
    events.push(`write:${file}`);
  });
  mocks.writeHistory.mockImplementation(async (file) => {
    events.push(`history:${file}`);
  });
  mocks.renderEmail.mockReturnValue('<email>');
  mocks.renderPdf.mockImplementation(async () => {
    events.push('pdf-render');
    return PDF_BYTES;
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('executePlan PDF size warning order', () => {
  it('places the PDF warning after report HTML and before skipped attachments, CI, index, manifest and stdout', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      email: 'email.html',
      history: 'history.json',
      ci: 'markdown',
      ciOut: 'ci.md',
      manifest: 'manifest.json',
      index: 'index.md',
      maxSizeMb: 1,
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
    mocks.scanInputBytes.mockResolvedValue({ bytes: INPUT_WARN_BYTES });
    mocks.generateReportFromResolved.mockImplementation(async () => {
      events.push('generate');
      return {
        ...generated,
        html: 'x'.repeat(TWO_MIB),
        skippedAttachments: 1,
        history: historyRuns,
      };
    });
    mocks.renderPdf.mockImplementation(async () => {
      events.push('pdf-render');
      return new Uint8Array(ABOVE_ONE_MIB);
    });

    const earlyWarning = `tolkira: warning: ${earlyInputWarning(INPUT_WARN_BYTES)}\n`;
    const reportWarning =
      `tolkira: warning: report HTML is ${formatMegabytes(TWO_MIB)} MB ` +
      `(input ${formatMegabytes(1234)} MB, ` +
      `attachments ${formatMegabytes(mainSummary.attachments.bytes)} MB decoded), ` +
      `above the 1 MB threshold; large screenshots or videos ` +
      `inflate the HTML and the PDF.\n`;
    const pdfSizeWarning = pdfWarning(formatMegabytes(ABOVE_ONE_MIB), '1');
    const attachment = `tolkira: warning: ${attachmentWarning(1)} ${ATTACHMENT_HINT}\n`;

    const code = await executePlan(value, io.port);

    expect(code, io.read().stderr).toBe(0);
    expect(io.read().stderr).toBe(
      earlyWarning + reportWarning + pdfSizeWarning + attachment,
    );
    expect(events).toEqual([
      `stderr:${earlyWarning}`,
      'generate',
      'write:report.html',
      'pdf-render',
      'write:run.pdf',
      'write:email.html',
      'history:history.json',
      `stderr:${reportWarning}`,
      `stderr:${pdfSizeWarning}`,
      `stderr:${attachment}`,
      'write:ci.md',
      'write:index.md',
      'write:manifest.json',
      'stdout:Report written to report.html\n',
      'stdout:PDF written to run.pdf\n',
      'stdout:Email written to email.html\n',
      'stdout:Index written to index.md\n',
      'stdout:Manifest written to manifest.json\n',
    ]);
  });

  it('emits only the PDF warning when the report HTML is below the threshold', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      maxSizeMb: 1,
      writes: ['report', 'pdf'],
      stdout: { machine: null, confirmations: ['report', 'pdf'] },
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));

    const code = await executePlan(value, io.port);

    expect(code, io.read().stderr).toBe(0);
    expect(io.read().stderr).toBe(
      pdfWarning(formatMegabytes(ABOVE_ONE_MIB), '1'),
    );
    expect(io.read().stderr).not.toContain('report HTML is');
    expect(io.read().stderr).not.toContain('path attachment');
  });

  it('emits no size warnings when the PDF is at the threshold', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      maxSizeMb: 1,
      writes: ['report', 'pdf'],
      stdout: { machine: null, confirmations: ['report', 'pdf'] },
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(1024 * 1024));

    const code = await executePlan(value, io.port);

    expect(code, io.read().stderr).toBe(0);
    expect(io.read().stderr).toBe('');
  });

  it('suppresses the PDF warning when the email write fails after the PDF write', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      email: 'email.html',
      history: 'history.json',
      ci: 'markdown',
      ciOut: 'ci.md',
      index: 'index.md',
      manifest: 'manifest.json',
      maxSizeMb: 1,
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
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));
    failWriteOn('email.html');

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    expect(io.read()).toEqual({
      stdout: '',
      stderr: 'tolkira: Cannot write email to email.html (EACCES)\n',
    });
    expect(io.read().stderr).not.toContain('PDF is');
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
      'run.pdf',
      'email.html',
    ]);
    expect(mocks.writeHistory).not.toHaveBeenCalled();
    expect(mocks.renderPdf).toHaveBeenCalledTimes(1);
  });

  it('suppresses the PDF warning when the history write fails after the PDF write', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      email: 'email.html',
      history: 'history.json',
      ci: 'markdown',
      ciOut: 'ci.md',
      index: 'index.md',
      manifest: 'manifest.json',
      maxSizeMb: 1,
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
    mocks.generateReportFromResolved.mockImplementation(async () => {
      events.push('generate');
      return { ...generated, history: historyRuns };
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));
    mocks.writeHistory.mockRejectedValue(new Error('history failed'));

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    expect(io.read()).toEqual({
      stdout: '',
      stderr: 'tolkira: history failed\n',
    });
    expect(io.read().stderr).not.toContain('PDF is');
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
      'run.pdf',
      'email.html',
    ]);
    expect(mocks.writeHistory).toHaveBeenCalledTimes(1);
  });

  it('emits the PDF warning before a later --ci-out write failure', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      ci: 'markdown',
      ciOut: 'ci.md',
      index: 'index.md',
      manifest: 'manifest.json',
      maxSizeMb: 1,
      writes: ['report', 'pdf', 'ci-markdown', 'index', 'manifest'],
      stdout: { machine: null, confirmations: ['report', 'pdf'] },
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));
    failWriteOn('ci.md');

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    const warning = pdfWarning(formatMegabytes(ABOVE_ONE_MIB), '1');
    expect(io.read().stdout).toBe('');
    expect(io.read().stderr).toBe(
      warning + 'tolkira: Cannot write CI output to ci.md (EACCES)\n',
    );
    expect(io.read().stderr.indexOf(warning)).toBe(0);
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
      'run.pdf',
      'ci.md',
    ]);
  });

  it('emits the PDF warning before a later index write failure', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      index: 'index.md',
      manifest: 'manifest.json',
      maxSizeMb: 1,
      writes: ['report', 'pdf', 'index', 'manifest'],
      stdout: { machine: null, confirmations: ['report', 'pdf'] },
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));
    failWriteOn('index.md');

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    const warning = pdfWarning(formatMegabytes(ABOVE_ONE_MIB), '1');
    expect(io.read().stdout).toBe('');
    expect(io.read().stderr).toBe(
      warning + 'tolkira: Cannot write index to index.md (EACCES)\n',
    );
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
      'run.pdf',
      'index.md',
    ]);
  });

  it('emits the PDF warning before a later manifest write failure', async () => {
    const io = makeIO(events);
    const value = plan({
      report: 'report.html',
      pdf: 'run.pdf',
      manifest: 'manifest.json',
      maxSizeMb: 1,
      writes: ['report', 'pdf', 'manifest'],
      stdout: { machine: null, confirmations: ['report', 'pdf'] },
    });
    mocks.renderPdf.mockResolvedValue(new Uint8Array(ABOVE_ONE_MIB));
    failWriteOn('manifest.json');

    const code = await executePlan(value, io.port);

    expect(code).toBe(1);
    const warning = pdfWarning(formatMegabytes(ABOVE_ONE_MIB), '1');
    expect(io.read().stdout).toBe('');
    expect(io.read().stderr).toBe(
      warning + 'tolkira: Cannot write manifest to manifest.json\n',
    );
    expect(mocks.writeAtomic.mock.calls.map(([file]) => file)).toEqual([
      'report.html',
      'run.pdf',
      'manifest.json',
    ]);
  });
});
