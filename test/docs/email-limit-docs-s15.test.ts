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
  email: normalized(readDoc('docs/EMAIL.md')),
  agent: normalized(readDoc('docs/AGENT-INTERFACE.md')),
  limitations: normalized(readDoc('docs/LIMITATIONS.md')),
} as const;

describe('S15 email limit documentation and help', () => {
  it('lists --email-limit with range, default and --email requirement in --help', async () => {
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
      .find((entry) => entry.includes('--email-limit'));
    expect(line, 'help line for --email-limit').toBeDefined();
    expect(line).toMatch(/<n>/);
    expect(line).toMatch(/\b1\b/);
    expect(line).toMatch(/\b50\b/);
    expect(line).toMatch(/\b5\b/);
    expect(line).toMatch(/--email(?!-)/);
  });

  it('documents the CLI option, API maxFailed and default bytes in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--email-limit');
    expect(docs.agent).toContain('maxFailed');
    expect(docs.agent).toContain('EmailOptions');
    const option = contextsFor(
      docs.agent,
      ['--email-limit', 'maxFailed'],
      700,
      1800,
    );
    expect(option).toContain('EmailOptions');
    expect(option).toMatch(/1[^0-9]{1,12}50/);
    expect(option).toMatch(/\b5\b/);
    expect(option).toMatch(/--email(?!-)/);
    expect(option).toMatch(/byte|bytes/i);
    expect(option).toMatch(/unchanged|identical|same/i);
  });

  it('documents the configurable cap in EMAIL.md and removes the fixed-cap statement', () => {
    expect(docs.email).toContain('--email-limit');
    expect(docs.email).toContain('maxFailed');
    const option = contextsFor(
      docs.email,
      ['--email-limit', 'maxFailed'],
      700,
      1800,
    );
    expect(option).toMatch(/1[^0-9]{1,12}50/);
    expect(option).toMatch(/\b5\b/);
    expect(option).toMatch(/--email(?!-)/);
    expect(option).toMatch(/exit 2|exits 2|usage error/i);
    expect(option).toMatch(/byte|bytes/i);
    expect(option).toMatch(/unchanged|identical|same/i);
    expect(docs.email).not.toContain(
      'The cap is fixed; it is not a CLI option.',
    );
    expect(docs.email).not.toMatch(/cap is fixed/i);
  });

  it('documents the configurable cap in LIMITATIONS.md instead of the fixed cap', () => {
    expect(docs.limitations).toContain('--email-limit');
    expect(docs.limitations).toContain('maxFailed');
    const option = contextsFor(docs.limitations, ['--email-limit'], 500, 1500);
    expect(option).toMatch(/1[^0-9]{1,12}50/);
    expect(option).toMatch(/\b5\b/);
    expect(docs.limitations).not.toContain('(fixed cap)');
  });
});
