import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

const ciDocs = readDoc('docs/CI.md');
const agentInterface = readDoc('docs/AGENT-INTERFACE.md');
const limitations = readDoc('docs/LIMITATIONS.md');
const architecture = readDoc('docs/ARCHITECTURE.md');
const glossary = readDoc('GLOSSARY.md');
const readme = readDoc('README.md');
const llms = readDoc('llms.txt');
const compatibility = readDoc('docs/COMPATIBILITY.md');
const agentSnippet = readDoc('docs/AGENT-SNIPPET.md');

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

function containsAll(text: string, values: string[]): void {
  for (const value of values) expect(text).toContain(value);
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
    const sentence =
      /--details with --history requires[^.]{0,200}\./.exec(text)?.[0] ?? '';
    expect(sentence, text).toContain('--details with --history requires');
    containsAll(sentence, ['--json', '--ci', '--manifest', '--index']);
    expect(sentence).toContain('--out --history --details alone exits 2');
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
    expect(historySection).toContain('0.9');
    expect(historySection).toMatch(/older readers?[^.]{0,120}(?:ignore|drop)/i);
    expect(historySection).toMatch(/preserve[^.]{0,120}verbatim/i);

    const surfaceStart = historySection.indexOf(
      '`--details` with `--history` requires',
    );
    expect(surfaceStart).toBeGreaterThanOrEqual(0);
    const surface = historySection.slice(surfaceStart, surfaceStart + 420);
    containsAll(surface, [
      '`--details` with `--history` requires',
      '--json',
      '--ci',
      '--manifest',
      '--index',
    ]);
    expect(surface).toMatch(/exit(?:s)? 2|usage error/i);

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

  it('documents aligned CI labels, 0.9 floors and the history revision in CI and supporting docs', () => {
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

    const floor = normalized(section(ciDocs, '# CI output', '```shell'));
    expect(floor).toContain('0.9 or newer');
    containsAll(floor, ['Test time', 'scenarios with results', 'revision']);

    const wholeCi = normalized(ciDocs);
    expect(wholeCi).not.toContain('| Duration |');
    expect(wholeCi).not.toMatch(/\b0 executed scenarios\b/);
    expect(wholeCi).not.toMatch(/tolkira: summary: \d+ scenarios:/);
    expect(wholeCi).not.toMatch(/::notice title=Tolkira::\d+ scenarios:/);
    expect(wholeCi).not.toMatch(/##\[section\]Tolkira: \d+ scenarios:/);

    const noteStart = wholeCi.indexOf(
      '`--details` with `--history` also requires',
    );
    expect(noteStart).toBeGreaterThanOrEqual(0);
    const note = wholeCi.slice(noteStart, noteStart + 420);
    containsAll(note, ['--json', '--ci', '--manifest', '--index', 'revision']);
    expect(note).toContain('alone is a usage error and exits 2');
    expect(note).toMatch(/1 to 200 code points/);

    const limitationRow = (name: string): string =>
      normalized(
        limitations
          .split('\n')
          .find((line) => line.startsWith(`| ${name} |`)) ?? '',
      );
    const historyLimitation = limitationRow('History and trends');
    expect(historyLimitation).toContain('revision');
    expect(historyLimitation).toMatch(/1[–-]200 code points/);
    expect(historyLimitation).toMatch(/omitted when empty/i);
    const detailsLimitation = limitationRow('Extended details (`--details`)');
    expect(detailsLimitation).toMatch(/without `--details`/i);
    expect(detailsLimitation).toMatch(/Test time|scenarios with results/);
    expect(detailsLimitation).toContain('revision');
    expect(detailsLimitation).not.toMatch(/default CI text[^.]*unchanged/i);

    const historyArchitecture = normalized(
      section(architecture, '### `src/history`', '### `src/run`'),
    );
    expect(historyArchitecture).toContain('revision');
    expect(historyArchitecture).toMatch(/environment\??\.ci\??\.revision/);
    expect(historyArchitecture).toMatch(/trim/i);
    expect(historyArchitecture).toMatch(/ANSI\/OSC/);
    expect(historyArchitecture).toMatch(/bidi/i);
    expect(historyArchitecture).toMatch(/200 code points/);
    expect(historyArchitecture).toMatch(/surrogate/i);
    expect(historyArchitecture).toContain(
      'Reader and writer share the field validation',
    );
    expect(historyArchitecture).toMatch(/only when present/i);
    expect(historyArchitecture).toMatch(/Old entries/);

    const historyGlossary = normalized(
      section(glossary, '**History run**', '**Run manifest**'),
    );
    expect(historyGlossary).toContain('revision');
    const idGlossary = normalized(
      section(glossary, '**Aggregate id**', '**Trends view**'),
    );
    expect(idGlossary).toContain('revision');
    expect(idGlossary).toMatch(/when present/i);
    const ciGlossary = normalized(
      section(glossary, '**CI metadata**', '**ANSI log**'),
    );
    expect(ciGlossary).toMatch(/history[^.]*revision|revision[^.]*history/i);

    const readmeCi = normalized(
      section(
        readme,
        '`--ci github`, `--ci azure` and `--ci generic` write to stdout only',
        '## What you get',
      ),
    );
    expect(readmeCi).toContain('Test time');
    expect(readmeCi).toContain('scenarios with results');
    expect(readmeCi).toMatch(/0\.9 aligns CI labels/i);
    const readmeHistory = normalized(
      section(readme, '- **Opt-in run trends.**', '- **Baseline comparison.**'),
    );
    expect(readmeHistory).toContain('revision');
    expect(readmeHistory).toMatch(/0\.9/);
    expect(readmeHistory).toContain(
      '`--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`',
    );
    const readmeLimitsHistory = normalized(
      section(
        readme,
        '- History is opt-in and aggregate-only.',
        '- Baseline comparison is opt-in and file-only.',
      ),
    );
    expect(readmeLimitsHistory).toMatch(/sanitized\s+`revision`/);
    expect(readmeLimitsHistory).toContain(
      '`--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`',
    );

    const llmsText = normalized(llms);
    expect(llmsText).toContain('Test time');
    expect(llmsText).toContain('scenarios with results');
    expect(llmsText).toContain(
      '`--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`',
    );
    expect(llmsText).toContain('revision');

    const compatibilityText = normalized(compatibility);
    expect(compatibilityText).toMatch(/`--history`[\s\S]{0,220}`revision`/);
    expect(compatibilityText).toMatch(/Tolkira 0\.9/);

    const snippetText = normalized(agentSnippet);
    expect(snippetText).toContain('Test time');
    expect(snippetText).toContain('scenarios with results');
    expect(snippetText).toContain('revision');
    expect(snippetText).toContain(
      '`--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`',
    );

    const staleClaims = [
      'ordinary CI bytes stay unchanged',
      'ordinary CI annotation bytes and Markdown CI text stay unchanged',
      'default CI text, email and history stay unchanged',
      'default summary bytes and default CI text stay unchanged',
    ];
    for (const [name, doc] of [
      ['docs/CI.md', ciDocs],
      ['docs/AGENT-INTERFACE.md', agentInterface],
      ['docs/LIMITATIONS.md', limitations],
      ['docs/ARCHITECTURE.md', architecture],
      ['GLOSSARY.md', glossary],
      ['README.md', readme],
      ['llms.txt', llms],
      ['docs/COMPATIBILITY.md', compatibility],
      ['docs/AGENT-SNIPPET.md', agentSnippet],
    ] as const) {
      const text = normalized(doc);
      for (const claim of staleClaims) {
        expect(text, `${name}: ${claim}`).not.toContain(claim);
      }
    }
  });
});
