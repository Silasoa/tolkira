# Design

## Context

See `proposal.md` for motivation and scope. This change implements the
maintainer decisions in `docs/BACKLOG.md` ("Post-0.9.0 governance and structure
decisions") and GitHub issue #44 on top of the archived 0.9.1 tree
(`848e458`, package version `0.9.1`).

Current measured state (physical lines, formula below):

- `src/` root has 25 tracked `.ts` files; `src/` has 74 tracked `.ts`/`.cts`
  files (73 `.ts` + 1 `.cts`), emitting 74 declarations.
- `test/` root has 214 tracked `.ts` files: 197 unit `*.test.ts` files and 17
  helper `.ts` files; `test/e2e/` has 38 spec files and 1 helper
  (`test/e2e/helpers.ts`, 509 lines); `test/fixtures/**` holds 172 tracked
  files whose paths are string-pinned and frozen.
- Playwright baseline at `848e458`: `npx playwright test --list` reports
  **870 tests in 38 files** (290 definitions across the three projects).
- Over the hard limit today (22 files):

| Category | Lines | File | Hard |
| --- | ---: | --- | ---: |
| unit | 3601 | `test/workflow-config.test.ts` | 1200 |
| unit | 2191 | `test/playwright.test.ts` | 1200 |
| unit | 2177 | `test/summary-details.test.ts` | 1200 |
| unit | 2069 | `test/display-uri-hardening-s9.test.ts` | 1200 |
| unit | 2053 | `test/parser-properties-s22.test.ts` | 1200 |
| e2e | 1982 | `test/e2e/ui-audit-s26.spec.ts` | 1000 |
| unit | 1981 | `test/scorecard-workflow.test.ts` | 1200 |
| src | 1870 | `src/input/playwright.ts` | 900 |
| unit | 1788 | `test/visual-gallery-s27.test.ts` | 1200 |
| helper | 1692 | `test/workflow-config-helpers.ts` | 600 |
| unit | 1665 | `test/model.test.ts` | 1200 |
| unit | 1503 | `test/cli-execute.test.ts` | 1200 |
| unit | 1451 | `test/tooling-config.test.ts` | 1200 |
| e2e | 1401 | `test/e2e/baseline-filter.spec.ts` | 1000 |
| unit | 1399 | `test/bench-compare.test.ts` | 1200 |
| unit | 1258 | `test/ci.test.ts` | 1200 |
| unit | 1243 | `test/featureless-messages-s8.test.ts` | 1200 |
| e2e | 1223 | `test/e2e/incident.spec.ts` | 1000 |
| src | 1118 | `src/display-path.ts` | 900 |
| src | 1062 | `src/input/legacy.ts` | 900 |
| e2e | 1008 | `test/e2e/slowest.spec.ts` | 1000 |
| src | 970 | `src/report/model.ts` | 900 |

Relevant ADRs: ADR 0001 (hybrid report engine), ADR 0002 (single package,
ESM, Node 22), ADR 0004 (normalize to Messages, one renderer), ADR 0005
(server-rendered shell), ADR 0006 (inline attachments), ADR 0007 (optional
PDF engine). None of these decisions changes; this change only reorganizes
how the same modules and tests are laid out, split and budgeted.

## Goals / Non-Goals

**Goals:**

- Make code health and dependency approval explicit, agent-readable rules
  (`AGENTS.md`, `CONTRIBUTING.md`) with a small guard test.
- Enforce the deterministic physical-line ratchet and root-entry rule in
  `npm run hygiene`, with shrinking allowlists pinned to exact counts.
- Move helpers to `test/helpers/`, split concern-mixed helper/test files, move
  all 197 unit tests into domain folders mirroring `src/`, split the four
  oversized e2e specs, and consolidate duplicate render byte pins.
- Apply the bounded internal `src/` cleanup (`B-051`, `B-079`, `B-081`,
  `B-082`, `B-084` dedupe, Playwright seam split, leaf dedupe, conservative
  internal moves) while keeping every observable output byte-identical.
- Re-pin the internal declaration manifest, dist/tarball counts and bundle
  ceilings once, with evidence.

**Non-Goals:**

- No behavior, CLI, markup, CSS, catalog, schema (`schemaVersion` stays 2),
  client/baseline script or public declaration change.
- No split of `src/display-path.ts`, `src/input/legacy.ts` or
  `src/render/report-client.ts`; no new files under `src/render/`.
- No change to `test/fixtures/**` paths/content, `playwright.config.ts`
  `testDir`/`testMatch`, `knip.json` recursive globs or the public package
  exports; no new dependency; no version bump/tag/stage/publish.
- No migration of `test/release-workflow.test.ts` onto the shared workflow
  helpers (audit slice B1): it is 788 lines (below hard 1200) and stays an
  independent scanner; deferring keeps the security surface unchanged.

## Data flow and byte invariants

Input path to the single self-contained HTML is unchanged:

```
input files
  → detect/load (src/input/load.ts, detect.ts, files.ts)
  → adapters: legacy.ts / playwright.ts / junit.ts / messages.ts
      (Playwright parser split into playwright/{types,validate,paths,attachments,plan}.ts
       behind the same src/input/playwright.ts entry; non-protocol skip/retry
       marks stay in src/report/attempt-diagnostics.ts)
  → Messages envelopes → sanitize.ts → indexRun (src/report/index-run.ts)
  → buildReportModel (src/report/model.ts + src/report/types.ts + facts.ts)
     and summarizeIndex (src/summary.ts + facts.ts) share facts
  → render chunks/HTML (src/render/*, unchanged module set) / CLI execute
     (src/cli/plan.ts + options.ts + execute.ts) → one HTML file
```

Invariants checked before and after every slice:

- `dist/index.d.ts` SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
  `dist/compat/cucumber-html-reporter.d.ts`
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
  `dist/compat/cucumber-html-reporter.d.cts`
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- Built CLI report SHA-256 on `test/fixtures/legacy/happy.json` with
  `--title Characterization`: `b4418979...` (`EXPECTED_REPORT_SHA256`).
- `CLIENT_SCRIPT` SHA-256 `68d10a20...` (17,492 B), `REPORT_CSS` SHA-256
  `45e90718...`, `BASELINE_SCRIPT`/`BASELINE_CSS` bytes unchanged;
  `src/render/report-client.ts`, `scripts/baseline-client.ts`,
  `src/render/styles.ts`, `src/render/report.ts`, `scenarios.ts`,
  `incident.ts` markup output unchanged.
- All 21 characterization/chunk-option full-document hashes, the summary
  minus-example hash, both golden HTML files, and summary/CI/email/history/
  manifest hashes in `render-incident-html.test.ts` unchanged.
- Runtime bundle byte drift from pure moves/splits is allowed only within the
  B-088 stop rule: each bundle `<= floor(oldSize * 1.02)`:
  `dist/cli.js` <= 505,807 B (old 495,890), `dist/index.js` <= 430,518 B
  (old 422,077), `dist/compat/cucumber-html-reporter.js` <= 19,069 B (old
  18,696), `.cjs` <= 306 B (old 300). After evidence, `parity:update`
  re-baselines `preChangeBytes` to the new measured size and ceiling to
  `floor(new * 1.02)`; any breach is diagnosed/shrunk, never waved through.

## Decisions

### 1. Governance rules and dependency approval

- `AGENTS.md` gains a "Code health and test layout" section stating KISS,
  DRY, SOLID, YAGNI; "split by seam, not by line count"; deep modules with
  small honest interfaces and no thin pass-through wrapper files; the
  thresholds are review/budget signals enforced by the ratchet, never an
  excuse to add pass-through files; test layout (`test/` domain folders
  mirroring `src/`, helpers in `test/helpers/`, `test/fixtures/` frozen,
  `test/e2e/` under Playwright `testDir` with flat files or subfolders
  allowed, helper `.ts` under `test/e2e/` counts as helper); and the
  dependency-approval rule.
- Dependency rule (both `AGENTS.md` and `CONTRIBUTING.md`): every **new**
  runtime or dev dependency package name requires explicit maintainer
  approval recorded in the OpenSpec change plus a written alternatives
  analysis. Existing dependencies keep tracking current stable through the
  currency policy/Dependabot; compatible updates that keep the package name
  set unchanged are not new dependencies. Guard: extend
  `test/tooling/tooling-config.test.ts` (or `report-surfaces.test.ts`) to pin
  the exact sorted runtime, peer and dev dependency name sets so a new package
  name fails `npm run check`; runtime/peer sets are already pinned in
  `report-surfaces.test.ts`, add the dev name-set pin. Doc tests in
  `tooling-config.test.ts` assert the AGENTS/CONTRIBUTING strings.
- Alternatives rejected: leaving the rule only in a review checklist (no
  agent-readable contract); pinning only runtime deps (dev deps also enter the
  supply chain and bundle pipeline).

### 2. Deterministic size ratchet

**Physical line formula (exact):**

```js
function countLines(text) {
  if (text.length === 0) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}
```

This equals `wc -l`-style physical lines for LF/CRLF files with a trailing
newline and counts an unterminated final line; empty files are 0.

**Thresholds (physical lines):**

| Scope | Soft (advisory) | Hard (fails hygiene) |
| --- | ---: | ---: |
| `src/**/*.ts`, `src/**/*.cts` (production) | 600 | 900 |
| `test/**/*.test.ts` outside `test/e2e/` and `test/helpers/` | 800 | 1200 |
| `test/e2e/**/*.spec.ts` | 600 | 1000 |
| helpers: `test/helpers/**/*.ts` and any other `.ts` under `test/` that is not `*.test.ts`/`*.spec.ts` (including `test/e2e/helpers.ts` and new e2e helper modules) | 400 | 600 |

Soft limits are advisory review signals documented in `AGENTS.md`; hygiene
never fails on soft alone. `test/fixtures/**` is exempt from both rules.
Generated sources with the `// Generated ... Do not edit.` header are exempt:
`src/render/client-bundle.ts`, `src/i18n/catalogs.ts`,
`src/render/styles.ts`; locale JSON (`src/i18n/locales/*.json`) and
lockfiles are also exempt (JSON/lockfiles are outside the `.ts` line scope and
lockfiles are explicitly listed in the spec).

**Root-entry rule:**

- Tracked files directly under `src/` or `test/` must appear in a committed
  root allowlist. An allowlist entry that no longer exists as a tracked root
  file fails (the root allowlist only shrinks).
- Initial root allowlist (installed in Slice 1 at `848e458`): all 25 current
  `src/` root files and all 214 current `test/` root files (197 unit tests +
  17 helpers), generated mechanically from `git ls-files`.
- Final `src/` root allowlist (20):
  `artifacts.ts` is moved, leaving public/API entries `index.ts`, `cli.ts`,
  `version.ts`, `summary.ts`, `baseline.ts`, `history.ts`, `ci.ts`, `email.ts`,
  `pdf.ts`, `run.ts`, `stream.ts`, `options.ts`; approved shared leaves
  `attachment.ts`, `text.ts`, `validation.ts`, `path-identity.ts`, `output.ts`,
  `sidecar.ts`, `loaded-run.ts`; and deferred `display-path.ts`.
- Final `test/` root allowlist: **empty** (0 files at root; only the folders
  `attachment/`, `baseline/`, `ci/`, `cli/`, `compat/`, `docs/`, `email/`,
  `history/`, `i18n/`, `input/`, `pdf/`, `render/`, `report/`, `summary/`,
  `tooling/`, `e2e/`, `fixtures/`, `helpers/`).

**Over-limit allowlist (only shrinks, exact pin):**

A committed data file `scripts/size-ratchet-allowlist.json` holds
`rootEntries: { src: [...], test: [...] }` and
`overLimit: [{ path, maxLines }]`. Rules enforced by hygiene:

1. Any tracked in-scope file over its hard limit that is not in `overLimit`
   fails with file, current lines, hard limit and threshold class.
2. Every `overLimit` path must be tracked, still over its hard limit, and its
   current physical lines must equal `maxLines` exactly. Growing by +1 fails;
   shrinking fails until the pin is lowered (`maxLines` may only decrease);
   dropping to/below hard fails until the entry is removed. `maxLines` must
   exceed the hard limit.
3. Duplicate/unknown allowlist entries fail.
4. A file exactly at its hard limit passes; soft+1 at/below hard passes with
   no failure.

Implementation: pure module `scripts/size-ratchet.mjs` exporting
`LINE_LIMITS`, `countLines`, `evaluateSizeRatchet({ files, readFile, allowlist })`
(returns findings and advisory summary), imported by `scripts/check-hygiene.mjs`
with the existing `git ls-files` list and `readFileSync`. Keep
`FORBIDDEN_TOOL_DIRS` in `scripts/release-housekeeping.mjs` untouched so
`check-hygiene.mjs` and `release-housekeeping.test.ts` stay compatible. Add
`singleton`/summary output like `ratchet: ok (N files checked, K allowlisted,
M over soft)`; exit code stays 0 on a clean tree.

Dedicated tests `test/tooling/size-ratchet.test.ts` use synthetic file maps
for ISTQB boundary/branch coverage: soft-1/soft/soft+1/H-1/H/H+1 per class;
line formula (LF/CRLF/no trailing newline/empty); root additions and stale
root entries; allowlist growth (+1), shrink without lowering, under-hard
stale entry, valid pin; generated/fixture exemptions; and an integration check
running `node scripts/check-hygiene.mjs` on the real tree (exit 0) plus the
allowlist JSON invariants.

**Initial over-limit allowlist at Slice 1 (22 entries, exact current lines):**
the 22 files in the Context table above (including `workflow-config-helpers.ts`
at 1692). Slices must remove entries as files are split/refactored and lower
pins if any allowlisted file shrinks.

**Final allowlist after all planned work (14 entries):**

| Path | Pinned lines | Hard |
| --- | ---: | ---: |
| `src/display-path.ts` | 1118 | 900 |
| `src/input/legacy.ts` | 1062 | 900 |
| `test/input/playwright.test.ts` | 2191 | 1200 |
| `test/summary/summary-details.test.ts` | 2177 | 1200 |
| `test/report/display-uri-hardening-s9.test.ts` | 2069 | 1200 |
| `test/input/parser-properties-s22.test.ts` | 2053 | 1200 |
| `test/tooling/scorecard-workflow.test.ts` | 1981 | 1200 |
| `test/tooling/visual-gallery-s27.test.ts` | 1788 | 1200 |
| `test/report/model.test.ts` | 1665 | 1200 |
| `test/cli/cli-execute.test.ts` | 1503 | 1200 |
| `test/tooling/tooling-config.test.ts` | 1451 | 1200 |
| `test/tooling/bench-compare.test.ts` | 1399 | 1200 |
| `test/ci/ci.test.ts` | 1258 | 1200 |
| `test/input/featureless-messages-s8.test.ts` | 1243 | 1200 |

Removed during implementation (splits/refactors): `src/input/playwright.ts`
(A2 split), `src/report/model.ts` (A1 facts/types extraction), four e2e specs
(split), `test/workflow-config-helpers.ts` (concern split into 5 workflow
helper modules) and `test/workflow-config.test.ts` (split into 6 focused
workflow test files). Recommendation rationale: splitting
`workflow-config.test.ts` (3,601 lines) is high value because it pairs with
the helper split and is the largest security-policy suite; the remaining 12
unit tests above stay on the shrinking allowlist with exact pins so they
cannot grow and must split/shrink on their next touch. Splitting all 12 would
broaden scope and risk silent assertion drift.

### 3. Test layout, helper and e2e consolidation

**Target domain folders and full unit mapping (sum 197):**

| Target folder | Count | Files (from `test/` root; `.test.ts` omitted) |
| --- | ---: | --- |
| `test/attachment/` | 3 | `attachment`, `attachment-diagnostics`, `attachment-roots` |
| `test/baseline/` | 7 | `baseline-lists`, `baseline-matcher`, `baseline-reader`, `baseline-s4-edges`, `baseline-s4-script-scanner`, `baseline-summary`, `sidecar-reader` |
| `test/ci/` | 8 | `ci`, `ci-baseline`, `ci-baseline-lists`, `ci-generic`, `ci-labels-s6`, `ci-markdown-details`, `ci-s3-extra`, `ci-source-annotations` |
| `test/cli/` | 38 | `capabilities`, `cli`, `cli-artifacts`, `cli-attachment-roots`, `cli-baseline`, `cli-ci`, `cli-details`, `cli-edge`, `cli-email`, `cli-equivalence`, `cli-execute`, `cli-gate`, `cli-history`, `cli-history-window`, `cli-index`, `cli-index-paths`, `cli-locale`, `cli-output-scan`, `cli-pdf`, `cli-plan`, `cli-plan-options`, `cli-plan-paths`, `cli-size-warning`, `cli-static`, `display-uri-cli-s9`, `email-errors-cli-s16`, `email-limit-cli-s15`, `featureless-messages-cli-s8`, `logo-bounded-read-s7`, `logo-cli-s7`, `logo-handle-extra-s7`, `logo-read-handle-s7`, `logo-svg-scanner-s7`, `pdf-format-cli-s17`, `pdf-header-cli-s18`, `playwright-grouping-cli-s13`, `report-chunks-cli`, `slowest-cli-s14` |
| `test/compat/` | 6 | `compat`, `compat-attachment-roots`, `compat-attachments`, `compat-cjs`, `compat-ignore-bad-handle-s23`, `compat-sidecar` |
| `test/docs/` | 15 | `agent-interface-docs`, `baseline-docs`, `ci-history-s6-docs`, `ci-s3-docs`, `display-uri-docs-s9`, `email-errors-docs-s16`, `email-limit-docs-s15`, `featureless-messages-docs-s8`, `final-attempt-docs-s19`, `gate-docs`, `index-docs`, `pdf-format-docs-s17`, `pdf-header-docs-s18`, `playwright-grouping-docs-s13`, `slowest-docs-s14` |
| `test/email/` | 4 | `email`, `email-catalog`, `email-errors-s16`, `email-limit-s15` |
| `test/history/` | 4 | `history`, `history-error-detail-s23`, `history-revision-s6`, `history-window` |
| `test/i18n/` | 2 | `i18n`, `i18n-catalog` |
| `test/input/` | 26 | `behave-producers`, `boundaries`, `featureless-messages-s8`, `host-parity-fixes`, `input-detect`, `input-handle-read-s23`, `input-resolve-scan`, `inputs`, `junit`, `junit-producers`, `legacy`, `legacy-jvm`, `legacy-ruby`, `legacy-version`, `messages-producers`, `messages-retry-evidence`, `parser-properties-s22`, `path-identity`, `playwright`, `playwright-attachment-roots`, `playwright-grouping-s13`, `playwright-retry-evidence`, `playwright-source-line`, `root-pattern-redos-s28`, `s28-legacy-shapes`, `sanitize` |
| `test/pdf/` | 3 | `pdf`, `pdf-format-s17`, `pdf-header-s18` |
| `test/render/` | 53 | `ansi`, `ansi-stripping`, `client-bundle`, `client-i18n`, `csp-inline-script-s21`, `dom-contract`, `flaky-visibility`, `incident-collapse-s25`, `incident-filter-s24`, `loaded-run`, `metadata-links`, `parameters`, `render-attachments`, `render-baseline`, `render-baseline-filter`, `render-baseline-lists`, `render-characterization`, `render-chunks`, `render-counts`, `render-diagnostics`, `render-empty-run`, `render-feature-matrix`, `render-golden`, `render-hooks`, `render-incident`, `render-incident-html`, `render-locale`, `render-locale-css`, `render-main-landmark`, `render-markdown`, `render-modules`, `render-numbers`, `render-open-state`, `render-outlines`, `render-preset`, `render-print`, `render-report`, `render-retry-evidence`, `render-rules`, `render-seam`, `render-source-strip`, `render-static`, `render-tags`, `render-trends`, `render-triage`, `search`, `size-diagnostics`, `slowest-s14`, `smoke`, `stream`, `styles`, `third-party-notice`, `ui-audit-s26` |
| `test/report/` | 13 | `display-uri-extra-s9`, `display-uri-hardening-s9`, `display-uri-perf-s9`, `display-uri-s9`, `display-uri-utf8-s9`, `final-attempt-s19`, `model`, `model-summary-cross-check`, `output-chunks`, `parity-metadata`, `report-status`, `s28-ci-url-parity`, `s28-definition-source` |
| `test/summary/` | 2 | `summary`, `summary-details` |
| `test/tooling/` | 13 | `bench-ansi`, `bench-compare`, `build-parity`, `package-manifest`, `package-pdf`, `release-housekeeping`, `release-workflow`, `report-surfaces`, `s28-dependency-pins`, `scorecard-workflow`, `tooling-config`, `visual-gallery-s27`, `workflow-config` |

`test/helpers/` receives the 17 root helper `.ts` files:
`ansi-payload.ts` (15), `attachments.ts` (126), `baseline-helpers.ts` (391),
`baseline-s4-helpers.ts` (134), `chunk-fixtures.ts` (229),
`ci-s3-fixtures.ts` (228), `details-fixtures.ts` (320),
`display-uri-perf-child-s9.ts` (140), `featureless-messages-helpers.ts` (128),
`fixtures.ts` (27), `fs-probes.ts` (78), `fs-snapshot.ts` (27),
`logo-child.ts` (89), `render-helpers.ts` (209),
`render-incident-fixtures.ts` (302), `retry-reports.ts` (149) and
`workflow-config-helpers.ts` (1692, split below). `test/e2e/helpers.ts` stays
at `test/e2e/` (Playwright `testMatch: '**/*.spec.ts'` does not collect it;
it counts as a helper at 400/600, currently 509 lines so it must not grow).

**Deterministic codemod rule (instead of a `repo-root` wrapper):**

`git mv` keeps history. A temporary Node codemod script (not committed) holds
the old→new file map for test files, helper files and moved `src` modules.
For every moved file it resolves each relative specifier
(`import ... from '...'`, `export ... from '...'`, dynamic import) and each
relative URL expression (`new URL('...', import.meta.url)`,
`fileURLToPath(new URL('...', import.meta.url))`, including template literals
with a static `../` prefix such as `` `../src/${name}.ts` ``) against the old
file directory, maps the resolved target through the `src`/helper move map,
and re-relativizes from the new directory with POSIX separators and the same
`.js` extension. It fails hard on an unresolved target or a non-existent
resolved file. Root-path pushes (`new URL('..')`, `new URL('../docs/...')`,
`new URL('./fixtures/...')`) fall out of the same resolution. Literal
repo-relative strings and config pins are updated explicitly in the same
slice:

- `package.json` `i18n:check` → `vitest run test/i18n/i18n-catalog.test.ts`.
- `test/tooling-config.test.ts` (moved to `test/tooling/`): inline
  suppression map paths (moved test paths), the `i18n:check` pin, the missing
  probe path (`test/tooling/__tolkira_missing_probe__.test.ts` or unchanged
  missing path; it only asserts non-zero "No test files found") and the smoke
  probe path `test/render/smoke.test.ts`.
- `.oxlintrc.json` has no file path pins (only `test/**` glob and inline
  suppressions in files); no change expected unless lint finds a new need.
- `vitest.config.ts` includes `test/**/*.test.ts` and `knip.json` entries
  `test/**/*.test.ts` / `test/e2e/**/*.spec.ts` and project `test/**/*.ts`
  are already recursive; confirm unchanged in tooling-config tests.
- `playwright.config.ts` stays `testDir: './test/e2e'`, `testMatch:
  '**/*.spec.ts'`; e2e specs stay at `test/e2e/` flat so `./helpers.js` and
  `../fixtures/...` relative paths remain stable. E2E specs importing moved
  helpers (`../fixtures.js`, `../attachments.js`, `../details-fixtures.js`,
  `../render-incident-fixtures.js`, `../featureless-messages-helpers.js`,
  `../ansi-payload.js`) are rewritten to `../helpers/...`.
- `test/helpers/fixtures.ts` computes `fixturesRoot = new URL('../fixtures/',
  import.meta.url)`; `test/helpers/workflow/*.ts` compute
  `new URL('../../..', import.meta.url)` for repo root.

**Workflow helper split (`test/helpers/workflow-helpers.ts` → 5 modules):**

The YAML parser core stays `yaml` 2.9.1 `parseDocument` with duplicate-key,
anchor/alias, merge-key and raw-line comment checks; no parser rewrite. A
4-module split would put ~760 scanner lines in one file (over helper hard
600), so split by dependency DAG into five modules (all <=600 hard):

| Module | Responsibility / exported names | Approx. lines |
| --- | --- | --- |
| `workflow/source.ts` | repo/workflow readers, text/line helpers, shared types, violation formatting: `readText`, `splitLines`, `workflowsDir`, `workflowSources`, `requireWorkflow`, `isPinnedUse`, `formatViolation`, `WorkflowSource`, `WorkflowRule`, `WorkflowViolation`, `WorkflowJob`, `TriggerInfo`, permission types | ~250 |
| `workflow/yaml.ts` | `parseDocument` wrapper (duplicate-key/anchor/merge rejection) and line/offset/raw/key helpers (`parseWorkflow` internal, `lineOfNode`, `rawLine`, `explicitKeyLineOf`, `scalarText`, `keyTextOf`, `isBlockScalar`, plus scalar/uses scanning helpers) | ~340 |
| `workflow/scan.ts` | node walk, map/sequence scanning, permission block building, step/job extraction (`scanMapNode`, `scanSequenceNode`, `walkNode`, `buildPermissionBlock`, `stepInfoFromMap`, `extractSteps`, `extractJobs`) | ~535 |
| `workflow/queries.ts` | `parseJobs`, `workflowKeys`, `topPermissionBlock`, `jobPermissionBlock`, `permissionMap`, `parseTriggers`, `parseConcurrency`, `actionUses`, `actionNames` | ~260 |
| `workflow/policy.ts` | `hasPinnedAction`, `isApprovedWrite`, `jobPermissionBlockOf`, `scanWorkflow` | ~435 |

Imports flow only `source ← yaml ← scan ← queries ← policy` (and yaml ←
queries), no cycles. `test/tooling/workflow-config*.test.ts` and
`test/tooling/scorecard-workflow.test.ts` import from the specific module (no
barrel/pass-through file). `test/helpers/workflow/samples.ts` (<=400 target)
holds the shared scanner sample fixture (`fixtureFile`, `compliantWorkflow`)
used by the split scanner suites.

**`test/workflow-config.test.ts` split (3,601 → 6 files under
`test/tooling/`):** every test title, fixture and assertion is preserved
(verify title multiset and `it(`/`expect(` counts before/after; file-level
assertion inventory recorded in tasks).

| Target file | Source lines (top-level describes) | Approx. lines |
| --- | --- | ---: |
| `workflow-config.test.ts` | 1–423: action pins, checkout credentials, release artifact, npm token isolation, workflow lint job, quoted tarball path, dependabot, release cache, CI pack dir, contract across all workflows | ~425 |
| `workflow-config-scanner.test.ts` | 424–1026: scanner base policy and drift context | ~605 |
| `workflow-config-scanner-shapes.test.ts` | 1027–1907: YAML shape, quotes, anchors, block scalars, explicit keys | ~880 |
| `workflow-config-scanner-secrets.test.ts` | 1908–2868: secrets, flow mappings, directives, invalid syntax | ~960 |
| `workflow-config-codeql.test.ts` | 2869–3151: CodeQL advanced configuration | ~285 |
| `workflow-config-attestation.test.ts` | 3152–3601: release attestation scope | ~450 |

**E2E splits (flat files in `test/e2e/`; all <=1000 hard; target <=600 soft
where possible):**

| Original (lines) | Target files | Fixture partition / shared helper |
| --- | --- | --- |
| `ui-audit-s26.spec.ts` (1982) | `ui-audit-s26-search.spec.ts` (search/URL-state/cleanup/static: tests using whitespace, whitespaceStatic, germanWhitespace, tagReport, capReport), `ui-audit-s26-deeplink.spec.ts` (focus/incident hash/filter/back/hashchange: tests using deepReport, baselineReport), `ui-audit-s26-deeplink-reveal.spec.ts` (rich attachment/reveal/hostile/overflow local-report tests) | Extract run builders, constants and shared URL/filter/scroll helpers into `test/e2e/ui-audit-s26-helpers.ts` (helper <=600 hard, target <=400 soft). Each spec's `beforeAll` builds only its fixture subset; deepReport is built in the deeplink and reveal files only if the reveal tests need it (prefer self-contained local input there to avoid a second copy). |
| `baseline-filter.spec.ts` (1401) | `baseline-filter.spec.ts` (filter rows/UI/URL/keyboard/responsive/print/German + static describe), `baseline-filter-incident.spec.ts` (incident panel interaction tests) | Extract `legacyRun`/run data/`writeBaseline`/DOM helpers into `test/e2e/baseline-filter-helpers.ts` (helper <=600). Main/sameBaseline reports built in both files (one extra small build); other 8 reports built once in the core file. |
| `incident.spec.ts` (1223) | `incident.spec.ts` (panel render, row link, copy, collapse scoping, static/print, German, dark, wrap, plural, no-evidence), `incident-toggle.spec.ts` (toggle keyboard/labels/static+JS, hash/deep links/reload, filters, expand-all, clipboard+lightbox) | Extract incident run builders and `writeIncident`/`report`/toggle helpers into `test/e2e/incident-helpers.ts` (<=600). Each file builds only its subset (main/german/static/evidence shared by 2 files; filtered/long/longSeven only where used). |
| `slowest.spec.ts` (1008) | `slowest.spec.ts` (top three/full rows/hostile/German/plural/print/no-flag/empty/skipped), `slowest-filters.spec.ts` (shared filters/change filter/no-scripting/static/baseline/print-hidden/feature style) | Extract `slowestList`/`panelSection`/`pageOverflow`/`collapse`/`slowestFeatureStyle` into `test/e2e/slowest-helpers.ts` (<=400). Baseline reports built only in the filter file. |

E2E verification: before and after, `npx playwright test --list` must report
870 tests with the same sorted title multiset (definitions unchanged; files
38→43); run the browser suite on all three engines and record wall clock plus
sum of per-test durations on the same machine/worker count; investigate any
increase above 20% (the `performance.spec.ts` budgets remain the hard guard).

**Config pins and source-reading tests:**

- `test/input/root-pattern-redos-s28.test.ts` reads
  `../src/input/playwright/paths.ts` (same `escapeRegExp`/`rootPattern`
  source names, linear loop unchanged).
- `test/input/path-identity.test.ts` checks
  `importedNames('src/input/playwright/attachments.ts', '../path-identity.js')`
  contains `isContained` and that file does not define `isInside`; the
  `src/cli/plan.ts` samePath import assertion stays valid because `planCli`
  remains there.
- `test/render/render-modules.test.ts` reads `src/render/`; no module is added
  there, so the exact layer/foundation set and `html.ts` <101 / `report.ts`
  <801 checks stay green; its `../src/render/` URL is re-relativized.

**B-084 canonical full-document table and asset-pin dedupe:**

- `test/render/render-characterization.test.ts` becomes the one canonical
  full-document hash table: keep its 9 fixture rows, summary minus-example and
  two-run Trends hashes; absorb the 10 `CHUNK_OPTION_MATRIX` option rows (3
  static, 7 non-static). `test/helpers/chunk-fixtures.ts` keeps only option
  cases (`CHUNK_OPTION_CASES`: name/fixture/static/locale/baseline/history,
  no `sha256`); the canonical test asserts every case has exactly one pinned
  row and no extra rows. `test/render/render-chunks.test.ts` and
  `test/render/report-chunks-cli.test.ts` keep all chunk/CLI byte-equality
  assertions (`chunks.join('') === expected`, CLI bytes equal rendered/
  expected, byte lengths, CSP/surrogate checks) and drop only the duplicated
  `row.sha256` assertion now owned by the canonical table.
- `test/render/render-golden.test.ts` keeps readable golden HTML snapshots
  (`test/fixtures/render-golden/*.html` unchanged).
- `test/render/render-incident-html.test.ts` keeps targeted feature/artifact
  pins (summary/CI/email/manifest/history hashes) and static mode checks.
- New `test/helpers/asset-pins.ts` exports `CLIENT_SCRIPT_SHA256`
  (`68d10a20...`) and `REPORT_CSS_SHA256` (`45e90718...`). `render-baseline-
  filter.test.ts`, `slowest-s14.test.ts` and `render-incident-html.test.ts`
  import these shared literals and keep their own sha256 assertions; no
  assertion matcher is weakened. Rule: all other unique full-document pins
  stay where they are; only true duplicate literals move.

### 4. `src/` internal refactors, splits and moves

Public/API modules and shared leaves stay at the `src/` root (final allowlist
above). Internal-only root modules moved (5, conservative high-value set):

| From | To | Importers updated |
| --- | --- | --- |
| `src/result-message.ts` | `src/report/result-message.ts` | `report/model.ts`, `summary.ts` |
| `src/artifacts.ts` | `src/report/artifacts.ts` | `cli/execute.ts`, 7 tests (codemod + map) |
| `src/attempt-diagnostics.ts` | `src/report/attempt-diagnostics.ts` | `input/playwright*`, `render/scenarios.ts`, `report/model.ts`, 4 tests |
| `src/capabilities.ts` | `src/cli/capabilities.ts` | `cli.ts`, `agent-interface-docs.test.ts` |
| `src/warnings.ts` | `src/cli/warnings.ts` | `cli/capabilities.ts`, `cli/args.ts`, `cli/execute.ts`, `compat/cucumber-html-reporter.ts`, `capabilities.test.ts`, `cli-execute.test.ts` |

Deliberately kept at root (shared cross-domain leaves; moving gives no value
and churns many consumers): `attachment.ts`, `text.ts`, `validation.ts`,
`path-identity.ts`, `output.ts`, `sidecar.ts` (its source-path test requires
`baseline.ts`/`history.ts` to import `./sidecar.js`), `loaded-run.ts` (adding
it to `src/render/` would break `render-modules.test.ts`'s exact module set),
`display-path.ts` (deferred; `dist/display-path.d.ts` is pinned by
`display-uri-hardening-s9.test.ts` and `summary.ts` re-exports `displayUri`).

**A1 — shared report facts and types (`B-051`):**

- New `src/report/facts.ts` (<=600 soft) exports `StatusCounts`,
  `statusOf(value)` (lowercase, guard, else `unknown`), `durationMs`,
  `finiteDuration`, `scenarioStatus(results)` (`unknown` when empty),
  `emptyStatusCounts()`, `countStatus(counts, status)` (`total += 1` and
  `counts[status] += 1`), and
  `outlineCoordinate({ examplesIndex, exampleIndex })` returning
  `#${examplesIndex + 1}.${exampleIndex + 1}`. `summary.ts` re-exports
  `StatusCounts` so `src/index.ts` and `dist/index.d.ts` bytes stay identical;
  `summary.ts` keeps exported public functions/types and uses the shared
  helpers (~597 lines, under 600 soft).
- New `src/report/types.ts` (<=400 target) holds the report model data
  interfaces (`ReportAttachment`, `ReportStep`, `ReportHook`, `ReportRunHook`,
  `ReportOutline`, `ReportBackground`, `ReportRule`, `ReportEarlierAttempt`,
  `ReportScenario`, `ReportFeature`, `ReportCounts`, `ReportCi`,
  `ReportEnvironment`, `ReportModel`) importing `StatusCounts` from
  `facts.ts`, `AttachmentKind`/`AttachmentTextFormat` from `../attachment.js`,
  `BaselineChange` from `../baseline.js`, `SkippedAttachment` from
  `./attempt-diagnostics.js` and `ReportStatus` from `./status.js`. Update
  `src/render/*.ts` and test type imports to `../report/types.js` (no
  pass-through re-export from `model.ts`). `model.ts` keeps only
  `buildReportModel` (~730 lines, below 900 hard).
- Use `outlineCoordinate` in `index-run.ts` `exampleCoordinateFor`,
  `render/format.ts` (line label), `render/incident.ts` (copy data attribute)
  and `render/scenarios.ts` (two labels); output bytes proven by the
  characterization/golden/parity tests. No new file under `src/render/`.

**A2 — Playwright adapter split (`src/input/playwright.ts`, 1,870 lines):**

Keep `src/input/playwright.ts` as the stable entry exporting
`parsePlaywrightJson`, `PlaywrightJsonOptions` and `PlaywrightParseResult`
(so `input/load.ts`, `input/detect.ts` and 11 tests keep their specifier).
New internal modules under `src/input/playwright/`:

| Module | Contents (from current lines) | Approx. lines |
| --- | --- | ---: |
| `types.ts` | raw Playwright interfaces, exported options/result types, plan types, shared constants (`FAILED_STATUSES`, `KNOWN_ANNOTATIONS`) | ~200 |
| `validate.ts` | validation helpers and validators (lines ~205–539): `isObject`, `invalid`, optional/array helpers, `validateError/Step/Attachment/Output/Result/Annotation/Test/Spec/Suite` | ~350 |
| `paths.ts` | timestamp/location helpers, `stripTrailingTags`, `fileUri`/`relativeFile`, `locationText`, `ABSOLUTE_LOCAL_PATH`, `escapeRegExp`, `rootPattern`, `scrubPaths`, `locationAlreadyPresent`, `errorText`, `resultErrorText`, `flattenSteps`, `statusOf`, status constants, `canonicalSteps`, `attemptSteps`, `imageAttachmentsOf` (lines ~540–890) | ~360 |
| `attachments.ts` | `displayAttachmentName`, `isNonLocalPath`, `readAttachment`, `resolveAttachmentPath`, `playwrightMediaType`, `addInlineAttachmentBytes`, `attachmentsForResult`, `readRetryEvidence`, `planRetryEvidence` (lines ~892–1226) | ~340 |
| `plan.ts` | `group`, `ruleFor`, `scenarioPlan`, `collectScenarios`, `addErrorFeature`, `featureDocument` (lines ~1228–1645) | ~430 |
| `playwright.ts` (entry) | `parsePlaywrightJson` orchestration and envelope emission (lines ~1647–1870) plus re-exported option/result types | ~265 |

All modules stay below 600 soft (no allowlist entry). Preserve exact
attachment root containment (`isContained` from `path-identity`, imported in
`attachments.ts`), skip/retry evidence markers, budget order ("final
attachments win 100 MB; one earlier image after all final reads"), exact
error strings and envelope order. `test/input/root-pattern-redos-s28.test.ts`
points at `playwright/paths.ts`; `test/input/path-identity.test.ts` points at
`playwright/attachments.ts`.

**A3 — CLI options and executor lean pass (`B-079`):**

- Move `CliOptions`, `CliOptionsResult`, `CliFailure`, `fail`, `fromError` and
  `planOptions` (with its parse imports) from `src/cli/plan.ts` to new
  `src/cli/options.ts`; `plan.ts` keeps `CliOutputKind`,
  `CliConfirmationKind`, `CliPlan`, `CliAction`, `CliPlanResult`, `planCli`
  (~315 lines) and imports `planOptions`/failure helpers from `./options.js`.
  Update `test/cli/cli-plan-options.test.ts`, `test/cli/cli-attachment-
  roots.test.ts` and `test/cli/cli-index-paths.test.ts` to import
  `planOptions`/`CliOptionsResult` from `../src/cli/options.js` (keep
  `planCli`/`CliPlan` from `plan.js`).
- `src/cli/execute.ts`: replace the five write wrappers with one helper
  preserving every exact message and `cause`: `Cannot write <label> to
  <file>[(code)]` where labels are `report`, `PDF`, `email`, `CI output`,
  `manifest` (manifest intentionally has no `(code)` suffix today — preserve
  exactly), `index`; email keeps render-then-write; PDF keeps its render-error
  catch (`Cannot render PDF for ...: ...`) before writing bytes. Merge the
  duplicated summary/generate manifest artifact loops into
  `fileArtifactsFor(plan, ciText, generatedHistory, extras)` and a single
  `writeManifestFor(plan, summary, skippedAttachments, artifacts, gate)`;
  keep artifact order identical (report, PDF, email, history, ci-markdown,
  index; index output adds manifest last) and manifest JSON bytes identical.
  `indexArtifactsFor` reuses the base helper.
- `CliPlan` field findings (verified by grep over `src/` and `test/`):
  `json` and `writes` have **no production reader** in `src/` (`execute.ts`
  reads `stdout.machine`, `stdout.confirmations`, file fields and `exitCodes`;
  `cli.ts` reads only the action), but both are asserted as the plan's typed
  internal contract: `json` appears in the full `toEqual` plan-shape
  assertions in `cli-plan.test.ts`; `writes` appears in 16+ assertions
  (`cli-plan.test.ts` full-shape + write-order describes, `cli-plan-paths.
  test.ts`, `cli-index-paths.test.ts`, `cli-execute.test.ts` plan builders and
  the `writes.filter` manifest check). **Decision: keep both fields** rather
  than deleting an explicitly tested write-order contract and rewriting ~30
  test fixtures; note this in the closure record. `mode`, `metadata`,
  `maxSizeMb`, `static`, `exitCodes`, `stdout` all have production readers.

**A4 — small type and dedupe cleanups (byte-identical):**

- `B-081`: type `STATUS_CLASSES` as `Record<ReportStatus, string>` in
  `src/render/trends.ts`, keep the `?? 'unknown'` lookup fallback, and
  correct the stale line-17 comment (scroll padding now lives in the shared
  inline client script). Type/comment only; render bytes unchanged.
- `B-082`: unexport `REPORT_STATUS_SET` in `src/report/status.ts` and add a
  JSDoc one-liner to the private set. It is internal (not exported from
  `src/index.ts`); update `test/report/report-status.test.ts` to stop
  importing it and keep black-box guard coverage (every canonical status
  accepted, same non-members rejected, `REPORT_STATUSES` exact unique seven)
  plus add an assertion that the canonical tuple has no duplicates.
- Remove the shallow `positiveLine` pass-through (`src/report/model.ts`
  export): `model.ts` uses `positiveInteger` directly from `validation.ts`;
  `src/render/format.ts` imports `positiveInteger` from `../validation.js`
  for its two line computations (same undefined/number behavior).
- Share `firstLine(message)` in existing `src/text.ts`
  (`message.split(/\r?\n/)[0]?.trim() ?? ''`): `render/incident.ts` uses it
  unchanged; `render/triage.ts` replaces its inline first-line/trim
  expression with `firstLine(reasonMessage).slice(0, 120)` plus the same
  length check (identical output; HTML byte tests prove it). No new module
  and no render-module-set change.
- Share the identical inclusive `isRecord` guard (`typeof value === 'object'
  && value !== null`) by exporting it from `src/validation.ts` and importing
  it in `src/baseline.ts`, `src/history.ts` and `src/render/trends.ts`.
  `src/input/legacy.ts` keeps its own array-excluding guard
  (`!Array.isArray(value)`) untouched; `test/parser-properties-s22.test.ts`'s
  local helper stays test-local.

Seam constraints: keep module paths/exports of `src/render/report.ts`,
`details.ts`, `trends.ts` (and `renderReportView`/`renderAnalysisView`/
`renderTrendsView`) because `test/render/render-chunks.test.ts` uses
`vi.mock('../src/render/report.js', { spy: true })` etc.; no `src/render/`
file additions.

### 5. Parity, manifest and declaration re-pin (one final slice)

New internal files add exactly 8 declarations:
`src/report/facts.ts`, `src/report/types.ts` (A1), `src/cli/options.ts` (A3),
and `src/input/playwright/{types,validate,paths,attachments,plan}.ts` (A2);
the five internal moves do not change the declaration count. Expected counts:

- declarations 74 → **82** (81 `.d.ts` + 1 `.d.cts`), `distEntries` 81 → **89**
  (82 declarations + 4 JS bundles + 3 maps), `tarballEntries` 97 → **105**
  (19 root/docs + 86 dist); zero packed `.map`.
- Public declaration hashes and `report.sha256` stay exactly as above.
- Run `npm run build`, then
  `npm run parity:update -- "--baseline=structure ratchet over 0.9.1 on 0.9.0 release baseline 2b57000"`.
  `test/build-parity.test.ts:180-181` still requires the baseline string to
  contain `2b57000` and `0.9.0`; both tokens are present. `parity:update`
  updates `declarationHashes`, `declarationManifest.sha256`, `distEntries`,
  `tarballEntries`, `declarationCount`, `publicDeclarationHashes` (assert
  unchanged), bundle `preChangeBytes`/`ceilingBytes` (new measured sizes) and
  report hash (assert `b4418979...`).
- Update pins in: `test/tooling/build-parity.test.ts` (`81→89`,
  `97→105`, `78→86`, `74→82`, `73→81` `.d.ts`, new
  `EXPECTED_MANIFEST_SHA256`, `expectedPreChangeBytes` measured sizes);
  `test/compat/compat-cjs.test.ts` (`97→105`, `78→86`);
  `test/tooling/package-manifest.test.ts` (clean list `78→86`, `97→105`,
  rename test title); `test/report/display-uri-hardening-s9.test.ts`
  (`74→82`, `81→89`, `97→105`, new manifest-hash prefix, new bundle ceilings;
  `dist/display-path.d.ts` hash prefix `24047463` unchanged because
  `display-path.ts` is untouched and has no imports); `test/tooling/
  package-pdf.test.ts` / `report-surfaces.test.ts` unchanged unless their
  built-declaration checks depend on counts (they pin public hashes only).
- Bundle evidence: record old sizes (495,890 / 422,077 / 18,696 / 300) vs new
  measured sizes and ceilings; pre/post five-run build wall-time medians;
  all JS bundle sizes must stay within old + 2% before `parity:update`
  re-baselines; if any exceeds, diagnose and shrink before proceeding.
- Tarball size: record packed bytes; the default housekeeping baseline
  416,596 B with 10% limit (~458 kB) is expected to hold for ~8 small
  declarations; only use `--baseline-bytes` if a documented reason exists,
  never silently.
- `test/smoke.test.ts` stays on version `0.9.1`; `dist/version.d.ts` unchanged.

### 6. Documentation and comments

- `AGENTS.md`: new code-health/test-layout/dependency-approval rules.
- `CONTRIBUTING.md`: mirror new-dependency approval + alternatives alongside
  the existing currency/Dependabot section; update moved test paths
  (`test/build-parity.test.ts` → `test/tooling/build-parity.test.ts`, workflow
  test paths → `test/tooling/...`).
- `docs/ARCHITECTURE.md`: update module tree (report/facts, report/types,
  playwright split modules, cli/options, moved internal modules), test layout
  and file-size table, moved test path references, note the canonical
  characterization table. Keep every doc-test-asserted feature description
  intact (run doc tests).
- `docs/BACKLOG.md`: closure notes for `B-051`, `B-079`, `B-081`, `B-082`,
  `B-084`; keep the 2026-12-23 governance/structure decisions; record the
  shrinking allowlist and that remaining over-hard tests split on next touch.
  Update B-057 ledger if maintained notes require the structure slice status.
- Update stale comments naming moved paths (e.g.
  `scripts/update-build-parity.mjs`, `test/tooling-config.test.ts` source
  refs); no changes to `docs/AGENT-INTERFACE.md`, README, llms.txt or
  GLOSSARY unless a grep finds a moved internal path (none found for packed
  docs at proposal time).
- Do not touch `openspec/specs/**` directly; the capability deltas in this
  change are applied by archive. Existing tests do not read
  `openspec/changes/codebase-structure-ratchet/` (verified grep in tasks).

## Risks / Trade-offs

- **[Codemod misses a path depth or template URL]** → codemod resolves every
  relative specifier/URL against the old file and fails hard if the resolved
  target is missing; verification uses `npm run typecheck`, `npm run lint`,
  `npm run test`, plus a grep that moved unit tests under `test/<dir>/` use
  `../../src/` and moved helpers use `../../src/` or `../../../src/` as
  applicable. Known tricky patterns: 28 files with `new URL('../...',
  import.meta.url)` (53 reads), 17 `repoRoot` declarations, 7 `readDoc` and 6
  `readText` helpers, and the template literal in `sidecar-reader.test.ts`.
- **[Moved internal modules change declaration paths/manifest and tarball
  entry count]** → intentional and specified: public declarations pinned
  byte-identical; internal manifest/count pins re-pinned once via
  `parity:update`; tarball count 97→105 declared in spec delta and tests;
  zero `.map` preserved.
- **[Bundle byte drift from renames/splits]** → 2% stop rule (old ceilings
  above) fires before `parity:update`; diagnose symbol rename cascade, never
  weaken tests; re-baseline only after evidence.
- **[E2E split duplicates report builds and raises runtime]** → partition
  tests and `beforeAll` fixtures per file as designed; shared helper modules
  avoid duplicated logic; measure wall clock and per-test sum on the same
  host/workers before and after with the >20% investigation rule; if a
  duplicated expensive fixture is material, move its builder to the shared
  helper and cache only if measured needed.
- **[Splitting security/e2e/byte tests silently drops coverage]** → require
  Playwright collected total 870 and title multiset parity; count unit test
  titles and `it(`/`expect(` inventory before/after each split; canonical
  table coverage assertion (all 10 option cases exactly once); blind reviewer
  checks moved assertions.
- **[Allowlist forgets to shrink or pins drift on allowlisted files]** →
  hygiene fails on stale root entries, stale over-hard entries, exact-line
  mismatch and growth; each slice updates `scripts/size-ratchet-allowlist.json`
  in the same commit as the move/split/shrink. Allowlisted files touched by
  later slices (e.g. `tooling-config.test.ts`) must not grow by even one line.
- **[Generated or golden files accidentally edited/reformatted]** → formatter
  scope and `test/fixtures/**` stay untouched; generated headers exempt;
  golden hashes asserted.
- **[`test/render-modules.test.ts` layer set or `vi.mock` spy paths break]** →
  no new render module, moved render functions stay in their existing files;
  A4 additions live in `src/text.ts` and `src/report/facts.ts`.
- **[Doc tests depend on `ARCHITECTURE.md`/`CONTRIBUTING.md` wording]** →
  edit docs additively, keep required statements, run full `npm run check`
  including doc tests; `hygiene` absolute-path scan also covers docs.
- **[CRLF checkout changes physical line counts]** → formula treats CRLF as
  one separator; LF checkout enforced; ratchet test covers CRLF and
  unterminated last line.
- **[Release version/parity tokens drift]** → version stays `0.9.1`; parity
  baseline string keeps `2b57000` and `0.9.0`; release version (0.9.2 patch
  vs 0.10.0 minor) is explicitly a maintainer decision at release approval.

## Migration Plan

Sequential slices only (shared files never edited concurrently): (1) ratchet
+ governance rules installed first by TDD-Red/implementer pair so later slices
cannot bypass it and the initial 22-entry over-limit allowlist + root
allowlists are committed; (2) `src/` refactors A1–A4 + internal moves with
byte-invariant checks; (3) helper moves/split + unit test domain moves +
codemod + config pins + workflow tests split; (4) e2e splits, B-084
consolidation and runtime/test-count evidence; (5) parity/manifest re-pin,
docs/comments, full gate, package check, housekeeping, blind reviews
(SCR/CR/DAR/STR/PCA/SEC), coordinator push only after green PIR/DXR and
maintainer spec approval. Rollback is per-commit `git revert`; no data or
report migration is needed because all observable bytes are unchanged. The
workflow-config split and helper split are separate commits so a revert keeps
the security suite intact at every commit.

## Open Questions

None blocking implementation. The next release version (`0.9.2` patch or
`0.10.0` minor) is intentionally left to the maintainer at release approval;
all implementation slices keep `package.json` at `0.9.1` and only re-pin the
parity baseline string containing the required `2b57000`/`0.9.0` tokens.
