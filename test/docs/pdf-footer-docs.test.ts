import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { capabilitiesJson } from '../../src/cli/capabilities.js';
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

const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  'fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28';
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
  dropIn: readText('docs/DROP-IN-VALIDATION.md'),
  compatibility: readText('docs/COMPATIBILITY.md'),
  security: readText('SECURITY.md'),
  ci: readText('docs/CI.md'),
  design: readText('DESIGN.md'),
  changelog: readText('docs/CHANGELOG.md'),
  backlog: readText('docs/BACKLOG.md'),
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
  ['docs/DROP-IN-VALIDATION.md', docs.dropIn],
  ['docs/COMPATIBILITY.md', docs.compatibility],
  ['DESIGN.md', docs.design],
  ['docs/CI.md', docs.ci],
];

describe('PDF footer text help, docs and capabilities', () => {
  it('lists --pdf-footer in --help while keeping --pdf-paper immediately after --pdf-format', async () => {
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
    expect(paperIndexes[0]?.index, '--pdf-paper placement').toBe(
      formatIndex + 1,
    );

    const footerIndexes = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-footer\b/.test(line));
    expect(footerIndexes, '--pdf-footer help line').toHaveLength(1);
    const footerLine = footerIndexes[0]?.line ?? '';
    expect(footerLine).toMatch(/--pdf-footer\s+<text>/);
    expect(footerLine).toMatch(/footer/i);
    expect(footerLine).toMatch(/text/i);
    expect(footerLine).toMatch(/default|off|opt-in/i);
    expect(footerLine).toMatch(/--pdf(?!-)/);
  });

  it('keeps --capabilities byte-identical, rejects --pdf-footer and matches the AGENT-INTERFACE JSON block', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(
      /pdf-footer|pdfFooter|\bfooter\b|"modifiers"/i,
    );

    const capabilities = capabilitiesJson();
    expect(capabilities).not.toMatch(/pdf-footer|pdfFooter|\bfooter\b/i);
    expect(jsonExampleAfter(raw.agent, '## Capabilities')).toBe(capabilities);

    for (const argv of [
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--pdf-footer='],
    ]) {
      const rejected = await cli(argv);
      expect(rejected.code).toBe(2);
      expect(rejected.stdout).toBe('');
      expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
      expect(rejected.stderr).toContain('Usage: tolkira');
      expect(rejected.stderr).not.toMatch(/Unknown option/i);
    }
  });

  it('documents the full footer contract in docs/PDF.md and preserves the landed paper contract', () => {
    expect(docs.pdf).toContain('--pdf-footer');
    expect(docs.pdf).toMatch(/--pdf-footer\s+<text>/);
    expect(docs.pdf).toMatch(/--pdf-footer\s+["']?Confidential/i);
    expect(docs.pdf).toMatch(
      /--pdf-footer[\s\S]{0,900}(?:needs?|requires?)[\s\S]{0,150}--pdf(?!-)/i,
    );
    const api = contextsFor(docs.pdf, ['PdfOptions'], 600, 2200);
    expect(api).toMatch(/footer/);
    expect(api).toMatch(/string/i);
    expect(api).toMatch(/invalid|reject|throw/i);

    const footer = contextsFor(
      docs.pdf,
      ['--pdf-footer', 'footer text', 'custom footer'],
      1200,
      6000,
    );
    expect(footer).toMatch(/default|off by default|opt-in/i);
    expect(footer).toMatch(/exit 2|exits 2|usage error/i);
    expect(footer).toMatch(/sanit|strip/i);
    expect(footer).toMatch(/ANSI|OSC|control/i);
    expect(footer).toMatch(/bidi/i);
    expect(footer).toMatch(/200/);
    expect(footer).toMatch(/code points?|code-point|characters?/i);
    expect(footer).toMatch(/ellipsis|…/i);
    expect(footer).toMatch(/escap/i);
    expect(footer).toMatch(/inert|inject|markup/i);
    expect(footer).toMatch(/literal/i);
    expect(footer).toMatch(/placeholder/i);
    expect(footer).toMatch(/page numbers|page-number/i);
    expect(footer).toMatch(/left/i);
    expect(footer).toMatch(/right/i);
    expect(docs.pdf).toContain('pageNumber');
    expect(docs.pdf).toContain('totalPages');
    expect(footer).toMatch(/unchanged|identical|same/i);
    expect(footer).toMatch(/empty|whitespace|sanitized-empty/i);
    expect(footer).toMatch(/\boff\b|no footer/i);
    expect(footer).toMatch(/URL/i);
    expect(footer).toMatch(/date/i);
    expect(footer).toMatch(/path/i);
    expect(footer).toMatch(/title/i);
    expect(footer).toMatch(/locale|languages?/i);
    expect(footer).toMatch(/bytes|print options|displayHeaderFooter/i);
    expect(footer).toMatch(/wrap|clip/i);
    expect(footer).toMatch(/narrow/i);
    expect(docs.pdf).toMatch(/30\s*mm|6\s*mm|30x150/i);
    expect(footer).toMatch(/long|wide/i);
    expect(footer).toMatch(
      /accepted (?:limit|cosmetic|trade-off)|not a guarantee|does not guarantee|may wrap|may clip/i,
    );
    expect(docs.pdf).toMatch(/not byte-deterministic|not byte-identical/i);

    const tableRow = raw.pdf
      .split('\n')
      .find((line) => /^\|\s*`?footer`?\s*\|/.test(line));
    expect(tableRow, 'PDF.md API table row for footer').toBeDefined();
    expect(tableRow).toMatch(/footer/i);
    expect(tableRow).toMatch(/string|literal|off/i);

    expect(docs.pdf).toContain('--pdf-paper');
    expect(docs.pdf).toMatch(
      /widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number/,
    );
    expect(docs.pdf).toMatch(/100x150/);
    expect(docs.pdf).toMatch(/100\.5x150\.25/);
    expect(docs.pdf).toMatch(/297x210/);
    const paper = contextsFor(docs.pdf, ['--pdf-paper'], 800, 5000);
    expect(paper).toMatch(/millimet/i);
    expect(paper).toMatch(/30/);
    expect(paper).toMatch(/5000/);
    expect(paper).toMatch(/(?:two\s+decimals?|2\s+decimals?|two-decimal)/i);
    expect(paper).toMatch(/exit 2|exits 2/i);
    expect(paper).toMatch(/--pdf-format/);
    expect(paper).toMatch(/cannot be combined|mutually exclusive|conflict/i);
    expect(paper).toMatch(
      /width\s*[×x]\s*height|orientation|dimensions? (?:follow|determine|set|as given)/i,
    );
    expect(paper).toMatch(/landscape/i);
    expect(paper).toMatch(/narrow/i);
    expect(paper).toMatch(/wrap|clip/i);
  });

  it('documents the footer CLI/API contract, option table and modifier prose in docs/AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--pdf-footer');
    expect(docs.agent).toMatch(/--pdf-footer\s+<text>/);
    expect(docs.agent).toMatch(
      /--pdf-footer[\s\S]{0,900}(?:needs?|requires?)[\s\S]{0,150}--pdf(?!-)/i,
    );

    const footer = contextsFor(
      docs.agent,
      ['--pdf-footer', 'footer text', 'custom footer'],
      1200,
      6000,
    );
    expect(footer).toMatch(/default|off by default|opt-in/i);
    expect(footer).toMatch(/exit 2|exits 2|usage error/i);
    expect(footer).toMatch(/sanit|strip/i);
    expect(footer).toMatch(/control|bidi/i);
    expect(footer).toMatch(/200/);
    expect(footer).toMatch(/code points?|characters?/i);
    expect(footer).toMatch(/ellipsis|…/i);
    expect(footer).toMatch(/escap/i);
    expect(footer).toMatch(/literal/i);
    expect(footer).toMatch(/placeholder|not expand|no .*expansion/i);
    expect(docs.agent).toContain('pageNumber');
    expect(docs.agent).toContain('totalPages');
    expect(footer).toMatch(/left|right|flex/i);
    expect(footer).toMatch(/unchanged|identical|same/i);
    expect(footer).toMatch(/empty|whitespace|sanitized-empty/i);
    expect(footer).toMatch(/URL/i);
    expect(footer).toMatch(/date/i);
    expect(footer).toMatch(/path/i);
    expect(footer).toMatch(/title/i);
    expect(footer).toMatch(
      /language-neutral|language neutral|locale-independent|locale/i,
    );

    const api = contextsFor(docs.agent, ['PdfOptions'], 600, 3200);
    expect(api).toMatch(/footer/);
    expect(api).toMatch(/string/i);
    expect(api).toMatch(/invalid|reject|throw/i);
    expect(api).toMatch(
      /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)/i,
    );

    const tableRow = raw.agent
      .split('\n')
      .find((line) => /^\|\s*pdf\s*\|/.test(line));
    expect(tableRow, 'AGENT-INTERFACE.md PDF option table row').toBeDefined();
    expect(tableRow).toContain('--pdf-footer');
    expect(tableRow).toContain('--pdf-paper');
    expect(tableRow).toMatch(/renderPdf\(html,\s*\{[^}]*\bfooter\b[^}]*\}\)/);

    const modifierRule = contextsFor(docs.agent, ['not enumerated'], 600, 900);
    expect(modifierRule).toMatch(/modifier|schema 1/i);
    expect(modifierRule).toContain('--pdf-paper');
    expect(modifierRule).toContain('--pdf-footer');

    expect(docs.agent).toContain('--pdf-paper');
    const paper = contextsFor(docs.agent, ['--pdf-paper'], 800, 5000);
    expect(paper).toMatch(/millimet/i);
    expect(paper).toMatch(/30/);
    expect(paper).toMatch(/5000/);
    expect(paper).toMatch(/(?:two\s+decimals?|2\s+decimals?|two-decimal)/i);
    expect(paper).toMatch(/cannot be combined|mutually exclusive|conflict/i);
    expect(paper).toMatch(
      /width\s*[×x]\s*height|orientation|dimensions? (?:follow|determine|set|as given)/i,
    );
    expect(paper).toMatch(/landscape/i);
    expect(paper).toMatch(/narrow/i);
    expect(paper).toMatch(/wrap|clip/i);
  });

  it('updates every canonical current-doc surface and removes stale custom-footer wording', () => {
    for (const [name, text] of surfacesRequiringFlag) {
      expect(text, name).toContain('--pdf-footer');
    }
    for (const [name, text] of surfacesRequiringFlag) {
      if (name === 'docs/PDF.md' || name === 'docs/AGENT-INTERFACE.md')
        continue;
      expect(text, name).toMatch(/--pdf-paper/);
    }

    expect(docs.readme).toMatch(/--pdf-paper/);
    expect(docs.llms).toMatch(/--pdf-paper/);
    expect(docs.docsReadme).toMatch(/--pdf-paper/);
    expect(docs.snippet).toMatch(/--pdf-paper/);
    expect(docs.ci).toMatch(/--pdf-paper/);
    expect(docs.compatibility).toMatch(/--pdf-paper/);
    expect(docs.design).toMatch(/--pdf-paper/);
    expect(docs.product).toMatch(/--pdf-paper/);
    expect(docs.architecture).toMatch(/--pdf-paper/);
    expect(docs.adr).toMatch(/--pdf-paper/);
    expect(docs.backlog).toMatch(/--pdf-paper/);

    const staleSurfaces: Array<[string, string]> = [
      ['docs/PDF.md', docs.pdf],
      ['docs/AGENT-INTERFACE.md', docs.agent],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['docs/PRODUCT.md', docs.product],
      ['docs/ARCHITECTURE.md', docs.architecture],
      ['docs/DROP-IN-VALIDATION.md', docs.dropIn],
      ['docs/COMPATIBILITY.md', docs.compatibility],
      ['README.md', docs.readme],
      ['llms.txt', docs.llms],
      ['docs/README.md', docs.docsReadme],
      ['docs/AGENT-SNIPPET.md', docs.snippet],
      ['DESIGN.md', docs.design],
      ['docs/CI.md', docs.ci],
      ['SECURITY.md', docs.security],
      ['docs/adr/0007-optional-pdf-engine.md', docs.adr],
      ['docs/BACKLOG.md', docs.backlog],
    ];
    for (const [name, text] of staleSurfaces) {
      expect(text, name).not.toMatch(/custom footer text is not exposed/i);
      expect(text, name).not.toMatch(
        /custom (?:print )?footer text[^.\n|;]{0,160}(?:not exposed|remains? (?:absent|deferred|open)|remain (?:absent|deferred|open))/i,
      );
    }
    expect(docs.llms).not.toMatch(/no CLI filter or custom footer text/i);
    expect(docs.llms).not.toMatch(/no CLI filter, custom footer text/i);
    expect(docs.snippet).not.toMatch(
      /no CLI filter state, custom footer text/i,
    );
    expect(docs.snippet).not.toMatch(/custom footer text,\s*video\/audio/i);
    expect(docs.agent).not.toMatch(/no custom footer text\s*,/i);
    expect(docs.compatibility).not.toMatch(
      /custom footer text or a named landscape option are not exposed/i,
    );
    expect(docs.pdf).not.toContain('Custom footer text is not exposed');
    expect(docs.pdf).not.toMatch(
      /Custom footer text is not exposed and remains open/i,
    );
    expect(docs.limitations).not.toMatch(
      /custom footer text[^.\n|;]{0,160}remain absent/i,
    );
    expect(docs.product).not.toMatch(/Custom footer text is not exposed/i);

    const deferredProduct =
      raw.product.slice(raw.product.indexOf('### Deferred and later')) ?? '';
    expect(deferredProduct).not.toMatch(/B-022|custom (?:print )?footer text/i);

    const limitationsRow = raw.limitations
      .split('\n')
      .find((line) => line.startsWith('| Print and PDF |'));
    expect(limitationsRow, 'LIMITATIONS.md Print and PDF row').toBeDefined();
    expect(limitationsRow).toContain('--pdf-footer');
    expect(limitationsRow).toMatch(/footer/i);
    expect(limitationsRow).toMatch(/wrap|clip/i);
    expect(limitationsRow).toMatch(/narrow/i);
    expect(limitationsRow).toMatch(/accepted|limit/i);
    expect(limitationsRow).toContain('--pdf-paper');
    expect(limitationsRow).toMatch(/30/);
    expect(limitationsRow).toMatch(/5000/);
    expect(limitationsRow).not.toMatch(
      /custom footer text[^.\n|;]{0,160}remain absent/i,
    );

    const security = contextsFor(
      docs.security,
      ['--pdf-footer', 'PdfOptions.footer', 'footer text'],
      700,
      1200,
    );
    expect(security).toMatch(/footer/i);
    expect(security).toMatch(/sanit|escap/i);
    expect(security).toMatch(
      /no network|network request|offline|URL|date|path/i,
    );

    expect(docs.adr).toMatch(/slice 1/i);
    expect(docs.adr).toMatch(/B-030/);
    expect(docs.adr).not.toMatch(/custom footer text remains under B-022/i);
    expect(docs.adr).toMatch(
      /B-022[\s\S]{0,900}(?:--pdf-footer|pdf-footer-text|PdfOptions\.footer)|(?:--pdf-footer|pdf-footer-text|PdfOptions\.footer)[\s\S]{0,900}B-022/i,
    );

    expect(docs.backlog).not.toMatch(
      /custom footer text remains open under B-022/i,
    );
    expect(docs.backlog).not.toMatch(
      /custom (?:print )?footer text[^.\n|]{0,140}(?:remains? open|is open|remains? deferred)/i,
    );
    expect(docs.backlog).toMatch(
      /B-022[\s\S]{0,1800}(?:pdf-footer-text|--pdf-footer|PdfOptions\.footer)|(?:pdf-footer-text|--pdf-footer|PdfOptions\.footer)[\s\S]{0,1800}B-022/i,
    );
    expect(docs.backlog).toMatch(/B-030[\s\S]{0,800}--pdf-paper/i);
    expect(docs.backlog).toMatch(/B-030[\s\S]{0,500}resolved/i);

    const unreleasedStart = raw.changelog.indexOf('## [Unreleased]');
    expect(
      unreleasedStart,
      'docs/CHANGELOG.md [Unreleased] heading',
    ).toBeGreaterThanOrEqual(0);
    const unreleased =
      raw.changelog.slice(unreleasedStart).split(/\n## \[/)[0] ?? '';
    expect(unreleased).toMatch(/--pdf-footer|footer text|PdfOptions\.footer/i);
    expect(unreleased).toMatch(/B-022|pdf-footer-text|PDF footer/i);
  });

  it('keeps the src/cli synopsis, footer contract and test map current in docs/ARCHITECTURE.md', () => {
    const cliStart = raw.architecture.indexOf('### `src/cli`');
    expect(cliStart, 'ARCHITECTURE src/cli section').toBeGreaterThanOrEqual(0);
    const cliSection = normalized(
      raw.architecture.slice(cliStart).split(/\n### /)[0] ?? '',
    );
    const autoIndex = cliSection.indexOf('Auto-detects');
    expect(autoIndex, 'ARCHITECTURE src/cli contract').toBeGreaterThan(0);
    const synopsis = cliSection.slice(0, autoIndex);
    expect(synopsis).toContain('[--pdf-footer <text>]');
    expect(synopsis).toMatch(
      /\[--pdf-format a4\|letter\] \[--pdf-paper <width>x<height>\] \[--pdf-timeout <ms>\] \[--pdf-header\] \[--pdf-page-numbers\] \[--pdf-footer <text>\]/,
    );

    const contract = cliSection.slice(autoIndex);
    expect(contract).toContain('--pdf-footer requires --pdf');
    expect(contract).toMatch(
      /--pdf-footer[\s\S]{0,1200}parseArgs[\s\S]{0,600}exit 2|--pdf-footer[\s\S]{0,1200}exit 2[\s\S]{0,600}parseArgs/,
    );
    expect(contract).toContain('pdfFooter');
    expect(contract).toContain('{ footer }');
    expect(contract).toMatch(/sanitized-empty[\s\S]{0,200}(?:off|footer off)/i);
    expect(contract).toMatch(
      /--pdf-footer[\s\S]{0,1200}capabilities[\s\S]{0,300}reject/i,
    );

    const testingStart = raw.architecture.indexOf('## Testing');
    const toolchainStart = raw.architecture.indexOf('## Toolchain');
    expect(testingStart, 'ARCHITECTURE Testing section').toBeGreaterThanOrEqual(
      0,
    );
    expect(toolchainStart).toBeGreaterThan(testingStart);
    const testMap = normalized(
      raw.architecture.slice(testingStart, toolchainStart),
    );
    expect(testMap).toContain('test/pdf/pdf-footer.test.ts');
    expect(testMap).toContain('test/cli/pdf-footer-cli.test.ts');
    expect(testMap).toContain('test/e2e/pdf-footer.spec.ts');
    expect(testMap).toContain('--pdf-footer');
    expect(testMap).toContain('test/pdf/pdf-paper.test.ts');
    expect(testMap).toContain('test/cli/pdf-paper-cli.test.ts');
    expect(testMap).toContain('test/e2e/pdf-paper.spec.ts');
    expect(testMap).toContain('--pdf-paper');
    expect(testMap).toContain('test/pdf/pdf-header-s18.test.ts');
    expect(testMap).toContain('test/cli/pdf-header-cli-s18.test.ts');
    expect(testMap).toContain('test/e2e/pdf.spec.ts');
  });

  it('records the footer host rows and current re-check in docs/DROP-IN-VALIDATION.md without stale footer claims', () => {
    const checkIndex = raw.dropIn.indexOf('## PDF footer text host-row check');
    const recheckIndex = raw.dropIn.indexOf(
      '## PDF footer text host-row re-check',
    );
    expect(
      checkIndex,
      'DROP-IN PDF footer host-row check heading',
    ).toBeGreaterThanOrEqual(0);
    expect(
      recheckIndex,
      'DROP-IN PDF footer host-row re-check heading',
    ).toBeGreaterThan(checkIndex);
    const sections = [
      ['pre-inset host row', checkIndex],
      ['current inset re-check', recheckIndex],
    ] as const;
    for (const [name, index] of sections) {
      const section = normalized(
        raw.dropIn.slice(index).split(/\n## /)[0] ?? '',
      );
      expect(section, name).toContain('pdf-footer-text');
      expect(section, name).toContain('--pdf-footer');
      expect(section, name).toContain('PdfOptions.footer');
      expect(section, name).toContain('--pdf-header');
      expect(section, name).toContain('--pdf-page-numbers');
      expect(section, name).toContain('--pdf-paper');
      expect(section, name).toContain('B-022');
      expect(section, name).toMatch(/Pass\b/);
      expect(section, name).not.toMatch(
        /custom (?:print )?footer text[^.\n|]{0,160}(?:absent|not exposed|deferred|open)/i,
      );
    }
    const current = normalized(
      raw.dropIn.slice(recheckIndex).split(/\n## /)[0] ?? '',
    );
    expect(current).toContain('12 mm');
    expect(current).toContain('11.997');
  });

  it('keeps reviewed I18N, glossary and drop-in docs free of stale footer claims and adds no PDF catalog key', () => {
    expect(docs.i18n).toMatch(/no PDF[- ]?(?:specific )?catalog key/i);
    expect(docs.i18n).not.toMatch(
      /custom (?:print )?footer text[^.\n|]{0,140}(?:absent|not exposed|deferred|open)/i,
    );
    for (const catalog of [en, de]) {
      expect(Object.keys(catalog).filter((key) => /pdf/i.test(key))).toEqual(
        [],
      );
      expect(
        Object.keys(catalog).filter((key) =>
          /pdfFooter|footerText|pageNumber|totalPages/i.test(key),
        ),
      ).toEqual([]);
    }
    expect(docs.glossary).not.toMatch(
      /no custom footer text|custom (?:print )?footer text[^.\n|]{0,120}(?:absent|not exposed|deferred|open)/i,
    );
  });
});
