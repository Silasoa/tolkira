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
import { version } from '../../src/version.js';

type TaggedPlan = CliPlan & { pdfTagged?: boolean };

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
const PDF_WARNING_TAIL =
  'large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.';

// Deliberately not valid UTF-8: the PDF must be written byte for byte.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

function pdfWarningBody(size: string, threshold: string): string {
  return `tolkira: warning: PDF is ${size} MB, above the ${threshold} MB threshold; ${PDF_WARNING_TAIL}`;
}

function pdfWarning(size: string, threshold: string): string {
  return `${pdfWarningBody(size, threshold)}\n`;
}

function sizedPdf(bytes: number): { value: Uint8Array; expected: Buffer } {
  const value = new Uint8Array(bytes);
  value.set(Buffer.from('%PDF-1.7\n'));
  value[value.length - 1] = 0x7f;
  return { value, expected: Buffer.from(value) };
}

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

async function tempDir(prefix = 'tolkira-tagged-cli-'): Promise<string> {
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

async function runPlan(argv: string[]): Promise<TaggedPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan;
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

describe('CLI --pdf-tagged', () => {
  it('keeps pdfTagged absent by default and sets it true only with --pdf-tagged --pdf', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const report = path.join(dir, 'report.html');

    const defaultPdf = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(defaultPdf, 'pdfTagged')).toBe(false);
    expect(defaultPdf.pdfTagged).toBeUndefined();

    const defaultReport = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(defaultReport, 'pdfTagged')).toBe(false);

    const tagged = await runPlan([fixture, '--pdf', output, '--pdf-tagged']);
    expect(Object.hasOwn(tagged, 'pdfTagged')).toBe(true);
    expect(tagged.pdfTagged).toBe(true);
    expect((await readdir(dir)).sort()).toEqual([]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('declares optional pdfTagged on CliOptions and CliPlan and a boolean --pdf-tagged arg while preserving landed sibling fields', async () => {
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
      expect(block, name).toMatch(/pdfTagged\?:\s*boolean/);
      for (const field of [
        'pdfFormat',
        'pdfPaper',
        'pdfFooter',
        'pdfHeader',
        'pdfPageNumbers',
        'pdfSandbox',
      ]) {
        expect(block, `${name} ${field}`).toMatch(new RegExp(`${field}\\?:`));
      }
    }
    expect(argsSource).toMatch(/'pdf-tagged':\s*\{\s*type:\s*'boolean'\s*\}/);
  });

  it('rejects =value and empty value forms naming --pdf-tagged, not unknown, and writes nothing', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    const forms = [
      '--pdf-tagged=false',
      '--pdf-tagged=true',
      '--pdf-tagged=1',
      '--pdf-tagged=',
      '--pdf-tagged=   ',
      '--pdf-tagged=yes',
    ];

    for (const form of forms) {
      const argv = [fixture, '--out', report, '--pdf', output, form];
      const message = await planFailure(argv);
      expect(message, form).toContain('--pdf-tagged');
      expect(message, form).not.toMatch(/Unknown option/i);

      const run = await cli(argv);
      expect(run.code, form).toBe(2);
      expect(run.stdout, form).toBe('');
      expect(run.stderr, form).toContain('--pdf-tagged');
      expect(run.stderr, form).not.toMatch(/Unknown option/i);
      expect(run.stderr, form).toContain('Usage: tolkira');
      expect(await missing(report), form).toBe(true);
      expect(await missing(output), form).toBe(true);
      expect(pdf.renderPdf, form).not.toHaveBeenCalled();
    }

    for (const argv of [
      ['--help', '--pdf-tagged=false'],
      ['--version', '--pdf-tagged=1'],
      ['--help', '--pdf-tagged='],
    ]) {
      const message = await planFailure(argv);
      expect(message, argv.join(' ')).toContain('--pdf-tagged');
      expect(message, argv.join(' ')).not.toMatch(/Unknown option/i);
      const run = await cli(argv);
      expect(run.code, argv.join(' ')).toBe(2);
      expect(run.stdout, argv.join(' ')).toBe('');
      expect(run.stderr, argv.join(' ')).toContain('--pdf-tagged');
      expect(run.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
      expect(run.stderr, argv.join(' ')).toContain('Usage: tolkira');
    }
  });

  it('requires --pdf for --pdf-tagged across output surfaces before reads or writes', async () => {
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
      ['history with out', ['--history', historyFile, '--out', report]],
      ['baseline', ['--baseline', baseline]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--pdf-tagged', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--pdf-tagged[^\n]*requires[^\n]*--pdf/);
      expect(message, name).not.toMatch(/Unknown option/i);

      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-tagged');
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
    const existingReport = path.join(dir, 'existing.html');
    const existingPdf = path.join(dir, 'existing.pdf');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existingReport, 'keep report', 'utf8');
    await writeFile(existingPdf, 'keep pdf', 'utf8');
    const beforeRead = await cli([
      broken,
      '--out',
      existingReport,
      '--pdf-tagged',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-tagged');
    expect(beforeRead.stderr).toContain('--pdf');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existingReport, 'utf8')).toBe('keep report');
    expect(await readFile(existingPdf, 'utf8')).toBe('keep pdf');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
      'existing.pdf',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('keeps the empty --pdf path error when --pdf-tagged is present', async () => {
    const dir = await tempDir();
    const argv = [fixture, '--pdf', '', '--pdf-tagged'];
    const message = await planFailure(argv);
    expect(message).toBe('--pdf requires a file path');

    const run = await cli(argv);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(firstLine(run.stderr)).toBe('tolkira: --pdf requires a file path');
    expect(run.stderr).not.toMatch(/--pdf-tagged requires --pdf/i);
    expect(await readdir(dir)).toEqual([]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('lists --pdf-tagged in --help and bare usage after landed PDF flags with short tokens only', async () => {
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
      [
        '--pdf-sandbox',
        /^\s*--pdf-sandbox\s+Launch Chromium with the OS sandbox \(no silent fallback\); off by default, needs --pdf$/,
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

    const taggedEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-tagged\b/.test(line));
    expect(taggedEntries, '--pdf-tagged help line').toHaveLength(1);
    const taggedEntry = taggedEntries[0];
    expect(taggedEntry, '--pdf-tagged help line').toBeDefined();
    const taggedIndex = taggedEntry?.index ?? -1;
    expect(taggedIndex, 'after --pdf-sandbox').toBeGreaterThan(
      landedIndexes[6] ?? -1,
    );
    const emailIndex = lines.findIndex((line) =>
      /^\s*--email <file>(?=\s|$)/.test(line),
    );
    expect(emailIndex, '--email after --pdf-tagged').toBeGreaterThan(
      taggedIndex,
    );

    const taggedLine = taggedEntry?.line ?? '';
    expect(taggedLine).toMatch(/--pdf-tagged\b/);
    expect(taggedLine).toMatch(/off by default|default off/i);
    expect(taggedLine).toMatch(/--pdf(?!-)/);
    expect(taggedLine).toMatch(/Chromium/i);
    expect(taggedLine).toMatch(/best-effort/i);
    expect(taggedLine).toMatch(/structure/i);
    expect(taggedLine).toMatch(/no .*compliance claim/i);

    const bare = await cli([]);
    expect(bare.code).toBe(2);
    expect(bare.stdout).toBe('');
    expect(bare.stderr).toContain(taggedLine);

    const helpWithFlag = await cli(['--help', '--pdf-tagged']);
    expect(helpWithFlag.code, helpWithFlag.stderr).toBe(0);
    expect(helpWithFlag.stderr).toBe('');
    expect(helpWithFlag.stdout).toBe(help.stdout);
    const versionWithFlag = await cli(['--version', '--pdf-tagged']);
    expect(versionWithFlag.code, versionWithFlag.stderr).toBe(0);
    expect(versionWithFlag.stderr).toBe('');
    expect(versionWithFlag.stdout).toBe(`${version}\n`);
  });

  it('keeps --capabilities byte-identical, free of pdf-tagged/pdfTagged and rejects --pdf-tagged with landed rejections', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(/pdf-tagged|pdfTagged/i);
    expect(clean.stdout).toContain('"reportWarnMb": 10');
    expect(clean.stdout).not.toContain('"modifiers"');

    const message = await planFailure(['--capabilities', '--pdf-tagged']);
    expect(message).toBe(CAPABILITIES_ALONE);
    const rejected = await cli(['--capabilities', '--pdf-tagged']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);

    for (const argv of [
      ['--capabilities', '--pdf-paper', '100x150'],
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--pdf-footer=x'],
      ['--capabilities', '--pdf-sandbox'],
      ['--capabilities', '--max-size', '5'],
    ]) {
      const sibling = await cli(argv);
      expect(sibling.code, argv.join(' ')).toBe(2);
      expect(sibling.stdout, argv.join(' ')).toBe('');
      expect(sibling.stderr, argv.join(' ')).toContain(CAPABILITIES_ALONE);
      expect(sibling.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('forwards no tagged key when absent and preserves previous options and landed sibling keys', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([fixture, '--pdf', output, ...args]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1);
    };

    const defaultRun = await run('default.pdf', []);
    expect(defaultRun?.[1]).toBeUndefined();

    const titleOnly = await run('title-only.pdf', ['--title', 'Ignored title']);
    expect(titleOnly?.[1]).toBeUndefined();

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
    expect(formatRun?.[1]).toEqual({
      timeoutMs: 120_000,
      format: 'letter',
      header: true,
      title: 'Nightly',
      pageNumbers: true,
    });
    expect(Object.hasOwn(formatRun?.[1] ?? {}, 'tagged')).toBe(false);
    expect(Object.hasOwn(formatRun?.[1] ?? {}, 'chromiumSandbox')).toBe(false);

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
    expect(paperFooterRun?.[1]).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Paper title',
      pageNumbers: true,
      paper: { widthMm: 100.5, heightMm: 150.25 },
      footer: 'Nightly <Footer>',
    });
    expect(Object.hasOwn(paperFooterRun?.[1] ?? {}, 'tagged')).toBe(false);

    const sandboxRun = await run('sandbox.pdf', [
      '--pdf-sandbox',
      '--pdf-format',
      'letter',
    ]);
    expect(sandboxRun?.[1]).toEqual({
      format: 'letter',
      chromiumSandbox: true,
    });
    expect(Object.hasOwn(sandboxRun?.[1] ?? {}, 'tagged')).toBe(false);
  });

  it('forwards tagged true alone and preserves landed paper/footer/sandbox/format/header/page-number/timeout/locale options', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([
        fixture,
        '--pdf',
        output,
        '--pdf-tagged',
        ...args,
      ]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1);
    };

    const lone = await run('lone.pdf', []);
    expect(lone?.[1]).toEqual({ tagged: true });

    const titleWithoutHeader = await run('title-tagged.pdf', [
      '--title',
      'Ignored title',
    ]);
    expect(titleWithoutHeader?.[1]).toEqual({ tagged: true });

    const titleWithHeader = await run('title-header-tagged.pdf', [
      '--pdf-header',
      '--title',
      'Nightly',
    ]);
    expect(titleWithHeader?.[1]).toEqual({
      header: true,
      title: 'Nightly',
      tagged: true,
    });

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
      tagged: true,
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
      tagged: true,
    });
    expect(paper?.[0]).toContain('<html lang="de"');

    const sandboxPaperFooter = await run('composed-sandbox.pdf', [
      '--pdf-sandbox',
      '--pdf-paper',
      '100x150',
      '--pdf-footer',
      'Confidential',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Sandbox <Title>',
    ]);
    expect(sandboxPaperFooter?.[1]).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Sandbox <Title>',
      pageNumbers: true,
      paper: { widthMm: 100, heightMm: 150 },
      footer: 'Confidential',
      chromiumSandbox: true,
      tagged: true,
    });

    const emptyFooter = await run('empty-footer-tagged.pdf', ['--pdf-footer=']);
    expect(emptyFooter?.[1]).toEqual({
      footer: '',
      tagged: true,
    });

    const formatSandbox = await run('format-sandbox-tagged.pdf', [
      '--pdf-sandbox',
      '--pdf-format',
      'a4',
      '--pdf-timeout',
      '120000',
    ]);
    expect(formatSandbox?.[1]).toEqual({
      timeoutMs: 120_000,
      format: 'a4',
      chromiumSandbox: true,
      tagged: true,
    });

    pdf.renderPdf.mockClear();
    const conflictOutput = path.join(dir, 'conflict.pdf');
    const conflict = await cli([
      fixture,
      '--pdf',
      conflictOutput,
      '--pdf-paper',
      '100x150',
      '--pdf-format',
      'letter',
      '--pdf-tagged',
    ]);
    expect(conflict.code).toBe(2);
    expect(conflict.stdout).toBe('');
    expect(firstLine(conflict.stderr)).toBe(
      'tolkira: --pdf-paper and --pdf-format cannot be combined; use one.',
    );
    expect(await missing(conflictOutput)).toBe(true);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('keeps report, email, JSON, CI, history, manifest and index bytes identical to the same run without --pdf-tagged', async () => {
    const taggedDir = await tempDir('tolkira-tagged-compose-');
    const plainDir = await tempDir('tolkira-tagged-plain-');
    const paths = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      email: path.join(dir, 'email.html'),
      history: path.join(dir, 'history.json'),
      ciOut: path.join(dir, 'ci.md'),
      index: path.join(dir, 'index.md'),
      manifest: path.join(dir, 'manifest.json'),
    });
    const taggedFiles = paths(taggedDir);
    const plainFiles = paths(plainDir);
    await copyFile(historyFixture, taggedFiles.history);
    await copyFile(historyFixture, plainFiles.history);

    const argsFor = (
      files: ReturnType<typeof paths>,
      withTagged: boolean,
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
      'Tagged composition',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-footer',
      'Nightly <Footer>',
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-timeout',
      '120000',
      ...(withTagged ? ['--pdf-tagged'] : []),
    ];

    const plain = await cli(argsFor(plainFiles, false));
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    const plainOptions = pdf.renderPdf.mock.calls.at(-1)?.[1];
    expect(plainOptions).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Tagged composition',
      pageNumbers: true,
      paper: { widthMm: 100.5, heightMm: 150.25 },
      footer: 'Nightly <Footer>',
    });
    expect(Object.hasOwn(plainOptions ?? {}, 'tagged')).toBe(false);

    pdf.renderPdf.mockClear();
    const tagged = await cli(argsFor(taggedFiles, true));
    expect(tagged.code, tagged.stderr).toBe(0);
    expect(tagged.stderr).toBe('');
    expect(tagged.stdout).toBe(plain.stdout);
    expect(tagged.stdout).not.toMatch(/pdfTagged|"tagged"/);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Tagged composition',
        pageNumbers: true,
        paper: { widthMm: 100.5, heightMm: 150.25 },
        footer: 'Nightly <Footer>',
        tagged: true,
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
      const taggedBytes = await readFile(taggedFiles[key]);
      expect(taggedBytes.equals(plainBytes), key).toBe(true);
    }

    const manifestText = await readFile(taggedFiles.manifest, 'utf8');
    expect(manifestText).not.toMatch(/pdfTagged|"tagged"/);
    expect((await readdir(taggedDir)).sort()).toEqual([
      'ci.md',
      'email.html',
      'history.json',
      'index.md',
      'manifest.json',
      'report.html',
      'run.pdf',
    ]);
  });

  it('triggers the landed advisory PDF size warning for larger tagged PDFs with no new cap', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'tagged.pdf');
    const mocked = sizedPdf(1_048_577);
    pdf.renderPdf.mockResolvedValue(mocked.value);

    const warned = await cli([
      fixture,
      '--pdf',
      output,
      '--pdf-tagged',
      '--max-size',
      '1',
    ]);
    expect(warned.code, warned.stderr).toBe(0);
    expect(warned.stdout).toBe(`PDF written to ${output}\n`);
    expect(warned.stderr).toBe(pdfWarning('1.0', '1'));
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { tagged: true },
    );
    expect((await readFile(output)).equals(mocked.expected)).toBe(true);

    pdf.renderPdf.mockClear();
    const quietOutput = path.join(dir, 'tagged-quiet.pdf');
    const quiet = await cli([
      fixture,
      '--pdf',
      quietOutput,
      '--pdf-tagged',
      '--max-size',
      '10',
    ]);
    expect(quiet.code, quiet.stderr).toBe(0);
    expect(quiet.stderr).toBe('');
    expect(quiet.stdout).toBe(`PDF written to ${quietOutput}\n`);
    expect((await readFile(quietOutput)).equals(mocked.expected)).toBe(true);

    pdf.renderPdf.mockClear();
    const bothOutput = path.join(dir, 'tagged-both.pdf');
    const both = await cli([
      fixture,
      '--pdf',
      bothOutput,
      '--pdf-tagged',
      '--max-size',
      '0.001',
    ]);
    expect(both.code, both.stderr).toBe(0);
    expect(both.stdout).toBe(`PDF written to ${bothOutput}\n`);
    expect(both.stderr).toContain('tolkira: warning: report HTML is');
    expect(both.stderr).toContain(pdfWarningBody('1.0', '0.001'));
    expect(
      both.stderr.indexOf('tolkira: warning: report HTML is'),
    ).toBeLessThan(both.stderr.indexOf('tolkira: warning: PDF is'));
    expect((await readFile(bothOutput)).equals(mocked.expected)).toBe(true);
  });

  it('exits 1 naming the PDF path, keeps the report, skips later outputs and leaves no temp PDF when tagged render fails', async () => {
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
    pdf.renderPdf.mockRejectedValue(new Error('tagged print rejected'));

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
      '--pdf-tagged',
      '--max-size',
      '0.001',
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(
      `tolkira: Cannot render PDF for ${output}: tagged print rejected\n`,
    );
    expect(result.stderr).not.toMatch(/PDF is|warning: PDF/i);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf.mock.calls[0]?.[1]).toEqual({ tagged: true });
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
});
