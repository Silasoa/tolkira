import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { generate as compatGenerate } from '../../src/compat/cucumber-html-reporter.js';
import {
  CucumberHtmlStream,
  generateReport,
  renderReport,
  summarizeReport,
  type RenderReportOptions,
  type ReportSummary,
  type SummaryScenario,
} from '../../src/index.js';
import { loadEnvelopes } from '../../src/input/load.js';
import {
  parsePlaywrightJson,
  type PlaywrightJsonOptions,
} from '../../src/input/playwright.js';
import { buildReportModel } from '../../src/report/model.js';
import {
  junitFixture,
  legacyFixture,
  messagesFixture,
  playwrightFixture,
} from '../helpers/fixtures.js';
import { featureNames } from '../helpers/render-helpers.js';

const fixture = playwrightFixture('file-grouping.json');
const inheritedFixture = playwrightFixture('inherited-file.json');
const nestedFixture = playwrightFixture('nested-describes.json');
const retryFixture = playwrightFixture('retry-evidence.json');
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-s13-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function grouped<T extends object>(options: T, playwrightGrouping: unknown): T {
  return { ...options, playwrightGrouping };
}

async function parseGrouped(
  value: unknown,
  sourceName: string,
  playwrightGrouping: unknown,
  extra: Partial<PlaywrightJsonOptions> = {},
) {
  return parsePlaywrightJson(value, sourceName, {
    ...extra,
    playwrightGrouping,
  } as unknown as PlaywrightJsonOptions);
}

async function failed(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error;
  }
  throw new Error('expected the promise to reject');
}

function sourceText(relativePath: string): string {
  return readFileSync(
    new URL(`../../${relativePath}`, import.meta.url),
    'utf8',
  );
}

function scenario(
  summary: ReportSummary,
  name: string,
  feature?: string,
): SummaryScenario {
  const found = summary.scenarios.find(
    (entry) =>
      entry.name === name &&
      (feature === undefined || entry.feature === feature),
  );
  if (!found) {
    throw new Error(
      `missing scenario ${JSON.stringify(name)}${
        feature ? ` in feature ${JSON.stringify(feature)}` : ''
      }`,
    );
  }
  return found;
}

function withoutFeature(
  summary: ReportSummary,
): Array<Omit<SummaryScenario, 'feature'>> {
  return summary.scenarios.map(({ feature: _feature, ...rest }) => rest);
}

function minimalReport(suites: unknown[], errors: unknown[] = []): unknown {
  return {
    config: {
      version: '1.65.0',
      configFile: 'playwright.config.ts',
      rootDir: 'tests',
      projects: [],
    },
    suites,
    errors,
    stats: {
      startTime: '2026-12-22T09:00:00.000Z',
      duration: 1,
      expected: 1,
      unexpected: 0,
      flaky: 0,
      skipped: 0,
    },
  };
}

function minimalSpec(
  title: string,
  file: string | undefined,
  project: string | undefined,
  id: string,
  line = 1,
): unknown {
  return {
    title,
    ok: true,
    tags: [],
    id,
    ...(file === undefined ? {} : { file }),
    line,
    column: 1,
    tests: [
      {
        timeout: 30000,
        annotations: [],
        expectedStatus: 'passed',
        ...(project === undefined
          ? {}
          : { projectId: project, projectName: project }),
        status: 'expected',
        results: [
          {
            status: 'passed',
            duration: 1,
            retry: 0,
            startTime: '2026-12-22T09:00:00.000Z',
            stdout: [],
            stderr: [],
            annotations: [],
            attachments: [],
          },
        ],
      },
    ],
  };
}

function minimalSuite(
  file: string,
  specs: unknown[],
  title = file,
  suites: unknown[] = [],
): unknown {
  return { title, file, line: 0, column: 0, specs, suites };
}

async function fixtureValue(): Promise<unknown> {
  return JSON.parse(await readFile(fixture, 'utf8')) as unknown;
}

function featureMap(model: ReturnType<typeof buildReportModel>) {
  return new Map(model.features.map((feature) => [feature.name, feature.uri]));
}

describe('S13 Playwright file-level grouping adapter and API', () => {
  it('keeps project mode bytes unchanged for absent, undefined and explicit project options', async () => {
    const generatedAbsent = await generateReport(fixture, {
      title: 'Grouping',
    });
    const generatedUndefined = await generateReport(
      fixture,
      grouped({ title: 'Grouping' }, undefined),
    );
    const generatedProject = await generateReport(
      fixture,
      grouped({ title: 'Grouping' }, 'project'),
    );

    expect(generatedUndefined.html).toBe(generatedAbsent.html);
    expect(generatedProject.html).toBe(generatedAbsent.html);
    expect(JSON.stringify(generatedUndefined.summary)).toBe(
      JSON.stringify(generatedAbsent.summary),
    );
    expect(JSON.stringify(generatedProject.summary)).toBe(
      JSON.stringify(generatedAbsent.summary),
    );
    expect(generatedProject.skippedAttachments).toBe(
      generatedAbsent.skippedAttachments,
    );
    expect(generatedProject.inputFiles).toBe(generatedAbsent.inputFiles);
    expect(generatedProject.inputBytes).toBe(generatedAbsent.inputBytes);

    const renderAbsent = await renderReport(fixture, { title: 'Grouping' });
    const renderUndefined = await renderReport(
      fixture,
      grouped({ title: 'Grouping' }, undefined),
    );
    const renderProject = await renderReport(
      fixture,
      grouped({ title: 'Grouping' }, 'project'),
    );
    expect(renderUndefined).toBe(renderAbsent);
    expect(renderProject).toBe(renderAbsent);

    const summaryAbsent = await summarizeReport(fixture);
    const summaryUndefined = await summarizeReport(
      fixture,
      grouped({}, undefined),
    );
    const summaryProject = await summarizeReport(
      fixture,
      grouped({}, 'project'),
    );
    expect(JSON.stringify(summaryUndefined)).toBe(
      JSON.stringify(summaryAbsent),
    );
    expect(JSON.stringify(summaryProject)).toBe(JSON.stringify(summaryAbsent));

    expect(summaryAbsent.counts.features).toBe(4);
    expect(
      [
        ...new Set(summaryAbsent.scenarios.map((entry) => entry.feature)),
      ].sort(),
    ).toEqual(['Playwright', 'chromium', 'firefox', 'noproject.spec.ts']);
    const detailed = await summarizeReport(fixture, { details: true });
    expect(scenario(detailed, 'pays in a').rule).toBe('sample-a.spec.ts');
    expect(scenario(detailed, 'pays in b').rule).toBe(
      'sample-b.spec.ts › cart › payment',
    );
    expect(scenario(detailed, 'inherits nested file').rule).toBe(
      'inherited.spec.ts › nested describe',
    );
  });

  it('splits a multi-file project into project › file features in file mode', async () => {
    const projectSummary = await summarizeReport(fixture);
    const fileSummary = await summarizeReport(fixture, grouped({}, 'file'));

    expect(fileSummary.counts.features).toBe(6);
    expect(fileSummary.scenarios.map(({ uri, name }) => [uri, name])).toEqual(
      projectSummary.scenarios.map(({ uri, name }) => [uri, name]),
    );
    expect(withoutFeature(fileSummary)).toEqual(withoutFeature(projectSummary));

    expect(scenario(fileSummary, 'fails in a').feature).toBe(
      'chromium › sample-a.spec.ts',
    );
    expect(scenario(fileSummary, 'fails in a').status).toBe('failed');
    expect(scenario(fileSummary, 'pays in b').feature).toBe(
      'chromium › sample-b.spec.ts',
    );
    expect(scenario(fileSummary, 'pays in b').uri).toBe('sample-b.spec.ts');
    expect(scenario(fileSummary, 'inherits suite file').feature).toBe(
      'chromium › inherited.spec.ts',
    );
    expect(scenario(fileSummary, 'inherits nested file').feature).toBe(
      'chromium › inherited.spec.ts',
    );
    expect(scenario(fileSummary, 'runs without project').feature).toBe(
      'noproject.spec.ts',
    );
    expect(scenario(fileSummary, 'Run error 1').feature).toBe('Playwright');
    expect(
      fileSummary.scenarios
        .filter((entry) => entry.name === 'pays in a')
        .map((entry) => entry.feature)
        .sort(),
    ).toEqual(['chromium › sample-a.spec.ts', 'firefox › sample-a.spec.ts']);

    const html = await renderReport(
      fixture,
      grouped({ title: 'Grouped' }, 'file'),
    );
    expect(featureNames(html).sort()).toEqual(
      [
        'chromium › inherited.spec.ts',
        'chromium › sample-a.spec.ts',
        'chromium › sample-b.spec.ts',
        'firefox › sample-a.spec.ts',
        'noproject.spec.ts',
        'Playwright',
      ].sort(),
    );
    expect(html).toContain('Rule:</span> cart › payment');
    expect(html).toContain('Rule:</span> inherited.spec.ts');
    expect(html).toContain('Rule:</span> nested describe');
    expect(html).not.toContain(
      'Rule:</span> sample-b.spec.ts › cart › payment',
    );

    const generated = await generateReport(
      fixture,
      grouped({ title: 'Grouped' }, 'file'),
    );
    expect(generated.summary).toEqual(fileSummary);
    expect(generated.html).toBe(html);
  });

  it('keeps one feature per project and file for the same file in two projects', async () => {
    const report = minimalReport([
      minimalSuite('shared.spec.ts', [
        {
          title: 'shared spec',
          ok: true,
          tags: [],
          id: 'shared-spec',
          file: 'shared.spec.ts',
          line: 3,
          column: 1,
          tests: [
            {
              timeout: 30000,
              annotations: [],
              expectedStatus: 'passed',
              projectId: 'chromium',
              projectName: 'chromium',
              status: 'expected',
              results: [
                {
                  status: 'passed',
                  duration: 1,
                  retry: 0,
                  startTime: '2026-12-22T09:00:00.000Z',
                  stdout: [],
                  stderr: [],
                  annotations: [],
                  attachments: [],
                },
              ],
            },
            {
              timeout: 30000,
              annotations: [],
              expectedStatus: 'passed',
              projectId: 'firefox',
              projectName: 'firefox',
              status: 'expected',
              results: [
                {
                  status: 'passed',
                  duration: 1,
                  retry: 0,
                  startTime: '2026-12-22T09:00:01.000Z',
                  stdout: [],
                  stderr: [],
                  annotations: [],
                  attachments: [],
                },
              ],
            },
          ],
        },
      ]),
    ]);
    const dir = await tempDir();
    const file = path.join(dir, 'shared.json');
    await writeFile(file, JSON.stringify(report), 'utf8');

    const projectModel = buildReportModel(
      (
        await parseGrouped(report, file, 'project', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    const fileModel = buildReportModel(
      (await parseGrouped(report, file, 'file', { idPrefix: 'test' }))
        .envelopes,
    );
    expect(projectModel.features.map((feature) => feature.name)).toEqual([
      'chromium',
      'firefox',
    ]);
    expect(fileModel.features.map((feature) => feature.name).sort()).toEqual([
      'chromium › shared.spec.ts',
      'firefox › shared.spec.ts',
    ]);
    expect(fileModel.scenarios.map((entry) => entry.uri)).toEqual([
      'shared.spec.ts',
      'shared.spec.ts',
    ]);
    expect(fileModel.scenarios.map((entry) => entry.featureName)).toEqual([
      'chromium › shared.spec.ts',
      'firefox › shared.spec.ts',
    ]);
    expect(new Set(fileModel.features.map((feature) => feature.uri)).size).toBe(
      2,
    );

    const summary = await summarizeReport(file, grouped({}, 'file'));
    expect(summary.scenarios).toHaveLength(2);
    expect(
      summary.scenarios.map((entry) => [entry.uri, entry.name, entry.feature]),
    ).toEqual([
      ['shared.spec.ts', 'shared spec', 'chromium › shared.spec.ts'],
      ['shared.spec.ts', 'shared spec', 'firefox › shared.spec.ts'],
    ]);
  });

  it('inherits suite files and keeps explicit spec files in file mode', async () => {
    const summary = await summarizeReport(
      inheritedFixture,
      grouped({ details: true }, 'file'),
    );
    expect(scenario(summary, 'inherits the suite file')).toMatchObject({
      feature: 'a.spec.ts',
      uri: 'a.spec.ts',
      rule: 'a.spec.ts',
    });
    expect(scenario(summary, 'nested inherits the root file')).toMatchObject({
      feature: 'a.spec.ts',
      uri: 'a.spec.ts',
      rule: 'nested describe',
    });
    expect(scenario(summary, 'keeps the project feature')).toMatchObject({
      feature: 'chromium › b.spec.ts',
      uri: 'b.spec.ts',
      rule: 'b.spec.ts',
    });
    expect(scenario(summary, 'explicit spec file wins')).toMatchObject({
      feature: 'explicit.spec.ts',
      uri: 'explicit.spec.ts',
      rule: 'explicit.spec.ts',
    });
    expect(JSON.stringify(summary)).not.toContain('playwright.spec.ts');

    const model = buildReportModel(
      (await parseGrouped(await fixtureValue(), fixture, 'file')).envelopes,
    );
    expect(
      model.scenarios.find((entry) => entry.name === 'inherits suite file')
        ?.featureName,
    ).toBe('chromium › inherited.spec.ts');
    expect(
      model.scenarios.find((entry) => entry.name === 'inherits nested file')
        ?.ruleName,
    ).toBe('nested describe');
  });

  it('uses the file feature without a project and describe paths as rules', async () => {
    const nestedSummary = await summarizeReport(
      nestedFixture,
      grouped({ details: true }, 'file'),
    );
    expect(scenario(nestedSummary, 'pays')).toMatchObject({
      feature: 'chromium › checkout.spec.ts',
      uri: 'checkout.spec.ts',
      rule: 'cart › payment',
      line: 10,
      column: 3,
    });
    expect(scenario(nestedSummary, 'pays').tags).toEqual(
      expect.arrayContaining(['@payments', '@cart', '@slow', '@smoke']),
    );
    expect(scenario(nestedSummary, 'profile loads')).toMatchObject({
      feature: 'chromium › profile.spec.ts',
      uri: 'profile.spec.ts',
      rule: 'profile.spec.ts',
    });
    const html = await renderReport(
      nestedFixture,
      grouped({ title: 'Nested grouped' }, 'file'),
    );
    expect(html).toContain('Rule:</span> cart › payment');
    expect(html).toContain('Rule:</span> profile.spec.ts');
    expect(html).not.toContain('checkout.spec.ts › cart › payment');

    const inheritedModel = buildReportModel(
      (await parseGrouped(await fixtureValue(), fixture, 'file')).envelopes,
    );
    const noProject = inheritedModel.scenarios.find(
      (entry) => entry.name === 'runs without project',
    );
    expect(noProject?.featureName).toBe('noproject.spec.ts');
    expect(noProject?.ruleName).toBe('noproject.spec.ts');
    expect(noProject?.uri).toBe('noproject.spec.ts');

    const defaultModel = buildReportModel(
      (
        await parsePlaywrightJson(await fixtureValue(), fixture, {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    const fileModel = buildReportModel(
      (
        await parseGrouped(await fixtureValue(), fixture, 'file', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    expect(featureMap(defaultModel).get('noproject.spec.ts')).toBe(
      'playwright://test/file/noproject.spec.ts',
    );
    expect(featureMap(fileModel).get('noproject.spec.ts')).toBe(
      'playwright://test/file/noproject.spec.ts',
    );
  });

  it('keeps run-level errors as the Playwright errors feature in both modes', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'grouping.json');
    const value = await fixtureValue();
    await writeFile(file, JSON.stringify(value), 'utf8');

    const projectModel = buildReportModel(
      (
        await parseGrouped(value, file, 'project', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    const fileModel = buildReportModel(
      (await parseGrouped(value, file, 'file', { idPrefix: 'test' })).envelopes,
    );
    expect(featureMap(projectModel).get('Playwright')).toBe(
      'playwright://test/errors',
    );
    expect(featureMap(fileModel).get('Playwright')).toBe(
      'playwright://test/errors',
    );
    expect(
      fileModel.scenarios.find((entry) => entry.name === 'Run error 1'),
    ).toMatchObject({
      featureName: 'Playwright',
      uri: 'playwright://test/errors',
    });
    expect(featureMap(fileModel).has('chromium › sample-a.spec.ts')).toBe(true);

    const summary = await summarizeReport(file, grouped({}, 'file'));
    expect(scenario(summary, 'Run error 1')).toMatchObject({
      feature: 'Playwright',
      uri: 'playwright://playwright-0/errors',
      status: 'failed',
    });
  });

  it('keeps retry attempts, tags, lines and details unchanged in file mode', async () => {
    const projectRetry = await summarizeReport(retryFixture, {
      details: true,
    });
    const fileRetry = await summarizeReport(
      retryFixture,
      grouped({ details: true }, 'file'),
    );
    expect(
      scenario(fileRetry, 'pays an invoice after a gateway timeout'),
    ).toMatchObject({
      feature: 'chromium › retry-evidence.spec.ts',
      uri: 'retry-evidence.spec.ts',
      status: 'passed',
      attempt: 1,
      line: 5,
      column: 1,
      tags: expect.arrayContaining(['@flaky']),
    });
    expect(withoutFeature(fileRetry)).toEqual(withoutFeature(projectRetry));

    const retryHtml = await renderReport(
      retryFixture,
      grouped({ title: 'Retry grouped' }, 'file'),
    );
    expect(retryHtml).toContain('chromium › retry-evidence.spec.ts');
    expect(retryHtml).toContain('Earlier attempts (1)');
    expect(retryHtml).toContain('payment gateway timed out');

    const projectDetailed = await summarizeReport(fixture, { details: true });
    const fileDetailed = await summarizeReport(
      fixture,
      grouped({ details: true }, 'file'),
    );
    const strip = (summary: ReportSummary) =>
      summary.scenarios.map(
        ({ feature: _feature, rule: _rule, ...rest }) => rest,
      );
    expect(strip(fileDetailed)).toEqual(strip(projectDetailed));
    expect(scenario(fileDetailed, 'pays in b')).toMatchObject({
      line: 6,
      column: 5,
      rule: 'cart › payment',
    });
    expect(scenario(fileDetailed, 'pays in b').tags).toEqual(
      expect.arrayContaining(['@cart', '@slow', '@smoke']),
    );
  });

  it('applies file grouping only to Playwright inputs', async () => {
    for (const input of [
      legacyFixture('happy.json'),
      messagesFixture('screenshot.ndjson'),
      messagesFixture('examples-tables.ndjson'),
      junitFixture('basic.xml'),
    ]) {
      const plain = await generateReport(input, { title: 'Unchanged' });
      const groupedReport = await generateReport(
        input,
        grouped({ title: 'Unchanged' }, 'file'),
      );
      expect(groupedReport.html, input).toBe(plain.html);
      expect(JSON.stringify(groupedReport.summary), input).toBe(
        JSON.stringify(plain.summary),
      );
      expect(await renderReport(input, { title: 'Unchanged' }), input).toBe(
        await renderReport(input, grouped({ title: 'Unchanged' }, 'file')),
      );
      expect(JSON.stringify(await summarizeReport(input)), input).toBe(
        JSON.stringify(await summarizeReport(input, grouped({}, 'file'))),
      );
    }
  });

  it('keys feature URIs deterministically by project and file', async () => {
    const value = await fixtureValue();
    const dir = await tempDir();
    const file = path.join(dir, 'grouping.json');
    await writeFile(file, JSON.stringify(value), 'utf8');

    const projectModel = buildReportModel(
      (
        await parseGrouped(value, file, 'project', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    const fileModel = buildReportModel(
      (await parseGrouped(value, file, 'file', { idPrefix: 'test' })).envelopes,
    );
    const projectUris = featureMap(projectModel);
    const fileUris = featureMap(fileModel);
    expect(projectUris.get('chromium')).toBe('playwright://test/chromium');
    expect(projectUris.get('firefox')).toBe('playwright://test/firefox');
    expect(fileUris.get('noproject.spec.ts')).toBe(
      'playwright://test/file/noproject.spec.ts',
    );
    expect(fileUris.get('Playwright')).toBe('playwright://test/errors');
    const projectFileUris = [...fileUris.entries()]
      .filter(([name]) => name.includes(' › '))
      .map(([, uri]) => uri);
    expect(projectFileUris).toHaveLength(4);
    expect(new Set(projectFileUris).size).toBe(4);
    for (const uri of projectFileUris) {
      expect(uri).toMatch(/^playwright:\/\/test\//);
      expect(uri).not.toBe('playwright://test/chromium');
      expect(uri).not.toBe('playwright://test/firefox');
      expect(uri).not.toBe('playwright://test/file/sample-a.spec.ts');
    }

    const again = buildReportModel(
      (await parseGrouped(value, file, 'file', { idPrefix: 'test' })).envelopes,
    );
    expect([...featureMap(again).entries()]).toEqual([...fileUris.entries()]);

    const first = minimalSuite('a.spec.ts', [
      minimalSpec('a', 'a.spec.ts', 'chromium', 'a-spec'),
    ]);
    const second = minimalSuite('b.spec.ts', [
      minimalSpec('b', 'b.spec.ts', 'chromium', 'b-spec'),
    ]);
    const forward = buildReportModel(
      (
        await parseGrouped(
          minimalReport([first, second]),
          'order.json',
          'file',
          { idPrefix: 'test' },
        )
      ).envelopes,
    );
    const reversed = buildReportModel(
      (
        await parseGrouped(
          minimalReport([second, first]),
          'order.json',
          'file',
          { idPrefix: 'test' },
        )
      ).envelopes,
    );
    expect(featureMap(reversed).get('chromium › a.spec.ts')).toBe(
      featureMap(forward).get('chromium › a.spec.ts'),
    );
    expect(featureMap(reversed).get('chromium › b.spec.ts')).toBe(
      featureMap(forward).get('chromium › b.spec.ts'),
    );

    const split = minimalReport([
      minimalSuite('same.spec.ts', [
        minimalSpec('one', 'same.spec.ts', 'chromium', 'same-one'),
      ]),
      minimalSuite('same.spec.ts', [
        minimalSpec('two', 'same.spec.ts', 'chromium', 'same-two'),
      ]),
    ]);
    const splitModel = buildReportModel(
      (
        await parseGrouped(split, 'split.json', 'file', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    expect(splitModel.features).toHaveLength(1);
    expect(splitModel.features[0]?.name).toBe('chromium › same.spec.ts');
    expect(splitModel.scenarios).toHaveLength(2);

    const collision = minimalReport([
      minimalSuite('b/c.spec.ts', [
        minimalSpec('first', 'b/c.spec.ts', 'a', 'collision-one'),
      ]),
      minimalSuite('c.spec.ts', [
        minimalSpec('second', 'c.spec.ts', 'a/b', 'collision-two'),
      ]),
    ]);
    const collisionModel = buildReportModel(
      (
        await parseGrouped(collision, 'collision.json', 'file', {
          idPrefix: 'test',
        })
      ).envelopes,
    );
    expect(collisionModel.features.map((entry) => entry.name).sort()).toEqual([
      'a › b/c.spec.ts',
      'a/b › c.spec.ts',
    ]);
    expect(
      new Set(collisionModel.features.map((entry) => entry.uri)).size,
    ).toBe(2);
  });

  it('uses projectId as the project part when projectName is absent', async () => {
    const report = minimalReport([
      minimalSuite('id.spec.ts', [
        {
          title: 'uses project id',
          ok: true,
          tags: [],
          id: 'project-id-spec',
          file: 'id.spec.ts',
          line: 2,
          column: 1,
          tests: [
            {
              timeout: 30000,
              annotations: [],
              expectedStatus: 'passed',
              projectId: 'only-id',
              status: 'expected',
              results: [
                {
                  status: 'passed',
                  duration: 1,
                  retry: 0,
                  startTime: '2026-12-22T09:00:00.000Z',
                  stdout: [],
                  stderr: [],
                  annotations: [],
                  attachments: [],
                },
              ],
            },
          ],
        },
      ]),
    ]);
    const dir = await tempDir();
    const file = path.join(dir, 'id.json');
    await writeFile(file, JSON.stringify(report), 'utf8');

    const project = buildReportModel(
      (await parseGrouped(report, file, 'project')).envelopes,
    );
    const groupedModel = buildReportModel(
      (await parseGrouped(report, file, 'file')).envelopes,
    );
    expect(project.features.map((entry) => entry.name)).toEqual(['only-id']);
    expect(groupedModel.features.map((entry) => entry.name)).toEqual([
      'only-id › id.spec.ts',
    ]);
  });

  it('normalizes absolute spec files in file-mode feature names and URIs', async () => {
    const dir = await tempDir();
    const realDir = await realpath(dir);
    const absolute = path.join(realDir, 'nested', 'abs.spec.ts');
    const input = path.join(dir, 'abs.json');
    await writeFile(
      input,
      JSON.stringify(
        minimalReport([
          minimalSuite('abs.spec.ts', [
            minimalSpec('absolute file', absolute, 'chromium', 'abs-spec'),
          ]),
        ]),
      ),
      'utf8',
    );

    const model = buildReportModel(
      (
        await parseGrouped(
          JSON.parse(await readFile(input, 'utf8')),
          input,
          'file',
        )
      ).envelopes,
    );
    expect(model.features.map((entry) => entry.name)).toEqual([
      'chromium › nested/abs.spec.ts',
    ]);
    expect(model.scenarios[0]?.uri).toBe('nested/abs.spec.ts');
    expect(JSON.stringify(model)).not.toContain(realDir);

    const summary = await summarizeReport(input, grouped({}, 'file'));
    expect(summary.scenarios[0]).toMatchObject({
      feature: 'chromium › nested/abs.spec.ts',
      uri: 'nested/abs.spec.ts',
    });
    const html = await renderReport(
      input,
      grouped({ title: 'Absolute grouped' }, 'file'),
    );
    expect(html).toContain('chromium › nested/abs.spec.ts');
    expect(html).not.toContain(realDir);
  });

  it('validates playwrightGrouping on file APIs before reading inputs', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const invalidValues: unknown[] = [
      '',
      'File',
      'PROJECT',
      'projects',
      'file ',
      ' project',
      'project,file',
      42,
      null,
      true,
      ['file'],
      { mode: 'file' },
    ];
    const calls = [
      [
        'generateReport',
        (value: unknown) => generateReport(broken, grouped({}, value)),
      ],
      [
        'renderReport',
        (value: unknown) => renderReport(broken, grouped({}, value)),
      ],
      [
        'summarizeReport',
        (value: unknown) => summarizeReport(broken, grouped({}, value)),
      ],
    ] as const;

    for (const [name, call] of calls) {
      for (const value of invalidValues) {
        const error = await failed(call(value));
        expect(error.message, `${name} ${JSON.stringify(value)}`).toMatch(
          /playwrightGrouping/,
        );
        expect(error.message, `${name} ${JSON.stringify(value)}`).not.toContain(
          'Invalid JSON',
        );
      }
    }

    const legacy = legacyFixture('minimal.json');
    for (const [name, call] of [
      [
        'generateReport',
        (value: unknown) => generateReport(legacy, grouped({}, value)),
      ],
      [
        'renderReport',
        (value: unknown) => renderReport(legacy, grouped({}, value)),
      ],
      [
        'summarizeReport',
        (value: unknown) => summarizeReport(legacy, grouped({}, value)),
      ],
    ] as const) {
      const error = await failed(call('File'));
      expect(error.message, name).toMatch(/playwrightGrouping/);
    }
  });

  it('declares playwrightGrouping on file options only and ignores it on stream and compat', async () => {
    const optionsSource = sourceText('src/options.ts');
    const renderBlock =
      /export interface RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const baselineBlock =
      /export interface BaselineRenderOptions extends RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    expect(renderBlock).not.toMatch(/playwrightGrouping/);
    expect(baselineBlock).toMatch(
      /playwrightGrouping\?:\s*'project'\s*\|\s*'file'/,
    );

    const typeOnly = (): void => {
      // @ts-expect-error playwrightGrouping is not a RenderReportOptions field.
      const stream = new CucumberHtmlStream({ playwrightGrouping: 'file' });
      // @ts-expect-error playwrightGrouping is not part of RenderReportOptions.
      const options: RenderReportOptions = { playwrightGrouping: 'file' };
      expect(stream).toBeInstanceOf(CucumberHtmlStream);
      expect(options).toBeTypeOf('object');
    };
    expect(typeOnly).toBeTypeOf('function');

    const envelopes = await loadEnvelopes(fixture);
    const streamHtml = async (
      options: RenderReportOptions,
    ): Promise<string> => {
      let html = '';
      const stream = Readable.from(envelopes).pipe(
        new CucumberHtmlStream(options),
      );
      for await (const chunk of stream) html += chunk as string;
      return html;
    };
    const options: RenderReportOptions = { title: 'Stream grouping' };
    const typedVariable = { ...options, playwrightGrouping: 'file' };
    expect(await streamHtml(typedVariable)).toBe(await streamHtml(options));

    const compatDir = await tempDir('tolkira-s13-compat-');
    const plainOutput = path.join(compatDir, 'plain.html');
    const flaggedOutput = path.join(compatDir, 'flagged.html');
    const legacy = legacyFixture('minimal.json');
    const plain = await compatGenerate({
      jsonFile: legacy,
      output: plainOutput,
    });
    const flagged = await compatGenerate({
      jsonFile: legacy,
      output: flaggedOutput,
      playwrightGrouping: 'file',
    });
    expect(
      flagged.warnings.some((entry) => entry.includes('playwrightGrouping')),
    ).toBe(true);
    expect(flagged.warnings.join('\n')).toMatch(/ignored/i);
    expect(await readFile(flaggedOutput, 'utf8')).toBe(
      await readFile(plainOutput, 'utf8'),
    );
    expect(flagged.summary).toEqual(plain.summary);
  });

  it('reflects the grouping mode in baseline identity and requires the same mode', async () => {
    const projectBaseline = await summarizeReport(fixture);
    const fileBaseline = await summarizeReport(fixture, grouped({}, 'file'));
    expect(scenario(projectBaseline, 'pays in b').feature).toBe('chromium');
    expect(scenario(fileBaseline, 'pays in b').feature).toBe(
      'chromium › sample-b.spec.ts',
    );

    const sameProject = await summarizeReport(
      fixture,
      grouped({ baseline: projectBaseline }, 'project'),
    );
    const sameFile = await summarizeReport(
      fixture,
      grouped({ baseline: fileBaseline }, 'file'),
    );
    for (const summary of [sameProject, sameFile]) {
      expect(summary.baseline?.counts).toMatchObject({
        newFailures: 0,
        fixed: 0,
        stillFailing: 2,
        notInThisRun: 0,
        added: 0,
        ambiguous: 0,
        other: 6,
      });
      expect(
        summary.scenarios.every((entry) => entry.change !== 'new-failure'),
      ).toBe(true);
    }

    const fileWithProjectBaseline = await summarizeReport(
      fixture,
      grouped({ baseline: projectBaseline }, 'file'),
    );
    const projectWithFileBaseline = await summarizeReport(
      fixture,
      grouped({ baseline: fileBaseline }, 'project'),
    );
    for (const summary of [fileWithProjectBaseline, projectWithFileBaseline]) {
      expect(summary.baseline?.counts).toMatchObject({
        newFailures: 1,
        fixed: 0,
        stillFailing: 1,
        notInThisRun: 6,
        added: 5,
        ambiguous: 0,
        other: 1,
      });
      expect(scenario(summary, 'Run error 1').change).toBe('still-failing');
      expect(scenario(summary, 'runs without project').change).toBeUndefined();
      expect(scenario(summary, 'fails in a').change).toBe('new-failure');
      for (const name of [
        'inherits nested file',
        'inherits suite file',
        'pays in b',
      ]) {
        expect(scenario(summary, name).change, name).toBe('added');
      }
      expect(
        summary.scenarios
          .filter((entry) => entry.name === 'pays in a')
          .every((entry) => entry.change === 'added'),
      ).toBe(true);
    }
    expect(
      fileWithProjectBaseline.baseline?.notInThisRun.every(
        (row) => row.feature === 'chromium' || row.feature === 'firefox',
      ),
    ).toBe(true);
    expect(
      projectWithFileBaseline.baseline?.notInThisRun.some((row) =>
        row.feature.includes(' › '),
      ),
    ).toBe(true);
  });
});
