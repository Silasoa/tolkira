import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRunManifest, serializeRunManifest } from '../src/artifacts.js';
import { formatMarkdownSummary } from '../src/ci.js';
import { runCli } from '../src/cli.js';
import { renderEmail } from '../src/email.js';
import {
  appendHistory,
  buildHistoryRun,
  summarizeReport,
  writeHistory,
} from '../src/index.js';
import { messagesFixture } from './fixtures.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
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

describe('unchanged machine and agent surfaces', () => {
  it('keeps summary JSON, CI, email, manifest and history bytes unchanged', async () => {
    const summary = await summarizeReport(messagesFixture('screenshot.ndjson'));
    const json = `${JSON.stringify(summary, null, 2)}\n`;
    const ci = formatMarkdownSummary(summary);
    const email = renderEmail(summary, {
      now: new Date('2026-01-01T00:00:00.000Z'),
    });
    const manifest = serializeRunManifest(
      buildRunManifest(summary, 0, [], 'run.json'),
    );
    const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-surfaces-'));
    tempDirs.push(dir);
    const historyFile = path.join(dir, 'history.json');
    await writeHistory(
      historyFile,
      appendHistory(
        [],
        buildHistoryRun(
          summary,
          'Parity',
          new Date('2026-01-01T00:00:00.000Z'),
        ),
      ),
    );
    const history = await readFile(historyFile, 'utf8');

    expect(Buffer.byteLength(json, 'utf8')).toBe(1519);
    expect(sha256(json)).toBe(
      '09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8',
    );
    expect(sha256(ci)).toBe(
      '640af92da29ec892697d3eb3326ac54abfd17e14e37719b19d76a4e821ea3524',
    );
    expect(sha256(email)).toBe(
      '181a24b5bd5e9a79360c586000eceb5ac3b030786a82439669344c73cc3f0f17',
    );
    expect(sha256(manifest)).toBe(
      '1c81920dc1bff9055295e585364fa70edf6e9ccfbc5a900e1eaf55f1ff70b721',
    );
    expect(sha256(history)).toBe(
      '25b0d65a4d88d4b72086ddc602ecab4855919a2dd4a94f25dc4179950e6c3416',
    );
  });

  it('keeps --help, --version and --capabilities bytes unchanged', async () => {
    const rows = [
      [
        ['--help'],
        2142,
        '3ffd226593a548b91549bb53fd9876143ccc751a5fc06015d76831a1450847c2',
      ],
      [
        ['--version'],
        6,
        '902311c7bb38fa1658ff403def6158ee7378fe9d6e2e284fa1c38735c31bd30b',
      ],
      [
        ['--capabilities'],
        1318,
        'c62c4bc9c16707a4daa84fd34454248367d0d8548f375529b9d373f2b4fcc28a',
      ],
    ] as const;

    for (const [argv, bytes, hash] of rows) {
      const result = await cli([...argv]);
      expect(result.code, JSON.stringify(argv)).toBe(0);
      expect(result.stderr, JSON.stringify(argv)).toBe('');
      expect(Buffer.byteLength(result.stdout, 'utf8')).toBe(bytes);
      expect(sha256(result.stdout)).toBe(hash);
    }
  });
});

describe('unchanged public surface and dependencies', () => {
  it('keeps the public runtime export list unchanged', async () => {
    expect(Object.keys(await import('../src/index.js')).sort()).toEqual([
      'CucumberHtmlStream',
      'HISTORY_LIMIT',
      'HISTORY_LIMIT_MAX',
      'HISTORY_MAX_BYTES',
      'HISTORY_MAX_ID',
      'HISTORY_MAX_TITLE',
      'HISTORY_SCHEMA_VERSION',
      'HISTORY_SCHEMA_VERSION_MAX',
      'SUMMARY_SCHEMA_VERSION',
      'appendHistory',
      'buildHistoryRun',
      'generateReport',
      'phase',
      'readHistory',
      'renderEmail',
      'renderPdf',
      'renderReport',
      'summarizeReport',
      'version',
      'writeHistory',
    ]);
  });

  it('keeps runtime and peer dependency declarations unchanged', () => {
    const pkg = JSON.parse(
      readFileSync(path.join(repoRoot, 'package.json'), 'utf8'),
    ) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
      optionalDependencies?: Record<string, string>;
    };

    expect(pkg.dependencies).toEqual({
      '@cucumber/messages': '^35.0.0',
      'fast-xml-parser': '^5.12.1',
      'markdown-it': '^15.0.3',
    });
    expect(pkg.peerDependencies).toEqual({ 'playwright-core': '^1.65.0' });
    expect(pkg.peerDependenciesMeta).toEqual({
      'playwright-core': { optional: true },
    });
    expect(pkg.optionalDependencies).toBeUndefined();
  });

  it('keeps the built public declarations unchanged', (context) => {
    const distIndex = path.join(repoRoot, 'dist', 'index.d.ts');
    if (!existsSync(distIndex)) {
      context.skip('dist is not built; run npm run build');
      return;
    }

    expect(sha256(readFileSync(distIndex))).toBe(
      '24f07109c7beb01f1e9b7a70672d7602a783dc4b5177dc783063036aaf902f66',
    );
  });
});
