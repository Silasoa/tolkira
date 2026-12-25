import { describe, expect, it } from 'vitest';
import { formatViolation, readText } from '../helpers/workflow/source.js';
import { scanWorkflow } from '../helpers/workflow/policy.js';
import { compliantWorkflow, fixtureFile } from '../helpers/workflow/samples.js';

const release = readText('.github/workflows/release.yml');

describe('workflow contract scanner', () => {
  it('rejects quoted, block-scalar and spaced secrets outside release publish', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const quotedSingle = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: 'echo " # \${{ secrets.OTHER }}"'`,
    );
    expect(quotedSingle).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedSingle).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const quotedDouble = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: "echo # \${{ secrets.OTHER }}"`,
    );
    expect(
      scanWorkflow(fixtureFile, quotedDouble).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const blockScalar = compliantWorkflow.replace(
      checkoutStep,
      [
        checkoutStep,
        '      - run: |',
        '          echo " # ${{ secrets.OTHER }}"',
        '          printf \' # %s\' "${{ secrets.NEXT }}"',
        '          # ${{ secrets.COMMENT }}',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, blockScalar).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['22:secret-scope', '23:secret-scope', '24:secret-scope']);

    const spacedSecrets = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: ${{ secrets . OTHER }}',
        "      NEXT: ${{ secrets [ 'OTHER' ] }}",
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, spacedSecrets).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope', '19:secret-scope']);

    const releasePackageSecret = [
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
      '    env:',
      '      TOKEN: ${{ secrets.NPM_TOKEN }}',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releasePackageSecret).map(
        (v) => v.rule,
      ),
    ).toEqual(['secret-scope']);
  });

  it('fails closed on double-quoted YAML escapes and flow-style on maps', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const escapedScalar = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: "${{ secre\\u0074s.NPM_TOKEN }}"',
      ].join('\n'),
    );
    expect(escapedScalar).not.toBe(compliantWorkflow);
    const scalarViolations = scanWorkflow(fixtureFile, escapedScalar);
    expect(scalarViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '18:secret-scope',
    ]);
    expect(scalarViolations[0]?.detail).toBe(
      'secret references are only allowed in the release publish job',
    );

    const escapedFlowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { "pull_request\\u005ftarget": {} }',
    );
    expect(escapedFlowOn).not.toBe(compliantWorkflow);
    const flowEscapeViolations = scanWorkflow(fixtureFile, escapedFlowOn);
    expect(flowEscapeViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '3:unparsed',
      '3:pull-request-target',
    ]);
    expect(flowEscapeViolations[0]?.detail).toContain(
      'flow-style on mapping is not supported',
    );

    const flowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { workflow_dispatch: {} }',
    );
    expect(flowOn).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowOn).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:3: [unparsed] flow-style on mapping is not supported: on: { workflow_dispatch: {} }`,
    ]);

    const flowTarget = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { pull_request_target: {} }',
    );
    expect(
      scanWorkflow(fixtureFile, flowTarget).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['3:unparsed', '3:pull-request-target']);

    const ignoredEscapes = compliantWorkflow
      .replace('name: Fixture', 'name: Fixture # "\\u0073ecrets"')
      .replace(
        checkoutStep,
        [checkoutStep, '      - run: |', '          echo "\\u0073ecrets"'].join(
          '\n',
        ),
      );
    expect(ignoredEscapes).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, ignoredEscapes)).toEqual([]);
  });

  const withJobLines = (...jobLines: string[]): string =>
    compliantWorkflow.replace(
      '    timeout-minutes: 5',
      ['    timeout-minutes: 5', ...jobLines].join('\n'),
    );
  const withEnvLines = (entries: string[]): string =>
    withJobLines('    env:', ...entries.map((entry) => `      ${entry}`));
  const withEnvBlock = (header: string, indicator?: string): string =>
    indicator === undefined
      ? withJobLines(
          '    env:',
          `      ${header}`,
          '        # ${{ secrets.OTHER }}',
        )
      : withJobLines(
          '    env:',
          `      ${header}`,
          `        ${indicator}`,
          '        # ${{ secrets.OTHER }}',
        );

  it('rejects whole-context, bare and inherited secrets outside release publish', () => {
    for (const value of [
      '${{ toJSON(secrets) }}',
      '${{ toJson(secrets) }}',
      '${{ secrets }}',
      'secrets',
      '${{ SECRETS.NPM_TOKEN }}',
    ]) {
      const workflow = withEnvLines([`TOKEN: ${value}`]);
      expect(
        scanWorkflow(fixtureFile, workflow).map((v) => `${v.line}:${v.rule}`),
        value,
      ).toEqual(['18:secret-scope']);
    }
    const inherited = withJobLines('    secrets: inherit');
    expect(
      scanWorkflow(fixtureFile, inherited).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['17:secret-scope']);
    expect(scanWorkflow('.github/workflows/release.yml', release)).toEqual([]);
  });

  it('decodes multiline quoted scalars and catches hidden secrets', () => {
    const escapedDouble = withEnvLines([
      'TOKEN: "prefix',
      '  secre\\',
      '  \\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedDouble).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const escapedExpression = withEnvLines([
      'TOKEN: "${{',
      '  \\u0073ecrets.NPM_TOKEN }}"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedExpression).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    for (const opener of ['echo', 'prefix']) {
      const doubleQuoted = withEnvLines([
        `TOKEN: "${opener}`,
        '  # ${{ secrets.OTHER }}"',
      ]);
      expect(
        scanWorkflow(fixtureFile, doubleQuoted).map(
          (v) => `${v.line}:${v.rule}`,
        ),
        opener,
      ).toEqual(['19:secret-scope']);
    }

    const singleQuoted = withEnvLines([
      "TOKEN: 'echo",
      "  # ${{ secrets.OTHER }}'",
    ]);
    expect(
      scanWorkflow(fixtureFile, singleQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['19:secret-scope']);

    const hashEscape = withEnvLines([
      'TOKEN: "prefix',
      '  # secre\\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, hashEscape).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope']);
  });

  it('decodes folded plain scalars and fails closed on unclosed expressions', () => {
    const foldedSecret = withEnvLines([
      'TOKEN: ${{ secrets',
      '  .NPM_TOKEN }}',
    ]);
    expect(
      scanWorkflow(fixtureFile, foldedSecret).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope', '19:secret-scope']);

    const foldedQuoted = withEnvLines(['TOKEN: "${{ secrets', '  . OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, foldedQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope']);

    // YAML folding closes the expression; the harmless reference now parses.
    const foldedRef = withEnvLines(['TOKEN: ${{ github.ref', '  }}']);
    expect(scanWorkflow(fixtureFile, foldedRef)).toEqual([]);

    // Folding inserts whitespace, so this is not a `secrets` reference.
    const foldedSplit = withEnvLines(['TOKEN: ${{ secr', '  ets.OTHER }}']);
    expect(scanWorkflow(fixtureFile, foldedSplit)).toEqual([]);

    const unclosed = withEnvLines(['TOKEN: ${{ github.ref']);
    expect(
      scanWorkflow(fixtureFile, unclosed).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed']);
  });

  it('treats quotes inside plain scalars as literal while guarding escaped values', () => {
    const flowApostrophe = withJobLines(
      '    env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );
    const flowViolations = scanWorkflow(fixtureFile, flowApostrophe);
    expect(flowViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '17:unparsed',
      '17:secret-scope',
    ]);
    expect(flowViolations[0]?.detail).toBe(
      'flow-style mapping is not supported: env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );

    const keyApostrophe = withEnvLines(['it\'s: "${{ secre\\u0074s.OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, keyApostrophe).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const plainApostrophe = withEnvLines(["TOKEN: it's fine"]);
    expect(scanWorkflow(fixtureFile, plainApostrophe)).toEqual([]);
  });

  it('rejects flow mappings with JSON colons, quoted values and node properties', () => {
    const flowLine = (line: string): string => withJobLines(`    ${line}`);
    const failures: [string, string[]][] = [
      [
        'env: {"TOKEN":" # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        "env: {'TOKEN':' # ${{ secrets.OTHER }}'}",
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: &a " # ${{ secrets.OTHER }}", OTHER: *a}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: !str " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: !!str "${{ secre\\u0074s.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: { X: [ !!str "${{ secre\\u0074s.OTHER }}" ] }',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {"TOKEN":&a " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      ['env: {TOKEN: value}', ['17:unparsed']],
    ];
    for (const [line, expected] of failures) {
      const workflow = flowLine(line);
      expect(workflow, line).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        line,
      ).toEqual(expected);
    }

    const escapedDetail = scanWorkflow(
      fixtureFile,
      flowLine('env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}'),
    )[0]?.detail;
    expect(escapedDetail).toContain('flow-style mapping is not supported');

    const nestedValueFlow = withEnvLines(['TOKEN: prefix { a: b } suffix']);
    expect(scanWorkflow(fixtureFile, nestedValueFlow)).toEqual([
      expect.objectContaining({
        line: 18,
        rule: 'unparsed',
        detail: expect.stringContaining('Nested mappings are not allowed'),
      }),
    ]);

    // A plain scalar can contain &, ! and * as literal text.
    expect(
      scanWorkflow(fixtureFile, withEnvLines(['TOKEN: plain, &a value'])),
    ).toEqual([]);
    for (const entry of [
      'TOKEN: nested: !str value',
      'TOKEN: nested: *alias',
    ]) {
      expect(
        scanWorkflow(fixtureFile, withEnvLines([entry])).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        entry,
      ).toEqual(['18:unparsed']);
    }
  });

  it('accepts only simple canonical flow scalar sequences', () => {
    const simple = withEnvLines([
      'TOKEN: [main]',
      'NEXT: [22, 24, 26]',
      'THIRD: [gate-linux, gate-macos]',
      'EMPTY: []',
      'COMMENTED: [main] # note',
    ]);
    expect(scanWorkflow(fixtureFile, simple)).toEqual([]);

    for (const entry of [
      'TOKEN: ["main"]',
      "TOKEN: ['main']",
      'TOKEN: [ main ]',
      'TOKEN: [main,dev]',
      'TOKEN: [main,  dev]',
      'TOKEN: [main, ]',
      'TOKEN: [a:b]',
      'TOKEN: [&a main]',
      'TOKEN: [*a]',
      'TOKEN: [!str main]',
      'TOKEN: [!!str "main"]',
      'TOKEN: [[main]]',
      'TOKEN: [{ a: b }]',
      'TOKEN: [main] trailing',
      'TOKEN: [main\\u0064]',
    ]) {
      const workflow = withEnvLines([entry]);
      expect(workflow, entry).not.toBe(compliantWorkflow);
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        entry,
      ).toEqual(['18:unparsed']);
      expect(violations[0]?.detail, entry).toContain(
        'flow-style sequence is not a simple scalar list',
      );
    }
  });

  it('masks next-line block scalar indicators and scans raw bodies for secrets', () => {
    for (const style of ['|', '|-', '|+', '>', '>-', '>+', '|2', '>2-']) {
      const workflow = withEnvBlock('TOKEN:', style);
      expect(workflow, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        style,
      ).toEqual(['20:secret-scope']);
    }
    const plainBody = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |',
      '        echo ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, plainBody).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const legitimate = withEnvLines([
      'TOKEN: |',
      '  # ordinary comment',
      '  echo ok',
    ]);
    expect(scanWorkflow(fixtureFile, legitimate)).toEqual([]);
  });

  it('broadens block scalar headers to spaced and quoted keys and fails closed on unrecognized indicators', () => {
    for (const header of [
      'MY KEY: |',
      "'MY KEY': |",
      '"MY KEY": |',
      '"MY:KEY": >-',
      'KEY/WITH: |',
      'KEY#WITH: |',
      'KEY:WITH: |',
    ]) {
      const workflow = withEnvBlock(header);
      expect(workflow, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }
    for (const header of ['MY KEY:', "'MY KEY':", '"MY:KEY":']) {
      const workflow = withEnvBlock(header, '|');
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['20:secret-scope']);
    }

    const invalidSameLine = scanWorkflow(
      fixtureFile,
      withEnvBlock('TOKEN: |bad'),
    );
    expect(
      invalidSameLine
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(
      invalidSameLine.find((violation) => violation.rule === 'unparsed')
        ?.detail,
    ).toContain('unrecognized block scalar header');

    const invalidNextLine = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |bad',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, invalidNextLine)
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['19:unparsed', '20:secret-scope']);

    const sameIndentIndicator = withJobLines(
      '    env:',
      '      TOKEN:',
      '      |',
      '      # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, sameIndentIndicator).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed']);

    const bareIndicator = withJobLines('    |', '      # ${{ secrets.OTHER }}');
    expect(
      scanWorkflow(fixtureFile, bareIndicator)
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['17:unparsed', '18:secret-scope']);
  });

  it('does not consume YAML comments as block-scalar header keys', () => {
    const tokenValueComment = withJobLines(
      '    env:',
      '      TOKEN: value # comment: |',
      '        echo ${{ secrets.OTHER }}',
    );
    expect(tokenValueComment).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, tokenValueComment)
        .map((violation) => violation.rule)
        .sort(),
    ).toEqual(['secret-scope', 'unparsed']);

    const commentedHeader = withEnvBlock('TOKEN: | # note: |');
    expect(
      scanWorkflow(fixtureFile, commentedHeader).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    for (const header of ['"MY#KEY": |', "'MY#KEY': |"]) {
      const workflow = withEnvBlock(header);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }

    const jobPermissionsComment = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    permissions: # comment: |',
        '      contents: write',
        '      id-token: write',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, jobPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write', '19:permission-write']);

    const topPermissionsComment = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions: # comment: |\n  contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, topPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['7:top-level-permissions']);

    const checkoutStep = `      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const stepsFlow = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - { uses: actions/checkout@v7 }',
    );
    expect(
      scanWorkflow(fixtureFile, stepsFlow).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed']);

    const stepsHidden = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - uses: actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, stepsHidden).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:action-pin', '18:checkout-credentials']);
  });

  it('rejects directives, invalid syntax, bare NPM_TOKEN and hidden block-scalar permissions', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    for (const prefix of [
      '%YAML 1.2\n---\n',
      '%TAG !e! tag:example.com,2020:\n---\n',
      '%FOO bar\n---\n',
    ]) {
      const violations = scanWorkflow(
        fixtureFile,
        `${prefix}${compliantWorkflow}`,
      );
      expect(
        violations.map((violation) => formatViolation(violation)),
        prefix,
      ).toEqual(
        expect.arrayContaining([
          expect.stringMatching(
            /^\.github\/workflows\/fixture\.yml:1: \[unparsed\] YAML directives are not supported: /,
          ),
          `${fixtureFile}:2: [unparsed] multi-document YAML is not supported: ---`,
        ]),
      );
    }

    const hiddenPermissions = compliantWorkflow.replace(
      checkoutStep,
      [
        '      - run: |',
        '          permissions:',
        '            contents: write',
        '          NPM_TOKEN: x',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, hiddenPermissions).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed', '21:secret-scope']);

    const bareNpmToken = withEnvLines(['TOKEN: NPM_TOKEN']);
    expect(
      scanWorkflow(fixtureFile, bareNpmToken).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const invalidSyntax = withJobLines('    broken: [');
    const invalidViolations = scanWorkflow(fixtureFile, invalidSyntax);
    expect(
      invalidViolations.map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toContain('17:unparsed');
    expect(
      invalidViolations.find(
        (violation) =>
          violation.rule === 'unparsed' &&
          violation.detail.startsWith('invalid YAML:'),
      ),
    ).toBeDefined();
  });

  it('masks nested sequence block-scalar headers and scans their raw bodies', () => {
    for (const [header, expected] of [
      ['- - |', ['19:secret-scope']],
      ['- - - |', ['19:secret-scope']],
      ['- - &a |', ['18:unparsed', '19:secret-scope']],
      ['- - |2', ['19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual([...expected]);
    }

    const keyedNested = withJobLines(
      '    env:',
      '      - - KEY: |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, keyedNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLineNested = withJobLines(
      '    env:',
      '      TOKEN:',
      '        - - |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, nextLineNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const invalidNested = withJobLines(
      '    env:',
      '      - - |bad',
      '          # ${{ secrets.OTHER }}',
    );
    const invalidViolations = scanWorkflow(fixtureFile, invalidNested);
    expect(
      invalidViolations
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(
      invalidViolations.find((violation) => violation.rule === 'unparsed')
        ?.detail,
    ).toContain('unrecognized block scalar header');
  });

  it('masks block-scalar keys that start with a colon and fails closed on bare colon headers', () => {
    const sameLine = withEnvLines([':TOKEN: |', '  # ${{ secrets.OTHER }}']);
    expect(
      scanWorkflow(fixtureFile, sameLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLine = withEnvBlock(':TOKEN:', '|');
    expect(
      scanWorkflow(fixtureFile, nextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const bareSameLine = withEnvBlock(': |');
    const bareViolations = scanWorkflow(fixtureFile, bareSameLine);
    expect(
      bareViolations.map((violation) => `${violation.line}:${violation.rule}`),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(bareViolations[0]?.detail).toContain(
      'explicit YAML mapping key is not supported',
    );

    const bareNextLine = withJobLines(
      '    env:',
      '      :',
      '        |',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, bareNextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed', '20:secret-scope']);
  });

  it('treats only YAML space and tab as separation whitespace before comments', () => {
    for (const space of ['\u00a0', '\u3000', '\u2003', '\u2028']) {
      const plain = withEnvLines([`TOKEN: foo${space}# \${{ secrets.OTHER }}`]);
      expect(
        scanWorkflow(fixtureFile, plain).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `plain U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['18:secret-scope']);

      const continuation = withEnvLines([
        'TOKEN: plain',
        `  ${space}# \${{ secrets.OTHER }}`,
      ]);
      expect(
        scanWorkflow(fixtureFile, continuation).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `continuation U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    for (const space of ['\u00a0', '\u3000']) {
      const nbspKey = withJobLines(
        '    env:',
        `      ${space}KEY: |`,
        '       # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, nbspKey).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `key U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    const realComment = withEnvLines(['TOKEN: ok # ${{ secrets.OTHER }}']);
    expect(scanWorkflow(fixtureFile, realComment)).toEqual([]);
  });

  it('treats lone CR as a YAML line break for permissions, steps and secrets', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r')),
    ).toEqual([]);
    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r\n')),
    ).toEqual([]);

    const hiddenPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\r    permissions:\r      contents: write',
    );
    expect(hiddenPermissions).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenPermissions).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write']);

    const hiddenUses = compliantWorkflow.replace(
      checkoutStep,
      '      - run: echo ok\r      - uses: evil/action@v1',
    );
    expect(hiddenUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenUses).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:action-pin']);

    const hiddenSecrets = compliantWorkflow.replace(
      checkoutStep,
      '      # note\r      - run: echo ${{ secrets.OTHER }}',
    );
    expect(hiddenSecrets).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenSecrets).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);
  });

  it('rejects nested sequence explicit mapping keys with block-scalar bodies', () => {
    for (const [header, expected] of [
      ['- - ? |', ['18:unparsed', '19:secret-scope']],
      ['- - : |', ['18:unparsed', '19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        header,
      ).toEqual([...expected]);
      expect(violations[0]?.detail, header).toContain(
        'explicit YAML mapping key is not supported',
      );
    }
  });

  it('accepts block plain scalars with shell braces, brackets and colons', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const runLine of [
      '      - run: echo "${HOME}"',
      '      - run: echo ${HOME:-x}',
      '      - run: test -f x && [ -d y ]',
      '      - run: echo foo:&bar',
      "      - run: awk '{print $1}'",
      '      - run: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = compliantWorkflow.replace(
        checkoutStep,
        `${checkoutStep}\n${runLine}`,
      );
      expect(workflow, runLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), runLine).toEqual([]);
    }
    for (const envLine of [
      'TOKEN: echo "${HOME}"',
      'TOKEN: echo ${HOME:-x}',
      'TOKEN: test -f x && [ -d y ]',
      'TOKEN: echo foo:&bar',
      "TOKEN: awk '{print $1}'",
      'TOKEN: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = withEnvLines([envLine]);
      expect(workflow, envLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), envLine).toEqual([]);
    }
  });

  it('masks block-scalar tab content using spaces-only indentation', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const envTabAfterSpaces = withJobLines(
      '    env:',
      '      TOKEN: |',
      `${' '.repeat(7)}\tfirst`,
      `${' '.repeat(7)}# \${{ secrets.OTHER }}`,
    );
    expect(
      scanWorkflow(fixtureFile, envTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const runTabAfterSpaces = compliantWorkflow.replace(
      checkoutStep,
      [
        '      - run: |',
        `${' '.repeat(9)}\tfirst`,
        `${' '.repeat(9)}# \${{ secrets.OTHER }}`,
      ].join('\n'),
    );
    expect(runTabAfterSpaces).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, runTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    for (const secretIndent of [7, 8]) {
      const envTabOnly = withJobLines(
        '    env:',
        '      TOKEN: |',
        `${' '.repeat(7)}\t`,
        `${' '.repeat(9)}first`,
        `${' '.repeat(secretIndent)}# \${{ secrets.OTHER }}`,
      );
      expect(
        scanWorkflow(fixtureFile, envTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `env secret indent ${secretIndent}`,
      ).toEqual(['21:secret-scope']);

      const runTabOnly = compliantWorkflow.replace(
        checkoutStep,
        [
          '      - run: |',
          `${' '.repeat(9)}\t`,
          `${' '.repeat(11)}first`,
          `${' '.repeat(secretIndent + 2)}# \${{ secrets.OTHER }}`,
        ].join('\n'),
      );
      expect(runTabOnly).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, runTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `run secret indent ${secretIndent + 2}`,
      ).toEqual(['21:secret-scope']);
    }
  });
});
