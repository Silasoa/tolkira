import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { fixturePath } from '../helpers/fixtures.js';

const ciDocs = readFileSync(
  new URL('../../docs/CI.md', import.meta.url),
  'utf8',
);
const agentInterface = readFileSync(
  new URL('../../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);
const limitations = readFileSync(
  new URL('../../docs/LIMITATIONS.md', import.meta.url),
  'utf8',
);
const readme = readFileSync(
  new URL('../../README.md', import.meta.url),
  'utf8',
);
const llms = readFileSync(new URL('../../llms.txt', import.meta.url), 'utf8');
const docsReadme = readFileSync(
  new URL('../../docs/README.md', import.meta.url),
  'utf8',
);
const agentSnippet = readFileSync(
  new URL('../../docs/AGENT-SNIPPET.md', import.meta.url),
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
    expect(githubText).toMatch(
      /feature \+ scenario identity in an annotation title/i,
    );
    expect(githubText).toMatch(
      /`file=` property[^.]{0,120}200|200[^.]{0,120}`file=` property/i,
    );
    expect(normalized(ciDocs)).not.toContain(
      'annotations carry no `file=` property',
    );

    const azureStart = ciDocs.indexOf('## Azure DevOps');
    const azureEnd = ciDocs.indexOf('## GitLab');
    const azureText = normalized(ciDocs.slice(azureStart, azureEnd));
    expect(azureText).toMatch(/no `?sourcepath`?/);
    expect(azureText).toMatch(/location-less under `--details`/i);
  });

  it('documents --ci generic lines, caps and escape/sanitisation inside its section of CI.md', () => {
    const start = ciDocs.indexOf('## Generic annotations');
    const end = ciDocs.indexOf('## GitLab');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const generic = normalized(ciDocs.slice(start, end));

    expect(generic).toContain('--ci generic');
    expect(generic).toContain('tolkira: error:');
    expect(generic).toContain('tolkira: warning:');
    expect(generic).toContain('tolkira: summary:');
    expect(generic).toContain('more annotations omitted');
    expect(generic).toMatch(/50 errors/i);
    expect(generic).toMatch(/20 warnings/i);
    expect(generic).toMatch(/always owns stdout/i);
    expect(generic).toMatch(/rejects `--ci-out`/i);
    expect(generic).toMatch(
      /(?:identity text|identity|display URI)[^.]{0,160}200|200[^.]{0,160}(?:identity|display URI)/i,
    );
    expect(generic).toMatch(/4,000 code points/i);
    expect(generic).toMatch(/`--details`/);
    expect(generic).not.toMatch(/enriches the schema-2 summary only/i);
  });

  it('documents Markdown Warnings and Retries detail lines under --details in CI.md', () => {
    const start = ciDocs.indexOf('Under `--details`, Markdown adds');
    const end = ciDocs.indexOf('## Baseline comparison');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const markdownDetails = normalized(ciDocs.slice(start, end));

    expect(markdownDetails).toContain('Warnings:');
    expect(markdownDetails).toContain('Retries:');
    expect(markdownDetails).toMatch(/Warnings:[^.]{0,100}skipped attachment/i);
    expect(markdownDetails).toMatch(/Retries:[^.]{0,140}retried scenario/i);
    expect(markdownDetails).toMatch(/flagged flaky/i);
    expect(markdownDetails).toMatch(/absent without `--details`/i);
    expect(markdownDetails).not.toMatch(/CI text stay unchanged/i);
  });

  it('documents source-aware GitHub and generic CI inside the CI section of AGENT-INTERFACE.md', () => {
    const start = agentInterface.indexOf('## CI output');
    const end = agentInterface.indexOf('## Baseline comparison');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const ci = agentInterface.slice(start, end);
    const text = normalized(ci);

    expect(text).toContain('--ci generic');
    expect(text).toContain('tolkira: error:');
    expect(text).toContain('tolkira: warning:');
    expect(text).toContain('tolkira: summary:');
    expect(text).toContain('file=');
    expect(text).toContain('line=');
    expect(text).toContain('col=');
    expect(text).toContain('Warnings:');
    expect(text).toContain('Retries:');
    expect(text).toMatch(/(?:identity|display URI)[^.]{0,160}200/i);
    expect(text).toMatch(/4,000 code points/i);
    expect(text).toContain('--details');
  });

  it('keeps stale summary-only --details and generic wording out of CI and limitations docs', () => {
    for (const [name, doc] of [
      ['CI.md', ciDocs],
      ['AGENT-INTERFACE.md', agentInterface],
      ['LIMITATIONS.md', limitations],
    ] as const) {
      expect(doc, name).toContain('--ci generic');
      expect(doc, name).toContain('--details');
      expect(doc, name).not.toMatch(/enriches the schema-2 JSON summary only/i);
      expect(doc, name).not.toMatch(/enriches the schema-2 summary only/i);
    }
    expect(normalized(ciDocs)).toMatch(
      /--ci generic` alone[^.]{0,60}usage error/i,
    );
    expect(normalized(agentInterface)).toMatch(
      /--ci generic` alone[^.]{0,60}usage error/i,
    );
    expect(normalized(limitations)).toMatch(/generic-only|--ci generic/i);
  });

  it('documents --ci generic and --details CI effects in README, llms, docs map and snippet', () => {
    for (const [name, doc] of [
      ['llms.txt', llms],
      ['docs/README.md', docsReadme],
      ['docs/AGENT-SNIPPET.md', agentSnippet],
    ] as const) {
      expect(doc, name).toContain('--ci generic');
      expect(doc, name).toContain('--details');
      expect(doc, name).toMatch(/0\.9/);
      expect(doc, name).toMatch(
        /source (?:locations|annotations)|detail lines/i,
      );
    }
    expect(normalized(readme)).toContain('--ci');
    expect(readme).toContain('docs/CI.md');
    for (const [name, doc] of [
      ['README.md', readme],
      ['llms.txt', llms],
      ['docs/README.md', docsReadme],
    ] as const) {
      expect(normalized(doc), name).not.toMatch(/GitHub and Azure annotations/);
    }
  });
});
