import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { capabilitiesJson } from '../../src/cli/capabilities.js';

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

function expectPatterns(
  text: string,
  patterns: Array<[RegExp, string]>,
  label = '',
): void {
  for (const [pattern, name] of patterns) {
    expect(text, label ? `${label}: ${name}` : name).toMatch(pattern);
  }
}

function expectContainsAll(text: string, values: string[]): void {
  for (const value of values) expect(text, value).toContain(value);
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

const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  '6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0';
const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';

const NO_COMPLIANCE =
  /no[^.]{0,120}(?:compliance claim|certification|compliance)|not (?:a |an )?[^.]{0,90}(?:compliance claim|certified|compliant|certification)|not (?:PDF\/UA|WCAG|accessibility)[^.]{0,100}(?:claim|compliant|certified)|does not claim/i;
const MANUAL_VALIDATION =
  /manual[^.]{0,180}(?:reading[- ]order|screen[- ]reader|validat)|(?:reading[- ]order|screen[- ]reader)[^.]{0,180}manual/i;
const NO_GUARANTEE =
  /not (?:guarantee|guaranteed|claim)|no guarantee|does not guarantee|without guarantee/i;
const NOT_REMEDIATED =
  /report HTML[^.]{0,140}(?:not (?:automatically )?remediat|is not remediat|stays? unremediat|remains? unremediat)|no report[- ]HTML[^.]{0,100}remediat|does not (?:remediate|repair) (?:the )?report HTML/i;
const RUNTIME_DETECTION =
  /not (?:runtime[- ])?detected|does not (?:parse|validate|detect)|accept(?:s|ing)?[^.]{0,120}ignor|ignoring[^.]{0,120}tagged/i;

const raw = {
  readme: readText('README.md'),
  llms: readText('llms.txt'),
  docsReadme: readText('docs/README.md'),
  snippet: readText('docs/AGENT-SNIPPET.md'),
  pdf: readText('docs/PDF.md'),
  agent: readText('docs/AGENT-INTERFACE.md'),
  ci: readText('docs/CI.md'),
  compatibility: readText('docs/COMPATIBILITY.md'),
  limitations: readText('docs/LIMITATIONS.md'),
  product: readText('docs/PRODUCT.md'),
  architecture: readText('docs/ARCHITECTURE.md'),
  design: readText('DESIGN.md'),
  backlog: readText('docs/BACKLOG.md'),
  dropIn: readText('docs/DROP-IN-VALIDATION.md'),
  adr: readText('docs/adr/0007-optional-pdf-engine.md'),
  security: readText('SECURITY.md'),
  i18n: readText('docs/I18N.md'),
  glossary: readText('GLOSSARY.md'),
  changelog: readText('docs/CHANGELOG.md'),
  packageJson: readText('package.json'),
} as const;

const docs = Object.fromEntries(
  Object.entries(raw).map(([key, text]) => [key, normalized(text)]),
) as Record<keyof typeof raw, string>;

const unreleasedStart = raw.changelog.indexOf('## [0.11.0]');
const unreleasedRaw =
  unreleasedStart < 0
    ? ''
    : (raw.changelog.slice(unreleasedStart).split(/\n## \[/)[0] ?? '');
const unreleased = normalized(unreleasedRaw);

const currentSurfaces: Array<[string, string]> = [
  ['README.md', docs.readme],
  ['llms.txt', docs.llms],
  ['docs/README.md', docs.docsReadme],
  ['docs/AGENT-SNIPPET.md', docs.snippet],
  ['docs/PDF.md', docs.pdf],
  ['docs/AGENT-INTERFACE.md', docs.agent],
  ['docs/CI.md', docs.ci],
  ['docs/COMPATIBILITY.md', docs.compatibility],
  ['docs/LIMITATIONS.md', docs.limitations],
  ['docs/PRODUCT.md', docs.product],
  ['docs/ARCHITECTURE.md', docs.architecture],
  ['docs/I18N.md', docs.i18n],
  ['DESIGN.md', docs.design],
  ['docs/adr/0007-optional-pdf-engine.md', docs.adr],
  ['docs/BACKLOG.md', docs.backlog],
  ['docs/DROP-IN-VALIDATION.md', docs.dropIn],
  ['SECURITY.md', docs.security],
  ['GLOSSARY.md', docs.glossary],
  ['docs/CHANGELOG.md [0.11.0]', unreleased],
];

const surfacesRequiringFlag: Array<[string, string]> = currentSurfaces.filter(
  ([name]) =>
    !name.endsWith('I18N.md') &&
    !name.endsWith('GLOSSARY.md') &&
    !name.endsWith('SECURITY.md') &&
    !name.endsWith('DROP-IN-VALIDATION.md'),
);

describe('PDF tagged help and capabilities', () => {
  it('lists --pdf-tagged in --help and bare usage with short-line tokens after landed PDF flags', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const lines = help.stdout.split('\n');
    const landed = [
      '--pdf-format',
      '--pdf-paper',
      '--pdf-timeout',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-footer',
      '--pdf-sandbox',
    ];
    const landedIndexes = landed.map((flag) => {
      const entries = lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => new RegExp(`^\\s*${flag}\\b`).test(line));
      expect(entries, `${flag} help line`).toHaveLength(1);
      return entries[0]?.index ?? -1;
    });
    for (let index = 1; index < landedIndexes.length; index += 1) {
      expect(
        landedIndexes[index - 1],
        `${landed[index - 1]} before ${landed[index]}`,
      ).toBeLessThan(landedIndexes[index] ?? -1);
    }
    expectPatterns(help.stdout, [
      [
        /--pdf-format <a4\|letter>\s+PDF paper format, exact lowercase \(default a4\); needs --pdf/,
        'landed --pdf-format line',
      ],
      [
        /--pdf-paper <width>x<height>\s+Custom PDF paper in millimetres \(30-5000 each, up to 2 decimals, e\.g\. 100x150\); needs --pdf, not --pdf-format/,
        'landed --pdf-paper line',
      ],
      [
        /--pdf-footer <text>\s+Print custom literal footer text in the PDF; off by default, needs --pdf/,
        'landed --pdf-footer line',
      ],
      [
        /--pdf-sandbox\s+Launch Chromium with the OS sandbox \(no silent fallback\); off by default, needs --pdf/,
        'landed --pdf-sandbox line',
      ],
      [
        /--max-size <mb>\s+Warn when the report or PDF exceeds this size \(default 10\)/,
        'landed --max-size line',
      ],
    ]);
    const taggedEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-tagged\b/.test(line));
    expect(taggedEntries, '--pdf-tagged help line').toHaveLength(1);
    const taggedEntry = taggedEntries[0];
    expect(taggedEntry, '--pdf-tagged help line').toBeDefined();
    expect(taggedEntry?.index, 'after --pdf-sandbox').toBeGreaterThan(
      landedIndexes[6] ?? -1,
    );
    expect(
      lines.findIndex((line) => /^\s*--email <file>(?=\s|$)/.test(line)),
      'before --email',
    ).toBeGreaterThan(taggedEntry?.index ?? -1);
    expectPatterns(taggedEntry?.line ?? '', [
      [/--pdf-tagged\b/, 'flag'],
      [/off by default|default off/i, 'off default'],
      [/--pdf(?!-)/, '--pdf requirement'],
      [/Chromium/i, 'Chromium'],
      [/best-effort/i, 'best-effort'],
      [/structure/i, 'structure'],
      [/no .*compliance claim/i, 'no compliance claim'],
    ]);
    const bare = await cli([]);
    expect(bare.code).toBe(2);
    expect(bare.stdout).toBe('');
    expect(bare.stderr).toContain(taggedEntry?.line ?? '');
    const helpWithFlag = await cli(['--help', '--pdf-tagged']);
    expect(helpWithFlag.code, helpWithFlag.stderr).toBe(0);
    expect(helpWithFlag.stdout).toBe(help.stdout);
    const versionWithFlag = await cli(['--version', '--pdf-tagged']);
    expect(versionWithFlag.code, versionWithFlag.stderr).toBe(0);
    expect(versionWithFlag.stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
  });

  it('keeps --capabilities byte-identical, rejects --pdf-tagged and preserves landed rejections, modifiers prose and reportWarnMb', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).toBe(capabilitiesJson());
    expect(jsonExampleAfter(raw.agent, '## Capabilities')).toBe(
      capabilitiesJson(),
    );
    expect(clean.stdout).toContain('"reportWarnMb": 10');
    expect(clean.stdout).not.toMatch(/pdf-tagged|pdfTagged|"modifiers"/i);

    const rejected = await cli(['--capabilities', '--pdf-tagged']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
    for (const argv of [
      ['--capabilities', '--pdf-paper', '100x150'],
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--pdf-footer=x'],
      ['--capabilities', '--pdf-sandbox'],
      ['--capabilities', '--max-size', '5'],
    ]) {
      const sibling = await cli(argv);
      expect(sibling.code, argv.join(' ')).toBe(2);
      expect(sibling.stdout, argv.join(' ')).toBe('');
      expect(sibling.stderr, argv.join(' ')).toContain(CAPABILITIES_ALONE);
      expect(sibling.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
    }

    const modifierContext = contextsFor(
      docs.agent,
      ['not enumerated'],
      500,
      1400,
    );
    expect(modifierContext).toMatch(/schema 1|byte-identical/i);
    expectContainsAll(modifierContext, [
      '--pdf-tagged',
      '--pdf-sandbox',
      '--pdf-paper',
      '--pdf-footer',
    ]);
    expect(docs.agent).toMatch(
      /--capabilities --pdf-tagged[\s\S]{0,160}(?:exit 2|exits 2|capabilities-alone)/i,
    );
    expectPatterns(contextsFor(docs.agent, ['reportWarnMb'], 500, 1000), [
      [/shared|both/i, 'shared default prose'],
      [/report HTML/i, 'report HTML'],
      [/PDF (?:size )?warning|PDF warning/i, 'PDF warning'],
    ]);
  });
});

describe('PDF tagged primary documentation', () => {
  it('states the full tagged PDF scope and non-claims in PDF.md, LIMITATIONS.md and AGENT-INTERFACE.md', () => {
    const limitationsRow =
      raw.limitations
        .split('\n')
        .find((line) => line.startsWith('| Print and PDF |')) ?? '';
    expect(limitationsRow, 'LIMITATIONS.md Print and PDF row').toBeDefined();
    const targets: Array<[string, string]> = [
      [
        'docs/PDF.md',
        contextsFor(
          docs.pdf,
          ['--pdf-tagged', 'tagged PDF', 'tagged structure', 'tagged output'],
          1200,
          6000,
        ),
      ],
      ['docs/LIMITATIONS.md', normalized(limitationsRow)],
      [
        'docs/AGENT-INTERFACE.md',
        contextsFor(
          docs.agent,
          ['--pdf-tagged', 'tagged PDF', 'tagged structure', 'tagged output'],
          1200,
          6000,
        ),
      ],
    ];

    for (const [name, text] of targets) {
      expect(text, name).toContain('--pdf-tagged');
      expectPatterns(
        text,
        [
          [
            /off by default|default off|defaults? to false|tagged off/i,
            'off default',
          ],
          [/Chromium/i, 'Chromium'],
          [/best-effort/i, 'best-effort'],
          [
            /supported[^.]{0,80}(?:Playwright|Chromium|versions?)/i,
            'supported versions',
          ],
          [/PDF\/UA/i, 'PDF/UA'],
          [/WCAG/i, 'WCAG'],
          [/accessibility/i, 'accessibility'],
          [NO_COMPLIANCE, 'no compliance claim'],
          [NO_GUARANTEE, 'no guarantee'],
          [/reading order/i, 'reading order'],
          [/alt text/i, 'alt text'],
          [/headings?/i, 'headings'],
          [/lists?/i, 'lists'],
          [/tables?/i, 'tables'],
          [/links?/i, 'links'],
          [/attachments?/i, 'attachments'],
          [/screen[- ]reader/i, 'screen-reader behavior'],
          [NOT_REMEDIATED, 'report HTML not remediated'],
          [MANUAL_VALIDATION, 'manual validation'],
          [/required|must be|needed/i, 'required validation'],
          [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
          [/--max-size|advisory|size warning/i, 'advisory size warning'],
          [/--pdf-paper|paper/i, 'paper composition'],
          [/--pdf-footer|footer/i, 'footer composition'],
          [/--pdf-sandbox|chromiumSandbox|sandbox/i, 'sandbox composition'],
          [/compos/i, 'composition'],
          [
            /no (?:silent )?(?:untagged )?fallback|never falls? back/i,
            'no fallback',
          ],
        ],
        name,
      );
    }
  });

  it('documents the tagged CLI/API contract, option rows, validation, failure and limits in PDF.md and AGENT-INTERFACE.md', () => {
    const pdf = docs.pdf;
    const agent = docs.agent;
    expectContainsAll(pdf, [
      '--pdf-tagged',
      'tagged',
      'PdfOptions',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      'PdfOptions',
    ]);
    expectContainsAll(agent, [
      '--pdf-tagged',
      'tagged',
      'PdfOptions',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
    ]);

    const pdfOptionRow = raw.pdf
      .split('\n')
      .find((line) => /^\|\s*`?tagged`?\s*\|/.test(line));
    expect(pdfOptionRow, 'PDF.md tagged option row').toBeDefined();
    expectPatterns(pdfOptionRow ?? '', [
      [/boolean/i, 'boolean'],
      [/false|off/i, 'default false'],
      [/best-effort/i, 'best-effort'],
      [/tagged|structure/i, 'tagged structure'],
    ]);

    expectPatterns(
      contextsFor(pdf, ['PdfOptions', 'renderPdf'], 600, 3000),
      [
        [/tagged/i, 'tagged option'],
        [/boolean/i, 'boolean'],
        [
          /default[^.]{0,60}false|defaults? to false|off by default/i,
          'default false',
        ],
        [/invalid|reject|throw/i, 'invalid rejects'],
        [
          /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)/i,
          'before launch',
        ],
      ],
      'PDF.md API',
    );

    expectPatterns(
      contextsFor(pdf, ['--pdf-tagged'], 800, 4000),
      [
        [/--pdf(?!-)/, '--pdf requirement'],
        [/exit 2|exits 2/i, 'exit 2 value/missing --pdf'],
        [/off by default|default off/i, 'off by default'],
        [/Chromium/i, 'Chromium'],
        [/best-effort/i, 'best-effort'],
        [NO_COMPLIANCE, 'no compliance claim'],
        [
          /no (?:silent )?(?:untagged )?fallback|never falls? back/i,
          'no fallback',
        ],
        [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
        [/--max-size|advisory|size warning/i, 'advisory size warning'],
        [/--pdf-paper|paper/i, 'paper composition'],
        [/--pdf-footer|footer/i, 'footer composition'],
        [/--pdf-sandbox|chromiumSandbox|sandbox/i, 'sandbox composition'],
        [/compos/i, 'composition'],
        [RUNTIME_DETECTION, 'not runtime detected'],
      ],
      'PDF.md CLI contract',
    );

    const pdfLimits = sectionAfter(raw.pdf, '## Limits', '\n## ');
    expect(pdfLimits).toContain('--pdf-tagged');
    expect(pdfLimits).not.toMatch(/Tagged PDF\/accessibility is B-027/i);
    expectPatterns(
      pdfLimits,
      [
        [/best-effort/i, 'best-effort'],
        [/Chromium/i, 'Chromium'],
        [NO_COMPLIANCE, 'no compliance claim'],
        [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
        [/--max-size|advisory|size warning/i, 'advisory size warning'],
        [
          /no (?:silent )?(?:untagged )?fallback|never falls? back/i,
          'no fallback',
        ],
      ],
      'PDF.md limits',
    );

    const agentPdf = sectionAfter(raw.agent, '## PDF export', '\n## ');
    expectContainsAll(agentPdf, [
      '--pdf-tagged',
      'tagged',
      'renderPdf',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
    ]);
    expectPatterns(
      contextsFor(agentPdf, ['--pdf-tagged', 'tagged'], 800, 4000),
      [
        [/off by default|default off|defaults? to false/i, 'off default'],
        [/--pdf(?!-)/, '--pdf requirement'],
        [/exit 2|exits 2/i, 'exit 2'],
        [/Chromium/i, 'Chromium'],
        [/best-effort/i, 'best-effort'],
        [NO_COMPLIANCE, 'no compliance claim'],
        [
          /no (?:silent )?(?:untagged )?fallback|never falls? back/i,
          'no fallback',
        ],
        [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
        [/--max-size|advisory|size warning/i, 'advisory size warning'],
        [/--pdf-paper|paper/i, 'paper composition'],
        [/--pdf-footer|footer/i, 'footer composition'],
        [/--pdf-sandbox|chromiumSandbox|sandbox/i, 'sandbox composition'],
        [/compos/i, 'composition'],
        [RUNTIME_DETECTION, 'not runtime detected'],
      ],
      'AGENT-INTERFACE PDF contract',
    );

    const agentTableRow = raw.agent
      .split('\n')
      .find((line) => /^\|\s*pdf\s*\|/.test(line));
    expect(agentTableRow, 'AGENT-INTERFACE.md pdf table row').toBeDefined();
    expectContainsAll(agentTableRow ?? '', [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      'tagged',
      'chromiumSandbox',
    ]);
    expect(agentTableRow ?? '').toMatch(
      /renderPdf\(html,\s*\{[^}]*\btagged\b[^}]*\}\)/,
    );

    expectPatterns(
      contextsFor(agent, ['PdfOptions'], 600, 3000),
      [
        [/tagged/i, 'tagged option'],
        [/boolean/i, 'boolean'],
        [
          /default[^.]{0,60}false|defaults? to false|off by default/i,
          'default false',
        ],
        [/invalid|reject|throw/i, 'invalid rejects'],
        [
          /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)/i,
          'before launch',
        ],
      ],
      'AGENT-INTERFACE API',
    );

    const agentLimits = sectionAfter(raw.agent, '## Current limits', '\n## ');
    expectContainsAll(agentLimits, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
    ]);
    expectPatterns(
      agentLimits,
      [
        [/tagged/i, 'tagged'],
        [/best-effort/i, 'best-effort'],
        [/Chromium/i, 'Chromium'],
        [/PDF\/UA/i, 'PDF/UA'],
        [/WCAG/i, 'WCAG'],
        [NO_COMPLIANCE, 'no compliance claim'],
        [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
        [/--max-size|advisory|size warning/i, 'advisory size warning'],
        [
          /no (?:silent )?(?:untagged )?fallback|never falls? back/i,
          'no fallback',
        ],
      ],
      'AGENT-INTERFACE current limits',
    );
    expect(agentLimits).not.toMatch(/no tagged PDF/i);
  });
});

describe('PDF tagged canonical docs and landed sibling preservation', () => {
  it('updates canonical current doc surfaces and packed llms PDF sections with tagged facts and landed sibling flags', () => {
    for (const [name, text] of surfacesRequiringFlag) {
      expect(text, name).toContain('--pdf-tagged');
      for (const flag of [
        '--pdf-paper',
        '--pdf-footer',
        '--pdf-sandbox',
        '--max-size',
      ]) {
        expect(text, `${name} preserves ${flag}`).toContain(flag);
      }
    }

    const llmsPdfLink = bulletStarting(raw.llms, '- [PDF export]');
    expectContainsAll(llmsPdfLink, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(llmsPdfLink, [
      [/best-effort/i, 'best-effort'],
      [/Chromium/i, 'Chromium'],
      [NO_COMPLIANCE, 'no compliance claim'],
      [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
      [/--max-size|advisory|size warning/i, 'advisory size warning'],
    ]);
    const llmsRule = bulletStarting(raw.llms, '- Add `--pdf report.pdf`');
    expectContainsAll(llmsRule, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(llmsRule, [
      [/best-effort/i, 'best-effort'],
      [/Chromium/i, 'Chromium'],
      [NO_COMPLIANCE, 'no compliance claim'],
      [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
      [/--max-size|advisory|size warning/i, 'advisory size warning'],
      [/plain English|English/i, 'plain English'],
      [/renderPdf[\s\S]{0,160}(?:silent|bytes)/i, 'silent API'],
      [/no (?:silent )?(?:untagged )?fallback/i, 'no fallback'],
    ]);

    const docsReadmePdf = raw.docsReadme
      .split('\n')
      .find((line) => line.startsWith('- [PDF export]'));
    expect(docsReadmePdf, 'docs/README.md PDF entry').toBeDefined();
    expectContainsAll(docsReadmePdf ?? '', [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(docsReadmePdf ?? '', [
      [/best-effort/i, 'best-effort'],
      [/Chromium/i, 'Chromium'],
    ]);

    const summarySurfaces: Array<[string, string]> = [
      ['README.md', docs.readme],
      ['docs/CI.md', docs.ci],
      ['docs/COMPATIBILITY.md', docs.compatibility],
      ['docs/AGENT-SNIPPET.md', docs.snippet],
      ['DESIGN.md', docs.design],
    ];
    for (const [name, text] of summarySurfaces) {
      expectContainsAll(text, [
        '--pdf-tagged',
        '--pdf-paper',
        '--pdf-footer',
        '--pdf-sandbox',
        '--max-size',
      ]);
      expectPatterns(
        contextsFor(
          text,
          ['--pdf-tagged', 'tagged PDF', 'tagged structure'],
          3000,
          6000,
        ),
        [
          [/Chromium/i, 'Chromium'],
          [/best-effort/i, 'best-effort'],
          [/off by default|default off/i, 'off default'],
          [/--pdf(?!-)/, '--pdf requirement'],
          [/--pdf-paper|paper/i, 'paper preserved'],
          [/--pdf-footer|footer/i, 'footer preserved'],
          [/--pdf-sandbox|sandbox/i, 'sandbox preserved'],
          [/--max-size|advisory|size warning/i, 'advisory size warning'],
        ],
        name,
      );
    }

    const productPdf = sectionAfter(raw.product, '### PDF export', '\n### ');
    expectContainsAll(productPdf, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
    ]);
    expectPatterns(productPdf, [
      [/Chromium/i, 'Chromium'],
      [/best-effort/i, 'best-effort'],
      [/off by default|default off/i, 'off default'],
      [/--max-size|advisory|size warning/i, 'advisory size warning'],
    ]);
    const productDeferred = sectionAfter(
      raw.product,
      '### Deferred and later',
      '\n### ',
    );
    expect(productDeferred).not.toMatch(/B-027|Tagged PDF\/accessibility/i);
    expect(productDeferred).toMatch(/B-028|PDF size warning/i);
    expectContainsAll(productDeferred, ['--pdf-paper', '--pdf-footer']);
    expect(productDeferred).not.toMatch(/B-022|B-029|B-030/i);

    const architecturePdf = sectionAfter(
      raw.architecture,
      '### `src/pdf`',
      '\n### ',
    );
    expectContainsAll(architecturePdf, [
      'tagged',
      '--pdf-tagged',
      'paper',
      'footer',
      'chromiumSandbox',
      '--max-size',
    ]);
    expectPatterns(architecturePdf, [
      [/Chromium/i, 'Chromium'],
      [/best-effort/i, 'best-effort'],
      [/no (?:silent )?(?:untagged )?fallback/i, 'no fallback'],
      [/--max-size|advisory|size warning/i, 'advisory size warning'],
    ]);
    const architectureCli = sectionAfter(
      raw.architecture,
      '### `src/cli`',
      '\n### ',
    );
    const cliSynopsis = architectureCli.slice(
      0,
      architectureCli.indexOf('Auto-detects'),
    );
    expect(cliSynopsis).toMatch(
      /\[--pdf-footer <text>\][\s\S]{0,120}\[--pdf-sandbox\][\s\S]{0,80}\[--pdf-tagged\][\s\S]{0,120}\[--email <file>\]/,
    );
    expectContainsAll(architectureCli, [
      '--pdf-tagged',
      'pdfTagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(architectureCli, [
      [/--pdf-tagged requires --pdf/, 'plan validation'],
      [/no (?:silent )?(?:untagged )?fallback/i, 'no fallback'],
      [/PDF (?:size )?warning/i, 'size warning'],
    ]);

    const adrTagged = contextsFor(
      docs.adr,
      ['--pdf-tagged', 'B-027', 'tagged PDF', 'tagged'],
      1000,
      3000,
    );
    expectContainsAll(docs.adr, [
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      'B-022',
      'B-028',
      'B-029',
      'B-030',
    ]);
    expectPatterns(
      adrTagged,
      [
        [/resolved|tagged-pdf/i, 'resolved slice'],
        [/opt-in|off by default/i, 'opt-in'],
        [/Chromium/i, 'Chromium'],
        [/best-effort/i, 'best-effort'],
        [/no (?:silent )?(?:untagged )?fallback/i, 'no fallback'],
      ],
      'ADR 0007',
    );
    expect(docs.adr).not.toMatch(/Tagged PDF is B-027/i);
  });

  it('resolves B-027 in BACKLOG, removes stale tagged absence claims and preserves landed sibling statuses', () => {
    const staleClaims: Array<[RegExp, string]> = [
      [/Tagged PDF\/accessibility is B-027/i, 'tagged is B-027'],
      [/Tagged PDF\/accessibility remains? B-027/i, 'tagged remains B-027'],
      [/Tagged PDF is B-027/i, 'tagged is B-027'],
      [/tagged PDF\/accessibility\s*\(B-027\)/i, 'deferred B-027 entry'],
      [/\bno tagged PDF\b/i, 'no tagged PDF claim'],
      [
        /tagged PDF[^.]{0,120}(?:remain|remains|stay|stays|is) absent/i,
        'tagged absent claim',
      ],
      [/\bB-027 and B-029\b/i, 'paired open B-027/B-029 claim'],
      [
        /Tagged PDF, a size cap and the Chromium OS sandbox are B-027/i,
        'stale B-027/B-028 pair',
      ],
    ];
    for (const [name, text] of currentSurfaces) {
      for (const [pattern, label] of staleClaims) {
        expect(text, `${name}: ${label}`).not.toMatch(pattern);
      }
    }

    const b027Row = raw.backlog
      .split('\n')
      .find((line) => line.startsWith('| B-027 |'));
    expect(b027Row, 'BACKLOG.md B-027 row').toBeDefined();
    expect(b027Row).toMatch(/resolved|tagged-pdf|--pdf-tagged/i);

    const pdfSlice = sectionAfter(
      raw.backlog,
      '**PDF slice (2026-11-20).**',
      '\n\n**',
    );
    expect(pdfSlice).toMatch(
      /B-027[\s\S]{0,600}(?:resolved|tagged-pdf|--pdf-tagged)/i,
    );
    expect(pdfSlice).toContain('--pdf-tagged');
    expectContainsAll(pdfSlice, [
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      'B-022',
      'B-028',
      'B-029',
      'B-030',
    ]);
    expect(docs.backlog).not.toMatch(
      /Tagged PDF\/accessibility remains B-027/i,
    );
    expect(docs.backlog).not.toMatch(/\bB-027 and B-029\b/i);
    expect(docs.backlog).toContain('B-019 PDF engine');
    expectPatterns(docs.backlog, [
      [/B-030[\s\S]{0,800}--pdf-paper/i, 'B-030 preserved'],
      [
        /B-022[\s\S]{0,1800}(?:pdf-footer-text|--pdf-footer)/i,
        'B-022 preserved',
      ],
      [/B-028[\s\S]{0,1200}(?:resolved|pdf-size-warning)/i, 'B-028 preserved'],
      [
        /B-029[\s\S]{0,1500}(?:resolved|pdf-os-sandbox|--pdf-sandbox)/i,
        'B-029 preserved',
      ],
    ]);
    const resolvedSection = raw.backlog.slice(
      raw.backlog.indexOf('## Resolved'),
    );
    for (const id of ['B-022', 'B-028', 'B-029', 'B-030']) {
      expect(resolvedSection, `resolved ${id}`).toContain(`**${id}`);
    }

    expectContainsAll(docs.pdf, [
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(docs.pdf, [
      [/30\s*mm|6\s*mm/, 'narrow paper'],
      [/12\s*mm/, '12 mm footer inset'],
      [/200/, 'footer code-point cap'],
      [/literal/i, 'literal footer'],
      [/default 10 MB|10\s*MB/i, 'default 10 MB'],
      [/plain English/i, 'plain English'],
      [/every locale|--locale de/i, 'every locale'],
      [
        /renderPdf[^.]{0,120}(?:silent|does not warn|returns bytes)/i,
        'silent API',
      ],
      [/ships no SUID/i, 'no SUID helper'],
      [
        /not verified or documented as available/i,
        'no SUID availability claim',
      ],
      [/user namespace/i, 'user namespaces'],
    ]);

    const limitationsRow = normalized(
      raw.limitations
        .split('\n')
        .find((line) => line.startsWith('| Print and PDF |')) ?? '',
    );
    expect(limitationsRow).not.toMatch(
      /tagged PDF[^.]{0,120}(?:remain|remains|stay|stays|is) absent/i,
    );
    expectContainsAll(limitationsRow, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
      '--max-size',
    ]);
    expectPatterns(limitationsRow, [
      [/chromiumSandbox\s*:\s*false|--no-sandbox/, 'default unsandboxed'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/non-root/i, 'non-root'],
      [/Linux/i, 'Linux'],
      [/user namespace/i, 'user namespaces'],
      [/30\s*mm|6\s*mm/, 'narrow paper/content box'],
      [/12\s*mm/, '12 mm'],
      [/200/, '200 code points'],
      [/literal/i, 'literal footer'],
      [/renderPdf[^.]{0,140}(?:silent|bytes)/i, 'silent API'],
      [/no (?:hard )?cap|no streaming/i, 'no cap/streaming'],
    ]);

    expectContainsAll(docs.security, ['--pdf-footer', '--pdf-sandbox']);
    expectPatterns(
      contextsFor(
        docs.security,
        ['--pdf-sandbox', 'chromiumSandbox'],
        800,
        3500,
      ),
      [
        [/no (?:silent )?fallback/i, 'security no fallback'],
        [/user namespace/i, 'security user namespaces'],
        [/ships no SUID/i, 'security no SUID helper'],
      ],
    );
    expect(raw.glossary).toMatch(/PDF size warning/i);

    expectContainsAll(unreleased, [
      '--pdf-tagged',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-sandbox',
    ]);
    expectPatterns(unreleased, [
      [/tagged-pdf|B-027/i, 'B-027 resolution'],
      [/off by default|default off/i, 'off by default'],
      [/--pdf(?!-)/, '--pdf requirement'],
      [/Chromium/i, 'Chromium'],
      [/best-effort/i, 'best-effort'],
      [NO_COMPLIANCE, 'no compliance claim'],
      [/larger|growth|grow|inflate|bigger/i, 'larger PDFs'],
      [/--max-size|advisory|size warning/i, 'advisory size warning'],
      [/no (?:silent )?(?:untagged )?fallback/i, 'no fallback'],
      [/--pdf-footer|B-022/i, 'footer sibling preserved'],
      [
        /B-028|PDF size warning|pdf-size-warning/i,
        'size warning sibling preserved',
      ],
      [/B-029|--pdf-sandbox/i, 'sandbox sibling preserved'],
    ]);
    expect(
      raw.changelog.slice(unreleasedStart + unreleasedRaw.length),
    ).not.toMatch(/pdf-tagged|--pdf-tagged/i);

    const packed = JSON.parse(raw.packageJson) as { files?: string[] };
    for (const file of [
      'README.md',
      'llms.txt',
      'DESIGN.md',
      'SECURITY.md',
      'docs/README.md',
      'docs/AGENT-INTERFACE.md',
      'docs/AGENT-SNIPPET.md',
      'docs/PDF.md',
      'docs/CI.md',
      'docs/COMPATIBILITY.md',
      'docs/LIMITATIONS.md',
      'GLOSSARY.md',
    ]) {
      expect(packed.files, file).toContain(file);
    }
  });

  it('documents measured tagged size growth, manual reading-order checks and residual quirks', () => {
    for (const [name, text] of [
      ['docs/PDF.md', docs.pdf],
      ['docs/LIMITATIONS.md', docs.limitations],
      ['llms.txt', docs.llms],
    ] as Array<[string, string]>) {
      expectContainsAll(text, [
        '+26.9%',
        '+26.4%',
        '+140.8%',
        'DROP-IN-VALIDATION.md',
      ]);
      expect(text, `${name} measured size`).toMatch(
        /larger|growth|grow|inflate|bigger/i,
      );
    }
    expect(docs.readme).toContain('--pdf-tagged');
    expect(docs.readme).toMatch(/larger|growth|grow|inflate|bigger/i);
    expect(docs.readme).toContain('docs/PDF.md');
    expectContainsAll(docs.pdf, [
      'tag-aware PDF reader',
      'screen reader',
      'Strong',
      'RoleMap',
      'PrintField',
      'artifact-marked',
    ]);
    expectContainsAll(docs.limitations, [
      'tag-aware reader',
      'Strong/Em',
      'RoleMap',
    ]);
    expect(docs.pdf).toContain('286,131 B -> 689,000 B');
    expect(docs.pdf).not.toContain('sibling values');
    expect(docs.agent).not.toContain('sibling values');
    expect(docs.agent).toMatch(
      /no silent untagged fallback\) and has no CLI filter, named landscape option, PDF-only logo or PDF-only Trends/,
    );
    const b100Row = raw.backlog
      .split('\n')
      .find((line) => line.startsWith('| B-100 |'));
    expect(b100Row, 'BACKLOG.md B-100 row').toBeDefined();
    expectPatterns(b100Row ?? '', [
      [/tagged/i, 'tagged'],
      [/trigger|revisit/i, 'trigger'],
      [/no GitHub issue opened/i, 'no issue'],
    ]);
  });
});
