import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import {
  renderReport,
  summarizeReport,
  type ReportSummary,
} from '../src/index.js';
import { featurelessNdjson } from './featureless-messages-helpers.js';
import { cleanupTempDirs, makeTempDir, writeText } from './baseline-helpers.js';
import { messagesFixture } from './fixtures.js';

const featurelessFixture = messagesFixture('featureless.ndjson');
const CHECKOUT = 'features/featureless/checkout.feature';

afterEach(cleanupTempDirs);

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

function parsedSummary(stdout: string): ReportSummary {
  return JSON.parse(stdout) as ReportSummary;
}

function featureNames(html: string): string[] {
  return [
    ...html.matchAll(
      /<details class="feature [^"]*"[^>]*>[\s\S]*?<h2>(.*?)<\/h2>/g,
    ),
  ].map((match) => match[1] ?? '');
}

describe('featureless Messages CLI and API surfaces', () => {
  it('keeps CLI JSON and HTML in agreement with --details fields', async () => {
    const dir = await makeTempDir('tolkira-featureless-');
    const report = path.join(dir, 'report.html');
    const result = await cli([
      featurelessFixture,
      '--out',
      report,
      '--json',
      '--details',
    ]);

    expect(result.code, result.stderr).toBe(0);
    const summary = parsedSummary(result.stdout);
    expect(summary.counts.features).toBe(3);
    expect(summary.scenarios.every((scenario) => scenario.feature !== '')).toBe(
      true,
    );
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Feature',
      CHECKOUT,
      CHECKOUT,
      'features/featureless/search.feature',
    ]);
    const failed = summary.scenarios.find(
      (scenario) => scenario.name === 'fails to charge',
    );
    expect(failed).toMatchObject({
      feature: CHECKOUT,
      status: 'failed',
      line: 12,
      column: 3,
      attachments: 1,
    });
    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    expect(summary.flaky).toBe(0);

    const html = await readFile(report, 'utf8');
    expect(featureNames(html)).toEqual([
      CHECKOUT,
      'features/featureless/search.feature',
      'Feature',
    ]);
    expect(featureNames(html).length).toBe(summary.counts.features);
    expect(html).toContain('data-scenario-name="fails to charge"');
    expect(html).toContain('Expected 200 but got 500');
  });

  it('keeps API summary and HTML agreement for featureless input', async () => {
    const summary = await summarizeReport(featurelessFixture, {
      details: true,
    });
    const html = await renderReport(featurelessFixture, {
      title: 'Featureless API',
    });

    expect(summary.counts.features).toBe(3);
    expect(featureNames(html).length).toBe(summary.counts.features);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Feature',
      CHECKOUT,
      CHECKOUT,
      'features/featureless/search.feature',
    ]);
    expect(html).toContain(`<h2>${CHECKOUT}</h2>`);
    expect(html).toContain('<h2>Feature</h2>');
  });

  it('treats old feature: "" baselines as a different synthetic feature identity', async () => {
    const dir = await makeTempDir('tolkira-featureless-baseline-');
    const passedFile = await writeText(
      dir,
      'passed.ndjson',
      featurelessNdjson({
        id: 'passed',
        uri: 'features/old.feature',
        name: 'passes',
        status: 'PASSED',
      }),
    );
    const failedFile = await writeText(
      dir,
      'failed.ndjson',
      featurelessNdjson({
        id: 'failed',
        uri: 'features/old.feature',
        name: 'fails',
        status: 'FAILED',
        message: 'boom',
      }),
    );
    const oldPassedBaseline = await writeText(
      dir,
      'old-passed.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: '',
            name: 'passes',
            uri: 'features/old.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );
    const oldFailedBaseline = await writeText(
      dir,
      'old-failed.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'failed',
        scenarios: [
          {
            feature: '',
            name: 'fails',
            uri: 'features/old.feature',
            status: 'failed',
            executed: true,
          },
        ],
      }),
    );

    const passedRun = await cli([
      passedFile,
      '--json',
      '--baseline',
      oldPassedBaseline,
    ]);
    expect(passedRun.code, passedRun.stderr).toBe(0);
    const passedSummary = parsedSummary(passedRun.stdout);
    expect(passedSummary.scenarios[0]?.feature).toBe('features/old.feature');
    expect(passedSummary.scenarios[0]?.change).toBe('added');
    expect(passedSummary.baseline?.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 0,
      notInThisRun: 1,
      added: 1,
      ambiguous: 0,
    });
    expect(passedSummary.baseline?.notInThisRun[0]?.feature).toBe('');

    const failedRun = await cli([
      failedFile,
      '--json',
      '--baseline',
      oldFailedBaseline,
    ]);
    expect(failedRun.code, failedRun.stderr).toBe(0);
    const failedSummary = parsedSummary(failedRun.stdout);
    expect(failedSummary.scenarios[0]?.feature).toBe('features/old.feature');
    expect(failedSummary.scenarios[0]?.change).toBe('new-failure');
    expect(failedSummary.baseline?.counts).toEqual({
      newFailures: 1,
      fixed: 0,
      stillFailing: 0,
      other: 0,
      notInThisRun: 1,
      added: 0,
      ambiguous: 0,
    });
    expect(failedSummary.baseline?.newFailures[0]?.feature).toBe(
      'features/old.feature',
    );
    expect(failedSummary.baseline?.notInThisRun[0]?.feature).toBe('');
  });

  it('matches a new fallback baseline with --details and CLI/API parity', async () => {
    const dir = await makeTempDir('tolkira-featureless-baseline-');
    const file = await writeText(
      dir,
      'current.ndjson',
      featurelessNdjson({
        id: 'current',
        uri: 'features/old.feature',
        name: 'passes',
        status: 'PASSED',
        location: { line: 5, column: 2 },
      }),
    );
    const baseline = await writeText(
      dir,
      'new.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'features/old.feature',
            name: 'passes',
            uri: 'features/old.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );

    const result = await cli([
      file,
      '--json',
      '--details',
      '--baseline',
      baseline,
    ]);
    expect(result.code, result.stderr).toBe(0);
    const summary = parsedSummary(result.stdout);
    expect(summary.scenarios[0]).toMatchObject({
      name: 'passes',
      feature: 'features/old.feature',
      status: 'passed',
      line: 5,
      column: 2,
    });
    expect(summary.baseline?.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 1,
      notInThisRun: 0,
      added: 0,
      ambiguous: 0,
    });
    expect(summary.scenarios[0]?.change).toBeUndefined();

    const api = await summarizeReport(file, {
      details: true,
      baseline: {
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'features/old.feature',
            name: 'passes',
            uri: 'features/old.feature',
            status: 'passed',
            executed: true,
          },
        ],
      },
    });
    expect(api.baseline?.counts).toEqual(summary.baseline?.counts);
    expect(api.scenarios[0]?.feature).toBe('features/old.feature');
  });

  it('accepts BOM and CRLF NDJSON and keeps first-appearance ordering deterministic', async () => {
    const dir = await makeTempDir('tolkira-featureless-bom-');
    const specs = [
      { id: 'b1', uri: 'features/b.feature', name: 'b first' },
      { id: 'a1', uri: 'features/a.feature', name: 'a next' },
      { id: 'b2', uri: 'features/b.feature', name: 'b second' },
    ] as const;
    const clean = featurelessNdjson(...specs);
    const bom = `\uFEFF${clean.replaceAll('\n', '\r\n')}`;
    const cleanFile = await writeText(dir, 'clean.ndjson', clean);
    const bomFile = await writeText(dir, 'bom.ndjson', bom);

    const cleanSummary = await summarizeReport(cleanFile);
    const bomSummary = await summarizeReport(bomFile);
    expect(bomSummary).toEqual(cleanSummary);
    expect(cleanSummary.counts.features).toBe(2);
    expect(cleanSummary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'features/a.feature',
      'features/b.feature',
      'features/b.feature',
    ]);

    const cleanHtml = await renderReport(cleanFile, { title: 'Order' });
    const bomHtml = await renderReport(bomFile, { title: 'Order' });
    // BOM and CRLF change the on-disk input size shown in Details only.
    const withoutInputSize = (html: string) =>
      html.replace(/(<dt>Input data<\/dt><dd>[^<]*?)\d+ bytes/, '$1N bytes');
    expect(withoutInputSize(bomHtml)).toBe(withoutInputSize(cleanHtml));
    expect(featureNames(cleanHtml)).toEqual([
      'features/b.feature',
      'features/a.feature',
    ]);
  });

  it('keeps separate featureless sources from different input files distinct', async () => {
    const dir = await makeTempDir('tolkira-featureless-multi-');
    const fileA = await writeText(
      dir,
      'a.ndjson',
      featurelessNdjson({
        id: 'a',
        uri: 'features/shared-a.feature',
        name: 'a scenario',
      }),
    );
    const fileB = await writeText(
      dir,
      'b.ndjson',
      featurelessNdjson({
        id: 'b',
        uri: 'features/shared-b.feature',
        name: 'b scenario',
      }),
    );

    const summary = await summarizeReport([fileA, fileB]);
    expect(summary.counts.features).toBe(2);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'features/shared-a.feature',
      'features/shared-b.feature',
    ]);

    const html = await renderReport([fileA, fileB], { title: 'Multi' });
    expect(featureNames(html)).toEqual([
      'features/shared-a.feature',
      'features/shared-b.feature',
    ]);
    // Resolved inputs are path-sorted, so argv order does not change order.
    const reversed = await renderReport([fileB, fileA], { title: 'Multi' });
    expect(featureNames(reversed)).toEqual([
      'features/shared-a.feature',
      'features/shared-b.feature',
    ]);

    const cliResult = await cli([fileA, fileB, '--json']);
    expect(cliResult.code, cliResult.stderr).toBe(0);
    const cliSummary = parsedSummary(cliResult.stdout);
    expect(cliSummary.counts.features).toBe(2);
    expect(cliSummary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'features/shared-a.feature',
      'features/shared-b.feature',
    ]);
  });
});
