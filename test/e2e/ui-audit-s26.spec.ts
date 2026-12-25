import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';

const tagFixture = legacyFixture('tag-expressions.json');
const minimalFixture = legacyFixture('minimal.json');
const NOTE_SUFFIX = 'Use Expand all scenarios to open the rest.';

interface LegacyScenario {
  name: string;
  status: string;
  tags?: string[];
}

interface LegacyFeature {
  name: string;
  uri: string;
  scenarios: LegacyScenario[];
}

function legacyRun(features: LegacyFeature[]): string {
  return JSON.stringify(
    features.map((feature) => ({
      uri: feature.uri,
      name: feature.name,
      keyword: 'Feature',
      elements: feature.scenarios.map((scenario, index) => ({
        keyword: 'Scenario',
        type: 'scenario',
        name: scenario.name,
        line: index + 3,
        ...(scenario.tags === undefined ? {} : { tags: scenario.tags }),
        steps: [
          {
            keyword: 'Given ',
            name: 'a step',
            result: { status: scenario.status, duration: 1 },
          },
        ],
      })),
    })),
  );
}

const WHITESPACE_RUN = legacyRun([
  {
    name: 'Search feature',
    uri: 'features/search.feature',
    scenarios: [
      { name: 'alpha one', status: 'passed', tags: ['@a'] },
      { name: 'beta two', status: 'failed', tags: ['@b'] },
      { name: 'gamma three', status: 'passed', tags: ['@a'] },
    ],
  },
]);

const CAP_RUN = legacyRun([
  {
    name: 'Cap feature',
    uri: 'features/cap.feature',
    scenarios: Array.from({ length: 25 }, (_, index) => ({
      name: `Cap scenario ${index + 1}`,
      status: index === 0 ? 'failed' : 'passed',
      tags: ['@a'],
    })),
  },
]);

const DEEP_RUN = legacyRun([
  {
    name: 'Deep feature',
    uri: 'features/deep.feature',
    scenarios: [
      { name: 'lead failure', status: 'failed', tags: ['@a'] },
      { name: 'closed passed', status: 'passed', tags: ['@a'] },
      { name: 'open failure', status: 'failed', tags: ['@a'] },
      ...Array.from({ length: 14 }, (_, index) => ({
        name: `filler ${index + 1}`,
        status: 'passed',
        tags: ['@filler'],
      })),
    ],
  },
]);

function withoutIncidentPanel(html: string): string {
  const marker = html.indexOf('id="incident"');
  if (marker < 0) throw new Error('incident panel not found in report');
  const start = html.lastIndexOf('<section', marker);
  if (start < 0) throw new Error('incident section start not found');
  let depth = 0;
  let end = -1;
  for (const match of html.slice(start).matchAll(/<section\b|<\/section>/g)) {
    depth += match[0] === '</section>' ? -1 : 1;
    if (depth === 0) {
      end = start + match.index + match[0].length;
      break;
    }
  }
  if (end < 0) throw new Error('incident section end not found');
  return `${html.slice(0, start)}${html.slice(end)}`;
}

const BASELINE_OLD = legacyRun([
  {
    name: 'Baseline feature',
    uri: 'features/baseline.feature',
    scenarios: [
      { name: 'becomes fixed', status: 'failed', tags: ['@a'] },
      { name: 'stays passed', status: 'passed', tags: ['@a'] },
      { name: 'newly failed', status: 'passed', tags: ['@a'] },
    ],
  },
]);

const BASELINE_CURRENT = legacyRun([
  {
    name: 'Baseline feature',
    uri: 'features/baseline.feature',
    scenarios: [
      { name: 'becomes fixed', status: 'passed', tags: ['@a'] },
      { name: 'stays passed', status: 'passed', tags: ['@a'] },
      { name: 'newly failed', status: 'failed', tags: ['@a'] },
    ],
  },
]);

let whitespace: ReportFile | undefined;
let whitespaceStatic: ReportFile | undefined;
let germanWhitespace: ReportFile | undefined;
let tagReport: ReportFile | undefined;
let capReport: ReportFile | undefined;
let deepReport: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
const cleanupDirs: string[] = [];

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

test.beforeAll(async () => {
  const whitespaceInput = await writeInput(
    'whitespace.json',
    WHITESPACE_RUN,
    'tolkira-s26-whitespace-input-',
  );
  cleanupDirs.push(whitespaceInput.dir);
  whitespace = await writeReport(
    [whitespaceInput.file, minimalFixture],
    'Whitespace search',
    'tolkira-s26-whitespace-',
  );
  whitespaceStatic = await writeReport(
    [whitespaceInput.file, minimalFixture],
    'Static whitespace search',
    'tolkira-s26-whitespace-static-',
    '',
    ['--static'],
  );
  germanWhitespace = await writeReport(
    [whitespaceInput.file, minimalFixture],
    'Whitespace search DE',
    'tolkira-s26-whitespace-de-',
    'de',
  );
  tagReport = await writeReport(
    [tagFixture],
    'S26 tag state',
    'tolkira-s26-tags-',
  );
  const capInput = await writeInput(
    'cap.json',
    CAP_RUN,
    'tolkira-s26-cap-input-',
  );
  cleanupDirs.push(capInput.dir);
  capReport = await writeReport([capInput.file], 'S26 cap', 'tolkira-s26-cap-');
  const deepInput = await writeInput(
    'deep.json',
    DEEP_RUN,
    'tolkira-s26-deep-input-',
  );
  cleanupDirs.push(deepInput.dir);
  deepReport = await writeReport(
    [deepInput.file],
    'S26 deep links',
    'tolkira-s26-deep-',
  );
  const oldInput = await writeInput(
    'baseline-old.json',
    BASELINE_OLD,
    'tolkira-s26-baseline-old-',
  );
  const currentInput = await writeInput(
    'baseline-current.json',
    BASELINE_CURRENT,
    'tolkira-s26-baseline-current-',
  );
  cleanupDirs.push(oldInput.dir, currentInput.dir);
  const baselineDir = await mkdtemp(path.join(tmpdir(), 'tolkira-s26-base-'));
  cleanupDirs.push(baselineDir);
  const baselineFile = path.join(baselineDir, 'baseline.json');
  await writeFile(
    baselineFile,
    `${JSON.stringify(await summarizeReport(oldInput.file), null, 2)}\n`,
    'utf8',
  );
  baselineReport = await writeReport(
    [currentInput.file],
    'S26 baseline',
    'tolkira-s26-baseline-',
    '',
    ['--baseline', baselineFile],
  );
});

test.afterAll(async () => {
  for (const file of [
    whitespace,
    whitespaceStatic,
    germanWhitespace,
    tagReport,
    capReport,
    deepReport,
    baselineReport,
  ]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanupDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

async function urlParts(page: Page) {
  return page.evaluate(() => {
    const url = new URL(location.href);
    return {
      query: url.searchParams.get('query'),
      queries: url.searchParams.getAll('query'),
      hide: url.searchParams.getAll('hide'),
      tag: url.searchParams.get('tag'),
      tags: url.searchParams.getAll('tag'),
      utm: url.searchParams.get('utm'),
      utmSource: url.searchParams.get('utm_source'),
      utmCampaign: url.searchParams.get('utm_campaign'),
      HIDE: url.searchParams.get('HIDE'),
      TAG: url.searchParams.get('TAG'),
      QUERY: url.searchParams.get('QUERY'),
      change: url.searchParams.get('change'),
      hash: url.hash,
    };
  });
}

async function supportsHighlight(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const css = (globalThis as unknown as { CSS?: { highlights?: unknown } })
      .CSS;
    const HighlightCtor = (globalThis as unknown as { Highlight?: unknown })
      .Highlight;
    return Boolean(css?.highlights) && typeof HighlightCtor === 'function';
  });
}

async function highlightPresent(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const css = (
      globalThis as unknown as {
        CSS?: { highlights?: Map<string, unknown> };
      }
    ).CSS;
    return Boolean(css?.highlights?.has('tolkira-search'));
  });
}

async function highlightTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const css = (
      globalThis as unknown as {
        CSS?: { highlights?: Map<string, Set<Range>> };
      }
    ).CSS;
    const highlight = css?.highlights?.get('tolkira-search');
    return highlight
      ? Array.from(highlight).map((range) => range.toString())
      : [];
  });
}

async function freshGoto(page: Page, url: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(url);
}

async function scenarioIdByName(
  page: Page,
  output: string,
  name: string,
): Promise<string> {
  await page.goto(reportUrl(output));
  const id = await page
    .locator(`[data-scenario][data-scenario-name="${name}"]`)
    .getAttribute('id');
  if (!id) throw new Error(`scenario not found: ${name}`);
  return id;
}

async function expectTargetBelowTopbar(
  page: Page,
  selector: string,
  label: string,
): Promise<void> {
  await expect
    .poll(async () => {
      const bar = await page.locator('.topbar').boundingBox();
      const target = await page.locator(selector).boundingBox();
      return bar && target ? target.y - (bar.y + bar.height) : -999;
    }, label)
    .toBeGreaterThanOrEqual(-1);
}

interface HistoryCounters {
  push: number;
  replace: number;
}

async function installHistoryCounters(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const counters = { push: 0, replace: 0 };
    (
      window as unknown as {
        tolkiraHistoryCounters?: typeof counters;
      }
    ).tolkiraHistoryCounters = counters;
    const pushState = history.pushState.bind(history);
    const replaceState = history.replaceState.bind(history);
    Object.defineProperty(history, 'pushState', {
      configurable: true,
      value: (data: unknown, unused: string, url?: string | URL | null) => {
        counters.push += 1;
        pushState(data, unused, url);
      },
    });
    Object.defineProperty(history, 'replaceState', {
      configurable: true,
      value: (data: unknown, unused: string, url?: string | URL | null) => {
        counters.replace += 1;
        replaceState(data, unused, url);
      },
    });
  });
}

async function historyCounters(page: Page): Promise<HistoryCounters> {
  return page.evaluate(() => {
    const counters = (
      window as unknown as {
        tolkiraHistoryCounters?: { push: number; replace: number };
      }
    ).tolkiraHistoryCounters;
    return counters ?? { push: -1, replace: -1 };
  });
}

async function expectClearedFilterUrl(
  page: Page,
  expected: {
    hash: string;
    utm?: string | null;
    utmSource?: string | null;
    utmCampaign?: string | null;
    HIDE?: string | null;
    TAG?: string | null;
    QUERY?: string | null;
  },
): Promise<void> {
  await expect
    .poll(async () => {
      const parts = await urlParts(page);
      return {
        query: parts.query,
        queries: parts.queries,
        hide: parts.hide,
        tag: parts.tag,
        tags: parts.tags,
        change: parts.change,
        hash: parts.hash,
        utm: parts.utm,
        utmSource: parts.utmSource,
        utmCampaign: parts.utmCampaign,
        HIDE: parts.HIDE,
        TAG: parts.TAG,
        QUERY: parts.QUERY,
      };
    })
    .toEqual({
      query: null,
      queries: [],
      hide: [],
      tag: null,
      tags: [],
      change: null,
      hash: expected.hash,
      utm: expected.utm ?? null,
      utmSource: expected.utmSource ?? null,
      utmCampaign: expected.utmCampaign ?? null,
      HIDE: expected.HIDE ?? null,
      TAG: expected.TAG ?? null,
      QUERY: expected.QUERY ?? null,
    });
}

async function expectFilterControlsReset(page: Page): Promise<void> {
  await expect(page.locator('input[data-search]')).toHaveValue('');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('');
  const change = page.locator('select[data-change-filter]');
  if ((await change.count()) > 0) {
    await expect(change).toHaveValue('all');
  }
  await expect
    .poll(() =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll('button.filter[data-filter-status]'),
        ].every((button) => button.getAttribute('aria-pressed') === 'true'),
      ),
    )
    .toBe(true);
  const preset = page.locator('button[data-filter-preset]');
  if ((await preset.count()) > 0) {
    await expect(preset).toHaveAttribute('aria-pressed', 'false');
  }
}

async function expectScenarioRevealedAndFocused(
  page: Page,
  id: string,
): Promise<void> {
  const target = page.locator(`#${id}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  await expect(target).toHaveJSProperty('tagName', 'DETAILS');
  await expect(target).toHaveJSProperty('open', true);
  const ancestorsOpen = await target.evaluate((element) => {
    let node: Element | null = element.parentElement;
    while (node) {
      if (node instanceof HTMLDetailsElement && !node.open) return false;
      node = node.parentElement;
    }
    return true;
  });
  expect(ancestorsOpen, `ancestor details open for ${id}`).toBe(true);
  await expect(target.locator('summary').first()).toBeFocused();
}

async function expectIncidentFocusedBelowTopbar(page: Page): Promise<void> {
  const panel = page.locator('#incident');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveJSProperty('hidden', false);
  await expect(panel).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .toBe('incident');
  await expect(panel.locator('button[aria-expanded]').first()).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expectTargetBelowTopbar(page, '#incident', 'incident below topbar');
}

function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

test('treats whitespace-only search input as empty across rows, triage, sources, URL, note and highlight', async ({
  page,
}) => {
  const output = report(whitespace).output;
  await page.goto(reportUrl(output));
  const search = page.locator('input[data-search]');
  const triage = page.locator('[data-triage]');
  const sources = page.locator('[data-sources]');
  const note = page.locator('#tolkira-search-note');
  const live = page.locator('#tolkira-live');

  await expect(page.locator('[data-scenario]')).toHaveCount(4);
  await expect(triage).toBeVisible();
  await expect(sources).toBeVisible();

  for (const value of [' ', '   ', '\t', ' \t ']) {
    await search.fill(value);
    await expect(
      page.locator('[data-scenario]:visible'),
      JSON.stringify(value),
    ).toHaveCount(4);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
    await expect(triage).toBeVisible();
    await expect(sources).toBeVisible();
    await expect(live).toHaveText('4 of 4 scenarios visible');
    await expect(note).toBeHidden();
    await expect(note).toHaveText('');
    expect((await urlParts(page)).query, JSON.stringify(value)).toBeNull();
    if (await supportsHighlight(page)) {
      expect(await highlightPresent(page), JSON.stringify(value)).toBe(false);
    }
  }
});

test('normalizes whitespace-only URL queries on fresh load without an initial live count', async ({
  page,
}) => {
  const output = report(whitespace).output;
  for (const search of [
    '?query=%20%20&utm=mail#feature-list',
    '?query=+&utm=mail#feature-list',
  ]) {
    await freshGoto(page, reportUrl(output, search));
    const input = page.locator('input[data-search]');
    await expect(input).toHaveValue('');
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(4);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
    await expect(page.locator('[data-triage]')).toBeVisible();
    await expect(page.locator('[data-sources]')).toBeVisible();
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
    await expect(page.locator('#tolkira-search-note')).toHaveText('');
    await expect(page.locator('#tolkira-live')).toHaveText('');
    const parts = await urlParts(page);
    expect(parts.query, search).toBeNull();
    expect(parts.utm, search).toBe('mail');
    expect(parts.hash, search).toBe('#feature-list');
    if (await supportsHighlight(page)) {
      expect(await highlightPresent(page), search).toBe(false);
    }

    await input.fill(' ');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '4 of 4 scenarios visible',
    );
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(4);
    await expect(page.locator('[data-triage]')).toBeVisible();
    await expect(page.locator('[data-sources]')).toBeVisible();
    expect((await urlParts(page)).query).toBeNull();
  }
});

test('matches trimmed text and tag expressions and keeps URL and highlight in agreement', async ({
  page,
}) => {
  const output = report(tagReport).output;
  await page.goto(reportUrl(output));
  const search = page.locator('input[data-search]');
  const live = page.locator('#tolkira-live');

  await search.fill('  alpha  ');
  await expect(page.getByRole('heading', { name: 'alpha one' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'gamma three' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'beta two' })).toBeHidden();
  await expect(live).toHaveText('2 of 4 scenarios visible');
  await expect(page.locator('#tolkira-search-note')).toBeHidden();
  expect((await urlParts(page)).query).toBe('alpha');
  if (await supportsHighlight(page)) {
    expect(await highlightTexts(page)).toContain('alpha');
  }

  await search.fill('  @a and not @b  ');
  await expect(page.getByRole('heading', { name: 'alpha one' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'gamma three' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'beta two' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'delta four' })).toBeHidden();
  await expect(live).toHaveText('1 of 4 scenarios visible');
  expect((await urlParts(page)).query).toBe('@a and not @b');
});

test('caps auto-open at 20 real detail rows and keeps the search note current', async ({
  page,
}) => {
  const output = report(capReport).output;
  await page.goto(reportUrl(output));
  const search = page.locator('input[data-search]');
  const details = page.locator('details.scenario');
  const incidentRow = page.locator('#scenario-1-1');
  const note = page.locator('#tolkira-search-note');
  const live = page.locator('#tolkira-live');
  const expectedNote = (expanded: number) =>
    `${expanded} of 25 matches expanded. ${NOTE_SUFFIX}`;

  await expect(details).toHaveCount(24);
  await expect(incidentRow).not.toHaveJSProperty('tagName', 'DETAILS');
  await search.fill('@a');
  await expect(live).toHaveText('25 of 25 scenarios visible');
  await expect(page.locator('details.scenario[open]')).toHaveCount(20);
  await expect(page.locator('details.scenario:not([open])')).toHaveCount(4);
  expect(await incidentRow.evaluate((element) => 'open' in element)).toBe(
    false,
  );
  await expect(note).toBeVisible();
  await expect(note).toHaveText(expectedNote(20));

  await page.getByRole('button', { name: 'Expand all scenarios' }).click();
  await expect(page.locator('details.scenario[open]')).toHaveCount(24);
  await expect(note).toBeHidden();
  await expect(note).toHaveText('');

  await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
  await expect(page.locator('details.scenario[open]')).toHaveCount(0);
  await expect(note).toBeVisible();
  await expect(note).toHaveText(expectedNote(0));

  const firstSummary = details.first().locator('summary').first();
  await firstSummary.click();
  await expect(note).toHaveText(expectedNote(1));
  await firstSummary.click();
  await expect(note).toHaveText(expectedNote(0));

  await page.getByRole('button', { name: 'Expand all scenarios' }).click();
  await expect(note).toBeHidden();

  const passedChip = page.locator('button.filter[data-filter-status="passed"]');
  await passedChip.click();
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(1);
  await expect(note).toBeHidden();
  await passedChip.click();
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(25);
  await expect(page.locator('details.scenario[open]')).toHaveCount(20);
  await expect(note).toHaveText(expectedNote(20));

  await search.fill('');
  await expect(note).toBeHidden();
  await expect(note).toHaveText('');
});

test('uses the German singular match wording in the search note', async ({
  page,
}) => {
  const output = report(germanWhitespace).output;
  await page.goto(reportUrl(output));
  const search = page.locator('input[data-search]');
  const note = page.locator('#tolkira-search-note');
  await search.fill('alpha one');
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(1);
  await expect(note).toBeHidden();
  await page.getByRole('button', { name: 'Alle Szenarien einklappen' }).click();
  await expect(note).toBeVisible();
  await expect(note).toHaveText(
    '0 von 1 Treffer erweitert. Alle Szenarien ausklappen, um die übrigen zu öffnen.',
  );
});

test('updates the search note when a fresh-load deep link opens a target beyond the cap', async ({
  page,
}) => {
  const output = report(capReport).output;
  await freshGoto(page, reportUrl(output, '?query=@a#scenario-1-25'));
  const note = page.locator('#tolkira-search-note');
  await expect(page.locator('details.scenario[open]')).toHaveCount(21);
  await expect(page.locator('details.scenario:not([open])')).toHaveCount(3);
  await expect(page.locator('#scenario-1-25')).toHaveJSProperty('open', true);
  await expect(page.locator('#scenario-1-25 summary').first()).toBeFocused();
  await expect(note).toBeVisible();
  await expect(note).toHaveText(`21 of 25 matches expanded. ${NOTE_SUFFIX}`);
});

test('keeps focus on fresh-load scenario deep-link targets across passed, failed and baseline rows', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const closedId = await scenarioIdByName(page, deepOutput, 'closed passed');
  const openId = await scenarioIdByName(page, deepOutput, 'open failure');

  await freshGoto(page, reportUrl(deepOutput, `#${closedId}`));
  let target = page.locator(`#${closedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await freshGoto(page, reportUrl(deepOutput, `#${openId}`));
  target = page.locator(`#${openId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();

  const baselineOutput = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, baselineOutput, 'becomes fixed');
  await freshGoto(page, reportUrl(baselineOutput, `#${fixedId}`));
  target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();

  await freshGoto(page, reportUrl(deepOutput, '#incident'));
  await expect(page.locator('#incident')).toBeVisible();
  await expect(page.locator('#incident')).toBeFocused();
  await expect(page.locator('#incident button[aria-expanded]')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('focuses the incident panel below the topbar for the non-details incident row hash', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const incidentRowId = 'scenario-1-1';
  const panel = page.locator('#incident');
  const toggle = panel.locator('button[aria-expanded]').first();

  await freshGoto(page, reportUrl(deepOutput, `#${incidentRowId}`));
  const row = page.locator(`#${incidentRowId}`);
  await expect(row).toBeVisible();
  await expect(row).toHaveJSProperty('tagName', 'DIV');
  expect(
    await row.evaluate((element) => element.hasAttribute('data-scenario')),
  ).toBe(true);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .toBe('incident');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveJSProperty('hidden', false);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expectTargetBelowTopbar(page, '#incident', 'incident below topbar');
  expect(new URL(page.url()).hash).toBe(`#${incidentRowId}`);
  expect(await pageOverflow(page), 'desktop overflow').toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(page, reportUrl(deepOutput, `#${incidentRowId}`));
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, incidentRowId);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .toBe('incident');
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expectTargetBelowTopbar(
    page,
    '#incident',
    'incident below topbar at 320/200%',
  );
  expect(new URL(page.url()).hash).toBe(`#${incidentRowId}`);
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});

test('reveals filter-hidden scenario deep-link targets on fresh load and focuses them', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const deepOutput = report(deepReport).output;
  const openId = await scenarioIdByName(page, deepOutput, 'open failure');
  const closedId = await scenarioIdByName(page, deepOutput, 'closed passed');
  const incidentRowId = await page
    .locator('[data-scenario] a[href="#incident"]')
    .first()
    .evaluate(
      (link) => link.closest('[data-scenario]')?.getAttribute('id') ?? '',
    );
  expect(incidentRowId).not.toBe('');

  await freshGoto(page, reportUrl(deepOutput, `?hide=failed#${openId}`));
  await expectClearedFilterUrl(page, { hash: `#${openId}` });
  await expectScenarioRevealedAndFocused(page, openId);

  await freshGoto(
    page,
    reportUrl(deepOutput, `?query=no-such-match#${closedId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  await expectScenarioRevealedAndFocused(page, closedId);

  const baselineOutput = report(baselineReport).output;
  const staysId = await scenarioIdByName(page, baselineOutput, 'stays passed');
  await freshGoto(page, reportUrl(baselineOutput, `?change=fixed#${staysId}`));
  await expectClearedFilterUrl(page, { hash: `#${staysId}` });
  await expectScenarioRevealedAndFocused(page, staysId);

  await freshGoto(
    page,
    reportUrl(deepOutput, `?query=no-such-match#${incidentRowId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  const incidentRow = page.locator(`#${incidentRowId}`);
  await expect(incidentRow).toBeVisible();
  await expect(incidentRow).toHaveJSProperty('hidden', false);
  await expect(incidentRow).toHaveJSProperty('tagName', 'DIV');
  expect(
    await incidentRow.evaluate((element) =>
      element.hasAttribute('data-scenario'),
    ),
  ).toBe(true);
  await expectIncidentFocusedBelowTopbar(page);
  expect(errors).toEqual([]);
});

test('keeps non-scenario hidden targets such as #incident unfocused and never auto-clears their filters', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const deepOutput = report(deepReport).output;
  const panel = page.locator('#incident');

  await freshGoto(page, reportUrl(deepOutput, '?hide=failed#incident'));
  await expect(panel).toBeHidden();
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof Element && active.closest('#incident') !== null;
    }),
  ).toBe(false);
  await expect(page.locator('#tolkira-live')).toHaveText(
    '15 of 17 scenarios visible',
  );
  let parts = await urlParts(page);
  expect(parts.hide).toEqual(['failed']);
  expect(parts.hash).toBe('#incident');

  const baselineOutput = report(baselineReport).output;
  await freshGoto(page, reportUrl(baselineOutput, '?change=fixed#incident'));
  await expect(panel).toBeHidden();
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  parts = await urlParts(page);
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe('#incident');

  await freshGoto(
    page,
    reportUrl(deepOutput, '?query=no-such-match#feature-1'),
  );
  const feature = page.locator('#feature-1');
  await expect(feature).toBeHidden();
  await expect(feature).toHaveJSProperty('hidden', true);
  parts = await urlParts(page);
  expect(parts.query).toBe('no-such-match');
  expect(parts.hash).toBe('#feature-1');
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return (
        active instanceof Element &&
        active.closest('[data-scenario], #feature-1') !== null
      );
    }),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test('clears all four filter parameters and resets controls for a filter-hidden baseline deep link', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  const staysId = await scenarioIdByName(page, output, 'stays passed');

  for (const [url, id] of [
    [
      `?query=no-such-match&hide=passed&tag=@a&change=fixed#${fixedId}`,
      fixedId,
    ],
    [`?query=stays&hide=passed&tag=@a&change=fixed#${staysId}`, staysId],
    [`?tag=@a&change=fixed#${staysId}`, staysId],
  ] as const) {
    await freshGoto(page, reportUrl(output, url));
    await expectClearedFilterUrl(page, { hash: `#${id}` });
    await expectFilterControlsReset(page);
    await expectScenarioRevealedAndFocused(page, id);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '3 of 3 scenarios visible',
    );
  }
  expect(errors).toEqual([]);
});

test('clears a failed-only preset and query filters for a hidden scenario deep link', async ({
  page,
}) => {
  const output = report(tagReport).output;
  const gammaId = await scenarioIdByName(page, output, 'gamma three');
  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=beta&hide=passed&hide=unexecuted&tag=@a#${gammaId}`,
    ),
  );
  await expectClearedFilterUrl(page, { hash: `#${gammaId}` });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, gammaId);
  await expect(page.locator('#tolkira-live')).toHaveText(
    '4 of 4 scenarios visible',
  );
});

test('keeps a cleared conflict URL across reload and clears a later hashchange conflict', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  const staysId = await scenarioIdByName(page, output, 'stays passed');

  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=no-such-match&hide=passed&tag=@a&change=fixed&utm_source=ci&HIDE=foo#${fixedId}`,
    ),
  );
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);

  await page.reload();
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectScenarioRevealedAndFocused(page, fixedId);

  await page.locator('input[data-search]').fill('no-such-match');
  await page.locator('button.filter[data-filter-status="passed"]').click();
  await page.locator('select[data-tag-filter]').selectOption('@a');
  await page.locator('select[data-change-filter]').selectOption('fixed');
  await expect(page.locator(`#${staysId}`)).toBeHidden();
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, staysId);
  await expectClearedFilterUrl(page, {
    hash: `#${staysId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, staysId);
  expect(errors).toEqual([]);
});

test('hashchange clears lowercase filters while preserving unrelated and case-variant parameters', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(
      output,
      '?query=nomatch&change=fixed&tag=@a&hide=passed&utm_source=ci&utm_campaign=ci&HIDE=foo&TAG=@other&QUERY=beta',
    ),
  );
  await expect(page.locator('input[data-search]')).toHaveValue('nomatch');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  const before = await historyCounters(page);
  expect(before.push).toBe(0);

  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, fixedId);
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    utmCampaign: 'ci',
    HIDE: 'foo',
    TAG: '@other',
    QUERY: 'beta',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);
  const after = await historyCounters(page);
  expect(after.push).toBe(0);
  expect(after.replace - before.replace).toBeGreaterThanOrEqual(1);
  expect(after.replace - before.replace).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('clicking a triage scenario link reveals a filter-hidden scenario row and clears filters', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const openId = await scenarioIdByName(page, output, 'open failure');
  await freshGoto(
    page,
    reportUrl(
      output,
      '?query=nomatch&hide=passed&tag=@a&utm_source=ci&HIDE=foo',
    ),
  );
  await expect(page.locator('input[data-search]')).toHaveValue('nomatch');
  await expect(page.locator(`#${openId}`)).toBeHidden();
  const link = page.locator(`[data-triage] a[href="#${openId}"]`);
  await expect(link).toHaveCount(1);
  const before = await historyCounters(page);
  await link.evaluate((anchor) => {
    if (anchor instanceof HTMLElement) anchor.click();
  });
  await expectClearedFilterUrl(page, {
    hash: `#${openId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, openId);
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.push).toBe(0);
  expect(errors).toEqual([]);
});

test('browser back to a scenario hash hidden by active filters clears filters and reveals the target', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(output, `?utm_source=ci&HIDE=foo#${fixedId}`),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target.locator('summary').first()).toBeFocused();

  await page.locator('input[data-search]').fill('no-such-match');
  await page.locator('button.filter[data-filter-status="passed"]').click();
  await page.locator('select[data-tag-filter]').selectOption('@a');
  await page.locator('select[data-change-filter]').selectOption('fixed');
  await expect(target).toBeHidden();
  await expect
    .poll(async () => {
      const parts = await urlParts(page);
      return {
        query: parts.query,
        hide: parts.hide,
        tag: parts.tag,
        change: parts.change,
        hash: parts.hash,
      };
    })
    .toEqual({
      query: 'no-such-match',
      hide: ['passed'],
      tag: '@a',
      change: 'fixed',
      hash: `#${fixedId}`,
    });

  await page.evaluate(() => {
    location.hash = '#feature-list';
  });
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .toBe('#feature-list');
  await expect(target).toBeHidden();

  const historyBefore = await page.evaluate(() => history.length);
  await page.goBack();
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);
  expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  expect((await historyCounters(page)).push).toBe(0);
  expect(errors).toEqual([]);
});

test('keeps active filters when a scenario hash target is already visible', async ({
  page,
}) => {
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=becomes&hide=failed&tag=@a&change=fixed#${fixedId}`,
    ),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(
    page.locator('button.filter[data-filter-status="passed"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.locator('button.filter[data-filter-status="failed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#tolkira-live')).toHaveText(
    '1 of 3 scenarios visible',
  );
  const parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${fixedId}`);
});

test('keeps active filters when a hash targets a visible scenario inside the inactive Report tab', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(output, '?query=becomes&hide=failed&tag=@a&change=fixed'),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  await expect(page.locator('#analysis-view')).toBeVisible();
  const before = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, fixedId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  const parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${fixedId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(
    page.locator('button.filter[data-filter-status="failed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#report-view')).toBeHidden();
  await expect(page.locator('#analysis-view')).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);
  expect(errors).toEqual([]);
});

test('keeps active filters when a hash targets a hidden scenario or incident row inside the inactive Report tab', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const hiddenId = await scenarioIdByName(page, output, 'newly failed');
  await freshGoto(
    page,
    reportUrl(output, '?query=becomes&hide=failed&tag=@a&change=fixed'),
  );
  const hiddenTarget = page.locator(`#${hiddenId}`);
  await expect(hiddenTarget).toHaveJSProperty('hidden', true);
  const panel = page.locator('#incident');
  await expect(panel).toHaveJSProperty('hidden', true);
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  const before = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, hiddenId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  let parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${hiddenId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(hiddenTarget).toHaveJSProperty('hidden', true);
  await expect(panel).toHaveJSProperty('hidden', true);
  await expect(page.locator('#report-view')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .not.toBe('incident');
  let after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);

  await freshGoto(
    page,
    reportUrl(output, '?query=newly&hide=passed&tag=@a&change=new-failure'),
  );
  const visibleTarget = page.locator(`#${hiddenId}`);
  await expect(visibleTarget).toBeVisible();
  await expect(visibleTarget).toHaveJSProperty('hidden', false);
  await expect(panel).toBeVisible();
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  const visibleBefore = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, hiddenId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  parts = await urlParts(page);
  expect(parts.query).toBe('newly');
  expect(parts.hide).toEqual(['passed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('new-failure');
  expect(parts.hash).toBe(`#${hiddenId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('newly');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue(
    'new-failure',
  );
  await expect(page.locator('#report-view')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .not.toBe('incident');
  after = await historyCounters(page);
  expect(after.push).toBe(visibleBefore.push);
  expect(after.replace).toBe(visibleBefore.replace);
  expect(errors).toEqual([]);
});

test('cancels a pending incident re-scroll when a newer hash navigation reaches another scenario', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const targetId = 'scenario-1-3';
  await page.goto(reportUrl(output));
  await page.evaluate((id) => {
    history.replaceState(null, '', '#scenario-1-1');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, targetId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 80);
      }),
  );
  await expect(page.locator(`#${targetId} summary`).first()).toBeFocused();
  const position = await page.evaluate((id) => {
    const bar = document.querySelector('.topbar')?.getBoundingClientRect();
    const target = document.getElementById(id)?.getBoundingClientRect();
    const incident = document
      .getElementById('incident')
      ?.getBoundingClientRect();
    return {
      gap: bar && target ? target.top - bar.bottom : -999,
      incidentTop: incident?.top ?? 0,
    };
  }, targetId);
  expect(position.gap, 'last target below topbar').toBeGreaterThanOrEqual(-1);
  expect(
    position.gap,
    'last target keeps its scroll position',
  ).toBeLessThanOrEqual(48);
  expect(
    position.incidentTop,
    'stale timer did not scroll back to incident',
  ).toBeLessThan(0);
  expect(errors).toEqual([]);
});

test('skips focus and scroll without force-showing when the incident panel is hidden or removed', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const rowId = 'scenario-1-1';

  await freshGoto(page, reportUrl(output));
  const panel = page.locator('#incident');
  await expect(panel).toBeVisible();
  await page.evaluate((id) => {
    const incident = document.getElementById('incident');
    if (incident) incident.hidden = true;
    window.scrollTo(0, 0);
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, rowId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(() => window.scrollY),
    'hidden panel was not scrolled into view',
  ).toBe(0);

  const noIncidentDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-s26-no-incident-'),
  );
  try {
    const html = await readFile(output, 'utf8');
    const stripped = withoutIncidentPanel(html);
    expect(stripped).not.toContain('id="incident"');
    const noIncidentOutput = path.join(noIncidentDir, 'report.html');
    await writeFile(noIncidentOutput, stripped, 'utf8');

    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as { tolkiraSpyCalls: string[] }).tolkiraSpyCalls =
        calls;
      const label = (element: Element): string =>
        `${element.tagName}:${element.id}`;
      const originalFocus = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        'focus',
      )?.value;
      HTMLElement.prototype.focus = function (
        this: HTMLElement,
        options?: FocusOptions,
      ) {
        calls.push(`focus:${label(this)}`);
        Reflect.apply(originalFocus, this, [options]);
      };
      const originalScrollIntoView = Object.getOwnPropertyDescriptor(
        Element.prototype,
        'scrollIntoView',
      )?.value;
      Element.prototype.scrollIntoView = function (
        this: Element,
        arg?: boolean | ScrollIntoViewOptions,
      ) {
        calls.push(`scrollIntoView:${label(this)}`);
        Reflect.apply(originalScrollIntoView, this, [arg]);
      };
    });
    await freshGoto(page, reportUrl(noIncidentOutput, `#${rowId}`));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 80);
        }),
    );

    await expect(page.locator('#incident')).toHaveCount(0);
    const row = page.locator(`[data-scenario][id="${rowId}"]`);
    await expect(row).toBeVisible();
    expect(await row.evaluate((element) => element.tagName)).toBe('DIV');
    const calls = await page.evaluate(
      () =>
        (window as unknown as { tolkiraSpyCalls: string[] }).tolkiraSpyCalls,
    );
    expect(
      calls.filter((call) => call.startsWith('focus:')),
      'no focus call on absent incident or scenario row',
    ).not.toContain(`focus:DIV:${rowId}`);
    expect(
      calls.filter((call) => call.startsWith('focus:')),
      'no section got focus',
    ).not.toContain('focus:SECTION:incident');
    expect(
      calls.filter((call) => call.startsWith('scrollIntoView:')),
      'no JS scrollIntoView on scenario row',
    ).not.toContain(`scrollIntoView:DIV:${rowId}`);
    const activeId = await page.evaluate(
      () => document.activeElement?.id ?? '',
    );
    expect(activeId).not.toBe('incident');
    expect(activeId).not.toBe(rowId);
    const rowFocused = await page.evaluate((id) => {
      const target = document.getElementById(id);
      return target !== null && document.activeElement === target;
    }, rowId);
    expect(rowFocused).toBe(false);
    const parts = await urlParts(page);
    expect(parts).toMatchObject({
      query: null,
      hide: [],
      tag: null,
      change: null,
      hash: `#${rowId}`,
    });
    expect(errors).toEqual([]);
  } finally {
    await rm(noIncidentDir, { recursive: true, force: true });
  }
});

test('reveals a rich-attachment scenario deep link with open ancestors and no network requests', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const rich = await writeReport(
    [messagesFixture('attachments-presentation.ndjson')],
    'Rich deep link',
    'tolkira-s26-rich-',
  );
  try {
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await page.goto(
      reportUrl(rich.output, '?query=no-such-match#scenario-1-1'),
    );
    await expectClearedFilterUrl(page, { hash: '#scenario-1-1' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-1');
    const target = page.locator('#scenario-1-1');
    const feature = page.locator('[data-feature]').first();
    await expect(feature).toHaveJSProperty('hidden', false);
    await expect(feature).toHaveJSProperty('open', true);
    const image = target.locator('img[src^="data:image/png"]').first();
    await expect(image).toBeVisible();
    const log = target
      .locator('details.attachmentText')
      .filter({ hasText: 'session.log' });
    await expect(log).toHaveCount(1);
    await log.locator('summary').click();
    const pre = log.locator('pre.ansiLog');
    await expect(pre).toBeVisible();
    await expect(pre).toContainText('ERROR');
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(rich.dir);
  }
});

test('reveals a filter-hidden scenario inside a closed hidden feature group and opens its ancestors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const input = await writeInput(
    'closed-feature.json',
    legacyRun([
      {
        name: 'Closed feature',
        uri: 'features/closed.feature',
        scenarios: [
          { name: 'closed target', status: 'passed', tags: ['@a'] },
          { name: 'other target', status: 'passed', tags: ['@a'] },
        ],
      },
    ]),
    'tolkira-s26-closed-feature-input-',
  );
  const closedReport = await writeReport(
    [input.file],
    'Closed feature deep link',
    'tolkira-s26-closed-feature-',
  );
  try {
    const output = closedReport.output;
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await freshGoto(
      page,
      reportUrl(output, '?query=no-such-match#scenario-1-1'),
    );
    await expectClearedFilterUrl(page, { hash: '#scenario-1-1' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-1');
    const feature = page.locator('[data-feature]').first();
    await expect(feature).toHaveJSProperty('hidden', false);
    await expect(feature).toHaveJSProperty('open', true);
    const target = page.locator('#scenario-1-1');
    await expect(target).toHaveJSProperty('hidden', false);
    await expect(target).toHaveJSProperty('open', true);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(closedReport.dir);
    await removeReport(input.dir);
  }
});

test('never clears filters or writes history for missing, non-scenario, malformed or empty hashes', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const base =
    '?query=no-such-match&hide=passed&tag=@a&change=fixed&utm_source=ci&HIDE=foo';
  const cases = [
    { name: 'missing hash', fragment: '', expectedHash: '' },
    { name: 'empty fragment', fragment: '#', expectedHash: '' },
    {
      name: 'missing scenario id',
      fragment: '#scenario-99-99',
      expectedHash: '#scenario-99-99',
    },
    {
      name: 'non-scenario anchor',
      fragment: '#nonexistent-anchor-xyz',
      expectedHash: '#nonexistent-anchor-xyz',
    },
    {
      name: 'malformed percent hash',
      fragment: '#scenario-%E0%A4%A',
      expectedHash: '#scenario-%E0%A4%A',
    },
  ];
  for (const testCase of cases) {
    await freshGoto(page, reportUrl(output, `${base}${testCase.fragment}`));
    await expect
      .poll(() => page.evaluate(() => location.hash), testCase.name)
      .toBe(testCase.expectedHash);
    await expect(page.locator('input[data-search]')).toHaveValue(
      'no-such-match',
    );
    await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
    await expect(page.locator('select[data-change-filter]')).toHaveValue(
      'fixed',
    );
    await expect(
      page.locator('button.filter[data-filter-status="passed"]'),
    ).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        }),
    );
    const before = await historyCounters(page);
    const historyBefore = await page.evaluate(() => history.length);
    expect(before.push, testCase.name).toBe(0);
    expect(before.replace, testCase.name).toBeGreaterThanOrEqual(1);
    await page.evaluate(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        }),
    );
    const after = await historyCounters(page);
    expect(after.replace, testCase.name).toBe(before.replace);
    expect(after.push, testCase.name).toBe(0);
    expect(await page.evaluate(() => history.length), testCase.name).toBe(
      historyBefore,
    );
    const parts = await urlParts(page);
    expect(parts.query, testCase.name).toBe('no-such-match');
    expect(parts.hide, testCase.name).toEqual(['passed']);
    expect(parts.tag, testCase.name).toBe('@a');
    expect(parts.change, testCase.name).toBe('fixed');
    expect(parts.utmSource, testCase.name).toBe('ci');
    expect(parts.HIDE, testCase.name).toBe('foo');
    expect(parts.hash, testCase.name).toBe(testCase.expectedHash);
  }
  expect(errors).toEqual([]);
});

test('performs zero additional replaceState writes on repeated hashchange for an already-visible target', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const output = report(deepReport).output;
  const closedId = await scenarioIdByName(page, output, 'closed passed');
  await freshGoto(page, reportUrl(output, `#${closedId}`));
  const target = page.locator(`#${closedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }),
  );
  const before = await historyCounters(page);
  const historyBefore = await page.evaluate(() => history.length);
  expect(before.push).toBe(0);
  await page.evaluate(() => {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }),
  );
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);
  expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  await expect(target.locator('summary').first()).toBeFocused();
});

test('renders hostile scenario content escaped and inert when a filter-hidden deep link reveals it', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const hostileName =
    'hostile <script>window.__xss=1</script> <img src="https://evil.invalid/x">';
  const run = legacyRun([
    {
      name: 'Hostile feature',
      uri: 'features/hostile.feature',
      scenarios: [
        { name: 'lead failure', status: 'failed', tags: ['@a'] },
        { name: hostileName, status: 'failed', tags: ['@a'] },
        { name: 'safe passed', status: 'passed', tags: ['@a'] },
      ],
    },
  ]);
  const input = await writeInput(
    'hostile.json',
    run,
    'tolkira-s26-hostile-input-',
  );
  const hostileReport = await writeReport(
    [input.file],
    'Hostile',
    'tolkira-s26-hostile-',
  );
  try {
    const output = hostileReport.output;
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await page.goto(reportUrl(output, '?query=no-such-match#scenario-1-2'));
    await expectClearedFilterUrl(page, { hash: '#scenario-1-2' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-2');
    const target = page.locator('#scenario-1-2');
    await expect(target).toContainText('<script>window.__xss=1</script>');
    await expect(target).toContainText('<img src="https://evil.invalid/x">');
    expect(
      await page.evaluate(() =>
        Object.getOwnPropertyNames(window).includes('__xss'),
      ),
    ).toBe(false);
    expect(await page.locator('[data-scenario] script').count()).toBe(0);
    expect(await page.locator('[data-scenario] img').count()).toBe(0);
    expect(await page.locator('img[src*="evil.invalid"]').count()).toBe(0);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(hostileReport.dir);
    await removeReport(input.dir);
  }
});

test('reveals a filter-hidden scenario deep link without horizontal overflow at 320 px and 200 % text zoom', async ({
  page,
}) => {
  const output = report(deepReport).output;
  const closedId = await scenarioIdByName(page, output, 'closed passed');
  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(
    page,
    reportUrl(output, `?query=no-such-match&hide=passed#${closedId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  await expectScenarioRevealedAndFocused(page, closedId);
  expect(await pageOverflow(page), '320 overflow').toBeLessThanOrEqual(1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, closedId);
  await expectScenarioRevealedAndFocused(page, closedId);
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});

test('reveals the incident scenario row deep link without horizontal overflow at 320 px and 200 % text zoom', async ({
  page,
}) => {
  const output = report(deepReport).output;
  await page.goto(reportUrl(output));
  const incidentRowId = await page
    .locator('[data-scenario] a[href="#incident"]')
    .first()
    .evaluate(
      (link) => link.closest('[data-scenario]')?.getAttribute('id') ?? '',
    );
  expect(incidentRowId).not.toBe('');
  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(
    page,
    reportUrl(output, `?query=no-such-match#${incidentRowId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  await expectIncidentFocusedBelowTopbar(page);
  expect(await pageOverflow(page), '320 overflow').toBeLessThanOrEqual(1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, incidentRowId);
  await expectIncidentFocusedBelowTopbar(page);
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});

test('removes empty and invalid recognized filter parameters on load and preserves other state', async ({
  page,
}) => {
  const output = report(whitespace).output;
  await freshGoto(
    page,
    reportUrl(
      output,
      '?hide=unknown&hide=&tag=@missing&tag=&query=%20%20&HIDE=passed&utm=mail#feature-list',
    ),
  );
  const parts = await urlParts(page);
  expect(parts.query).toBeNull();
  expect(parts.hide).toEqual([]);
  expect(parts.tag).toBeNull();
  expect(parts.HIDE).toBe('passed');
  expect(parts.utm).toBe('mail');
  expect(parts.hash).toBe('#feature-list');
  await expect(page.locator('input[data-search]')).toHaveValue('');
  await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
  await expect(
    page.locator('button.filter[data-filter-status="passed"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tolkira-live')).toHaveText('');
  await expect(page.locator('#empty-results')).toBeHidden();
});

test('canonicalizes valid filter URL state and collapses duplicates across reloads', async ({
  page,
}) => {
  const output = report(tagReport).output;
  const url =
    '?hide=passed&hide=unknown&hide=passed&tag=@a&tag=@b&query=%20alpha%20&query=beta&utm=mail&TAG=@b&QUERY=beta#feature-list';
  await freshGoto(page, reportUrl(output, url));
  await expect(page.locator('#feature-list')).toHaveCount(1);
  const check = async () => {
    const parts = await urlParts(page);
    expect(parts.hide).toEqual(['passed']);
    expect(parts.tags).toEqual(['@a']);
    expect(parts.queries).toEqual(['alpha']);
    expect(parts.tag).toBe('@a');
    expect(parts.query).toBe('alpha');
    expect(parts.utm).toBe('mail');
    expect(parts.TAG).toBe('@b');
    expect(parts.QUERY).toBe('beta');
    expect(parts.hash).toBe('#feature-list');
  };

  await check();
  await expect(page.locator('input[data-search]')).toHaveValue('alpha');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(
    page.locator('button.filter[data-filter-status="passed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#tolkira-live')).toHaveText(
    '0 of 4 scenarios visible',
  );
  await page.reload();
  await check();
  await expect(page.locator('input[data-search]')).toHaveValue('alpha');
  await expect(page.locator('#tolkira-live')).toHaveText(
    '0 of 4 scenarios visible',
  );
});

test('keeps the failed-only sentinel only for the exact preset state and cleans duplicates', async ({
  page,
}) => {
  const output = report(tagReport).output;
  await freshGoto(
    page,
    reportUrl(
      output,
      '?hide=passed&hide=unexecuted&hide=unknown&hide=passed&query=%20%20&utm=mail#feature-list',
    ),
  );
  const parts = await urlParts(page);
  expect(parts.hide).toEqual(['passed', 'unexecuted']);
  expect(parts.query).toBeNull();
  expect(parts.utm).toBe('mail');
  expect(parts.hash).toBe('#feature-list');
  await expect(
    page.locator('button[data-filter-preset="failed"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.locator('button.filter[data-filter-status="passed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#tolkira-live')).toHaveText(
    '2 of 4 scenarios visible',
  );
});

test('cleans shared parameters while leaving ?change= cleanup to the baseline script', async ({
  page,
}) => {
  const output = report(baselineReport).output;
  await freshGoto(
    page,
    reportUrl(
      output,
      '?change=bogus&hide=unknown&query=%20%20&utm=mail#scenario-1-1',
    ),
  );
  await expect
    .poll(() => urlParts(page))
    .toMatchObject({
      change: null,
      hide: [],
      query: null,
      utm: 'mail',
      hash: '#scenario-1-1',
    });
  await expect(page.locator('select[data-change-filter]')).toHaveValue('all');
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(3);

  await freshGoto(page, reportUrl(output, '?change=fixed&hide=unknown'));
  await expect
    .poll(async () => {
      const parts = await urlParts(page);
      return { change: parts.change, hide: parts.hide };
    })
    .toEqual({ change: 'fixed', hide: [] });
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(1);
});

test('keeps load-time URL cleanup non-fatal when replaceState throws', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(history, 'replaceState', {
      configurable: true,
      value: () => {
        throw new Error('replaceState blocked');
      },
    });
  });
  const output = report(whitespace).output;
  await freshGoto(
    page,
    reportUrl(
      output,
      '?hide=unknown&hide=&tag=@missing&query=%20%20&utm=mail#feature-list',
    ),
  );
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(4);
  await expect(page.locator('input[data-search]')).toHaveValue('');
  await expect(page.locator('#tolkira-live')).toHaveText('');
  const parts = await urlParts(page);
  expect(parts.query).toBe('  ');
  expect(parts.hide).toEqual(['unknown', '']);
  expect(parts.tag).toBe('@missing');
  expect(parts.utm).toBe('mail');
  expect(parts.hash).toBe('#feature-list');
  expect(errors).toEqual([]);
});

test('keeps static reports script-free with their bookmarked filter URL and all rows visible', async ({
  page,
}) => {
  const output = report(whitespaceStatic).output;
  const url = reportUrl(
    output,
    '?query=%20%20&hide=unknown&tag=@missing&utm=mail#feature-list',
  );
  await page.goto(url);
  await expect(page).toHaveURL(url);
  await expect(page.locator('script')).toHaveCount(0);
  await expect(page.locator('input[data-search]')).toHaveCount(0);
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(4);
  await expect(page.locator('[data-triage]')).toBeVisible();
  await expect(page.locator('[data-sources]')).toBeVisible();
});
