import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { generate } from '../../src/compat/cucumber-html-reporter.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-compat-'));
  tempDirs.push(dir);
  return dir;
}

const LEGACY_MESSAGE =
  'Error at /home/alice/proj/legacy.js:2:3 and C:\\Users\\alice\\proj\\legacy.js:4:5';

function legacyJson(): string {
  return JSON.stringify([
    {
      uri: 'features/legacy-redaction.feature',
      name: 'Legacy redaction feature',
      elements: [
        {
          keyword: 'Scenario',
          type: 'scenario',
          name: 'legacy fails',
          steps: [
            {
              keyword: 'Given ',
              name: 'a legacy failure',
              result: {
                status: 'failed',
                duration: 1,
                error_message: LEGACY_MESSAGE,
              },
            },
          ],
        },
      ],
    },
  ]);
}

describe('compat shim redactPaths handling', () => {
  it('warns and ignores an unknown redactPaths option while keeping default bytes', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'legacy.json');
    const output = path.join(dir, 'report.html');
    const ignoredOutput = path.join(dir, 'report-ignored.html');
    await writeFile(input, legacyJson(), 'utf8');

    const base = await generate({
      jsonFile: input,
      output,
      brandTitle: 'Compat redaction',
    });
    const defaultHtml = await readFile(output, 'utf8');
    expect(base.warnings).toEqual([]);
    expect(defaultHtml).toContain('/home/alice/proj/legacy.js:2:3');
    expect(defaultHtml).toContain('C:\\Users\\alice\\proj\\legacy.js:4:5');
    expect(defaultHtml).not.toContain('[redacted-path]');

    const ignored = await generate({
      jsonFile: input,
      output: ignoredOutput,
      brandTitle: 'Compat redaction',
      redactPaths: true,
    });
    const ignoredHtml = await readFile(ignoredOutput, 'utf8');

    expect(ignored.warnings).toContain(
      'redactPaths: not supported by Tolkira; ignored',
    );
    expect(ignored.warnings).toHaveLength(1);
    expect(ignoredHtml).toBe(defaultHtml);
    expect(ignoredHtml).toContain('/home/alice/proj/legacy.js:2:3');
    expect(ignoredHtml).toContain('C:\\Users\\alice\\proj\\legacy.js:4:5');
    expect(ignoredHtml).not.toContain('[redacted-path]');
    expect(ignored.summary).toEqual(base.summary);

    const falseOutput = path.join(dir, 'report-false.html');
    const falseRun = await generate({
      jsonFile: input,
      output: falseOutput,
      brandTitle: 'Compat redaction',
      redactPaths: false,
    });
    expect(falseRun.warnings).toEqual([]);
    await expect(readFile(falseOutput, 'utf8')).resolves.toBe(defaultHtml);
  });

  it('does not add redactPaths to the compat option interface', async () => {
    const source = await readFile(
      new URL('../../src/compat/options.ts', import.meta.url),
      'utf8',
    );
    const block =
      /export interface CucumberHtmlReporterOptions \{([\s\S]*?)\n\}/.exec(
        source,
      )?.[1] ?? '';
    expect(block).not.toMatch(/redactPaths\s*\??\s*:/);
    expect(block).toContain('[key: string]: unknown');
  });
});
