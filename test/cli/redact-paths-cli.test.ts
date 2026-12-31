import { createHash } from 'node:crypto';
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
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

import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import {
  renderEmail,
  renderReport,
  summarizeReport,
  version,
  type ReportSummary,
} from '../../src/index.js';
import {
  REDACTED_HOOK_MESSAGE,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const FROZEN = new Date('2026-11-20T09:30:00.000Z');
const CAPABILITIES_BYTES = 1463;
const CAPABILITIES_SHA =
  '7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071';
const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);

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

async function tempDir(prefix = 'tolkira-redact-cli-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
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

async function planFailure(argv: string[]): Promise<string> {
  const result = await planCli(argv);
  if (result.ok || result.kind !== 'message') {
    throw new Error(
      `expected a message failure, got ${JSON.stringify(result)}`,
    );
  }
  return result.message;
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function planRedactPaths(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).redactPaths;
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function plainText(html: string): string {
  return html
    .replaceAll(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

describe('CLI --redact-paths contract', () => {
  it('maps --redact-paths to the plan only when present and does not satisfy output rule', async () => {
    const dir = await tempDir();
    const fixture = await writeRedactionFixture(dir);
    const report = path.join(dir, 'report.html');

    const absent = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(absent, 'redactPaths')).toBe(false);
    const otherFlag = await runPlan([fixture, '--json', '--details']);
    expect(Object.hasOwn(otherFlag, 'redactPaths')).toBe(false);

    const enabled = await runPlan([fixture, '--out', report, '--redact-paths']);
    expect(Object.hasOwn(enabled, 'redactPaths')).toBe(true);
    expect(planRedactPaths(enabled)).toBe(true);

    const withoutOutput = await planCli([fixture, '--redact-paths']);
    expect(withoutOutput).toEqual({ ok: false, kind: 'usage' });
    const run = await cli([fixture, '--redact-paths']);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('Usage: tolkira');
  });

  it('accepts and redacts every output surface', async () => {
    const dir = await tempDir();
    const fixture = await writeRedactionFixture(dir);
    const paths = {
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      ciOut: path.join(dir, 'ci.md'),
      email: path.join(dir, 'email.html'),
      manifest: path.join(dir, 'manifest.json'),
      history: path.join(dir, 'history.json'),
      index: path.join(dir, 'index.md'),
    };
    const surfaces: Array<{
      name: string;
      args: string[];
      check: () => Promise<void>;
    }> = [
      {
        name: '--out',
        args: ['--out', paths.report],
        check: async () => {
          const html = await readFile(paths.report, 'utf8');
          expect(html).toContain('proj/steps/login.js:18:9');
          expect(html).toContain('[redacted-path]');
          expect(html).not.toContain('/home/alice');
          expect(html).not.toContain('alice');
        },
      },
      {
        name: '--pdf',
        args: ['--pdf', paths.pdf],
        check: async () => {
          const bytes = await readFile(paths.pdf);
          expect(bytes.equals(Buffer.from(PDF_BYTES))).toBe(true);
          const calls = pdf.renderPdf.mock.calls;
          expect(calls).toHaveLength(1);
          const html = calls[0]?.[0] ?? '';
          expect(html).toContain('proj/steps/login.js:18:9');
          expect(html).toContain('[redacted-path]');
          expect(html).not.toContain('/home/alice');
          expect(html).not.toContain('C:\\Users\\alice');
          expect(html).not.toContain('alice');
        },
      },
      {
        name: '--json',
        args: ['--json'],
        check: async () => undefined,
      },
      {
        name: '--ci github',
        args: ['--ci', 'github'],
        check: async () => undefined,
      },
      {
        name: '--ci markdown --ci-out',
        args: ['--ci', 'markdown', '--ci-out', paths.ciOut],
        check: async () => {
          const ci = await readFile(paths.ciOut, 'utf8');
          expect(ci).toContain('proj/support/hooks.js:3:1');
          expect(ci).toContain('[redacted-path]');
          expect(ci).not.toContain('/home/alice');
          expect(ci).not.toContain('alice');
        },
      },
      {
        name: '--email --email-errors',
        args: ['--email', paths.email, '--email-errors'],
        check: async () => {
          const email = await readFile(paths.email, 'utf8');
          const text = plainText(email);
          expect(text).toContain('Before hook failed: [redacted-path]');
          expect(text).toContain('proj/support/hooks.js:3:1');
          expect(text).not.toContain('/home/alice');
          expect(text).not.toContain('alice');
        },
      },
      {
        name: '--manifest',
        args: ['--manifest', paths.manifest],
        check: async () => {
          const manifest = await readFile(paths.manifest, 'utf8');
          expect(manifest).toContain('"schemaVersion": 1');
          expect(manifest).not.toContain('alice');
          expect(manifest).not.toContain('/home/');
        },
      },
      {
        name: '--index',
        args: ['--index', paths.index],
        check: async () => {
          const index = await readFile(paths.index, 'utf8');
          expect(index).toContain('proj/support/hooks.js:3:1');
          expect(index).toContain('[redacted-path]');
          expect(index).not.toContain('/home/alice');
          expect(index).not.toContain('alice');
        },
      },
      {
        name: '--out --history',
        args: ['--out', paths.report, '--history', paths.history],
        check: async () => {
          const history = await readFile(paths.history, 'utf8');
          expect(history).not.toContain('alice');
          expect(history).not.toContain('/home/');
        },
      },
    ];

    for (const surface of surfaces) {
      pdf.renderPdf.mockClear();
      const argv = [fixture, ...surface.args, '--redact-paths'];
      const plan = await runPlan(argv);
      expect(Object.hasOwn(plan, 'redactPaths'), surface.name).toBe(true);
      expect(planRedactPaths(plan), surface.name).toBe(true);
      const run = await cli([...argv, '--title', 'Redaction synthetic']);
      expect(run.code, `${surface.name}: ${run.stderr}`).toBe(0);
      expect(run.stderr, surface.name).toBe('');
      await surface.check();
    }
  });

  it('redacts CLI JSON and CI stdout with exact summary/format parity', async () => {
    const dir = await tempDir();
    const fixture = await writeRedactionFixture(dir);
    const redactedSummary = await summarizeReport(
      fixture,
      withRedactPaths({}, true),
    );

    const jsonRun = await cli([fixture, '--json', '--redact-paths']);
    expect(jsonRun.code, jsonRun.stderr).toBe(0);
    expect(jsonRun.stderr).toBe('');
    expect(jsonRun.stdout).toBe(
      `${JSON.stringify(redactedSummary, null, 2)}\n`,
    );
    expect(jsonRun.stdout).toContain('proj/steps/login.js:18:9');
    expect(jsonRun.stdout).not.toContain('/home/alice');

    const github = await cli([fixture, '--ci', 'github', '--redact-paths']);
    expect(github.code, github.stderr).toBe(0);
    expect(github.stdout).toContain('proj/support/hooks.js:3:1');
    expect(github.stdout).not.toContain('/home/alice');
    const markdown = await cli([fixture, '--ci', 'markdown', '--redact-paths']);
    expect(markdown.code, markdown.stderr).toBe(0);
    expect(markdown.stdout).toContain(REDACTED_HOOK_MESSAGE);
    expect(markdown.stdout).toContain('proj/support/hooks.js:3:1');
    expect(markdown.stdout).not.toContain('/home/alice');
  });

  it('keeps manifest, history and snippet-free email bytes unchanged with the flag', async () => {
    const plainDir = await tempDir('tolkira-redact-cli-plain-');
    const redactDir = await tempDir('tolkira-redact-cli-on-');
    const plainInput = await writeRedactionFixture(plainDir);
    const redactInput = await writeRedactionFixture(redactDir);
    const files = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      manifest: path.join(dir, 'manifest.json'),
      history: path.join(dir, 'history.json'),
      email: path.join(dir, 'email.html'),
    });
    const plainFiles = files(plainDir);
    const redactFiles = files(redactDir);
    const args = (
      input: string,
      p: { report: string; manifest: string; history: string; email: string },
    ) => [
      input,
      '--out',
      p.report,
      '--manifest',
      p.manifest,
      '--history',
      p.history,
      '--email',
      p.email,
      '--title',
      'Redaction synthetic',
    ];

    const plain = await cli(args(plainInput, plainFiles));
    expect(plain.code, plain.stderr).toBe(0);
    const redacted = await cli([
      ...args(redactInput, redactFiles),
      '--redact-paths',
    ]);
    expect(redacted.code, redacted.stderr).toBe(0);

    await expect(readFile(redactFiles.manifest, 'utf8')).resolves.toBe(
      await readFile(plainFiles.manifest, 'utf8'),
    );
    await expect(readFile(redactFiles.history, 'utf8')).resolves.toBe(
      await readFile(plainFiles.history, 'utf8'),
    );
    await expect(readFile(redactFiles.email, 'utf8')).resolves.toBe(
      await readFile(plainFiles.email, 'utf8'),
    );
    expect(await readFile(redactFiles.report, 'utf8')).not.toBe(
      await readFile(plainFiles.report, 'utf8'),
    );
  });

  it('rejects value forms before reads or writes and names --redact-paths', async () => {
    const dir = await tempDir();
    const fixture = await writeRedactionFixture(dir);
    const report = path.join(dir, 'report.html');
    const invalid = [
      '--redact-paths=false',
      '--redact-paths=true',
      '--redact-paths=1',
      '--redact-paths=',
    ];
    for (const option of invalid) {
      const argv = [fixture, '--out', report, option];
      const message = await planFailure(argv);
      expect(message, option).toContain('--redact-paths');
      expect(message, option).not.toMatch(/Unknown option/i);
      expect(message, option).toMatch(/argument|boolean/i);
      const run = await cli(argv);
      expect(run.code, option).toBe(2);
      expect(run.stdout, option).toBe('');
      expect(run.stderr, option).toContain('--redact-paths');
      expect(run.stderr, option).toContain('Usage: tolkira');
      await expect(exists(report), option).resolves.toBe(false);
    }

    const brokenDir = await tempDir('tolkira-redact-cli-broken-');
    const broken = path.join(brokenDir, 'broken.json');
    const existing = path.join(brokenDir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    for (const option of invalid) {
      const run = await cli([broken, '--out', existing, option]);
      expect(run.code, option).toBe(2);
      expect(run.stderr, option).toContain('--redact-paths');
      expect(run.stderr, option).not.toContain('Invalid JSON');
      await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    }
    expect((await readdir(brokenDir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
  });

  it('rejects --capabilities combinations and keeps capabilities and version pins identical', async () => {
    for (const argv of [
      ['--capabilities', '--redact-paths'],
      ['--redact-paths', '--capabilities'],
    ]) {
      const failure = await planFailure(argv);
      expect(failure, argv.join(' ')).toBe(CAPABILITIES_ALONE);
      const run = await cli(argv);
      expect(run.code, argv.join(' ')).toBe(2);
      expect(run.stdout, argv.join(' ')).toBe('');
      expect(run.stderr, argv.join(' ')).toContain(CAPABILITIES_ALONE);
      expect(run.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
    }

    const capabilities = await cli(['--capabilities']);
    expect(capabilities.code, capabilities.stderr).toBe(0);
    expect(capabilities.stderr).toBe('');
    expect(Buffer.byteLength(capabilities.stdout, 'utf8')).toBe(
      CAPABILITIES_BYTES,
    );
    expect(sha256(capabilities.stdout)).toBe(CAPABILITIES_SHA);
    expect(capabilities.stdout).not.toContain('--redact-paths');
    expect(capabilities.stdout).not.toContain('redact-paths');
    expect(capabilities.stdout).not.toContain('--email-meta');
    expect(capabilities.stdout).not.toContain('"modifiers"');
    const again = await cli(['--capabilities']);
    expect(again.stdout).toBe(capabilities.stdout);
  });

  it('writes byte-identical HTML through --out and renderReport under --redact-paths', async () => {
    const dir = await tempDir();
    const fixture = await writeRedactionFixture(dir);
    const out = path.join(dir, 'report.html');
    const run = await cli([
      fixture,
      '--out',
      out,
      '--redact-paths',
      '--title',
      'Redaction synthetic',
    ]);

    expect(run.code, run.stderr).toBe(0);
    const cliHtml = await readFile(out, 'utf8');
    const apiHtml = await renderReport(fixture, {
      title: 'Redaction synthetic',
      redactPaths: true,
    });
    expect(cliHtml).toBe(apiHtml);
    expect(cliHtml).toContain('proj/steps/login.js:18:9');
    expect(cliHtml).not.toContain('/home/alice');
  });

  it('keeps CLI JSON summary and email snippets identical across double application', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'repro.json');
    const emailFile = path.join(dir, 'email.html');
    const title = 'Redaction synthetic';
    await writeFile(
      input,
      JSON.stringify([
        {
          uri: 'features/repro.feature',
          name: 'Repro feature',
          elements: [
            {
              keyword: 'Scenario',
              type: 'scenario',
              name: 'repro path',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'fails',
                  result: {
                    status: 'failed',
                    duration: 1,
                    error_message:
                      'Error at /home/alice/a!/b/c and C:\\Users\\alice\\proj\\app.js',
                  },
                },
              ],
            },
          ],
        },
      ]),
      'utf8',
    );
    const jsonRun = await cli([
      input,
      '--json',
      '--redact-paths',
      '--title',
      title,
    ]);
    expect(jsonRun.code, jsonRun.stderr).toBe(0);
    const summary = JSON.parse(jsonRun.stdout) as ReportSummary;
    const rawSummary = await summarizeReport(input);
    const emailOptions = {
      title,
      includeErrors: true,
      redactPaths: true,
      now: FROZEN,
    };
    const rawEmail = renderEmail(rawSummary, emailOptions);
    const redactedEmail = renderEmail(summary, emailOptions);
    const emailRun = await cli([
      input,
      '--email',
      emailFile,
      '--email-errors',
      '--redact-paths',
      '--title',
      title,
    ]);

    expect(emailRun.code, emailRun.stderr).toBe(0);
    expect(summary.scenarios[0]?.steps[0]?.message).toBe(
      'Error at a!/b/c and proj/app.js',
    );
    expect(rawSummary.scenarios[0]?.steps[0]?.message).toContain('/home/alice');
    expect(redactedEmail).toBe(rawEmail);
    expect(await readFile(emailFile, 'utf8')).toBe(redactedEmail);
    const text = plainText(redactedEmail);
    expect(text).toContain('Error at a!/b/c and proj/app.js');
    expect(text).not.toContain('a!b/c');
    expect(text).not.toContain('/home/alice');
    expect(text).not.toContain('C:\\Users\\alice');
  });

  it('lists --redact-paths in help with default-off scope and keeps help/version precedence', async () => {
    for (const argv of [
      ['--help', '--redact-paths'],
      ['--redact-paths', '--help'],
    ]) {
      const help = await cli(argv);
      expect(help.code, argv.join(' ')).toBe(0);
      expect(help.stderr, argv.join(' ')).toBe('');
      expect(help.stdout, argv.join(' ')).toContain('Usage: tolkira');
      const line = help.stdout
        .split('\n')
        .find((entry) => entry.includes('--redact-paths'));
      expect(line, 'help line for --redact-paths').toBeDefined();
      expect(line).toMatch(/off by default|default off|opt-in/i);
      expect(line).toMatch(/home|absolute/i);
      expect(line).toMatch(/producer|failure|log|attachment/i);
    }
    for (const argv of [
      ['--version', '--redact-paths'],
      ['--redact-paths', '--version'],
    ]) {
      const versionRun = await cli(argv);
      expect(versionRun.code, argv.join(' ')).toBe(0);
      expect(versionRun.stdout, argv.join(' ')).toBe(`${version}\n`);
      expect(versionRun.stderr, argv.join(' ')).toBe('');
    }
  });
});
