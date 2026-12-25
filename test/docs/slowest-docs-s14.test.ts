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
  agent: normalized(readDoc('docs/AGENT-INTERFACE.md')),
  i18n: normalized(readDoc('docs/I18N.md')),
  architecture: normalized(readDoc('docs/ARCHITECTURE.md')),
  limitations: normalized(readDoc('docs/LIMITATIONS.md')),
} as const;

describe('S14 slowest documentation and help', () => {
  it('lists --slowest with range and report targets in --help', async () => {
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
      .find((entry) => entry.includes('--slowest'));
    expect(line, 'help line for --slowest').toBeDefined();
    expect(line).toMatch(/<n>/);
    expect(line).toMatch(/\b1\b/);
    expect(line).toMatch(/\b50\b/);
    expect(line).toMatch(/--out/);
    expect(line).toMatch(/--pdf/);
  });

  it('documents the CLI option, API option surfaces and exclusions in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--slowest');
    expect(docs.agent).toContain('slowest');
    expect(docs.agent).toContain('ReportFileOptions');
    const option = contextsFor(docs.agent, ['slowest', '--slowest'], 800, 2000);
    expect(option).toContain('ReportFileOptions');
    expect(option).toContain('GenerateReportOptions');
    expect(option).toContain('SummaryOptions');
    expect(option).toContain('CucumberHtmlStream');
    expect(option).toMatch(/1[^0-9]{1,12}50/);
    expect(option).toMatch(/--out[^.]{0,80}--pdf|--pdf[^.]{0,80}--out/);
    expect(option).toMatch(/byte|bytes/i);
  });

  it('documents the slowest catalog keys and copy in I18N.md', () => {
    expect(docs.i18n).toMatch(/slowest/i);
    expect(docs.i18n).toContain('report.slowestHeading');
    expect(docs.i18n).toContain('report.slowestNote');
    expect(docs.i18n).toContain('report.slowestList');
    expect(docs.i18n).toContain('Slowest scenarios');
    expect(docs.i18n).toContain('Langsamste Szenarien');
    expect(docs.i18n).toContain('Top {count} by scenario duration.');
    expect(docs.i18n).toContain(
      '{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}',
    );
    expect(docs.i18n).toContain('Das # langsamste');
  });

  it('documents the server-rendered slowest panel in ARCHITECTURE.md', () => {
    expect(docs.architecture).toMatch(/slowest/i);
    const panel = contextsFor(
      docs.architecture,
      ['slowest', '--slowest'],
      500,
      2400,
    );
    expect(panel).toMatch(/server-rendered|server rendered/i);
    expect(panel).toMatch(/script|client/i);
    expect(panel).toMatch(/byte/i);
  });

  it('documents the slowest option limits in LIMITATIONS.md', () => {
    expect(docs.limitations).toContain('--slowest');
    const option = contextsFor(docs.limitations, ['--slowest'], 500, 3000);
    expect(option).toMatch(/1[^0-9]{1,12}50/);
    expect(option).toMatch(/report|panel/i);
    expect(option).toMatch(/opt-in|opt in/i);
  });
});
