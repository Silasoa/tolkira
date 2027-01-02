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
      contexts.push(text.slice(Math.max(0, index - before), index + after));
      from = index + token.length;
    }
  }
  return contexts.join('\n');
}

function sectionAfter(
  text: string,
  heading: string,
  nextHeading = '\n## ',
): string {
  const start = text.indexOf(heading);
  if (start < 0) throw new Error(`Missing ${heading}`);
  const rest = text.slice(start + heading.length);
  const end = rest.indexOf(nextHeading);
  return normalized(end < 0 ? rest : rest.slice(0, end));
}

function resolvedEntry(text: string, id: string): string {
  const resolvedStart = text.indexOf('## Resolved');
  if (resolvedStart < 0) return '';
  const start = text.indexOf(`**${id}`, resolvedStart);
  if (start < 0) return '';
  const rest = text.slice(start);
  const end = rest.indexOf('\n- **', 10);
  return normalized(end < 0 ? rest : rest.slice(0, end));
}

const FAILED_HEADING_WRAP =
  /(?:failed[- ](?:section|scenario|heading)[^.]{0,180}wrap|wrap[^.]{0,180}failed[- ](?:section|scenario|heading)|failed[- ]heading wrap|shared[^.]{0,80}(?:heading|failed[- ]section|failed[- ]scenario|h2)[^.]{0,80}wrap|h2\{overflow-wrap:anywhere\})/i;
const EVERY_EMAIL = /every email|all emails|every rendered email/i;
const WRAP_WHERE_RENDERED = /wrap[^.]{0,60}where rendered/i;
const STALE_ALL_PASSED_SCOPE =
  /all-passed[^.]{0,160}(?:without a failed section|carry the rule without)/i;
const ALL_PASSED_HEADING =
  /all-passed[^.]{0,120}(?:no-failure heading|heading)/i;
const EMPTY_RUN_NO_FAILED_HEADING =
  /only an empty run[^.]{0,120}has no failed-section heading/i;
const EMPTY_RUN_NO_H2 =
  /metadata-free empty run[^.]{0,120}no `<h2>`[^.]{0,80}carries the rule alone/i;
const METADATA_HEADING_SAME_RULE =
  /rendered non-empty metadata heading[^.]{0,80}same rule/i;
const STALE_EMPTY_RUN_NO_H2 =
  /only an empty run[^.]{0,80}(?:no `<h2>`|carries the rule alone|renders no h2)|empty run renders no h2/i;
const SHARED_RULE =
  /h2\{overflow-wrap:anywhere\}|shared[^.]{0,120}(?:base[^.]{0,40})?(?:style )?rule/i;
const RULE_27B = /27[\s-]*(?:UTF-8[\s-]*)?(?:B\b|bytes?)/i;
const OPTION_RELATIVE =
  /adds no bytes|(?:no|without) (?:additional|extra) bytes|unchanged[^.]{0,160}(?:relative to (?:the )?default email|(?:the )?(?:default|default[- ]email))/i;
const METADATA_IDENTITY =
  /(?:non-empty[- ]metadata|rendered[- ]metadata|metadata[- ]block)[^.]{0,220}(?:byte-identical|byte identity|identical|unchanged)|(?:byte-identical|byte identity|identical|unchanged)[^.]{0,220}(?:non-empty[- ]metadata|rendered[- ]metadata|metadata[- ]block)/i;
const STALE_DEFAULT_BYTES =
  /default 5 bytes stay unchanged|default bytes stay unchanged|with the flag off or no entries remaining the bytes stay unchanged|with default bytes unchanged|off\/empty bytes stay unchanged|default bytes unchanged|off with unchanged bytes|unchanged bytes when off or empty/i;

const raw = {
  email: readText('docs/EMAIL.md'),
  product: readText('docs/PRODUCT.md'),
  agent: readText('docs/AGENT-INTERFACE.md'),
  limitations: readText('docs/LIMITATIONS.md'),
  readme: readText('README.md'),
  snippet: readText('docs/AGENT-SNIPPET.md'),
  llms: readText('llms.txt'),
  docsReadme: readText('docs/README.md'),
  glossary: readText('GLOSSARY.md'),
  design: readText('DESIGN.md'),
  architecture: readText('docs/ARCHITECTURE.md'),
  compatibility: readText('docs/COMPATIBILITY.md'),
  security: readText('SECURITY.md'),
  i18n: readText('docs/I18N.md'),
  adr: readText('docs/adr/0007-optional-pdf-engine.md'),
  changelog: readText('docs/CHANGELOG.md'),
  backlog: readText('docs/BACKLOG.md'),
} as const;

const docs = Object.fromEntries(
  Object.entries(raw).map(([key, text]) => [key, normalized(text)]),
) as Record<keyof typeof raw, string>;

describe('email default wrap documentation', () => {
  it('resolves B-099 in BACKLOG and preserves archive links, released notes and landed siblings', () => {
    expect(
      raw.backlog.split('\n').find((line) => /^\|\s*B-099\s*\|/.test(line)),
      'B-099 open row',
    ).toBeUndefined();
    expect(docs.backlog).not.toMatch(
      /Next intentional default email byte change or email shell change/i,
    );

    const entry = resolvedEntry(raw.backlog, 'B-099');
    expect(entry, 'B-099 resolved entry').toContain('B-099');
    expect(entry, 'B-099 resolution').toMatch(/\bresolved\b/i);
    expect(entry, 'B-099 date').toMatch(/\b2027-\d{2}-\d{2}\b/);
    expect(entry, 'B-099 change name').toContain('email-default-wrap');
    expect(entry, 'B-099 evidence folder').toMatch(
      /openspec\/changes\/archive\/2027-01-02-email-default-wrap\//,
    );
    expect(entry, 'B-099 evidence link').toMatch(/\.md\b|evidence/i);
    expect(entry, 'B-099 wrap wording').toMatch(FAILED_HEADING_WRAP);

    expect(raw.backlog).toContain(
      '../openspec/changes/archive/2026-12-31-email-metadata/evidence.md',
    );
    expect(raw.backlog).toContain(
      '../openspec/changes/archive/2026-12-31-strip-ansi-cr-fast-path/gate-evidence.md',
    );

    const releasedStart = raw.changelog.indexOf('## [0.10.0]');
    expect(releasedStart).toBeGreaterThan(-1);
    const releasedEnd = raw.changelog.indexOf('\n## [', releasedStart + 1);
    const released = raw.changelog.slice(
      releasedStart,
      releasedEnd < 0 ? undefined : releasedEnd,
    );
    expect(released, 'released 0.10.0 note').toContain(
      'stays open under B-099.',
    );
    expect(released, 'released 0.10.0 section').not.toContain(
      'email-default-wrap',
    );

    const resolvedSection = raw.backlog.slice(
      raw.backlog.indexOf('## Resolved'),
    );
    for (const id of ['B-022', 'B-027', 'B-028', 'B-029', 'B-030']) {
      expect(resolvedSection, `resolved ${id}`).toMatch(
        new RegExp(`\\*\\*${id}\\b`),
      );
    }
    const b100Row = raw.backlog
      .split('\n')
      .find((line) => line.startsWith('| B-100 |'));
    expect(b100Row, 'B-100 trigger row').toBeDefined();
    expect(b100Row ?? '', 'B-100 trigger').toMatch(/trigger|revisit/i);
  });

  it('documents shared failed-heading wrap and the deliberate default-email byte delta in EMAIL.md and PRODUCT.md', () => {
    expect(docs.email).not.toMatch(/byte-identical to 0\.8\.0/i);
    const emailOptionsContext = contextsFor(
      docs.email,
      ['--email-limit', '--email-errors'],
      800,
      2200,
    );
    expect(emailOptionsContext).toMatch(OPTION_RELATIVE);
    expect(docs.email).toMatch(FAILED_HEADING_WRAP);
    expect(docs.email).toMatch(EVERY_EMAIL);
    expect(docs.email).toMatch(SHARED_RULE);
    expect(docs.email).toMatch(RULE_27B);
    expect(docs.email).toMatch(OPTION_RELATIVE);

    const product = sectionAfter(raw.product, '### Email summary', '\n### ');
    expect(product).toMatch(FAILED_HEADING_WRAP);
    expect(product).toMatch(EVERY_EMAIL);
    expect(product).toMatch(RULE_27B);
    expect(product).toMatch(OPTION_RELATIVE);
    expect(product).toMatch(METADATA_IDENTITY);
    expect(product).not.toMatch(STALE_DEFAULT_BYTES);
    expect(product).not.toMatch(/0\.8\.0/);
  });

  it('updates AGENT-INTERFACE, LIMITATIONS, DESIGN and ARCHITECTURE for shared wrap, byte wording and metadata identity', () => {
    const agent = sectionAfter(raw.agent, '## Email summary', '\n## ');
    expect(agent).toMatch(FAILED_HEADING_WRAP);
    expect(agent).toMatch(EVERY_EMAIL);
    expect(agent).toMatch(SHARED_RULE);
    expect(agent).toMatch(OPTION_RELATIVE);
    expect(agent).not.toMatch(/byte-identical to 0\.8\.0/i);
    expect(agent).not.toMatch(/no-option bytes unchanged(?! relative)/i);

    const limitationsRow = normalized(
      raw.limitations
        .split('\n')
        .find((line) => line.startsWith('| Email summary |')) ?? '',
    );
    expect(limitationsRow, 'LIMITATIONS Email summary row').toBeTruthy();
    expect(limitationsRow).toMatch(FAILED_HEADING_WRAP);
    expect(limitationsRow).toMatch(EVERY_EMAIL);
    expect(limitationsRow).toMatch(OPTION_RELATIVE);
    expect(limitationsRow).not.toMatch(/match 0\.8\.0/i);
    expect(limitationsRow).toMatch(/320\s*px/i);
    expect(limitationsRow).toMatch(/200\s*%|200\s*percent/i);
    expect(limitationsRow).toMatch(
      /wide[- ](?:metric|glyph)|DejaVu|monospace/i,
    );

    const design = sectionAfter(raw.design, '### Email summary', '\n## ');
    expect(design).toContain('h2{overflow-wrap:anywhere}');
    expect(design).toMatch(FAILED_HEADING_WRAP);
    expect(design).toMatch(RULE_27B);
    expect(design).toMatch(METADATA_IDENTITY);
    expect(design).not.toMatch(STALE_DEFAULT_BYTES);

    const architecture = sectionAfter(
      raw.architecture,
      '### `src/email`',
      '\n### ',
    );
    expect(architecture).toContain('h2{overflow-wrap:anywhere}');
    expect(architecture).toMatch(FAILED_HEADING_WRAP);
    expect(architecture).toMatch(RULE_27B);
    expect(architecture).toMatch(METADATA_IDENTITY);
    expect(architecture).not.toMatch(STALE_DEFAULT_BYTES);
  });

  it('adds a released 0.11.0 B-099 entry with shared wrap, metadata identity, links and no surface change', () => {
    const start = raw.changelog.indexOf('## [0.11.0]');
    expect(start).toBeGreaterThan(-1);
    const end = raw.changelog.indexOf('\n## [', start + 1);
    const unreleased = normalized(
      raw.changelog.slice(start, end < 0 ? undefined : end),
    );
    expect(unreleased).toContain('B-099');
    expect(unreleased).toMatch(FAILED_HEADING_WRAP);
    expect(unreleased).toMatch(WRAP_WHERE_RENDERED);
    expect(unreleased).toMatch(/narrow/i);
    expect(unreleased).not.toMatch(RULE_27B);
    expect(unreleased).not.toMatch(/<h2>|h2\s*\{/i);
    expect(unreleased).toContain('EMAIL.md');
    expect(unreleased).toContain('PDF.md');
    expect(unreleased).toMatch(/metadata[- ]block[^.]{0,80}unchanged/i);
    expect(unreleased).toMatch(
      /default[- ]emails?[^.]{0,120}shared wrap rule/i,
    );
    expect(unreleased).toMatch(
      /(?:no|not|without|unchanged)[^.]{0,240}(?:flag|catalog|API|schema)/i,
    );
    for (const token of ['flag', 'catalog', 'API', 'schema']) {
      expect(unreleased.toLowerCase(), token).toContain(token.toLowerCase());
    }
  });

  it('keeps option byte-token guards satisfied and removes stale byte claims across canonical docs', () => {
    const surfaces = [
      ['README.md', docs.readme],
      ['llms.txt', docs.llms],
      ['docs/README.md', docs.docsReadme],
      ['docs/AGENT-SNIPPET.md', docs.snippet],
      ['docs/EMAIL.md', docs.email],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/PRODUCT.md', docs.product],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['DESIGN.md', docs.design],
      ['docs/COMPATIBILITY.md', docs.compatibility],
      ['SECURITY.md', docs.security],
      ['docs/I18N.md', docs.i18n],
      ['docs/adr/0007-optional-pdf-engine.md', docs.adr],
      ['GLOSSARY.md', docs.glossary],
    ] as Array<[string, string]>;
    for (const [name, text] of surfaces) {
      expect(text, `${name}: stale 0.8.0 identity`).not.toMatch(
        /byte-identical to 0\.8\.0|match 0\.8\.0/i,
      );
    }

    for (const [name, text] of [
      ['docs/EMAIL.md', docs.email],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/PRODUCT.md', docs.product],
    ] as Array<[string, string]>) {
      const context = contextsFor(
        text,
        ['--email-limit', '--email-errors'],
        800,
        2200,
      );
      expect(context, `${name}: byte token`).toMatch(/byte|bytes/i);
      expect(context, `${name}: unchanged token`).toMatch(
        /unchanged|identical|same/i,
      );
    }

    for (const [name, text] of [
      ['docs/EMAIL.md', docs.email],
      ['docs/PRODUCT.md', docs.product],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['DESIGN.md', docs.design],
      ['docs/BACKLOG.md', docs.backlog],
      ['docs/CHANGELOG.md', docs.changelog],
      ['README.md', docs.readme],
      ['docs/AGENT-SNIPPET.md', docs.snippet],
      ['docs/COMPATIBILITY.md', docs.compatibility],
    ] as Array<[string, string]>) {
      expect(text, `${name}: wrap scope`).not.toMatch(
        /wraps? anywhere in every email/i,
      );
      expect(text, `${name}: rendered wrap wording`).toMatch(
        WRAP_WHERE_RENDERED,
      );
    }

    for (const [name, text] of [
      ['docs/EMAIL.md', docs.email],
      ['docs/PRODUCT.md', docs.product],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['DESIGN.md', docs.design],
      ['docs/BACKLOG.md', docs.backlog],
      ['docs/CHANGELOG.md', docs.changelog],
    ] as Array<[string, string]>) {
      expect(text, `${name}: all-passed heading scope`).not.toMatch(
        STALE_ALL_PASSED_SCOPE,
      );
      expect(text, `${name}: unqualified empty-run claim`).not.toMatch(
        STALE_EMPTY_RUN_NO_H2,
      );
    }

    for (const [name, text] of [
      ['docs/EMAIL.md', docs.email],
      ['docs/PRODUCT.md', docs.product],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['DESIGN.md', docs.design],
      ['docs/BACKLOG.md', docs.backlog],
    ] as Array<[string, string]>) {
      expect(text, `${name}: all-passed heading notice`).toMatch(
        ALL_PASSED_HEADING,
      );
      expect(text, `${name}: empty-run failed heading scope`).toMatch(
        EMPTY_RUN_NO_FAILED_HEADING,
      );
      expect(text, `${name}: empty-run rule alone`).toMatch(EMPTY_RUN_NO_H2);
      expect(text, `${name}: metadata heading rule`).toMatch(
        METADATA_HEADING_SAME_RULE,
      );
    }

    const agentEmailRow =
      raw.agent.split('\n').find((line) => /^\|\s*email\s*\|/.test(line)) ?? '';
    expect(agentEmailRow, 'AGENT-INTERFACE email table row').toBeTruthy();
    expect(agentEmailRow).not.toMatch(
      /no-option bytes unchanged(?! relative)/i,
    );
    expect(agentEmailRow).toMatch(
      /27[\s-]*(?:B\b|bytes?)|overflow-wrap:anywhere|wrap anywhere|shared[^.]{0,80}(?:heading )?rule|adds no bytes|(?:no|without) (?:additional|extra) bytes|unchanged relative to (?:the )?default email/i,
    );
  });
});
