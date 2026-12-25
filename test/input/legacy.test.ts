import { TestStepResultStatus } from '@cucumber/messages';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { parseLegacyJson } from '../../src/input/legacy.js';
import { renderReport, summarizeReport } from '../../src/index.js';
import { renderHtml } from '../../src/render/html.js';

const happy = fileURLToPath(
  new URL('../fixtures/legacy/happy.json', import.meta.url),
);
const screenshot = fileURLToPath(
  new URL('../fixtures/legacy/screenshot.json', import.meta.url),
);
const unhappy = fileURLToPath(
  new URL('../fixtures/legacy/unhappy.json', import.meta.url),
);
const failed = fileURLToPath(
  new URL('../fixtures/legacy/failed.json', import.meta.url),
);
const behave = fileURLToPath(
  new URL('../fixtures/legacy/behave.json', import.meta.url),
);
const behaveReal = fileURLToPath(
  new URL('../fixtures/legacy/behave-real.json', import.meta.url),
);
const minimal = fileURLToPath(
  new URL('../fixtures/legacy/minimal.json', import.meta.url),
);

async function legacyEnvelopes(path: string) {
  const content = await readFile(path, 'utf8');
  return parseLegacyJson(content, path, {
    idPrefix: 'test',
    startedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
}

function legacyError(content: string, source: string): string {
  try {
    parseLegacyJson(content, source);
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return (error as Error).message;
  }
  throw new Error(`expected legacy parse failure for ${source}`);
}

describe('legacy JSON adapter', () => {
  it('preserves features, scenarios and attachments', async () => {
    const envelopes = await legacyEnvelopes(happy);

    expect(
      envelopes.filter((envelope) => envelope.gherkinDocument),
    ).toHaveLength(1);
    expect(envelopes.filter((envelope) => envelope.pickle)).toHaveLength(6);
    expect(envelopes.filter((envelope) => envelope.testCase)).toHaveLength(6);
    expect(envelopes.filter((envelope) => envelope.attachment)).toHaveLength(2);
    expect(
      envelopes.filter((envelope) => envelope.testStepFinished),
    ).toHaveLength(30);
    expect(envelopes.filter((envelope) => envelope.hook)).toHaveLength(6);

    const document = envelopes.find(
      (envelope) => envelope.gherkinDocument,
    )?.gherkinDocument;
    const scenarios =
      document?.feature?.children.flatMap((child) =>
        child.scenario ? [child.scenario] : [],
      ) ?? [];
    const docStringScenario = scenarios.find((scenario) =>
      scenario.name.includes('long doc string'),
    );
    const tableScenario = scenarios.find((scenario) =>
      scenario.name.includes('data table'),
    );
    const taggedScenario = scenarios.find((scenario) =>
      scenario.tags.some((tag) => tag.name === '@testPassing'),
    );

    expect(
      docStringScenario?.steps.some((step) =>
        step.docString?.content.includes('In order to see Doc String'),
      ),
    ).toBe(true);
    expect(
      tableScenario?.steps.some(
        (step) => (step.dataTable?.rows.length ?? 0) > 0,
      ),
    ).toBe(true);
    expect(taggedScenario).toBeDefined();

    const attachment = envelopes.find(
      (envelope) => envelope.attachment,
    )?.attachment;
    expect(attachment?.contentEncoding).toBe('BASE64');
    expect(attachment?.mediaType).toBe('text/plain');
    expect(attachment?.body).toBe('dGVzdCBkYXRhIHRvIGJlIHByaW50ZWQ=');
  });

  it('keeps a Cucumber-JVM attachment name', async () => {
    const content = JSON.stringify([
      {
        uri: 'features/named.feature',
        name: 'Named attachment feature',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'Named attachment',
            steps: [
              {
                keyword: 'Given ',
                name: 'an attachment with a name',
                result: { status: 'passed', duration: 1000 },
                embeddings: [
                  {
                    data: 'bm90ZQ==',
                    mime_type: 'text/plain',
                    name: 'note.txt',
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    const envelopes = parseLegacyJson(content, 'named.json', {
      idPrefix: 'named',
      startedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    const attachment = envelopes.find(
      (envelope) => envelope.attachment,
    )?.attachment;

    expect(attachment?.fileName).toBe('note.txt');
  });

  it('renders a legacy report with its feature and attachment', async () => {
    const html = await renderReport(happy, { title: 'Legacy report' });

    expect(html).toContain('<title>Legacy report</title>');
    expect(html).toContain('Happy HTML reporting');
    expect(html).toContain('Fred wants to see passing scenarios');
    expect(html).toContain('text/plain');
  });

  it('reduces absolute legacy URIs to the file name', async () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          uri: 'C:\\Users\\alice\\secret-project\\login.feature',
          name: 'Absolute feature',
          elements: [
            {
              keyword: 'Scenario',
              type: 'scenario',
              name: 'One',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'absolute.json',
    );
    const html = await renderHtml(envelopes, { title: 'Absolute' });

    expect(html).not.toContain('alice');
    expect(html).not.toContain('secret-project');
    expect(html).toContain('login.feature');
  });

  it.each([
    {
      name: 'one-slash file URL',
      uri: 'file:/home/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'localhost file URL',
      uri: 'file://localhost/home/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'remote file URL',
      uri: 'file://server/share/home/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'UNC path',
      uri: '//server/share/Users/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'percent-encoded separators',
      uri: 'file:///home/alice%2Fproj%2Flogin.feature',
      expected: 'login.feature',
    },
    {
      name: 'percent-encoded Windows separators',
      uri: 'file:///C:%5CUsers%5Calice%5Cproj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'percent-encoded leading separator',
      uri: 'file:%2Fhome%2Falice%2Fproj%2Flogin.feature',
      expected: 'login.feature',
    },
    {
      name: 'percent-encoded leading Windows separator',
      uri: 'file:%5Chome%5Calice%5Cproj%5Clogin.feature',
      expected: 'login.feature',
    },
    {
      name: 'home segment below another directory',
      uri: '/srv/home/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'drive segment before Users',
      uri: 'D:/data/Users/alice/proj/login.feature',
      expected: 'login.feature',
    },
    {
      name: 'home-only two-segment path',
      uri: '/home/alice',
      expected: 'features/legacy-0.feature',
    },
    {
      name: 'WSL mount path to the home directory',
      uri: '/mnt/c/Users/alice',
      expected: 'features/legacy-0.feature',
    },
    {
      name: 'features marker above the home segment',
      uri: '/srv/features/home/alice/proj/login.feature',
      expected: 'features/proj/login.feature',
    },
  ])('normalises a $name without the user name', ({ uri, expected }) => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          uri,
          name: 'Privacy feature',
          elements: [
            {
              keyword: 'Scenario',
              name: 'One',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'privacy.json',
    );
    const normalized =
      envelopes.find((envelope) => envelope.gherkinDocument)?.gherkinDocument
        ?.uri ?? '';

    expect(normalized).toBe(expected);
    expect(normalized).not.toContain('alice');
    expect(normalized).not.toContain('/home/');
    expect(normalized).not.toContain('/Users/');
  });

  it('does not present the generator runtime as the test environment', async () => {
    const html = await renderReport(happy, { title: 'Legacy environment' });

    expect(html).not.toContain(`node.js ${process.versions.node}`);
    expect(html).not.toContain(process.platform);
  });

  it('renders a legacy screenshot as an image attachment', async () => {
    const html = await renderReport(screenshot, { title: 'Legacy image' });

    expect(html).toContain('image/png');
    expect(html).toContain('attachment.png');
  });

  it('preserves pending, undefined and skipped statuses', async () => {
    const envelopes = await legacyEnvelopes(unhappy);
    const statuses = envelopes
      .filter((envelope) => envelope.testStepFinished)
      .map((envelope) => envelope.testStepFinished?.testStepResult.status);

    expect(statuses).toContain('UNDEFINED');
    expect(statuses).toContain('PENDING');
    expect(statuses).toContain('SKIPPED');
    expect(envelopes.filter((envelope) => envelope.attachment)).toHaveLength(1);
  });

  it('renders a failed step with its error message', async () => {
    const envelopes = await legacyEnvelopes(failed);
    const statuses = envelopes
      .filter((envelope) => envelope.testStepFinished)
      .map((envelope) => envelope.testStepFinished?.testStepResult.status);
    expect(statuses).toContain('FAILED');

    const html = await renderReport(failed, { title: 'Failed report' });
    expect(html).toContain('Expected values to be strictly equal');
  });

  it('does not turn a background element into a scenario', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'Background feature',
          elements: [
            {
              keyword: 'Background',
              type: 'background',
              name: 'Shared setup',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a shared step',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
            {
              keyword: 'Scenario',
              type: 'scenario',
              name: 'Real scenario',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a scenario-specific step',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'background.json',
    );

    const pickles = envelopes.flatMap((envelope) =>
      envelope.pickle ? [envelope.pickle] : [],
    );
    expect(pickles).toHaveLength(1);
    expect(pickles[0]?.name).toBe('Real scenario');
    expect(pickles[0]?.steps.map((step) => step.text)).toEqual([
      'a shared step',
      'a scenario-specific step',
    ]);

    const background = envelopes
      .find((envelope) => envelope.gherkinDocument)
      ?.gherkinDocument?.feature?.children.find(
        (child) => child.background,
      )?.background;
    expect(background?.steps.map((step) => step.text)).toEqual([
      'a shared step',
    ]);
  });

  it('keeps relative URIs distinct', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          uri: 'a/login.feature',
          name: 'Feature A',
          elements: [
            {
              keyword: 'Scenario',
              name: 'A scenario',
              steps: [
                { keyword: 'Given ', name: 'a', result: { status: 'passed' } },
              ],
            },
          ],
        },
        {
          uri: 'b/login.feature',
          name: 'Feature B',
          elements: [
            {
              keyword: 'Scenario',
              name: 'B scenario',
              steps: [
                { keyword: 'Given ', name: 'b', result: { status: 'passed' } },
              ],
            },
          ],
        },
      ]),
      'collision.json',
    );

    const uris = envelopes.flatMap((envelope) =>
      envelope.gherkinDocument ? [envelope.gherkinDocument.uri] : [],
    );
    expect(uris).toEqual(['a/login.feature', 'b/login.feature']);
  });

  it('accepts Behave-shaped descriptions, tags, hooks and mime_type', async () => {
    const summary = await summarizeReport(behave);

    expect(summary.status).toBe('passed');
    expect(summary.counts.scenarios).toMatchObject({ total: 1, passed: 1 });
    expect(summary.counts.steps.total).toBe(3);
    expect(summary.scenarios[0]?.tags).toEqual(
      expect.arrayContaining(['@behave', '@scenario']),
    );
    expect(summary.attachments.total).toBe(1);
    expect(summary.attachments.bytes).toBeGreaterThan(0);

    const html = await renderReport(behave, { title: 'Behave' });
    expect(html).toContain('a background step');
    expect(html).toContain('image/png');
    expect(html).toContain('attachment.png');
  });

  it('normalises real Behave seconds to milliseconds', async () => {
    const summary = await summarizeReport(behaveReal);
    const failedScenario = summary.scenarios.find(
      (scenario) => scenario.status === 'failed',
    );

    expect(failedScenario?.name).toBe('fails');
    expect(failedScenario?.durationMs).toBeGreaterThan(0);
    expect(failedScenario?.steps[0]?.durationMs).toBeGreaterThan(0);
    expect(failedScenario?.steps[0]?.message).toContain('boom');
  });

  it('rejects unknown legacy result statuses', () => {
    expect(() =>
      parseLegacyJson(
        JSON.stringify([
          {
            name: 'Bad status',
            elements: [
              {
                keyword: 'Scenario',
                name: 'Bad scenario',
                steps: [
                  {
                    keyword: 'Given ',
                    name: 'a step',
                    result: { status: 'BANANA' },
                  },
                ],
              },
            ],
          },
        ]),
        'bad-status.json',
      ),
    ).toThrow('result.status');
  });

  it('maps Behave doc strings, tables and locations', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          location: 'features/behave.feature:1',
          name: 'Behave arguments',
          elements: [
            {
              type: 'scenario',
              name: 'Arguments',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a doc string',
                  text: 'line one\nline two',
                  result: { status: 'passed', duration: 1 },
                },
                {
                  keyword: 'And ',
                  name: 'a table',
                  table: {
                    headings: ['name', 'value'],
                    rows: [['a', '1']],
                  },
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'behave-args.json',
    );

    const document = envelopes.find(
      (envelope) => envelope.gherkinDocument,
    )?.gherkinDocument;
    expect(document?.uri).toBe('features/behave.feature');
    const steps = document?.feature?.children[0]?.scenario?.steps ?? [];
    expect(steps[0]?.docString?.content).toContain('line one');
    expect(steps[1]?.dataTable?.rows).toHaveLength(2);
    expect(
      steps[1]?.dataTable?.rows[1]?.cells.map((cell) => cell.value),
    ).toEqual(['a', '1']);
  });

  it('drops a table whose rows mix arrays and cell objects', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'Mixed table rows',
          elements: [
            {
              keyword: 'Scenario',
              name: 'Mixed rows',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a mixed table',
                  table: {
                    rows: [['a', '1'], { cells: ['b', '2'] }],
                  },
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'mixed-table-rows.json',
    );

    const steps =
      envelopes.find((envelope) => envelope.gherkinDocument)?.gherkinDocument
        ?.feature?.children[0]?.scenario?.steps ?? [];
    expect(steps).toHaveLength(1);
    expect(steps[0]?.dataTable).toBeUndefined();
  });

  it('keeps string-valued step text unchanged', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'String doc string',
          elements: [
            {
              keyword: 'Scenario',
              name: 'String argument',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a doc string',
                  text: 'line one\nline two',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'string-text.json',
    );

    const content = envelopes.find((envelope) => envelope.gherkinDocument)
      ?.gherkinDocument?.feature?.children[0]?.scenario?.steps[0]?.docString
      ?.content;
    expect(content).toBe('line one\nline two');
  });

  it('rejects number, object and mixed-array text and error-message shapes', () => {
    const cases: Array<['text' | 'error_message', unknown]> = [
      ['text', 42],
      ['text', { line: 'one' }],
      ['text', ['ok', 1]],
      ['error_message', 42],
      ['error_message', { line: 'one' }],
      ['error_message', ['ok', 1]],
    ];

    for (const [field, value] of cases) {
      const result: Record<string, unknown> = {
        status: 'failed',
        duration: 1,
      };
      const step: Record<string, unknown> = {
        keyword: 'Given ',
        name: 'a step',
      };
      if (field === 'text') step.text = value;
      else result.error_message = value;
      step.result = result;

      expect(
        () =>
          parseLegacyJson(
            JSON.stringify([
              {
                name: 'Invalid shape',
                elements: [
                  {
                    keyword: 'Scenario',
                    name: 'Bad shape',
                    steps: [step],
                  },
                ],
              },
            ]),
            'invalid-shape.json',
          ),
        `${field}: ${JSON.stringify(value)}`,
      ).toThrow(new RegExp(`Invalid legacy JSON[\\s\\S]*${field}`));
    }
  });

  it('rejects number, object and mixed-array hook output shapes', () => {
    const cases: unknown[] = [42, { line: 'one' }, ['ok', 1]];

    for (const output of cases) {
      expect(
        () =>
          parseLegacyJson(
            JSON.stringify([
              {
                name: 'Invalid hook output',
                elements: [
                  {
                    keyword: 'Scenario',
                    name: 'Bad hook output',
                    before: [{ keyword: 'Before ', hidden: true, output }],
                  },
                ],
              },
            ]),
            'invalid-hook-output.json',
          ),
        JSON.stringify(output),
      ).toThrow(/Invalid legacy JSON[\s\S]*hook 1\.output/);
    }
  });

  it('rejects malformed tag entries with the adapter prefix', () => {
    const cases: Array<[string, unknown]> = [
      ['feature null tag', [{ tags: [null] }]],
      ['element null tag', [{ elements: [{ tags: [null] }] }]],
    ];

    for (const [label, input] of cases) {
      const content = JSON.stringify(input);
      const message = legacyError(content, 'malformed-tags.json');
      expect(message, label).toMatch(
        /^Invalid legacy JSON in malformed-tags\.json: /,
      );
      expect(legacyError(content, 'malformed-tags.json'), label).toBe(message);
    }

    const valid = parseLegacyJson(
      JSON.stringify([
        {
          tags: ['@a', { name: '@b', line: 2 }],
          elements: [{ tags: ['@c', { name: '@d', line: 4 }] }],
        },
      ]),
      'valid-tags.json',
      { idPrefix: 'tags' },
    );
    const feature = valid.find((envelope) => envelope.gherkinDocument)
      ?.gherkinDocument?.feature;
    expect(feature?.tags.map((tag) => tag.name)).toEqual(['@a', '@b']);
    expect(feature?.children[0]?.scenario?.tags.map((tag) => tag.name)).toEqual(
      ['@c', '@d'],
    );
  });

  it('rejects malformed step arguments, rows, tables and keywords with the adapter prefix', () => {
    const withStep = (extra: Record<string, unknown>): unknown => [
      {
        elements: [
          {
            keyword: 'Scenario',
            steps: [
              {
                keyword: 'Given ',
                name: 'a step',
                result: { status: 'passed', duration: 1 },
                ...extra,
              },
            ],
          },
        ],
      },
    ];
    const cases: Array<[string, unknown]> = [
      ['argument rows string', withStep({ arguments: [{ rows: '' }] })],
      ['argument rows number', withStep({ arguments: [{ rows: 5 }] })],
      ['argument rows null entry', withStep({ arguments: [{ rows: [null] }] })],
      [
        'argument rows non-array cells',
        withStep({ arguments: [{ rows: [{ cells: 'x' }] }] }),
      ],
      ['rows null entry', withStep({ rows: [null] })],
      ['rows non-array cells', withStep({ rows: [{ cells: 'x' }] })],
      ['table null', withStep({ table: null })],
      ['table number', withStep({ table: 5 })],
      ['table array null entry', withStep({ table: [null] })],
      ['table array non-array cells', withStep({ table: [{ cells: 'x' }] })],
      [
        'table headings non-array',
        withStep({ table: { headings: ' ', rows: true } }),
      ],
      [
        'table rows non-array',
        withStep({ table: { headings: ['a'], rows: true } }),
      ],
      [
        'table headings with cell objects',
        withStep({ table: { headings: ['a'], rows: [{ cells: ['b'] }] } }),
      ],
      [
        'table rows cell objects non-array cells',
        withStep({ table: { rows: [{ cells: 'x' }] } }),
      ],
      [
        'step keyword non-string',
        [
          {
            elements: [
              {
                keyword: 'Scenario',
                steps: [{ keyword: 5, name: 'a step' }],
              },
            ],
          },
        ],
      ],
      ['element keyword non-string', [{ elements: [{ keyword: 5 }] }]],
      ['element type non-string', [{ elements: [{ type: 5 }] }]],
    ];

    for (const [label, input] of cases) {
      const content = JSON.stringify(input);
      const message = legacyError(content, 'malformed-step-shapes.json');
      expect(message, label).toMatch(
        /^Invalid legacy JSON in malformed-step-shapes\.json: /,
      );
      expect(legacyError(content, 'malformed-step-shapes.json'), label).toBe(
        message,
      );
    }

    const valid = parseLegacyJson(
      JSON.stringify([
        {
          elements: [
            {
              keyword: 'Scenario',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'argument rows',
                  arguments: [{ rows: [{ cells: ['a'] }] }],
                },
                {
                  keyword: 'And ',
                  name: 'step rows',
                  rows: [{ cells: ['b'] }],
                },
                {
                  keyword: 'And ',
                  name: 'table rows',
                  table: { rows: [['c']] },
                },
                {
                  keyword: 'And ',
                  name: 'table objects',
                  table: [{ cells: ['d'] }],
                },
              ],
            },
          ],
        },
      ]),
      'valid-step-shapes.json',
      { idPrefix: 'shapes' },
    );
    const steps =
      valid.find((envelope) => envelope.gherkinDocument)?.gherkinDocument
        ?.feature?.children[0]?.scenario?.steps ?? [];
    expect(
      steps.map((step) =>
        step.dataTable?.rows.flatMap((row) =>
          row.cells.map((cell) => cell.value),
        ),
      ),
    ).toEqual([['a'], ['b'], ['c'], ['d']]);
  });

  it('maps Behave hook and cleanup errors to failed', () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'Crash statuses',
          elements: [
            {
              keyword: 'Scenario',
              name: 'Hook error',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: 'hook_error', duration: 1 },
                },
              ],
            },
            {
              keyword: 'Scenario',
              name: 'Cleanup error',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: 'cleanup_error', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'crash-statuses.json',
    );

    const statuses = envelopes.flatMap((envelope) =>
      envelope.testStepFinished
        ? [envelope.testStepFinished.testStepResult.status]
        : [],
    );
    expect(statuses).toEqual([
      TestStepResultStatus.FAILED,
      TestStepResultStatus.FAILED,
    ]);
    expect(
      envelopes.find((envelope) => envelope.testRunFinished)?.testRunFinished
        ?.success,
    ).toBe(false);
  });

  it('escapes HTML-like text in a line-array doc string', async () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'HTML doc string',
          elements: [
            {
              keyword: 'Scenario',
              name: 'Escaped argument',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a doc string',
                  text: ['<img src=x onerror="alert(1)">'],
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
      'html-text.json',
    );

    const html = await renderHtml(envelopes, { title: 'Escaped doc string' });
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<img src=x onerror="alert(1)">');
  });

  it('escapes HTML-like text in a line-array error message', async () => {
    const envelopes = parseLegacyJson(
      JSON.stringify([
        {
          name: 'HTML error message',
          elements: [
            {
              keyword: 'Scenario',
              name: 'Escaped error',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a failing step',
                  result: {
                    status: 'failed',
                    duration: 1,
                    error_message: ['<img src=x onerror="alert(1)">'],
                  },
                },
              ],
            },
          ],
        },
      ]),
      'html-error.json',
    );

    const html = await renderHtml(envelopes, { title: 'Escaped error' });
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<img src=x onerror="alert(1)">');
  });

  it('keeps unsupported Behave dry-run and xfail statuses rejected', () => {
    for (const status of [
      'untested',
      'untested_pending',
      'untested_undefined',
      'pending_warn',
      'xfailed',
      'xpassed',
    ]) {
      expect(
        () =>
          parseLegacyJson(
            JSON.stringify([
              {
                name: 'Unsupported status',
                elements: [
                  {
                    keyword: 'Scenario',
                    name: status,
                    steps: [
                      {
                        keyword: 'Given ',
                        name: 'a step',
                        result: { status, duration: 1 },
                      },
                    ],
                  },
                ],
              },
            ]),
            `${status}.json`,
          ),
        status,
      ).toThrow('result.status');
    }
  });

  it('renders a minimal legacy fixture without attachments', async () => {
    const summary = await summarizeReport(minimal);
    expect(summary.counts.scenarios.total).toBe(1);
    expect(summary.attachments.total).toBe(0);

    const html = await renderReport(minimal, { title: 'Minimal' });
    expect(html).toContain('Minimal feature');
    expect(html).toContain('a minimal step');
  });

  it('uses deterministic IDs when a prefix is given', async () => {
    const first = await legacyEnvelopes(happy);
    const second = await legacyEnvelopes(happy);

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});

describe('legacy run start time', () => {
  function timedLegacy(durations: number[]): string {
    return JSON.stringify([
      {
        uri: 'features/timing.feature',
        name: 'Timing',
        elements: durations.map((duration, index) => ({
          keyword: 'Scenario',
          name: `scenario ${index + 1}`,
          steps: [
            {
              keyword: 'Given ',
              name: 'a step',
              result: { status: 'passed', duration },
            },
          ],
        })),
      },
    ]);
  }

  it('emits zero timestamps and never reads the clock without a start time', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2031-07-08T09:10:11.000Z'));
    try {
      const envelopes = parseLegacyJson(
        timedLegacy([2_000_000_000]),
        'timing.json',
        {
          idPrefix: 'clock',
        },
      );
      const starts = envelopes.flatMap((envelope) =>
        envelope.testRunStarted
          ? [envelope.testRunStarted.timestamp]
          : envelope.testCaseStarted
            ? [envelope.testCaseStarted.timestamp]
            : [],
      );

      expect(starts.length).toBeGreaterThan(1);
      expect(
        starts.every(
          (timestamp) => timestamp.seconds === 0 && timestamp.nanos === 0,
        ),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps every scenario start at zero for zero and non-zero durations', () => {
    const envelopes = parseLegacyJson(
      timedLegacy([0, 2_000_000_000, 1]),
      'timing.json',
      { idPrefix: 'durations' },
    );
    const starts = envelopes.flatMap((envelope) =>
      envelope.testCaseStarted ? [envelope.testCaseStarted.timestamp] : [],
    );

    expect(starts).toEqual([
      { seconds: 0, nanos: 0 },
      { seconds: 0, nanos: 0 },
      { seconds: 0, nanos: 0 },
    ]);
  });

  it('pins an explicit non-zero start time and advances the clock by durations', () => {
    const pin = new Date('2026-01-01T00:00:00.000Z');
    const envelopes = parseLegacyJson(
      timedLegacy([2_000_000_000, 1]),
      'timing.json',
      {
        idPrefix: 'pin',
        startedAt: pin,
      },
    );
    const runStart = envelopes.find(
      (envelope) => envelope.testRunStarted,
    )?.testRunStarted;
    const starts = envelopes.flatMap((envelope) =>
      envelope.testCaseStarted ? [envelope.testCaseStarted.timestamp] : [],
    );

    expect(runStart?.timestamp).toEqual({
      seconds: pin.getTime() / 1000,
      nanos: 0,
    });
    expect(starts).toEqual([
      { seconds: pin.getTime() / 1000, nanos: 0 },
      { seconds: pin.getTime() / 1000 + 2, nanos: 0 },
    ]);
  });

  it('treats an explicit epoch start as zero', () => {
    const envelopes = parseLegacyJson(timedLegacy([1]), 'timing.json', {
      idPrefix: 'epoch',
      startedAt: new Date(0),
    });

    expect(
      envelopes.find((envelope) => envelope.testRunStarted)?.testRunStarted
        ?.timestamp,
    ).toEqual({ seconds: 0, nanos: 0 });
    expect(
      envelopes.flatMap((envelope) =>
        envelope.testCaseStarted ? [envelope.testCaseStarted.timestamp] : [],
      ),
    ).toEqual([{ seconds: 0, nanos: 0 }]);
  });

  it('keeps the summary date-free without a start time', async () => {
    const { summarizeEnvelopes } = await import('../../src/summary.js');
    const envelopes = parseLegacyJson(timedLegacy([1]), 'timing.json', {
      idPrefix: 'summary',
    });
    const summary = summarizeEnvelopes(envelopes);

    expect(summary.schemaVersion).toBe(2);
    expect(Object.hasOwn(summary, 'date')).toBe(false);
    expect(Object.hasOwn(summary, 'startedAt')).toBe(false);
    expect(JSON.stringify(summary)).not.toContain('1970');
  });
});
