// Contract for 2026-11-30-output-scan-exclusion (B-065) and the
// 2026-11-30-output-dotdot-identity follow-up (B-089).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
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
import { resolveInputFiles, type ResolvedInputs } from '../src/input/load.js';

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

// A 1x1 transparent PNG: the smallest logo that passes the data-URI check.
const LOGO =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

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

interface AliasLayout {
  root: string;
  real: string;
  alias: string;
  run: string;
}

async function aliasLayout(): Promise<AliasLayout> {
  const root = await tempDir();
  const real = path.join(root, 'real');
  await mkdir(path.join(real, 'sub'), { recursive: true });
  const run = path.join(real, 'run.ndjson');
  await copyFile(screenshot, run);
  const alias = path.join(root, 'alias');
  await symlink(path.join(real, 'sub'), alias, DIRECTORY_LINK_TYPE);
  return { root, real, alias, run };
}

interface CombinedLayout {
  root: string;
  scan: string;
  input: string;
  spelling: string;
}

// `missing` is created by the write, then the kernel applies `..`, the link and
// the second `..`, so the output lands on the input beside the link target.
async function combinedLayout(): Promise<CombinedLayout> {
  const root = await tempDir();
  const outside = path.join(root, 'outside');
  await mkdir(path.join(outside, 'sub'), { recursive: true });
  const input = path.join(outside, 'run.ndjson');
  await copyFile(second, input);
  await symlink(
    path.join(outside, 'sub'),
    path.join(root, 'link'),
    DIRECTORY_LINK_TYPE,
  );
  return {
    root,
    scan: outside,
    input,
    spelling: `${root}${path.sep}missing${path.sep}..${path.sep}link${path.sep}..${path.sep}run.ndjson`,
  };
}

interface MissingLinkLayout {
  root: string;
  input: string;
  spelling: string;
}

// The write creates `missing/` first, then the kernel applies `..` and the
// existing `link`, so the output lands on the explicit input.
async function missingLinkLayout(): Promise<MissingLinkLayout> {
  const root = await tempDir();
  const outside = path.join(root, 'outside');
  await mkdir(outside);
  const input = path.join(outside, 'run.ndjson');
  await copyFile(second, input);
  await symlink(outside, path.join(root, 'link'), DIRECTORY_LINK_TYPE);
  return {
    root,
    input,
    spelling: `${root}${path.sep}missing${path.sep}..${path.sep}link${path.sep}run.ndjson`,
  };
}

interface FlagRow {
  name: string;
  explicit?: boolean;
  argv: (layout: AliasLayout) => string[];
  message: string;
}

const FLAG_ROWS: readonly FlagRow[] = [
  {
    name: '--ci-out over the scanned input',
    argv: ({ root, alias }) => [
      '--out',
      path.join(root, 'outside.html'),
      '--ci',
      'markdown',
      '--ci-out',
      `${alias}${path.sep}..${path.sep}run.ndjson`,
    ],
    message: '--ci-out must not overwrite an input file or the logo',
  },
  {
    name: '--pdf with a new target inside the scanned directory',
    argv: ({ alias }) => [
      '--pdf',
      `${alias}${path.sep}..${path.sep}summary.pdf`,
    ],
    message: '--pdf must not overwrite an input file or directory',
  },
  {
    name: '--email with a new target inside the scanned directory',
    argv: ({ root, alias }) => [
      '--out',
      path.join(root, 'outside.html'),
      '--email',
      `${alias}${path.sep}..${path.sep}mail.html`,
    ],
    message: '--email must not overwrite an input file or directory',
  },
  {
    name: '--history with a new target inside the scanned directory',
    argv: ({ root, alias }) => [
      '--out',
      path.join(root, 'outside.html'),
      '--history',
      `${alias}${path.sep}..${path.sep}history.json`,
    ],
    message:
      '--history must not overwrite an input file, the logo, ' +
      '--out, --pdf, --ci-out, --email or --baseline',
  },
  {
    name: '--manifest with a new target inside the scanned directory',
    argv: ({ root, alias }) => [
      '--out',
      path.join(root, 'outside.html'),
      '--manifest',
      `${alias}${path.sep}..${path.sep}manifest.json`,
    ],
    message:
      '--manifest must not overwrite an input file, the logo, ' +
      '--out, --pdf, --email, --history, --ci-out or --baseline',
  },
  {
    name: '--ci-out over the explicit input',
    explicit: true,
    argv: ({ root, alias }) => [
      '--out',
      path.join(root, 'outside.html'),
      '--ci',
      'markdown',
      '--ci-out',
      `${alias}${path.sep}..${path.sep}run.ndjson`,
    ],
    message: '--ci-out must not overwrite an input file or the logo',
  },
  {
    name: '--pdf over the explicit input',
    explicit: true,
    argv: ({ alias }) => [
      '--pdf',
      `${alias}${path.sep}..${path.sep}run.ndjson`,
    ],
    message: '--pdf must not overwrite an input file or directory',
  },
];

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

  it('keeps plain dot-dot output bytes identical across two runs', async () => {
    const { results, run, second: secondFile } = await scannedInputs();
    await mkdir(path.join(results, 'nested'));
    const output = path.join(results, 'report.ndjson');
    const spelling = `${results}${path.sep}nested${path.sep}..${path.sep}report.ndjson`;

    const first = await cli([results, '--out', spelling, '--json']);
    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    const firstReport = await readFile(output, 'utf8');

    const again = await cli([results, '--out', spelling, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(output, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);

    const generated = await generateReport([run, secondFile].sort(), {
      metadata: {},
    });
    expect(firstReport).toBe(generated.html);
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
    const written =
      process.platform === 'win32'
        ? path.join(root, 'report.ndjson')
        : path.join(real, 'report.ndjson');
    const untouched =
      process.platform === 'win32'
        ? path.join(real, 'report.ndjson')
        : path.join(root, 'report.ndjson');

    const first = await cli([real, '--out', output, '--json']);
    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    const firstReport = await readFile(written, 'utf8');

    const again = await cli([real, '--out', output, '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(again.stderr).toBe('');
    await expect(readFile(written, 'utf8')).resolves.toBe(firstReport);
    expect(again.stdout).toBe(first.stdout);

    expect(await exists(written)).toBe(true);
    expect(await exists(untouched)).toBe(false);
    await expect(readFile(written, 'utf8')).resolves.toContain(
      '<!doctype html>',
    );
  });

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects a real scanned input at the POSIX alias/.. output path',
    async () => {
      const { root, real, alias } = await aliasLayout();
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      const before = await readFile(input);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;

      const run = await cli([real, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
      expect(await exists(path.join(root, 'report.ndjson'))).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects a stale lexical previous output at the POSIX alias/.. spelling',
    async () => {
      const { root, real, alias } = await aliasLayout();
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      const stale = path.join(root, 'report.ndjson');
      await writeFile(stale, '<!doctype html>previous report', 'utf8');
      const beforeInput = await readFile(input);
      const beforeStale = await readFile(stale);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;

      const run = await cli([real, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(beforeInput);
      await expect(readFile(stale)).resolves.toEqual(beforeStale);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects an explicit real input at the POSIX alias/.. output path',
    async () => {
      const { real, alias } = await aliasLayout();
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      const before = await readFile(input);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;

      const run = await cli([input, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it('rejects --out through a missing segment before a dot-dot onto a scanned input', async () => {
    const { results, run } = await scannedInputs();
    const before = await readFile(run);
    const missing = path.join(results, 'missing');
    const output = `${missing}${path.sep}..${path.sep}run.ndjson`;

    const result = await cli([results, '--out', output]);

    expect(result.code, result.stderr).toBe(2);
    expect(result.stderr).toContain('--out must not overwrite an input file');
    await expect(readFile(run)).resolves.toEqual(before);
    expect(await exists(missing)).toBe(false);
  });

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --out through a combined missing and alias dot-dot spelling',
    async () => {
      const { root, real, run: input } = await aliasLayout();
      const before = await readFile(input);
      const output = `${root}${path.sep}missing${path.sep}..${path.sep}alias${path.sep}..${path.sep}run.ndjson`;

      const run = await cli([real, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
      expect(await exists(path.join(root, 'missing'))).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --out through alias dot-dot then a missing segment',
    async () => {
      const { real, alias, run: input } = await aliasLayout();
      const before = await readFile(input);
      const output = `${alias}${path.sep}..${path.sep}missing${path.sep}..${path.sep}run.ndjson`;

      const run = await cli([real, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
      expect(await exists(path.join(real, 'missing'))).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --out through a missing segment and a link before dot-dot',
    async () => {
      const { root, scan, input, spelling } = await combinedLayout();
      const before = await readFile(input);

      const run = await cli([scan, '--out', spelling]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
      expect(await exists(path.join(root, 'missing'))).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects an explicit input through a missing segment and a link before dot-dot',
    async () => {
      const { input, spelling } = await combinedLayout();
      const before = await readFile(input);

      const run = await cli([input, '--out', spelling]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --ci-out through a missing segment and a link before dot-dot',
    async () => {
      const { root, scan, input, spelling } = await combinedLayout();
      const before = await readFile(input);

      const run = await cli([
        scan,
        '--out',
        path.join(root, 'report.html'),
        '--ci',
        'markdown',
        '--ci-out',
        spelling,
      ]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain(
        '--ci-out must not overwrite an input file or the logo',
      );
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --out through a missing segment before a link onto the explicit input',
    async () => {
      const { input, spelling } = await missingLinkLayout();
      const before = await readFile(input);

      const run = await cli([input, '--out', spelling]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --pdf through a missing segment before a link onto the explicit input',
    async () => {
      const { input, spelling } = await missingLinkLayout();
      const before = await readFile(input);

      const run = await cli([input, '--pdf', spelling]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain(
        '--pdf must not overwrite an input file or directory',
      );
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform !== 'win32' || !DIRECTORY_LINKS)(
    'treats alias/.. as the lexical parent on Windows',
    async () => {
      const { root, real, alias } = await aliasLayout();
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      const before = await readFile(input);
      const output = `${alias}${path.sep}..${path.sep}report.ndjson`;
      const written = path.join(root, 'report.ndjson');

      const first = await cli([real, '--out', output, '--json']);
      expect(first.code, first.stderr).toBe(0);
      expect(first.stderr).toBe('');
      const firstReport = await readFile(written, 'utf8');
      expect(await readFile(written, 'utf8')).toContain('<!doctype html>');

      const again = await cli([real, '--out', output, '--json']);
      expect(again.code, again.stderr).toBe(0);
      expect(again.stderr).toBe('');
      await expect(readFile(written, 'utf8')).resolves.toBe(firstReport);
      expect(again.stdout).toBe(first.stdout);

      const features = [
        ...new Set(
          parseSummary(first.stdout).scenarios.map(
            (scenario) => scenario.feature,
          ),
        ),
      ].sort();
      expect(features).toEqual(['Screenshot attachment', 'Second feature']);
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects a relative alias/.. output spelling on POSIX',
    async (context) => {
      const { real, alias } = await aliasLayout();
      const input = path.join(real, 'report.ndjson');
      await copyFile(second, input);
      const before = await readFile(input);
      const relativeAlias = path.relative(process.cwd(), alias);
      if (path.isAbsolute(relativeAlias)) {
        context.skip('the temporary alias is on another drive');
        return;
      }
      const output = `${relativeAlias}${path.sep}..${path.sep}report.ndjson`;

      const run = await cli([real, '--out', output]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects --out over the logo at the POSIX alias/.. spelling',
    async () => {
      const { real, alias } = await aliasLayout();
      const logo = path.join(real, 'logo.png');
      await writeFile(logo, Buffer.from(LOGO, 'base64'));
      const before = await readFile(logo);
      const output = path.join(real, 'logo.png');
      const logoSpelling = `${alias}${path.sep}..${path.sep}logo.png`;

      const run = await cli([real, '--out', output, '--logo', logoSpelling]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--out must not overwrite an input file');
      await expect(readFile(logo)).resolves.toEqual(before);
    },
  );

  it.skipIf(!DIRECTORY_LINKS)(
    'rejects --pdf at an alias leaf inside the scanned directory',
    async () => {
      const { real, alias, run: input } = await aliasLayout();
      const before = await readFile(input);
      const pdf = path.join(alias, 'leaf.pdf');

      const run = await cli([real, '--pdf', pdf]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain(
        '--pdf must not overwrite an input file or directory',
      );
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(!DIRECTORY_LINKS)(
    'allows an email target through a link that leaves the input directory',
    async () => {
      const { root, real, run: input } = await aliasLayout();
      const outside = path.join(root, 'outside');
      await mkdir(outside);
      const outlink = path.join(real, 'outlink');
      await symlink(outside, outlink, DIRECTORY_LINK_TYPE);
      const before = await readFile(input);

      const run = await cli([real, '--email', path.join(outlink, 'mail.html')]);

      expect(run.code, run.stderr).toBe(0);
      await expect(
        readFile(path.join(outside, 'mail.html'), 'utf8'),
      ).resolves.toContain('<!doctype html>');
      await expect(readFile(input)).resolves.toEqual(before);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects peer outputs at the POSIX alias/.. spelling',
    async () => {
      const { real, alias } = await aliasLayout();
      const report = path.join(real, 'report.html');
      const ciOut = `${alias}${path.sep}..${path.sep}report.html`;

      const run = await cli([
        real,
        '--out',
        report,
        '--ci',
        'markdown',
        '--ci-out',
        ciOut,
      ]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain('--ci-out must not overwrite --out');
      expect(await exists(report)).toBe(false);
      expect(await exists(ciOut)).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'keeps previous CI bytes and summary at the POSIX alias/.. spelling',
    async () => {
      const { root, real, alias, run: input } = await aliasLayout();
      const output = path.join(root, 'outside.html');
      const ciOut = `${alias}${path.sep}..${path.sep}summary.jsonl`;
      const argv = [
        real,
        '--out',
        output,
        '--ci',
        'markdown',
        '--ci-out',
        ciOut,
        '--json',
      ];
      const before = await readFile(input);

      const first = await cli(argv);
      expect(first.code, first.stderr).toBe(0);
      expect(first.stderr).toBe('');
      const firstCi = await readFile(path.join(real, 'summary.jsonl'), 'utf8');
      expect(firstCi.startsWith('## ')).toBe(true);

      const again = await cli(argv);
      expect(again.code, again.stderr).toBe(0);
      expect(again.stderr).toBe('');
      await expect(
        readFile(path.join(real, 'summary.jsonl'), 'utf8'),
      ).resolves.toBe(firstCi);
      await expect(readFile(input)).resolves.toEqual(before);
      expect(again.stdout).toBe(first.stdout);

      const firstSummary = parseSummary(first.stdout);
      const secondSummary = parseSummary(again.stdout);
      expect(secondSummary.counts).toEqual(firstSummary.counts);
      const features = [
        ...new Set(secondSummary.scenarios.map((scenario) => scenario.feature)),
      ].sort();
      expect(features).toEqual(['Screenshot attachment']);
    },
  );
});

describe.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
  'POSIX writable flags at alias/..',
  () => {
    it.each(FLAG_ROWS)(
      'rejects $name at the alias/.. spelling',
      async (row) => {
        const layout = await aliasLayout();
        const before = await readFile(layout.run);
        const inputs = row.explicit === true ? [layout.run] : [layout.real];

        const run = await cli([...inputs, ...row.argv(layout)]);

        expect(run.code, run.stderr).toBe(2);
        expect(run.stderr).toContain(row.message);
        await expect(readFile(layout.run)).resolves.toEqual(before);
      },
    );
  },
);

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
    vi.doMock('../src/path-identity.js', async () => ({
      ...(await vi.importActual<typeof import('../src/path-identity.js')>(
        '../src/path-identity.js',
      )),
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

describe('executor written-output filter', () => {
  it('drops a previous output but keeps a real input at an excluded path', async () => {
    const root = await tempDir();
    const previousSpelling = path.join(root, 'previous.html');
    const inputSpelling = path.join(root, 'run.ndjson');
    await writeFile(previousSpelling, '<!doctype html>previous report', 'utf8');
    await copyFile(screenshot, inputSpelling);
    // resolveInputFiles stores realPathOf(file); this fixture matches that form.
    const previous = await realpath(previousSpelling);
    const input = await realpath(inputSpelling);
    const before = await readFile(input);

    // Dynamic on purpose: the export is the green target of this change, and a
    // missing export must fail this row alone, not the whole file.
    const module = (await import('../src/cli/execute.js')) as unknown as {
      withoutWrittenOutputs?: (
        resolved: ResolvedInputs,
        outputs: readonly string[],
      ) => Promise<ResolvedInputs>;
    };
    const withoutWrittenOutputs = module.withoutWrittenOutputs;
    expect(typeof withoutWrittenOutputs).toBe('function');
    if (typeof withoutWrittenOutputs !== 'function') {
      throw new TypeError(
        'src/cli/execute.ts must export withoutWrittenOutputs',
      );
    }

    const resolved: ResolvedInputs = {
      files: [
        { file: previous, explicit: false },
        { file: input, explicit: false },
      ],
    };
    const filtered = await withoutWrittenOutputs(resolved, [previous, input]);
    expect(filtered.files.map((entry) => entry.file)).toEqual([input]);
    await expect(readFile(input)).resolves.toEqual(before);

    const onlyInputs: ResolvedInputs = {
      files: [{ file: input, explicit: false }],
    };
    await expect(withoutWrittenOutputs(onlyInputs, [previous])).resolves.toBe(
      onlyInputs,
    );
  });
});
