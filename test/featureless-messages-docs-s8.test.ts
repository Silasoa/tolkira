import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function section(text: string, startMarker: string, endMarker: string): string {
  const start = text.indexOf(startMarker);
  if (start < 0) throw new Error(`Missing marker: ${startMarker}`);
  const end = text.indexOf(endMarker, start + startMarker.length);
  if (end < 0) throw new Error(`Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

const docs = {
  agent: readDoc('docs/AGENT-INTERFACE.md'),
  architecture: readDoc('docs/ARCHITECTURE.md'),
  ci: readDoc('docs/CI.md'),
  cucumber: readDoc('docs/CUCUMBER-COMPATIBILITY.md'),
  playwright: readDoc('docs/PLAYWRIGHT-JSON.md'),
  glossary: readDoc('GLOSSARY.md'),
  backlog: readDoc('docs/BACKLOG.md'),
  limitations: readDoc('docs/LIMITATIONS.md'),
  i18n: readDoc('docs/I18N.md'),
} as const;

const stalePhrases = [
  'field stays `""` for a featureless scenario',
  'raw pickle URI, then display URI',
  'raw source (URI, then display URI, then one stable fallback)',
  'appends after real features in first-appearance order',
  'Messages input without a Gherkin document still renders',
] as const;

describe('S8 featureless fallback documentation', () => {
  it('pins the AGENT-INTERFACE featureless contract, order, floor and migration', () => {
    const agent = normalized(docs.agent);
    expect(agent).not.toContain(
      '`feature` field stays `""` for a featureless scenario',
    );
    expect(agent).toContain('raw pickle URI, else one shared fallback key');
    expect(agent).not.toContain('then display URI, then one stable fallback');
    expect(agent).toContain(
      'appends after real features in model order and first-appearance order',
    );
    expect(agent).toContain('exception-first order');
    expect(agent).toContain('Tolkira 0.9.0');
    expect(agent).toContain('first feature document wins for a shared URI');
    expect(agent).toMatch(
      /old 0\.8 featureless baselines with `feature: ""`[^.]*re-baselining with 0\.9\.0/i,
    );
    expect(agent).toContain('no automatic migration');
    expect(agent).toContain('`scenarios[].name` stays the raw pickle name');
    expect(agent).toContain('localized `(unnamed)` fallback');
  });

  it('pins the ARCHITECTURE featureless helpers, floor and stated order', () => {
    const architecture = normalized(docs.architecture);
    expect(architecture).toContain('featurelessSource');
    expect(architecture).toContain('featureForPickle');
    expect(architecture).toContain('featureNameFor');
    expect(architecture).toContain('raw pickle URI or one shared fallback key');
    expect(architecture).toContain(
      'appended after real features in model order',
    );
    expect(architecture).toContain('exception-first order');
    expect(architecture).toContain('Tolkira 0.9.0 or newer');
    expect(architecture).toMatch(
      /old 0\.8 `feature: ""` baselines need re-baselining with 0\.9\.0/i,
    );
    expect(architecture).toContain('report.unnamedScenario');
    expect(architecture).toMatch(/localized `\(unnamed\)` fallback/);
  });

  it('pins the CI featureless fallback note', () => {
    const ci = normalized(docs.ci);
    expect(ci).toContain(
      'grouped by raw pickle URI or one shared fallback key',
    );
    expect(ci).toContain('Tolkira 0.9.0 or newer');
    expect(ci).toContain('annotations, Markdown and the summary agree');
    expect(ci).toContain('never carry an empty feature name');
    expect(ci).not.toContain('feature stays `""`');
  });

  it('pins the CUCUMBER-COMPATIBILITY section, official-formatter difference and dates', () => {
    expect(normalized(docs.cucumber.slice(0, 120))).toContain('2026-12-20.');
    expect(docs.cucumber).toContain('(last verified 2026-12-20)');
    const start = docs.cucumber.indexOf(
      '## Messages without a Gherkin document',
    );
    const outlines = docs.cucumber.indexOf('## Scenario outlines');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(outlines).toBeGreaterThan(start);
    const text = normalized(docs.cucumber.slice(start, outlines));
    expect(text).toContain('without a Gherkin feature document');
    expect(text).toContain('Tolkira 0.9.0 or newer');
    expect(text).toContain('raw pickle URI, else one shared fallback key');
    expect(text).toContain('`displayUri(uri)` or `Feature`');
    expect(text).toContain('model order');
    expect(text).toContain('HTML exception-first order');
    expect(text).toContain('counts.features');
    expect(text).toContain('scenarios[].feature');
    expect(text).toContain('accepted limit');
    expect(text).toContain('deliberate difference from the official formatter');
    expect(text).toContain('hides featureless streams');
    expect(text).toContain('No scenarios were executed.');
    expect(text).toMatch(
      /old 0\.8 baselines with `feature: ""`[^.]*re-baselining with 0\.9\.0/i,
    );
    expect(text).not.toContain('named by the display URI');
  });

  it('pins the PLAYWRIGHT-JSON featureless exclusion note', () => {
    const playwright = normalized(docs.playwright);
    expect(playwright).toContain(
      'Playwright always creates these real feature identities',
    );
    expect(playwright).toContain(
      'not affected by the featureless Messages synthetic-feature fallback (Tolkira 0.9.0 or newer)',
    );
  });

  it('pins the GLOSSARY synthetic feature entry and floor', () => {
    const entry = normalized(
      section(
        docs.glossary,
        '**Synthetic feature / featureless Messages**',
        '**Scenario outline**',
      ),
    );
    expect(entry).toContain('Tolkira 0.9.0 or newer');
    expect(entry).toContain('raw pickle URI or one shared fallback key');
    expect(entry).toContain('`displayUri(uri)` or `Feature`');
    expect(entry).toContain('model appends it after real features');
    expect(entry).toContain('exception-first order');
    expect(entry).toContain('counts.features');
    expect(entry).toContain('scenarios[].feature');
    expect(entry).toContain('accepted limit');
    expect(entry).toMatch(
      /old 0\.8 `feature: ""` baselines need re-baselining with 0\.9\.0/,
    );
    expect(entry).toMatch(/localized `\(unnamed\)` fallback/);
  });

  it('pins the BACKLOG B-069 resolution and the synthetic-name-cap decision', () => {
    const backlog = normalized(docs.backlog);
    expect(backlog).not.toContain('| B-069 |');
    const resolvedStart = backlog.indexOf(
      '**B-069 Featureless Messages grouping** — resolved on 2026-12-20',
    );
    expect(resolvedStart).toBeGreaterThanOrEqual(0);
    const resolvedEnd = backlog.indexOf('**B-078', resolvedStart);
    expect(resolvedEnd).toBeGreaterThan(resolvedStart);
    const resolved = backlog.slice(resolvedStart, resolvedEnd);
    expect(resolved).toContain('raw pickle URI, else one shared fallback key');
    expect(resolved).toContain('first feature document wins');
    expect(resolved).toContain('featureForPickle');
    expect(resolved).toContain('featureNameFor');
    expect(resolved).toContain('report.unnamedScenario');
    expect(resolved).toContain('accepted limit');
    expect(resolved).toContain('featureless-messages-docs-s8.test.ts');
    expect(resolved).toContain('8.1 ticked');
    expect(resolved).toContain('host rows 1–5');

    const decisionStart = backlog.indexOf(
      '**Featureless synthetic display name cap.**',
    );
    expect(decisionStart).toBeGreaterThanOrEqual(0);
    const decision = backlog.slice(decisionStart, decisionStart + 700);
    expect(decision).toContain('uncapped');
    expect(decision).toContain('2,000-character retention');
    expect(decision).toContain('100 MB input cap');
    expect(decision).toContain('S9');
    expect(decision).toContain('Trigger:');
  });

  it('pins the standalone LIMITATIONS featureless, migration, fallback and count row', () => {
    expect(normalized(docs.limitations.slice(0, 300))).toContain(
      'Last verified: **2026-12-20**',
    );
    const row = normalized(
      docs.limitations
        .split('\n')
        .find((line) => line.startsWith('| Featureless Messages |')) ?? '',
    );
    expect(row).toContain('Tolkira 0.9.0 or newer');
    expect(row).toContain('raw pickle URI, else one shared fallback key');
    expect(row).toContain('`displayUri(uri)` or `Feature`');
    expect(row).toContain('model order');
    expect(row).toContain('exception-first HTML order');
    expect(row).toContain('first document');
    expect(row).toContain('counts.features');
    expect(row).toContain('scenarios[].feature');
    expect(row).toContain('localized `(unnamed)`/`(unbenannt)` fallback');
    expect(row).toContain('summary keeps raw `name`');
    expect(row).toContain('accepted limit');
    expect(row).toContain('revisit only if users report ambiguity');
    expect(row).toContain('2,000-character retention');
    expect(row).toMatch(
      /old 0\.8 featureless baselines with `feature: ""` are a different identity/i,
    );
    expect(row).toContain('re-baselining with 0.9.0');
    expect(row).toContain('no automatic migration');
  });

  it('pins the I18N untranslated fallback notes', () => {
    const text = normalized(
      section(docs.i18n, '## What is not translated', '## Baseline labels'),
    );
    expect(text).toContain(
      'synthetic feature fallback `Feature` stays verbatim',
    );
    expect(text).toContain('summary `feature` field and baseline identity');
    expect(text).toContain('report.unnamedScenario');
    expect(text).toContain('`(unnamed)` / `(unbenannt)`');
    expect(text).toMatch(/JSON summary `name`[^.]*raw empty name/);
  });

  it('keeps stale featureless fallback and key-chain phrases out of every edited doc', () => {
    for (const [name, doc] of Object.entries(docs)) {
      const text = normalized(doc);
      for (const phrase of stalePhrases) {
        expect(text, `${name}: ${phrase}`).not.toContain(phrase);
      }
    }
  });
});
