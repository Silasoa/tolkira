import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { generateReport, renderReport } from '../../src/index.js';
import {
  attemptResult,
  retryReport,
  retrySpec,
} from '../helpers/retry-reports.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-pw-'));
  tempDirs.push(dir);
  return dir;
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function errorBlocks(html: string): string[] {
  return [...html.matchAll(/<pre class="error">([\s\S]*?)<\/pre>/g)].map(
    (match) =>
      (match[1] ?? '')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&amp;', '&'),
  );
}

function visibleText(html: string): string {
  return html
    .replaceAll(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function playwrightReport(): string {
  const result = attemptResult({
    retry: 0,
    status: 'failed',
    message:
      'Error at /home/alice/proj/app.ts:10 and C:\\Users\\alice\\proj\\app.ts:11',
  }) as {
    stdout: Array<{ text?: string }>;
    stderr: Array<{ text?: string }>;
  };
  result.stdout = [{ text: 'stdout log /home/alice/proj/out.log:2' }];
  result.stderr = [{ text: 'stderr log C:\\Users\\alice\\proj\\err.log:3' }];
  return JSON.stringify(
    retryReport([retrySpec('writes output logs', [result])]),
  );
}

describe('Playwright adapter redaction surfaces', () => {
  it('keeps the default error scrub and stdout/stderr raw without the option', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'pw.json');
    await writeFile(file, playwrightReport(), 'utf8');
    const html = await renderReport(file, { title: 'Playwright default' });
    const errors = errorBlocks(html);
    const text = visibleText(html);

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('app.ts:10');
    expect(errors[0]).toContain('app.ts:11');
    expect(errors[0]).not.toContain('/home/alice');
    expect(errors[0]).not.toContain('C:\\Users\\alice');
    expect(text).toContain('/home/alice/proj/out.log:2');
    expect(text).toContain('C:\\Users\\alice\\proj\\err.log:3');
    expect(html).toContain('(text/plain)');
    expect(html).not.toContain('[redacted-path]');
  });

  it('applies opt-in redaction to stdout/stderr attachments and leaves the error scrub equal', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'pw.json');
    await writeFile(file, playwrightReport(), 'utf8');
    const base = await renderReport(file, { title: 'Playwright default' });
    const redacted = await renderReport(
      file,
      withRedactPaths({ title: 'Playwright default' }, true),
    );
    const baseErrors = errorBlocks(base);
    const redactedErrors = errorBlocks(redacted);
    const text = visibleText(redacted);

    expect(redactedErrors).toEqual(baseErrors);
    expect(text).toContain('proj/out.log:2');
    expect(text).toContain('proj/err.log:3');
    expect(redacted).not.toContain('/home/alice');
    expect(redacted).not.toContain('C:\\Users\\alice');
    expect(redacted).not.toContain('alice');
    expect(redacted).toContain('stdout 1');
    expect(redacted).toContain('stderr 1');
    expect(redacted).toContain('(text/plain)');
    expect(redacted).not.toContain('stdout log /home/alice');
    expect(redacted).not.toContain('stderr log C:\\Users\\alice');
  });

  it('keeps Playwright attachment counts, bytes, names and media unchanged', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'pw.json');
    await writeFile(file, playwrightReport(), 'utf8');
    const base = await generateReport(file, { title: 'Playwright default' });
    const redacted = await generateReport(
      file,
      withRedactPaths({ title: 'Playwright default' }, true),
    );

    expect(redacted.summary.attachments).toEqual(base.summary.attachments);
    expect(redacted.summary.counts).toEqual(base.summary.counts);
    expect(redacted.summary.scenarios[0]?.attachments).toBe(2);
    expect(base.summary.scenarios[0]?.attachments).toBe(2);
    expect(base.summary.attachments.total).toBe(2);
    expect(base.html).not.toBe(redacted.html);
  });
});
