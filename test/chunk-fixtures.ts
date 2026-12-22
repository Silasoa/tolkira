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
 * Shared renderer/CLI option matrix; non-static report hashes are S24-current,
 * static hashes stay pre-change.
 */
export const CHUNK_OPTION_MATRIX: readonly ChunkOptionCase[] = [
  {
    name: 'default',
    fixture: 'screenshot.ndjson',
    sha256: '6e09a62508af68eebb310f99dabb40daf06af77ca8c6e59726ca7d1458d427fc',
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
    sha256: 'e0c4121d544624dcb091299d0108f2769d9464949d0fc67019630435a08e677e',
  },
  {
    name: 'baseline',
    fixture: 'screenshot.ndjson',
    baseline: true,
    sha256: 'a387aa65de6b506fad472a37f36876a082544481eb297e8ede3d617bef37a2e2',
  },
  {
    name: 'history and Trends',
    fixture: 'screenshot.ndjson',
    history: true,
    sha256: '0568016703ec1377a09534c285f3270cb1a84b0c5109b9adc19a7d4158ffef20',
  },
  {
    name: 'attachments',
    fixture: 'attachments-presentation.ndjson',
    sha256: '3638220ea8e4c1ecf04b6c3591c5cca4ac3abc902942bcda790fc5a59123a3b2',
  },
  {
    name: 'empty run',
    fixture: 'empty.ndjson',
    sha256: '59d48501affd99be33c047fe5cb41bbaa95b4010838d9b685d7d49af0c5bc9f2',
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
    sha256: '1d32e6de2106da375bd72da5ff359f140a85e475039abb054df6117b606713db',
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
