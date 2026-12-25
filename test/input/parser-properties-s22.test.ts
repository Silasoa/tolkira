import { deepStrictEqual, ok, strictEqual } from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { test } from '@fast-check/vitest';
import * as fc from 'fast-check';
import { fixturePath } from '../helpers/fixtures.js';
import { ENVELOPE_KEYS, parseMessages } from '../../src/input/messages.js';
import { parseJUnitXml } from '../../src/input/junit.js';
import { parseLegacyJson, parseLegacyValue } from '../../src/input/legacy.js';
import { parsePlaywrightJson } from '../../src/input/playwright.js';

const TIMEOUT_MS = 20_000;

const SOURCE_LEGACY = 's22/property-legacy.json';
const SOURCE_MESSAGES = 's22/property-messages.ndjson';
const SOURCE_JUNIT = 's22/property-junit.xml';
const SOURCE_PLAYWRIGHT = 's22/property-playwright.json';

const LEGACY_OPTIONS = {
  idPrefix: 's22',
  startedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const SPECIAL_TEXT = [
  '',
  '\uFEFF',
  '\u0000',
  '\u0007',
  '\u001B[31m',
  '\u001B]8;;x\u0007',
  '\u202E',
  '\uD800',
  '\uDC00',
  '\uD800a',
  'a\uDC00',
  '\uFFFD',
  'é',
  '😀',
  'a',
  'Given ',
  '@tag',
  '<tag>',
  '</tag>',
  '&amp;',
  ']]>',
  '--',
  '\\',
  '"',
  "'",
  '/',
  ':',
  ';',
  ',',
  '%',
  '\n',
  '\r\n',
  '\t',
  ' features/a.feature ',
] as const;

const shortTextArb = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.string({ maxLength: 24, unit: 'grapheme-ascii' }),
  },
  {
    weight: 4,
    arbitrary: fc
      .array(
        fc.oneof(
          fc.constantFrom(...SPECIAL_TEXT),
          fc.string({ maxLength: 4, unit: 'binary' }),
        ),
        { maxLength: 8 },
      )
      .map((parts) => parts.join('')),
  },
  { weight: 1, arbitrary: fc.constantFrom(...SPECIAL_TEXT) },
);

const riskyTextArb = fc.oneof(
  { weight: 3, arbitrary: shortTextArb },
  {
    weight: 2,
    arbitrary: fc
      .tuple(fc.constantFrom('\uD800', '\uDC00', '\uD83D'), shortTextArb)
      .map(([prefix, text]) => prefix + text),
  },
);

const EDGE_NUMBERS = [
  0,
  -0,
  1,
  -1,
  1.5,
  1e308,
  -1e308,
  Number.MAX_SAFE_INTEGER,
  Number.MIN_SAFE_INTEGER,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
] as const;

const finiteNumberArb = fc.oneof(
  fc.constantFrom(
    0,
    -0,
    1,
    -1,
    1.5,
    250,
    1e9,
    1e308,
    Number.MAX_SAFE_INTEGER,
    Number.MIN_SAFE_INTEGER,
  ),
  fc.integer({ min: -1000, max: 1000 }),
  fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }),
);

const numberArb = fc.oneof(
  fc.constantFrom(...EDGE_NUMBERS),
  fc.integer({ min: -1000, max: 1000 }),
  fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }),
);

const weirdScalarArb = fc.oneof(
  fc.constant(null),
  fc.boolean(),
  numberArb,
  shortTextArb,
);

const KEY_POOL = [
  ...new Set([
    'uri',
    'name',
    'keyword',
    'type',
    'description',
    'line',
    'column',
    'location',
    'status',
    'duration',
    'result',
    'steps',
    'tags',
    'elements',
    'before',
    'after',
    'embeddings',
    'arguments',
    'rows',
    'table',
    'cells',
    'headings',
    'content',
    'value',
    'data',
    'media',
    'mime_type',
    'fileName',
    'output',
    'error_message',
    'docString',
    'match',
    'hidden',
    'text',
    'suites',
    'specs',
    'tests',
    'results',
    'errors',
    'error',
    'attachments',
    'contentType',
    'body',
    'stdout',
    'stderr',
    'retry',
    'startTime',
    'annotations',
    'projectName',
    'projectId',
    'expectedStatus',
    'config',
    'stats',
    'meta',
    'protocolVersion',
    'implementation',
    'runtime',
    'os',
    'cpu',
    'testCase',
    'pickle',
    'testCaseStarted',
    'testStepStarted',
    'testStepFinished',
    'testStepResult',
    'timestamp',
    'seconds',
    'nanos',
    'attempt',
    'success',
    'comments',
    'feature',
    'gherkinDocument',
    'testRunStarted',
    'testRunFinished',
    'mediaType',
    'url',
    'source',
    'message',
    'sourceReference',
    'testRunStartedId',
    'hookId',
    'testRunHookStartedId',
    'testRunHookFinished',
    'suggestion',
    'parameterType',
    'undefinedParameterType',
    'version',
    'projects',
  ]),
];

const keyArb = fc.oneof(
  { weight: 8, arbitrary: fc.constantFrom(...KEY_POOL) },
  { weight: 1, arbitrary: shortTextArb },
);

function optionalRecord(
  model: Record<string, fc.Arbitrary<unknown>>,
): fc.Arbitrary<Record<string, unknown>> {
  return fc.record(model, {
    requiredKeys: [],
  }) as fc.Arbitrary<Record<string, unknown>>;
}

function arbitraryValue(
  depth: number,
  key: fc.Arbitrary<string> = keyArb,
): fc.Arbitrary<unknown> {
  if (depth <= 0) return weirdScalarArb;
  return fc.oneof(
    { weight: 5, arbitrary: weirdScalarArb },
    {
      weight: 1,
      arbitrary: fc.array(arbitraryValue(depth - 1, key), { maxLength: 3 }),
    },
    {
      weight: 1,
      arbitrary: fc.dictionary(key, arbitraryValue(depth - 1, key), {
        maxKeys: 3,
      }),
    },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: unknown };

async function settle<T>(
  run: () => T | Promise<T>,
): Promise<Outcome<Awaited<T>>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, error };
  }
}

function assertAdapterError(
  label: string,
  error: unknown,
  accepts: (message: string) => boolean,
): void {
  if (!(error instanceof Error)) {
    throw new TypeError(`${label}: parser threw a non-Error value`);
  }
  if (!accepts(error.message)) {
    throw new Error(`${label}: error lacks adapter prefix: ${error.message}`);
  }
}

function assertEnvelopeArray(label: string, value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${label}: expected a non-empty envelope array`);
  }
  for (const envelope of value) {
    if (!isRecord(envelope)) {
      throw new Error(`${label}: envelope must be an object`);
    }
    const keys = Object.keys(envelope);
    if (keys.length !== 1 || !ENVELOPE_KEYS.has(keys[0] ?? '')) {
      throw new Error(
        `${label}: envelope must have exactly one known key, got ${keys.join(',')}`,
      );
    }
  }
}

async function verifyOutcome<T>(
  label: string,
  run: () => T | Promise<T>,
  verifySuccess: (value: Awaited<T>) => void,
  acceptsError: (message: string) => boolean,
): Promise<void> {
  const first = await settle(run);
  const second = await settle(run);
  if (first.ok) {
    verifySuccess(first.value);
    if (!second.ok) {
      throw new Error(`${label}: second run rejected after first succeeded`);
    }
    deepStrictEqual(second.value, first.value);
    return;
  }
  assertAdapterError(label, first.error, acceptsError);
  if (second.ok) {
    throw new Error(`${label}: second run succeeded after first rejected`);
  }
  assertAdapterError(label, second.error, acceptsError);
  strictEqual((second.error as Error).message, (first.error as Error).message);
}

// ---------------------------------------------------------------------------
// Legacy JSON generators
// ---------------------------------------------------------------------------

const legacyTagArb = fc.oneof(
  shortTextArb,
  optionalRecord({
    name: fc.oneof(shortTextArb, weirdScalarArb),
    line: fc.oneof(numberArb, weirdScalarArb),
  }),
  fc.constant(null),
  numberArb,
  fc.boolean(),
);

const legacyTagListArb = fc.oneof(
  { weight: 6, arbitrary: fc.array(legacyTagArb, { maxLength: 3 }) },
  { weight: 1, arbitrary: weirdScalarArb },
);

const legacyRowArb = fc.oneof(
  optionalRecord({
    cells: fc.oneof(fc.array(shortTextArb, { maxLength: 2 }), weirdScalarArb),
  }),
  fc.constant(null),
  numberArb,
  shortTextArb,
);

const legacyRowsArb = fc.array(legacyRowArb, { maxLength: 2 });

const legacyStepResultArb = fc.oneof(
  optionalRecord({
    status: fc.oneof(
      fc.constantFrom(
        'passed',
        'failed',
        'skipped',
        'pending',
        'undefined',
        'ambiguous',
        'error',
        'hook_error',
        'cleanup_error',
        'bogus',
      ),
      shortTextArb,
      numberArb,
      fc.constant(null),
    ),
    duration: numberArb,
    error_message: fc.oneof(
      shortTextArb,
      fc.array(shortTextArb, { maxLength: 2 }),
      numberArb,
      fc.constant(null),
    ),
  }),
  weirdScalarArb,
);

const legacyArgumentArb = optionalRecord({
  content: fc.oneof(shortTextArb, numberArb, fc.constant(null)),
  line: fc.oneof(numberArb, shortTextArb),
  rows: fc.oneof(legacyRowsArb, weirdScalarArb),
});

const legacyEmbeddingArb = optionalRecord({
  data: fc.oneof(shortTextArb, numberArb, fc.constant(null)),
  media: fc.oneof(
    optionalRecord({ type: fc.oneof(shortTextArb, numberArb) }),
    weirdScalarArb,
  ),
  mime_type: fc.oneof(shortTextArb, numberArb),
  name: fc.oneof(shortTextArb, numberArb),
  fileName: fc.oneof(shortTextArb, numberArb),
});

const legacyTableObjectArb = optionalRecord({
  headings: fc.oneof(fc.array(shortTextArb, { maxLength: 2 }), weirdScalarArb),
  rows: fc.oneof(
    fc.oneof(
      fc.array(
        fc.oneof(
          fc.array(shortTextArb, { maxLength: 2 }),
          optionalRecord({
            cells: fc.oneof(
              fc.array(shortTextArb, { maxLength: 2 }),
              weirdScalarArb,
            ),
          }),
          fc.constant(null),
        ),
        { maxLength: 2 },
      ),
      weirdScalarArb,
    ),
  ),
});

const legacyStepArb = optionalRecord({
  keyword: fc.oneof(
    {
      weight: 6,
      arbitrary: fc.constantFrom('Given ', 'When ', 'Then ', 'And ', '* '),
    },
    { weight: 1, arbitrary: shortTextArb },
  ),
  name: shortTextArb,
  line: numberArb,
  hidden: fc.boolean(),
  text: fc.oneof(
    shortTextArb,
    fc.array(shortTextArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  output: fc.oneof(
    shortTextArb,
    fc.array(shortTextArb, { maxLength: 2 }),
    fc.constant(null),
    weirdScalarArb,
  ),
  result: legacyStepResultArb,
  embeddings: fc.oneof(
    fc.array(fc.oneof(legacyEmbeddingArb, weirdScalarArb), { maxLength: 2 }),
    weirdScalarArb,
  ),
  arguments: fc.oneof(
    fc.array(fc.oneof(legacyArgumentArb, weirdScalarArb), { maxLength: 2 }),
    weirdScalarArb,
  ),
  docString: fc.oneof(
    shortTextArb,
    optionalRecord({
      content: fc.oneof(shortTextArb, numberArb, fc.constant(null)),
      value: fc.oneof(shortTextArb, numberArb),
      line: fc.oneof(numberArb, shortTextArb),
      contentType: shortTextArb,
      content_type: shortTextArb,
    }),
    weirdScalarArb,
  ),
  rows: fc.oneof(legacyRowsArb, weirdScalarArb),
  table: fc.oneof(legacyRowsArb, legacyTableObjectArb, weirdScalarArb),
  match: optionalRecord({ location: shortTextArb }),
});

const legacyTagsFeatureArb = optionalRecord({
  uri: riskyTextArb,
  keyword: shortTextArb,
  name: shortTextArb,
  description: fc.oneof(
    shortTextArb,
    fc.array(shortTextArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  line: numberArb,
  tags: legacyTagListArb,
  elements: fc.oneof(
    { weight: 8, arbitrary: fc.constant([]) },
    {
      weight: 1,
      arbitrary: fc.array(
        fc.oneof(fc.constant(null), numberArb, shortTextArb),
        { maxLength: 2 },
      ),
    },
  ),
});

const legacyCleanTagArb = optionalRecord({
  name: shortTextArb,
  line: numberArb,
});

const legacyScenarioElementArb = optionalRecord({
  keyword: fc.oneof(fc.constantFrom('Scenario', 'Background'), shortTextArb),
  type: fc.oneof(fc.constantFrom('scenario', 'background'), shortTextArb),
  name: shortTextArb,
  description: fc.oneof(
    shortTextArb,
    fc.array(shortTextArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  line: numberArb,
  status: fc.oneof(
    fc.constantFrom('passed', 'failed', 'skipped'),
    shortTextArb,
    numberArb,
  ),
  tags: fc.array(legacyCleanTagArb, { maxLength: 2 }),
  steps: fc.oneof(
    { weight: 8, arbitrary: fc.array(legacyStepArb, { maxLength: 3 }) },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  before: fc.oneof(
    { weight: 6, arbitrary: fc.array(legacyStepArb, { maxLength: 2 }) },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  after: fc.oneof(
    { weight: 6, arbitrary: fc.array(legacyStepArb, { maxLength: 2 }) },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
});

const legacyValidResultArb = fc.record({
  status: fc.constantFrom(
    'passed',
    'failed',
    'skipped',
    'pending',
    'undefined',
    'ambiguous',
  ),
  duration: finiteNumberArb,
});

const legacyStepCoreArb = {
  keyword: fc.constant('Given '),
  name: riskyTextArb,
  line: finiteNumberArb,
  result: legacyValidResultArb,
};

const legacyValidStepArb = fc.record({
  ...legacyStepCoreArb,
  arguments: fc.array(
    fc.record({ rows: fc.oneof(legacyRowsArb, weirdScalarArb) }),
    { minLength: 1, maxLength: 2 },
  ),
});

function legacyStepsFeatureArbFor(
  stepArb: fc.Arbitrary<unknown>,
): fc.Arbitrary<unknown> {
  return fc.record({
    uri: riskyTextArb,
    keyword: fc.constant('Feature'),
    name: riskyTextArb,
    description: riskyTextArb,
    line: finiteNumberArb,
    tags: fc.constant([]),
    elements: fc.array(
      fc.record({
        keyword: fc.constant('Scenario'),
        type: fc.constant('scenario'),
        name: riskyTextArb,
        description: riskyTextArb,
        line: finiteNumberArb,
        tags: fc.constant([]),
        steps: fc.array(stepArb, { minLength: 1, maxLength: 2 }),
      }),
      { minLength: 1, maxLength: 2 },
    ),
  });
}

const legacyStepsFeatureArb = legacyStepsFeatureArbFor(legacyValidStepArb);

const legacyRowsTableFeatureArb = legacyStepsFeatureArbFor(
  fc.oneof(
    fc.record({ ...legacyStepCoreArb, rows: legacyRowsArb }),
    fc.record({
      ...legacyStepCoreArb,
      table: fc.oneof(legacyRowsArb, legacyTableObjectArb, weirdScalarArb),
    }),
  ),
);

const legacyFeatureArrayArb = fc.array(
  fc.oneof(
    { weight: 4, arbitrary: legacyTagsFeatureArb },
    { weight: 5, arbitrary: legacyStepsFeatureArb },
    { weight: 1, arbitrary: legacyScenarioElementArb },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  { maxLength: 2 },
);

const legacyTextFragmentArb = fc.oneof(
  fc.string({ maxLength: 96, unit: 'binary' }),
  fc
    .array(
      fc.constantFrom(
        '{',
        '}',
        '[',
        ']',
        '"',
        ':',
        ',',
        '\\',
        'null',
        'true',
        'false',
        '0',
        '1e999',
        '@',
        '\uFEFF',
        '\uD800',
        '\n',
        ' ',
        'elements',
        'tags',
      ),
      { maxLength: 24 },
    )
    .map((parts) => parts.join('')),
  fc
    .tuple(legacyFeatureArrayArb, fc.integer({ min: 0, max: 60 }))
    .map(([value, cut]) => {
      const text = JSON.stringify(value) ?? '';
      return text.slice(0, Math.min(text.length, cut));
    }),
  fc.constantFrom(
    '',
    ' ',
    '\uFEFF',
    'null',
    'false',
    '{}',
    '[]',
    '[{',
    '{"uri":',
    '[{"elements":[{"steps":[',
    '\uFEFF[]',
    '\uFEFF{"a":1}',
    '["\\uD800"]',
    '["\uD800"]',
    '["\u0000"]',
  ),
);

const legacyJsonTextArb = fc
  .tuple(
    fc.boolean(),
    fc.oneof(
      {
        weight: 3,
        arbitrary: legacyFeatureArrayArb.map(
          (value) => JSON.stringify(value) ?? '',
        ),
      },
      { weight: 2, arbitrary: legacyTextFragmentArb },
      {
        weight: 1,
        arbitrary: arbitraryValue(2).map(
          (value) => JSON.stringify(value) ?? '',
        ),
      },
    ),
  )
  .map(([bom, text]) => (bom ? '\uFEFF' : '') + text);

// ---------------------------------------------------------------------------
// Cucumber Messages NDJSON generators
// ---------------------------------------------------------------------------

function singleEnvelopeLineArb(
  key: string,
  payloadArb: fc.Arbitrary<unknown>,
): fc.Arbitrary<string> {
  return payloadArb.map((payload) => JSON.stringify({ [key]: payload }));
}

const messageTimestampArb = optionalRecord({
  seconds: numberArb,
  nanos: numberArb,
});

const messageStepResultArb = fc.oneof(
  optionalRecord({
    status: fc.oneof(
      fc.constantFrom(
        'PASSED',
        'FAILED',
        'SKIPPED',
        'PENDING',
        'UNDEFINED',
        'AMBIGUOUS',
        'UNKNOWN',
        'passed',
        'bogus',
      ),
      shortTextArb,
      numberArb,
      fc.constant(null),
    ),
    duration: fc.oneof(messageTimestampArb, weirdScalarArb),
    message: fc.oneof(shortTextArb, numberArb, fc.constant(null)),
    exception: arbitraryValue(1),
  }),
  weirdScalarArb,
);

const messageStringOrWrongArb = fc.oneof(
  shortTextArb,
  numberArb,
  fc.boolean(),
  fc.constant(null),
);

const validMessageLinesArb = fc.oneof(
  singleEnvelopeLineArb(
    'meta',
    fc.record({
      protocolVersion: shortTextArb,
      implementation: fc.record({ name: shortTextArb }),
      runtime: fc.record({ name: shortTextArb }),
      os: fc.record({ name: shortTextArb }),
      cpu: fc.record({ name: shortTextArb }),
    }),
  ),
  singleEnvelopeLineArb(
    'attachment',
    fc.record({ body: shortTextArb, mediaType: shortTextArb }),
  ),
  singleEnvelopeLineArb(
    'testRunStarted',
    fc.record({
      timestamp: fc.record({ seconds: numberArb, nanos: numberArb }),
    }),
  ),
);

const messageEnvelopeLineArb = fc.oneof(
  { weight: 8, arbitrary: validMessageLinesArb },
  singleEnvelopeLineArb(
    'meta',
    optionalRecord({
      protocolVersion: messageStringOrWrongArb,
      implementation: fc.oneof(
        optionalRecord({ name: shortTextArb, version: shortTextArb }),
        weirdScalarArb,
      ),
      runtime: fc.oneof(
        optionalRecord({ name: shortTextArb, version: shortTextArb }),
        weirdScalarArb,
      ),
      os: fc.oneof(
        optionalRecord({ name: shortTextArb, version: shortTextArb }),
        weirdScalarArb,
      ),
      cpu: fc.oneof(optionalRecord({ name: shortTextArb }), weirdScalarArb),
      extra: arbitraryValue(1),
    }),
  ),
  singleEnvelopeLineArb(
    'source',
    optionalRecord({
      uri: messageStringOrWrongArb,
      data: messageStringOrWrongArb,
      mediaType: messageStringOrWrongArb,
    }),
  ),
  singleEnvelopeLineArb(
    'gherkinDocument',
    optionalRecord({
      uri: messageStringOrWrongArb,
      feature: arbitraryValue(2),
      comments: fc.oneof(
        fc.array(arbitraryValue(1), { maxLength: 2 }),
        weirdScalarArb,
      ),
    }),
  ),
  singleEnvelopeLineArb(
    'pickle',
    optionalRecord({
      id: messageStringOrWrongArb,
      uri: messageStringOrWrongArb,
      name: messageStringOrWrongArb,
      steps: fc.oneof(
        fc.array(arbitraryValue(1), { maxLength: 2 }),
        weirdScalarArb,
      ),
      tags: fc.oneof(
        fc.array(arbitraryValue(1), { maxLength: 2 }),
        weirdScalarArb,
      ),
      astNodeIds: fc.oneof(
        fc.array(arbitraryValue(1), { maxLength: 2 }),
        weirdScalarArb,
      ),
    }),
  ),
  singleEnvelopeLineArb(
    'testCase',
    optionalRecord({
      id: messageStringOrWrongArb,
      pickleId: messageStringOrWrongArb,
      testSteps: fc.oneof(
        fc.array(arbitraryValue(1), { maxLength: 2 }),
        weirdScalarArb,
      ),
    }),
  ),
  singleEnvelopeLineArb(
    'testCaseStarted',
    optionalRecord({
      id: messageStringOrWrongArb,
      testCaseId: messageStringOrWrongArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
      attempt: fc.oneof(
        numberArb,
        fc.constantFrom(0, 1, 2, -1, 1.5),
        shortTextArb,
      ),
    }),
  ),
  singleEnvelopeLineArb(
    'testStepStarted',
    optionalRecord({
      testCaseStartedId: messageStringOrWrongArb,
      testStepId: messageStringOrWrongArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'testStepFinished',
    optionalRecord({
      testCaseStartedId: messageStringOrWrongArb,
      testStepId: messageStringOrWrongArb,
      testStepResult: messageStepResultArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'testCaseFinished',
    optionalRecord({
      testCaseStartedId: messageStringOrWrongArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
      willBeRetried: fc.oneof(fc.boolean(), weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'testRunStarted',
    optionalRecord({
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'testRunFinished',
    optionalRecord({
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
      success: fc.oneof(fc.boolean(), weirdScalarArb),
      testRunStartedId: messageStringOrWrongArb,
    }),
  ),
  singleEnvelopeLineArb(
    'attachment',
    optionalRecord({
      body: messageStringOrWrongArb,
      url: messageStringOrWrongArb,
      mediaType: messageStringOrWrongArb,
      contentEncoding: shortTextArb,
      fileName: shortTextArb,
    }),
  ),
  singleEnvelopeLineArb(
    'externalAttachment',
    optionalRecord({
      url: messageStringOrWrongArb,
      mediaType: messageStringOrWrongArb,
    }),
  ),
  singleEnvelopeLineArb(
    'hook',
    optionalRecord({
      id: messageStringOrWrongArb,
      sourceReference: fc.oneof(
        optionalRecord({ uri: shortTextArb, location: arbitraryValue(1) }),
        weirdScalarArb,
      ),
    }),
  ),
  singleEnvelopeLineArb(
    'testRunHookStarted',
    optionalRecord({
      id: messageStringOrWrongArb,
      testRunStartedId: messageStringOrWrongArb,
      hookId: messageStringOrWrongArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'testRunHookFinished',
    optionalRecord({
      testRunHookStartedId: messageStringOrWrongArb,
      result: messageStepResultArb,
      timestamp: fc.oneof(messageTimestampArb, weirdScalarArb),
    }),
  ),
  singleEnvelopeLineArb(
    'parseError',
    optionalRecord({
      message: messageStringOrWrongArb,
      source: fc.oneof(
        optionalRecord({ uri: shortTextArb, location: arbitraryValue(1) }),
        weirdScalarArb,
      ),
    }),
  ),
  singleEnvelopeLineArb('stepDefinition', arbitraryValue(2)),
  singleEnvelopeLineArb('parameterType', arbitraryValue(2)),
  singleEnvelopeLineArb('undefinedParameterType', arbitraryValue(2)),
  singleEnvelopeLineArb('suggestion', arbitraryValue(2)),
  fc
    .dictionary(keyArb, arbitraryValue(2), { maxKeys: 2 })
    .map((value) => JSON.stringify(value)),
  arbitraryValue(2).map((value) => JSON.stringify(value)),
);

const messagesRawLineArb = fc.oneof(
  fc.string({ maxLength: 96, unit: 'binary' }),
  fc.constantFrom(
    '',
    ' ',
    '\uFEFF',
    '{}',
    '[]',
    'null',
    '{"meta":',
    '{"meta":{},"extra":{}}',
    '{"unknown":{}}',
    '{"__proto__":{}}',
    '\uFEFF{"testRunStarted":{"timestamp":{}}}',
    '{"attachment":{"body":"x"}}',
    '{"meta":{"protocolVersion":"27"',
    '\uD800',
    '\u0000',
  ),
  fc
    .array(
      fc.constantFrom(
        '{',
        '}',
        '[',
        ']',
        '"',
        ':',
        ',',
        '\\',
        'meta',
        'pickle',
        'null',
        'true',
        '0',
        '\uFEFF',
        '\uD800',
      ),
      { maxLength: 24 },
    )
    .map((parts) => parts.join('')),
);

const messagesContentArb = fc
  .tuple(
    fc.array(
      fc.oneof(
        { weight: 6, arbitrary: messageEnvelopeLineArb },
        { weight: 2, arbitrary: messagesRawLineArb },
      ),
      { maxLength: 3 },
    ),
    fc.constantFrom('\n', '\r\n', '\n\n'),
    fc.boolean(),
    fc.constantFrom('', ' ', '\uFEFF', ' \n', '\t'),
    fc.constantFrom('', '\n', '\r\n'),
  )
  .map(
    ([lines, separator, bom, leading, trailing]) =>
      `${bom ? '\uFEFF' : ''}${leading}${lines.join(separator)}${trailing}`,
  );

// ---------------------------------------------------------------------------
// JUnit XML generators
// ---------------------------------------------------------------------------

const XML_ATTR_NAMES = [
  'name',
  'classname',
  'time',
  'message',
  'description',
  'tests',
  'failures',
  'errors',
  'skipped',
  'file',
  'line',
  'column',
  'testsuite',
] as const;

const xmlAttributeArb = fc
  .tuple(
    fc.oneof(fc.constantFrom(...XML_ATTR_NAMES), shortTextArb),
    fc.oneof(
      shortTextArb,
      fc.constantFrom(
        '0',
        '1.5',
        '-1',
        '1e309',
        'NaN',
        'a&amp;b',
        'a&#65;b',
        'a&#x41;b',
        'a&bogus;b',
        'a&#xD800;b',
        'a&#99999999;b',
        'a&b',
        'a&;b',
      ),
    ),
    fc.constantFrom('"', "'"),
  )
  .map(([name, value, quote]) => ` ${name}=${quote}${value}${quote}`);

const xmlTextArb = fc.oneof(
  shortTextArb,
  fc.constantFrom(
    '',
    'text',
    '&amp;',
    '&lt;',
    '&#65;',
    '&#x41;',
    '&bogus;',
    '&',
    '&&&',
    '&#xD800;',
    '&#99999999;',
    'a&b',
    '<![CDATA[data & <tag>]]>',
    '<!-- comment -->',
    '<?pi value?>',
    '</tag>',
  ),
  fc.integer({ min: 1, max: 160 }).map((length) => '&'.repeat(length)),
  fc
    .integer({ min: 1, max: 80 })
    .map((length) => `<tag>${'x'.repeat(length)}</tag>`),
);

const xmlTagNames = [
  'testsuites',
  'testsuite',
  'testcase',
  'failure',
  'error',
  'skipped',
  'system-out',
  'system-err',
  'properties',
  'property',
  'description',
  'unknown',
] as const;

function xmlElementArb(depth: number): fc.Arbitrary<string> {
  const tagArb = fc.oneof(
    fc.constantFrom(...xmlTagNames),
    fc.constantFrom('__proto__', 'constructor', 'a:b', 'tag name'),
  );
  const attrsArb = fc
    .array(xmlAttributeArb, { maxLength: 2 })
    .map((attrs) => attrs.join(''));
  const leaf = fc
    .tuple(tagArb, attrsArb, xmlTextArb, fc.boolean())
    .map(([tag, attrs, text, selfClosing]) =>
      selfClosing ? `<${tag}${attrs}/>` : `<${tag}${attrs}>${text}</${tag}>`,
    );
  if (depth <= 0) return leaf;
  const rawTokenArb = fc.constantFrom(
    '<!-- comment -->',
    '<![CDATA[text & <not>]]>',
    '<?pi data?>',
    '<!DOCTYPE testsuite>',
    '<!ENTITY x "y">',
    'raw & text',
    '<broken',
    '</wrong>',
    '\uFEFF',
    '\uD800',
  );
  const childrenArb = fc
    .array(
      fc.oneof(
        { weight: 5, arbitrary: xmlElementArb(depth - 1) },
        { weight: 1, arbitrary: rawTokenArb },
      ),
      { maxLength: 2 },
    )
    .map((children) => children.join(''));
  const container = fc
    .tuple(tagArb, attrsArb, childrenArb)
    .map(([tag, attrs, children]) => `<${tag}${attrs}>${children}</${tag}>`);
  return fc.oneof(
    { weight: 3, arbitrary: leaf },
    { weight: 2, arbitrary: container },
  );
}

const simpleTestcaseArb = fc
  .tuple(
    fc.oneof(fc.constant(' name="case"'), xmlAttributeArb),
    fc.constantFrom(
      '',
      'txt',
      '&amp;',
      '&#65;',
      'lone\uD800surrogate',
      '<failure message="bad">boom</failure>',
      '<error>err</error>',
      '<skipped/>',
      '<system-out>out</system-out>',
      '<system-err>err</system-err>',
      '<failure>&bogus;</failure>',
      '<failure>&#xD800;</failure>',
      '<unknown/>',
      '<!-- comment -->',
      '<![CDATA[data & <x>]]>',
      '\u0000',
    ),
    fc.boolean(),
  )
  .map(([attr, body, selfClosing]) =>
    selfClosing ? `<testcase${attr}/>` : `<testcase${attr}>${body}</testcase>`,
  );

const testsuiteBodyArb = fc
  .array(
    fc.oneof(
      { weight: 6, arbitrary: simpleTestcaseArb },
      {
        weight: 1,
        arbitrary: fc.constantFrom(
          '<properties><property name="x" value="y"/></properties>',
          '<system-out>suite out</system-out>',
          '<!-- c -->',
          'garbage',
          '<failure/>',
          '\uFEFF',
        ),
      },
    ),
    { maxLength: 3 },
  )
  .map((entries) => entries.join(''));

const structuredJunitArb = fc
  .tuple(
    fc.boolean(),
    fc.array(xmlAttributeArb, { maxLength: 2 }).map((attrs) => attrs.join('')),
    fc.array(xmlAttributeArb, { maxLength: 2 }).map((attrs) => attrs.join('')),
    testsuiteBodyArb,
  )
  .map(([wrap, outerAttrs, innerAttrs, body]) =>
    wrap
      ? `<testsuites${outerAttrs}><testsuite${innerAttrs}>${body}</testsuite></testsuites>`
      : `<testsuite${outerAttrs}>${body}</testsuite>`,
  );

const deepJunitArb = fc
  .tuple(fc.integer({ min: 2, max: 24 }), simpleTestcaseArb)
  .map(
    ([depth, testcase]) =>
      `${'<testsuite>'.repeat(depth)}${testcase}${'</testsuite>'.repeat(depth)}`,
  );

const junitRawFragmentArb = fc.oneof(
  fc.string({ maxLength: 96, unit: 'binary' }),
  fc
    .array(
      fc.constantFrom(
        '<',
        '>',
        '/',
        '=',
        '"',
        "'",
        '&',
        ';',
        '<!--',
        '-->',
        '<![CDATA[',
        ']]>',
        '<?',
        '?>',
        '<!DOCTYPE',
        '<!ENTITY',
        '<testsuite>',
        '</testsuite>',
        '<testcase>',
        '</testcase>',
        'name',
        'x',
        '&amp;',
        '&#65;',
        '&bogus;',
        '\uFEFF',
        '\uD800',
        '\u0000',
      ),
      { maxLength: 28 },
    )
    .map((parts) => parts.join('')),
  fc.integer({ min: 1, max: 160 }).map((length) => '&'.repeat(length)),
  fc.constantFrom(
    '',
    ' ',
    '\uFEFF',
    '<',
    '<?xml version="1.0"?>',
    '<testsuites></testsuites>',
    '<testsuite name="s"><testcase name="c"/></testsuite>',
    '<testsuites><testsuite><testcase name="c"/></testsuite></testsuites>',
    '<testsuite><testcase><failure>&bogus;</failure></testcase></testsuite>',
    '<!DOCTYPE testsuites><testsuites/>',
    '<!ENTITY x "y">',
    '<testsuite><testcase name="x"><failure message="a&amp;b">c&#65;d</failure></testcase></testsuite>',
  ),
);

const validXmlAttrArb = fc.constantFrom(
  ' name="case"',
  ' classname="pkg.Class"',
  ' time="0.001"',
  ' message="a&amp;b"',
  ' tests="1"',
);

const validTestcaseArb = fc
  .tuple(
    fc.array(validXmlAttrArb, { maxLength: 2 }).map((attrs) => attrs.join('')),
    fc.constantFrom(
      '',
      'txt',
      '<failure message="bad">boom</failure>',
      '<skipped/>',
      '<system-out>out</system-out>',
      '<system-err>err</system-err>',
      '<!-- comment --><![CDATA[data & <x>]]>',
    ),
  )
  .map(([attrs, body]) => `<testcase${attrs}>${body}</testcase>`);

const validJunitArb = fc
  .tuple(
    fc.array(validTestcaseArb, { minLength: 1, maxLength: 2 }),
    fc.boolean(),
  )
  .map(([testcases, wrap]) =>
    wrap
      ? `<testsuites name="all"><testsuite name="s">${testcases.join('')}</testsuite></testsuites>`
      : `<testsuite name="s">${testcases.join('')}</testsuite>`,
  );

const junitContentArb = fc.oneof(
  { weight: 5, arbitrary: validJunitArb },
  { weight: 4, arbitrary: structuredJunitArb },
  { weight: 3, arbitrary: xmlElementArb(2) },
  { weight: 1, arbitrary: deepJunitArb },
  { weight: 3, arbitrary: junitRawFragmentArb },
);

// ---------------------------------------------------------------------------
// Playwright JSON generators
// ---------------------------------------------------------------------------

const pwKeyArb = fc.constantFrom(...KEY_POOL);

function playwrightArbitraryValue(depth: number): fc.Arbitrary<unknown> {
  return arbitraryValue(depth, pwKeyArb);
}

const pwStatusArb = fc.oneof(
  fc.constantFrom(
    'passed',
    'failed',
    'timedOut',
    'interrupted',
    'skipped',
    'expected',
    'unexpected',
    'flaky',
    'expected-failure',
    'unexpected-pass',
    '',
  ),
  riskyTextArb,
);

const pwStringOrWrongArb = fc.oneof(
  { weight: 5, arbitrary: riskyTextArb },
  { weight: 1, arbitrary: weirdScalarArb },
);

const pwTimestampArb = fc.constantFrom(
  '2026-11-18T18:30:00.000Z',
  '2026-01-01T00:00:00Z',
  '1970-01-01T00:00:00.000Z',
  'not-a-date',
  '',
  ' 2026-11-18T18:30:00.000Z ',
);

function playwrightErrorArb(): fc.Arbitrary<unknown> {
  const locationArb = optionalRecord({
    file: pwStringOrWrongArb,
    line: fc.oneof(numberArb, pwStringOrWrongArb),
    column: fc.oneof(numberArb, pwStringOrWrongArb),
  });
  const coreArb = optionalRecord({
    message: pwStringOrWrongArb,
    value: pwStringOrWrongArb,
    stack: pwStringOrWrongArb,
    snippet: pwStringOrWrongArb,
    location: fc.oneof(locationArb, weirdScalarArb),
  });
  return fc.oneof(
    { weight: 6, arbitrary: coreArb },
    { weight: 1, arbitrary: weirdScalarArb },
  );
}

function playwrightStepArb(
  depth: number,
): fc.Arbitrary<Record<string, unknown>> {
  const model: Record<string, fc.Arbitrary<unknown>> = {
    title: pwStringOrWrongArb,
    duration: fc.oneof(numberArb, pwStringOrWrongArb),
    subtitle: pwStringOrWrongArb,
    error: playwrightErrorArb(),
  };
  if (depth > 0) {
    model.steps = fc.oneof(
      {
        weight: 5,
        arbitrary: fc.array(playwrightStepArb(depth - 1), { maxLength: 2 }),
      },
      { weight: 1, arbitrary: weirdScalarArb },
    );
  }
  return optionalRecord(model);
}

const playwrightOutputArb = fc.oneof(
  optionalRecord({ text: pwStringOrWrongArb }),
  optionalRecord({ buffer: pwStringOrWrongArb }),
  optionalRecord({ text: pwStringOrWrongArb, buffer: pwStringOrWrongArb }),
  optionalRecord({}),
  weirdScalarArb,
);

const playwrightAnnotationArb = fc.oneof(
  {
    weight: 6,
    arbitrary: optionalRecord({
      type: fc.oneof(
        fc.constantFrom('skip', 'fixme', 'fail', 'slow', 'other', 'SKIP'),
        pwStringOrWrongArb,
      ),
      description: pwStringOrWrongArb,
    }),
  },
  { weight: 1, arbitrary: weirdScalarArb },
);

// Inline bodies only: the property never supplies an attachment `path`, so
// the parser cannot read filesystem attachments even if a root were present.
const playwrightInlineAttachmentArb = fc.oneof(
  {
    weight: 9,
    arbitrary: optionalRecord({
      contentType: fc.oneof(
        fc.constantFrom(
          'image/png',
          'image/jpeg',
          'image/svg+xml',
          'text/plain',
          'text/markdown',
          'application/xml',
          'application/zip',
          'IMAGE/PNG; charset=utf-8',
          '',
        ),
        pwStringOrWrongArb,
      ),
      name: fc.oneof(
        fc.constantFrom(
          'screenshot.png',
          'trace',
          'note.txt',
          'error-context.md',
          '../escape.txt',
          'C:\\fake\\a.png',
          '/etc/passwd',
          '',
        ),
        pwStringOrWrongArb,
      ),
      body: fc.oneof(
        fc.constantFrom('', 'aGVsbG8=', 'iVBORw0KGgo=', '%%%', 'not base64'),
        pwStringOrWrongArb,
      ),
    }),
  },
  {
    weight: 1,
    arbitrary: optionalRecord({
      name: pwStringOrWrongArb,
      body: pwStringOrWrongArb,
    }),
  },
);

const playwrightRetryArb = fc.oneof(
  fc.constantFrom(0, 1, 2, -1, 1.5),
  numberArb,
  pwStringOrWrongArb,
);

const playwrightResultArb = optionalRecord({
  status: pwStatusArb,
  duration: fc.oneof(numberArb, pwStringOrWrongArb),
  retry: playwrightRetryArb,
  startTime: fc.oneof(pwTimestampArb, pwStringOrWrongArb),
  error: playwrightErrorArb(),
  errors: fc.oneof(
    fc.array(playwrightErrorArb(), { maxLength: 2 }),
    weirdScalarArb,
  ),
  steps: fc.oneof(
    fc.array(playwrightStepArb(1), { maxLength: 2 }),
    weirdScalarArb,
  ),
  attachments: fc.oneof(
    fc.array(
      fc.oneof(
        { weight: 10, arbitrary: playwrightInlineAttachmentArb },
        { weight: 1, arbitrary: weirdScalarArb },
      ),
      { maxLength: 2 },
    ),
    weirdScalarArb,
  ),
  stdout: fc.oneof(
    fc.array(playwrightOutputArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  stderr: fc.oneof(
    fc.array(playwrightOutputArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  unknownField: playwrightArbitraryValue(1),
});

const playwrightTestArb = optionalRecord({
  projectName: fc.oneof(
    { weight: 5, arbitrary: riskyTextArb },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  projectId: pwStringOrWrongArb,
  status: fc.oneof(pwStatusArb, weirdScalarArb),
  expectedStatus: fc.oneof(pwStatusArb, weirdScalarArb),
  annotations: fc.oneof(
    fc.array(playwrightAnnotationArb, { maxLength: 2 }),
    weirdScalarArb,
  ),
  results: fc.oneof(
    {
      weight: 6,
      arbitrary: fc.array(playwrightResultArb, { maxLength: 3 }),
    },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
});

const playwrightSpecArb = optionalRecord({
  title: fc.oneof(
    { weight: 5, arbitrary: riskyTextArb },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  file: fc.oneof(
    { weight: 5, arbitrary: riskyTextArb },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  line: fc.oneof(numberArb, pwStringOrWrongArb),
  column: fc.oneof(numberArb, pwStringOrWrongArb),
  tags: fc.oneof(
    fc.array(pwStringOrWrongArb, { maxLength: 3 }),
    weirdScalarArb,
  ),
  tests: fc.oneof(
    {
      weight: 6,
      arbitrary: fc.array(playwrightTestArb, { maxLength: 2 }),
    },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  unknownField: playwrightArbitraryValue(1),
});

function playwrightSuiteArb(depth: number): fc.Arbitrary<unknown> {
  const model: Record<string, fc.Arbitrary<unknown>> = {
    title: fc.oneof(
      { weight: 5, arbitrary: riskyTextArb },
      { weight: 1, arbitrary: weirdScalarArb },
    ),
    file: fc.oneof(
      { weight: 5, arbitrary: riskyTextArb },
      { weight: 1, arbitrary: weirdScalarArb },
    ),
    line: fc.oneof(numberArb, pwStringOrWrongArb),
    column: fc.oneof(numberArb, pwStringOrWrongArb),
    specs: fc.oneof(
      {
        weight: 6,
        arbitrary: fc.array(playwrightSpecArb, { maxLength: 2 }),
      },
      { weight: 1, arbitrary: weirdScalarArb },
    ),
    unknownField: playwrightArbitraryValue(1),
  };
  if (depth > 0) {
    model.suites = fc.oneof(
      {
        weight: 5,
        arbitrary: fc.array(playwrightSuiteArb(depth - 1), { maxLength: 2 }),
      },
      { weight: 1, arbitrary: weirdScalarArb },
    );
  }
  return optionalRecord(model);
}

const playwrightConfigArb = fc.oneof(
  {
    weight: 6,
    arbitrary: optionalRecord({
      version: fc.oneof(
        fc.constantFrom('1.65.0', '1.64.1', '0.0.0'),
        pwStringOrWrongArb,
      ),
      configFile: pwStringOrWrongArb,
      rootDir: pwStringOrWrongArb,
      projects: fc.array(
        optionalRecord({ id: pwStringOrWrongArb, name: pwStringOrWrongArb }),
        { maxLength: 2 },
      ),
    }),
  },
  { weight: 1, arbitrary: weirdScalarArb },
);

const playwrightStatsArb = fc.oneof(
  {
    weight: 6,
    arbitrary: optionalRecord({
      startTime: fc.oneof(pwTimestampArb, pwStringOrWrongArb),
      duration: fc.oneof(numberArb, pwStringOrWrongArb),
      expected: fc.oneof(numberArb, pwStringOrWrongArb),
      unexpected: fc.oneof(numberArb, pwStringOrWrongArb),
      flaky: fc.oneof(numberArb, pwStringOrWrongArb),
      skipped: fc.oneof(numberArb, pwStringOrWrongArb),
    }),
  },
  { weight: 1, arbitrary: weirdScalarArb },
);

const playwrightSuiteEntryArb = fc.oneof(
  { weight: 8, arbitrary: playwrightSuiteArb(2) },
  { weight: 1, arbitrary: weirdScalarArb },
);

const pwValidErrorArb = optionalRecord({
  message: riskyTextArb,
  value: riskyTextArb,
  stack: riskyTextArb,
  snippet: riskyTextArb,
  location: optionalRecord({
    file: riskyTextArb,
    line: finiteNumberArb,
    column: finiteNumberArb,
  }),
});

function pwValidStepArb(depth: number): fc.Arbitrary<Record<string, unknown>> {
  const model: Record<string, fc.Arbitrary<unknown>> = {
    title: riskyTextArb,
    duration: finiteNumberArb,
    subtitle: riskyTextArb,
  };
  if (depth > 0) {
    model.steps = fc.array(pwValidStepArb(depth - 1), { maxLength: 2 });
  }
  return fc.record(model);
}

const pwValidOutputArb = fc.oneof(
  fc.record({ text: riskyTextArb }),
  fc.record({ buffer: riskyTextArb }),
  fc.record({ text: riskyTextArb, buffer: riskyTextArb }),
);

const pwValidAnnotationArb = fc.record({
  type: fc.oneof(
    fc.constantFrom('skip', 'fixme', 'fail', 'slow', 'other', 'SKIP'),
    riskyTextArb,
  ),
  description: riskyTextArb,
});

const pwValidAttachmentArb = fc.oneof(
  fc.record({
    contentType: fc.oneof(
      fc.constantFrom(
        'image/png',
        'image/jpeg',
        'image/svg+xml',
        'text/plain',
        'text/markdown',
        'application/xml',
        'application/zip',
        'IMAGE/PNG; charset=utf-8',
        '',
      ),
      riskyTextArb,
    ),
    name: riskyTextArb,
    body: riskyTextArb,
  }),
  fc.record({
    contentType: fc.oneof(
      fc.constantFrom('image/png', 'text/plain', 'application/zip'),
      riskyTextArb,
    ),
    name: riskyTextArb,
  }),
);

const pwValidResultArb = fc.record({
  status: fc.oneof(
    fc.constantFrom('passed', 'failed', 'timedOut', 'interrupted', 'skipped'),
    riskyTextArb,
  ),
  duration: finiteNumberArb,
  retry: fc.integer({ min: 0, max: 2 }),
  startTime: fc.oneof(pwTimestampArb, riskyTextArb),
  error: pwValidErrorArb,
  errors: fc.array(pwValidErrorArb, { maxLength: 2 }),
  steps: fc.array(pwValidStepArb(1), { maxLength: 2 }),
  attachments: fc.array(pwValidAttachmentArb, { maxLength: 2 }),
  stdout: fc.array(pwValidOutputArb, { maxLength: 2 }),
  stderr: fc.array(pwValidOutputArb, { maxLength: 2 }),
});

const pwValidTestArb = fc.record({
  projectName: fc.oneof(
    fc.constantFrom('chromium', 'firefox', '', 'alpha', 'beta'),
    riskyTextArb,
  ),
  projectId: riskyTextArb,
  status: fc.oneof(
    fc.constantFrom('expected', 'unexpected', 'flaky', 'skipped', ''),
    riskyTextArb,
  ),
  expectedStatus: fc.oneof(
    fc.constantFrom('passed', 'failed', 'skipped', ''),
    riskyTextArb,
  ),
  annotations: fc.array(pwValidAnnotationArb, { maxLength: 2 }),
  results: fc.array(pwValidResultArb, { maxLength: 3 }),
});

const pwValidSpecArb = fc.record({
  title: riskyTextArb,
  file: riskyTextArb,
  line: finiteNumberArb,
  column: finiteNumberArb,
  tags: fc.array(riskyTextArb, { maxLength: 3 }),
  tests: fc.array(pwValidTestArb, { maxLength: 2 }),
});

function pwValidSuiteArb(depth: number): fc.Arbitrary<Record<string, unknown>> {
  return fc.record({
    title: riskyTextArb,
    file: riskyTextArb,
    line: finiteNumberArb,
    column: finiteNumberArb,
    specs: fc.array(pwValidSpecArb, { maxLength: 2 }),
    suites:
      depth > 0
        ? fc.array(pwValidSuiteArb(depth - 1), { maxLength: 2 })
        : fc.constant([]),
  });
}

const pwValidConfigArb = fc.record({
  version: riskyTextArb,
  configFile: riskyTextArb,
  rootDir: riskyTextArb,
});

const pwValidStatsArb = fc.record({
  startTime: fc.oneof(pwTimestampArb, riskyTextArb),
  duration: finiteNumberArb,
});

const pwValidReportArb = fc.record({
  config: pwValidConfigArb,
  stats: pwValidStatsArb,
  suites: fc.array(pwValidSuiteArb(2), { maxLength: 2 }),
  errors: fc.array(pwValidErrorArb, { maxLength: 2 }),
});

const playwrightReportShapeArb = fc.record({
  config: playwrightConfigArb,
  stats: playwrightStatsArb,
  suites: fc.oneof(
    {
      weight: 7,
      arbitrary: fc.array(playwrightSuiteEntryArb, { maxLength: 2 }),
    },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
  errors: fc.oneof(
    {
      weight: 7,
      arbitrary: fc.array(playwrightErrorArb(), { maxLength: 2 }),
    },
    { weight: 1, arbitrary: weirdScalarArb },
  ),
});

const playwrightPartialReportArb = optionalRecord({
  config: playwrightConfigArb,
  stats: playwrightStatsArb,
  suites: fc.array(playwrightSuiteEntryArb, { maxLength: 2 }),
  errors: fc.array(playwrightErrorArb(), { maxLength: 2 }),
  unknownField: playwrightArbitraryValue(2),
});

const playwrightInputArb = fc.oneof(
  { weight: 5, arbitrary: pwValidReportArb },
  { weight: 2, arbitrary: playwrightReportShapeArb },
  { weight: 1, arbitrary: playwrightPartialReportArb },
  { weight: 1, arbitrary: playwrightArbitraryValue(2) },
);

function containsPathKey(value: unknown): boolean {
  const stack: unknown[] = [value];
  const seen = new Set<object>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== 'object') continue;
    if (seen.has(current)) continue;
    seen.add(current);
    if (Array.isArray(current)) {
      stack.push(...current);
      continue;
    }
    for (const [key, entry] of Object.entries(current)) {
      if (key === 'path') return true;
      stack.push(entry);
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

test.prop([legacyTagsFeatureArb], { seed: 20261222, numRuns: 40 })(
  'legacy JSON tags reject malformed entries with the adapter prefix and stay deterministic',
  async (feature) => {
    const snapshot = JSON.stringify(feature);
    const input = [feature];
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid legacy JSON in ${SOURCE_LEGACY}:`);
    await verifyOutcome(
      'legacy tags',
      () => parseLegacyValue(input, SOURCE_LEGACY, LEGACY_OPTIONS),
      (envelopes) => assertEnvelopeArray('legacy tags', envelopes),
      accepts,
    );
    strictEqual(JSON.stringify(feature), snapshot);
  },
  TIMEOUT_MS,
);

test.prop([legacyStepsFeatureArb], { seed: 20261223, numRuns: 40 })(
  'legacy JSON steps reject malformed arguments and tables with the adapter prefix deterministically',
  async (feature) => {
    const snapshot = JSON.stringify(feature);
    const input = [feature];
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid legacy JSON in ${SOURCE_LEGACY}:`);
    await verifyOutcome(
      'legacy steps',
      () => parseLegacyValue(input, SOURCE_LEGACY, LEGACY_OPTIONS),
      (envelopes) => assertEnvelopeArray('legacy steps', envelopes),
      accepts,
    );
    strictEqual(JSON.stringify(feature), snapshot);
  },
  TIMEOUT_MS,
);

test.prop([legacyRowsTableFeatureArb], { seed: 20261228, numRuns: 40 })(
  'legacy JSON step rows and tables reject malformed shapes with the adapter prefix deterministically',
  async (feature) => {
    const snapshot = JSON.stringify(feature);
    const input = [feature];
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid legacy JSON in ${SOURCE_LEGACY}:`);
    await verifyOutcome(
      'legacy rows/table',
      () => parseLegacyValue(input, SOURCE_LEGACY, LEGACY_OPTIONS),
      (envelopes) => assertEnvelopeArray('legacy rows/table', envelopes),
      accepts,
    );
    strictEqual(JSON.stringify(feature), snapshot);
  },
  TIMEOUT_MS,
);

test.prop([legacyJsonTextArb], { seed: 20261224, numRuns: 30 })(
  'legacy JSON text is prefixed, shaped and deterministic for valid and malformed documents',
  async (content) => {
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid legacy JSON in ${SOURCE_LEGACY}:`);
    await verifyOutcome(
      'legacy json',
      () => parseLegacyJson(content, SOURCE_LEGACY, LEGACY_OPTIONS),
      (envelopes) => assertEnvelopeArray('legacy json', envelopes),
      accepts,
    );
  },
  TIMEOUT_MS,
);

test.prop([messagesContentArb], { seed: 20261225, numRuns: 100 })(
  'Messages NDJSON is prefixed, shaped and deterministic for valid and malformed envelopes',
  async (content) => {
    const accepts = (message: string): boolean =>
      message === `Input is empty: ${SOURCE_MESSAGES}` ||
      (message.startsWith('Invalid Cucumber Messages on line ') &&
        message.includes(` of ${SOURCE_MESSAGES}: `));
    await verifyOutcome(
      'messages',
      () => parseMessages(content, SOURCE_MESSAGES),
      (envelopes) => assertEnvelopeArray('messages', envelopes),
      accepts,
    );
  },
  TIMEOUT_MS,
);

test.prop([junitContentArb], { seed: 20261226, numRuns: 80 })(
  'JUnit XML is prefixed, shaped and deterministic for valid, malformed and deep documents',
  async (content) => {
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid JUnit XML in ${SOURCE_JUNIT}`) ||
      message.startsWith(`Unsupported JUnit XML in ${SOURCE_JUNIT}`);
    await verifyOutcome(
      'junit',
      () => parseJUnitXml(content, SOURCE_JUNIT, { idPrefix: 's22' }),
      (envelopes) => assertEnvelopeArray('junit', envelopes),
      accepts,
    );
  },
  TIMEOUT_MS,
);

test.prop([playwrightInputArb], { seed: 20261227, numRuns: 60 })(
  'Playwright JSON is prefixed, inline-only, shaped and deterministic for valid and malformed reports',
  async (report) => {
    const snapshot = JSON.stringify(report);
    ok(!containsPathKey(report));
    const accepts = (message: string): boolean =>
      message.startsWith(`Invalid Playwright JSON in ${SOURCE_PLAYWRIGHT}`);
    await verifyOutcome(
      'playwright',
      () =>
        parsePlaywrightJson(report, SOURCE_PLAYWRIGHT, {
          idPrefix: 's22',
          allowedRoots: [],
        }),
      (result) => {
        if (!isRecord(result)) {
          throw new Error('playwright: expected a result object');
        }
        deepStrictEqual(Object.keys(result).sort(), [
          'envelopes',
          'skippedAttachments',
        ]);
        assertEnvelopeArray('playwright', result.envelopes);
        strictEqual(result.skippedAttachments, 0);
      },
      accepts,
    );
    strictEqual(JSON.stringify(report), snapshot);
  },
  TIMEOUT_MS,
);

// ---------------------------------------------------------------------------
// Existing fixture / byte identity guards
// ---------------------------------------------------------------------------

const FIXTURE_HASHES = {
  'legacy/happy.json':
    '33aa57c5e8c761a1a4ba735de52d17c4b806a840cc1a01fde8e6feecc3b63ae8',
  'messages/ci-full.ndjson':
    '14662b44299b57bc53a80f0e5062f099ae890873a57155716cfb87492c43bb2b',
  'junit/basic.xml':
    '9407908422011e0fbd7c37ebbf9ec20f54ce9a2c10009ca8e6a278558e0a3887',
  'playwright/nested-describes.json':
    '88f20a0753d14ec3836c08c12416bb6385392d3adae6afd961115603bf317722',
} as const;

const PARSED_FIXTURE_HASHES = {
  legacy: '74be629ccf456de5751a21db69ad716537b30c15bba1cfff0ce3afea812715ba',
  messages: '2815b3d4cd21b2896bcce8af34ec42a45a8fad2e2ca9d3b423ca30707727fec1',
  junit: '0a102f8496ce0a7d0861c82323fa60960cb5d7618bb9c390b2e3da8321eba315',
  playwright:
    '8b030e107076ef0b063d0d8ecdef78418a8715e3dd682814421353c2ef20fa4f',
} as const;

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('S22 existing fixture/byte identity guards', () => {
  it('keeps representative existing parser fixtures byte-identical', async () => {
    for (const [name, expected] of Object.entries(FIXTURE_HASHES)) {
      const bytes = await readFile(fixturePath(name));
      expect(sha256(bytes), name).toBe(expected);
    }
  });

  it('keeps parsed existing fixture envelopes byte-identical and deterministic', async () => {
    const legacyContent = await readFile(
      fixturePath('legacy/happy.json'),
      'utf8',
    );
    const legacy = parseLegacyJson(
      legacyContent,
      's22-fixtures/legacy/happy.json',
      LEGACY_OPTIONS,
    );
    const legacyAgain = parseLegacyJson(
      legacyContent,
      's22-fixtures/legacy/happy.json',
      LEGACY_OPTIONS,
    );
    expect(JSON.stringify(legacy)).toBe(JSON.stringify(legacyAgain));
    assertEnvelopeArray('legacy fixture', legacy);
    expect(sha256(JSON.stringify(legacy))).toBe(PARSED_FIXTURE_HASHES.legacy);

    const messagesContent = await readFile(
      fixturePath('messages/ci-full.ndjson'),
      'utf8',
    );
    const messages = parseMessages(
      messagesContent,
      's22-fixtures/messages/ci-full.ndjson',
    );
    const messagesAgain = parseMessages(
      messagesContent,
      's22-fixtures/messages/ci-full.ndjson',
    );
    expect(JSON.stringify(messages)).toBe(JSON.stringify(messagesAgain));
    assertEnvelopeArray('messages fixture', messages);
    expect(sha256(JSON.stringify(messages))).toBe(
      PARSED_FIXTURE_HASHES.messages,
    );

    const junitContent = await readFile(fixturePath('junit/basic.xml'), 'utf8');
    const junit = await parseJUnitXml(
      junitContent,
      's22-fixtures/junit/basic.xml',
      { idPrefix: 's22' },
    );
    const junitAgain = await parseJUnitXml(
      junitContent,
      's22-fixtures/junit/basic.xml',
      { idPrefix: 's22' },
    );
    expect(JSON.stringify(junit)).toBe(JSON.stringify(junitAgain));
    assertEnvelopeArray('junit fixture', junit);
    expect(sha256(JSON.stringify(junit))).toBe(PARSED_FIXTURE_HASHES.junit);

    const playwrightContent = await readFile(
      fixturePath('playwright/nested-describes.json'),
      'utf8',
    );
    const playwright = await parsePlaywrightJson(
      JSON.parse(playwrightContent) as unknown,
      's22-fixtures/playwright/nested-describes.json',
      { idPrefix: 's22', allowedRoots: [] },
    );
    const playwrightAgain = await parsePlaywrightJson(
      JSON.parse(playwrightContent) as unknown,
      's22-fixtures/playwright/nested-describes.json',
      { idPrefix: 's22', allowedRoots: [] },
    );
    expect(JSON.stringify(playwright)).toBe(JSON.stringify(playwrightAgain));
    assertEnvelopeArray('playwright fixture', playwright.envelopes);
    expect(playwright.skippedAttachments).toBe(0);
    expect(sha256(JSON.stringify(playwright))).toBe(
      PARSED_FIXTURE_HASHES.playwright,
    );
  });
});
