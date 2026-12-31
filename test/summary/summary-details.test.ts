import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Envelope } from '@cucumber/messages';
import { buildReportModel } from '../../src/report/model.js';
import { renderHtml } from '../../src/render/html.js';
import type {
  GenerateReportOptions,
  RenderReportOptions,
  ReportSummary,
  SummaryCi,
  SummaryEnvironment,
  SummaryOptions,
} from '../../src/index.js';
import {
  CucumberHtmlStream,
  buildHistoryRun,
  generateReport,
  renderEmail,
  renderReport,
  summarizeReport,
} from '../../src/index.js';
import { readBaseline } from '../../src/baseline.js';
import { loadEnvelopes } from '../../src/input/load.js';
import {
  defaultMeta,
  messagesEnvelopes,
  withDetails,
  withDetailsFlag,
  writeEnvelopes,
  writeJsonFile,
  type RunSpec,
} from '../helpers/details-fixtures.js';
import { writeAttachmentReport } from '../helpers/attachments.js';
import { fixturePath } from '../helpers/fixtures.js';

const tempDirs: string[] = [];

const HOSTILE_CONTROLS = /[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u;

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-details-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function summarizeDetails(
  input: string | string[],
  options: Omit<SummaryOptions, 'details'> = {},
): Promise<ReportSummary> {
  return summarizeReport(input, withDetails(options));
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const DEFAULT_SUMMARY_PINS: ReadonlyArray<[string, string]> = [
  [
    'messages/rules-backgrounds.ndjson',
    'b9b107cf3b2bcd4d1caf8b0809784b05f60aa8a0674bfb37977b5ed949a8580e',
  ],
  [
    'messages/retry-evidence.ndjson',
    '9aa0316b1afca8fb75a2f768a0921bd5dd1aad45553ff40ef2d5cbaa81bb31dd',
  ],
  [
    'messages/ci-full.ndjson',
    'ca886bdd2a5e75d4e77b20af26f2ddffecfb2793053f237e8d6d59d0d7196940',
  ],
  [
    'playwright/retry-evidence.json',
    '7cde83d1b4fdc08a7970844217324c29e04eb61d95eea2ceb746ed8df311f3c8',
  ],
  [
    'playwright/skipped-no-steps.json',
    '6116a9b9636471ba1eaa9e25b2fdc17e17ba9421d27360cb8b4229ced60600bb',
  ],
  [
    'legacy/screenshot.json',
    'd745695771655deeb37f5cce1a0f812d630c1dbc0b64ab816b957c7a0ef59afc',
  ],
  [
    'junit/basic.xml',
    'af5437db6fc1652affdc07526cfe58e4d8f2073384d7f09b1646c4ced2e4f269',
  ],
];

const DEFAULT_TOP_KEYS = [
  'schemaVersion',
  'status',
  'durationMs',
  'counts',
  'attachments',
  'scenarios',
];

const DEFAULT_SCENARIO_KEYS = [
  'name',
  'uri',
  'feature',
  'status',
  'executed',
  'durationMs',
  'attempt',
  'tags',
  'attachments',
  'steps',
];

const FULL_URI = 'file:///home/alice/proj/features/checkout.feature';

const FULL_META: Record<string, unknown> = {
  protocolVersion: '27.0.2',
  implementation: { name: 'cucumber-js', version: '11.2.0' },
  runtime: { name: 'node.js', version: '22.0.0' },
  os: { name: 'linux', version: '6.8' },
  cpu: { name: 'x64' },
  ci: {
    name: 'GitHub Actions',
    url: 'https://github.com/acme/tolkira/actions/runs/42',
    buildNumber: '42',
    git: {
      remote: 'https://github.com/acme/tolkira.git',
      revision: 'abcdef1234567890abcdef1234567890abcdef12',
      branch: 'main',
      tag: 'v1.2.3',
    },
  },
};

const FULL_RUN: RunSpec = {
  uri: FULL_URI,
  featureName: 'Checkout',
  featureBackgrounds: ['Orders ready'],
  rules: [
    {
      name: 'Card rules',
      backgrounds: ['Card network up'],
      scenarioIds: ['fails'],
    },
  ],
  scenarios: [
    {
      id: 'pays',
      name: 'pays by card',
      pickleLocation: { line: 8, column: 3 },
      attempts: [{ status: 'PASSED' }],
    },
    {
      id: 'fails',
      name: 'fails luhn',
      pickleLocation: { line: 15, column: 4 },
      tags: ['@flaky'],
      attempts: [
        {
          attempt: 0,
          status: 'FAILED',
          message: 'Error: earlier secret',
        },
        {
          attempt: 1,
          status: 'FAILED',
          message: 'Error: final failure',
        },
      ],
    },
  ],
  meta: FULL_META,
  startedAt: { seconds: 1_800_000_000, nanos: 0 },
  finishedAt: { seconds: 1_800_000_012, nanos: 400_000_000 },
};

async function fullRunFile(): Promise<string> {
  const dir = await tempDir();
  return writeEnvelopes(
    dir,
    'full-details.ndjson',
    messagesEnvelopes(FULL_RUN),
  );
}

function messageRunWithCi(ci: Record<string, unknown>): RunSpec {
  return {
    uri: 'features/ci.feature',
    featureName: 'CI',
    meta: { ...defaultMeta(), ci },
    scenarios: [
      {
        id: 'ci-scenario',
        name: 'CI scenario',
        pickleLocation: { line: 3, column: 3 },
        attempts: [{ status: 'PASSED' }],
      },
    ],
  };
}

describe('default summary bytes stay pinned', () => {
  it.each(DEFAULT_SUMMARY_PINS)(
    'keeps the default summary bytes for %s',
    async (relative, expectedHash) => {
      const summary = await summarizeReport(fixturePath(relative));
      const serialized = `${JSON.stringify(summary, null, 2)}\n`;

      expect(summary.schemaVersion).toBe(2);
      expect(sha256(serialized)).toBe(expectedHash);
      expect(Object.keys(summary)).toEqual(DEFAULT_TOP_KEYS);
      expect(Object.keys(summary.scenarios[0] ?? {})).not.toContain('line');
    },
  );

  it.each(DEFAULT_SUMMARY_PINS)(
    'keeps %s byte-identical with details: false',
    async (relative) => {
      const defaultBytes = `${JSON.stringify(
        await summarizeReport(fixturePath(relative)),
        null,
        2,
      )}\n`;
      const falseBytes = `${JSON.stringify(
        await summarizeReport(fixturePath(relative), withDetailsFlag(false)),
        null,
        2,
      )}\n`;

      expect(Object.keys(JSON.parse(falseBytes))).toEqual(DEFAULT_TOP_KEYS);
      expect(falseBytes).toBe(defaultBytes);
    },
  );

  it('keeps the default scenario key order for rules fixtures', async () => {
    const summary = await summarizeReport(
      fixturePath('messages/rules-backgrounds.ndjson'),
    );

    expect(Object.keys(summary)).toEqual(DEFAULT_TOP_KEYS);
    for (const scenario of summary.scenarios) {
      expect(Object.keys(scenario)).toEqual(DEFAULT_SCENARIO_KEYS);
    }
  });
});

describe('API options and declarations', () => {
  it('accepts typed details options and exports summary environment types', async () => {
    const typeOnly = async (): Promise<{
      summary: ReportSummary;
      generated: GenerateReportOptions;
      options: SummaryOptions;
      empty: SummaryOptions;
      fromGenerate: ReportSummary;
      environment: SummaryEnvironment | undefined;
      ci: SummaryCi | undefined;
      scenarioLine: number | undefined;
    }> => {
      const options: SummaryOptions = { details: true };
      const empty: SummaryOptions = {};
      const generated: GenerateReportOptions = { details: true };
      const summary: ReportSummary = await summarizeReport('unused', {
        details: true,
      });
      const fromGenerate: ReportSummary = (
        await generateReport('unused', { details: true })
      ).summary;
      const environment: SummaryEnvironment | undefined = summary.environment;
      const ci: SummaryCi | undefined = environment?.ci;
      const scenarioLine: number | undefined = summary.scenarios[0]?.line;
      return {
        summary,
        generated,
        options,
        empty,
        fromGenerate,
        environment,
        ci,
        scenarioLine,
      };
    };
    expect(typeOnly).toBeTypeOf('function');
  });

  it('keeps details off renderReport and CucumberHtmlStream types', () => {
    const typeOnly = (): void => {
      // @ts-expect-error details is not a renderReport option.
      const invalidRender = () => renderReport('unused', { details: true });
      // @ts-expect-error details is not a CucumberHtmlStream option.
      const invalidStream = () => new CucumberHtmlStream({ details: true });
      // @ts-expect-error details is not part of RenderReportOptions.
      const invalidOptions: RenderReportOptions = { details: true };
      expect(invalidOptions).toBeTypeOf('object');
      expect(invalidRender).toBeTypeOf('function');
      expect(invalidStream).toBeTypeOf('function');
    };
    expect(typeOnly).toBeTypeOf('function');
  });

  it('accepts details in summarizeReport and generateReport without changing HTML', async () => {
    const file = fixturePath('playwright/retry-evidence.json');
    const plain = await generateReport(file, { title: 'Details parity' });
    const withOptions = await generateReport(
      file,
      withDetails({ title: 'Details parity' }),
    );
    const expectedSummary = await summarizeDetails(file);

    expect(expectedSummary.warnings).toEqual({ skippedAttachments: 0 });
    expect(expectedSummary.scenarios[0]?.line).toBe(5);
    expect(expectedSummary.scenarios[0]?.column).toBe(1);
    expect(withOptions.summary).toEqual(expectedSummary);
    expect(JSON.stringify(withOptions.summary)).toBe(
      JSON.stringify(expectedSummary),
    );
    expect(withOptions.summary.schemaVersion).toBe(2);
    expect(withOptions.html).toBe(plain.html);
    expect(withOptions.html).toBe(
      await renderReport(file, { title: 'Details parity' }),
    );

    const ignored = {
      title: 'Details parity',
      details: true,
    };
    expect(await renderReport(file, ignored)).toBe(plain.html);

    const envelopes = await loadEnvelopes(file);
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
    expect(await streamHtml(ignored)).toBe(
      await streamHtml({ title: 'Details parity' }),
    );
  });
});

describe('extended summary model', () => {
  it('projects the full extended run model in fixed key order', async () => {
    const file = await fullRunFile();
    const summary = await summarizeDetails(file);

    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'warnings',
      'environment',
      'startedAt',
      'finishedAt',
      'flaky',
      'scenarios',
    ]);
    expect(summary.schemaVersion).toBe(2);
    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    expect(Object.keys(summary.environment ?? {})).toEqual([
      'producer',
      'runtime',
      'os',
      'cpu',
      'protocol',
      'ci',
    ]);
    expect(summary.environment).toEqual({
      producer: 'cucumber-js 11.2.0',
      runtime: 'node.js 22.0.0',
      os: 'linux 6.8',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHub Actions',
        url: 'https://github.com/acme/tolkira/actions/runs/42',
        revision: 'abcdef1234567890abcdef1234567890abcdef12',
        branch: 'main',
        tag: 'v1.2.3',
      },
    });
    expect(Object.keys(summary.environment?.ci ?? {})).toEqual([
      'name',
      'url',
      'revision',
      'branch',
      'tag',
    ]);
    expect(summary.startedAt).toBe('2027-01-15T08:00:00.000Z');
    expect(summary.finishedAt).toBe('2027-01-15T08:00:12.400Z');
    expect(summary.flaky).toBe(1);

    const failed = summary.scenarios.find(
      (scenario) => scenario.name === 'fails luhn',
    );
    if (!failed) throw new Error('missing failed scenario');
    expect(Object.keys(failed)).toEqual([
      'name',
      'uri',
      'feature',
      'status',
      'executed',
      'durationMs',
      'attempt',
      'line',
      'column',
      'rule',
      'backgrounds',
      'retries',
      'flaky',
      'tags',
      'attachments',
      'steps',
    ]);
    expect(failed).toMatchObject({
      uri: 'features/checkout.feature',
      feature: 'Checkout',
      status: 'failed',
      executed: true,
      attempt: 1,
      line: 15,
      column: 4,
      rule: 'Card rules',
      backgrounds: ['Orders ready', 'Card network up'],
      retries: 1,
      flaky: true,
      tags: ['@flaky'],
    });

    const passed = summary.scenarios.find(
      (scenario) => scenario.name === 'pays by card',
    );
    if (!passed) throw new Error('missing passed scenario');
    expect(Object.keys(passed)).toEqual([
      'name',
      'uri',
      'feature',
      'status',
      'executed',
      'durationMs',
      'attempt',
      'line',
      'column',
      'backgrounds',
      'tags',
      'attachments',
      'steps',
    ]);
    expect(passed).toMatchObject({
      uri: 'features/checkout.feature',
      status: 'passed',
      line: 8,
      column: 3,
      backgrounds: ['Orders ready'],
    });
    expect(passed).not.toHaveProperty('rule');
    expect(passed).not.toHaveProperty('retries');
    expect(passed).not.toHaveProperty('flaky');

    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('alice');
    expect(serialized).not.toContain('/home/');
    expect(serialized).not.toContain('buildNumber');
    expect(serialized).not.toContain('"remote"');
    expect(serialized).not.toContain('earlier secret');

    expect(await summarizeDetails(file)).toEqual(summary);
    expect(JSON.stringify(await summarizeDetails(file))).toBe(serialized);
  });

  it('places baseline after flaky and keeps change before durationMs', async () => {
    const file = await fullRunFile();
    const dir = await tempDir();
    const baselineSummary = await summarizeReport(file);
    const baselineFile = await writeJsonFile(
      dir,
      'baseline.json',
      baselineSummary,
    );
    const baseline = await readBaseline(baselineFile);
    const summary = await summarizeDetails(file, { baseline });

    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'warnings',
      'environment',
      'startedAt',
      'finishedAt',
      'flaky',
      'baseline',
      'scenarios',
    ]);
    const failed = summary.scenarios.find(
      (scenario) => scenario.name === 'fails luhn',
    );
    if (!failed) throw new Error('missing failed scenario');
    expect(Object.keys(failed)).toEqual([
      'name',
      'uri',
      'feature',
      'status',
      'executed',
      'change',
      'durationMs',
      'attempt',
      'line',
      'column',
      'rule',
      'backgrounds',
      'retries',
      'flaky',
      'tags',
      'attachments',
      'steps',
    ]);
    expect(failed.change).toBe('still-failing');
  });

  it('keeps example before detail location fields', async () => {
    const summary = await summarizeDetails(
      fixturePath('messages/examples-tables.ndjson'),
    );
    const withExample = summary.scenarios.find(
      (scenario) => scenario.example !== undefined,
    );
    if (!withExample) throw new Error('missing example row');

    expect(Object.keys(withExample)).toEqual([
      'name',
      'uri',
      'feature',
      'status',
      'executed',
      'durationMs',
      'attempt',
      'example',
      'line',
      'column',
      'tags',
      'attachments',
      'steps',
    ]);
    expect(withExample.line).toBeGreaterThan(0);
    expect(withExample.column).toBeGreaterThan(0);
    expect(JSON.stringify(summary)).not.toContain('"line": null');
  });

  it('projects rule names and pickle locations for Messages fixtures', async () => {
    const rules = await summarizeDetails(fixturePath('messages/rules.ndjson'));
    const rows = Object.fromEntries(
      rules.scenarios.map((scenario) => [scenario.name, scenario]),
    );

    expect(rows['Not enough money']).toMatchObject({
      uri: 'samples/rules/rules.feature',
      line: 9,
      column: 5,
      rule: 'A sale cannot happen if the customer does not have enough money',
    });
    expect(rows['Enough money']).toMatchObject({
      line: 16,
      column: 5,
      rule: 'A sale cannot happen if the customer does not have enough money',
    });
    expect(rows['No chocolates left']).toMatchObject({
      line: 25,
      column: 5,
      rule: 'a sale cannot happen if there is no stock',
    });
    expect(rows['Not enough money']).not.toHaveProperty('backgrounds');
    expect(rows['Not enough money']).not.toHaveProperty('retries');
    expect(rows['Not enough money']).not.toHaveProperty('flaky');

    const backgrounds = await summarizeDetails(
      fixturePath('messages/rules-backgrounds.ndjson'),
    );
    const nested = Object.fromEntries(
      backgrounds.scenarios.map((scenario) => [scenario.name, scenario]),
    );
    expect(nested['one scenario']).toMatchObject({ line: 17, column: 5 });
    expect(nested['another scenario']).toMatchObject({
      line: 21,
      column: 5,
    });
    for (const scenario of backgrounds.scenarios) {
      expect(scenario).not.toHaveProperty('rule');
      expect(scenario).not.toHaveProperty('backgrounds');
      expect(scenario).not.toHaveProperty('retries');
      expect(scenario).not.toHaveProperty('flaky');
    }

    for (const relative of [
      'messages/rules-backgrounds.ndjson',
      'messages/backgrounds.ndjson',
    ]) {
      const empty = await summarizeDetails(fixturePath(relative));
      for (const scenario of empty.scenarios) {
        expect(scenario, relative).not.toHaveProperty('backgrounds');
      }
      expect(JSON.stringify(empty), relative).not.toContain('"backgrounds"');
    }
  });

  it('omits missing, zero, fractional and conflicting source locations', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'locations.ndjson',
      messagesEnvelopes({
        uri: 'features/locations.feature',
        scenarios: [
          {
            id: 'valid-line-only',
            name: 'valid line fractional column',
            pickleLocation: { line: 7, column: 1.5 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'zero-line',
            name: 'zero line with column',
            pickleLocation: { line: 0, column: 3 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'fractional-line',
            name: 'fractional line',
            pickleLocation: { line: 1.5, column: 2 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'missing-location',
            name: 'missing location',
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'zero-column',
            name: 'zero column',
            pickleLocation: { line: 7, column: 0 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'negative-column',
            name: 'negative column',
            pickleLocation: { line: 7, column: -2 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'conflicting-ast',
            name: 'conflicting ast location',
            pickleLocation: { line: 8, column: 4 },
            astLocation: { line: 99, column: 9 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'nonnumeric-line',
            name: 'nonnumeric line and column',
            pickleLocation: { line: '7', column: '3' },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'nonnumeric-column',
            name: 'nonnumeric column',
            pickleLocation: { line: 7, column: '3' },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'unsafe-line',
            name: 'unsafe integer line and column',
            pickleLocation: { line: 1e300, column: 1e300 },
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);
    const rows = Object.fromEntries(
      summary.scenarios.map((scenario) => [scenario.name, scenario]),
    );

    expect(rows['valid line fractional column']).toMatchObject({ line: 7 });
    expect(rows['valid line fractional column']).not.toHaveProperty('column');
    for (const name of [
      'zero line with column',
      'fractional line',
      'missing location',
    ]) {
      expect(rows[name]).not.toHaveProperty('line');
      expect(rows[name]).not.toHaveProperty('column');
    }
    for (const name of ['zero column', 'negative column']) {
      expect(rows[name]).toMatchObject({ line: 7 });
      expect(rows[name]).not.toHaveProperty('column');
    }
    for (const name of [
      'nonnumeric line and column',
      'unsafe integer line and column',
    ]) {
      expect(rows[name]).not.toHaveProperty('line');
      expect(rows[name]).not.toHaveProperty('column');
    }
    expect(rows['nonnumeric column']).toMatchObject({ line: 7 });
    expect(rows['nonnumeric column']).not.toHaveProperty('column');
    expect(rows['conflicting ast location']).toMatchObject({
      line: 8,
      column: 4,
    });
    expect(rows['missing location']).toMatchObject({
      uri: 'features/locations.feature',
      status: 'passed',
    });
    expect(rows['missing location']).not.toHaveProperty('rule');
    expect(rows['missing location']).not.toHaveProperty('backgrounds');
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('"line": 0');
    expect(serialized).not.toContain('"line": 1');
    expect(serialized).not.toContain('"line": 1.5');
    expect(serialized).not.toContain('"line": 99');
    expect(serialized).not.toContain('"line": "7"');
    expect(serialized).not.toContain('"column": "3"');
    expect(serialized).not.toContain('"line": null');
    expect(serialized).not.toContain('"column": null');
  });

  it('sanitizes rule and background labels and omits blank rules', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'labels.ndjson',
      messagesEnvelopes({
        uri: 'features/labels.feature',
        featureBackgrounds: [
          '\u001b[31mSetup\u001b[0m\u202e\t\r\n\u0000',
          '   ',
          {
            name: '',
            description: ' \u001b[32mDescribed background\u001b[0m\u202e ',
          },
        ],
        rules: [
          {
            name: '\u001b[31mRule\u001b[0m\u202e\t\r\n\u0000X',
            backgrounds: ['Rule bg'],
            scenarioIds: ['hostile-rule'],
          },
          { name: '   ', scenarioIds: ['blank-rule'] },
          {
            name: '\u001b[31m\u001b[0m\u202e\u0000',
            scenarioIds: ['control-rule'],
          },
        ],
        scenarios: [
          {
            id: 'hostile-rule',
            name: 'hostile rule scenario',
            pickleLocation: { line: 5, column: 2 },
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'blank-rule',
            name: 'blank rule scenario',
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'control-rule',
            name: 'control rule scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);
    const rows = Object.fromEntries(
      summary.scenarios.map((scenario) => [scenario.name, scenario]),
    );
    const hostileRule = rows['hostile rule scenario'];
    if (!hostileRule) throw new Error('missing hostile rule scenario');
    expect(hostileRule.rule).toBe('Rule X');
    expect(hostileRule.backgrounds).toEqual([
      'Setup',
      'Described background',
      'Rule bg',
    ]);
    expect(rows['blank rule scenario']).not.toHaveProperty('rule');
    expect(rows['control rule scenario']).not.toHaveProperty('rule');
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toMatch(HOSTILE_CONTROLS);
  });

  it('drops C0/C1 controls including CR without space and collapses tab, LF and line separators', async () => {
    const dir = await tempDir();
    const cases = [
      ['Rule\u0007X', 'RuleX'],
      ['Rule\u0000X', 'RuleX'],
      ['Rule\u0085X', 'RuleX'],
      ['Rule\tX', 'Rule X'],
      ['Rule\nX', 'Rule X'],
      ['Rule\rX', 'RuleX'],
      ['Rule\u2028X', 'Rule X'],
      ['Rule\u2029X', 'Rule X'],
    ] as const;
    const file = await writeEnvelopes(
      dir,
      'label-controls.ndjson',
      messagesEnvelopes({
        uri: 'features/label-controls.feature',
        featureBackgrounds: cases.map(([raw]) => raw),
        rules: cases.map(([raw], index) => ({
          name: raw,
          scenarioIds: [`control-${index}`],
        })),
        scenarios: cases.map(([, expected], index) => ({
          id: `control-${index}`,
          name: `scenario ${index} ${expected}`,
          attempts: [{ status: 'PASSED' }],
        })),
      }),
    );
    const summary = await summarizeDetails(file);
    for (const [index, [raw, expected]] of cases.entries()) {
      const row = summary.scenarios.find((scenario) =>
        scenario.name.startsWith(`scenario ${index} `),
      );
      expect(row?.rule, raw).toBe(expected);
      expect(row?.backgrounds, raw).toContain(expected);
    }
  });

  it('caps rule labels, background labels and backgrounds per scenario', async () => {
    const dir = await tempDir();
    const longRule = `${'r'.repeat(199)}😀tail`;
    const longBackground = `${'b'.repeat(199)}😀tail`;
    const file = await writeEnvelopes(
      dir,
      'label-caps.ndjson',
      messagesEnvelopes({
        uri: 'features/caps.feature',
        featureBackgrounds: [
          longBackground,
          ...Array.from(
            { length: 20 },
            (_, index) => `Feature bg ${index + 1}`,
          ),
        ],
        rules: [
          {
            name: longRule,
            backgrounds: ['Rule bg'],
            scenarioIds: ['caps'],
          },
        ],
        scenarios: [
          {
            id: 'caps',
            name: 'cap scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);
    const row = summary.scenarios[0];
    if (!row) throw new Error('missing cap scenario');
    expect(Array.from(row.rule ?? '')).toHaveLength(200);
    expect(row.rule?.endsWith('😀')).toBe(true);
    expect(row.rule).not.toContain('tail');
    expect(row.backgrounds).toHaveLength(20);
    expect(row.backgrounds?.[0]).toBe(`${'b'.repeat(199)}😀`);
    expect(Array.from(row.backgrounds?.[0] ?? '')).toHaveLength(200);
    expect(row.backgrounds?.[19]).toBe('Feature bg 19');
    expect(row.backgrounds).not.toContain('Rule bg');
  });

  it('escapes hostile detail source URIs without raw controls', async () => {
    const dir = await tempDir();
    const uri =
      '/home/alice/proj/features/<img src=x onerror=1>\u202e\u0000"q".feature';
    const file = await writeEnvelopes(
      dir,
      'hostile-uri.ndjson',
      messagesEnvelopes({
        uri,
        scenarios: [
          {
            id: 'hostile-uri',
            name: 'hostile uri scenario',
            pickleLocation: { line: 2, column: 2 },
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);
    const scenario = summary.scenarios[0];
    if (!scenario) throw new Error('missing hostile URI scenario');
    expect(scenario.uri).toBe('features/<img src=x onerror=1>"q".feature');
    const serialized = JSON.stringify(summary);
    expect(serialized).toContain('\\"q\\"');
    expect(serialized).not.toContain('alice');
    expect(serialized).not.toContain('/home/');
    expect(serialized).not.toMatch(HOSTILE_CONTROLS);
    const parsed = JSON.parse(serialized) as ReportSummary;
    expect(parsed.scenarios[0]?.uri).toBe(
      'features/<img src=x onerror=1>"q".feature',
    );
  });

  it('projects Playwright source lines, columns and retry aggregates', async () => {
    const retried = await summarizeDetails(
      fixturePath('playwright/retry-evidence.json'),
    );
    const scenario = retried.scenarios[0];
    if (!scenario) throw new Error('missing Playwright scenario');

    expect(scenario).toMatchObject({
      name: 'pays an invoice after a gateway timeout',
      line: 5,
      column: 1,
      rule: 'retry-evidence.spec.ts',
      retries: 1,
      flaky: true,
      attempt: 1,
      status: 'passed',
    });
    expect(retried.flaky).toBe(1);
    const retriedText = JSON.stringify(retried);
    expect(retriedText).not.toContain('payment gateway timed out');
    expect(retriedText).not.toContain('failure.png');
    expect(retriedText).not.toContain('"FAILED"');

    const skipped = await summarizeDetails(
      fixturePath('playwright/skipped-no-steps.json'),
    );
    const rows = Object.fromEntries(
      skipped.scenarios.map((row) => [row.name, row]),
    );
    expect(rows['passes']).toMatchObject({
      line: 3,
      column: 3,
      rule: 'skip.spec.ts',
    });
    expect(rows['fails']).toMatchObject({
      line: 7,
      column: 3,
      rule: 'skip.spec.ts',
    });
    expect(rows['skips without results']).toMatchObject({
      line: 12,
      column: 3,
      status: 'skipped',
    });
    for (const row of skipped.scenarios) {
      expect(row).not.toHaveProperty('retries');
      expect(row).not.toHaveProperty('flaky');
    }

    const runError = await summarizeDetails(
      fixturePath('playwright/errors.json'),
    );
    const errorRow = runError.scenarios[0];
    if (!errorRow) throw new Error('missing Playwright run-error scenario');
    expect(errorRow.name).toBe('Run error 1');
    expect(errorRow).not.toHaveProperty('line');
    expect(errorRow).not.toHaveProperty('column');
  });

  it('projects legacy lines only and invents no JUnit locations', async () => {
    const legacy = await summarizeDetails(fixturePath('legacy/happy.json'));
    const lineRow = legacy.scenarios.find(
      (scenario) =>
        scenario.name ===
        'Fred wants to see passing scenarios in the HTML report',
    );
    if (!lineRow) throw new Error('missing legacy scenario');
    expect(lineRow.line).toBe(11);
    expect(lineRow).not.toHaveProperty('column');
    expect(lineRow).not.toHaveProperty('rule');
    expect(lineRow).not.toHaveProperty('backgrounds');

    const dir = await tempDir();
    const invalidLegacy = await writeJsonFile(dir, 'legacy-lines.json', [
      {
        uri: 'features/edge.feature',
        name: 'Edge',
        elements: [
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'line 7',
            line: 7,
            steps: [
              {
                keyword: 'Given ',
                name: 'a step',
                result: { status: 'passed', duration: 1 },
              },
            ],
          },
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'line 0',
            line: 0,
            steps: [
              {
                keyword: 'Given ',
                name: 'a step',
                result: { status: 'passed', duration: 1 },
              },
            ],
          },
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'line 1.5',
            line: 1.5,
            steps: [
              {
                keyword: 'Given ',
                name: 'a step',
                result: { status: 'passed', duration: 1 },
              },
            ],
          },
          {
            keyword: 'Scenario',
            type: 'scenario',
            name: 'no line',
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
    ]);
    const edge = await summarizeDetails(invalidLegacy);
    const edgeRows = Object.fromEntries(
      edge.scenarios.map((scenario) => [scenario.name, scenario]),
    );
    expect(edgeRows['line 7']).toMatchObject({ line: 7 });
    for (const name of ['line 0', 'line 1.5', 'no line']) {
      expect(edgeRows[name]).not.toHaveProperty('line');
      expect(edgeRows[name]).not.toHaveProperty('column');
    }
    for (const scenario of edge.scenarios) {
      expect(scenario).not.toHaveProperty('column');
    }

    const junit = await summarizeDetails(fixturePath('junit/basic.xml'));
    for (const scenario of junit.scenarios) {
      expect(scenario).not.toHaveProperty('line');
      expect(scenario).not.toHaveProperty('column');
      expect(scenario).not.toHaveProperty('rule');
      expect(scenario).not.toHaveProperty('backgrounds');
      expect(scenario).not.toHaveProperty('retries');
      expect(scenario).not.toHaveProperty('flaky');
    }
    expect(JSON.stringify(junit)).not.toContain('1970');
  });

  it('skips legacy synthetic backgrounds and keeps attachments unchanged', async () => {
    const file = fixturePath('legacy/cucumber-jvm-hook-output.json');
    const base = await summarizeReport(file);
    const summary = await summarizeDetails(file);

    expect(base.attachments.total).toBeGreaterThan(0);
    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    expect(
      summary.scenarios.some((scenario) => scenario.line !== undefined),
    ).toBe(true);
    expect(summary.attachments).toEqual(base.attachments);
    expect(summary.scenarios.map((scenario) => scenario.attachments)).toEqual(
      base.scenarios.map((scenario) => scenario.attachments),
    );
    for (const scenario of summary.scenarios) {
      expect(scenario).not.toHaveProperty('backgrounds');
      expect(scenario).not.toHaveProperty('rule');
    }
  });

  it('keeps legacy screenshot and hook attachments unchanged with details', async () => {
    const file = fixturePath('legacy/screenshot.json');
    const base = await summarizeReport(file);
    const summary = await summarizeDetails(file);

    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    expect(
      summary.scenarios.some((scenario) => scenario.line !== undefined),
    ).toBe(true);
    expect(summary.attachments).toEqual(base.attachments);
    expect(summary.scenarios.map((scenario) => scenario.attachments)).toEqual(
      base.scenarios.map((scenario) => scenario.attachments),
    );
    expect(summary.counts).toEqual(base.counts);
  });

  it('counts earlier executed starts and exposes no earlier attempt evidence', async () => {
    const file = fixturePath('messages/retry-evidence.ndjson');
    const summary = await summarizeDetails(file);
    const row = summary.scenarios[0];
    if (!row) throw new Error('missing retry scenario');

    expect(row).toMatchObject({
      name: 'Retries an upload',
      status: 'passed',
      executed: true,
      attempt: 0,
      retries: 2,
    });
    expect(row).not.toHaveProperty('flaky');
    expect(summary.flaky).toBe(0);
    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('earlier.png');
    expect(serialized).not.toContain('Error: <b>');
    expect(serialized).not.toContain('FAILED');
  });

  it('implements the flaky decision table and matches history', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'flaky-table.ndjson',
      messagesEnvelopes({
        uri: 'features/flaky.feature',
        scenarios: [
          {
            id: 'tag-pass',
            name: 'tagged passed',
            tags: ['@flaky'],
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'tag-fail',
            name: 'tagged failed',
            tags: ['@flaky'],
            attempts: [{ status: 'FAILED' }],
          },
          {
            id: 'retry-pass',
            name: 'retried passed',
            attempts: [
              { attempt: 0, status: 'FAILED' },
              { attempt: 1, status: 'PASSED' },
            ],
          },
          {
            id: 'skip-tag',
            name: 'skipped tagged',
            tags: ['@flaky'],
            attempts: [{ status: 'SKIPPED' }],
          },
          {
            id: 'retry-fail',
            name: 'retried failed untagged',
            attempts: [
              { attempt: 0, status: 'FAILED' },
              { attempt: 1, status: 'FAILED' },
            ],
          },
          {
            id: 'unexecuted-tag',
            name: 'unexecuted tagged',
            tags: ['@flaky'],
            attempts: [{ attempt: 0, noResult: true }],
          },
          {
            id: 'plain-pass',
            name: 'plain passed',
            attempts: [{ status: 'PASSED' }],
          },
          {
            id: 'skip-retry',
            name: 'skipped retried',
            attempts: [
              { attempt: 0, status: 'PASSED' },
              { attempt: 1, status: 'SKIPPED' },
            ],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);
    const rows = Object.fromEntries(
      summary.scenarios.map((scenario) => [scenario.name, scenario]),
    );

    expect(summary.flaky).toBe(3);
    expect(rows['tagged passed']).toMatchObject({ flaky: true });
    expect(rows['tagged failed']).toMatchObject({ flaky: true });
    expect(rows['retried passed']).toMatchObject({
      flaky: true,
      retries: 1,
      attempt: 1,
    });
    for (const name of [
      'skipped tagged',
      'retried failed untagged',
      'unexecuted tagged',
      'plain passed',
      'skipped retried',
    ]) {
      expect(rows[name]).not.toHaveProperty('flaky');
    }
    expect(rows['retried failed untagged']).toMatchObject({
      retries: 1,
      status: 'failed',
    });
    expect(rows['skipped retried']).toMatchObject({
      retries: 1,
      status: 'skipped',
    });
    expect(rows['tagged passed']).not.toHaveProperty('retries');
    expect(rows['tagged failed']).not.toHaveProperty('retries');
    expect(JSON.stringify(summary)).not.toContain('"flaky": false');

    const history = buildHistoryRun(
      summary,
      'Flaky table',
      new Date('2026-12-01T00:00:00.000Z'),
    );
    expect(history.flaky).toBe(summary.flaky);
  });

  it('omits environment when empty and keeps warnings and flaky present', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'empty-env.ndjson',
      messagesEnvelopes({
        uri: 'features/plain.feature',
        featureName: 'Plain',
        meta: {
          protocolVersion: '',
          implementation: {},
          runtime: {},
          os: {},
          cpu: {},
        },
        scenarios: [
          {
            id: 'plain',
            name: 'plain scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'warnings',
      'flaky',
      'scenarios',
    ]);
    expect(summary.warnings).toEqual({ skippedAttachments: 0 });
    expect(summary.flaky).toBe(0);
    expect(summary).not.toHaveProperty('environment');
    expect(summary).not.toHaveProperty('startedAt');
    expect(summary).not.toHaveProperty('finishedAt');
    expect(Object.keys(summary.scenarios[0] ?? {})).toEqual(
      DEFAULT_SCENARIO_KEYS,
    );
  });
});

describe('environment, CI metadata and timestamps', () => {
  it('exposes the safe environment and CI subset without remote or buildNumber', async () => {
    const summary = await summarizeDetails(
      fixturePath('messages/ci-full.ndjson'),
    );

    expect(summary.environment).toEqual({
      producer: 'cucumber-js 11.2.0',
      runtime: 'node.js 22.0.0',
      os: 'linux 6.8',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHub Actions',
        url: 'https://github.com/acme/tolkira/actions/runs/42',
        revision: 'abcdef1234567890abcdef1234567890abcdef12',
        branch: 'main',
        tag: 'v1.2.3',
      },
    });
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('buildNumber');
    expect(serialized).not.toContain('"remote"');
  });

  it('keeps only present safe CI fields and picks the first non-empty block', async () => {
    const partial = await summarizeDetails(
      fixturePath('messages/ci-partial.ndjson'),
    );
    expect(partial.environment?.ci).toEqual({ name: 'Local CI' });
    expect(Object.keys(partial.environment?.ci ?? {})).toEqual(['name']);

    const urlOnly = await summarizeDetails(
      fixturePath('messages/ci-url-only.ndjson'),
    );
    expect(urlOnly.environment?.ci).toEqual({
      url: 'https://ci.example.com/runs/7',
      revision: 'abcdef1234567890abcdef1234567890abcdef12',
    });
    expect(Object.keys(urlOnly.environment?.ci ?? {})).toEqual([
      'url',
      'revision',
    ]);

    const mixed = await summarizeDetails(
      fixturePath('messages/ci-mixed.ndjson'),
    );
    expect(mixed.environment?.ci).toMatchObject({
      name: 'First CI',
      url: 'https://first.example.com/job/1',
      revision: '111111122222222333333334444444455555555',
      branch: 'first-branch',
      tag: 'first-tag',
    });
    const mixedText = JSON.stringify(mixed);
    expect(mixedText).not.toContain('Second CI');
    expect(mixedText).not.toContain('999999988888888777777776666666655555555');
  });

  it('drops unsafe CI URLs and hostile remote/buildNumber fields', async () => {
    const unsafe = await summarizeDetails(
      fixturePath('messages/ci-unsafe.ndjson'),
    );
    expect(unsafe.environment?.ci).toEqual({
      name: 'Unsafe CI',
      revision: '1234567890abcdef1234567890abcdef12345678',
      branch: 'feature/<script>alert(1)</script>',
      tag: '<img src=x onerror=alert(1)>',
    });
    expect(Object.keys(unsafe.environment?.ci ?? {})).toEqual([
      'name',
      'revision',
      'branch',
      'tag',
    ]);
    const serialized = JSON.stringify(unsafe);
    expect(serialized).not.toContain('javascript:');
    expect(serialized).not.toContain('file:///etc/passwd');
    expect(serialized).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    expect(serialized).not.toContain('"url"');
    expect(serialized).not.toContain('"remote"');
  });

  it.each([
    ['https://ci.example.com/runs/1', 'https://ci.example.com/runs/1'],
    ['http://ci.example.com/runs/2', 'http://ci.example.com/runs/2'],
    ['HTTPS://CI.Example.COM/runs/7', 'https://ci.example.com/runs/7'],
    ['javascript:alert(1)', undefined],
    ['file:///etc/passwd', undefined],
    ['data:text/html,<script>alert(1)</script>', undefined],
    ['ftp://ci.example.com/runs/3', undefined],
    ['//ci.example.com/runs/4', undefined],
    ['relative/path', undefined],
    ['https://user:secret@ci.example.com/runs/8', undefined],
    ['https://user@ci.example.com/runs/9', undefined],
    ['https://ci.example.com/runs/10\n', undefined],
    ['https://ci.example.com/runs/\t11', undefined],
    ['https://ci.example.com/runs/12\u2028', undefined],
    ['\u001b[31mhttps://ci.example.com/runs/13', undefined],
    ['', undefined],
  ] as Array<[string, string | undefined]>)(
    'handles CI URL %j as safe=%j',
    async (url, expected) => {
      const dir = await tempDir();
      const file = await writeEnvelopes(
        dir,
        'ci-url.ndjson',
        messagesEnvelopes(messageRunWithCi({ name: 'CI', url })),
      );
      const summary = await summarizeDetails(file);

      expect(summary.environment?.ci?.name).toBe('CI');
      expect(summary.environment?.ci?.url).toBe(expected);
      expect(JSON.stringify(summary)).not.toContain('secret');
      if (expected === undefined) {
        expect(summary.environment?.ci).not.toHaveProperty('url');
      }
    },
  );

  it('strips ANSI, controls and bidi marks from environment strings', async () => {
    const dir = await tempDir();
    const hostileMeta = {
      protocolVersion: ' \u001b[0m27.0.2\u202e\u0000\t\r\n\u2028\u2029 ',
      implementation: {
        name: '\u001b[31mcucumber-js\u001b[0m\u202e\u007f\t\r\n',
        version: '11.2.0',
      },
      runtime: { name: 'node.js\u2066\t', version: '22.0.0' },
      os: { name: 'linux\u001b[32m 6.8\u001b[0m\u0085\u2028', version: '' },
      cpu: { name: 'x64\u0000\u007f\t', version: '' },
      ci: {
        name: '\u001b[31mGitHub Actions\u001b[0m\u202e ',
        url: '  https://ci.example.com/runs/42\u202e ',
        buildNumber: '42',
        git: {
          remote: 'https://user:secret@github.com/acme/tolkira.git',
          revision: ' abcdef1234567890abcdef1234567890abcdef12\u202e\t\r\n ',
          branch: '\u001b[32mmain\u001b[0m\u202e\t\r\n',
          tag: 'v1.2.3\u0000\u2028',
        },
      },
    };
    const file = await writeEnvelopes(
      dir,
      'hostile-meta.ndjson',
      messagesEnvelopes({
        uri: 'features/hostile.feature',
        meta: hostileMeta,
        scenarios: [
          {
            id: 'hostile',
            name: 'hostile scenario',
            pickleLocation: { line: 2, column: 2 },
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(summary.environment).toEqual({
      producer: 'cucumber-js 11.2.0',
      runtime: 'node.js 22.0.0',
      os: 'linux 6.8',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHub Actions',
        url: 'https://ci.example.com/runs/42',
        revision: 'abcdef1234567890abcdef1234567890abcdef12',
        branch: 'main',
        tag: 'v1.2.3',
      },
    });
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('\u001b');
    expect(serialized).not.toContain('\u0000');
    expect(serialized).not.toContain('secret');
    expect(serialized).not.toContain('user:secret');
    expect(serialized).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    const parsed = JSON.parse(serialized) as ReportSummary;
    expect(parsed.environment?.ci?.name).toBe('GitHub Actions');
    expect(parsed.environment?.ci?.url).toBe('https://ci.example.com/runs/42');
    const environmentTexts = [
      parsed.environment?.producer,
      parsed.environment?.runtime,
      parsed.environment?.os,
      parsed.environment?.cpu,
      parsed.environment?.protocol,
      parsed.environment?.ci?.name,
      parsed.environment?.ci?.url,
      parsed.environment?.ci?.revision,
      parsed.environment?.ci?.branch,
      parsed.environment?.ci?.tag,
    ].filter((value): value is string => typeof value === 'string');
    expect(environmentTexts.join('|')).not.toMatch(HOSTILE_CONTROLS);
    expect(serialized).not.toMatch(HOSTILE_CONTROLS);
  });

  it('deletes internal controls from environment fields without inserting spaces', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'internal-controls.ndjson',
      messagesEnvelopes({
        uri: 'features/internal-controls.feature',
        meta: {
          protocolVersion: '27.0.2',
          implementation: {
            name: 'Pro\tducer',
            version: '1\t2',
          },
          runtime: { name: 'Run\nTime', version: '2\r0' },
          os: { name: 'Li\u2028\u2029nux', version: '' },
          cpu: { name: 'x\u000764', version: '' },
          ci: {
            name: 'Git\tHub\nActions\r',
            url: 'https://ci.example.com/runs/42',
            buildNumber: '42',
            git: {
              remote: 'https://github.com/acme/tolkira.git',
              revision: 'abc\tdef\n123',
              branch: 'ma\u2028in',
              tag: 'v1\u00072',
            },
          },
        },
        scenarios: [
          {
            id: 'internal-controls',
            name: 'internal controls scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(summary.environment).toEqual({
      producer: 'Producer 12',
      runtime: 'RunTime 20',
      os: 'Linux',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHubActions',
        url: 'https://ci.example.com/runs/42',
        revision: 'abcdef123',
        branch: 'main',
        tag: 'v12',
      },
    });
  });

  it('de-homes and rejects path-like metadata strings', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'home-meta.ndjson',
      messagesEnvelopes({
        uri: 'features/home.feature',
        meta: {
          protocolVersion: '27.0.2',
          implementation: {
            name: '/home/alice/tools/cucumber-js',
            version: '11.2.0',
          },
          runtime: { name: 'node.js', version: '22.0.0' },
          os: { name: 'linux', version: '6.8' },
          cpu: { name: 'tool at /home/alice/secret', version: '' },
          ci: {
            name: '/Users/carol/ci-runner',
            url: 'https://ci.example.com/runs/1',
            buildNumber: '1',
            git: {
              remote: 'https://github.com/acme/tolkira.git',
              revision: 'abcdef1234567890abcdef1234567890abcdef12',
              branch: '/home/dave/repo/main',
              tag: 'v1.2.3',
            },
          },
        },
        scenarios: [
          {
            id: 'home',
            name: 'home scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(summary.environment?.producer).toBe('tools/cucumber-js 11.2.0');
    expect(summary.environment?.ci?.name).toBe('ci-runner');
    expect(summary.environment?.ci?.branch).toBe('repo/main');
    expect(summary.environment).not.toHaveProperty('cpu');
    const serialized = JSON.stringify(summary);
    for (const secret of [
      'alice',
      'carol',
      'dave',
      '/home/',
      '/Users/',
      '/repo/',
    ]) {
      expect(serialized).not.toContain(secret);
    }

    const model = buildReportModel(await loadEnvelopes(file));
    expect(model.environment?.producer).toBe('tools/cucumber-js 11.2.0');
    expect(model.environment?.ci?.name).toBe('ci-runner');
    expect(model.environment?.ci?.branch).toBe('repo/main');
    expect(model.environment).not.toHaveProperty('cpu');
  });

  it('keeps the first raw CI block even when its safe subset is empty', async () => {
    const dir = await tempDir();
    const envelopes = messagesEnvelopes({
      uri: 'features/ci-first-unsafe.feature',
      meta: {
        ...defaultMeta(),
        ci: {
          url: 'javascript:alert(1)',
          git: { remote: 'https://user:secret@github.com/acme/repo.git' },
        },
      },
      scenarios: [
        {
          id: 'ci-first',
          name: 'ci first unsafe',
          attempts: [{ status: 'PASSED' }],
        },
      ],
    });
    envelopes.splice(1, 0, {
      meta: {
        ...defaultMeta(),
        ci: { name: 'Second CI', url: 'https://second.example.com/run/2' },
      },
    } as Envelope);
    const file = await writeEnvelopes(dir, 'ci-first-unsafe.ndjson', envelopes);
    const summary = await summarizeDetails(file);

    expect(summary.environment).not.toHaveProperty('ci');
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('Second CI');
    expect(serialized).not.toContain('second.example.com');

    const model = buildReportModel(await loadEnvelopes(file));
    expect(model.environment?.ci?.url).toBeUndefined();
    expect(JSON.stringify(model.environment)).not.toContain('Second CI');
  });

  it('omits prefixed, relative and encoded metadata paths from summary and HTML', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'prefixed-paths.ndjson',
      messagesEnvelopes({
        uri: 'features/prefixed-paths.feature',
        meta: {
          protocolVersion: '%2Fhome%2Falice',
          implementation: {
            name: 'tool:/home/alice/secret',
            version: '11.2.0',
          },
          runtime: { name: 'node.js', version: '22.0.0' },
          os: { name: '[C:\\Users\\bob\\x]', version: '' },
          cpu: { name: 'x64:C:\\Users\\alice\\secret', version: '' },
          ci: {
            name: 'linux:/home/alice/x',
            url: 'https://ci.example.com/runs/1',
            buildNumber: '42',
            git: {
              remote: 'https://github.com/acme/tolkira.git',
              revision: 'C:%5CUsers%5Calice',
              branch: 'Users/bob/tools',
              tag: '%2Fhome%2Falice',
            },
          },
        },
        scenarios: [
          {
            id: 'paths',
            name: 'paths scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(summary.environment).toEqual({
      producer: '11.2.0',
      runtime: 'node.js 22.0.0',
      ci: { url: 'https://ci.example.com/runs/1' },
    });
    const summaryText = JSON.stringify(summary);
    for (const secret of [
      'alice',
      'bob',
      'Users',
      '/home',
      'C:%5C',
      '%2F',
      'tool:',
    ]) {
      expect(summaryText).not.toContain(secret);
    }

    const envelopes = await loadEnvelopes(file);
    const model = buildReportModel(envelopes);
    expect(model.environment).toMatchObject({
      producer: '11.2.0',
      runtime: 'node.js 22.0.0',
    });
    expect(model.environment).not.toHaveProperty('os');
    expect(model.environment).not.toHaveProperty('cpu');
    expect(model.environment).not.toHaveProperty('protocol');
    expect(model.environment?.ci).toEqual({
      url: 'https://ci.example.com/runs/1',
      remote: 'https://github.com/acme/tolkira.git',
    });
    const modelText = JSON.stringify(model.environment);
    for (const secret of [
      'alice',
      'bob',
      'Users',
      '/home',
      'C:%5C',
      '%2F',
      'tool:',
    ]) {
      expect(modelText).not.toContain(secret);
    }

    const html = await renderHtml(envelopes, { title: 'Metadata paths' });
    for (const secret of [
      'alice',
      'bob',
      'Users/bob',
      '/home/alice',
      'C:%5C',
      '%2Fhome',
      'tool:',
    ]) {
      expect(html).not.toContain(secret);
    }
  });

  it('preserves ordinary metadata containing spaced or date slashes', async () => {
    const dir = await tempDir();
    const file = await writeEnvelopes(
      dir,
      'ordinary-slashes.ndjson',
      messagesEnvelopes({
        uri: 'features/ordinary-slashes.feature',
        meta: {
          protocolVersion: '27.0.2',
          implementation: {
            name: 'A / B / C',
            version: '11.2.0',
          },
          runtime: { name: 'node.js', version: '22.0.0' },
          os: { name: 'Linux / Windows', version: '' },
          cpu: { name: 'x64', version: '' },
          ci: {
            name: 'GitHub Actions / Linux',
            url: 'https://ci.example.com/runs/1',
            buildNumber: '42',
            git: {
              remote: 'https://github.com/acme/tolkira.git',
              revision: 'abcdef1234567890abcdef1234567890abcdef12',
              branch: '2026/12/19',
              tag: 'A / B / C',
            },
          },
        },
        scenarios: [
          {
            id: 'ordinary',
            name: 'ordinary slash scenario',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(file);

    expect(summary.environment).toEqual({
      producer: 'A / B / C 11.2.0',
      runtime: 'node.js 22.0.0',
      os: 'Linux / Windows',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHub Actions / Linux',
        url: 'https://ci.example.com/runs/1',
        revision: 'abcdef1234567890abcdef1234567890abcdef12',
        branch: '2026/12/19',
        tag: 'A / B / C',
      },
    });

    const envelopes = await loadEnvelopes(file);
    const model = buildReportModel(envelopes);
    expect(model.environment).toEqual({
      producer: 'A / B / C 11.2.0',
      runtime: 'node.js 22.0.0',
      os: 'Linux / Windows',
      cpu: 'x64',
      protocol: '27.0.2',
      ci: {
        name: 'GitHub Actions / Linux',
        url: 'https://ci.example.com/runs/1',
        remote: 'https://github.com/acme/tolkira.git',
        revision: 'abcdef1234567890abcdef1234567890abcdef12',
        branch: '2026/12/19',
        tag: 'A / B / C',
      },
    });

    const html = await renderHtml(envelopes, { title: 'Ordinary slashes' });
    for (const expected of [
      'A / B / C 11.2.0',
      'Linux / Windows',
      'GitHub Actions / Linux',
      '2026/12/19',
      'A / B / C',
    ]) {
      expect(html).toContain(expected);
    }
  });

  it('freezes buildNumber-only and control-only raw CI blocks before projection', async () => {
    const dir = await tempDir();
    const cases: Array<[string, Record<string, unknown>]> = [
      ['build-number', { buildNumber: '42' }],
      ['control-only', { name: '\u001b[31m\u001b[0m\u0000\u202e' }],
    ];
    for (const [index, [label, ci]] of cases.entries()) {
      const envelopes = messagesEnvelopes({
        uri: 'features/ci-freeze.feature',
        meta: { ...defaultMeta(), ci },
        scenarios: [
          {
            id: 'ci-freeze',
            name: 'ci freeze',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      });
      envelopes.splice(1, 0, {
        meta: {
          ...defaultMeta(),
          ci: { name: 'Second CI', url: 'https://second.example.com/run/2' },
        },
      } as Envelope);
      const file = await writeEnvelopes(
        dir,
        `ci-freeze-${index}.ndjson`,
        envelopes,
      );
      const summary = await summarizeDetails(file);
      expect(summary.environment, label).not.toHaveProperty('ci');
      const summaryText = JSON.stringify(summary);
      expect(summaryText, label).not.toContain('Second CI');
      expect(summaryText, label).not.toContain('second.example.com');

      const loaded = await loadEnvelopes(file);
      const model = buildReportModel(loaded);
      expect(model.environment, label).not.toHaveProperty('ci');
      const modelText = JSON.stringify(model.environment);
      expect(modelText, label).not.toContain('Second CI');
      expect(modelText, label).not.toContain('second.example.com');

      const html = await renderHtml(loaded, { title: 'CI freeze' });
      expect(html, label).not.toContain('Second CI');
      expect(html, label).not.toContain('second.example.com');
    }
  });

  it('omits timestamps for legacy, JUnit, Playwright without timing and zero input', async () => {
    for (const relative of [
      'legacy/happy.json',
      'junit/basic.xml',
      'playwright/no-timing.json',
    ]) {
      const summary = await summarizeDetails(fixturePath(relative));
      expect(summary.warnings).toBeDefined();
      expect(summary.environment?.ci).toBeUndefined();
      expect(summary).not.toHaveProperty('startedAt');
      expect(summary).not.toHaveProperty('finishedAt');
      expect(JSON.stringify(summary)).not.toContain('1970');
      expect(JSON.stringify(summary)).not.toContain('"ci"');
    }

    const dir = await tempDir();
    const zero = await writeEnvelopes(
      dir,
      'zero-timestamps.ndjson',
      messagesEnvelopes({
        scenarios: [
          {
            id: 'zero',
            name: 'zero timestamps',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const summary = await summarizeDetails(zero);
    expect(summary.warnings).toBeDefined();
    expect(summary.environment?.ci).toBeUndefined();
    expect(summary).not.toHaveProperty('startedAt');
    expect(summary).not.toHaveProperty('finishedAt');
    expect(JSON.stringify(summary)).not.toContain('1970');
    expect(JSON.stringify(summary)).not.toContain('"ci"');
  });

  it('rejects hostile timestamps in the summary and report model', async () => {
    const dir = await tempDir();
    const cases: unknown[] = [
      { seconds: '0', nanos: 0 },
      { seconds: null, nanos: 0 },
      { seconds: 0, nanos: 1 },
      { seconds: -1, nanos: 0 },
      { seconds: 1.5, nanos: 0 },
      { seconds: 1e300, nanos: 0 },
      { seconds: 1, nanos: -1 },
      { seconds: 1, nanos: 1_000_000_000 },
      { seconds: 1, nanos: 0.5 },
      { seconds: 1, nanos: null },
      { seconds: 1, nanos: '0' },
    ];
    for (const [index, timestamp] of cases.entries()) {
      const envelopes = messagesEnvelopes({
        scenarios: [
          {
            id: 'hostile-timestamp',
            name: 'hostile timestamp',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      });
      const raw = envelopes as unknown as Array<
        Record<string, Record<string, unknown>>
      >;
      const start = raw[1]?.testRunStarted;
      const finish = raw.at(-1)?.testRunFinished;
      if (!start || !finish) throw new Error('missing timestamp envelopes');
      start.timestamp = timestamp;
      finish.timestamp = timestamp;
      const file = await writeEnvelopes(
        dir,
        `hostile-timestamp-${index}.ndjson`,
        envelopes,
      );
      const label = JSON.stringify(timestamp);
      const summary = await summarizeDetails(file);
      expect(summary, label).not.toHaveProperty('startedAt');
      expect(summary, label).not.toHaveProperty('finishedAt');
      expect(JSON.stringify(summary), label).not.toContain('1970');

      const model = buildReportModel(await loadEnvelopes(file));
      expect(model, label).not.toHaveProperty('startedAt');
      expect(model, label).not.toHaveProperty('finishedAt');
    }
  });

  it('uses the earliest start and latest finish across envelopes', async () => {
    const dir = await tempDir();
    const startEarly = { seconds: 1_800_000_050, nanos: 0 };
    const startLate = { seconds: 1_800_000_100, nanos: 0 };
    const finishEarly = { seconds: 1_800_000_200, nanos: 0 };
    const finishLate = { seconds: 1_800_000_250, nanos: 999_999_999 };
    const envelopes = messagesEnvelopes({
      startedAt: startLate,
      finishedAt: finishEarly,
      scenarios: [
        {
          id: 'timestamps',
          name: 'timestamp scenario',
          attempts: [{ status: 'PASSED' }],
        },
      ],
    });
    const raw = envelopes as unknown as Array<Record<string, unknown>>;
    raw.splice(1, 0, {
      testRunStarted: { id: 'run-early', timestamp: startEarly },
    });
    raw.push({
      testRunFinished: {
        testRunStartedId: 'run-1',
        success: true,
        timestamp: finishLate,
      },
    });
    const file = await writeEnvelopes(
      dir,
      'multi-timestamps.ndjson',
      envelopes,
    );
    const expectedStart = new Date(startEarly.seconds * 1000).toISOString();
    const expectedFinish = new Date(
      finishLate.seconds * 1000 + finishLate.nanos / 1_000_000,
    ).toISOString();
    const summary = await summarizeDetails(file);

    expect(summary.startedAt).toBe(expectedStart);
    expect(summary.finishedAt).toBe(expectedFinish);
    const model = buildReportModel(await loadEnvelopes(file));
    expect(model.startedAt).toBe(expectedStart);
    expect(model.finishedAt).toBe(expectedFinish);
  });

  it('derives timestamps only from input and never from the generation clock', async () => {
    const file = await fullRunFile();
    const expected = await summarizeDetails(file);
    expect(expected.startedAt).toBe('2027-01-15T08:00:00.000Z');
    expect(expected.finishedAt).toBe('2027-01-15T08:00:12.400Z');

    const playwright = await summarizeDetails(
      fixturePath('playwright/real-run.json'),
    );
    expect(playwright.startedAt).toBe('2026-11-18T18:12:18.635Z');
    expect(playwright.finishedAt).toBe('2026-11-18T18:12:23.311Z');

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2030-01-01T00:00:00.000Z'));
      const first = await summarizeDetails(file);
      vi.setSystemTime(new Date('2035-06-15T12:00:00.000Z'));
      const second = await summarizeDetails(file);

      expect(JSON.stringify(first)).toBe(JSON.stringify(second));
      expect(first.startedAt).toBe(expected.startedAt);
      expect(first.finishedAt).toBe(expected.finishedAt);
      expect(JSON.stringify(first)).not.toContain('2030');
      expect(JSON.stringify(first)).not.toContain('2035');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('skipped attachments, compatibility and email', () => {
  it('reports the full skipped-attachment count only in details', async () => {
    const dir = await tempDir();
    const outside = await tempDir('tolkira-details-outside-');
    const secret = path.join(outside, 'secret.png');
    await writeFile(secret, 'outside secret must not be read', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'secret.png', contentType: 'image/png', path: secret },
    ]);

    const base = await summarizeReport(input);
    expect(base).not.toHaveProperty('warnings');
    expect(JSON.stringify(base)).not.toContain('secret.png');

    const summary = await summarizeDetails(input);
    expect(summary.warnings).toEqual({ skippedAttachments: 1 });
    expect(summary.attachments).toEqual({ total: 0, bytes: 0 });
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('secret.png');
    expect(serialized).not.toContain(outside);

    const generated = await generateReport(input, withDetails());
    expect(generated.skippedAttachments).toBe(1);
    expect(generated.summary.warnings).toEqual({
      skippedAttachments: 1,
    });
    expect(JSON.stringify(generated.summary)).not.toContain('secret.png');
  });

  it('keeps detailed summaries valid as schema-2 baselines', async () => {
    const dir = await tempDir();
    const baselineInput = fixturePath('legacy/happy.json');
    const current = fixturePath('legacy/failed.json');
    const baseDefault = await summarizeReport(baselineInput);
    const baseDetailed = await summarizeDetails(baselineInput);
    expect(JSON.stringify(baseDetailed)).not.toBe(JSON.stringify(baseDefault));

    const defaultFile = await writeJsonFile(
      dir,
      'default-baseline.json',
      baseDefault,
    );
    const detailsFile = await writeJsonFile(
      dir,
      'details-baseline.json',
      baseDetailed,
    );
    const parsedDefault = await readBaseline(defaultFile);
    const parsedDetails = await readBaseline(detailsFile);

    expect(parsedDetails).toEqual(parsedDefault);
    const fromDefault = await summarizeReport(current, {
      baseline: parsedDefault,
    });
    const fromDetails = await summarizeReport(current, {
      baseline: parsedDetails,
    });
    expect(fromDetails).toEqual(fromDefault);
    expect(JSON.stringify(fromDetails)).toBe(JSON.stringify(fromDefault));

    const detailedCompared = await summarizeDetails(current, {
      baseline: parsedDetails,
    });
    expect(detailedCompared.baseline).toEqual(fromDefault.baseline);
  });

  it('leaves email bytes location-free under details', async () => {
    const file = fixturePath('legacy/failed.json');
    const base = await summarizeReport(file);
    const detailed = await summarizeDetails(file);
    expect(detailed.warnings).toBeDefined();
    expect(detailed.scenarios.some((scenario) => scenario.line === 11)).toBe(
      true,
    );
    expect(JSON.stringify(detailed)).not.toBe(JSON.stringify(base));
    const options = {
      title: 'Details email',
      now: new Date('2026-12-01T00:00:00.000Z'),
    };
    const plainEmail = renderEmail(base, options);
    const detailedEmail = renderEmail(detailed, options);

    expect(detailedEmail).toBe(plainEmail);
    expect(detailedEmail).not.toContain('features/happy.feature:11');
  });

  it('adds only detail fields over the default summary for every adapter', async () => {
    const fixtures = [
      'messages/screenshot.ndjson',
      'messages/rules.ndjson',
      'messages/rules-backgrounds.ndjson',
      'messages/retry-evidence.ndjson',
      'messages/ci-full.ndjson',
      'legacy/screenshot.json',
      'legacy/cucumber-jvm-hook-output.json',
      'legacy/minimal.json',
      'playwright/retry-evidence.json',
      'playwright/skipped-no-steps.json',
      'playwright/no-timing.json',
      'junit/basic.xml',
    ];
    for (const relative of fixtures) {
      const base = await summarizeReport(fixturePath(relative));
      const detailed = await summarizeDetails(fixturePath(relative));
      expect(detailed.schemaVersion, relative).toBe(2);
      expect(detailed, relative).toHaveProperty('warnings');
      expect(detailed, relative).toHaveProperty('flaky');

      const restored = JSON.parse(JSON.stringify(detailed)) as Record<
        string,
        unknown
      >;
      for (const key of [
        'warnings',
        'environment',
        'startedAt',
        'finishedAt',
        'flaky',
      ]) {
        delete restored[key];
      }
      for (const scenario of restored.scenarios as Array<
        Record<string, unknown>
      >) {
        for (const key of [
          'line',
          'column',
          'rule',
          'backgrounds',
          'retries',
          'flaky',
        ]) {
          delete scenario[key];
        }
      }
      expect(JSON.stringify(restored), relative).toBe(JSON.stringify(base));
    }
  });
});
