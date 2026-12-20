import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';

const ciDocs = readFileSync(new URL('../docs/CI.md', import.meta.url), 'utf8');
const agentInterface = readFileSync(
  new URL('../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);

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

function jsonExampleAfter(
  text: string,
  marker: string,
  docName: string,
): string {
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${marker} in ${docName}`);
  const block = /```json\n([\s\S]*?)```/.exec(text.slice(start));
  if (block === null) {
    throw new Error(`Missing JSON block after ${marker} in ${docName}`);
  }
  return block[1] ?? '';
}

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

describe('S6 documentation and help surfaces', () => {
  it('documents in --help that --details with --history requires a machine or CI surface', async () => {
    const help = await cli(['--help']);

    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const text = normalized(help.stdout);
    expect(text).toMatch(
      /(?:--details[^.]{0,200}--history|--history[^.]{0,200}--details)/,
    );
    expect(text).toContain('--json');
    expect(text).toContain('--ci');
    expect(text).toContain('--manifest');
    expect(text).toContain('--index');
  });

  it('documents history revisions, validation, derivation and the details surface in AGENT-INTERFACE.md', () => {
    const historySection = normalized(
      section(agentInterface, '## Run history', '## Static report'),
    );

    expect(historySection).toContain('revision');
    expect(historySection).toMatch(/environment\??\.ci\??\.revision/);
    expect(historySection).toMatch(/trim/i);
    expect(historySection).toMatch(/ANSI/);
    expect(historySection).toMatch(/OSC/);
    expect(historySection).toMatch(/bidi/i);
    expect(historySection).toMatch(
      /(?:omit(?:s|ted|ting)?|empty)[^.]{0,100}(?:empty|omit(?:s|ted|ting)?)/i,
    );
    expect(historySection).toMatch(/200/);
    expect(historySection).toMatch(
      /(?:reject|refuse|invalid)[^.]{0,140}(?:non-string|empty|over-cap|over the cap)/i,
    );
    expect(historySection).toMatch(
      /schema[^.]{0,120}(?:unchanged|stay|remain|does not change|not change|without (?:changing|bumping)|no (?:schema )?(?:bump|change))/i,
    );
    expect(historySection).toMatch(/buildHistoryRun/);
    expect(historySection).toMatch(/generateReport/);
    expect(historySection).toContain('--details');
    expect(historySection).toContain('--json');
    expect(historySection).toContain('--ci');
    expect(historySection).toContain('--manifest');
    expect(historySection).toContain('--index');
    expect(historySection).toMatch(/exit(?:s)? 2|usage error/i);

    const example = JSON.parse(
      jsonExampleAfter(agentInterface, '## Run history', 'AGENT-INTERFACE.md'),
    ) as { runs?: Array<Record<string, unknown>> };
    expect(Array.isArray(example.runs)).toBe(true);
    const revision = example.runs?.[0]?.revision;
    expect(typeof revision).toBe('string');
    const revisionText = typeof revision === 'string' ? revision : '';
    expect(revisionText.length).toBeGreaterThan(0);
    expect(Array.from(revisionText).length).toBeLessThanOrEqual(200);
  });

  it('documents aligned CI labels and examples in docs/CI.md', () => {
    const github = normalized(
      section(ciDocs, '## GitHub Actions', '## Azure DevOps'),
    );
    expect(github).toContain('scenarios with results');

    const azure = normalized(
      section(ciDocs, '## Azure DevOps', '## Generic annotations'),
    );
    expect(azure).toContain('0 scenarios with results');
    expect(azure).not.toContain('0 executed scenarios');

    const generic = normalized(
      section(ciDocs, '## Generic annotations', '## GitLab'),
    );
    expect(generic).toContain(
      'tolkira: summary: 2 scenarios with results: 1 failed, 1 skipped, 0 unexecuted',
    );
    expect(generic).not.toContain('tolkira: summary: 2 scenarios:');

    const markdown = normalized(
      section(
        ciDocs,
        'Markdown mode writes a heading',
        '## Baseline comparison',
      ),
    );
    expect(markdown).toContain('Test time');
    expect(markdown).not.toMatch(/\bDuration\b/);
  });
});
