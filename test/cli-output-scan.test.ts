// Contract for 2026-11-30-output-scan-exclusion (B-065).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import { generateReport, type ReportSummary } from '../src/index.js';
import { resolveInputFiles } from '../src/input/load.js';

const screenshot = fileURLToPath(
  new URL('./fixtures/messages/screenshot.ndjson', import.meta.url),
);
const second = fileURLToPath(
  new URL('./fixtures/messages/second.ndjson', import.meta.url),
);
const legacy = fileURLToPath(
  new URL('./fixtures/legacy/happy.json', import.meta.url),
);
const junit = fileURLToPath(
  new URL('./fixtures/junit/basic.xml', import.meta.url),
);
const playwright = fileURLToPath(
  new URL('./fixtures/playwright/real-run.json', import.meta.url),
);

const DIRECTORY_LINK_TYPE = process.platform === 'win32' ? 'junction' : 'dir';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-output-scan-'));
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
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

// Symlinks are the only hostile shape Windows may refuse without Developer
// Mode or an elevated token. Probe the capability once and skip only that
// case, never the exclusion behaviour it guards.
function directoryLinksSupported(): boolean {
  const root = mkdtempSync(path.join(tmpdir(), 'tolkira-output-scan-probe-'));
  try {
    const target = path.join(root, 'target');
    mkdirSync(target);
    symlinkSync(target, path.join(root, 'link'), DIRECTORY_LINK_TYPE);
    return true;
  } catch {
    return false;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const DIRECTORY_LINKS = directoryLinksSupported();

interface ScannedInputs {
  root: string;
  results: string;
  run: string;
  second: string;
}

async function scannedInputs(): Promise<ScannedInputs> {
  const root = await tempDir();
  const results = path.join(root, 'results');
  await mkdir(results);
  const run = path.join(results, 'run.ndjson');
  const secondFile = path.join(results, 'second.ndjson');
  await copyFile(screenshot, run);
  await copyFile(second, secondFile);
  return { root, results, run, second: secondFile };
}

interface PreviousReportRun {
  output: string;
  report: string;
  stdout: string;
}

async function runWithPreviousReport(): Promise<PreviousReportRun> {
  const { results } = await scannedInputs();
  const output = path.join(results, 'report.ndjson');
  const first = await cli([results, '--out', output, '--json']);
  expect(first.code, first.stderr).toBe(0);
  expect(first.stderr).toBe('');
  return {
    output,
    report: await readFile(output, 'utf8'),
    stdout: first.stdout,
  };
}

function parseSummary(stdout: string): ReportSummary {
  return JSON.parse(stdout) as ReportSummary;
}

describe('previous outputs beside real inputs', () => {
  it('excludes a previous report from the next directory run', async () => {
    const { results, run, second: secondFile } = await scannedInputs();
    const output = path.join(results, 'report.ndjson');

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', output, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);

    // The resolver orders files by UTF-16 code units; Array#sort does the same.
    const generated = await generateReport([run, secondFile].sort(), {
      metadata: {},
    });
    expect(firstReport).toBe(generated.html);
    expect(first.stdout).toBe(
      `${JSON.stringify(generated.summary, null, 2)}\n`,
    );
  });

  it('excludes a previous CI Markdown file from the next directory run', async () => {
    const { root, results } = await scannedInputs();
    const output = path.join(root, 'outside.html');
    const ciOut = path.join(results, 'summary.jsonl');

    const first = await cli([
      results,
      '--out',
      output,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--json',
    ]);
    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    const firstCi = await readFile(ciOut, 'utf8');
    const firstReport = await readFile(output, 'utf8');
    expect(firstCi.startsWith('## ')).toBe(true);

    const again = await cli([
      results,
      '--out',
      output,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--json',
    ]);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(ciOut, 'utf8')).resolves.toBe(firstCi);
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });

  it('excludes a previous .json report from the planner guard', async () => {
    const { results } = await scannedInputs();
    const output = path.join(results, 'report.json');

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    const firstReport = await readFile(output, 'utf8');
    expect(firstReport.startsWith('<!doctype html>')).toBe(true);

    const again = await cli([results, '--out', output, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });
});

describe('output spelling matrix', () => {
  it('excludes the previous report through a relative spelling', async (context) => {
    const { results } = await scannedInputs();
    const output = path.join(results, 'report.ndjson');
    const relative = path.relative(process.cwd(), output);
    if (path.isAbsolute(relative)) {
      context.skip('the temporary output is on another drive');
      return;
    }

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', relative, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });

  it('excludes the previous report through a literal .. spelling', async () => {
    const { results } = await scannedInputs();
    await mkdir(path.join(results, 'nested'));
    const output = path.join(results, 'report.ndjson');
    const duplicate = `${results}${path.sep}nested${path.sep}..${path.sep}report.ndjson`;

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', duplicate, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });

  it('excludes the previous report through a literal . spelling', async () => {
    const { results } = await scannedInputs();
    const output = path.join(results, 'report.ndjson');
    const duplicate = `${results}${path.sep}.${path.sep}report.ndjson`;

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', duplicate, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });

  it.skipIf(process.platform !== 'win32' && process.platform !== 'darwin')(
    'excludes the previous report through a case variant',
    async () => {
      const { output, report, stdout } = await runWithPreviousReport();
      const variant = path.join(
        path.dirname(output),
        path.basename(output).toUpperCase(),
      );

      const again = await cli([
        path.dirname(output),
        '--out',
        variant,
        '--json',
      ]);
      expect(again.code, again.stderr).toBe(0);
      expect(again.stderr).toBe('');
      await expect(readFile(output, 'utf8')).resolves.toBe(report);
      expect(again.stdout).toBe(stdout);
    },
  );

  it('excludes the previous report through a linked parent', async (context) => {
    if (!DIRECTORY_LINKS) {
      context.skip('directory links are not supported here');
      return;
    }
    const { root, results } = await scannedInputs();
    const alias = path.join(root, 'alias');
    await symlink(results, alias, DIRECTORY_LINK_TYPE);
    const output = path.join(results, 'report.ndjson');
    const linked = path.join(alias, 'report.ndjson');

    const first = await cli([results, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', linked, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);
  });
});

describe('real-input guard', () => {
  it.each([
    ['legacy JSON', legacy, 'report.json'],
    ['JUnit XML', junit, 'report.xml'],
    ['Playwright JSON', playwright, 'report.json'],
  ] as const)(
    'rejects --out naming the real %s input at the scanned output path',
    async (_label, fixture, name) => {
      const root = await tempDir();
      const results = path.join(root, 'results');
      await mkdir(results);
      const output = path.join(results, name);
      await copyFile(fixture, output);
      const before = await readFile(output);

      const run = await cli([results, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(output)).resolves.toEqual(before);
    },
  );

  it('rejects an empty pre-created output at a supported extension', async () => {
    const root = await tempDir();
    const results = path.join(root, 'results');
    await mkdir(results);
    const output = path.join(results, 'report.ndjson');
    await writeFile(output, '');

    const run = await cli([results, '--out', output]);

    expect(run.code, run.stderr).toBe(2);
    expect(run.stderr).toContain('--out must not overwrite an input file');
    await expect(readFile(output, 'utf8')).resolves.toBe('');
  });
});

describe('B-089 alias plus .. spelling', () => {
  it('excludes a previous output at the alias/.. spelling', async (context) => {
    if (!DIRECTORY_LINKS) {
      context.skip('directory links are not supported here');
      return;
    }
    const root = await tempDir();
    const real = path.join(root, 'real');
    await mkdir(path.join(real, 'sub'), { recursive: true });
    await copyFile(screenshot, path.join(real, 'run.ndjson'));
    const alias = path.join(root, 'alias');
    await symlink(path.join(real, 'sub'), alias, DIRECTORY_LINK_TYPE);
    const output = `${alias}${path.sep}..${path.sep}report.ndjson`;

    const first = await cli([real, '--out', output]);
    expect(first.code, first.stderr).toBe(0);

    const again = await cli([real, '--out', output]);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');

    const written =
      process.platform === 'win32'
        ? path.join(root, 'report.ndjson')
        : path.join(real, 'report.ndjson');
    const untouched =
      process.platform === 'win32'
        ? path.join(real, 'report.ndjson')
        : path.join(root, 'report.ndjson');
    expect(await exists(written)).toBe(true);
    expect(await exists(untouched)).toBe(false);
    await expect(readFile(written, 'utf8')).resolves.toContain(
      '<!doctype html>',
    );
  });

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'keeps a real input at the POSIX alias/.. output path',
    async () => {
      const root = await tempDir();
      const real = path.join(root, 'real');
      await mkdir(path.join(real, 'sub'), { recursive: true });
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      await copyFile(screenshot, path.join(real, 'run.ndjson'));
      const alias = path.join(root, 'alias');
      await symlink(path.join(real, 'sub'), alias, DIRECTORY_LINK_TYPE);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;

      const run = await cli([real, '--out', output, '--json']);

      expect(run.code, run.stderr).toBe(0);
      const features = [
        ...new Set(
          parseSummary(run.stdout).scenarios.map(
            (scenario) => scenario.feature,
          ),
        ),
      ].sort();
      expect(features).toEqual(['Screenshot attachment', 'Second feature']);
      const replaced = await readFile(input, 'utf8');
      expect(replaced.startsWith('<!doctype html>')).toBe(true);
    },
  );

  it.skipIf(process.platform !== 'win32' || !DIRECTORY_LINKS)(
    'treats alias/.. as the lexical parent on Windows',
    async () => {
      const root = await tempDir();
      const real = path.join(root, 'real');
      await mkdir(path.join(real, 'sub'), { recursive: true });
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      await copyFile(screenshot, path.join(real, 'run.ndjson'));
      const alias = path.join(root, 'alias');
      await symlink(path.join(real, 'sub'), alias, DIRECTORY_LINK_TYPE);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;
      const before = await readFile(input, 'utf8');

      const run = await cli([real, '--out', output, '--json']);

      expect(run.code, run.stderr).toBe(0);
      const features = [
        ...new Set(
          parseSummary(run.stdout).scenarios.map(
            (scenario) => scenario.feature,
          ),
        ),
      ].sort();
      expect(features).toEqual(['Screenshot attachment', 'Second feature']);
      await expect(readFile(input, 'utf8')).resolves.toBe(before);
      const written = path.join(root, 'report.ndjson');
      await expect(readFile(written, 'utf8')).resolves.toContain(
        '<!doctype html>',
      );
    },
  );
});

describe('default scan and writer prefixes', () => {
  it('keeps the default resolver scan unchanged', async () => {
    const { results } = await scannedInputs();
    await copyFile(second, path.join(results, 'report.ndjson'));

    const resolved = await resolveInputFiles(results);

    expect(resolved.files.map((input) => path.basename(input.file))).toEqual([
      'report.ndjson',
      'run.ndjson',
      'second.ndjson',
    ]);
    expect(resolved.files.every((input) => !input.explicit)).toBe(true);
  });

  it('pins the written-output prefixes to the report and CI writers', async () => {
    const root = await tempDir();
    const report = path.join(root, 'report.html');
    const ciOut = path.join(root, 'summary.md');
    const run = await cli([
      screenshot,
      '--out',
      report,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
    ]);
    expect(run.code, run.stderr).toBe(0);

    // Dynamic on purpose: the helper is the green target of this change, and a
    // missing export must fail this row alone, not the whole file.
    const module = (await import('../src/input/files.js')) as unknown as {
      hasWrittenOutputPrefix?: (file: string) => Promise<boolean>;
    };
    const hasWrittenOutputPrefix = module.hasWrittenOutputPrefix;
    expect(typeof hasWrittenOutputPrefix).toBe('function');
    if (typeof hasWrittenOutputPrefix !== 'function') {
      throw new TypeError(
        'src/input/files.ts must export hasWrittenOutputPrefix',
      );
    }

    await expect(hasWrittenOutputPrefix(report)).resolves.toBe(true);
    await expect(hasWrittenOutputPrefix(ciOut)).resolves.toBe(true);
    for (const fixture of [legacy, screenshot, junit, playwright]) {
      await expect(hasWrittenOutputPrefix(fixture)).resolves.toBe(false);
    }

    const table = [
      ['<!doctype html>', true],
      ['<!doctype html>x', true],
      ['## ', true],
      ['## x', true],
      ['', false],
      ['<!DOCTYPE html>', false],
      ['\uFEFF<!doctype html>', false],
      ['<!doctype htm', false],
    ] as const;
    for (const [index, [content, expected]] of table.entries()) {
      const file = path.join(root, `prefix-${index}.txt`);
      await writeFile(file, content);
      await expect(hasWrittenOutputPrefix(file)).resolves.toBe(expected);
    }
    await expect(
      hasWrittenOutputPrefix(path.join(root, 'missing.txt')),
    ).resolves.toBe(false);
  });
});

describe('case-folded output sibling', () => {
  it('rejects a real input scanned after an approved case variant', async () => {
    const root = await tempDir();
    const previousOutput = path.join(root, 'REPORT.NDJSON');
    const realInput = path.join(root, 'report.ndjson');
    await writeFile(previousOutput, '<!doctype html>previous report');
    await writeFile(realInput, '{"gherkinDocument":{"uri":"a.feature"}}\n');

    vi.resetModules();
    vi.doMock('../src/input/files.js', () => ({
      collectReportFiles: async () => [previousOutput, realInput],
    }));
    vi.doMock('../src/path-identity.js', () => ({
      samePath: () => true,
    }));
    try {
      const { outputOverwritesInput } = await import('../src/output.js');
      await expect(
        outputOverwritesInput([root], realInput, undefined, {
          isWrittenOutput: async (file) => file === previousOutput,
        }),
      ).resolves.toBe(true);
    } finally {
      vi.doUnmock('../src/input/files.js');
      vi.doUnmock('../src/path-identity.js');
      vi.resetModules();
    }
  });
});
