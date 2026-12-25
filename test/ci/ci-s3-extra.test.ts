import { describe, expect, it } from 'vitest';
import { formatCiOutput, formatGitHubAnnotations } from '../../src/ci.js';
import {
  detailsCiOptions,
  formatCiAs,
  makeSummary,
  scenario,
  step,
} from '../helpers/ci-s3-fixtures.js';

describe('S3 CI edge coverage', () => {
  it('omits GitHub source properties without --details even when locations exist', () => {
    const summary = makeSummary([
      scenario({
        feature: 'Checkout',
        name: 'pays by card',
        uri: 'features/checkout.feature',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);

    expect(formatGitHubAnnotations(summary)).toBe(
      '::error title=Checkout%3A pays by card::boom\n' +
        '::notice title=Tolkira::1 scenarios with results: 1 failed, 0 unexecuted\n',
    );
    expect(formatGitHubAnnotations(summary, { details: true })).toContain(
      '::error file=features/checkout.feature,line=6,col=3,title=Checkout%3A pays by card::boom',
    );
  });

  it('rejects negative, fractional and non-finite location fields', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'negative line',
        line: -2,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        feature: '',
        name: 'fractional column',
        line: 6,
        column: 1.5,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        feature: '',
        name: 'infinite line',
        line: Number.POSITIVE_INFINITY,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);

    const github = formatCiAs(summary, 'github', detailsCiOptions());
    expect(github).toContain('::error title=negative line::boom');
    expect(github).toContain(
      '::error file=features/ci.feature,line=6,title=fractional column::boom',
    );
    expect(github).toContain('::error title=infinite line::boom');
    expect(github).not.toContain('line=-2');
    expect(github).not.toContain('line=Infinity');
    expect(github).not.toContain('col=1.5');

    const generic = formatCiAs(summary, 'generic', detailsCiOptions());
    expect(generic).toContain('tolkira: error: negative line: boom\n');
    expect(generic).toContain(
      'tolkira: error: features/ci.feature:6: fractional column: boom\n',
    );
    expect(generic).toContain('tolkira: error: infinite line: boom\n');
    expect(generic).not.toContain(':1.5');
  });

  it('omits generic locations without --details or with control-only URIs', () => {
    const withLine = makeSummary([
      scenario({
        feature: '',
        name: 'located',
        uri: 'features/located.feature',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(withLine, 'generic')).toBe(
      'tolkira: error: located: boom\n' +
        'tolkira: summary: 1 scenarios with results: 1 failed, 0 unexecuted\n',
    );

    const controlOnlyUri = makeSummary([
      scenario({
        feature: '',
        name: 'hidden uri',
        uri: '\u001b[31m\u202e',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(controlOnlyUri, 'generic', detailsCiOptions())).toBe(
      'tolkira: error: hidden uri: boom\n' +
        'tolkira: summary: 1 scenarios with results: 1 failed, 0 unexecuted\n',
    );
  });

  it('omits Markdown detail lines without --details even with detail summary fields', () => {
    const summary = makeSummary([
      scenario({ name: 'retried', retries: 1, status: 'passed' }),
    ]);
    summary.warnings = { skippedAttachments: 2 };
    summary.flaky = 1;

    const plain = formatCiOutput(summary, 'markdown');
    expect(plain).not.toContain('Warnings:');
    expect(plain).not.toContain('Retries:');

    const detailed = formatCiOutput(summary, 'markdown', detailsCiOptions());
    expect(detailed).toContain('Warnings: 2 skipped attachments\n');
    expect(detailed).toContain(
      'Retries: 1 retried scenario · 1 flagged flaky\n',
    );
    expect(detailed.indexOf('Warnings: 2 skipped attachments')).toBeLessThan(
      detailed.indexOf('Retries: 1 retried scenario'),
    );
  });

  it('strips ALM, LRM and RLM bidi controls from GitHub and generic annotations', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'a\u061c\u200e\u200fb',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'm\u061c\u200e\u200fn' })],
      }),
    ]);

    expect(formatCiAs(summary, 'github')).toContain('::error title=ab::mn');
    expect(formatCiAs(summary, 'generic')).toContain(
      'tolkira: error: ab: mn\n',
    );
  });

  it('keeps malformed CSI sequences ending on an astral character valid UTF-16', () => {
    const loneSurrogate =
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'x\u001b[\u{1F600}y',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'm\u009b\u{1F600}n' })],
      }),
    ]);

    const output = formatCiAs(summary, 'github');
    expect(output).toContain('::error title=xy::mn');
    expect(output).not.toMatch(loneSurrogate);
  });

  it('sanitises 100k unterminated C1 introducers in GitHub and generic output quickly', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: `${'\u009d'.repeat(100_000)}visible`,
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `boom${'\u0090'.repeat(100_000)}`,
          }),
        ],
      }),
    ]);

    const started = performance.now();
    const github = formatCiAs(summary, 'github');
    const generic = formatCiAs(summary, 'generic');
    expect(performance.now() - started).toBeLessThan(2000);
    expect(github).toContain('::error title=visible::boom');
    expect(generic).toContain('tolkira: error: visible: boom\n');
  });
});
