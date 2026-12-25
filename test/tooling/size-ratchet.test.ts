import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type SizeRatchetModule = typeof import('../../scripts/size-ratchet.mjs');

interface OverLimitEntry {
  path: string;
  maxLines: number;
}

interface RatchetAllowlist {
  rootEntries: { src: string[]; test: string[] };
  overLimit: OverLimitEntry[];
}

interface RatchetResult {
  findings: readonly string[];
  advisories: readonly string[];
  summary: string;
}

type Bucket = 'src' | 'unit' | 'e2e' | 'helper';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const allowlistUrl = new URL(
  '../../scripts/size-ratchet-allowlist.json',
  import.meta.url,
);

let modulePromise: Promise<SizeRatchetModule> | undefined;

function loadModule(): Promise<SizeRatchetModule> {
  modulePromise ??= import('../../scripts/size-ratchet.mjs');
  return modulePromise;
}

function fileText(lineCount: number): string {
  if (lineCount === 0) return '';
  return `${Array.from(
    { length: lineCount },
    (_, index) => `line ${index + 1}`,
  ).join('\n')}\n`;
}

async function evaluate(
  entries: Record<string, string>,
  allowlist: Partial<RatchetAllowlist> = {},
): Promise<RatchetResult> {
  const { evaluateSizeRatchet } = await loadModule();
  const fullAllowlist: RatchetAllowlist = {
    rootEntries: {
      src: [...(allowlist.rootEntries?.src ?? [])],
      test: [...(allowlist.rootEntries?.test ?? [])],
    },
    overLimit: [...(allowlist.overLimit ?? [])],
  };
  return evaluateSizeRatchet({
    files: Object.keys(entries),
    readFile: (path: string) => entries[path] ?? '',
    allowlist: fullAllowlist,
  });
}

function readAllowlist(): RatchetAllowlist {
  return JSON.parse(readFileSync(allowlistUrl, 'utf8')) as RatchetAllowlist;
}

const GENERATED_SOURCES = [
  'src/render/client-bundle.ts',
  'src/i18n/catalogs.ts',
  'src/render/styles.ts',
] as const;

const EXEMPT_AND_OUT_OF_SCOPE_PATHS = [
  'test/fixtures/big.ts',
  ...GENERATED_SOURCES,
  'src/i18n/locales/en.json',
  'package-lock.json',
] as const;

const HARD_LIMITS: Record<Bucket, number> = {
  src: 900,
  unit: 1200,
  e2e: 1000,
  helper: 600,
};

function classify(path: string): Bucket | 'exempt' | null {
  if (
    path.startsWith('test/fixtures/') ||
    (GENERATED_SOURCES as readonly string[]).includes(path)
  ) {
    return 'exempt';
  }
  if (path.startsWith('src/')) {
    return /\.(?:ts|cts)$/.test(path) ? 'src' : null;
  }
  if (!path.startsWith('test/') || !path.endsWith('.ts')) return null;
  if (path.endsWith('.test.ts')) return 'unit';
  if (path.startsWith('test/e2e/') && path.endsWith('.spec.ts')) return 'e2e';
  return 'helper';
}

const INITIAL_OVER_LIMIT_CEILINGS: readonly OverLimitEntry[] = [
  { path: 'src/display-path.ts', maxLines: 1118 },
  { path: 'src/input/legacy.ts', maxLines: 1062 },
  { path: 'src/input/playwright.ts', maxLines: 1870 },
  { path: 'src/report/model.ts', maxLines: 970 },
  { path: 'test/bench-compare.test.ts', maxLines: 1399 },
  { path: 'test/ci.test.ts', maxLines: 1258 },
  { path: 'test/cli-execute.test.ts', maxLines: 1503 },
  { path: 'test/display-uri-hardening-s9.test.ts', maxLines: 2069 },
  { path: 'test/e2e/baseline-filter.spec.ts', maxLines: 1401 },
  { path: 'test/e2e/incident.spec.ts', maxLines: 1223 },
  { path: 'test/e2e/slowest.spec.ts', maxLines: 1008 },
  { path: 'test/e2e/ui-audit-s26.spec.ts', maxLines: 1982 },
  { path: 'test/featureless-messages-s8.test.ts', maxLines: 1243 },
  { path: 'test/model.test.ts', maxLines: 1665 },
  { path: 'test/parser-properties-s22.test.ts', maxLines: 2053 },
  { path: 'test/playwright.test.ts', maxLines: 2191 },
  { path: 'test/scorecard-workflow.test.ts', maxLines: 1981 },
  { path: 'test/summary-details.test.ts', maxLines: 2177 },
  { path: 'test/tooling-config.test.ts', maxLines: 1451 },
  { path: 'test/visual-gallery-s27.test.ts', maxLines: 1788 },
  { path: 'test/workflow-config-helpers.ts', maxLines: 1692 },
  { path: 'test/workflow-config.test.ts', maxLines: 3601 },
];

const OVER_LIMIT_ORIGIN_BY_DEST: Readonly<Record<string, string>> = {
  'test/tooling/bench-compare.test.ts': 'test/bench-compare.test.ts',
  'test/ci/ci.test.ts': 'test/ci.test.ts',
  'test/cli/cli-execute.test.ts': 'test/cli-execute.test.ts',
  'test/report/display-uri-hardening-s9.test.ts':
    'test/display-uri-hardening-s9.test.ts',
  'test/input/featureless-messages-s8.test.ts':
    'test/featureless-messages-s8.test.ts',
  'test/report/model.test.ts': 'test/model.test.ts',
  'test/input/parser-properties-s22.test.ts':
    'test/parser-properties-s22.test.ts',
  'test/input/playwright.test.ts': 'test/playwright.test.ts',
  'test/tooling/scorecard-workflow.test.ts': 'test/scorecard-workflow.test.ts',
  'test/summary/summary-details.test.ts': 'test/summary-details.test.ts',
  'test/tooling/tooling-config.test.ts': 'test/tooling-config.test.ts',
  'test/tooling/visual-gallery-s27.test.ts': 'test/visual-gallery-s27.test.ts',
};

const INITIAL_SRC_ROOT_FILES = new Set(
  `artifacts.ts attachment.ts attempt-diagnostics.ts baseline.ts capabilities.ts
  ci.ts cli.ts display-path.ts email.ts history.ts index.ts loaded-run.ts options.ts
  output.ts path-identity.ts pdf.ts result-message.ts run.ts sidecar.ts stream.ts
  summary.ts text.ts validation.ts version.ts warnings.ts`
    .trim()
    .split(/\s+/),
);

const INITIAL_TEST_ROOT_FILES = new Set(
  `agent-interface-docs.test.ts ansi-payload.ts ansi-stripping.test.ts ansi.test.ts
  attachment-diagnostics.test.ts attachment-roots.test.ts attachment.test.ts
  attachments.ts baseline-docs.test.ts baseline-helpers.ts baseline-lists.test.ts
  baseline-matcher.test.ts baseline-reader.test.ts baseline-s4-edges.test.ts
  baseline-s4-helpers.ts baseline-s4-script-scanner.test.ts baseline-summary.test.ts
  behave-producers.test.ts bench-ansi.test.ts bench-compare.test.ts
  boundaries.test.ts build-parity.test.ts capabilities.test.ts chunk-fixtures.ts
  ci-baseline-lists.test.ts ci-baseline.test.ts ci-generic.test.ts
  ci-history-s6-docs.test.ts ci-labels-s6.test.ts ci-markdown-details.test.ts
  ci-s3-docs.test.ts ci-s3-extra.test.ts ci-s3-fixtures.ts
  ci-source-annotations.test.ts ci.test.ts cli-artifacts.test.ts
  cli-attachment-roots.test.ts cli-baseline.test.ts cli-ci.test.ts
  cli-details.test.ts cli-edge.test.ts cli-email.test.ts cli-equivalence.test.ts
  cli-execute.test.ts cli-gate.test.ts cli-history-window.test.ts
  cli-history.test.ts cli-index-paths.test.ts cli-index.test.ts cli-locale.test.ts
  cli-output-scan.test.ts cli-pdf.test.ts cli-plan-options.test.ts
  cli-plan-paths.test.ts cli-plan.test.ts cli-size-warning.test.ts
  cli-static.test.ts cli.test.ts client-bundle.test.ts client-i18n.test.ts
  compat-attachment-roots.test.ts compat-attachments.test.ts compat-cjs.test.ts
  compat-ignore-bad-handle-s23.test.ts compat-sidecar.test.ts compat.test.ts
  csp-inline-script-s21.test.ts details-fixtures.ts display-uri-cli-s9.test.ts
  display-uri-docs-s9.test.ts display-uri-extra-s9.test.ts
  display-uri-hardening-s9.test.ts display-uri-perf-child-s9.ts
  display-uri-perf-s9.test.ts display-uri-s9.test.ts display-uri-utf8-s9.test.ts
  dom-contract.test.ts email-catalog.test.ts email-errors-cli-s16.test.ts
  email-errors-docs-s16.test.ts email-errors-s16.test.ts email-limit-cli-s15.test.ts
  email-limit-docs-s15.test.ts email-limit-s15.test.ts email.test.ts
  featureless-messages-cli-s8.test.ts featureless-messages-docs-s8.test.ts
  featureless-messages-helpers.ts featureless-messages-s8.test.ts
  final-attempt-docs-s19.test.ts final-attempt-s19.test.ts fixtures.ts
  flaky-visibility.test.ts fs-probes.ts fs-snapshot.ts gate-docs.test.ts
  history-error-detail-s23.test.ts history-revision-s6.test.ts
  history-window.test.ts history.test.ts host-parity-fixes.test.ts
  i18n-catalog.test.ts i18n.test.ts incident-collapse-s25.test.ts
  incident-filter-s24.test.ts index-docs.test.ts input-detect.test.ts
  input-handle-read-s23.test.ts input-resolve-scan.test.ts inputs.test.ts
  junit-producers.test.ts junit.test.ts legacy-jvm.test.ts legacy-ruby.test.ts
  legacy-version.test.ts legacy.test.ts loaded-run.test.ts
  logo-bounded-read-s7.test.ts logo-child.ts logo-cli-s7.test.ts
  logo-handle-extra-s7.test.ts logo-read-handle-s7.test.ts
  logo-svg-scanner-s7.test.ts messages-producers.test.ts
  messages-retry-evidence.test.ts metadata-links.test.ts
  model-summary-cross-check.test.ts model.test.ts output-chunks.test.ts
  package-manifest.test.ts package-pdf.test.ts parameters.test.ts
  parity-metadata.test.ts parser-properties-s22.test.ts path-identity.test.ts
  pdf-format-cli-s17.test.ts pdf-format-docs-s17.test.ts pdf-format-s17.test.ts
  pdf-header-cli-s18.test.ts pdf-header-docs-s18.test.ts pdf-header-s18.test.ts
  pdf.test.ts playwright-attachment-roots.test.ts
  playwright-grouping-cli-s13.test.ts playwright-grouping-docs-s13.test.ts
  playwright-grouping-s13.test.ts playwright-retry-evidence.test.ts
  playwright-source-line.test.ts playwright.test.ts release-housekeeping.test.ts
  release-workflow.test.ts render-attachments.test.ts render-baseline-filter.test.ts
  render-baseline-lists.test.ts render-baseline.test.ts
  render-characterization.test.ts render-chunks.test.ts render-counts.test.ts
  render-diagnostics.test.ts render-empty-run.test.ts render-feature-matrix.test.ts
  render-golden.test.ts render-helpers.ts render-hooks.test.ts
  render-incident-fixtures.ts render-incident-html.test.ts render-incident.test.ts
  render-locale-css.test.ts render-locale.test.ts render-main-landmark.test.ts
  render-markdown.test.ts render-modules.test.ts render-numbers.test.ts
  render-open-state.test.ts render-outlines.test.ts render-preset.test.ts
  render-print.test.ts render-report.test.ts render-retry-evidence.test.ts
  render-rules.test.ts render-seam.test.ts render-source-strip.test.ts
  render-static.test.ts render-tags.test.ts render-trends.test.ts
  render-triage.test.ts report-chunks-cli.test.ts report-status.test.ts
  report-surfaces.test.ts retry-reports.ts root-pattern-redos-s28.test.ts
  s28-ci-url-parity.test.ts s28-definition-source.test.ts
  s28-dependency-pins.test.ts s28-legacy-shapes.test.ts sanitize.test.ts
  scorecard-workflow.test.ts search.test.ts sidecar-reader.test.ts
  size-diagnostics.test.ts slowest-cli-s14.test.ts slowest-docs-s14.test.ts
  slowest-s14.test.ts smoke.test.ts stream.test.ts styles.test.ts
  summary-details.test.ts summary.test.ts third-party-notice.test.ts
  tooling-config.test.ts ui-audit-s26.test.ts visual-gallery-s27.test.ts
  workflow-config-helpers.ts workflow-config.test.ts`
    .trim()
    .split(/\s+/),
);

describe('countLines physical-line formula', () => {
  it.each([
    { label: 'empty string', text: '', expected: 0 },
    { label: 'single trailing newline', text: '\n', expected: 1 },
    { label: 'single LF-terminated line', text: 'a\n', expected: 1 },
    { label: 'LF-terminated two lines', text: 'a\nb\n', expected: 2 },
    { label: 'single CRLF line', text: 'a\r\n', expected: 1 },
    { label: 'CRLF-terminated two lines', text: 'a\r\nb\r\n', expected: 2 },
    { label: 'mixed LF and CRLF', text: 'a\r\nb\nc\n', expected: 3 },
    { label: 'missing trailing newline LF', text: 'a\nb', expected: 2 },
    { label: 'missing trailing newline CRLF', text: 'a\r\nb', expected: 2 },
    {
      label: 'lone carriage return does not split',
      text: 'a\rb\n',
      expected: 1,
    },
    {
      label: 'lone carriage return without newline',
      text: 'a\rb',
      expected: 1,
    },
    { label: 'two blank newlines', text: '\n\n', expected: 2 },
    { label: 'bare CRLF line break', text: '\r\n', expected: 1 },
    { label: 'CRLF blank line', text: 'a\r\n\r\n', expected: 2 },
  ])(
    'counts $label as $expected physical lines',
    async ({ text, expected }) => {
      const { countLines } = await loadModule();
      expect(countLines(text)).toBe(expected);
    },
  );
});

describe('LINE_LIMITS', () => {
  it('pins the soft and hard thresholds for every bucket', async () => {
    const { LINE_LIMITS } = await loadModule();
    expect(LINE_LIMITS).toEqual({
      src: { soft: 600, hard: 900 },
      unit: { soft: 800, hard: 1200 },
      e2e: { soft: 600, hard: 1000 },
      helper: { soft: 400, hard: 600 },
    });
  });
});

const BUCKET_CASES: readonly {
  name: Bucket;
  path: string;
  soft: number;
  hard: number;
}[] = [
  { name: 'src', path: 'src/domain/file.ts', soft: 600, hard: 900 },
  { name: 'unit', path: 'test/domain/file.test.ts', soft: 800, hard: 1200 },
  { name: 'e2e', path: 'test/e2e/flow.spec.ts', soft: 600, hard: 1000 },
  { name: 'helper', path: 'test/domain/helper.ts', soft: 400, hard: 600 },
];

describe('threshold boundary classification', () => {
  it.each(BUCKET_CASES)(
    '$name bucket: soft-1, soft, soft+1, hard-1 and hard pass; soft+1 is advisory',
    async ({ path, soft, hard }) => {
      for (const count of [soft - 1, soft]) {
        const result = await evaluate({ [path]: fileText(count) });
        expect(result.findings, `${count} lines`).toEqual([]);
        expect(result.advisories, `${count} lines`).toEqual([]);
      }
      for (const count of [soft + 1, hard - 1, hard]) {
        const result = await evaluate({ [path]: fileText(count) });
        expect(result.findings, `${count} lines`).toEqual([]);
        expect(result.advisories.join('\n'), `${count} lines`).toContain(path);
      }
      const clean = await evaluate({ [path]: fileText(hard) });
      expect(clean.summary).toContain('ratchet:');
    },
  );

  it.each(BUCKET_CASES)(
    '$name bucket: hard+1 fails naming the file, current lines and hard limit',
    async ({ path, hard }) => {
      const result = await evaluate({ [path]: fileText(hard + 1) });
      expect(result.findings.length).toBeGreaterThan(0);
      const joined = result.findings.join('\n');
      expect(joined).toContain(path);
      expect(joined).toContain(String(hard + 1));
      expect(joined).toContain(String(hard));
      expect(result.summary.length).toBeGreaterThan(0);
    },
  );
});

interface PrecedenceCase {
  label: string;
  path: string;
  roots: { src: string[]; test: string[] };
  passLines: readonly number[];
  failLines: readonly number[];
}

const PRECEDENCE_CASES: readonly PrecedenceCase[] = [
  {
    label: 'unit bucket wins over e2e for test/e2e/*.test.ts',
    path: 'test/e2e/foo.test.ts',
    roots: { src: [], test: [] },
    passLines: [1001, 1200],
    failLines: [1201],
  },
  {
    label: 'e2e bucket for test/e2e/*.spec.ts',
    path: 'test/e2e/foo.spec.ts',
    roots: { src: [], test: [] },
    passLines: [601, 1000],
    failLines: [1001],
  },
  {
    label: 'helper bucket for test/e2e/helpers.ts',
    path: 'test/e2e/helpers.ts',
    roots: { src: [], test: [] },
    passLines: [400, 600],
    failLines: [601],
  },
  {
    label: 'helper bucket for test/e2e/*-helpers.ts',
    path: 'test/e2e/foo-helpers.ts',
    roots: { src: [], test: [] },
    passLines: [600],
    failLines: [601],
  },
  {
    label: 'stray .spec.ts outside test/e2e/ uses helper bucket',
    path: 'test/foo.spec.ts',
    roots: { src: [], test: ['foo.spec.ts'] },
    passLines: [600],
    failLines: [601],
  },
  {
    label: 'src .cts file uses source bucket',
    path: 'src/foo.cts',
    roots: { src: ['foo.cts'], test: [] },
    passLines: [900],
    failLines: [901],
  },
  {
    label: 'root helper before Slice 3 uses helper bucket',
    path: 'test/foo-helpers.ts',
    roots: { src: [], test: ['foo-helpers.ts'] },
    passLines: [600],
    failLines: [601],
  },
  {
    label: 'root unit test before Slice 3 uses unit bucket',
    path: 'test/root.test.ts',
    roots: { src: [], test: ['root.test.ts'] },
    passLines: [1200],
    failLines: [1201],
  },
  {
    label: 'root src .ts before Slice 3 uses source bucket',
    path: 'src/root.ts',
    roots: { src: ['root.ts'], test: [] },
    passLines: [900],
    failLines: [901],
  },
];

describe('first-match threshold precedence', () => {
  it.each(PRECEDENCE_CASES)('$label', async (testCase) => {
    for (const count of testCase.passLines) {
      const result = await evaluate(
        { [testCase.path]: fileText(count) },
        { rootEntries: testCase.roots },
      );
      expect(result.findings, `${count} lines should pass`).toEqual([]);
    }
    for (const count of testCase.failLines) {
      const result = await evaluate(
        { [testCase.path]: fileText(count) },
        { rootEntries: testCase.roots },
      );
      expect(
        result.findings.length,
        `${count} lines should fail`,
      ).toBeGreaterThan(0);
      expect(result.findings.join('\n')).toContain(testCase.path);
    }
  });
});

describe('exemptions and out-of-scope paths', () => {
  it.each(EXEMPT_AND_OUT_OF_SCOPE_PATHS)(
    '%s is never a size finding even at 5,000 lines',
    async (path) => {
      const result = await evaluate({ [path]: fileText(5000) });
      expect(result.findings).toEqual([]);
      expect(result.summary).toContain('ratchet:');
    },
  );

  it.each([
    'src/report/notes.md',
    'test/report/notes.json',
    'docs/outside.md',
  ] as const)(
    'out-of-scope non-TypeScript path %s is ignored',
    async (path) => {
      const result = await evaluate({ [path]: fileText(5000) });
      expect(result.findings).toEqual([]);
    },
  );

  it.each([
    ...EXEMPT_AND_OUT_OF_SCOPE_PATHS,
    'src/report/extra.json',
    'docs/outside.md',
  ] as const)(
    'overLimit entry for exempt or out-of-scope path %s fails',
    async (path) => {
      const result = await evaluate(
        { [path]: fileText(5000) },
        { overLimit: [{ path, maxLines: 5000 }] },
      );
      expect(result.findings.length).toBeGreaterThan(0);
      expect(result.findings.join('\n')).toContain(path);
    },
  );
});

describe('root allowlist behavior', () => {
  it('fails for an unlisted src root file and passes when listed', async () => {
    const entries = { 'src/unlisted.ts': fileText(10) };
    const failed = await evaluate(entries);
    expect(failed.findings.length).toBeGreaterThan(0);
    expect(failed.findings.join('\n')).toContain('src/unlisted.ts');
    const passed = await evaluate(entries, {
      rootEntries: { src: ['unlisted.ts'], test: [] },
    });
    expect(passed.findings).toEqual([]);
  });

  it('fails for an unlisted test root file and passes when listed', async () => {
    const entries = { 'test/unlisted.test.ts': fileText(10) };
    const failed = await evaluate(entries);
    expect(failed.findings.length).toBeGreaterThan(0);
    expect(failed.findings.join('\n')).toContain('test/unlisted.test.ts');
    const passed = await evaluate(entries, {
      rootEntries: { src: [], test: ['unlisted.test.ts'] },
    });
    expect(passed.findings).toEqual([]);
  });

  it('treats a nonexistent root entry as a non-fatal stale advisory', async () => {
    const entries = {
      'src/index.ts': fileText(10),
      'test/ok.test.ts': fileText(10),
    };
    const result = await evaluate(entries, {
      rootEntries: {
        src: ['gone-src.ts', 'index.ts'],
        test: ['gone-test.test.ts', 'ok.test.ts'],
      },
    });
    expect(result.findings).toEqual([]);
    expect(result.summary).toContain('ratchet:');
    expect(result.advisories.join('\n')).toContain('gone-src.ts');
    expect(result.advisories.join('\n')).toContain('gone-test.test.ts');
    expect(result.summary).toContain('src/gone-src.ts');
    expect(result.summary).toContain('test/gone-test.test.ts');
  });

  it('fails on duplicate root entries in src and test', async () => {
    const srcDup = await evaluate(
      { 'src/index.ts': fileText(10) },
      { rootEntries: { src: ['index.ts', 'index.ts'], test: [] } },
    );
    expect(srcDup.findings.length).toBeGreaterThan(0);
    expect(srcDup.findings.join('\n')).toContain('index.ts');
    const testDup = await evaluate(
      { 'test/ok.test.ts': fileText(10) },
      {
        rootEntries: {
          src: [],
          test: ['ok.test.ts', 'ok.test.ts'],
        },
      },
    );
    expect(testDup.findings.length).toBeGreaterThan(0);
    expect(testDup.findings.join('\n')).toContain('ok.test.ts');
  });

  it('fails on unsorted root entries in src and test', async () => {
    const srcUnsorted = await evaluate(
      {
        'src/a.ts': fileText(10),
        'src/b.ts': fileText(10),
      },
      { rootEntries: { src: ['b.ts', 'a.ts'], test: [] } },
    );
    expect(srcUnsorted.findings.length).toBeGreaterThan(0);
    const testUnsorted = await evaluate(
      {
        'test/a.test.ts': fileText(10),
        'test/b.test.ts': fileText(10),
      },
      {
        rootEntries: {
          src: [],
          test: ['b.test.ts', 'a.test.ts'],
        },
      },
    );
    expect(testUnsorted.findings.length).toBeGreaterThan(0);
  });
});

describe('overLimit allowlist behavior', () => {
  const path = 'test/domain/big.test.ts';

  it('passes a valid pin at or below maxLines above hard', async () => {
    const atPin = await evaluate(
      { [path]: fileText(1451) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(atPin.findings).toEqual([]);
    expect(atPin.summary).toContain('ratchet:');
    const belowPin = await evaluate(
      { [path]: fileText(1400) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(belowPin.findings).toEqual([]);
  });

  it('passes multiple sorted unique valid pins', async () => {
    const result = await evaluate(
      {
        'test/domain/a.test.ts': fileText(1300),
        'test/domain/z.test.ts': fileText(1500),
      },
      {
        overLimit: [
          { path: 'test/domain/a.test.ts', maxLines: 1300 },
          { path: 'test/domain/z.test.ts', maxLines: 1600 },
        ],
      },
    );
    expect(result.findings).toEqual([]);
  });

  it('fails when the file grows above maxLines', async () => {
    const result = await evaluate(
      { [path]: fileText(1452) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(result.findings.length).toBeGreaterThan(0);
    const joined = result.findings.join('\n');
    expect(joined).toContain(path);
    expect(joined).toContain('1452');
    expect(joined).toContain('1451');
  });

  it('passes when the file shrinks below the pin but stays above hard', async () => {
    const result = await evaluate(
      { [path]: fileText(1250) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(result.findings).toEqual([]);
  });

  it('fails a stale entry when the file is at or below its hard limit', async () => {
    const atHard = await evaluate(
      { [path]: fileText(1200) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(atHard.findings.length).toBeGreaterThan(0);
    expect(atHard.findings.join('\n')).toContain(path);
    const belowHard = await evaluate(
      { [path]: fileText(1199) },
      { overLimit: [{ path, maxLines: 1451 }] },
    );
    expect(belowHard.findings.length).toBeGreaterThan(0);
    expect(belowHard.findings.join('\n')).toContain(path);
  });

  it('fails for an untracked or nonexistent path', async () => {
    const missing = 'test/domain/ghost.test.ts';
    const result = await evaluate(
      { [path]: fileText(1300) },
      { overLimit: [{ path: missing, maxLines: 1500 }] },
    );
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings.join('\n')).toContain(missing);
  });

  it('fails for duplicate overLimit paths', async () => {
    const result = await evaluate(
      { [path]: fileText(1451) },
      {
        overLimit: [
          { path, maxLines: 1451 },
          { path, maxLines: 1451 },
        ],
      },
    );
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings.join('\n')).toContain(path);
  });

  it('fails when overLimit is not sorted by path', async () => {
    const result = await evaluate(
      {
        'test/domain/a.test.ts': fileText(1300),
        'test/domain/z.test.ts': fileText(1300),
      },
      {
        overLimit: [
          { path: 'test/domain/z.test.ts', maxLines: 1300 },
          { path: 'test/domain/a.test.ts', maxLines: 1300 },
        ],
      },
    );
    expect(result.findings.length).toBeGreaterThan(0);
  });

  it('fails when maxLines is at or below the hard limit', async () => {
    for (const maxLines of [1200, 1199]) {
      const result = await evaluate(
        { [path]: fileText(1301) },
        { overLimit: [{ path, maxLines }] },
      );
      expect(
        result.findings.length,
        `maxLines ${maxLines} must fail`,
      ).toBeGreaterThan(0);
      expect(result.findings.join('\n')).toContain(path);
    }
  });

  it('fails when maxLines is not an integer', async () => {
    const result = await evaluate(
      { [path]: fileText(1300) },
      { overLimit: [{ path, maxLines: 1300.5 }] },
    );
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings.join('\n')).toContain(path);
  });
});

describe('real allowlist snapshot invariants', () => {
  it('keeps every current overLimit entry within the initial 22-file ceiling snapshot', () => {
    const allowlist = readAllowlist();
    const ceilings = new Map(
      INITIAL_OVER_LIMIT_CEILINGS.map((entry) => [entry.path, entry.maxLines]),
    );
    expect(INITIAL_OVER_LIMIT_CEILINGS).toHaveLength(22);
    for (const entry of allowlist.overLimit) {
      const initialPath = OVER_LIMIT_ORIGIN_BY_DEST[entry.path] ?? entry.path;
      expect(ceilings.has(initialPath), entry.path).toBe(true);
      expect(entry.maxLines, entry.path).toBeLessThanOrEqual(
        ceilings.get(initialPath) ?? 0,
      );
    }
  });

  it('keeps the real allowlist sorted, unique, in-scope and tied to initial root names', () => {
    const allowlist = readAllowlist();
    expect(Array.isArray(allowlist.rootEntries.src)).toBe(true);
    expect(Array.isArray(allowlist.rootEntries.test)).toBe(true);
    expect(allowlist.rootEntries.test).toEqual([]);
    expect(Array.isArray(allowlist.overLimit)).toBe(true);

    for (const [label, list] of [
      ['rootEntries.src', allowlist.rootEntries.src],
      ['rootEntries.test', allowlist.rootEntries.test],
    ] as const) {
      expect(list, label).toEqual([...list].sort());
      expect(new Set(list).size, label).toBe(list.length);
    }
    const overLimitPaths = allowlist.overLimit.map((entry) => entry.path);
    expect(overLimitPaths).toEqual([...overLimitPaths].sort());
    expect(new Set(overLimitPaths).size).toBe(overLimitPaths.length);

    for (const name of allowlist.rootEntries.src) {
      expect(INITIAL_SRC_ROOT_FILES.has(name), name).toBe(true);
    }
    for (const name of allowlist.rootEntries.test) {
      expect(INITIAL_TEST_ROOT_FILES.has(name), name).toBe(true);
    }

    const git = spawnSync('git', ['ls-files', '-z'], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    expect(git.status, git.stderr).toBe(0);
    const tracked = git.stdout.split('\0').filter(Boolean);
    const trackedSet = new Set(tracked);
    const srcRoot = tracked
      .filter((file) => /^src\/[^/]+$/.test(file))
      .map((file) => file.slice(4));
    const testRoot = tracked
      .filter((file) => /^test\/[^/]+$/.test(file))
      .map((file) => file.slice(5));
    for (const name of srcRoot) {
      expect(allowlist.rootEntries.src, name).toContain(name);
    }
    for (const name of testRoot) {
      expect(allowlist.rootEntries.test, name).toContain(name);
    }

    for (const entry of allowlist.overLimit) {
      expect(Number.isInteger(entry.maxLines), entry.path).toBe(true);
      expect(trackedSet.has(entry.path), entry.path).toBe(true);
      const bucket = classify(entry.path);
      expect(bucket, entry.path).not.toBeNull();
      expect(bucket, entry.path).not.toBe('exempt');
      expect(entry.maxLines, entry.path).toBeGreaterThan(
        HARD_LIMITS[bucket as Bucket],
      );
    }
  });
});

describe('real-tree hygiene integration', () => {
  it('runs scripts/check-hygiene.mjs with exit 0 and a ratchet summary', () => {
    const result = spawnSync(process.execPath, ['scripts/check-hygiene.mjs'], {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 60_000,
    });
    const output = `${result.stdout}\n${result.stderr}`;
    expect(result.error).toBeUndefined();
    expect(result.status, output).toBe(0);
    expect(output).toContain('ratchet:');
  }, 60_000);
});
