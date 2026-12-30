import { describe, expect, it } from 'vitest';
import {
  formatViolation,
  workflowSources,
} from '../helpers/workflow/source.js';
import { parseJobs } from '../helpers/workflow/queries.js';
import { scanWorkflow } from '../helpers/workflow/policy.js';
import { compliantWorkflow, fixtureFile } from '../helpers/workflow/samples.js';

describe('workflow contract scanner', () => {
  it('accepts canonical repository workflows and compliant fixtures without violations', () => {
    const sources = workflowSources();
    expect(sources.map((source) => source.name)).toEqual([
      'ci.yml',
      'codeql.yml',
      'container-smoke.yml',
      'release.yml',
      'scorecard.yml',
    ]);
    for (const source of sources) {
      expect(
        scanWorkflow(source.relativePath, source.text),
        source.name,
      ).toEqual([]);
    }
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
  });

  it('scopes checkout credential checks to the job that owns each steps block', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const multiJob = [
      'name: Multi',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: multi-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  first:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '        with:',
      '          persist-credentials: false',
      '  second:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, multiJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:25: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('sees uses keys with whitespace before the colon for pins, checkouts and approved writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const spacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(spacedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, spacedCheckout)).toEqual([]);

    const spacedCheckoutNoPersist = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, spacedCheckoutNoPersist).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['checkout-credentials']);

    const spacedUnpinned = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses : evil/action@v1',
    );
    expect(
      scanWorkflow(fixtureFile, spacedUnpinned).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin']);

    const scorecardWorkflow = (actionLine: string): string =>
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
        actionLine,
      ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(
          `      - uses : ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        ),
      ),
    ).toEqual([]);
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow('      - uses : ossf/scorecard-action@v2.4.0'),
      ).map((violation) => violation.rule),
    ).toEqual(['action-pin', 'permission-write', 'permission-write']);

    const hiddenSpacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - run: |\n          uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenSpacedCheckout).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['unparsed', 'checkout-credentials']);
  });

  it('rejects uses values that are not inline scalars', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const continuation = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses:\n          evil/action@v1',
    );
    expect(continuation).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuation).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - uses:`,
    ]);

    for (const header of ['uses: |', 'uses: >-']) {
      const blockValue = compliantWorkflow.replace(
        `      - uses: actions/checkout@${sha} # v7.0.1`,
        `      - ${header}\n          evil/action@v1`,
      );
      expect(blockValue, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, blockValue).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [action-pin] action is not a 40-hex pin with a version comment: - ${header}`,
        `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - ${header}`,
      ]);
    }
  });

  it('rejects flow-style step collections and non-empty steps values', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const continuationFlow = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps:\n      [ { uses: evil/action@v1 } ]',
    );
    expect(continuationFlow).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuationFlow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] flow-style collection is not supported: [ { uses: evil/action@v1 } ]`,
    ]);

    const anchoredSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      `    steps: &steps\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, anchoredSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] YAML anchor, alias or tag is not supported: steps: &steps`,
    ]);

    const inlineSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps: null',
    );
    expect(
      scanWorkflow(fixtureFile, inlineSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] steps must be a block sequence: steps: null`,
    ]);
  });

  it('rejects YAML anchors, aliases and tags on steps and structural lines', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const stepLine of [
      '      - &step { uses: evil/action@v1 }',
      '      - !!map { uses: evil/action@v1 }',
      '      - !map { uses: evil/action@v1 }',
    ]) {
      const workflow = compliantWorkflow.replace(checkoutStep, stepLine);
      expect(workflow, stepLine).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map((violation) =>
          formatViolation(violation),
        ),
        stepLine,
      ).toEqual([
        `${fixtureFile}:18: [unparsed] YAML anchor, alias or tag is not supported: ${stepLine.trim()}`,
      ]);
    }

    const aliasSteps = [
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
      `x-step: &step { uses: actions/checkout@${sha} } # v7.0.1`,
      '',
      'jobs:',
      '  build:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      '      - *step',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, aliasSteps).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['13:unparsed', '20:unparsed']);

    const mergeAlias = compliantWorkflow.replace(
      '    runs-on: ubuntu-latest',
      '    <<: *base\n    runs-on: ubuntu-latest',
    );
    expect(
      scanWorkflow(fixtureFile, mergeAlias).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:15: [unparsed] YAML anchor, alias or tag is not supported: <<: *base`,
    ]);
  });

  it('rejects multi-document YAML and duplicate steps or permissions keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n---\nname: Second`).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ---`,
    ]);
    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n...`).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ...`,
    ]);

    const duplicateSteps = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(duplicateSteps).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, duplicateSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] job build has duplicate steps keys`,
    ]);

    const duplicateTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: read\n\npermissions:\n  contents: read',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateTopPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:9: [unparsed] duplicate top-level permissions block`,
      `${fixtureFile}:9: [top-level-permissions] duplicate top-level permissions block`,
    ]);

    const duplicateJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n    permissions:\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] job build has duplicate permissions blocks`,
      `${fixtureFile}:19: [permission-write] job build has duplicate permissions blocks`,
      `${fixtureFile}:20: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const explicitKey = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - ? uses\n        : evil/action@v1',
    );
    expect(explicitKey).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, explicitKey).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] explicit YAML mapping key is not supported: - ? uses`,
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: : evil/action@v1`,
      `${fixtureFile}:19: [action-pin] action is not a 40-hex pin with a version comment: : evil/action@v1`,
    ]);

    const duplicateJobs = `${compliantWorkflow}\n\njobs:\n  other:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`;
    expect(
      scanWorkflow(fixtureFile, duplicateJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:22: [unparsed] duplicate top-level jobs declaration`,
    ]);
  });

  it('rejects split explicit-key uses across plain and block-scalar keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const stepsWorkflow = (steps: string[]): string =>
      compliantWorkflow.replace(
        `    steps:\n      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
        ['    steps:', ...steps].join('\n'),
      );
    const explicitKeySteps = (
      keyHeader: string,
      value: string,
      withLines: string[] = [],
    ): string[] => [
      '      - name: x',
      '        ?',
      ...keyHeader.split('\n').map((line) => `          ${line}`),
      '        :',
      `          ${value}`,
      ...withLines,
    ];

    const splitPlain = (value: string, withLines: string[] = []): string =>
      stepsWorkflow([
        '      - name: x',
        '        ?',
        '          uses',
        '        :',
        `          ${value}`,
        ...withLines,
      ]);

    const unpinned = stepsWorkflow(explicitKeySteps('uses', 'evil/action@v1'));
    expect(unpinned).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, unpinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:22: [action-pin] action is not a 40-hex pin with a version comment: evil/action@v1`,
    ]);

    const pinnedCheckout = splitPlain(`actions/checkout@${sha} # v7.0.1`, [
      '        with:',
      '          persist-credentials: true',
    ]);
    expect(pinnedCheckout).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, pinnedCheckout).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:22: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const localAction = splitPlain('./local-action');
    expect(
      scanWorkflow(fixtureFile, localAction).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
    ]);

    for (const blockHeader of ['>-', '|']) {
      const blockUnpinned = stepsWorkflow(
        explicitKeySteps(`${blockHeader}\n  uses`, 'actions/checkout@v7', [
          '        with:',
          '          persist-credentials: true',
        ]),
      );
      expect(blockUnpinned, blockHeader).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, blockUnpinned).map((violation) =>
          formatViolation(violation),
        ),
        blockHeader,
      ).toEqual([
        `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
        `${fixtureFile}:20: [unparsed] uses must be an inline scalar: ${blockHeader}`,
        `${fixtureFile}:23: [action-pin] action is not a 40-hex pin with a version comment: actions/checkout@v7`,
        `${fixtureFile}:23: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);

      const blockPinned = stepsWorkflow(
        explicitKeySteps(
          `${blockHeader}\n  uses`,
          `actions/checkout@${sha} # v7.0.1`,
          ['        with:', '          persist-credentials: true'],
        ),
      );
      expect(
        scanWorkflow(fixtureFile, blockPinned).map((violation) =>
          formatViolation(violation),
        ),
        blockHeader,
      ).toEqual([
        `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
        `${fixtureFile}:20: [unparsed] uses must be an inline scalar: ${blockHeader}`,
        `${fixtureFile}:23: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);
    }

    const inlineExplicitPinned = stepsWorkflow([
      '      - ? uses',
      '        :',
      `          actions/checkout@${sha} # v7.0.1`,
      '        with:',
      '          persist-credentials: true',
    ]);
    expect(
      scanWorkflow(fixtureFile, inlineExplicitPinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] explicit YAML mapping key is not supported: - ? uses`,
      `${fixtureFile}:20: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('applies permission, step and with policies to split explicit keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const jobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    ?',
        '      permissions',
        '    :',
        '      contents: write',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, jobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const stepsSplit = compliantWorkflow.replace(
      `    steps:\n      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      ['    ?', '      steps', '    :', '      - uses: evil/action@v1'].join(
        '\n',
      ),
    );
    expect(
      scanWorkflow(fixtureFile, stepsSplit).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [action-pin] action is not a 40-hex pin with a version comment: - uses: evil/action@v1`,
    ]);

    const withSplit = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      [
        `      - uses: actions/checkout@${sha} # v7.0.1`,
        '        ?',
        '          with',
        '        :',
        '          persist-credentials: true',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, withSplit).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('fails closed on explicit-key job uses and release publish actions', () => {
    const jobUses = [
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
      '  call:',
      '    timeout-minutes: 5',
      '    ?',
      '      uses',
      '    :',
      '      evil/repo/.github/workflows/x.yml@v1',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, jobUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:16: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:17: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:19: [action-pin] action is not a 40-hex pin with a version comment: evil/repo/.github/workflows/x.yml@v1`,
    ]);

    const releasePublish = [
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
      '      - name: x',
      '        ?',
      '          uses',
      '        :',
      '          evil/action@v1',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releasePublish).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      '.github/workflows/release.yml:23: [unparsed] explicit YAML mapping key is not supported: ?',
      '.github/workflows/release.yml:24: [unparsed] uses must be an inline scalar: uses',
      '.github/workflows/release.yml:26: [action-pin] action is not a 40-hex pin with a version comment: evil/action@v1',
    ]);
  });

  it('decodes escaped quoted mapping keys and enforces policy on the decoded keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const escapedJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    "permiss\\u0069ons":\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, escapedJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const escapedTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permiss\\u0069ons":\n  contents: read',
    );
    expect(scanWorkflow(fixtureFile, escapedTopPermissions)).toEqual([]);

    const escapedTopWrite = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permiss\\u0069ons":\n  contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, escapedTopWrite).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:7: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
    ]);

    const escapedUses = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - "us\\u0065s": evil/action@v1',
    );
    expect(escapedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, escapedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] unparsed step or action mapping: - "us\\u0065s": evil/action@v1`,
    ]);
  });

  it('masks anchored and tagged block scalar headers so hidden actions cannot approve writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const scorecardWorkflow = (stepLine: string, bodyLine: string): string =>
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
        stepLine,
        bodyLine,
      ].join('\n');
    const keyedHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |-',
      '&a |2',
      '!!str >+2',
      '!x >-',
    ];
    const itemHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |2-',
      '!!str >-',
      '!x |+',
    ];
    const fakeScorecard = `          - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`;
    for (const header of keyedHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - run: ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }
    for (const header of itemHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const fakeCheckout = `          uses: actions/checkout@${sha} # v7.0.1`;
    const headerGroups = [
      {
        headers: keyedHeaders,
        line: (header: string) => `      - run: ${header}`,
      },
      { headers: itemHeaders, line: (header: string) => `      - ${header}` },
    ];
    for (const group of headerGroups) {
      for (const header of group.headers) {
        const workflow = compliantWorkflow.replace(
          checkoutStep,
          `${group.line(header)}\n${fakeCheckout}\n          persist-credentials: false`,
        );
        expect(
          scanWorkflow(fixtureFile, workflow).map((violation) =>
            formatViolation(violation),
          ),
          header,
        ).toEqual([
          expect.stringMatching(
            /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] /,
          ),
          `${fixtureFile}:19: [unparsed] action mapping inside a block scalar is not a step: uses: actions/checkout@${sha} # v7.0.1`,
          `${fixtureFile}:19: [checkout-credentials] actions/checkout must be a real step setting persist-credentials: false`,
        ]);
      }
    }
  });

  it('parses bare-dash and indentless step sequences without eating sibling keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const missingViolation = (line: number): string[] => [
      `${fixtureFile}:${line}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ];

    const indentlessMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        fetch-depth: 1`,
    );
    expect(indentlessMissing).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, indentlessMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(18));
    const indentlessPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, indentlessPresent)).toEqual([]);

    const bareDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, bareDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const bareDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        name: Checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, bareDashPresent)).toEqual([]);

    const commentDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, commentDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const commentDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, commentDashPresent)).toEqual([]);

    const siblingSequence = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false\n    needs:\n    - lint`,
    );
    expect(siblingSequence).not.toBe(compliantWorkflow);
    const job = parseJobs(siblingSequence)[0];
    expect(job).toBeDefined();
    if (!job) throw new Error('expected a parsed job');
    expect(job.steps).toHaveLength(1);
    expect(scanWorkflow(fixtureFile, siblingSequence)).toEqual([]);

    const nestedSequence = compliantWorkflow.replace(
      '          persist-credentials: false',
      [
        '          persist-credentials: false',
        '          nested:',
        `            - uses: actions/checkout@${sha} # v7.0.1`,
        '            - run: echo nested',
      ].join('\n'),
    );
    expect(nestedSequence).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, nestedSequence)).toEqual([]);
  });

  it('matches checkout refs case-insensitively and ignores commented credentials', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const mixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - uses: Actions/Checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(mixedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, mixedCheckout)).toEqual([]);

    const commentedCredential = mixedCheckout.replace(
      '          persist-credentials: false',
      '          # persist-credentials: false\n          fetch-depth: 1',
    );
    expect(
      scanWorkflow(fixtureFile, commentedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const hiddenMixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - run: |\n          uses: Actions/Checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenMixedCheckout).map((v) => v.rule),
    ).toEqual(['unparsed', 'checkout-credentials']);

    const persistedCredential = compliantWorkflow.replace(
      '          persist-credentials: false',
      '          persist-credentials: true',
    );
    expect(
      scanWorkflow(fixtureFile, persistedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });
});
