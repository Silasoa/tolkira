import {
  chmod,
  copyFile,
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile,
} from 'node:fs/promises';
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
import { writeAttachmentReport } from '../helpers/attachments.js';
import { snapshotFile } from '../helpers/fs-snapshot.js';
import {
  cleanupTempDirs,
  makeTempDir,
  mixedBaseline,
  mixedFeatures,
  writeLegacyRun,
  writeText,
} from '../helpers/baseline-helpers.js';
import { writeHookOnlyFailed } from '../helpers/ci-s3-fixtures.js';
import {
  messagesEnvelopes,
  writeEnvelopes,
} from '../helpers/details-fixtures.js';
import { fixturePath } from '../helpers/fixtures.js';

const screenshot = fixturePath('messages', 'screenshot.ndjson');
const legacyFailed = fixturePath('legacy', 'failed.json');
const historyFixture = fixturePath('history', 'two-runs.json');
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0xff, 0x00, 0x80,
]);

afterEach(async () => {
  vi.useRealTimers();
  await cleanupTempDirs();
});

beforeEach(() => {
  pdf.renderPdf.mockReset().mockResolvedValue(Buffer.from(PDF_BYTES));
});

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

function tmpEntries(entries: string[]): string[] {
  return entries.filter((name) => name.endsWith('.tmp'));
}

function resolveLink(index: string, url: string): string {
  const decoded = url
    .split('/')
    .map((segment) => decodeURIComponent(segment))
    .join(path.sep);
  return path.resolve(path.dirname(index), decoded);
}

async function copyInput(
  dir: string,
  source = screenshot,
  name = 'input.ndjson',
): Promise<string> {
  const input = path.join(dir, name);
  await copyFile(source, input);
  return input;
}

describe('CLI --index content and artifact links', () => {
  it('writes the Markdown CI body plus relative links in write order and confirms before manifest', async () => {
    const dir = await makeTempDir('tolkira-index-full-');
    const input = await copyInput(dir);
    const history = path.join(dir, 'history.json');
    await copyFile(historyFixture, history);
    const report = path.join(dir, 'report.html');
    const pdfPath = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const ciOut = path.join(dir, 'summary.md');
    const index = path.join(dir, 'index.md');
    const manifest = path.join(dir, 'run.json');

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
      '--index',
      index,
      '--manifest',
      manifest,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      `Report written to ${report}\n` +
        `PDF written to ${pdfPath}\n` +
        `Email written to ${email}\n` +
        `Index written to ${index}\n` +
        `Manifest written to ${manifest}\n`,
    );
    for (const file of [
      report,
      pdfPath,
      email,
      history,
      ciOut,
      index,
      manifest,
    ]) {
      expect(await exists(file), file).toBe(true);
    }
    expect((await readFile(pdfPath)).equals(PDF_BYTES)).toBe(true);

    const ciBody = await readFile(ciOut, 'utf8');
    const indexText = await readFile(index, 'utf8');
    expect(indexText).toBe(
      `${ciBody}\n## Artifacts\n\n` +
        '- report: [report.html](report.html)\n' +
        '- pdf: [run.pdf](run.pdf)\n' +
        '- email: [email.html](email.html)\n' +
        '- history: [history.json](history.json)\n' +
        '- ci-markdown: [summary.md](summary.md)\n' +
        '- manifest: [run.json](run.json)\n',
    );
    expect(indexText).not.toContain(dir);
    expect(indexText).not.toContain(process.cwd());
    expect(indexText).not.toContain('index.md');
    expect(indexText).not.toContain('json-summary');

    const manifestDocument = JSON.parse(await readFile(manifest, 'utf8')) as {
      artifacts: Array<{ kind: string; path: string }>;
      failures: unknown[];
    };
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
    expect(manifestDocument.artifacts).toEqual([
      { kind: 'report', path: 'report.html' },
      { kind: 'pdf', path: 'run.pdf' },
      { kind: 'email', path: 'email.html' },
      { kind: 'history', path: 'history.json' },
      { kind: 'ci-markdown', path: 'summary.md' },
      { kind: 'index', path: 'index.md' },
    ]);
    expect(tmpEntries(await readdir(dir))).toEqual([]);
  });

  it('uses forward-slash nested and parent links, RFC 3986 encoding and escaped basename labels', async () => {
    const dir = await makeTempDir('tolkira-index-encoding-');
    const input = await copyInput(dir);
    const base = path.join(dir, 'outputs');
    const indexDir = path.join(base, 'docs', 'nested');
    const index = path.join(indexDir, 'index.md');
    const reportName = 'my report é#%().html';
    const report = path.join(base, 'report dir', reportName);
    const pdfPath = path.join(base, 'pdf', 'run (1).pdf');
    const email = path.join(base, 'mail', 'email.html');
    const ciOut = path.join(indexDir, 'summary (1).md');
    const manifest = path.join(base, 'run manifest.json');

    const run = await cli([
      input,
      '--out',
      report,
      '--pdf',
      pdfPath,
      '--email',
      email,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--manifest',
      manifest,
      '--index',
      index,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const ciBody = await readFile(ciOut, 'utf8');
    const indexText = await readFile(index, 'utf8');
    expect(indexText).toBe(
      `${ciBody}\n## Artifacts\n\n` +
        '- report: [my report é\\#%().html]' +
        '(../../report%20dir/my%20report%20%C3%A9%23%25%28%29.html)\n' +
        '- pdf: [run (1).pdf](../../pdf/run%20%281%29.pdf)\n' +
        '- email: [email.html](../../mail/email.html)\n' +
        '- ci-markdown: [summary (1).md](summary%20%281%29.md)\n' +
        '- manifest: [run manifest.json](../../run%20manifest.json)\n',
    );
    expect(indexText).not.toContain(dir);
    expect(indexText).not.toContain(base);
    expect(indexText).not.toContain(process.cwd());

    const targets: Record<string, string> = {
      report,
      pdf: pdfPath,
      email,
      'ci-markdown': ciOut,
      manifest,
    };
    const bullets = indexText
      .split('\n')
      .filter((line) => line.startsWith('- '));
    expect(bullets).toHaveLength(5);
    for (const bullet of bullets) {
      const match = /^- ([a-z-]+): \[.*\]\(([^)]+)\)$/.exec(bullet);
      expect(match, bullet).not.toBeNull();
      const kind = match?.[1] ?? '';
      const url = match?.[2] ?? '';
      expect(url.startsWith('/'), url).toBe(false);
      expect(url).not.toContain('\\');
      expect(resolveLink(index, url), kind).toBe(targets[kind]);
      expect(await exists(targets[kind] ?? ''), kind).toBe(true);
    }

    const manifestDocument = JSON.parse(await readFile(manifest, 'utf8')) as {
      artifacts: Array<{ kind: string; path: string }>;
    };
    expect(manifestDocument.artifacts).toEqual([
      { kind: 'report', path: `report dir/${reportName}` },
      { kind: 'pdf', path: 'pdf/run (1).pdf' },
      { kind: 'email', path: 'mail/email.html' },
      { kind: 'ci-markdown', path: 'docs/nested/summary (1).md' },
      { kind: 'index', path: 'docs/nested/index.md' },
    ]);
  });

  it('escapes hostile basenames inertly and caps labels at 200 code points', async () => {
    const hostileDir = await makeTempDir('tolkira-index-hostile-');
    const hostileInput = await copyInput(hostileDir);
    const hostileName = 'evil] (x) [img](y)!.html';
    const hostileReport = path.join(hostileDir, hostileName);
    const hostileIndex = path.join(hostileDir, 'index.md');

    const hostileRun = await cli([
      hostileInput,
      '--out',
      hostileReport,
      '--index',
      hostileIndex,
    ]);

    expect(hostileRun.code, hostileRun.stderr).toBe(0);
    const hostileText = await readFile(hostileIndex, 'utf8');
    expect(hostileText).toContain(
      '- report: [evil\\] (x) \\[img\\](y)\\!.html]' +
        '(evil%5D%20%28x%29%20%5Bimg%5D%28y%29%21.html)\n',
    );
    expect(hostileText).not.toContain('<img');
    expect(hostileText).not.toMatch(/(?<!\\)\]\(y\)/);

    const longDir = await makeTempDir('tolkira-index-long-');
    const longInput = await copyInput(longDir);
    const longName = `${'a'.repeat(205)}.html`;
    const longReport = path.join(longDir, longName);
    const longIndex = path.join(longDir, 'index.md');
    const longRun = await cli([
      longInput,
      '--out',
      longReport,
      '--index',
      longIndex,
    ]);
    expect(longRun.code, longRun.stderr).toBe(0);
    const longText = await readFile(longIndex, 'utf8');
    const longLine =
      longText.split('\n').find((line) => line.startsWith('- report: ')) ?? '';
    const longPrefix = '- report: [';
    const longSuffix = `](${longName})`;
    expect(longLine.endsWith(longSuffix)).toBe(true);
    const longLabel = longLine.slice(
      longPrefix.length,
      longLine.length - longSuffix.length,
    );
    expect(longLabel).toBe(`${'a'.repeat(200)}[truncated]`);

    const emojiDir = await makeTempDir('tolkira-index-emoji-');
    const emojiInput = await copyInput(emojiDir);
    const emojiName = `${'a'.repeat(199)}😀tail.html`;
    const emojiReport = path.join(emojiDir, emojiName);
    const emojiIndex = path.join(emojiDir, 'index.md');
    const emojiRun = await cli([
      emojiInput,
      '--out',
      emojiReport,
      '--index',
      emojiIndex,
    ]);
    expect(emojiRun.code, emojiRun.stderr).toBe(0);
    const emojiText = await readFile(emojiIndex, 'utf8');
    const emojiLine =
      emojiText.split('\n').find((line) => line.startsWith('- report: ')) ?? '';
    const emojiUrl = `${'a'.repeat(199)}%F0%9F%98%80tail.html`;
    const emojiPrefix = '- report: [';
    const emojiSuffix = `](${emojiUrl})`;
    expect(emojiLine.endsWith(emojiSuffix)).toBe(true);
    const emojiLabel = emojiLine.slice(
      emojiPrefix.length,
      emojiLine.length - emojiSuffix.length,
    );
    expect(emojiLabel).toBe(`${'a'.repeat(199)}😀[truncated]`);
    expect(emojiLabel).not.toContain('tail');
    expect(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
        emojiText,
      ),
    ).toBe(false);
  });

  it.skipIf(process.platform === 'win32')(
    'collapses newlines and escapes HTML in POSIX basenames',
    async () => {
      const dir = await makeTempDir('tolkira-index-posix-name-');
      const input = await copyInput(dir);
      const name = 'evil\n<img src=x>.html';
      const report = path.join(dir, name);
      const index = path.join(dir, 'index.md');

      const run = await cli([input, '--out', report, '--index', index]);

      expect(run.code, run.stderr).toBe(0);
      const text = await readFile(index, 'utf8');
      const lines = text.split('\n');
      expect(lines).toContain(
        '- report: [evil \\<img src=x\\>.html]' +
          '(evil%0A%3Cimg%20src%3Dx%3E.html)',
      );
      expect(lines.filter((line) => line.startsWith('- report:'))).toHaveLength(
        1,
      );
      expect(text).not.toMatch(/(^|[^\\])<img/i);
    },
  );

  it('states the no-artifacts sentence for a sole index and never lists json or itself', async () => {
    const dir = await makeTempDir('tolkira-index-sole-');
    const input = await copyInput(dir);
    const index = path.join(dir, 'index.md');

    const run = await cli([input, '--index', index]);
    const ci = await cli([input, '--ci', 'markdown']);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(`Index written to ${index}\n`);
    expect(ci.code, ci.stderr).toBe(0);
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );
    expect((await readdir(dir)).sort()).toEqual(['index.md', 'input.ndjson']);

    const jsonIndex = path.join(dir, 'json-index.md');
    const json = await cli([input, '--json', '--index', jsonIndex]);
    expect(json.code, json.stderr).toBe(0);
    expect(json.stderr).toBe('');
    expect(json.stdout).toBe((await cli([input, '--json'])).stdout);
    expect(json.stdout).not.toContain('Index written');
    expect(await readFile(jsonIndex, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );
  });

  it('keeps machine stdout pure with json, CI stdout and generic while still writing the index', async () => {
    const dir = await makeTempDir('tolkira-index-stdout-');
    const input = await copyInput(dir);

    const plainJson = await cli([input, '--json']);
    expect(plainJson.code, plainJson.stderr).toBe(0);
    const jsonIndex = path.join(dir, 'json.md');
    const jsonRun = await cli([input, '--json', '--index', jsonIndex]);
    expect(jsonRun.code, jsonRun.stderr).toBe(0);
    expect(jsonRun.stderr).toBe('');
    expect(jsonRun.stdout).toBe(plainJson.stdout);
    expect(jsonRun.stdout).not.toContain('Index written');

    const plainMarkdown = await cli([input, '--ci', 'markdown']);
    expect(plainMarkdown.code, plainMarkdown.stderr).toBe(0);
    const markdownIndex = path.join(dir, 'markdown.md');
    const markdownRun = await cli([
      input,
      '--ci',
      'markdown',
      '--index',
      markdownIndex,
    ]);
    expect(markdownRun.code, markdownRun.stderr).toBe(0);
    expect(markdownRun.stderr).toBe('');
    expect(markdownRun.stdout).toBe(plainMarkdown.stdout);
    expect(markdownRun.stdout).not.toContain('Index written');
    expect(await readFile(markdownIndex, 'utf8')).toBe(
      `${plainMarkdown.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );

    const plainGeneric = await cli([input, '--ci', 'generic']);
    expect(plainGeneric.code, plainGeneric.stderr).toBe(0);
    const genericIndex = path.join(dir, 'generic.md');
    const genericRun = await cli([
      input,
      '--ci',
      'generic',
      '--index',
      genericIndex,
    ]);
    expect(genericRun.code, genericRun.stderr).toBe(0);
    expect(genericRun.stderr).toBe('');
    expect(genericRun.stdout).toBe(plainGeneric.stdout);
    expect(genericRun.stdout).not.toContain('Index written');
    const genericIndexText = await readFile(genericIndex, 'utf8');
    expect(genericIndexText).toBe(
      `${plainMarkdown.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );

    const ciOut = path.join(dir, 'summary.md');
    const ciOutIndex = path.join(dir, 'ci-out-index.md');
    const ciOutRun = await cli([
      input,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--index',
      ciOutIndex,
    ]);
    expect(ciOutRun.code, ciOutRun.stderr).toBe(0);
    expect(ciOutRun.stderr).toBe('');
    expect(ciOutRun.stdout).toBe(`Index written to ${ciOutIndex}\n`);
    expect(await readFile(ciOutIndex, 'utf8')).toBe(
      `${plainMarkdown.stdout}\n## Artifacts\n\n` +
        '- ci-markdown: [summary.md](summary.md)\n',
    );
  });

  it('writes index before manifest, keeps the planned manifest link and skips manifest on later failure', async () => {
    const dir = await makeTempDir('tolkira-index-manifest-fail-');
    const input = await copyInput(dir);
    const report = path.join(dir, 'report.html');
    const manifestTarget = path.join(dir, 'manifest-target');
    await mkdir(manifestTarget);
    const index = path.join(dir, 'index.md');

    const ci = await cli([input, '--ci', 'markdown']);
    expect(ci.code, ci.stderr).toBe(0);
    const run = await cli([
      input,
      '--out',
      report,
      '--index',
      index,
      '--manifest',
      manifestTarget,
    ]);

    expect(run.code).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain(`Cannot write manifest to ${manifestTarget}`);
    expect(run.stderr).not.toContain('fail-on gate triggered');
    expect(await exists(report)).toBe(true);
    expect(await exists(index)).toBe(true);
    expect((await stat(manifestTarget)).isDirectory()).toBe(true);
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        '- report: [report.html](report.html)\n' +
        '- manifest: [manifest-target](manifest-target)\n',
    );
    expect(tmpEntries(await readdir(dir))).toEqual([]);
  });

  it('lists the summary-only manifest link in the index and the index kind in the manifest', async () => {
    const dir = await makeTempDir('tolkira-index-summary-manifest-');
    const input = await copyInput(dir);
    const email = path.join(dir, 'email.html');
    const index = path.join(dir, 'index.md');
    const manifest = path.join(dir, 'run.json');
    const ci = await cli([input, '--ci', 'markdown']);
    expect(ci.code, ci.stderr).toBe(0);

    const run = await cli([
      input,
      '--email',
      email,
      '--index',
      index,
      '--manifest',
      manifest,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      `Email written to ${email}\n` +
        `Index written to ${index}\n` +
        `Manifest written to ${manifest}\n`,
    );
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        '- email: [email.html](email.html)\n' +
        '- manifest: [run.json](run.json)\n',
    );
    const document = JSON.parse(await readFile(manifest, 'utf8')) as {
      schemaVersion: number;
      artifacts: Array<{ kind: string; path: string }>;
    };
    expect(document.schemaVersion).toBe(1);
    expect(document.artifacts).toEqual([
      { kind: 'email', path: 'email.html' },
      { kind: 'index', path: 'index.md' },
    ]);
  });

  it('keeps a hook-only failed manifest authoritative with empty failures and the index artifact', async () => {
    const dir = await makeTempDir('tolkira-index-hook-only-');
    const input = await writeHookOnlyFailed(dir, 'hook-only.ndjson');
    const index = path.join(dir, 'index.md');
    const manifest = path.join(dir, 'run.json');

    const run = await cli([input, '--index', index, '--manifest', manifest]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      `Index written to ${index}\nManifest written to ${manifest}\n`,
    );
    const summary = JSON.parse((await cli([input, '--json'])).stdout) as {
      status: string;
      counts: unknown;
    };
    const document = JSON.parse(await readFile(manifest, 'utf8')) as {
      status: string;
      counts: unknown;
      failures: unknown[];
      artifacts: Array<{ kind: string; path: string }>;
    };
    expect(document.status).toBe('failed');
    expect(document.counts).toEqual(summary.counts);
    expect(document.failures).toEqual([]);
    expect(document.artifacts).toEqual([{ kind: 'index', path: 'index.md' }]);
  });

  it('keeps report, PDF, email, history and CI bytes identical with and without index', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T10:00:00.000Z'));
    const plainDir = await makeTempDir('tolkira-index-plain-');
    const indexDir = await makeTempDir('tolkira-index-with-');
    const names = [
      'report.html',
      'run.pdf',
      'email.html',
      'history.json',
      'summary.md',
    ];

    const argvFor = (dir: string, withIndex: boolean) => [
      path.join(dir, 'input.ndjson'),
      '--out',
      path.join(dir, 'report.html'),
      '--pdf',
      path.join(dir, 'run.pdf'),
      '--email',
      path.join(dir, 'email.html'),
      '--history',
      path.join(dir, 'history.json'),
      '--ci',
      'markdown',
      '--ci-out',
      path.join(dir, 'summary.md'),
      '--manifest',
      path.join(dir, 'run.json'),
      '--json',
      ...(withIndex ? ['--index', path.join(dir, 'index.md')] : []),
    ];
    await Promise.all(
      [plainDir, indexDir].flatMap((dir) => [
        copyInput(dir),
        copyFile(historyFixture, path.join(dir, 'history.json')),
      ]),
    );

    const plain = await cli(argvFor(plainDir, false));
    const indexed = await cli(argvFor(indexDir, true));

    expect(plain.code, plain.stderr).toBe(0);
    expect(indexed.code, indexed.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(indexed.stderr).toBe('');
    expect(indexed.stdout).toBe(plain.stdout);
    expect(indexed.stdout).not.toContain('Index written');
    expect(await exists(path.join(plainDir, 'index.md'))).toBe(false);
    expect(await exists(path.join(indexDir, 'index.md'))).toBe(true);

    for (const name of names) {
      const plainBytes = await readFile(path.join(plainDir, name));
      const indexedBytes = await readFile(path.join(indexDir, name));
      expect(indexedBytes, name).toEqual(plainBytes);
    }

    const plainManifest = JSON.parse(
      await readFile(path.join(plainDir, 'run.json'), 'utf8'),
    ) as {
      artifacts: Array<{ kind: string; path: string }>;
      [key: string]: unknown;
    };
    const indexedManifest = JSON.parse(
      await readFile(path.join(indexDir, 'run.json'), 'utf8'),
    ) as {
      artifacts: Array<{ kind: string; path: string }>;
      [key: string]: unknown;
    };
    expect(Object.keys(indexedManifest)).toEqual(Object.keys(plainManifest));
    expect(indexedManifest.artifacts).toEqual([
      ...plainManifest.artifacts,
      { kind: 'index', path: 'index.md' },
    ]);
    const { artifacts: _plainArtifacts, ...plainRest } = plainManifest;
    const { artifacts: _indexedArtifacts, ...indexedRest } = indexedManifest;
    expect(indexedRest).toEqual(plainRest);

    const ciBody = await readFile(path.join(indexDir, 'summary.md'), 'utf8');
    expect(await readFile(path.join(indexDir, 'index.md'), 'utf8')).toBe(
      `${ciBody}\n## Artifacts\n\n` +
        '- report: [report.html](report.html)\n' +
        '- pdf: [run.pdf](run.pdf)\n' +
        '- email: [email.html](email.html)\n' +
        '- history: [history.json](history.json)\n' +
        '- ci-markdown: [summary.md](summary.md)\n' +
        '- manifest: [run.json](run.json)\n',
    );
  });

  it('composes --fail-on with --index, keeping index bytes and machine stdout pure', async () => {
    const dir = await makeTempDir('tolkira-index-gate-');
    const index = path.join(dir, 'index.md');
    const manifest = path.join(dir, 'run.json');
    const plainJson = await cli([legacyFailed, '--json']);
    expect(plainJson.code, plainJson.stderr).toBe(0);

    const ungated = await cli([
      legacyFailed,
      '--json',
      '--index',
      index,
      '--manifest',
      manifest,
    ]);
    expect(ungated.code, ungated.stderr).toBe(0);
    expect(ungated.stdout).toBe(plainJson.stdout);
    const ungatedIndex = await readFile(index, 'utf8');
    const ungatedManifest = JSON.parse(await readFile(manifest, 'utf8')) as {
      artifacts: Array<{ kind: string; path: string }>;
      [key: string]: unknown;
    };

    const gated = await cli([
      legacyFailed,
      '--json',
      '--index',
      index,
      '--manifest',
      manifest,
      '--fail-on',
      'failed',
    ]);

    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plainJson.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(await readFile(index, 'utf8')).toBe(ungatedIndex);
    const gatedManifest = JSON.parse(await readFile(manifest, 'utf8')) as {
      gate?: { failOn: string[]; triggered: boolean };
      artifacts: Array<{ kind: string; path: string }>;
      [key: string]: unknown;
    };
    expect(Object.keys(gatedManifest)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'gate',
      'artifacts',
      'failures',
    ]);
    expect(gatedManifest.gate).toEqual({
      failOn: ['failed'],
      triggered: true,
    });
    expect(gatedManifest.artifacts).toEqual(ungatedManifest.artifacts);
    const { gate: _gate, ...gatedRest } = gatedManifest;
    expect(gatedRest).toEqual(ungatedManifest);

    const onlyIndex = path.join(dir, 'only.md');
    const only = await cli([
      legacyFailed,
      '--index',
      onlyIndex,
      '--fail-on',
      'failed',
    ]);
    expect(only.code).toBe(3);
    expect(only.stdout).toBe(`Index written to ${onlyIndex}\n`);
    expect(only.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(await exists(onlyIndex)).toBe(true);
  });

  it('keeps an existing index intact on earlier failure and replaces it atomically', async () => {
    const dir = await makeTempDir('tolkira-index-atomic-');
    const input = await copyInput(dir);
    const reportTarget = path.join(dir, 'report-target');
    await mkdir(reportTarget);
    const index = path.join(dir, 'index.md');
    await writeFile(index, 'old index', 'utf8');
    const manifest = path.join(dir, 'run.json');

    const failed = await cli([
      input,
      '--out',
      reportTarget,
      '--index',
      index,
      '--manifest',
      manifest,
      '--json',
    ]);

    expect(failed.code).toBe(1);
    expect(failed.stdout).toBe('');
    expect(failed.stderr).toContain(`Cannot write report to ${reportTarget}`);
    expect(await readFile(index, 'utf8')).toBe('old index');
    expect(await exists(manifest)).toBe(false);
    expect(tmpEntries(await readdir(dir))).toEqual([]);

    const replaced = await cli([input, '--index', index]);
    expect(replaced.code, replaced.stderr).toBe(0);
    expect(await readFile(index, 'utf8')).not.toBe('old index');
    expect(tmpEntries(await readdir(dir))).toEqual([]);
  });

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    'keeps an existing index intact when the index write itself fails in a read-only directory',
    async () => {
      const dir = await makeTempDir('tolkira-index-readonly-');
      const input = await copyInput(dir);
      const report = path.join(dir, 'report.html');
      const locked = path.join(dir, 'locked');
      await mkdir(locked);
      const index = path.join(locked, 'index.md');
      await writeFile(index, 'old index', 'utf8');
      const manifest = path.join(dir, 'run.json');
      await chmod(locked, 0o555);

      try {
        const run = await cli([
          input,
          '--out',
          report,
          '--index',
          index,
          '--manifest',
          manifest,
        ]);

        expect(run.code).toBe(1);
        expect(run.stdout).toBe('');
        expect(run.stderr).toContain(`Cannot write index to ${index} (`);
        expect(run.stderr).not.toContain('fail-on gate triggered');
        expect(await exists(report)).toBe(true);
        expect(await readFile(index, 'utf8')).toBe('old index');
        expect(await exists(manifest)).toBe(false);
        expect(tmpEntries(await readdir(locked))).toEqual([]);
      } finally {
        await chmod(locked, 0o755);
      }
    },
  );

  it('fails cleanly when writing index fails, preserves earlier outputs and skips manifest/stdout', async () => {
    const dir = await makeTempDir('tolkira-index-write-fail-');
    await copyInput(dir);
    const history = path.join(dir, 'history.json');
    await copyFile(historyFixture, history);
    const report = path.join(dir, 'report.html');
    const ciOut = path.join(dir, 'summary.md');
    const email = path.join(dir, 'email.html');
    const indexTarget = path.join(dir, 'index-target');
    await mkdir(indexTarget);
    const manifest = path.join(dir, 'run.json');

    const run = await cli([
      legacyFailed,
      '--out',
      report,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--email',
      email,
      '--history',
      history,
      '--index',
      indexTarget,
      '--manifest',
      manifest,
      '--json',
      '--fail-on',
      'failed',
    ]);

    expect(run.code).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).not.toContain('fail-on gate triggered');
    const message = firstLine(run.stderr);
    expect(message).toMatch(
      new RegExp(
        `^tolkira: Cannot write index to ${indexTarget.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: \\([A-Z0-9]+\\))?$`,
      ),
    );
    expect(message).not.toContain('.tmp');
    expect(run.stderr).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    );
    for (const file of [report, ciOut, email, history]) {
      expect(await exists(file), file).toBe(true);
    }
    expect(await exists(manifest)).toBe(false);
    expect((await stat(indexTarget)).isDirectory()).toBe(true);
    expect(tmpEntries(await readdir(dir))).toEqual([]);
  });

  it.skipIf(process.platform === 'win32')(
    'one-lines the requested target and leaves no temp or partial file on index write failure',
    async () => {
      const dir = await makeTempDir('tolkira-index-oneline-');
      const input = await copyInput(dir);
      const indexTarget = path.join(dir, 'index target\nbad');
      await mkdir(indexTarget);

      const run = await cli([input, '--index', indexTarget]);

      expect(run.code).toBe(1);
      expect(run.stdout).toBe('');
      const lines = run.stderr.trimEnd().split('\n');
      expect(lines).toHaveLength(1);
      const sanitizedTarget = path.join(dir, 'index target bad');
      expect(lines[0]).toMatch(
        new RegExp(
          `^tolkira: Cannot write index to ${sanitizedTarget.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: \\([A-Z0-9]+\\))?$`,
        ),
      );
      expect(lines[0]).not.toContain('.tmp');
      expect(lines[0]).not.toMatch(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
      );
      expect((await readdir(dir)).sort()).toEqual([
        'index target\nbad',
        'input.ndjson',
      ]);
    },
  );

  it.skipIf(process.platform === 'win32')(
    'writes the index owner-only (0600) on POSIX even when replacing an existing file',
    async () => {
      const dir = await makeTempDir('tolkira-index-mode-');
      const input = await copyInput(dir);
      const index = path.join(dir, 'index.md');
      await writeFile(index, 'old', { encoding: 'utf8', mode: 0o644 });

      const run = await cli([input, '--index', index]);

      expect(run.code, run.stderr).toBe(0);
      const snapshot = await snapshotFile(index);
      expect(snapshot.mode & 0o777).toBe(0o600);
      expect(snapshot.text).not.toBe('old');
    },
  );

  it('is deterministic across repeated runs and temporary directories without cwd or timestamps', async () => {
    const firstDir = await makeTempDir('tolkira-index-det-a-');
    const secondDir = await makeTempDir('tolkira-index-det-b-');
    const runIn = async (dir: string) => {
      const input = await copyInput(dir);
      const report = path.join(dir, 'report.html');
      const index = path.join(dir, 'index.md');
      const result = await cli([input, '--out', report, '--index', index]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      return { index, text: await readFile(index, 'utf8') };
    };

    const first = await runIn(firstDir);
    const second = await runIn(secondDir);
    const repeated = await runIn(firstDir);

    expect(first.text).toBe(second.text);
    expect(repeated.text).toBe(first.text);
    expect(first.text).not.toContain(firstDir);
    expect(first.text).not.toContain(secondDir);
    expect(first.text).not.toContain(process.cwd());
    expect(first.text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    expect(first.text.split('\n')).toContain(
      '- report: [report.html](report.html)',
    );
  });
});

describe('--index with baseline and details', () => {
  it('embeds the same Markdown CI body with baseline named lists', async () => {
    const dir = await makeTempDir('tolkira-index-baseline-');
    const current = await writeLegacyRun(dir, 'current.json', mixedFeatures());
    const baseline = await writeText(
      dir,
      'baseline.json',
      JSON.stringify(mixedBaseline(), null, 2),
    );
    const index = path.join(dir, 'index.md');
    const ci = await cli([current, '--ci', 'markdown', '--baseline', baseline]);
    expect(ci.code, ci.stderr).toBe(0);
    expect(ci.stderr).toBe('');
    expect(ci.stdout).toContain('Baseline: ');
    expect(ci.stdout).toContain('### New failures');
    expect(ci.stdout).toContain('### Fixed');

    const run = await cli([current, '--baseline', baseline, '--index', index]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(`Index written to ${index}\n`);
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );
  });

  it('accepts --details with --index and embeds the detail lines and --title heading', async () => {
    const dir = await makeTempDir('tolkira-index-details-');
    const input = await writeEnvelopes(
      dir,
      'retries.ndjson',
      messagesEnvelopes({
        uri: 'features/retries.feature',
        featureName: 'Retries',
        scenarios: [
          {
            id: 'retried',
            name: 'retried failure',
            pickleLocation: { line: 6, column: 3 },
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom again' },
            ],
          },
        ],
      }),
    );
    const index = path.join(dir, 'detail-index.md');
    const args = ['--details', '--title', 'Detail index'];
    const ci = await cli([input, '--ci', 'markdown', ...args]);
    expect(ci.code, ci.stderr).toBe(0);
    expect(ci.stderr).toBe('');
    expect(ci.stdout).toContain('## Detail index');
    expect(ci.stdout).toContain(
      'Retries: 1 retried scenario · 0 flagged flaky',
    );

    const run = await cli([input, '--index', index, ...args]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(`Index written to ${index}\n`);
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );
  });

  it('embeds the count-only Warnings line under details without leaking skipped paths', async () => {
    const dir = await makeTempDir('tolkira-index-skipped-');
    const outside = await makeTempDir('tolkira-index-outside-');
    const secret = path.join(outside, 'secret.png');
    await writeFile(secret, 'outside secret must not be read', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'secret.png', contentType: 'image/png', path: secret },
    ]);
    const index = path.join(dir, 'index.md');
    const ci = await cli([input, '--ci', 'markdown', '--details']);
    expect(ci.code, ci.stderr).toBe(0);
    expect(ci.stdout).toContain('Warnings: 1 skipped attachment');

    const run = await cli([input, '--index', index, '--details']);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const text = await readFile(index, 'utf8');
    expect(text).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        'No file artifacts were written before this index.\n',
    );
    expect(text).toContain('Warnings: 1 skipped attachment');
    expect(text).not.toContain('secret.png');
    expect(text).not.toContain(outside);
  });

  it('composes --details with --out, --history and --index', async () => {
    const dir = await makeTempDir('tolkira-index-history-details-');
    const input = await writeEnvelopes(
      dir,
      'retries.ndjson',
      messagesEnvelopes({
        uri: 'features/retries.feature',
        featureName: 'Retries',
        scenarios: [
          {
            id: 'retried',
            name: 'retried failure',
            pickleLocation: { line: 6, column: 3 },
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom again' },
            ],
          },
        ],
      }),
    );
    const history = path.join(dir, 'history.json');
    await copyFile(historyFixture, history);
    const report = path.join(dir, 'report.html');
    const index = path.join(dir, 'index.md');
    const ci = await cli([input, '--ci', 'markdown', '--details']);
    expect(ci.code, ci.stderr).toBe(0);

    const run = await cli([
      input,
      '--out',
      report,
      '--history',
      history,
      '--details',
      '--index',
      index,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      `Report written to ${report}\nIndex written to ${index}\n`,
    );
    expect(await exists(report)).toBe(true);
    expect(await readFile(index, 'utf8')).toBe(
      `${ci.stdout}\n## Artifacts\n\n` +
        '- report: [report.html](report.html)\n' +
        '- history: [history.json](history.json)\n',
    );
    const stored = JSON.parse(await readFile(history, 'utf8')) as {
      runs: unknown[];
    };
    expect(stored.runs).toHaveLength(3);
  });
});
