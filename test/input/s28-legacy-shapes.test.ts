import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AttachmentContentEncoding } from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { summarizeReport } from '../../src/index.js';
import { parseLegacyJson, parseLegacyValue } from '../../src/input/legacy.js';
import { renderHtml } from '../../src/render/html.js';

const tempDirs: string[] = [];
const cliPath = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-s28-legacy-'));
  tempDirs.push(dir);
  return dir;
}

function buildFeatures(options: {
  stepExtra?: Record<string, unknown>;
  elementExtra?: Record<string, unknown>;
  hookExtra?: Record<string, unknown>;
}): Array<Record<string, unknown>> {
  const element: Record<string, unknown> = {
    keyword: 'Scenario',
    type: 'scenario',
    name: 'Shape scenario',
    steps: [
      {
        keyword: 'Given ',
        name: 'a step',
        result: { status: 'passed', duration: 1000 },
        ...options.stepExtra,
      },
    ],
    ...options.elementExtra,
  };
  if (options.hookExtra) {
    element.before = [
      {
        keyword: 'Before ',
        name: 'hook',
        result: { status: 'passed' },
        ...options.hookExtra,
      },
    ];
  }
  return [
    {
      uri: 'features/s28-shapes.feature',
      name: 'Shape feature',
      elements: [element],
    },
  ];
}

interface InvalidCase {
  label: string;
  fieldToken: string;
  options: Parameters<typeof buildFeatures>[0];
  kind:
    | 'arguments'
    | 'docString'
    | 'step-keyword'
    | 'element-keyword'
    | 'element-type';
}

const INVALID_CASES: InvalidCase[] = [
  ...(
    [
      ['number 7 entry', [7]],
      ['boolean true entry', [true]],
      ['null entry', [null]],
      ['nested array entry', [[]]],
      ['string entry', ['str']],
      ['object content 1', [{ content: 1 }]],
      ['object content true', [{ content: true }]],
      ['object content null', [{ content: null }]],
      ['object content array', [{ content: [] }]],
      ['object content object', [{ content: { a: 1 } }]],
    ] as Array<[string, unknown[]]>
  ).map(([label, args]) => ({
    label: `arguments ${label}`,
    fieldToken: 'arguments',
    options: { stepExtra: { arguments: args } },
    kind: 'arguments' as const,
  })),
  ...(
    [
      ['content 1', { content: 1 }],
      ['value true', { value: true }],
      ['content null', { content: null }],
      ['value array', { value: [] }],
    ] as Array<[string, Record<string, unknown>]>
  ).map(([label, docString]) => ({
    label: `docString ${label}`,
    fieldToken: 'docString',
    options: { stepExtra: { docString } },
    kind: 'docString' as const,
  })),
  ...[5, {}, ['Given']].map((keyword) => ({
    label: `step.keyword ${JSON.stringify(keyword)}`,
    fieldToken: 'keyword',
    options: { stepExtra: { keyword } },
    kind: 'step-keyword' as const,
  })),
  {
    label: 'element.keyword 5',
    fieldToken: 'keyword',
    options: { elementExtra: { keyword: 5 } },
    kind: 'element-keyword',
  },
  {
    label: 'element.type 5',
    fieldToken: 'type',
    options: { elementExtra: { type: 5 } },
    kind: 'element-type',
  },
  ...(
    [
      ['hook arguments entry 7', { arguments: [7] }, 'arguments', 'arguments'],
      [
        'hook arguments content 1',
        { arguments: [{ content: 1 }] },
        'arguments',
        'arguments',
      ],
      [
        'hook docString content 1',
        { docString: { content: 1 } },
        'docString',
        'docString',
      ],
    ] as Array<[string, Record<string, unknown>, string, InvalidCase['kind']]>
  ).map(([label, hookExtra, fieldToken, kind]) => ({
    label,
    fieldToken,
    options: { hookExtra },
    kind,
  })),
];

function messageOf(run: () => unknown): string | undefined {
  try {
    run();
    return undefined;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

function checkErrorShape(
  message: string | undefined,
  source: string,
  testCase: InvalidCase,
): void {
  const prefix = `Invalid legacy JSON in ${source}: `;
  expect(message, `${testCase.label} must throw an Error`).toBeDefined();
  const msg = message ?? '';
  expect(
    msg.startsWith(prefix),
    `expected prefix in ${JSON.stringify(msg)}`,
  ).toBe(true);
  expect(msg).not.toContain('TypeError:');

  if (testCase.kind === 'element-type') {
    return;
  }
  expect(msg).not.toContain('is not a function');
  expect(msg).toContain(testCase.fieldToken);
  if (testCase.kind === 'element-keyword') {
    expect(msg).toBe(`${prefix}feature 1 element 1.keyword must be a string.`);
  } else if (testCase.kind === 'step-keyword') {
    expect(msg).toContain('keyword must be a string.');
  }
}

describe('S28 legacy malformed-shape matrix (29.1c)', () => {
  it.each(INVALID_CASES)(
    'parseLegacyValue and parseLegacyJson reject $label with clean prefixed Error',
    (testCase) => {
      const source = `s28-${testCase.kind}.json`;
      const input = buildFeatures(testCase.options);
      const valueMessage = messageOf(() => parseLegacyValue(input, source));
      const jsonMessage = messageOf(() =>
        parseLegacyJson(JSON.stringify(input), source),
      );

      checkErrorShape(valueMessage, source, testCase);
      checkErrorShape(jsonMessage, source, testCase);
      expect(valueMessage).toBe(jsonMessage);
    },
  );

  it.each(INVALID_CASES)(
    'spawned CLI rejects $label with exit 1, exact source prefix, empty stdout and no output files',
    async (testCase) => {
      const dir = await tempDir();
      const inputFile = path.join(dir, 'input.json');
      const outHtml = path.join(dir, 'report.html');
      const manifest = path.join(dir, 'manifest.json');
      await writeFile(
        inputFile,
        JSON.stringify(buildFeatures(testCase.options)),
        'utf8',
      );

      const result = spawnSync(
        process.execPath,
        [
          cliPath,
          inputFile,
          '--out',
          outHtml,
          '--json',
          '--manifest',
          manifest,
        ],
        { encoding: 'utf8', timeout: 15_000 },
      );

      expect(result.error).toBeUndefined();
      expect(result.status, `stderr=${result.stderr}`).toBe(1);
      expect(result.stdout).toBe('');
      // src/cli/execute.ts prefixes caught error messages with `tolkira: `; the
      // adapter message itself starts with exact `Invalid legacy JSON in <source>: `.
      const cliPrefix = `tolkira: Invalid legacy JSON in ${inputFile}: `;
      expect(
        result.stderr.startsWith(cliPrefix),
        `stderr=${JSON.stringify(result.stderr)}`,
      ).toBe(true);
      expect(result.stderr).not.toContain('TypeError:');
      if (testCase.kind !== 'element-type') {
        expect(result.stderr).not.toContain('is not a function');
        expect(result.stderr).toContain(testCase.fieldToken);
        if (testCase.kind === 'element-keyword') {
          expect(result.stderr.replace(/\r?\n$/, '')).toBe(
            `${cliPrefix}feature 1 element 1.keyword must be a string.`,
          );
        } else if (testCase.kind === 'step-keyword') {
          expect(result.stderr).toContain('keyword must be a string.');
        }
      }
      await expect(stat(outHtml)).rejects.toMatchObject({ code: 'ENOENT' });
      await expect(stat(manifest)).rejects.toMatchObject({ code: 'ENOENT' });
    },
    20_000,
  );

  it('rejects malformed shapes with single --out output and no HTML file written', async () => {
    const subset = INVALID_CASES.filter((c) =>
      [
        'arguments number 7 entry',
        'arguments object content 1',
        'docString content 1',
        'step.keyword 5',
        'element.keyword 5',
        'element.type 5',
      ].includes(c.label),
    );
    expect(subset).toHaveLength(6);
    for (const testCase of subset) {
      const dir = await tempDir();
      const inputFile = path.join(dir, 'single.json');
      const outHtml = path.join(dir, 'only.html');
      await writeFile(
        inputFile,
        JSON.stringify(buildFeatures(testCase.options)),
        'utf8',
      );

      const result = spawnSync(
        process.execPath,
        [cliPath, inputFile, '--out', outHtml],
        { encoding: 'utf8', timeout: 15_000 },
      );

      expect(result.status, `${testCase.label}: ${result.stderr}`).toBe(1);
      expect(result.stdout).toBe('');
      expect(
        result.stderr.startsWith(
          `tolkira: Invalid legacy JSON in ${inputFile}: `,
        ),
      ).toBe(true);
      expect(result.stderr).not.toContain('TypeError:');
      await expect(stat(outHtml)).rejects.toMatchObject({ code: 'ENOENT' });
    }
  }, 30_000);

  describe('valid legacy controls stay unchanged (green guards)', () => {
    const argumentControls: Array<{
      label: string;
      extra: Record<string, unknown>;
      docString?: string;
      cells?: string[];
    }> = [
      { label: 'omitted arguments', extra: {} },
      { label: 'empty arguments array', extra: { arguments: [] } },
      { label: 'empty object argument entry [{}]', extra: { arguments: [{}] } },
      {
        label: 'string content argument',
        extra: { arguments: [{ content: 'a' }] },
        docString: 'a',
      },
      {
        label: 'data table rows argument',
        extra: { arguments: [{ rows: [{ cells: ['a'] }] }] },
        cells: ['a'],
      },
    ];

    it.each(argumentControls)(
      'accepts $label',
      ({ extra, docString, cells }) => {
        const value = buildFeatures({ stepExtra: extra });
        const fromValue = parseLegacyValue(value, 'valid-args.json', {
          idPrefix: 'vargs',
          startedAt: new Date('2026-01-01T00:00:00.000Z'),
        });
        const fromJson = parseLegacyJson(
          JSON.stringify(value),
          'valid-args.json',
          {
            idPrefix: 'vargs',
            startedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        );
        expect(fromValue).toEqual(fromJson);
        const step = fromValue.find((e) => e.gherkinDocument)?.gherkinDocument
          ?.feature?.children[0]?.scenario?.steps[0];
        expect(step).toBeDefined();
        expect(step?.docString?.content).toBe(docString);
        expect(
          step?.dataTable?.rows[0]?.cells.map((cell) => cell.value),
        ).toEqual(cells);
      },
    );

    const docStringControls: Array<[string, Record<string, unknown>, string]> =
      [
        ['plain string docString', { docString: 'text' }, 'text'],
        ['record content only', { docString: { content: 'x' } }, 'x'],
        ['record value only', { docString: { value: 'y' } }, 'y'],
        [
          'record content with empty value',
          { docString: { content: 'x', value: '' } },
          'x',
        ],
      ];

    it.each(docStringControls)(
      'accepts %s',
      (_label, extra, expectedContent) => {
        const envelopes = parseLegacyValue(
          buildFeatures({ stepExtra: extra }),
          'valid-docstring.json',
        );
        const step = envelopes.find((e) => e.gherkinDocument)?.gherkinDocument
          ?.feature?.children[0]?.scenario?.steps[0];
        expect(step?.docString?.content).toBe(expectedContent);
      },
    );

    const keywordControls: Array<[string, Record<string, unknown>]> = [
      ['omitted keyword', {}],
      ['null keyword', { keyword: null }],
      ['string keyword with trailing space', { keyword: 'Given ' }],
    ];

    it.each(keywordControls)('accepts %s', (_label, extra) => {
      const envelopes = parseLegacyValue(
        buildFeatures({ stepExtra: extra }),
        'valid-keyword.json',
      );
      const step = envelopes.find((e) => e.gherkinDocument)?.gherkinDocument
        ?.feature?.children[0]?.scenario?.steps[0];
      expect(step?.keyword).toBe('Given');
    });

    it('accepts snake_case doc_string as pre-existing unread adapter field', () => {
      const withSnake = buildFeatures({
        stepExtra: {
          doc_string: { value: 'text', content_type: 'text/plain' },
        },
      });
      const withoutSnake = buildFeatures({});
      const options = {
        idPrefix: 'snake',
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
      };

      const parsedWith = parseLegacyJson(
        JSON.stringify(withSnake),
        'snake.json',
        options,
      );
      const parsedWithout = parseLegacyValue(
        withoutSnake,
        'snake.json',
        options,
      );
      expect(parsedWith).toEqual(parsedWithout);
    });

    const PNG_BASE64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    it('preserves base64 PNG screenshot embedding, media type and inline rendering', async () => {
      const value = buildFeatures({
        stepExtra: {
          embeddings: [{ data: PNG_BASE64, mime_type: 'image/png' }],
        },
      });
      const envelopes = parseLegacyValue(value, 'valid-png.json');
      const attachments = envelopes
        .map((e) => e.attachment)
        .filter((a): a is NonNullable<typeof a> => Boolean(a));

      expect(attachments).toHaveLength(1);
      expect(attachments[0]?.mediaType).toBe('image/png');
      expect(attachments[0]?.body).toBe(PNG_BASE64);
      expect(attachments[0]?.contentEncoding).toBe(
        AttachmentContentEncoding.BASE64,
      );

      const html = await renderHtml(envelopes, { title: 'S28 PNG guard' });
      expect(html).toContain('image/png');

      const dir = await tempDir();
      const file = path.join(dir, 'screenshot.json');
      await writeFile(file, JSON.stringify(value), 'utf8');
      const summary = await summarizeReport(file);
      expect(summary.attachments.total).toBe(1);
      expect(summary.attachments.bytes).toBe(
        Buffer.from(PNG_BASE64, 'base64').byteLength,
      );
    });
  });
});
