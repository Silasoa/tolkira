import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { capabilitiesJson } from '../../src/cli/capabilities.js';
import { de, en } from '../../src/i18n/catalogs.js';

function readText(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function contextsFor(
  text: string,
  tokens: string[],
  before: number,
  after: number,
): string {
  const contexts: string[] = [];
  for (const token of tokens) {
    let from = 0;
    while (from <= text.length) {
      const index = text.indexOf(token, from);
      if (index < 0) break;
      contexts.push(text.slice(Math.max(0, index - before), index + after));
      from = index + token.length;
    }
  }
  return contexts.join('\n');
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

function jsonExampleAfter(text: string, heading: string): string {
  const section = text.indexOf(heading);
  if (section < 0) throw new Error(`Missing ${heading} in AGENT-INTERFACE.md`);
  const block = /```json\n([\s\S]*?)```/.exec(text.slice(section));
  if (block === null) {
    throw new Error(
      `Missing JSON block after ${heading} in AGENT-INTERFACE.md`,
    );
  }
  return block[1] ?? '';
}

function sectionAfter(
  text: string,
  heading: string,
  nextHeading = '\n## ',
): string {
  const start = text.indexOf(heading);
  if (start < 0) throw new Error(`Missing ${heading}`);
  const rest = text.slice(start + heading.length);
  const end = rest.indexOf(nextHeading);
  return normalized(end < 0 ? rest : rest.slice(0, end));
}

function bulletStarting(rawText: string, start: string): string {
  const index = rawText.indexOf(start);
  if (index < 0) throw new Error(`Missing ${start}`);
  const end = rawText.indexOf('\n- ', index + start.length);
  return normalized(end < 0 ? rawText.slice(index) : rawText.slice(index, end));
}

const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';

const raw = {
  readme: readText('README.md'),
  llms: readText('llms.txt'),
  docsReadme: readText('docs/README.md'),
  snippet: readText('docs/AGENT-SNIPPET.md'),
  pdf: readText('docs/PDF.md'),
  agent: readText('docs/AGENT-INTERFACE.md'),
  limitations: readText('docs/LIMITATIONS.md'),
  product: readText('docs/PRODUCT.md'),
  architecture: readText('docs/ARCHITECTURE.md'),
  design: readText('DESIGN.md'),
  i18n: readText('docs/I18N.md'),
  changelog: readText('docs/CHANGELOG.md'),
  backlog: readText('docs/BACKLOG.md'),
  adr: readText('docs/adr/0007-optional-pdf-engine.md'),
  glossary: readText('GLOSSARY.md'),
} as const;

const docs = Object.fromEntries(
  Object.entries(raw).map(([key, text]) => [key, normalized(text)]),
) as Record<keyof typeof raw, string>;

describe('PDF size warning help, docs and capabilities', () => {
  it('keeps the --max-size help line in the Options block and preserves all landed PDF flags', async () => {
    const help = await cli(['--help']);

    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const lines = help.stdout.split('\n');
    const optionsStart = lines.findIndex((line) => line === 'Options:');
    const helpEnd = lines.findIndex((line) => /^\s*-h, --help\b/.test(line));
    expect(optionsStart, 'Options block start').toBeGreaterThanOrEqual(0);
    expect(helpEnd, 'Options block end').toBeGreaterThan(optionsStart);

    const maxSizeEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--max-size\b/.test(line));
    expect(maxSizeEntries, '--max-size help line').toHaveLength(1);
    const maxSizeEntry = maxSizeEntries[0];
    expect(maxSizeEntry, '--max-size help line').toBeDefined();
    expect(maxSizeEntry?.index).toBeGreaterThan(optionsStart);
    expect(maxSizeEntry?.index).toBeLessThan(helpEnd);
    const maxSizeLine = maxSizeEntry?.line ?? '';
    expect(maxSizeLine).toMatch(/--max-size\s+<mb>/);
    expect(maxSizeLine).toMatch(/report/i);
    expect(maxSizeLine).toMatch(/\bPDF\b/i);
    expect(maxSizeLine).toMatch(/default\s+10/i);
    expect(maxSizeLine).toMatch(/(?:warn|exceed)/i);

    const siblingFlags = [
      '--pdf-format',
      '--pdf-paper',
      '--pdf-timeout',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-footer',
    ];
    const siblingIndexes = siblingFlags.map((flag) => {
      const entries = lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => new RegExp(`^\\s*${flag}\\b`).test(line));
      expect(entries, `${flag} help line`).toHaveLength(1);
      return entries[0]?.index ?? -1;
    });
    for (let index = 1; index < siblingIndexes.length; index += 1) {
      expect(
        siblingIndexes[index - 1],
        `${siblingFlags[index - 1]} before ${siblingFlags[index]}`,
      ).toBeLessThan(siblingIndexes[index] ?? -1);
    }

    expect(
      lines.filter((line) =>
        /^\s*--pdf-[a-z0-9-]*(?:size|max)[a-z0-9-]*\b/i.test(line),
      ),
      'no new PDF size flag line',
    ).toEqual([]);
    expect(
      lines.filter((line) =>
        /^\s*--(?:quiet|silent|no-warn(?:ing)?|disable-warn(?:ing)?)\b/i.test(
          line,
        ),
      ),
      'no quiet or disable flag line',
    ).toEqual([]);
  });

  it('keeps capabilities schema-1 byte-identical and documents reportWarnMb as shared', async () => {
    const run = await cli(['--capabilities']);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(capabilitiesJson());
    expect(jsonExampleAfter(raw.agent, '## Capabilities')).toBe(
      capabilitiesJson(),
    );
    expect(capabilitiesJson()).toContain('"reportWarnMb": 10');
    expect(capabilitiesJson()).not.toContain('--max-size');
    expect(capabilitiesJson()).not.toMatch(
      /pdf(?:Max|Size|Warn)|"(?:maxSizeMb|pdfSizeMb|pdfMaxSizeMb|pdfWarnMb)"/,
    );

    const warnProse = contextsFor(docs.agent, ['reportWarnMb'], 500, 1000);
    expect(warnProse).toMatch(/shared|both/i);
    expect(warnProse).toMatch(/report HTML/i);
    expect(warnProse).toMatch(/PDF (?:size )?warning|PDF warning/i);

    const rejected = await cli(['--capabilities', '--max-size', '5']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
  });

  it('documents the full PDF size warning contract in docs/PDF.md', () => {
    const pdf = docs.pdf;

    const threshold = contextsFor(pdf, ['--max-size'], 250, 1400);
    expect(threshold).toMatch(/report HTML/i);
    expect(threshold).toMatch(/\bPDF\b/);
    expect(threshold).toMatch(/shared|same|both/i);
    expect(threshold).toMatch(/default\s*(?:of\s*)?10\s*MB|10\s*MB\s+default/i);

    expect(pdf).toMatch(
      /strict(?:ly)?\s+(?:above|greater|exceed|larger|more)|strict\s+(?:byte\s+)?comparison|exact\s+byte\s+comparison|greater\s+than\s+(?:the\s+)?threshold|larger\s+than\s+(?:the\s+)?threshold|more\s+than\s+(?:the\s+)?threshold/i,
    );
    expect(pdf).toContain('1,048,577');
    expect(pdf).toMatch(/1\.0\s*MB/);
    expect(pdf).toMatch(/above\s+(?:the\s+)?1\s*MB\s+threshold/i);
    expect(pdf).toMatch(/one[- ]decimal|MiB/i);
    expect(pdf).toMatch(
      /tolkira: warning: PDF is [\s\S]{1,100}? MB, above the [\s\S]{1,60}? MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits\. Reduce scope or attachments, or use browser print for a filtered view\./i,
    );

    const warning = contextsFor(
      pdf,
      ['PDF size warning', 'PDF warning'],
      800,
      3500,
    );
    expect(warning).toMatch(/stderr/i);
    expect(warning).toMatch(/plain English|English/i);
    expect(warning).toMatch(/locale|languages?/i);
    expect(warning).toMatch(/report HTML/i);
    expect(warning).toMatch(/skipped[- ]attachment/i);
    expect(warning).toMatch(/after|before|then|follow/i);
    expect(warning).toMatch(/exit(?:\s+code)?/i);
    expect(warning).toMatch(/stdout/i);
    expect(warning).toMatch(/unchanged|identical|same|byte[- ]identical/i);
    expect(warning).toMatch(/\bbytes\b/i);
    expect(warning).toMatch(
      /(?:no|not|never|without|does not)[\s\S]{0,120}(?:(?:hard\s+)?cap(?:s|ped)?\b|abort|discard|compress(?:ion)?|rewrite|stream(?:ing)?)/i,
    );
    expect(pdf).toMatch(
      /(?:raise|raising|increase|increasing)[\s\S]{0,120}--max-size[\s\S]{0,160}(?:silenc|suppress|quiet)|--max-size[\s\S]{0,120}(?:silenc|suppress|quiet)/i,
    );

    const failures = contextsFor(pdf, ['email', 'history'], 250, 700);
    expect(failures).toMatch(/(?:fail|failure)/i);
    expect(failures).toMatch(/PDF (?:size )?warning|warning block/i);
    expect(failures).toMatch(
      /suppress|not (?:emitted|written|printed)|warning block/i,
    );

    const laterWrites = contextsFor(
      pdf,
      ['--ci-out', 'index', 'manifest'],
      250,
      500,
    );
    expect(laterWrites).toMatch(
      /warning block|after the warning|already emitted/i,
    );

    const api = contextsFor(pdf, ['renderPdf'], 500, 2000);
    expect(api).toMatch(/byteLength/);
    expect(api).toMatch(
      /without (?:a )?warning|does not warn|never warns|emits? no warning|no warning/i,
    );
    expect(api).toMatch(
      /(?:no|not|unchanged|adds no)[\s\S]{0,140}(?:option|field|PdfOptions)|PdfOptions[\s\S]{0,140}(?:unchanged|adds no|no new)/i,
    );

    expect(pdf).toContain('--pdf-paper');
    expect(pdf).toContain('--pdf-footer');
    expect(pdf).toMatch(/30\s*mm/);
    expect(pdf).toMatch(/12\s*mm/);
    expect(pdf).toContain('--pdf-header');
    expect(pdf).toContain('--pdf-page-numbers');
    expect(pdf).toContain('--pdf-format');
  });

  it('documents the PDF warning contract, ordering and current limits in docs/AGENT-INTERFACE.md', () => {
    const pdfSection = sectionAfter(raw.agent, '## PDF export');
    expect(pdfSection).toContain('--max-size');
    expect(pdfSection).toMatch(/PDF (?:size )?warning/i);
    expect(pdfSection).toMatch(/stderr/i);
    expect(pdfSection).toMatch(/plain English|English/i);
    expect(pdfSection).toMatch(/report HTML/i);
    expect(pdfSection).toMatch(/skipped[- ]attachment/i);
    expect(pdfSection).toMatch(/after|before|then|follow/i);
    expect(pdfSection).toMatch(
      /(?:email|history)[\s\S]{0,300}(?:fail|failure)[\s\S]{0,300}(?:suppress|warning block|not (?:emitted|written|printed))/i,
    );
    expect(pdfSection).toMatch(
      /(?:--ci-out|index|manifest)[\s\S]{0,400}(?:after|already|warning block)/i,
    );
    expect(pdfSection).toMatch(/renderPdf[\s\S]{0,600}(?:byteLength|bytes)/i);
    expect(pdfSection).toMatch(
      /does not warn|never warns|without (?:a )?warning|no warning/i,
    );
    expect(pdfSection).toContain('--pdf-paper');
    expect(pdfSection).toContain('--pdf-footer');

    const tableRow = raw.agent
      .split('\n')
      .find((line) => /^\|\s*size warning\s*\|/.test(line));
    expect(tableRow, 'AGENT-INTERFACE.md size warning row').toBeDefined();
    const cells = (tableRow ?? '')
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    const cliCell = cells.slice(1, -1).join(' ');
    const apiCell = cells.at(-1) ?? '';
    expect(cliCell).toMatch(/--max-size\s*<mb>/);
    expect(cliCell).toMatch(/default\s*10/);
    expect(cliCell).toMatch(/report HTML/i);
    expect(cliCell).toMatch(/\bPDF\b/);
    expect(apiCell).toContain('not applicable; the API returns HTML/PDF bytes');

    const currentLimits = sectionAfter(raw.agent, '## Current limits', '\n## ');
    expect(currentLimits).toContain('--pdf-paper');
    expect(currentLimits).toContain('--pdf-footer');
    expect(currentLimits).toMatch(
      /advisory[\s\S]{0,300}PDF|PDF (?:size )?warning[\s\S]{0,300}advisory/i,
    );
    expect(currentLimits).toMatch(/--max-size|10\s*MB/i);
    expect(currentLimits).toMatch(
      /no (?:hard )?cap|no streaming|API[\s\S]{0,100}(?:bytes|silent)|renderPdf[\s\S]{0,100}(?:bytes|silent)/i,
    );

    expect(docs.agent).toMatch(
      /(?:CLI )?warnings?[\s\S]{0,120}(?:stay|remain|are)\s+(?:plain\s+)?English|(?:plain\s+)?English[\s\S]{0,120}(?:CLI )?warnings?/i,
    );
    expect(docs.agent).toMatch(
      /--pdf-paper[\s\S]{0,400}requires[\s\S]{0,80}--pdf/i,
    );
    expect(docs.agent).toMatch(
      /--pdf-footer[\s\S]{0,400}requires[\s\S]{0,80}--pdf/i,
    );
  });

  it('covers limitations, product, architecture and i18n assignments', () => {
    const printRow = raw.limitations
      .split('\n')
      .find((line) => line.startsWith('| Print and PDF |'));
    expect(printRow, 'LIMITATIONS.md Print and PDF row').toBeDefined();
    expect(printRow).toContain('--max-size');
    expect(printRow).toMatch(/10\s*MB|default 10/i);
    expect(printRow).toMatch(/advisory/i);
    expect(printRow).toMatch(
      /strict(?:ly)?|greater than|larger than|exceed|above|exact byte|boundary/i,
    );
    expect(printRow).toMatch(/one[- ]decimal|MiB|1,048,577|1\.0\s*MB|round/i);
    expect(printRow).toMatch(/--pdf-paper/);
    expect(printRow).toMatch(/--pdf-footer/);
    expect(printRow).toMatch(/12\s*mm/);
    expect(printRow).toMatch(/30\s*mm|6\s*mm/);
    expect(printRow).toMatch(
      /(?:no|not|never|without)[^.]{0,100}(?:hard\s+cap|cap\b)/i,
    );
    expect(printRow).toMatch(
      /(?:no|not|never|without)[^.]{0,120}(?:stream(?:ing)?|abort|discard|compress(?:ion)?)/i,
    );
    expect(printRow).toMatch(/unchanged|identical|same|byte[- ]identical/i);
    expect(printRow).toMatch(
      /silent|does not warn|no warning|renderPdf[\s\S]{0,80}bytes/i,
    );
    expect(printRow).not.toContain('There is no separate PDF size cap');
    expect(printRow).not.toContain(
      'There is no print cap beyond the normal 10 MB size warning',
    );

    const earlyRow = raw.limitations
      .split('\n')
      .find((line) => line.startsWith('| Early input warning |'));
    expect(earlyRow, 'LIMITATIONS.md Early input warning row').toBeDefined();
    expect(earlyRow).toMatch(/50\s*MiB|52,428,800/);
    expect(earlyRow).toContain(
      'input files total 50.0 MB, at or above the 50 MB early-warning threshold',
    );
    expect(earlyRow).toMatch(
      /both warnings can appear in one run and measure different sets/i,
    );

    const productWarnings = sectionAfter(
      raw.product,
      '### Size warnings',
      '\n### ',
    );
    expect(productWarnings).toMatch(/--max-size/);
    expect(productWarnings).toMatch(/PDF (?:size )?warning|PDF/);
    expect(productWarnings).toMatch(/advisory/i);
    expect(productWarnings).toMatch(/10\s*MB|default 10/i);

    const productDeferred = sectionAfter(
      raw.product,
      '### Deferred and later',
      '\n### ',
    );
    expect(productDeferred).not.toMatch(/size cap\s*\(B-028\)/i);
    expect(productDeferred).toMatch(/B-028|PDF size warning|advisory/i);
    expect(productDeferred).toMatch(
      /(?:hard cap|abort|discard|streaming)[\s\S]{0,160}(?:unsupported|not supported|remain|outside|deferred)|(?:unsupported|not supported|remain|outside|deferred)[\s\S]{0,160}(?:hard cap|abort|discard|streaming)/i,
    );
    expect(productDeferred).toContain('--pdf-paper');
    expect(productDeferred).toContain('--pdf-footer');

    const architecturePdf = sectionAfter(
      raw.architecture,
      '### `src/pdf`',
      '\n### ',
    );
    expect(architecturePdf).toMatch(/advisory/i);
    expect(architecturePdf).toMatch(/--max-size|PDF (?:size )?warning/i);
    expect(architecturePdf).toContain('paper');
    expect(architecturePdf).toContain('footer');
    expect(architecturePdf).toContain('header');
    expect(architecturePdf).toContain('pageNumbers');
    expect(architecturePdf).toContain('timeoutMs');

    const architectureCli = sectionAfter(
      raw.architecture,
      '### `src/cli`',
      '\n### ',
    );
    expect(architectureCli).toContain('[--pdf-footer <text>]');
    expect(architectureCli).toMatch(
      /report HTML[\s\S]{0,400}(?:PDF (?:size )?warning|written PDF)|(?:PDF (?:size )?warning|written PDF)[\s\S]{0,400}report HTML/i,
    );
    expect(architectureCli).toMatch(/--max-size|10\s*MB/i);

    expect(docs.architecture).toMatch(/test\/cli\/pdf-size-warning\.test\.ts/);
    expect(docs.architecture).toMatch(
      /test\/pdf\/pdf-size-warning-api\.test\.ts/,
    );

    const i18n = contextsFor(
      docs.i18n,
      ['PDF/size warnings', 'PDF size warning', 'size warnings'],
      200,
      500,
    );
    expect(i18n).toMatch(/plain English|English/i);
    expect(i18n).toMatch(/\bMB\b/);
    expect(i18n).toMatch(/one[- ]decimal|round(?:ing)?/i);
    expect(i18n).toMatch(/client\.\*|client/i);
    expect(docs.i18n).toMatch(/no PDF-specific catalog key/i);
    expect(
      [...Object.keys(en), ...Object.keys(de)].filter((key) =>
        /pdf.*(?:size|warn)|(?:size|warn).*pdf/i.test(key),
      ),
    ).toEqual([]);
  });

  it('covers README, llms, docs map and agent snippet summaries', () => {
    const limits = contextsFor(docs.readme, ['Limits:'], 100, 300);
    expect(limits).toMatch(/10\s*MB/);
    expect(limits).toMatch(/report/i);
    expect(limits).toMatch(/\bPDF\b/);
    expect(limits).toMatch(/warning/i);

    const readmePdf = sectionAfter(
      raw.readme,
      '### PDF file with `--pdf`',
      '\n## ',
    );
    expect(readmePdf).toMatch(/--max-size/);
    expect(readmePdf).toMatch(/default 10|10\s*MB/i);
    expect(readmePdf).toMatch(/advisory/i);
    expect(readmePdf).toMatch(/no (?:hard )?cap|no (?:streaming|stream)/i);
    expect(readmePdf).toMatch(
      /API[\s\S]{0,160}(?:bytes|silent|no warning)|renderPdf[\s\S]{0,160}(?:bytes|silent|no warning)/i,
    );
    expect(readmePdf).toContain('--pdf-format');
    expect(readmePdf).toContain('--pdf-paper');
    expect(readmePdf).toContain('--pdf-footer');
    expect(readmePdf).toContain('--pdf-header');
    expect(readmePdf).toContain('--pdf-page-numbers');
    expect(readmePdf).toContain('--pdf-timeout');

    const llmsPdfLink = bulletStarting(raw.llms, '- [PDF export]');
    expect(llmsPdfLink).toMatch(/advisory|--max-size|size warning/i);
    expect(llmsPdfLink).toMatch(/--pdf-paper/);
    expect(llmsPdfLink).toMatch(/--pdf-footer/);

    const llmsRule = bulletStarting(raw.llms, '- Add `--pdf report.pdf`');
    expect(llmsRule).toMatch(/--max-size/);
    expect(llmsRule).toMatch(/10\s*MB|default 10/i);
    expect(llmsRule).toMatch(/advisory|PDF (?:size )?warning/i);
    expect(llmsRule).toMatch(/no (?:hard )?cap|no (?:streaming|stream)/i);
    expect(llmsRule).toMatch(
      /API[\s\S]{0,160}(?:bytes|silent|no warning)|renderPdf[\s\S]{0,160}(?:bytes|silent|no warning)|silent API/i,
    );
    expect(llmsRule).toContain('--pdf-paper');
    expect(llmsRule).toContain('--pdf-footer');
    expect(llmsRule).toContain('--pdf-header');
    expect(llmsRule).toContain('--pdf-page-numbers');
    expect(llmsRule).toContain('--pdf-format');

    const docsReadmePdf = raw.docsReadme
      .split('\n')
      .find((line) => line.startsWith('- [PDF export]'));
    expect(docsReadmePdf, 'docs/README.md PDF entry').toBeDefined();
    expect(docsReadmePdf).toMatch(/advisory|--max-size|size warning/i);
    expect(docsReadmePdf).toMatch(/PDF/);
    for (const flag of [
      '--pdf-format',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
    ]) {
      expect(docsReadmePdf, flag).toContain(flag);
    }

    const snippetPdf = contextsFor(docs.snippet, ['Email and PDF:'], 0, 5000);
    expect(snippetPdf).toMatch(/--max-size/);
    expect(snippetPdf).toMatch(/10\s*MB|default 10/i);
    expect(snippetPdf).toMatch(/advisory|PDF (?:size )?warning/i);
    expect(snippetPdf).toMatch(/no (?:hard )?cap|no (?:streaming|stream)/i);
    expect(snippetPdf).toMatch(
      /API[\s\S]{0,160}(?:bytes|silent|no warning)|renderPdf[\s\S]{0,160}(?:bytes|silent|no warning)|silent API/i,
    );
    expect(snippetPdf).toContain('--pdf-paper');
    expect(snippetPdf).toContain('--pdf-footer');
    expect(snippetPdf).toContain('--pdf-header');
    expect(snippetPdf).toContain('--pdf-page-numbers');
  });

  it('covers glossary, design and ADR surfaces', () => {
    const glossaryMaxSize = contextsFor(
      docs.glossary,
      ['--max-size', 'PDF size warning'],
      350,
      650,
    );
    expect(docs.glossary).toMatch(/PDF size warning/i);
    expect(docs.glossary).toMatch(
      /post-render[\s\S]{0,400}(?:report HTML|report warning)[\s\S]{0,500}(?:PDF|written PDF)/i,
    );
    expect(glossaryMaxSize).toMatch(/report HTML/i);
    expect(glossaryMaxSize).toMatch(/PDF (?:size )?warning|written PDF/i);
    expect(glossaryMaxSize).toMatch(
      /(?:no|not|never|without)[^.]{0,80}(?:path|HTML)|path[- ]?free/i,
    );

    expect(docs.design).toContain('--max-size');
    const designWarning = contextsFor(docs.design, ['--max-size'], 400, 1000);
    expect(designWarning).toMatch(/advisory/i);
    expect(designWarning).toMatch(/\bPDF\b/);
    expect(designWarning).toMatch(/10\s*MB|default 10/i);
    expect(designWarning).toMatch(/unchanged|identical|same/i);
    expect(designWarning).toMatch(/bytes|options/i);
    expect(docs.design).toContain('--pdf-paper');
    expect(docs.design).toContain('--pdf-footer');
    expect(docs.design).toMatch(/12\s*mm/);

    expect(docs.adr).toMatch(/B-028/);
    const adrNote = contextsFor(docs.adr, ['B-028'], 350, 700);
    expect(adrNote).toMatch(/advisory|PDF (?:size )?warning|--max-size/i);
    expect(docs.adr).toMatch(/--max-size|shared threshold|10\s*MB/i);
    expect(adrNote).toMatch(
      /(?:no|not|without|unchanged|does not)[\s\S]{0,160}(?:engine|flag|API|PdfOptions)|(?:engine|flag|API|PdfOptions)[\s\S]{0,160}(?:no change|unchanged)/i,
    );
    expect(docs.adr).toContain('B-030');
    expect(docs.adr).toContain('B-022');
    expect(docs.adr).toContain('--pdf-paper');
    expect(docs.adr).toContain('--pdf-footer');
  });

  it('records B-028 resolution, the changelog bullet and removes stale claims', () => {
    const b028Row = raw.backlog
      .split('\n')
      .find((line) => line.startsWith('| B-028 |'));
    expect(b028Row, 'BACKLOG.md B-028 row').toBeDefined();
    expect(b028Row).toMatch(/resolved|advisory/i);
    expect(b028Row).toMatch(/warning/i);

    const resolvedIndex = raw.backlog.indexOf('**B-028');
    expect(
      resolvedIndex,
      'BACKLOG.md resolved B-028 entry',
    ).toBeGreaterThanOrEqual(0);
    const resolvedEntry = normalized(
      raw.backlog.slice(resolvedIndex, resolvedIndex + 2000),
    );
    expect(resolvedEntry).toMatch(/resolved/i);
    expect(resolvedEntry).toMatch(/pdf-size-warning|advisory/i);
    expect(resolvedEntry).toMatch(/--max-size|PDF size warning/i);
    expect(resolvedEntry).toMatch(
      /(?:hard cap|abort|discard|streaming)[\s\S]{0,200}(?:unsupported|not supported|remain|outside)|(?:unsupported|not supported|remain|outside)[\s\S]{0,200}(?:hard cap|abort|discard|streaming)/i,
    );

    const pdfSlice = sectionAfter(
      raw.backlog,
      '**PDF slice (2026-11-20).**',
      '\n\n**',
    );
    expect(pdfSlice).toMatch(/B-028/);
    expect(pdfSlice).toMatch(/--max-size|PDF size warning|advisory/i);
    expect(pdfSlice).toMatch(
      /(?:hard cap|abort|discard|streaming)[\s\S]{0,200}(?:unsupported|not supported|remain|outside)|(?:unsupported|not supported|remain|outside)[\s\S]{0,200}(?:hard cap|abort|discard|streaming)/i,
    );
    expect(pdfSlice).toContain('--pdf-footer');
    expect(pdfSlice).toContain('--pdf-paper');
    expect(pdfSlice).toContain('B-022');
    expect(pdfSlice).toContain('B-030');

    const resolvedStart = raw.backlog.indexOf('## Resolved');
    expect(resolvedStart).toBeGreaterThanOrEqual(0);
    expect(raw.backlog.slice(resolvedStart)).toMatch(
      /B-022[\s\S]{0,500}resolved|B-030[\s\S]{0,500}resolved/i,
    );
    expect(docs.backlog).not.toMatch(/size cap\/streaming is B-028/i);
    expect(docs.backlog).not.toMatch(
      /Tagged PDF, a size cap and the Chromium OS sandbox are B-027, B-028/i,
    );

    const unreleasedStart = raw.changelog.indexOf('## [Unreleased]');
    expect(
      unreleasedStart,
      'docs/CHANGELOG.md [Unreleased] heading',
    ).toBeGreaterThanOrEqual(0);
    const unreleased =
      raw.changelog.slice(unreleasedStart).split(/\n## \[/)[0] ?? '';
    expect(unreleased).toMatch(/B-028|pdf-size-warning/i);
    expect(unreleased).toMatch(
      /PDF (?:size )?warning|--max-size|size warning/i,
    );
    expect(unreleased).toMatch(/--pdf-footer|B-022/i);

    const staleSurfaces: Array<[string, string]> = [
      ['docs/PDF.md', docs.pdf],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/PRODUCT.md', docs.product],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['docs/I18N.md', docs.i18n],
      ['README.md', docs.readme],
      ['llms.txt', docs.llms],
      ['docs/README.md', docs.docsReadme],
      ['docs/AGENT-SNIPPET.md', docs.snippet],
      ['GLOSSARY.md', docs.glossary],
      ['DESIGN.md', docs.design],
      ['docs/adr/0007-optional-pdf-engine.md', docs.adr],
      ['docs/BACKLOG.md', docs.backlog],
      ['docs/CHANGELOG.md [Unreleased]', normalized(unreleased)],
    ];
    const staleClaims: Array<[RegExp, string]> = [
      [
        /measures the report HTML, not the PDF file/i,
        'HTML-only measurement claim',
      ],
      [/10 MB report warning is not a PDF size cap/i, 'stale no-PDF-cap claim'],
      [/a PDF size cap is B-028/i, 'stale B-028 PDF size cap item'],
      [/size cap\/streaming is B-028/i, 'stale ADR size cap/streaming item'],
      [/There is no separate PDF size cap/i, 'stale no-separate-cap claim'],
      [
        /There is no print cap beyond the normal 10 MB size warning/i,
        'stale no-print-cap claim',
      ],
      [/a size cap \(B-028\)/i, 'stale open PRODUCT size-cap item'],
      [
        /Warns when the report HTML \(also on a PDF-only run\) exceeds 10 MB\./i,
        'stale HTML-only architecture warning wording',
      ],
      [
        /post-render `?--max-size`? warning measures the finished report and the loader/i,
        'stale glossary post-render wording',
      ],
      [
        /size warning (?:only|just) (?:measures|covers) (?:the )?report HTML, not/i,
        'HTML-only claim',
      ],
    ];
    for (const [name, text] of staleSurfaces) {
      for (const [pattern, label] of staleClaims) {
        expect(text, `${name}: ${label}`).not.toMatch(pattern);
      }
    }
  });
});
