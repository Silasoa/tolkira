import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { generate as compatGenerate } from '../../src/compat/cucumber-html-reporter.js';
import {
  CucumberHtmlStream,
  generateReport,
  renderReport,
  summarizeReport,
  type RenderReportOptions,
  type SummaryOptions,
} from '../../src/index.js';
import { loadEnvelopes } from '../../src/input/load.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { escapeHtml } from '../../src/render/escape.js';
import { renderHtml } from '../../src/render/html.js';
import { BASELINE_CSS, REPORT_CSS } from '../../src/render/styles.js';
import {
  CLIENT_SCRIPT_SHA256,
  REPORT_CSS_SHA256,
} from '../helpers/asset-pins.js';
import { styleBlock } from '../helpers/baseline-helpers.js';
import {
  javascriptScripts,
  scriptBlocks,
} from '../helpers/baseline-s4-helpers.js';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import { sectionAt } from '../helpers/render-helpers.js';

const slowestFixture = legacyFixture('slowest-s14.json');
const emptyAllUnexecuted = messagesFixture('empty-all-unexecuted.ndjson');
const skippedOnly = messagesFixture('skipped-only.ndjson');
const secondFixture = messagesFixture('second.ndjson');
const outlineFixture = messagesFixture('examples-tables.ndjson');

// Non-static default render bytes (re-pinned on client changes) for the legacy fixture (S14 adds no slowest markup/CSS).
const PLAIN_REPORT_SHA256 =
  '2a2990e0a350107e9329e4875596342dcfc8690d93ea42c6d90b1c37d0c86cd3';
const SLOWEST_CSS_CEILING = 4_000;

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-s14-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function withSlowest<T extends object>(options: T, slowest: unknown): T {
  return { ...options, slowest };
}

async function failed(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error;
  }
  throw new Error('expected the promise to reject');
}

function sourceText(relativePath: string): string {
  return readFileSync(
    new URL(`../../${relativePath}`, import.meta.url),
    'utf8',
  );
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function escapeRegex(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function panelSection(html: string, label = 'Slowest scenarios'): string {
  const marker = `aria-label="${label}"`;
  const index = html.indexOf(marker);
  if (index < 0) return '';
  const start = html.lastIndexOf('<section', index);
  return start < 0 ? '' : sectionAt(html, start);
}

function slowestList(html: string, label = 'Slowest scenarios'): string {
  const pattern = new RegExp(
    `<(?:ol|ul)\\b[^>]*aria-label="${escapeRegex(label)}"[^>]*>([\\s\\S]*?)<\\/(?:ol|ul)>`,
  );
  return pattern.exec(html)?.[1] ?? '';
}

function listRows(listInner: string): string[] {
  return [...listInner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(
    (match) => match[1] ?? '',
  );
}

function listItemTags(listInner: string): string[] {
  return [...listInner.matchAll(/<li\b[^>]*>/g)].map((match) => match[0] ?? '');
}

function visibleText(markup: string): string {
  return markup
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function anchorOpeningTag(html: string, id: string): string {
  const marker = `id="${id}"`;
  const index = html.indexOf(marker);
  if (index < 0) return '';
  const start = html.lastIndexOf('<', index);
  return html.slice(start, html.indexOf('>', index) + 1);
}

function rowHrefs(row: string): string[] {
  return [...row.matchAll(/href="#(scenario-\d+-\d+)"/g)].map(
    (match) => match[1] ?? '',
  );
}

interface ExpectedRow {
  name: string;
  feature: string;
  status: string;
  duration: string;
  source: string;
  uri: string;
}

function expectRankedRows(
  html: string,
  rows: string[],
  expected: ExpectedRow[],
  label = 'Slowest scenarios',
): void {
  expect(rows).toHaveLength(expected.length);
  for (const [index, entry] of expected.entries()) {
    const row = rows[index] ?? '';
    const text = visibleText(row);
    const position = index + 1;
    expect(text, `${label} row ${position} rank`).toMatch(
      new RegExp(`^#?\\s*${position}(?:[.)])?(?:\\s|$)`),
    );
    expect(text, `${label} row ${position} name`).toContain(entry.name);
    expect(text, `${label} row ${position} feature`).toContain(entry.feature);
    expect(text, `${label} row ${position} status`).toContain(entry.status);
    expect(text, `${label} row ${position} duration`).toContain(entry.duration);
    expect(text, `${label} row ${position} source`).toContain(entry.source);
    const hrefs = rowHrefs(row);
    expect(hrefs.length, `${label} row ${position} anchor`).toBeGreaterThan(0);
    for (const href of hrefs) {
      const tag = anchorOpeningTag(html, href);
      expect(tag, `${label} row ${position} target ${href}`).toContain(
        'data-scenario',
      );
      expect(tag, `${label} row ${position} target uri`).toContain(
        `data-uri="${escapeHtml(entry.uri)}"`,
      );
      expect(tag, `${label} row ${position} target name`).toContain(
        `data-scenario-name="${escapeHtml(entry.name)}"`,
      );
    }
  }
}

const TOP_THREE: ExpectedRow[] = [
  {
    name: 'zulu tie',
    feature: 'Alpha',
    status: 'Failed',
    duration: '50 ms',
    source: 'features/alpha.feature:8',
    uri: 'features/alpha.feature',
  },
  {
    name: 'alpha tie',
    feature: 'Beta',
    status: 'Passed',
    duration: '50 ms',
    source: 'features/beta.feature:3',
    uri: 'features/beta.feature',
  },
  {
    name: 'charlie forty',
    feature: 'Beta',
    status: 'Passed',
    duration: '40 ms',
    source: 'features/beta.feature:4',
    uri: 'features/beta.feature',
  },
];

const ALL_ROWS: ExpectedRow[] = [
  ...TOP_THREE,
  {
    name: 'delta forty',
    feature: 'Beta',
    status: 'Passed',
    duration: '40 ms',
    source: 'features/beta.feature:5',
    uri: 'features/beta.feature',
  },
  {
    name: 'thirty ms',
    feature: 'Beta',
    status: 'Passed',
    duration: '30 ms',
    source: 'features/beta.feature:6',
    uri: 'features/beta.feature',
  },
  {
    name: 'ten ms',
    feature: 'Alpha',
    status: 'Passed',
    duration: '10 ms',
    source: 'features/alpha.feature:3',
    uri: 'features/alpha.feature',
  },
  {
    name: 'scenario "><img src=x onerror=alert(1)>',
    feature: 'Hostile <script>alert(1)</script>',
    status: 'Passed',
    duration: '2 ms',
    source: 'features/hostile.feature:3',
    uri: 'features/hostile.feature',
  },
  {
    name: 'zero ms',
    feature: 'Beta',
    status: 'Passed',
    duration: '0 ms',
    source: 'features/beta.feature:7',
    uri: 'features/beta.feature',
  },
];

describe('S14 slowest API option and validation', () => {
  it('accepts slowest 1 and 50 on generateReport/renderReport without changing the summary', async () => {
    const plain = await generateReport(slowestFixture, {
      title: 'Slowest parity',
    });

    for (const [requested, shown] of [
      [1, 1],
      [50, 8],
    ] as const) {
      const generated = await generateReport(
        slowestFixture,
        withSlowest({ title: 'Slowest parity' }, requested),
      );
      expect(generated.summary).toEqual(plain.summary);
      expect(JSON.stringify(generated.summary)).toBe(
        JSON.stringify(plain.summary),
      );
      expect(generated.html).not.toBe(plain.html);
      expect(generated.html).toContain(`Top ${shown} by scenario duration.`);
      expect(
        await renderReport(
          slowestFixture,
          withSlowest({ title: 'Slowest parity' }, requested),
        ),
      ).toBe(generated.html);
    }

    const undefinedGenerated = await generateReport(
      slowestFixture,
      withSlowest({ title: 'Slowest parity' }, undefined),
    );
    expect(undefinedGenerated.html).toBe(plain.html);
    expect(undefinedGenerated.summary).toEqual(plain.summary);
    expect(
      await renderReport(
        slowestFixture,
        withSlowest({ title: 'Slowest parity' }, undefined),
      ),
    ).toBe(plain.html);
  });

  it('rejects invalid slowest values on file APIs before reading the input', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const invalidValues: unknown[] = [
      0,
      51,
      -1,
      1.5,
      2.5,
      50.1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '5',
      '',
      null,
      true,
      false,
      [],
      [3],
      {},
      { n: 3 },
    ];
    const calls = [
      [
        'generateReport',
        (value: unknown) => generateReport(broken, withSlowest({}, value)),
      ],
      [
        'renderReport',
        (value: unknown) => renderReport(broken, withSlowest({}, value)),
      ],
    ] as const;

    for (const [name, call] of calls) {
      for (const value of invalidValues) {
        const label = `${name} ${JSON.stringify(value)}`;
        const error = await failed(call(value));
        expect(error.message, label).toMatch(/slowest/i);
        expect(error.message, label).toMatch(/1\D{1,16}50/);
        expect(error.message, label).not.toContain('Invalid JSON');
      }
    }
  });

  it('declares slowest only on the file report options and keeps it off summary and stream types', () => {
    const optionsSource = sourceText('src/options.ts');
    const renderBlock =
      /export interface RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const baselineBlock =
      /export interface BaselineRenderOptions extends RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const summaryBlock =
      /export interface SummaryOptions extends BaselineRenderOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const reportFileBlock =
      /export interface ReportFileOptions extends BaselineRenderOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';

    expect(renderBlock).not.toMatch(/slowest/);
    expect(baselineBlock).not.toMatch(/slowest/);
    expect(summaryBlock).not.toMatch(/slowest/);
    expect(reportFileBlock).toMatch(/slowest\?:\s*number/);

    const indexSource = sourceText('src/index.ts');
    expect(indexSource).toMatch(/\bReportFileOptions\b/);
    const renderSignature =
      /export function renderReport\([\s\S]*?\)\s*:\s*Promise<string>/.exec(
        indexSource,
      )?.[0] ?? '';
    expect(renderSignature).toMatch(/options:\s*ReportFileOptions/);

    const generateDecl =
      /export interface GenerateReportOptions extends ([A-Za-z]+) \{([\s\S]*?)\n\}/.exec(
        sourceText('src/run.ts'),
      );
    expect(generateDecl, 'GenerateReportOptions declaration').not.toBeNull();
    const generateParent = generateDecl?.[1] ?? '';
    const generateBlock = generateDecl?.[2] ?? '';
    expect(
      generateParent === 'ReportFileOptions' ||
        /slowest\?:\s*number/.test(generateBlock),
      'GenerateReportOptions accepts slowest',
    ).toBe(true);

    const typeOnly = (): void => {
      // @ts-expect-error slowest is not a RenderReportOptions field.
      const stream = new CucumberHtmlStream({ slowest: 3 });
      // @ts-expect-error slowest is not part of RenderReportOptions.
      const renderOptions: RenderReportOptions = { slowest: 3 };
      // @ts-expect-error slowest is not a SummaryOptions field.
      const summaryOptions: SummaryOptions = { slowest: 3 };
      // @ts-expect-error slowest is not a summarizeReport option.
      const summarized = summarizeReport('unused', { slowest: 3 });
      expect(stream).toBeInstanceOf(CucumberHtmlStream);
      expect(renderOptions).toBeTypeOf('object');
      expect(summaryOptions).toBeTypeOf('object');
      expect(summarized).toBeInstanceOf(Promise);
    };
    expect(typeOnly).toBeTypeOf('function');
  });

  it('ignores slowest on summarizeReport, renderHtml, the stream and the compat shim', async () => {
    const summaryPlain = await summarizeReport(slowestFixture);
    const summarySlow = await summarizeReport(
      slowestFixture,
      withSlowest({}, 3),
    );
    expect(JSON.stringify(summarySlow)).toBe(JSON.stringify(summaryPlain));

    const envelopes = await loadEnvelopes(slowestFixture);
    const htmlPlain = await renderHtml(envelopes, { title: 'Ignore' });
    expect(
      await renderHtml(envelopes, withSlowest({ title: 'Ignore' }, 3)),
    ).toBe(htmlPlain);
    expect(
      await renderHtml(envelopes, withSlowest({ title: 'Ignore' }, 'bad')),
    ).toBe(htmlPlain);

    const streamHtml = async (
      options: RenderReportOptions,
    ): Promise<string> => {
      let html = '';
      const stream = Readable.from(envelopes).pipe(
        new CucumberHtmlStream(options),
      );
      for await (const chunk of stream) html += chunk as string;
      return html;
    };
    const streamBase: RenderReportOptions = { title: 'Stream ignore' };
    const streamPlain = await streamHtml(streamBase);
    for (const value of [3, 'bad'] as unknown[]) {
      expect(await streamHtml(withSlowest(streamBase, value))).toBe(
        streamPlain,
      );
    }
    expect(streamPlain).not.toContain('Slowest scenarios');

    const dir = await tempDir('tolkira-s14-compat-');
    const plainOutput = path.join(dir, 'plain.html');
    const flaggedOutput = path.join(dir, 'flagged.html');
    const plain = await compatGenerate({
      jsonFile: slowestFixture,
      output: plainOutput,
    });
    const flagged = await compatGenerate({
      jsonFile: slowestFixture,
      output: flaggedOutput,
      slowest: 3,
    });
    expect(flagged.warnings.some((entry) => entry.includes('slowest'))).toBe(
      true,
    );
    expect(flagged.warnings.join('\n')).toMatch(/ignored/i);
    expect(await readFile(flaggedOutput, 'utf8')).toBe(
      await readFile(plainOutput, 'utf8'),
    );
    expect(flagged.summary).toEqual(plain.summary);
  });
});

describe('S14 slowest panel rendering', () => {
  it('orders by duration descending with URI then name tie-breaks and caps to n', async () => {
    const html1 = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest one' }, 1),
    );
    const section1 = panelSection(html1);
    const rows1 = listRows(slowestList(section1));
    expect(section1).toContain('Top 1 by scenario duration.');
    expectRankedRows(html1, rows1, TOP_THREE.slice(0, 1));

    const html3 = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest three' }, 3),
    );
    const section3 = panelSection(html3);
    expect(section3).toMatch(/<h[2-4][^>]*>Slowest scenarios<\/h[2-4]>/);
    expect(section3).toContain('Top 3 by scenario duration.');
    const rows3 = listRows(slowestList(section3));
    expectRankedRows(html3, rows3, TOP_THREE);
    expect(section3).not.toContain('baselineFeature');
    expect(rows3[0]).toContain('<span class="triageMore">Alpha</span>');
    expect(REPORT_CSS).toContain('.triageMore{');
    expect(REPORT_CSS).toMatch(/\.triageCounts\{[^}]*overflow-wrap:anywhere/);
    expect(REPORT_CSS).toMatch(/\.triage h2\{[^}]*overflow-wrap:anywhere/);
    expect(REPORT_CSS).toMatch(/\.triageLead\{[^}]*overflow-wrap:anywhere/);
    expect(REPORT_CSS).toMatch(
      /\.triageScenarios a\{[^}]*grid-template-columns:minmax\(0,max-content\)/,
    );
    expect(REPORT_CSS).toMatch(
      /\.triageStatus\{[^}]*flex:0 1 auto[^}]*min-width:0[^}]*overflow-wrap:anywhere/,
    );
    expect(visibleText(slowestList(section3))).not.toContain('delta forty');
    expect(visibleText(slowestList(section3))).not.toContain('thirty ms');

    const html4 = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest four' }, 4),
    );
    const section4 = panelSection(html4);
    expect(section4).toContain('Top 4 by scenario duration.');
    const rows4 = listRows(slowestList(section4));
    expectRankedRows(html4, rows4, ALL_ROWS.slice(0, 4));
  });

  it('marks slowest rows with slowestItem and leaves ordinary triage rows unchanged', async () => {
    const flagged = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest markers' }, 3),
    );
    const slowestTags = listItemTags(slowestList(panelSection(flagged)));

    expect(slowestTags).toHaveLength(3);
    for (const tag of slowestTags) {
      expect(tag).toContain('class="triageItem slowestItem"');
    }

    const triageMarkup = flagged.slice(flagged.indexOf('data-triage'));
    const ordinaryClasses = [
      ...triageMarkup.matchAll(
        /<li\b[^>]*class="([^"]*\btriageItem\b[^"]*)"[^>]*>/g,
      ),
    ].map((match) => match[1] ?? '');
    expect(ordinaryClasses.length).toBeGreaterThan(0);
    for (const className of ordinaryClasses) {
      expect(className).toBe('triageItem');
    }
  });

  it('excludes unexecuted and skipped rows and omits the panel without eligible scenarios', async () => {
    const html = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest all' }, 50),
    );
    const section = panelSection(html);
    expect(section).toContain('Top 8 by scenario duration.');
    const rows = listRows(slowestList(section));
    expectRankedRows(html, rows, ALL_ROWS);
    const listText = visibleText(slowestList(section));
    expect(listText).not.toContain('skipped slow');
    expect(listText).not.toContain('unexecuted row');
    expect(rows).toHaveLength(8);

    const skipped = await renderReport(
      skippedOnly,
      withSlowest({ title: 'Skipped only' }, 5),
    );
    expect(skipped).not.toContain('Slowest scenarios');
    expect(skipped).not.toContain('Top 5 by scenario duration.');
    expect(panelSection(skipped)).toBe('');

    const empty = await renderReport(
      emptyAllUnexecuted,
      withSlowest({ title: 'No executed' }, 5),
    );
    expect(empty).not.toContain('Slowest scenarios');
    expect(empty).not.toContain('Top 5 by scenario duration.');
    expect(panelSection(empty)).toBe('');
  });

  it('reports shown rows in the note when fewer scenarios executed than requested', async () => {
    const html = await renderReport(
      secondFixture,
      withSlowest({ title: 'Two executed' }, 5),
    );
    const section = panelSection(html);
    expect(section).toContain('Top 2 by scenario duration.');
    const rows = listRows(slowestList(section));
    expect(rows).toHaveLength(2);
    expectRankedRows(html, rows, [
      {
        name: 'Second scenario',
        feature: 'Second feature',
        status: 'Failed',
        duration: '10 ms',
        source: 'features/second.feature:6',
        uri: 'features/second.feature',
      },
      {
        name: 'Second scenario',
        feature: 'Second feature',
        status: 'Passed',
        duration: '1.9 ms',
        source: 'features/second.feature',
        uri: 'features/second.feature',
      },
    ]);
    const text = visibleText(slowestList(section));
    expect(text.match(/Second scenario/g)).toHaveLength(2);
    expect(text).not.toContain('Failing scenario');
    expect(text).not.toContain('Attach a screenshot');
  });

  it('sits after the incident and baseline panels and before triage', async () => {
    const baseline = await summarizeReport(slowestFixture);
    const html = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Order', baseline }, 4),
    );
    const incident = html.indexOf('id="incident"');
    const baselinePanel = html.indexOf('class="baselinePanel"');
    const slowest = html.indexOf('aria-label="Slowest scenarios"');
    const triage = html.indexOf('data-triage');

    expect(incident, 'incident').toBeGreaterThan(-1);
    expect(baselinePanel, 'baseline panel').toBeGreaterThan(incident);
    expect(slowest, 'slowest panel').toBeGreaterThan(baselinePanel);
    expect(triage, 'triage').toBeGreaterThan(slowest);
  });

  it('includes outline labels and example coordinates in panel rows', async () => {
    const html = await renderReport(
      outlineFixture,
      withSlowest({ title: 'Outline slowest' }, 50),
    );
    const section = panelSection(html);
    const listText = visibleText(slowestList(section));
    expect(listText).toContain('These are passing #1.1');
    expect(listText).toContain('These are passing #1.2');
    expect(listText).toContain('These are failing #2.1');
    expect(listText).toContain('These are failing #2.2');
    expect(listText).toContain('Eating cucumbers with 0 friends');
    expect(listText).toContain('Eating cucumbers');
  });

  it('localizes heading, note, list label and statuses in German while keeping test data verbatim', async () => {
    const english = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Slowest' }, 3),
    );
    expect(english).toContain('Slowest scenarios');
    expect(english).toContain('Top 3 by scenario duration.');
    expect(panelSection(english)).toContain('Failed');
    expect(panelSection(english)).toContain('Passed');

    const german = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Langsamste', locale: 'de' }, 3),
    );
    const section = panelSection(german, 'Langsamste Szenarien');
    expect(section).not.toBe('');
    expect(section).toMatch(/<h[2-4][^>]*>Langsamste Szenarien<\/h[2-4]>/);
    expect(section).toContain('Die 3 langsamsten nach Szenariodauer.');
    expect(section).toContain('Fehlgeschlagen');
    expect(section).toContain('Bestanden');
    expect(section).not.toContain('Slowest scenarios');
    expect(section).not.toContain('Top 3 by scenario duration.');
    for (const name of [
      'zulu tie',
      'alpha tie',
      'charlie forty',
      'Alpha',
      'Beta',
    ]) {
      expect(section, name).toContain(name);
    }

    const germanFew = await renderReport(
      secondFixture,
      withSlowest({ title: 'Zwei', locale: 'de' }, 5),
    );
    expect(panelSection(germanFew, 'Langsamste Szenarien')).toContain(
      'Die 2 langsamsten nach Szenariodauer.',
    );
  });

  it('renders the German singular slowest note when --slowest 1 caps a multi-scenario run', async () => {
    const germanOne = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Eins', locale: 'de' }, 1),
    );
    const capped = panelSection(germanOne, 'Langsamste Szenarien');
    expect(capped).toContain('Das 1 langsamste Szenario nach Szenariodauer.');
    expect(capped).not.toContain('Die 1 langsamsten');

    const englishOne = await renderReport(
      slowestFixture,
      withSlowest({ title: 'One' }, 1),
    );
    expect(panelSection(englishOne)).toContain('Top 1 by scenario duration.');
  });

  it('renders the German singular slowest note when --slowest 5 shows one executed scenario', async () => {
    const germanSingleExecuted = await renderReport(
      legacyFixture('minimal.json'),
      withSlowest({ title: 'Eins', locale: 'de' }, 5),
    );
    const cappedSingle = panelSection(
      germanSingleExecuted,
      'Langsamste Szenarien',
    );
    expect(cappedSingle).toContain(
      'Das 1 langsamste Szenario nach Szenariodauer.',
    );
    expect(cappedSingle).not.toContain('Die 1 langsamsten');
  });

  it('escapes hostile names inertly, strips bidi marks and renders them as text', async () => {
    const html = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Hostile' }, 50),
    );
    const section = panelSection(html);
    const list = slowestList(section);

    expect(list).toContain('Hostile &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(list).toContain(
      'scenario &quot;&gt;&lt;img src=x onerror=alert(1)&gt;',
    );
    expect(list).not.toContain('<script>alert(1)</script>');
    expect(list).not.toContain('<img src=x');
    expect(list).not.toContain('\u202e');
    expect(visibleText(list)).toContain('Hostile <script>alert(1)</script>');
    expect(visibleText(list)).toContain(
      'scenario "><img src=x onerror=alert(1)>',
    );
    expect(visibleText(list)).toContain('features/hostile.feature:3');
  });

  it('keeps the panel in static reports with no scripts or toolbar controls', async () => {
    const html = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Static slowest', static: true }, 3),
    );
    const section = panelSection(html);

    expect(/<script\b/i.test(html)).toBe(false);
    expect(scriptBlocks(html)).toEqual([]);
    expect(html).not.toContain('class="toolbar"');
    expect(section).not.toBe('');
    expect(section).toContain('Top 3 by scenario duration.');
    const rows = listRows(slowestList(section));
    expect(rows).toHaveLength(3);
    expect(visibleText(rows[0] ?? '')).toContain('zulu tie');
    expect(rowHrefs(rows[0] ?? '')).toHaveLength(1);
  });

  it('keeps no-flag report bytes at the pinned default and emits no slowest markup or CSS', async () => {
    const plain = await renderReport(slowestFixture, {
      title: 'Tolkira report',
    });
    expect(sha256(plain)).toBe(PLAIN_REPORT_SHA256);
    expect(plain).not.toContain('Slowest scenarios');
    expect(plain).not.toContain('scenario duration');
    expect(plain).not.toContain('<li class="triageItem slowestItem">');
    expect(styleBlock(plain)).toBe(REPORT_CSS);

    const explicitUndefined = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Tolkira report' }, undefined),
    );
    expect(explicitUndefined).toBe(plain);

    const generated = await generateReport(slowestFixture, {
      title: 'Tolkira report',
    });
    expect(generated.html).toBe(plain);
  });

  it('adds no client script and pins conditional CSS asset-size evidence', async () => {
    const plain = await renderReport(slowestFixture, { title: 'Assets' });
    const flagged = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Assets' }, 3),
    );

    expect(sha256(CLIENT_SCRIPT)).toBe(CLIENT_SCRIPT_SHA256);
    expect(sha256(REPORT_CSS)).toBe(REPORT_CSS_SHA256);
    expect(BASELINE_CSS.length).toBeLessThanOrEqual(6_000);
    expect(javascriptScripts(flagged)).toEqual(javascriptScripts(plain));
    expect(javascriptScripts(plain)).toContain(CLIENT_SCRIPT);
    expect(styleBlock(plain)).toBe(REPORT_CSS);

    const flaggedStyle = styleBlock(flagged);
    expect(flaggedStyle.startsWith(REPORT_CSS)).toBe(true);
    const addedCss = flaggedStyle.slice(REPORT_CSS.length);
    expect(addedCss.length).toBeLessThanOrEqual(SLOWEST_CSS_CEILING);

    const staticFlagged = await renderReport(
      slowestFixture,
      withSlowest({ title: 'Static assets', static: true }, 3),
    );
    expect(scriptBlocks(staticFlagged)).toEqual([]);
    expect(styleBlock(staticFlagged).startsWith(REPORT_CSS)).toBe(true);
  });
});

describe('S14 slowest catalog copy', () => {
  it('ships the required English and German slowest keys with descriptions and parity', async () => {
    const en = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/en.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, { message: string; description: string }>;
    const de = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/de.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, string>;
    const required: Record<string, [string, string]> = {
      'report.slowestHeading': ['Slowest scenarios', 'Langsamste Szenarien'],
      'report.slowestNote': [
        'Top {count} by scenario duration.',
        '{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}',
      ],
      'report.slowestList': ['Slowest scenarios', 'Langsamste Szenarien'],
    };

    for (const [key, [english, german]] of Object.entries(required)) {
      expect(en[key]?.message, `en: ${key}`).toBe(english);
      expect(
        en[key]?.description?.trim(),
        `en description: ${key}`,
      ).toBeTruthy();
      expect(de[key], `de: ${key}`).toBe(german);
    }
    expect(en['report.slowestNote']?.message).toContain('{count}');
    expect(de['report.slowestNote']).toContain(
      '{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}',
    );
    expect(Object.keys(en)).toEqual(Object.keys(en).sort());
    expect(Object.keys(de)).toEqual(Object.keys(de).sort());
    expect(Object.keys(de)).toEqual(Object.keys(en));
  });
});
