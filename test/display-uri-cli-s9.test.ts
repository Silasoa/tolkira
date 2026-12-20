import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { generate } from '../src/compat/cucumber-html-reporter.js';
import type { ReportSummary } from '../src/index.js';
import { parseMessages } from '../src/input/messages.js';
import { buildReportModel } from '../src/report/model.js';
import { renderHtml } from '../src/render/html.js';
import { summarizeEnvelopes } from '../src/summary.js';
import { cleanupTempDirs, makeTempDir, writeText } from './baseline-helpers.js';
import { messagesEnvelopes } from './details-fixtures.js';
import { featurelessNdjson } from './featureless-messages-helpers.js';
import { messagesFixture } from './fixtures.js';
import { featureNames } from './render-helpers.js';

const fixture = messagesFixture('display-uri-s9.ndjson');
const EXPECTED_FEATURES = [
  'Feature',
  'proj/login.feature',
  'proj/search.feature',
  'proj/win.feature',
].sort();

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

async function fixtureEnvelopes() {
  return parseMessages(
    await readFile(fixture, 'utf8'),
    'display-uri-s9.ndjson',
  );
}

describe('S9 display-URI hardening surfaces', () => {
  it('keeps the edge user name out of HTML, summary, model fallback and copy metadata while log bodies and raw model URIs stay unchanged', async () => {
    const envelopes = await fixtureEnvelopes();
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Display URI edge' });
    const byName = new Map(
      summary.scenarios.map((scenario) => [scenario.name, scenario]),
    );

    expect(model.features.map((feature) => feature.name).sort()).toEqual(
      EXPECTED_FEATURES,
    );
    expect(
      model.scenarios.find(
        (scenario) => scenario.name === 'fails with edge URI',
      ),
    ).toMatchObject({
      // The model keeps the raw URI for provenance; display surfaces de-home it.
      uri: 'file:///%2568ome/alice/proj/login.feature',
      featureName: 'proj/login.feature',
    });

    expect(byName.get('fails with edge URI')).toMatchObject({
      uri: 'proj/login.feature',
      feature: 'proj/login.feature',
    });
    expect(byName.get('passes with adjacent home')).toMatchObject({
      uri: 'proj/search.feature',
      feature: 'proj/search.feature',
    });
    expect(byName.get('passes with trailing dot')).toMatchObject({
      uri: 'proj/win.feature',
      feature: 'proj/win.feature',
    });
    expect(byName.get('passes home only')).toMatchObject({
      uri: '',
      feature: 'Feature',
    });
    expect(summary.counts.features).toBe(4);
    expect(JSON.stringify(summary)).not.toContain('alice');

    const names = featureNames(html);
    expect(names).toHaveLength(4);
    expect([...names].sort()).toEqual(EXPECTED_FEATURES);
    expect(html).toContain('<h2>proj/login.feature</h2>');
    expect(html).toContain('<h2>proj/search.feature</h2>');
    expect(html).toContain('<h2>proj/win.feature</h2>');
    expect(html).toContain('<h2>Feature</h2>');
    expect(html).toContain('data-copy-uri="proj/login.feature"');
    expect(html).toContain('data-copy-feature="proj/login.feature"');
    expect(html).toContain('data-copy-scenario="fails with edge URI"');
    expect(html).toContain('data-uri="proj/login.feature"');
    expect(html).toContain('data-uri="proj/search.feature"');
    expect(html).toContain('data-uri="proj/win.feature"');
    expect(html).not.toContain('alice');
    // Attachment and log bodies stay verbatim as producer evidence.
    expect(html).toContain('C:\\Users\\logowner\\app\\server.log');
    expect(html).toContain('/home/logowner/session.log');
    expect(html).toContain('plain log line');
  });

  it('keeps a named real feature name while hardening its edge source URI', async () => {
    const envelopes = messagesEnvelopes({
      uri: 'file:///%2568ome/alice/proj/login.feature',
      featureName: 'Named edge feature',
      scenarios: [
        {
          id: 'named-edge',
          name: 'named edge scenario',
          pickleLocation: { line: 4, column: 2 },
          attempts: [{ status: 'FAILED', message: 'boom' }],
        },
      ],
    });
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Named edge' });

    expect(summary.scenarios[0]).toMatchObject({
      uri: 'proj/login.feature',
      feature: 'Named edge feature',
    });
    expect(JSON.stringify(summary)).not.toContain('alice');
    expect(featureNames(html)).toEqual(['Named edge feature']);
    expect(html).toContain('data-uri="proj/login.feature"');
    expect(html).not.toContain('alice');
  });

  it('keeps CLI JSON, report, Markdown, GitHub, Azure and generic CI surfaces free of the edge user name', async () => {
    const dir = await makeTempDir('tolkira-display-cli-');
    const report = path.join(dir, 'report.html');

    const jsonRun = await cli([
      fixture,
      '--out',
      report,
      '--json',
      '--details',
    ]);
    expect(jsonRun.code, jsonRun.stderr).toBe(0);
    const summary = parsedSummary(jsonRun.stdout);
    expect(
      summary.scenarios.find(
        (scenario) => scenario.name === 'fails with edge URI',
      ),
    ).toMatchObject({
      uri: 'proj/login.feature',
      feature: 'proj/login.feature',
      status: 'failed',
      line: 6,
      column: 2,
    });
    expect(jsonRun.stdout).not.toContain('alice');
    const html = await readFile(report, 'utf8');
    expect(html).not.toContain('alice');
    expect(html).toContain('C:\\Users\\logowner\\app\\server.log');

    const markdownRun = await cli([fixture, '--ci', 'markdown']);
    expect(markdownRun.code, markdownRun.stderr).toBe(0);
    expect(markdownRun.stdout).not.toContain('alice');
    expect(markdownRun.stdout).toContain('URI: `proj/login.feature`');

    const githubRun = await cli([fixture, '--ci', 'github', '--details']);
    expect(githubRun.code, githubRun.stderr).toBe(0);
    expect(githubRun.stdout).not.toContain('alice');
    expect(githubRun.stdout).toContain('file=proj/login.feature,line=6,col=2');
    expect(githubRun.stdout).toContain(
      'title=proj/login.feature%3A fails with edge URI',
    );

    const genericRun = await cli([fixture, '--ci', 'generic', '--details']);
    expect(genericRun.code, genericRun.stderr).toBe(0);
    expect(genericRun.stdout).not.toContain('alice');
    expect(genericRun.stdout).toContain(
      'tolkira: error: proj/login.feature:6:2: proj/login.feature: fails with edge URI: edge failure',
    );

    const azureRun = await cli([fixture, '--ci', 'azure']);
    expect(azureRun.code, azureRun.stderr).toBe(0);
    expect(azureRun.stdout).not.toContain('alice');
    expect(azureRun.stdout).toContain(
      'proj/login.feature: fails with edge URI',
    );
  });

  it('treats pre-hardening edge display baselines as a different identity and matches hardened baselines', async () => {
    const dir = await makeTempDir('tolkira-display-baseline-');
    const input = await writeText(
      dir,
      'edge.ndjson',
      featurelessNdjson({
        id: 'edge-baseline',
        uri: 'file:///%2568ome/alice/proj/login.feature',
        name: 'edge baseline row',
        status: 'PASSED',
        location: { line: 5, column: 2 },
      }),
    );
    const oldBaseline = await writeText(
      dir,
      'old.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'alice/proj/login.feature',
            name: 'edge baseline row',
            uri: 'alice/proj/login.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );
    const newBaseline = await writeText(
      dir,
      'new.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'proj/login.feature',
            name: 'edge baseline row',
            uri: 'proj/login.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );

    const oldRun = await cli([input, '--json', '--baseline', oldBaseline]);
    expect(oldRun.code, oldRun.stderr).toBe(0);
    const oldSummary = parsedSummary(oldRun.stdout);
    expect(oldSummary.scenarios[0]).toMatchObject({
      feature: 'proj/login.feature',
      uri: 'proj/login.feature',
    });
    expect(oldSummary.baseline?.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 0,
      notInThisRun: 1,
      added: 1,
      ambiguous: 0,
    });

    const newRun = await cli([input, '--json', '--baseline', newBaseline]);
    expect(newRun.code, newRun.stderr).toBe(0);
    const newSummary = parsedSummary(newRun.stdout);
    expect(newSummary.baseline?.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 1,
      notInThisRun: 0,
      added: 0,
      ambiguous: 0,
    });
  });

  it('keeps the compat sidecar raw URI unchanged while hardening the report display URI', async () => {
    const root = await makeTempDir('tolkira-display-compat-');
    const inputs = path.join(root, 'inputs');
    await mkdir(inputs);
    const rawUri = 'file:///home/home/alice';
    await writeText(
      inputs,
      'edge.json',
      JSON.stringify([
        {
          uri: rawUri,
          name: 'Compat edge feature',
          keyword: 'Feature',
          elements: [
            {
              keyword: 'Scenario',
              type: 'scenario',
              name: 'edge scenario',
              line: 3,
              steps: [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: 'passed', duration: 1 },
                },
              ],
            },
          ],
        },
      ]),
    );
    const output = path.join(root, 'report.html');

    const result = await generate({ jsonDir: inputs, output });
    const html = await readFile(output, 'utf8');
    const sidecar = JSON.parse(
      await readFile(`${output}.json`, 'utf8'),
    ) as Array<{ uri?: string }>;

    expect(sidecar.map((feature) => feature.uri)).toEqual([rawUri]);
    expect(result.summary.scenarios[0]?.uri).toBe('features/legacy-0.feature');
    expect(JSON.stringify(result.summary)).not.toContain('alice');
    expect(html).toContain('data-uri="features/legacy-0.feature"');
    expect(html).not.toContain('alice');
  });
});
