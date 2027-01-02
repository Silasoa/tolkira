import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { en, de } from '../../src/i18n/catalogs.js';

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

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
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

const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  '371eeb787f781fe6208724b98808460c69bf463946358d1fa0e672d7b5a322fe';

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
  compatibility: readText('docs/COMPATIBILITY.md'),
  design: readText('DESIGN.md'),
  backlog: readText('docs/BACKLOG.md'),
  dropIn: readText('docs/DROP-IN-VALIDATION.md'),
  i18n: readText('docs/I18N.md'),
  adr: readText('docs/adr/0007-optional-pdf-engine.md'),
  glossary: readText('GLOSSARY.md'),
} as const;

const docs = Object.fromEntries(
  Object.entries(raw).map(([key, text]) => [key, normalized(text)]),
) as Record<keyof typeof raw, string>;

const surfacesRequiringFlag: Array<[string, string]> = [
  ['README.md', docs.readme],
  ['llms.txt', docs.llms],
  ['docs/README.md', docs.docsReadme],
  ['docs/AGENT-SNIPPET.md', docs.snippet],
  ['docs/PDF.md', docs.pdf],
  ['docs/AGENT-INTERFACE.md', docs.agent],
  ['docs/LIMITATIONS.md', docs.limitations],
  ['docs/PRODUCT.md', docs.product],
  ['docs/ARCHITECTURE.md', docs.architecture],
  ['docs/COMPATIBILITY.md', docs.compatibility],
  ['DESIGN.md', docs.design],
  ['docs/BACKLOG.md', docs.backlog],
  ['docs/adr/0007-optional-pdf-engine.md', docs.adr],
];

describe('PDF paper size help, docs and capabilities', () => {
  it('lists --pdf-paper immediately after --pdf-format in --help with the contract tokens', async () => {
    const help = await cli(['--help']);

    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const lines = help.stdout.split('\n');
    const formatIndex = lines.findIndex((line) =>
      /^\s*--pdf-format\b/.test(line),
    );
    const paperIndexes = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-paper\b/.test(line));
    expect(formatIndex, '--pdf-format help line').toBeGreaterThanOrEqual(0);
    expect(paperIndexes, '--pdf-paper help line').toHaveLength(1);
    const paperEntry = paperIndexes[0];
    expect(paperEntry, '--pdf-paper help line').toBeDefined();
    expect(paperEntry?.index, 'placement after --pdf-format').toBe(
      formatIndex + 1,
    );

    const line = paperEntry?.line ?? '';
    expect(line).toMatch(/--pdf-paper\s+<width>x<height>/);
    expect(line).toMatch(/millimet(?:re|er)s?/i);
    expect(line).toMatch(/30\s*(?:-|–|—|to)\s*5000/);
    expect(line).toMatch(/(?:two\s+decimals?|2\s+decimals?|two-decimal)/i);
    expect(line).toMatch(/100x150/);
    expect(line).toMatch(/--pdf(?!-)/);
    expect(line).toMatch(/--pdf-format/);
    expect(line).toMatch(
      /(?:not|cannot|without|instead of|exclud|conflict|mutually exclusive)/i,
    );
  });

  it('keeps --capabilities byte-identical to the measured baseline and rejects --pdf-paper', async () => {
    const clean = await cli(['--capabilities']);

    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(/pdf-paper|pdfPaper|\bpaper\b/i);

    const rejected = await cli(['--capabilities', '--pdf-paper', '100x150']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
    expect(rejected.stderr).toContain('Usage: tolkira');
  });

  it('documents the paper contract, mapping, orientation, limits, preferCSSPageSize, validation and taxonomy in PDF.md', () => {
    expect(docs.pdf).toContain('--pdf-paper');
    expect(docs.pdf).toMatch(
      /widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number/,
    );
    expect(docs.pdf).toMatch(/100x150/);
    expect(docs.pdf).toMatch(/100\.5x150\.25/);
    expect(docs.pdf).toMatch(/297x210/);
    expect(docs.pdf).toMatch(/custom paper/i);
    expect(docs.pdf).toMatch(/landscape/i);
    expect(docs.pdf).toMatch(/Chromium[- ]only/i);
    expect(docs.pdf).not.toMatch(/custom paper and landscape are not exposed/i);
    expect(docs.pdf).not.toMatch(/no custom paper/i);
    expect(docs.pdf).not.toMatch(/custom paper[^.\n]{0,80}is B-030/i);

    const paper = contextsFor(docs.pdf, ['--pdf-paper'], 800, 5000);
    expect(paper).toMatch(/--pdf-paper/);
    expect(paper).toMatch(/millimet/i);
    expect(paper).toMatch(/30/);
    expect(paper).toMatch(/5000/);
    expect(paper).toMatch(/(?:two\s+decimals?|2\s+decimals?|two-decimal)/i);
    expect(paper).toMatch(/exit 2|exits 2/i);
    expect(paper).toMatch(/--pdf-format/);
    expect(paper).toMatch(/cannot be combined|mutually exclusive|conflict/i);
    expect(paper).toMatch(/parse[- ]time|parseArgs|argument parsing/i);
    expect(paper).toMatch(/missing|ambiguous/i);
    expect(paper).toMatch(
      /parsePdfPaper|syntax[^.]{0,80}bounds|exact syntax|syntax and/i,
    );
    expect(paper).toMatch(/USAGE|planCli|stderr/i);
    expect(paper).toMatch(
      /width\s*[×x]\s*height|orientation|dimensions? (?:follow|determine|set|as given)/i,
    );
    expect(paper).toMatch(/landscape/i);
    expect(paper).toMatch(/narrow/i);
    expect(paper).toMatch(/wrap|clip/i);
    expect(paper).toMatch(/wider paper|browser print/i);
    expect(docs.pdf).toMatch(
      /--pdf-paper[\s\S]{0,400}(?:needs?|requires?)[\s\S]{0,100}--pdf(?!-)/i,
    );

    const css = contextsFor(docs.pdf, ['preferCSSPageSize'], 400, 600);
    expect(css).toMatch(/preferCSSPageSize/);
    expect(css).toMatch(
      /CSS\s+`?size`?|declared CSS|takes? priority|declares? no|no CSS page size/i,
    );

    const api = contextsFor(docs.pdf, ['widthMm'], 700, 1800);
    expect(api).toMatch(/\bpaper\b/);
    expect(api).toMatch(/heightMm/);
    expect(api).toMatch(/format/);
    expect(api).toMatch(
      /conflict|cannot be combined|combine|mutually exclusive/i,
    );
    expect(api).toMatch(/invalid|reject|throw/i);
    expect(api).toMatch(
      /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)|rejects?[^.]{0,80}launch/i,
    );

    const tableRow = raw.pdf
      .split('\n')
      .find((line) => /^\|\s*`?paper`?\s*\|/.test(line));
    expect(tableRow, 'PDF.md API table row for paper').toBeDefined();
    expect(tableRow).toMatch(/widthMm/);
    expect(tableRow).toMatch(/heightMm/);
    expect(tableRow).toMatch(/format|millimet|30|5000|custom/i);
  });

  it('documents the paper CLI/API contract, option table, modifier rule and limits in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--pdf-paper');
    expect(docs.agent).toMatch(
      /widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number/,
    );
    expect(docs.agent).toMatch(/custom paper/i);
    expect(docs.agent).toMatch(/landscape/i);
    expect(docs.agent).toMatch(/Chromium[- ]only/i);
    expect(docs.agent).not.toMatch(
      /custom paper and landscape are not exposed/i,
    );
    expect(docs.agent).not.toMatch(/no custom paper/i);

    const paper = contextsFor(docs.agent, ['--pdf-paper'], 800, 5000);
    expect(paper).toMatch(/millimet/i);
    expect(paper).toMatch(/30/);
    expect(paper).toMatch(/5000/);
    expect(paper).toMatch(/(?:two\s+decimals?|2\s+decimals?|two-decimal)/i);
    expect(paper).toMatch(/exit 2|exits 2/i);
    expect(paper).toMatch(/--pdf-format/);
    expect(paper).toMatch(/cannot be combined|mutually exclusive|conflict/i);
    expect(paper).toMatch(/parse[- ]time|parseArgs|argument parsing/i);
    expect(paper).toMatch(/missing|ambiguous/i);
    expect(paper).toMatch(
      /parsePdfPaper|syntax[^.]{0,80}bounds|exact syntax|syntax and/i,
    );
    expect(paper).toMatch(/USAGE|planCli|stderr/i);
    expect(paper).toMatch(
      /width\s*[×x]\s*height|orientation|dimensions? (?:follow|determine|set|as given)/i,
    );
    expect(paper).toMatch(/landscape/i);
    expect(paper).toMatch(/narrow/i);
    expect(paper).toMatch(/wrap|clip/i);
    expect(docs.agent).toMatch(
      /--pdf-paper[\s\S]{0,400}(?:needs?|requires?)[\s\S]{0,100}--pdf(?!-)/i,
    );

    const css = contextsFor(docs.agent, ['preferCSSPageSize'], 400, 700);
    expect(docs.agent).toContain('preferCSSPageSize');
    expect(css).toMatch(
      /CSS\s+`?size`?|declared CSS|takes? priority|declares? no|no CSS page size/i,
    );

    const api = contextsFor(docs.agent, ['widthMm'], 700, 1800);
    expect(api).toMatch(/\bpaper\b/);
    expect(api).toMatch(/heightMm/);
    expect(api).toMatch(/format/);
    expect(api).toMatch(
      /conflict|cannot be combined|combine|mutually exclusive/i,
    );
    expect(api).toMatch(/invalid|reject|throw/i);

    const tableRow = raw.agent
      .split('\n')
      .find((line) => /^\|\s*pdf\s*\|/.test(line));
    expect(tableRow, 'AGENT-INTERFACE.md PDF option table row').toBeDefined();
    expect(tableRow).toContain('--pdf-paper');
    expect(tableRow).toMatch(
      /renderPdf\(html,\s*\{\s*timeoutMs,\s*format,\s*paper,\s*header,\s*pageNumbers,\s*title,\s*footer\s*\}\)/,
    );

    const modifierRule = contextsFor(docs.agent, ['not enumerated'], 500, 500);
    expect(modifierRule).toMatch(/modifier|schema 1/i);
    expect(modifierRule).toContain('--pdf-paper');
  });

  it('updates every current-state docs surface and removes stale custom-paper claims', () => {
    for (const [name, text] of surfacesRequiringFlag) {
      expect(text, name).toContain('--pdf-paper');
    }

    expect(docs.pdf).not.toContain(
      'Custom paper and landscape are not exposed',
    );
    expect(docs.pdf).not.toContain('custom paper is B-030');
    expect(docs.pdf).toMatch(/custom paper/i);
    expect(docs.pdf).toMatch(/landscape/i);
    expect(docs.pdf).toMatch(/Chromium[- ]only/i);

    expect(docs.agent).not.toContain(
      'custom paper and landscape are not exposed',
    );
    expect(docs.agent).not.toContain('no custom paper');
    expect(docs.agent).toMatch(/custom paper/i);
    expect(docs.agent).toMatch(/landscape/i);
    expect(docs.agent).toMatch(/Chromium[- ]only/i);

    expect(docs.limitations).not.toMatch(/no custom paper/i);
    expect(docs.limitations).toMatch(/--pdf-paper/);
    expect(docs.limitations).toMatch(/narrow/i);
    expect(docs.limitations).toMatch(/wrap|clip/i);
    expect(docs.limitations).toMatch(/landscape/i);

    expect(docs.product).not.toMatch(
      /custom paper and custom footer text are not exposed/i,
    );
    expect(docs.product).not.toMatch(/custom paper\s*\(B-030\)/i);
    expect(docs.product).toMatch(/--pdf-paper/);
    expect(docs.product).toMatch(/landscape/i);

    expect(docs.architecture).not.toMatch(/no custom paper/i);
    expect(docs.architecture).toMatch(/--pdf-paper/);
    expect(docs.architecture).toMatch(/\bpaper\b/);
    expect(docs.architecture).toMatch(
      /widthMm|millimetres|width\s*[×x]\s*height/i,
    );
    expect(docs.architecture).toMatch(
      /cannot be combined|conflict|mutually exclusive/i,
    );
    expect(docs.architecture).toMatch(/landscape/i);
    expect(docs.architecture).toMatch(/narrow/i);
    expect(docs.architecture).toMatch(/preferCSSPageSize/);

    expect(docs.compatibility).not.toMatch(/no custom paper/i);
    expect(docs.compatibility).toMatch(/--pdf-paper/);

    expect(docs.snippet).not.toMatch(
      /has no CLI filter state, custom paper|custom paper, custom footer text/i,
    );
    expect(docs.snippet).toMatch(/--pdf-paper/);
    expect(docs.llms).not.toMatch(
      /has no CLI filter, custom paper|custom paper\s*(?:,|or)\s*custom footer/i,
    );
    expect(docs.llms).toMatch(/--pdf-paper/);
    expect(docs.readme).toMatch(/--pdf-paper/);
    expect(docs.docsReadme).toMatch(/--pdf-paper/);

    const designPaper = contextsFor(docs.design, ['--pdf-paper'], 500, 1800);
    expect(designPaper).toMatch(/landscape/i);
    expect(designPaper).toMatch(/narrow|wrap|clip/i);
    expect(docs.design).toMatch(/--pdf-paper/);

    expect(docs.backlog).not.toContain('Custom paper remains open under B-030');
    expect(docs.backlog).not.toContain(
      'a user still needs a custom paper size beyond A4/Letter',
    );
    expect(docs.backlog).toMatch(
      /B-030[\s\S]{0,500}--pdf-paper|--pdf-paper[\s\S]{0,500}B-030/i,
    );

    expect(docs.adr).not.toContain('custom paper is B-030');
    expect(docs.adr).toMatch(
      /--pdf-paper[\s\S]{0,500}(?:resolved|slice|opt-in)|(?:resolved|slice|opt-in)[\s\S]{0,500}--pdf-paper/i,
    );
  });

  it('keeps reviewed I18N, glossary and drop-in docs free of stale custom-paper claims and new PDF catalog keys', () => {
    expect(docs.i18n).toMatch(/no PDF[- ]?(?:specific )?catalog key/i);
    expect(
      Object.keys(en).filter((key) => /paper|widthMm|heightMm/i.test(key)),
    ).toEqual([]);
    expect(
      Object.keys(de).filter((key) => /paper|widthMm|heightMm/i.test(key)),
    ).toEqual([]);

    expect(docs.glossary).not.toMatch(
      /no custom paper|custom paper.*not exposed/i,
    );
    expect(docs.dropIn).not.toMatch(
      /no custom paper|custom paper and landscape are not exposed/i,
    );
  });
});
