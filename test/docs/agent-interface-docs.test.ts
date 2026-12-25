import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capabilitiesJson } from '../../src/cli/capabilities.js';
import { version } from '../../src/version.js';

const agentInterface = readFileSync(
  new URL('../../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);

function jsonExampleAfter(heading: string): string {
  const section = agentInterface.indexOf(heading);
  if (section < 0) throw new Error(`Missing ${heading} in AGENT-INTERFACE.md`);
  const block = /```json\n([\s\S]*?)```/.exec(agentInterface.slice(section));
  if (block === null) {
    throw new Error(
      `Missing JSON block after ${heading} in AGENT-INTERFACE.md`,
    );
  }
  return block[1] ?? '';
}

describe('documented agent interface', () => {
  it('keeps the capabilities example byte-identical to the live document', () => {
    expect(jsonExampleAfter('## Capabilities')).toBe(capabilitiesJson());
  });

  it('keeps the manifest example on the running tool version', () => {
    const manifest = JSON.parse(jsonExampleAfter('## Run manifest')) as {
      tool: { name: string; version: string };
    };

    expect(manifest.tool).toEqual({ name: 'tolkira', version });
  });

  it('documents the extended details key order', () => {
    const details = JSON.parse(jsonExampleAfter('## Extended details')) as {
      environment?: Record<string, unknown>;
      scenarios: Array<Record<string, unknown>>;
    } & Record<string, unknown>;

    expect(Object.keys(details)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'warnings',
      'environment',
      'startedAt',
      'finishedAt',
      'flaky',
      'scenarios',
    ]);
    expect(Object.keys(details.environment ?? {})).toEqual([
      'producer',
      'runtime',
      'os',
      'cpu',
      'protocol',
      'ci',
    ]);
    expect(Object.keys(details.environment?.ci ?? {})).toEqual([
      'name',
      'url',
      'revision',
      'branch',
      'tag',
    ]);
    expect(Object.keys(details.scenarios[0] ?? {})).toEqual([
      'name',
      'uri',
      'feature',
      'status',
      'executed',
      'durationMs',
      'attempt',
      'line',
      'column',
      'rule',
      'backgrounds',
      'retries',
      'flaky',
      'tags',
      'attachments',
      'steps',
    ]);
    const example = details.scenarios[0] ?? {};
    if (example.flaky === true) {
      const tags = example.tags as string[];
      const status = example.status as string;
      const attempt = example.attempt as number;
      expect(example.executed).toBe(true);
      expect(status).not.toBe('skipped');
      expect(
        tags.includes('@flaky') || (attempt > 0 && status === 'passed'),
      ).toBe(true);
    }
  });
});
