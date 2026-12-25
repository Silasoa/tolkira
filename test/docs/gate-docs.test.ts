import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

const ciDocs = readFileSync(
  new URL('../../docs/CI.md', import.meta.url),
  'utf8',
);
const agentInterface = readFileSync(
  new URL('../../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);
const agentSnippet = readFileSync(
  new URL('../../docs/AGENT-SNIPPET.md', import.meta.url),
  'utf8',
);
const readme = readFileSync(
  new URL('../../README.md', import.meta.url),
  'utf8',
);
const llms = readFileSync(new URL('../../llms.txt', import.meta.url), 'utf8');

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

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

describe('S2 gate documentation and machine surfaces', () => {
  it('lists --fail-on with exit 3 in --help', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const line =
      help.stdout
        .split('\n')
        .find((candidate) => candidate.includes('--fail-on')) ?? '';
    expect(line).toContain('--fail-on');
    expect(line).toMatch(/\b3\b/);
  });

  it('adds exitCodes.gate 3 to --capabilities and documents it in AGENT-INTERFACE.md', async () => {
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
    expect(agentInterface).toContain('"gate": 3');
  });

  it('documents --fail-on, exit code 3 and the manifest gate in AGENT-INTERFACE.md', () => {
    expect(agentInterface).toContain('--fail-on');
    expect(agentInterface).toMatch(/^\|\s*3\s*\|/m);
    expect(agentInterface).toMatch(/\bgate\b/);
    expect(agentInterface).toContain('failOn');
    expect(agentInterface).toContain('triggered');
    expect(agentInterface).toContain('Without `--fail-on`');
    expect(agentInterface).toMatch(
      /non-manifest outputs?[^.]{0,200}byte-identically/i,
    );
    expect(agentInterface).toMatch(
      /manifest alone adds the optional `gate` object/,
    );
  });

  it('pins the --fail-on example, exit 3 and default exit-0 caveat in docs/CI.md', () => {
    expect(ciDocs).toContain('--fail-on failed,undefined,ambiguous');
    expect(ciDocs).toMatch(/^\|\s*3\s*\|/m);
    const text = normalized(ciDocs);
    expect(text).toMatch(/Without `--fail-on`, failing tests still exit 0/i);
    expect(text).not.toMatch(
      /(?<!Without `--fail-on`, )failing tests still exit 0/i,
    );
    expect(text).toMatch(/manifest alone adds the optional `gate` block/i);
    expect(text).toContain('non-manifest output');
  });

  it('keeps the agent snippet at the 0.9 floor with a complete exit-code list and gate notes', () => {
    expect(agentSnippet.match(/0\.9 or newer/g)).toHaveLength(2);
    expect(agentSnippet).not.toContain('0.7 or newer');
    expect(agentSnippet).toContain('--fail-on');
    const text = normalized(agentSnippet);
    expect(text).toMatch(/\bExit code 0 means\b/);
    expect(text).toMatch(/\b1 means\b/);
    expect(text).toMatch(/\b2 means\b/);
    expect(text).toMatch(/\b3 means\b/);
    expect(text).toMatch(
      /(?:\b3\b[^.]{0,240}(?:gate|--fail-on)|(?:gate|--fail-on)[^.]{0,240}\b3\b)/i,
    );
    expect(text).toMatch(/default without `--fail-on`/i);
    expect(text).toMatch(/non-manifest output[^.]{0,160}unchanged/i);
    expect(text).toMatch(/only the manifest adding the optional `gate` block/i);
    expect(text).toContain(
      'On exit 3, any JSON/CI output on stdout stays complete; only the unlocalized gate line goes to stderr.',
    );
    expect(text).not.toContain('every output unchanged');
  });

  it('uses the 0.9 snippet floor and qualifies default exit 0 in README and llms.txt', () => {
    expect(readme).toContain('A longer copy-paste block for 0.9 or newer');
    expect(readme).not.toContain('copy-paste block for 0.7 or newer');
    expect(readme).toMatch(/Without `--fail-on`/);
    const text = normalized(llms);
    expect(text).toMatch(/Without `--fail-on`, exit code 0 means/);
    expect(text).toMatch(/--fail-on <statuses>/);
    expect(text).toMatch(/manifest alone adds an optional `gate` block/i);
    expect(text).toMatch(/gate line goes to stderr/i);
  });
});
