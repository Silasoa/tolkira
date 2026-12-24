# Spec Delta

## MODIFIED Requirements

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
- **AND** `test/parser-properties-s22.test.ts` continues to use namespace import `import * as fc from 'fast-check'` (no default import, no removed `asyncProperty`/`unbiased`/`timeout`/`reporter` options) with unchanged property assertions, fixed seeds and bounded run counts

#### Scenario: Dependency-only fast-check major bump needs no parser code change

- **WHEN** a `fast-check` major bump such as `4.11.1` -> `5.0.1` lands with no parser production-code change
- **THEN** no artificial parser code change is required and parser behavior, summary and default report outputs stay unchanged
- **AND** existing property assertions, fixed seeds, bounded runs and failure replay stay intact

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
- **THEN** approval explicitly covers the `markdown-it` patch range change `^15.2.0` -> `^15.2.1`
- **AND** the Dependabot `ignore` version rules `>=1.66.0 <2.0.0` for `playwright` and `@playwright/test` approved at S28 were superseded in 0.9.1 by `Keep dependencies current and lint the workflows` (no `ignore` rules; minor/patch dev groups only)

### Requirement: Keep all emitted declarations byte-identical

At the S9/S28 baseline, 74 declarations — 73 `dist/**/*.d.ts` files including `dist/index.d.ts` and `dist/compat/cucumber-html-reporter.d.ts`, plus `dist/compat/cucumber-html-reporter.d.cts` — SHALL keep their paths and bytes. `tsc -p tsconfig.build.json` SHALL emit from `src/**/*.ts` and `src/**/*.cts` with declaration-only emit and `rootDir: "src"`; no second pass/copy script SHALL remain. Public declarations stay unchanged; internal literals/manifest hashes re-pin on approved version bumps.

#### Scenario: Public declaration hashes are pinned

- **WHEN** the declarations are built
- **THEN** `dist/index.d.ts` has SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
- **AND** `dist/compat/cucumber-html-reporter.d.ts` has SHA-256
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
- **AND** `dist/compat/cucumber-html-reporter.d.cts` has SHA-256
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- **AND** at the S9/S28 baseline the declaration manifest hash — computed from POSIX-normalized
  relative paths (forward slashes, no leading `./`), one `<path> <sha256>` line
  per declaration, lines sorted, joined by a newline, UTF-8 SHA-256, no
  trailing newline — of all 74 declarations was
  `29f165e72fad1fba1cb75dba29f76f2027c553d1a3be4ca1bd08575254808c0e`
  (with a trailing newline it would be `62fed32e...`); later approved version
  bumps update `dist/version.d.ts` and `declarationManifest`/`EXPECTED_MANIFEST_SHA256`
  deliberately while `publicDeclarationHashes` stay unchanged

#### Scenario: One declaration pass emits the unchanged set

- **WHEN** the build runs
- **THEN** `tsconfig.build.json` compiles `src/**/*.ts` and `src/**/*.cts`
  with declaration-only emit to `dist`
- **AND** `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs` and the
  `postbuild` script are absent
- **AND** the emitted declaration paths (74 files) and public declaration bytes
  match the pre-change tooling baseline; internal literal declarations such as
  `dist/version.d.ts` update only on approved version bumps

### Requirement: Keep the tarball set, bin and exports unchanged

The packed tarball SHALL contain 97 entries: 19 root/documentation files and 78 `dist` files (74 declarations and 4 JavaScript bundles, no source maps). `package.json` `files` SHALL replace `dist` with positive globs `dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`; `bin`, `exports`, `types` and version stay unchanged by that packaging change (approved release bumps update `version` elsewhere), and `package:check` SHALL pass `publint --strict` and `attw`.

#### Scenario: Tarball file set is unchanged

- **WHEN** the built package is packed
- **THEN** the tarball contains 8 root files, 11 listed `docs/*.md` files and 78 `dist` files
- **AND** the 78 `dist` files are exactly the 74 declarations and 4 JavaScript bundles, with no `.map` file
- **AND** local `dist/` still contains 81 files (74 declarations, 4 JavaScript bundles and 3 ESM source maps) and no added or removed declaration, bundle, map, chunk, config or source file appears

#### Scenario: Bin, exports and packed CLI smoke

- **WHEN** the package metadata and installed tarball are inspected
- **THEN** `bin.tolkira` remains `./dist/cli.js`, and `exports` and `types` stay unchanged by that packaging change (only `files` changes to the four positive `dist/**/*` globs); approved release bumps update `version` as specified elsewhere
- **AND** the packed CLI smoke follows the CI package smoke: the installed bin prints help containing `Usage: tolkira`, and the minimal-fixture report (`test/fixtures/legacy/minimal.json`, title `Package smoke test`) is generated via the installed package's `dist/cli.js` as CI does; `--version` is verified on the built CLI, not claimed for the packed smoke
- **AND** the exact packed-file assertion normalizes both the npm 10 array and npm 12 object-keyed `npm pack --json` shapes (for example via `Object.values`/`packEntries`) so the 97-entry/78-dist assertion cannot silently skip

### Requirement: Keep report and machine output bytes unchanged

The S28 build change SHALL leave every report characterization hash, both golden HTML files and all report, summary, CI, email, history, manifest, capabilities, help and version bytes byte-identical to the pre-change build, with no report test, fixture, hash pin or golden edited, weakened or re-recorded. Later approved client-script, catalog or version changes SHALL re-pin affected hashes deliberately under `Preserve 0.9.1 server markup, CSS and machine-output byte scope` and build-parity rules.

#### Scenario: Report bytes and golden files stay unchanged

- **WHEN** the characterization and golden suites run after the S28 build change
- **THEN** at that baseline all eleven `test/render-characterization.test.ts` SHA-256
  literals (nine fixture rows plus summary and Trends) and both golden HTML files
  are unchanged from the pre-change tree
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

### Requirement: Publish runtime bundles and declarations without source maps

The npm tarball SHALL omit all `.map` files via explicit positive `files` globs (`dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`) replacing `dist`; no separate GitHub Release source-map debug zip SHALL be published. Local `npm run build` and `dist/` SHALL still emit all three `.js.map` files and keep the `//# sourceMappingURL=...` comments in `dist/*.js` unchanged. Entry counts and zero packed `.map` stay; later approved changes re-pin via `npm run parity:update`.

#### Scenario: Packed set excludes source maps without changing runtime bytes

- **WHEN** the built 0.9.0 tree is packed
- **THEN** the tarball has 97 entries: 19 non-`dist/` entries plus 74 declarations and 4 runtime bundles (78 `dist/` entries), with no `.map` path
- **AND** local `dist/` still holds all 81 entries including the 3 `.js.map` files and the 4 bundles keep their `sourceMappingURL` comments
- **AND** at that packaging-only baseline declaration count/hashes/manifest (74), bundle sizes (`495,084`/`421,271` and compat `18,696`/`300`), `CLIENT_SCRIPT`/`REPORT_CSS`, report hash `79bfda0b…` and runtime `dist/` bytes stayed byte-identical; later approved client/catalog changes re-measure and re-pin bundle sizes and report hashes via `npm run parity:update`, while the 97-entry tarball / 81-entry local `dist/` counts and zero packed `.map` rules stay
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

## ADDED Requirements

### Requirement: Keep dependency pins, PDF peer metadata and Dependabot groups aligned

Manifest, lockfile, workflow and Dependabot pins SHALL stay aligned on current versions: `fast-xml-parser` `^5.12.2` (lock `5.12.2`), `playwright`/`@playwright/test` `^1.66.1` (lock `1.66.1` with `playwright-core`), optional peer `playwright-core` `^1.65.0 || ^1.66.0`, exact `fast-check` `5.0.1`, and Dependabot policy per `Keep dependencies current and lint the workflows`. `CONTRIBUTING.md` and `docs/BACKLOG.md` SHALL record the current-stable policy.

#### Scenario: Dependency and peer guard tests assert the bumped versions

- **WHEN** the dependency manifest/lockfile tests (`test/build-parity.test.ts`, `test/report-surfaces.test.ts`, `test/package-pdf.test.ts`, `test/workflow-config.test.ts`, `test/s28-dependency-pins.test.ts`) run
- **THEN** they assert `fast-xml-parser` `^5.12.2` in `package.json` and lockfile root, lockfile `node_modules/fast-xml-parser` version `5.12.2` with official resolved URL and integrity matching `npm view fast-xml-parser@5.12.2 dist.integrity` (and transitive lock entries `fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` matching the lockfile), `playwright` `^1.66.1` and `@playwright/test` `^1.66.1` and lockfile `playwright`/`playwright-core`/`@playwright/test` `1.66.1`, `peerDependencies['playwright-core']` equal to `'^1.65.0 || ^1.66.0'` and optional peer metadata unchanged
- **AND** `npm ls` reports a clean dependency tree with no peer conflict and `npm audit` reports 0 vulnerabilities

#### Scenario: Playwright 1.66 WebKit layout timeout is scoped and assertions stay strong

- **WHEN** `test/e2e/parity-metadata.spec.ts` test `falls back above the ANSI byte boundary` runs in Chromium, Firefox and WebKit on Playwright 1.66.1
- **THEN** Chromium and Firefox use the default timeout (`playwright.config.ts` has NO global `timeout`/`actionTimeout`/`navigationTimeout` overrides), while WebKit receives a test-local `test.setTimeout(120_000)` inside a `testInfo.project.name === 'webkit'` guard in the test callback `async ({ page }, testInfo) => { if (testInfo.project.name === 'webkit') test.setTimeout(120_000); ... }` with a code comment citing the measured WebKit ~26 s per `<pre>` expansion layout behavior on 1.66.x vs ~1.5 s on 1.65.1 and `docs/BACKLOG.md`
- **AND** `playwright.config.ts` global/default timeout, all three browser projects and every assertion in `falls back above the ANSI byte boundary` (`boundary-262144.log` ANSI `<pre span>` visible, `boundary-262145.log` `pre span` count 0 and `pre` containing `xxxx`) are unchanged, and `docs/BACKLOG.md` updates the `Playwright 1.65.1 pin` item to record the 1.66.1 adoption, measured timeout and trigger to remove the scoped timeout when WebKit layout is fixed upstream

#### Scenario: Dependency-currency policy and missing-engine guidance stay in sync

- **WHEN** `CONTRIBUTING.md`, `docs/BACKLOG.md`, `src/pdf.ts`, `.github/workflows/ci.yml` and public PDF install docs are checked
- **THEN** `CONTRIBUTING.md` and `docs/BACKLOG.md` state the current-stable dependency policy (prefer current stable versions, prompt Dependabot review, minor/patch grouping with separate major PRs over long-lived `ignore` rules, and version pins only with a measured reproduction and concrete lift trigger)
- **AND** `src/pdf.ts` `INSTALL_GUIDANCE`, `.github/workflows/ci.yml` `grep -qF` check, `test/cli-pdf.test.ts`, `test/package-pdf.test.ts` and public install docs (`README.md`, `llms.txt`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`) agree on `npm i -D playwright-core@^1.66.0`, and missing-engine `--pdf` tests still exit 1 with no partial PDF and unchanged `FAKE_PEER_LOADED` resolution tests
