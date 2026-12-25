import { expect, test } from '@playwright/test';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import { removeReport, reportUrl, writeInput, writeReport } from './helpers.js';

const tagFixture = legacyFixture('tag-expressions.json');
const markdownFixture = messagesFixture('markdown-descriptions.ndjson');

test('filters by a tag expression and hides empty groups', async ({ page }) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'Tag expression',
    'tolkira-tag-expression-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.locator('input[data-search]');
    await search.fill('@a and not @b');

    await expect(
      page.getByRole('heading', { name: 'alpha one' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'gamma three' }),
    ).toBeHidden();
    await expect(page.getByRole('heading', { name: 'beta two' })).toBeHidden();
    await expect(
      page.locator('details.feature').filter({ hasText: 'Beta feature' }),
    ).toBeHidden();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );
    await expect(page.locator('details.scenario[open]')).toHaveCount(1);
  } finally {
    await removeReport(dir);
  }
});

test('treats mixed text and tag tokens as substring text', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { dir, output } = await writeReport(
    [tagFixture],
    'Mixed query',
    'tolkira-mixed-query-',
  );

  try {
    await page.goto(reportUrl(output));
    await page.locator('input[data-search]').fill('@a alpha');

    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 4 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeVisible();
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
    expect(errors).toEqual([]);
  } finally {
    await removeReport(dir);
  }
});

test('falls back to substring search for an invalid tag expression', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { dir, output } = await writeReport(
    [tagFixture],
    'Invalid expression',
    'tolkira-invalid-expression-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.locator('input[data-search]');

    await search.fill('@a and');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 4 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeVisible();

    await search.fill('@a');
    await expect(
      page.getByRole('heading', { name: 'alpha one' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'gamma three' }),
    ).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '2 of 4 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeHidden();
    expect(errors).toEqual([]);
  } finally {
    await removeReport(dir);
  }
});

test('combines a tag expression with status and tag filters using AND', async ({
  page,
}) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'Combined filters',
    'tolkira-combined-filters-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.locator('input[data-search]');
    const passed = page.locator('button.filter[data-filter-status="passed"]');
    const tag = page.locator('select[data-tag-filter]');

    await search.fill('@a or @b');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '3 of 4 scenarios visible',
    );

    await passed.click();
    await expect(passed).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );
    await expect(page.getByRole('heading', { name: 'beta two' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'alpha one' })).toBeHidden();

    await tag.selectOption('@b');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );

    await tag.selectOption('@a');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 4 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeVisible();

    await tag.selectOption('');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );
    await passed.click();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '3 of 4 scenarios visible',
    );
    await expect(
      page.getByRole('heading', { name: 'gamma three' }),
    ).toBeVisible();
  } finally {
    await removeReport(dir);
  }
});

test('caps newly opened rows for a tag expression at 20', async ({ page }) => {
  const elements = Array.from({ length: 30 }, (_, index) => ({
    keyword: 'Scenario',
    type: 'scenario',
    name: `Cap scenario ${index + 1}`,
    tags: ['@a'],
    steps: [
      {
        keyword: 'Given ',
        name: 'a passing step',
        result: { status: 'passed', duration: 1 },
      },
    ],
  }));
  const input = await writeInput(
    'many-tagged.json',
    JSON.stringify([{ name: 'Cap feature', elements }]),
    'tolkira-expression-cap-input-',
  );
  const { dir, output } = await writeReport(
    [input.file],
    'Expression cap',
    'tolkira-expression-cap-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.locator('input[data-search]');
    await search.fill('@a');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '30 of 30 scenarios visible',
    );
    await expect(page.locator('details.scenario[open]')).toHaveCount(20);
    await expect(page.locator('#tolkira-search-note')).toContainText(
      '20 of 30 matches expanded',
    );

    await search.fill('');
    await expect(page.locator('details.scenario[open]')).toHaveCount(0);
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
  } finally {
    await removeReport(dir);
    await removeReport(input.dir);
  }
});

test('counts only newly opened rows against the search cap', async ({
  page,
}) => {
  const elements = Array.from({ length: 30 }, (_, index) => ({
    keyword: 'Scenario',
    type: 'scenario',
    name: `Cap scenario ${index + 1}`,
    tags: ['@a'],
    steps: [
      {
        keyword: 'Given ',
        name: 'a step',
        result:
          index < 10
            ? {
                status: 'failed',
                duration: 1,
                error_message: 'expected failure',
              }
            : { status: 'passed', duration: 1 },
      },
    ],
  }));
  const input = await writeInput(
    'partly-open.json',
    JSON.stringify([{ name: 'Partly open feature', elements }]),
    'tolkira-newly-opened-cap-input-',
  );
  const { dir, output } = await writeReport(
    [input.file],
    'Newly opened cap',
    'tolkira-newly-opened-cap-',
  );

  try {
    await page.goto(reportUrl(output));
    await expect(page.locator('details.scenario[open]')).toHaveCount(9);

    const search = page.locator('input[data-search]');
    await search.fill('@a');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '30 of 30 scenarios visible',
    );
    await expect(page.locator('details.scenario[open]')).toHaveCount(29);
    await expect(page.locator('details.scenario:not([open])')).toHaveCount(0);
    const incidentOpen = await page
      .locator('#scenario-1-1')
      .evaluate((element) => 'open' in element);
    expect(incidentOpen).toBe(false);
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
    await expect(page.locator('#tolkira-search-note')).toHaveText('');

    await search.fill('');
    await expect(page.locator('details.scenario[open]')).toHaveCount(9);
  } finally {
    await removeReport(dir);
    await removeReport(input.dir);
  }
});

test('restores query, hide and tag after a reload', async ({ page }) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'Reload round-trip',
    'tolkira-reload-round-trip-',
  );

  try {
    await page.goto(reportUrl(output, '#feature-list'));
    await expect(page.locator('#feature-list')).toBeVisible();
    const search = page.locator('input[data-search]');
    const passed = page.locator('button.filter[data-filter-status="passed"]');
    const tag = page.locator('select[data-tag-filter]');

    await search.fill('@a or @b');
    await passed.click();
    await tag.selectOption('@b');
    await expect
      .poll(() =>
        page.evaluate(() => new URL(location.href).searchParams.get('tag')),
      )
      .toBe('@b');

    await page.reload();

    await expect(search).toHaveValue('@a or @b');
    await expect(passed).toHaveAttribute('aria-pressed', 'false');
    await expect(tag).toHaveValue('@b');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );
    expect(new URL(page.url()).hash).toBe('#feature-list');
  } finally {
    await removeReport(dir);
  }
});

test('restores query, repeated hide and tag parameters and syncs controls', async ({
  page,
}) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'Restore state',
    'tolkira-restore-state-',
  );

  try {
    await page.goto(
      reportUrl(
        output,
        '?query=alpha%20one&hide=passed&hide=failed&tag=%40a#feature-list',
      ),
    );
    await expect(page.locator('#feature-list')).toHaveCount(1);

    const search = page.locator('input[data-search]');
    const passed = page.locator('button.filter[data-filter-status="passed"]');
    const failed = page.locator('button.filter[data-filter-status="failed"]');
    const tag = page.locator('select[data-tag-filter]');

    await expect(search).toHaveValue('alpha one');
    await expect(passed).toHaveAttribute('aria-pressed', 'false');
    await expect(failed).toHaveAttribute('aria-pressed', 'false');
    await expect(tag).toHaveValue('@a');
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 4 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeVisible();
    expect(new URL(page.url()).hash).toBe('#feature-list');

    const hides = await page.evaluate(() =>
      new URL(location.href).searchParams.getAll('hide'),
    );
    expect(hides).toEqual(['passed', 'failed']);
  } finally {
    await removeReport(dir);
  }
});

test('restores a plus-encoded query from the URL', async ({ page }) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'Plus query',
    'tolkira-plus-query-',
  );

  try {
    await page.goto(reportUrl(output, '?query=alpha+one'));

    await expect(page.locator('input[data-search]')).toHaveValue('alpha one');
    await expect(
      page.getByRole('heading', { name: 'alpha one' }),
    ).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );
  } finally {
    await removeReport(dir);
  }
});

test('updates query, repeated hide and tag with replaceState and preserves the hash', async ({
  page,
}) => {
  const { dir, output } = await writeReport(
    [tagFixture],
    'URL update',
    'tolkira-url-update-',
  );

  try {
    await page.goto(reportUrl(output, '?utm=mail#scenario-1-1'));
    const search = page.locator('input[data-search]');
    const passed = page.locator('button.filter[data-filter-status="passed"]');
    const failed = page.locator('button.filter[data-filter-status="failed"]');
    const tag = page.locator('select[data-tag-filter]');
    const historyBefore = await page.evaluate(() => history.length);

    await search.pressSequentially('alpha one');
    await expect
      .poll(() =>
        page.evaluate(() => new URL(location.href).searchParams.get('query')),
      )
      .toBe('alpha one');
    expect(new URL(page.url()).hash).toBe('#scenario-1-1');
    expect(
      await page.evaluate(() => new URL(location.href).searchParams.get('utm')),
    ).toBe('mail');

    await passed.click();
    await failed.click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          new URL(location.href).searchParams.getAll('hide').sort(),
        ),
      )
      .toEqual(['failed', 'passed']);
    await expect(tag).toHaveValue('');

    await tag.selectOption('@a');
    await expect
      .poll(() =>
        page.evaluate(() => new URL(location.href).searchParams.get('tag')),
      )
      .toBe('@a');

    expect(new URL(page.url()).hash).toBe('#scenario-1-1');
    expect(
      await page.evaluate(() => new URL(location.href).searchParams.get('utm')),
    ).toBe('mail');
    expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  } finally {
    await removeReport(dir);
  }
});

test('keeps filtering working when replaceState throws', async ({ page }) => {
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
  const { dir, output } = await writeReport(
    [tagFixture],
    'No replaceState',
    'tolkira-no-replacestate-',
  );

  try {
    await page.goto(reportUrl(output));
    const search = page.locator('input[data-search]');
    await search.fill('alpha one');

    await expect(
      page.getByRole('heading', { name: 'alpha one' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'beta two' })).toBeHidden();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 4 scenarios visible',
    );

    await page.locator('button.filter[data-filter-status="passed"]').click();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 4 scenarios visible',
    );
    expect(errors).toEqual([]);
  } finally {
    await removeReport(dir);
  }
});

test('cleans empty and unknown URL parameters and preserves uppercase ones', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { dir, output } = await writeReport(
    [tagFixture],
    'URL edges',
    'tolkira-url-edges-',
  );

  try {
    await page.goto(reportUrl(output, '?query=&hide=&hide=unknown&tag='));
    await expect(page.locator('[data-scenario]')).toHaveCount(4);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
    await expect(page.locator('input[data-search]')).toHaveValue('');
    await expect(
      page.locator('button.filter[data-filter-status="passed"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#empty-results')).toBeHidden();
    const cleaned = await page.evaluate(() => {
      const params = new URL(location.href).searchParams;
      return {
        query: params.has('query'),
        hide: params.getAll('hide'),
        tag: params.has('tag'),
      };
    });
    expect(cleaned).toEqual({ query: false, hide: [], tag: false });

    await page.goto(reportUrl(output, '?HIDE=passed'));
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
    await expect(
      page.locator('button.filter[data-filter-status="passed"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      await page.evaluate(() =>
        new URL(location.href).searchParams.get('HIDE'),
      ),
    ).toBe('passed');
    expect(errors).toEqual([]);
  } finally {
    await removeReport(dir);
  }
});

test('keeps the static report readable without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const { dir, output } = await writeReport(
    [tagFixture],
    'No JS',
    'tolkira-no-js-',
  );

  try {
    await page.goto(reportUrl(output, '?query=alpha%20one&hide=passed'));

    await expect(page.locator('[data-scenario]')).toHaveCount(4);
    await expect(page.locator('input[data-search]')).toHaveValue('');
    await expect(
      page.locator('button.filter[data-filter-status="passed"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tolkira-live')).toHaveText('');
    await expect(page.locator('#empty-results')).toBeHidden();

    await page
      .locator('details.feature')
      .filter({ hasText: 'Alpha feature' })
      .locator('summary')
      .first()
      .click();
    await expect(
      page.getByRole('heading', { name: 'alpha one' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'beta two' })).toBeVisible();
  } finally {
    await context.close();
    await removeReport(dir);
  }
});

test('renders Markdown descriptions without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const { dir, output } = await writeReport(
    [markdownFixture],
    'Markdown no JS',
    'tolkira-markdown-no-js-',
  );

  try {
    await page.goto(reportUrl(output));
    await page.locator('details.feature summary').first().click();

    await expect(
      page.getByRole('heading', { name: 'Feature guide' }),
    ).toBeVisible();
    await expect(page.getByText('nested item')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'HTTPS link' }),
    ).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  } finally {
    await context.close();
    await removeReport(dir);
  }
});
