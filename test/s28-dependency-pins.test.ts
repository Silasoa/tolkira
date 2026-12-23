import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { renderReport } from '../src/index.js';
import { renderDescription } from '../src/render/markdown.js';
import { createTranslator } from '../src/render/i18n.js';
import { messagesEnvelopes, writeEnvelopes } from './details-fixtures.js';

const rootDir = path.resolve(import.meta.dirname, '..');
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

function readJson(relative: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(path.join(rootDir, relative), 'utf8'),
  ) as Record<string, unknown>;
}

const EXPECTED_15_2_1_INTEGRITY =
  'sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==';

interface LockEntry {
  version?: string;
  resolved?: string;
  integrity?: string;
  dependencies?: Record<string, string>;
}

describe('S28 markdown-it 15.2.1 manifest and lockfile pins (29.1d)', () => {
  it('pins markdown-it range to ^15.2.1 in package.json and lockfile root', () => {
    const pkg = readJson('package.json') as {
      dependencies?: Record<string, string>;
    };
    const lock = readJson('package-lock.json') as {
      packages: Record<
        string,
        LockEntry & { dependencies?: Record<string, string> }
      >;
    };

    expect(pkg.dependencies?.['markdown-it']).toBe('^15.2.1');
    expect(lock.packages['']?.dependencies?.['markdown-it']).toBe('^15.2.1');
  });

  it('pins lockfile node_modules/markdown-it to exact 15.2.1 with verified integrity and resolved URL', () => {
    const lock = readJson('package-lock.json') as {
      packages: Record<string, LockEntry>;
    };
    const entry = lock.packages['node_modules/markdown-it'];

    expect(entry?.version).toBe('15.2.1');
    expect(typeof entry?.resolved).toBe('string');
    expect((entry?.resolved ?? '').length).toBeGreaterThan(0);
    expect(entry?.integrity).toBe(EXPECTED_15_2_1_INTEGRITY);
  });

  it('keeps markdown-it transitive dependency specs unchanged from upstream metadata (guard)', () => {
    const lock = readJson('package-lock.json') as {
      packages: Record<string, LockEntry>;
    };
    const entry = lock.packages['node_modules/markdown-it'];

    // Verified via `npm view markdown-it@15.2.1 dependencies` on 2026-12-24.
    expect(entry?.dependencies).toEqual({
      argparse: '^3.0.4',
      entities: '^8.1.0',
      'linkify-it': '^6.1.2',
      mdurl: '^2.1.0',
      'punycode.js': '^2.3.1',
      'uc.micro': '^3.0.0',
    });
  });
});

describe('S28 markdown-it ReDoS and output-safety guards (29.1e)', () => {
  const translator = createTranslator('en');
  const suffix =
    '\n\n<script>alert(1)</script> <b>bold</b> ![alt](https://evil.example/x.png)';
  const payloads: Array<[string, string]> = [
    [
      '10k nested image openers',
      '!['.repeat(10_000) + 'a'.repeat(50) + ']'.repeat(10_000),
    ],
    [
      '10k nested brackets with multiline text',
      '['.repeat(10_000) + 'x\n'.repeat(2_000) + ']'.repeat(10_000),
    ],
    [
      'bounded shortcut-reference nested-image pattern',
      '!['.repeat(50) +
        '['.repeat(49) +
        'a\n'.repeat(20_000) +
        ']'.repeat(49) +
        '](u)'.repeat(50) +
        '\n\n[a]: /',
    ],
  ];

  for (const [label, basePayload] of payloads) {
    it(
      `renderDescription completes within 5s with bounded alt-only escaped output: ${label}`,
      { timeout: 10_000 },
      () => {
        const input = basePayload + suffix;
        const start = performance.now();
        const out = renderDescription(input, translator);
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(5_000);
        expect(out.length).toBeLessThan(input.length * 4 + 50_000);
        expect(out).not.toContain('<img');
        expect(out).not.toContain('src=');
        expect(out).not.toContain('https://evil.example/x.png');
        expect(out).toContain('alt');
        expect(out).not.toContain('<script>');
        expect(out).toContain('&lt;script&gt;');
        expect(out).not.toContain('<b>');
        expect(out).toContain('&lt;b&gt;');
      },
    );

    it(
      `renderReport feature description completes within 5s with escaped alt-only output: ${label}`,
      { timeout: 10_000 },
      async () => {
        const description = basePayload + suffix;
        const envelopes = messagesEnvelopes({
          uri: 'features/redos-guard.feature',
          featureName: 'ReDoS guard feature',
          scenarios: [
            {
              id: 'redos-guard',
              name: 'redos scenario',
              attempts: [{ status: 'PASSED' }],
            },
          ],
        });
        const feature = envelopes.find((e) => e.gherkinDocument)
          ?.gherkinDocument?.feature;
        if (!feature) throw new Error('feature envelope missing');
        feature.description = description;

        const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-s28-redos-'));
        tempDirs.push(dir);
        const file = await writeEnvelopes(dir, 'redos.ndjson', envelopes);

        const start = performance.now();
        const html = await renderReport(file);
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(5_000);
        expect(html.length).toBeLessThan(inputBound(description));
        expect(html).not.toContain('https://evil.example/x.png');
        expect(html).not.toContain('<script>alert(1)</script>');
        expect(html).toContain('&lt;script&gt;');
        expect(html).not.toContain('<b>bold</b>');
      },
    );
  }
});

function inputBound(description: string): number {
  return description.length * 4 + 250_000;
}
