import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function contextsFor(
  text: string,
  tokens: string[],
  before: number,
  after: number,
): string {
  const contexts: string[] = [];
  for (const token of tokens) {
    let from = 0;
    while (from <= text.length) {
      const index = text.indexOf(token, from);
      if (index < 0) break;
      contexts.push(text.slice(Math.max(0, index - before), index + after));
      from = index + token.length;
    }
  }
  return contexts.join('\n');
}

const docs = {
  playwright: normalized(readDoc('docs/PLAYWRIGHT-JSON.md')),
  agent: normalized(readDoc('docs/AGENT-INTERFACE.md')),
  architecture: normalized(readDoc('docs/ARCHITECTURE.md')),
} as const;

describe('S13 Playwright grouping documentation and help', () => {
  it('lists --playwright-group-by with project and file in --help', async () => {
    let stdout = '';
    let stderr = '';
    const code = await runCli(['--help'], {
      stdout: (text) => {
        stdout += text;
      },
      stderr: (text) => {
        stderr += text;
      },
    });

    expect(code).toBe(0);
    expect(stderr).toBe('');
    const line = stdout
      .split('\n')
      .find((entry) => entry.includes('--playwright-group-by'));
    expect(line, 'help line for --playwright-group-by').toBeDefined();
    expect(line).toMatch(/project/);
    expect(line).toMatch(/file/);
  });

  it('documents file grouping and the grouping-mode baseline migration in PLAYWRIGHT-JSON.md', () => {
    expect(docs.playwright).toContain('--playwright-group-by');
    expect(docs.playwright).toContain('playwrightGrouping');
    expect(docs.playwright).toMatch(/project\s*(?:›|>)\s*file/);
    expect(docs.playwright).toMatch(/describe/i);
    expect(docs.playwright).toMatch(/rule/i);
    expect(docs.playwright).toMatch(/inherit/i);
    expect(docs.playwright).toMatch(/run-level|run level|errors feature/i);
    expect(docs.playwright).toMatch(/baseline/i);
    expect(docs.playwright).toMatch(
      /(?:same|matching)[^.]{0,80}grouping[^.]{0,40}mode|grouping[^.]{0,40}mode[^.]{0,80}(?:same|match)/i,
    );
    expect(docs.playwright).toMatch(/re-?baseline|rebaseline|regenerat/i);
  });

  it('documents the file API option, exclusions and baseline mode in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--playwright-group-by');
    expect(docs.agent).toContain('playwrightGrouping');
    const option = contextsFor(
      docs.agent,
      ['playwrightGrouping', '--playwright-group-by'],
      800,
      2000,
    );
    expect(option).toContain('BaselineRenderOptions');
    expect(option).toContain('CucumberHtmlStream');
    expect(option).toContain('compat');
    expect(option).toMatch(/baseline/i);
    expect(option).toMatch(/same|matching/i);
    expect(option).toMatch(/re-?baseline|rebaseline|regenerat/i);
  });

  it('documents the Playwright grouping option and baseline identity in ARCHITECTURE.md', () => {
    expect(docs.architecture).toMatch(
      /playwrightGrouping|--playwright-group-by/,
    );
    expect(docs.architecture).toMatch(/group/i);
    expect(docs.architecture).toMatch(/project/i);
    expect(docs.architecture).toMatch(/file/i);
    expect(docs.architecture).toMatch(/baseline/i);
  });
});
