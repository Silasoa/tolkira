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
 * Shared renderer/CLI option matrix; report hashes are S26-current (static
 * reports re-pin only for the shared incident CSS).
 */
export const CHUNK_OPTION_MATRIX: readonly ChunkOptionCase[] = [
  {
    name: 'default',
    fixture: 'screenshot.ndjson',
    sha256: '5595048ca1242683bcd14226cf2d60f5352ab74943ea8e165954346a6ecd9cb1',
  },
  {
    name: 'static',
    fixture: 'screenshot.ndjson',
    static: true,
    sha256: '02a57cd1f7c6cd8aa6ea0e2a90d7747e607fbf20e25d2b7d43951515b6a1f472',
  },
  {
    name: 'German locale',
    fixture: 'screenshot.ndjson',
    locale: 'de',
    sha256: '85cf7d6324050a0ba3b8a138f8a49bedfafae965f2a907cead5a4638584718c4',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: '88538dbdf8bc388696dcec2e30316cf9b88e6d962be2181accd26898649f7800',
  },
  {
    name: 'history and Trends',
    fixture: 'screenshot.ndjson',
    history: true,
    sha256: '2547c7d33c25b1ca84eb76a69203d5d4096a02364613e5ab26b4b9ed0f3353ae',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: '3a28fbd952902336799adafd20288ef35ffc8891538bcc0f8f32ce5500e0a11b',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: 'a235a1c9e873facfca7401abbb2460e66507b6d741a9120b078be9ede08be69d',
  },
  {
    name: 'static + locale',
    fixture: 'screenshot.ndjson',
    static: true,
    locale: 'de',
    sha256: 'f62ccf5087bdeb5b6f90e4c677e0e78289b14332795ea50ae825b1e25fdd08dd',
  },
  {
    name: 'baseline + history',
    fixture: 'screenshot.ndjson',
    baseline: true,
    history: true,
    sha256: 'd9d673e61b14d5fb704cf4031298f776bfaa8ccbf1803eb98d74d50fb0caa6bd',
  },
  {
    name: 'static + attachments',
    fixture: 'attachments-presentation.ndjson',
    static: true,
    sha256: 'ddf646c938a1dc6d242abd53e338f54b7cc3034732abba0fcee877293c2421ea',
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
