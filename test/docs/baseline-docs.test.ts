import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

const docs = {
  ci: read('docs/CI.md'),
  agent: read('docs/AGENT-INTERFACE.md'),
  readme: read('README.md'),
  compatibility: read('docs/COMPATIBILITY.md'),
  llms: read('llms.txt'),
  snippet: read('docs/AGENT-SNIPPET.md'),
  i18n: read('docs/I18N.md'),
  product: read('docs/PRODUCT.md'),
  glossary: read('GLOSSARY.md'),
};

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function jsonExampleAfter(marker: string): string {
  const start = docs.agent.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${marker} in AGENT-INTERFACE.md`);
  const block = /```json\n([\s\S]*?)```/.exec(docs.agent.slice(start));
  if (block === null) {
    throw new Error(`Missing JSON block after ${marker}`);
  }
  return block[1] ?? '';
}

describe('S4 baseline documentation pins', () => {
  it('pins the baseline JSON example block and entry key order and shape', () => {
    const example = JSON.parse(
      jsonExampleAfter('With `--baseline`, the summary adds'),
    ) as {
      schemaVersion: number;
      baseline: {
        status: string;
        counts: Record<string, number>;
        newFailures: Array<Record<string, unknown>>;
        fixed: Array<Record<string, unknown>>;
        notInThisRun: Array<Record<string, unknown>>;
      };
      scenarios: Array<Record<string, unknown>>;
    };

    expect(example.schemaVersion).toBe(2);
    expect(Object.keys(example)).toEqual([
      'schemaVersion',
      'baseline',
      'scenarios',
    ]);
    expect(Object.keys(example.baseline)).toEqual([
      'status',
      'counts',
      'newFailures',
      'fixed',
      'notInThisRun',
    ]);
    expect(Object.keys(example.baseline.counts)).toEqual([
      'newFailures',
      'fixed',
      'stillFailing',
      'other',
      'notInThisRun',
      'added',
      'ambiguous',
    ]);
    expect(example.baseline.newFailures.map((row) => Object.keys(row))).toEqual(
      [
        ['feature', 'name', 'uri', 'status', 'executed', 'example'],
        ['feature', 'name', 'uri', 'status', 'executed'],
      ],
    );
    for (const row of [
      example.baseline.fixed[0] ?? {},
      example.baseline.notInThisRun[0] ?? {},
    ]) {
      expect(Object.keys(row)).toEqual([
        'feature',
        'name',
        'uri',
        'status',
        'executed',
      ]);
    }
    expect(example.baseline.newFailures[0]?.status).toBe('failed');
    expect(example.baseline.fixed[0]?.status).toBe('passed');
    expect(example.baseline.newFailures[0]?.executed).toBe(true);
    const scenarioKeys = Object.keys(example.scenarios[0] ?? {});
    expect(scenarioKeys).toContain('change');
    expect(scenarioKeys.indexOf('change')).toBe(
      scenarioKeys.indexOf('executed') + 1,
    );
  });

  it('states the 0.9 floor for HTML/JSON/Markdown baseline lists and the change filter in every user-facing surface', () => {
    for (const [name, source] of [
      ['CI.md', docs.ci],
      ['AGENT-INTERFACE.md', docs.agent],
      ['README.md', docs.readme],
      ['COMPATIBILITY.md', docs.compatibility],
      ['llms.txt', docs.llms],
      ['AGENT-SNIPPET.md', docs.snippet],
    ] as const) {
      const text = normalized(source);
      const start = text.toLowerCase().indexOf('baseline named lists');
      expect(start, `${name}: floor subject`).toBeGreaterThanOrEqual(0);
      const around = text.slice(Math.max(0, start - 260), start + 260);
      expect(around, `${name}: 0.9 floor`).toMatch(/(?:0\.9 or newer|0\.9\.0)/);
      expect(around, `${name}: HTML lists`).toMatch(/HTML panel/);
      expect(around, `${name}: Markdown sections`).toContain(
        'Markdown sections',
      );
      expect(around, `${name}: change filter`).toContain('change filter');
    }
  });

  it('pins honest 50-entry capped wording and the literal [truncated] marker', () => {
    const ciBaseline = normalized(
      docs.ci.slice(
        docs.ci.indexOf('## Baseline comparison'),
        docs.ci.indexOf('A baseline needs a surface'),
      ),
    );
    expect(ciBaseline).toContain('50-entry JSON summary cap');
    expect(ciBaseline).toMatch(/those only counted/);
    expect(ciBaseline).toContain('literal `[truncated]` marker');

    const agentLists = normalized(
      docs.agent.slice(
        docs.agent.indexOf('Markdown CI appends'),
        docs.agent.indexOf('The HTML panel renders'),
      ),
    );
    expect(agentLists).toContain('50-entry JSON summary cap');
    expect(agentLists).toContain('rows only counted');
    expect(agentLists).toContain('literal `[truncated]` marker');

    const readmeBaseline = normalized(
      docs.readme.slice(
        docs.readme.indexOf('**Baseline comparison.**'),
        docs.readme.indexOf('**A stable summary for agents.**'),
      ),
    );
    expect(readmeBaseline).toContain('50-entry `--json` cap');
    expect(readmeBaseline).toContain('how many rows are only counted');
  });

  it('names client.emptyPreset for baseline empty-state client copy', () => {
    expect(docs.i18n).toContain('`client.emptyPreset`');
  });

  it('documents the baseline-only ?change URL state and static omission', () => {
    const agentStatic = normalized(
      docs.agent.slice(
        docs.agent.indexOf('## Static report'),
        docs.agent.indexOf('## Summary schema, version 2'),
      ),
    );
    expect(agentStatic).toContain('baseline-only `?change=` URL');
    expect(agentStatic).toContain('omits the baseline change filter');

    const agentLimits = normalized(
      docs.agent.slice(docs.agent.indexOf('## Current limits')),
    );
    expect(agentLimits).toContain('`?change=new-failure`');
    expect(agentLimits).toContain('`?change=changed`');
    expect(agentLimits).toContain('baseline change filter controls');
    expect(agentLimits).toContain('`?change=` URL still shows the full report');

    const readmeUrl = normalized(
      docs.readme.slice(
        docs.readme.indexOf('**Shareable filtered views.**'),
        docs.readme.indexOf('**Parameter highlighting.**'),
      ),
    );
    expect(readmeUrl).toContain('?change=new-failure|fixed|changed');
    expect(readmeUrl).toContain('omitted in `--static`');
  });

  it('keeps stale pre-S4 baseline phrases out of the docs', () => {
    expect(docs.readme).not.toContain('CLI bundle');
    expect(docs.readme).not.toMatch(
      /(?:10 shown|10 entries each),? more in `--json`/,
    );
    expect(docs.ci).not.toContain('Markdown gets one deterministic line');
    for (const source of [docs.ci, docs.agent, docs.readme, docs.glossary]) {
      expect(source).not.toContain('do not take a baseline in 0.6.0');
    }
    expect(docs.agent).not.toContain('0.6.0 default report');
    expect(normalized(docs.product)).not.toContain('and one Markdown CI line.');
    expect(normalized(docs.product)).toContain(
      'shared default client bundle are unchanged',
    );
  });
});
