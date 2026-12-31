import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { generateReport, renderReport } from '../../src/index.js';
import { buildReportModel } from '../../src/report/model.js';
import { PNG_1X1, WEBM_STUB } from '../helpers/render-incident-fixtures.js';
import {
  REDACTED_STEP_MESSAGE,
  STEP_MESSAGE,
  redactionEnvelopes,
} from '../helpers/redact-fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-surfaces-'));
  dirs.push(dir);
  return dir;
}

async function writeLegacy(dir: string, data: unknown): Promise<string> {
  const file = path.join(dir, 'input.json');
  await writeFile(file, JSON.stringify(data), 'utf8');
  return file;
}

const AUDIO_BASE64 = Buffer.from('audio-bytes').toString('base64');
const BINARY_BASE64 = 'AAECAwQ=';

function outOfScopeLegacy(): unknown[] {
  return [
    {
      uri: 'features/out-of-scope.feature',
      name: 'Feature /home/alice/proj/feature-name',
      description: 'Feature description /home/alice/proj/feature-description',
      tags: ['@feature/home/alice/proj'],
      elements: [
        {
          keyword: 'Scenario',
          type: 'scenario',
          name: 'Scenario /home/alice/proj/scenario-name',
          description:
            'Scenario description /home/alice/proj/scenario-description',
          tags: ['@scenario/home/alice/proj'],
          steps: [
            {
              keyword: 'Given ',
              name: 'step text /home/alice/proj/step-text',
              docString: '/home/alice/proj/doc-string',
              result: { status: 'passed', duration: 1_000_000 },
            },
            {
              keyword: 'And ',
              name: 'table step',
              rows: [
                {
                  cells: [
                    '/home/alice/proj/table-cell',
                    'token=secret-token-value',
                  ],
                },
              ],
              result: { status: 'passed', duration: 1_000_000 },
            },
            {
              keyword: 'Then ',
              name: 'it fails and carries media',
              result: {
                status: 'failed',
                duration: 1_000_000,
                error_message: 'Error at /home/alice/proj/fail.js:1',
              },
              embeddings: [
                {
                  data: PNG_1X1,
                  media: { type: 'image/png' },
                  fileName: '/home/alice/proj/image.png',
                },
                {
                  data: WEBM_STUB,
                  media: { type: 'video/webm' },
                  fileName: '/home/alice/proj/clip.webm',
                },
                {
                  data: AUDIO_BASE64,
                  media: { type: 'audio/mpeg' },
                  fileName: '/home/alice/proj/audio.mp3',
                },
                {
                  data: BINARY_BASE64,
                  media: { type: 'application/octet-stream' },
                  fileName: '/home/alice/proj/blob.bin',
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

describe('path redaction out-of-scope surfaces and encoded attachments', () => {
  it('leaves metadata, title, names, tags, descriptions, doc strings, tables, definitions, suggestions and media unchanged', async () => {
    const dir = await tempDir();
    const file = await writeLegacy(dir, outOfScopeLegacy());
    const options = {
      title: 'Title /home/alice/proj/secret-title',
      metadata: {
        'Custom /home/alice/proj/meta-key':
          'meta value /home/alice/proj/meta-value token=secret-token',
      },
    };
    const base = await generateReport(file, options);
    const redacted = await generateReport(file, {
      ...options,
      redactPaths: true,
    });
    const baseScenario = base.summary.scenarios[0]!;
    const redactedScenario = redacted.summary.scenarios[0]!;
    const rawStrings = [
      'Feature /home/alice/proj/feature-name',
      'Feature description /home/alice/proj/feature-description',
      '@feature/home/alice/proj',
      'Scenario /home/alice/proj/scenario-name',
      'Scenario description /home/alice/proj/scenario-description',
      '@scenario/home/alice/proj',
      'step text /home/alice/proj/step-text',
      '/home/alice/proj/doc-string',
      '/home/alice/proj/table-cell',
      'Title /home/alice/proj/secret-title',
      'Custom /home/alice/proj/meta-key',
      'meta value /home/alice/proj/meta-value',
      'token=secret-token',
    ];

    expect(baseScenario.steps[2]?.message).toBe(
      'Error at /home/alice/proj/fail.js:1',
    );
    expect(redactedScenario.steps[2]?.message).toBe('Error at proj/fail.js:1');
    expect(redacted.html).toContain('Error at proj/fail.js:1');
    expect(redacted.html).not.toContain('Error at /home/alice/proj/fail.js:1');
    expect(redactedScenario.name).toBe(baseScenario.name);
    expect(redactedScenario.feature).toBe(baseScenario.feature);
    expect(redactedScenario.uri).toBe(baseScenario.uri);
    expect(redactedScenario.tags).toEqual(baseScenario.tags);
    for (const index of [0, 1, 2]) {
      expect(redactedScenario.steps[index]?.text).toBe(
        baseScenario.steps[index]?.text,
      );
    }
    expect(redacted.summary.counts).toEqual(base.summary.counts);
    expect(redacted.summary.attachments).toEqual(base.summary.attachments);
    for (const raw of rawStrings) {
      expect(base.html, raw).toContain(raw);
      expect(redacted.html, raw).toContain(raw);
    }
    for (const needle of [
      `data:image/png;base64,${PNG_1X1}`,
      `data:video/webm;base64,${WEBM_STUB}`,
      `data:application/octet-stream;base64,${AUDIO_BASE64}`,
      `data:application/octet-stream;base64,${BINARY_BASE64}`,
    ]) {
      expect(base.html, needle).toContain(needle);
      expect(redacted.html, needle).toContain(needle);
    }
    for (const name of [
      '/home/alice/proj/image.png',
      '/home/alice/proj/clip.webm',
      '/home/alice/proj/audio.mp3',
      '/home/alice/proj/blob.bin',
    ]) {
      expect(redacted.html, name).toContain(name);
    }
    expect(redacted.html).toContain('<video');
    expect(redacted.html).toContain('data:image/png;base64,');
  });

  it('keeps definition patterns, sources and suggestion snippets raw in the model', () => {
    const envelopes = redactionEnvelopes();
    const definition = envelopes.find(
      (envelope) => envelope.stepDefinition !== undefined,
    )?.stepDefinition;
    if (!definition) throw new Error('fixture has no step definition');
    definition.pattern.source = '/home/alice/proj/steps/definition.ts';
    definition.sourceReference = {
      uri: '/home/alice/proj/steps/definitions.ts',
      location: { line: 7 },
    };
    envelopes.push({
      suggestion: {
        id: 'suggestion-redact',
        pickleStepId: 'redact-pickle-step',
        snippets: [
          {
            language: 'typescript',
            code: '// /home/alice/proj/steps/suggestion.ts\nGiven("a failing step", () => {})',
          },
        ],
      },
    });
    const raw = buildReportModel(envelopes);
    const redacted = buildReportModel(envelopes, undefined, undefined, true);
    const rawStep = raw.scenarios[0]!.steps.find(
      (step) => step.text === 'a failing step',
    )!;
    const redactedStep = redacted.scenarios[0]!.steps.find(
      (step) => step.text === 'a failing step',
    )!;

    expect(rawStep.message).toBe(STEP_MESSAGE);
    expect(redactedStep.message).toBe(REDACTED_STEP_MESSAGE);
    expect(redactedStep.definitions).toEqual(rawStep.definitions);
    expect(redactedStep.definitions?.[0]?.pattern).toBe(
      '/home/alice/proj/steps/definition.ts',
    );
    expect(redactedStep.definitions?.[0]?.source).toBe(
      rawStep.definitions?.[0]?.source,
    );
    expect(redactedStep.suggestions).toEqual(rawStep.suggestions);
    expect(redactedStep.suggestions?.[0]?.code).toContain(
      '/home/alice/proj/steps/suggestion.ts',
    );
  });

  it('redacts multi-word, UNC and apostrophe paths on report and summary surfaces', async () => {
    const dir = await tempDir();
    const message = [
      'posix: /Users/Alice Marie Smith/proj/file.js',
      'windows: C:\\Documents and Settings\\alice\\proj\\file.js',
      'unc: \\\\server\\Documents and Settings\\alice\\proj\\file.js',
      "apostrophe: '/Users/O'Brien/proj/file.js'",
      "apostrophe-windows: C:\\Users\\Mary O'Brien\\proj\\file.js",
      "apostrophe-user: /Users/Mary O'Brien Smith/proj/file.js",
    ].join('\n');
    const file = await writeLegacy(dir, [
      {
        uri: 'features/multiword.feature',
        name: 'Multiword feature',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'fails on multiword paths',
            steps: [
              {
                keyword: 'Given ',
                name: 'multiword failure',
                result: {
                  status: 'failed',
                  duration: 1_000_000,
                  error_message: message,
                },
              },
            ],
          },
        ],
      },
    ]);
    const generated = await generateReport(file, {
      title: 'Multiword paths',
      redactPaths: true,
    });
    const rendered = await renderReport(file, {
      title: 'Multiword paths',
      redactPaths: true,
    });
    const summaryMessage =
      generated.summary.scenarios[0]?.steps[0]?.message ?? '';
    const decoded = rendered
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&amp;', '&');
    const expected = [
      'posix: proj/file.js',
      'windows: proj/file.js',
      'unc: server/proj/file.js',
      "apostrophe: 'proj/file.js'",
      'apostrophe-windows: proj/file.js',
      'apostrophe-user: proj/file.js',
    ];

    for (const line of expected) {
      expect(summaryMessage, line).toContain(line);
      expect(decoded, line).toContain(line);
    }
    for (const raw of [
      'Documents and Settings',
      'Alice Marie Smith',
      "O'Brien",
      'Mary',
      'C:\\Users\\alice',
      '/home/alice',
    ]) {
      expect(summaryMessage, raw).not.toContain(raw);
      expect(decoded, raw).not.toContain(raw);
    }
  });

  it('preserves ANSI colors in a redacted log attachment', async () => {
    const dir = await tempDir();
    const file = await writeLegacy(dir, [
      {
        uri: 'features/log.feature',
        name: 'Log feature',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'logs colored paths',
            steps: [
              {
                keyword: 'Then ',
                name: 'log output',
                result: { status: 'failed', duration: 1_000_000 },
                embeddings: [
                  {
                    data:
                      '\u001b[31m/home/alice/proj/err.log\u001b[0m\n' +
                      '\u001b[1;32mC:\\Users\\alice\\proj\\ok.log\u001b[0m',
                    media: { type: 'text/x.cucumber.log+plain' },
                    fileName: 'server.log',
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    const html = await renderReport(file, {
      title: 'ANSI log',
      redactPaths: true,
    });

    expect(html).toContain('<pre class="ansiLog">');
    expect(html).toContain('<span class="ansi ansi-fg-1">proj/err.log</span>');
    expect(html).toMatch(
      /<span class="[^"]*ansi-fg-2[^"]*ansi-bold[^"]*">proj\/ok\.log<\/span>/,
    );
    expect(html).not.toContain('/home/alice');
    expect(html).not.toContain('C:\\Users\\alice');
    expect(html).toContain('server.log');
  });

  it('escapes and redacts a script-tagged HTML attachment without active markup', async () => {
    const dir = await tempDir();
    const file = await writeLegacy(dir, [
      {
        uri: 'features/html.feature',
        name: 'HTML feature',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'renders html attachment',
            steps: [
              {
                keyword: 'Then ',
                name: 'html output',
                result: { status: 'failed', duration: 1_000_000 },
                embeddings: [
                  {
                    data: '<script>alert("/home/alice/proj/pwn.js")</script><b>ok</b>',
                    media: { type: 'text/html' },
                    fileName: 'page.html',
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    const html = await renderReport(file, {
      title: 'HTML attachment',
      redactPaths: true,
    });

    expect(html).toContain(
      '&lt;script&gt;alert(&quot;proj/pwn.js&quot;)&lt;/script&gt;&lt;b&gt;ok&lt;/b&gt;',
    );
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('/home/alice');
    expect(html).toContain('(text/html)');
  });
});
