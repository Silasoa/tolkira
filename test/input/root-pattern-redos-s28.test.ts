import { readFileSync } from 'node:fs';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parsePlaywrightJson,
  type PlaywrightParseResult,
} from '../../src/input/playwright.js';

const playwrightSource = readFileSync(
  new URL('../../src/input/playwright/paths.ts', import.meta.url),
  'utf8',
);
const TRAILING_SEPARATOR_PATTERN = String.raw`/[\\/]+$/`;
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-root-pattern-'));
  tempDirs.push(dir);
  return dir;
}

function functionSource(name: string): string {
  const start = playwrightSource.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`missing function ${name}`);
  let depth = 0;
  for (let index = start; index < playwrightSource.length; index += 1) {
    const char = playwrightSource.charAt(index);
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return playwrightSource.slice(start, index + 1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

type RootPattern = (root: string) => RegExp | undefined;

function functionJavaScript(name: string): string {
  return functionSource(name)
    .replaceAll(/:\s*string/g, '')
    .replaceAll(/:\s*RegExp\s*\|\s*undefined/g, '');
}

// oxlint-disable-next-line typescript/no-implied-eval -- unit-tests the actual extracted private rootPattern source without widening the public module surface
const rootPattern = new Function(
  `${functionJavaScript('escapeRegExp')}\n${functionJavaScript('rootPattern')}\nreturn rootPattern;`,
)() as RootPattern;

function parseMessages(result: PlaywrightParseResult): string {
  return result.envelopes
    .flatMap((envelope) => {
      const message = envelope.testStepFinished?.testStepResult?.message;
      return typeof message === 'string' ? [message] : [];
    })
    .join('\n');
}

function errorReport(message: string): unknown {
  return {
    config: {
      version: '1.65.0',
      configFile: 'playwright.config.ts',
      rootDir: 'tests',
      projects: [],
    },
    errors: [{ message }],
    stats: {
      startTime: '2026-11-18T18:30:00.000Z',
      duration: 1,
      expected: 0,
      unexpected: 0,
      flaky: 0,
      skipped: 0,
    },
  };
}

describe('S28 Playwright root pattern linear-time fix (CodeQL #102)', () => {
  it('strips trailing root separators without a quantified regex (linear loop required)', () => {
    const body = functionSource('rootPattern');

    expect(body).not.toContain(TRAILING_SEPARATOR_PATTERN);
    expect(body).not.toContain(`replace(${TRAILING_SEPARATOR_PATTERN}`);
    expect(body).toContain('root');
  });

  it('keeps trailing /, \\ and mixed separator runs equivalent to the bare root (guard)', () => {
    const roots: Array<[string, string[]]> = [
      [
        '/tmp/project',
        [
          '/tmp/project/',
          '/tmp/project\\',
          '/tmp/project//\\',
          '/tmp/project\\//',
        ],
      ],
      [
        'C:\\Users\\tolkira\\project',
        [
          'C:\\Users\\tolkira\\project/',
          'C:\\Users\\tolkira\\project\\',
          'C:\\Users\\tolkira\\project/\\/',
          'C:\\Users\\tolkira\\project\\\\',
        ],
      ],
    ];

    for (const [base, variants] of roots) {
      const expected = rootPattern(base);
      expect(expected).toBeInstanceOf(RegExp);
      for (const variant of variants) {
        const pattern = rootPattern(variant);
        expect(pattern?.source).toBe(expected?.source);
        expect(pattern?.flags).toBe(expected?.flags);
        expect(pattern?.test(`${base}/child.spec.ts`)).toBe(true);
        expect(`${base}/child.spec.ts`.replace(pattern ?? /never/, '')).toBe(
          'child.spec.ts',
        );
        expect(`${base}\\child.spec.ts`.replace(pattern ?? /never/, '')).toBe(
          'child.spec.ts',
        );
      }
    }
  });

  it('returns undefined for separator-only roots and keeps C:\\ trimming (guard)', () => {
    for (const root of [
      '/',
      '\\',
      '//',
      '\\\\',
      '/\\/',
      '\\/\\',
      '///\\\\\\',
    ]) {
      expect(rootPattern(root)).toBeUndefined();
    }

    const drive = rootPattern('C:\\');
    expect(drive).toBeInstanceOf(RegExp);
    expect(rootPattern('C:\\\\')?.source).toBe(drive?.source);
    expect(rootPattern('C:/\\')?.flags).toBe(drive?.flags);
    expect('C:\\Users\\tolkira\\a.spec.ts'.replace(drive ?? /never/, '')).toBe(
      'Users\\tolkira\\a.spec.ts',
    );
    expect('c:/Users/tolkira/a.spec.ts'.replace(drive ?? /never/, '')).toBe(
      'Users/tolkira/a.spec.ts',
    );
  });

  it('scrubs error messages against real and mixed-slash input roots (guard)', async () => {
    const dir = await tempDir();
    const inputDir = await realpath(dir);
    const mixedRoot = inputDir.replaceAll('\\', '/');
    const report = errorReport(
      `Error: failure at ${inputDir}/nested/a.spec.ts and ${mixedRoot}/nested/b.spec.ts`,
    );
    const file = path.join(dir, 'report.json');
    await writeFile(file, `${JSON.stringify(report)}\n`, 'utf8');

    const message = parseMessages(await parsePlaywrightJson(report, file));

    expect(message).not.toContain(inputDir);
    expect(message).not.toContain(mixedRoot);
    expect(message).toContain('nested/a.spec.ts');
    expect(message).toContain('nested/b.spec.ts');
  });

  it(
    'strips a 50,000-separator non-trailing root run within 5s (guard)',
    { timeout: 10_000 },
    () => {
      const root = `a${'/'.repeat(50_000)}x`;
      const start = performance.now();
      const pattern = rootPattern(root);
      const elapsed = performance.now() - start;

      expect(elapsed).toBeLessThan(5_000);
      expect(pattern).toBeInstanceOf(RegExp);
    },
  );
});
