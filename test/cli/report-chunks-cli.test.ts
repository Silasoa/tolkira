import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../src/cli.js';
import { readHistory } from '../../src/history.js';
import {
  generateReport,
  renderReport,
  summarizeReport,
  type GenerateReportOptions,
} from '../../src/index.js';
import { resolveInputFiles } from '../../src/input/load.js';
import { generateReportChunksFromResolved } from '../../src/run.js';
import { projectSummary } from '../helpers/baseline-helpers.js';
import { CHUNK_OPTION_MATRIX } from '../helpers/chunk-fixtures.js';
import { fixturePath, messagesFixture } from '../helpers/fixtures.js';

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

describe('CLI chunk report bytes', () => {
  it('keeps every shared option variant byte-identical to the pre-change report', async () => {
    const shot = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const baseline = projectSummary(await summarizeReport(shot));

    for (const row of CHUNK_OPTION_MATRIX) {
      const dir = await tempDir();
      const file = messagesFixture(row.fixture);
      const output = path.join(dir, 'report.html');
      const args = [file, '--out', output, '--title', 'Chunk parity'];
      const options: GenerateReportOptions = {
        title: 'Chunk parity',
        ...(row.static === true ? { static: true } : {}),
        ...(row.locale === undefined ? {} : { locale: row.locale }),
        ...(row.baseline === true ? { baseline } : {}),
        ...(row.history === true ? { history } : {}),
      };
      if (row.static === true) args.push('--static');
      if (row.locale !== undefined) args.push('--locale', row.locale);
      if (row.baseline === true) {
        const baselineFile = path.join(dir, 'baseline.json');
        await writeFile(
          baselineFile,
          `${JSON.stringify(baseline, null, 2)}\n`,
          'utf8',
        );
        args.push('--baseline', baselineFile);
      }
      if (row.history === true) {
        const historyFile = path.join(dir, 'history.json');
        await copyFile(fixturePath('history', 'two-runs.json'), historyFile);
        args.push('--history', historyFile);
      }

      const run = await cli(args);

      expect(run.code, `${row.name}: ${run.stderr}`).toBe(0);
      expect(run.stderr, row.name).toBe('');
      const cliBytes = await readFile(output);
      const rendered = await renderReport(file, options);
      const expected =
        row.history === true
          ? (await generateReport(file, options)).html
          : rendered;
      const chunks = await generateReportChunksFromResolved(
        await resolveInputFiles(file),
        options,
      );

      expect(sha256(rendered), `${row.name} pinned hash`).toBe(row.sha256);
      if (row.history !== true) {
        expect(sha256(cliBytes), `${row.name} CLI hash`).toBe(row.sha256);
      }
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
      if (row.history === true) {
        expect(expected, `${row.name} trends`).toContain('id="trends-view"');
      }
      if (row.baseline === true) {
        expect(expected, `${row.name} baseline`).toContain(
          'class="baselinePanel"',
        );
      }
    }
  });
});
