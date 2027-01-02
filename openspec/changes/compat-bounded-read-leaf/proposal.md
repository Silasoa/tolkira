# Proposal

## Why

The compat `ignoreBadJsonFile` directory scan hand-rolls its own bounded file
read: `src/compat/options.ts` currently opens each JSON candidate with
`O_RDONLY | O_NONBLOCK`, calls `handle.stat()` for the regular-file and
per-file 100 MB checks, allocates a descriptor-sized buffer, loops
`handle.read()`, decodes lossy UTF-8, strips one leading BOM, parses and closes
the handle in `finally` (`src/compat/options.ts:167-209`, measured at
`7c7eb99`, 0.11.1 release). That is a third copy of the policy
`readCappedText` (`src/sidecar.ts:29-72`) already owns for the History sidecar,
the Baseline reader and the input loader (`src/input/load.ts:155-170`).

The duplicate loop is security- and cap-sensitive code: a future change to the
non-blocking open, regular-file check, descriptor-size bound, UTF-8 policy or
one-BOM rule would have to be made in three places and could drift in the
compat shim. The backlog row B-107 records the candidate as **Worth exploring**
from the 2027-01-02 architecture review; this slice folds the compat scan onto
the shared leaf while keeping every compat warning, order, cap and output
unchanged. It is a `skip_specs` internal seam with zero observable byte change:
the compat merged sidecar, report, summary and warning bytes stay identical,
and all declaration hashes stay unchanged.

Bundle caveat surfaced by the current build: the compat ESM bundle carries only
its own scan loop and tree-shakes the shared leaf out today. Moving the scan
onto `readCappedText` removes one copy and adds the shared leaf to that bundle;
it can therefore grow from leaf plumbing (see `design.md`,
"Bundle expectation and budget"). Current compat ESM is 18,761 B against a
19,136 B (+2 %) ceiling, so the measured delta is a hard-stop decision point
before implementation unless it stays inside the +2 % rule.

No remote tracking issue exists for this slice; the tracker is the local
backlog row B-107. If an issue is opened for this work, one independent IR
(Issue Review) runs before it is posted.

## What Changes

- Make the compat `ignoreBadJsonFile` scan consume `readCappedText` from
  `src/sidecar.ts` instead of carrying its own open/stat/read/decode/BOM loop.
  The scan keeps its own policy: exact warning strings and order, per-file
  oversized warning after the handle stat, pre-read cumulative total-cap
  rejection through `addInputBytes`/`MAX_TOTAL_INPUT_BYTES`, lossy decoding,
  one-BOM strip, the legacy feature-array predicate and the final
  `No valid JSON reports in <jsonDir>.` error.
- Leave compat merge logic (`src/compat/cucumber-html-reporter.ts`), the `stripBom`
  helper it imports, and every public option/export unchanged. `src/sidecar.ts`
  itself needs no code change: its existing `reject`, `cap`, `capReason`,
  `decoding`, `stripBom` and `onSize` hooks already cover the scan.
- Extend the structural seam pin so the four bounded text readers (Baseline,
  History, input loader and compat scan) all import `readCappedText` and the
  compat scan contains no private fs handle loop; add compat scan edge tests
  for stat/read failures, short reads, lossy UTF-8, exact-one-BOM, close
  cleanup and all-invalid selection.
- Update the existing `src/input/load` compat-scan sentence in
  `docs/ARCHITECTURE.md` to name the shared leaf; record any approved compat
  bundle baseline update in the same paragraph.
- Re-record the build-parity fixture only if the compat ESM bundle size
  changes, through the approved npm path with a lineage-preserving baseline
  label; update only the measured compat ceiling/baseline pins.

Out of scope, deliberately:

- any change to compat warning text, warning order, valid-file selection,
  total-cap timing, the 100 MB (104,857,600 B) cap, BOM stripping, lossy UTF-8
  decoding, the feature-shape predicate, report/summary/HTML/merged-sidecar
  bytes or the `ignoreBadJsonFile: false` path;
- any change to `src/compat/cucumber-html-reporter.ts`, `src/sidecar.ts`,
  `src/input/load.ts`, `src/history.ts`, `src/baseline.ts`, the compat CJS
  wrapper, `stripBom`'s export, `readFeatures` or the sidecar merge/write path;
- any new module, root allowlist entry, dependency, config option, declaration
  path or public API; no report-shell, client, PDF, email, CI or i18n work;
- other B-107-adjacent or architecture candidates (B-106 failure evidence,
  B-108 CLI options mirror, B-109 history seam, B-101–B-105 follow-ups, B-073
  verification work, B-091/B-092/B-020/B-023/B-024/B-100);
- a version bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is a behaviour-preserving internal seam, so
`skip_specs` is set per `docs/agents/internal-seam-template.md` and the
archived `2026-11-28-sidecar-reader`, `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary`, `2026-11-28-report-view-split`,
`2026-11-29-path-identity`, `2027-01-02-message-format-leaf` and
`2027-01-02-feature-layout-planner` precedents. Acceptance criteria AC1-AC7
live in `design.md` and are exercised by the tests and pins named in `tasks.md`.

## Impact

- Public API and declarations: unchanged and byte-identical. No source module
  is added or removed, no declaration path or signature changes;
  `dist/sidecar.d.ts` (`be49e78d…`), `dist/compat/options.d.ts` (`44dc2263…`),
  `dist/index.d.ts` (`1a222efa…`) and the other public hashes stay unchanged;
  dist entries 92, tarball entries 108, declarations 85 (84 `.d.ts` + 1
  `.d.cts`), non-map dist 89 and manifest hash `49016604…` stay unchanged.
- Output bytes: unchanged and pinned. Report characterization hashes, both
  goldens, report parity SHA `eba3e404…`, summary, CI, email, history,
  manifest, capabilities, help, version, client script (17,487 B / `fb906f80…`),
  baseline script, CSS and catalogs stay identical; compat `generate` output
  (HTML and merged `<output>.json` sidecar) and warnings stay byte-identical
  for the same inputs.
- Bundle expectation: `dist/cli.js` (517,728 B, ceiling 528,082 B),
  `dist/index.js` (441,660 B, ceiling 450,493 B) and
  `dist/compat/cucumber-html-reporter.cjs` (300 B, ceiling 306 B) are expected
  byte-identical because only `src/compat/options.ts` changes and it is
  imported only by the compat ESM entry. `dist/compat/cucumber-html-reporter.js`
  (18,761 B, ceiling 19,136 B) changes by construction (it carries the scan
  loop and currently tree-shakes `readCappedText` out). The template's ±500 B
  diagnostic trigger and >2 % hard stop apply; because 2 % of this bundle is
  only 375 B, a measured compliant delta must be recorded and a larger delta
  requires the explicit bundle-budget decision in `design.md` before
  implementation. All parity pins update only through the approved npm path.
- Test surface: add edge tests in
  `test/compat/compat-ignore-bad-handle-s23.test.ts` and extend the shared-leaf
  structural pin in `test/baseline/sidecar-reader.test.ts`; keep all existing
  assertions unchanged. Only an approved compat bundle re-record may touch
  `test/fixtures/build/parity.json`, `test/tooling/build-parity.test.ts`
  (baseline token/expected compat bytes/comment) and the compat ceiling line in
  `test/report/display-uri-hardening-s9.test.ts` (line-neutral at 2,069 lines).
- DROP-IN: this touches the compatibility shim's read path. No observable
  output byte changes; the coordinator should record the no-host-row exception
  in `gate-evidence.md` (or require the relevant/full five-row host matrix if
  revoked), as with the byte-identical internal seams.
- Backlog: B-107 stays untouched in this change; the coordinator resolves it
  after the change lands and archives. No `README.md`, `docs/CHANGELOG.md`,
  `package.json`, version, tag, stage or publish is touched.
