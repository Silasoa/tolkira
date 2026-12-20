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
  dropIn: readDoc('docs/DROP-IN-VALIDATION.md'),
  tasks: readDoc('openspec/changes/ci-gate-agent-model/tasks.md'),
  design: readDoc('openspec/changes/ci-gate-agent-model/design.md'),
  proposal: readDoc('openspec/changes/ci-gate-agent-model/proposal.md'),
  reportSpec: readDoc(
    'openspec/changes/ci-gate-agent-model/specs/report-rendering/spec.md',
  ),
  inputSpec: readDoc(
    'openspec/changes/ci-gate-agent-model/specs/input-formats/spec.md',
  ),
} as const;

const stalePhrases = [
  'field stays `""` for a featureless scenario',
  'raw pickle URI, then display URI',
  'raw source (URI, then display URI, then one stable fallback)',
  'appends after real features in first-appearance order',
  'Messages input without a Gherkin document still renders',
  'Non-featureless inputs keep existing feature names',
  'feature names and bytes are unchanged from 0.8.0',
  'named by `displayUri(uri)` or `Feature` when empty',
  'a named real feature keeps its name and bytes equal to 0.8.0',
  'its feature name and report bytes equal to 0.8.0',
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
    expect(agent).toContain('first feature document wins for a duplicate URI');
    expect(agent).toContain(
      'Old 0.8 baselines with `feature: ""` for featureless rows',
    );
    expect(agent).toContain(
      'or whitespace for a real feature whose name was missing, empty or whitespace-only',
    );
    expect(agent).toContain(
      'need re-baselining with 0.9.0 (no automatic migration)',
    );
    expect(agent).toContain(
      'resolves its fallback URI from that feature document',
    );
    expect(agent).toContain('no automatic migration');
    expect(agent).toContain('`scenarios[].name` stays the raw pickle name');
    expect(agent).toContain('localized `(unnamed)` fallback');
    expect(agent).toContain('when the display URI is empty');
    expect(agent).toContain('missing, empty or whitespace-only name');
    expect(agent).toContain('last definition');
  });

  it('pins the ARCHITECTURE featureless helpers, floor and stated order', () => {
    const architecture = normalized(docs.architecture);
    expect(architecture).toContain('featurelessSource');
    expect(architecture).toContain('featureForPickle');
    expect(architecture).toContain('featureDocumentUris');
    expect(architecture).toContain('featureNameForPickle');
    expect(architecture).not.toMatch(/featureNameFor(?!Pickle)/);
    expect(architecture).toContain(
      'maps each real feature to its first feature-document URI',
    );
    expect(architecture).toContain('raw pickle URI or one shared fallback key');
    expect(architecture).toContain(
      'appended after real features in model order',
    );
    expect(architecture).toContain('exception-first order');
    expect(architecture).toContain('Tolkira 0.9.0 or newer');
    expect(architecture).toContain(
      'old 0.8 `feature: ""` featureless or blank-named real-feature baselines need re-baselining with 0.9.0',
    );
    expect(architecture).toContain(
      'uses the feature document URI once for every row of a real feature',
    );
    expect(architecture).toContain('report.unnamedScenario');
    expect(architecture).toMatch(/localized `\(unnamed\)` fallback/);
    expect(architecture).toContain('when the display URI is empty');
    expect(architecture).toContain('missing, empty or whitespace-only');
    expect(architecture).toContain('last definition');
  });

  it('pins the CI featureless fallback note', () => {
    const ci = normalized(docs.ci);
    expect(ci).toContain(
      'grouped by raw pickle URI or one shared fallback key',
    );
    expect(ci).toContain('Tolkira 0.9.0 or newer');
    expect(ci).toContain('annotations, Markdown and the summary agree');
    expect(ci).toContain('never carry an empty feature name');
    expect(ci).toContain('when the display URI is empty');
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
    expect(text).toContain('when the display URI is empty');
    expect(text).toContain('missing, empty or whitespace-only name');
    expect(text).toContain('last definition');
    expect(text).toContain('model order');
    expect(text).toContain('HTML exception-first order');
    expect(text).toContain('counts.features');
    expect(text).toContain('scenarios[].feature');
    expect(text).toContain('accepted limit');
    expect(text).toContain('deliberate difference from the official formatter');
    expect(text).toContain('hides featureless streams');
    expect(text).toContain('No scenarios were executed.');
    expect(text).toContain(
      'display-URI/`Feature` fallback resolved from its feature document',
    );
    expect(text).toContain(
      'Old 0.8 baselines with `feature: ""` for featureless rows or with `feature: ""` or whitespace for a blank-named real feature need re-baselining with 0.9.0',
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
    expect(entry).toContain('when the display URI is empty');
    expect(entry).toContain('model appends it after real features');
    expect(entry).toContain('exception-first order');
    expect(entry).toContain('counts.features');
    expect(entry).toContain('scenarios[].feature');
    expect(entry).toContain('accepted limit');
    expect(entry).toContain('last definition');
    expect(entry).toContain('triage tooltip');
    expect(entry).toContain(
      'missing, empty or whitespace-only name uses that feature document',
    );
    expect(entry).toContain(
      'Old 0.8 baselines with `feature: ""` for featureless rows',
    );
    expect(entry).toContain(
      'whitespace for a missing, empty or whitespace-only real-feature name, need re-baselining with 0.9.0',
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
    expect(resolved).toContain('featureDocumentUris');
    expect(resolved).toContain('featureNameForPickle');
    expect(resolved).not.toMatch(/featureNameFor(?!Pickle)/);
    expect(resolved).toContain('report.unnamedScenario');
    expect(resolved).toContain('accepted limit');
    expect(resolved).toContain('featureless-messages-docs-s8.test.ts');
    expect(resolved).toContain('Tasks 8.1 and 8.2 ticked');
    expect(resolved).toContain('host rows 1–5');
    expect(resolved).toContain('when the display URI is empty');
    expect(resolved).toContain('missing, empty or whitespace-only name');
    expect(resolved).toContain('last definition');
    expect(resolved).toContain('triage tooltip');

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
    expect(row).toContain('when the display URI is empty');
    expect(row).toContain('model order');
    expect(row).toContain('exception-first HTML order');
    expect(row).toContain('first document');
    expect(row).toContain('last definition');
    expect(row).toContain('missing, empty or whitespace-only name');
    expect(row).toContain('triage URI label or tooltip');
    expect(row).toContain('counts.features');
    expect(row).toContain('scenarios[].feature');
    expect(row).toContain('localized `(unnamed)`/`(unbenannt)` fallback');
    expect(row).toContain('summary keeps raw `name`');
    expect(row).toContain('accepted limit');
    expect(row).toContain('revisit only if users report ambiguity');
    expect(row).toContain('2,000-character retention');
    expect(row).toContain('Old 0.8 featureless baselines with `feature: ""`');
    expect(row).toContain(
      'old baselines with a missing, empty or whitespace-only real-feature name',
    );
    expect(row).toContain(
      'are different identities and need re-baselining with 0.9.0',
    );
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
    expect(text).toMatch(
      /JSON summary `name`[^.]*raw empty or whitespace-only name/,
    );
  });

  it('pins the S8 DROP-IN host block, residual and task/B-069 closure consistency', () => {
    const dropIn = normalized(docs.dropIn);
    const start = dropIn.indexOf(
      '**`S8` (B-069 featureless Messages) host-row check',
    );
    const end = dropIn.indexOf(
      '**`S4` (0.9.0 pre-release) host-row check',
      start + 1,
    );
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const s8 = dropIn.slice(start, end);
    expect(s8).toContain('All five required rows');
    for (const row of [
      '| 1 — Seed-Test',
      '| 2 — Cucumber legacy JSON and Messages',
      '| 3 — Playwright movies-app',
      '| 4 — JUnit XML',
      '| 5 — Cucumber JSON from Cucumber-JVM',
    ]) {
      expect(s8).toContain(row);
    }
    expect(s8).toContain('62 are byte-identical');
    expect(s8).toContain('7 baseline Markdown CI bodies');
    expect(s8).toContain('Not re-run for this check');
    expect(s8).toContain('host suites');
    expect(s8).toContain('Old featureless baselines with `feature: ""`');
    expect(s8).toContain('missing, empty or whitespace-only real-feature name');

    expect(normalized(docs.tasks)).toContain('[x] 8.1 TDD-Red');
    expect(normalized(docs.tasks)).toContain(
      '[x] 8.2 Implement shared featureless',
    );
    expect(normalized(docs.tasks)).toContain(
      'HTML feature/matrix source-label and triage tooltip dedupe',
    );
    expect(normalized(docs.tasks)).not.toContain('HTML/MD source-label');
    expect(normalized(docs.backlog)).toContain('Tasks 8.1 and 8.2 ticked');
    expect(normalized(docs.backlog)).toContain('Final host rows 1–5 closed');
    expect(normalized(docs.backlog)).toContain('Third-round fixer `7f65b6b`');
    expect(normalized(docs.backlog)).toContain('Fourth-round fixer `560db59`');
    expect(normalized(docs.backlog)).toContain(
      'host bytes/tarball evidence from `7f65b6b` remain valid',
    );
    expect(normalized(docs.backlog)).toContain('Fifth-round fixer `6516e03`');
    expect(normalized(docs.backlog)).toContain(
      'production code unchanged since `7f65b6b`',
    );
    expect(normalized(docs.tasks)).toContain('Final gate on `7f65b6b`');
    expect(normalized(docs.tasks)).toContain(
      'Fourth-round fixer `560db59` resolved the remaining Low CMP/DAR/STR/UXR findings',
    );
    expect(normalized(docs.tasks)).toContain(
      'no `src/` change, no host re-run',
    );
    expect(normalized(docs.tasks)).toContain(
      'Fourth-round fixer `560db59` was docs/specs/tests-only',
    );
    expect(normalized(docs.tasks)).toContain(
      'Fifth-round fixer `6516e03` resolved the remaining Low CMP/DAR wording findings',
    );
    expect(normalized(docs.tasks)).toContain(
      'Fifth-round fixer `6516e03` was docs/spec/test-only',
    );
    expect(normalized(docs.tasks)).toContain(
      'production code unchanged since `7f65b6b`',
    );
    expect(normalized(docs.dropIn)).toContain('third-round fixer addendum');
    expect(normalized(docs.dropIn)).toContain('fourth-round fixer note');
    expect(normalized(docs.dropIn)).toContain('fifth-round fixer note');
    expect(normalized(docs.dropIn)).toContain('`560db59`');
    expect(normalized(docs.dropIn)).toContain('`6516e03`');
    expect(normalized(docs.dropIn)).toContain('`0f8f040`');
    expect(normalized(docs.dropIn)).toContain('docs-guard test');
    expect(normalized(docs.dropIn)).toContain(
      'the docs test was re-run afterward',
    );
    expect(normalized(docs.dropIn)).toContain('all 69');
    expect(normalized(docs.design)).toContain(
      'first feature document wins for a duplicate URI',
    );
    expect(normalized(docs.design)).toContain('featureDocumentUris');
    expect(normalized(docs.design)).toContain('featureNameForPickle');
    expect(normalized(docs.design)).not.toMatch(/featureNameFor(?!Pickle)/);
    expect(normalized(docs.proposal)).toContain(
      'including nameless real features',
    );
    expect(normalized(docs.proposal)).toContain('last definition');
    expect(normalized(docs.proposal)).toContain('triage tooltip');
  });

  it('pins the S8 delta specs for document fallback, precedence and migration', () => {
    const report = normalized(docs.reportSpec);
    expect(report).toContain('a named real feature keeps its name');
    expect(report).toContain(
      'ordinary named real-feature inputs stay byte-identical to 0.8.0',
    );
    expect(report).toContain('an ordinary named real Gherkin feature document');
    expect(report).toContain('its feature name is unchanged from 0.8.0');
    expect(report).toContain('its report bytes are equal to 0.8.0');
    expect(report).toContain(
      '#### Scenario: Named real feature byte exceptions',
    );
    expect(report).toContain(
      'a named real feature contains an empty or whitespace-only scenario name',
    );
    expect(report).toContain(
      'report bytes may differ from 0.8.0 only by the documented localized fallback for empty or whitespace-only scenario names (scenario row, incident panel, triage links, search and inline copy metadata)',
    );
    expect(report).toContain(
      'changed edge display URIs may change report bytes',
    );
    expect(report).toContain(
      '### Requirement: Localize empty scenario names in the HTML report',
    );
    expect(report).toContain(
      '#### Scenario: Empty or whitespace-only scenario name',
    );
    expect(report).toContain(
      'localized `report.unnamedScenario` label (`(unnamed)` in English, `(unbenannt)` in German)',
    );
    expect(report).toContain(
      'scenario row, incident panel, triage links, inline failure copy and search',
    );
    expect(report).toContain(
      'inline failure copy copies the localized fallback',
    );
    expect(report).toContain(
      'whitespace-only names also carry it in inline copy metadata',
    );
    expect(report).toContain('JSON summary and CLI `name`');
    expect(report).toContain(
      'raw empty or whitespace-only scenario name unchanged',
    );
    expect(report).toContain('missing, empty or whitespace-only name');
    expect(report).toContain("feature document's display URI");
    expect(report).toContain('first feature document wins for a duplicate URI');
    expect(report).toContain(
      'last definition wins for a duplicate scenario AST id',
    );
    expect(report).toContain(
      'whitespace for a real feature whose name was missing, empty or whitespace-only',
    );
    expect(report).toContain('regenerating the baseline with 0.9.0');
    expect(report).toContain('no automatic baseline migration');
    expect(report).toContain('feature: ""` for a featureless');

    const input = normalized(docs.inputSpec);
    expect(input).toContain(
      'named by `displayUri(uri)` or `Feature` when the display URI is empty',
    );
    expect(input).toContain(
      'a real feature has a missing, empty or whitespace-only name',
    );
    expect(input).toContain("uses the feature document's display URI");
    expect(input).toContain('first feature document wins for a duplicate URI');
    expect(input).toContain(
      'last definition wins for a duplicate scenario AST id',
    );
    expect(input).toContain(
      '`feature: ""` for a featureless row or `feature: ""` or whitespace for a blank-named real feature',
    );
    expect(input).toContain('re-baselining with 0.9.0');
    expect(input).not.toContain('when empty');
  });

  it('keeps stale featureless fallback and key-chain phrases out of every edited product and OpenSpec contract doc', () => {
    for (const [name, doc] of Object.entries(docs)) {
      const text = normalized(doc);
      for (const phrase of stalePhrases) {
        expect(text, `${name}: ${phrase}`).not.toContain(phrase);
      }
    }
    const redRun = normalized(
      readDoc('openspec/changes/ci-gate-agent-model/red-run-s8.md'),
    );
    expect(redRun).toContain('superseded by the fixer addendum');
    expect(redRun).toContain('Third fixer addendum');
    expect(redRun).toContain('`7f65b6b`');
    expect(redRun).toContain('Fourth fixer addendum');
    expect(redRun).toContain('`560db59`');
    expect(redRun).toContain(
      'no `src/` change, no weakened Red test and no ordinary-input byte change',
    );
    expect(redRun).toContain(
      'round 4 changed no production code, so the packed `tolkira-0.8.0.tgz` and all five host-row results from `7f65b6b` remain valid',
    );
    expect(redRun).toContain('Fifth fixer addendum');
    expect(redRun).toContain('`6516e03`');
    expect(redRun).toContain('production code is unchanged since `7f65b6b`');
    expect(redRun).toContain(
      'round 5 changed no production code (unchanged since `7f65b6b`)',
    );
  });
});
