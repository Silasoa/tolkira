# Spec Delta

## MODIFIED Requirements

### Requirement: Organize render unit tests by flow

The render unit suite under `test/render/` SHALL be split into focused files that each cover one report flow or the renderer module that owns it. A file SHOULD stay at or below the 800-line soft threshold; a larger file SHALL cover exactly one coherent flow, state that flow in its file header, and stay below the 1200-line hard limit or on the pinned ratchet allowlist.

#### Scenario: Render flow has one owner

- **WHEN** a reader looks for the tests of the report shell, outlines, hooks,
  rules, triage, matrix, diagnostics, source strip, open state or empty runs
- **THEN** each flow has one named test file
- **AND** a failure in that flow points at that file

#### Scenario: Large test file

- **WHEN** a render test file is longer than the 800-line soft threshold
- **THEN** its header states the single flow it covers
- **AND** the file stays below the 1200-line hard limit or is on the pinned over-limit allowlist

### Requirement: Preserve assertion inventory

Moving a test SHALL NOT delete, skip, merge away or weaken an existing
assertion. The static assertion inventory SHALL be preserved except for the
two named moves in the change tasks. No matcher SHALL be loosened.

#### Scenario: Assertion inventory

- **WHEN** the old render suite and browser report spec are compared with the
  split files
- **THEN** the render suite stays at 485 static `expect(` lines: 484 in the
  ten split files plus 1 in `test/helpers/render-helpers.ts`
- **AND** the browser report spec has 466 static `expect(` lines before; after,
  the split spec files contain 417 and the shared `writeReport` helper contains
  1, for 418 across the moved suite
- **AND** the 49 inline report-creation checks (47 `expect(code).toBe(0)` plus
  the diagnostic test's `expect(undefinedCode)` and `expect(ambiguousCode)`)
  collapse into the helper's one check
- **AND** the ANSI expected string changes value in place, so its count is
  unchanged
- **AND** the 417 figure covers only the moved report-spec assertions; the 14
  touched browser specs total 472 because `responsive.spec.ts` already had 55
  viewport assertions
- **AND** no matcher changes from a strong form to a weaker one
- **AND** a reviewer verifies every moved assertion

#### Scenario: Documented data change

- **WHEN** a shared fixture unification changes a literal expectation
- **THEN** the change tasks record the old value, the new value and the reason
- **AND** the test still asserts the same behaviour class

### Requirement: Share fixture paths

Fixture paths in the touched suites SHALL use `test/helpers/fixtures.ts`.

#### Scenario: Fixture helper

- **WHEN** a moved test needs a Messages, legacy, JUnit or Playwright fixture
- **THEN** it imports the matching helper from `test/helpers/fixtures.ts`
- **AND** no moved test builds the path with `new URL('./fixtures/...')`

### Requirement: Share the ANSI payload

The hostile terminal payload SHALL have one shared source for the unit and
browser tests.

#### Scenario: One ANSI payload

- **WHEN** the unit stripping test and the browser copy test need hostile
  terminal input
- **THEN** both import `test/helpers/ansi-payload.ts`
- **AND** both assert the shared visible text and their forbidden escape
  families
- **AND** the visible-sample change is recorded in the change tasks

### Requirement: Keep the characterization baseline

The committed render characterization hashes and golden HTML files SHALL stay unchanged unless a change intentionally changes rendered output; such a change SHALL record every re-pinned hash and file plus the inspected reason (shell re-pin: markup/CSS delta; content re-pin: corrected output rule). The baseline is the canonical full-document hash table in `test/render/render-characterization.test.ts` and both golden HTML files; a checkout-line-ending mismatch SHALL be diagnosed, not re-recorded.

#### Scenario: Intentional re-pin

- **WHEN** a change intentionally changes rendered output
- **THEN** every changed hash and golden file is re-pinned in the same change
- **AND** the change record names the diff and the rule that caused it
- **AND** an unchanged fixture keeps its old hash

#### Scenario: Characterization unchanged

- **WHEN** a change does not intentionally change rendered output
- **THEN** the canonical characterization hash table in
  `test/render/render-characterization.test.ts` and both golden HTML files are
  unchanged
- **AND** `git diff` shows no change in the hash list or
  `test/fixtures/render-golden/*.html`

#### Scenario: Checkout line endings

- **WHEN** the hashes fail in a fresh checkout
- **THEN** a CRLF checkout is diagnosed with `git ls-files --eol` and
  `core.autocrlf`
- **AND** the hashes are never re-recorded to hide the mismatch

### Requirement: Keep all emitted declarations byte-identical

After the structure change, 82 declarations — 81 `dist/**/*.d.ts` files including `dist/index.d.ts` and `dist/compat/cucumber-html-reporter.d.ts`, plus `dist/compat/cucumber-html-reporter.d.cts` — SHALL be emitted by one `tsc -p tsconfig.build.json` pass from `src/**/*.ts` and `src/**/*.cts` with `rootDir: "src"`. Public declarations stay byte-identical; internal declaration paths, hashes and manifest re-pin through `npm run parity:update`.

#### Scenario: Public declaration hashes are pinned

- **WHEN** the declarations are built
- **THEN** `dist/index.d.ts` has SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
- **AND** `dist/compat/cucumber-html-reporter.d.ts` has SHA-256
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
- **AND** `dist/compat/cucumber-html-reporter.d.cts` has SHA-256
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- **AND** the declaration manifest hash over all 82 declarations is re-pinned in
  `test/fixtures/build/parity.json` and `EXPECTED_MANIFEST_SHA256` by
  `npm run parity:update`, while `publicDeclarationHashes` stay unchanged at
  the three hashes above

#### Scenario: One declaration pass emits the unchanged set

- **WHEN** the build runs
- **THEN** `tsconfig.build.json` compiles `src/**/*.ts` and `src/**/*.cts`
  with declaration-only emit to `dist`
- **AND** `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs` and the
  `postbuild` script are absent
- **AND** the emitted declaration set is 82 files (81 `.d.ts` and one `.d.cts`)
  and public declaration bytes match the pre-change hashes above; internal
  declaration paths and manifest re-pin via `npm run parity:update` and
  `dist/version.d.ts` stays byte-identical because no version bump occurs

### Requirement: Keep the tarball set, bin and exports unchanged

The packed tarball SHALL contain 105 entries: 19 root/documentation files and 86 `dist` files (82 declarations and 4 JavaScript bundles, no source maps). `package.json` `files` SHALL keep the four positive globs `dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`; `bin`, `exports` and `types` SHALL stay unchanged, version changes only on approved release bumps, and `package:check` SHALL pass `publint --strict` and `attw`.

#### Scenario: Tarball file set is unchanged

- **WHEN** the built package is packed
- **THEN** the tarball contains 8 root files, 11 listed `docs/*.md` files and 86 `dist` files
- **AND** the 86 `dist` files are exactly the 82 declarations and 4 JavaScript bundles, with no `.map` file
- **AND** local `dist/` contains 89 files (82 declarations, 4 JavaScript bundles and 3 ESM source maps) with no stray bundle, map, chunk or config file

#### Scenario: Bin, exports and packed CLI smoke

- **WHEN** the package metadata and installed tarball are inspected
- **THEN** `bin.tolkira` remains `./dist/cli.js`, and `exports` and `types` stay unchanged (only `files` uses the four positive `dist/**/*` globs); approved release bumps update `version` as specified elsewhere
- **AND** the packed CLI smoke follows the CI package smoke: the installed bin prints help containing `Usage: tolkira`, and the minimal-fixture report (`test/fixtures/legacy/minimal.json`, title `Package smoke test`) is generated via the installed package's `dist/cli.js` as CI does; `--version` is verified on the built CLI, not claimed for the packed smoke
- **AND** the exact packed-file assertion normalizes both the npm 10 array and npm 12 object-keyed `npm pack --json` shapes (for example via `Object.values`/`packEntries`) so the 105-entry/86-dist assertion cannot silently skip

### Requirement: Keep report and machine output bytes unchanged

The structure change SHALL leave every report characterization hash, both golden files and all report, summary, CI, email, history, manifest, capabilities, help and version bytes byte-identical to the pre-change build; tests may move or consolidate duplicate full-document pins without re-recording any hash or golden, and fixtures/goldens SHALL NOT be edited. Later approved client/catalog/version changes SHALL re-pin affected hashes deliberately under the byte-scope and build-parity rules.

#### Scenario: Report bytes and golden files stay unchanged

- **WHEN** the characterization and golden suites run after the S28 build change
- **THEN** every canonical `test/render/render-characterization.test.ts`
  SHA-256 literal (nine fixture rows, summary minus example, Trends and the
  absorbed option-variant rows) and both golden HTML files are unchanged from
  the pre-change tree
- **AND** default, static, locale, baseline, history, attachments, summary,
  CI, email, manifest, capabilities, help and version outputs are unchanged
  (later approved client-script, catalog and version changes re-pin affected
  hashes deliberately under the byte-scope and build-parity rules)

#### Scenario: Built CLI produces the pinned report bytes

- **WHEN** the parity test invokes the built CLI (or packed bin) on
  `test/fixtures/legacy/happy.json` with `--title Characterization` and an
  explicit output file
- **THEN** at the S28 build-change baseline the output report has SHA-256
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`; later
  approved client-script, catalog or version changes re-pin
  `EXPECTED_REPORT_SHA256` via `npm run parity:update`, never by weakening the
  parity test
- **AND** the packed-bin smoke report SHA-256 is recorded in the gate record

### Requirement: Prove build parity with tests and budgets

A committed parity fixture and tests SHALL assert the 89-file `dist` set, the 105-entry packed set (no maps), declaration hashes and manifest, CLI-only shebang, source maps, externals/chunks, the built CLI report SHA-256 and metadata/script/config invariants. Tests SHALL pin each JS bundle within its pre-change size plus 2 % (B-088 stop); pre/post five-run build wall-time medians SHALL be recorded in the gate record within the approved budget.

#### Scenario: Parity tests exercise the built tree

- **WHEN** `npm run check` runs (build followed by `test:coverage`)
- **THEN** the parity tests check the exact 89-file `dist` and 105-file packed sets, declaration hashes and manifest, built CLI report SHA-256, shebang, local `dist` maps, imports, bundle-size ceilings and metadata
- **AND** `package:check` is the packed publint/attw gate (`npm run build && node scripts/package-check.mjs`: build, pack, `verifyPackList`, `publint --strict`, `attw`) and does not run the parity tests
- **AND** `test/tooling/tooling-config.test.ts` pins the tsdown version, config shape and script wiring, including `dts: false` and `exports: false`
- **AND** `test/tooling/package-pdf.test.ts` checks `tsdown.config.mjs` for the `playwright-core` and compat externals
- **AND** tests fail if a declaration changes, an extra local `dist` file/chunk/map or unexpected packed entry appears, the shebang changes, minification is enabled, an external becomes bundled, the built report bytes change or a runtime/peer/export/bin field changes

#### Scenario: Size, time and full gate budgets

- **WHEN** the implementation is handed over
- **THEN** each JavaScript bundle is at most its pre-change size plus 2 % and the deltas are recorded, with tests pinning those bundle ceilings
- **AND** pre/post five-run build wall-time medians are recorded in the gate record and the post-change median stays at most 1.2× the pre-change median (tests pin bundle-size ceilings only; they do not assert wall time)
- **AND** the gate record includes the lockfile-resolved tsdown subtree versions (nested `rolldown@1.5.1` and `rolldown-plugin-dts@0.31.3`, not the root `rolldown@1.2.19`) and the packed-smoke report SHA-256
- **AND** `npm run hygiene`, `npm run check`, `npm run package:check` and `npm run test:e2e` pass

### Requirement: Preserve default outputs for parser property tests

Property tests SHALL NOT change default output bytes, fixtures or bundles on
the no-bug path; on that path the packed tarball SHALL keep 105 entries (no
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

### Requirement: Property-test input parsers with bounded deterministic runs

The repository SHALL use exact devDependencies `fast-check` `5.0.1` and `@fast-check/vitest` `0.6.2` (dev-only; no runtime/bundle change) to property-test the legacy JSON, Messages NDJSON, JUnit XML and Playwright JSON parsers with fixed seeds, bounded runs/sizes/depth and explicit timeouts. Each property SHALL assert normal return or ordinary-`Error` rejection (never hang, crash, non-Error or unbounded allocation) and determinism; failing properties SHALL NOT be deleted, skipped or weakened.

#### Scenario: Four parsers have bounded deterministic properties

- **WHEN** the property suite runs for legacy JSON, Messages NDJSON, JUnit XML
  and Playwright JSON with `fast-check` `5.0.1`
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

#### Scenario: Exact 5.0.1 pin and ESM namespace import compatibility

- **WHEN** `package.json` and `package-lock.json` are inspected after the dependency slice
- **THEN** `devDependencies["fast-check"]` and lockfile root `devDependencies["fast-check"]` equal `'5.0.1'` and lockfile `node_modules/fast-check` resolves version `5.0.1` with verified `integrity` and official `https://registry.npmjs.org/fast-check/-/fast-check-5.0.1.tgz` `resolved` URL
- **AND** `test/input/parser-properties-s22.test.ts` continues to use namespace import `import * as fc from 'fast-check'` (no default import, no removed `asyncProperty`/`unbiased`/`timeout`/`reporter` options) with unchanged property assertions, fixed seeds and bounded run counts

#### Scenario: Dependency-only fast-check major bump needs no parser code change

- **WHEN** a `fast-check` major bump such as `4.11.1` -> `5.0.1` lands with no parser production-code change
- **THEN** no artificial parser code change is required and parser behavior, summary and default report outputs stay unchanged
- **AND** existing property assertions, fixed seeds, bounded runs and failure replay stay intact

### Requirement: Publish runtime bundles and declarations without source maps

The npm tarball SHALL omit all `.map` files via four positive `files` globs (`dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`) replacing `dist`; no source-map debug zip SHALL be published. Local `npm run build` and `dist/` SHALL still emit the three `.js.map` files and keep `//# sourceMappingURL=...` comments in `dist/*.js` unchanged. Counts and zero packed `.map` stay; later approved changes re-pin via `npm run parity:update`.

#### Scenario: Packed set excludes source maps without changing runtime bytes

- **WHEN** the built tree is packed after the structure change
- **THEN** the tarball has 105 entries: 19 non-`dist/` entries plus 82 declarations and 4 runtime bundles (86 `dist/` entries), with no `.map` path
- **AND** local `dist/` holds all 89 entries including the 3 `.js.map` files and the 4 bundles keep their `sourceMappingURL` comments
- **AND** declaration count, hashes and manifest re-pin deliberately via `npm run parity:update` while public declaration hashes stay `1a222efa…`, `cfc76693…` and `eaf9f492…`, `CLIENT_SCRIPT`/`REPORT_CSS`, report hash `b4418979…` and runtime outputs stay byte-identical (the 0.9.0 packaging baseline was 97 entries, 74 declarations and 81 local `dist/` entries, with the packed tarball about 416.6 kB vs 0.8.0's 736,314 B)

#### Scenario: Publish guard rejects packed maps and parity reads real pack output

- **WHEN** `scripts/package-check.mjs` `verifyPackList` inspects a list containing any `.map` path and `scripts/update-build-parity.mjs` computes `tarballEntries`
- **THEN** `verifyPackList` rejects the map with an explicit error and accepts the 105-entry packed list
- **AND** `scripts/update-build-parity.mjs` derives `tarballEntries` from actual packed output (`npm pack --dry-run --json --ignore-scripts` in a temp pack destination, extracting `files[].path`, sorting/deduping with `compareStrings`, confirming `package.json`), not by `statSync` on `files` globs, while `distEntries` keeps all 89 `dist/` files
- **AND** `package.json` `files` contains the four positive `dist/**/*` globs and neither `dist` nor any `.map` pattern

#### Scenario: Packed-map pins and local map tests stay scoped

- **WHEN** source-map, parity and packed-entry tests run after the structure change
- **THEN** only tests pinning packed membership change to 105 entries / 86 `dist/` entries and the four positive dist globs; `distEntries` length 89, `EXPECTED_JS_BUNDLES`, `EXPECTED_SOURCE_MAPS` and local `dist` map/`sourceMappingURL` assertions stay unchanged
- **AND** no public report, client script, CSS, public declaration or runtime bundle contract changes beyond the approved 2% stop rule and parity re-pin, and no GitHub Release debug zip is created or referenced by the release workflow or docs

#### Scenario: Maintainer decision and implementation evidence

- **WHEN** the structure change lands and its gate record is written
- **THEN** the 2026-12-24 maintainer decision on slim tarballs and omitted map assets is recorded in `docs/BACKLOG.md`, and the structure gate record records exact packed tarball bytes/entries/SHA-256 for npm 12.2.3 and host npm 10.8.2, `package:check` on 105 entries, packed host rows 1–5 smoke, and the review set SCR, CR, DAR, STR, SEC and PCA

### Requirement: Keep dependency pins, PDF peer metadata and Dependabot groups aligned

Manifest, lockfile, workflow and Dependabot pins SHALL stay aligned on current versions: `fast-xml-parser` `^5.12.2` (lock `5.12.2`), `playwright`/`@playwright/test` `^1.66.1` (lock `1.66.1` with `playwright-core`), optional peer `playwright-core` `^1.65.0 || ^1.66.0`, exact `fast-check` `5.0.1`, and Dependabot policy per `Keep dependencies current and lint the workflows`. `CONTRIBUTING.md` and `docs/BACKLOG.md` SHALL record the current-stable policy.

#### Scenario: Dependency and peer guard tests assert the bumped versions

- **WHEN** the dependency manifest/lockfile tests (`test/tooling/build-parity.test.ts`, `test/tooling/report-surfaces.test.ts`, `test/tooling/package-pdf.test.ts`, `test/tooling/workflow-config.test.ts`, `test/tooling/s28-dependency-pins.test.ts`) run
- **THEN** they assert `fast-xml-parser` `^5.12.2` in `package.json` and lockfile root, lockfile `node_modules/fast-xml-parser` version `5.12.2` with official resolved URL and integrity matching `npm view fast-xml-parser@5.12.2 dist.integrity` (and transitive lock entries `fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` matching the lockfile), `playwright` `^1.66.1` and `@playwright/test` `^1.66.1` and lockfile `playwright`/`playwright-core`/`@playwright/test` `1.66.1`, `peerDependencies['playwright-core']` equal to `'^1.65.0 || ^1.66.0'` and optional peer metadata unchanged
- **AND** `npm ls` reports a clean dependency tree with no peer conflict and `npm audit` reports 0 vulnerabilities

#### Scenario: Playwright 1.66 WebKit layout timeout is scoped and assertions stay strong

- **WHEN** `test/e2e/parity-metadata.spec.ts` test `falls back above the ANSI byte boundary` runs in Chromium, Firefox and WebKit on Playwright 1.66.1
- **THEN** Chromium and Firefox use the default timeout (`playwright.config.ts` has NO global `timeout`/`actionTimeout`/`navigationTimeout` overrides), while WebKit receives a test-local `test.setTimeout(120_000)` inside a `testInfo.project.name === 'webkit'` guard in the test callback `async ({ page }, testInfo) => { if (testInfo.project.name === 'webkit') test.setTimeout(120_000); ... }` with a code comment citing the measured WebKit ~26 s per `<pre>` expansion layout behavior on 1.66.x vs ~1.5 s on 1.65.1 and `docs/BACKLOG.md`
- **AND** `playwright.config.ts` global/default timeout, all three browser projects and every assertion in `falls back above the ANSI byte boundary` (`boundary-262144.log` ANSI `<pre span>` visible, `boundary-262145.log` `pre span` count 0 and `pre` containing `xxxx`) are unchanged, and `docs/BACKLOG.md` updates the `Playwright 1.65.1 pin` item to record the 1.66.1 adoption, measured timeout and trigger to remove the scoped timeout when WebKit layout is fixed upstream

#### Scenario: Dependency-currency policy and missing-engine guidance stay in sync

- **WHEN** `CONTRIBUTING.md`, `docs/BACKLOG.md`, `src/pdf.ts`, `.github/workflows/ci.yml` and public PDF install docs are checked
- **THEN** `CONTRIBUTING.md` and `docs/BACKLOG.md` state the current-stable dependency policy (prefer current stable versions, prompt Dependabot review, minor/patch grouping with separate major PRs over long-lived `ignore` rules, and version pins only with a measured reproduction and concrete lift trigger)
- **AND** `src/pdf.ts` `INSTALL_GUIDANCE`, `.github/workflows/ci.yml` `grep -qF` check, `test/cli/cli-pdf.test.ts`, `test/tooling/package-pdf.test.ts` and public install docs (`README.md`, `llms.txt`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`) agree on `npm i -D playwright-core@^1.66.0`, and missing-engine `--pdf` tests still exit 1 with no partial PDF and unchanged `FAKE_PEER_LOADED` resolution tests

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
- **THEN** no dependency, runtime, dist bundle or report bytes change and packed entries keep the current map-free count pinned in `test/fixtures/build/parity.json` (105 after the structure change, no source maps)
- **AND** `npm run check`, `npm test`, `npm run test:e2e` and CI do not invoke the gallery or launch its browser

### Requirement: Keep test filesystem probes shared

Filesystem capability probes and silent skip guards SHALL be hoisted into one
shared test helper without weakening skip conditions. `isContained` SHALL have
a scoped `node:fs`/`node:fs/promises` passthrough wrapper test pinning zero
filesystem calls without mocking the module under test. The history reader's
accepted at-cap boundary SHALL remain pinned by the existing
existing `test/history/history-window.test.ts` accepted at-cap row without adding a duplicate.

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
- **THEN** the existing `test/history/history-window.test.ts` row is confirmed to pin the
  accepted exact `HISTORY_MAX_BYTES` (1,048,576) side and the rejected +1 side
- **AND** B-086 is reconciled against that existing row without adding a
  duplicate accepted-at-cap row or weakening the boundary assertions

## ADDED Requirements

### Requirement: Enforce the deterministic file-size and root-entry ratchet

`npm run hygiene` SHALL enforce physical-line thresholds — `src` 600/900, unit tests 800/1200, e2e specs 600/1000, helpers 400/600 — with soft as advisory and hard as failure. New root files in `src/` or `test/` SHALL be rejected beyond committed shrinking root allowlists; each over-hard file SHALL be on a committed allowlist pinned to its exact line count, which may only shrink or be removed. Generated sources, `test/fixtures/**` and lockfiles SHALL be exempt.

#### Scenario: Hard limit failure and boundary

- **WHEN** a tracked in-scope file has one line above its hard threshold and is not allowlisted
- **THEN** `npm run hygiene` exits non-zero naming the file, line count and hard limit
- **AND** a file at exactly its hard threshold passes

#### Scenario: Soft limit is advisory

- **WHEN** an in-scope file is above its soft threshold and at or below its hard threshold
- **THEN** `npm run hygiene` exits zero and reports it only as advisory
- **AND** threshold boundaries use the physical line-count formula for LF, CRLF, missing trailing newline and empty files

#### Scenario: Root allowlist only shrinks

- **WHEN** a tracked file directly at the `src/` or `test/` root is not in the committed root allowlist
- **THEN** hygiene exits non-zero naming the file
- **AND** an allowlisted root path that is no longer present as a tracked root file also fails
- **AND** the post-change test root allowlist is empty because all unit tests live in domain folders and all helpers in `test/helpers/`

#### Scenario: Over-limit allowlist pins exact lines

- **WHEN** an allowlisted file grows by one line above its pinned count, shrinks without lowering its pin, or drops to or below its hard threshold while still listed
- **THEN** hygiene exits non-zero with an actionable message
- **AND** an allowlisted file at exactly its pinned count above the hard threshold passes

#### Scenario: Generated sources and fixtures are exempt

- **WHEN** generated sources (`src/render/client-bundle.ts`, `src/i18n/catalogs.ts`, `src/render/styles.ts`, locale JSON) or any file under `test/fixtures/**` is over a threshold or root rule
- **THEN** the size ratchet reports no finding

#### Scenario: Ratchet positive and negative cases are tested

- **WHEN** the dedicated ratchet unit tests run
- **THEN** they cover each threshold class at soft-1/soft/soft+1 and hard-1/hard/hard+1, the line-count formula edge cases, new and stale root entries, allowlist growth/shrink/stale-under-hard cases, generated/fixture exemptions and the current tree passing hygiene with exit 0

### Requirement: Document code-health and test-layout rules

`AGENTS.md` SHALL state KISS, DRY, SOLID and YAGNI, splitting by seam rather than line count, deep modules with small honest interfaces and no thin pass-through wrapper files, the `test/` layout (domain folders mirroring `src/`, helpers in `test/helpers/`, frozen `test/fixtures/**`, e2e specs under `test/e2e/`), the ratchet thresholds and a reference to the dependency-approval rule.

#### Scenario: Agent rules state code health and test layout

- **WHEN** `AGENTS.md` is inspected
- **THEN** it states KISS, DRY, SOLID and YAGNI, split by seam not line count, deep modules with small honest interfaces and no pass-through wrappers, domain test folders mirroring `src/`, helpers under `test/helpers/`, frozen `test/fixtures/**` paths, the `test/e2e/` role with subfolders allowed, the soft/hard thresholds and that thresholds are review/budget signals enforced by the ratchet, not a reason to add pass-through files
- **AND** the rule is pinned by a documentation/tooling test so removing a clause fails `npm run check`

#### Scenario: Layout rule matches the tracked tree

- **WHEN** tracked test files and tooling configs are inspected
- **THEN** no unit `*.test.ts` or helper `.ts` remains at the `test/` root, unit tests live in domain folders, helpers under `test/helpers/` (workflow helpers split by concern), fixtures stay under `test/fixtures/**`, e2e specs stay under `test/e2e/`, `playwright.config.ts` still sets `testDir: './test/e2e'` and `testMatch: '**/*.spec.ts'`, and `knip.json` still covers `test/**/*.test.ts` and `test/e2e/**/*.spec.ts` recursively

### Requirement: Require maintainer approval for new dependencies

Every new runtime or dev dependency package name SHALL require explicit maintainer approval recorded in the OpenSpec change with a written alternatives analysis (including not adding it: platform feature, existing dependency or built-in). Updating an existing dependency to a compatible newer version stays under the current-stable/Dependabot policy and is not a new dependency. Dependency name-set guards SHALL fail the check gate when a new package name appears without that approval.

#### Scenario: New dependency requires recorded approval

- **WHEN** a change adds a new package name to `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies`
- **THEN** the OpenSpec change SHALL record explicit maintainer approval and a written alternatives analysis
- **AND** `npm run check` dependency name-set guards fail until the approved change record and guard update land

#### Scenario: Currency updates do not need new-dependency approval

- **WHEN** an existing dependency receives a compatible version update through the currency policy or Dependabot with the package name set unchanged
- **THEN** no new-dependency approval or alternatives analysis is required and the guards pass

#### Scenario: Policy text is documented

- **WHEN** `AGENTS.md` and `CONTRIBUTING.md` are inspected
- **THEN** both state the new-dependency approval plus alternatives-analysis rule and the existing current-stable/Dependabot currency rule

### Requirement: Keep test splits and canonical byte pins assertion-preserving

Test reorganizations, splits and byte-pin consolidation SHALL preserve the collected test title multiset and every behavioral assertion. Full-document duplicate hash pins SHALL be consolidated into one canonical characterization table without dropping a pinned value; split security workflow suites SHALL keep every policy assertion and test title. New contract tests SHALL be recorded as intentional additions in the change tasks.

#### Scenario: Moved and split tests keep their titles and assertions

- **WHEN** unit tests, helper modules or e2e specs are moved or split
- **THEN** the collected unit and Playwright test title multiset retains every moved title exactly once, the 870 collected Playwright runs from 38 files stay 870, and static expect/assertion inventory is compared before and after with every assertion still covered
- **AND** split security workflow files keep every `it` title, fixture and policy assertion from `test/workflow-config.test.ts`

#### Scenario: Canonical render byte table keeps every pin

- **WHEN** render byte suites are consolidated
- **THEN** one canonical full-document hash table in `test/render/render-characterization.test.ts` pins the nine fixture rows, summary minus example, Trends row and all ten absorbed chunk option variants, while `render-golden` readable snapshots and chunk/CLI equality checks remain
- **AND** no hash value changes or is dropped, and repeated `CLIENT_SCRIPT`/`REPORT_CSS` hash literals use one shared test constant module

#### Scenario: Ratchets and splits are evidenced

- **WHEN** implementation handover runs
- **THEN** before/after unit and Playwright collected totals (870 browser tests), e2e runtime on the baseline machine (at most 20% increase or investigated), bundle sizes against the 2% stop rule, public declaration hashes, report hash and summary/CI/email/history hashes are recorded in tasks and the gate record
