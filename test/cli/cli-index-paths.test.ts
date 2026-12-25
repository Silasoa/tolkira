import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The CLI tests never launch a browser: the PDF module is replaced here.
const pdf = vi.hoisted(() => ({
  renderPdf:
    vi.fn<
      (html: string, options?: { timeoutMs?: number }) => Promise<Uint8Array>
    >(),
}));
vi.mock('../../src/pdf.js', () => ({ renderPdf: pdf.renderPdf }));

import { runCli } from '../../src/cli.js';
import { planCli } from '../../src/cli/plan.js';
import { fixturePath } from '../helpers/fixtures.js';

const fixture = fixturePath('messages', 'screenshot.ndjson');
const historyFixture = fixturePath('history', 'two-runs.json');
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const PDF_BYTES = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

beforeEach(() => {
  pdf.renderPdf.mockReset().mockResolvedValue(Buffer.from(PDF_BYTES));
});

async function tempDir(prefix = 'tolkira-index-paths-'): Promise<string> {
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

interface IndexedPlan {
  mode: string;
  index?: string;
  writes: readonly string[];
  stdout: {
    machine: string | null;
    confirmations: readonly string[];
  };
}

async function runPlan(argv: string[]): Promise<IndexedPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan;
}

describe('planCli --index shape and write order', () => {
  it('maps --index into generate and summary plans with write and confirmation order', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdfPath = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const history = path.join(dir, 'history.json');
    const ciOut = path.join(dir, 'summary.md');
    const index = path.join(dir, 'index.md');
    const manifest = path.join(dir, 'run.json');

    const generate = await runPlan([
      fixture,
      '--out',
      report,
      '--pdf',
      pdfPath,
      '--email',
      email,
      '--history',
      history,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--index',
      index,
      '--manifest',
      manifest,
    ]);
    expect(generate.mode).toBe('generate');
    expect(generate.index).toBe(index);
    expect(generate.writes).toEqual([
      'report',
      'pdf',
      'email',
      'history',
      'ci-markdown',
      'index',
      'manifest',
    ]);
    expect(generate.stdout).toEqual({
      machine: null,
      confirmations: ['report', 'pdf', 'email', 'index', 'manifest'],
    });

    const summary = await runPlan([
      fixture,
      '--email',
      email,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--index',
      index,
      '--manifest',
      manifest,
    ]);
    expect(summary.mode).toBe('summary');
    expect(summary.index).toBe(index);
    expect(summary.writes).toEqual([
      'email',
      'ci-markdown',
      'index',
      'manifest',
    ]);
    expect(summary.stdout).toEqual({
      machine: null,
      confirmations: ['email', 'index', 'manifest'],
    });

    const alone = await runPlan([fixture, '--index', index]);
    expect(alone.mode).toBe('summary');
    expect(alone.index).toBe(index);
    expect(alone.writes).toEqual(['index']);
    expect(alone.stdout).toEqual({
      machine: null,
      confirmations: ['index'],
    });

    const jsonPlan = await runPlan([fixture, '--json', '--index', index]);
    expect(jsonPlan.index).toBe(index);
    expect(jsonPlan.writes).toEqual(['index']);
    expect(jsonPlan.stdout).toEqual({ machine: 'json', confirmations: [] });

    const ciPlan = await runPlan([
      fixture,
      '--ci',
      'markdown',
      '--index',
      index,
    ]);
    expect(ciPlan.index).toBe(index);
    expect(ciPlan.writes).toEqual(['index']);
    expect(ciPlan.stdout).toEqual({ machine: 'ci', confirmations: [] });

    const ciOutPlan = await runPlan([
      fixture,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--index',
      index,
    ]);
    expect(ciOutPlan.index).toBe(index);
    expect(ciOutPlan.writes).toEqual(['ci-markdown', 'index']);
    expect(ciOutPlan.stdout).toEqual({
      machine: null,
      confirmations: ['index'],
    });

    const plain = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(plain, 'index')).toBe(false);
    expect(plain.writes).toEqual(['report']);
  });
});

describe('planOptions --index validation', () => {
  it('rejects empty and missing --index values before reads or writes', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const report = path.join(dir, 'report.html');

    for (const [label, argv] of [
      ['inline empty', [missing, '--out', report, '--index=']],
      ['separate empty', [missing, '--out', report, '--index', '']],
    ] as const) {
      const result = await cli([...argv]);
      expect(result.code, label).toBe(2);
      expect(result.stdout, label).toBe('');
      expect(firstLine(result.stderr), label).toBe(
        'tolkira: --index requires a file path',
      );
      expect(result.stderr, label).not.toMatch(/Unknown option/i);
      expect(result.stderr, label).not.toMatch(/no such file/i);
      expect(await exists(report), label).toBe(false);
    }

    const missingValue = await cli([missing, '--out', report, '--index']);
    expect(missingValue.code).toBe(2);
    expect(missingValue.stdout).toBe('');
    expect(firstLine(missingValue.stderr)).toContain('--index');
    expect(missingValue.stderr).not.toMatch(/Unknown option/i);
    expect(firstLine(missingValue.stderr)).toMatch(
      /argument missing|requires a file path/i,
    );
    expect(missingValue.stderr).not.toMatch(/no such file/i);
    expect(await exists(report)).toBe(false);
  });

  it('rejects --index collisions with inputs, logo, other outputs, baseline and manifest before reads or writes', async () => {
    const dir = await tempDir();
    const inputDir = path.join(dir, 'results');
    await mkdir(inputDir);
    const inputFile = path.join(inputDir, 'input.ndjson');
    await copyFile(fixture, inputFile);
    const inputBefore = await readFile(inputFile);
    const logo = path.join(dir, 'logo.png');
    await writeFile(logo, Buffer.from(PNG, 'base64'));
    const logoBefore = await readFile(logo);
    const missingLogo = path.join(dir, 'missing-logo.png');
    const history = path.join(dir, 'history.json');
    await copyFile(historyFixture, history);
    const historyBefore = await readFile(history);
    const baseline = path.join(dir, 'baseline.json');
    await writeFile(
      baseline,
      JSON.stringify({ schemaVersion: 2, status: 'passed', scenarios: [] }),
      'utf8',
    );
    const baselineBefore = await readFile(baseline);
    const report = path.join(dir, 'report.html');
    const pdfPath = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const ciOut = path.join(dir, 'summary.md');
    const manifest = path.join(dir, 'run.json');
    const artifact = path.join(dir, 'artifact.json');
    const insideInput = path.join(inputDir, 'index.md');

    const cases: Array<{
      label: string;
      argv: string[];
      peer: RegExp;
    }> = [
      {
        label: 'input file',
        argv: [inputFile, '--index', inputFile],
        peer: /input/i,
      },
      {
        label: 'input directory',
        argv: [inputDir, '--index', inputDir],
        peer: /input/i,
      },
      {
        label: 'input file inside directory',
        argv: [inputDir, '--index', inputFile],
        peer: /input/i,
      },
      {
        label: 'missing target inside input directory',
        argv: [inputDir, '--index', insideInput],
        peer: /input/i,
      },
      {
        label: 'existing logo',
        argv: [inputFile, '--out', report, '--logo', logo, '--index', logo],
        peer: /logo/i,
      },
      {
        label: 'missing logo path',
        argv: [
          inputFile,
          '--out',
          report,
          '--logo',
          missingLogo,
          '--index',
          missingLogo,
        ],
        peer: /logo/i,
      },
      {
        label: '--out',
        argv: [inputFile, '--out', artifact, '--index', artifact],
        peer: /--out/,
      },
      {
        label: '--pdf',
        argv: [inputFile, '--pdf', artifact, '--index', artifact],
        peer: /--pdf/,
      },
      {
        label: '--email',
        argv: [inputFile, '--email', artifact, '--index', artifact],
        peer: /--email/,
      },
      {
        label: '--history',
        argv: [
          inputFile,
          '--out',
          report,
          '--history',
          artifact,
          '--index',
          artifact,
        ],
        peer: /--history/,
      },
      {
        label: '--ci-out',
        argv: [
          inputFile,
          '--out',
          report,
          '--ci',
          'markdown',
          '--ci-out',
          artifact,
          '--index',
          artifact,
        ],
        peer: /--ci-out/,
      },
      {
        label: '--baseline',
        argv: [
          inputFile,
          '--out',
          report,
          '--baseline',
          baseline,
          '--index',
          baseline,
        ],
        peer: /--baseline/,
      },
      {
        label: '--manifest',
        argv: [
          inputFile,
          '--out',
          report,
          '--manifest',
          artifact,
          '--index',
          artifact,
        ],
        peer: /--manifest/,
      },
    ];

    for (const testCase of cases) {
      const result = await cli(testCase.argv);
      const message = firstLine(result.stderr);
      expect(result.code, testCase.label).toBe(2);
      expect(result.stdout, testCase.label).toBe('');
      expect(result.stderr, testCase.label).not.toMatch(/Unknown option/i);
      expect(result.stderr, testCase.label).not.toMatch(/no such file/i);
      expect(message, testCase.label).toContain('--index');
      expect(message, testCase.label).toMatch(testCase.peer);
      expect(result.stderr, testCase.label).toContain('Usage: tolkira');
    }

    expect(pdf.renderPdf).not.toHaveBeenCalled();
    for (const file of [
      report,
      pdfPath,
      email,
      ciOut,
      manifest,
      artifact,
      insideInput,
      missingLogo,
    ]) {
      expect(await exists(file), file).toBe(false);
    }
    expect(await readFile(inputFile)).toEqual(inputBefore);
    expect(await readFile(logo)).toEqual(logoBefore);
    expect(await readFile(history)).toEqual(historyBefore);
    expect(await readFile(baseline)).toEqual(baselineBefore);
    expect(await readdir(inputDir)).toEqual(['input.ndjson']);
    expect(
      (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
    ).toEqual([]);
  });

  it('rejects collisions using OS-resolved path spellings and symlinked directories', async (context) => {
    const dir = await tempDir();
    const report = path.join(dir, 'index.md');
    const alternate = `${dir}${path.sep}nested${path.sep}..${path.sep}index.md`;

    const spelled = await cli([fixture, '--out', report, '--index', alternate]);
    expect(spelled.code).toBe(2);
    expect(spelled.stdout).toBe('');
    expect(firstLine(spelled.stderr)).toContain('--index');
    expect(firstLine(spelled.stderr)).toContain('--out');
    expect(spelled.stderr).not.toMatch(/Unknown option/i);
    expect(await exists(path.join(dir, 'index.md'))).toBe(false);

    const inputDir = path.join(dir, 'results');
    await mkdir(inputDir);
    await copyFile(fixture, path.join(inputDir, 'run.ndjson'));
    const link = path.join(dir, 'linked-results');
    try {
      await symlink(
        inputDir,
        link,
        process.platform === 'win32' ? 'junction' : 'dir',
      );
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EPERM' || code === 'EACCES') {
        context.skip(
          `directory links are not permitted on this host (${code})`,
        );
        return;
      }
      throw error;
    }
    const linked = await cli([
      inputDir,
      '--index',
      path.join(link, 'missing-index.md'),
    ]);
    expect(linked.code).toBe(2);
    expect(linked.stdout).toBe('');
    expect(firstLine(linked.stderr)).toContain('--index');
    expect(firstLine(linked.stderr)).toMatch(/input/i);
    expect(linked.stderr).not.toMatch(/Unknown option/i);
    expect(await exists(path.join(link, 'missing-index.md'))).toBe(false);
    expect(await readdir(inputDir)).toEqual(['run.ndjson']);
  });

  it.skipIf(!['win32', 'darwin'].includes(process.platform))(
    'rejects case-insensitive --index collisions',
    async () => {
      const dir = await tempDir();
      const report = path.join(dir, 'Index.md');
      const index = path.join(dir, 'index.md');

      const run = await cli([fixture, '--out', report, '--index', index]);

      expect(run.code).toBe(2);
      expect(run.stdout).toBe('');
      expect(firstLine(run.stderr)).toContain('--index');
      expect(run.stderr).not.toMatch(/Unknown option/i);
      expect(await exists(report)).toBe(false);
      expect(await exists(index)).toBe(false);
    },
  );

  it.skipIf(process.platform !== 'win32')(
    'treats a trailing separator on --index as the same path on Windows',
    async () => {
      const dir = await tempDir();
      const report = path.join(dir, 'index.md');
      const alternate = `${report}${path.sep}`;

      const run = await cli([fixture, '--out', report, '--index', alternate]);

      expect(run.code).toBe(2);
      expect(run.stdout).toBe('');
      expect(firstLine(run.stderr)).toContain('--index');
      expect(firstLine(run.stderr)).toContain('--out');
      expect(await exists(report)).toBe(false);
    },
  );
});

describe('--index platform boundaries and surface rules', () => {
  it.skipIf(process.platform !== 'win32')(
    'rejects cross-drive and UNC index links before reads or writes',
    async () => {
      const dir = await tempDir();
      const currentDrive = path.parse(process.cwd()).root.toLowerCase();
      const otherDrive = currentDrive === 'z:\\' ? 'Y:\\' : 'Z:\\';
      const otherPath = (name: string) =>
        `${otherDrive}tolkira-index-target\\${name}`;
      const indexOther = otherPath('index.md');
      const localIndex = path.join(dir, 'index.md');
      const report = path.join(dir, 'report.html');
      const missing = path.join(dir, 'missing.ndjson');

      const missingInput = await cli([
        missing,
        '--out',
        report,
        '--index',
        indexOther,
      ]);
      expect(missingInput.code).toBe(2);
      expect(missingInput.stdout).toBe('');
      expect(firstLine(missingInput.stderr)).toContain('--index');
      expect(missingInput.stderr).not.toMatch(/Unknown option/i);
      expect(missingInput.stderr).not.toMatch(/no such file/i);
      expect(await exists(report)).toBe(false);

      const validInput = await cli([
        fixture,
        '--out',
        report,
        '--index',
        indexOther,
      ]);
      expect(validInput.code).toBe(2);
      expect(validInput.stdout).toBe('');
      expect(firstLine(validInput.stderr)).toContain('--index');
      expect(validInput.stderr).not.toMatch(/Unknown option/i);
      expect(await exists(report)).toBe(false);

      const targetCases: Array<[string, string[]]> = [
        [
          '--out',
          [fixture, '--out', otherPath('report.html'), '--index', localIndex],
        ],
        [
          '--pdf',
          [fixture, '--pdf', otherPath('run.pdf'), '--index', localIndex],
        ],
        [
          '--email',
          [fixture, '--email', otherPath('email.html'), '--index', localIndex],
        ],
        [
          '--history',
          [
            fixture,
            '--out',
            report,
            '--history',
            otherPath('history.json'),
            '--index',
            localIndex,
          ],
        ],
        [
          '--ci-out',
          [
            fixture,
            '--out',
            report,
            '--ci',
            'markdown',
            '--ci-out',
            otherPath('summary.md'),
            '--index',
            localIndex,
          ],
        ],
        [
          '--manifest',
          [fixture, '--manifest', otherPath('run.json'), '--index', localIndex],
        ],
      ];
      for (const [label, argv] of targetCases) {
        const run = await cli(argv);
        expect(run.code, label).toBe(2);
        expect(run.stdout, label).toBe('');
        expect(run.stderr, label).not.toMatch(/Unknown option/i);
        expect(run.stderr, label).not.toMatch(/no such file/i);
        expect(firstLine(run.stderr), label).toContain('--index');
        expect(await exists(localIndex), label).toBe(false);
        expect(await exists(report), label).toBe(false);
      }
      expect(pdf.renderPdf).not.toHaveBeenCalled();

      const relativeReport = path.relative(process.cwd(), report);
      const relativeRun = await cli([
        fixture,
        '--out',
        relativeReport,
        '--index',
        indexOther,
      ]);
      expect(relativeRun.code).toBe(2);
      expect(relativeRun.stdout).toBe('');
      expect(firstLine(relativeRun.stderr)).toContain('--index');
      expect(relativeRun.stderr).not.toMatch(/Unknown option/i);
      expect(await exists(report)).toBe(false);

      const uncReport = '\\\\server\\share\\tolkira-index\\report.html';
      const uncRun = await cli([
        fixture,
        '--out',
        uncReport,
        '--index',
        localIndex,
      ]);
      expect(uncRun.code).toBe(2);
      expect(uncRun.stdout).toBe('');
      expect(firstLine(uncRun.stderr)).toContain('--index');
      expect(uncRun.stderr).not.toMatch(/Unknown option/i);
      expect(await exists(localIndex)).toBe(false);

      const uncIndex = '\\\\server\\share\\tolkira-index\\index.md';
      const uncIndexRun = await cli([
        fixture,
        '--out',
        report,
        '--index',
        uncIndex,
      ]);
      expect(uncIndexRun.code).toBe(2);
      expect(uncIndexRun.stdout).toBe('');
      expect(firstLine(uncIndexRun.stderr)).toContain('--index');
      expect(uncIndexRun.stderr).not.toMatch(/Unknown option/i);
      expect(await exists(report)).toBe(false);
    },
  );

  it('keeps --static, --locale and --history surface rules with --index', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const index = path.join(dir, 'index.md');
    const history = path.join(dir, 'history.json');

    const staticRun = await cli([missing, '--static', '--index', index]);
    expect(staticRun.code).toBe(2);
    expect(staticRun.stdout).toBe('');
    expect(firstLine(staticRun.stderr)).toBe(
      'tolkira: --static requires --out or --pdf',
    );
    expect(staticRun.stderr).not.toMatch(/Unknown option|no such file/i);
    expect(await exists(index)).toBe(false);

    const localeRun = await cli([missing, '--locale', 'de', '--index', index]);
    expect(localeRun.code).toBe(2);
    expect(localeRun.stdout).toBe('');
    expect(firstLine(localeRun.stderr)).toBe(
      'tolkira: --locale requires --out, --pdf or --email',
    );
    expect(localeRun.stderr).not.toMatch(/Unknown option|no such file/i);
    expect(await exists(index)).toBe(false);

    const historyRun = await cli([
      missing,
      '--history',
      history,
      '--index',
      index,
    ]);
    expect(historyRun.code).toBe(2);
    expect(historyRun.stdout).toBe('');
    expect(firstLine(historyRun.stderr)).toBe(
      'tolkira: --history requires --out',
    );
    expect(historyRun.stderr).not.toMatch(/Unknown option|no such file/i);
    expect(await exists(index)).toBe(false);
    expect(await exists(history)).toBe(false);
  });

  it('accepts --index as a baseline surface and reports a missing baseline with exit 1', async () => {
    const dir = await tempDir();
    const missingBaseline = path.join(dir, 'missing-baseline.json');
    const index = path.join(dir, 'index.md');

    const run = await cli([
      fixture,
      '--baseline',
      missingBaseline,
      '--index',
      index,
    ]);

    expect(run.code).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('missing-baseline.json');
    expect(run.stderr).not.toMatch(/Unknown option/i);
    expect(await exists(index)).toBe(false);
  });

  it('rejects --capabilities with --index and preserves help/version precedence', async () => {
    const dir = await tempDir();
    const index = path.join(dir, 'index.md');

    const capabilities = await cli(['--capabilities', '--index', index]);
    expect(capabilities.code).toBe(2);
    expect(capabilities.stdout).toBe('');
    expect(firstLine(capabilities.stderr)).toContain(
      '--capabilities takes no input and no other option',
    );
    expect(capabilities.stderr).not.toMatch(/Unknown option/i);
    expect(await exists(index)).toBe(false);

    const help = await cli(['--help', '--index', index]);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('Usage: tolkira');
    expect(await exists(index)).toBe(false);

    const version = await cli(['--version', '--index', index]);
    expect(version.code, version.stderr).toBe(0);
    expect(version.stderr).toBe('');
    expect(version.stdout.trim().length).toBeGreaterThan(0);
    expect(await exists(index)).toBe(false);
  });
});
