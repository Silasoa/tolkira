import { expect, test } from '@playwright/test';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';

const fixture = messagesFixture('screenshot.ndjson');
const tableFixture = legacyFixture('happy.json');
const minimalFixture = legacyFixture('minimal.json');

test('filters by status', async ({ page }) => {
  const { dir, output } = await writeReport(
    [fixture],
    'Tolkira filter',
    'tolkira-filter-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    const failedFilter = page.locator(
      'button.filter[data-filter-status="failed"]',
    );
    await expect(failedFilter).toBeVisible();
    await expect(failedFilter).toHaveAttribute('aria-pressed', 'true');
    const pressedColour = await failedFilter.evaluate((element) => {
      const style = getComputedStyle(element);
      const probe = document.createElement('div');
      probe.style.color = style.getPropertyValue('--fail').trim();
      document.body.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { actual: style.color, expected };
    });
    expect(pressedColour.actual).toBe(pressedColour.expected);
    await failedFilter.focus();
    await page.keyboard.press('Space');
    await expect(failedFilter).toHaveAttribute('aria-pressed', 'false');
    await expect(
      page.getByRole('heading', { name: 'Failing scenario' }),
    ).toBeHidden();
    await expect(
      page.getByRole('heading', { name: 'Attach a screenshot' }),
    ).toBeVisible();
    await expect(page.getByRole('status')).toContainText(
      '1 of 2 scenarios visible',
    );

    await page.setViewportSize({ width: 375, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  } finally {
    await removeReport(dir);
  }
});

test('filters by tag', async ({ page }) => {
  const { dir, output } = await writeReport(
    [tableFixture],
    'Tolkira tag filter',
    'tolkira-tag-filter-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    const tagFilter = page.locator('select[data-tag-filter]');
    await expect(tagFilter).toBeVisible();
    await expect(tagFilter.locator('option')).toHaveCount(6);

    await tagFilter.selectOption('@testScenarioOutline');
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(2);
    await expect(page.getByRole('status')).toContainText(
      '2 of 6 scenarios visible',
    );
    const feature = page
      .locator('details.feature')
      .filter({ hasText: 'Happy HTML reporting' });
    await expect(feature).toHaveAttribute('open', '');
    await expect(page.locator('details.scenario:visible[open]')).toHaveCount(0);

    await tagFilter.selectOption('');
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(6);
    await expect(page.getByRole('status')).toContainText(
      '6 of 6 scenarios visible',
    );
  } finally {
    await removeReport(dir);
  }
});

test('highlights search matches when the browser supports the Highlight API', async ({
  page,
}) => {
  const { dir, output } = await writeReport(
    [fixture],
    'Tolkira highlight',
    'tolkira-highlight-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.getByRole('searchbox', { name: /Search/ });
    const supportsHighlight = await page.evaluate(() => {
      const css = (globalThis as unknown as { CSS?: { highlights?: unknown } })
        .CSS;
      const HighlightCtor = (globalThis as unknown as { Highlight?: unknown })
        .Highlight;
      return Boolean(css?.highlights) && typeof HighlightCtor === 'function';
    });

    await search.fill('Failing');
    await expect(
      page.getByRole('heading', { name: 'Failing scenario' }),
    ).toBeVisible();
    if (!supportsHighlight) return;

    const rangeCount = await page.evaluate(() => {
      const css = (
        globalThis as unknown as {
          CSS?: { highlights?: Map<string, Set<Range>> };
        }
      ).CSS;
      return css?.highlights?.get('tolkira-search')?.size ?? 0;
    });
    expect(rangeCount).toBeGreaterThan(0);

    const rangeText = await page.evaluate(() => {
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
    expect(rangeText).toContain('Failing');

    await search.fill('F');
    const hasHighlight = await page.evaluate(() => {
      const css = (
        globalThis as unknown as {
          CSS?: { highlights?: Map<string, Set<Range>> };
        }
      ).CSS;
      return Boolean(css?.highlights?.has('tolkira-search'));
    });
    expect(hasHighlight).toBe(false);
  } finally {
    await removeReport(dir);
  }
});

test('searches by tag', async ({ page }) => {
  const { dir, output } = await writeReport(
    [fixture],
    'Tolkira tag',
    'tolkira-tag-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    await page.getByRole('searchbox', { name: /Search/ }).fill('@failing');
    await expect(
      page.getByRole('heading', { name: 'Failing scenario' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Attach a screenshot' }),
    ).toBeHidden();
  } finally {
    await removeReport(dir);
  }
});

test('opens a collapsed feature when searching', async ({ page }) => {
  const { dir, output } = await writeReport(
    [fixture, minimalFixture],
    'Search E2E',
    'tolkira-search-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    const minimal = page.getByRole('heading', { name: 'Minimal scenario' });
    await expect(minimal).toBeHidden();

    await page
      .getByRole('searchbox', { name: /Search/ })
      .fill('Minimal scenario');
    await expect(minimal).toBeVisible();
    await expect(
      page.locator('[data-scenario]').filter({ hasText: 'Minimal scenario' }),
    ).toHaveAttribute('open', '');
  } finally {
    await removeReport(dir);
  }
});

test('caps search auto-open at 20 scenarios', async ({ page }) => {
  const elements = Array.from({ length: 30 }, (_, index) => ({
    keyword: 'Scenario',
    type: 'scenario',
    name: `Scenario ${index + 1}`,
    steps: [
      {
        keyword: 'Given ',
        name: 'a step',
        result: { status: 'passed', duration: 1 },
      },
    ],
  }));
  const input = await writeInput(
    'many.json',
    JSON.stringify([{ name: 'Many scenarios', elements }]),
    'tolkira-search-cap-input-',
  );
  const { dir, output } = await writeReport(
    [input.file],
    '',
    'tolkira-search-cap-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.getByRole('searchbox', { name: 'Search scenarios' });
    await search.fill('Scenario');
    await expect(page.locator('[data-scenario][open]')).toHaveCount(20);
    await expect(page.locator('#tolkira-search-note')).toContainText(
      '20 of 30 matches expanded',
    );
    await search.fill('');
    await expect(page.locator('[data-scenario][open]')).toHaveCount(0);
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
  } finally {
    await removeReport(dir);
    await removeReport(input.dir);
  }
});

test('caps search auto-open at 20 newly opened rows', async ({ page }) => {
  const elements = Array.from({ length: 30 }, (_, index) => ({
    keyword: 'Scenario',
    type: 'scenario',
    name: `Scenario ${index + 1}`,
    steps: [
      {
        keyword: 'Given ',
        name: 'a step',
        result: {
          status: index < 5 ? 'failed' : 'passed',
          duration: 1,
        },
      },
    ],
  }));
  const input = await writeInput(
    'mixed.json',
    JSON.stringify([{ name: 'Mixed scenarios', elements }]),
    'tolkira-search-cap-new-input-',
  );
  const { dir, output } = await writeReport(
    [input.file],
    '',
    'tolkira-search-cap-new-',
  );

  try {
    await page.goto(reportUrl(output));
    await expect(page.locator('[data-scenario][open]')).toHaveCount(4);
    await page
      .getByRole('searchbox', { name: 'Search scenarios' })
      .fill('Scenario');
    await expect(page.locator('details.scenario[open]')).toHaveCount(24);
    await expect(page.locator('details.scenario:not([open])')).toHaveCount(5);
    const incidentOpen = await page
      .locator('#scenario-1-1')
      .evaluate((element) => 'open' in element);
    expect(incidentOpen).toBe(false);
    await expect(page.locator('#tolkira-search-note')).toHaveText(
      '24 of 30 matches expanded. Use Expand all scenarios to open the rest.',
    );
    await page.getByRole('searchbox', { name: 'Search scenarios' }).fill('');
    await expect(page.locator('[data-scenario][open]')).toHaveCount(4);
  } finally {
    await removeReport(dir);
    await removeReport(input.dir);
  }
});

function expandScopeRun(): string {
  const elements = (
    scenarios: Array<[string, 'passed' | 'failed']>,
  ): unknown[] =>
    scenarios.map(([name, status], index) => ({
      keyword: 'Scenario',
      type: 'scenario',
      name,
      line: index + 3,
      steps: [
        {
          keyword: 'Given ',
          name: 'a step',
          result: { status, duration: 1 },
        },
      ],
    }));
  return JSON.stringify([
    {
      uri: 'features/checkout.feature',
      name: 'Checkout flow',
      keyword: 'Feature',
      elements: elements([
        ['failed lead', 'failed'],
        ['failed detail one', 'failed'],
        ['failed detail two', 'failed'],
        ['passed one', 'passed'],
        ['passed two', 'passed'],
      ]),
    },
    {
      uri: 'features/smoke.feature',
      name: 'Smoke suite',
      keyword: 'Feature',
      elements: elements([
        ['passed only one', 'passed'],
        ['passed only two', 'passed'],
      ]),
    },
  ]);
}

test.describe('visible-scoped expand and collapse all', () => {
  let input: { dir: string; file: string } | undefined;
  let expandReport: ReportFile | undefined;

  function report(): ReportFile {
    if (!expandReport) throw new Error('expand report was not written');
    return expandReport;
  }

  test.beforeAll(async () => {
    input = await writeInput(
      'expand-scope.json',
      expandScopeRun(),
      'tolkira-expand-input-',
    );
    expandReport = await writeReport(
      [input.file],
      'Expand scope',
      'tolkira-expand-e2e-',
    );
  });

  test.afterAll(async () => {
    if (expandReport) await removeReport(expandReport.dir);
    if (input) await removeReport(input.dir);
  });

  test('leaves filtered-out failed details closed when expanding all', async ({
    page,
  }) => {
    await page.goto(reportUrl(report().output));
    const failedChip = page.locator(
      'button.filter[data-filter-status="failed"]',
    );
    const failedDetails = page.locator(
      'details.scenario[data-status="failed"]',
    );
    const incidentRow = page.locator('#scenario-1-1');

    await expect(failedDetails).toHaveCount(2);
    await expect(page.locator('details.scenario[open]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);

    await failedChip.click();
    await expect(failedChip).toHaveAttribute('aria-pressed', 'false');
    await expect(
      page.locator('details.scenario[data-status="failed"][hidden]'),
    ).toHaveCount(2);
    await expect(incidentRow).toBeHidden();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '4 of 7 scenarios visible',
    );

    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(page.locator('details.scenario[hidden][open]')).toHaveCount(0);
    await expect(page.locator('[hidden] details.scenario[open]')).toHaveCount(
      0,
    );
    await expect(page.locator('details.scenario:visible[open]')).toHaveCount(4);

    await failedChip.click();
    await expect(failedChip).toHaveAttribute('aria-pressed', 'true');
    await expect(incidentRow).toBeVisible();
    await expect(
      page.locator('details.scenario[data-status="failed"][open]'),
    ).toHaveCount(0);
    await expect(page.locator('details.scenario[open]')).toHaveCount(4);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '7 of 7 scenarios visible',
    );
  });

  test('preserves a failed detail opened before hiding across Expand all while hidden', async ({
    page,
  }) => {
    await page.goto(reportUrl(report().output));
    const failedChip = page.locator(
      'button.filter[data-filter-status="failed"]',
    );
    const openedRow = page.locator(
      'details.scenario[data-scenario-name="failed detail one"]',
    );
    const closedRow = page.locator(
      'details.scenario[data-scenario-name="failed detail two"]',
    );

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);
    await openedRow.locator('summary').click();
    await expect(openedRow).toHaveJSProperty('open', true);

    await failedChip.click();
    await expect(openedRow).toBeHidden();
    await expect(closedRow).toBeHidden();
    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(page.locator('details.scenario[hidden][open]')).toHaveCount(0);
    await expect(openedRow).toHaveJSProperty('open', false);
    await expect(closedRow).toHaveJSProperty('open', false);

    await failedChip.click();
    await expect(openedRow).toBeVisible();
    await expect(closedRow).toBeVisible();
    await expect(openedRow).toHaveJSProperty('open', true);
    await expect(closedRow).toHaveJSProperty('open', false);
  });

  test('keeps hidden feature groups and their details closed when expanding all', async ({
    page,
  }) => {
    await page.goto(reportUrl(report().output));
    const passedChip = page.locator(
      'button.filter[data-filter-status="passed"]',
    );
    const hiddenFeature = page
      .locator('details.feature')
      .filter({ hasText: 'Smoke suite' });

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);
    await expect(hiddenFeature).toHaveJSProperty('open', false);

    await passedChip.click();
    await expect(hiddenFeature).toBeHidden();
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(3);
    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(page.locator('details.scenario[hidden][open]')).toHaveCount(0);
    await expect(page.locator('[hidden] details.scenario[open]')).toHaveCount(
      0,
    );
    await expect(hiddenFeature).toHaveJSProperty('open', false);
    await expect(
      page.locator('details.scenario[data-status="failed"][open]'),
    ).toHaveCount(2);

    await passedChip.click();
    await expect(hiddenFeature).toBeVisible();
    await expect(hiddenFeature).toHaveJSProperty('open', false);
    await expect(
      page.locator('details.scenario[data-status="passed"][open]'),
    ).toHaveCount(0);
  });

  test('does not throw or open hidden details with zero visible rows', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(reportUrl(report().output, '?query=zzzz-no-match'));
    const live = page.locator('#tolkira-live');
    const note = page.locator('#tolkira-search-note');
    const empty = page.locator('#empty-results');
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(0);
    await expect(live).toHaveText('0 of 7 scenarios visible');
    await expect(empty).toBeVisible();
    await expect(note).toBeHidden();
    await expect(note).toHaveText('');

    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);
    await expect(page.locator('details.scenario:visible[open]')).toHaveCount(0);
    await expect(live).toHaveText('0 of 7 scenarios visible');
    await expect(empty).toBeVisible();
    await expect(note).toBeHidden();
    await expect(note).toHaveText('');

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);
    await expect(live).toHaveText('0 of 7 scenarios visible');
    await expect(empty).toBeVisible();
    await expect(note).toBeHidden();
    await expect(note).toHaveText('');
    expect(errors).toEqual([]);
  });

  test('closes visible details and updates the search note immediately on Collapse all', async ({
    page,
  }) => {
    await page.goto(reportUrl(report().output));
    const search = page.getByRole('searchbox', { name: 'Search scenarios' });
    const note = page.locator('#tolkira-search-note');
    await search.fill('passed');
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(4);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(3);
    await expect(page.locator('details.scenario:visible[open]')).toHaveCount(4);
    await expect(note).toBeHidden();

    await page
      .locator('details.scenario[data-scenario-name="passed one"] summary')
      .click();
    await expect(
      page.locator('details.scenario[data-scenario-name="passed one"]'),
    ).toHaveJSProperty('open', false);
    await expect(note).toBeVisible();
    await expect(note).toHaveText(
      '3 of 4 matches expanded. Use Expand all scenarios to open the rest.',
    );

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    expect(await note.textContent()).toBe(
      '0 of 4 matches expanded. Use Expand all scenarios to open the rest.',
    );
    await expect(note).toBeVisible();
    await expect(page.locator('details.scenario:visible[open]')).toHaveCount(0);
    await expect(page.locator('details.scenario[hidden][open]')).toHaveCount(0);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '4 of 7 scenarios visible',
    );
  });

  test('keeps incident toggle state and label unchanged by Expand all and Collapse all', async ({
    page,
  }) => {
    await page.goto(reportUrl(report().output));
    const toggle = page.locator('#incident button[aria-expanded]');
    const detailId = await toggle.getAttribute('aria-controls');
    if (!detailId) throw new Error('incident toggle has no aria-controls');
    const detail = page.locator(`#${detailId}`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const expandedLabel = await toggle.textContent();
    expect(expandedLabel).not.toBe('');

    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await toggle.textContent()).toBe(expandedLabel);
    await expect(detail).toBeVisible();

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await toggle.textContent()).toBe(expandedLabel);
    await expect(detail).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(detail).toBeHidden();
    const collapsedLabel = await toggle.textContent();
    expect(collapsedLabel).not.toBe(expandedLabel);

    await page.getByRole('button', { name: 'Expand all scenarios' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(await toggle.textContent()).toBe(collapsedLabel);
    await expect(detail).toBeHidden();

    await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(await toggle.textContent()).toBe(collapsedLabel);
    await expect(detail).toBeHidden();
  });
});
