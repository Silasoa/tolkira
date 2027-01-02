# test-infrastructure Specification

## Purpose

The test-infrastructure capability defines how the unit and browser suites are
organized: render tests split by report flow, browser tests split by user
journey, shared fixture and helper ownership, and the size rules that keep a
failure pointing at one flow.

## Requirements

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

### Requirement: Organize browser tests by user journey

The browser report suite SHALL be split by user journey instead of one report spec. The journey set SHALL cover the core report, search and filters, triage, attachments, clipboard, hooks, outlines, diagnostics, rules, empty runs, keyboard, no-JS, responsive layout and performance. Moving a test SHALL move its enclosing `test.describe` wrapper and every block-level modifier (`test.use`, `test.slow`, `test.setTimeout`) with it.

#### Scenario: Journey lookup

- **WHEN** a reader looks for the browser test of triage, attachments, search,
  keyboard or no-JS
- **THEN** a spec named for that journey contains the test
- **AND** the test title still describes the user-visible behaviour

#### Scenario: Block-level fixture survives

- **WHEN** the `without scripting` tests move to `no-js.spec.ts`
- **THEN** the file contains `test.use({ javaScriptEnabled: false })` around
  all four tests
- **AND** the performance test keeps `test.slow()` and its own budgets
- **AND** the no-JS block in `parity-metadata.spec.ts` stays in place with its
  `test.use` wrapper intact

#### Scenario: Every original test survives

- **WHEN** the original report spec is compared with the split specs
- **THEN** every original test title appears exactly once in the
  project-excluded definition multiset
- **AND** the 273 per-project runs match the historical S9 baseline
- **AND** the structure ratchet change preserves its recorded pre-change
  Playwright multiset: 870 collected project-qualified runs in 38 spec files
  before the e2e split and 870 in 43 spec files after, compared as sorted
  `[projectName, describeChain..., testTitle]` entries with file and line
  stripped

### Requirement: Preserve assertion inventory

Moving a test SHALL NOT delete, skip, merge away or weaken an existing assertion. The static assertion inventory SHALL be preserved except for the named moves in the change tasks and the B-084 duplicate-pin consolidation: B-084 replaces three duplicate `row.sha256` assertions (`render-chunks.test.ts` once, `report-chunks-cli.test.ts` twice) with two canonical option-table assertion lines (row completeness plus the per-row hash) in `render-characterization.test.ts`. No matcher SHALL be loosened.

#### Scenario: Assertion inventory

- **WHEN** the old render suite and browser report spec are compared with the
  split files
- **THEN** the render suite stays at 485 static `expect(` lines: 484 in the
  ten split files plus 1 in `test/helpers/render-helpers.ts` (historical S9
  split inventory)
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
- **AND** for B-084 the static `expect(` inventory loses exactly 3 duplicate
  `row.sha256` lines (`test/render/render-chunks.test.ts` line 176;
  `test/cli/report-chunks-cli.test.ts` lines 109 and 111) and gains exactly 2
  canonical lines in `test/render/render-characterization.test.ts` (row
  completeness plus the single per-row hash assertion over all 10 option
  cases), net −1 static `expect(` line; all other assertions are preserved
- **AND** a reviewer verifies every moved assertion

#### Scenario: Documented data change

- **WHEN** a shared fixture unification changes a literal expectation
- **THEN** the change tasks record the old value, the new value and the reason
- **AND** the test still asserts the same behaviour class

### Requirement: Preserve test counts and titles

The collected unit and browser test totals SHALL equal the recorded change baseline, except for intentionally enumerated new test files in the change tasks. Browser parity compares the sorted project-qualified title multiset (`[projectName, describeChain..., testTitle]`, file and line stripped) plus per-project totals; platform-specific pass and skip splits SHALL NOT be used as the parity rule. Counts 659, 91 definitions, 273 per-project runs and 38 -> 47 files are historical S9 baselines.

#### Scenario: Test count parity

- **WHEN** the split is complete
- **THEN** the collected unit total equals the baseline recorded before the
  split (659 was the historical S9 split baseline; the structure change
  preserves the pre-change unit title multiset plus its enumerated new test
  files)
- **AND** the 91 browser definition titles appear exactly once each in the
  project-excluded multiset (historical S9 baseline; the structure change
  preserves the recorded 870-run project-qualified multiset in 43 spec files)
- **AND** the 273 per-project runs contain each definition once per project
  (historical S9 baseline)
- **AND** the 38 -> 47 unit file count was the historical S9 split; the
  structure change's unit file count is recorded in `gate-evidence.md`
- **AND** any difference has a written reason in the change tasks

#### Scenario: Platform skip is not a regression

- **WHEN** the same commit runs on Windows, Linux or macOS
- **THEN** the collected total is compared, not the platform-specific
  passed/skipped split
- **AND** the conditional skips already in the suite are named in the tasks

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

### Requirement: Share fixture paths

Fixture paths in the touched suites SHALL use `test/helpers/fixtures.ts`.

#### Scenario: Fixture helper

- **WHEN** a moved test needs a Messages, legacy, JUnit or Playwright fixture
- **THEN** it imports the matching helper from `test/helpers/fixtures.ts`
- **AND** no moved test builds the path with `new URL('./fixtures/...')`

### Requirement: Share report creation

In the moved browser tests, standard single-report creation SHALL use the
shared `writeReport`/`removeReport` helper. A moved test that builds several
reports or a multi-folder attachment setup MAY keep its own directory but SHALL
still use the shared report creation for each standard report it opens.

#### Scenario: One report helper

- **WHEN** a moved browser test creates one HTML report from unchanged or
  locally modified input
- **THEN** it calls `writeReport` and cleans up through `removeReport`
- **AND** no moved spec repeats `mkdtemp` plus `runCli`

### Requirement: Share clipboard stubs

Clipboard access in the browser suite SHALL use one shared helper instead of
per-spec `navigator.clipboard` stubs.

#### Scenario: One clipboard stub

- **WHEN** a browser test needs a clipboard writer, a failing clipboard or the
  copied text
- **THEN** it imports `stubClipboard`, `stubClipboardFailure` or `readClipboard`
  from the shared e2e helper
- **AND** no spec defines its own `navigator.clipboard` stub
- **AND** the failing stub keeps the `document.execCommand` fallback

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

### Requirement: Keep the gate and runtime

The change SHALL keep `npm run hygiene`, `npm run check` and
`npm run test:e2e` green. Runtime SHALL be recorded on the same machine and
worker count, using wall clock and the sum of per-test durations; a >20 %
increase SHALL be investigated. Runtime is informational and SHALL NOT replace
the in-test `performance.spec.ts` budgets. CI wall-clock time is informational
only.

#### Scenario: Gate is green

- **WHEN** the change is handed over
- **THEN** hygiene, typecheck, lint, unit tests, build and the browser suite
  pass
- **AND** the collected unit and browser totals are recorded in `tasks.md`

#### Scenario: Runtime compared

- **WHEN** the browser suite finishes on the baseline machine
- **THEN** the wall clock and the per-test duration sum are compared with the
  baseline runtime
- **AND** the machine, OS, core count, worker count, Node and Playwright
  versions and exact command are recorded with both numbers
- **AND** an increase above 20 % is investigated and explained
- **AND** the 1,000-row `performance.spec.ts` budgets remain the hard guard

### Requirement: Run the check gate on Windows

CI SHALL run the full `npm run check` gate on `windows-latest` with Node 22 for
every push and pull request, in addition to the existing Linux and macOS jobs.

#### Scenario: Windows check

- **WHEN** a push or pull request runs CI
- **THEN** a Windows Node 22 job installs with `npm ci`
- **AND** it runs `npm run check`
- **AND** a failure blocks the workflow

#### Scenario: Existing matrix stays

- **WHEN** the Windows job is added
- **THEN** the Linux Node 22/24/26 check matrix, Linux e2e and macOS e2e remain

### Requirement: Gate releases on both operating systems and the tag

A release tag workflow SHALL run `npm run hygiene`, `npm run check` and
`npm run test:e2e` on Linux, and `npm run test:e2e` on macOS, before publish. The
publish job SHALL require both gates, fail on a tag/version mismatch and fail
when the tag commit is not on `origin/main`. A green tag SHALL reach the package
smoke and stage step. This records the prior commits `31dd112` (gates and
checks) and `f448f60` (full main fetch); this change edits no workflow file.

#### Scenario: Tag and version mismatch

- **WHEN** a release tag does not equal `v` plus the `package.json` version
- **THEN** the publish job fails
- **AND** nothing is staged or published

#### Scenario: Tag not on main

- **WHEN** the tagged commit is not an ancestor of `origin/main`
- **THEN** the publish job fails
- **AND** nothing is staged or published

#### Scenario: Staging waits for both gates

- **WHEN** the Linux or macOS gate fails
- **THEN** the publish job does not start
- **AND** no package is staged

#### Scenario: Green tag reaches the package smoke

- **WHEN** both gates are green and the tag matches the version on main
- **THEN** the package is packed and installed
- **AND** the CLI smoke test passes
- **AND** the workflow reaches the `npm stage publish` step

### Requirement: Enforce the maximal strict typecheck in the gate

The check gate SHALL compile the server and test sources with `strict` plus
`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
`noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`,
`noUncheckedSideEffectImports`, `noFallthroughCasesInSwitch`,
`allowUnreachableCode: false`, `allowUnusedLabels: false` and
`isolatedModules`. A type error SHALL fail the gate.

#### Scenario: Strict flag violation fails

- **WHEN** an indexed read is used without a guard or default
- **THEN** the typecheck fails
- **AND** the same holds for an explicit `undefined` in an exact optional
  property, a missing `override`, an unused local or parameter, a missing
  return, an unreachable statement and a fallthrough case

### Requirement: Typecheck the browser graph without Node types

The gate SHALL compile the browser graph in a separate program with no Node type
declarations, so a browser module cannot rely on a Node global. A type error in
that program SHALL fail the gate.

#### Scenario: Browser program has no Node globals

- **WHEN** a module reached from the browser entry imports a `node:` module or
  reads `process`
- **THEN** the browser typecheck fails
- **AND** a server module that legitimately uses the DOM still compiles in the
  server program

### Requirement: Enforce the maximal lint set at zero warnings

The gate SHALL run one lint pass with correctness rules as errors, suspicious,
performance and pedantic rules as warnings, the import, promise, node,
TypeScript, unicorn, oxc and Vitest plugins, and type-aware rules. Only the
documented exceptions may be off. Any finding at warning or error severity
SHALL fail the gate. The lint configuration SHALL be asserted by a test, so
turning a rule or category off without changing the contract fails the suite.

#### Scenario: A warning fails the gate

- **WHEN** the lint run reports one warning
- **THEN** the gate fails
- **AND** a clean run exits zero

#### Scenario: A type-aware defect fails the gate

- **WHEN** a module creates a floating promise or awaits a non-thenable
- **THEN** the type-aware lint run reports it
- **AND** the gate fails

#### Scenario: Documented exceptions stay quiet

- **WHEN** the lint run scans the test suite and the compatibility shim
- **THEN** the configured assertion names satisfy the empty-expectation rule
- **AND** the allowed globals satisfy the underscore rule
- **AND** the named scoped-off rules produce no finding in their files
- **AND** the fixture casts in `test/**` do not trip the assertion rule
- **AND** the same cast in a `src`-shaped module still fails

### Requirement: Pin inline suppressions

A file-level suppression SHALL NOT be used. A per-line suppression SHALL be
`oxlint-disable-next-line` with the rule name and a reason, and the gate test
SHALL pin the exact set, so an added suppression fails the suite without a
contract change.

#### Scenario: Inline suppressions are pinned

- **WHEN** a source line suppresses a lint rule
- **THEN** it uses `oxlint-disable-next-line` with the rule name and a reason
- **AND** a file-level suppression or an unpinned addition fails the gate test

### Requirement: Check formatting without changing output

The gate SHALL verify formatting with one pinned formatter and config. The
format scope SHALL exclude generated sources, report CSS, test fixtures and
committed goldens, so formatting cannot change a report byte. The repository
SHALL enforce LF checkout line endings, so the check gives the same result on
Windows, Linux and macOS. A formatting violation SHALL fail the gate.

#### Scenario: Unformatted source fails

- **WHEN** a tracked source file differs from the formatter output
- **THEN** the format check fails

#### Scenario: Same verdict on every checkout

- **WHEN** the gate runs on a fresh Windows, Linux or macOS checkout
- **THEN** the working tree is LF and the format check reports the same files
- **AND** an existing CRLF working tree is re-checked out rather than
  reformatted to pass

#### Scenario: Generated and golden files are out of scope

- **WHEN** the formatter runs and the assets are rebuilt
- **THEN** generated TypeScript, report CSS, fixtures and golden HTML are
  unchanged
- **AND** the committed characterization hashes and golden files stay
  unchanged

### Requirement: Fail an empty test selection and enforce a coverage floor

The unit test gate SHALL fail when no test matches its pattern. It SHALL collect
coverage over `src/**/*.ts`, excluding the browser entry that only the browser
suite covers, and SHALL fail below 93 percent statements, 86 percent branches,
95 percent functions and 95 percent lines.

#### Scenario: Empty selection fails

- **WHEN** the test pattern matches no file
- **THEN** the test gate fails instead of passing

#### Scenario: Coverage floor

- **WHEN** the unit suite runs below any threshold
- **THEN** the gate fails
- **AND** the measured baseline above the floor passes

### Requirement: Preserve behaviour and package content

The tooling baseline SHALL NOT change runtime behaviour, report bytes, the
public API or the shipped entry points. The characterization baseline SHALL
follow the base requirement "Keep the characterization baseline"; this change
introduces no intentional render change. The formatter, the coverage provider,
knip, publint and `@arethetypeswrong/cli` SHALL be development-only
dependencies.

#### Scenario: Report bytes unchanged

- **WHEN** the same fixtures are rendered before and after the change
- **THEN** the report bytes are identical
- **AND** no characterization hash or golden file is re-pinned

#### Scenario: Runtime surface unchanged

- **WHEN** the packed package is inspected
- **THEN** its entry points and runtime dependencies are unchanged
- **AND** the public declaration names the same input types
- **AND** `docs/README.md` is present under npm 10 and npm 12

### Requirement: Run the dead-code check in the gate

The check gate SHALL run knip with an explicit entry and project config. An
unused file, export, type or dependency that is not an entry or a documented
exception SHALL fail the gate.

#### Scenario: A new unused export fails

- **WHEN** a module gains an exported value, type or file that nothing imports
  and that is not an entry
- **THEN** the dead-code check fails
- **AND** the gate fails

### Requirement: Pin the dead-code entries and exceptions

The config SHALL name the public entry, the CLI entry, the two compat entries,
the browser bundle entry, the manual scripts and the test files.
`playwright-core`, `publint` and `@arethetypeswrong/cli` SHALL be the ignored
dependencies: the first is an optional peer loaded at runtime, the other two
are spawned by the package check. No other dependency SHALL be ignored. No
export reachable from the package entry or the compat entry SHALL be removed.

#### Scenario: Entries and fixtures stay quiet

- **WHEN** the manual scripts, the compat entry and the CJS type fixture are
  scanned
- **THEN** they count as entries or ignored paths
- **AND** the check stays green

#### Scenario: The public surface is not removed

- **WHEN** knip flags an export that is reachable from `src/index.ts` or the
  compat entry
- **THEN** the export stays
- **AND** the config gets a documented exception instead

### Requirement: Check the packed package surface

The package gate SHALL pack once and check that file. The packed set SHALL
equal the documented `files` set plus npm's automatic root files; an unexpected
path SHALL fail, and `docs/README.md` SHALL be required unconditionally. Glob
entries in `files` are patterns, not literal paths, and a file matching a glob
entry SHALL be allowed. Absolute, `..` and backslash paths SHALL fail.
`publint --strict` and `attw` SHALL run on the tarball.

#### Scenario: The B-071 regression fails

- **WHEN** the npm 12 pack list omits `docs/README.md`
- **THEN** the manifest check fails and names the missing path
- **AND** the tarball is not used for a smoke test or a publish

#### Scenario: A forbidden path fails

- **WHEN** the tarball contains a `src/`, `test/`, `openspec/`, `scripts/`,
  `node_modules/` or `.github/` path
- **THEN** the manifest check fails

#### Scenario: An unexpected or unsafe path fails

- **WHEN** the tarball contains a path outside the documented `files` set, or an
  absolute, `..` or backslash path
- **THEN** the manifest check fails and names the path
- **AND** the tarball is not used for a smoke test or a publish

### Requirement: Pin the package-check exceptions

The attw config SHALL use the node16 profile and ignore exactly
`cjs-resolves-to-esm` (the ESM-only root); node16 (CJS and ESM) and the bundler
SHALL stay checked, and node10 is out of scope below `engines`.
`docs/README.md` SHALL be listed in `files`, so npm 10 and npm 12 pack it. The
manifest check SHALL read the npm 10 array and the npm 12 object shapes the
same way.

#### Scenario: Both npm JSON shapes are accepted

- **WHEN** `npm pack --json` returns the npm 10 array or the npm 12 object
- **THEN** the manifest check reads the same file list
- **AND** the result does not depend on the npm version

### Requirement: Pin tsdown as the development package bundler

The package SHALL build its four JavaScript bundles with tsdown pinned exactly
to `0.23.10` as a development-only dependency in `package.json` and
`package-lock.json`; tsdown SHALL NOT be imported by shipped files. `esbuild`
SHALL remain a development dependency, runtime/peer dependencies and published
metadata SHALL stay unchanged, and the development Node floor SHALL be 22.18+.

#### Scenario: Four bundles with the published layout

- **WHEN** `npm run build` runs after `npm run assets`
- **THEN** tsdown emits `dist/index.js` and `dist/cli.js` as ESM,
  `dist/compat/cucumber-html-reporter.js` as ESM and
  `dist/compat/cucumber-html-reporter.cjs` as CommonJS
- **AND** the output formats target Node 22 on the Node platform and use the
  `.js`/`.cjs` extensions implied by the package's `"type": "module"`
- **AND** no hashed chunk, extra JavaScript file or stray build-tool file is
  emitted

#### Scenario: Development-only dependency and unchanged runtime surface

- **WHEN** the package metadata and shipped files are inspected
- **THEN** `tsdown` is in `devDependencies` at exactly `0.23.10` and no
  shipped bundle or file imports `tsdown`, `rolldown` or `oxc`
- **AND** `esbuild` stays in `devDependencies` and no runtime or peer
  dependency is added or changed
- **AND** published `engines.node` stays `>= 22` while the development Node
  floor is 22.18+ (tsdown's exact range `^22.18.0 || ^24.11.0 || >=26.0.0`,
  excluding early 24.x and Node 23/25 while admitting 26+ including odd lines
  above 26), documented in CONTRIBUTING and README

### Requirement: Keep runtime imports external and compatibility boundaries

Built bundles SHALL import only Node built-ins, the three runtime dependencies
and the optional peer `playwright-core`; `@cucumber/tag-expressions` SHALL
stay bundled and no `src/` path SHALL be imported. The ESM compatibility shim
SHALL import `../index.js` without a second core copy, and the CJS wrapper
SHALL keep a dynamic import of `./cucumber-html-reporter.js` with no default
export and no shared chunks.

#### Scenario: Runtime dependencies and optional peer stay external

- **WHEN** the built bundles' imports are audited
- **THEN** bare package imports are limited to `@cucumber/messages`,
  `fast-xml-parser`, `markdown-it` and `playwright-core`
- **AND** `playwright-core` remains a dynamic optional import and the
  missing-engine guidance behavior is unchanged
- **AND** `@cucumber/tag-expressions` stays bundled and its existing
  notice/`THIRD-PARTY-NOTICES.md` drift guard stays green

#### Scenario: Compatibility entry boundaries are preserved

- **WHEN** the compatibility bundles are inspected
- **THEN** the ESM shim imports `../index.js` as its only relative core import
  and carries no second copy of the core
- **AND** the CJS wrapper contains a dynamic import of
  `./cucumber-html-reporter.js`, exposes no default export and delegates to
  the ESM shim with the existing callback and promise behavior
- **AND** neither compatibility build emits a shared chunk

### Requirement: Preserve source maps, shebang and unminified output

The three ESM bundles SHALL have external `.js.map` files with the existing
`sourceMappingURL` basename comments, valid JSON, matching `file` fields,
resolvable `src/` sources and complete `sourcesContent`; the CJS wrapper SHALL
have no map and no `.d.ts.map` SHALL be emitted. Bundles SHALL stay
unminified, legal comment/notice handling SHALL be preserved, and only
`dist/cli.js` SHALL start with exactly one `#!/usr/bin/env node` line.

#### Scenario: Source maps and shebang match the published set

- **WHEN** the built files are inspected
- **THEN** `dist/index.js.map`, `dist/cli.js.map` and
  `dist/compat/cucumber-html-reporter.js.map` exist and parse with matching
  `file` fields, resolvable `src/` sources and `sourcesContent`
- **AND** no `.cjs.map` or `.d.ts.map` exists
- **AND** `dist/cli.js` starts with exactly one `#!/usr/bin/env node` line and
  no other bundle or map carries a shebang

#### Scenario: Output stays unminified with notices intact

- **WHEN** the built bundles and notice files are inspected
- **THEN** minification is disabled and no new `@license`, `@preserve`, `//!`
  or `/*!` legal-marker comment is emitted in the current graph
- **AND** the explicit report notice constant and `THIRD-PARTY-NOTICES.md`
  remain byte-identical

### Requirement: Wire build scripts without adding prepack

`npm run build` SHALL run the explicit clean, assets, tsdown and declaration
steps in that order; `postbuild` SHALL be removed and no `prepack` hook SHALL
be added. `package:check` SHALL still build before packing and checking the
exact tarball; `prepublishOnly` and the other scripts SHALL keep their existing
behavior.

#### Scenario: Build and pack wiring

- **WHEN** the `package.json` scripts are inspected
- **THEN** `build` is `npm run clean && npm run assets && tsdown && tsc -p tsconfig.build.json`
- **AND** `postbuild` is absent and `prepack` is absent
- **AND** `package:check` is `npm run build && node scripts/package-check.mjs`
  and `prepublishOnly` is `npm run check && npm run package:check`
- **AND** clean, assets, typecheck, lint, format, test, coverage, e2e and check
  scripts keep their existing values

### Requirement: Keep all emitted declarations byte-identical

A single `tsc -p tsconfig.build.json` pass from `src/**/*.ts` and `src/**/*.cts` with `rootDir: "src"` SHALL emit the declaration set; its files SHALL equal the keys of `test/fixtures/build/parity.json` `declarationHashes` and `declarationCount`. Public declarations stay byte-identical; internal declaration paths, hashes and manifest re-pin through `npm run parity:update` only after confirming public hashes and report SHA unchanged.

#### Scenario: Public declaration hashes are pinned

- **WHEN** the declarations are built
- **THEN** `dist/index.d.ts` has SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
- **AND** `dist/compat/cucumber-html-reporter.d.ts` has SHA-256
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
- **AND** `dist/compat/cucumber-html-reporter.d.cts` has SHA-256
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- **AND** the declaration manifest hash over all emitted declarations is
  re-pinned in `test/fixtures/build/parity.json` and
  `EXPECTED_MANIFEST_SHA256` by `npm run parity:update` only after confirming
  `publicDeclarationHashes` stay byte-identical at the three hashes above and
  `report.sha256` is unchanged; a changed public hash or report SHA stops the
  re-pin

#### Scenario: One declaration pass emits the unchanged set

- **WHEN** the build runs
- **THEN** `tsconfig.build.json` compiles `src/**/*.ts` and `src/**/*.cts`
  with declaration-only emit to `dist`
- **AND** `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs` and the
  `postbuild` script are absent
- **AND** the emitted declaration set equals `parity.json.declarationHashes`
  keys (one `.d.cts` and the rest `.d.ts`) and `parity.json.declarationCount`
  equals that set's size, with public declaration bytes matching the
  pre-change hashes above
- **AND** internal declaration paths and manifest re-pin via
  `npm run parity:update` and `dist/version.d.ts` stays byte-identical because
  no version bump occurs

### Requirement: Keep the tarball set, bin and exports unchanged

The packed tarball SHALL match the map-free `test/fixtures/build/parity.json` `tarballEntries` measured from real `npm pack` output; `dist/` entries equal `distEntries` without `.map` files. `package.json` `files` SHALL keep the four positive globs `dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`; `bin`, `exports` and `types` stay unchanged, version changes only on approved release bumps, and `package:check` SHALL pass `publint --strict` and `attw`.

#### Scenario: Tarball file set is unchanged

- **WHEN** the built package is packed
- **THEN** the tarball contains 8 root files, 11 listed `docs/*.md` files and
  `dist/` entries equal to `parity.json.distEntries` without `.map` (the
  emitted declarations and 4 JavaScript bundles), with no `.map` file
- **AND** `parity.json.tarballEntries` equals the actual packed entry list and
  local `dist/` equals `parity.json.distEntries` (declarations, 4 JavaScript
  bundles and 3 ESM source maps), with no stray bundle, map, chunk or config
  file

#### Scenario: Bin, exports and packed CLI smoke

- **WHEN** the package metadata and installed tarball are inspected
- **THEN** `bin.tolkira` remains `./dist/cli.js`, and `exports` and `types` stay unchanged (only `files` uses the four positive `dist/**/*` globs); approved release bumps update `version` as specified elsewhere
- **AND** the packed CLI smoke follows the CI package smoke: the installed bin prints help containing `Usage: tolkira`, and the minimal-fixture report (`test/fixtures/legacy/minimal.json`, title `Package smoke test`) is generated via the installed package's `dist/cli.js` as CI does; `--version` is verified on the built CLI, not claimed for the packed smoke
- **AND** the exact packed-file assertion normalizes both the npm 10 array and npm 12 object-keyed `npm pack --json` shapes (for example via `Object.values`/`packEntries`) so the `tarballEntries`/map-free `distEntries` assertion cannot silently skip

### Requirement: Keep report and machine output bytes unchanged

The structure change SHALL leave every report characterization hash, both golden files and all report, summary, CI, email, history, manifest, capabilities, help and version bytes byte-identical to the pre-change build; tests may move or consolidate duplicate full-document pins without re-recording any hash or golden, and fixtures/goldens SHALL NOT be edited. Later approved client/catalog/version changes SHALL re-pin affected hashes deliberately under the byte-scope and build-parity rules.

#### Scenario: Report bytes and golden files stay unchanged

- **WHEN** the characterization and golden suites run after the structure change
- **THEN** every canonical `test/render/render-characterization.test.ts`
  SHA-256 literal (nine fixture rows, summary minus example, two-run Trends
  and the absorbed ten option-variant rows) and both golden HTML files are
  unchanged from the pre-change tree
- **AND** default, static, locale, baseline, history, attachments, summary,
  CI, email, manifest, capabilities, help and version outputs are unchanged
  (later approved client-script, catalog and version changes re-pin affected
  hashes deliberately under the byte-scope and build-parity rules)

#### Scenario: Built CLI produces the pinned report bytes

- **WHEN** the parity test invokes the built CLI (or packed bin) on
  `test/fixtures/legacy/happy.json` with `--title Characterization` and an
  explicit output file
- **THEN** at the structure change baseline the output report has SHA-256
  `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`; later
  approved client-script, catalog or version changes re-pin
  `EXPECTED_REPORT_SHA256` via `npm run parity:update`, never by weakening the
  parity test
- **AND** the packed-bin smoke report SHA-256 is recorded in the gate record

### Requirement: Prove build parity with tests and budgets

A committed parity fixture and tests SHALL assert the local `dist` set, map-free packed set, declaration hashes and manifest, CLI-only shebang, source maps, externals/chunks, built CLI report SHA-256 and metadata/config invariants. Expected counts SHALL derive from measured `parity.json` (single `tsc` emit, real `npm pack` output, local `dist`); tests SHALL pin each JS bundle within its pre-change size plus 2 % and the gate record SHALL hold pre/post five-run build wall-time medians.

#### Scenario: Parity tests exercise the built tree

- **WHEN** `npm run check` runs (build followed by `test:coverage`)
- **THEN** the parity tests check the `dist` set equal to
  `parity.json.distEntries`, the packed set equal to
  `parity.json.tarballEntries` (no maps), declaration hashes and manifest,
  built CLI report SHA-256, shebang, local `dist` maps, imports, bundle-size
  ceilings and metadata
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

### Requirement: Keep the old build revertible and document the change

The migration SHALL remove `esbuild.mjs`, `tsconfig.compat-cjs.json`,
`scripts/copy-compat-cjs.mjs` and the old `build`/`postbuild` lines in a single
migration commit containing all build wiring, revertible with one `git revert`
while `esbuild` stays installed and no runtime/data migration is needed.
Architecture, ADR 0002, ADR 0007, README, contributor Node floor, backlog and
validation docs SHALL record the change; no version bump, tag, stage or
publish SHALL occur.

#### Scenario: Old build reverts in one commit

- **WHEN** the single migration commit is reverted
- **THEN** `esbuild.mjs`, `tsconfig.compat-cjs.json`,
  `scripts/copy-compat-cjs.mjs`, the old `build`/`postbuild` scripts and the
  old `tsconfig.build.json` include are restored
- **AND** `esbuild` is still installed and the old `npm run build` succeeds
  while any Red parity tests committed earlier remain and fail until reverted
  or reworked
- **AND** no runtime data, report output or package contract needs migration
  or rollback steps

#### Scenario: Scope, docs and validation record

- **WHEN** the change is archived
- **THEN** `docs/ARCHITECTURE.md` (including the `playwright-core` external
  line and the exact dev-pin list with tsdown 0.23.10), ADR 0002, ADR 0007,
  `README.md`, `CONTRIBUTING.md` and `docs/BACKLOG.md` describe the tsdown
  JavaScript build, retained esbuild asset pipeline, TypeScript declaration
  pass and Node 22.18+ development floor, with stale esbuild external and
  development-pin references removed
- **AND** the change records the approved DROP-IN exception or host result
  and the next release reruns the full host matrix
- **AND** no version bump, tag, stage or publish happens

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

### Requirement: Preserve default outputs for parser property tests

For dependency-only parser property-test changes (not structural refactors), property tests SHALL NOT change default output bytes, fixtures or bundles on the no-bug path; the packed tarball keeps its map-free `parity.json` entry set with only `package.json` metadata changed. Parser bugs SHALL be fixed in the same or next cycle with a narrowed deterministic regression; output/bundle changes re-pin affected tests and document affected input-adapter host rows or an approved exception.

#### Scenario: No product/runtime change for valid inputs

- **WHEN** the dependency-only change and property tests land without a
  discovered product bug (structural refactors such as
  `codebase-structure-ratchet` are governed by the dedicated report-byte and
  parity requirements, not this scenario)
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
accepted at-cap boundary SHALL remain pinned by the `test/history/history-window.test.ts`
accepted at-cap row without adding a duplicate.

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
- **THEN** no dependency, runtime, dist bundle or report bytes change and packed entries keep the map-free set pinned in `test/fixtures/build/parity.json` `tarballEntries` (no source maps)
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
- **THEN** approval explicitly covers the `markdown-it` patch range change `^15.2.0` -> `^15.2.1`
- **AND** the Dependabot `ignore` version rules `>=1.66.0 <2.0.0` for `playwright` and `@playwright/test` approved at S28 were superseded in 0.9.1 by `Keep dependencies current and lint the workflows` (no `ignore` rules; minor/patch dev groups only)

### Requirement: Publish runtime bundles and declarations without source maps

The npm tarball SHALL omit all `.map` files via four positive `files` globs (`dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`) replacing `dist`; no source-map debug zip SHALL be published. Local `npm run build` and `dist/` SHALL still emit the three `.js.map` files and keep `//# sourceMappingURL=...` comments in `dist/*.js` unchanged. The packed entry set equals `parity.json.tarballEntries` with zero `.map`; later approved changes re-pin via `npm run parity:update`.

#### Scenario: Packed set excludes source maps without changing runtime bytes

- **WHEN** the built tree is packed after the structure change
- **THEN** the tarball contains 19 non-`dist/` entries (8 root files and 11
  listed `docs/*.md`) plus `dist/` entries equal to `parity.json.distEntries`
  without `.map` (the emitted declarations and 4 runtime bundles), with no
  `.map` path
- **AND** local `dist/` holds all `parity.json.distEntries` entries including
  the 3 `.js.map` files and the 4 bundles keep their `sourceMappingURL`
  comments
- **AND** declaration count, hashes and manifest re-pin deliberately via
  `npm run parity:update` while public declaration hashes stay `1a222efa…`,
  `cfc76693…` and `eaf9f492…`, `CLIENT_SCRIPT`/`REPORT_CSS`, report hash
  `b4418979…` and runtime outputs stay byte-identical (historical 0.9.0
  packaging baseline: 97 entries, 74 declarations and 81 local `dist/` entries,
  packed tarball about 416.6 kB vs 0.8.0's 736,314 B)

#### Scenario: Publish guard rejects packed maps and parity reads real pack output

- **WHEN** `scripts/package-check.mjs` `verifyPackList` inspects a list containing any `.map` path and `scripts/update-build-parity.mjs` computes `tarballEntries`
- **THEN** `verifyPackList` rejects the map with an explicit error and accepts the map-free packed list matching `parity.json.tarballEntries`
- **AND** `scripts/update-build-parity.mjs` derives `tarballEntries` from actual packed output (`npm pack --dry-run --json --ignore-scripts` in a temp pack destination, extracting `files[].path`, sorting/deduping with `compareStrings`, confirming `package.json`), not by `statSync` on `files` globs, while `distEntries` keeps all local `dist/` files (single-pass declarations, 4 bundles and 3 maps), and the script writes only `test/fixtures/build/parity.json`, never test constants
- **AND** `package.json` `files` contains the four positive `dist/**/*` globs and neither `dist` nor any `.map` pattern

#### Scenario: Packed-map pins and local map tests stay scoped

- **WHEN** source-map, parity and packed-entry tests run after the structure change
- **THEN** only tests pinning packed membership update to the measured map-free `parity.json` entry set and the four positive dist globs; `distEntries` equals local `dist/`, `EXPECTED_JS_BUNDLES`, `EXPECTED_SOURCE_MAPS` and local `dist` map/`sourceMappingURL` assertions stay unchanged
- **AND** no public report, client script, CSS, public declaration or runtime bundle contract changes beyond the approved 2% stop rule and parity re-pin, and no GitHub Release debug zip is created or referenced by the release workflow or docs

#### Scenario: Maintainer decision and implementation evidence

- **WHEN** the structure change lands and its gate record is written
- **THEN** the 2026-12-24 maintainer decision on slim tarballs and omitted map assets is recorded in `docs/BACKLOG.md`, and the structure gate record records exact packed tarball bytes/entries/SHA-256 under release-pinned npm 12.2.3 (host-default npm smoke version and variance recorded if tested; no npm 10.8.2 requirement), `package:check` on the measured map-free entry set, packed host rows 1–5 smoke for the five pinned hosts listed in `docs/DROP-IN-VALIDATION.md` (or a written maintainer-approved byte-identity exception recorded in `pir-dxr-evidence.md`), and the review set SCR, CR, DAR, STR, SEC, PCA and PSA (CMP not triggered: zero user-facing report feature, report/markup/CSS/client bytes unchanged; MKT release-only; UXR/ILA notes recorded)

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

### Requirement: Enforce the deterministic file-size and root-entry ratchet

`npm run hygiene` SHALL classify `.ts`/`.cts` files by first-match precedence: fixtures, generated sources and lockfiles exempt; any `*.test.ts` under `test/` 800/1200; `test/e2e/**/*.spec.ts` 600/1000; remaining `test/**` `.ts` 400/600; `src/**` 600/900 (soft advisory, hard fails). `scripts/size-ratchet-allowlist.json` SHALL hold sorted unique upper-bound root allowlists and `overLimit` `{path,maxLines}` ceilings pinned above hard and at or above current lines; invalid or stale entries fail.

#### Scenario: Hard limit failure and boundary

- **WHEN** a tracked in-scope file has one line above its hard threshold and is not allowlisted
- **THEN** `npm run hygiene` exits non-zero naming the file, line count and hard limit
- **AND** a file at exactly its hard threshold passes

#### Scenario: Soft limit is advisory

- **WHEN** an in-scope file is above its soft threshold and at or below its hard threshold
- **THEN** `npm run hygiene` exits zero and reports it only as advisory
- **AND** threshold boundaries use the physical line-count formula for LF, CRLF, missing trailing newline and empty files
- **AND** every in-scope file is classified by exactly one first-match rule: fixtures/generated/lockfiles exempt; any `*.test.ts` under `test/` (including under `test/e2e/`) unit; `test/e2e/**/*.spec.ts` e2e; remaining `test/**` `.ts` helper; `src/**` `.ts`/`.cts` source

#### Scenario: Root allowlist is an upper-bound set

- **WHEN** a tracked file directly at the `src/` or `test/` root is not in the committed root allowlist
- **THEN** hygiene exits non-zero naming the file
- **AND** an allowlisted root path that is no longer present as a tracked root file is allowed and reported only as an advisory stale entry to prune
- **AND** duplicate or unsorted root allowlist entries fail hygiene
- **AND** the post-change test root allowlist is empty because all unit tests live in domain folders and all helpers in `test/helpers/` or `test/e2e/`

#### Scenario: Over-limit allowlist pins line ceilings

- **WHEN** an `overLimit` allowlist entry is valid, grows above `maxLines`, shrinks below its pin, drops to or below its hard threshold, names an untracked/nonexistent path, is duplicated, is out of scope (including exempt files), or has `maxLines` at or below the hard limit
- **THEN** a valid entry above the hard threshold with current lines `<= maxLines` passes, and shrinking below the pin is allowed so normal compaction never fails
- **AND** growth above `maxLines`, a file now at or below hard (stale entry), nonexistent/untracked paths, duplicate entries, out-of-scope entries and `maxLines <= hard` all exit non-zero with an actionable message naming the entry
- **AND** the dedicated ratchet tests pin the initial 22-path ceiling snapshot so `maxLines` can only be lowered or entries removed, never raised or newly added

#### Scenario: Generated sources and fixtures are exempt

- **WHEN** generated sources (`src/render/client-bundle.ts`, `src/i18n/catalogs.ts`, `src/render/styles.ts`), locale JSON (`src/i18n/locales/*.json`), `package-lock.json` or any file under `test/fixtures/**` is over a threshold or root rule
- **THEN** the size ratchet reports no finding and such a path is invalid as an `overLimit` entry

#### Scenario: Ratchet positive and negative cases are tested

- **WHEN** the dedicated ratchet unit tests run
- **THEN** they cover each threshold class at soft-1/soft/soft+1 and hard-1/hard/hard+1, the line-count formula edge cases, first-match precedence and exemptions, root allowlist (unlisted, advisory stale root, duplicate/unsorted), `overLimit` (valid pin, growth, shrink, stale under hard, untracked/nonexistent, duplicate, out-of-scope, `maxLines <= hard`), the initial ceiling snapshot invariant, and the current tree passing `node scripts/check-hygiene.mjs` with exit 0 plus structural allowlist invariants (never an initial-entry-count snapshot)

### Requirement: Document code-health and test-layout rules

`AGENTS.md` SHALL state KISS, DRY, SOLID and YAGNI, splitting by seam rather than line count, deep modules with small honest interfaces and no thin pass-through wrapper files, the `test/` layout (domain folders mirroring `src/`, non-e2e helpers in `test/helpers/`, e2e-local helpers in `test/e2e/`, frozen `test/fixtures/**`, e2e specs under `test/e2e/`), the ratchet precedence/thresholds/allowlist contract and a reference to the dependency-approval rule.

#### Scenario: Agent rules state code health and test layout

- **WHEN** `AGENTS.md` is inspected
- **THEN** it states KISS, DRY, SOLID and YAGNI, split by seam not line count, deep modules with small honest interfaces and no pass-through wrappers, domain test folders mirroring `src/`, non-e2e helpers under `test/helpers/`, e2e-local helpers under `test/e2e/`, frozen `test/fixtures/**` paths, the `test/e2e/` role with subfolders allowed, the ratchet precedence and soft/hard thresholds, the upper-bound root allowlist and strict over-limit ceiling model, and that thresholds are review/budget signals enforced by the ratchet, not a reason to add pass-through files
- **AND** the rule is pinned by a documentation/tooling test so removing a clause fails `npm run check`

#### Scenario: Layout rule matches the tracked tree

- **WHEN** tracked test files and tooling configs are inspected
- **THEN** no unit `*.test.ts` or helper `.ts` remains at the `test/` root, unit tests live in domain folders, non-e2e helpers under `test/helpers/` (workflow helpers split by concern), e2e-local helpers under `test/e2e/` with `test/e2e/helpers.ts` <=600 lines, fixtures stay under `test/fixtures/**`, e2e specs stay under `test/e2e/`, `playwright.config.ts` still sets `testDir: './test/e2e'` and `testMatch: '**/*.spec.ts'`, and `knip.json` still covers `test/**/*.test.ts` and `test/e2e/**/*.spec.ts` recursively

### Requirement: Require maintainer approval for new dependencies

Every new runtime or dev dependency package name SHALL require explicit maintainer approval recorded in the OpenSpec change with a written alternatives analysis (including not adding it: platform feature, existing dependency or built-in). Compatible updates to existing dependencies stay under the current-stable/Dependabot policy and are not new dependencies. Dependency name-set guards SHALL be pure executable code invoked by tests so a synthetic new package name fails the check gate.

#### Scenario: New dependency requires recorded approval

- **WHEN** a change adds a new package name to `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies`
- **THEN** the OpenSpec change SHALL record explicit maintainer approval and a written alternatives analysis
- **AND** `npm run check` dependency name-set guards fail until the approved change record and guard update land, and a synthetic new package name demonstrably fails the pure guard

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
- **THEN** the collected unit title multiset retains every moved title exactly once (Vitest JSON reporter; relative to the recorded baseline the only additions are the seven enumerated new test files: `test/tooling/size-ratchet.test.ts`, `test/tooling/governance-rules.test.ts`, `test/report/report-facts.test.ts`, `test/input/playwright-split.test.ts`, `test/cli/cli-options-execute.test.ts`, `test/render/render-cleanups.test.ts`, `test/tooling/module-layout.test.ts`), the 870 collected Playwright runs stay 870 across the 38 -> 43 spec files (up from 38) with an identical sorted `[projectName, describeChain..., testTitle]` multiset (file/line stripped) and per-project totals, and static expect/assertion inventory is compared before and after with every assertion still covered (B-084's exact +2/−3 static `expect(` delta is recorded)
- **AND** split security workflow files keep every `it` title, fixture and policy assertion from the pre-split workflow-config suite (six `test/tooling/workflow-config*.test.ts` files; the three scanner files reopen `describe('workflow contract scanner')`)

#### Scenario: Canonical render byte table keeps every pin

- **WHEN** render byte suites are consolidated
- **THEN** one canonical full-document hash table in `test/render/render-characterization.test.ts` pins the nine fixture rows, summary minus example, Trends row and all ten absorbed chunk option variants (rendered with the `'Chunk parity'` title and option construction matching the former `CHUNK_OPTION_MATRIX`, renamed `CHUNK_OPTION_CASES`), while `render-golden` readable snapshots and chunk/CLI equality checks remain
- **AND** no hash value changes or is dropped, and repeated `CLIENT_SCRIPT`/`REPORT_CSS` hash literals use one shared test constant module (`test/helpers/asset-pins.ts`)

#### Scenario: Ratchets and splits are evidenced

- **WHEN** implementation handover runs
- **THEN** before/after unit and Playwright collected totals and title multisets (870 browser tests in 43 files, per-project totals and pass/skip/fail baseline), e2e runtime on the baseline machine (at most 20% increase or investigated), bundle sizes against the 2% stop rule, public declaration hashes, report hash and summary/CI/email/history hashes, the measured parity inventory and the 4-value byte-identity guard are recorded in tasks and the gate record

### Requirement: Split the Linux browser gate into per-engine parallel jobs

On every non-docs-only push, pull request and `workflow_dispatch`, CI SHALL run the Linux browser gate as three parallel `ubuntu-latest` Node 22 jobs, one per Playwright project (`chromium`, `firefox`, `webkit`). Each job SHALL install only its own engine, run `npm run test:e2e -- --project=<project>`, keep fail-fast off and upload a project-named results artifact. The three jobs together SHALL preserve the full collected run set with no browser test deleted, skipped or moved.

#### Scenario: Three engines run as parallel Linux jobs

- **WHEN** `.github/workflows/ci.yml` runs for a non-docs-only push or pull
  request
- **THEN** the `e2e` job expands to a three-project matrix
  `chromium`, `firefox`, `webkit` on `ubuntu-latest` with Node 22
- **AND** each matrix job installs only its own engine with
  `npx playwright install --with-deps <project>`
- **AND** each matrix job runs `npm run test:e2e -- --project=<project>`
- **AND** `fail-fast` is `false` and each matrix job uploads `test-results/` as
  `playwright-visual-linux-<project>`
- **AND** no single job runs all three engines

#### Scenario: Collected runs match the three-engine baseline

- **WHEN** `npx playwright test --list --project=<project>` runs for chromium,
  firefox and webkit
- **THEN** each project reports its full collected set (the change-time
  measurement is 290 tests in 43 spec files per project and 870 total, recorded
  as evidence in `gate-evidence.md`, not frozen in maintained docs or guards)
- **AND** `playwright.config.ts` still defines only the three projects
- **AND** no browser test is deleted, skipped or moved

#### Scenario: A failing engine still reports the others

- **WHEN** one Linux matrix job fails
- **THEN** the other two matrix jobs still run to completion because
  `fail-fast` is `false`
- **AND** the workflow fails overall

### Requirement: Narrow the macOS CI browser job to WebKit with package smoke

The `e2e-macos` job on `macos-latest` with Node 22 SHALL install only WebKit (`npx playwright install --with-deps webkit`) and run `npm run test:e2e -- --project=webkit` over the full collected WebKit set (290 runs at change time). It SHALL keep the build, `npm pack`, global tarball install, `--help` check and minimal-fixture report smoke (`Package smoke test`, `Minimal feature`), and the `playwright-visual-macos` artifact upload. It SHALL NOT install or run Chromium or Firefox.

#### Scenario: macOS CI runs WebKit only

- **WHEN** the `e2e-macos` job runs for a non-docs-only push or pull request
- **THEN** it runs on `macos-latest` with Node 22
- **AND** its only Playwright install command is
  `npx playwright install --with-deps webkit`
- **AND** it runs `npm run test:e2e -- --project=webkit`, collecting the full
  WebKit set (290 runs at change time)
- **AND** it does not install or run Chromium or Firefox

#### Scenario: macOS package and smoke steps stay

- **WHEN** `e2e-macos` completes the WebKit run
- **THEN** it still runs `npm run build`, `npm pack --pack-destination /tmp`, a
  global install of the packed tarball, a `tolkira --help` check containing
  `Usage: tolkira`, and the `test/fixtures/legacy/minimal.json` report smoke
  with title `Package smoke test` producing `Minimal feature`
- **AND** it still uploads `test-results/` as `playwright-visual-macos` with
  `if: always()` and 14-day retention

### Requirement: Skip browser jobs only for docs-only changes

CI SHALL keep `hygiene`, `check` (Node 22/24/26), `check-windows`, `package` and `workflows` running on every push to `main` and pull request. The Linux browser matrix and `e2e-macos` SHALL skip only when a CI diff check finds every changed path is Markdown (`*.md`) or under `openspec/`; other, mixed or empty diffs, unknown bases and `workflow_dispatch` SHALL run them. The filter applies to push and pull request, uses no workflow-level `paths`/`paths-ignore`, and fails safe.

#### Scenario: Docs-only push and pull request skip browser jobs

- **WHEN** a push to `main` or a pull request changes only Markdown files
  (`*.md`) and/or paths under `openspec/`
- **THEN** the change check outputs `docs_only=true`
- **AND** the Linux browser matrix and `e2e-macos` jobs are skipped
- **AND** `hygiene`, `check` (Node 22, 24, 26), `check-windows`, `package` and
  `workflows` still run
- **AND** the workflow succeeds when those jobs pass, with no skipped-job
  `needs` failure blocking any job

#### Scenario: Code, config or mixed changes run all browser jobs

- **WHEN** the diff changes any path outside Markdown and `openspec/`,
  including `src/`, `scripts/`, non-Markdown `test/`, `package.json`,
  `package-lock.json` or `.github/workflows/`
- **THEN** the change check outputs `docs_only=false`
- **AND** all three Linux matrix jobs and `e2e-macos` run
- **AND** a mixed change (Markdown or `openspec/**` plus any other path) also
  runs all browser jobs

#### Scenario: Fail-safe on unknown diffs and workflow dispatch

- **WHEN** the changed-path list is empty, the base or head commit is missing
  or invalid, or the event is `workflow_dispatch`
- **THEN** the change check outputs `docs_only=false` and all browser jobs run
- **AND** the browser jobs run unless the docs-only output is exactly `true`
- **AND** a failed change check job fails the workflow instead of skipping the
  browser jobs silently

#### Scenario: No skipped-job needs deadlock

- **WHEN** the browser jobs are skipped for docs-only changes
- **THEN** no job needs `e2e` or `e2e-macos`
- **AND** `package` still needs only `check`, so `hygiene`, `check`,
  `check-windows`, `package` and `workflows` start and report normally

#### Scenario: Triggers stay unfiltered

- **WHEN** `.github/workflows/ci.yml` triggers are inspected
- **THEN** `on` still declares `push` to `branches: [main]`, `pull_request`
  and `workflow_dispatch`
- **AND** `on` has no `paths` or `paths-ignore` filter; the docs-only skip
  happens only on the browser jobs
- **AND** branch protection stays off, as recorded by the prior decision

### Requirement: Pin the CI browser gate and docs in workflow policy tests

Workflow policy tests SHALL pin the three-project Linux matrix, WebKit-only macOS job with package smoke, docs-only decision and gating, unfiltered triggers, no downstream dependency on browser jobs, and full three-engine release gates. Existing action pins SHALL stay with no new workflow, action or dependency. `AGENTS.md`, `docs/ARCHITECTURE.md` and `docs/CI.md` SHALL describe the gate; `test/tooling/tooling-config.test.ts` SHALL stay within its 1,451-line pin and add no inline suppression.

#### Scenario: Policy tests pin the workflow shape

- **WHEN** `test/tooling/workflow-config*.test.ts`,
  `test/tooling/release-workflow.test.ts`,
  `test/tooling/scorecard-workflow.test.ts` and
  `test/tooling/package-pdf.test.ts` run
- **THEN** they assert the Linux matrix projects and per-project install/run
  commands, WebKit-only macOS install/run with retained build, pack, install,
  help and report smoke, docs-only gating with fail-safe cases, unfiltered
  `on` triggers, and that no job needs `e2e` or `e2e-macos`
- **AND** the docs-only decision table covers Markdown, `openspec/**`, code,
  config, workflow, mixed, empty, invalid-base and dispatch cases
- **AND** the workflow scanner reports zero violations for every workflow,
  including the changed `ci.yml`

#### Scenario: Pinned actions and lint job stay

- **WHEN** `.github/workflows/ci.yml` actions and jobs are inspected
- **THEN** checkout, setup-node and upload-artifact keep their existing 40-hex
  commit pins and version comments
- **AND** no new workflow file, action or package dependency is added
- **AND** the `workflows` job still runs actionlint 1.7.12 and zizmor 1.33.1
  and must stay green

#### Scenario: Docs and size pins stay accurate

- **WHEN** `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/CI.md` and the test tree
  are inspected
- **THEN** the docs describe the Linux per-engine parallel matrix, the
  WebKit-only macOS job with package smoke, the docs-only skip with `check`
  and `hygiene` still running, and the full three-engine release gates
- **AND** an `AGENTS.md` browser-gate guard test fails if the paragraph
  reverts to the old all-engines-on-both-OSes wording
- **AND** `test/tooling/tooling-config.test.ts` is at or below 1,451 lines
  with no new inline suppression, and
  `test/tooling/scorecard-workflow.test.ts` stays at or below its 1,981-line
  pin

### Requirement: Keep workflow test counts and gate-shape docs

New assertions in the six pinned `workflow-config*.test.ts` files SHALL go inside existing `it` blocks, keeping counts 26/13/14/19/17/8 (97 total); any unavoidable new `it` SHALL update `WORKFLOW_TEST_SPLITS` and total in `governance-rules.test.ts`, coordinated with `container-install-smoke`. `tooling-config.test.ts` and `scorecard-workflow.test.ts` SHALL not grow past 1,451 and 1,981 lines. `AGENTS.md` and its guard SHALL assert gate shape without freezing collected totals or spec-file counts.

#### Scenario: Pinned workflow test counts stay unchanged

- **WHEN** the six `test/tooling/workflow-config*.test.ts` files are inspected
- **THEN** their `it` counts remain 26, 13, 14, 19, 17 and 8 (97 total) with new
  assertions inside existing `it` blocks
- **AND** `test/tooling/tooling-config.test.ts` and
  `test/tooling/scorecard-workflow.test.ts` stay at or below 1,451 and 1,981
  lines with no new inline suppression
- **AND** if a new `it` block was unavoidable, `WORKFLOW_TEST_SPLITS` and the
  total in `governance-rules.test.ts` were updated with
  `container-install-smoke` coordinated

#### Scenario: AGENTS guard asserts gate shape without frozen totals

- **WHEN** `AGENTS.md` and the governance guard test are inspected
- **THEN** the guard asserts three parallel Linux engine projects, WebKit-only
  macOS with package smoke, docs-only skip and full release gates
- **AND** neither the maintained `AGENTS.md` text nor the guard freezes
  collected run totals or spec-file counts
- **AND** 290/870/43 appear only as change-time evidence in the change
  evidence file

### Requirement: Run container smoke off the pull-request path

`.github/workflows/container-smoke.yml` SHALL run container install smoke on `push` to `main` and `workflow_dispatch` only, never on `pull_request` and with no `schedule` trigger. It SHALL build and check the package, run the shared smoke script on the checked tarball, and keep least-privilege permissions, pinned actions, concurrency and a job timeout.

#### Scenario: Triggers and permissions stay least privilege

- **WHEN** `.github/workflows/container-smoke.yml` is inspected
- **THEN** its only triggers are `push` to `main` and `workflow_dispatch`
- **AND** it declares top-level `contents: read`, top-level concurrency, and one `ubuntu-latest` job with a positive `timeout-minutes`
- **AND** it has no secrets, no write permissions, no `id-token: write`, no `pull_request_target`, and no `continue-on-error` or `|| true`
- **AND** every `uses:` is a 40-hex commit with a version comment and checkout sets `persist-credentials: false`

#### Scenario: The job checks the package before running the smoke

- **WHEN** the container-smoke job runs
- **THEN** it installs with `npm ci`, runs `TOLKIRA_PACK_DIR=/tmp/pack npm run package:check`, and resolves `TOLKIRA_VERSION` from `package.json`
- **AND** it runs `node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"` with the absolute tarball path quoted as one shell word
- **AND** a non-zero smoke exit fails the job with the script's image and phase message

#### Scenario: No hot PR path and no browser job change

- **WHEN** the change is compared with `main`
- **THEN** `.github/workflows/ci.yml` and its browser and e2e jobs are unchanged
- **AND** `.github/workflows/release.yml` gains only the package-job container smoke step, with no new job, permission, secret, action or artifact
- **AND** the standalone workflow does not run on pull requests or on a schedule, keeping new weekly jobs off per B-073

### Requirement: Document the container smoke and its limits

Documentation SHALL describe the container smoke workflow, shared script, pinned images, non-PDF scope and local-run command in `docs/CI.md`, add a dated smoke-tested limitation row in `docs/LIMITATIONS.md`, note the workflow and release package step in `docs/ARCHITECTURE.md` and `CONTRIBUTING.md`, and record the green run evidence in `docs/DROP-IN-VALIDATION.md`. README and compatibility support claims SHALL remain unchanged by this change.

#### Scenario: CI and limitation docs are accurate

- **WHEN** `docs/CI.md` and `docs/LIMITATIONS.md` are read after a green smoke run
- **THEN** `docs/CI.md` names `.github/workflows/container-smoke.yml`, `scripts/container-smoke.mjs`, both pinned image references, the local-run command and the no-PDF/no-browser scope
- **AND** `docs/LIMITATIONS.md` records the verified `node:22-alpine` (musl) and `node:22-slim` smoke date, the checked fixtures and the explicit limits (no Chromium/PDF, no native binary dependency, no general Alpine/musl support claim beyond the recorded smoke)
- **AND** `README.md` and compatibility docs make no new container support claim in this change

#### Scenario: Evidence and infrastructure docs match the workflow

- **WHEN** the change is handed over after a green workflow run
- **THEN** `docs/DROP-IN-VALIDATION.md` contains the recorded container smoke evidence (date, commit, run, tarball SHA-256, both image digests, Node/npm versions and per-fixture exit results)
- **AND** `docs/ARCHITECTURE.md` and `CONTRIBUTING.md` describe the standalone smoke workflow, the release `package` job step after digest recording and the shared script
- **AND** a test asserts the documented workflow, script, image references and local-run command so doc drift fails the unit suite

### Requirement: Keep declarations and machine outputs unchanged on report polish

Relative to the measured post-#43 pre-change baseline, public and internal declarations, JSON summary, CI, email, history, manifest, capabilities, help and version output SHALL stay byte-identical. `npm run parity:update` SHALL change only report bytes, bundle baselines/ceilings and the baseline label after inspection; declaration hashes, `declarationCount`, `distEntries`, `tarballEntries` and public declaration hashes SHALL equal that baseline, and no assertion or guard SHALL be weakened.

#### Scenario: Unchanged surfaces

- **WHEN** build outputs before and after the change are compared
- **THEN** every `dist/**/*.d.ts` and `.d.cts` hash and the declaration manifest, `declarationCount`, `distEntries`, `tarballEntries` and the three public declaration hashes are byte-identical
- **AND** JSON summary, CI, email, history, manifest, capabilities, help and version output are byte-identical
- **AND** only report HTML and the measured `dist/cli.js`/`dist/index.js` bundle sizes differ

#### Scenario: Guarded parity update

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=0.10.0 release on report-filter-print-polish over incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"` runs
- **THEN** the pre-update public declaration hashes, declaration manifest hash, report fixture/title and dist/tarball counts are recorded and verified unchanged after the update, except the deliberately changed `report.sha256`, bundle `preChangeBytes`/`ceilingBytes` and `baseline` label
- **AND** `test/tooling/build-parity.test.ts` gets the new `EXPECTED_REPORT_SHA256` and measured `expectedPreChangeBytes` while `EXPECTED_MANIFEST_SHA256`, `EXPECTED_PUBLIC_HASHES` and the counts stay equal to the measured pre-change baseline
- **AND** `test/report/display-uri-hardening-s9.test.ts` gets the new report prefix and bundle ceilings while its declaration manifest and public hashes stay equal to the measured pre-change baseline
- **AND** `test/fixtures/build/parity.json` keeps both `2b57000` and `0.9.0` in its `baseline` string

### Requirement: Re-pin intentional report bytes in one inspected pass

The intentional report byte change SHALL re-pin the canonical characterization hashes, both golden HTML snapshots, `test/helpers/asset-pins.ts`, all CLI/PDF/logo/third-party/CI-parity report SHA pins and the build-parity report hash in one change step. Each changed pin SHALL name its inspected cause; unchanged pins stay untouched, and no assertion, fixture guard or byte check SHALL be removed, skipped or loosened. The client bundle SHALL stay under 17,500 B.

#### Scenario: Inspected re-pin

- **WHEN** the changed hashes and golden files are re-pinned
- **THEN** every diff is explained by the shared `REPORT_CSS` slowest print rule or count-container `overflow-wrap` rule, the updated catalog copy, the count-label separator, the client tag-title sync or the slowest-row class
- **AND** unchanged pins stay byte-identical relative to the measured pre-change baseline: the summary-minus-example hash, static incident fragment, locale shell CSS, `BASELINE_CSS`/`BASELINE_SCRIPT`, and summary/CI/email/history/manifest hashes
- **AND** no pin is dropped, skipped or weakened

#### Scenario: Browser and print evidence

- **WHEN** the focused unit/e2e tests run on Chromium, Firefox and WebKit
- **THEN** at 320 px and 200 % text zoom the tag select stays in bounds with the full active tag in `title` and native value, count/status pairs do not split, count containers (`.counts`, `.featureCounts`, `.sourceCounts`, `.triageCounts`) wrap without overflow, and no page overflow appears
- **AND** a slowest row has computed `break-inside: avoid` in print media while ordinary triage rows stay unchanged
- **AND** the assertions fail on the pre-change behavior

#### Scenario: Budget and asset regeneration

- **WHEN** `npm run assets` and the client/CSS guard tests run
- **THEN** `CLIENT_SCRIPT` stays under 17,500 B with the tag-title sync included, `BASELINE_SCRIPT` stays at most 6,000 B, and no cap is raised
- **AND** `REPORT_CSS` and `CLIENT_SCRIPT` SHA pins in `test/helpers/asset-pins.ts` are re-pinned to the measured regenerated assets
- **AND** `npm run hygiene` and `npm run check` stay green

### Requirement: Pin the PDF footer text declarations and parity surfaces

Relative to the measured baseline, this change SHALL change only expected declarations, manifest hash, bundle baselines/ceilings (+2%), help/usage text and tests/docs, preserving all landed `pdf-paper-size` pins. `dist/index.d.ts`, compat declarations, counts, report hash/assets, default outputs and capabilities bytes/SHA SHALL stay equal. `parity:update` SHALL use the approved label keeping `0.9.0`/`2b57000` tokens on landed paper; no pin is weakened and no dependency added.

#### Scenario: Changed and unchanged surfaces

- **WHEN** build outputs before and after the change are compared
- **THEN** only the expected declaration hashes (`dist/pdf.d.ts` declaring
  `paper?: { widthMm: number; heightMm: number }` plus `footer?: string`,
  `dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` or the
  measured equivalent), the declaration manifest hash and measured
  `dist/cli.js`/`dist/index.js` bundle baselines/ceilings differ
- **AND** landed sibling `pdf-paper-size` declaration hashes (`dist/pdf.d.ts`
  paper field, CLI argument/plan declarations), its `--pdf-paper` help line
  immediately after `--pdf-format`, its bundle baselines/ceilings and its
  baseline-label content are preserved unless measured forward
- **AND** `dist/index.d.ts` (which re-exports `PdfOptions` by name), compat
  `.d.ts`/`.d.cts`, declaration/dist/tarball counts, report hash,
  `REPORT_CSS`/`CLIENT_SCRIPT` hash pins, JSON summary, CI, email, default
  `renderPdf` print options and deterministic fake-engine bytes (not raw
  Chromium PDF hashes), history, manifest, index and capabilities bytes/SHA
  stay equal to the measured pre-change baseline
- **AND** `--help` and bare usage output are re-pinned to the measured new
  bytes after rebasing on the landed `--pdf-paper` help text, while
  `--capabilities` and `--version` keep the measured baseline pins
- **AND** `package.json`, `package-lock.json` and `THIRD-PARTY-NOTICES.md` are
  unchanged and no new dependency, source root file or tarball entry appears

#### Scenario: Guarded parity update

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=<coordinator-approved label>"` (candidate pattern: `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`, rebased on landed `pdf-paper-size`) runs through npm
- **THEN** the pre-update hashes and counts are recorded and the
  `test/fixtures/build/parity.json` diff is inspected to confirm only the
  expected declaration/bundle/help-driven measured changes and the baseline
  label
- **AND** `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts` (in place, line-neutral,
  2,069-line pin) and `test/tooling/report-surfaces.test.ts` are updated only
  where measured values changed, and `test/fixtures/build/parity.json` keeps
  both `2b57000` and `0.9.0` in its baseline string plus the
  coordinator-approved label
- **AND** landed sibling declaration/help/parity pins and the
  `pdf-paper custom paper` baseline content are preserved, and no pin is
  silently dropped, skipped or weakened

#### Scenario: Declaration and docs guard alignment

- **WHEN** the declaration and documentation tests run
- **THEN** `test/tooling/package-pdf.test.ts` and the new PDF footer
  unit/CLI/doc tests assert `PdfOptions.footer?: string` in `dist/pdf.d.ts`,
  the CLI option/plan field, the help line, and the current-state docs listed
  in design D4 (including `docs/PDF.md`, `docs/AGENT-INTERFACE.md` and its
  renderPdf option table, `llms.txt`, `docs/README.md`, `docs/CI.md`,
  `docs/COMPATIBILITY.md`, `SECURITY.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `README.md`, `docs/AGENT-SNIPPET.md`
  PDF lists, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` where relevant and
  `GLOSSARY.md`)
- **AND** current docs keep the landed `pdf-paper-size` wording
  (`--pdf-paper`/`PdfOptions.paper`, 30–5000 mm/two-decimal validation, format
  conflict, orientation follows dimensions, 30 mm/6 mm narrow-paper facts)
  alongside the new footer text
- **AND** stale custom-footer-not-exposed assertions are scoped to current
  docs only, excluding historical `docs/CHANGELOG.md` sections and
  `docs/research/**`
- **AND** the `docs/AGENT-INTERFACE.md` capabilities JSON block stays
  byte-equal to the live `capabilitiesJson()` and no capability output gains a
  footer token

### Requirement: Verify the opt-in Chromium sandbox for PDF

Unit and CLI tests SHALL cover the sandbox with mocked engines: omitted/`false` keeps `{ headless: true }`; `true` maps once to the sandbox launch with no fallback; invalid types reject before launch; failure and install guidance, CLI write order and no partial output are asserted. Default PDF smoke SHALL stay unchanged. Windows/macOS behavior SHALL be recorded. No dependency SHALL be added.

#### Scenario: Launch mapping without a browser

- **WHEN** the mocked-engine PDF unit and CLI tests run in `npm run check`
- **THEN** `chromiumSandbox` omitted or `false` launches exactly
  `{ headless: true }` with unchanged print options and bytes
- **AND** `chromiumSandbox: true` launches exactly
  `{ headless: true, chromiumSandbox: true }` once and combines with existing
  and landed sibling print/timeout/header/footer/paper options (and later
  landed siblings such as tagged PDF when present) without changing them; the
  CLI-only PDF size warning remains a post-write behavior, not a
  launch/print option
- **AND** a non-boolean `chromiumSandbox` rejects naming the option before
  launch
- **AND** a launch failure with sandbox enabled rejects with the guidance and
  the launch call count is one with no un-sandboxed call; missing
  `playwright-core` fails before launch with install guidance, while a missing
  Chromium browser detected by the single sandboxed launch maps to install
  guidance with no retry or fallback
- **AND** CLI tests cover plan/forwarding (including the execute-time option
  guard for lone `--pdf-sandbox` and every landed sibling option), flag
  validation, help/capabilities stability preserving landed sibling behavior
  and the failure write order with no partial PDF or PDF size warning
- **AND** no browser is launched by the unit/CLI suite

#### Scenario: Default browser gate stays unchanged

- **WHEN** `npm run test:e2e` runs without the sandbox gate enabled
- **THEN** the existing Chromium-only `test/e2e/pdf.spec.ts` default PDF smoke
  passes unchanged on the unsandboxed default path
- **AND** the sandbox e2e smoke is skipped unless explicitly enabled for a
  supported host via `TOLKIRA_PDF_SANDBOX_E2E=1`
- **AND** even when enabled it skips non-Chromium projects
  (`browserName !== 'chromium'`) because the PDF engine is Chromium-only
- **AND** no new CI job or privileged container is required by this change

#### Scenario: Windows and macOS behavior recorded

- **WHEN** the sandbox smoke runs on Windows or macOS (or a host is
  unavailable)
- **THEN** the change evidence records the version/command/result or the
  explicit not-run reason
- **AND** it notes that Windows/macOS use their OS sandbox without the Linux
  root/user-namespace constraint
- **AND** this evidence is supplementary to the Linux proof, never a
  substitute

### Requirement: Prove the opt-in sandbox on Linux and record DROP-IN evidence

Implementation SHALL record a non-root Linux host or container run with the supported Playwright/Chromium engine proving the sandbox is active (not merely requested), and a root or sandbox-restricted negative control SHALL fail clearly per the contract where reproducible. PDF DROP-IN host rows SHALL be run; a written exception is permitted only for a red host with explicit maintainer approval. Evidence SHALL record host pins, commands and results.

#### Scenario: Active non-root Linux sandbox proof

- **WHEN** the gated sandbox smoke/CLI runs on a pinned non-root Linux host or
  container with `playwright-core` `1.66.1` and the Chromium headless shell
  and working Linux sandbox support (for example unprivileged user namespaces,
  or another verified host-supported mechanism, with a container/runtime
  policy that permits it)
- **THEN** `--pdf --pdf-sandbox` and `renderPdf(html, { chromiumSandbox: true
  })` exit/return successfully with a valid PDF and unchanged archive/options,
  and no fallback launch occurs
- **AND** the change evidence in `openspec/changes/archive/2027-01-02-pdf-os-sandbox/` records
  the host/container pin, OS/kernel, non-root uid, user-namespace or verified
  mechanism setup, container/seccomp note, Node, `playwright-core` and
  Chromium versions, exact commands and results
- **AND** the evidence proves the sandbox is active (for example the Chromium
  process command line has no `--no-sandbox` and/or renderer isolation/seccomp
  status is recorded), not merely that the option was passed
- **AND** SUID-helper wording stays provisional and is not documented as
  available unless this proof verifies that mechanism; if the proof verifies
  another mechanism, docs describe only verified behavior
- **AND** if the pinned headless shell cannot run sandboxed on an available
  supported Linux host, the change stops and reports a blocker instead of
  falling back, weakening the contract or claiming support

#### Scenario: Root or sandbox-restricted negative control

- **WHEN** `--pdf --pdf-sandbox` runs as root or in a Linux environment whose
  sandbox privileges (user namespaces or verified mechanism) are removed (for
  example a restricted container) where that environment is reproducible
- **THEN** the CLI exits 1, names the PDF path and sandbox/host guidance on
  stderr, keeps an already written report, skips email/history/`--ci-out`/
  index/manifest/stdout and leaves no partial or temporary PDF
- **AND** no silent no-sandbox fallback occurs
- **AND** if no such environment is reproducible in the change, the evidence
  records why and the mocked launch-failure test remains the failure contract
  proof

#### Scenario: DROP-IN host rows

- **WHEN** the required `docs/DROP-IN-VALIDATION.md` host rows are run for
  the PDF launch change, or a written exception is recorded only for a red host
  with explicit maintainer approval per the protocol
- **THEN** the host pins and PASS results are recorded in the change evidence
  and `docs/DROP-IN-VALIDATION.md`
- **AND** default `--pdf` shape/page count/images/insets/text are unchanged
  from the previous baseline, preserving landed sibling defaults (paper,
  footer, header/page numbers) and the CLI-only advisory PDF size warning
  behavior, with optional `--pdf-sandbox` evidence on a supported host
- **AND** no host screenshots, generated artifacts or local paths are
  committed

### Requirement: Keep sandbox-off surfaces unchanged and re-pin only measured surfaces

Relative to the measured baseline after landed `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning`, sandbox-off output SHALL keep the default surfaces unchanged and preserve landed sibling options/status and the CLI-only PDF size warning. Only measured `dist/pdf.d.ts`, CLI declarations, manifest, help and bundle sizes SHALL be re-pinned in one guarded update. No guard SHALL be weakened; no dependency or new dist/tarball/package entry SHALL be added.

#### Scenario: Unchanged default surfaces

- **WHEN** build outputs and fixtures before and after the change are compared
  on the measured pre-change baseline
- **THEN** report HTML, summary JSON, CI, email, history, manifest, index,
  default PDF options/bytes, client/CSS/catalog/i18n assets and capabilities
  are byte-identical
- **AND** `declarationCount`, `distEntries`, `tarballEntries`, public
  declaration hashes (unless measured/inspected), report hashes, landed sibling
  help/capabilities/`--max-size` rejection behavior, capabilities/`reportWarnMb`
  shared prose and resolved sibling statuses equal the baseline
- **AND** landed sibling options/fields are preserved in declarations (for
  example `paper` and `footer` remain declared in `dist/pdf.d.ts`, and landed
  `pdfPaper`/`pdfFooter` fields remain in the shipped CLI declarations), while
  measured `dist/pdf.d.ts` and CLI declaration hashes
  (`dist/cli/{args,options,plan}.d.ts`) and the declaration manifest are
  re-pinned as allowed below rather than required equal to the file-hash
  baseline
- **AND** the enumerated new test files (`test/pdf/pdf-sandbox.test.ts`,
  `test/cli/pdf-sandbox-cli.test.ts`, `test/docs/pdf-sandbox-docs.test.ts` and
  the gated Chromium sandbox e2e) are permitted and are not dist, tarball or
  package entries
- **AND** `package.json`, `package-lock.json` and `THIRD-PARTY-NOTICES.md` show
  no new or changed dependency
- **AND** only `dist/pdf.d.ts`, the measured CLI declaration hashes,
  declaration manifest, help text and measured `dist/cli.js`/`dist/index.js`
  bundle sizes differ, within the existing bundle rule

#### Scenario: Guarded parity re-pin

- **WHEN** `npm run build` then `npm run parity:update` runs with the
  coordinator-approved 0.11.0 baseline label, keeping required baseline tokens
  (`0.9.0` and `2b57000`) and never invoking the script directly on Windows
- **THEN** the pre-update declaration/public/report hashes and dist/tarball
  counts are recorded and verified after the update, with only the measured
  declaration hashes (`dist/pdf.d.ts` and measured CLI declarations),
  declaration manifest, bundle sizes/ceilings and baseline label changing
- **AND** `test/tooling/build-parity.test.ts` gets the measured manifest,
  public hashes (only if measured changed), `expectedPreChangeBytes` and report
  hash (unchanged unless measured), and
  `test/report/display-uri-hardening-s9.test.ts` keeps its
  report/declaration/public prefixes equal to measured values (manifest prefix
  at `:1929`, bundle ceilings at `:1937–1944`, edited in place/line-neutral and
  still 2,069 lines)
- **AND** the landed `test/pdf/pdf-size-warning-api.test.ts` declaration/option
  guard is updated: `PDF_OPTION_KEYS` gains `chromiumSandbox` (source and built
  declaration key lists), its hardcoded `dist/pdf.d.ts` hash (`cdbf0562…`) and
  declaration-manifest hash (`6c30b2d7…`) pins are replaced with the measured
  post-change values, and its no-size-or-warning guard (option-key exclusion
  and source/declaration regex checks, around `:172–180` and `:211–214`) is
  kept or renamed without weakening; `renderPdf` stays silent and the warning
  stays CLI-only
- **AND** every changed pin names its inspected cause; no pin is dropped,
  skipped or loosened

#### Scenario: Help, docs and capabilities guards

- **WHEN** doc and CLI guard tests run
- **THEN** `test/docs/pdf-sandbox-docs.test.ts` pins the help line and the
  required updates across every canonical current-doc surface (`README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md` including the `renderPdf` option table,
  `docs/CI.md` PDF flags/write order, `docs/COMPATIBILITY.md` PDF flags/limit
  summary preserving landed sibling paper/footer claims and any later landed
  sibling, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `DESIGN.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  `docs/adr/0007-optional-pdf-engine.md`, plus `SECURITY.md`, and the
  `docs/CHANGELOG.md` `[0.11.0]` bullet) for the documented default
  boundary, opt-in sandbox, no-fallback, root/container limits, no unproven
  Linux helper (including SUID) presented as available, Windows/macOS
  behavior and unchanged offline/escaping invariants, noting packaged docs;
  exact new-claim assertions exclude `GLOSSARY.md`, which is
  stale-list/term-checked only (the landed "PDF size warning" term is already
  defined and stays accurate, no new sandbox term is added, no edit required
  unless flagged)
- **AND** those docs preserve landed sibling facts/statuses: `--pdf-paper`/
  `paper` validation/conflict/orientation and narrow 30 mm/6 mm content box,
  `--pdf-footer`/`footer` literal sanitize/cap/escape and literal caller-text
  caveat, 12 mm-inset combined footer row and long/wide/narrow limits, header
  and page numbers, advisory PDF size warning (shared `--max-size`, exact
  line, ordering, rounding example, plain English in every locale including
  `--locale de`, silent API, no cap/streaming), `--capabilities`
  byte-identity/`reportWarnMb` shared prose and resolved B-030/B-022/B-028
  entries
- **AND** the landed "`PdfOptions` is unchanged and adds no size or warning
  option" text in `docs/PDF.md`/`docs/AGENT-INTERFACE.md` is reworded to drop
  `is unchanged`/`unchanged` while retaining "adds no size or warning option",
  silent API and CLI-only warning, keeping
  `test/docs/pdf-size-warning-docs.test.ts` green (its `:263` option guard
  covers `docs/PDF.md`; the AGENT-INTERFACE silent/warning assertions around
  `:290–293` cover that rewording)
- **AND** a stale-list scan over those current-doc surfaces including
  `docs/CI.md`, `docs/COMPATIBILITY.md` and `GLOSSARY.md` finds no open-B-029,
  "not OS-sandboxed", "no opt-in OS sandbox", "custom paper unsupported",
  "no custom paper", "no custom footer" or "only deviations" claims, excluding
  historical `docs/CHANGELOG.md` sections and `docs/research/**`
- **AND** `test/cli/cli-equivalence.test.ts` re-pins both `--help` and bare
  usage to the same measured changed bytes/SHA while `--version` stays
  unchanged and landed sibling help lines/order (`--pdf-paper` after
  `--pdf-format`, `--pdf-footer` after `--pdf-page-numbers`, `--max-size` line)
  stay intact
- **AND** `test/cli/capabilities.test.ts`, `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/pdf-paper-docs.test.ts`, `test/docs/pdf-footer-docs.test.ts`
  and `test/docs/pdf-size-warning-docs.test.ts` stay green with capabilities
  bytes/SHA equal to the measured baseline and reject
  `--capabilities --pdf-sandbox` while keeping `--capabilities --max-size 5`
  and landed sibling rejections; `test/report/display-uri-hardening-s9.test.ts`
  is updated only for measured manifest/bundle pins, in place/line-neutral and
  still 2,069 lines
- **AND** the default remains documented as unsandboxed

### Requirement: Pin tagged PDF declarations and parity surfaces

Relative to the measured pre-change baseline (prep HEAD `1c504ff`; re-measure if the tree changed), `tagged-pdf` SHALL change only expected declarations, manifest, bundle baselines/ceilings (+2% rule), help/bare usage, docs and tests. Public declarations, counts, report/assets, default outputs, landed sibling defaults/pins and capabilities bytes/SHA stay equal; `npm run parity:update` keeps `0.9.0`/`2b57000`, re-labels on the landed baseline, and no pin/guard/dependency is weakened.

#### Scenario: Changed and unchanged surfaces

- **WHEN** build outputs before and after the change are compared on the measured pre-change baseline after the preceding landed 0.11.0 PDF siblings
- **THEN** only expected declaration hashes (`dist/pdf.d.ts`, measured CLI declarations), the declaration manifest hash, measured `dist/cli.js`/`dist/index.js` bundle baselines/ceilings and the `tagged-pdf` baseline label differ
- **AND** `dist/index.d.ts`, compat `.d.ts`/`.d.cts`, declaration/dist/tarball counts (83/90/106 at prep), report hash, `REPORT_CSS`/`CLIENT_SCRIPT`/`BASELINE_CSS`/`BASELINE_SCRIPT` pins, generated catalogs, JSON summary, CI, email, default `renderPdf` print options/fake-engine bytes, history, manifest, index and capabilities bytes/SHA (1,464 B / `fa405b04…` at prep; `reportWarnMb` shared-default prose and landed rejections preserved; schema-1 JSON block in `docs/AGENT-INTERFACE.md` byte-equal) stay equal to the measured baseline
- **AND** `--help` and bare usage are re-pinned to measured new bytes while `--capabilities` and `--version` (7 B / `dc24feb5…` at prep) keep measured baseline pins; landed sibling PDF flag/help lines (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox`), `--max-size` line and options/statuses remain present
- **AND** `package.json`, `package-lock.json`, `THIRD-PARTY-NOTICES.md` and package files are unchanged with no new dependency, source root file or tarball entry

#### Scenario: Guarded parity update and line-neutral pin

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"` (label example at prep baseline; if the landed baseline changes first, use that exact label) runs through npm (never direct on Windows)
- **THEN** the pre-update hashes/counts/baseline label are recorded; the baseline label is re-labeled/re-pinned on the exact landed baseline, and the `parity.json` diff is inspected to confirm only expected declaration/bundle/help-driven measured changes
- **AND** `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`, `test/pdf/pdf-sandbox.test.ts` (append `tagged` after `chromiumSandbox` in `PDF_OPTION_KEYS` in interface order; keep sibling-presence/chromiumSandbox and no size/warning-option assertions intact), `test/pdf/pdf-size-warning-api.test.ts` (measured `dist/pdf.d.ts`/manifest hashes and append `tagged` after `chromiumSandbox` in interface order to `PDF_OPTION_KEYS`, preserving its no size/warning option guard) and `test/tooling/report-surfaces.test.ts` are updated only as required above and for measured values; `test/report/display-uri-hardening-s9.test.ts` is at its 2069/2069 `overLimit` ceiling, so pin updates stay line-neutral and never add lines
- **AND** no pin, guard or ceiling is dropped, skipped or loosened

#### Scenario: Pre-implementation and pre-archive sibling rebase

- **WHEN** this change is implemented or reviewed for archive after `pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning` and `pdf-os-sandbox` have landed in the canonical order (prep rebased at HEAD `1c504ff` and recorded in `baseline-evidence.md`)
- **THEN** its MODIFIED requirement blocks (including `Generate an opt-in PDF`, `Keep the PDF A4 and header-free`, `Keep the PDF API small`, `Expose renderPdf` and `Keep default outputs and opt-in boundaries`), docs/help references and parity pins are rebased on the current main specs, docs and parity fixture, preserving every landed sibling option/behavior (`paper`, `footer` incl. 12 mm inset/literal caveat/narrow facts, shared `--max-size` advisory PDF size warning ordered/English/API-silent/`reportWarnMb` shared prose, `chromiumSandbox` default false/no fallback/verified user namespaces/no SUID helper) and resolved B status (B-022, B-028, B-029, B-030)
- **AND** no stale absence claim for a landed sibling option/status remains and no closed option list is introduced; `--pdf-tagged` joins the additive opt-in inventory alongside `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox` and landed additive sibling `email-default-wrap` (no new CLI flag or API option), the delta never drops a landed sibling option/status and single-writer/sequential ownership is respected
- **AND** a delta that drops a landed sibling option blocks archive

#### Scenario: Declaration and docs guard alignment

- **WHEN** declaration and documentation tests run
- **THEN** `test/pdf/pdf-tagged.test.ts`, `test/cli/pdf-tagged-cli.test.ts` and `test/docs/pdf-tagged-docs.test.ts` assert `PdfOptions.tagged?: boolean`, the CLI option/plan field, forwarding, the short help line, the full docs non-claims in `docs/PDF.md`/`docs/LIMITATIONS.md`/`docs/AGENT-INTERFACE.md`, packed `llms.txt` PDF index/rules sections (locate by content/tokens or recompute after sibling edits) with `--pdf-tagged`/best-effort/no-compliance/larger-PDF limits, and removal of stale B-027 absence claims without losing landed sibling documentation
- **AND** `test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-size-warning-api.test.ts` exact-key `PDF_OPTION_KEYS` lists add `tagged` after `chromiumSandbox` in interface order while preserving sibling presence, chromiumSandbox presence, no size/warning-option guards, and the size-warning API declaration/manifest pins; both suites stay green
- **AND** `test/tooling/package-pdf.test.ts` stays unchanged (its existing peer-type-free `dist/index.d.ts` `renderPdf` check still passes because `PdfOptions` is re-exported by name)
- **AND** `docs/AGENT-INTERFACE.md`'s capabilities JSON block stays byte-equal to live `capabilitiesJson()` and no capability output gains a tagged token
- **AND** current-doc checks cover the canonical surfaces touched by this change (README.md, llms.txt, docs/README.md, docs/AGENT-SNIPPET.md, docs/PDF.md, docs/AGENT-INTERFACE.md, docs/LIMITATIONS.md, docs/PRODUCT.md, docs/ARCHITECTURE.md, DESIGN.md, docs/CI.md, docs/COMPATIBILITY.md, docs/BACKLOG.md, docs/DROP-IN-VALIDATION.md, docs/adr/0007-optional-pdf-engine.md, GLOSSARY.md, SECURITY.md) and exclude historical `docs/CHANGELOG.md` sections and `docs/research/**`; pinned facts stay intact, the current B-027 row/PDF-slice paragraph resolve while the historical B-019 record stays, no stale paired-open B-027/B-029 wording remains, and `docs/ARCHITECTURE.md` synopsis/option lists keep `[--pdf-tagged]` after `[--pdf-sandbox]`
