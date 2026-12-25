import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { StepDefinitionPatternType } from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { compareBaseline, readBaseline } from '../../src/baseline.js';
import { generate } from '../../src/compat/cucumber-html-reporter.js';
import { displayUri } from '../../src/display-path.js';
import { parseLegacyJson } from '../../src/input/legacy.js';
import { buildReportModel } from '../../src/report/model.js';
import { renderHtml } from '../../src/render/html.js';
import { summarizeEnvelopes } from '../../src/summary.js';
import {
  cleanupTempDirs,
  cli,
  makeTempDir,
  parsedSummary,
  writeText,
} from '../helpers/baseline-helpers.js';
import {
  defaultMeta,
  messagesEnvelopes,
  writeEnvelopes,
} from '../helpers/details-fixtures.js';
import {
  featurelessEnvelopes,
  featurelessNdjson,
} from '../helpers/featureless-messages-helpers.js';
import { messagesFixture } from '../helpers/fixtures.js';
import { fixtureEnvelopes } from '../helpers/render-incident-fixtures.js';
import { featureNames } from '../helpers/render-helpers.js';

const fixture = messagesFixture('display-uri-s9.ndjson');
const EXPECTED_FEATURES = [
  'Feature',
  'proj/login.feature',
  'proj/search.feature',
  'proj/win.feature',
  'proj/authority.feature',
  '@scope/pkg/login@x.feature',
  'proj/csi.feature',
  'proj/A.feature',
  'proj/café.feature',
].sort();

interface ManifestDocument {
  failures: Array<{
    uri: string;
    line?: number;
    column?: number;
    feature?: string;
    name?: string;
  }>;
}

afterEach(cleanupTempDirs);

describe('S9 display-URI hardening surfaces', () => {
  it('keeps the edge user name out of HTML, summary, model fallback and copy metadata while log bodies and raw model URIs stay unchanged', async () => {
    const envelopes = await fixtureEnvelopes('display-uri-s9.ndjson');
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
    expect(
      model.scenarios.find(
        (scenario) => scenario.name === 'passes split pre-at-sign fold',
      ),
    ).toMatchObject({
      uri: 'file://alice%2Fbob%40localhost/home/alice/proj/authority.feature',
      featureName: 'proj/authority.feature',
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
    expect(byName.get('passes split pre-at-sign fold')).toMatchObject({
      uri: 'proj/authority.feature',
      feature: 'proj/authority.feature',
    });
    expect(byName.get('passes ordinary path at-sign')).toMatchObject({
      uri: '@scope/pkg/login@x.feature',
      feature: '@scope/pkg/login@x.feature',
    });
    expect(byName.get('passes CSI guard with hidden control')).toMatchObject({
      uri: 'proj/csi.feature',
      feature: 'proj/csi.feature',
    });
    expect(byName.get('passes gap-transparent percent')).toMatchObject({
      uri: 'proj/A.feature',
      feature: 'proj/A.feature',
    });
    expect(byName.get('passes encoded cafe')).toMatchObject({
      uri: 'proj/café.feature',
      feature: 'proj/café.feature',
    });
    expect(summary.counts.features).toBe(EXPECTED_FEATURES.length);
    expect(JSON.stringify(summary)).not.toContain('alice');
    expect(JSON.stringify(summary)).not.toContain('bob');
    expect(JSON.stringify(summary)).not.toContain('@localhost');

    const names = featureNames(html);
    expect(names).toHaveLength(EXPECTED_FEATURES.length);
    expect([...names].sort()).toEqual(EXPECTED_FEATURES);
    expect(html).toContain('<h2>proj/login.feature</h2>');
    expect(html).toContain('<h2>proj/search.feature</h2>');
    expect(html).toContain('<h2>proj/win.feature</h2>');
    expect(html).toContain('<h2>Feature</h2>');
    expect(html).toContain('<h2>proj/authority.feature</h2>');
    expect(html).toContain('<h2>@scope/pkg/login@x.feature</h2>');
    expect(html).toContain('<h2>proj/csi.feature</h2>');
    expect(html).toContain('<h2>proj/A.feature</h2>');
    expect(html).toContain('<h2>proj/café.feature</h2>');
    expect(html).toContain('data-copy-uri="proj/login.feature"');
    expect(html).toContain('data-copy-feature="proj/login.feature"');
    expect(html).toContain('data-copy-scenario="fails with edge URI"');
    expect(html).toContain('data-uri="proj/login.feature"');
    expect(html).toContain('data-uri="proj/search.feature"');
    expect(html).toContain('data-uri="proj/win.feature"');
    expect(html).toContain('data-uri="proj/café.feature"');
    expect(html).not.toContain('alice');
    expect(html).not.toContain('bob');
    expect(html).not.toContain('@localhost');
    // Attachment and log bodies stay verbatim as producer evidence.
    expect(html).toContain('C:\\Users\\logowner\\app\\server.log');
    expect(html).toContain('/home/logowner/session.log');
    expect(html).toContain('plain log line');

    for (const scenario of summary.scenarios) {
      expect(displayUri(scenario.uri)).toBe(scenario.uri);
    }
    for (const feature of model.features) {
      expect(displayUri(feature.name)).toBe(feature.name);
    }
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

  it('emits canonical decoded visible text and the C1/undecodable edge fallback across summary, model and HTML', async () => {
    const encoded = messagesEnvelopes({
      uri: 'file:///home/alice/proj/caf%C3%A9.feature',
      featureName: '',
      scenarios: [
        {
          id: 'encoded-cafe',
          name: 'encoded cafe',
          pickleLocation: { line: 4, column: 2 },
          attempts: [{ status: 'FAILED', message: 'boom' }],
        },
      ],
    });
    const encodedSummary = summarizeEnvelopes(encoded);
    const encodedHtml = await renderHtml(encoded, { title: 'Encoded cafe' });
    expect(encodedSummary.scenarios[0]).toMatchObject({
      uri: 'proj/café.feature',
      feature: 'proj/café.feature',
    });
    expect(encodedSummary.scenarios[0]?.uri).toBe(
      displayUri('file:///home/alice/proj/caf%C3%A9.feature'),
    );
    expect(encodedHtml).toContain('data-uri="proj/café.feature"');
    expect(encodedHtml).toContain('<h2>proj/café.feature</h2>');
    expect(encodedHtml).not.toContain('alice');
    expect(displayUri(encodedSummary.scenarios[0]?.uri ?? '')).toBe(
      encodedSummary.scenarios[0]?.uri,
    );

    // The C1 OSC starts after `proj/`, so only the trailing segment is consumed
    // and `proj` survives; the design's `home/<user>%C2%9D...` example collapses
    // to `""` because there the C1 starts inside the user segment.
    const c1 = messagesEnvelopes({
      uri: 'file:///home/alice/proj/%C2%9Dfoo/login.feature',
      featureName: '',
      scenarios: [
        {
          id: 'c1-edge',
          name: 'c1 edge',
          pickleLocation: { line: 4, column: 2 },
          attempts: [{ status: 'PASSED' }],
        },
      ],
    });
    const c1Summary = summarizeEnvelopes(c1);
    const c1Model = buildReportModel(c1);
    const c1Html = await renderHtml(c1, { title: 'C1 edge' });
    expect(c1Summary.scenarios[0]).toMatchObject({
      uri: 'proj',
      feature: 'proj',
    });
    expect(c1Model.features.map((feature) => feature.name)).toEqual(['proj']);
    expect(c1Html).toContain('<h2>proj</h2>');
    expect(c1Html).not.toContain('alice');
    expect(JSON.stringify(c1Summary)).not.toContain('alice');
    expect(c1Summary.scenarios[0]?.uri).toBe(
      displayUri(c1Summary.scenarios[0]?.uri ?? ''),
    );

    const invalid = messagesEnvelopes({
      uri: 'file:///home/alice/proj/%C3%28.feature',
      featureName: '',
      scenarios: [
        {
          id: 'invalid-utf8',
          name: 'invalid utf8',
          attempts: [{ status: 'PASSED' }],
        },
      ],
    });
    expect(summarizeEnvelopes(invalid).scenarios[0]).toMatchObject({
      uri: 'proj/%C3(.feature',
      feature: 'proj/%C3(.feature',
    });
    expect(await renderHtml(invalid, { title: 'Invalid edge' })).toContain(
      'data-uri="proj/%C3(.feature"',
    );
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
    expect(jsonRun.stdout).not.toContain('bob');
    expect(jsonRun.stdout).not.toContain('@localhost');
    for (const scenario of summary.scenarios) {
      expect(displayUri(scenario.uri)).toBe(scenario.uri);
    }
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

  it('uses the canonical display URI in manifest failure rows and the --index Markdown body', async () => {
    const dir = await makeTempDir('tolkira-display-manifest-index-');
    const manifestPath = path.join(dir, 'run.json');
    const indexPath = path.join(dir, 'index.md');

    const manifestRun = await cli([
      fixture,
      '--json',
      '--details',
      '--manifest',
      manifestPath,
    ]);
    expect(manifestRun.code, manifestRun.stderr).toBe(0);
    const manifest = JSON.parse(
      await readFile(manifestPath, 'utf8'),
    ) as ManifestDocument;
    expect(manifest.failures[0]).toMatchObject({
      uri: 'proj/login.feature',
      line: 6,
      column: 2,
    });
    expect(JSON.stringify(manifest)).not.toContain('alice');
    expect(JSON.stringify(manifest)).not.toContain('bob');
    expect(JSON.stringify(manifest)).not.toContain('@localhost');

    const indexRun = await cli([fixture, '--index', indexPath]);
    expect(indexRun.code, indexRun.stderr).toBe(0);
    const body = await readFile(indexPath, 'utf8');
    expect(body).toContain('URI: `proj/login.feature`');
    expect(body).not.toContain('alice');
    expect(body).not.toContain('bob');
    expect(body).not.toContain('@localhost');
    expect(body).toContain(displayUri('proj/login.feature'));
  });

  it('de-homes --details environment metadata through the display rule', async () => {
    const dir = await makeTempDir('tolkira-display-env-');
    const input = await writeEnvelopes(
      dir,
      'environment.ndjson',
      messagesEnvelopes({
        uri: 'file:///home/alice/proj/login.feature',
        featureName: 'Environment edge',
        meta: {
          ...defaultMeta(),
          protocolVersion: 'file:///home/alice/proj/protocol',
          implementation: {
            name: 'file:///home/alice/proj/runner',
            version: 'caf%C3%A9-1',
          },
          runtime: {
            name: 'file:///home/alice/proj/runtime',
            version: 'v1',
          },
          os: { name: 'file:///home/alice/proj/os', version: '1' },
          cpu: { name: 'file:///home/alice/proj/cpu' },
          ci: {
            name: 'file:///home/alice/proj/ci',
            url: 'https://ci.example.com/runs/42',
            git: {
              revision: 'file:///home/alice/proj/rev',
              branch: 'file:///home/alice/proj/main',
              tag: 'file:///home/alice/proj/v1',
            },
          },
        },
        scenarios: [
          {
            id: 'env-edge',
            name: 'environment edge',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );

    const run = await cli([input, '--json', '--details']);
    expect(run.code, run.stderr).toBe(0);
    const summary = parsedSummary(run.stdout);
    expect(summary.environment).toEqual({
      producer: 'proj/runner café-1',
      runtime: 'proj/runtime v1',
      os: 'proj/os 1',
      cpu: 'proj/cpu',
      protocol: 'proj/protocol',
      ci: {
        name: 'proj/ci',
        url: 'https://ci.example.com/runs/42',
        revision: 'proj/rev',
        branch: 'proj/main',
        tag: 'proj/v1',
      },
    });
    expect(run.stdout).not.toContain('alice');

    const envelopes = await fixtureEnvelopes('display-uri-s9.ndjson');
    const model = buildReportModel(envelopes);
    expect(JSON.stringify(model.environment)).not.toContain('alice');
  });

  it('uses the canonical display URI in step-definition source labels for summary and report', async () => {
    const envelopes = featurelessEnvelopes({
      id: 'ambiguous-edge',
      uri: 'file:///home/alice/proj/login.feature',
      name: 'ambiguous edge',
      status: 'AMBIGUOUS',
      location: { line: 4, column: 2 },
    });
    const testCase = envelopes.find((envelope) => envelope.testCase)?.testCase;
    if (!testCase?.testSteps?.[0]) throw new Error('missing testCase step');
    testCase.testSteps[0].stepDefinitionIds = ['def-edge', 'def-encoded'];
    envelopes.push(
      {
        stepDefinition: {
          id: 'def-edge',
          pattern: {
            source: '^a step$',
            type: StepDefinitionPatternType.REGULAR_EXPRESSION,
          },
          sourceReference: {
            uri: 'file:///home/alice/proj/steps/login.steps.ts',
            location: { line: 12, column: 1 },
          },
        },
      },
      {
        stepDefinition: {
          id: 'def-encoded',
          pattern: {
            source: '^a step$',
            type: StepDefinitionPatternType.REGULAR_EXPRESSION,
          },
          sourceReference: {
            uri: 'file:///home/alice/proj/steps/caf%C3%A9.steps.ts',
            location: { line: 7, column: 1 },
          },
        },
      },
    );

    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Ambiguous edge' });
    expect(summary.scenarios[0]?.steps[0]?.definitions).toEqual([
      { pattern: '^a step$', source: 'proj/steps/login.steps.ts:12' },
      { pattern: '^a step$', source: 'proj/steps/café.steps.ts:7' },
    ]);
    expect(JSON.stringify(summary)).not.toContain('alice');
    expect(html).toContain(
      '<span class="definitionSource">proj/steps/login.steps.ts:12</span>',
    );
    expect(html).toContain(
      '<span class="definitionSource">proj/steps/café.steps.ts:7</span>',
    );
    expect(html).not.toContain('alice');
    expect(displayUri('proj/steps/login.steps.ts:12')).toBe(
      'proj/steps/login.steps.ts:12',
    );
  });

  it('treats changed fallback feature names and stale stored feature text as different identities while matching re-normalised baseline URIs', async () => {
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

    const encodedInput = await writeText(
      dir,
      'encoded-baseline.ndjson',
      featurelessNdjson({
        id: 'encoded-baseline',
        uri: 'file:///home/alice/proj/login%20x.feature',
        name: 'encoded baseline row',
        status: 'PASSED',
        location: { line: 5, column: 2 },
      }),
    );
    const encodedOld = await writeText(
      dir,
      'encoded-old.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'proj/login%20x.feature',
            name: 'encoded baseline row',
            uri: 'proj/login%20x.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );
    const encodedNew = await writeText(
      dir,
      'encoded-new.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'proj/login x.feature',
            name: 'encoded baseline row',
            uri: 'proj/login x.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );
    const misRun = await cli([
      encodedInput,
      '--json',
      '--baseline',
      encodedOld,
    ]);
    expect(misRun.code, misRun.stderr).toBe(0);
    expect(parsedSummary(misRun.stdout).baseline?.counts).toMatchObject({
      notInThisRun: 1,
      added: 1,
      other: 0,
    });
    const matchRun = await cli([
      encodedInput,
      '--json',
      '--baseline',
      encodedNew,
    ]);
    expect(matchRun.code, matchRun.stderr).toBe(0);
    expect(parsedSummary(matchRun.stdout).baseline?.counts).toMatchObject({
      other: 1,
      notInThisRun: 0,
      added: 0,
    });
  });

  it('re-normalises stored baseline URIs through displayUri when read and listed', async () => {
    const dir = await makeTempDir('tolkira-display-baseline-re-normalise-');
    const baselinePath = await writeText(
      dir,
      'encoded-read.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'proj/login x.feature',
            name: 'absolute encoded URI',
            uri: 'file:///home/alice/proj/login%20x.feature',
            status: 'passed',
            executed: true,
          },
          {
            feature: 'proj/login x.feature',
            name: 'relative encoded URI',
            uri: 'proj/login%20x.feature',
            status: 'passed',
            executed: true,
          },
        ],
      }),
    );
    expect((await readBaseline(baselinePath)).scenarios).toEqual([
      expect.objectContaining({ uri: 'proj/login x.feature' }),
      expect.objectContaining({ uri: 'proj/login x.feature' }),
    ]);

    const current = await writeText(
      dir,
      'current.ndjson',
      featurelessNdjson({
        id: 'current-row',
        uri: 'features/current.feature',
        name: 'current row',
        status: 'PASSED',
      }),
    );
    const run = await cli([current, '--json', '--baseline', baselinePath]);
    expect(run.code, run.stderr).toBe(0);
    const summary = parsedSummary(run.stdout);
    expect(summary.baseline).toBeDefined();
    if (!summary.baseline) return;
    expect(summary.baseline.counts.notInThisRun).toBe(2);
    expect(summary.baseline.notInThisRun.map((row) => row.uri)).toEqual([
      'proj/login x.feature',
      'proj/login x.feature',
    ]);

    const direct = compareBaseline(
      {
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'proj/login x.feature',
            name: 'raw stored URI',
            uri: 'proj/login%20x.feature',
            status: 'passed',
            executed: true,
          },
        ],
      },
      [],
    );
    expect(direct.block.counts.notInThisRun).toBe(1);
    expect(direct.block.notInThisRun).toEqual([
      expect.objectContaining({ uri: 'proj/login x.feature' }),
    ]);
  });

  it('pairs repeated baseline rows after re-normalising stored and current display URIs', () => {
    const comparison = compareBaseline(
      {
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'Repeated feature',
            name: 'repeated row',
            uri: 'proj/login%20x.feature',
            status: 'passed',
            executed: true,
          },
          {
            feature: 'Repeated feature',
            name: 'repeated row',
            uri: 'proj/login%20y.feature',
            status: 'passed',
            executed: true,
          },
        ],
      },
      [
        {
          id: 'current-x',
          feature: 'Repeated feature',
          name: 'repeated row',
          uri: 'file:///home/alice/proj/login%20x.feature',
          status: 'passed',
          executed: true,
        },
        {
          id: 'current-y',
          feature: 'Repeated feature',
          name: 'repeated row',
          uri: 'file:///home/alice/proj/login%20y.feature',
          status: 'passed',
          executed: true,
        },
      ],
    );
    expect(comparison.block.counts).toMatchObject({
      other: 2,
      ambiguous: 0,
      notInThisRun: 0,
      added: 0,
    });
  });

  it('normalises legacy adapter URIs through the shared canonical analysis and fallback', () => {
    const parse = (uri: string) =>
      parseLegacyJson(
        JSON.stringify([
          {
            uri,
            name: 'Feature',
            keyword: 'Feature',
            elements: [
              {
                keyword: 'Scenario',
                type: 'scenario',
                name: 's',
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
        'fixture.json',
      );
    const pickup = (uri: string): string =>
      parse(uri).find((envelope) => envelope.pickle)?.pickle?.uri ?? '';
    const featureUri = (uri: string): string =>
      parse(uri).find((envelope) => envelope.gherkinDocument)?.gherkinDocument
        ?.uri ?? '';

    for (const [uri, expected] of [
      [
        'file://localhost%5Chome%5Calice%5Cproj%5Clogin.feature',
        'login.feature',
      ],
      [
        'file://server%255Cshare%255CUsers%255Calice%255Cproj%255Clogin.feature',
        'login.feature',
      ],
      ['C%3A/Users/alice/proj/login.feature', 'login.feature'],
      [' file:///home/alice/proj/login.feature', 'login.feature'],
      ['/ho\u0007me/alice/proj/login.feature', 'login.feature'],
      [
        'file://alice%2Fbob%40localhost/home/alice/proj/login.feature',
        'login.feature',
      ],
      ['file:///home/alice/proj/%C3%28.feature', '%C3(.feature'],
      ['features\\caf%C3%A9.feature', 'features/café.feature'],
    ] as const) {
      expect(pickup(uri), uri).toBe(expected);
      expect(pickup(uri), uri).not.toContain('alice');
      expect(pickup(uri), uri).not.toContain('bob');
    }
    expect(
      featureUri('file:///home/home/alice/proj/features/caf%C3%A9.feature'),
    ).toBe('features/café.feature');
    expect(featureUri('file:///home/home/alice')).toBe(
      'features/legacy-0.feature',
    );
  });

  it('keeps the compat sidecar raw URI unchanged while hardening an encoded report display URI', async () => {
    const root = await makeTempDir('tolkira-display-compat-');
    const inputs = path.join(root, 'inputs');
    await mkdir(inputs);
    const rawUri = 'file:///home/home/alice/proj/features/caf%C3%A9.feature';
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
    expect(result.summary.scenarios[0]?.uri).toBe('features/café.feature');
    expect(JSON.stringify(result.summary)).not.toContain('alice');
    expect(html).toContain('data-uri="features/café.feature"');
    expect(html).not.toContain('alice');
    expect(displayUri(result.summary.scenarios[0]?.uri ?? '')).toBe(
      'features/café.feature',
    );
  });
});
