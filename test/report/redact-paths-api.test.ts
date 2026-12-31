import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CucumberHtmlStream,
  generateReport,
  renderEmail,
  renderReport,
  summarizeReport,
  type RenderReportOptions,
} from '../../src/index.js';
import {
  REDACTED_HOOK_MESSAGE,
  REDACTED_STEP_MESSAGE,
  redactionEnvelopes,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-api-'));
  dirs.push(dir);
  return dir;
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function withoutFileOrigin(html: string): string {
  return html
    .replace(/<dt>(?:Input data|Eingabedaten)<\/dt><dd>[^<]*<\/dd>/, '')
    .replace(
      /(<dt>(?:Report HTML|Bericht-HTML)<\/dt>)<dd>[^<]*<\/dd>/,
      '$1<dd>[report bytes]</dd>',
    );
}

async function streamHtml(options: RenderReportOptions = {}): Promise<string> {
  const stream = Readable.from(redactionEnvelopes()).pipe(
    new CucumberHtmlStream(options),
  );
  let html = '';
  for await (const chunk of stream) html += chunk as string;
  return html;
}

describe('API redactPaths option contract', () => {
  it('declares redactPaths on the render and email option types', async () => {
    const optionsSource = await readFile(
      new URL('../../src/options.ts', import.meta.url),
      'utf8',
    );
    const emailSource = await readFile(
      new URL('../../src/email.ts', import.meta.url),
      'utf8',
    );
    const renderBlock =
      /export interface RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const emailBlock =
      /export interface EmailOptions \{([\s\S]*?)\n\}/.exec(emailSource)?.[1] ??
      '';

    expect(renderBlock).toMatch(/redactPaths\?:\s*boolean/);
    expect(emailBlock).toMatch(/redactPaths\?:\s*boolean/);
    expect(optionsSource).toMatch(/interface SummaryOptions extends/);
    expect(optionsSource).toMatch(/interface ReportFileOptions extends/);
  });

  it('validates non-boolean redactPaths before reading input or rendering email', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const invalid: unknown[] = [
      null,
      0,
      1,
      'true',
      'false',
      '',
      {},
      [],
      [true],
      Number.NaN,
      () => true,
    ];
    const apis = [
      [
        'generateReport',
        generateReport as unknown as (
          input: string,
          options: object,
        ) => Promise<unknown>,
      ],
      [
        'renderReport',
        renderReport as unknown as (
          input: string,
          options: object,
        ) => Promise<unknown>,
      ],
      [
        'summarizeReport',
        summarizeReport as unknown as (
          input: string,
          options: object,
        ) => Promise<unknown>,
      ],
    ] as const;
    for (const value of invalid) {
      const label = `redactPaths ${JSON.stringify(value)}`;
      for (const [name, call] of apis) {
        let error: unknown;
        try {
          await call(broken, withRedactPaths({}, value));
        } catch (caught) {
          error = caught;
        }
        expect(error, `${name} ${label}`).toBeInstanceOf(Error);
        const message = error instanceof Error ? error.message : '';
        expect(message, `${name} ${label}`).toMatch(/redactPaths/);
        expect(message, `${name} ${label}`).not.toContain('Invalid JSON');
      }
      expect(
        () => new CucumberHtmlStream(withRedactPaths({}, value)),
        `stream ${label}`,
      ).toThrow(/redactPaths/);
    }

    const minimal = {
      schemaVersion: 2 as const,
      status: 'failed' as const,
      durationMs: 0,
      counts: {
        features: 0,
        scenarios: {
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0,
          pending: 0,
          undefined: 0,
          ambiguous: 0,
          unknown: 0,
        },
        steps: {
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0,
          pending: 0,
          undefined: 0,
          ambiguous: 0,
          unknown: 0,
        },
      },
      attachments: { total: 0, bytes: 0 },
      scenarios: [],
    };
    for (const value of invalid) {
      expect(() =>
        renderEmail(minimal, withRedactPaths({ includeErrors: true }, value)),
      ).toThrow(/redactPaths/);
    }
  });

  it('threads redactPaths through generateReport, renderReport and summarizeReport', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const generated = await generateReport(
      file,
      withRedactPaths({ title: 'Generated' }, true),
    );
    const html = await renderReport(
      file,
      withRedactPaths({ title: 'Generated' }, true),
    );
    const summary = await summarizeReport(file, withRedactPaths({}, true));

    expect(generated.html).toBe(html);
    expect(generated.html).toContain('proj/steps/login.js:18:9');
    expect(generated.html).not.toContain('/home/alice');
    expect(generated.html).not.toContain('alice');
    expect(generated.summary.scenarios[0]?.steps[0]?.message).toBe(
      REDACTED_HOOK_MESSAGE,
    );
    expect(generated.summary.scenarios[0]?.steps[1]?.message).toBe(
      REDACTED_STEP_MESSAGE,
    );
    expect(summary.scenarios[0]?.steps[0]?.message).toBe(REDACTED_HOOK_MESSAGE);
    expect(summary.scenarios[0]?.steps[1]?.message).toBe(REDACTED_STEP_MESSAGE);
  });

  it('renders the same redacted HTML through CucumberHtmlStream and renderReport', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const options = { title: 'Stream redact' };
    const fromStream = await streamHtml(withRedactPaths(options, true));
    const fromFile = await renderReport(file, withRedactPaths(options, true));

    expect(withoutFileOrigin(fromStream)).toBe(withoutFileOrigin(fromFile));
    expect(fromStream).toContain('proj/steps/login.js:18:9');
    expect(fromStream).toContain('Before hook failed: [redacted-path]');
    expect(fromStream).not.toContain('/home/alice');
    expect(fromStream).not.toContain('C:\\Users\\alice');
    expect(fromStream).not.toContain('alice');
  });

  it('keeps the public runtime export list unchanged', async () => {
    expect(Object.keys(await import('../../src/index.js')).sort()).toEqual([
      'CucumberHtmlStream',
      'HISTORY_LIMIT',
      'HISTORY_LIMIT_MAX',
      'HISTORY_MAX_BYTES',
      'HISTORY_MAX_ID',
      'HISTORY_MAX_TITLE',
      'HISTORY_SCHEMA_VERSION',
      'HISTORY_SCHEMA_VERSION_MAX',
      'SUMMARY_SCHEMA_VERSION',
      'appendHistory',
      'buildHistoryRun',
      'generateReport',
      'phase',
      'readHistory',
      'renderEmail',
      'renderPdf',
      'renderReport',
      'summarizeReport',
      'version',
      'writeHistory',
    ]);
  });
});
