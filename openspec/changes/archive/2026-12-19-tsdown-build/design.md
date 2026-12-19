# Design — tsdown package build (B-072)

## 1. Context and measured baseline

Tolkira is one ESM package on Node 22+ (ADR 0002) with one normalized model
(ADR 0004) and a server-rendered single HTML report (ADR 0005, ADR 0006). The
runtime data flow is unchanged by this change: inputs -> resolved files ->
Messages adapters -> loaded run/index/summary -> server-rendered chunks ->
one self-contained HTML file (plus optional PDF, email, history, CI, manifest
and JSON summary). This change only changes how the package's JavaScript is
compiled from `src/` into `dist/`.

On the 0.8 working tree at `8379a83` (version literal still `0.7.1`; 100
tarball entries; released `0.7.1` recorded 99 entries) the package build is:

```text
npm run clean
  -> npm run assets       (build-i18n pure Node; build-styles/build-search esbuild)
  -> node esbuild.mjs     (3 ESM bundles: index, cli, compat/cucumber-html-reporter)
  -> tsc -p tsconfig.build.json        (all dist/**/*.d.ts)
  -> tsc -p tsconfig.compat-cjs.json   (compat .cjs + .d.cts into .tmp)
postbuild -> node scripts/copy-compat-cjs.mjs (copies .cjs + .d.cts)
```

Measured on the 2026-12-19 reference host (Windows 11 Pro 10.0.26300, Node
v26.15.1, npm 10.8.2):

- Earlier PIR probe (superseded by the gate record): pre-change `npm run build`
  five-run median ~2.03 s; hybrid full build ~1.75 s (0.86×); tsdown + one tsc
  declaration pass ~0.65 s excluding assets. The authoritative re-measure in
  the gate record is pre median 2.162 s, post median 1.823 s (0.843×, five
  runs, one warmup, cold `dist`).
- Tarball: 100 entries. 19 are root/documentation files (8 root files including
  `package.json`, plus 11 `docs/*.md`); 81 are `dist` files.
- `dist` set: 74 declarations (73 `.d.ts` + `compat/cucumber-html-reporter.d.cts`),
  4 JavaScript bundles (`index.js`, `cli.js`, `compat/cucumber-html-reporter.js`,
  `compat/cucumber-html-reporter.cjs`) and 3 source maps (`index.js.map`,
  `cli.js.map`, `compat/cucumber-html-reporter.js.map`).
- JS bundle sizes: `dist/index.js` 383,360 B; `dist/cli.js` 437,266 B;
  `dist/compat/cucumber-html-reporter.js` 18,790 B;
  `dist/compat/cucumber-html-reporter.cjs` 557 B.
- Public declaration SHA-256 values:
  - `dist/index.d.ts` — `24f07109c7beb01f1e9b7a70672d7602a783dc4b5177dc783063036aaf902f66`
    (1,616 B; already pinned in `test/report-surfaces.test.ts`)
  - `dist/compat/cucumber-html-reporter.d.ts` —
    `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` (453 B)
  - `dist/compat/cucumber-html-reporter.d.cts` —
    `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` (466 B)
- Declaration manifest hash algorithm: list the 74 declarations by
  POSIX-normalized relative path (forward slashes, no leading `./`), format one
  `<relative path> <sha256>` line per declaration, sort the lines, join them
  with `\n` (no trailing newline) and take the UTF-8 SHA-256. Result:
  `29f165e72fad1fba1cb75dba29f76f2027c553d1a3be4ca1bd08575254808c0e`; with a
  trailing newline it would be `62fed32e...`.
- `esbuild` is also used by `scripts/build-styles.mjs`, `scripts/build-search.mjs`,
  `scripts/bench-ansi.mjs` and the esbuild-based test harnesses
  (`test/render-report.test.ts`, `test/cli-equivalence.test.ts`,
  `test/dom-contract.test.ts`, `test/styles.test.ts`). It cannot be removed by
  this change.

Expected declaration contents are deterministic across TypeScript runs on the
same lockfile-resolved compiler; these are the parity targets, not generated
files to commit.

## 2. Decisions

### 2.1 Tool choice, version and dependency boundary

- **tsdown `0.23.10` exactly** as a development dependency
  (`"tsdown": "0.23.10"`), resolved into `package-lock.json`. It is MIT and
  brings Rolldown/Oxc as development-only transitive dependencies; the
  lockfile-resolved tsdown subtree is nested under `tsdown` (`rolldown@1.5.1`,
  `rolldown-plugin-dts@0.31.3`), not the root `rolldown@1.2.19` resolved for
  other dev tooling, and the gate record records the nested versions. The
  exact pin matches the existing policy for build/lint tools whose output or
  behavior changes between minors (`oxlint`, `oxfmt`, `knip`, `publint`,
  `@arethetypeswrong/cli`).
- **No runtime or peer dependency change**: `dependencies` stays
  `@cucumber/messages`, `fast-xml-parser`, `markdown-it`;
  `peerDependencies` stays optional `playwright-core@^1.65.0`;
  `peerDependenciesMeta` and `optionalDependencies` stay unchanged. tsdown is
  not bundled into `dist` and its name does not appear in any shipped bundle.
- **`esbuild` stays** the existing devDependency (`^0.28.2`) for the asset
  generators and test harnesses. Its version and package-lock entry are
  unchanged. Migrating those callers is out of scope.
- **Node requirement**: tsdown 0.23.10 requires the build host to run Node
  `^22.18.0 || ^24.11.0 || >=26.0.0`, which excludes early 24.x and Node 23/25
  while admitting 26+ including odd lines above 26. The published
  `engines.node` stays `>= 22`; `CONTRIBUTING.md` and `README.md` change the
  development requirement from Node 22.12+ (for knip) to 22.18+: knip needs
  22.12+, tsdown raises the floor to 22.18+. CI Node 22/24/26 and the release
  gates use current patch releases and satisfy this; no workflow edit.
- `test/tooling-config.test.ts` adds `['tsdown', '0.23.10']` to the exact dev
  dependency pins and asserts `esbuild` remains present. `knip` must continue
  passing; if it treats `tsdown` as unused because it is invoked from the
  script/config, add a sourced exception rather than an ignore entry if
  possible.

### 2.2 Build data flow and scripts

```text
src/** (with src/i18n, styles, client-bundle generated by npm run assets)
  -> tsdown (4 configs) -> dist/index.js + map, dist/cli.js + map,
                           dist/compat/cucumber-html-reporter.js + map,
                           dist/compat/cucumber-html-reporter.cjs
  -> tsc -p tsconfig.build.json (one pass, declarations only)
       -> 73 dist/**/*.d.ts + dist/compat/cucumber-html-reporter.d.cts
  -> npm pack -> 100 entries (same set as pre-change)
```

`package.json` scripts after the change:

- `"build": "npm run clean && npm run assets && tsdown && tsc -p tsconfig.build.json"`
  (exact command order; `npm run clean` stays explicit so multiple parallel
  tsdown configs never race on `clean`).
- `postbuild` is removed; `clean`, `assets`, `typecheck`, `lint`, `lint:dead`,
  `format:check`, `format`, `test`, `test:coverage`, `test:e2e`,
  `pretest:e2e`, `hygiene`, `assets`, `styles`, `i18n:check`, `prestress`,
  `stress`, `bench:ansi`, `bench:report`, `check` keep their existing values
  and order. `clean` continues to remove `dist`.
- `"package:check": "npm run build && node scripts/package-check.mjs"` stays
  unchanged; it builds once, then `scripts/package-check.mjs` packs once,
  verifies the packed list (`verifyPackList`) and checks that exact tarball
  with `publint --strict` and `attw`. It does not run the parity tests; `npm
  run check` builds and runs `test:coverage`, which runs them.
- `"prepublishOnly": "npm run check && npm run package:check"` stays unchanged.
- **No `prepack` is added.** `package:check`, the CI package job, the release
  package job and `prepublishOnly` already build explicitly before packing;
  adding `prepack` would make every `npm pack` (including
  `test/compat-cjs.test.ts` and CI's `npm pack --dry-run`) run a nested build
  and could mutate `dist` concurrently with tests. A `prepack` hook is a
  user-reversible script change if the user wants ad-hoc packing to build; the
  proposed contract keeps explicit build-before-pack.

### 2.3 tsdown config shape

Config file: `tsdown.config.mjs` at the repo root, exporting an array of four
JavaScript build jobs (no declaration job, because declarations stay on the
single `tsc` pass). Use plain ESM objects (no `defineConfig` import
required; the file stays a small `.mjs` script like the other root/scripts
files and is covered by Oxfmt/oxlint). All four JS jobs share:

- `format: ['esm']` for `index`, `cli` and the ESM compat shim; `format: ['cjs']`
  only for the compat CJS wrapper.
- `platform: 'node'`, `target: 'node22'` (the old esbuild target), `outDir:
  'dist'`, `root: 'src'`, `fixedExtension: false`.
  `fixedExtension: false` is mandatory: tsdown defaults to `fixedExtension:
  true` when `platform` is `node`, which would emit `.mjs` for ESM despite the
  package's `"type": "module"`. With `false` and `type: module`, ESM emits `.js`
  and CJS emits `.cjs`, matching the published paths.
- `minify: false` explicitly (tsdown's default is `'dce-only'`; the old build
  is unminified and the minifier is not part of this migration).
- `clean: false` in every job; the build script's `npm run clean` is the single
  clean step.
- `dts: false`; `exports: false` (never let tsdown write `package.json`);
  `publint: false`, `attw: false`, `unused: false` (the dedicated package check
  remains authoritative; no build-time package lint).
- `deps.neverBundle` (or equivalent explicit external config) contains the
  runtime dependency keys from `package.json` (`@cucumber/messages`,
  `fast-xml-parser`, `markdown-it`) plus `playwright-core`. These stay external
  imports in the emitted bundles. Dev-only `@cucumber/tag-expressions` stays
  bundled as it is today (its notice is the existing explicit HTML comment and
  `THIRD-PARTY-NOTICES.md`, B-075). Use tsdown's dependency checks
  (`deps.onlyImport` / `onlyBundle` if usable in 0.23.10) or the parity import
  audit test to fail if an unexpected package is imported or a runtime
  dependency is bundled.

Per-entry jobs:

| Job | Entry | Format | Output | Source map | Special |
| --- | --- | --- | --- | --- | --- |
| index | `{ index: 'src/index.ts' }` | ESM | `dist/index.js` | external `.js.map` | runtime externals |
| cli | `{ cli: 'src/cli.ts' }` | ESM | `dist/cli.js` | external `.js.map` | `banner: { js: '#!/usr/bin/env node' }` only on this job |
| compat-esm | `{ 'compat/cucumber-html-reporter': 'src/compat/cucumber-html-reporter.ts' }` | ESM | `dist/compat/cucumber-html-reporter.js` | external `.js.map` | runtime externals plus literal `../index.js` external |
| compat-cjs | `{ 'compat/cucumber-html-reporter': 'src/compat/cucumber-html-reporter.cts' }` | CJS | `dist/compat/cucumber-html-reporter.cjs` | none (no `.cjs.map` in the old set) | runtime externals plus literal `./cucumber-html-reporter.js` external; dynamic `import()` preserved |

Important config details verified in the probe:

- **`root: 'src'`** keeps nested output paths and relative import rewrite
  depths aligned with the source layout (`dist/compat/...` mirrors
  `src/compat/...`). Without it, entry-name/multi-config resolution is
  error-prone for nested entries.
- **Relative externals must keep their literal specifiers.** In the probe,
  tsdown/Rolldown rewrote relative externals against `outDir` (for example
  `../index.js` became `../../index.js` and `./cucumber-html-reporter.js` became
  `../cucumber-html-reporter.js`). The config must keep the exact specifiers
  `../index.js` (compat ESM to core) and `./cucumber-html-reporter.js` (CJS
  wrapper dynamic import to ESM shim), via an explicit external resolution
  rule/plugin returning the literal specifier as external. The parity test
  asserts these exact import strings and that the CJS wrapper never loads the
  ESM shim synchronously (no `require` of ESM; dynamic `import(...)` form).
- The CJS wrapper source is the existing `.cts` file. tsdown/Oxc emits the
  `module.exports = compat` wrapper correctly, but Rolldown currently logs a
  `COMMONJS_VARIABLE_IN_ESM` warning for it. Configure the narrowest suppression
  (warning filter for that config/message, or otherwise silence that known
  warning without hiding other warnings) and record why; do not weaken the
  output or replace the public export shape. Build output must be free of
  unexplained warnings in the gate.
- Do not enable code splitting/chunks. Each entry must remain one file plus its
  map; the import audit test fails on any hashed chunk or extra JS file.

### 2.4 Declaration generation and byte-identical parity

Strict B-072 acceptance requires byte-identical public declarations, same
tarball file set and unchanged exports. The probe established that tsdown
0.23.10's `dts` path cannot meet that with the current toolchain:

1. With TypeScript 7.0.2 (the installed lockfile compiler), tsdown 0.23.10's
   `dts: true` does not error: it falls back to the deprecated legacy `tsgo`
   CLI with a warning and emits bundled declarations (for example
   `dist/index.d.ts` 8,721 B vs 1,616 B from `tsc`). Only an explicit
   `generator: 'tsc'` errors, because the classic TypeScript API was removed
   in 7.0. `dts: true` therefore cannot meet byte-identical parity on this
   toolchain; `isolatedDeclarations` would require source type additions and
   change declaration output.
2. With TypeScript 7.1.2 and `dtsOnly: true` + `generator: 'tsgo'`, tsdown
   does emit declarations, but it normalises declarations (imports, type
   modifiers, exports, formatting) and by default extracts a shared hashed
   declaration chunk (`summary-<hash>.d.ts`), changing every declaration byte
   and adding a file. With `unbundle: true` it emits the same 73 paths but all
   73 declaration files still differ from the tsc output (for example
   `dist/index.d.ts` grows from 1,616 B to a different 1,857 B shape). So
   even the relaxed path needs a TypeScript upgrade and a declaration re-pin.

Therefore the proposed build is a **hybrid**:

- tsdown 0.23.10 emits the four JavaScript bundles and their three source maps.
- One `tsc -p tsconfig.build.json` pass emits **all 74 declarations**. Update
  `tsconfig.build.json` `include` to `["src/**/*.ts", "src/**/*.cts"]` while
  keeping `extends: ./tsconfig.json`, `noEmit: false`, `declaration: true`,
  `emitDeclarationOnly: true`, `outDir: "dist"`, `rootDir: "src"`,
  `exclude: ["node_modules", "dist", "test"]`. This emits the 73 `.d.ts` files
  and `compat/cucumber-html-reporter.d.cts` directly into `dist` with the exact
  pre-change bytes (verified in the probe: 74 files, 0 diffs, including the
  three public hashes and manifest hash above).
- Delete `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs` and the
  `postbuild` script: the single declaration pass replaces both declaration
  passes, the `.tmp/compat-cjs` emit and the copy step.
- Keep TypeScript on its existing `^7.0.2` range/locked 7.0.2 in this change;
  no TypeScript upgrade is required for the hybrid. `npm run typecheck` keeps
  its two existing programs (`tsconfig.json`, `tsconfig.client.json`).

This is a deliberate deviation from B-072's description of tsdown emitting all
declarations: with tsdown's declarations rebundled/normalized by default, the
strict byte-identity acceptance cannot be met by tsdown's declaration generator
on this toolchain. Decision D2 must confirm the hybrid (or explicitly relax
the acceptance and accept the TypeScript upgrade and declaration re-pin).

### 2.5 Externals, sourcemaps, format, target, minify, banner and legal comments

- **Externals**: all four bundles keep `@cucumber/messages`, `fast-xml-parser`,
  `markdown-it` and `playwright-core` as external imports. `@cucumber/tag-expressions`
  remains bundled (the runtime notice/third-party notice tests keep passing).
  No shipped file imports a dev/build tool (`esbuild`, `tsdown`, `rolldown`,
  `oxc`) or a `src/` path.
- **Sourcemaps**: `sourcemap: true` on the three ESM jobs emits
  `dist/index.js.map`, `dist/cli.js.map` and
  `dist/compat/cucumber-html-reporter.js.map` with the existing
  `//# sourceMappingURL=<basename>.map` trailing comment. No map is emitted for
  the CJS wrapper, and no `.d.ts.map` is emitted (old set has none). Maps are
  behaviour-identical validation artifacts, not byte-pinned: parse as JSON,
  `file` matches the bundle, every source resolves to the repo source tree and
  `sourcesContent` is present and complete.
- **Format/target/platform**: ESM for index/cli/compat shim, CJS for the compat
  wrapper; `platform: 'node'`; `target: 'node22'` (same syntax floor as the old
  esbuild target and `engines.node >= 22`).
- **Minify**: `minify: false` (old build unminified; avoids the alpha Oxc
  minifier and preserves readable output/comments).
- **Banner/shebang**: only the `cli` config sets `banner: { js: '#!/usr/bin/env node' }`.
  `dist/cli.js` starts with exactly one shebang line and no other bundle/map
  contains one. `package.json` `bin.tolkira` stays `./dist/cli.js`; npm's packed
  bin remains executable.
- **Legal comments/notices**: the old esbuild package bundles carry no legal
  comment markers and `@cucumber/tag-expressions` ships no legal-marker
  comments; Tolkira's third-party notice is the explicit HTML comment in
  `src/render/third-party-notice.ts` plus `THIRD-PARTY-NOTICES.md` (B-075).
  Keep tsdown's comment handling at its preserving default (do not set a strip
  policy in the package build; `scripts/build-search.mjs` keeps its existing
  `legalComments: 'none'` for the embedded client). Add a parity assertion that
  no `@license`, `@preserve`, `//!` or `/*!` comment is emitted into the three
  package bundles, and that the notice constants/file and report notice bytes
  are unchanged. No new deployment/bundled notice is required because tsdown is
  dev-only.

### 2.6 Package surface and tarball parity

Unchanged and asserted by tests:

- `package.json`: `name`, `version` (`0.7.1`), `type`, `bin`, `exports`,
  `types`, `files`, `publishConfig`, `dependencies`, `peerDependencies`,
  `peerDependenciesMeta`, `optionalDependencies`, `engines`.
- Tarball: exactly 100 entries with the same paths: 8 root files
  (`package.json`, `README.md`, `LICENSE`, `THIRD-PARTY-NOTICES.md`, `llms.txt`,
  `DESIGN.md`, `SECURITY.md`, `GLOSSARY.md`), 11 listed `docs/*.md` files and
  the 81 `dist` files (74 declarations, 4 JS bundles, 3 ESM source maps).
  No `dist/*.d.ts.map`, no `dist/**/*.map` for CJS, no hashed chunks, no
  `tsdown.config.*`, no source/scripts/tests/openspec/workflow files.
- `scripts/package-check.mjs` `requiredEntryFiles` stays unchanged; the exact
  set/count is additionally pinned by the parity test/tarball assertion so an
  extra `dist` file cannot slip through the allowed-directory check.
- Public declarations: `dist/index.d.ts`, `dist/compat/cucumber-html-reporter.d.ts`,
  `dist/compat/cucumber-html-reporter.d.cts` and all 74 declarations share the
  pre-change bytes/hashes above. `test/report-surfaces.test.ts`'s existing
  `index.d.ts` hash pin stays unchanged.
- Report/output bytes: all eleven `test/render-characterization.test.ts`
  SHA-256 literals (nine fixture rows plus summary and Trends), both golden
  files and every CLI/API/stream/summary/CI/email/history/manifest/
  capabilities/help/version byte test stay unchanged; no report test file or
  fixture is re-pinned. The built CLI artifact's report bytes for
  `test/fixtures/legacy/happy.json` with title `Characterization` are pinned to
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` by the
  parity test, and the packed-bin smoke hash is recorded in the gate record.
- `compat/cucumber-html-reporter`: ESM shim keeps `../index.js` (no second copy
  of the core) and exports `generate`; CJS wrapper keeps its dynamic
  `import('./cucumber-html-reporter.js')`, callback/promise semantics, no
  default export and `module.exports = compat` behavior.

### 2.7 Parity matrix: byte-identical versus behaviour-identical

| Surface | Contract | Evidence |
| --- | --- | --- |
| Report HTML and all machine outputs (summary JSON, CI, email, history, manifest, capabilities, help, version) | **Byte-identical** | Existing characterization hashes (11: nine fixture rows plus summary and Trends), both goldens, CLI/API/stream/summary/CI/email/history/manifest/capabilities tests; built CLI report hash for `test/fixtures/legacy/happy.json` (`d941cd76...`) in `test/build-parity.test.ts`; packed-smoke hash in the gate record; no report source/test/fixture change |
| All 74 declarations (`dist/**/*.d.ts`, `dist/compat/cucumber-html-reporter.d.cts`) | **Byte-identical** | `test/report-surfaces.test.ts` hash `24f07109…`; parity fixture declares `cfc76693…`, `eaf9f492…` and manifest `29f165e7…` |
| Package `exports`, `types`, `bin`, `files`, `version`, runtime/peer dependencies | **Byte-identical metadata / unchanged** | `test/report-surfaces.test.ts`, `test/package-pdf.test.ts`, `test/tooling-config.test.ts`, parity test |
| Tarball entry set and `dist` file set | **Exact set identical** (100 entries / 81 dist files) | Parity fixture + `test/build-parity.test.ts`, packed check in `test/compat-cjs.test.ts`, `scripts/package-check.mjs` |
| CLI bin path and shebang | **Exact path and first-line bytes** | `package.json` `bin`; `dist/cli.js` first line `#!/usr/bin/env node`; packed-tarball CLI smoke |
| The 4 JavaScript bundles (`index.js`, `cli.js`, compat `.js`/`.cjs`) | **Behaviour-identical, not byte-identical**; `<= pre-change size × 1.02` | Probe sizes: 370,611 / 423,054 / 18,352 / 301 B vs 383,360 / 437,266 / 18,790 / 557 B; import/external audit, compat tests, CLI smoke, e2e |
| The 3 ESM source maps | **Behaviour-identical validation artifacts** (same paths, valid mappings/sources, not byte-pinned) | `test/build-parity.test.ts` map parse/source checks; no map for CJS |
| `esbuild` dev dependency and asset generators/tests | **Unchanged** | `package.json`, lockfile, existing asset/test suites |

### 2.8 Build-time and bundle-size budgets (D4)

- **Bundle size**: pre-change sizes above; proposed ceiling is each JS bundle
  `<= pre-change size × 1.02` (B-088 2 % stop), asserted by
  `test/build-parity.test.ts`. The probe on tsdown 0.23.10 was smaller on all
  four bundles (`index.js` 370,611 B ≈ −3.3 %, `cli.js` 423,054 B ≈ −3.3 %,
  compat `.js` 18,352 B ≈ −2.3 %, compat `.cjs` 301 B), so the ceiling is a
  no-regression guard, not a minification requirement. Record post-change
  sizes and deltas in the gate record.
- **Build time**: pre-change baseline five-run median and temporary-hybrid
  probe on the reference host (earlier PIR probe; superseded by the gate
  record): ~2.03 s pre-change full `npm run build` (assets included) vs
  ~1.75 s hybrid full build (0.86×); tsdown + one tsc declaration pass alone
  ~0.65 s excluding assets. The implementation gate record is authoritative:
  pre median 2.162 s, post median 1.823 s (0.843×). Proposed budget:
  post-change five-run median ≤ 1.2×
  the pre-change five-run median on the same host (and no unexplained CI
  timeout regression). This is a user decision (D4); tests pin the bundle-size
  ceilings only, while the wall-time medians are recorded in the change gate
  record, and CI only needs the existing job timeouts.
- **CI**: no workflow changes; existing Linux/Windows/macOS check, e2e, package
  and release gate timeouts stay.

### 2.9 Parity tests and files

- **New fixture** `test/fixtures/build/parity.json`: captured from a pre-change
  build, containing the sorted 81 `dist` relative paths, the 74 declaration
  hashes, the 19 root/docs entries (or the full 100-entry tarball list), the
  three public declaration hashes and the four bundle-size ceilings/current
  sizes. It has no local paths or host-specific data. (Test fixture only; never
  generated into the package.)
- **Fixture refresh/retire rule**: `npm run parity:update`
  (`scripts/update-build-parity.mjs`) regenerates `parity.json` from the
  current `dist/` build, including the built CLI report hash and the derived
  tarball entries. Run it only for an intentional baseline change (the next
  release/version bump or an approved build-contract change, with lead
  approval), update the pinned expectations in `test/build-parity.test.ts`
  (baseline commit label, version literal and any changed hashes) and record
  the new baseline and reason in the change gate record in the same commit.
  Retire the fixture and test together if the build-parity contract is
  replaced.
- **New `test/build-parity.test.ts`**: built-artifact checks after
  `npm run build` (skip the built assertions with a clear message when `dist/`
  is absent, like `test/report-surfaces.test.ts`; the `check` gate builds
  before `test:coverage`, so the gate always exercises them):
  - exact `dist` file set (81 paths, count) and no extras;
  - declaration manifest hash `29f165e7...` (algorithm in §1: POSIX-normalized
    relative paths, sorted `<path> <sha256>` lines joined by `\n`, no trailing
    newline, UTF-8 SHA-256) and the three public hashes (`24f07109...`,
    `cfc76693...`, `eaf9f492...`);
  - built-artifact report bytes: invoke the built CLI (`node dist/cli.js` or
    the packed/installed bin) on `test/fixtures/legacy/happy.json` with
    `--title Characterization` and an explicit `--out` file, then assert the
    output file's SHA-256 is
    `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`; the
    packed-bin smoke hash is recorded in the gate record;
  - `dist/cli.js` first line exactly `#!/usr/bin/env node`, exactly once, and
    no shebang in other bundles/maps;
  - three `.js.map` files parse, have matching `file`, resolve to `src/`, carry
    `sourcesContent`; no `.cjs.map`/`.d.ts.map`;
  - import audit: allowed bare imports are only Node built-ins, the three
    runtime dependencies and `playwright-core`; compat ESM imports `../index.js`;
    CJS wrapper contains dynamic import of `./cucumber-html-reporter.js` and no
    default export; no `src/`, `esbuild`, `tsdown`, `rolldown` or
    `@cucumber/tag-expressions` runtime import; no hashed chunks;
  - bundle sizes within the recorded ceilings; no legal comment markers;
    wall-time medians are not asserted by tests (they are recorded in the gate
    record);
  - config/package metadata invariants (with `tooling-config.test.ts`):
    `bin`/`exports`/`types`/`files`/runtime deps/peer metadata unchanged and
    `version` still `0.7.1`;
  - packed-tarball file set: extend the existing pack test in
    `test/compat-cjs.test.ts` (which already invokes `npm pack`) to assert the
    exact 100 entries/81 dist entries and no unexpected path; normalize
    `npm pack --json` output for both the npm 10 array shape and the npm 12
    object keyed by package name (for example via `Object.values`/`packEntries`)
    so the exact assertion cannot silently skip; keep its existing
    bundle/CJS assertions and its pack-disabled stage-publish fallback.
- **`test/tooling-config.test.ts`**: add exact tsdown pin and retained esbuild;
  pin the `build` string, absence of `postbuild`/`prepack`, unchanged
  `package:check`/`prepublishOnly`; import/inspect `tsdown.config.mjs` and pin
  (note `package:check` is the packed publint/attw gate, not a parity-test
  runner; `npm run check` builds and runs `test:coverage`, which runs the
  parity tests);
  job entries, ESM/CJS formats, platform/target, outDir/root, `fixedExtension:
  false`, `clean: false`, `minify: false`, CLI-only banner, sourcemap flags,
  runtime/peer externals and compat relative externals, `dts: false`,
  `exports: false`; pin `tsconfig.build.json` include `.ts`/`.cts` and
  declaration-only flags; assert old build files are absent.
- **`test/package-pdf.test.ts`**: replace its two `esbuild.mjs` source reads
  with `tsdown.config.mjs` reads asserting `playwright-core` remains external
  and the compat entry keeps `../index.js` external; keep the declaration
  absence and missing-engine CI smoke assertions unchanged.
- **`test/compat-cjs.test.ts`**: update the test title/comment that still says
  "esbuild bundles" to the current build (assertions stay; pack test gains the
  exact file-set parity).
- **Unchanged suites/pins**: `test/report-surfaces.test.ts`,
  `test/render-characterization.test.ts`, `test/render-golden.test.ts`, both
  golden HTML files, attachment/baseline/history/CI/email/manifest/schema/
  capability tests and all e2e specs stay untouched and green.

### 2.10 Gate, security and review applicability

- **Pre-implementation**: PIR + DXR blind review over this proposal, the spec
  delta, design and tasks; fold blockers before code. PIR checks parity/vision
  scope (no product change, no hidden behavior change); DXR checks install/CLI/
  compat developer integration and docs.
- **Post-implementation standard set**: SCR, CR, DAR and STR run blind on spec +
  diff. **SEC** runs because a new dev dependency enters the lockfile and the
  build/pack scripts are touched: verify the runtime dependency surface is
  unchanged, no install/postinstall or network side effects, no secrets, no
  source-map content change, packed entries stay clean, and the optional
  `playwright-core` peer remains external/dynamic. **PCA** is not mandated:
  this is build tooling, not a hot path, large-report, streaming or memory
  change; the PCA counter was reset by B-056, so B-072 would not reach the
  third code change even if counted. Record the applicability decision; a
  lightweight PCA can still verify the size/time budgets if requested. CMP is
  not applicable (no user-facing report feature), UXR not applicable (no report
  shell/markup/CSS), ILA not applicable (no locale/catalog change), PSA not
  applicable (no prompts/skills). MKT runs only before a release, not as a merge
  blocker. No model names in project files.
- **Host validation (D5)**: input adapters, report shell, print/PDF/email and
  compatibility shim source are unchanged; report/CLI/API/summary bytes are
  unchanged, and the compatibility shim's ESM/CJS paths are covered by its unit
  tests and the packed-tarball smoke. Proposed exception: record this in
  `docs/DROP-IN-VALIDATION.md` and rerun the full five-row matrix at the next
  release; if the user prefers current evidence, run row 1 (Seed-Test compat
  shim) on the packed tarball and record host/pin/result. No release tag,
  stage or publish in this change.
- **Gate**: `npm run hygiene`, `npm run check`, `npm run test:e2e` (Chromium,
  Firefox and WebKit; viewports 320/390/768/1024/1440 px plus 320 px at 200 %
  text zoom) and `npm run package:check` all green. `package:check` is the
  packed gate (`npm run build && node scripts/package-check.mjs`: build, pack,
  `verifyPackList`, `publint --strict`, `attw`); `npm run check` builds and
  runs `test:coverage`, which runs the parity tests. Packed CLI smoke follows
  the CI package smoke: install the packed tarball, assert the installed bin
  runs `--help` with `Usage: tolkira`, then generate the minimal-fixture report
  (`test/fixtures/legacy/minimal.json --out ... --title "Package smoke test"`)
  via the installed package's `dist/cli.js` (as CI does) and record its report
  SHA-256 in the gate record;
  the missing optional PDF peer exit 1 smoke is already in CI. `--version` is
  covered by the existing CLI tests and the built `dist/cli.js` check, not
  claimed for the packed smoke. No tracked generated artifacts/local paths.

### 2.11 Revert (D3)

The old build-only files are `esbuild.mjs`, `tsconfig.compat-cjs.json` and
`scripts/copy-compat-cjs.mjs`. The single migration commit contains all build
wiring (`package.json`, `package-lock.json`, `tsconfig.build.json`, new
`tsdown.config.mjs`) plus the deletion of those three files. A single
`git revert` of that migration commit restores the old build/postbuild script
lines, the old `tsconfig.build.json` include and the three files; `esbuild` is
still in `package.json`/`node_modules`, no runtime migration or data rewrite is
needed, and the old `npm run build` works immediately. The Red parity tests
committed before the migration (`99c2e6e`), the docs commit `7934825` and the
fixer commits `741cd34`/`f71020b` (which modified `tsdown.config.mjs`, added
`scripts/update-build-parity.mjs` and the `parity:update` script) remain in the
tree after reverting `509b69b`; a modify/delete conflict on `tsdown.config.mjs`
must be resolved and the Red tests then fail against the old build, so all
need their own revert or retire if a fully green old tree is needed, while the
old build itself still succeeds. If the user chooses the
alternative (D3), keep the three files in the tree until after release as a
shadow fallback, with no script referencing them; the preferred path is
remove-and-revert from git to avoid dead code and knip/lint noise.

### 2.12 ADRs and docs

- ADR 0002 (`docs/adr/0002-single-package-esm-node22.md`): add an amendment
  while keeping the single-package/ESM/Node 22 decision: tsdown (Rolldown/Oxc)
  is the package JS bundler; declaration emit stays on TypeScript; esbuild
  remains for the style/search asset generators, `scripts/bench-ansi.mjs` and
  test harnesses; runtime dependencies stay external and explicit.
- `docs/ARCHITECTURE.md`: update the build/tooling paragraph (currently says
  esbuild bundles the CLI/library) to describe tsdown JS bundles + one tsc
  declaration pass and retained esbuild asset pipeline; update the
  `playwright-core` "marked external in esbuild" line (~line 400) to the
  tsdown config; add tsdown 0.23.10 to the exact dev pins (~lines 944-946).
- `docs/adr/0007-optional-pdf-engine.md`: update the `playwright-core` external
  line (~line 27) from esbuild to the tsdown config.
- `README.md`: update the Development Node requirement (~lines 727-728) from
  Node 22.12 to the 22.18+ development floor (package runtime stays Node 22+).
- `CONTRIBUTING.md`: development Node requirement 22.18+ (or the approved D1
  floor; note tsdown's exact engines range `^22.18.0 || ^24.11.0 || >=26.0.0`
  excludes early 24.x and Node 23/25 while admitting 26+ including odd lines
  above 26) and build command note;
  `docs/BACKLOG.md`: resolve B-072 with the measured evidence and archive
  reference; `docs/DROP-IN-VALIDATION.md`: exception record if D5 is approved.
  `docs/CHANGELOG.md` release-prep line waits for the 0.8 release preparation
  (no version bump here). Historical research notes stay historical.

### 2.13 Risks and trade-offs

| Risk | Mitigation |
| --- | --- |
| tsdown is pre-1.0 and its bundled Rolldown can change output between versions. | Exact pin `0.23.10`, lockfile-resolved; parity fixture pins file set/declarations/shebang/imports and bundle-size ceilings; a bump is a reviewed commit with re-measured budgets. |
| Full tsdown declarations would change public declarations/bytes. | Hybrid keeps the one `tsc -p tsconfig.build.json` declaration pass; parity hashes prove 74 byte-identical declarations. D2 records the relaxed alternative. |
| tsdown requires Node 22.18+ on the build host while the published `engines` stays >= 22. | Document the dev floor in CONTRIBUTING; CI/release jobs already use current Node 22/24/26; runtime contract and Node 22 runtime tests unchanged. |
| Relative external rewrite emits wrong compat specifiers. | Explicit literal external rule/plugin for `../index.js` and `./cucumber-html-reporter.js`; parity import audit and existing compat-cjs tests catch regressions. |
| Enabling tsdown defaults (`minify: 'dce-only'`, `fixedExtension: true`, clean/exports) changes files or paths. | Explicit `minify: false`, `fixedExtension: false`, `clean: false`, `dts: false`, `exports: false`; exact file-set and config-shape tests. |
| Extra chunk, map, declaration map or `.mjs` file joins the tarball. | Exact 81 `dist` / 100 tarball file-set assertions plus package-check; no code splitting. |
| `.cts` CJS wrapper warning pollutes build output. | Narrow documented suppression for the known Rolldown warning; `dist/compat/cucumber-html-reporter.cjs` behavior and import path tests; review the suppression with the config. |
| tsdown dev-dependency supply chain. | SEC review of lockfile/scripts; no runtime dependency change; release still runs `npm audit signatures`; no network/build lifecycle hooks added. |
| Bundle bytes differ from esbuild output (~-2 to -3 % in probe) and could regress. | Behavior-identical contract; B-088 2 % max-growth ceiling recorded; no byte-pin on JS bundles; report bytes remain pinned unchanged. |
| Build-time regression from tsdown startup/plugins. | Record pre/post five-run medians on reference host; proposed post ≤1.2× pre-change median (D4); CI continues using existing job timeout; rollback restores esbuild in one revert. |
| Ad-hoc `npm pack` before a build ships stale/missing dist. | Existing explicit build wiring (`package:check`, CI/release, `prepublishOnly`) unchanged; no `prepack` decision recorded; script change reversible if user chooses otherwise. |
| Host evidence not rerun for a build-only change. | D5 exception with parity/packed smoke/e2e evidence recorded; next release reruns all five required rows. |
