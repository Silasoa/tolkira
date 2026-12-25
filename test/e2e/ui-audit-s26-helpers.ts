import { expect, type Page } from '@playwright/test';
import { reportUrl, type ReportFile } from './helpers.js';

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

export function legacyRun(features: LegacyFeature[]): string {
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

export const WHITESPACE_RUN = legacyRun([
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

export const CAP_RUN = legacyRun([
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

export const DEEP_RUN = legacyRun([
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

export function withoutIncidentPanel(html: string): string {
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

export const BASELINE_OLD = legacyRun([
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

export const BASELINE_CURRENT = legacyRun([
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

export function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

export async function urlParts(page: Page) {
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

export async function supportsHighlight(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const css = (globalThis as unknown as { CSS?: { highlights?: unknown } })
      .CSS;
    const HighlightCtor = (globalThis as unknown as { Highlight?: unknown })
      .Highlight;
    return Boolean(css?.highlights) && typeof HighlightCtor === 'function';
  });
}

export async function highlightPresent(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const css = (
      globalThis as unknown as {
        CSS?: { highlights?: Map<string, unknown> };
      }
    ).CSS;
    return Boolean(css?.highlights?.has('tolkira-search'));
  });
}

export async function highlightTexts(page: Page): Promise<string[]> {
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

export async function freshGoto(page: Page, url: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(url);
}

export async function scenarioIdByName(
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

export async function expectTargetBelowTopbar(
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

export async function installHistoryCounters(page: Page): Promise<void> {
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

export async function historyCounters(page: Page): Promise<HistoryCounters> {
  return page.evaluate(() => {
    const counters = (
      window as unknown as {
        tolkiraHistoryCounters?: { push: number; replace: number };
      }
    ).tolkiraHistoryCounters;
    return counters ?? { push: -1, replace: -1 };
  });
}

export async function expectClearedFilterUrl(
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

export async function expectFilterControlsReset(page: Page): Promise<void> {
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

export async function expectScenarioRevealedAndFocused(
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

export async function expectIncidentFocusedBelowTopbar(
  page: Page,
): Promise<void> {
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

export function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}
