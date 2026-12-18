import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import { readHistory } from '../src/history.js';
import {
  generateReport,
  renderReport,
  summarizeReport,
  type GenerateReportOptions,
  type HistoryRun,
  type ReportSummary,
} from '../src/index.js';
import { resolveInputFiles } from '../src/input/load.js';
import * as runModule from '../src/run.js';
import { generateReportFromResolved } from '../src/run.js';
import { projectSummary } from './baseline-helpers.js';
import { fixturePath, messagesFixture } from './fixtures.js';

interface ChunkReportResult {
  chunks: string[];
  bytes: number;
  summary: ReportSummary;
  skippedAttachments: number;
  inputFiles: number;
  inputBytes: number;
  history?: HistoryRun[];
}

type GenerateChunksFn = (
  resolved: Awaited<ReturnType<typeof resolveInputFiles>>,
  options?: Parameters<typeof generateReportFromResolved>[1],
) => Promise<ChunkReportResult>;

function generateReportChunksFromResolved(
  resolved: Awaited<ReturnType<typeof resolveInputFiles>>,
  options?: Parameters<typeof generateReportFromResolved>[1],
): Promise<ChunkReportResult> {
  const value = (runModule as unknown as Record<string, unknown>)
    .generateReportChunksFromResolved;
  if (typeof value !== 'function') {
    throw new TypeError(
      'expected generateReportChunksFromResolved to be exported as a function',
    );
  }
  return (value as GenerateChunksFn)(resolved, options);
}

const FROZEN = new Date('2026-12-18T12:00:00.000Z');
const tempDirs: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-chunk-cli-'));
  tempDirs.push(dir);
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

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

interface CliCase {
  name: string;
  fixture: string;
  sha256: string;
  static?: boolean;
  locale?: string;
  baseline?: boolean;
  history?: boolean;
}

const cases: CliCase[] = [
  {
    name: 'default',
    fixture: 'screenshot.ndjson',
    sha256: 'b43f6e882a23bea54e3d962ddddde6b78efff6034aefefa3687e12dc58f573e8',
  },
  {
    name: 'static',
    fixture: 'screenshot.ndjson',
    static: true,
    sha256: '425c0b88e102c7404dac047baf7ba6cc7a98e9f8d75edc07915d06124b2c550e',
  },
  {
    name: 'localized',
    fixture: 'screenshot.ndjson',
    locale: 'de',
    sha256: '8f3b2afb8386bce103bebef16a66dbe42402ddf299bdd6d75076a2743314ffb4',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: '274ad4365b2baac88d6cea0254c2c5f2174988aa34e7386129efce86b24f1775',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: '2d7436d71f839e87be117b276c044ccf2e87744c296671c3fb363c318fd00f50',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: 'b276f7e8eb2f3bf4eac2a7fedf6b177288cb3a3a2c086f5841a8e5f01409e91a',
  },
  {
    name: 'static + locale',
    fixture: 'screenshot.ndjson',
    static: true,
    locale: 'de',
    sha256: 'f7873cdb3e1b6f70db26f54f956f7c8453f3c7baca09a0f5a368af84804d79f9',
  },
  {
    name: 'static + attachments',
    fixture: 'attachments-presentation.ndjson',
    static: true,
    sha256: 'b53174d4e2b1b7b71db870f824a94d12414a12e081e8b2a9b610540b2ce813d7',
  },
];

describe('CLI chunk report bytes', () => {
  it('keeps every option variant byte-identical to the pre-change report', async () => {
    const baseline = projectSummary(
      await summarizeReport(messagesFixture('screenshot.ndjson')),
    );

    for (const row of cases) {
      const dir = await tempDir();
      const file = messagesFixture(row.fixture);
      const output = path.join(dir, 'report.html');
      const args = [file, '--out', output, '--title', 'Chunk parity'];
      if (row.static) args.push('--static');
      if (row.locale !== undefined) args.push('--locale', row.locale);
      const options: GenerateReportOptions = {
        title: 'Chunk parity',
        ...(row.static ? { static: true } : {}),
        ...(row.locale === undefined ? {} : { locale: row.locale }),
        ...(row.baseline ? { baseline } : {}),
      };
      if (row.baseline) {
        const baselineFile = path.join(dir, 'baseline.json');
        await writeFile(
          baselineFile,
          `${JSON.stringify(baseline, null, 2)}\n`,
          'utf8',
        );
        args.push('--baseline', baselineFile);
      }

      const run = await cli(args);

      expect(run.code, `${row.name}: ${run.stderr}`).toBe(0);
      expect(run.stderr, row.name).toBe('');
      const cliBytes = await readFile(output);
      const expected = await renderReport(file, options);
      const chunks = await generateReportChunksFromResolved(
        await resolveInputFiles(file),
        options,
      );

      expect(sha256(expected), `${row.name} pinned hash`).toBe(row.sha256);
      expect(sha256(cliBytes), `${row.name} CLI hash`).toBe(row.sha256);
      expect(cliBytes.equals(Buffer.from(expected, 'utf8')), row.name).toBe(
        true,
      );
      expect(chunks.chunks.join(''), `${row.name} chunks`).toBe(expected);
      expect(chunks.bytes, `${row.name} bytes`).toBe(
        Buffer.byteLength(expected, 'utf8'),
      );
      expect(cliBytes.equals(Buffer.from(chunks.chunks.join(''), 'utf8'))).toBe(
        true,
      );
    }
  });

  it('keeps history and baseline+history CLI reports byte-identical to the string path', async () => {
    const shot = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const baseline = projectSummary(await summarizeReport(shot));

    for (const row of [
      { name: 'history', useBaseline: false },
      { name: 'baseline+history', useBaseline: true },
    ]) {
      const dir = await tempDir();
      const historyFile = path.join(dir, 'history.json');
      await copyFile(fixturePath('history', 'two-runs.json'), historyFile);
      const output = path.join(dir, 'report.html');
      const args = [
        shot,
        '--out',
        output,
        '--history',
        historyFile,
        '--title',
        'Chunk parity',
      ];
      const options: GenerateReportOptions = {
        title: 'Chunk parity',
        history,
        ...(row.useBaseline ? { baseline } : {}),
      };
      if (row.useBaseline) {
        const baselineFile = path.join(dir, 'baseline.json');
        await writeFile(
          baselineFile,
          `${JSON.stringify(baseline, null, 2)}\n`,
          'utf8',
        );
        args.push('--baseline', baselineFile);
      }

      const run = await cli(args);

      expect(run.code, `${row.name}: ${run.stderr}`).toBe(0);
      expect(run.stderr, row.name).toBe('');
      const cliBytes = await readFile(output);
      const expected = (await generateReport(shot, options)).html;
      const chunks = await generateReportChunksFromResolved(
        await resolveInputFiles(shot),
        options,
      );

      expect(chunks.chunks.join(''), row.name).toBe(expected);
      expect(cliBytes.equals(Buffer.from(expected, 'utf8')), row.name).toBe(
        true,
      );
      expect(expected, row.name).toContain('id="trends-view"');
      if (row.useBaseline) {
        expect(expected, row.name).toContain('class="baselinePanel"');
      }
    }
  });
});
