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

## ADDED Requirements

### Requirement: Keep dependency pins, PDF peer metadata and Dependabot groups aligned

Manifest, lockfile, workflow and Dependabot pins SHALL stay aligned on current versions: `fast-xml-parser` `^5.12.2` (lock `5.12.2`), `playwright`/`@playwright/test` `^1.66.1` (lock `1.66.1` with `playwright-core`), optional peer `playwright-core` `^1.65.0 || ^1.66.0`, exact `fast-check` `5.0.1`, Dependabot without `ignore` rules and `dev-dependencies` group `update-types: ['minor', 'patch']`. `CONTRIBUTING.md` and `docs/BACKLOG.md` SHALL record the current-stable policy.

#### Scenario: Dependency and peer guard tests assert the bumped versions

- **WHEN** the dependency manifest/lockfile tests (`test/build-parity.test.ts`, `test/report-surfaces.test.ts`, `test/package-pdf.test.ts`, `test/workflow-config.test.ts`) run
- **THEN** they assert `fast-xml-parser` `^5.12.2` in `package.json` and lockfile root, lockfile `node_modules/fast-xml-parser` version `5.12.2` with official resolved URL and integrity matching `npm view fast-xml-parser@5.12.2 dist.integrity` (and transitive lock entries `fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` matching the lockfile), `playwright` `^1.66.1` and `@playwright/test` `^1.66.1` and lockfile `playwright`/`playwright-core`/`@playwright/test` `1.66.1`, `peerDependencies['playwright-core']` equal to `'^1.65.0 || ^1.66.0'` and optional peer metadata unchanged
- **AND** `npm ls` reports a clean dependency tree with no peer conflict and `npm audit` reports 0 vulnerabilities

#### Scenario: Playwright 1.66 WebKit layout timeout is scoped and assertions stay strong

- **WHEN** `test/e2e/parity-metadata.spec.ts` test `falls back above the ANSI byte boundary` runs in Chromium, Firefox and WebKit on Playwright 1.66.1
- **THEN** Chromium and Firefox use the default global timeout, while WebKit receives a test-local timeout (e.g. `120_000` ms via `test.setTimeout` or `test.slow` inside a `browserName === 'webkit'`/`testInfo.project.name === 'webkit'` guard, implemented in `test(e){...}` so `testInfo` is available) with a code comment citing the measured WebKit ~26 s per `<pre>` expansion layout behavior on 1.66.x vs ~1.5 s on 1.65.1 and `docs/BACKLOG.md`
- **AND** `playwright.config.ts` global/default timeout, all three browser projects and every assertion in `falls back above the ANSI byte boundary` (`boundary-262144.log` ANSI `<pre span>` visible, `boundary-262145.log` `pre span` count 0 and `pre` containing `xxxx`) are unchanged, and `docs/BACKLOG.md` updates the `Playwright 1.65.1 pin` item to record the 1.66.1 adoption, measured timeout and trigger to remove the scoped timeout when WebKit layout is fixed upstream

#### Scenario: Dependency-currency policy and missing-engine guidance stay in sync

- **WHEN** `CONTRIBUTING.md`, `docs/BACKLOG.md`, `src/pdf.ts`, `.github/workflows/ci.yml` and public PDF install docs are checked
- **THEN** `CONTRIBUTING.md` and `docs/BACKLOG.md` state the current-stable dependency policy (prefer current stable versions, prompt Dependabot review, minor/patch grouping with separate major PRs over long-lived `ignore` rules, and version pins only with a measured reproduction and concrete lift trigger)
- **AND** `src/pdf.ts` `INSTALL_GUIDANCE`, `.github/workflows/ci.yml` `grep -qF` check, `test/cli-pdf.test.ts`, `test/package-pdf.test.ts` and public install docs (`README.md`, `llms.txt`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`) agree on `npm i -D playwright-core@^1.66.0`, and missing-engine `--pdf` tests still exit 1 with no partial PDF and unchanged `FAKE_PEER_LOADED` resolution tests
