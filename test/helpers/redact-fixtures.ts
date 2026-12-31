import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Envelope } from '@cucumber/messages';
import { parseMessages } from '../../src/input/messages.js';
import { PNG_1X1 } from './render-incident-fixtures.js';

/** Synthetic producer text and Messages builder for path-redaction tests. */
export const FEATURE_URI = 'features/redaction.feature';
export const SCENARIO_NAME = 'fails with synthetic paths';
export const FEATURE_NAME = 'Redaction feature';
const FIXTURE_FILE_NAME = 'redaction.ndjson';

export const STEP_MESSAGE = `Error: login failed
    at /home/alice/proj/steps/login.js:18:9
    at C:\\Users\\alice\\proj\\steps\\login.js:18:9`;
export const REDACTED_STEP_MESSAGE = `Error: login failed
    at proj/steps/login.js:18:9
    at proj/steps/login.js:18:9`;
export const HOOK_MESSAGE =
  'Before hook failed: /home/alice (see /home/alice/proj/support/hooks.js:3:1)';
export const REDACTED_HOOK_MESSAGE =
  'Before hook failed: [redacted-path] (see proj/support/hooks.js:3:1)';
export const RUN_HOOK_MESSAGE =
  'AfterAll failed: C:\\Users\\alice\\proj\\support\\teardown.js:7:2';
export const REDACTED_RUN_HOOK_MESSAGE =
  'AfterAll failed: proj/support/teardown.js:7:2';
export const EARLIER_MESSAGE =
  'Error: first attempt failed at /home/alice/proj/retry/upload.js:4:5';
export const REDACTED_EARLIER_MESSAGE =
  'Error: first attempt failed at proj/retry/upload.js:4:5';
export interface SyntheticAttachment {
  fileName: string;
  mediaType: string;
  /** Attachment body as stored in the Cucumber Messages envelope. */
  body: string;
  /** Decoded producer text (equal to body for identity encoding). */
  rawText: string;
  redactedText: string;
  base64?: true;
}

function plainAttachment(
  fileName: string,
  mediaType: string,
  rawText: string,
  redactedText: string,
): SyntheticAttachment {
  return { fileName, mediaType, body: rawText, rawText, redactedText };
}

const SYSTEM_OUT_RAW =
  'server booted\nspring: /home/alice/proj/logs/app.log:11\nwin: C:\\Users\\alice\\proj\\logs\\app.log';
const SYSTEM_OUT_REDACTED =
  'server booted\nspring: proj/logs/app.log:11\nwin: proj/logs/app.log';
const LOG_RAW =
  'log line\n/home/alice/proj/server.js:1:1 -> C:\\Users\\alice\\proj\\server.js:2:2';
const LOG_REDACTED = 'log line\nproj/server.js:1:1 -> proj/server.js:2:2';
const BASE64_TEXT = 'base64 log /home/alice/proj/logs/base.log:5';
const BASE64_REDACTED = 'base64 log proj/logs/base.log:5';

/** Text/HTML/log/JSON/uri-list/CSV plus one base64 text attachment. */
export const TEXT_ATTACHMENTS: readonly SyntheticAttachment[] = [
  plainAttachment(
    'system-out.txt',
    'text/plain',
    SYSTEM_OUT_RAW,
    SYSTEM_OUT_REDACTED,
  ),
  plainAttachment(
    'page.html',
    'text/html',
    '<article>source /home/alice/proj/pages/index.html</article>',
    '<article>source proj/pages/index.html</article>',
  ),
  plainAttachment(
    'server.log',
    'text/x.cucumber.log+plain',
    LOG_RAW,
    LOG_REDACTED,
  ),
  plainAttachment(
    'config.json',
    'application/json',
    '{"path":"/home/alice/proj/config/app.json"}',
    '{"path":"proj/config/app.json"}',
  ),
  plainAttachment(
    'links.txt',
    'text/uri-list',
    'file:///home/alice/proj/links/source.txt',
    'proj/links/source.txt',
  ),
  plainAttachment(
    'table.csv',
    'text/csv',
    'path\n/home/alice/proj/report/table.csv',
    'path\nproj/report/table.csv',
  ),
  {
    fileName: 'base64-system-out.txt',
    mediaType: 'text/plain',
    body: Buffer.from(BASE64_TEXT, 'utf8').toString('base64'),
    rawText: BASE64_TEXT,
    redactedText: BASE64_REDACTED,
    base64: true as const,
  },
];

export const IMAGE_ATTACHMENT = {
  fileName: 'shot.png',
  mediaType: 'image/png',
  body: PNG_1X1,
};

export const SYSTEM_OUT_ATTACHMENT = TEXT_ATTACHMENTS[0]!;
export const LOG_ATTACHMENT = TEXT_ATTACHMENTS[2]!;

type Json = Record<string, unknown>;

function ndjsonLines(): Json[] {
  const duration = { seconds: 0, nanos: 1_000_000 };
  const lines: Json[] = [
    {
      gherkinDocument: {
        uri: FEATURE_URI,
        comments: [],
        feature: {
          location: { line: 1, column: 1 },
          tags: [],
          language: 'en',
          keyword: 'Feature',
          name: FEATURE_NAME,
          description: '',
          children: [
            {
              scenario: {
                id: 'redact-scenario',
                location: { line: 3, column: 3 },
                tags: [],
                keyword: 'Scenario',
                name: SCENARIO_NAME,
                description: '',
                steps: [
                  {
                    id: 'redact-ast-step',
                    location: { line: 4, column: 5 },
                    keyword: 'Given ',
                    keywordType: 'Context',
                    text: 'a failing step',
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
        id: 'redact-pickle',
        uri: FEATURE_URI,
        location: { line: 3, column: 3 },
        astNodeIds: ['redact-scenario'],
        tags: [],
        name: SCENARIO_NAME,
        language: 'en',
        steps: [
          {
            id: 'redact-pickle-step',
            text: 'a failing step',
            type: 'Context',
            astNodeIds: ['redact-ast-step'],
          },
        ],
      },
    },
    {
      hook: {
        id: 'hook-before',
        type: 'BEFORE_TEST_CASE',
        sourceReference: {
          uri: 'features/steps/hooks.ts',
          location: { line: 3 },
        },
      },
    },
    {
      hook: {
        id: 'hook-after-all',
        type: 'AFTER_TEST_RUN',
        sourceReference: {
          uri: 'features/steps/hooks.ts',
          location: { line: 9 },
        },
      },
    },
    {
      stepDefinition: {
        id: 'def-redact',
        pattern: { type: 'CUCUMBER_EXPRESSION', source: 'a failing step' },
        sourceReference: {
          uri: 'features/steps/login.ts',
          location: { line: 7 },
        },
      },
    },
    {
      testRunStarted: { id: 'run-redact', timestamp: { seconds: 0, nanos: 0 } },
    },
    {
      testCase: {
        id: 'case-redact',
        pickleId: 'redact-pickle',
        testSteps: [
          { id: 'hook-step', hookId: 'hook-before' },
          {
            id: 'main-step',
            pickleStepId: 'redact-pickle-step',
            stepDefinitionIds: ['def-redact'],
            stepMatchArgumentsLists: [{ stepMatchArguments: [] }],
          },
        ],
        testRunStartedId: 'run-redact',
      },
    },
    {
      testCaseStarted: {
        id: 'start-earlier',
        testCaseId: 'case-redact',
        timestamp: { seconds: 0, nanos: 1_000_000 },
        attempt: 0,
      },
    },
    {
      testStepStarted: {
        testCaseStartedId: 'start-earlier',
        testStepId: 'hook-step',
        timestamp: { seconds: 0, nanos: 2_000_000 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'start-earlier',
        testStepId: 'hook-step',
        testStepResult: { status: 'PASSED', duration },
        timestamp: { seconds: 0, nanos: 3_000_000 },
      },
    },
    {
      testStepStarted: {
        testCaseStartedId: 'start-earlier',
        testStepId: 'main-step',
        timestamp: { seconds: 0, nanos: 4_000_000 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'start-earlier',
        testStepId: 'main-step',
        testStepResult: {
          status: 'FAILED',
          message: EARLIER_MESSAGE,
          duration,
        },
        timestamp: { seconds: 0, nanos: 5_000_000 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: 'start-earlier',
        timestamp: { seconds: 0, nanos: 6_000_000 },
        willBeRetried: true,
      },
    },
    {
      testCaseStarted: {
        id: 'start-final',
        testCaseId: 'case-redact',
        timestamp: { seconds: 1, nanos: 0 },
        attempt: 1,
      },
    },
    {
      testStepStarted: {
        testCaseStartedId: 'start-final',
        testStepId: 'hook-step',
        timestamp: { seconds: 1, nanos: 1_000_000 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'start-final',
        testStepId: 'hook-step',
        testStepResult: {
          status: 'FAILED',
          message: HOOK_MESSAGE,
          duration,
        },
        timestamp: { seconds: 1, nanos: 2_000_000 },
      },
    },
    {
      testStepStarted: {
        testCaseStartedId: 'start-final',
        testStepId: 'main-step',
        timestamp: { seconds: 1, nanos: 3_000_000 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'start-final',
        testStepId: 'main-step',
        testStepResult: {
          status: 'FAILED',
          message: STEP_MESSAGE,
          duration,
        },
        timestamp: { seconds: 1, nanos: 4_000_000 },
      },
    },
  ];
  for (const [index, attachment] of TEXT_ATTACHMENTS.entries()) {
    lines.push({
      attachment: {
        body: attachment.body,
        ...(attachment.base64 ? { contentEncoding: 'BASE64' } : {}),
        fileName: attachment.fileName,
        mediaType: attachment.mediaType,
        testCaseStartedId: 'start-final',
        testStepId: 'main-step',
        timestamp: { seconds: 1, nanos: 5_000_000 + index },
      },
    });
  }
  lines.push(
    {
      attachment: {
        body: IMAGE_ATTACHMENT.body,
        contentEncoding: 'BASE64',
        fileName: IMAGE_ATTACHMENT.fileName,
        mediaType: IMAGE_ATTACHMENT.mediaType,
        testCaseStartedId: 'start-final',
        testStepId: 'main-step',
        timestamp: { seconds: 1, nanos: 6_000_000 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: 'start-final',
        timestamp: { seconds: 1, nanos: 7_000_000 },
        willBeRetried: false,
      },
    },
    {
      testRunHookStarted: {
        testRunStartedId: 'run-redact',
        id: 'run-hook-start',
        hookId: 'hook-after-all',
        timestamp: { seconds: 2, nanos: 0 },
      },
    },
    {
      testRunHookFinished: {
        testRunHookStartedId: 'run-hook-start',
        timestamp: { seconds: 2, nanos: 1_000_000 },
        result: {
          status: 'FAILED',
          message: RUN_HOOK_MESSAGE,
          duration,
        },
      },
    },
    {
      testRunFinished: {
        testRunStartedId: 'run-redact',
        timestamp: { seconds: 3, nanos: 0 },
        success: false,
      },
    },
  );
  return lines;
}

function redactionNdjson(): string {
  return `${ndjsonLines()
    .map((line) => JSON.stringify(line))
    .join('\n')}\n`;
}

export function redactionEnvelopes(): Envelope[] {
  return parseMessages(redactionNdjson(), FIXTURE_FILE_NAME);
}

export async function writeRedactionFixture(dir: string): Promise<string> {
  const file = path.join(dir, FIXTURE_FILE_NAME);
  await writeFile(file, redactionNdjson(), 'utf8');
  return file;
}
