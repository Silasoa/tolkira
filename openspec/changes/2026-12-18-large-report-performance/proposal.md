# Proposal

## Why

`docs/BACKLOG.md` B-056 (Performance, P3; local backlog row, no remote GitHub
issue exists yet) records the open large-report weakness from the 2026-11-24
performance comparison (`docs/research/performance-2026-11.md`). That historical
note measured Tolkira 0.6.0 (`9f656a8`) on a prior reference host: at 5,000
scenarios the single-string renderer peaked at **310 MiB** while the report took
**1.803 s** to finish loading (241,785 DOM nodes); the 10,000-scenario size was
not measured. Those numbers are historical context only and are not the
pre-change baseline for the current 0.7.1 tree or for this change's targets.

The current tree and host need a fresh, reproducible 5,000- and 10,000-scenario
pre-change baseline before implementation. This is a large-report and memory hot
path, and B-056 is code change #3 since the last PCA run (`docs/BACKLOG.md`
B-058 resolution note). A blind PCA review is therefore mandatory in addition to
the standard review set.

## What Changes

- Establish a reproducible 5,000- and 10,000-scenario benchmark for report
  generation and browser load on the current tree using deterministic fixtures,
  the recorded Windows/PowerShell reference host and protocol, and per-host
  fixture/report fingerprints (Messages hashes host-qualified; legacy fixture
  hashes host-independent).
- Capture a fresh pre-change baseline on the current HEAD and host for both
  sizes and both input formats, recording host identity fields, exact tool and
  browser pins, built version and commit, fixture counts and host-qualified
  SHA-256 hashes, generation wall time, peak RSS, report bytes and host-qualified
  report SHA-256, and browser
  load/context metrics with `externalRequests === 0`. Keep the 2026-11 note
  historical only.
- Define sample-aware performance targets from that same-host baseline for both
  sizes: lower peak memory for Messages reports, no-regression ceilings for
  generation time and browser load, byte-identical report files, and
  no-regression ceilings for legacy JSON. Exact target values are proposed in
  `design.md` §6 and require user approval before implementation.
- Profile 5,000 and 10,000 scenarios first, then prototype a lower-memory
  internal output approach against the current single-string renderer on the
  same fixtures and host. Adopt it only if measured evidence meets every
  approved target byte-identically and meets a concrete complexity criterion;
  otherwise stop, keep the single-string renderer, record the evidence and
  return the options to the user.
- When adopted, the CLI report-only path SHALL write the report atomically with
  no partial file or leftover temporary file on failure; public APIs, streams,
  PDF output, error messages, exit codes, warnings and output order SHALL stay
  unchanged in behaviour and bytes. No public API, CLI flag, schema or report
  feature changes.
- Update the benchmark harness, performance documentation, architecture and
  comparison docs and local backlog after implementation, and run the full gate
  plus blind SCR, CR, DAR, STR, SEC and PCA reviews. No version bump, tag, stage
  or publish.

Out of scope, deliberately:

- Report markup, CSS, catalog, client-bundle or DOM redesign, including lazy
  JavaScript rendering or changing the server-rendered shell. These would change
  report bytes and need a separate report-rendering decision, spec delta,
  characterization re-pin, browser/UXR/CMP pass; this draft assumes report bytes
  stay identical. The user must confirm whether a byte change is acceptable.
- Streaming input parsing or an incremental NDJSON model, lowering the
  in-memory input/model footprint by changing input loading, attachment
  externalisation or split assets (ADR 0006 unchanged), and any new public
  streaming API.
- PDF render performance, email/CI/history/manifest performance, competitor
  changes beyond running the existing Tolkira benchmark paths, a non-Windows or
  POSIX benchmark harness, and adding 5,000/10,000 browser runs to shared CI
  hosts. The existing 1,000-scenario stress run, ANSI budget and CI gates stay
  as they are.
- Changing the 10 MB report-size warning, stress budgets, input/attachment caps,
  output order or error messages.
- B-078 (logo bounded read), B-072 (build migration) or any other backlog item;
  no production code before user approval of this contract.

## Capabilities

### Modified Capabilities

- `performance`: adds the large-report benchmark protocol and scripts,
  recorded pre-change baseline and approved targets, profiling-first renderer
  decision, byte identity and atomic-output constraints, and the
  no-new-dependency rule.

### New Capabilities

None.

## Impact

- Benchmark and docs: `scripts/bench-compare.mjs` (reused for Tolkira-only
  5,000/10,000 runs, host-qualified fixture/report hashes, target evaluation)
  and a thin
  `npm run bench:report` script; a recorded performance note under
  `docs/research/`; `docs/ARCHITECTURE.md`, `docs/COMPARISON.md`,
  `docs/LIMITATIONS.md`, `docs/DROP-IN-VALIDATION.md` and `docs/BACKLOG.md`
  updated with the final measured outcome and decision.
- If the prototype is adopted: internal report generation and output seam in
  `src/render/`, `src/output.ts`, `src/run.ts` and `src/cli/execute.ts`; at most
  one new internal module under `src/` if the design needs it. Public
  `dist/index.d.ts`, export list, CLI options and tarball-visible behaviour stay
  unchanged. If the prototype is not adopted, `src/render/**` and
  `src/output.ts` stay untouched and the decision is recorded.
- Tests: new benchmark-evaluation and output-safety tests plus boundary
  fixtures for CSP hashes, report-size bytes, marker text, multi-byte/emoji,
  CRLF and lone-surrogate text, chunk boundaries, atomic write failure cleanup,
  option pairwise rows and CLI/API/stream byte equivalence. All hashes in
  `test/render-characterization.test.ts` (including the summary minus-example
  and two-run Trends hashes), both golden files, CLI
  output tests, PDF mocks and browser suite stay unchanged and green;
  `npm run hygiene`, `npm run check` and `npm run test:e2e` must pass.
- DROP-IN-VALIDATION exception: this change touches the renderer/report output
  seam, so the relevant real-host rows would normally apply. Because the change
  is constrained to byte-identical report output for every existing host input
  and leaves input adapters, print/PDF/email and the compatibility shim
  unchanged, the required host rows are not re-run for this change. The recorded
  substitute evidence is report SHA-256 identity against the pre-change build on
  the benchmark fixtures, all characterization hashes/goldens, CLI/API/stream
  byte-equivalence tests, the full three-engine browser gate
  (`npm run test:e2e`) and `npm run check`. The exception and its evidence are
  recorded in the change handover and `docs/DROP-IN-VALIDATION.md`; the next
  release reruns all five required host rows.
- Reviews: blind SCR, CR, DAR, STR, SEC (file output error boundary) and the
  mandatory blind PCA review of the implementation with the spec, diff and
  objective benchmark JSON. This adds no report feature, so CMP/UXR/ILA/PSA do
  not run unless the user approves a report-byte change.
- No new runtime or peer dependency, no model names, no version bump, tag,
  stage or publish.

## Decisions required before approval

1. **Exact target numbers (U1).** Confirm or change the target derivation and
   the reference-host target table in `design.md` §6, derived from the captured
   2026-12-18 baseline in `design.md` §1. Proposed rule for both 5,000 and
   10,000 scenarios: Messages peak RSS median ≤ the §6 binding whole-MiB
   ceiling derived from `ceil(0.75 × baseline median bytes)` rounded up to
   whole MiB (evaluated against ceiling × 2^20 bytes; 230 MiB at 5,000 and
   336 MiB at 10,000); generation and browser-load medians ≤
   `max(110 % of baseline median, baseline max sample)`; report file SHA-256
   identical to the single-host baseline report (byte identity). Legacy JSON
   uses the same sample-aware no-regression ceiling for all three metrics (with
   the binding whole-MiB RSS ceilings 340 MiB at 5,000 and 543 MiB at 10,000)
   and byte-identical report SHA-256. The exact target values in `design.md`
   §6 remain proposed pending this decision.
2. **Report-byte change (U2, binary).** Confirm that existing report HTML bytes
   must stay byte-identical (the default in this draft), or approve a
   report-byte change to pursue a lower browser load time. A byte change adds a
   `report-rendering` spec delta, re-pins all hashes in
   `test/render-characterization.test.ts` and both goldens, and adds
   UXR/CMP/browser work; the 5,000/10,000 load target would then be set to an
   actual improvement instead of a no-regression ceiling.
3. **Stop condition (U3).** Confirm that implementation stops and returns the
   profile and options to the user (keeping the single-string renderer; no
   partial writer) if the byte-identical prototype fails any of these: output
   bytes are not identical to the pre-change output; the approved peak-RSS,
   generation or browser-load target is missed at either 5,000 or 10,000; or
   the concrete complexity criterion in `design.md` §4.1 fails (no new
   dependency/public export/CLI flag/schema/markup change, changes confined to
   the internal seam with at most one new internal module, each built bundle
   within the 2 % stop rule in B-088, existing suites green).
