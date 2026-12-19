import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';

const ciDocs = readFileSync(new URL('../docs/CI.md', import.meta.url), 'utf8');
const agentInterface = readFileSync(
  new URL('../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);
const agentSnippet = readFileSync(
  new URL('../docs/AGENT-SNIPPET.md', import.meta.url),
  'utf8',
);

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

function capabilitiesExample(): Record<string, unknown> {
  const heading = '## Capabilities';
  const start = agentInterface.indexOf(heading);
  if (start < 0)
    throw new Error('Missing ## Capabilities in AGENT-INTERFACE.md');
  const block = /```json\n([\s\S]*?)```/.exec(agentInterface.slice(start));
  if (block === null) {
    throw new Error('Missing capabilities JSON example in AGENT-INTERFACE.md');
  }
  return JSON.parse(block[1] ?? '') as Record<string, unknown>;
}

describe('S2 gate documentation and machine surfaces', () => {
  it('lists --fail-on with exit 3 in --help', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--fail-on');
    const line =
      help.stdout
        .split('\n')
        .find((candidate) => candidate.includes('--fail-on')) ?? '';
    expect(line).toMatch(/\b3\b|exit/i);
  });

  it('adds exitCodes.gate 3 to --capabilities and its documented example', async () => {
    const run = await cli(['--capabilities']);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const document = JSON.parse(run.stdout) as {
      exitCodes: Record<string, number>;
    };
    expect(document.exitCodes).toEqual({
      generated: 0,
      inputOrWriteFailure: 1,
      usage: 2,
      gate: 3,
    });
    expect(Object.keys(document.exitCodes)).toEqual([
      'generated',
      'inputOrWriteFailure',
      'usage',
      'gate',
    ]);

    const example = capabilitiesExample() as {
      exitCodes: Record<string, number>;
    };
    expect(example.exitCodes.gate).toBe(3);
    expect(agentInterface).toContain('"gate": 3');
  });

  it('documents --fail-on, exit code 3 and the manifest gate in AGENT-INTERFACE.md', () => {
    expect(agentInterface).toContain('--fail-on');
    expect(agentInterface).toMatch(/^\|\s*3\s*\|/m);
    expect(agentInterface).toMatch(/\bgate\b/);
    expect(agentInterface).toContain('failOn');
    expect(agentInterface).toContain('triggered');
  });

  it('pins the --fail-on example and exit 3 in docs/CI.md', () => {
    expect(ciDocs).toContain('--fail-on failed,undefined,ambiguous');
    expect(ciDocs).toMatch(/^\|\s*3\s*\|/m);
    expect(ciDocs).toMatch(
      /fail(?:ed|ing) tests?[^.]{0,160}exit(?:s| code)?\s+0/i,
    );
  });

  it('keeps the agent snippet exit-code list complete with gate exit 3', () => {
    expect(agentSnippet).toContain('--fail-on');
    expect(agentSnippet).toMatch(/\b3\b/);
    expect(agentSnippet).toMatch(
      /(?:\b3\b[^.]{0,240}(?:gate|--fail-on)|(?:gate|--fail-on)[^.]{0,240}\b3\b)/i,
    );
  });
});
