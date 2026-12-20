import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

const agentInterface = readDoc('docs/AGENT-INTERFACE.md');
const limitations = readDoc('docs/LIMITATIONS.md');

describe('S8 featureless fallback documentation', () => {
  it('documents the synthetic feature fallback and removes the empty-feature contract', () => {
    const agent = normalized(agentInterface);

    expect(agent).not.toContain(
      '`feature` field stays `""` for a featureless scenario',
    );
    expect(agent).toMatch(
      /featureless[\s\S]{0,500}(?:displayUri|display URI)[\s\S]{0,500}`Feature`/i,
    );
    expect(agent).toMatch(
      /(?:synthetic feature|featureless)[\s\S]{0,500}counts\.features/i,
    );
  });

  it('documents that old feature: "" featureless baselines need re-baselining with 0.9.0', () => {
    const docs = normalized(`${agentInterface}\n${limitations}`);

    expect(docs).toMatch(
      /(?:old|0\.8)[\s\S]{0,500}baseline[\s\S]{0,300}feature[\s\S]{0,200}""[\s\S]{0,300}(?:re-?baselin|regenerat)[\s\S]{0,160}0\.9/i,
    );
    expect(normalized(limitations)).toMatch(/featureless/i);
  });
});
