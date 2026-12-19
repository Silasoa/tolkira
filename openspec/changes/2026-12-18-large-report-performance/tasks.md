# Tasks

Each task is a small vertical slice of at most about 2 hours. Implementation
starts only after the user approves this change and runs as a TDD-Red worker
then the implementer; no production code is written during spec authoring.
Benchmarks use the Windows/PowerShell reference-host protocol in `design.md`
§3. The 2026-12-18 baseline and derived target tables are captured in
`design.md` §1 and §6; the target numbers are approved and binding (user
decision U1).

## 1. Approval and benchmark harness (tests first)

- [x] 1.1 Resolve the three user decisions in `proposal.md` (U1 target table
  derived from the captured 2026-12-18 baseline in `design.md` §1 and §6, U2
  binary report-byte policy, U3 stop rule with the concrete complexity
  criterion) and run PIR +
  DXR over `proposal.md`, `specs/performance/spec.md`, `design.md` and these
  tasks; fold blockers into the spec before any production code. Verify the
  target derivation arithmetic against a baseline fixture and record the
  approved target table in `design.md` and the handover.
- [x] 1.2 (TDD-Red worker) Write failing fast tests for the benchmark contract
  (no browser launch, no competitor install): fixture `meta` stays
  host-dependent; legacy fixture hashes are host-independent (recorded 5,000
  `056a...` and 10,000 `026c...`), while Messages fixture hashes and report
  SHA-256 are host-qualified and recorded in the host-qualified baseline
  manifest (2026-12-18 Node v26.15.1 capture: `f619...`/`fd98...`; no fixed
  hash expected on another host); fixture feature/scenario/step/attachment
  counts; Tolkira-only selection resolved before setup with no competitor
  install, runner writes or version reads; Windows/PowerShell-only guard;
  metadata records built version/commit/selected tools/lockfile-resolved
  Playwright+playwright-core+Chromium pins/per-run host-qualified report
  SHA-256; `--out`
  parent directory created recursively; target-evaluation helpers cover
  `--baseline=<json>`, exact host-identity tuple matching (including Node
  version), embedded reference
  table versus same-host relative targets, raw-byte RSS derivation rounded up to
  whole-MiB binding ceilings (230/336/340/543 MiB; evaluator compares ceiling ×
  2^20 bytes) and
  `max(ceil(1.10 × median), ceil(max))` sample time ceilings, host-qualified
  fixture/report SHA-256
  comparison, mandatory browser metrics without requiring `transferBytes`,
  `externalRequests === 0`,
  `--skip-browser` rejection and pass/fail/exit codes 0/1/2; `npm run
  bench:report` exists with documented args.
- [x] 1.3 (Implementer) Implement the minimal harness changes in
  `scripts/bench-compare.mjs` and `package.json` (`bench:report`) to make 1.2
  green: keep `generateMessages` `meta` host-dependent and record
  host-qualified fixture/report SHA-256 in the baseline manifest, resolve
  selection
  before setup, skip competitor install/runners/version reads for Tolkira-only,
  record manifest fields/counts/pins/report SHA-256/commit/version/selected
  tools, create results parent recursively, guard non-Windows hosts, add
  `--baseline` target evaluation with binding whole-MiB RSS ceilings and exit
  codes and browser-metric gates (without adding `transferBytes` to the
  baseline manifest schema). Keep
  the existing 123/2,000/5,000 fixture generator and protocol intact and keep
  generated results out of the repo; no runtime dependency.
- [x] 1.4 Confirm and record the 2026-12-18 pre-change baseline on current HEAD
  with the fixed harness: build `dist/cli.js`, run the deterministic 5,000 and
  10,000 Messages and legacy fixtures with one warmup and five runs on the
  recorded Windows/PowerShell host; assert fixture counts and host-qualified
  fixture/report SHA-256 match the host-qualified baseline manifest and the
  captured 2026-12-18 baseline tables in `design.md` §1 (legacy fixture hashes
  host-independent; Messages hashes host-qualified to Node v26.15.1), all five
  Tolkira report hashes agree per
  fixture/size, host identity and exact pins are complete; reconcile the
  `design.md` §1/§6 captured tables if a fresh capture changes them (lead
  approval); record
  the summarized pre-change baseline in `docs/research/performance-2026-12.md`
  (final pre/post tables after implementation). Keep baseline JSON and reports
  local; no generated JSON/local paths/hostnames committed.
- [x] 1.5 Profile the 5,000- and 10,000-scenario render at phase level
  (load/parse, index/summary, model build, view rendering, CSP/size
  post-processing, write) and inspect CPU/heap profiles for retained
  envelopes/index/model versus document string copies. Prototype the buffered
  chunk-array renderer + `writeAtomicChunks` in a throwaway harness/branch,
  verify byte equality (including report SHA-256 against baseline) on existing
  fixtures, measure peak RSS, generation, browser load and chunk-buffer bytes
  against the approved targets and concrete complexity criterion (including
  bundle sizes), and measure generation CPU cost. Record the evidence and
  proceed/stop decision in `docs/research/performance-2026-12.md`; if it cannot
  meet byte identity, any approved target at either size or the concrete
  complexity criterion, stop per U3 and return options to the user (no
  production change).

## 2. Renderer/writer slice (Red -> Green)

- [x] 2.1 (TDD-Red worker) Write failing tests for the adopted buffered chunk
  writer and byte identity: chunk sequence/string API/stream/CLI equality on
  existing fixtures; default, static, German locale, baseline, history/Trends,
  attachments, empty run and pairwise option rows `static+locale`,
  `baseline+history`, `static+attachments`; CSP hashes/order/type-skip/dedupe/
  static `'none'`/escaped `</script`/user script-like text; report-size marker
  and fixed-point value at digit/MB boundaries, marker text in user content and
  attachment names, chunk byte sum versus `applyReportSize`; `<script>`/
  `</script>` text; emoji/multi-byte UTF-8, CRLF and lone surrogates across
  chunk and feature boundaries; deterministic chunk order and named producer
  coverage; existing string views are join wrappers and the chunk path builds
  no full view strings. Add failing tests for `writeAtomicChunks`: sync and
  async iterables, serialized awaited writes, parent dir recursive, temp name
  pattern, mode `0600`, exclusive create, close-before-rename, no temp left,
  empty chunks; producer/iteration error rethrown untouched; mkdir/open/write/
  close/rename filesystem errors wrapped as `Cannot write report to <path>
  (<code>)` with cause; cleanup primary error preserved; previous output intact;
  CLI predicate
  report-present/PDF-absent including side outputs, internal result shape,
  `test/cli-execute.test.ts` mock updates, later outputs skipped, size warning
  using recorded bytes, PDF/string/API equality. Run the new tests Red and
  confirm existing characterization/golden/browser-facing suites stay green;
  record the Red run in `red-run.md`.
- [x] 2.2 (Implementer) Implement the ordered buffered chunk producers in the
  existing renderer seam (`src/render/html.ts`, `report.ts`, `details.ts`,
  `trends.ts` and existing view helpers; at most one new internal module if
  needed and record any new declaration/tarball entry): shell head/topbar/
  notice/main; report header/toolbar/live-search/incident/baseline/triage/
  source strip; one chunk per feature; run hooks; analysis wrapper/header/
  matrix/status+run panel/environment/tags/run attachments/agent summary;
  trends wrapper/header/table/notes/sparkline; tail lightbox/messages/scripts/
  notice/close. Make `renderReportView`/`renderAnalysisView`/`renderTrendsView`
  join wrappers; `renderRunChunks` returns `{ chunks, bytes, summary,
  skippedAttachments, inputFiles, inputBytes, history? }` built in one pass
  with no duplicate model build or mutation. Implement the shared CSP helper
  on exact final inline script chunks (skip/dedupe/order/static none) and the
  report-size fixed point from summed chunk UTF-8 bytes replacing the real
  marker once in the analysis chunk. Keep all text escaped and chunks complete
  fragments. Make the Red tests green without weakening them; keep all hashes
  in `test/render-characterization.test.ts` and both goldens unchanged.
- [x] 2.3 (Implementer) Implement `writeAtomicChunks` in `src/output.ts`
  (accept `Iterable<string> | AsyncIterable<string>`, serialized awaited
  writes, mkdir, temp `wx` `0600`, close in `finally` before unlink, remove
  temp only after open, preserve primary error, render/iteration errors
  untouched, only filesystem errors wrapped with existing report error
  message/code/cause) and route the CLI report-only path in `src/cli/execute.ts`
  and `src/run.ts` through the predicate report present && PDF absent, keeping
  side outputs and other `writeAtomic` consumers unchanged. Update
  `test/cli-execute.test.ts` mocks/assertions (`generateReportChunksFromResolved`,
  `writeAtomicChunks`, chunk result bytes, PDF joined path, summary mode,
  error/order cases) and keep public APIs, `CucumberHtmlStream` and `--pdf`
  byte-identical with no public signature/declaration change.
- [x] 2.4 (Implementer) Verify byte identity and surfaces against the
  pre-change build: all hashes in `test/render-characterization.test.ts`
  (including summary minus-example and two-run Trends hashes) and both goldens
  unchanged; default/static/locale/baseline/history/attachments/empty and
  pairwise option outputs equal; summary/CI/email/history/manifest/capabilities/
  help/version equal; `dist/index.d.ts` and export list unchanged;
  `package.json` runtime/peer dependencies unchanged; measure
  `dist/index.js`, `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`
  sizes against the pre-change build and apply the per-bundle expected delta
  and B-088 2 % stop (diagnose range leaves, stop above 2 %); run the
  post-change 5,000/10,000 benchmark with `--baseline` target evaluation on the
  reference host (or same-host baseline) and verify the approved target table
  (or invoke the U3 stop rule before handover). Add boundary fixtures/tests for
  any missing edge class discovered.

## 3. Documentation and evidence

- [x] 3.1 Update `docs/research/performance-2026-12.md` with the final pre/post
  tables, profile/prototype decision, host identity tuple, tool/browser pins,
  fixture counts/hashes, report SHA-256 values, benchmark and `--baseline`
  commands and sample ranges; update `docs/ARCHITECTURE.md` renderer module
  map/chunk producers/join wrappers, CSP helper, buffered chunk/atomic writer
  and Performance section; update `docs/COMPARISON.md` stress/benchmark
  numbers; update `docs/LIMITATIONS.md` for the byte-identical browser-load
  trade-off if load remains slower than the official formatter; record the
  explicit DROP-IN-VALIDATION exception and substitute evidence in
  `docs/DROP-IN-VALIDATION.md` and the change handover. Run `npm run hygiene`
  and doc/link checks; no generated results, local paths or hostnames
  committed.
- [x] 3.2 Update `docs/BACKLOG.md` B-056 with the outcome (targets, adopted or
  kept single-string, host and evidence, bundle deltas, remaining
  trade-off/trigger if any) and record any deferred/PCA finding with a trigger;
  update `llms.txt` or README only if a user-visible performance claim changes.
  Do not bump the version or write changelog release lines in this change. Run
  `npm run hygiene` and package checks for the updated docs.

## 4. Reviews and gate

- [x] 4.1 Run `npm run hygiene` and `npm run check` (typecheck, lint, dead-code,
  format, build, unit tests/coverage floor and all existing CLI/PDF/render
  suites) green; run the full `npm run test:e2e` browser gate (three engines at
  320/390/768/1024/1440 px plus 320 px at 200 % text zoom). Verify no tracked
  generated artifact, local path, new runtime dependency or model name; check
  `dist/index.d.ts` and the packed file-set expectation if a new internal
  module was added; record pre/post sizes of `dist/index.js`, `dist/cli.js` and
  `dist/compat/cucumber-html-reporter.js` within the B-088 2 % stop; verify the
  DROP-IN-VALIDATION exception is documented.
- [x] 4.2 Spawn the blind reviewer batch in parallel: SCR, CR, DAR, SEC (file
  output/error boundary), **STR** (module/folder logic, layout and test-suite
  sufficiency) and the mandatory **PCA** (B-056 is code change #3 since the
  last PCA and a hot output path). Give them the approved spec/design and `git
  diff` only, never the implementer's self-report; PCA also receives the
  objective benchmark JSON/baseline numbers and re-runs what it can. PCA
  specifically checks buffered chunk memory/no-streaming honesty, complexity,
  UTF-8/CSP/size accounting, writer error/cleanup paths, target evidence,
  report SHA-256 identity and bundle impact. Fold findings through a separate
  fixer, re-run the gate and re-review affected reviewers; no finding is
  dropped silently.
- [ ] 4.3 Hand off to the coordinator for user approval, spec sync and archive;
  workers never archive, close issues, tag, stage or publish. No version bump
  or release action without a separate per-version user approval.

## Gate and review record (2026-12-19)

- U1 approved and binding; targets in `design.md` §6 unchanged. Baseline
  provenance: target derivation uses the `d7e3f11` protocol baseline (22:17Z);
  the implementation benchmark was evaluated with the fixed-harness re-capture
  baseline on `eee6e6d` (23:29Z), and is below every approved target; observed
  differences are recorded in `design.md` §1 and
  `docs/research/performance-2026-12.md`.
- Lead decisions: six Red-test corrections applied with approval; new harness
  fast tests in `test/bench-compare.test.ts` accepted as a lead-approved
  Red-test addition; stop-rule confirmation: the first prototype 10,000
  Messages run measured 345.4 MiB RSS (> 336 MiB), was profiled and fixed
  before adoption (V8 cons-string flatten peak), no partial writer shipped and
  all approved targets were met byte-identically without weakening; the lead
  authorised the rework before adoption.
- Blind review round 1 verdicts: SCR FAIL, CR FAIL, DAR FAIL, STR FAIL, SEC
  PASS, PCA FAIL. The fixer pass applied the consolidated findings.
- Blind review round 2 verdicts: SCR PASS, CR PASS, STR PASS, SEC PASS, PCA
  PASS, DAR PASS (confirmed after the follow-up doc fix). The follow-up fixer
  pass applied the remaining round-2 Lows (benchmark contract doc references,
  key canonicalisation, lazy Playwright/spawn timeout, extracted builders);
  DAR, CR, STR and PCA confirmed PASS on `b25ae0b`.
- Follow-up fixer gate (2026-12-19): `npm run check` (123 unit files / 2,482
  passed / 47 skipped), `npm run hygiene`, `npm run package:check` (100
  entries) and `test/bench-compare.test.ts` (20 tests) are green; bundle deltas
  stay within the 2 % stop (`dist/index.js` +0.568 %, `dist/cli.js` +1.082 %,
  `dist/compat/cucumber-html-reporter.js` +0.144 %). No `src/` file changed in
  the follow-up; local browser e2e last ran on `c40431e` (518 passed / 10
  skipped).
- Final CI run 50420188333 on `b25ae0b`: all jobs green (hygiene, workflows,
  check 22/24/26, check-windows, package, e2e, e2e-macos).
- 4.2 reviews complete; 4.3 open for the user's merge/archive approval. PCA
  ran and passed, so the PCA counter resets; B-056 was code change #3.
