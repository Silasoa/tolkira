import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  parsePlaywrightJson,
  type PlaywrightJsonOptions,
  type PlaywrightParseResult,
} from '../../src/input/playwright.js';

const MODULE_NAMES = [
  'attachments',
  'paths',
  'plan',
  'types',
  'validate',
] as const;

const EXPECTED_FILES = [
  'attachments.ts',
  'paths.ts',
  'plan.ts',
  'types.ts',
  'validate.ts',
];

const LINE_LIMIT = 600;
const TRAILING_SEPARATOR_PATTERN = String.raw`/[\\/]+$/`;

const entryUrl = new URL('../../src/input/playwright.ts', import.meta.url);
const directoryUrl = new URL('../../src/input/playwright/', import.meta.url);

const optionProbe: PlaywrightJsonOptions = { idPrefix: 'probe' };
const resultProbe: PlaywrightParseResult = {
  envelopes: [],
  skippedAttachments: 0,
};

function moduleUrl(name: (typeof MODULE_NAMES)[number]): URL {
  return new URL(`../../src/input/playwright/${name}.ts`, import.meta.url);
}

function sourceOf(url: URL): string {
  return readFileSync(url, 'utf8');
}

function countLines(text: string): number {
  if (text.length === 0) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}

function functionSource(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`missing function ${name}`);
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

function definesFunction(source: string, name: string): boolean {
  return new RegExp(`\\b(?:(?:async\\s+)?function|const)\\s+${name}\\b`).test(
    source,
  );
}

describe('Playwright adapter split', () => {
  it('adds the five internal modules under src/input/playwright/', () => {
    for (const name of MODULE_NAMES) {
      expect(
        existsSync(moduleUrl(name)),
        `src/input/playwright/${name}.ts exists`,
      ).toBe(true);
    }
  });

  it('contains exactly the five split modules in src/input/playwright/', () => {
    expect(readdirSync(directoryUrl).sort()).toEqual(EXPECTED_FILES);
  });

  it('keeps every split module and the entry within 600 physical lines', () => {
    const files: Array<[string, URL]> = [
      ...MODULE_NAMES.map((name): [string, URL] => [
        `src/input/playwright/${name}.ts`,
        moduleUrl(name),
      ]),
      ['src/input/playwright.ts', entryUrl],
    ];
    for (const [label, url] of files) {
      expect(
        countLines(sourceOf(url)),
        `${label} <= ${LINE_LIMIT} lines`,
      ).toBeLessThanOrEqual(LINE_LIMIT);
    }
  });

  it('keeps parsePlaywrightJson and the option/result types on the entry', () => {
    expect(typeof parsePlaywrightJson).toBe('function');
    expect(optionProbe.idPrefix).toBe('probe');
    expect(resultProbe.envelopes).toEqual([]);

    const entrySource = sourceOf(entryUrl);
    expect(entrySource).toMatch(
      /\bexport\s+(?:async\s+)?function\s+parsePlaywrightJson\b/,
    );
    expect(entrySource).toMatch(/from\s+['"]\.\/playwright\//);

    const typesSource = sourceOf(moduleUrl('types'));
    for (const name of ['PlaywrightJsonOptions', 'PlaywrightParseResult']) {
      expect(typesSource, `types.ts exports ${name}`).toMatch(
        new RegExp(`\\bexport\\s+(?:interface|type)\\s+${name}\\b`),
      );
      expect(entrySource, `entry exports ${name} as a type`).toMatch(
        new RegExp(
          `\\bexport\\s+(?:type\\s*\\{[^}]*\\b${name}\\b[^}]*\\}|\\{[^}]*\\btype\\s+${name}\\b[^}]*\\})`,
        ),
      );
      expect(entrySource, `entry does not redeclare ${name}`).not.toMatch(
        new RegExp(`\\bexport\\s+(?:interface|type)\\s+${name}\\b`),
      );
    }
  });

  it('places validation helpers and validators in validate.ts', () => {
    const source = sourceOf(moduleUrl('validate'));
    expect(source).toMatch(/\b(?:function|const)\s+invalid\b/);
    for (const name of [
      'validateError',
      'validateStep',
      'validateAttachment',
      'validateOutput',
      'validateResult',
      'validateAnnotation',
      'validateTest',
      'validateSpec',
      'validateSuite',
    ]) {
      expect(source, `validate.ts defines ${name}`).toMatch(
        new RegExp(`\\b(?:(?:async\\s+)?function|const)\\s+${name}\\b`),
      );
    }
  });

  it('keeps internal modules one-way from the entry', () => {
    for (const name of MODULE_NAMES) {
      expect(
        sourceOf(moduleUrl(name)),
        `${name}.ts imports from ../playwright.js`,
      ).not.toMatch(/from\s+['"]\.\.\/playwright\.js['"]/);
    }
  });

  it('keeps rootPattern linear and the path helpers in paths.ts', () => {
    const source = sourceOf(moduleUrl('paths'));
    expect(source).toMatch(/\bfunction\s+escapeRegExp\s*\(/);
    expect(source).toMatch(/\bfunction\s+rootPattern\s*\(/);
    expect(source).toMatch(/\bconst\s+ABSOLUTE_LOCAL_PATH\b/);

    const body = functionSource(source, 'rootPattern');
    expect(body).not.toContain(TRAILING_SEPARATOR_PATTERN);
    expect(body).not.toContain(`replace(${TRAILING_SEPARATOR_PATTERN}`);
  });

  it('keeps attachment containment in attachments.ts with isContained', () => {
    const source = sourceOf(moduleUrl('attachments'));
    expect(namedImports(source, '../../path-identity.js')).toContain(
      'isContained',
    );
    expect(definesFunction(source, 'readAttachment'), 'readAttachment').toBe(
      true,
    );
    expect(
      definesFunction(source, 'attachmentsForResult'),
      'attachmentsForResult',
    ).toBe(true);
    expect(source).not.toMatch(/\bfunction\s+isInside\s*\(/);
  });
});
