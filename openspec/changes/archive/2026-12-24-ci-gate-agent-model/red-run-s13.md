# TDD-Red record — S13 Playwright file-level grouping option

Date: 2026-12-22
Scope: task 13.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, CLI help, existing test assertion or generated artifact
was changed in this Red slice. Concurrent S22 worktree files
(`package.json`, `package-lock.json`, `test/parser-properties-s22.test.ts`) were
left untouched and are not part of this commit.

## Test-side files changed

New test/fixture files:

- `test/fixtures/playwright/file-grouping.json` — synthetic Playwright JSON
  fixture with one project across two files, the same file in two projects, an
  inherited suite file (root and nested describe), a no-project file, tags and
  source lines, and a run-level error.
- `test/fixtures/playwright/PROVENANCE.md` — documents the new fixture.
- `test/playwright-grouping-s13.test.ts` — adapter/API/summary/HTML/baseline
  acceptance and edge tests: default project byte identity, file-mode feature
  split, multi-project same file, inherited/explicit files, no-project fallback,
  describe rules, run errors, retry/tags/lines/details preservation,
  non-Playwright invariance, deterministic/collision-safe feature URIs,
  projectId fallback, absolute path de-homing, API validation before input read,
  stream/compat/type exclusion, same/cross-mode baseline identity.
- `test/playwright-grouping-cli-s13.test.ts` — CLI plan/validation (exact
  lowercase `project|file`, empty/missing/case/space/comma/number values exit 2
  before reads/writes, `=` form, usage/help/version/capabilities precedence),
  default-vs-project byte identity, file-mode report/JSON grouping, legacy
  no-op, and same/cross-mode CLI baseline comparison.
- `test/playwright-grouping-docs-s13.test.ts` — `--help` line pin and docs pins
  for `PLAYWRIGHT-JSON.md`, `AGENT-INTERFACE.md` and `ARCHITECTURE.md` including
  API/stream/compat boundaries and the same-grouping-mode/re-baseline migration
  note.
- `test/e2e/playwright-grouping.spec.ts` — browser fixture coverage for file
  mode features/rules/scenarios and default project grouping without the flag.

The fixture and tests contain no local paths, secrets or personal data.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/playwright-grouping-s13.test.ts \
  test/playwright-grouping-cli-s13.test.ts \
  test/playwright-grouping-docs-s13.test.ts \
  --reporter=json --outputFile=.tmp/s13-red.json
```

Result: 3 files, 22 tests: **20 failed**, 2 passed (guards), 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/playwright-grouping-s13.test.ts` | 12 | 2 | 14 |
| `test/playwright-grouping-cli-s13.test.ts` | 4 | 0 | 4 |
| `test/playwright-grouping-docs-s13.test.ts` | 4 | 0 | 4 |

Targeted browser Red run:

```text
npx playwright test test/e2e/playwright-grouping.spec.ts --project=chromium
```

Result: 2 tests, **2 failed** in `beforeAll` because
`--playwright-group-by` is an unknown option and `writeReport` exits 2.

Existing regression guard run (unmodified, all passing on this host):

```text
npx vitest run test/playwright.test.ts test/playwright-source-line.test.ts \
  test/playwright-retry-evidence.test.ts test/playwright-attachment-roots.test.ts \
  test/cli-plan.test.ts test/cli-plan-options.test.ts \
  test/cli-attachment-roots.test.ts test/summary.test.ts \
  test/baseline-summary.test.ts test/featureless-messages-docs-s8.test.ts \
  test/agent-interface-docs.test.ts --reporter=dot
# 11 files, 338 passed, 5 skipped
```

Other checks on this Red tree:

- `npx tsc --noEmit` — clean (boundary casts keep typecheck green while the
  option is absent; `@ts-expect-error` stream/render guards remain valid).
- `npx oxlint --type-aware --max-warnings=0` on the four new test files — clean.
- `npx oxfmt --check` on the four new test files — clean.
- `npm run hygiene` — run after staging this Red commit.

## Failing tests (expected vs actual)

### Adapter/API — `test/playwright-grouping-s13.test.ts` (12 failed, 2 passed)

Expected: `playwrightGrouping: 'file'` splits each project across its files with
`project › file` feature names, describe-only rules (file fallback), inherited
files, unchanged scenario fields/order, deterministic collision-safe feature
URIs, API validation naming the option, declaration on `BaselineRenderOptions`
only, and baseline identity tied to the chosen mode.

Actual: the option is ignored everywhere; default project grouping remains.

- `splits a multi-file project into project › file features in file mode` —
  expected 6 features; actual 4 (`chromium`, `firefox`, `noproject.spec.ts`,
  `Playwright`).
- `keeps one feature per project and file for the same file in two projects` —
  expected `chromium › shared.spec.ts` and `firefox › shared.spec.ts`; actual
  `chromium` and `firefox`.
- `inherits suite files and keeps explicit spec files in file mode` — expected
  nested inherited rule `nested describe` and project feature
  `chromium › b.spec.ts`; actual rule `a.spec.ts › nested describe` and feature
  `chromium`.
- `uses the file feature without a project and describe paths as rules` —
  expected `pays` feature `chromium › checkout.spec.ts` / rule
  `cart › payment`; actual feature `chromium` / rule
  `checkout.spec.ts › cart › payment`.
- `keeps run-level errors as the Playwright errors feature in both modes` —
  expected `chromium › sample-a.spec.ts` alongside the unchanged `Playwright`
  errors feature; actual no split feature.
- `keeps retry attempts, tags, lines and details unchanged in file mode` —
  expected feature `chromium › retry-evidence.spec.ts`; actual `chromium`.
- `keys feature URIs deterministically by project and file` — expected 4
  project+file feature URIs; actual 0 (all names lack ` › `).
- `uses projectId as the project part when projectName is absent` — expected
  `only-id › id.spec.ts`; actual `only-id`.
- `normalizes absolute spec files in file-mode feature names and URIs` —
  expected `chromium › nested/abs.spec.ts`; actual `chromium`.
- `validates playwrightGrouping on file APIs before reading inputs` — expected
  rejection naming `playwrightGrouping` before reading broken JSON; actual
  `Invalid JSON` from the ignored option.
- `declares playwrightGrouping on file options only and ignores it on stream
  and compat` — expected `BaselineRenderOptions` block to declare
  `playwrightGrouping?: 'project' | 'file'`; actual absent. (The stream/compat
  runtime checks and `@ts-expect-error` guards pass as guards.)
- `reflects the grouping mode in baseline identity and requires the same mode` —
  expected file-mode feature `chromium › sample-b.spec.ts`; actual `chromium`.

Passing guards:

- `keeps project mode bytes unchanged for absent, undefined and explicit
  project options` — absent/undefined/`project` generate/render/summarize bytes
  are equal and default features/rules stay unchanged.
- `applies file grouping only to Playwright inputs` — legacy JSON, Messages
  (including outlines) and JUnit bytes/summaries stay unchanged with the option.

### CLI — `test/playwright-grouping-cli-s13.test.ts` (4 failed, 0 passed)

Expected: `--playwright-group-by project|file` parses exactly, validates before
reads/writes with exit 2, threads to reports/summaries/baselines, and keeps
default bytes equal to explicit `project`.

Actual: `Unknown option '--playwright-group-by'` (exit 2 with usage) for every
valid use; help with the flag exits 2 instead of 0.

- `maps file to the plan and rejects invalid values before reads or writes`
- `keeps help and version precedence and rejects the flag with --capabilities`
- `keeps default project CLI bytes and changes only file-mode grouping`
- `threads file grouping into CLI baseline comparison`

### Docs/help — `test/playwright-grouping-docs-s13.test.ts` (4 failed, 0 passed)

Expected: `--help` lists `--playwright-group-by` with `project` and `file`;
`PLAYWRIGHT-JSON.md`, `AGENT-INTERFACE.md` and `ARCHITECTURE.md` document the
option, file grouping behavior, API/stream/compat boundaries and the
same-grouping-mode baseline migration.

Actual: help has no flag line and none of the three docs mention the option or
grouping-mode baseline migration.

- `lists --playwright-group-by with project and file in --help`
- `documents file grouping and the grouping-mode baseline migration in PLAYWRIGHT-JSON.md`
- `documents the file API option, exclusions and baseline mode in AGENT-INTERFACE.md`
- `documents the Playwright grouping option and baseline identity in ARCHITECTURE.md`

## Planned implementer touchpoints

- `src/options.ts` — add `playwrightGrouping?: 'project' | 'file'` to
  `BaselineRenderOptions` only (file APIs; not `RenderReportOptions`/stream or
  compat).
- `src/index.ts`, `src/run.ts` — validate `playwrightGrouping` before input
  resolution on `generateReport`, `renderReport`, `summarizeReport` with a clear
  error naming the option; thread it through `loadRun`/resolved run helpers.
- `src/input/load.ts` — forward the grouping option to `parsePlaywrightJson`
  for Playwright inputs only (non-Playwright inputs stay byte-identical).
- `src/input/playwright.ts` — implement `file` grouping: feature name
  `project › file` (else file), deterministic feature URI keyed by project+file
  (no-project file route unchanged from today), rules = describe path joined
  ` › ` falling back to file, inherited/explicit file handling, run errors stay
  `Playwright`/`playwright://…/errors`, scenario URI/line/tags/order unchanged,
  default `project` path byte-identical. Adapter tests pass
  `playwrightGrouping` on `PlaywrightJsonOptions` (via boundary cast) and use
  the normalized scenario file for feature names/URIs (absolute-path test).
- `src/cli/args.ts`, `src/cli/plan.ts`, `src/cli/execute.ts` — add
  `--playwright-group-by` string option; validate exact lowercase
  `project|file` before reads/writes (empty/missing/invalid/`=` form), keep
  absent plan property absent, set `playwrightGrouping` on `CliPlan` and pass
  to run/load; update `--help` usage line with `project`/`file`; keep
  capabilities rejection for combined options.
- `docs/PLAYWRIGHT-JSON.md`, `docs/AGENT-INTERFACE.md`,
  `docs/ARCHITECTURE.md` — document option behavior, file API/stream/compat
  boundaries, and baseline same-mode/re-baseline migration (pins in
  `test/playwright-grouping-docs-s13.test.ts`).
- `src/cli.ts` — add help line for `--playwright-group-by` with `project` and
  `file`.
- Build/declaration parity (`test/fixtures/build/parity.json`,
  `dist/options.d.ts` hash) will change when `BaselineRenderOptions` gains the
  option; re-pin deliberately in 13.2, not in this Red commit.

## Notes and ambiguities found in spec/design

- **Feature URI format:** design requires a deterministic feature URI keyed by
  project+file and keeps the no-project file route as today, but does not pin
  the exact project+file URI spelling. Tests assert uniqueness, determinism,
  input-order independence, collision safety for `a` + `b/c.spec.ts` vs `a/b` +
  `c.spec.ts`, no-project exact route `playwright://<id>/file/<file>`, and
  `playwright://<id>/errors` for run errors rather than a fixed encoding.
- **Internal adapter option name:** adapter tests call `parsePlaywrightJson`
  with `playwrightGrouping` (same name as the public option). If 13.2 prefers a
  different internal key, align the tests deliberately rather than weakening
  their feature-URI assertions.
- **CLI error wording:** tests require exit 2, `tolkira:` + usage on stderr,
  and the option name in the message; they do not pin exact prose beyond the
  option name and `Usage: tolkira`. `CliPlan.playwrightGrouping === 'file'` is
  asserted for the plan seam; explicit `project` only needs to behave
  identically to absence.
- **Baseline cross-mode identity:** run-level errors (`Playwright`) and
  no-project rows (`file` in both modes) keep the same feature identity across
  modes, so only project-derived rows mismatch when switching modes. Cross-mode
  tests expect `newFailures: 1`, `added: 5`, `stillFailing: 1`,
  `notInThisRun: 6`, `other: 1` on the fixture; same-mode expects zero
  new/added/notInThisRun and 2 still-failing + 6 other.
- **Outlines:** native Playwright JSON has no scenario outlines; the prompt's
  outline coverage is represented by Messages outline inputs staying unchanged
  with the option, plus Playwright retry/attempt and source-line preservation
  tests.
