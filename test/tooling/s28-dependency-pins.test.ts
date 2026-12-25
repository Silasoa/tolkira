import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { renderReport } from '../../src/index.js';
import { renderDescription } from '../../src/render/markdown.js';
import { createTranslator } from '../../src/render/i18n.js';
import {
  messagesEnvelopes,
  writeEnvelopes,
} from '../helpers/details-fixtures.js';

const rootDir = path.resolve(import.meta.dirname, '..', '..');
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

// Verified via `npm view <pkg>@<version> dist.tarball dist.integrity` on 2026-12-24.
const EXPECTED_FAST_XML_PARSER_INTEGRITY =
  'sha512-41m7UgssYJpDLS/25I6IS+4ESRp3Qc4MJUKhTKM/nRw9mBvSvu+/VkwAFW7rSrpMNF9ZrEZC3zcZMf7wsgd65Q==';
const EXPECTED_FAST_XML_BUILDER_INTEGRITY =
  'sha512-BKUAe8H4sxOXpBILAojILqaAyQnqHvBRajhRAO+in9Qojq/4Moq4X3r8e29XcU+0rbyohDkflx7K4QZHtB9gpg==';
const EXPECTED_IS_UNSAFE_INTEGRITY =
  'sha512-H9vAIRrT2wGRwuNu3aj9L7RbsMfNT5tFa0UdnXs+hEedXa6Ai8WiXlqdeRsp6KMrH111S+NwyBlYEwDpSgXhlQ==';
const EXPECTED_XML_NAMING_INTEGRITY =
  'sha512-EJ9yNAfjrIz2z7chbVlj4CD3HkPxXNPD6U6LzhKEfIFlRmEHtl7CN6C0qdPGL4hplTuj2wePPgIZN8aklE/2Og==';
const EXPECTED_FAST_CHECK_INTEGRITY =
  'sha512-QhqzI5HwDBlYie0+RelgFvb/M8vadSaq23nAGsVU8KDYrVAog+2xMJ7OOLLhQEsCR4hjQ+UMSNMXaBBnKjZ7fA==';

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

describe('0.9.1 dependency pins for fast-xml-parser, its transitive packages and fast-check', () => {
  it('pins fast-xml-parser range to ^5.12.2 in package.json and lockfile root', () => {
    const pkg = readJson('package.json') as {
      dependencies?: Record<string, string>;
    };
    const lock = readJson('package-lock.json') as {
      packages: Record<string, LockEntry>;
    };

    expect(pkg.dependencies?.['fast-xml-parser']).toBe('^5.12.2');
    expect(lock.packages['']?.dependencies?.['fast-xml-parser']).toBe(
      '^5.12.2',
    );
  });

  it('pins lockfile node_modules/fast-xml-parser to exact 5.12.2 with verified integrity and resolved URL', () => {
    const lock = readJson('package-lock.json') as {
      packages: Record<string, LockEntry>;
    };
    const entry = lock.packages['node_modules/fast-xml-parser'];

    expect(entry?.version).toBe('5.12.2');
    expect(entry?.resolved).toBe(
      'https://registry.npmjs.org/fast-xml-parser/-/fast-xml-parser-5.12.2.tgz',
    );
    expect(entry?.integrity).toBe(EXPECTED_FAST_XML_PARSER_INTEGRITY);
  });

  it('pins fast-xml-parser transitive lock entries with verified integrities and resolved URLs', () => {
    const lock = readJson('package-lock.json') as {
      packages: Record<string, LockEntry>;
    };
    const expected = [
      [
        'node_modules/fast-xml-builder',
        '1.3.4',
        'https://registry.npmjs.org/fast-xml-builder/-/fast-xml-builder-1.3.4.tgz',
        EXPECTED_FAST_XML_BUILDER_INTEGRITY,
      ],
      [
        'node_modules/is-unsafe',
        '2.0.4',
        'https://registry.npmjs.org/is-unsafe/-/is-unsafe-2.0.4.tgz',
        EXPECTED_IS_UNSAFE_INTEGRITY,
      ],
      [
        'node_modules/xml-naming',
        '0.3.1',
        'https://registry.npmjs.org/xml-naming/-/xml-naming-0.3.1.tgz',
        EXPECTED_XML_NAMING_INTEGRITY,
      ],
    ] as const;

    for (const [entryPath, version, resolved, integrity] of expected) {
      const entry = lock.packages[entryPath];
      expect(entry?.version, entryPath).toBe(version);
      expect(entry?.resolved, entryPath).toBe(resolved);
      expect(entry?.integrity, entryPath).toBe(integrity);
    }
  });

  it('pins fast-check to exact 5.0.1 in package.json, lockfile root and lockfile entry with verified integrity and resolved URL', () => {
    const pkg = readJson('package.json') as {
      devDependencies?: Record<string, string>;
    };
    const lock = readJson('package-lock.json') as {
      packages: Record<
        string,
        LockEntry & { devDependencies?: Record<string, string> }
      >;
    };

    expect(pkg.devDependencies?.['fast-check']).toBe('5.0.1');
    expect(lock.packages['']?.devDependencies?.['fast-check']).toBe('5.0.1');
    const entry = lock.packages['node_modules/fast-check'];
    expect(entry?.version).toBe('5.0.1');
    expect(entry?.resolved).toBe(
      'https://registry.npmjs.org/fast-check/-/fast-check-5.0.1.tgz',
    );
    expect(entry?.integrity).toBe(EXPECTED_FAST_CHECK_INTEGRITY);
  });

  it('keeps package-lock.json lockfileVersion at 3', () => {
    const lock = readJson('package-lock.json') as { lockfileVersion?: number };

    expect(lock.lockfileVersion).toBe(3);
  });
});

describe('0.9.1 WebKit timeout contract guard', () => {
  const stripComments = (code: string): string =>
    code
      .replaceAll(/\/\*[\s\S]*?\*\//g, '')
      .replaceAll(/(^|[^:])\/\/.*$/gm, '$1');

  it('keeps playwright.config.ts free of global timeout overrides and browser projects unchanged', () => {
    const config = stripComments(
      readFileSync(path.join(rootDir, 'playwright.config.ts'), 'utf8'),
    );

    expect(config).not.toMatch(/\btimeout\s*:/);
    expect(config).not.toMatch(/\bactionTimeout\s*:/);
    expect(config).not.toMatch(/\bnavigationTimeout\s*:/);
    expect(config).toContain('retries: process.env.CI ? 1 : 0');
    for (const project of ['chromium', 'firefox', 'webkit']) {
      expect(config, project).toContain(`name: '${project}'`);
    }
  });

  it('scopes the WebKit 120s timeout to the ANSI byte-boundary test and keeps its assertions', () => {
    const source = readFileSync(
      path.join(rootDir, 'test/e2e/parity-metadata.spec.ts'),
      'utf8',
    );
    const marker = "test('falls back above the ANSI byte boundary'";
    const start = source.indexOf(marker);
    expect(start, marker).toBeGreaterThanOrEqual(0);
    const next = source.indexOf('\ntest(', start + marker.length);
    const block = source.slice(start, next === -1 ? undefined : next);
    const code = stripComments(block);

    expect(code).toContain('async ({ page }, testInfo) =>');
    expect(code).toContain("testInfo.project.name === 'webkit'");
    expect(code).toContain('test.setTimeout(120_000)');
    expect(block).toContain('docs/BACKLOG.md');
    expect(code).toContain('boundary-262144.log');
    expect(code).toContain('boundary-262145.log');
    expect(code).toContain("await limit.locator('summary').click();");
    expect(code).toContain("await over.locator('summary').click();");
    expect(code).toContain(
      "await expect(limit.locator('pre span').first()).toBeVisible();",
    );
    expect(code).toContain(
      "expect(await over.locator('pre span').count()).toBe(0);",
    );
    expect(code).toContain(
      "await expect(over.locator('pre')).toContainText('xxxx');",
    );
  });
});
