import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capabilitiesJson } from '../src/capabilities.js';
import { version } from '../src/version.js';

const agentInterface = readFileSync(
  new URL('../docs/AGENT-INTERFACE.md', import.meta.url),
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
});
