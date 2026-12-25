import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('unchanged public surface and dependencies', () => {
  it('keeps the public runtime export list unchanged', async () => {
    expect(Object.keys(await import('../../src/index.js')).sort()).toEqual([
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
      'fast-xml-parser': '^5.12.2',
      'markdown-it': '^15.2.1',
    });
    expect(pkg.peerDependencies).toEqual({
      'playwright-core': '^1.65.0 || ^1.66.0',
    });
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
      '1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d',
    );
  });
});
