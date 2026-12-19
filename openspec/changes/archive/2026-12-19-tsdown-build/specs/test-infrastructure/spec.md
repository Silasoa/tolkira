# Spec Delta

## ADDED Requirements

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

All 74 emitted declarations — 73 `dist/**/*.d.ts` files including
`dist/index.d.ts` and `dist/compat/cucumber-html-reporter.d.ts`, plus
`dist/compat/cucumber-html-reporter.d.cts` — SHALL remain byte-identical to
the pre-change output. One `tsc -p tsconfig.build.json` pass SHALL emit them
from `src/**/*.ts` and `src/**/*.cts` with declaration-only emit and
`rootDir: "src"`; no second declaration pass or copy script SHALL remain.

#### Scenario: Public declaration hashes are pinned

- **WHEN** the declarations are built
- **THEN** `dist/index.d.ts` has SHA-256
  `24f07109c7beb01f1e9b7a70672d7602a783dc4b5177dc783063036aaf902f66`
- **AND** `dist/compat/cucumber-html-reporter.d.ts` has SHA-256
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
- **AND** `dist/compat/cucumber-html-reporter.d.cts` has SHA-256
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- **AND** the declaration manifest hash — computed from POSIX-normalized
  relative paths (forward slashes, no leading `./`), one `<path> <sha256>` line
  per declaration, lines sorted, joined by a newline, UTF-8 SHA-256, no
  trailing newline — of all 74 declarations is
  `29f165e72fad1fba1cb75dba29f76f2027c553d1a3be4ca1bd08575254808c0e`
  (with a trailing newline it would be `62fed32e...`)

#### Scenario: One declaration pass emits the unchanged set

- **WHEN** the build runs
- **THEN** `tsconfig.build.json` compiles `src/**/*.ts` and `src/**/*.cts`
  with declaration-only emit to `dist`
- **AND** `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs` and the
  `postbuild` script are absent
- **AND** the emitted declaration paths and bytes match the pre-change output
  exactly

### Requirement: Keep the tarball set, bin and exports unchanged

The packed tarball SHALL contain the exact pre-change 100 entries: 19
root/documentation files and 81 `dist` files (74 declarations, 4 JavaScript
bundles and 3 ESM source maps). `package.json` `bin`, `exports`, `types`,
`files` and version SHALL remain unchanged, and `package:check` SHALL pass
`publint --strict` and `attw` on that exact tarball.

#### Scenario: Tarball file set is unchanged

- **WHEN** the built package is packed
- **THEN** the tarball contains the same 8 root files, 11 listed `docs/*.md`
  files and 81 `dist` files
- **AND** the 81 `dist` files are exactly the 74 declarations, 4 JavaScript
  bundles and 3 ESM source maps
- **AND** no added or removed declaration, bundle, map, chunk, config or
  source file appears

#### Scenario: Bin, exports and packed CLI smoke

- **WHEN** the package metadata and installed tarball are inspected
- **THEN** `bin.tolkira` remains `./dist/cli.js` and `exports`, `types`,
  `files` and version are unchanged
- **AND** the packed CLI smoke follows the CI package smoke: the installed bin
  prints help containing `Usage: tolkira`, and the minimal-fixture report
  (`test/fixtures/legacy/minimal.json`, title `Package smoke test`) is
  generated via the installed package's `dist/cli.js` as CI does; `--version`
  is verified on the built CLI, not claimed for the packed smoke
- **AND** the exact packed-file assertion normalizes both the npm 10 array and
  npm 12 object-keyed `npm pack --json` shapes (for example via
  `Object.values`/`packEntries`) so the 100-entry/81-dist assertion cannot
  silently skip

### Requirement: Keep report and machine output bytes unchanged

Every report characterization hash, both golden HTML files and all report,
summary, CI, email, history, manifest, capabilities, help and version bytes
SHALL remain byte-identical to the pre-change build. No report test file,
fixture, hash pin or golden file SHALL be edited, weakened or re-recorded.

#### Scenario: Report bytes and golden files stay unchanged

- **WHEN** the characterization and golden suites run after the change
- **THEN** all eleven `test/render-characterization.test.ts` SHA-256 literals
  (nine fixture rows plus summary and Trends) and both golden HTML files are
  unchanged from the pre-change tree
- **AND** default, static, locale, baseline, history, attachments, summary,
  CI, email, manifest, capabilities, help and version outputs are unchanged

#### Scenario: Built CLI produces the pinned report bytes

- **WHEN** the parity test invokes the built CLI (or packed bin) on
  `test/fixtures/legacy/happy.json` with `--title Characterization` and an
  explicit output file
- **THEN** the output report has SHA-256
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`
- **AND** the packed-bin smoke report SHA-256 is recorded in the gate record

### Requirement: Prove build parity with tests and budgets

A committed parity fixture and tests SHALL assert the 81-file `dist` set, the
100-entry packed set, declaration hashes and manifest, CLI-only shebang, source
maps, externals/chunks, the built CLI report SHA-256 and metadata/script/config
invariants. Tests SHALL pin each JS bundle within its pre-change size plus 2 %
(B-088 stop); pre/post five-run build wall-time medians SHALL be recorded in
the gate record within the approved budget.

#### Scenario: Parity tests exercise the built tree

- **WHEN** `npm run check` runs (build followed by `test:coverage`)
- **THEN** the parity tests check the exact `dist` and packed file sets,
  declaration hashes and manifest, built CLI report SHA-256, shebang, maps,
  imports, bundle-size ceilings and metadata
- **AND** `package:check` is the packed publint/attw gate
  (`npm run build && node scripts/package-check.mjs`: build, pack,
  `verifyPackList`, `publint --strict`, `attw`) and does not run the parity
  tests
- **AND** `test/tooling-config.test.ts` pins the tsdown version, config shape
  and script wiring, including `dts: false` and `exports: false`
- **AND** `test/package-pdf.test.ts` checks `tsdown.config.mjs` for the
  `playwright-core` and compat externals
- **AND** tests fail if a declaration changes, an extra file/chunk/map
  appears, the shebang changes, minification is enabled, an external becomes
  bundled, the built report bytes change or a runtime/peer/export/bin field
  changes

#### Scenario: Size, time and full gate budgets

- **WHEN** the implementation is handed over
- **THEN** each JavaScript bundle is at most its pre-change size plus 2 % and
  the deltas are recorded, with tests pinning those bundle ceilings
- **AND** pre/post five-run build wall-time medians are recorded in the gate
  record and the post-change median stays at most 1.2× the pre-change median
  (tests pin bundle-size ceilings only; they do not assert wall time)
- **AND** the gate record includes the lockfile-resolved tsdown subtree
  versions (nested `rolldown@1.5.1` and `rolldown-plugin-dts@0.31.3`, not the
  root `rolldown@1.2.19`) and the packed-smoke report SHA-256
- **AND** `npm run hygiene`, `npm run check`, `npm run package:check` and
  `npm run test:e2e` pass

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
