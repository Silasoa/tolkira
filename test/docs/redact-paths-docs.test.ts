import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readText(relative: string): string {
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
      contexts.push(
        text.slice(Math.max(0, index - before), index + token.length + after),
      );
      from = index + token.length;
    }
  }
  return contexts.join('\n');
}

const docs = {
  security: normalized(readText('SECURITY.md')),
  limitations: normalized(readText('docs/LIMITATIONS.md')),
  agent: normalized(readText('docs/AGENT-INTERFACE.md')),
  email: normalized(readText('docs/EMAIL.md')),
  ci: normalized(readText('docs/CI.md')),
  readme: normalized(readText('README.md')),
  backlog: normalized(readText('docs/BACKLOG.md')),
  changelog: normalized(readText('docs/CHANGELOG.md')),
  playwright: normalized(readText('docs/PLAYWRIGHT-JSON.md')),
  architecture: normalized(readText('docs/ARCHITECTURE.md')),
  snippet: normalized(readText('docs/AGENT-SNIPPET.md')),
  llms: normalized(readText('llms.txt')),
  product: normalized(readText('docs/PRODUCT.md')),
  design: normalized(readText('DESIGN.md')),
} as const;

describe('path redaction documentation pins', () => {
  it('documents default raw producer payload and opt-in path-only redaction in SECURITY.md', () => {
    expect(docs.security).toContain('--redact-paths');
    expect(docs.security).toContain('redactPaths');
    const context = contextsFor(
      docs.security,
      ['--redact-paths', 'redactPaths'],
      900,
      6000,
    );
    expect(context).toMatch(/default|off by default|opt-in/i);
    expect(context).toMatch(/raw|evidence/i);
    expect(context).toMatch(/home|absolute/i);
    expect(context).toMatch(/\[redacted-path\]/);
    expect(context).toMatch(/secret|token|password|credential/i);
    expect(context).toMatch(/OCR|screenshots?|images?|media/i);
    expect(context).toMatch(/relative paths?|URLs?|~\/|tilde/i);
    expect(context).toMatch(/email|snippet/i);
    expect(context).toMatch(
      /not redacted|out of scope|does not redact|no guarantee/i,
    );
    expect(docs.security).not.toContain(
      'Text the producer wrote is not redacted: failure messages',
    );
  });

  it('updates the producer payload, display URI and email rows in LIMITATIONS.md', () => {
    expect(docs.limitations).toContain('--redact-paths');
    expect(docs.limitations).not.toMatch(
      /Producer payload in reports \| Not redacted/,
    );
    const producer = contextsFor(
      docs.limitations,
      ['Producer payload', '--redact-paths'],
      300,
      1500,
    );
    expect(producer).toMatch(/opt-in|off by default|default raw/i);
    expect(producer).toMatch(/default|raw|evidence/i);
    expect(producer).toMatch(/path|home|absolute/i);
    const email = contextsFor(docs.limitations, ['Email summary'], 100, 3000);
    expect(email).toMatch(/--redact-paths|redactPaths/);
    expect(email).toMatch(/opt-in|default/i);
    expect(docs.limitations).not.toContain('no redaction mode');
    const displayUri = contextsFor(docs.limitations, ['B-068'], 300, 900);
    expect(displayUri).toMatch(/--redact-paths|opt-in|redact/i);
  });

  it('documents the flag, options and modifier rule in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--redact-paths');
    expect(docs.agent).toContain('redactPaths');
    const context = contextsFor(
      docs.agent,
      ['--redact-paths', 'redactPaths'],
      1200,
      5000,
    );
    expect(context).toContain('RenderReportOptions');
    expect(context).toContain('EmailOptions');
    expect(context).toMatch(/boolean/);
    expect(context).toMatch(/off by default|default false|default off|opt-in/i);
    expect(context).toMatch(/home|absolute/i);
    expect(context).toMatch(/\[redacted-path\]/);
    expect(context).toMatch(
      /secret|token|OCR|screenshot|relative paths?|URLs?/i,
    );
    expect(context).toMatch(/--out|--json|--ci|--email|--manifest|--index/i);
    expect(context).toMatch(/--capabilities|not enumerated|modifier/i);

    const modifiers = contextsFor(docs.agent, ['not enumerated'], 700, 700);
    expect(modifiers).toContain('--redact-paths');
    expect(docs.agent).toMatch(
      /--capabilities --redact-paths|--capabilities[^.]{0,80}--redact-paths/,
    );

    const table = contextsFor(docs.agent, ['| Option | CLI | API |'], 50, 9000);
    expect(table).toContain('--redact-paths');
    expect(table).toContain('redactPaths');
  });

  it('documents --redact-paths and EmailOptions.redactPaths in EMAIL.md', () => {
    expect(docs.email).toContain('--redact-paths');
    expect(docs.email).toContain('EmailOptions.redactPaths');
    const context = contextsFor(
      docs.email,
      ['--redact-paths', 'redactPaths'],
      1200,
      5000,
    );
    expect(context).toContain('--email-errors');
    expect(context).toContain('EmailOptions');
    expect(context).toMatch(/default false|off by default|default/i);
    expect(context).toMatch(/unredacted|redacted/i);
    expect(context).toMatch(/\[redacted-path\]/);
    expect(context).toMatch(/200|code points?|cap/i);
    expect(context).toMatch(/secret|OCR|relative paths?|URLs?|limits?/i);
    expect(docs.email).not.toContain('There is no redaction mode');
    expect(docs.email).not.toContain('no redaction mode');
    const table = contextsFor(docs.email, ['| Option | Meaning |'], 50, 4000);
    expect(table).toContain('redactPaths');
    expect(table).toMatch(/redact|redacted/i);
  });

  it('replaces the stale CI claim with default-raw and opt-in path redaction notes', () => {
    expect(docs.ci).toContain('--redact-paths');
    expect(docs.ci).not.toContain('Messages are not redacted');
    const context = contextsFor(docs.ci, ['--redact-paths'], 800, 3500);
    expect(context).toMatch(/default|raw|verbatim|unredacted/i);
    expect(context).toMatch(/opt-in|--redact-paths/i);
    expect(context).toMatch(/path/i);
    expect(context).toMatch(/secret/i);
    expect(context).toMatch(/--index|index body|artifact index/i);
  });

  it('documents path redaction and email snippet opt-in in README.md', () => {
    expect(docs.readme).toContain('--redact-paths');
    const context = contextsFor(docs.readme, ['--redact-paths'], 1000, 2600);
    expect(context).toMatch(/opt-in|off by default|default/i);
    expect(context).toMatch(/path|home|absolute/i);
    expect(context).toMatch(/secret|OCR|relative|URL/i);
    expect(context).toMatch(/email|snippet|--email-errors/i);
  });

  it('resolves B-068 with the change reference, default, evidence and limits in BACKLOG.md', () => {
    expect(docs.backlog).toContain('B-068');
    expect(docs.backlog).toContain('opt-in-path-redaction');
    const context = contextsFor(docs.backlog, ['B-068'], 600, 3500);
    expect(context).toMatch(/resolved/i);
    expect(context).toContain('opt-in-path-redaction');
    expect(context).toMatch(/default|raw|evidence/i);
    expect(context).toMatch(/limit|secret|OCR|relative|URL/i);
    expect(context).toMatch(/trigger|shared|untrusted|flag/i);
  });

  it('records the path-redaction entry under the Unreleased changelog', () => {
    const unreleasedStart = docs.changelog.indexOf('## [Unreleased]');
    const nextRelease = docs.changelog.indexOf('## [0.9.2]');
    expect(unreleasedStart).toBeGreaterThan(-1);
    expect(nextRelease).toBeGreaterThan(unreleasedStart);
    const unreleased = docs.changelog.slice(unreleasedStart, nextRelease);
    expect(unreleased).toContain('--redact-paths');
    expect(unreleased).toMatch(/redact/i);
    expect(unreleased).toMatch(/path/i);
    expect(unreleased).toMatch(/off by default|opt-in|default/i);
    expect(unreleased).toMatch(/B-068/);
  });

  it('documents stdout/stderr and error text redaction in PLAYWRIGHT-JSON.md', () => {
    expect(docs.playwright).toContain('--redact-paths');
    expect(docs.playwright).toContain('redactPaths');
    const context = contextsFor(
      docs.playwright,
      ['--redact-paths', 'redactPaths'],
      1200,
      3500,
    );
    expect(context).toMatch(/stdout|stderr/i);
    expect(context).toMatch(/error/i);
    expect(context).toMatch(/default|scrub/i);
    expect(context).toMatch(/opt-in|--redact-paths/i);
    expect(context).toMatch(/path/i);
  });

  it('documents the internal redaction seam in ARCHITECTURE.md', () => {
    expect(docs.architecture).toContain('--redact-paths');
    expect(docs.architecture).toContain('redactPaths');
    expect(docs.architecture).toMatch(/redact-text|redactTextPaths/);
    const context = contextsFor(
      docs.architecture,
      ['redactPaths', 'redactTextPaths', 'redact-text'],
      1200,
      4000,
    );
    expect(context).toMatch(/display-path|displayUri|display URI/i);
    expect(context).toMatch(/summary|model|email|CI/i);
    expect(context).toMatch(/presentation|leaf|seam/i);
    expect(context).toMatch(/default|raw|unchanged/i);
  });

  it('documents the flag and API option in AGENT-SNIPPET.md', () => {
    expect(docs.snippet).toContain('--redact-paths');
    expect(docs.snippet).toContain('redactPaths');
    const context = contextsFor(
      docs.snippet,
      ['--redact-paths', 'redactPaths'],
      1000,
      3000,
    );
    expect(context).toMatch(/off by default|default off|opt-in/i);
    expect(context).toMatch(/path|home|absolute/i);
    expect(context).toMatch(/secret|relative|URL|OCR/i);
    expect(context).not.toContain(
      'Machine outputs (JSON summary, manifest, CI text, email and index) are not redacted: producer text stays evidence',
    );
  });

  it('documents the option and limits in llms.txt', () => {
    expect(docs.llms).toContain('--redact-paths');
    expect(docs.llms).not.toContain('Messages are not redacted');
    const context = contextsFor(docs.llms, ['--redact-paths'], 800, 2200);
    expect(context).toMatch(/off by default|opt-in|default/i);
    expect(context).toMatch(/path|home|absolute/i);
    expect(context).toMatch(/secret|relative|URL|OCR/i);
    expect(context).toMatch(/0\.10 or newer/);
    expect(context).toContain('GET /api/users');
    expect(context).toContain('GET api');
    expect(context).toContain('/foo/i');
  });

  it('documents slash-led trade-offs and residual out-of-scope forms', () => {
    for (const [name, text] of Object.entries({
      security: docs.security,
      limitations: docs.limitations,
      agent: docs.agent,
      snippet: docs.snippet,
      llms: docs.llms,
      product: docs.product,
    })) {
      expect(text, name).toContain('GET /api/users');
      expect(text, name).toContain('GET api');
      expect(text, name).toContain('/foo/i');
      expect(text, name).toMatch(/space-continued/i);
    }
    for (const [name, text] of Object.entries({
      security: docs.security,
      limitations: docs.limitations,
    })) {
      expect(text, name).toMatch(/JSON-escaped UNC/i);
      expect(text, name).toMatch(/four-slash/i);
      expect(text, name).toMatch(
        /host-retention forms are shortened with the canonical host kept/i,
      );
      expect(text, name).toContain('//example.com/home/<user>/proj/file.js');
      expect(text, name).toContain('example.com/proj/file.js');
      expect(text, name).toMatch(
        /bare `\\+server\\+share` (?:becomes|->) `server\/share`/,
      );
      expect(text, name).toMatch(/attachment.*names?|fileName/i);
      expect(text, name).toMatch(/Playwright annotation/i);
    }
    expect(docs.readme).toContain('--redact-paths');
    expect(docs.readme).toContain('SECURITY.md');
    expect(docs.security).toMatch(
      /JSON-escaped UNC strings \(`\\+server\\+share/,
    );
    expect(docs.security).toMatch(
      /bare `\\+server\\+share` becomes `server\/share`/,
    );
    expect(docs.limitations).toMatch(
      /bare `\\+server\\+share` -> `server\/share`/,
    );
  });

  it('documents network URLs as unchanged and file URL paths in scope', () => {
    for (const [name, text] of Object.entries({
      security: docs.security,
      limitations: docs.limitations,
      agent: docs.agent,
      snippet: docs.snippet,
      playwright: docs.playwright,
      ci: docs.ci,
      email: docs.email,
      architecture: docs.architecture,
      product: docs.product,
      backlog: docs.backlog,
      changelog: docs.changelog,
      llms: docs.llms,
      design: docs.design,
    })) {
      expect(text, name).toMatch(/network[- ]URLs?/i);
      expect(text, name).toContain('`file:` URL paths are in scope');
      expect(text, name).not.toMatch(/URLs with a scheme stay unchanged/i);
    }
    expect(docs.readme).toMatch(/network[- ]URLs?/i);
    expect(docs.readme).toContain('SECURITY.md');
  });

  it('documents the sentinel when the display result is empty or unstable in core docs', () => {
    for (const [name, text] of Object.entries({
      security: docs.security,
      agent: docs.agent,
      limitations: docs.limitations,
    })) {
      expect(text, name).toMatch(
        /\[redacted-path\][^.]{0,140}(?:empty or unstable|empty or would match the rule again)/i,
      );
      expect(text, name).toContain('empty or unstable');
    }
    expect(docs.readme).toContain('--redact-paths');
    expect(docs.readme).toContain('SECURITY.md');
  });

  it('pins the run-hook scope and plain attachment wording in options docs', () => {
    expect(docs.agent).toContain(
      'producer failure/hook/run-hook/earlier-attempt/log/attachment text',
    );
    expect(docs.agent).toContain(
      'plain, log, HTML, JSON, uri-list and CSV attachment bodies',
    );
  });

  it('removes stale unredacted and annotation claims in docs', () => {
    expect(docs.playwright).not.toMatch(
      /redaction also applies to[^.]*annotation text/,
    );
    expect(docs.playwright).toMatch(
      /annotation and scenario descriptions remain raw/i,
    );
    expect(docs.agent).not.toContain(
      'the failure snippets are unredacted producer failure text too',
    );
    expect(docs.agent).not.toContain(
      'attachment or log bodies (never scrubbed)',
    );
    expect(docs.limitations).not.toContain(
      'opted-in `--email-errors` snippets and `--email-meta` metadata values may contain producer text with paths',
    );
    expect(docs.agent).not.toContain(
      'opted-in `--email-errors` snippets and `--email-meta` metadata values may contain producer text with paths',
    );
    expect(docs.playwright).not.toContain(
      'opted-in `--email-errors` snippets and `--email-meta` metadata values may contain producer text with paths',
    );
    expect(docs.agent).toContain('unredacted producer failure text by default');
    expect(docs.backlog).toContain(
      '`--email-errors` snippets are unredacted producer text by default',
    );
    expect(docs.snippet).toMatch(/0\.10 or newer/);
    expect(docs.snippet).toContain(
      'unredacted producer text by default, path-redacted',
    );
  });

  it('cleans the duplicated modifier clause in ARCHITECTURE.md and pins 0.10 notes', () => {
    expect(docs.architecture).toContain(
      'Both `--email-meta` and `--redact-paths` are modifiers',
    );
    expect(docs.architecture).not.toMatch(
      /stays schema-1 byte-identical \(the flag is not enumerated\)\.[\s\S]{0,500}stays schema-1 byte-identical \(the flag is not enumerated\)/,
    );
    expect(docs.snippet).toContain('new in 0.10.0');
    expect(docs.llms).toContain('--email-meta` is also 0.10 or newer');
  });
});
