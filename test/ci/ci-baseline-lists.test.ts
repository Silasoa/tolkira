import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  formatAzureAnnotations,
  formatGitHubAnnotations,
  formatMarkdownSummary,
} from '../../src/ci.js';
import { renderEmail } from '../../src/email.js';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  summaryWithBaseline,
  type BaselineScenario,
} from '../helpers/baseline-helpers.js';

const failedInput = legacyFixture('failed.json');
const emptyInput = messagesFixture('empty-none.ndjson');
const unexecutedInput = messagesFixture('empty-all-unexecuted.ndjson');

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function row(
  name: string,
  overrides: Partial<BaselineScenario> = {},
): BaselineScenario {
  return {
    feature: 'Checkout',
    name,
    uri: 'features/checkout.feature',
    status: 'failed',
    executed: true,
    ...overrides,
  };
}

function escapeRegex(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function codeSpanFor(value: string): RegExp {
  return new RegExp(`\`+(?: )?${escapeRegex(value)}(?: )?\`+`);
}

function stripInlineCode(line: string): string {
  let result = '';
  let index = 0;
  while (index < line.length) {
    if (line[index] !== '`') {
      result += line[index];
      index += 1;
      continue;
    }
    let run = 0;
    while (line[index + run] === '`') run += 1;
    let cursor = index + run;
    let close = -1;
    while (cursor < line.length) {
      if (line[cursor] !== '`') {
        cursor += 1;
        continue;
      }
      let candidate = 0;
      while (line[cursor + candidate] === '`') candidate += 1;
      if (candidate === run) {
        close = cursor;
        break;
      }
      cursor += candidate;
    }
    if (close < 0) {
      result += line.slice(index);
      break;
    }
    index = close + run;
  }
  return result;
}

function stripCode(markdown: string): string {
  const output: string[] = [];
  let fenceLength = 0;
  for (const line of markdown.split('\n')) {
    const fence = /^\s*(`{3,})(.*)$/.exec(line);
    if (fenceLength > 0) {
      if (
        fence &&
        (fence[1] ?? '').length >= fenceLength &&
        (fence[2] ?? '').trim() === ''
      ) {
        fenceLength = 0;
      }
      continue;
    }
    if (fence) {
      fenceLength = (fence[1] ?? '').length;
      continue;
    }
    output.push(stripInlineCode(line));
  }
  return output.join('\n');
}

function omittedNote(markdown: string): string {
  const line = markdown
    .split('\n')
    .find((candidate) => candidate.includes('--json'));
  expect(line, '--json note').toBeDefined();
  return line ?? '';
}

describe('Markdown baseline named lists', () => {
  it('adds New failures and Fixed sections after the baseline line in array order', async () => {
    const summary = await summarizeReport(failedInput);
    const newFailures = [
      row('fails now', { example: '#1.2' }),
      row('undefined now', { status: 'undefined' }),
    ];
    const fixed = [
      row('works now', {
        feature: 'Payments',
        uri: 'features/pay.feature',
        status: 'passed',
      }),
    ];
    const withLists = summaryWithBaseline(
      summary,
      {
        newFailures: 2,
        fixed: 1,
        stillFailing: 3,
        notInThisRun: 1,
      },
      [],
      newFailures,
      fixed,
    );

    const markdown = formatMarkdownSummary(withLists);
    const lines = markdown.split('\n');
    const baselineLine =
      'Baseline: 2 new failures · 1 fixed · 3 still failing · 1 not in this run';
    const baselineIndex = lines.indexOf(baselineLine);
    const newIndex = lines.indexOf('### New failures');
    const fixedIndex = lines.indexOf('### Fixed');
    const failedIndex = lines.indexOf('### Failed scenarios');

    expect(baselineIndex).toBeGreaterThan(-1);
    expect(lines[baselineIndex + 1]).toBe('');
    expect(newIndex).toBeGreaterThan(baselineIndex);
    expect(fixedIndex).toBeGreaterThan(newIndex);
    expect(failedIndex).toBeGreaterThan(fixedIndex);
    expect(markdown).toContain(
      'Baseline: 2 new failures · 1 fixed · 3 still failing · 1 not in this run',
    );
    expect(markdown).toMatch(codeSpanFor('Checkout'));
    expect(markdown).toMatch(codeSpanFor('fails now'));
    expect(markdown).toMatch(codeSpanFor('undefined now'));
    expect(markdown).toMatch(codeSpanFor('Payments'));
    expect(markdown).toMatch(codeSpanFor('works now'));
    expect(markdown).toContain('#1.2');
    expect(markdown.indexOf('fails now')).toBeLessThan(
      markdown.indexOf('undefined now'),
    );
    const newSection = markdown.slice(
      markdown.indexOf('### New failures'),
      markdown.indexOf('### Fixed'),
    );
    expect(newSection).toMatch(/failed/i);
    expect(newSection).toMatch(/undefined/i);
    const fixedSection = markdown.slice(
      markdown.indexOf('### Fixed'),
      markdown.indexOf('### Failed scenarios'),
    );
    expect(fixedSection).toMatch(/passed/i);
  });

  it('omits empty sections and keeps the baseline line unchanged', async () => {
    const summary = await summarizeReport(failedInput);

    const none = formatMarkdownSummary(
      summaryWithBaseline(summary, {
        newFailures: 0,
        fixed: 0,
        stillFailing: 0,
        notInThisRun: 0,
      }),
    );
    expect(none).toContain(
      'Baseline: 0 new failures · 0 fixed · 0 still failing · 0 not in this run',
    );
    expect(none).not.toContain('### New failures');
    expect(none).not.toContain('### Fixed');

    const onlyNew = formatMarkdownSummary(
      summaryWithBaseline(summary, { newFailures: 1 }, [], [row('only new')]),
    );
    expect(onlyNew).toContain('### New failures');
    expect(onlyNew).not.toContain('### Fixed');

    const onlyFixed = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { fixed: 1 },
        [],
        [],
        [row('only fixed', { status: 'passed' })],
      ),
    );
    expect(onlyFixed).not.toContain('### New failures');
    expect(onlyFixed).toContain('### Fixed');
  });

  it('puts both named sections before the empty-run and zero-executed returns', async () => {
    const rows = [row('new row')];
    const fixed = [row('fixed row', { status: 'passed' })];

    const empty = formatMarkdownSummary(
      summaryWithBaseline(
        await summarizeReport(emptyInput),
        { newFailures: 1, fixed: 1 },
        [],
        rows,
        fixed,
      ),
    );
    expect(empty).toContain('### New failures');
    expect(empty).toContain('### Fixed');
    expect(empty.indexOf('### Fixed')).toBeLessThan(
      empty.indexOf('No scenarios in this report.'),
    );

    const unexecuted = formatMarkdownSummary(
      summaryWithBaseline(
        await summarizeReport(unexecutedInput),
        { newFailures: 1, fixed: 1 },
        [],
        rows,
        fixed,
      ),
    );
    expect(unexecuted.indexOf('### Fixed')).toBeLessThan(
      unexecuted.indexOf('0 executed scenarios;'),
    );
    expect(unexecuted.indexOf('### Fixed')).toBeLessThan(
      unexecuted.indexOf('0 executed scenarios;'),
    );
  });

  it('caps New failures and Fixed at 20 and states the omitted count with --json', async () => {
    const summary = await summarizeReport(failedInput);
    const newRows = Array.from({ length: 25 }, (_, index) =>
      row(`new ${String(index).padStart(2, '0')}`),
    );
    const fixedRows = Array.from({ length: 21 }, (_, index) =>
      row(`fixed ${String(index).padStart(2, '0')}`, { status: 'passed' }),
    );
    const markdown = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 25, fixed: 21 },
        [],
        newRows,
        fixedRows,
      ),
    );

    expect(markdown).toContain('new 00');
    expect(markdown).toContain('new 19');
    expect(markdown).not.toContain('new 20');
    expect(markdown).not.toContain('new 24');
    expect(markdown).toContain('fixed 00');
    expect(markdown).toContain('fixed 19');
    expect(markdown).not.toContain('fixed 20');
    expect(markdown).toContain('25 new failures');
    expect(markdown).toContain('21 fixed');
    const notes = markdown
      .split('\n')
      .filter((line) => line.includes('--json'));
    expect(notes.length).toBeGreaterThanOrEqual(2);
    expect(notes.some((line) => line.includes('5'))).toBe(true);
    expect(notes.some((line) => line.includes('1'))).toBe(true);
    expect(
      notes.some((line) => /omitted|not listed|not shown|more/i.test(line)),
    ).toBe(true);

    const sixty = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 60 },
        [],
        Array.from({ length: 50 }, (_, index) =>
          row(`cap ${String(index).padStart(2, '0')}`),
        ),
      ),
    );
    expect(sixty).not.toContain('cap 20');
    expect(sixty).toContain('60 new failures');
    expect(sixty).not.toContain('40 more new failures are not listed');
    expect(omittedNote(sixty)).toContain(
      '30 more new failures are in the JSON summary of 60 (up to 50); 10 are only counted. Use --json for the summary.',
    );

    const sixtyFixed = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { fixed: 60 },
        [],
        [],
        Array.from({ length: 50 }, (_, index) =>
          row(`fixed cap ${String(index).padStart(2, '0')}`, {
            status: 'passed',
          }),
        ),
      ),
    );
    expect(sixtyFixed).not.toContain('fixed cap 20');
    expect(sixtyFixed).toContain('60 fixed');
    expect(sixtyFixed).not.toContain('40 more fixed scenarios are not listed');
    expect(omittedNote(sixtyFixed)).toContain(
      '30 more fixed scenarios are in the JSON summary of 60 (up to 50); 10 are only counted. Use --json for the summary.',
    );
  });

  it('keeps hostile feature, name and example text inert inside code spans', async () => {
    const summary = await summarizeReport(failedInput);
    const feature = 'Evil <img src=x onerror=alert(1)> ### Injected `tick`';
    const name =
      'Name [link](https://evil.example) ![img](https://evil.example/x.png) ' +
      '### Injected\n- fake\n`tick` <script>alert(2)</script>';
    const markdown = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 1 },
        [],
        [
          row(name, {
            feature,
            status: 'failed',
            example: '#1.2',
          }),
        ],
      ),
    );
    const active = stripCode(markdown);

    expect(markdown).toMatch(codeSpanFor(feature));
    expect(markdown).toContain('Name [link](https://evil.example)');
    expect(active).not.toMatch(/<img|<script/i);
    expect(active).not.toContain('](');
    expect(active).not.toContain('![');
    expect(active).not.toContain('### Injected');
    expect(active).not.toContain('- fake');
    expect(
      markdown.split('\n').filter((line) => line === '### New failures'),
    ).toHaveLength(1);
    expect(markdown).not.toContain('\r');
    expect(markdown).not.toContain('### Injected\n');
    expect(markdown).toContain('### Injected');
  });

  it('caps each identity at 200 code points before escaping', async () => {
    const summary = await summarizeReport(failedInput);
    const longFeature = `${'a'.repeat(190)}${'é'.repeat(20)}SECRET_FEATURE`;
    const longName = `${'b'.repeat(199)}😀SECRET_NAME`;
    const markdown = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 1 },
        [],
        [
          row(longName, {
            feature: longFeature,
            status: 'failed',
          }),
        ],
      ),
    );

    expect(markdown).not.toContain('SECRET_FEATURE');
    expect(markdown).not.toContain('SECRET_NAME');
    expect(markdown).toContain('a'.repeat(190));
    expect(markdown).toContain('b'.repeat(199));
    expect(markdown).toContain('[truncated]');
    expect(markdown).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/u);
  });

  it('keeps GitHub and Azure bytes unchanged when baseline lists exist', async () => {
    const summary = await summarizeReport(failedInput);
    const withLists = summaryWithBaseline(
      summary,
      { newFailures: 2, fixed: 1 },
      [],
      [row('new one'), row('new two')],
      [row('fixed one', { status: 'passed' })],
    );

    expect(formatGitHubAnnotations(withLists)).toBe(
      formatGitHubAnnotations(summary),
    );
    expect(formatAzureAnnotations(withLists)).toBe(
      formatAzureAnnotations(summary),
    );
  });

  it('keeps email bytes unchanged when baseline lists are present', async () => {
    const summary = await summarizeReport(failedInput);
    const withLists = summaryWithBaseline(
      summary,
      { newFailures: 2, fixed: 1 },
      [],
      [row('new one'), row('new two')],
      [row('fixed one', { status: 'passed' })],
    );
    const options = {
      now: new Date('2026-11-20T09:30:00.000Z'),
      title: 'Nightly run',
    };

    expect(renderEmail(withLists, options)).toBe(renderEmail(summary, options));
  });

  it('keeps no-baseline Markdown bytes unchanged', async () => {
    const summary = await summarizeReport(failedInput);
    const markdown = formatMarkdownSummary(summary);

    expect(markdown).not.toContain('Baseline:');
    expect(markdown).not.toContain('### New failures');
    expect(markdown).not.toContain('### Fixed');
    expect(sha256(markdown)).toBe(
      '008bd39c34932402c0b0b1ddfbe71d8c44453fa1284baf544d3bcef80c18ad9f',
    );
  });
});
