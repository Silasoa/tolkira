import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { de, en } from '../../src/i18n/catalogs.js';
import {
  MAX_MESSAGE_LENGTH,
  analyzeMessage,
  formatMessage,
  type MessageInfo,
} from '../../src/i18n/message-format.js';
import { createClientFormatter } from '../../src/render/client-i18n.js';

const EN = en as Record<string, string>;
const DE = de as Record<string, string>;
const BOUNDARY_VALUES = [0, 1, 2, 5, 1234] as const;
const STRING_PROBES = [
  'Ada',
  '',
  'a{name}#b',
  `${'Long text value that should render literally without reparsing braces or hashes. '.repeat(4)}end`,
] as const;

function source(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
}

function importedNames(sourceText: string, specifier: string): string[] {
  const names: string[] = [];
  for (const match of sourceText.matchAll(
    /\bimport\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g,
  )) {
    if (match[2] === specifier) {
      names.push(
        ...(match[1] ?? '')
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean),
      );
    }
  }
  return names;
}

function fromSpecifiers(sourceText: string): string[] {
  return [...sourceText.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(
    (match) => match[1] as string,
  );
}

function errorOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected the call to throw');
}

function uniquePlaceholders(info: MessageInfo): string[] {
  return [...new Set(info.placeholders)];
}

function pluralNames(info: MessageInfo): Set<string> {
  return new Set(info.pluralParams);
}

function numericParam(
  info: MessageInfo,
  value: number,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const name of uniquePlaceholders(info)) params[name] = value;
  return params;
}

function pluralBaseParams(info: MessageInfo): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const name of pluralNames(info)) params[name] = 2;
  return params;
}

function nonPluralNames(info: MessageInfo): string[] {
  const plural = pluralNames(info);
  return uniquePlaceholders(info).filter((name) => !plural.has(name));
}

function checkNumericBoundary(
  locale: string,
  catalog: Record<string, string>,
): number {
  const client = createClientFormatter(locale);
  let cases = 0;
  for (const [key, message] of Object.entries(catalog)) {
    const info: MessageInfo = analyzeMessage(message);
    for (const value of BOUNDARY_VALUES) {
      const params = numericParam(info, value);
      expect(
        formatMessage(message, params, locale),
        `${locale}: ${key}: ${value}`,
      ).toBe(client.format(message, params));
      cases += 1;
    }
  }
  return cases;
}

function checkStringAndMissingProbes(
  locale: string,
  catalog: Record<string, string>,
): number {
  const client = createClientFormatter(locale);
  let cases = 0;
  for (const [key, message] of Object.entries(catalog)) {
    const info: MessageInfo = analyzeMessage(message);
    const base = pluralBaseParams(info);
    const nonPlural = nonPluralNames(info);
    for (const probe of STRING_PROBES) {
      const params: Record<string, string | number> = { ...base };
      for (const name of nonPlural) params[name] = probe;
      expect(
        formatMessage(message, params, locale),
        `${locale}: ${key}: probe ${JSON.stringify(probe)}`,
      ).toBe(client.format(message, params));
      cases += 1;
    }
    expect(
      formatMessage(message, base, locale),
      `${locale}: ${key}: missing non-plural parameter`,
    ).toBe(client.format(message, base));
    cases += 1;
  }
  return cases;
}

describe('message-format leaf structure', () => {
  it('keeps the shared parser in a project-import-free leaf with exact exports', () => {
    const leaf = source('src/i18n/message-format.ts');
    expect(leaf.trim().length).toBeGreaterThan(0);

    const importSpecs = [
      ...leaf.matchAll(/\b(?:from|import)\s*(?:\(\s*)?['"]([^'"]+)['"]/g),
    ].map((match) => match[1]);
    expect(importSpecs).toEqual([]);
    expect(leaf).not.toMatch(/\brequire\s*\(/);
    expect(leaf).not.toMatch(/\bexport\s+default\b/);
    expect(leaf).not.toMatch(/\bexport\s*\{/);

    const exported = [
      ...leaf.matchAll(
        /\bexport\s+(?:const|let|var|function|interface|type|class|enum)\s+([A-Za-z_$][\w$]*)/g,
      ),
    ]
      .map((match) => match[1] as string)
      .sort();
    expect(exported).toEqual(
      [
        'MAX_MESSAGE_LENGTH',
        'MessageInfo',
        'analyzeMessage',
        'formatMessage',
        'isEnglishLocale',
      ].sort(),
    );
  });

  it('leaves i18n.ts as the locale/translator layer importing the leaf once', () => {
    const renderI18n = source('src/render/i18n.ts');
    const movedDeclarations = [
      'invalid',
      'pluralRules',
      'numberFormat',
      'closingBrace',
      'topLevelComma',
      'parseBranches',
      'parsePlaceholder',
      'parseNodes',
      'parse',
      'isEnglish',
      'hashValue',
      'paramValue',
      'pluralValue',
      'formatNodes',
      'formatMessage',
    ];
    for (const name of movedDeclarations) {
      expect(renderI18n, name).not.toMatch(
        new RegExp(`\\b(?:function|const|let|var)\\s+${name}\\b`),
      );
    }
    expect(renderI18n).not.toMatch(
      /\b(?:const|let|var)\s+MAX_MESSAGE_LENGTH\b/,
    );
    expect(renderI18n).not.toMatch(/\bexport\s*\{[^}]*\bMAX_MESSAGE_LENGTH\b/);
    expect(fromSpecifiers(renderI18n)).toEqual([
      '../i18n/catalogs.js',
      '../i18n/message-format.js',
    ]);
    expect(
      importedNames(renderI18n, '../i18n/message-format.js').sort(),
    ).toEqual(['formatMessage', 'isEnglishLocale']);
    expect(renderI18n).toMatch(/export\s*\{\s*formatMessage\s*\};/);
  });

  it('makes the catalog check use the shared analyzeMessage parser', () => {
    const catalogTest = source('test/i18n/i18n-catalog.test.ts');
    expect(catalogTest).not.toMatch(/\bfunction\s+closingBrace\b/);
    expect(catalogTest).not.toMatch(/\bfunction\s+pluralBranches\b/);
    expect(catalogTest).not.toMatch(/\bconst\s+HEADER\b/);
    expect(
      importedNames(catalogTest, '../../src/i18n/message-format.js'),
    ).toContain('analyzeMessage');
    expect(importedNames(catalogTest, '../../src/render/i18n.js')).toContain(
      'formatMessage',
    );
    expect(catalogTest).not.toContain('MAX_MESSAGE_LENGTH');
  });
});

describe('analyzeMessage', () => {
  it('pins the length cap constant at 2000', () => {
    expect(MAX_MESSAGE_LENGTH).toBe(2000);
  });

  it('accepts a message exactly at the length limit', () => {
    const message = 'x'.repeat(MAX_MESSAGE_LENGTH);
    const info: MessageInfo = analyzeMessage(message);
    expect(info).toEqual({
      placeholders: [],
      pluralParams: [],
      categories: [],
    });
  });

  it('reports plain placeholders in source order, keeping duplicates', () => {
    const info: MessageInfo = analyzeMessage('{first} {second} {first}');
    expect(info).toEqual({
      placeholders: ['first', 'second', 'first'],
      pluralParams: [],
      categories: [],
    });
  });

  it('reports empty and placeholder-free messages as empty shapes', () => {
    for (const message of ['', 'Plain text without placeholders']) {
      const info: MessageInfo = analyzeMessage(message);
      expect(info, message).toEqual({
        placeholders: [],
        pluralParams: [],
        categories: [],
      });
    }
  });

  it('accepts trimmed placeholder names', () => {
    expect(analyzeMessage('Hallo {  name  }')).toEqual({
      placeholders: ['name'],
      pluralParams: [],
      categories: [],
    });
  });

  it('reports plural parameters, categories and branch placeholders in source order', () => {
    const message =
      '{count, plural, one {# file for {name} in {dir}} other {# files for {name} in {dir}}}';
    const info: MessageInfo = analyzeMessage(message);
    expect(info.placeholders).toEqual(['count', 'name', 'dir', 'name', 'dir']);
    expect(info.pluralParams).toEqual(['count']);
    expect(info.categories).toEqual(['one', 'other']);
  });

  it('keeps multiple plurals and branch placeholders in source order', () => {
    const message =
      '{a, plural, one {# {x}} other {# y}} and {b, plural, other {# z}}';
    expect(analyzeMessage(message)).toEqual({
      placeholders: ['a', 'x', 'b'],
      pluralParams: ['a', 'b'],
      categories: ['one', 'other', 'other'],
    });
  });

  it('counts a name used as both plain and plural parameter where it appears', () => {
    const message =
      '{need} of {total, plural, one {# item} other {# items}} {need, plural, one {is} other {are}}';
    expect(analyzeMessage(message)).toEqual({
      placeholders: ['need', 'total', 'need'],
      pluralParams: ['total', 'need'],
      categories: ['one', 'other', 'one', 'other'],
    });
  });

  it('returns plural categories without Intl active-category filtering', () => {
    const message =
      '{count, plural, one {# a} few {# b} many {# c} other {# d}}';
    expect(analyzeMessage(message)).toEqual({
      placeholders: ['count'],
      pluralParams: ['count'],
      categories: ['one', 'few', 'many', 'other'],
    });
  });

  it('accepts empty plural branches with other present', () => {
    const message = '{count, plural, one {} other {}}';
    expect(analyzeMessage(message)).toEqual({
      placeholders: ['count'],
      pluralParams: ['count'],
      categories: ['one', 'other'],
    });
  });

  it('returns stable results across repeated calls and shares the parse cache', () => {
    const message =
      '{count, plural, one {# Datei für {name}} other {# Dateien für {name}}}';
    const expected: MessageInfo = {
      placeholders: ['count', 'name', 'name'],
      pluralParams: ['count'],
      categories: ['one', 'other'],
    };
    const first = analyzeMessage(message);
    expect(first).toEqual(expected);
    expect(formatMessage(message, { count: 2, name: 'Ada' }, 'de')).toBe(
      '2 Dateien für Ada',
    );
    expect(analyzeMessage(message)).toEqual(expected);
    expect(formatMessage(message, { count: 1, name: 'Ada' }, 'de')).toBe(
      '1 Datei für Ada',
    );
  });

  it('accepts canonical and whitespace-light plural spacing without changing categories', () => {
    expect(analyzeMessage('{count, plural, one {# a} other {# b}}')).toEqual({
      placeholders: ['count'],
      pluralParams: ['count'],
      categories: ['one', 'other'],
    });
    expect(analyzeMessage('{count, plural,one{# a}other{# b}}')).toEqual({
      placeholders: ['count'],
      pluralParams: ['count'],
      categories: ['one', 'other'],
    });
  });

  const invalidMessages: Array<{
    family: string;
    message: string;
    error: string;
  }> = [
    {
      family: 'length cap above the maximum',
      message: 'x'.repeat(MAX_MESSAGE_LENGTH + 1),
      error: `Invalid message: message is longer than ${MAX_MESSAGE_LENGTH} characters`,
    },
    {
      family: 'HTML less-than sign',
      message: '<b>Hallo</b>',
      error: 'Invalid message: HTML is not allowed',
    },
    {
      family: 'HTML greater-than sign',
      message: 'Hallo > Welt',
      error: 'Invalid message: HTML is not allowed',
    },
    {
      family: 'ASCII double quotes around text',
      message: 'Hallo "Welt"',
      error: 'Invalid message: double quotes are not allowed',
    },
    {
      family: 'ASCII double quote alone',
      message: '"',
      error: 'Invalid message: double quotes are not allowed',
    },
    {
      family: 'stray closing brace alone',
      message: '}',
      error: 'Invalid message: stray }',
    },
    {
      family: 'stray closing brace after a placeholder',
      message: 'Hallo {name}}',
      error: 'Invalid message: stray }',
    },
    {
      family: 'unbalanced opening brace after text',
      message: 'Hallo {name',
      error: 'Invalid message: unbalanced {',
    },
    {
      family: 'unbalanced opening brace alone',
      message: '{',
      error: 'Invalid message: unbalanced {',
    },
    {
      family: 'unbalanced nested opening brace',
      message: '{{name}',
      error: 'Invalid message: unbalanced {',
    },
    {
      family: 'empty placeholder',
      message: '{}',
      error: 'Invalid message: empty placeholder',
    },
    {
      family: 'whitespace-only placeholder',
      message: '{ }',
      error: 'Invalid message: empty placeholder',
    },
    {
      family: 'empty name before plural header',
      message: '{, plural, one {a} other {b}}',
      error: 'Invalid message: empty placeholder',
    },
    {
      family: 'placeholder type comma without type',
      message: '{name,}',
      error: 'Invalid message: unsupported placeholder type for "name"',
    },
    {
      family: 'plural header without branch list',
      message: '{name, plural}',
      error: 'Invalid message: unsupported placeholder type for "name"',
    },
    {
      family: 'embedded whitespace in placeholder name',
      message: '{name extra}',
      error: 'Invalid message: malformed placeholder "name extra"',
    },
    {
      family: 'nested braces in placeholder name',
      message: '{name{foo}}',
      error: 'Invalid message: malformed placeholder "name{foo}"',
    },
    {
      family: 'punctuation in placeholder name',
      message: '{name!}',
      error: 'Invalid message: malformed placeholder "name!"',
    },
    {
      family: 'leading digit in placeholder name',
      message: '{1name}',
      error: 'Invalid message: malformed placeholder "1name"',
    },
    {
      family: 'unsupported number placeholder type',
      message: '{name, number, other}',
      error: 'Invalid message: unsupported placeholder type "number"',
    },
    {
      family: 'unsupported select placeholder type',
      message: '{gender, select, other {Es}}',
      error: 'Invalid message: unsupported placeholder type "select"',
    },
    {
      family: 'case-sensitive plural type name',
      message: '{name, Plural, one {a} other {b}}',
      error: 'Invalid message: unsupported placeholder type "Plural"',
    },
    {
      family: 'nested plural',
      message:
        '{count, plural, one {{inner, plural, one {a} other {b}}} other {c}}',
      error: 'Invalid message: nested plural is not supported',
    },
    {
      family: 'plural missing other branch',
      message: '{count, plural, one {# file}}',
      error: 'Invalid message: plural needs an other branch',
    },
    {
      family: 'plural with no branches',
      message: '{count, plural, }',
      error: 'Invalid message: plural needs an other branch',
    },
    {
      family: 'malformed text in branch list',
      message: '{count, plural, one {# file} junk}',
      error: 'Invalid message: malformed plural branch',
    },
    {
      family: 'exact =N plural branch',
      message: '{count, plural, =0 {none} other {# items}}',
      error: 'Invalid message: malformed plural branch',
    },
  ];

  it.each(invalidMessages)('rejects $family', ({ message, error }) => {
    expect(errorOf(() => analyzeMessage(message))).toBe(error);
  });
});

// Deliberately excludes invalid plural parameters, whose server-throw/browser-
// fallback policy split is pinned separately, and non-canonical plural spacing,
// because the browser adapter is a regex subset that only matches the canonical
// `{name, plural, ...}` form authored in the shipped catalogs.
describe('cross-formatter parity on shipped catalogs', () => {
  it('enumerates equal non-empty shipped key sets', () => {
    const enKeys = Object.keys(EN);
    const deKeys = Object.keys(DE);
    expect(enKeys.length).toBeGreaterThan(0);
    expect(deKeys.length).toBeGreaterThan(0);
    expect(enKeys.sort()).toEqual(deKeys.sort());
  });

  it('matches server and browser formatters on numeric boundary values', () => {
    const cases =
      checkNumericBoundary('en', EN) + checkNumericBoundary('de', DE);
    expect(cases).toBe(
      (Object.keys(EN).length + Object.keys(DE).length) *
        BOUNDARY_VALUES.length,
    );
  });

  it('matches server and browser formatters on non-plural probes and missing parameters', () => {
    const cases =
      checkStringAndMissingProbes('en', EN) +
      checkStringAndMissingProbes('de', DE);
    expect(cases).toBe(
      (Object.keys(EN).length + Object.keys(DE).length) *
        (STRING_PROBES.length + 1),
    );
  });

  it('matches under the de-AT regional tag for every German key', () => {
    const numeric = checkNumericBoundary('de-AT', DE);
    const strings = checkStringAndMissingProbes('de-AT', DE);
    expect(numeric).toBe(Object.keys(DE).length * BOUNDARY_VALUES.length);
    expect(strings).toBe(Object.keys(DE).length * (STRING_PROBES.length + 1));
  });

  it('analyzes plural keys with placeholders and round-trips plain messages', () => {
    let pluralKeys = 0;
    for (const [locale, catalog] of [
      ['en', EN],
      ['de', DE],
    ] as const) {
      const client = createClientFormatter(locale);
      let placeholderFreeKey: string | undefined;
      for (const [key, message] of Object.entries(catalog)) {
        const info: MessageInfo = analyzeMessage(message);
        if (info.pluralParams.length > 0) {
          pluralKeys += 1;
          expect(
            new Set(info.placeholders).size,
            `${locale}: ${key}`,
          ).toBeGreaterThan(0);
          expect(info.categories, `${locale}: ${key}`).toContain('other');
          for (const name of info.pluralParams) {
            expect(info.placeholders, `${locale}: ${key}: ${name}`).toContain(
              name,
            );
          }
        }
        if (
          info.placeholders.length === 0 &&
          placeholderFreeKey === undefined
        ) {
          placeholderFreeKey = key;
          expect(formatMessage(message, {}, locale), `${locale}: ${key}`).toBe(
            message,
          );
          expect(client.format(message, {}), `${locale}: ${key}`).toBe(message);
        }
      }
      expect(
        placeholderFreeKey,
        `${locale}: placeholder-free key`,
      ).toBeDefined();
    }
    expect(pluralKeys).toBeGreaterThan(0);
  });
});
