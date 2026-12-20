import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';

function readDoc(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
}

const ciDocs = readDoc('docs/CI.md');
const agentInterface = readDoc('docs/AGENT-INTERFACE.md');
const architecture = readDoc('docs/ARCHITECTURE.md');
const emailDocs = readDoc('docs/EMAIL.md');
const pdfDocs = readDoc('docs/PDF.md');
const limitations = readDoc('docs/LIMITATIONS.md');
const product = readDoc('docs/PRODUCT.md');
const compatibility = readDoc('docs/COMPATIBILITY.md');
const readme = readDoc('README.md');
const docsReadme = readDoc('docs/README.md');
const glossary = readDoc('GLOSSARY.md');
const legacyFixture = fileURLToPath(
  new URL('./fixtures/legacy/happy.json', import.meta.url),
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

function tableRow(text: string, header: string, firstCell: string): string {
  const start = text.indexOf(header);
  if (start < 0) throw new Error(`Missing table header: ${header}`);
  const rows = text.slice(start).split('\n').slice(2);
  for (const row of rows) {
    if (!row.startsWith('|')) break;
    if (row.startsWith(`| ${firstCell} |`)) return row;
  }
  throw new Error(`Missing table row: ${firstCell}`);
}

function markdownExampleAfter(text: string, marker: string): string {
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${marker}`);
  const block = /```markdown\n([\s\S]*?)```/.exec(text.slice(start));
  if (block === null) throw new Error(`Missing markdown block after ${marker}`);
  return block[1] ?? '';
}

function jsonExampleAfter(marker: string): string {
  const start = agentInterface.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${marker} in AGENT-INTERFACE.md`);
  const block = /```json\n([\s\S]*?)```/.exec(agentInterface.slice(start));
  if (block === null) {
    throw new Error(`Missing JSON block after ${marker}`);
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

describe('S5 index documentation and machine surfaces', () => {
  it('lists --index in --help with its details, baseline and output-surface roles', async () => {
    const help = await cli(['--help']);

    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--index <file>');
    const indexLine =
      help.stdout.split('\n').find((line) => line.includes('--index <file>')) ??
      '';
    expect(indexLine).toMatch(/markdown/i);
    expect(indexLine).toMatch(/index/i);
    expect(indexLine).toContain("linking the run's outputs");
    expect(indexLine).not.toContain('of the files written');

    const detailsLine =
      help.stdout.split('\n').find((line) => line.includes('--details')) ?? '';
    expect(detailsLine).toContain('--index');

    const baselineLine =
      help.stdout
        .split('\n')
        .find((line) => line.includes('--baseline <file>')) ?? '';
    expect(baselineLine).toContain('--index');

    expect(normalized(help.stdout)).toMatch(/At least one of.{0,240}--index/);
  });

  it('adds index to --capabilities and keeps the documented capabilities example in sync', async () => {
    const first = await cli(['--capabilities']);
    const second = await cli(['--capabilities']);

    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    expect(second.code, second.stderr).toBe(0);
    expect(second.stderr).toBe('');
    expect(second.stdout).toBe(first.stdout);
    expect(Buffer.byteLength(first.stdout, 'utf8')).toBeLessThan(4096);
    const document = JSON.parse(first.stdout) as {
      schemaVersion: number;
      outputs: Array<{ kind: string; flag: string; fileFlag?: string }>;
    };
    expect(document.schemaVersion).toBe(1);
    const indexOutput = document.outputs.find(
      (output) => output.kind === 'index',
    );
    expect(indexOutput).toEqual({ kind: 'index', flag: '--index' });
    expect(Object.keys(indexOutput ?? {})).toEqual(['kind', 'flag']);

    expect(agentInterface).toContain('"kind": "index"');
    expect(agentInterface).toContain('"flag": "--index"');
    const documented = JSON.parse(jsonExampleAfter('## Capabilities')) as {
      outputs: Array<{ kind: string; flag: string; fileFlag?: string }>;
    };
    expect(documented.outputs).toContainEqual({
      kind: 'index',
      flag: '--index',
    });
  });

  it('documents the --index contract and 0.9 floor in the AGENT-INTERFACE index and baseline sections', () => {
    const indexSection = normalized(
      section(
        agentInterface,
        '## Artifact index (`--index <file>`)',
        '## Baseline comparison',
      ),
    );

    expect(indexSection).toContain('Tolkira 0.9 or newer');
    expect(indexSection).toContain('## Artifacts');
    expect(indexSection).toMatch(/RFC 3986/);
    expect(indexSection).toContain(
      'No file artifacts were written before this index.',
    );
    expect(indexSection).toContain('planned manifest link');
    expect(indexSection).toContain('mode `0600`');
    expect(indexSection).toContain('atomically');
    expect(indexSection).toContain('Index written to <path>');
    expect(indexSection).toContain('Cannot write index to <path>');
    expect(indexSection).toContain('cross-volume');
    expect(indexSection).toContain(
      'Write order is report → PDF → email → history → `--ci-out` → index → manifest → stdout.',
    );
    expect(indexSection).toContain(
      'skips the manifest/stdout and leaves no temporary or partial index file',
    );
    expect(indexSection).toContain(
      'to an input, input directory, the logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--baseline` or `--manifest` exits 2 before any read or write',
    );
    expect(indexSection).not.toContain('`--ci-out` → manifest');

    expect(agentInterface).toContain(
      "- an opt-in Markdown artifact index that links the run's file outputs,\n  including a requested manifest, with relative links.",
    );

    const baselineSection = normalized(
      section(agentInterface, '## Baseline comparison', '## Email summary'),
    );
    expect(baselineSection).toContain(
      'It needs a surface that shows it: `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`.',
    );
    expect(baselineSection).toContain(
      '`--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--manifest`, `--index` or a resolved target inside an input directory is a usage error (exit 2) before any read',
    );
  });

  it('keeps the AGENT-INTERFACE option table, gate, stdout, email and PDF sections aligned with --index', () => {
    const baselineRow = tableRow(
      agentInterface,
      '| Option | CLI | API |',
      'baseline',
    );
    expect(baselineRow).toContain(
      'needs `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`',
    );
    const detailsRow = tableRow(
      agentInterface,
      '| Option | CLI | API |',
      'details',
    );
    expect(detailsRow).toContain(
      'needs `--json`, `--ci`, `--manifest` or `--index`',
    );

    const gateSection = normalized(
      section(
        agentInterface,
        '### Failure gate (`--fail-on`)',
        '## Capabilities',
      ),
    );
    expect(gateSection).toContain(
      'Every non-manifest output (HTML, PDF, email, history, CI file, index) and machine stdout is written byte-identically',
    );
    expect(gateSection).toContain(
      'keeps an already written report, skips the index and manifest and writes no later stdout',
    );
    expect(gateSection).not.toContain('(HTML, PDF, email, history, CI file)');

    const ciStdoutSection = normalized(
      section(
        agentInterface,
        '- Without `--ci-out`, CI text is the only stdout',
        '- `--ci-out` requires `--ci markdown`',
      ),
    );
    expect(ciStdoutSection).toContain('Report written to ...');
    expect(ciStdoutSection).toContain('PDF written to ...');
    expect(ciStdoutSection).toContain('Email written to ...');
    expect(ciStdoutSection).toContain('Index written to ...');
    expect(ciStdoutSection).toContain('Manifest written to ...');

    const ciOutCollision = normalized(
      section(
        agentInterface,
        '- `--ci-out` requires `--ci markdown`',
        '`$GITHUB_STEP_SUMMARY`',
      ),
    );
    expect(ciOutCollision).toContain(
      'must not overwrite an input, the logo, `--out`, `--pdf`, the `--email` file, `--history`, `--baseline`, the `--index` file or the `--manifest` file',
    );

    const emailSection = normalized(
      section(agentInterface, '## Email summary', '## PDF export'),
    );
    expect(emailSection).toContain(
      'composes with `--out`, `--history`, `--json`, `--ci`/`--ci-out`, `--manifest`, `--index` and `--pdf`',
    );
    expect(emailSection).toContain(
      'no collision with an input, the logo, `--out`, `--ci-out`, `--history`, `--pdf`, `--manifest` or `--index`',
    );
    expect(emailSection).toContain(
      'report, PDF, email, history, `--ci-out`, index, manifest, stdout',
    );
    expect(emailSection).toContain(
      'skips the history, `--ci-out`, index, manifest and stdout',
    );
    expect(emailSection).not.toContain('`--ci-out`, manifest, stdout');

    const pdfSection = normalized(
      section(agentInterface, '## PDF export', '## Report locale'),
    );
    expect(pdfSection).toContain(
      'composes with `--out`, `--email`, `--history`, `--json`, `--ci`/`--ci-out`, `--manifest` and `--index`',
    );
    expect(pdfSection).toContain(
      'Write order: **report → PDF → email → history → `--ci-out` → index → manifest → stdout**',
    );
    expect(pdfSection).toContain(
      'skips the email/history/`--ci-out`/index/manifest/stdout',
    );
    expect(pdfSection).toContain(
      'no collision with an input, the logo, `--out`, `--ci-out`, `--history`, `--email`, `--manifest` or `--index`',
    );
    expect(pdfSection).not.toContain('`--ci-out` → manifest');
  });

  it('documents the --index body, links, write order and failures in scoped CI.md sections', () => {
    const intro = normalized(ciDocs.slice(0, ciDocs.indexOf('```shell')));
    expect(intro).toContain(
      'the Markdown artifact index require Tolkira 0.9 or newer',
    );

    const indexRow = tableRow(
      ciDocs,
      '| Option | Meaning |',
      '`--index <file>`',
    );
    expect(indexRow).toContain(
      "relative RFC 3986 links to the run's outputs, including a requested manifest",
    );

    const baselineSection = normalized(
      section(ciDocs, '## Baseline comparison', '## Jenkins HTML Publisher'),
    );
    expect(baselineSection).toContain(
      'A baseline needs a surface that shows it: `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`.',
    );
    expect(baselineSection).toContain(
      '`--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--manifest`, `--index` or a resolved target inside an input directory',
    );

    const stdoutContract = normalized(
      section(
        ciDocs,
        '## stdout contract',
        '## Artifact index (`--index <file>`)',
      ),
    );
    expect(stdoutContract).toContain('Report written to ...');
    expect(stdoutContract).toContain('PDF written to ...');
    expect(stdoutContract).toContain('Email written to ...');
    expect(stdoutContract).toContain('Index written to ...');
    expect(stdoutContract).toContain('Manifest written to ...');
    expect(stdoutContract).toContain(
      'before the email, history, CI file, index and manifest',
    );
    expect(stdoutContract).toContain('`--index` file or the `--manifest` file');
    expect(stdoutContract).not.toContain(
      'history, CI file and manifest, so a PDF failure',
    );

    const indexSection = normalized(
      section(
        ciDocs,
        '## Artifact index (`--index <file>`)',
        '## Failure gate (`--fail-on`)',
      ),
    );
    expect(indexSection).toContain('(Tolkira 0.9 or newer)');
    expect(indexSection).toContain('## Artifacts');
    expect(indexSection).toMatch(/RFC 3986/);
    expect(indexSection).toContain('planned manifest link');
    expect(indexSection).toContain(
      'No file artifacts were written before this index.',
    );
    expect(indexSection).toContain(
      'Write order is report, PDF, email, history, `--ci-out`, index, manifest, stdout.',
    );
    expect(indexSection).toContain('written atomically with mode `0600`');
    expect(indexSection).toContain('skips the manifest and stdout');
    expect(indexSection).toContain('Index written to <path>');
    expect(indexSection).toContain('Cannot write index to <path>');
    expect(indexSection).toContain(
      'inputs, the logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--baseline` or `--manifest`',
    );
    expect(indexSection).not.toContain('`--ci-out`, manifest, stdout');
  });

  it('updates the CLI architecture notes for --index', () => {
    const cliSection = normalized(
      section(architecture, '### `src/cli`', '### `src/index`'),
    );

    expect(cliSection).toContain('--index <file>');
    expect(cliSection).not.toMatch(/not implemented yet/i);
    expect(cliSection).toContain(
      'The executor also filters `--pdf`, `--email`, `--history`, `--manifest` and `--index` defensively; those five are rejected before the scan',
    );
    expect(cliSection).toContain(
      'logo, `--out`, `--pdf`, `--ci-out`, `--email`, `--baseline`, `--manifest`, `--index` and input directories',
    );
    expect(cliSection).toContain(
      'composes with `--out`, `--email`, `--json`, `--ci`/`--ci-out`, `--history`, `--manifest` and `--index`',
    );
    expect(cliSection).toContain(
      'before the email, history, CI file, index and manifest',
    );
    expect(cliSection).toContain(
      '`--out`, `--ci-out`, `--history`, `--email`, `--manifest`, `--index` and input directories',
    );
    expect(cliSection).toContain(
      'order is report, PDF, email, history, `--ci-out`, index, manifest, stdout',
    );
    expect(cliSection).not.toContain('`--ci-out`, manifest, stdout');
  });

  it('pins documented index body example lines against live index output', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'tolkira-index-docs-'));
    try {
      const indexFile = path.join(dir, 'index.md');
      const run = await cli([
        legacyFixture,
        '--out',
        path.join(dir, 'report.html'),
        '--manifest',
        path.join(dir, 'run.json'),
        '--index',
        indexFile,
      ]);
      expect(run.code, run.stderr).toBe(0);
      const live = await readFile(indexFile, 'utf8');
      const ci = await cli([legacyFixture, '--ci', 'markdown']);
      expect(ci.code, ci.stderr).toBe(0);
      const artifactLines = [
        '- report: [report.html](report.html)',
        '- manifest: [run.json](run.json)',
      ];
      expect(live).toBe(
        `${ci.stdout}\n## Artifacts\n\n${artifactLines.join('\n')}\n`,
      );

      for (const [name, text] of [
        ['AGENT-INTERFACE.md', agentInterface],
        ['CI.md', ciDocs],
      ] as const) {
        const example = markdownExampleAfter(
          text,
          '## Artifact index (`--index <file>`)',
        );
        for (const line of artifactLines) {
          expect(example, name).toContain(line);
        }
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('keeps touched docs aligned on index surfaces, collisions and 0.9 floors', () => {
    const pdfSection = normalized(
      section(pdfDocs, '## CLI contract', '## API'),
    );
    expect(pdfSection).toContain(
      'composes with `--out`, `--email`, `--json`, `--ci`/`--ci-out`, `--history`, `--index` and `--manifest`',
    );
    expect(pdfSection).toContain(
      'At least one of `--out`, `--pdf`, `--json`, `--ci`, `--email`, `--manifest` or `--index` is required',
    );
    expect(pdfSection).toContain(
      'report → PDF → email → history → `--ci-out` → index → manifest → stdout',
    );
    expect(pdfSection).toContain(
      'skips the email, history, `--ci-out`, index, manifest and stdout',
    );
    expect(pdfSection).toContain(
      'the logo, `--out`, `--ci-out`, `--history`, `--email`, `--manifest` or `--index`',
    );
    const pdfMissing = normalized(
      section(pdfDocs, '## Missing engine', '## CI example'),
    );
    expect(pdfMissing).toContain(
      'email, history, `--ci-out`, index, manifest and stdout outputs are skipped',
    );

    const emailSection = normalized(
      section(emailDocs, '## CLI and API', '## What the email contains'),
    );
    expect(emailSection).toContain(
      'composes with `--out`, `--json`, `--ci`, `--ci-out`, `--manifest`, `--index`, `--pdf` and `--history`',
    );
    expect(emailSection).toContain(
      '`--out`, `--ci-out`, `--history`, `--pdf`, `--manifest` or `--index`',
    );
    expect(emailSection).toContain(
      'report, PDF, email, history, `--ci-out`, index, manifest, stdout',
    );
    expect(emailSection).toContain(
      'skips the history, `--ci-out`, index and `--manifest`',
    );

    const readmePdf = normalized(
      section(readme, '### PDF file with `--pdf`', '## For agents and CI'),
    );
    expect(readmePdf).toContain(
      'report → PDF → email → history → `--ci-out` → index → manifest → stdout',
    );
    const readmeCi = normalized(
      section(
        readme,
        '### CI annotations and step summaries',
        '## What you get',
      ),
    );
    expect(readmeCi).toContain(
      'the logo, `--out`, `--pdf`, `--email`, `--history`, `--baseline`, `--index` or `--manifest`',
    );
    const readmeShim = normalized(
      section(
        readme,
        '## Migrating from cucumber-html-reporter',
        '### From multiple-cucumber-html-reporter',
      ),
    );
    expect(readmeShim).toContain('`--index` from 0.9.0');

    const compatibilitySection = normalized(
      section(
        compatibility,
        '## Limits',
        '## `multiple-cucumber-html-reporter`',
      ),
    );
    expect(compatibilitySection).toContain('`--index` from 0.9.0');

    const productAgent = normalized(
      section(
        product,
        '### Agent surface (in main)',
        '### Baseline comparison (in main)',
      ),
    );
    expect(productAgent).toContain(
      'Opt-in `--index <file>` writes a deterministic Markdown artifact index',
    );
    const productPdf = normalized(
      section(
        product,
        '### PDF export (in main)',
        '### Email summary (in main)',
      ),
    );
    expect(productPdf).toContain(
      'report, email, history, JSON, CI, index and manifest outputs',
    );
    expect(productPdf).toContain(
      'report → PDF → email → history → `--ci-out` → index → manifest → stdout',
    );

    expect(normalized(docsReadme)).toContain(
      'manifest, artifact index and CLI contract',
    );
    expect(normalized(docsReadme)).toContain(
      'Markdown artifact index, Jenkins HTML Publisher',
    );
    expect(glossary).toContain('**Artifact index**');
    expect(normalized(glossary)).toContain('0.9 or newer');
    expect(normalized(glossary)).toContain('mode `0600`');

    const limitationRow = (name: string): string =>
      limitations.split('\n').find((line) => line.startsWith(`| ${name} |`)) ??
      '';
    expect(limitationRow('Output scan exclusion')).toContain(
      'filters `--pdf`, `--email`, `--history`, `--manifest` and `--index` defensively, but those five',
    );
    expect(limitationRow('Output scan exclusion')).toContain(
      'previous PDF, email, history, index or manifest output',
    );
    expect(limitationRow('Baseline comparison')).toContain(
      'It needs `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`',
    );
    expect(limitationRow('Agent surface')).toContain(
      '`--index <file>` (Tolkira 0.9 or newer)',
    );
    expect(limitationRow('Agent surface')).toContain('mode `0600`');
    expect(limitationRow('Extended details (`--details`)')).toContain(
      '(`--json`, `--ci`, `--manifest` or `--index`;',
    );
    expect(limitationRow('Owner-only output files')).toContain(
      'Markdown artifact indexes (`--index`)',
    );
  });

  it('leaves no stale --ci-out to manifest order in touched docs', () => {
    const touched = new Map([
      ['docs/AGENT-INTERFACE.md', agentInterface],
      ['docs/ARCHITECTURE.md', architecture],
      ['docs/CI.md', ciDocs],
      ['docs/EMAIL.md', emailDocs],
      ['docs/PDF.md', pdfDocs],
      ['docs/PRODUCT.md', product],
      ['README.md', readme],
    ]);
    const stale = [
      'report, PDF, email, history, `--ci-out`, manifest, stdout',
      'report → PDF → email → history → `--ci-out` → manifest → stdout',
      '`--ci-out` → manifest → stdout',
      'before the email, history, CI file and manifest',
      'skips the history, `--ci-out`, manifest and stdout',
      'skips the history, `--ci-out` and `--manifest`',
      'filters `--pdf`, `--email`, `--history` and `--manifest` defensively; those four',
    ];
    for (const [name, text] of touched) {
      const flat = normalized(text);
      for (const phrase of stale) {
        expect(flat, `${name}: ${phrase}`).not.toContain(phrase);
      }
    }
  });
});
