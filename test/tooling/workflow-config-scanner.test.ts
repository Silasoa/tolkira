import { describe, expect, it } from 'vitest';
import { formatViolation } from '../helpers/workflow/source.js';
import { scanWorkflow } from '../helpers/workflow/policy.js';
import { compliantWorkflow, fixtureFile } from '../helpers/workflow/samples.js';

describe('workflow contract scanner', () => {
  it('accepts a compliant workflow and reports file/line context for drift', () => {
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
    const unpinned = compliantWorkflow.replace(
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      'actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, unpinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:\d+: \[action-pin\] /,
      ),
    ]);
    const noComment = compliantWorkflow.replace(' # v7.0.1', '');
    expect(scanWorkflow(fixtureFile, noComment).map((v) => v.rule)).toEqual([
      'action-pin',
    ]);
  });

  it('rejects a checkout without persist-credentials false', () => {
    const replaced = compliantWorkflow.replace(
      '        with:\n          persist-credentials: false',
      '        with:\n          fetch-depth: 1',
    );
    expect(scanWorkflow(fixtureFile, replaced).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
    const absent = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\n        with:'),
    );
    expect(scanWorkflow(fixtureFile, absent).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
  });

  it('rejects write, extra or missing top-level permissions', () => {
    const write = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: write',
    );
    expect(scanWorkflow(fixtureFile, write).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
    const extra = compliantWorkflow.replace(
      '  contents: read\n\nconcurrency:',
      '  contents: read\n  actions: read\n\nconcurrency:',
    );
    expect(scanWorkflow(fixtureFile, extra).map((v) => v.rule)).toEqual([
      'top-level-permissions',
      'top-level-permissions',
    ]);
    const missing = compliantWorkflow.replace(
      'permissions:\n  contents: read\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, missing).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
  });

  it('rejects unexpected job write permissions and approves release publish and Scorecard scopes', () => {
    const jobWrite = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: write',
    );
    expect(scanWorkflow(fixtureFile, jobWrite).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);
    const idToken = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n      id-token: write',
    );
    expect(scanWorkflow(fixtureFile, idToken).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);

    const releaseFixture = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  publish:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo "${{ secrets.NPM_TOKEN }}"',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseFixture),
    ).toEqual([]);

    const scorecardFixture = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      `      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/scorecard.yml', scorecardFixture),
    ).toEqual([]);
  });

  it('rejects id-token write outside the approved release publish and Scorecard action shapes', () => {
    const releaseOtherJob = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  package:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseOtherJob).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      '.github/workflows/release.yml:19: [permission-write] unexpected write permission id-token: write in job package',
    ]);

    const scorecardWithoutAction = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      '      # uses: ossf/scorecard-action@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v2.4.0',
      '      - run: echo "ossf/scorecard-action"',
    ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWithoutAction,
      ).map((violation) => formatViolation(violation)),
    ).toEqual([
      '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
      '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
    ]);
  });

  it('rejects secrets outside the release publish job', () => {
    const leaked = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    env:\n      TOKEN: ${{ secrets.OTHER }}',
    );
    expect(scanWorkflow(fixtureFile, leaked).map((v) => v.rule)).toEqual([
      'secret-scope',
    ]);
  });

  it('rejects a pull_request_target trigger', () => {
    const target = compliantWorkflow.replace(
      '  pull_request:',
      '  pull_request_target:',
    );
    expect(scanWorkflow(fixtureFile, target).map((v) => v.rule)).toEqual([
      'pull-request-target',
    ]);
  });

  it('rejects missing concurrency and missing or zero timeouts', () => {
    const noConcurrency = compliantWorkflow.replace(
      'concurrency:\n  group: fixture-${{ github.ref }}\n  cancel-in-progress: true\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, noConcurrency).map((v) => v.rule)).toEqual(
      ['concurrency'],
    );
    const noTimeout = compliantWorkflow.replace('    timeout-minutes: 5\n', '');
    expect(scanWorkflow(fixtureFile, noTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
    const zeroTimeout = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 0',
    );
    expect(scanWorkflow(fixtureFile, zeroTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
  });

  it('parses quoted job ids and arbitrary child indentation', () => {
    const quoted = compliantWorkflow.replace('  build:', "  'build':");
    expect(scanWorkflow(fixtureFile, quoted)).toEqual([]);
    const quotedNoTimeout = quoted.replace('    timeout-minutes: 5\n', '');
    expect(
      scanWorkflow(fixtureFile, quotedNoTimeout).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:14: [timeout] job build is missing a positive timeout-minutes`,
    ]);

    const lines = compliantWorkflow.split('\n');
    const fourSpace = [
      ...lines.slice(0, 13),
      ...lines.slice(13).map((line) => `  ${line}`),
    ].join('\n');
    expect(scanWorkflow(fixtureFile, fourSpace)).toEqual([]);
    const fourSpaceWrite = fourSpace.replace(
      '      timeout-minutes: 5',
      '      timeout-minutes: 5\n      permissions:\n        contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, fourSpaceWrite).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
    ]);
  });

  it('fails closed on flow-style steps, flow-style job mappings and missing jobs', () => {
    const flowStep = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false',
      '      - { uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1 }',
    );
    expect(flowStep).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowStep).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: /,
      ),
    ]);

    const flowJob = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, flowJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(
      expect.arrayContaining([
        `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
        `${fixtureFile}:14: [unparsed] unparsed job mapping: build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }`,
      ]),
    );

    const missingJobs = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\njobs:'),
    );
    expect(
      scanWorkflow(fixtureFile, missingJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([`${fixtureFile}:1: [unparsed] missing jobs block`]);
    const emptyJobs = `${missingJobs}\njobs:\n`;
    expect(
      scanWorkflow(fixtureFile, emptyJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
    ]);
  });

  it('rejects flow-style steps collections and inline flow uses mappings', () => {
    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    for (const flow of [
      '    steps: [{ uses: evil/action@v1 }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: true } }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: false } }]',
    ]) {
      const flowSteps = compliantWorkflow.replace(
        `    steps:\n${checkoutStep}`,
        flow,
      );
      expect(flowSteps, flow).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, flowSteps).map((violation) =>
          formatViolation(violation),
        ),
        flow,
      ).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/fixture\.yml:17: \[unparsed\] unparsed step or action mapping: .*steps: \[/,
        ),
      ]);
    }

    const quotedUses = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - "uses": actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    );
    expect(quotedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*"uses": actions\/checkout@/,
      ),
    ]);

    const flowUses = compliantWorkflow.replace(
      checkoutStep,
      '      { uses: evil/action@v1 }',
    );
    expect(flowUses).not.toBe(compliantWorkflow);
    const flowUsesViolations = scanWorkflow(fixtureFile, flowUses);
    expect(flowUsesViolations).toHaveLength(2);
    expect(
      flowUsesViolations.map((violation) => formatViolation(violation)),
    ).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*\{ uses: evil\/action@v1 \}/,
        ),
        `${fixtureFile}:17: [unparsed] steps must be a block sequence: steps:`,
      ]),
    );

    const flowUsesValue = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - uses: { evil/action@v1 }',
    );
    expect(flowUsesValue).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowUsesValue).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin', 'unparsed']);
  });

  it('rejects quoted or spaced permissions headers at job and top level', () => {
    const headers = ['"permissions":', "'permissions':", 'permissions :'];
    for (const header of headers) {
      const jobWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: write`,
      );
      expect(jobWrite, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, jobWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
      ]);

      const idTokenWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: read\n      id-token: write`,
      );
      expect(
        scanWorkflow(fixtureFile, idTokenWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:19: [permission-write] unexpected write permission id-token: write in job build`,
      ]);

      const flowWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header} { contents: write, id-token: write }`,
      );
      const flowViolations = scanWorkflow(fixtureFile, flowWrite);
      expect(
        flowViolations.map((violation) => violation.rule),
        header,
      ).toEqual([
        'unparsed',
        'permission-write',
        'permission-write',
        'permission-write',
      ]);
      expect(
        flowViolations.map((violation) => violation.line),
        header,
      ).toEqual([17, 17, 17, 17]);
      expect(
        flowViolations.map((violation) => violation.detail),
        header,
      ).toEqual([
        `flow-style mapping is not supported: ${header} { contents: write, id-token: write }`,
        `job build has inline permissions "{ contents: write, id-token: write }"`,
        'unexpected write permission contents: write in job build',
        'unexpected write permission id-token: write in job build',
      ]);

      const topWrite = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: write`,
      );
      expect(
        scanWorkflow(fixtureFile, topWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:7: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
      ]);

      const topRead = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: read`,
      );
      expect(scanWorkflow(fixtureFile, topRead), header).toEqual([]);
    }

    const topFlow = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permissions": { contents: read }',
    );
    expect(
      scanWorkflow(fixtureFile, topFlow).map((violation) => violation.rule),
    ).toEqual(['unparsed', 'top-level-permissions']);
  });

  it('rejects fake pinned actions and checkout text hidden in run block scalars', () => {
    const styles = ['|', '|-', '|+', '>', '>-', '>+'];
    const scorecardWithRun = (style: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        `      - run: ${style}`,
        `          uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
      ].join('\n');
    for (const style of styles) {
      expect(
        scanWorkflow(
          '.github/workflows/scorecard.yml',
          scorecardWithRun(style),
        ).map((violation) => formatViolation(violation)),
        style,
      ).toEqual([
        `.github/workflows/scorecard.yml:23: [unparsed] action mapping inside a block scalar is not a step: uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    const runBlockCheckout = (style: string, usesLine: string): string =>
      compliantWorkflow.replace(
        checkoutStep,
        `      - run: ${style}\n          ${usesLine}\n          persist-credentials: false`,
      );
    for (const style of styles) {
      const unpinned = runBlockCheckout(style, 'uses: actions/checkout@v7');
      expect(unpinned, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, unpinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'action-pin', 'checkout-credentials']);

      const pinned = runBlockCheckout(
        style,
        'uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      );
      expect(
        scanWorkflow(fixtureFile, pinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'checkout-credentials']);
    }

    for (const style of styles) {
      const hiddenPersist = compliantWorkflow.replace(
        '        with:\n          persist-credentials: false',
        `        run: ${style}\n          persist-credentials: false`,
      );
      expect(hiddenPersist, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, hiddenPersist).map((violation) =>
          formatViolation(violation),
        ),
        style,
      ).toEqual([
        `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);
    }
  });
});
