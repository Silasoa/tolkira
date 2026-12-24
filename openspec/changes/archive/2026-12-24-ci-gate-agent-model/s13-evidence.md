# S13 implementer/fixer evidence — Playwright file-level grouping option

Date: 2026-12-22
Scope: tasks 13.1–13.2 of `ci-gate-agent-model` (meta-issue #38).

## Commits

- `a2c47ea` test(playwright): add failing S13 file grouping tests (#38)
  (Red record `red-run-s13.md`).
- `e40780f` feat(playwright): add file-level grouping option (#38).
- This docs/comments fixer commit closes the round-1 SCR + DAR blockers:
  corrects the task evidence and bundle figures, records this evidence and the
  residual UX suggestions, completes public docs surfaces, and documents the
  Playwright grouping identity path. No behavior, test, ceiling or package
  boundary changed.
- This docs-only round-2 fixer commit resolves the S13 DAR re-review blocker by
  qualifying the inherited suite-file wording in `docs/PLAYWRIGHT-JSON.md` and
  `docs/LIMITATIONS.md`: an omitted spec `file` supplies the scenario URI in
  both grouping modes, but supplies the rule name only in the default `project`
  mode; `file`-mode rules are the describe path joined by ` › `, falling back to
  the file when there is no describe. No code, test, ceiling or package boundary
  changed.

## Implementation summary

- `BaselineRenderOptions.playwrightGrouping?: 'project' | 'file'` (on the file
  APIs `generateReport`, `renderReport` and `summarizeReport` only) is
  validated before input resolution. `ResolvedInputs.grouping` carries the
  mode, and `loadResolvedInputs` forwards it only to `parsePlaywrightJson`.
- CLI `--playwright-group-by project|file` accepts exact lowercase values,
  rejects invalid, empty or missing values with exit 2 before reads or writes,
  stays absent from `CliPlan` when not supplied, and is rejected with
  `--capabilities`.
- File mode splits each project+file into a feature named `project › file`
  (or the file without a project), keys feature URIs deterministically and
  collision-safely by project+file, uses describe-path rules falling back to
  the file, preserves inherited/explicit files, scenario URI/line/tags/order
  and run-level errors; the same file in several projects yields one feature
  per project+file. Default `project` mode bytes stay unchanged.
- Readability fix (`src/input/playwright.ts`): comments document
  `PlanContext.g`, the `group()` locals, the project/file URI shapes, the
  suffix invariant and length-preserving surrogate replacement. The sanitized
  file part is stored explicitly in `f` for the file-mode URI, and the URI base
  is inlined so both bundles stay under their existing ceilings.
- Docs: updated `docs/PLAYWRIGHT-JSON.md`, `docs/AGENT-INTERFACE.md`,
  `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md` (default-`project` qualification
  for the inherited suite-file rule name and new Playwright grouping row),
  `README.md`, `docs/AGENT-SNIPPET.md` and `docs/COMPATIBILITY.md`. Packed docs
  bytes changed as intended; tarball entries stay at 100.
- Host row 3 evidence and limitations are recorded in
  `docs/DROP-IN-VALIDATION.md` (pinned Playwright movies-app input reused;
  default/explicit project byte-identical; file split 3 → 40 features, same
  123 scenarios; same-mode baseline clean, cross-mode mismatched; browser
  fixture 2/2 Chromium; host suite/app not re-invoked).

## Bundle budgets (measured at clean build)

| Bundle | Before fixer (clean `e40780f`) | Ceiling | After | Headroom |
| --- | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 481,460 | 481,500 | 481,455 | 45 B |
| `dist/index.js` | 410,991 | 411,000 | 410,986 | 14 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 | 18,715 | 18,696 | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 306 | 300 | 6 B |

No ceiling, pre-change byte or compat budget was edited.

## Verification

- S13 tests: 22/22 passed (`test/playwright-grouping-s13.test.ts`,
  `test/playwright-grouping-cli-s13.test.ts`,
  `test/playwright-grouping-docs-s13.test.ts`).
- Browser fixture spec: 2/2 passed on Chromium
  (`test/e2e/playwright-grouping.spec.ts`).
- Targeted docs, CLI and build-parity suites passed.
- `npm run check`: green — 169 test files, 3,835 passed, 63 skipped; coverage
  96.45% statements, 91.51% branches, 97.31% functions, 97.52% lines.
- `npm run package:check`: green — 100 tarball entries.
- `npm run hygiene`: ok.
- `openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit`: 0 vulnerabilities.
- Default report parity hash unchanged; declaration and build parity green.
- Round-2 docs-only fixer: `npm run format:check`, `npm run hygiene`,
  `test/playwright-grouping-docs-s13.test.ts` and `npm run package:check`
  (100 tarball entries) passed.

## Non-blocking review residuals (recorded 2026-12-22)

- **UXR: terse `--help` line.** `--playwright-group-by` is listed with only
  `Playwright grouping`; the default and file semantics live in docs. Trigger:
  the next help-text/option UX change or user confusion; adding prose would
  change the pinned help bytes deliberately.
- **UXR: repeated file in file-mode sub-labels.** In file mode each feature is
  already named `project › file` while rules or scenario source can also show
  the file. Trigger: next report-shell/label polish or user feedback; changing
  labels would alter report output and snapshots.
- **UXR: no runtime hint for cross-mode baselines.** Comparing a baseline made
  in one grouping mode against a run in the other reports mismatches
  (`added`/`notInThisRun`) without a runtime warning naming the grouping mode.
  Trigger: next baseline CLI/UX change or user report; docs require the same
  grouping mode and tests pin the behavior.
