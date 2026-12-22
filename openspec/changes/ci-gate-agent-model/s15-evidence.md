# S15 implementer evidence

Date: 2026-12-22
Status: implementation complete and locally verified; review round 1 fixer
applied (SCR mixed-ownership accepted exception recorded; CR/DAR/STR/UXR
residuals fixed); SCR re-review pending; task 15.1 ticked (Red record complete),
task 15.2 left open until reviews pass. No release, tag, stage or publish.
Meta-issue: #38.

## Commits

- `07fd355` test(s15): add configurable email failure cap red tests (#38) —
  Red record [`red-run-s15.md`](red-run-s15.md): 21 failing tests across the
  three new `email-limit-*-s15` suites plus the existing 235 targeted guard
  tests (234 passed, 1 skipped); new synthetic legacy fixture
  `test/fixtures/legacy/email-limit-s15.json` and provenance.
- Implementation: `d7cee72` feat(s15): add configurable email failure cap
  (#38) on top of `07fd355` (code, docs, help/parity pins, evidence, S15 task
  updates). **Mixed-ownership accepted exception:** `d7cee72` also carried
  unrelated S26/S27 `tasks.md` header/§21 hunks from the shared worktree; the
  concurrent worker's `design.md`/`proposal.md`/spec changes landed in
  `5fa3fbd`, not `d7cee72`. Final `tasks.md` ownership was reconciled in
  `5fa3fbd`, which added the S26/S27 contract sections. Accepted because the
  repo rule forbids rewriting pushed history; no history rewrite was done.
- Review round 1 fixer (this commit, #38): real 200 % text browser check,
  residual docs/catalog/Red-record wording, and the accepted-exception record.

## What was implemented

- `src/email.ts`: `EmailOptions.maxFailed?: number`; validation runs at the top
  of `renderEmail` before rendering (including empty, passed and unknown
  summaries): default 5 when `undefined`, otherwise strict integer 1–50
  (`Number.isInteger`, rejects 0, 51, negatives, fractions, NaN/Infinity,
  strings, null, booleans, arrays and objects) and throws naming `maxFailed`
  with the 1–50 range. `failedSection` slices the first `maxFailed` failed
  scenarios in summary order (`rest = failed.length - maxFailed`); the existing
  localized `email.moreFailures` plural renders the rest count. Row fields,
  escaping, 200-character clamp, inline-only markup, report note and catalog
  (17 `email.*` keys, no new key) are unchanged; default 5 output is
  byte-identical to 0.8.0.
- `src/cli/args.ts`: `--email-limit` string option; dash-prefixed values for
  `--slowest` and `--email-limit` normalize to equals form before `parseArgs`
  so spaced negatives report the option range; shared `parseLimit` enforces
  `/^[1-9]\d*$/` and 1–50 with an error naming the option and range.
- `src/cli/plan.ts`: optional `emailLimit` on `CliOptions`/`CliPlan`; invalid or
  missing values exit 2 naming `--email-limit` and 1–50 before reads/writes;
  `--email-limit` without `--email` exits 2 with a message matching
  `--email-limit requires --email` before bare usage or output-surface checks;
  `plan.emailLimit` is absent when unused; `--help`/`--version` precedence and
  the `--capabilities`-alone rejection are preserved.
- `src/cli/execute.ts`: `maxFailed` is passed to `renderEmail` only when the
  plan defines `emailLimit`, in both summary-only and generate branches; the
  shared base email options object preserves the exact-options pins when the
  flag is absent.
- `src/cli.ts`: `--help` line documents `--email-limit <n>`, 1–50, default 5
  and the `--email` requirement.
- `src/capabilities.ts` unchanged; capabilities bytes remain 1,463 B, SHA-256
  `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`.
- Docs: `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`
  (fixed-cap wording removed), `docs/ARCHITECTURE.md`, `docs/PRODUCT.md`,
  `docs/BACKLOG.md` (B-026 moved to Resolved, B-025 remains open for S16),
  `README.md`, `docs/COMPATIBILITY.md`, `docs/AGENT-SNIPPET.md`; help/API
  examples and `docs/DROP-IN-VALIDATION.md` S15 host-row evidence updated.
- Deliberate pins: `test/cli-equivalence.test.ts` help/bare-usage pin now
  3,054 B, SHA-256
  `3859c8d9c230e784e451f352f51fa56560cdeebf58f7320a2f325f69da86bab5`;
  `test/fixtures/build/parity.json` regenerated with baseline
  `0.8.0 release tree at 4248020 with version literal 0.8.0; S15 adds
  EmailOptions.maxFailed` (74 declarations, 81 dist entries, 100 tarball
  entries; manifest `7a3edaecc04cc948cf5b86cd941874120b382c12b76a589685ed528ee7ed25c2`,
  `dist/index.d.ts` public hash unchanged
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`; default
  report hash unchanged `df1f7203…`; ceilings unchanged); declaration hashes in
  `dist/cli/args.d.ts` and `dist/email.d.ts` changed with the new option;
  `test/display-uri-hardening-s9.test.ts` manifest prefix updated to `7a3edaec`.
  Default email pins and catalog keys stayed green without edits.

## Budget and measured bundles

Ceilings remain the 2026-12-22 user-approved `dist/cli.js` 487,500 B and
`dist/index.js` 416,800 B (compat 18,715/306 B; client bundle cap 17,000 B
untouched; `preChangeBytes` unchanged; S20 re-baselines final 0.9.0 sizes).

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 487,391 B | 487,500 B | 109 B |
| `dist/index.js` | 415,483 B | 416,800 B | 1,317 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

## Verification

- S15 targeted: 25/25 passed (`email-limit-s15.test.ts` 10,
  `email-limit-cli-s15.test.ts` 11, `email-limit-docs-s15.test.ts` 4);
  related email/CLI/capabilities/parity/doc suites green (307 focused tests
  passed, 2 Windows-only skips).
- `npm run check` green: 177 files, 3,894 passed, 63 skipped; coverage 96.47%
  statements / 91.62% branches / 97.33% functions / 97.54% lines; i18n check,
  assets, typecheck, lint, knip, format check and build green.
- `npm run package:check`: 100 tarball entries, publint and attw green.
- `npm run test:e2e`: the targeted `test/e2e/email.spec.ts` passed 18/18 — 6
  tests on each of Chromium, Firefox and WebKit. After the round-1 fixer, the
  new 50-row configured-list test covers 600 px and 320 px default plus 320 px
  at 200 % text: every body element's computed font size is doubled once after
  load (the email uses inline px fonts, so the root font-size has no effect)
  and the 24 px heading is asserted at 48 px; it asserts <100 KB file, all 50
  rows, at least 100 computed wrapping cells, no more note, no horizontal
  overflow, no scripts and no links. The implementation-time full parallel
  suite ran 672 tests: 654 passed, 12 skipped and 6 failed — all 6 were Firefox
  `clipboard.spec.ts` timeouts/browser-closed/EBUSY under parallel load, a spec
  and code path untouched by S15; rerunning `test/e2e/clipboard.spec.ts
  --project=firefox` in isolation passed 9/9. No S15 or email test failed. The
  round-1 fixer reran the targeted email spec 18/18, not the full suite.
- `npm run hygiene`: ok; `npm audit`: 0 vulnerabilities.
- `npx openspec validate ci-gate-agent-model --strict`: valid at 21:13 in the
  implementation tree and re-validated valid in the fixer tree after `5fa3fbd`
  landed the S26/S27 contract sections.

## Host email evidence (rows 1–5)

All five required hosts were checked on the built `dist/cli.js` with the pinned
0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`; host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s15-hosts` (outputs and `results.json`
not committed). Six input variants were checked: row 1 story JSON, row 2
`out.json` and `out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory and
row 5 Cucumber-JSON. All passed (`EMAIL ROW 1 OK` through `EMAIL ROW 5 OK`):

- For every host summary, `renderEmail(summary, { title: 'Host email',
  reportName: 'report.html', now: fixed })` matched the installed 0.8.0
  `renderEmail` byte-for-byte (default 5): row 1 4,929 B
  `6C807BA6…`; row 2 JSON/NDJSON 4,963 B `B6B4A9C8…`; row 3 4,699 B
  `8A43B7EE…`; row 4 4,697 B `24C37590…`; row 5 4,476 B `17AE046C…`.
- CLI runs for default email, `--email-limit 1` and `--email-limit 50` exited 0
  on every input, wrote emails with expected failed-row counts, kept `--json`
  stdout byte-identical across the three runs and left `--email-limit 5`
  byte-identical to default where run in the CLI suite. Host data has one failed
  scenario in rows 1 and 2 and zero in rows 3–5, so multi-row cap behavior is
  covered by the S15 unit/CLI tests and the new fixture browser spec rather than
  by host inputs.
- Limitations: no packed tarball (full packed matrix at S20); host suites not
  re-run; host inputs are English; multi-row host cap behavior is not
  exercised by the pinned host artifacts.

## UXR long-list/wrap evidence

`test/e2e/email.spec.ts` adds a 50-failure run rendered with `--email-limit 50`
and asserts the file stays under 100 KB, all 50 failed rows appear with no more
note, names stay capped with an ellipsis and wrap anywhere, and there is no
horizontal overflow, script or link at 600 px and 320 px default plus 320 px
at 200 % text. Because the email uses inline px fonts, the 200 % pass doubles
every body element's computed font size once after load and asserts the heading
font doubles from 24 px to 48 px (changing the root font-size would have no
effect). The full email spec passed 6/6 on Chromium, Firefox and WebKit
(18/18).

## Reviews (round 1)

- SCR: blocker — `d7cee72` mixed ownership of `tasks.md` (S15 task evidence plus
  unrelated S26/S27 header/§21 hunks). Accepted exception recorded under
  Commits; no history rewrite. SCR re-review pending.
- CR, DAR, STR, UXR: passed with residuals addressed by the fixer commit — real
  200 % text check replacing the ineffective root font-size change (CR/UXR),
  `DESIGN.md`/`docs/AGENT-INTERFACE.md` default wording, `en.json`
  `email.moreFailures` description and `red-run-s15.md` Red counts (DAR/STR).
- Task 15.2 remains open until SCR re-review passes.

## Residuals

- S15 SCR re-review pending; S16 (error snippets B-025) not started and not
  ticked.
- `dist/cli.js` has 109 B headroom under the approved 487,500 B ceiling; S20
  re-baselines final 0.9.0 sizes.
- Host rows have 0–1 failures, so the configurable multi-row cap on real host
  data is covered by fixtures/browser tests, not host artifacts.
- Full packed host matrix, version bump, changelog and final parity re-baseline
  remain S20.
