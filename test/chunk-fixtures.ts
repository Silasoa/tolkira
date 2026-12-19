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

/** Shared renderer/CLI option matrix and pinned pre-change report hashes. */
export const CHUNK_OPTION_MATRIX: readonly ChunkOptionCase[] = [
  {
    name: 'default',
    fixture: 'screenshot.ndjson',
    sha256: 'b43f6e882a23bea54e3d962ddddde6b78efff6034aefefa3687e12dc58f573e8',
  },
  {
    name: 'static',
    fixture: 'screenshot.ndjson',
    static: true,
    sha256: '425c0b88e102c7404dac047baf7ba6cc7a98e9f8d75edc07915d06124b2c550e',
  },
  {
    name: 'German locale',
    fixture: 'screenshot.ndjson',
    locale: 'de',
    sha256: '8f3b2afb8386bce103bebef16a66dbe42402ddf299bdd6d75076a2743314ffb4',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: '274ad4365b2baac88d6cea0254c2c5f2174988aa34e7386129efce86b24f1775',
  },
  {
    name: 'history and Trends',
    fixture: 'screenshot.ndjson',
    history: true,
    sha256: '252687ec02ddbb38c7e4a768adc59b3053448f69a114f7edf23c1685a2c0ca13',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: '2d7436d71f839e87be117b276c044ccf2e87744c296671c3fb363c318fd00f50',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: 'b276f7e8eb2f3bf4eac2a7fedf6b177288cb3a3a2c086f5841a8e5f01409e91a',
  },
  {
    name: 'static + locale',
    fixture: 'screenshot.ndjson',
    static: true,
    locale: 'de',
    sha256: 'f7873cdb3e1b6f70db26f54f956f7c8453f3c7baca09a0f5a368af84804d79f9',
  },
  {
    name: 'baseline + history',
    fixture: 'screenshot.ndjson',
    baseline: true,
    history: true,
    sha256: '99b4bf526cde59b9ad23ac924722d7332574ca7080ec3df31e220ae9bfbf77b0',
  },
  {
    name: 'static + attachments',
    fixture: 'attachments-presentation.ndjson',
    static: true,
    sha256: 'b53174d4e2b1b7b71db870f824a94d12414a12e081e8b2a9b610540b2ce813d7',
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
