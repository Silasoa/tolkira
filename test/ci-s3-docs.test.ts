import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { fixturePath } from './fixtures.js';

const ciDocs = readFileSync(new URL('../docs/CI.md', import.meta.url), 'utf8');
const agentInterface = readFileSync(
  new URL('../docs/AGENT-INTERFACE.md', import.meta.url),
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

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

describe('S3 CI documentation and machine surfaces', () => {
  it('lists --ci generic in --help with stdout ownership and in invalid-value errors', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const formatLine =
      help.stdout.split('\n').find((line) => line.includes('--ci <format>')) ??
      '';
    expect(formatLine).toMatch(/github, azure, generic or markdown/);
    expect(normalized(help.stdout)).toMatch(
      /generic[^.]{0,120}(?:always )?own[^.]{0,20}stdout|always own stdout[^.]{0,120}generic/i,
    );

    const invalid = await cli([
      fixturePath('legacy', 'failed.json'),
      '--ci',
      'yaml',
    ]);
    expect(invalid.code).toBe(2);
    expect(invalid.stdout).toBe('');
    const [errorLine] = invalid.stderr.split('\n');
    expect(errorLine).toMatch(/github.*azure.*generic.*markdown/);
  });

  it('adds ci-generic to --capabilities in order with schema 1 and the documented example', async () => {
    const run = await cli(['--capabilities']);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(Buffer.byteLength(run.stdout, 'utf8')).toBeLessThan(4096);
    const document = JSON.parse(run.stdout) as {
      schemaVersion: number;
      outputs: Array<{ kind: string; flag: string; fileFlag?: string }>;
    };
    const kinds = document.outputs.map((output) => output.kind);
    const generic = document.outputs.find(
      (output) => output.kind === 'ci-generic',
    );

    expect(document.schemaVersion).toBe(1);
    expect(generic).toEqual({
      kind: 'ci-generic',
      flag: '--ci generic',
    });
    expect(Object.keys(generic ?? {})).toEqual(['kind', 'flag']);
    expect(kinds.indexOf('ci-generic')).toBe(kinds.indexOf('ci-azure') + 1);
    expect(kinds.indexOf('ci-generic')).toBeLessThan(
      kinds.indexOf('ci-markdown'),
    );
    expect(
      document.outputs.find((output) => output.kind === 'ci-markdown'),
    ).toEqual({
      kind: 'ci-markdown',
      flag: '--ci markdown',
      fileFlag: '--ci-out',
    });
    expect(agentInterface).toContain('"kind": "ci-generic"');
    expect(agentInterface).toContain('"flag": "--ci generic"');
  });

  it('documents GitHub --details source properties and the best-effort file= caveat in CI.md', () => {
    const start = ciDocs.indexOf('## GitHub Actions');
    const end = ciDocs.indexOf('## Azure DevOps');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const github = ciDocs.slice(start, end);
    const githubText = normalized(github);

    expect(github).toContain('--details');
    expect(github).toContain('file=');
    expect(github).toContain('line=');
    expect(github).toContain('col=');
    expect(githubText).toMatch(/best[-\s]?effort/i);
    expect(githubText).toMatch(/report-relative/i);
    expect(githubText).toMatch(/de-?homed/i);
    expect(githubText).toMatch(/display URI/i);
    expect(normalized(ciDocs)).not.toContain(
      'annotations carry no `file=` property',
    );

    const azureStart = ciDocs.indexOf('## Azure DevOps');
    const azureEnd = ciDocs.indexOf('## GitLab');
    const azureText = normalized(ciDocs.slice(azureStart, azureEnd));
    expect(azureText).toMatch(/no `?sourcepath`?/);
  });

  it('documents --ci generic lines, caps and escape/sanitisation in CI.md', () => {
    const text = normalized(ciDocs);

    expect(ciDocs).toContain('--ci generic');
    expect(ciDocs).toContain('tolkira: error:');
    expect(ciDocs).toContain('tolkira: warning:');
    expect(ciDocs).toContain('tolkira: summary:');
    expect(ciDocs).toContain('more annotations omitted');
    expect(text).toMatch(/50 errors/i);
    expect(text).toMatch(/20 warnings/i);
    expect(text).toMatch(/(?:--ci )?generic[^.]{0,200}(?:stdout|own)/i);
    expect(text).toMatch(
      /--ci-out[^.]{0,120}(?:only|markdown)|(?:only|markdown)[^.]{0,120}--ci-out/i,
    );
  });

  it('documents Markdown Warnings and Retries detail lines under --details in CI.md', () => {
    expect(ciDocs).toContain('Warnings:');
    expect(ciDocs).toContain('Retries:');
    const text = normalized(ciDocs);
    expect(text).toMatch(/Warnings:[^.]{0,100}skipped attachment/i);
    expect(text).toMatch(/Retries:[^.]{0,140}retried scenario/i);
    expect(text).toMatch(/flagged flaky/i);
    expect(text).toMatch(
      /(?:only|under|with) `--details`|`--details`[^.]{0,80}(?:only|lines|Warnings|Retries)/i,
    );
  });

  it('documents source-aware GitHub and generic CI in AGENT-INTERFACE.md', () => {
    expect(agentInterface).toContain('--ci generic');
    expect(agentInterface).toContain('tolkira: error:');
    expect(agentInterface).toContain('tolkira: warning:');
    expect(agentInterface).toContain('tolkira: summary:');
    expect(agentInterface).toContain('file=');
    expect(agentInterface).toContain('line=');
    expect(agentInterface).toContain('col=');
    expect(agentInterface).toContain('Warnings:');
    expect(agentInterface).toContain('Retries:');
    expect(agentInterface).toContain('--details');
  });
});
