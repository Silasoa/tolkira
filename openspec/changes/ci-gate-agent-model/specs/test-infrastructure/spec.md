# Spec Delta

## ADDED Requirements

### Requirement: Property-test input parsers with bounded deterministic runs

The repository SHALL use exact devDependencies `fast-check` `4.11.1` and
`@fast-check/vitest` `0.6.2` (dev-only; no runtime/bundle change) to
property-test the legacy JSON, Messages NDJSON, JUnit XML and Playwright JSON
parsers with fixed seeds, bounded runs/sizes/depth and explicit timeouts. Each
property SHALL assert normal return or ordinary-`Error` rejection (never hang,
crash, non-Error or unbounded allocation) and determinism; failing properties
SHALL NOT be deleted, skipped or weakened.

#### Scenario: Four parsers have bounded deterministic properties

- **WHEN** the property suite runs for legacy JSON, Messages NDJSON, JUnit XML
  and Playwright JSON
- **THEN** each parser either returns the documented envelope/result shape or
  rejects with an ordinary `Error` carrying its existing prefix
- **AND** malformed/adversarial generated inputs (bad types, wrong nesting,
  nulls, extreme numbers, controls, lone surrogates, huge entities/attributes,
  malformed tags/NDJSON lines, empty/oversized documents within bounds, unknown
  envelope/fields) never throw a non-Error, hang or crash the process
- **AND** repeated runs with the same seed and input are deterministic
- **AND** Playwright property inputs do not read filesystem attachments
  (`allowedRoots: []`, inline-only attachments) and use a fixed source/idPrefix

#### Scenario: Bounded CI cost and failure replay

- **WHEN** `npm run check` runs the property suite under coverage on CI
- **THEN** the suite has a fixed seed per property, bounded runs/sizes and a
  per-test timeout, and adds no unbounded wall-clock test
- **AND** a failing counterexample includes its seed/path and is added as a
  narrowed deterministic regression (or fixture) without loosening the property

### Requirement: Preserve default outputs for parser property tests

Property tests SHALL NOT change default output bytes, fixtures or bundles on
the no-bug path; on that path the packed tarball SHALL keep 100 entries with
only `package.json` metadata changed. Real parser bugs discovered SHALL be
fixed in the same or next cycle with a narrowed deterministic regression;
where a fix changes parser outputs or bundles, affected tests/outputs SHALL be
explicitly re-pinned and any affected input-adapter host rows documented or an
approved exception recorded.

#### Scenario: No product/runtime change for valid inputs

- **WHEN** the dependency change and property tests land without a discovered
  product bug
- **THEN** no `src/` file changes, bundles are byte-identical, `THIRD-PARTY-
  NOTICES.md` is unchanged and existing fixture/report/summary/CI bytes stay
  unchanged
- **AND** if a real parser bug is fixed, its behavior change, re-pinned
  outputs/bundles and tests are documented in the same/next cycle and the
  input-adapter host rows are scheduled or an approved written exception is
  recorded

### Requirement: Keep test filesystem probes shared

Filesystem capability probes and silent skip guards SHALL be hoisted into one
shared test helper without weakening skip conditions. `isContained` SHALL have
a scoped `node:fs`/`node:fs/promises` passthrough wrapper test pinning zero
filesystem calls without mocking the module under test. The history reader's
accepted at-cap boundary SHALL remain pinned by the existing
`test/history-window.test.ts:486-503` row without adding a duplicate.

#### Scenario: Shared probes preserve skip guards

- **WHEN** the baseline/sidecar reader, path-identity, output-scan, compat,
  cli-plan-paths and logo S7 probe copies use one shared helper
- **THEN** each suite keeps its existing skip condition and skip behavior
- **AND** all affected suites remain green

#### Scenario: `isContained` performs zero filesystem I/O

- **WHEN** the scoped `node:fs` and `node:fs/promises` passthrough test
  wrappers (actual functions preserved, including `realpathSync.native`) wrap
  an `isContained` call
- **THEN** `realpathSync`, `realpathSync.native`, `stat` and `realpath` are not
  invoked by `isContained`
- **AND** the module under test is not mocked and all existing table rows stay
  intact

#### Scenario: History cap boundary is pinned by the existing row

- **WHEN** the history reader's accepted at-cap boundary is reviewed in S23
- **THEN** `test/history-window.test.ts:486-503` is confirmed to pin the
  accepted exact `HISTORY_MAX_BYTES` (1,048,576) side and the rejected +1 side
- **AND** B-086 is reconciled against that existing row without adding a
  duplicate accepted-at-cap row or weakening the boundary assertions

### Requirement: Record CodeQL test and fixture dispositions explicitly

CodeQL test/fixture findings SHALL be fixed or dismissed only with explicit
recorded dispositions and explicit user approval of the dismissal list, reason
and comment (the golden-fixture list #24–#33/#35–#36 was approved 2026-12-22).
Golden HTML fixtures SHALL NOT be edited to silence code scanning; no CodeQL
settings or `paths-ignore` changes SHALL be made.

#### Scenario: CodeQL dispositions follow recorded approval and gates

- **WHEN** S23 fixes or dismisses CodeQL test/fixture findings
- **THEN** #14–#23 and #34 are fixed in test code, and #6 is fixed in the test
  helper (not dismissed)
- **AND** golden-fixture alerts #24–#33 and #35–#36 are dismissed as
  `used in tests` later in S23 (user-approved 2026-12-22) only after the
  test-code fixes are verified post-push, with each disposition recorded and
  each alert state verified via read-only API; no dismissal API call is made
  before those fixes are verified
- **AND** no CodeQL settings or `paths-ignore` changes are made and no golden
  HTML fixture is edited

### Requirement: Keep development scripts free of unsafe temp writes and path races

Local developer scripts SHALL create fixture/runner files with exclusive
creation and owner-only modes (or `mkdtemp`), SHALL serve/read benchmark and
stress outputs through opened handles rather than check-then-read path pairs,
and SHALL have targeted tests/probes. They are not published runtime code; no
product bundle or runtime dependency changes.

#### Scenario: Secure fixture/runner creation and handle-based reads

- **WHEN** `scripts/bench-compare-contract.mjs` prepares fixtures and runners
  and `scripts/bench-compare.mjs`/`scripts/stress.mjs` serve or read outputs
- **THEN** fixture/runner creation is exclusive with mode `0600` on POSIX (or
  uses `mkdtemp`) and reruns do not follow pre-existing symlinks while writing
  identical bytes
- **AND** static-file serving and stress output reading use one opened handle
  or buffer rather than a `stat` followed by a separate path read
- **AND** targeted tests and smoke probes pass without changing product
  bundles or runtime dependencies

### Requirement: Provide a local visual-history gallery script

The repository SHALL provide `scripts/visual-gallery.mjs`, its strict TypeScript/NodeNext declarations in `scripts/visual-gallery.d.mts`, and npm script `visual:gallery` using existing Playwright and built `dist/cli.js`, with no new dependency, product bundle change, CI gate or default-test browser launch. Missing `dist/cli.js` fails clearly without auto-building. Outputs/history stay in gitignored `.tmp/visual-history/` (or OS temp for transient reports) and are never tracked.

#### Scenario: Invocation and artifact isolation

- **WHEN** `npm run visual:gallery -- --tag s27` runs after `npm run build`
- **THEN** it writes captures, manifest and gallery only under a new unique gitignored `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-<suffix>]/` run directory plus the root `latest.json` pointer (updated only after success)
- **AND** the tracked working tree stays clean and temporary report/input files are cleaned from OS temp
- **AND** when `dist/cli.js` is missing the script exits non-zero with a clear build-first message and no partial run

#### Scenario: Same date and SHA iterations stay distinct

- **WHEN** the gallery runs twice on the same date and git SHA (for example before/after uncommitted edits)
- **THEN** the second run uses a unique suffix under the same `<YYYY-MM-DD>-<sha7>` base and leaves the first run directory, PNGs and manifest intact
- **AND** `latest.json` points at the second run, while previous selection for the gallery is the first distinct same-engine/OS run (not the current run itself)

#### Scenario: No product or gate change

- **WHEN** the script, npm entry and tests land
- **THEN** no dependency, runtime, dist bundle or report bytes change and packed entries stay 100
- **AND** `npm run check`, `npm test`, `npm run test:e2e` and CI do not invoke the gallery or launch its browser

### Requirement: Capture a deterministic visual fixture matrix

The gallery SHALL capture a deterministic matrix covering demo combo, empty-statuses, tag, baseline new-failure/fixed, failed-log and static; states default, failed-off, preset, search hit, search no-match, baseline fixed, dark, 1440×900, 390×844, 320×700 + 200 % text, Details, lightbox and print. `manifest.json` records git SHA/sha7/dirty, tag, date, unique run directory/suffix, engine, OS, Node/Playwright versions, report hashes/args and capture details.

#### Scenario: Matrix coverage and determinism

- **WHEN** the gallery matrix is built
- **THEN** it contains at least one capture for every required fixture category and state, with fixed viewports, color schemes and action/selector reproduction steps
- **AND** repeated runs produce the same capture ids, arguments, selectors and report hashes with no random/time-dependent report content or network access

#### Scenario: Manifest records reproducible facts

- **WHEN** a run completes
- **THEN** `manifest.json` carries git SHA/sha7/dirty state, tag, date, unique run directory/suffix, engine, OS/platform, Node/Playwright versions, each report's fixture/args/SHA-256/bytes and each capture's state, viewport, color scheme, selectors/actions and PNG path/hash
- **AND** PNGs and manifest stay under the ignored run directory; generated reports/inputs are not kept in the repository

### Requirement: Compare visual history locally and explicitly

The gallery SHALL write self-contained `index.html` (inline CSS, relative PNGs, no network/CDN) comparing latest and the previous distinct same-engine/OS run, degrading without a previous run. Optional explicit `--compare <prev>` SHALL canvas-diff matching-engine/OS PNGs via Playwright Chromium, write `diff.json`/`diff.png` with changed-pixel count/percentage/bbox and report without a threshold; mismatches fail clearly and diffs never run in check/CI.

#### Scenario: Latest and previous gallery

- **WHEN** a run has a previous distinct same-engine/OS run in history (including the same date+sha base from an uncommitted iteration) or none
- **THEN** `index.html` shows latest captures and, when present, the previous distinct same-engine/OS run found via `latest.json` and/or scanning run manifests, side by side per capture id with state/viewport/color-scheme/tag/report metadata
- **AND** missing previous or captures degrade cleanly, manifest/tag text is HTML-escaped, image links are relative and no external URL, font, script or CDN is present

#### Scenario: Explicit same-engine/OS pixel diff

- **WHEN** `--compare <prev>` names a previous run directory with the same engine and OS/platform (including a previous run directory sharing the same date+sha base from uncommitted iterations)
- **THEN** the script diffs matching PNGs on a Playwright Chromium canvas, writes `diff.json` with changed-pixel count/percentage/bounding box and `diff.png`, and reports results without failing on pixel count
- **AND** a mismatched engine/OS/platform exits non-zero with a clear message and writes no diff
- **AND** without `--compare` no diff is produced, and no dependency is added for diffing

### Requirement: Test and document visual-history workflow

Pure helpers, matrix, manifest, gallery escaping and `--compare` guards SHALL have fast unit tests without browser launches or tracked artifacts in default `npm test`, with `scripts/visual-gallery.d.mts` declaring helpers for strict TS/NodeNext imports. `docs/agents/visual-history.md` (linked from `CONTRIBUTING.md`/`docs/README.md`) documents the workflow, same-sha iterations, optional `--compare`, e2e and never committing `.tmp/visual-history/`.

#### Scenario: Unit tests stay fast and browser-free

- **WHEN** default Vitest suites run
- **THEN** tests cover matrix completeness/determinism, path/date/sha7/tag sanitization and unique-suffix non-clobbering run dirs, manifest shape/hashes/run dir, `latest.json` previous distinct same-engine/OS selection (including same-date/same-sha iterations), gallery HTML escaping, `--compare` argument/same-engine/OS guards (including same-sha previous dir) and diff statistics
- **AND** the gallery main/browser launch does not run and no tracked artifacts appear

#### Scenario: Workflow doc and bounded smoke evidence

- **WHEN** S27 completes
- **THEN** `docs/agents/visual-history.md` is linked from `CONTRIBUTING.md` and `docs/README.md` and tells agents to build, run `visual:gallery -- --tag <change>`, keep same-date/same-sha before/after iterations in distinct unique run directories, inspect `.tmp/visual-history/<...>/manifest.json` and `index.html`, optionally use `--compare <prev>`, keep e2e for interaction contracts and never commit generated history
- **AND** `s27-evidence.md` records a bounded real-run smoke check (manifest keys, PNG count/width, ignored dir, clean tracked tree), the gate results and full review-set status (SCR, CR, DAR, STR, SEC, PSA; PCA advisory, including PSA/DAR status)

### Requirement: Refresh markdown-it to external 15.2.1 without bundle or NOTICE drift

`package.json` SHALL set `dependencies["markdown-it"]` to `^15.2.1` (user-approved S28 security patch reason recorded in proposal Impact) and `package-lock.json` plus `node_modules` SHALL resolve `15.2.1` with updated `resolved`/`integrity`. `markdown-it` MUST stay external (not bundled), `THIRD-PARTY-NOTICES.md` and public `index.d.ts`/compat declarations unchanged, `npm audit` 0, and bump-only bundle size delta 0 B.

#### Scenario: Manifest, lockfile and installed markdown-it agree on 15.2.1

- **WHEN** the dependency pins in `build-parity`, `report-surfaces` and the lockfile are checked after the S28 bump
- **THEN** they read `^15.2.1` and lockfile/installed `markdown-it` version `15.2.1` with matching integrity hash
- **AND** transitive dependency specs (`linkify-it` etc.) match upstream 15.2.1 metadata and `npm audit` reports 0 vulnerabilities

#### Scenario: markdown-it stays external and notices stay unchanged

- **WHEN** `tsdown.config.mjs` external imports, built bundles and `THIRD-PARTY-NOTICES.md` are checked
- **THEN** `markdown-it` remains a bare external import (not inlined into `dist`) and `THIRD-PARTY-NOTICES.md` is byte-identical
- **AND** building before vs after only the dependency bump yields 0 B change in `dist/cli.js` and `dist/index.js` (any S28 code delta is measured separately as implementation evidence in 29.2/`s28-evidence.md`: final sizes never exceed hard non-regression byte bounds 502,583 B `dist/cli.js` and 427,294 B `dist/index.js`, `parity.json` `preChangeBytes` is set to measured final S28 sizes and `ceilingBytes` to `floor(preChangeBytes * 1.02)` per the standard S20-B +2% rule, and public `index.d.ts`/compat declaration byte-identity is verified there, not asserted as 29.1 Red)

### Requirement: Guard markdown-it nested image and bracket parsing cost

Unit tests SHALL render deeply nested `![`/`[` descriptions (at least 10,000 nested brackets and a bounded shortcut-reference nested-image pattern) through `renderDescription` or `renderReport` with a generous wall-time ceiling of under 5 s per case (Vitest timeout 10 s) and assert bounded, escaped alt-text-only output with no raw `<img` tags from images and no injected HTML/network fetches.

#### Scenario: Deeply nested image and bracket descriptions complete within budget

- **WHEN** descriptions with 10,000+ nested `![` and `[`/`]` sequences are rendered
- **THEN** each render completes in under 5,000 ms wall time and the Vitest case finishes well inside its 10 s timeout
- **AND** output size stays bounded (no exponential markup expansion)

#### Scenario: Nested image descriptions keep alt-text and escaping policy

- **WHEN** the nested bracket/image payloads contain angle-bracket markup such as `<script>` or link destinations
- **THEN** image tokens render as escaped alt text only (never `<img` elements or image `src` URLs)
- **AND** raw script/markup tags from the description are escaped and never emitted as executable HTML

#### Scenario: S28 maintainer spec approval covers the bump and Dependabot ignore rules

- **WHEN** the S28 spec is reviewed by the maintainer
- **THEN** approval explicitly covers the `markdown-it` patch range change `^15.2.0` -> `^15.2.1` and the Dependabot `ignore` version rules `>=1.66.0 <2.0.0` for `playwright` and `@playwright/test`
