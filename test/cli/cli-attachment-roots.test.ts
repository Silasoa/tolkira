import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  open,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({
  renderPdf:
    vi.fn<
      (html: string, options?: { timeoutMs?: number }) => Promise<Uint8Array>
    >(),
}));
vi.mock('../../src/pdf.js', () => ({
  renderPdf: pdf.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));

import {
  buildRunManifest,
  serializeRunManifest,
} from '../../src/report/artifacts.js';
import { formatCiOutput } from '../../src/ci.js';
import { runCli, type CliIO } from '../../src/cli.js';
import { planOptions } from '../../src/cli/options.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { renderEmail } from '../../src/email.js';
import {
  renderReport,
  summarizeReport,
  version,
  type ReportSummary,
} from '../../src/index.js';
import { oneLine } from '../../src/text.js';
import {
  CLI_HINT,
  SKIP_REASON,
  attachmentWarning,
  writeAttachmentReport,
} from '../helpers/attachments.js';

const fixture = fileURLToPath(
  new URL('../fixtures/messages/screenshot.ndjson', import.meta.url),
);
const legacy = fileURLToPath(
  new URL('../fixtures/legacy/happy.json', import.meta.url),
);
const FROZEN = new Date('2026-11-26T12:00:00.000Z');
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
const CAPABILITIES_BYTES = 1463;
const CAPABILITIES_SHA =
  '29d1e6dbecdb01d1a22e95cb6ffc5457669cea30f8c7f78d21560cf999239a05';
const HELP_LINE =
  '      --attachment-root <dir> Restrict Playwright attachment reads to this directory (repeatable)\n';

const tempDirs: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  pdf.renderPdf.mockReset().mockResolvedValue(PDF_BYTES);
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-cli-roots-'): Promise<string> {
  const created = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(created);
  return realpath(created);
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

async function runPlan(argv: string[]): Promise<CliPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan;
}

async function planFailure(argv: string[]) {
  const result = await planCli(argv);
  if (result.ok || result.kind !== 'message') {
    throw new Error(
      `expected a message failure, got ${JSON.stringify(result)}`,
    );
  }
  return result.message;
}

async function makeDirLink(target: string, link: string): Promise<boolean> {
  try {
    await symlink(
      target,
      link,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw error;
  }
}

interface SkipSetup {
  base: string;
  inputDir: string;
  allowed: string;
  outside: string;
  input: string;
}

async function setupSkip(): Promise<SkipSetup> {
  const base = await tempDir();
  const inputDir = path.join(base, 'input');
  const allowed = path.join(base, 'allowed');
  const outside = path.join(base, 'outside');
  await mkdir(inputDir);
  await mkdir(allowed);
  await mkdir(outside);
  await writeFile(
    path.join(allowed, 'inside.txt'),
    'inside allowed content',
    'utf8',
  );
  await writeFile(
    path.join(inputDir, 'outside.txt'),
    'outside configured root secret',
    'utf8',
  );
  const input = await writeAttachmentReport(inputDir, [
    {
      name: 'outside',
      contentType: 'text/plain',
      path: path.join(inputDir, 'outside.txt'),
    },
  ]);
  return { base, inputDir, allowed, outside, input };
}

describe('CLI --attachment-root parsing and validation', () => {
  it('keeps planOptions raw and validates only planCli run options', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const missing = path.join(dir, 'missing-root');

    const raw = planOptions([
      fixture,
      '--out',
      report,
      '--attachment-root',
      missing,
    ]);
    expect(raw.ok).toBe(true);
    if (raw.ok) expect('options' in raw).toBe(true);

    expect(
      await planFailure([
        fixture,
        '--out',
        report,
        '--attachment-root',
        missing,
      ]),
    ).toBe(
      `Invalid --attachment-root "${oneLine(missing)}". Use an existing directory.`,
    );
  });

  it('resolves repeated relative, absolute and symlinked roots and deduplicates in first-seen order', async (context) => {
    const base = await tempDir();
    const first = path.join(base, 'first');
    const second = path.join(base, 'second');
    const link = path.join(base, 'link-first');
    await mkdir(first);
    await mkdir(second);
    if (!(await makeDirLink(first, link))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const relativeFirst = path.relative(process.cwd(), first);
    if (path.isAbsolute(relativeFirst)) {
      context.skip('the temporary directory is on another drive');
      return;
    }
    const report = path.join(base, 'report.html');

    const plan = await runPlan([
      fixture,
      '--out',
      report,
      '--attachment-root',
      second,
      '--attachment-root',
      relativeFirst,
      '--attachment-root',
      link,
      '--attachment-root',
      second,
    ]);

    expect(plan.attachmentRoots).toEqual([second, first]);
    expect(Object.hasOwn(plan, 'attachmentRoots')).toBe(true);

    const noFlag = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(noFlag, 'attachmentRoots')).toBe(false);
  });

  it('accepts --attachment-root with every output surface', async () => {
    const dir = await tempDir();
    const root = path.join(dir, 'root');
    await mkdir(root);
    const realRoot = await realpath(root);
    const cases: string[][] = [
      [fixture, '--out', path.join(dir, 'report.html')],
      [fixture, '--pdf', path.join(dir, 'run.pdf')],
      [fixture, '--email', path.join(dir, 'email.html')],
      [fixture, '--json'],
      [fixture, '--ci', 'github'],
      [fixture, '--ci', 'azure'],
      [fixture, '--ci', 'markdown', '--ci-out', path.join(dir, 'ci.md')],
      [
        fixture,
        '--out',
        path.join(dir, 'history.html'),
        '--history',
        path.join(dir, 'history.json'),
      ],
      [fixture, '--manifest', path.join(dir, 'manifest.json')],
    ];

    for (const argv of cases) {
      const plan = await runPlan([...argv, '--attachment-root', root]);
      expect(plan.attachmentRoots, JSON.stringify(argv)).toEqual([realRoot]);
    }
  });

  it('does not let --attachment-root satisfy the output requirement', async () => {
    const dir = await tempDir();
    const root = path.join(dir, 'root');
    await mkdir(root);

    expect(await planCli([fixture, '--attachment-root', root])).toEqual({
      ok: false,
      kind: 'usage',
    });
    const run = await cli([fixture, '--attachment-root', root]);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('Usage: tolkira');
  });

  it('rejects empty, missing, non-directory and unresolvable roots with exact messages', async () => {
    const dir = await tempDir();
    const root = path.join(dir, 'root');
    await mkdir(root);
    const report = path.join(dir, 'report.html');
    const file = path.join(dir, 'not-a-dir.txt');
    await writeFile(file, 'file', 'utf8');
    const missing = path.join(dir, 'missing-root');
    const unresolvable = path.join(file, 'child');

    const cases: Array<[string, string]> = [
      ['--attachment-root=', '--attachment-root requires a directory path'],
      [
        missing,
        `Invalid --attachment-root "${oneLine(missing)}". Use an existing directory.`,
      ],
      [
        file,
        `Invalid --attachment-root "${oneLine(file)}". Use an existing directory.`,
      ],
      [
        unresolvable,
        `Invalid --attachment-root "${oneLine(unresolvable)}". Use an existing directory.`,
      ],
    ];

    for (const [value, expected] of cases) {
      const argv = [
        fixture,
        '--out',
        report,
        ...(value === '--attachment-root='
          ? [value]
          : ['--attachment-root', value]),
      ];
      expect(await planFailure(argv), value).toBe(expected);
    }

    const omitted = await planCli([
      fixture,
      '--out',
      report,
      '--attachment-root',
    ]);
    expect(omitted.ok).toBe(false);
    if (!omitted.ok && omitted.kind === 'message') {
      expect(omitted.message).toContain(
        "Option '--attachment-root <value>' argument missing",
      );
    } else {
      throw new Error(
        `expected a message failure, got ${JSON.stringify(omitted)}`,
      );
    }
  });

  it('one-lines invalid root values in CLI errors', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const bad = path.join(dir, 'line one\nline two\u001b[31m');
    const message = await planFailure([
      fixture,
      '--out',
      report,
      '--attachment-root',
      bad,
    ]);

    expect(message).toBe(
      `Invalid --attachment-root "${oneLine(bad)}". Use an existing directory.`,
    );
    expect(message).not.toContain('\n');
    expect(message).not.toContain('\u001b');
  });

  it('reports invalid roots before conflict and logo checks', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const missingRoot = path.join(dir, 'missing-root');
    const missingLogo = path.join(dir, 'missing-logo.png');
    const rootError = `Invalid --attachment-root "${oneLine(missingRoot)}". Use an existing directory.`;

    expect(
      await planFailure([
        fixture,
        '--out',
        fixture,
        '--attachment-root',
        missingRoot,
      ]),
    ).toBe(rootError);
    expect(
      await planFailure([
        fixture,
        '--out',
        report,
        '--logo',
        missingLogo,
        '--attachment-root',
        missingRoot,
      ]),
    ).toBe(rootError);
  });

  it('exits 2 without reading broken input or touching an existing output', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    const output = path.join(dir, 'existing.html');
    const missing = path.join(dir, 'missing-root');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(output, 'keep me', 'utf8');

    const run = await cli([
      broken,
      '--out',
      output,
      '--attachment-root',
      missing,
    ]);

    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain(
      `tolkira: Invalid --attachment-root "${oneLine(missing)}". Use an existing directory.`,
    );
    expect(run.stderr).not.toContain('Invalid JSON');
    await expect(readFile(output, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
  });

  it('returns actions before root validation, documents the flag and rejects it with --capabilities', async () => {
    const dir = await tempDir();
    const root = path.join(dir, 'root');
    await mkdir(root);
    const missing = path.join(dir, 'missing-root');

    const helpPlan = await planCli(['--help', '--attachment-root', missing]);
    expect(helpPlan).toEqual({ ok: true, action: { kind: 'help' } });
    const help = await cli(['--help', '--attachment-root', missing]);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain(HELP_LINE);
    expect(help.stdout).toContain('--attachment-root <dir>');
    expect(help.stdout).not.toContain(missing);

    const versionPlan = await planCli([
      '--version',
      '--attachment-root',
      missing,
    ]);
    expect(versionPlan).toEqual({ ok: true, action: { kind: 'version' } });
    const versionRun = await cli(['--version', '--attachment-root', missing]);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stdout).toBe(`${version}\n`);
    expect(versionRun.stderr).toBe('');

    for (const value of [root, missing]) {
      const capabilities = await cli([
        '--capabilities',
        '--attachment-root',
        value,
      ]);
      expect(capabilities.code).toBe(2);
      expect(capabilities.stdout).toBe('');
      expect(capabilities.stderr).toContain(
        '--capabilities takes no input and no other option; run tolkira --capabilities alone',
      );
      expect(capabilities.stderr).not.toContain('Invalid --attachment-root');
    }
  });

  it('keeps --capabilities stdout byte-identical and omits the flag', async () => {
    const run = await cli(['--capabilities']);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(Buffer.byteLength(run.stdout)).toBe(CAPABILITIES_BYTES);
    expect(createHash('sha256').update(run.stdout).digest('hex')).toBe(
      CAPABILITIES_SHA,
    );
    expect(run.stdout).not.toContain('--attachment-root');
  });
});

describe('CLI explicit roots at runtime', () => {
  it('forms a union of repeated roots, replaces defaults and shows the existing notice and summary', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const rootA = path.join(base, 'root-a');
    const rootB = path.join(base, 'root-b');
    const outside = path.join(base, 'outside');
    await mkdir(inputDir);
    await mkdir(rootA);
    await mkdir(rootB);
    await mkdir(outside);
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'local default content',
      'utf8',
    );
    await writeFile(path.join(rootA, 'a.txt'), 'root a content', 'utf8');
    await writeFile(path.join(rootB, 'b.txt'), 'root b content', 'utf8');
    await writeFile(
      path.join(outside, 'c.txt'),
      'outside all roots secret',
      'utf8',
    );
    const input = await writeAttachmentReport(inputDir, [
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
      {
        name: 'a',
        contentType: 'text/plain',
        path: path.join(rootA, 'a.txt'),
      },
      {
        name: 'b',
        contentType: 'text/plain',
        path: path.join(rootB, 'b.txt'),
      },
      {
        name: 'outside',
        contentType: 'text/plain',
        path: path.join(outside, 'c.txt'),
      },
    ]);
    const report = path.join(base, 'report.html');

    const run = await cli([
      input,
      '--out',
      report,
      '--json',
      '--attachment-root',
      rootA,
      '--attachment-root',
      rootB,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe(
      `tolkira: warning: ${attachmentWarning(2)} ${CLI_HINT}\n`,
    );
    expect(run.stderr).not.toContain('local.txt');
    expect(run.stderr).not.toContain('c.txt');
    const html = await readFile(report, 'utf8');
    expect(html).toContain('root a content');
    expect(html).toContain('root b content');
    expect(html).not.toContain('local default content');
    expect(html).not.toContain('outside all roots secret');
    expect(html).toContain('2 path attachments were skipped.');
    expect(html).toContain(`<code>local</code> - ${SKIP_REASON.outside}`);
    expect(html).toContain(`<code>outside</code> - ${SKIP_REASON.outside}`);
    const summary = JSON.parse(run.stdout) as ReportSummary;
    expect(summary.schemaVersion).toBe(2);
    expect(summary.attachments.total).toBe(2);
  });

  it('accepts relative and symlinked roots in CLI execution', async (context) => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'cli root content',
      'utf8',
    );
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
    ]);
    const relative = path.relative(process.cwd(), allowed);
    if (!path.isAbsolute(relative)) {
      const report = path.join(base, 'relative.html');
      const run = await cli([
        input,
        '--out',
        report,
        '--attachment-root',
        relative,
      ]);
      expect(run.code, run.stderr).toBe(0);
      expect(await readFile(report, 'utf8')).toContain('cli root content');
    }

    const link = path.join(base, 'allowed-link');
    if (!(await makeDirLink(allowed, link))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const plan = await runPlan([
      input,
      '--out',
      path.join(base, 'plan.html'),
      '--attachment-root',
      link,
    ]);
    expect(plan.attachmentRoots).toEqual([allowed]);
    const report = path.join(base, 'linked.html');
    const linked = await cli([
      input,
      '--out',
      report,
      '--attachment-root',
      link,
    ]);
    expect(linked.code, linked.stderr).toBe(0);
    expect(await readFile(report, 'utf8')).toContain('cli root content');
  });

  it('keeps legacy JSON output bytes unchanged when a valid root is supplied', async () => {
    const dir = await tempDir();
    const root = path.join(dir, 'root');
    await mkdir(root);
    const plainReport = path.join(dir, 'plain.html');
    const rootedReport = path.join(dir, 'rooted.html');

    const plain = await cli([legacy, '--out', plainReport]);
    const rooted = await cli([
      legacy,
      '--out',
      rootedReport,
      '--attachment-root',
      root,
    ]);

    expect(plain.code, plain.stderr).toBe(0);
    expect(rooted.code, rooted.stderr).toBe(0);
    await expect(readFile(rootedReport, 'utf8')).resolves.toBe(
      await readFile(plainReport, 'utf8'),
    );
  });

  it('keeps the existing count-only warning for report and PDF generation', async () => {
    const setup = await setupSkip();
    const report = path.join(setup.base, 'report.html');
    const pdfPath = path.join(setup.base, 'run.pdf');

    const reportRun = await cli([
      setup.input,
      '--out',
      report,
      '--attachment-root',
      setup.allowed,
    ]);
    expect(reportRun.code, reportRun.stderr).toBe(0);
    expect(reportRun.stderr).toBe(
      `tolkira: warning: ${attachmentWarning(1)} ${CLI_HINT}\n`,
    );
    expect(reportRun.stderr).not.toContain(setup.allowed);
    expect(reportRun.stderr).not.toContain(setup.inputDir);
    const html = await readFile(report, 'utf8');
    expect(html).toContain('1 path attachment was skipped.');
    expect(html).toContain(`<code>outside</code> - ${SKIP_REASON.outside}`);

    const pdfRun = await cli([
      setup.input,
      '--pdf',
      pdfPath,
      '--attachment-root',
      setup.allowed,
    ]);
    expect(pdfRun.code, pdfRun.stderr).toBe(0);
    expect(pdfRun.stderr).toBe(
      `tolkira: warning: ${attachmentWarning(1)} ${CLI_HINT}\n`,
    );
    expect(pdfRun.stdout).toBe(`PDF written to ${pdfPath}\n`);
    expect(pdfRun.stderr).not.toContain(setup.allowed);
    const pdfCall = pdf.renderPdf.mock.calls[0] as unknown[] | undefined;
    expect(String(pdfCall?.[0])).toContain('1 path attachment was skipped.');
    expect(String(pdfCall?.[0])).not.toContain(
      'outside configured root secret',
    );
  });

  it('still fails without a partial report for a 50 MB cap breach inside an allowed root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const huge = path.join(allowed, 'huge.bin');
    const handle = await open(huge, 'w');
    await handle.truncate(50 * 1024 * 1024 + 1);
    await handle.close();
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'huge',
        contentType: 'application/octet-stream',
        path: huge,
      },
    ]);
    const report = path.join(base, 'report.html');

    const run = await cli([
      input,
      '--out',
      report,
      '--attachment-root',
      allowed,
    ]);

    expect(run.code).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toMatch(/50 MB/);
    await expect(readFile(report, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('shows the outside-root notice in static reports too', async () => {
    const setup = await setupSkip();
    const report = path.join(setup.base, 'static.html');

    const run = await cli([
      setup.input,
      '--out',
      report,
      '--static',
      '--attachment-root',
      setup.allowed,
    ]);

    expect(run.code, run.stderr).toBe(0);
    const html = await readFile(report, 'utf8');
    expect(html).not.toMatch(/<script\b/i);
    expect(html).toContain('1 path attachment was skipped.');
    expect(html).toContain(`<code>outside</code> - ${SKIP_REASON.outside}`);
    expect(html).not.toContain(setup.allowed);
  });

  it('keeps summary schema 2 and manifest schema 1 fixed with the skip count', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const insideContent = 'inside summary content';
    await writeFile(path.join(allowed, 'inside.txt'), insideContent, 'utf8');
    await writeFile(path.join(inputDir, 'local.txt'), 'local secret', 'utf8');
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
    ]);
    const manifest = path.join(base, 'manifest.json');

    const run = await cli([
      input,
      '--json',
      '--manifest',
      manifest,
      '--attachment-root',
      allowed,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const summary = JSON.parse(run.stdout) as ReportSummary;
    expect(summary.schemaVersion).toBe(2);
    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'scenarios',
    ]);
    expect(summary.attachments).toEqual({
      total: 1,
      bytes: Buffer.byteLength(insideContent),
    });
    expect(summary.scenarios[0]?.attachments).toBe(1);
    expect(JSON.stringify(summary)).not.toContain(allowed);
    const manifestDocument = JSON.parse(await readFile(manifest, 'utf8')) as {
      schemaVersion: number;
      attachments: { total: number; bytes: number };
      warnings: { skippedAttachments: number };
      artifacts: unknown[];
    } & Record<string, unknown>;
    expect(manifestDocument.schemaVersion).toBe(1);
    expect(Object.keys(manifestDocument)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'artifacts',
      'failures',
    ]);
    expect(manifestDocument.attachments).toEqual(summary.attachments);
    expect(manifestDocument.warnings).toEqual({ skippedAttachments: 1 });
    expect(await readFile(manifest, 'utf8')).not.toContain(allowed);
    expect(manifestDocument).not.toHaveProperty('attachmentRoots');
  });

  it('keeps history schema and aggregates unchanged while excluding skipped attachments', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const insideContent = 'history inside content';
    await writeFile(path.join(allowed, 'inside.txt'), insideContent, 'utf8');
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'history local secret',
      'utf8',
    );
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
    ]);
    const history = path.join(base, 'history.json');
    const report = path.join(base, 'report.html');

    const run = await cli([
      input,
      '--out',
      report,
      '--history',
      history,
      '--attachment-root',
      allowed,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe(
      `tolkira: warning: ${attachmentWarning(1)} ${CLI_HINT}\n`,
    );
    const raw = await readFile(history, 'utf8');
    const document = JSON.parse(raw) as {
      schemaVersion: number;
      runs: Array<Record<string, unknown>>;
    };
    expect(document.schemaVersion).toBe(1);
    expect(Object.keys(document)).toEqual(['schemaVersion', 'runs']);
    const entry = document.runs[0];
    expect(entry).toBeDefined();
    expect(Object.keys(entry ?? {})).toEqual([
      'id',
      'recordedAt',
      'title',
      'status',
      'counts',
      'durationMs',
      'attachments',
      'flaky',
    ]);
    expect(entry?.attachments).toEqual({
      total: 1,
      bytes: Buffer.byteLength(insideContent),
    });
    expect(raw).not.toContain(allowed);
    expect(raw).not.toContain('skippedAttachments');
    expect(raw).not.toContain('attachmentRoots');
  });

  it('derives email and CI from the unchanged summary without root paths or skipped attachments', async () => {
    const setup = await setupSkip();
    const email = path.join(setup.base, 'email.html');
    const ciOut = path.join(setup.base, 'ci.md');

    const run = await cli([
      setup.input,
      '--email',
      email,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--attachment-root',
      setup.allowed,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const emailHtml = await readFile(email, 'utf8');
    const ciText = await readFile(ciOut, 'utf8');
    for (const text of [emailHtml, ciText]) {
      expect(text).not.toContain(setup.allowed);
      expect(text).not.toContain('outside configured root secret');
    }
    const summary = await summarizeReport(setup.input, {
      attachmentRoots: [setup.allowed],
    });
    expect(ciText).toBe(formatCiOutput(summary, 'markdown'));
  });

  it('never emits a configured root path in any output or capability document', async () => {
    const base = await tempDir();
    const marker = 'TOLKIRA_CONFIGURED_ROOT_MARKER_9f3c';
    const allowed = path.join(base, marker);
    const inputDir = path.join(base, 'input');
    await mkdir(allowed);
    await mkdir(inputDir);
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'inside output content',
      'utf8',
    );
    await writeFile(
      path.join(inputDir, 'outside.txt'),
      'outside output secret',
      'utf8',
    );
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      { name: 'outside', contentType: 'text/plain', path: 'outside.txt' },
    ]);
    const report = path.join(base, 'report.html');
    const pdfPath = path.join(base, 'run.pdf');
    const email = path.join(base, 'email.html');
    const history = path.join(base, 'history.json');
    const ciOut = path.join(base, 'ci.md');
    const manifest = path.join(base, 'manifest.json');

    const run = await cli([
      input,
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
      '--manifest',
      manifest,
      '--json',
      '--title',
      'Root marker run',
      '--attachment-root',
      allowed,
    ]);

    expect(run.code, run.stderr).toBe(0);
    const outputs = [
      run.stdout,
      run.stderr,
      await readFile(report, 'utf8'),
      await readFile(email, 'utf8'),
      await readFile(history, 'utf8'),
      await readFile(ciOut, 'utf8'),
      await readFile(manifest, 'utf8'),
      String((pdf.renderPdf.mock.calls[0] as unknown[] | undefined)?.[0]),
    ];
    for (const output of outputs) {
      expect(output).not.toContain(marker);
      expect(output).not.toContain(allowed);
      expect(output).not.toContain('outside output secret');
    }
    const capabilities = await cli(['--capabilities']);
    expect(capabilities.stdout).not.toContain(marker);
  });

  it('keeps default no-option output bytes equal to the API outputs', async () => {
    const dir = await tempDir();
    await writeFile(
      path.join(dir, 'note.txt'),
      'default safe attachment',
      'utf8',
    );
    const input = await writeAttachmentReport(dir, [
      { name: 'note', contentType: 'text/plain', path: 'note.txt' },
    ]);
    const report = path.join(dir, 'report.html');
    const email = path.join(dir, 'email.html');
    const manifest = path.join(dir, 'manifest.json');
    const reportRun = await cli([input, '--out', report]);
    const jsonRun = await cli([input, '--json']);
    const ciRun = await cli([input, '--ci', 'markdown']);
    const emailRun = await cli([input, '--email', email]);
    const manifestRun = await cli([input, '--manifest', manifest]);

    expect(reportRun.code, reportRun.stderr).toBe(0);
    expect(jsonRun.code, jsonRun.stderr).toBe(0);
    expect(ciRun.code, ciRun.stderr).toBe(0);
    expect(emailRun.code, emailRun.stderr).toBe(0);
    expect(manifestRun.code, manifestRun.stderr).toBe(0);
    const summary = await summarizeReport(input);
    await expect(readFile(report, 'utf8')).resolves.toBe(
      await renderReport(input, { metadata: {} }),
    );
    expect(jsonRun.stdout).toBe(`${JSON.stringify(summary, null, 2)}\n`);
    expect(ciRun.stdout).toBe(formatCiOutput(summary, 'markdown'));
    await expect(readFile(email, 'utf8')).resolves.toBe(
      renderEmail(summary, { now: FROZEN }),
    );
    await expect(readFile(manifest, 'utf8')).resolves.toBe(
      serializeRunManifest(buildRunManifest(summary, 0, [], manifest)),
    );
  });

  it('keeps report bytes identical when explicit roots cover the same attachments as defaults', async () => {
    const dir = await tempDir();
    await writeFile(path.join(dir, 'note.txt'), 'same attachment set', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'note', contentType: 'text/plain', path: 'note.txt' },
    ]);

    expect(
      await renderReport(input, {
        metadata: {},
        attachmentRoots: [dir],
      }),
    ).toBe(await renderReport(input, { metadata: {} }));
  });
});
