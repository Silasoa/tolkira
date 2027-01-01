import { createHash } from 'node:crypto';
import {
  copyFile,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The CLI tests never launch a browser: the PDF module is replaced here.
const pdf = vi.hoisted(() => ({
  renderPdf:
    vi.fn<
      (html: string, options?: Record<string, unknown>) => Promise<Uint8Array>
    >(),
}));
vi.mock('../../src/pdf.js', () => ({
  renderPdf: pdf.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));

import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { oneLine } from '../../src/text.js';
import { version } from '../../src/version.js';

type SandboxPlan = CliPlan & { pdfSandbox?: boolean };

const fixture = fileURLToPath(
  new URL('../fixtures/messages/screenshot.ndjson', import.meta.url),
);
const historyFixture = fileURLToPath(
  new URL('../fixtures/history/two-runs.json', import.meta.url),
);

const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  'fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28';
const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';

// Deliberately not valid UTF-8: the PDF must be written byte for byte.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

const INSTALL_GUIDANCE =
  'PDF output needs the optional Playwright Chromium engine.\n' +
  'In your project: npm i -D playwright-core@^1.66.0\n' +
  'Then: npx playwright-core install chromium-headless-shell\n' +
  'A project-local Tolkira install is recommended. Or omit --pdf.';

const SANDBOX_GUIDANCE =
  'Chromium could not start with the OS sandbox enabled. The sandbox needs a non-root user and Linux sandbox support (for example unprivileged user namespaces; a container must allow them). Run as a non-root user on a supported host, or omit --pdf-sandbox / chromiumSandbox to use the unsandboxed default.';

const dirs: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T12:00:00.000Z'));
  pdf.renderPdf.mockReset().mockResolvedValue(Buffer.from(PDF_BYTES));
});

async function tempDir(prefix = 'tolkira-sandbox-cli-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const io: CliIO = {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  };
  const code = await runCli(argv, io);
  return { code, stdout, stderr };
}

async function runPlan(argv: string[]): Promise<SandboxPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan as SandboxPlan;
}

async function planFailure(argv: string[]): Promise<string> {
  const result = await planCli(argv);
  if (result.ok || result.kind !== 'message') {
    throw new Error(
      `expected a message failure, got ${JSON.stringify(result)}`,
    );
  }
  return result.message;
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function firstLine(stderr: string): string {
  return stderr.split(/\r?\n/)[0] ?? '';
}

async function missing(file: string): Promise<boolean> {
  return stat(file).then(
    () => false,
    () => true,
  );
}

describe('CLI --pdf-sandbox', () => {
  it('keeps pdfSandbox off the plan by default and sets it true only with --pdf-sandbox --pdf', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const report = path.join(dir, 'report.html');

    const defaultPdf = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(defaultPdf, 'pdfSandbox')).toBe(false);
    expect(defaultPdf.pdfSandbox).toBeUndefined();

    const defaultReport = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(defaultReport, 'pdfSandbox')).toBe(false);

    const sandboxed = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-sandbox',
    ]);
    expect(Object.hasOwn(sandboxed, 'pdfSandbox')).toBe(true);
    expect(sandboxed.pdfSandbox).toBe(true);
    expect((await readdir(dir)).sort()).toEqual([]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('declares optional pdfSandbox on CliOptions and CliPlan and preserves landed sibling PDF fields', async () => {
    const optionsSource = await readFile(
      new URL('../../src/cli/options.ts', import.meta.url),
      'utf8',
    );
    const planSource = await readFile(
      new URL('../../src/cli/plan.ts', import.meta.url),
      'utf8',
    );
    const argsSource = await readFile(
      new URL('../../src/cli/args.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface CliOptions \{([\s\S]*?)\n\}/.exec(optionsSource)?.[1] ??
      '';
    const planBlock =
      /export interface CliPlan \{([\s\S]*?)\n\}/.exec(planSource)?.[1] ?? '';

    for (const [name, block] of [
      ['CliOptions', optionsBlock],
      ['CliPlan', planBlock],
    ] as const) {
      expect(block, name).toMatch(/pdfSandbox\?:\s*boolean/);
      for (const field of [
        'pdfFormat',
        'pdfPaper',
        'pdfFooter',
        'pdfHeader',
        'pdfPageNumbers',
      ]) {
        expect(block, `${name} ${field}`).toMatch(new RegExp(`${field}\\?:`));
      }
    }
    expect(argsSource).toMatch(/'pdf-sandbox':\s*\{\s*type:\s*'boolean'\s*\}/);
  });

  it('rejects =value and empty value forms with exit 2 naming --pdf-sandbox, not unknown, and writes nothing', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    const forms = [
      '--pdf-sandbox=false',
      '--pdf-sandbox=true',
      '--pdf-sandbox=1',
      '--pdf-sandbox=',
      '--pdf-sandbox=   ',
      '--pdf-sandbox=yes',
    ];

    for (const form of forms) {
      const argv = [fixture, '--out', report, '--pdf', output, form];
      const message = await planFailure(argv);
      expect(message, form).toContain('--pdf-sandbox');
      expect(message, form).not.toMatch(/Unknown option/i);

      const run = await cli(argv);
      expect(run.code, form).toBe(2);
      expect(run.stdout, form).toBe('');
      expect(run.stderr, form).toContain('--pdf-sandbox');
      expect(run.stderr, form).not.toMatch(/Unknown option/i);
      expect(run.stderr, form).toContain('Usage: tolkira');
      expect(await missing(report), form).toBe(true);
      expect(await missing(output), form).toBe(true);
      expect(pdf.renderPdf, form).not.toHaveBeenCalled();
    }

    for (const argv of [
      ['--help', '--pdf-sandbox=false'],
      ['--version', '--pdf-sandbox=1'],
      ['--help', '--pdf-sandbox='],
    ]) {
      const message = await planFailure(argv);
      expect(message, argv.join(' ')).toContain('--pdf-sandbox');
      expect(message, argv.join(' ')).not.toMatch(/Unknown option/i);
      const run = await cli(argv);
      expect(run.code, argv.join(' ')).toBe(2);
      expect(run.stdout, argv.join(' ')).toBe('');
      expect(run.stderr, argv.join(' ')).toContain('--pdf-sandbox');
      expect(run.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
      expect(run.stderr, argv.join(' ')).toContain('Usage: tolkira');
    }
  });

  it('requires --pdf for --pdf-sandbox across output surfaces before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdfOutput = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    const historyFile = path.join(dir, 'history.json');
    const baseline = path.join(dir, 'baseline.json');
    const surfaces: Array<[string, string[]]> = [
      ['no other output', []],
      ['out', ['--out', report]],
      ['email', ['--email', email]],
      ['json', ['--json']],
      ['ci github', ['--ci', 'github']],
      ['ci markdown', ['--ci', 'markdown', '--ci-out', ciOut]],
      ['manifest', ['--manifest', manifest]],
      ['index', ['--index', index]],
      ['baseline', ['--baseline', baseline]],
      ['history with out', ['--history', historyFile, '--out', report]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--pdf-sandbox', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--pdf-sandbox[^\n]*requires[^\n]*--pdf/);
      expect(message, name).not.toMatch(/Unknown option/i);

      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-sandbox');
      expect(run.stderr, name).toContain('--pdf');
      expect(run.stderr, name).toContain('Usage: tolkira');
      expect(run.stderr, name).not.toMatch(/Unknown option/i);
    }

    for (const file of [
      report,
      pdfOutput,
      email,
      ciOut,
      manifest,
      index,
      historyFile,
      baseline,
    ]) {
      expect(await missing(file), file).toBe(true);
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const beforeRead = await cli([broken, '--out', existing, '--pdf-sandbox']);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-sandbox');
    expect(beforeRead.stderr).toContain('--pdf');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('keeps the empty --pdf path error when --pdf-sandbox is present', async () => {
    const dir = await tempDir();
    const argv = [fixture, '--pdf', '', '--pdf-sandbox'];
    const message = await planFailure(argv);
    expect(message).toBe('--pdf requires a file path');

    const run = await cli(argv);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(firstLine(run.stderr)).toBe('tolkira: --pdf requires a file path');
    expect(run.stderr).not.toMatch(/--pdf-sandbox requires --pdf/i);
    expect(await readdir(dir)).toEqual([]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('lists --pdf-sandbox in --help and bare usage after landed PDF flags and keeps help/version precedence', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const lines = help.stdout.split('\n');
    const landed: Array<[string, RegExp]> = [
      [
        '--pdf-format',
        /^\s*--pdf-format <a4\|letter>\s+PDF paper format, exact lowercase \(default a4\); needs --pdf$/,
      ],
      [
        '--pdf-paper',
        /^\s*--pdf-paper <width>x<height>\s+Custom PDF paper in millimetres \(30-5000 each, up to 2 decimals, e\.g\. 100x150\); needs --pdf, not --pdf-format$/,
      ],
      [
        '--pdf-timeout',
        /^\s*--pdf-timeout <ms>\s+PDF render deadline in milliseconds \(default 300000\); needs --pdf$/,
      ],
      [
        '--pdf-header',
        /^\s*--pdf-header\s+Print the report title in the PDF header \(default Tolkira report\); off by default, needs --pdf$/,
      ],
      [
        '--pdf-page-numbers',
        /^\s*--pdf-page-numbers\s+Print page numbers in the PDF footer \(language-neutral\); off by default, needs --pdf$/,
      ],
      [
        '--pdf-footer',
        /^\s*--pdf-footer <text>\s+Print custom literal footer text in the PDF; off by default, needs --pdf$/,
      ],
    ];
    const landedIndexes = landed.map(([flag, pattern]) => {
      const entries = lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => pattern.test(line));
      expect(entries, `${flag} help line`).toHaveLength(1);
      return entries[0]?.index ?? -1;
    });
    for (let index = 1; index < landedIndexes.length; index += 1) {
      expect(
        landedIndexes[index - 1],
        `${landed[index - 1]?.[0]} before ${landed[index]?.[0]}`,
      ).toBeLessThan(landedIndexes[index] ?? -1);
    }
    const maxSizeEntries = lines.filter((line) =>
      /^\s*--max-size <mb>\s+Warn when the report or PDF exceeds this size \(default 10\)$/.test(
        line,
      ),
    );
    expect(maxSizeEntries, '--max-size help line').toHaveLength(1);

    const sandboxEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-sandbox\b/.test(line));
    expect(sandboxEntries, '--pdf-sandbox help line').toHaveLength(1);
    const sandboxEntry = sandboxEntries[0];
    expect(sandboxEntry, '--pdf-sandbox help line').toBeDefined();
    const sandboxIndex = sandboxEntry?.index ?? -1;
    expect(sandboxIndex, 'after --pdf-footer').toBeGreaterThan(
      landedIndexes[5] ?? -1,
    );
    const emailIndex = lines.findIndex((line) =>
      /^\s*--email <file>(?=\s|$)/.test(line),
    );
    expect(emailIndex, '--email help line').toBeGreaterThan(sandboxIndex);

    const sandboxLine = sandboxEntry?.line ?? '';
    expect(sandboxLine).toMatch(/--pdf-sandbox\b/);
    expect(sandboxLine).toMatch(/OS sandbox/i);
    expect(sandboxLine).toMatch(/off by default|default off/i);
    expect(sandboxLine).toMatch(/--pdf(?!-)/);
    expect(sandboxLine).toMatch(/Launch Chromium/i);

    const bare = await cli([]);
    expect(bare.code).toBe(2);
    expect(bare.stdout).toBe('');
    expect(bare.stderr).toContain(sandboxLine);

    const helpWithFlag = await cli(['--help', '--pdf-sandbox']);
    expect(helpWithFlag.code, helpWithFlag.stderr).toBe(0);
    expect(helpWithFlag.stderr).toBe('');
    expect(helpWithFlag.stdout).toBe(help.stdout);
    const versionWithFlag = await cli(['--version', '--pdf-sandbox']);
    expect(versionWithFlag.code, versionWithFlag.stderr).toBe(0);
    expect(versionWithFlag.stderr).toBe('');
    expect(versionWithFlag.stdout).toBe(`${version}\n`);
  });

  it('keeps --capabilities byte-identical, free of pdf-sandbox/pdfSandbox, and rejects combined options with the capabilities-alone message', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(/pdf-sandbox|pdfSandbox/i);
    expect(clean.stdout).toContain('"reportWarnMb": 10');

    const message = await planFailure(['--capabilities', '--pdf-sandbox']);
    expect(message).toBe(CAPABILITIES_ALONE);
    const rejected = await cli(['--capabilities', '--pdf-sandbox']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    for (const argv of [
      ['--capabilities', '--pdf-paper', '100x150'],
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--max-size', '5'],
    ]) {
      const sibling = await cli(argv);
      expect(sibling.code, argv.join(' ')).toBe(2);
      expect(sibling.stdout, argv.join(' ')).toBe('');
      expect(sibling.stderr, argv.join(' ')).toContain(CAPABILITIES_ALONE);
      expect(sibling.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
    }
  });

  it('forwards no chromiumSandbox key when absent even with format, header, title, page numbers, timeout, locale and landed sibling options', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([fixture, '--pdf', output, ...args]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return { result, call: pdf.renderPdf.mock.calls.at(-1) };
    };

    const defaultRun = await run('default.pdf', []);
    expect(defaultRun.call?.[1]).toBeUndefined();

    const titleOnly = await run('title-only.pdf', ['--title', 'Ignored title']);
    expect(titleOnly.call?.[1]).toBeUndefined();

    const formatRun = await run('format.pdf', [
      '--pdf-format',
      'letter',
      '--pdf-timeout',
      '120000',
      '--pdf-header',
      '--pdf-page-numbers',
      '--title',
      'Nightly',
      '--locale',
      'de',
      '--static',
    ]);
    expect(formatRun.call?.[1]).toEqual({
      timeoutMs: 120_000,
      format: 'letter',
      header: true,
      title: 'Nightly',
      pageNumbers: true,
    });
    expect(Object.hasOwn(formatRun.call?.[1] ?? {}, 'chromiumSandbox')).toBe(
      false,
    );

    const paperFooterRun = await run('paper-footer.pdf', [
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-footer',
      'Nightly <Footer>',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Paper title',
      '--locale',
      'de',
      '--static',
    ]);
    expect(paperFooterRun.call?.[1]).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Paper title',
      pageNumbers: true,
      paper: { widthMm: 100.5, heightMm: 150.25 },
      footer: 'Nightly <Footer>',
    });
    expect(
      Object.hasOwn(paperFooterRun.call?.[1] ?? {}, 'chromiumSandbox'),
    ).toBe(false);
  });

  it('forwards chromiumSandbox true alone and preserves title-with-header behavior', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([
        fixture,
        '--pdf',
        output,
        '--pdf-sandbox',
        ...args,
      ]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1);
    };

    const lone = await run('lone.pdf', []);
    expect(lone?.[1]).toEqual({ chromiumSandbox: true });

    const titleWithoutHeader = await run('title-sandbox.pdf', [
      '--title',
      'Ignored title',
    ]);
    expect(titleWithoutHeader?.[1]).toEqual({ chromiumSandbox: true });

    const titleWithHeader = await run('title-header-sandbox.pdf', [
      '--pdf-header',
      '--title',
      'Nightly',
    ]);
    expect(titleWithHeader?.[1]).toEqual({
      header: true,
      title: 'Nightly',
      chromiumSandbox: true,
    });
  });

  it('forwards chromiumSandbox true combined with every existing and landed sibling option without dropping values', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([
        fixture,
        '--pdf',
        output,
        '--pdf-sandbox',
        ...args,
      ]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1);
    };

    const letter = await run('composed-letter.pdf', [
      '--pdf-format',
      'letter',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Nightly <Title>',
      '--pdf-footer',
      'Confidential <Footer>',
      '--locale',
      'de',
      '--static',
    ]);
    expect(letter?.[1]).toEqual({
      timeoutMs: 120_000,
      format: 'letter',
      header: true,
      title: 'Nightly <Title>',
      pageNumbers: true,
      footer: 'Confidential <Footer>',
      chromiumSandbox: true,
    });
    expect(letter?.[0]).toContain('<html lang="de"');
    expect(letter?.[0]).not.toMatch(/<script\b/i);

    const paper = await run('composed-paper.pdf', [
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Paper <Title>',
      '--pdf-footer',
      'Paper <Footer>',
      '--locale',
      'de',
      '--static',
    ]);
    expect(paper?.[1]).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Paper <Title>',
      pageNumbers: true,
      paper: { widthMm: 100.5, heightMm: 150.25 },
      footer: 'Paper <Footer>',
      chromiumSandbox: true,
    });
    expect(paper?.[0]).toContain('<html lang="de"');

    const emptyFooter = await run('empty-footer-sandbox.pdf', [
      '--pdf-footer=',
    ]);
    expect(emptyFooter?.[1]).toEqual({
      footer: '',
      chromiumSandbox: true,
    });
  });

  it('keeps report, email, JSON, CI, history, manifest, index and stdout bytes unchanged by --pdf-sandbox', async () => {
    const sandboxDir = await tempDir('tolkira-sandbox-compose-');
    const plainDir = await tempDir('tolkira-sandbox-plain-');
    const paths = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      email: path.join(dir, 'email.html'),
      history: path.join(dir, 'history.json'),
      ciOut: path.join(dir, 'ci.md'),
      index: path.join(dir, 'index.md'),
      manifest: path.join(dir, 'manifest.json'),
    });
    const sandboxFiles = paths(sandboxDir);
    const plainFiles = paths(plainDir);
    await copyFile(historyFixture, sandboxFiles.history);
    await copyFile(historyFixture, plainFiles.history);

    const argsFor = (
      files: ReturnType<typeof paths>,
      withSandbox: boolean,
    ): string[] => [
      fixture,
      '--out',
      files.report,
      '--pdf',
      files.pdf,
      '--email',
      files.email,
      '--history',
      files.history,
      '--ci',
      'markdown',
      '--ci-out',
      files.ciOut,
      '--manifest',
      files.manifest,
      '--index',
      files.index,
      '--json',
      '--static',
      '--locale',
      'de',
      '--title',
      'Sandbox composition',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-footer',
      'Nightly <Footer>',
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-timeout',
      '120000',
      ...(withSandbox ? ['--pdf-sandbox'] : []),
    ];

    const plain = await cli(argsFor(plainFiles, false));
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Sandbox composition',
        pageNumbers: true,
        paper: { widthMm: 100.5, heightMm: 150.25 },
        footer: 'Nightly <Footer>',
      },
    );

    pdf.renderPdf.mockClear();
    const sandboxed = await cli(argsFor(sandboxFiles, true));
    expect(sandboxed.code, sandboxed.stderr).toBe(0);
    expect(sandboxed.stderr).toBe('');
    expect(sandboxed.stdout).toBe(plain.stdout);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Sandbox composition',
        pageNumbers: true,
        paper: { widthMm: 100.5, heightMm: 150.25 },
        footer: 'Nightly <Footer>',
        chromiumSandbox: true,
      },
    );

    for (const key of [
      'report',
      'pdf',
      'email',
      'history',
      'ciOut',
      'index',
      'manifest',
    ] as const) {
      const plainBytes = await readFile(plainFiles[key]);
      const sandboxBytes = await readFile(sandboxFiles[key]);
      expect(sandboxBytes.equals(plainBytes), key).toBe(true);
    }

    const manifestText = await readFile(sandboxFiles.manifest, 'utf8');
    expect(manifestText).not.toMatch(/pdfSandbox|chromiumSandbox|"sandbox"/);
    expect(sandboxed.stdout).not.toMatch(/pdfSandbox|chromiumSandbox/);
    expect((await readdir(sandboxDir)).sort()).toEqual([
      'ci.md',
      'email.html',
      'history.json',
      'index.md',
      'manifest.json',
      'report.html',
      'run.pdf',
    ]);
  });

  it('keeps the landed PDF size warning post-write and unchanged by --pdf-sandbox', async () => {
    const dir = await tempDir();
    const outputPlain = path.join(dir, 'plain.pdf');
    const outputSandbox = path.join(dir, 'sandbox.pdf');
    const large = new Uint8Array(1_048_577);
    large.set(Buffer.from('%PDF-1.7\n'));
    pdf.renderPdf.mockResolvedValue(large);
    const warning =
      'tolkira: warning: PDF is 1.0 MB, above the 1 MB threshold; ' +
      'large screenshots or attachments inflate the PDF and can exceed CI ' +
      'artifact, mail or memory limits. Reduce scope or attachments, or use ' +
      'browser print for a filtered view.';

    const plain = await cli([fixture, '--pdf', outputPlain, '--max-size', '1']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe(`${warning}\n`);
    expect(pdf.renderPdf.mock.calls.at(-1)?.[1]).toBeUndefined();

    pdf.renderPdf.mockClear();
    const sandboxed = await cli([
      fixture,
      '--pdf',
      outputSandbox,
      '--pdf-sandbox',
      '--max-size',
      '1',
    ]);
    expect(sandboxed.code, sandboxed.stderr).toBe(0);
    expect(sandboxed.stdout).toBe(`PDF written to ${outputSandbox}\n`);
    expect(sandboxed.stderr).toBe(`${warning}\n`);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { chromiumSandbox: true },
    );
    expect((await readFile(outputPlain)).equals(Buffer.from(large))).toBe(true);
    expect((await readFile(outputSandbox)).equals(Buffer.from(large))).toBe(
      true,
    );
  });

  it('writes the report and one sandbox-guidance stderr line, skips later outputs and leaves no partial PDF or warning on sandbox failure', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const history = path.join(dir, 'history.json');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    await copyFile(historyFixture, history);
    const historyBefore = await readFile(history, 'utf8');
    pdf.renderPdf.mockRejectedValue(new Error(SANDBOX_GUIDANCE));

    const result = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--email',
      email,
      '--history',
      history,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--manifest',
      manifest,
      '--index',
      index,
      '--pdf-sandbox',
      '--max-size',
      '0.001',
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(
      `tolkira: Cannot render PDF for ${output}: ${SANDBOX_GUIDANCE}\n`,
    );
    expect(result.stderr.split('\n').filter(Boolean)).toHaveLength(1);
    expect(result.stderr).not.toMatch(/PDF is|warning: PDF/i);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf.mock.calls[0]?.[1]).toEqual({
      chromiumSandbox: true,
    });
    await expect(readFile(report, 'utf8')).resolves.toContain('<html');
    await expect(readFile(history, 'utf8')).resolves.toBe(historyBefore);
    for (const file of [output, email, ciOut, manifest, index]) {
      expect(await missing(file), file).toBe(true);
    }
    expect(
      (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
    ).toEqual([]);
    expect((await readdir(dir)).sort()).toEqual([
      'history.json',
      'report.html',
    ]);
  });

  it('keeps install guidance and the same write order when a sandboxed PDF fails with a missing engine/browser error', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const history = path.join(dir, 'history.json');
    const ciOut = path.join(dir, 'ci.md');
    await copyFile(historyFixture, history);
    const historyBefore = await readFile(history, 'utf8');
    let reportAtRender: boolean | undefined;
    let emailAtRender: boolean | undefined;
    pdf.renderPdf.mockImplementation(async () => {
      reportAtRender = await stat(report).then(
        () => true,
        () => false,
      );
      emailAtRender = await stat(email).then(
        () => true,
        () => false,
      );
      throw new Error(INSTALL_GUIDANCE);
    });

    const result = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--email',
      email,
      '--history',
      history,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--pdf-sandbox',
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(reportAtRender).toBe(true);
    expect(emailAtRender).toBe(false);
    expect(result.stderr).toBe(
      `tolkira: Cannot render PDF for ${output}: ${oneLine(INSTALL_GUIDANCE)}\n`,
    );
    expect(result.stderr).toContain('optional Playwright Chromium engine');
    expect(result.stderr).toContain(
      'In your project: npm i -D playwright-core@^1.66.0',
    );
    expect(result.stderr).toContain(
      'Then: npx playwright-core install chromium-headless-shell',
    );
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf.mock.calls[0]?.[1]).toEqual({
      chromiumSandbox: true,
    });
    await expect(readFile(report, 'utf8')).resolves.toContain('<html');
    await expect(readFile(history, 'utf8')).resolves.toBe(historyBefore);
    for (const file of [output, email, ciOut]) {
      expect(await missing(file), file).toBe(true);
    }
    expect(
      (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
    ).toEqual([]);
    expect((await readdir(dir)).sort()).toEqual([
      'history.json',
      'report.html',
    ]);
  });
});
