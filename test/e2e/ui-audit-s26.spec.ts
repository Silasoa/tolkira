import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture } from '../fixtures.js';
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
  expect(await page.evaluate(() => window.location.hash)).toBe(
    `#${incidentRowId}`,
  );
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

test('keeps the incident panel hidden and unfocused for a filter-hidden #incident hash', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freshGoto(page, reportUrl(deepOutput, '?hide=failed#incident'));
  const panel = page.locator('#incident');
  await expect(panel).toBeHidden();
  await expect(panel).toHaveJSProperty('hidden', true);
  await expect(page.locator('#tolkira-live')).toHaveText(
    '15 of 17 scenarios visible',
  );
  const focused = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      id: active?.id ?? '',
      insideIncident:
        active instanceof Element
          ? active.closest('#incident') !== null
          : false,
    };
  });
  expect(focused.id).not.toBe('incident');
  expect(focused.insideIncident).toBe(false);
  const parts = await urlParts(page);
  expect(parts.hide).toEqual(['failed']);
  expect(parts.hash).toBe('#incident');
  expect(errors).toEqual([]);
});

test('keeps S24-hidden deep-link targets hidden and unfocused on fresh load', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const openId = await scenarioIdByName(page, deepOutput, 'open failure');
  const closedId = await scenarioIdByName(page, deepOutput, 'closed passed');

  await freshGoto(page, reportUrl(deepOutput, `?hide=failed#${openId}`));
  let target = page.locator(`#${openId}`);
  await expect(target).toBeHidden();
  await expect(target.locator('summary').first()).not.toBeFocused();
  expect(
    await target.evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(false);
  let parts = await urlParts(page);
  expect(parts.hide).toEqual(['failed']);
  expect(parts.hash).toBe(`#${openId}`);

  await freshGoto(
    page,
    reportUrl(deepOutput, `?query=no-such-match#${closedId}`),
  );
  target = page.locator(`#${closedId}`);
  await expect(target).toBeHidden();
  await expect(target.locator('summary').first()).not.toBeFocused();
  expect(
    await target.evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(false);
  parts = await urlParts(page);
  expect(parts.query).toBe('no-such-match');
  expect(parts.hash).toBe(`#${closedId}`);

  const baselineOutput = report(baselineReport).output;
  const staysId = await scenarioIdByName(page, baselineOutput, 'stays passed');
  await freshGoto(page, reportUrl(baselineOutput, `?change=fixed#${staysId}`));
  target = page.locator(`#${staysId}`);
  await expect(target).toBeHidden();
  await expect(target).toHaveJSProperty('open', false);
  await expect(target.locator('summary').first()).not.toBeFocused();
  expect(
    await target.evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(false);
  parts = await urlParts(page);
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${staysId}`);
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
    '?hide=passed&hide=unknown&hide=passed&tag=@a&tag=@b&query=%20alpha%20&query=beta&utm=mail&TAG=@b&QUERY=beta#scenario-1-1';
  await freshGoto(page, reportUrl(output, url));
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
    expect(parts.hash).toBe('#scenario-1-1');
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
