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
  `npm run hygiene`, with upper-bound root allowlists and over-limit ceilings
  that may only shrink or be removed.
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
  mirroring `src/`, non-e2e helpers in `test/helpers/`, e2e-local helpers in
  `test/e2e/` including `test/e2e/helpers.ts` and e2e `*-helpers.ts`, the
  total first-match ratchet precedence below, `test/fixtures/` frozen,
  `test/e2e/` under Playwright `testDir` with flat files or subfolders
  allowed); and the dependency-approval rule.
- Dependency rule (both `AGENTS.md` and `CONTRIBUTING.md`): every **new**
  runtime or dev dependency package name requires explicit maintainer
  approval recorded in the OpenSpec change plus a written alternatives
  analysis. Existing dependencies keep tracking current stable through the
  currency policy/Dependabot; compatible updates that keep the package name
  set unchanged are not new dependencies.
- Dependency guard is executable code, not a comment: a small pure
  `scripts/dependency-guard.mjs` exports `dependencyNameSets(pkg)` (sorted
  `dependencies`, `peerDependencies`, `optionalDependencies`, `devDependencies`
  name arrays) and `evaluateDependencyNames(pkg, approved)` returning findings.
  All new governance and dependency-set guard tests plus the
  AGENTS/CONTRIBUTING doc assertions go into the new
  `test/tooling/governance-rules.test.ts` (created in Slice 1): it pins the
  exact sorted runtime, peer, optional and dev name sets, calls
  `evaluateDependencyNames` on `package.json` (current passes) and on a
  synthetic copy with a new package name (must fail), and asserts the doc
  clauses. `test/tooling/report-surfaces.test.ts` keeps only its existing
  runtime/peer pins. `test/tooling-config.test.ts` is pinned at 1,451 lines and
  MUST NOT receive new doc tests or dependency guards.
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

**Threshold classification (total, first-match precedence):**

Scope is tracked `.ts`/`.cts` files under `src/` and tracked `.ts` files under
`test/`; every in-scope tracked file hits exactly one rule in this order:

1. **Exempt:** `test/fixtures/**`; generated sources
   `src/render/client-bundle.ts`, `src/i18n/catalogs.ts`,
   `src/render/styles.ts` (verified: `styles.ts` is 3 physical lines with the
   `// Generated ... Do not edit.` header; `client-bundle.ts` and `catalogs.ts`
   carry the same header); locale JSON `src/i18n/locales/*.json` and
   `package-lock.json` (outside the `.ts`/`.cts` scope, explicitly exempt).
2. **Unit bucket (800 soft / 1200 hard):** every tracked `*.test.ts` anywhere
   under `test/`, including `test/` root before Slice 3 and any `*.test.ts`
   placed under `test/e2e/` (Vitest `include: ['test/**/*.test.ts']` collects
   subfolders; Playwright `testMatch: '**/*.spec.ts'` does not collect it).
3. **E2E bucket (600 soft / 1000 hard):** every tracked `*.spec.ts` under
   `test/e2e/`.
4. **Helper bucket (400 soft / 600 hard):** every remaining tracked `.ts` under
   `test/` — `test/helpers/**`, `test/e2e/helpers.ts`, e2e-local
   `test/e2e/*-helpers.ts`, root helper `.ts` files before Slice 3, and any
   stray `*.spec.ts` outside `test/e2e/`.
5. **Source bucket (600 soft / 900 hard):** every remaining tracked `.ts`/`.cts`
   under `src/` (generated files already matched rule 1).

| Class | Match | Soft (advisory) | Hard (fails hygiene) |
| --- | --- | ---: | ---: |
| Exempt | rule 1 | — | — |
| Unit | rule 2 | 800 | 1200 |
| E2E | rule 3 | 600 | 1000 |
| Helper | rule 4 | 400 | 600 |
| Source | rule 5 | 600 | 900 |

Soft limits are advisory review signals documented in `AGENTS.md`; hygiene
never fails on soft alone. A file exactly at its hard limit passes; soft+1 at or
below hard passes with no failure.

**Root-entry rule (allowed upper-bound sets):**

- `rootEntries.src` / `rootEntries.test` are **allowed upper-bound sets**: every
  tracked file directly under `src/` or `test/` must be listed in the matching
  set; an entry naming a path that is no longer a tracked root file is allowed
  and only reported in the advisory summary as a stale root entry to prune (so
  a `git mv` commit can update the set without a transient stale failure).
- Lists must be sorted lexicographically and duplicate-free; duplicates or
  unsorted lists fail hygiene with an actionable message.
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

**Over-limit allowlist (strict existence, ceiling pin, only shrinks):**

A committed data file `scripts/size-ratchet-allowlist.json` holds
`rootEntries: { src: [...], test: [...] }` and
`overLimit: [{ path, maxLines }]`. Rules enforced by hygiene:

1. Any tracked in-scope file over its hard limit that is not in `overLimit`
   fails with file, current lines, hard limit and threshold class.
2. Every `overLimit` entry must be unique, name a tracked in-scope file, have
   an integer `maxLines` greater than that file's hard limit, and name a file
   that is currently **over** its hard limit. A nonexistent/untracked path,
   duplicate entry, out-of-scope path (including exempt files), `maxLines <=
   hard`, or a file now at/below its hard limit fails as a stale/invalid entry
   with an actionable message (remove or lower it). The list must be sorted by
   `path`.
3. The file's current physical line count must satisfy `currentLines <=
   maxLines`. Growing above the pin fails (`actual 1452 exceeds pinned maxLines
   1451`, naming the file); shrinking below the pin is allowed so minor
   compaction never creates a false failure, and `maxLines` may be lowered at
   any time. Entries may only be removed or lowered, never added or raised:
   the dedicated ratchet test carries an `INITIAL_OVER_LIMIT_CEILINGS` snapshot
   of the initial 22 paths and pins and asserts every current entry is one of
   those paths with `maxLines <= initialMaxLines`.
4. A file exactly at its hard limit passes (and any `overLimit` entry for it
   fails as stale).

**Formatting and pin discipline (all slices):**

After running `oxfmt` on touched files in ANY slice, run `npm run hygiene` and
for EVERY file in `overLimit` verify its physical line count is `<= maxLines`.
If formatting pushed a pinned file above its pin (never raise `maxLines`!),
compact its imports or redundant blank lines (preserving test titles and
assertions) until the formatted line count is `<= maxLines`. Known wrap risks
to check explicitly: `test/input/playwright.test.ts` (pin 2,191) when its
`../../src/index.js` or moved `attempt-diagnostics.js` import wraps under
`oxfmt`, and `test/tooling/scorecard-workflow.test.ts` (pin 1,981) when the
workflow helper import splits into modules. Never bypass with
comments. Do not add new inline `oxlint-disable` comments in `src/` or `test/`
files covered by the inline suppression map in `test/tooling-config.test.ts`
(the pinned map array around lines 520–577 cannot grow while
`test/tooling-config.test.ts` is pinned at 1,451 lines); if a suppression seems
unavoidable, refactor the code to avoid it or update the map and re-pin
`test/tooling-config.test.ts` only if it still fits `<= 1,451` formatted lines
via compaction.

Implementation: pure module `scripts/size-ratchet.mjs` exporting
`LINE_LIMITS`, `countLines`, `evaluateSizeRatchet({ files, readFile, allowlist })`
(returns findings and advisory summary), imported by `scripts/check-hygiene.mjs`
with the existing `git ls-files` list and `readFileSync` (reading
`scripts/size-ratchet-allowlist.json`). Keep `FORBIDDEN_TOOL_DIRS` in
`scripts/release-housekeeping.mjs` untouched so `check-hygiene.mjs` and
`release-housekeeping.test.ts` stay compatible. Add summary output like
`ratchet: ok (N files checked, K allowlisted, M over soft)`; exit code stays 0
on a clean tree.

Dedicated tests `test/tooling/size-ratchet.test.ts` use synthetic file maps
for ISTQB boundary/branch coverage: soft-1/soft/soft+1/H-1/H/H+1 per class;
line formula (LF/CRLF/no trailing newline/empty); first-match precedence per
class (fixtures/generated/locale/lockfile exempt, `.test.ts` under
`test/e2e/` unit bucket, stray `.spec.ts` outside `test/e2e/` helper bucket);
root allowlist (unlisted root file fails, nonexistent root entry is advisory
non-fatal, duplicates/unsorted fail); overLimit valid pin, growth above
`maxLines`, shrink at/below pin passes, stale at/below hard fails,
untracked/nonexistent path fails, duplicate entries fail, out-of-scope/exempt
entries fail, `maxLines <= hard` fails; the `INITIAL_OVER_LIMIT_CEILINGS`
snapshot invariant; and an integration check running `node
scripts/check-hygiene.mjs` on the real tree (exit 0) plus structural allowlist
invariants (sorted, unique, in-scope) — it must NOT assert the initial
22-entry snapshot, because later slices shrink it.

**Initial over-limit allowlist at Slice 1 (22 entries, initial `maxLines`
ceilings equal to current physical lines):** the 22 files in the Context table
above (including `workflow-config-helpers.ts` at 1692). Slices must remove or
lower entries in the same commit as each split/refactor/shrink so
`npm run hygiene` is green after every commit: A1 removes `src/report/model.ts`
in 3.2; A2 removes `src/input/playwright.ts` in 3.4; 4.2 splits
`test/workflow-config.test.ts` (removing its 3,601 entry) and
`test/workflow-config-helpers.ts` (removing its 1,692 entry); 4.3 remaps the
12 remaining move-destination test paths; 5.2 updates the four e2e entries to
their post-extraction counts (removing `slowest.spec.ts` if at/below 1000);
5.3/5.4 remove the remaining e2e entries.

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

The pinned lines above are initial `maxLines` ceilings carried to the new
paths; they may be lowered (or kept at/below the initial ceiling) but never
raised. Removed during implementation (splits/refactors):
`src/input/playwright.ts` (A2 split, task 3.4), `src/report/model.ts` (A1
facts/types extraction, task 3.2), four e2e specs (split, tasks 5.2–5.4),
`test/workflow-config-helpers.ts` (concern split into 5 workflow helper
modules, task 4.2) and `test/workflow-config.test.ts` (split into 6 focused
workflow test files, task 4.2 before the helper split so the 3,601-line file
never absorbs multi-module imports). Recommendation rationale: splitting
`workflow-config.test.ts` (3,601 lines) is high value because it pairs with
the helper split and is the largest security-policy suite; the remaining 12
unit tests above stay on the shrinking allowlist with ceiling pins so they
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
at `test/e2e/`: e2e-local helpers (`test/e2e/helpers.ts` and the new
`test/e2e/*-helpers.ts` modules) live under `test/e2e/`, not `test/helpers/`,
and count as helpers at 400/600 (Playwright `testMatch: '**/*.spec.ts'` does
not collect them; `helpers.ts` is currently 509 lines and must stay `<= 600`
lines with no growth targeted).

The 197 root unit tests move to the mapped folders. Task 4.2 additionally
splits `test/workflow-config.test.ts` into six files placed directly under
`test/tooling/` (five net-new files, so `test/tooling/` ends with 18 unit test
files) and splits the workflow helper. Seven new contract test files are added
in their target folders across Slices 1–2 and are the exact intentional unit
title additions: `test/tooling/size-ratchet.test.ts`,
`test/tooling/governance-rules.test.ts`, `test/report/report-facts.test.ts`,
`test/input/playwright-split.test.ts`,
`test/cli/cli-options-execute.test.ts`,
`test/render/render-cleanups.test.ts` and
`test/tooling/module-layout.test.ts`.

**Deterministic codemod rule (instead of a `repo-root` wrapper):**

`git mv` keeps history. A temporary Node codemod script (not committed) holds
the old→new file map for test files, helper files and moved `src` modules. It
uses the installed `typescript` package (`ts.createSourceFile` AST — no new
dependency) to rewrite ONLY module-specifier positions on AST nodes:
`import ... from '...'`, `export ... from '...'`, literal `import('...')`
dynamic imports, `ts.ImportTypeNode` literals (`typeof import('...')`, also
inside generic type arguments like `vi.importActual<typeof import('...')>`),
and string-literal module arguments to `vi.mock`, `vi.doMock`, `vi.unmock`,
`vi.doUnmock`, `vi.importActual` and `vi.importMock` (32 relative mock
specifiers across 15 root tests — e.g. `vi.mock('../src/render/report.js',
{ spy: true })` in `test/render-chunks.test.ts` becomes
`'../../src/render/report.js'` once moved to `test/render/`). It never
regex-replaces across raw text, so import-like strings inside string or
template literals such as `test/compat-cjs.test.ts:301-307`
(`'./summary.js'`, `'./input/load.js'`) and `test/tooling-config.test.ts:1399`
(`'./measured.ts'`) are never touched.

Relative specifiers are resolved against the old file directory, mapped
through the `src`/helper move map, and re-relativized from the new directory
with POSIX separators and the same `.js` extension. `.js` specifiers resolve to
their `.ts`/`.tsx`/`.cts`/`index.ts` source twins on disk via
`ts.resolveModuleName` (tsconfig NodeNext resolution) or equivalent candidate
resolution — never fail a `.js` import just because no literal `.js` file
exists under `src/`. Genuinely unresolvable relative imports fail hard and
report file + specifier.

Path bases need explicit handling:

- `const repoRoot = fileURLToPath(new URL('..', import.meta.url))` in 12 root
  tests and in `test/workflow-config-helpers.ts` (plus
  `test/tooling-config.test.ts:15`, which also moves one level deeper): the
  URL base becomes `'../..'` (one extra `'..'`) in `test/<domain>/` and
  `test/helpers/`; the workflow modules `test/helpers/workflow/*.ts` compute
  `new URL('../../..', import.meta.url)` for repo root.
- `import.meta.dirname`: `test/s28-dependency-pins.test.ts:12`
  `path.resolve(import.meta.dirname, '..')` becomes
  `path.resolve(import.meta.dirname, '..', '..')` after moving to
  `test/tooling/`.
- `path.dirname(fileURLToPath(import.meta.url))`: `test/logo-child.ts:6-12`
  and `test/display-uri-perf-child-s9.ts:6-11` moving to `test/helpers/` add an
  extra `'..'` before `'src'` (`'..', '..', 'src', ...`).
- `new URL(..., import.meta.url)` static AND dynamic template paths, including
  multiline calls: compute the replacement by resolving the static literal
  prefix directory relative to the old file directory versus the new file
  directory and replacing the leading prefix — `'../src/...'` →
  `'../../src/...'`, `'./fixtures/...'` → `'../fixtures/...'` when moving from
  `test/` root into `test/<domain>/`, `` `../${relative}` `` →
  `` `../../${relative}` ``, `` `./fixtures/${x}` `` →
  `` `../fixtures/${x}` ``, `` `../src/${name}.ts` `` →
  `` `../../src/${name}.ts` ``. Never require `${...}` interpolated targets to
  exist on disk. Root-path pushes (`new URL('..')`, `new URL('../docs/...')`,
  `new URL('./fixtures/...')`) fall out of the same resolution.
- String-literal relative path arguments passed to `readFileSync`,
  `existsSync`, `readDoc` or `readText` helpers are rewritten by the same
  resolution when they point at a moved file; verify by running the full
  Vitest suite.
- Indirect fixture-path literals used through `new URL(var, import.meta.url)`
  must be rewritten at their literal definition too:
  `test/messages-producers.test.ts:15,20` (mapped to
  `test/input/messages-producers.test.ts`) stores object properties
  `path: './fixtures/messages/...'` later read via
  `new URL(fixture.path, import.meta.url)` — rewrite those object-property
  literals to `'../fixtures/messages/...'` when moving into `test/<domain>/`
  (or handle object-literal properties named `path` with relative
  `./fixtures/` or `./` values in the codemod), and verify with the full
  Vitest run.

Known scale (measured on the 197 root tests): 184/197 have relative imports;
102 use `new URL` with 241 expressions and 27 dynamic templates; 46 are
`new URL('./fixtures/...')`, 8 template-based fixture URLs, 12 `new URL('..')`
and 28 `new URL('../...')`. Literal repo-relative strings and config pins are
updated explicitly in task 4.3:

- `package.json` `i18n:check` → `vitest run test/i18n/i18n-catalog.test.ts`.
- `test/tooling-config.test.ts` (moved to `test/tooling/tooling-config.test.ts`):
  inline suppression map paths (moved test paths), the `i18n:check` pin, the
  missing probe path (unchanged `test/__tolkira_missing_probe__.test.ts`; it
  only asserts non-zero "No test files found"), and the smoke probe path:
  replace `test/smoke.test.ts` with `test/render/smoke.test.ts` AND rename the
  local `matched` variable to `hit` on lines 1367–1371 (`const hit = run(...)`,
  `hit.error`, `hit.status`, `output(hit)`) so the `oxfmt` line stays at 75
  columns / one line and the file stays at 1,451 lines. `repoRoot` changes to
  `new URL('../..', import.meta.url)`.
- `.oxlintrc.json` has no file path pins (only `test/**` glob and inline
  suppressions in files); no change expected unless lint finds a new need.
- `vitest.config.ts` includes `test/**/*.test.ts` (recursive; covers domain
  subfolders) and `knip.json` entries `test/**/*.test.ts` /
  `test/e2e/**/*.spec.ts` and project `test/**/*.ts` are already recursive;
  confirm unchanged in tooling-config tests.
- `playwright.config.ts` stays `testDir: './test/e2e'`, `testMatch:
  '**/*.spec.ts'`; e2e specs stay at `test/e2e/` flat so `./helpers.js` and
  `../fixtures/...` relative paths remain stable. E2E specs importing moved
  helpers (`../fixtures.js`, `../attachments.js`, `../details-fixtures.js`,
  `../render-incident-fixtures.js`, `../featureless-messages-helpers.js`,
  `../ansi-payload.js`) are rewritten to `../helpers/...`.
- `test/helpers/fixtures.ts` computes `fixturesRoot = new URL('../fixtures/',
  import.meta.url)`; helpers moving into `test/helpers/` rewrite
  `./fixtures/` URLs to `../fixtures/` and adjust repo-root bases; the moved
  helpers keep their existing exported names.

Formatting/pin rule from §2 applies here: after `oxfmt`, `npm run hygiene`
must pass with every allowlisted file `<= maxLines`; compact imports or
redundant blank lines instead of raising a pin.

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
`test/tooling/scorecard-workflow.test.ts` import from the specific modules (no
barrel/pass-through file). `test/helpers/workflow/samples.ts` (<=400 target)
holds the shared scanner sample fixture (`fixtureFile`, `compliantWorkflow`)
lifted out of the `describe('workflow contract scanner')` body and imported by
the three scanner files.

**Sequencing (no self-lock on pinned files):** task 4.2 runs (a) the
workflow-config test split first, while `workflow-config-helpers.ts` is still
one file, so the 3,601-line file never absorbs multi-module imports; then (b)
the helper split and importer updates. The six split test files are written
directly under `test/tooling/` (never at the root) and are all under 1200 hard
(approx. 425/605/880/960/285/450 lines), so their import growth is bounded by
hard limit only. `test/scorecard-workflow.test.ts` stays at the root until
4.3 and is pinned at 1,981; its imports change from one module to `source`,
`queries` and `policy` plus `type WorkflowJob` from `source`, which fits in
the same number of formatted lines as the current 20-line import block when
written as three imports; if `oxfmt` leaves it above 1,981 the implementer
compacts imports/blank lines per §2 without raising `maxLines`.

**`test/workflow-config.test.ts` split (3,601 → 6 files under
`test/tooling/`):** every test title, fixture and assertion is preserved
(verify sorted title multiset and `it(`/`expect(` counts before/after; the
source has 26 `it` blocks in lines 1–423, 46 in the single outer
`describe('workflow contract scanner')` spanning 424–2867, 17 in CodeQL
2869–3151 and 8 in attestation 3152–3601 — 97 `it` blocks total).

| Target file | Source lines (structure) | Approx. lines |
| --- | --- | ---: |
| `workflow-config.test.ts` | 1–423: 26 `it` blocks across action pins, checkout credentials, release artifact, npm token isolation, workflow lint job, quoted tarball path, dependabot, release cache, CI pack dir, contract across all workflows | ~425 |
| `workflow-config-scanner.test.ts` | 424–1026: first 13 `it` blocks of the outer `describe('workflow contract scanner')` (scanner base policy and drift context); reopens the describe | ~605 |
| `workflow-config-scanner-shapes.test.ts` | 1027–1907: next 14 `it` blocks (YAML shape, quotes, anchors, block scalars, explicit keys); reopens the describe | ~880 |
| `workflow-config-scanner-secrets.test.ts` | 1908–2867: remaining 19 `it` blocks (secrets, flow mappings, directives, invalid syntax); reopens the describe; line 2867 closes the original describe | ~960 |
| `workflow-config-codeql.test.ts` | 2869–3151: 17 `it` blocks, CodeQL advanced configuration | ~285 |
| `workflow-config-attestation.test.ts` | 3152–3601: 8 `it` blocks, release attestation scope | ~450 |

The three scanner files each reopen `describe('workflow contract scanner')`
with their `it` blocks (boundaries 1026/1027 and 1907/1908 are clean between-
`it` boundaries), so every full test title (describe chain + `it` title) is
preserved, and each imports `fixtureFile`/`compliantWorkflow` from
`test/helpers/workflow/samples.ts` (from `test/tooling/`:
`../helpers/workflow/samples.js`).

**E2E splits (flat files in `test/e2e/`; all <=1000 hard; target <=600 soft
where possible):**

| Original (lines) | Target files | Fixture partition / shared helper |
| --- | --- | --- |
| `ui-audit-s26.spec.ts` (1982) | `ui-audit-s26-search.spec.ts` (source lines 488–676 search/URL-state tests and 1809–1982 cleanup/static tests; `beforeAll` builds `whitespace`, `whitespaceStatic`, `germanWhitespace`, `tagReport`, `capReport`, `baselineReport`), `ui-audit-s26-deeplink.spec.ts` (lines 678–1335 focus/incident hash/filter/back/hashchange tests; `beforeAll` builds `deepReport`, `baselineReport`, `tagReport`), `ui-audit-s26-deeplink-reveal.spec.ts` (lines 1459–1558 and 1639–1769 rich-attachment/reveal/hostile/overflow/hash-preservation tests; `beforeAll` builds `deepReport`, `baselineReport`; lines 1459, 1504 and 1676 build local reports inline) | Extract run builders, constants and shared URL/filter/scroll helpers into `test/e2e/ui-audit-s26-helpers.ts` (helper <=600 hard, target <=400 soft). Verified fixture usage: test at 1558 needs `baselineReport`, test at 1901 (`cleans shared parameters...`) needs `baselineReport`, test at 909 (`clears a failed-only preset...`) needs `tagReport`, and tests at 1639/1736/1769 need `deepReport`. Each spec's `beforeAll` builds ONLY the fixtures its tests reference and its `afterAll` removes exactly those; no split spec references an unbuilt fixture. `deepReport` is built once in deeplink and once in reveal; `baselineReport` once in each of the three files (documented partition, checked by the runtime measurement). |
| `baseline-filter.spec.ts` (1401) | `baseline-filter.spec.ts` (filter rows/UI/URL/keyboard/responsive/print/German + static describe), `baseline-filter-incident.spec.ts` (incident panel interaction tests) | Extract `legacyRun`/run data/`writeBaseline`/DOM helpers into `test/e2e/baseline-filter-helpers.ts` (helper <=600). Main/sameBaseline reports built in both files (one extra small build); other 8 reports built once in the core file. Each `beforeAll` builds only fixtures referenced by its tests. |
| `incident.spec.ts` (1223) | `incident.spec.ts` (panel render, row link, copy, collapse scoping, static/print, German, dark, wrap, plural, no-evidence), `incident-toggle.spec.ts` (toggle keyboard/labels/static+JS, hash/deep links/reload, filters, expand-all, clipboard+lightbox) | Extract incident run builders and `writeIncident`/`report`/toggle helpers into `test/e2e/incident-helpers.ts` (<=600). Each file builds only its subset (main/german/static/evidence shared by 2 files; filtered/long/longSeven only where used). |
| `slowest.spec.ts` (1008) | `slowest.spec.ts` (top three/full rows/hostile/German/plural/print/no-flag/empty/skipped), `slowest-filters.spec.ts` (shared filters/change filter/no-scripting/static/baseline/print-hidden/feature style) | Extract `slowestList`/`panelSection`/`pageOverflow`/`collapse`/`slowestFeatureStyle` into `test/e2e/slowest-helpers.ts` (<=400). Baseline reports built only in the filter file. |

Target final count: 4 original specs → 9 split files, so 38 → **43** spec files
in `test/e2e/`. Each spec's `beforeAll` builds only fixtures referenced by its
tests (reviewed per file before commit); a full e2e wall-time regression above
20% on the same machine/workers stops the slice for the coordinator.

E2E verification: before and after, `npx playwright test --list --reporter=json`
is parsed to a sorted multiset of `[projectName, describeChain..., testTitle]`
(stripping `file:line:col`, since files and line numbers change on split) plus
per-project totals; the multiset must be identical (870 tests across 38 → 43
files), with any intentional title rename explicitly listed and mapped in
`gate-evidence.md`. A real three-engine run records per-project
passed/skipped/failed totals (verified Windows baseline: 870 tests in 38 files,
850 passed / 20 skipped), wall clock and sum of per-test durations on the same
machine/worker count; investigate any increase above 20% (the
`performance.spec.ts` budgets remain the hard guard; an unexplained >20%
regression stops the slice for the coordinator).

**Config pins and source-reading tests:**

- `test/root-pattern-redos-s28.test.ts` (Slice 2, still at the root) reads
  `new URL('../src/input/playwright/paths.ts', import.meta.url)`; after the
  4.3 move to `test/input/root-pattern-redos-s28.test.ts` the codemod rewrites
  it to `new URL('../../src/input/playwright/paths.ts', import.meta.url)` (same
  `escapeRegExp`/`rootPattern` source names, linear loop unchanged).
- `test/path-identity.test.ts` checks
  `importedNames('src/input/playwright/attachments.ts', '../../path-identity.js')`
  contains `isContained` and that file does not define `isInside` (the
  repo-relative path arguments do not change on move; the task 3.3 Red update
  asserts the exact `../../path-identity.js` specifier); the
  `src/cli/plan.ts` samePath import assertion stays valid because `planCli`
  remains there.
- `test/render-modules.test.ts` (Slice 2, still at the root) reads
  `new URL('../src/render/', import.meta.url)` and
  `new URL('../src/i18n/catalogs.ts', import.meta.url)`; after the 4.3 move to
  `test/render/render-modules.test.ts` the codemod rewrites them to
  `new URL('../../src/render/', import.meta.url)` and
  `new URL('../../src/i18n/catalogs.ts', import.meta.url)`. No module is added
  under `src/render/`, so the exact layer/foundation set and `html.ts` <101 /
  `report.ts` <801 checks stay green.

**B-084 canonical full-document table and asset-pin dedupe:**

- `test/render/render-characterization.test.ts` becomes the one canonical
  full-document hash table: keep its 9 fixture rows (`title:
  'Characterization'`), summary minus-example and two-run Trends hashes; absorb
  the 10 option rows (3 static, 7 non-static) rendered with the `'Chunk parity'`
  title and the option construction (`static`, `locale`, `history`,
  `baseline`) matching the former `CHUNK_OPTION_MATRIX` loop in
  `render-chunks.test.ts` — NOT the `'Characterization'` title. The canonical
  test asserts every option case has exactly one pinned row (completeness
  assertion) and no extra rows, plus the per-row hash assertion line: +2 static
  `expect(` lines in `render-characterization.test.ts`.
- `test/helpers/chunk-fixtures.ts` keeps only option cases renamed
  `CHUNK_OPTION_CASES` (`name`/`fixture`/`static`/`locale`/`baseline`/`history`,
  no `sha256`); both consumers are renamed from `CHUNK_OPTION_MATRIX` to
  `CHUNK_OPTION_CASES` at their post-move locations:
  `test/render/render-chunks.test.ts` and
  `test/cli/report-chunks-cli.test.ts` (mapping places
  `report-chunks-cli.test.ts` under `test/cli/`).
- `test/render/render-chunks.test.ts` and
  `test/cli/report-chunks-cli.test.ts` keep all chunk/CLI byte-equality
  assertions (`chunks.join('') === expected`, CLI bytes equal rendered/
  expected, byte lengths, CSP/surrogate checks) and drop only the 3 duplicated
  static `row.sha256` assertion lines now owned by the canonical table
  (`render-chunks.test.ts:176`; `report-chunks-cli.test.ts:109` and `:111`).
  Net static `expect(` inventory delta for B-084 is −1 line (+2 canonical,
  −3 duplicate); every other assertion stays.
- `test/render/render-golden.test.ts` keeps readable golden HTML snapshots
  (`test/fixtures/render-golden/*.html` unchanged).
- `test/render/render-incident-html.test.ts` keeps targeted feature/artifact
  pins (summary/CI/email/manifest/history hashes) and static mode checks.
- New `test/helpers/asset-pins.ts` exports `CLIENT_SCRIPT_SHA256`
  (`68d10a20...`) and `REPORT_CSS_SHA256` (`45e90718...`). After the 4.3 moves,
  `test/render/render-baseline-filter.test.ts`,
  `test/render/slowest-s14.test.ts` and
  `test/render/render-incident-html.test.ts` import these shared literals and
  keep their own sha256 assertions; no assertion matcher is weakened. Rule:
  all other unique full-document pins stay where they are; only true duplicate
  literals move.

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
  `'../attempt-diagnostics.js'` during Slice 2 (the diagnostics module is
  still at the `src/` root until task 3.10; that task re-relativizes this import
  to `'./attempt-diagnostics.js'`) and `ReportStatus` from `./status.js`. Update
  `src/render/*.ts` and test type imports to `../report/types.js` (no
  pass-through re-export from `model.ts`). `model.ts` keeps only
  `buildReportModel` (~730 lines, below 900 hard); task 3.2 removes
  `src/report/model.ts` from `overLimit` in the same commit before
  `npm run hygiene` (a stale entry at/below hard fails).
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
error strings and envelope order. In Slice 2 the root test
`test/root-pattern-redos-s28.test.ts` is updated to read
`../src/input/playwright/paths.ts` and root `test/path-identity.test.ts` asserts
`importedNames('src/input/playwright/attachments.ts', '../../path-identity.js')`
contains `isContained`; the 4.3 codemod re-relativizes the former to
`../../src/input/playwright/paths.ts` once the test moves to `test/input/`
(repo-relative `importedNames` arguments stay unchanged). Task 3.4 splits the
adapter and removes `src/input/playwright.ts` from `overLimit` in the same
commit before `npm run hygiene`; the new entry module is ~265 lines, well below
900.

**A3 — CLI options and executor lean pass (`B-079`):**

- Move `CliOptions`, `CliOptionsResult`, `CliFailure`, `fail`, `fromError` and
  `planOptions` (with its parse imports) from `src/cli/plan.ts` to new
  `src/cli/options.ts`. `options.ts` EXPORTS `CliOptions`, `CliOptionsResult`,
  `CliFailure`, `fail`, `fromError` and `planOptions`; because `planCli` keeps
  calling `fail`/`fromError` (`plan.ts` lines ~392+), `plan.ts` imports
  `{ planOptions, fail, fromError }` from `./options.js`. `options.ts` imports
  `resolveLocale` directly from `../render/i18n.js` (its only caller in
  `planOptions`, originally `plan.ts:240`; no duplicated locale logic) along
  with the parse/path helpers it already uses; `plan.ts` drops `resolveLocale`
  when unused. `plan.ts` keeps `CliOutputKind`, `CliConfirmationKind`,
  `CliPlan`, `CliAction`, `CliPlanResult`, `planCli` (~315 lines); `CliPlan`
  stays internal (not exported from `src/index.ts`).
- Only two tests import `planOptions`/`CliOptionsResult`:
  `test/cli-plan-options.test.ts` and `test/cli-attachment-roots.test.ts`
  (`test/cli-index-paths.test.ts` imports only `planCli` from `plan.js`; its
  `planOptions --index validation` text is only a describe title and it is NOT
  changed). In Slice 2 both files are still at the `test/` root and import
  `../src/cli/options.js` (keeping `planCli`/`CliPlan` from `../src/cli/plan.js`);
  the 4.3 codemod re-relativizes them to `../../src/cli/options.js` at
  `test/cli/`.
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
  `src/render/trends.ts`, keep the `?? 'unknown'` lookup fallback semantics,
  and correct the stale line-17 comment (scroll padding now lives in the shared
  inline client script). Type/comment only; render bytes unchanged. Because the
  lookup `status` is typed `ReportStatus`, type-aware `oxlint` may flag
  `?? 'unknown'` as unnecessary (`typescript/no-unnecessary-condition`); after
  `npm run typecheck` and `npm run lint`, if flagged replace the lookup with
  `Object.hasOwn(STATUS_CLASSES, status) ? STATUS_CLASSES[status] : 'unknown'`
  (identical runtime output, no inline suppression). Never add a new
  `oxlint-disable` comment: the suppression map in
  `test/tooling-config.test.ts` is pinned at 1,451 lines.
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
`vi.mock('../../src/render/report.js', { spy: true })` etc. after the move; no `src/render/`
file additions.

### 5. Parity, manifest and declaration re-pin (one final slice)

**Invariant contract (normative; no forced absolute counts):**

- Emitted declarations = the exact set emitted by a single
  `tsc -p tsconfig.build.json` pass and equal to the keys of
  `test/fixtures/build/parity.json` `declarationHashes`; `declarationCount`
  equals that set's size (`.d.ts` count = size minus the one `.d.cts` compat
  file).
- `parity.json.tarballEntries` = the actual entry list measured by
  `scripts/update-build-parity.mjs` from `npm pack --dry-run --json
  --ignore-scripts` in a temp destination (never from `statSync` globs); its
  `dist/` subset equals `distEntries` without `.map` and there are 0 packed
  `.map` entries. Local `dist/` `distEntries` = declarations + the 4 expected
  runtime JS bundles + the 3 expected `.js.map` files.
- `scripts/update-build-parity.mjs` writes `test/fixtures/build/parity.json`
  ONLY; it does NOT update test constants. Tests and tasks update constants
  from freshly measured `parity.json`, never the other way around.
- Public declaration hashes (`dist/index.d.ts` and both compat declarations)
  and `report.sha256` stay byte-identical to the pre-change values above.
- **Non-normative expected-inventory sanity estimate:** the planned 8 new
  internal modules (`facts.ts`, `types.ts`, `options.ts`,
  `playwright/{types,validate,paths,attachments,plan}.ts`) imply roughly 82
  declarations, 89 local `dist` files and 105 tarball entries. This is only a
  sanity estimate; tests derive expected values from freshly generated
  `parity.json` after confirming public hashes and `report.sha256` unchanged —
  never force a count. If measured values differ, accept the measured values
  (after confirming no unexpected file appeared) and record them in
  `gate-evidence.md`.

**Re-pin guard (mandatory before touching any constant):**

1. Run `npm run build`, then record from the current
   `test/fixtures/build/parity.json` the 3 `publicDeclarationHashes` values
   and `report.sha256` (`b4418979...`).
2. Run `npm run parity:update -- "--baseline=structure ratchet over 0.9.1 on
   0.9.0 release baseline 2b57000"`. The baseline string still contains the
   required `2b57000` and `0.9.0` tokens for `build-parity.test.ts`.
3. Programmatically diff the new `parity.json` against the recorded values and
   assert all 4 (3 public hashes + report SHA) are byte-identical to before.
   If any changed, STOP and report to the coordinator; do not overwrite
   `EXPECTED_PUBLIC_HASHES` or `EXPECTED_REPORT_SHA256`.
4. Only then update the derived test constants from the newly measured
   `parity.json`:
   - `test/tooling/build-parity.test.ts`: `EXPECTED_MANIFEST_SHA256` (new
     `declarationManifest.sha256`), `declarationCount`/`declarationHashes`/
     `distEntries`/`tarballEntries` lengths, non-map dist/tarball counts,
     `.d.ts` count assertion, `expectedPreChangeBytes` (new measured sizes) and
     ceilings (`floor(preChangeBytes * 1.02)`).
   - `test/compat/compat-cjs.test.ts`: packed/dist count assertions from the
     same measured values.
   - `test/tooling/package-manifest.test.ts`: the 12-file `distFiles` sample
     stays because none of its paths disappears (if any sample path disappears,
     replace it with an actual path from `parity.json` `distEntries`);
     rename the stale `97-entry` test title to `rejects packed source maps and accepts the map-free parity list`
     and replace hardcoded `78`/`97` length assertions with values derived from
     `parity.json` (`distEntries` filtered for `.map`, compared with
     `tarballEntries` without non-`dist` entries); exact count pins live in
     `build-parity.test.ts`.
   - `test/report/display-uri-hardening-s9.test.ts`: declaration/dist/tarball
     count assertions from the measured fixture, manifest prefix regex (today
     `/^d94aa702/`; replace with the first 8 hex characters of the new measured
     `declarationManifest.sha256`), and new bundle ceilings; keep
     `dist/display-path.d.ts` prefix `/^24047463/` and the three public hashes
     unchanged.
   - `test/tooling/package-pdf.test.ts` / `test/tooling/report-surfaces.test.ts`:
     unchanged unless their built-declaration checks depend on counts (they pin
     public hashes only).
   - Replace any broad `git grep "\b(97|74|81|78)\b"` with targeted greps
     limited to the four post-move pin files for exact old assertion patterns
     (`toHaveLength(81|97|78|74)`, `toBe(74|81|97|78)`, `78-entry`, `97-entry`,
     `^d94aa702`), so unrelated numbers such as CSS bytes or years are not
     noise.

**Evidence and bundle/tarball budgets:**

- Bundle evidence: record old sizes (495,890 / 422,077 / 18,696 / 300) vs new
  measured sizes and ceilings; pre/post five-run build wall-time medians (post
  <= 1.2× pre); all JS bundle sizes must stay within old `floor(size * 1.02)`
  before `parity:update` re-baselines; if any exceeds, diagnose and shrink
  before proceeding.
- Tarball size: record packed bytes under release-pinned npm 12.2.3 (and
  host-default npm smoke with its version if available); the default
  housekeeping baseline 416,596 B with 10% limit (~458 kB) is expected to hold
  for the small declaration additions; only use `--baseline-bytes` if a
  documented reason exists, never silently.
- `test/smoke.test.ts` moves to `test/render/smoke.test.ts` and stays on
  version `0.9.1`; `dist/version.d.ts` unchanged.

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
- `docs/BACKLOG.md`: current closure notes for `B-051`, `B-079`, `B-081`,
  `B-082`, `B-084`; keep the 2026-12-23 governance/structure decisions; record
  the shrinking allowlist and that remaining over-hard tests split on next
  touch. Update B-057 ledger if maintained notes require the structure slice
  status.
- Update stale comments/script references naming moved paths: e.g.
  `scripts/update-build-parity.mjs` line 5 `test/build-parity.test.ts` →
  `test/tooling/build-parity.test.ts`; `src/render/third-party-notice.ts:3`
  comment `test/third-party-notice.test.ts` → `test/render/third-party-notice.test.ts`
  (comment-only edit; tsdown strips comments, and the build/parity check still
  runs).
- Documentation scope: only current docs are rewritten — `docs/ARCHITECTURE.md`,
  `CONTRIBUTING.md`, `AGENTS.md`, current status/closure notes in
  `docs/BACKLOG.md`, and packed docs that name moved internal paths (check
  `docs/AGENT-INTERFACE.md`, README, llms.txt and GLOSSARY with a grep; none
  found for packed docs at proposal time). Historical entries in
  `docs/CHANGELOG.md`, `docs/research/**` and historical dated blocks of
  `docs/BACKLOG.md` / `docs/DROP-IN-VALIDATION.md` are NOT rewritten.
- Do not touch `openspec/specs/**` directly; the capability deltas in this
  change are applied by archive. Existing tests do not read
  `openspec/changes/codebase-structure-ratchet/` (verified grep in tasks).

## Risks / Trade-offs

- **[Codemod misses a path depth or template URL]** → the `typescript` AST
  codemod rewrites only real import/export declarations and literal dynamic
  imports (never raw-text regex, so string literals such as
  `test/compat-cjs.test.ts:301-307` and `test/tooling-config.test.ts:1399` are
  untouched), resolves `.js` specifiers to `.ts`/`.tsx`/`.cts`/`index.ts`
  twins, handles all path bases, and fails hard on a genuinely unresolved
  relative import (file + specifier). Measured scale on the 197 root tests:
  12 tests with `const repoRoot = fileURLToPath(new URL('..', ...))` plus the
  workflow helper, 184/197 with relative imports, 102 using `new URL` with 241
  expressions and 27 dynamic templates (46 `new URL('./fixtures/...')`, 8
  template fixture URLs, 12 `new URL('..')`, 28 `new URL('../...')`), plus
  `readDoc`/`readText` helpers, `import.meta.dirname` in
  `test/s28-dependency-pins.test.ts`, `path.dirname(fileURLToPath(import.meta.url))`
  in `test/logo-child.ts` and `test/display-uri-perf-child-s9.ts`, and template
  URLs such as `sidecar-reader.test.ts`. Verification immediately in 4.3 uses
  `npx tsc --noEmit`, `npm run lint`, `npm run format:check`, `npm run hygiene`,
  moved-directory grep checks for stale single-level bases, and the full
  Vitest suite.
- **[Moved internal modules change declaration paths/manifest and tarball
  entry set]** → intentional and invariant-governed: public declarations and
  `report.sha256` stay byte-identical; the measured declaration manifest,
  `declarationCount`, `distEntries` and `tarballEntries` re-pin once via
  `parity:update` after the 4-value byte-identity guard; tests derive counts
  from the freshly measured `parity.json` (the ~82/89/105 expectation is a
  non-normative sanity estimate only); zero `.map` preserved.
- **[Bundle byte drift from renames/splits]** → 2% stop rule (old ceilings
  above) fires before `parity:update`; diagnose symbol rename cascade, never
  weaken tests; re-baseline only after evidence.
- **[Line pins self-lock when `oxfmt` lengthens imports on allowlisted files]**
  → the format-pin rule (§2) holds every pinned file `<= maxLines` by compacting
  imports/blank lines, never by raising a pin; `workflow-config.test.ts` is
  split before its helper imports change; `scorecard-workflow.test.ts` imports
  are written as three compact module imports so its formatted count stays
  `<= 1,981`; `test/tooling-config.test.ts` stays at 1,451 lines and receives
  no new doc/dependency tests (they live in `governance-rules.test.ts`), with
  the smoke-probe `hit` rename keeping `test/render/smoke.test.ts` on one line.
- **[E2E split duplicates report builds and raises runtime]** → partition
  tests and `beforeAll` fixtures per file exactly as tabled; each `beforeAll`
  builds only fixtures referenced by its tests; shared helper modules avoid
  duplicated logic; measure wall clock and per-test sum on the same
  host/workers before and after with the >20% investigation rule (an
  unexplained >20% regression stops the slice for the coordinator); if a
  duplicated expensive fixture is material, move its builder to the shared
  helper and cache only if measured needed.
- **[Splitting security/e2e/byte tests silently drops coverage]** → Playwright
  `--list --reporter=json` yields the same project-qualified title multiset
  (870 runs in 38 → 43 files) and per-project totals; unit Vitest
  `--reporter=json` title multisets are compared before/after the 4.3 move and
  against the task 1.3 baseline plus exactly the 7 enumerated new test files;
  `it(`/`expect(` inventory is counted before/after each split; B-084 adds 2
  canonical static `expect(` lines and removes 3 duplicate `row.sha256` lines
  net −1; canonical table coverage assertion (all 10 option cases exactly
  once) uses the `'Chunk parity'` title/options; blind reviewer checks moved
  assertions.
- **[Allowlist forgets to shrink or pins drift on allowlisted files]** →
  hygiene fails on unlisted root files, nonexistent/untracked/duplicate/
  out-of-scope `overLimit` entries, entries whose file dropped to/below hard,
  `maxLines <= hard`, and growth above `maxLines`; stale root entries are
  advisory and root/overLimit lists must be sorted/unique. Each slice updates
  `scripts/size-ratchet-allowlist.json` in the same commit as the
  move/split/shrink (`model.ts` in 3.2, `playwright.ts` in 3.4,
  `workflow-config.test.ts` and `workflow-config-helpers.ts` in 4.2, the 12
  remaining moved unit tests in 4.3, the four e2e entries in 5.2 and removed
  ones in 5.3/5.4) and runs `npm run hygiene` after `oxfmt`. Allowlisted files
  touched by later slices must stay `<= maxLines`; pins may only be lowered,
  never raised, and the initial ceiling snapshot test prevents new entries.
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
allowlists are committed (Slice 1 `npm run check` is green); (2) `src/`
refactors A1–A4 + internal moves with byte-invariant checks (parity-pin suites
expected stale until Slice 5); (3) helper moves/split + workflow-config test
split in one ordered 4.2 subsequence (split test first while helpers are one
module, then split helpers and compact `scorecard-workflow.test.ts` imports),
then unit test domain moves + TS-AST codemod + config pins in 4.3; (4) e2e
splits, B-084 consolidation and runtime/test-count evidence; (5) parity/manifest
re-pin, docs/comments, full gate, package check, housekeeping, blind reviews,
coordinator push only after green PIR/DXR and maintainer spec approval.
Rollback is per-commit `git revert`; no data or report migration is needed
because all observable bytes are unchanged. The workflow-config test split and
helper split stay ordered inside 4.2 so the security suite remains intact at
every commit.

**DROP-IN validation:** the change touches an input adapter
(`src/input/playwright.ts`), the compat shim import
(`src/compat/cucumber-html-reporter.ts`) and report model/render modules, so
Slice 5 runs the five packed host rows for `docs/DROP-IN-VALIDATION.md` (or
re-uses the documented local pinned host input corpora in `%TEMP%` exactly as
the 0.9.1 pre-tag matrix did) against the five pinned hosts: Seed-Test
`ce2cad890bfda23f49cb9b2c47182f49df846f20`, `@cucumber/cucumber@13.3.0`,
`debs-obrien/playwright-movies-app`
`5d2cdf08e12a454132b6c86b3f72718d257ca460`, PetClinic
`500158f732419217507c7656904b8e6aa1bcc0d6`, and `cucumber-jvm-examples`
`f71480fba12239cc10c8d1a87fab69cfcf31686c`, comparing summary/static/default
outputs against the pre-change baseline build (committed `main` parent) for
byte identity. The gate record captures host/pin/result and packed tarball
bytes/SHA-256 under the release-pinned npm 12.2.3 (plus a host-default npm
smoke with its version and any variance if available; npm 10.8.2 is no longer
installed or required). If the maintainer pre-approves a written exception for
this pure non-behavior refactor AND the coordinator explicitly surfaces that
choice to the maintainer and receives explicit exception approval recorded in
`pir-dxr-evidence.md` (either at spec-approval card time in 1.2 or at latest
before 6.4 — task approval of the *option* alone is not exception approval),
a maintainer-approved byte-identity exception recorded in
`pir-dxr-evidence.md` is equally acceptable and recorded in
`gate-evidence.md`.

**Review set:** Slice 6 runs SCR, CR, DAR, STR, SEC, PCA and **PSA**
(`AGENTS.md`/`CONTRIBUTING.md` prompt/skill edits). CMP is explicitly not
triggered (zero user-facing report feature; report markup/CSS/client bytes
unchanged), MKT applies only before a public release, and UXR/ILA applicability
notes are recorded in `review-evidence.md`.

## Open Questions

None blocking implementation. The next release version (`0.9.2` patch or
`0.10.0` minor) is intentionally left to the maintainer at release approval;
all implementation slices keep `package.json` at `0.9.1` and only re-pin the
parity baseline string containing the required `2b57000`/`0.9.0` tokens.
