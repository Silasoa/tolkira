import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Envelope } from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { generateReport, renderReport } from '../../src/index.js';
import { buildReportModel } from '../../src/report/model.js';
import type { RunIndex } from '../../src/report/index-run.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { REPORT_CSS } from '../../src/render/styles.js';
import {
  CLIENT_SCRIPT_SHA256,
  REPORT_CSS_SHA256,
} from '../helpers/asset-pins.js';
import {
  EARLIER_MESSAGE,
  FEATURE_NAME,
  FEATURE_URI,
  HOOK_MESSAGE,
  IMAGE_ATTACHMENT,
  LOG_ATTACHMENT,
  REDACTED_EARLIER_MESSAGE,
  REDACTED_HOOK_MESSAGE,
  REDACTED_RUN_HOOK_MESSAGE,
  REDACTED_STEP_MESSAGE,
  RUN_HOOK_MESSAGE,
  SCENARIO_NAME,
  STEP_MESSAGE,
  TEXT_ATTACHMENTS,
  redactionEnvelopes,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const FIXED_TITLE = 'Redaction synthetic';
const REPORT_BASELINE_BYTES = 80_721;
const REPORT_BASELINE_SHA =
  '2f753fa311c824bef146749c6dbaf9a9467ec0ad4eb11ed607c9deb1804c3bed';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-report-'));
  dirs.push(dir);
  return dir;
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function decodeHtml(value: string): string {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');
}

function visibleText(fragment: string): string {
  // Manual scan avoids a tag-stripping regex pattern.
  let out = '';
  for (let i = 0; i < fragment.length; i += 1) {
    if (fragment[i] === '<') {
      const end = fragment.indexOf('>', i + 1);
      if (end !== -1) {
        i = end;
        continue;
      }
    }
    out += fragment[i];
  }
  return decodeHtml(out);
}

function scenarioOpeningTag(html: string, name: string): string {
  const marker = `data-scenario-name="${name}"`;
  const index = html.indexOf(marker);
  expect(index, marker).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<', index);
  expect(start).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf('>', index) + 1);
}

function attribute(tag: string, name: string): string {
  const match = new RegExp(`${name}="([^"]*)"`).exec(tag);
  return match?.[1] === undefined ? '' : decodeHtml(match[1]);
}

function errorBlocks(html: string): string[] {
  return [...html.matchAll(/<pre class="error">([\s\S]*?)<\/pre>/g)].map(
    (match) => decodeHtml(match[1] ?? ''),
  );
}

function attachmentBlock(html: string, fileName: string): string {
  const summaryIndex = html.indexOf(`<summary>${fileName} (`);
  if (summaryIndex >= 0) {
    const start = html.lastIndexOf(
      '<details class="attachmentText"',
      summaryIndex,
    );
    const wrapperStart = html.lastIndexOf('<div class="logBox">', summaryIndex);
    const end = html.indexOf('</details>', summaryIndex);
    expect(start, fileName).toBeGreaterThan(-1);
    expect(end, fileName).toBeGreaterThan(start);
    if (
      wrapperStart >= 0 &&
      html.slice(wrapperStart, start) === '<div class="logBox">'
    ) {
      const wrapperEnd = html.indexOf('</div></div>', end);
      expect(wrapperEnd, fileName).toBeGreaterThan(end);
      return html.slice(wrapperStart, wrapperEnd + '</div></div>'.length);
    }
    return html.slice(start, end + '</details>'.length);
  }
  const captionIndex = html.indexOf(`<figcaption>${fileName} (`);
  expect(captionIndex, fileName).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<figure class="attachment">', captionIndex);
  const end = html.indexOf('</figure>', captionIndex);
  expect(start, fileName).toBeGreaterThan(-1);
  expect(end, fileName).toBeGreaterThan(start);
  return html.slice(start, end + '</figure>'.length);
}

type ModelBuilder = (
  envelopes: Envelope[],
  provenance?: Map<string, string>,
  index?: RunIndex,
  redactPaths?: boolean,
) => ReturnType<typeof buildReportModel>;

const buildModel: ModelBuilder = buildReportModel;

describe('report path redaction surfaces', () => {
  it('keeps the default report raw and byte-identical to the measured baseline', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const html = await renderReport(file, { title: FIXED_TITLE });
    const decoded = decodeHtml(html);

    expect(Buffer.byteLength(html, 'utf8')).toBe(REPORT_BASELINE_BYTES);
    expect(sha256(html)).toBe(REPORT_BASELINE_SHA);
    expect(decoded).toContain('/home/alice/proj/steps/login.js:18:9');
    expect(decoded).toContain('C:\\Users\\alice\\proj\\steps\\login.js:18:9');
    expect(decoded).toContain(HOOK_MESSAGE);
    expect(decoded).toContain(RUN_HOOK_MESSAGE);
    expect(decoded).toContain(EARLIER_MESSAGE);
    for (const attachment of TEXT_ATTACHMENTS) {
      const rawNeedle =
        attachment.mediaType === 'application/json'
          ? '/home/alice/proj/config/app.json'
          : attachment.rawText;
      expect(decoded, attachment.fileName).toContain(rawNeedle);
    }
    expect(html).not.toContain('[redacted-path]');
    expect(
      attribute(scenarioOpeningTag(html, SCENARIO_NAME), 'data-search'),
    ).toContain('/home/alice');

    const falseOption = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, false),
    );
    const undefinedOption = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, undefined),
    );
    expect(falseOption).toBe(html);
    expect(undefinedOption).toBe(html);
  });

  it('pins the client script and report CSS to the measured baseline', () => {
    expect(Buffer.byteLength(CLIENT_SCRIPT, 'utf8')).toBe(17_490);
    expect(Buffer.byteLength(REPORT_CSS, 'utf8')).toBe(46_371);
    expect(sha256(CLIENT_SCRIPT)).toBe(CLIENT_SCRIPT_SHA256);
    expect(sha256(REPORT_CSS)).toBe(REPORT_CSS_SHA256);
  });

  it('redacts visible step, hook, run-hook and earlier-attempt text with labels intact', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const html = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, true),
    );
    const decoded = decodeHtml(html);

    expect(decoded).toContain(REDACTED_STEP_MESSAGE);
    expect(decoded).toContain(REDACTED_HOOK_MESSAGE);
    expect(decoded).toContain(REDACTED_RUN_HOOK_MESSAGE);
    expect(decoded).toContain(REDACTED_EARLIER_MESSAGE);
    expect(decoded).toContain('[redacted-path]');
    for (const attachment of TEXT_ATTACHMENTS) {
      const rawNeedle =
        attachment.mediaType === 'application/json'
          ? '/home/alice/proj/config/app.json'
          : attachment.rawText;
      const redactedNeedle =
        attachment.mediaType === 'application/json'
          ? 'proj/config/app.json'
          : attachment.redactedText;
      expect(decoded, attachment.fileName).toContain(redactedNeedle);
      expect(decoded, attachment.fileName).not.toContain(rawNeedle);
    }
    for (const raw of [
      '/home/alice',
      'C:\\Users\\alice',
      'file:///home/alice',
      'alice',
    ]) {
      expect(decoded, raw).not.toContain(raw);
    }
    expect(html).toContain(`data-scenario-name="${SCENARIO_NAME}"`);
    expect(decoded).toContain(FEATURE_NAME);
    expect(decoded).toContain(SCENARIO_NAME);
    expect(decoded).toContain(FEATURE_URI);
    expect(decoded).toContain('a failing step');
    expect(decoded).toContain('Before');
    expect(html).toContain('data:image/png;base64,');
  });

  it('inherits redaction into data-search while keeping searchable display URIs and names', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await renderReport(file, { title: FIXED_TITLE });
    const redacted = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, true),
    );
    const rawSearch = attribute(
      scenarioOpeningTag(raw, SCENARIO_NAME),
      'data-search',
    );
    const redactedSearch = attribute(
      scenarioOpeningTag(redacted, SCENARIO_NAME),
      'data-search',
    );

    expect(rawSearch).toContain('/home/alice/proj/steps/login.js:18:9');
    expect(rawSearch).toContain('C:\\Users\\alice\\proj\\steps\\login.js:18:9');
    expect(rawSearch).toContain('Before hook failed: /home/alice');
    expect(redactedSearch).toContain('proj/steps/login.js:18:9');
    expect(redactedSearch).toContain('Before hook failed: [redacted-path]');
    expect(redactedSearch).toContain('proj/support/hooks.js:3:1');
    expect(redactedSearch).toContain(FEATURE_URI);
    expect(redactedSearch).toContain(SCENARIO_NAME);
    expect(redactedSearch).toContain('a failing step');
    expect(redactedSearch).not.toContain('/home/alice');
    expect(redactedSearch).not.toContain('C:\\Users\\alice');
    expect(redactedSearch).not.toContain('alice');
  });

  it('renders redacted text/HTML/log/JSON/uri-list/CSV/base64 attachments and copy sources', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const html = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, true),
    );

    expect(html).toContain('data-copy-failure');
    expect(html).toContain('data-copy-log');
    expect(html).toContain('Copy failure');
    expect(html).toContain('Copy log');

    const errors = errorBlocks(html);
    expect(errors).toHaveLength(3);
    expect(errors.join('\n')).toContain(REDACTED_STEP_MESSAGE);
    expect(errors.join('\n')).toContain(REDACTED_HOOK_MESSAGE);
    expect(errors.join('\n')).toContain(REDACTED_RUN_HOOK_MESSAGE);
    expect(errors.join('\n')).not.toContain('/home/alice');
    expect(errors.join('\n')).not.toContain('C:\\Users\\alice');

    for (const attachment of TEXT_ATTACHMENTS) {
      const block = attachmentBlock(html, attachment.fileName);
      const visible = visibleText(block);
      const rawNeedle =
        attachment.mediaType === 'application/json'
          ? '/home/alice/proj/config/app.json'
          : attachment.rawText;
      const redactedNeedle =
        attachment.mediaType === 'application/json'
          ? 'proj/config/app.json'
          : attachment.redactedText;
      expect(visible, attachment.fileName).toContain(redactedNeedle);
      expect(visible, attachment.fileName).not.toContain(rawNeedle);
      expect(block, attachment.fileName).toContain(`(${attachment.mediaType})`);
      expect(block, attachment.fileName).not.toContain('/home/alice');
      expect(block, attachment.fileName).not.toContain('C:\\Users\\alice');
    }

    // Copy failure reads the rendered .error nodes; copy log reads the <pre> body.
    const logBlock = attachmentBlock(html, LOG_ATTACHMENT.fileName);
    expect(logBlock).toContain('data-copy-log');
    expect(logBlock).toContain('<pre class="ansiLog">');
    expect(visibleText(logBlock)).toContain(LOG_ATTACHMENT.redactedText);
    expect(visibleText(logBlock)).not.toContain(LOG_ATTACHMENT.rawText);

    const imageBlock = attachmentBlock(html, IMAGE_ATTACHMENT.fileName);
    expect(imageBlock).toContain('data:image/png;base64,');
    expect(imageBlock).toContain(`(${IMAGE_ATTACHMENT.mediaType})`);
    expect(imageBlock).toContain(IMAGE_ATTACHMENT.fileName);
  });

  it('keeps attachment counts, bytes, names and media unchanged while redacting text', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const base = await generateReport(file, { title: FIXED_TITLE });
    const redacted = await generateReport(
      file,
      withRedactPaths({ title: FIXED_TITLE }, true),
    );

    expect(redacted.summary.attachments).toEqual(base.summary.attachments);
    expect(redacted.summary.counts).toEqual(base.summary.counts);
    expect(redacted.summary.attachments.total).toBe(8);
    expect(redacted.summary.scenarios[0]?.attachments).toBe(8);
    expect(base.html).not.toBe(redacted.html);
    for (const attachment of [...TEXT_ATTACHMENTS, IMAGE_ATTACHMENT]) {
      expect(base.html).toContain(attachment.fileName);
      expect(redacted.html).toContain(attachment.fileName);
    }
  });

  it('keeps static/no-JS reports redacted without copy controls or scripts', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const html = await renderReport(
      file,
      withRedactPaths({ title: FIXED_TITLE, static: true }, true),
    );
    const decoded = decodeHtml(html);

    expect(decoded).toContain(REDACTED_STEP_MESSAGE);
    expect(decoded).toContain(REDACTED_HOOK_MESSAGE);
    expect(decoded).toContain(REDACTED_RUN_HOOK_MESSAGE);
    expect(decoded).toContain(REDACTED_EARLIER_MESSAGE);
    expect(decoded).toContain(LOG_ATTACHMENT.redactedText);
    expect(decoded).not.toContain('/home/alice');
    expect(decoded).not.toContain('C:\\Users\\alice');
    expect(html).not.toContain('data-copy-failure');
    expect(html).not.toContain('data-copy-log');
    expect(html).not.toMatch(/<script\b/i);
  });

  it('redacts model fields at the presentation boundary without mutating envelopes', async () => {
    const envelopes = redactionEnvelopes();
    const rawModel = buildReportModel(envelopes);
    const model = buildModel(envelopes, undefined, undefined, true);
    const rawScenario = rawModel.scenarios[0]!;
    const scenario = model.scenarios[0]!;

    expect(rawScenario.steps[0]?.message).toBe(STEP_MESSAGE);
    expect(rawScenario.hooks[0]?.message).toBe(HOOK_MESSAGE);
    expect(rawScenario.earlierAttempts?.[0]?.message).toBe(EARLIER_MESSAGE);
    expect(rawModel.runHooks[0]?.message).toBe(RUN_HOOK_MESSAGE);

    expect(scenario.steps[0]?.message).toBe(REDACTED_STEP_MESSAGE);
    expect(scenario.hooks[0]?.message).toBe(REDACTED_HOOK_MESSAGE);
    expect(scenario.earlierAttempts?.[0]?.message).toBe(
      REDACTED_EARLIER_MESSAGE,
    );
    expect(model.runHooks[0]?.message).toBe(REDACTED_RUN_HOOK_MESSAGE);

    for (const attachment of TEXT_ATTACHMENTS) {
      const mapped = scenario.attachments.find(
        (entry) => entry.fileName === attachment.fileName,
      );
      expect(mapped?.text, attachment.fileName).toBe(attachment.redactedText);
      expect(mapped?.mediaType, attachment.fileName).toBe(attachment.mediaType);
      expect(mapped?.kind, attachment.fileName).toBe('text');
    }
    const image = scenario.attachments.find(
      (entry) => entry.fileName === IMAGE_ATTACHMENT.fileName,
    );
    expect(image?.dataUri).toMatch(/^data:image\/png;base64,/);
    expect(image?.bytes).toBeGreaterThan(0);
    expect(image?.text).toBeUndefined();
    expect(scenario.attachments.map((entry) => entry.fileName).sort()).toEqual(
      rawScenario.attachments.map((entry) => entry.fileName).sort(),
    );
    expect(scenario.attachments.map((entry) => entry.bytes)).toEqual(
      rawScenario.attachments.map((entry) => entry.bytes),
    );
    expect(model.counts.attachments).toBe(rawModel.counts.attachments);
    expect(model.counts.attachmentBytes).toBe(rawModel.counts.attachmentBytes);

    // Raw envelopes stay untouched as evidence.
    const finished = envelopes.find(
      (envelope) =>
        envelope.testStepFinished?.testCaseStartedId === 'start-final' &&
        envelope.testStepFinished.testStepId === 'main-step',
    )?.testStepFinished;
    expect(finished?.testStepResult.message).toBe(STEP_MESSAGE);
    const hookFinish = envelopes.find(
      (envelope) =>
        envelope.testStepFinished?.testCaseStartedId === 'start-final' &&
        envelope.testStepFinished.testStepId === 'hook-step',
    )?.testStepFinished;
    expect(hookFinish?.testStepResult.message).toBe(HOOK_MESSAGE);
    const runFinish = envelopes.find(
      (envelope) => envelope.testRunHookFinished,
    )?.testRunHookFinished;
    expect(runFinish?.result.message).toBe(RUN_HOOK_MESSAGE);
    for (const attachment of TEXT_ATTACHMENTS) {
      const rawAttachment = envelopes.find(
        (envelope) => envelope.attachment?.fileName === attachment.fileName,
      )?.attachment;
      expect(rawAttachment?.body, attachment.fileName).toBe(attachment.body);
    }
  });
});
