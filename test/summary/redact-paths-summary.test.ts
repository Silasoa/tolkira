import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  appendHistory,
  buildHistoryRun,
  writeHistory,
} from '../../src/history.js';
import { summarizeReport } from '../../src/index.js';
import {
  buildRunManifest,
  serializeRunManifest,
} from '../../src/report/artifacts.js';
import { loadRedactText } from '../helpers/redact-text-module.js';
import {
  HOOK_MESSAGE,
  REDACTED_HOOK_MESSAGE,
  REDACTED_STEP_MESSAGE,
  STEP_MESSAGE,
  redactionEnvelopes,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const FIXED_NOW = new Date('2026-11-20T09:30:00.000Z');
const FIXED_TITLE = 'Redaction synthetic';

const SUMMARY_BASELINE_BYTES = 1373;
const SUMMARY_BASELINE_SHA =
  '3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626';
const MANIFEST_BASELINE_BYTES = 795;
const MANIFEST_BASELINE_SHA =
  '30edbc96a1d80d5ec5fff26c7266dc8b10e257b5a3194dce5de40e1b3347cdc2';
const HISTORY_BASELINE_BYTES = 854;
const HISTORY_BASELINE_SHA =
  '0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-summary-'));
  dirs.push(dir);
  return dir;
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('JSON summary path redaction', () => {
  it('redacts steps[].message including hook pseudo-steps and keeps schema/key order', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));

    expect(raw.schemaVersion).toBe(2);
    expect(redacted.schemaVersion).toBe(2);
    const rawJson = JSON.stringify(raw);
    expect(rawJson).toContain('/home/alice');
    expect(rawJson).toContain('C:\\\\Users\\\\alice');
    expect(redacted.scenarios[0]?.steps[0]).toMatchObject({
      keyword: 'Hook',
      message: REDACTED_HOOK_MESSAGE,
    });
    expect(redacted.scenarios[0]?.steps[1]).toMatchObject({
      keyword: 'Given',
      text: 'a failing step',
      message: REDACTED_STEP_MESSAGE,
    });
    const redactedJson = JSON.stringify(redacted);
    expect(redactedJson).not.toContain('/home/alice');
    expect(redactedJson).not.toContain('C:\\\\Users\\\\alice');
    expect(redactedJson).not.toContain('file://');
    expect(redactedJson).not.toContain('alice');

    const expected = structuredClone(raw);
    const expectedSteps = expected.scenarios[0]?.steps ?? [];
    const hookStep = expectedSteps.find((step) => step.keyword === 'Hook');
    const mainStep = expectedSteps.find((step) => step.keyword === 'Given');
    expect(hookStep?.message).toBe(HOOK_MESSAGE);
    expect(mainStep?.message).toBe(STEP_MESSAGE);
    if (hookStep) hookStep.message = REDACTED_HOOK_MESSAGE;
    if (mainStep) mainStep.message = REDACTED_STEP_MESSAGE;
    expect(JSON.stringify(redacted)).toBe(JSON.stringify(expected));
    expect(Object.keys(redacted)).toEqual(Object.keys(raw));
    expect(Object.keys(redacted.scenarios[0] ?? {})).toEqual(
      Object.keys(raw.scenarios[0] ?? {}),
    );
    expect(Object.keys(redacted.scenarios[0]?.steps[0] ?? {})).toEqual(
      Object.keys(raw.scenarios[0]?.steps[0] ?? {}),
    );
    expect(Object.keys(redacted.scenarios[0]?.steps[1] ?? {})).toEqual(
      Object.keys(raw.scenarios[0]?.steps[1] ?? {}),
    );
    expect(redacted.counts).toEqual(raw.counts);
    expect(redacted.attachments).toEqual(raw.attachments);
    expect(redacted.scenarios[0]?.uri).toBe(raw.scenarios[0]?.uri);
    expect(redacted.scenarios[0]?.name).toBe(raw.scenarios[0]?.name);
    expect(redacted.scenarios[0]?.feature).toBe(raw.scenarios[0]?.feature);
    expect(redacted.scenarios[0]?.tags).toEqual(raw.scenarios[0]?.tags);

    const again = await summarizeReport(file, withRedactPaths({}, true));
    expect(JSON.stringify(again)).toBe(redactedJson);
  });

  it('keeps ids and non-message step fields identical to the default summary', async () => {
    const envelopes = redactionEnvelopes();
    const { summarizeIndex } = await import('../../src/summary.js');
    const { indexRun } = await import('../../src/report/index-run.js');
    const raw = summarizeIndex(indexRun(envelopes));
    const redacted = summarizeIndex(
      indexRun(envelopes),
      undefined,
      withRedactPaths({}, true),
    );
    expect(redacted.scenarios[0]?.steps[0]?.durationMs).toBe(
      raw.scenarios[0]?.steps[0]?.durationMs,
    );
    expect(redacted.scenarios[0]?.steps[0]?.status).toBe(
      raw.scenarios[0]?.steps[0]?.status,
    );
    expect(redacted.scenarios[0]?.status).toBe(raw.scenarios[0]?.status);
    expect(redacted.scenarios[0]?.steps[0]?.message).toBe(
      REDACTED_HOOK_MESSAGE,
    );
    expect(redacted.scenarios[0]?.steps[1]?.message).toBe(
      REDACTED_STEP_MESSAGE,
    );
  });

  it('leaves non-path messages byte-identical to the default summary', async () => {
    const dir = await tempDir();
    const plainFile = path.join(dir, 'plain.json');
    const plain = [
      {
        uri: 'features/plain.feature',
        name: 'Plain feature',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'plain failure',
            steps: [
              {
                keyword: 'Given ',
                name: 'ordinary step',
                result: {
                  status: 'failed',
                  duration: 1,
                  error_message: 'Expected 1 to equal 2',
                },
              },
            ],
          },
        ],
      },
    ];
    await writeFile(plainFile, JSON.stringify(plain), 'utf8');
    const raw = await summarizeReport(plainFile);
    const redacted = await summarizeReport(
      plainFile,
      withRedactPaths({}, true),
    );

    expect(JSON.stringify(redacted)).toBe(JSON.stringify(raw));
    expect(redacted.scenarios[0]?.steps[0]?.message).toBe(
      'Expected 1 to equal 2',
    );
  });

  it('is idempotent on already redacted step messages', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));
    const { redactTextPaths } = await loadRedactText();

    for (const step of redacted.scenarios[0]?.steps ?? []) {
      if (step.message !== undefined) {
        expect(redactTextPaths(step.message)).toBe(step.message);
      }
    }
  });

  it('keeps default summary bytes equal to the measured pre-change baseline', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const summary = await summarizeReport(file);
    const json = `${JSON.stringify(summary, null, 2)}\n`;
    const falseSummary = await summarizeReport(
      file,
      withRedactPaths({}, false),
    );
    const undefinedSummary = await summarizeReport(
      file,
      withRedactPaths({}, undefined),
    );

    expect(Buffer.byteLength(json, 'utf8')).toBe(SUMMARY_BASELINE_BYTES);
    expect(sha256(json)).toBe(SUMMARY_BASELINE_SHA);
    expect(JSON.stringify(falseSummary)).toBe(JSON.stringify(summary));
    expect(JSON.stringify(undefinedSummary)).toBe(JSON.stringify(summary));
    expect(json).toContain('/home/alice');
    expect(json).toContain('C:\\\\Users\\\\alice');
  });

  it('keeps manifest and history bytes unchanged with redaction enabled', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));
    const rawManifest = serializeRunManifest(
      buildRunManifest(raw, 0, [], 'run.json'),
    );
    const redactedManifest = serializeRunManifest(
      buildRunManifest(redacted, 0, [], 'run.json'),
    );

    expect(Buffer.byteLength(rawManifest, 'utf8')).toBe(
      MANIFEST_BASELINE_BYTES,
    );
    expect(sha256(rawManifest)).toBe(MANIFEST_BASELINE_SHA);
    expect(redactedManifest).toBe(rawManifest);
    expect(rawManifest).not.toContain('alice');
    expect(rawManifest).not.toContain('/home/');
    expect(rawManifest).not.toContain('redacted-path');

    const rawHistoryFile = path.join(dir, 'history-raw.json');
    const redactedHistoryFile = path.join(dir, 'history-redacted.json');
    await writeHistory(
      rawHistoryFile,
      appendHistory([], buildHistoryRun(raw, FIXED_TITLE, FIXED_NOW)),
    );
    await writeHistory(
      redactedHistoryFile,
      appendHistory([], buildHistoryRun(redacted, FIXED_TITLE, FIXED_NOW)),
    );
    const rawHistory = await readFile(rawHistoryFile, 'utf8');
    const redactedHistory = await readFile(redactedHistoryFile, 'utf8');
    expect(Buffer.byteLength(rawHistory, 'utf8')).toBe(HISTORY_BASELINE_BYTES);
    expect(sha256(rawHistory)).toBe(HISTORY_BASELINE_SHA);
    expect(redactedHistory).toBe(rawHistory);
    expect(buildHistoryRun(redacted, FIXED_TITLE, FIXED_NOW)).toEqual(
      buildHistoryRun(raw, FIXED_TITLE, FIXED_NOW),
    );
    expect(rawHistory).not.toContain('/home/');
    expect(rawHistory).not.toContain('alice');
  });
});
