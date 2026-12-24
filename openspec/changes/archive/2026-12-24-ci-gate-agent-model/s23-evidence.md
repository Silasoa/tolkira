# S23 implementer evidence — CodeQL security pass and test hygiene

Date: 2026-12-22
Scope: tasks 24.1–24.6 of `ci-gate-agent-model` (meta-issue #38).

## Commits

- `8e4cc9b` test(security): add S23 Red tests and test hygiene fixes (#38)
  (Red record `red-run-s23.md`; carried B-097 test-code fixes)
- `28144e1` fix(security): read inputs through bounded handles (#38)
- `2599899` fix(history): flatten history I/O error details (#38)
- `b1f6589` fix(scripts): use secure creation and handle-based reads (#38)
- `6118d55` test(security): use code points in baseline script scanner (#38)
- `d5908ac` fix(security): close S23 CodeQL follow-up findings (#38)
- `28f3f92` docs(change): record S23 security pass and alert dispositions (#38)
- This docs-only fixer commit updates status text and residual records.

## Implementation summary

- **B-095:** `readCappedText` in `src/sidecar.ts` gained optional `stripBom`
  and `onSize` options (the design-sanctioned intentional declaration re-pin
  for `dist/sidecar.d.ts`, manifest `ad8f3b07…`; only `dist/sidecar.d.ts`
  changed among declarations). `src/input/load.ts` reads through the shared
  `readCappedText` non-blocking single-handle path; `src/compat/options.ts`
  keeps the same pattern module-locally (`open` read-only/non-blocking →
  `handle.stat()` regular/cap checks → bounded `handle.read()` loop → close in
  `finally`). Loader keeps raw bytes/BOM, duplicate hashing, cap order,
  parser/CLI error prefixes; compat keeps exact warnings, valid selection,
  warning order and total-cap rejection before a later file is read. No
  declaration manifests or bundle ceilings were
  raised; the intentional `sidecar.d.ts` hash was re-pinned in
  `test/fixtures/build/parity.json`, `test/build-parity.test.ts` and
  `test/display-uri-hardening-s9.test.ts`.
- **B-096:** `scripts/bench-compare-contract.mjs` creates fixtures and runners
  through a helper that removes stale links and uses `open(file, 'wx', 0o600)`
  with a handle write and `finally` close. `scripts/bench-compare.mjs` exports
  `serve` and serves through one opened handle per file (directory check via
  the opened handle, index open, `handle.readFile()`, close in `finally`;
  `open(..., 'r', 0o600)` avoids the temp-file sink while read-only).
  `scripts/stress.mjs` reads the output once through a handle and derives
  `htmlBytes` from the buffer; no path `stat` before read.
- **B-085:** history `readError` and the reachable `storedSchema` write-peek
  I/O catch flatten details with `oneLine`; ordinary messages unchanged.
- **B-086:** reconciled against existing `test/history-window.test.ts:486-503`
  (exact 1,048,576 bytes accepted and +1 rejected); no duplicate row.
- **B-087:** probes shared in `test/fs-probes.ts` across baseline-reader,
  sidecar-reader, path-identity, cli-output-scan, compat, cli-plan-paths and
  logo-bounded-read-s7; skip guards preserved. Residual unhoisted copies remain
  recorded in `red-run-s23.md` with a backlog trigger.
- **B-090:** `test/path-identity.test.ts` pins zero filesystem I/O in
  `isContained` with passthrough `node:fs`/`node:fs/promises` mocks including
  `realpathSync.native`; module under test is not mocked and existing table
  rows stay intact.
- **B-097:** test-code fixes #14–#23 (handle snapshots), #34 (conditional
  `fillStyle`), #6 (HTML-compliant linear test-helper scanner and code-point
  lint fix), plus follow-up #48 (handle snapshot in `bench-compare.test.ts`)
  and #49/#50 (read-only `open` mode for `serve`). Golden HTML fixtures were
  not edited.

## Bundle budgets (measured at final code commit)

| Bundle | Before (`a00988e`) | Ceiling | After | Headroom |
| --- | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 479,421 | 479,500 | 479,339 | 161 B |
| `dist/index.js` | 409,486 | 409,500 | 409,404 | 96 B |
| `dist/compat/cucumber-html-reporter.js` | 18,367 | 18,715 | 18,696 | 19 B |

No ceiling or pre-change size was edited.

## Verification

- `npm run check`: green — 165 test files, 3,801 passed, 63 skipped;
  statements 96%, branches 90.45%, functions 97.21%, lines 97.13%.
  All 22 S23 Red failures are green without weakening Red tests.
- `npm run package:check`: green — 100 tarball entries.
- `npm run hygiene`: ok.
- `npx openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit`: 0 vulnerabilities.
- `node scripts/stress.mjs 100`: passed (`scenarios: 100`, `steps: 300`,
  `elapsedMs: 115`, `htmlBytes: 236546`, `status: "passed"`), same bytes as the
  Red baseline probe.
- `npx playwright test test/e2e/parity-metadata.spec.ts`: 12 passed across
  chromium, firefox and webkit.
- Host rows 1–5 on the current build with the pinned reused host inputs and
  references under `%TEMP%\tolkira-0.8.0-host-row1..5`: all five rows OK;
  34/34 no-baseline output comparisons byte-identical, baseline/content/CSP
  checks passed; host suites, Maven and Docker not rerun (pinned artifacts
  reused). Recorded in `docs/DROP-IN-VALIDATION.md`.
- Default report hash `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`
  unchanged; build parity green.
- POSIX-only checks skipped on this Windows host: 3 B-095 loader tests
  (FIFO, device node, symlink swap after open) and 2 bench tests (POSIX
  `0600` mode, stale symlinks); they run on POSIX CI/hosts. Other 58 suite
  skips are pre-existing host/platform skips.

## CodeQL runs and alert dispositions

- Advanced workflow run `51087185307` on `6118d55`: success (2m33s).
- Advanced workflow run `51088208895` on `d5908ac`: success (1m42s).
- **Fixed (S23, verified post-push):** #7–#23 (17 script/source/test
  `js/insecure-temporary-file` and `js/file-system-race` findings), #34
  (`js/useless-assignment-to-property`), and #48–#50 (follow-up test/script
  findings created by the Red/initial S23 pushes and fixed in `d5908ac`).
  Earlier #1 (SVG logo ReDoS) remains fixed from S7.
- **Dismissed in S23 (user-approved 2026-12-22, after test-code fixes were
  verified post-push):** #24, #25, #26, #27, #28, #29, #30, #31, #32, #33,
  #35, #36 — all 12 golden-fixture alerts dismissed via
  `PATCH repos/Silasoa/tolkira/code-scanning/alerts/<n>` with
  `state=dismissed`, `dismissed_reason=used in tests`,
  `dismissed_comment=Static render-golden HTML fixture containing the report's
  embedded client script; not shipped product code.` Each was read back with
  `GET` and confirmed `state=dismissed`, `dismissed_reason=used in tests`,
  exact comment and `most_recent_instance.state=dismissed`.
  Earlier dismissed #2/#4/#5 remain dismissed.
- **Remaining open CodeQL alerts (2):** #3 (`js/bad-tag-filter`,
  `src/render/chunks.ts`, S21 fix) and #6 (`js/bad-tag-filter`,
  `test/baseline-s4-helpers.ts`, S23 fix). The current advanced-run analysis
  no longer reports either finding; their overall alert state remains open
  because the stale default-setup `dynamic/github-code-scanning/codeql:analyze`
  instance from `d712cdc` is still open. No dismissal or CodeQL settings /
  `paths-ignore` change was made for them (not in the approved dismissal
  list). Scorecard code-scanning alerts #37–#47 remain separate 11 open
  findings from the Scorecard SARIF uploads and are not CodeQL/B-097 findings.

## Non-blocking review residuals (recorded 2026-12-22)

No code changes in this fixer pass; each carries a trigger:

- **Dead `writeFileFn` test seam:** `test/bench-compare.test.ts` still passes
  `writeFileFn` in the `deps` object to `ensureCompetitors`/`writeRunners`,
  but `scripts/bench-compare-contract.mjs` no longer reads it. Trigger: the
  next change to `scripts/bench-compare-contract.mjs` or its tests; remove the
  seam from the test deps.
- **Duplicated handle test harness:** `test/input-handle-read-s23.test.ts` and
  `test/compat-ignore-bad-handle-s23.test.ts` duplicate about 140 lines of
  `TrackedOpen`/`fakeHandle` harness. Trigger: the next change to either suite
  or another handle-based test; extract a shared test helper without
  weakening assertions.
- **`stripBom` option JSDoc inverted:** `src/sidecar.ts:19` says `stripBom`
  keeps a leading U+FEFF instead of stripping it, while the implementation
  strips it unless `stripBom` is `false` (matching the function comment).
  Trigger: the next change to `src/sidecar.ts` or its declaration docs; fix
  the option JSDoc (no behavior change).
- **B-087 residual unhoisted probes:** `test/playwright-attachment-roots.test.ts`
  (`makeFileLink`) and the inline junction/symlink try/catch copies listed in
  `red-run-s23.md` stay module-local. Trigger: the next change touching any
  listed file or adding another probe copy; hoist into `test/fs-probes.ts`
  preserving skip guards.
- **Stress source probe allows one path read:** the source guard in
  `test/bench-compare.test.ts:1389-1397` checks no `stat(output)`, no `stat`
  import and at most one path `readFile(output)`, while `scripts/stress.mjs`
  reads only through an opened handle. Trigger: the next edit to
  `scripts/stress.mjs` or its source guard; require zero path reads and pin
  the handle open/read/close.
- **POSIX-only tests skipped on Windows:** 3 B-095 loader tests
  (FIFO/device/symlink-swap) and 2 bench tests (POSIX `0600` mode, stale
  symlinks) skip on Windows; Ubuntu CI covers them. Trigger: only revisit if
  Ubuntu CI stops running these test files.
- **Compat bundle headroom 19 B:** `dist/compat/cucumber-html-reporter.js`
  is 18,696 B against the 18,715 B ceiling (no ceiling raised). Trigger: the
  next compat bundle change; measure and trim first, or stop for explicit user
  approval before changing a ceiling.
