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
the no-bug path; on that path the packed tarball SHALL keep 97 entries (no
source maps) with only `package.json` metadata changed. Real parser bugs SHALL
be fixed in the same or next cycle with a narrowed deterministic regression;
output/bundle changes SHALL re-pin affected tests and document affected
input-adapter host rows or an approved exception.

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
- **THEN** no dependency, runtime, dist bundle or report bytes change and packed entries stay 97 (no source maps)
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

### Requirement: Publish runtime bundles and declarations without source maps

The published npm tarball SHALL omit all `.map` files via explicit positive `files` globs (`dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`) replacing `dist`; no separate GitHub Release source-map debug zip SHALL be published. Local `npm run build` and `dist/` SHALL still emit all three `.js.map` files and keep the `//# sourceMappingURL=...` comments in `dist/*.js` unchanged.

#### Scenario: Packed set excludes source maps without changing runtime bytes

- **WHEN** the built 0.9.0 tree is packed
- **THEN** the tarball has 97 entries: 19 non-`dist/` entries plus 74 declarations and 4 runtime bundles (78 `dist/` entries), with no `.map` path
- **AND** local `dist/` still holds all 81 entries including the 3 `.js.map` files and the 4 bundles keep their `sourceMappingURL` comments
- **AND** declaration count/hashes/manifest (74), bundle sizes (`495,084`/`421,271` and compat `18,696`/`300`), `CLIENT_SCRIPT`/`REPORT_CSS`, report hash `79bfda0b…` and runtime `dist/` bytes stay byte-identical (pure packaging change)
- **AND** the packed tarball shrinks from 884,259 B to about 416.6 kB (about 43% smaller than 0.8.0's 736,314 B) and from 100 to 97 entries

#### Scenario: Publish guard rejects packed maps and parity reads real pack output

- **WHEN** `scripts/package-check.mjs` `verifyPackList` inspects a list containing any `.map` path and `scripts/update-build-parity.mjs` computes `tarballEntries`
- **THEN** `verifyPackList` rejects the map with an explicit error and accepts the 97-entry packed list
- **AND** `scripts/update-build-parity.mjs` derives `tarballEntries` from actual packed output (`npm pack --dry-run --json --ignore-scripts` in a temp pack destination, extracting `files[].path`, sorting/deduping with `compareStrings`, confirming `package.json`), not by `statSync` on `files` globs, while `distEntries` keeps all 81 `dist/` files
- **AND** `package.json` `files` contains the four positive `dist/**/*` globs and neither `dist` nor any `.map` pattern

#### Scenario: Packed-map pins and local map tests stay scoped

- **WHEN** source-map, parity and packed-entry tests run after the packaging change
- **THEN** only tests pinning the packed 100-entry/81-dist membership or literal `package.json` `files` array change to 97 entries/78 `dist/` entries and the four positive dist globs; `distEntries` length 81, `EXPECTED_JS_BUNDLES`, `EXPECTED_SOURCE_MAPS` and local `dist` map/`sourceMappingURL` assertions stay unchanged
- **AND** no `src/`, report, client script, CSS, declaration or bundle file changes, and no GitHub Release debug zip is created or referenced by the release workflow or docs

#### Scenario: Maintainer decision and implementation evidence

- **WHEN** tasks 29.6 and 29.7 land
- **THEN** the 2026-12-24 maintainer decision (cards `slim-tarball-timing` "In 0.9.0 entfernen" and `maps-debug-asset` "einfach weglassen") is recorded in `docs/BACKLOG.md`, and `docs/CHANGELOG.md` `[0.9.0]` states the smaller tarball without source maps and no separate map Release zip
- **AND** `s28-evidence.md` records exact packed tarball bytes/entries/SHA-256 for npm 12.2.3 and host npm 10.8.2, `package:check` on 97 entries, packed host rows 1–5 smoke, and reviews SCR, CR, DAR and PCA

## MODIFIED Requirements

### Requirement: Keep the tarball set, bin and exports unchanged

The packed tarball SHALL contain 97 entries: 19 root/documentation files and 78 `dist` files (74 declarations and 4 JavaScript bundles, no source maps). `package.json` `files` SHALL replace `dist` with positive globs `dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`; `bin`, `exports`, `types` and version SHALL stay unchanged, and `package:check` SHALL pass `publint --strict` and `attw`.

#### Scenario: Tarball file set is unchanged

- **WHEN** the built package is packed
- **THEN** the tarball contains 8 root files, 11 listed `docs/*.md` files and 78 `dist` files
- **AND** the 78 `dist` files are exactly the 74 declarations and 4 JavaScript bundles, with no `.map` file
- **AND** local `dist/` still contains 81 files (74 declarations, 4 JavaScript bundles and 3 ESM source maps) and no added or removed declaration, bundle, map, chunk, config or source file appears

#### Scenario: Bin, exports and packed CLI smoke

- **WHEN** the package metadata and installed tarball are inspected
- **THEN** `bin.tolkira` remains `./dist/cli.js`, and `exports`, `types` and version are unchanged (only `files` changes to the four positive `dist/**/*` globs)
- **AND** the packed CLI smoke follows the CI package smoke: the installed bin prints help containing `Usage: tolkira`, and the minimal-fixture report (`test/fixtures/legacy/minimal.json`, title `Package smoke test`) is generated via the installed package's `dist/cli.js` as CI does; `--version` is verified on the built CLI, not claimed for the packed smoke
- **AND** the exact packed-file assertion normalizes both the npm 10 array and npm 12 object-keyed `npm pack --json` shapes (for example via `Object.values`/`packEntries`) so the 97-entry/78-dist assertion cannot silently skip

### Requirement: Prove build parity with tests and budgets

A committed parity fixture and tests SHALL assert the 81-file `dist` set, the 97-entry packed set (no maps), declaration hashes and manifest, CLI-only shebang, source maps, externals/chunks, the built CLI report SHA-256 and metadata/script/config invariants. Tests SHALL pin each JS bundle within its pre-change size plus 2 % (B-088 stop); pre/post five-run build wall-time medians SHALL be recorded in the gate record within the approved budget.

#### Scenario: Parity tests exercise the built tree

- **WHEN** `npm run check` runs (build followed by `test:coverage`)
- **THEN** the parity tests check the exact 81-file `dist` and 97-file packed sets, declaration hashes and manifest, built CLI report SHA-256, shebang, local `dist` maps, imports, bundle-size ceilings and metadata
- **AND** `package:check` is the packed publint/attw gate (`npm run build && node scripts/package-check.mjs`: build, pack, `verifyPackList`, `publint --strict`, `attw`) and does not run the parity tests
- **AND** `test/tooling-config.test.ts` pins the tsdown version, config shape and script wiring, including `dts: false` and `exports: false`
- **AND** `test/package-pdf.test.ts` checks `tsdown.config.mjs` for the `playwright-core` and compat externals
- **AND** tests fail if a declaration changes, an extra local `dist` file/chunk/map or unexpected packed entry appears, the shebang changes, minification is enabled, an external becomes bundled, the built report bytes change or a runtime/peer/export/bin field changes

#### Scenario: Size, time and full gate budgets

- **WHEN** the implementation is handed over
- **THEN** each JavaScript bundle is at most its pre-change size plus 2 % and the deltas are recorded, with tests pinning those bundle ceilings
- **AND** pre/post five-run build wall-time medians are recorded in the gate record and the post-change median stays at most 1.2× the pre-change median (tests pin bundle-size ceilings only; they do not assert wall time)
- **AND** the gate record includes the lockfile-resolved tsdown subtree versions (nested `rolldown@1.5.1` and `rolldown-plugin-dts@0.31.3`, not the root `rolldown@1.2.19`) and the packed-smoke report SHA-256
- **AND** `npm run hygiene`, `npm run check`, `npm run package:check` and `npm run test:e2e` pass
