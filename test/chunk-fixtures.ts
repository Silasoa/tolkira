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
    sha256: '247af9e35a212b53b99f8e83d66c092b42245d0b50a568c0249241cf8d1c8b60',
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
    sha256: '3b4c29694ec286323d5f6e8672361888c348b7c836b2bbe1a765c34ddc08db06',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: '2ba5c5170e3971945a9daa2545b546894ad271960f36bc73c0915f1445ff9af3',
  },
  {
    name: 'history and Trends',
    fixture: 'screenshot.ndjson',
    history: true,
    sha256: '22a64c9c97d5919da12528d2b95c3aacbdd857151b60249e14e70802b24a9f9f',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: 'dcc80edc449073ed7d8a85906640c979fac98af5588118b1d16e697d09f726c0',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: '8eb6e4f25d57c2d34645329e0bb5033fda72b0a5f0265ee9f474a02e85ec3faf',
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
    sha256: '6b2ca2e70eb0aa3ee1a7df1f626ae31e6d60154e1ffd728dac13664f90e4c25a',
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
