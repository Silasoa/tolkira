import { writeFile } from 'node:fs/promises';
import path from 'node:path';

interface ChunkFixtureAttachment {
  body: string;
  fileName?: string;
  mediaType?: string;
}

export interface ChunkOptionCase {
  name: string;
  fixture: string;
  sha256: string;
  static?: boolean;
  locale?: string;
  baseline?: boolean;
  history?: boolean;
}

/**
 * Shared renderer/CLI option matrix; report hashes re-pinned for the
 * post-S26 shared .triageCounts wrapping and 320 px/200% CSS hardening
 * changes (static and non-static reports).
 */
export const CHUNK_OPTION_MATRIX: readonly ChunkOptionCase[] = [
  {
    name: 'default',
    fixture: 'screenshot.ndjson',
    sha256: 'bd347ca6a06429d3e7ca48dd041167ab14bd04f69dd4f38b3425388d2ccfed87',
  },
  {
    name: 'static',
    fixture: 'screenshot.ndjson',
    static: true,
    sha256: 'd4a7cd4ca622ae0d32382a1c5be965f93203bf7a68e82ba4b18deefb5b0fee12',
  },
  {
    name: 'German locale',
    fixture: 'screenshot.ndjson',
    locale: 'de',
    sha256: '5670163cdba125d700bdda820ce654a5ad1d2c5b33a769aa319c8124659aef8a',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: 'c8f0fdb25a7bc7ba68b08f71807379be8a36b173faf423d80fcb4b7fb844e926',
  },
  {
    name: 'history and Trends',
    fixture: 'screenshot.ndjson',
    history: true,
    sha256: 'c6c3d9a10dce3dec89eca48a11751e302a6efa60b5ce646273029a199efc7022',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: '95e694609b55cc5264b56607295846c8402656febbdf178a03cdecac445840c9',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: '2abce965a5b454a6c979318ac7aab700c82406b0148d5f3de69d8af1d1ce782f',
  },
  {
    name: 'static + locale',
    fixture: 'screenshot.ndjson',
    static: true,
    locale: 'de',
    sha256: 'd97ceea86f2417c199fb2f136ae9aead76b44bb11b024a7bb2ce1b7809134c60',
  },
  {
    name: 'baseline + history',
    fixture: 'screenshot.ndjson',
    baseline: true,
    history: true,
    sha256: 'd1250796790685b364c8d06b2d500836611604e8622e668623e827767af5f59a',
  },
  {
    name: 'static + attachments',
    fixture: 'attachments-presentation.ndjson',
    static: true,
    sha256: '24f5c4d22f676a8d00a87fe03ac1755f332963193b17f67530b0f9f778176dbf',
  },
];

export interface ChunkFixtureOptions {
  featureName?: string;
  scenarioName: string;
  attachments?: ChunkFixtureAttachment[];
}

/** Writes a minimal Messages NDJSON fixture with optional step attachments. */
export async function writeChunkMessages(
  dir: string,
  name: string,
  options: ChunkFixtureOptions,
): Promise<string> {
  const file = path.join(dir, name);
  const featureName = options.featureName ?? 'Chunk boundary feature';
  const attachments = options.attachments ?? [];
  const lines = [
    {
      source: {
        data: `Feature: ${featureName}\n\n  Scenario: ${options.scenarioName}\n    Given attachments\n`,
        uri: 'features/chunk-boundary.feature',
        mediaType: 'text/x.cucumber.gherkin+plain',
      },
    },
    {
      gherkinDocument: {
        uri: 'features/chunk-boundary.feature',
        comments: [],
        feature: {
          tags: [],
          location: { line: 1, column: 1 },
          language: 'en',
          keyword: 'Feature',
          name: featureName,
          description: '',
          children: [
            {
              scenario: {
                id: 'chunk-scenario',
                tags: [],
                location: { line: 3, column: 3 },
                keyword: 'Scenario',
                name: options.scenarioName,
                description: '',
                steps: [
                  {
                    id: 'chunk-step',
                    location: { line: 4, column: 5 },
                    keyword: 'Given ',
                    keywordType: 'Context',
                    text: 'attachments',
                  },
                ],
                examples: [],
              },
            },
          ],
        },
      },
    },
    {
      pickle: {
        id: 'chunk-pickle',
        uri: 'features/chunk-boundary.feature',
        astNodeIds: ['chunk-scenario'],
        tags: [],
        name: options.scenarioName,
        language: 'en',
        steps: [
          {
            id: 'chunk-pickle-step',
            text: 'attachments',
            type: 'Context',
            astNodeIds: ['chunk-step'],
          },
        ],
      },
    },
    {
      testRunStarted: {
        id: 'chunk-run',
        timestamp: { seconds: 1, nanos: 0 },
      },
    },
    {
      testCase: {
        id: 'chunk-test-case',
        pickleId: 'chunk-pickle',
        testRunStartedId: 'chunk-run',
        testSteps: [
          { id: 'chunk-test-step', pickleStepId: 'chunk-pickle-step' },
        ],
      },
    },
    {
      testCaseStarted: {
        id: 'chunk-started',
        testCaseId: 'chunk-test-case',
        attempt: 0,
        timestamp: { seconds: 1, nanos: 1_000_000 },
      },
    },
    ...attachments.map((attachment, index) => ({
      attachment: {
        body: attachment.body,
        mediaType: attachment.mediaType ?? 'text/plain',
        fileName: attachment.fileName ?? `attachment-${index + 1}.txt`,
        testCaseStartedId: 'chunk-started',
        testStepId: 'chunk-test-step',
        timestamp: { seconds: 1, nanos: 2_000_000 + index },
      },
    })),
    {
      testStepFinished: {
        testCaseStartedId: 'chunk-started',
        testStepId: 'chunk-test-step',
        testStepResult: {
          status: 'PASSED',
          duration: { seconds: 0, nanos: 1_000_000 },
        },
        timestamp: { seconds: 1, nanos: 3_000_000 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: 'chunk-started',
        timestamp: { seconds: 1, nanos: 4_000_000 },
        willBeRetried: false,
      },
    },
    {
      testRunFinished: {
        testRunStartedId: 'chunk-run',
        timestamp: { seconds: 1, nanos: 5_000_000 },
        success: true,
      },
    },
  ];
  await writeFile(
    file,
    `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`,
    'utf8',
  );
  return file;
}
