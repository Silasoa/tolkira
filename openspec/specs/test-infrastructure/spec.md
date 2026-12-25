# test-infrastructure Specification

## Purpose

The test-infrastructure capability defines how the unit and browser suites are
organized: render tests split by report flow, browser tests split by user
journey, shared fixture and helper ownership, and the size rules that keep a
failure pointing at one flow.

## Requirements

### Requirement: Organize render unit tests by flow

The render unit suite SHALL be split into focused files that each cover one
report flow or the renderer module that owns it. A file SHOULD stay below 800
lines; a larger file SHALL cover exactly one coherent flow and SHALL state that
flow in its file header.

#### Scenario: Render flow has one owner

- **WHEN** a reader looks for the tests of the report shell, outlines, hooks,
  rules, triage, matrix, diagnostics, source strip, open state or empty runs
- **THEN** each flow has one named test file
- **AND** a failure in that flow points at that file

#### Scenario: Large test file

- **WHEN** a render test file is longer than 800 lines
- **THEN** its header states the single flow it covers
- **AND** the change tasks record the exception

### Requirement: Organize browser tests by user journey

The browser report suite SHALL be split by user journey instead of one report
spec. The journey set SHALL cover the core report, search and filters, triage,
attachments, clipboard, hooks, outlines, diagnostics, rules, empty runs,
keyboard, no-JS, responsive layout and performance. Moving a test SHALL move
its enclosing `test.describe` wrapper and every block-level modifier
(`test.use`, `test.slow`, `test.setTimeout`) with it.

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
- **AND** the 273 per-project runs match the baseline

### Requirement: Preserve assertion inventory

Moving a test SHALL NOT delete, skip, merge away or weaken an existing
assertion. The static assertion inventory SHALL be preserved except for the
two named moves in the change tasks. No matcher SHALL be loosened.

#### Scenario: Assertion inventory

- **WHEN** the old render suite and browser report spec are compared with the
  split files
- **THEN** the render suite stays at 485 static `expect(` lines: 484 in the
  ten split files plus 1 in `test/render-helpers.ts`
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

### Requirement: Preserve test counts and titles

The collected unit and browser test totals SHALL equal the baseline, unless the
difference is justified in the change tasks. The sorted browser title multiset
SHALL be compared over the 91 definitions with the project excluded and the
describe chain included; the 273 per-project entries SHALL be checked
separately. Platform-conditional pass and skip counts SHALL NOT be used as the
parity rule.

#### Scenario: Test count parity

- **WHEN** the split is complete
- **THEN** the collected unit total (659) equals the baseline recorded before
  the split
- **AND** the 91 browser definition titles appear exactly once each in the
  project-excluded multiset
- **AND** the 273 per-project runs contain each definition once per project
- **AND** unit files rise from 38 to 47
- **AND** any difference has a written reason in the change tasks

#### Scenario: Platform skip is not a regression

- **WHEN** the same commit runs on Windows, Linux or macOS
- **THEN** the collected total is compared, not the platform-specific
  passed/skipped split
- **AND** the conditional skips already in the suite are named in the tasks

### Requirement: Keep the characterization baseline

The committed render characterization hashes and golden HTML files SHALL stay
unchanged unless a change intentionally changes rendered output. Such a change
SHALL record every re-pinned hash and file and the inspected reason for its
diff: a shell re-pin names the exact markup and CSS delta, a content re-pin
names the output rule that corrected the result. The baseline is the current
nine characterization hashes and the two golden HTML files. A
checkout-line-ending mismatch SHALL still be diagnosed instead of re-recorded.

#### Scenario: Intentional re-pin

- **WHEN** a change intentionally changes rendered output
- **THEN** every changed hash and golden file is re-pinned in the same change
- **AND** the change record names the diff and the rule that caused it
- **AND** an unchanged fixture keeps its old hash

#### Scenario: Characterization unchanged

- **WHEN** a change does not intentionally change rendered output
- **THEN** the nine committed characterization hashes and both golden HTML files
  are unchanged
- **AND** `git diff` shows no change in the hash list or
  `test/fixtures/render-golden/*.html`

#### Scenario: Checkout line endings

- **WHEN** the hashes fail in a fresh checkout
- **THEN** a CRLF checkout is diagnosed with `git ls-files --eol` and
  `core.autocrlf`
- **AND** the hashes are never re-recorded to hide the mismatch

### Requirement: Share fixture paths

Fixture paths in the touched suites SHALL use `test/fixtures.ts`.

#### Scenario: Fixture helper

- **WHEN** a moved test needs a Messages, legacy, JUnit or Playwright fixture
- **THEN** it imports the matching helper from `test/fixtures.ts`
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
- **THEN** both import `test/ansi-payload.ts`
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
- **AND** `test/parser-properties-s22.test.ts` continues to use namespace import `import * as fc from 'fast-check'` (no default import, no removed `asyncProperty`/`unbiased`/`timeout`/`reporter` options) with unchanged property assertions, fixed seeds and bounded run counts

#### Scenario: Dependency-only fast-check major bump needs no parser code change

- **WHEN** a `fast-check` major bump such as `4.11.1` -> `5.0.1` lands with no parser production-code change
- **THEN** no artificial parser code change is required and parser behavior, summary and default report outputs stay unchanged
- **AND** existing property assertions, fixed seeds, bounded runs and failure replay stay intact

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
- **THEN** approval explicitly covers the `markdown-it` patch range change `^15.2.0` -> `^15.2.1`
- **AND** the Dependabot `ignore` version rules `>=1.66.0 <2.0.0` for `playwright` and `@playwright/test` approved at S28 were superseded in 0.9.1 by `Keep dependencies current and lint the workflows` (no `ignore` rules; minor/patch dev groups only)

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
