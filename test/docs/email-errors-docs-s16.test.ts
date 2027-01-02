import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

function readText(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function readJson(relative: string): unknown {
  return JSON.parse(readText(relative)) as unknown;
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
  email: normalized(readText('docs/EMAIL.md')),
  agent: normalized(readText('docs/AGENT-INTERFACE.md')),
  i18n: normalized(readText('docs/I18N.md')),
  security: normalized(readText('SECURITY.md')),
  limitations: normalized(readText('docs/LIMITATIONS.md')),
  playwright: normalized(readText('docs/PLAYWRIGHT-JSON.md')),
  backlog: normalized(readText('docs/BACKLOG.md')),
  readme: normalized(readText('README.md')),
  architecture: normalized(readText('docs/ARCHITECTURE.md')),
  changelog: normalized(readText('docs/CHANGELOG.md')),
} as const;

interface EnglishEntry {
  message: string;
  description: string;
}

describe('S16 email-errors help, catalogs and documentation', () => {
  it('lists --email-errors in --help with default-off and --email requirement copy', async () => {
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
      .find((entry) => entry.includes('--email-errors'));
    expect(line, 'help line for --email-errors').toBeDefined();
    expect(line).toMatch(/--email(?!-)/);
    expect(line).toMatch(/default|off|opt-in/i);
    expect(line).toMatch(/error|failure|snippet/i);
  });

  it('adds email.errorLabel Error/Fehler and keeps email catalog key parity', () => {
    const en = readJson('src/i18n/locales/en.json') as Record<
      string,
      EnglishEntry
    >;
    const de = readJson('src/i18n/locales/de.json') as Record<string, string>;
    const expected = [
      'email.attachments',
      'email.duration',
      'email.empty',
      'email.errorLabel',
      'email.failedTitle',
      'email.features',
      'email.footer',
      'email.generated',
      'email.metadataLabel',
      'email.moreFailures',
      'email.noFailures',
      'email.noFailuresStatus',
      'email.passRate',
      'email.passRateNote',
      'email.reportMissing',
      'email.reportNote',
      'email.steps',
      'email.title',
      'email.unexecuted',
    ].sort();

    expect(
      Object.keys(en)
        .filter((key) => key.startsWith('email.'))
        .sort(),
    ).toEqual(expected);
    expect(
      Object.keys(de)
        .filter((key) => key.startsWith('email.'))
        .sort(),
    ).toEqual(expected);
    expect(en['email.errorLabel']?.message).toBe('Error');
    expect(en['email.errorLabel']?.description).toMatch(/snippet|error/i);
    expect(en['email.errorLabel']?.description.trim()).not.toBe('');
    expect(de['email.errorLabel']).toBe('Fehler');
  });

  it('documents --email-errors, includeErrors and unredacted opt-in snippets in EMAIL.md', () => {
    expect(docs.email).toContain('--email-errors');
    expect(docs.email).toContain('includeErrors');
    const option = contextsFor(
      docs.email,
      ['--email-errors', 'includeErrors'],
      700,
      2400,
    );
    expect(option).toContain('EmailOptions');
    expect(option).toMatch(/boolean/);
    expect(option).toMatch(/--email(?!-)/);
    expect(option).toMatch(
      /off by default|disabled by default|default false|opt-in/i,
    );
    expect(option).toMatch(/exit 2|exits 2|usage error/i);
    expect(option).toMatch(/200/);
    expect(option).toMatch(/code points?|characters?/i);
    expect(option).toMatch(/100 KB/i);
    expect(option).toMatch(/sanit|strip|ANSI|bidi|control/i);
    expect(option).toMatch(/escap/i);
    expect(option).toMatch(/unredacted|not redacted/i);
    expect(option).toMatch(
      /producer|failure text|error message|failure message/i,
    );
    expect(option).toMatch(/byte|bytes/i);
    expect(option).toMatch(/unchanged|identical|same/i);
    expect(docs.email).not.toContain(
      'It does not contain step bodies, error messages, tags, attachment content or filesystem paths.',
    );
    expect(docs.email).not.toContain('the email omits them');
    expect(docs.email).not.toContain('keeps error text out');
    expect(docs.email).not.toContain('Short error snippets remain B-025.');
  });

  it('documents --email-errors and EmailOptions.includeErrors in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--email-errors');
    expect(docs.agent).toContain('includeErrors');
    const option = contextsFor(
      docs.agent,
      ['--email-errors', 'includeErrors'],
      700,
      2200,
    );
    expect(option).toContain('EmailOptions');
    expect(option).toMatch(/boolean/);
    expect(option).toMatch(/--email(?!-)/);
    expect(option).toMatch(
      /off by default|disabled by default|default false|opt-in/i,
    );
    expect(option).toMatch(/exit 2|exits 2|usage error/i);
    expect(option).toMatch(/200/);
    expect(option).toMatch(/code points?|characters?/i);
    expect(option).toMatch(/100 KB/i);
    expect(option).toMatch(/unredacted|not redacted/i);
    expect(option).toMatch(
      /producer|failure text|error message|failure message/i,
    );
    expect(option).toMatch(/byte|bytes/i);
    expect(option).toMatch(/unchanged|identical|same/i);
    expect(docs.agent).not.toContain('no steps or errors');
  });

  it('documents email.errorLabel Error/Fehler in I18N.md', () => {
    expect(docs.i18n).toContain('email.errorLabel');
    const label = contextsFor(docs.i18n, ['email.errorLabel'], 400, 900);
    expect(label).toContain('Fehler');
  });

  it('states in SECURITY.md that email error snippets are unredacted producer text and opt-in', () => {
    const email = contextsFor(docs.security, ['email', 'Email'], 500, 1400);
    expect(email).toMatch(/snippet/i);
    expect(email).toMatch(/unredacted|not redacted/i);
    expect(email).toMatch(/opt-in|off by default|only when|only with/i);
    expect(email).toMatch(
      /producer|failure message|error message|failure text/i,
    );
  });

  it('rejects stale no-error-snippet and location-free email claims', () => {
    expect(docs.agent).not.toMatch(
      /scheduling, `?\.eml`? draft, logo, error snippets or redaction mode/i,
    );
    expect(docs.agent).not.toMatch(
      /redaction mode; the report basename \(or the no-report note\) is the only path-like content/i,
    );
    expect(docs.agent).toMatch(
      /by default the report basename \(or the no-report note\) is the only path-like content/i,
    );
    expect(docs.agent).toMatch(
      /`--email-errors` \/ `includeErrors` opts in to one short unredacted failure snippet per listed failed row, which can contain paths or tokens/i,
    );
    for (const [name, text] of Object.entries({
      agent: docs.agent,
      limitations: docs.limitations,
      backlog: docs.backlog,
    })) {
      expect(text, name).not.toMatch(/email stays location-free/i);
      expect(text, name).toMatch(/email adds no source-location fields/i);
    }
    for (const [name, text] of Object.entries({
      playwright: docs.playwright,
      email: docs.email,
      readme: docs.readme,
    })) {
      expect(text, name).not.toMatch(/email stays location-free/i);
      expect(text, name).toMatch(/adds no source-location fields/i);
    }
    expect(docs.email).not.toMatch(/email stays location-free/i);
    expect(docs.email).toMatch(/adds no source-location fields/i);
    expect(docs.readme).toMatch(
      /`--email-errors` adds one short unredacted producer failure snippet per listed failed row, which may contain paths or tokens/i,
    );
    expect(docs.readme).toContain('--redact-paths');
  });

  it('documents the 100 KB email caveat for escape-heavy names or messages', () => {
    for (const [name, text] of Object.entries({
      email: docs.email,
      agent: docs.agent,
      limitations: docs.limitations,
      architecture: docs.architecture,
      changelog: docs.changelog,
    })) {
      expect(text, name).toMatch(/escape-heavy/i);
      expect(text, name).toMatch(/typical/i);
    }
    expect(docs.email).not.toContain(
      'even 50 rows with long names stay under the 100 KB budget',
    );
    expect(docs.email).not.toContain(
      'even 50 long rows with 200-code-point snippets stay under the 100 KB',
    );
    expect(docs.agent).not.toContain(
      '50 long rows with snippets stay under the 100 KB budget',
    );
    expect(docs.limitations).not.toContain(
      'default off with unchanged bytes and under the 100 KB budget',
    );
  });
});
