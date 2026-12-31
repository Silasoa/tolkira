import { createHash } from 'node:crypto';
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

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

const docs = {
  email: normalized(readText('docs/EMAIL.md')),
  agent: normalized(readText('docs/AGENT-INTERFACE.md')),
  readme: normalized(readText('README.md')),
  i18n: normalized(readText('docs/I18N.md')),
  limitations: normalized(readText('docs/LIMITATIONS.md')),
  playwright: normalized(readText('docs/PLAYWRIGHT-JSON.md')),
  product: normalized(readText('docs/PRODUCT.md')),
  architecture: normalized(readText('docs/ARCHITECTURE.md')),
  snippet: normalized(readText('docs/AGENT-SNIPPET.md')),
  design: normalized(readText('DESIGN.md')),
  compatibility: normalized(readText('docs/COMPATIBILITY.md')),
  security: normalized(readText('SECURITY.md')),
  changelog: normalized(readText('docs/CHANGELOG.md')),
  backlog: normalized(readText('docs/BACKLOG.md')),
} as const;

const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  'fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28';

interface EnglishEntry {
  message: string;
  description: string;
}

describe('email metadata help, catalog and capabilities guards', () => {
  it('lists --email-meta in --help with default-off and --email requirement copy', async () => {
    const run = await cli(['--help']);

    expect(run.code).toBe(0);
    expect(run.stderr).toBe('');
    const line = run.stdout
      .split('\n')
      .find((entry) => entry.includes('--email-meta'));
    expect(line, 'help line for --email-meta').toBeDefined();
    expect(line).toMatch(/--email(?!-)/);
    expect(line).toMatch(/default|off|opt-in/i);
    expect(line).toMatch(/metadata|meta/i);
  });

  it('adds email.metadataLabel Metadata/Metadaten with an English description in both sorted catalogs', () => {
    const en = readJson('src/i18n/locales/en.json') as Record<
      string,
      EnglishEntry
    >;
    const de = readJson('src/i18n/locales/de.json') as Record<string, string>;
    const keys = Object.keys(en);

    expect(keys).toContain('email.metadataLabel');
    expect(de).toHaveProperty('email.metadataLabel');
    expect(keys.indexOf('email.generated')).toBeLessThan(
      keys.indexOf('email.metadataLabel'),
    );
    expect(keys.indexOf('email.metadataLabel')).toBeLessThan(
      keys.indexOf('email.moreFailures'),
    );
    expect(en['email.metadataLabel']?.message).toBe('Metadata');
    expect(en['email.metadataLabel']?.description.trim()).not.toBe('');
    expect(en['email.metadataLabel']?.description).toMatch(/metadata/i);
    expect(de['email.metadataLabel']).toBe('Metadaten');
    expect(en['email.metadataLabel']?.message).not.toMatch(/[{}<>"]/);
    expect(de['email.metadataLabel']).not.toMatch(/[{}<>"]/);
  });

  it('keeps --capabilities byte-identical to the measured pre-change baseline and rejects --email-meta', async () => {
    const run = await cli(['--capabilities']);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(Buffer.byteLength(run.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(createHash('sha256').update(run.stdout).digest('hex')).toBe(
      CAPABILITIES_SHA,
    );
    expect(run.stdout).not.toContain('--email-meta');
    expect(run.stdout).not.toContain('email-meta');
    expect(run.stdout).not.toContain('modifiers');

    const rejected = await cli(['--capabilities', '--email-meta']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
  });
});

describe('email metadata documentation', () => {
  it('documents --email-meta, includeMetadata/metadata and privacy in EMAIL.md', () => {
    expect(docs.email).toContain('--email-meta');
    expect(docs.email).toContain('includeMetadata');
    const option = contextsFor(
      docs.email,
      ['--email-meta', 'includeMetadata'],
      1200,
      7000,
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
    expect(option).toMatch(/per key and per value/i);
    expect(option).toContain('C0/C1 controls including CR');
    expect(option).toContain('deleted without a space');
    expect(option).not.toContain('until B-098');
    expect(option).not.toContain('lone CR');
    expect(option).toMatch(/100 KB/i);
    expect(option).toMatch(/sanit|strip|ANSI|bidi|control/i);
    expect(option).toMatch(/escap/i);
    expect(option).toMatch(/no links?|plain text|without links?|not link/i);
    expect(option).toMatch(/unredacted|not redacted/i);
    expect(option).toMatch(/empty[^.]{0,80}omit|omit[^.]{0,80}empty/i);
    expect(option).toMatch(/duplicate|last[- ]wins/i);
    expect(option).toMatch(/metadata/i);
    expect(option).toMatch(/Metadata/);
    expect(option).toMatch(/Metadaten/);
    expect(option).toMatch(
      /between (?:the )?metrics|after (?:the )?metrics|before (?:the )?failed/i,
    );

    const example = contextsFor(docs.email, ['--email-meta'], 150, 700);
    expect(example).toContain('--meta');
    expect(example).toContain('Branch=main');
    expect(example).toContain('Build=42');
    expect(example).toContain('PR=17');
  });

  it('documents --email-meta, includeMetadata/metadata, option table and modifier rule in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--email-meta');
    expect(docs.agent).toContain('includeMetadata');
    const option = contextsFor(
      docs.agent,
      ['--email-meta', 'includeMetadata'],
      1000,
      5000,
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
    expect(option).toMatch(/metadata/i);
    expect(option).toMatch(/no links?|plain text|escap/i);
    expect(option).toContain('EmailOptions.metadata');

    const modifiers = contextsFor(docs.agent, ['not enumerated'], 700, 700);
    expect(modifiers).toContain('--email-meta');
    expect(docs.agent).toContain('--capabilities');

    const tableRow = contextsFor(docs.agent, ['| email |'], 100, 1200);
    expect(tableRow).toContain('--email-meta');
    expect(tableRow).toContain('includeMetadata');
    expect(tableRow).toMatch(/--meta|metadata/i);
  });

  it('scopes the report metadata-link unchanged clause and the opt-in link-free email block', () => {
    expect(docs.agent).not.toContain(
      'JSON summary, CI text and email stay unchanged',
    );
    expect(docs.agent).toContain(
      'while the JSON summary and CI text stay unchanged. The email stays unchanged by `--meta` alone; only the opt-in `--email-meta` / `EmailOptions.includeMetadata` adds a metadata block, rendered as escaped plain text with no links',
    );
  });

  it('documents email metadata opt-in in README.md and email.metadataLabel in I18N.md', () => {
    expect(docs.readme).toContain('--email-meta');
    const readme = contextsFor(
      docs.readme,
      ['--email-meta', 'includeMetadata'],
      700,
      2600,
    );
    expect(readme).toMatch(/metadata/i);
    expect(readme).toMatch(/off by default|default false|opt-in/i);
    expect(readme).toMatch(/unredacted|not redacted/i);
    expect(readme).toMatch(/--meta|metadata/i);
    expect(docs.readme).toContain('EmailOptions.metadata');
    expect(readme).toContain('Record<string, string>');

    expect(docs.i18n).toContain('email.metadataLabel');
    const label = contextsFor(docs.i18n, ['email.metadataLabel'], 500, 1600);
    expect(label).toContain('Metadaten');
    expect(label).toMatch(
      /verbatim|not translated|untranslated|saniti[sz]ed|escap/i,
    );
    expect(docs.i18n).toMatch(/metadata/i);
  });

  it('documents email metadata in LIMITATIONS.md, PRODUCT.md and ARCHITECTURE.md', () => {
    expect(docs.limitations).toContain('--email-meta');
    const limitations = contextsFor(
      docs.limitations,
      ['--email-meta', 'includeMetadata'],
      1500,
      3000,
    );
    expect(limitations).toMatch(/metadata/i);
    expect(limitations).toMatch(/off by default|opt-in|default false/i);
    expect(limitations).toMatch(
      /unredacted|not redacted|no links?|plain text|escap/i,
    );
    expect(docs.limitations).toContain('EmailOptions.metadata');
    expect(limitations).toContain('Record<string, string>');

    expect(docs.product).toContain('--email-meta');
    const product = contextsFor(
      docs.product,
      ['--email-meta', 'includeMetadata'],
      1500,
      2800,
    );
    expect(product).toMatch(/metadata/i);
    expect(product).toMatch(/off by default|opt-in|default false/i);
    expect(product).toMatch(/escap|saniti[sz]|no links?|plain text/i);
    expect(docs.product).toContain('EmailOptions.metadata');
    expect(product).toContain('Record<string, string>');

    expect(docs.architecture).toContain('--email-meta');
    expect(docs.architecture).toContain('includeMetadata');
    const architecture = contextsFor(
      docs.architecture,
      ['--email-meta', 'includeMetadata'],
      1200,
      3500,
    );
    expect(architecture).toMatch(/metadata/i);
    expect(architecture).toMatch(/saniti[sz]|escap|strip/i);
    expect(architecture).toMatch(/200/);
    expect(architecture).toMatch(/locali[sz]ed|email\.metadataLabel/i);
    expect(architecture).toMatch(/no links?|plain text|without links?/i);
  });

  it('documents email metadata in AGENT-SNIPPET.md, DESIGN.md and COMPATIBILITY.md', () => {
    expect(docs.snippet).toContain('--email-meta');
    const snippet = contextsFor(
      docs.snippet,
      ['--email-meta', 'includeMetadata'],
      600,
      1800,
    );
    expect(snippet).toMatch(/metadata/i);
    expect(snippet).toMatch(/off by default|opt-in|default false/i);
    expect(snippet).toMatch(/--meta|metadata/i);
    expect(docs.snippet).toContain('EmailOptions.metadata');
    expect(snippet).toContain('Record<string, string>');

    expect(docs.design).toContain('--email-meta');
    expect(docs.design).toContain('includeMetadata');
    const design = contextsFor(
      docs.design,
      ['--email-meta', 'includeMetadata'],
      700,
      3500,
    );
    expect(design).toMatch(/metadata/i);
    expect(design).toMatch(/opt-in|off by default|default false/i);

    expect(docs.compatibility).toContain('--email-meta');
    const compatibility = contextsFor(
      docs.compatibility,
      ['--email-meta', 'no per-feature cards'],
      600,
      1200,
    );
    expect(compatibility).toMatch(/metadata/i);
    expect(compatibility).toMatch(/opt-in|explicit/i);
    expect(compatibility).toContain('no per-feature cards, metadata or logo');
    expect(docs.compatibility).toContain(
      'unredacted metadata block as escaped plain text with no links',
    );
  });

  it('documents opt-in unredacted metadata in SECURITY.md, the Unreleased changelog and B-025 resolution in BACKLOG.md', () => {
    expect(docs.security).toContain('--email-meta');
    const security = contextsFor(
      docs.security,
      ['--email-meta', 'includeMetadata'],
      700,
      2400,
    );
    expect(security).toMatch(/metadata/i);
    expect(security).toMatch(/opt-in|off by default|only when/i);
    expect(security).toMatch(/unredacted|not redacted/i);
    expect(security).toMatch(/no links?|plain text|escap/i);
    expect(security).toMatch(/ambient|environment|git|CI environment/i);

    const unreleasedStart = docs.changelog.indexOf('## [Unreleased]');
    const nextRelease = docs.changelog.indexOf('## [0.9.2]');
    expect(unreleasedStart).toBeGreaterThan(-1);
    expect(nextRelease).toBeGreaterThan(unreleasedStart);
    const unreleased = docs.changelog.slice(unreleasedStart, nextRelease);
    expect(unreleased).toContain('--email-meta');
    expect(unreleased).toMatch(/metadata/i);
    expect(unreleased).toMatch(/off by default|opt-in|default false/i);

    expect(docs.backlog).toContain('--email-meta');
    expect(docs.backlog).toContain('includeMetadata');
    const backlog = contextsFor(docs.backlog, ['B-025'], 300, 2200);
    expect(backlog).toMatch(/resolved/i);
    expect(backlog).toContain('email-metadata');
    expect(docs.backlog).toContain('s16-evidence.md');
    expect(docs.backlog).toMatch(/B-025 error-snippets subset/i);
    expect(docs.backlog).toContain(
      'now resolved in 0.10.0 `email-metadata` (#48)',
    );
  });

  it('removes stale claims that the email has no --meta or metadata content', () => {
    expect(docs.email).not.toMatch(
      /--meta`?\s+in the email:?\s*\**\s*not included/i,
    );
    expect(docs.email).not.toContain('build/branch/PR metadata is B-025');
    expect(docs.limitations).not.toMatch(/`--meta` content/);
    expect(docs.product).not.toContain('optional email metadata (B-025)');
    expect(docs.compatibility).toMatch(
      /no per-feature cards, metadata or logo/i,
    );
    for (const [name, text] of Object.entries({
      agent: docs.agent,
      limitations: docs.limitations,
      playwright: docs.playwright,
    })) {
      expect(text, name).toContain(
        '`--email-errors` snippets are unredacted producer text by default and are path-redacted only with `--redact-paths` / `EmailOptions.redactPaths` before the 200-code-point cap; `--email-meta` metadata values remain unredacted',
      );
    }
  });
});
