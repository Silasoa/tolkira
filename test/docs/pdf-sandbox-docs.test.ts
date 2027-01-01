import { createHash } from 'node:crypto';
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

function expectPatterns(text: string, patterns: Array<[RegExp, string]>): void {
  for (const [pattern, label] of patterns) expect(text, label).toMatch(pattern);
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

const unreleasedStart = raw.changelog.indexOf('## [Unreleased]');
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
  ['docs/CHANGELOG.md [Unreleased]', unreleased],
];

const surfacesRequiringFlag = currentSurfaces.filter(
  ([name]) => !name.endsWith('I18N.md') && !name.endsWith('GLOSSARY.md'),
);

describe('PDF OS sandbox help, docs and capabilities', () => {
  it('lists --pdf-sandbox in --help and bare usage after landed PDF flags while keeping help/version precedence', async () => {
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
        /--max-size <mb>\s+Warn when the report or PDF exceeds this size \(default 10\)/,
        'landed --max-size line',
      ],
    ]);
    const sandboxEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-sandbox\b/.test(line));
    expect(sandboxEntries, '--pdf-sandbox help line').toHaveLength(1);
    const sandboxEntry = sandboxEntries[0];
    expect(sandboxEntry, '--pdf-sandbox help line').toBeDefined();
    const sandboxLine = sandboxEntry?.line ?? '';
    expect(sandboxEntry?.index, 'after --pdf-footer').toBeGreaterThan(
      landedIndexes[5] ?? -1,
    );
    expect(
      lines.findIndex((line) => /^\s*--email <file>(?=\s|$)/.test(line)),
      'before --email',
    ).toBeGreaterThan(sandboxEntry?.index ?? -1);
    expectPatterns(sandboxLine, [
      [/--pdf-sandbox\b/, 'flag'],
      [/OS sandbox/i, 'OS sandbox'],
      [/off by default|default off/i, 'default off'],
      [/--pdf(?!-)/, '--pdf requirement'],
    ]);
    const bare = await cli([]);
    expect(bare.code).toBe(2);
    expect(bare.stdout).toBe('');
    expect(bare.stderr).toContain(sandboxLine);
    const helpWithFlag = await cli(['--help', '--pdf-sandbox']);
    expect(helpWithFlag.code, helpWithFlag.stderr).toBe(0);
    expect(helpWithFlag.stdout).toBe(help.stdout);
    const versionWithFlag = await cli(['--version', '--pdf-sandbox']);
    expect(versionWithFlag.code, versionWithFlag.stderr).toBe(0);
    expect(versionWithFlag.stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
  });

  it('keeps --capabilities byte-identical, rejects --pdf-sandbox and preserves packaged docs and catalogs', async () => {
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
    expect(clean.stdout).not.toMatch(/pdf-sandbox|pdfSandbox/i);

    const rejected = await cli(['--capabilities', '--pdf-sandbox']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
    for (const argv of [
      ['--capabilities', '--pdf-paper', '100x150'],
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--max-size', '5'],
    ]) {
      const sibling = await cli(argv);
      expect(sibling.code, argv.join(' ')).toBe(2);
      expect(sibling.stderr, argv.join(' ')).toContain(CAPABILITIES_ALONE);
      expect(sibling.stderr, argv.join(' ')).not.toMatch(/Unknown option/i);
    }

    // Packaged docs change content, not entry lists or PDF catalog keys.
    const pkg = JSON.parse(raw.packageJson) as { files?: string[] };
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
      expect(pkg.files, file).toContain(file);
    }
    for (const catalog of [en, de]) {
      expect(Object.keys(catalog).filter((key) => /pdf/i.test(key))).toEqual(
        [],
      );
    }
  });

  it('documents the sandbox contract, security model and limits in docs/PDF.md', () => {
    const pdf = docs.pdf;
    expectContainsAll(pdf, [
      '--pdf-sandbox',
      'chromiumSandbox',
      'PdfOptions',
      '--pdf-paper',
      '--pdf-footer',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-format',
    ]);
    expect(pdf).toMatch(
      /chromiumSandbox\??\s*:\s*(?:boolean|true|false)|chromiumSandbox\?/,
    );
    expectPatterns(
      contextsFor(pdf, ['--pdf-sandbox', 'chromiumSandbox'], 700, 3500),
      [
        [/off by default|default[^.]{0,80}(?:off|false)/i, 'default off'],
        [/needs? --pdf|requires? --pdf/i, 'needs --pdf'],
        [/exit 2|exits 2/i, 'exit 2 value/missing --pdf'],
        [/no (?:silent )?fallback|never falls back/i, 'no fallback'],
        [/root/i, 'root'],
        [/container/i, 'container'],
        [/non-root/i, 'non-root'],
        [/Linux/i, 'Linux'],
        [/user namespace|verified host-supported/i, 'Linux sandbox support'],
        [/exit 1|exits 1/i, 'exit 1'],
        [/partial|temporary/i, 'no partial/temp'],
        [/report/i, 'report kept'],
      ],
    );

    const optionRow = raw.pdf
      .split('\n')
      .find((line) => /^\|\s*`?chromiumSandbox`?\s*\|/.test(line));
    expect(optionRow, 'PDF.md chromiumSandbox table row').toBeDefined();
    expectPatterns(optionRow ?? '', [
      [/boolean/i, 'boolean'],
      [/false|off/i, 'default false'],
      [/sandbox/i, 'sandbox'],
    ]);
    expectPatterns(contextsFor(pdf, ['PdfOptions'], 500, 4000), [
      [/chromiumSandbox/, 'chromiumSandbox'],
      [/boolean/i, 'boolean'],
      [
        /default[^.]{0,60}false|false by default|defaults? to false/i,
        'default false',
      ],
      [/invalid|reject/i, 'invalid rejects'],
      [
        /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)/i,
        'before launch',
      ],
    ]);

    const security = sectionAfter(raw.pdf, '## Security', '\n## ');
    expectPatterns(security, [
      [/chromiumSandbox\s*:\s*false|--no-sandbox/, 'default unsandboxed'],
      [/\bCSP\b|Content Security Policy/i, 'CSP boundary'],
      [/escaped (?:attachment|content)/i, 'escaped attachments'],
      [/container(?:\/| or )VM/i, 'container/VM advice'],
      [/--pdf-sandbox|chromiumSandbox\s*:\s*true/, 'opt-in sandbox'],
      [/OS sandbox/i, 'OS sandbox'],
      [/defense[- ]in[- ]depth/i, 'defense-in-depth'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/non-root/i, 'non-root'],
      [/Linux/i, 'Linux'],
      [/user namespace|verified host-supported/i, 'user namespaces'],
      [/container/i, 'container'],
      [/runtime|seccomp|policy/i, 'runtime/seccomp policy'],
      [/Windows/i, 'Windows'],
      [/macOS/i, 'macOS'],
      [/HTTP\(S\)|http/i, 'HTTP(S) abort'],
      [/inline|data:/i, 'inline data URI'],
      [/escap/i, 'escaping'],
    ]);
    expect(security).not.toMatch(/not OS-sandboxed/i);
    const limits = sectionAfter(raw.pdf, '## Limits', '\n## ');
    expect(limits).toMatch(/--pdf-sandbox|chromiumSandbox/);
    expect(limits).not.toMatch(/sandbox is B-029|not OS-sandboxed/i);
    expect(limits).toMatch(
      /default[^.]{0,80}(?:unsandboxed|chromiumSandbox\s*:\s*false|--no-sandbox)|remains?[^.]{0,80}unsandboxed/i,
    );
    expect(pdf).toMatch(/30\s*mm|6\s*mm/);
    expect(pdf).toMatch(/12\s*mm/);
  });

  it('documents the sandbox contract and options in docs/AGENT-INTERFACE.md while preserving landed PDF limits', () => {
    const agent = docs.agent;
    expectContainsAll(agent, ['--pdf-sandbox', 'chromiumSandbox']);
    const pdfSection = sectionAfter(raw.agent, '## PDF export');
    expectContainsAll(pdfSection, ['--pdf-sandbox', 'chromiumSandbox']);
    expectPatterns(
      contextsFor(pdfSection, ['--pdf-sandbox', 'chromiumSandbox'], 600, 4000),
      [
        [
          /off by default|default[^.]{0,80}(?:off|false|unsandboxed)/i,
          'default off',
        ],
        [/needs? --pdf|requires? --pdf/i, 'needs --pdf'],
        [/exit 2|exits 2/i, 'exit 2'],
        [/no (?:silent )?fallback/i, 'no fallback'],
        [/root/i, 'root'],
        [/container/i, 'container'],
        [/non-root/i, 'non-root'],
        [/Linux/i, 'Linux'],
        [/user namespace|verified host-supported/i, 'user namespaces'],
      ],
    );

    const pdfTableRow = raw.agent
      .split('\n')
      .find((line) => /^\|\s*pdf\s*\|/.test(line));
    expect(pdfTableRow, 'AGENT-INTERFACE.md pdf table row').toBeDefined();
    expectContainsAll(pdfTableRow ?? '', [
      '--pdf-sandbox',
      'chromiumSandbox',
      '--pdf-paper',
      '--pdf-footer',
    ]);
    expect(pdfTableRow).toMatch(
      /renderPdf\(html,\s*\{[^}]*\bchromiumSandbox\b[^}]*\}\)/,
    );
    expectPatterns(contextsFor(agent, ['PdfOptions'], 600, 4500), [
      [/chromiumSandbox/i, 'chromiumSandbox'],
      [/boolean/i, 'boolean'],
      [
        /default[^.]{0,60}false|false by default|defaults? off/i,
        'default false',
      ],
      [/invalid|reject|throw/i, 'invalid rejects'],
      [
        /before[^.]{0,80}launch|before (?:the )?(?:browser|engine)/i,
        'before launch',
      ],
      [/paper/, 'paper preserved'],
      [/footer/, 'footer preserved'],
    ]);

    const modifierContext = contextsFor(agent, ['not enumerated'], 600, 1200);
    expect(modifierContext).toMatch(/schema 1|byte-identical/i);
    expectContainsAll(modifierContext, [
      '--pdf-sandbox',
      '--pdf-paper',
      '--pdf-footer',
    ]);
    expect(agent).toMatch(
      /--capabilities --pdf-sandbox[\s\S]{0,160}(?:exit 2|exits 2|capabilities-alone)/i,
    );

    const currentLimits = sectionAfter(raw.agent, '## Current limits', '\n## ');
    expectContainsAll(currentLimits, [
      '--pdf-sandbox',
      'chromiumSandbox',
      '--pdf-paper',
      '--pdf-footer',
    ]);
    expectPatterns(currentLimits, [
      [
        /unsandboxed|--no-sandbox|chromiumSandbox\s*:\s*false/i,
        'unsandboxed default',
      ],
      [/OS sandbox/i, 'OS sandbox'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/non-root/i, 'non-root'],
      [/Linux/i, 'Linux'],
      [/user namespace/i, 'user namespaces'],
      [/--max-size|10\s*MB/i, 'shared max size'],
      [
        /no (?:hard )?cap|no streaming|renderPdf[\s\S]{0,100}(?:bytes|silent)/i,
        'no cap/silent API',
      ],
    ]);

    const warnProse = contextsFor(agent, ['reportWarnMb'], 500, 1000);
    expectPatterns(warnProse, [
      [/shared|both/i, 'shared default prose'],
      [/report HTML/i, 'report HTML'],
      [/PDF (?:size )?warning|PDF warning/i, 'PDF warning'],
    ]);
  });

  it('updates every canonical current-doc surface and preserves landed sibling facts and statuses', () => {
    for (const [name, text] of surfacesRequiringFlag) {
      expect(text, name).toContain('--pdf-sandbox');
    }
    for (const [name, text] of surfacesRequiringFlag) {
      if (name === 'SECURITY.md') continue;
      for (const flag of ['--pdf-paper', '--pdf-footer']) {
        expect(text, `${name} preserves ${flag}`).toContain(flag);
      }
    }

    const readme = docs.readme;
    expectPatterns(
      contextsFor(readme, ['--pdf-sandbox', 'chromiumSandbox'], 600, 3000),
      [
        [
          /unsandboxed|chromiumSandbox\s*:\s*false|--no-sandbox/i,
          'README default boundary',
        ],
        [/OS sandbox/i, 'README OS sandbox'],
        [/no (?:silent )?fallback/i, 'README no fallback'],
        [/root/i, 'README root limit'],
        [/container/i, 'README container limit'],
      ],
    );
    expectContainsAll(
      contextsFor(readme, ['--pdf-sandbox', 'chromiumSandbox'], 600, 3000),
      ['--pdf-paper', '--pdf-footer', '--max-size'],
    );

    const llmsPdfLink = bulletStarting(raw.llms, '- [PDF export]');
    expect(llmsPdfLink).toContain('--pdf-sandbox');
    expectPatterns(llmsPdfLink, [
      [/--pdf-paper/, 'paper'],
      [/--pdf-footer/, 'footer'],
      [/advisory|--max-size|size warning/i, 'size warning'],
    ]);
    const llmsRule = bulletStarting(raw.llms, '- Add `--pdf report.pdf`');
    expectPatterns(llmsRule, [
      [/--pdf-sandbox/, 'flag'],
      [/OS sandbox/i, 'OS sandbox'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/--max-size/, 'max-size'],
      [/default 10|10\s*MB/i, 'default 10 MB'],
      [/advisory|PDF (?:size )?warning/i, 'advisory warning'],
      [/plain English|English/i, 'plain English'],
      [/renderPdf[\s\S]{0,160}(?:silent|bytes)/i, 'silent API'],
    ]);

    const docsReadmePdf = raw.docsReadme
      .split('\n')
      .find((line) => line.startsWith('- [PDF export]'));
    expect(docsReadmePdf, 'docs/README.md PDF entry').toBeDefined();
    expectPatterns(docsReadmePdf ?? '', [
      [/--pdf-sandbox/, 'flag'],
      [/--pdf-paper/, 'paper'],
      [/--pdf-footer/, 'footer'],
      [/--max-size/, 'max-size'],
    ]);

    const snippetPdf = contextsFor(docs.snippet, ['Email and PDF:'], 0, 6000);
    expectPatterns(snippetPdf, [
      [/--pdf-sandbox/, 'flag'],
      [/OS sandbox/i, 'OS sandbox'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/--pdf-paper/, 'paper'],
      [/--pdf-footer/, 'footer'],
      [/--max-size/, 'max-size'],
      [/plain English|English/i, 'plain English'],
      [/renderPdf[\s\S]{0,160}(?:silent|bytes)/i, 'silent API'],
    ]);

    expectPatterns(
      contextsFor(docs.ci, ['--pdf-sandbox', 'chromiumSandbox'], 600, 3000),
      [
        [
          /off by default|default[^.]{0,80}(?:off|unsandboxed)|unsandboxed/i,
          'CI default',
        ],
        [/OS sandbox/i, 'CI OS sandbox'],
        [/no (?:silent )?fallback/i, 'CI no fallback'],
        [/root/i, 'CI root'],
        [/container/i, 'CI container'],
      ],
    );
    expectPatterns(docs.ci, [
      [/report[\s\S]{0,120}PDF[\s\S]{0,120}email/i, 'write order'],
      [/--pdf-paper/, 'paper flag'],
      [/--pdf-footer/, 'footer flag'],
      [/--max-size/, 'max-size'],
      [/default 10 MB|10\s*MB/i, 'default 10 MB'],
      [/strict above|strictly above/i, 'strict above'],
      [/stderr/i, 'stderr'],
    ]);

    expectPatterns(
      contextsFor(
        docs.compatibility,
        ['--pdf-sandbox', 'chromiumSandbox'],
        600,
        2500,
      ),
      [
        [
          /off by default|unsandboxed|--no-sandbox|chromiumSandbox\s*:\s*false/i,
          'compat default',
        ],
        [/OS sandbox/i, 'compat OS sandbox'],
        [/no (?:silent )?fallback/i, 'compat no fallback'],
        [/root/i, 'compat root'],
        [/container/i, 'compat container'],
      ],
    );
    expectPatterns(
      contextsFor(docs.compatibility, ['--pdf-paper'], 400, 1500),
      [
        [/30/, '30 mm'],
        [/5000/, '5000 mm'],
        [/two decimals/i, 'two decimals'],
        [/mutually exclusive|cannot be combined/i, 'format conflict'],
      ],
    );
    expectPatterns(
      contextsFor(docs.compatibility, ['--pdf-footer'], 400, 1500),
      [
        [/literal/i, 'literal'],
        [/escaped|escaping/i, 'escaped'],
        [/off by default|empty/i, 'off by default'],
      ],
    );
    expectPatterns(contextsFor(docs.compatibility, ['--max-size'], 400, 600), [
      [/default 10 MB|10\s*MB/i, 'default 10 MB'],
      [/strict above/i, 'strict above'],
      [/CLI-only/i, 'CLI-only'],
      [/renderPdf[^.]{0,80}silent|silent/i, 'silent API'],
    ]);

    const limitationsRow = raw.limitations
      .split('\n')
      .find((line) => line.startsWith('| Print and PDF |'));
    expect(limitationsRow, 'LIMITATIONS.md Print and PDF row').toBeDefined();
    expectContainsAll(limitationsRow ?? '', [
      '--pdf-sandbox',
      'chromiumSandbox',
      '--pdf-paper',
      '--pdf-footer',
      '--max-size',
    ]);
    expectPatterns(limitationsRow ?? '', [
      [/chromiumSandbox\s*:\s*false|--no-sandbox/, 'default unsandboxed'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/non-root/i, 'non-root'],
      [/Linux/i, 'Linux'],
      [/user namespace/i, 'user namespaces'],
      [/container(?:\/| or )VM/i, 'container/VM advice'],
      [/30\s*mm|6\s*mm/, 'narrow paper/content box'],
      [/12\s*mm/, '12 mm'],
      [/200/, '200 code points'],
      [/literal/i, 'literal footer'],
      [/renderPdf[^.]{0,120}(?:silent|bytes)/i, 'silent API'],
      [/no (?:hard )?cap|no streaming/i, 'no cap/streaming'],
    ]);
    expect(limitationsRow).not.toContain('(B-029)');

    const productPdf = sectionAfter(raw.product, '### PDF export', '\n### ');
    expectContainsAll(productPdf, [
      '--pdf-sandbox',
      'chromiumSandbox',
      '--pdf-paper',
      '--pdf-footer',
    ]);
    expectPatterns(productPdf, [
      [
        /unsandboxed|chromiumSandbox\s*:\s*false|--no-sandbox/i,
        'default unsandboxed',
      ],
      [/OS sandbox/i, 'OS sandbox'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
    ]);
    const productDeferred = sectionAfter(
      raw.product,
      '### Deferred and later',
      '\n### ',
    );
    expect(productDeferred).not.toMatch(/B-029|Chromium OS sandbox/i);
    expect(productDeferred).toMatch(/B-028|PDF size warning/i);
    expectContainsAll(productDeferred, ['--pdf-paper', '--pdf-footer']);
    expect(docs.product).toMatch(/plain English/i);

    const architecturePdf = sectionAfter(
      raw.architecture,
      '### `src/pdf`',
      '\n### ',
    );
    expect(architecturePdf).toContain('chromiumSandbox');
    expectPatterns(architecturePdf, [
      [/--pdf-sandbox/, 'flag'],
      [/OS sandbox/i, 'OS sandbox'],
      [
        /off by default|unsandboxed|--no-sandbox|chromiumSandbox\s*:\s*false/i,
        'default',
      ],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root/i, 'root'],
      [/container/i, 'container'],
      [/non-root/i, 'non-root'],
      [/Linux/i, 'Linux'],
      [/user namespace/i, 'user namespaces'],
    ]);
    expectContainsAll(architecturePdf, [
      'paper',
      'footer',
      'header',
      'pageNumbers',
      'timeoutMs',
      '--max-size',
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
      /\[--pdf-footer <text>\][\s\S]{0,120}\[--pdf-sandbox\]/,
    );
    expectContainsAll(architectureCli, [
      '--pdf-sandbox',
      'pdfSandbox',
      '--pdf-footer',
    ]);
    expectPatterns(architectureCli, [
      [/--pdf-sandbox requires --pdf/, 'plan validation'],
      [/no (?:silent )?fallback/i, 'no fallback'],
      [/root|container|non-root|Linux/i, 'host limits'],
      [/--pdf-paper/, 'paper'],
      [/--max-size/, 'max-size'],
      [/PDF (?:size )?warning/i, 'size warning'],
    ]);

    expectPatterns(
      contextsFor(docs.design, ['--pdf-sandbox', 'chromiumSandbox'], 600, 3000),
      [
        [
          /unsandboxed|chromiumSandbox\s*:\s*false|--no-sandbox/i,
          'design default',
        ],
        [/OS sandbox/i, 'design OS sandbox'],
        [/no (?:silent )?fallback/i, 'design no fallback'],
        [/root/i, 'design root'],
        [/container/i, 'design container'],
      ],
    );
    expectContainsAll(docs.design, [
      '--pdf-paper',
      '--pdf-footer',
      '--max-size',
    ]);
    expectPatterns(docs.design, [
      [/12\s*mm/, '12 mm'],
      [/plain English/i, 'plain English'],
    ]);

    expectPatterns(
      contextsFor(
        docs.adr,
        ['--pdf-sandbox', 'chromiumSandbox', 'B-029'],
        700,
        1800,
      ),
      [
        [/resolved|pdf-os-sandbox/i, 'ADR resolved'],
        [/opt-in|off by default/i, 'ADR opt-in'],
        [/OS sandbox/i, 'ADR OS sandbox'],
        [
          /default[^.]{0,100}(?:unchanged|kept|false)|chromiumSandbox\s*:\s*false|--no-sandbox/i,
          'ADR default unchanged',
        ],
        [/no (?:silent )?fallback/i, 'ADR no fallback'],
        [/root/i, 'ADR root'],
        [/container/i, 'ADR container'],
      ],
    );
    expectContainsAll(docs.adr, [
      '--pdf-paper',
      '--pdf-footer',
      'B-028',
      'B-030',
      'B-022',
    ]);

    const b029Rows = raw.backlog
      .split('\n')
      .filter((line) => line.startsWith('| B-029 |'));
    for (const row of b029Rows) {
      expect(row, 'BACKLOG.md B-029 row').toMatch(
        /resolved|pdf-os-sandbox|--pdf-sandbox/i,
      );
    }
    expect(docs.backlog).toMatch(
      /B-029[\s\S]{0,1500}(?:resolved|pdf-os-sandbox|--pdf-sandbox)/i,
    );
    expectPatterns(
      contextsFor(
        docs.backlog,
        ['--pdf-sandbox', 'chromiumSandbox'],
        600,
        2500,
      ),
      [
        [
          /off by default|unsandboxed|--no-sandbox|chromiumSandbox\s*:\s*false|opt-in/i,
          'backlog opt-in/default',
        ],
        [/OS sandbox/i, 'backlog OS sandbox'],
        [/no (?:silent )?fallback/i, 'backlog no fallback'],
        [/root/i, 'backlog root'],
        [/container/i, 'backlog container'],
      ],
    );
    const pdfSlice = sectionAfter(
      raw.backlog,
      '**PDF slice (2026-11-20).**',
      '\n\n**',
    );
    expect(pdfSlice).toContain('--pdf-sandbox');
    expect(pdfSlice).toMatch(
      /B-029[\s\S]{0,600}(?:resolved|pdf-os-sandbox|--pdf-sandbox)/i,
    );
    expectContainsAll(pdfSlice, [
      '--pdf-footer',
      '--pdf-paper',
      'B-022',
      'B-030',
      'B-028',
    ]);
    for (const [id, slice] of [
      ['B-022', 'pdf-footer-text'],
      ['B-028', 'pdf-size-warning'],
      ['B-030', 'pdf-paper-size'],
    ] as const) {
      expect(docs.backlog, `BACKLOG.md resolved ${id}`).toMatch(
        new RegExp(`${id}[\\s\\S]{0,1200}resolved[\\s\\S]{0,800}${slice}`, 'i'),
      );
    }
    expect(raw.backlog.slice(raw.backlog.indexOf('## Resolved'))).toMatch(
      /B-029[\s\S]{0,1200}(?:resolved|pdf-os-sandbox|--pdf-sandbox)/i,
    );

    expect(docs.dropIn).toMatch(/--pdf-sandbox|pdf-os-sandbox/i);
    expect(
      contextsFor(docs.dropIn, ['--pdf-sandbox', 'pdf-os-sandbox'], 500, 1500),
    ).toMatch(/host|row|check|Windows|Linux|evidence|pdf/i);

    expectPatterns(
      contextsFor(
        docs.security,
        ['--pdf-sandbox', 'chromiumSandbox'],
        800,
        3500,
      ),
      [
        [
          /opt-in|off by default|default[^.]{0,80}(?:unchanged|unsandboxed|false)/i,
          'security default',
        ],
        [/OS sandbox/i, 'OS sandbox'],
        [/no (?:silent )?fallback/i, 'no fallback'],
        [/root/i, 'root'],
        [/container/i, 'container'],
        [/non-root/i, 'non-root'],
        [/Linux/i, 'Linux'],
        [/user namespace/i, 'user namespaces'],
        [/\bCSP\b|Content Security Policy/i, 'CSP'],
        [/escaped (?:attachment|content)/i, 'escaped attachments'],
        [/container(?:\/| or )VM/i, 'container/VM'],
        [
          /fixed[^.]{0,120}(?:error|message|guidance|text)|(?:error|message|guidance|text)[^.]{0,120}fixed/i,
          'fixed guidance',
        ],
        [/command[- ]line|raw|local path/i, 'no raw detail'],
      ],
    );
    expectContainsAll(docs.security, ['--pdf-footer']);
    expect(contextsFor(docs.security, ['--pdf-footer'], 500, 2000)).toMatch(
      /sanit|escap/i,
    );

    expectContainsAll(unreleased, [
      '--pdf-sandbox',
      'chromiumSandbox',
      '--pdf-paper',
    ]);
    expectPatterns(unreleased, [
      [/B-029|pdf-os-sandbox/i, 'B-029 resolution'],
      [/opt-in|off by default/i, 'opt-in/default off'],
      [/sandbox/i, 'sandbox'],
      [
        /default[^.]{0,120}(?:unchanged|unsandboxed|off)|off by default/i,
        'default unchanged',
      ],
      [/--pdf-footer|B-022/, 'footer sibling preserved'],
      [
        /B-028|PDF size warning|pdf-size-warning/i,
        'size warning sibling preserved',
      ],
    ]);
    expect(
      raw.changelog.slice(unreleasedStart + unreleasedRaw.length),
    ).not.toMatch(/pdf-os-sandbox|--pdf-sandbox/i);
  });

  it('preserves landed size-warning facts, plain English in every locale and reworded PdfOptions sentences', () => {
    expectPatterns(
      contextsFor(docs.pdf, ['PDF size warning', '--max-size'], 500, 2500),
      [
        [/--max-size/, 'max-size'],
        [/default 10 MB|default 10|10\s*MB/i, 'default 10 MB'],
        [/plain English/i, 'plain English'],
        [/every locale|--locale de/i, 'every locale'],
        [/1,048,577|1\.0\s*MB/i, 'rounding example'],
        [/one[- ]decimal|MiB/i, 'one-decimal MiB'],
        [/advisory|no hard cap|not a cap/i, 'advisory'],
        [/stream/i, 'streaming'],
      ],
    );
    expect(docs.pdf).toMatch(
      /tolkira: warning: PDF is [\s\S]{1,100}? MB, above the [\s\S]{1,60}? MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits\. Reduce scope or attachments, or use browser print for a filtered view\./i,
    );
    expect(contextsFor(docs.pdf, ['renderPdf'], 500, 2000)).toMatch(
      /silent|without (?:a )?warning|does not warn|no warning/i,
    );
    expectPatterns(
      contextsFor(docs.agent, ['PDF size warning', '--max-size'], 500, 2500),
      [[/plain English/i, 'plain English']],
    );
    expectPatterns(docs.agent, [
      [/every locale|--locale de/i, 'every locale'],
      [/tolkira: warning: PDF is/, 'exact warning line'],
      [/1,048,577|1\.0\s*MB/i, 'rounding example'],
    ]);
    expect(contextsFor(docs.agent, ['renderPdf'], 500, 2000)).toMatch(
      /does not warn|without (?:a )?warning|silent|no warning/i,
    );
    expectPatterns(docs.i18n, [
      [/plain English/i, 'plain English'],
      [/every locale/i, 'every locale'],
      [/no PDF[- ]?(?:specific )?catalog key/i, 'no PDF catalog key'],
      [/\bMB\b/, 'MB label'],
      [/one[- ]decimal|MiB/i, 'one-decimal MiB'],
    ]);

    for (const [name, text] of [
      ['docs/PDF.md', docs.pdf],
      ['docs/AGENT-INTERFACE.md', docs.agent],
    ] as const) {
      const sentenceMatches = [
        ...text.matchAll(
          /PdfOptions[^.]{0,120}adds no size or warning option/gi,
        ),
      ];
      expect(
        sentenceMatches.length,
        `${name} PdfOptions sentence`,
      ).toBeGreaterThan(0);
      for (const match of sentenceMatches) {
        expect(match[0], `${name} drops unchanged`).not.toMatch(
          /\bunchanged\b/i,
        );
      }
      expectPatterns(
        contextsFor(text, ['adds no size or warning option'], 450, 450),
        [
          [/adds no size or warning option/i, 'adds no size or warning option'],
          [/CLI-only|CLI only/i, 'CLI-only warning'],
          [
            /silent|does not warn|without (?:a )?warning|no warning/i,
            'silent API',
          ],
        ],
      );
    }
  });

  it('removes stale claims across current docs and keeps GLOSSARY term-only and landed sibling statuses', () => {
    const staleClaims: Array<[RegExp, string]> = [
      [/not OS-sandboxed/i, 'not OS-sandboxed claim'],
      [/no opt-in OS sandbox/i, 'no opt-in OS sandbox claim'],
      [/custom paper unsupported/i, 'custom paper unsupported claim'],
      [/\bno custom paper\b/i, 'no custom paper claim'],
      [/\bno custom footer\b/i, 'no custom footer claim'],
      [/\bonly deviations\b/i, 'only deviations claim'],
      [/\bB-029\s+tracks\b/i, 'open B-029 tracks claim'],
      [/sandbox\s+(?:is|remains?)\s+B-029\b/i, 'open sandbox B-029 claim'],
      [/\bB-027 and B-029\b/i, 'open B-027/B-029 claim'],
      [
        /Revisit the sandbox[^\n]{0,160}\(B-029\)/i,
        'stale revisit sandbox claim',
      ],
      [
        /\bB-029\s+(?:is\s+)?(?:open|deferred|unscheduled)\b/i,
        'open B-029 claim',
      ],
      [
        /(?:container or VM|container\/VM)\s*\(B-029\)/i,
        'stale B-029 open marker',
      ],
      [/`?PdfOptions`?\s+is\s+unchanged/i, 'stale PdfOptions unchanged claim'],
    ];
    for (const [name, text] of currentSurfaces) {
      for (const [pattern, label] of staleClaims) {
        expect(text, `${name}: ${label}`).not.toMatch(pattern);
      }
    }
    for (const [name, text] of currentSurfaces) {
      if (!/SUID/i.test(text)) continue;
      const context = contextsFor(text, ['SUID'], 250, 350);
      expect(context, `${name} verified no-SUID-helper wording`).toMatch(
        /\bships no SUID(?:\s+sandbox)? helper\b/i,
      );
      expect(context, `${name} no SUID availability claim wording`).toMatch(
        /not verified or documented as available/i,
      );
      expect(context, `${name} no unproven SUID availability`).not.toMatch(
        /SUID[^.\n]{0,120}(?:\bis\s+(?:available|required|supported)|remains?\s+available)/i,
      );
    }

    expect(docs.glossary).toMatch(/PDF size warning/i);
    const glossaryTerm = contextsFor(
      docs.glossary,
      ['PDF size warning'],
      250,
      800,
    );
    expectPatterns(glossaryTerm, [
      [/--max-size/, 'max-size'],
      [/10\s*MB/i, '10 MB'],
      [/1,048,577|1\.0\s*MB/, 'rounding example'],
      [/renderPdf[^.]{0,100}silent|stays silent/i, 'silent API'],
    ]);
    expect(raw.glossary).not.toMatch(/\*\*[^*\n]*sandbox[^*\n]*\*\*/i);

    const i18nWarn = contextsFor(
      docs.i18n,
      ['PDF/size warnings', 'PDF size warning', 'size warnings'],
      250,
      600,
    );
    expectPatterns(i18nWarn, [
      [/plain English|English/i, 'plain English'],
      [/every locale|locale/i, 'locale'],
      [/\bMB\b/, 'MB'],
      [/one[- ]decimal|MiB/i, 'one-decimal MiB'],
    ]);
    expect(docs.i18n).toMatch(/no PDF[- ]?(?:specific )?catalog key/i);
  });
});
