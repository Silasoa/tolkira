# Proposal

## Why

`docs/BACKLOG.md` B-072 (Tooling, P3; local backlog row, no remote GitHub issue
exists yet) records that Tolkira's package build is an esbuild script for the
library, CLI and compatibility shim, plus two `tsc` declaration passes and a
copy script. The approved 0.8 package (B-058, B-056, B-072) has B-058 and B-056
resolved and archived in `8379a83`; B-072 is the third and last change. The
trigger has fired.

tsdown (Rolldown/Oxc, the tsup successor) emits ESM and CJS bundles from one
config and ships declarations, but the acceptance is deliberately strict:
replacing the build tooling must not change what the package publishes or what
Tolkira renders. The change replaces the package JavaScript build path while
keeping every published declaration, export, bin, shebang, tarball entry and
report byte unchanged; the old build chain stays revertible.

## What Changes

- Replace the package JavaScript build with tsdown, pinned to an exact
  lockfile-resolved development-only version, for `dist/index.js`,
  `dist/cli.js`, the ESM compatibility shim and the CJS compatibility wrapper.
- Keep declaration emission byte-identical: the public root declaration, both
  compatibility declarations and every declaration currently emitted into
  `dist` stay byte-for-byte the same; the package `exports`, `types`, `bin`,
  `files`, runtime dependencies and optional peer stay unchanged.
- Keep the published tarball file set exactly the pre-change 100 entries (19
  root/documentation files and 81 `dist` files): no added or removed
  declaration, bundle, source map, declaration map, chunk or configuration
  file.
- Keep the CLI bin path and `#!/usr/bin/env node` shebang, run the CLI smoke
  against the packed tarball, keep the full browser e2e suite green and keep
  every report, summary, CI, email, history, manifest and capabilities byte
  unchanged.
- Keep the explicit build/pack wiring: `npm run build` builds assets, bundles
  and declarations; `npm run package:check` and `prepublishOnly` continue to
  build before checking or publishing. Do not add a `prepack` lifecycle hook.
- Remove the old build-only scripts from the new path (`esbuild.mjs`,
  `tsconfig.compat-cjs.json` and `scripts/copy-compat-cjs.mjs`) and keep the
  old build chain recoverable by one revert commit. `esbuild` stays a
  development dependency for the asset generators and test harnesses; it is
  not removed by this change.
- Add build-parity fixtures and tests that pin the declaration hashes,
  declaration manifest (including its hash algorithm), `dist` and tarball file
  sets, shebang, source-map set, externals, config shape, the built CLI's
  report SHA-256 for a fixture and the bundle-size ceilings; pre/post wall-time
  medians are recorded in the gate record, not asserted by tests. Keep all
  existing report characterization hashes and goldens unmodified.
- Update the current architecture/build documentation (including stale esbuild
  and development-pin references), ADR 0002, ADR 0007, the contributor/README
  development Node requirement and the B-072 backlog entry after
  implementation. No version bump, tag, stage, publish or changelog release
  line in this change.

Out of scope, deliberately:

- Any production `src/` change: report model, renderer, CSS/client bundle,
  adapters, CLI/API, compat shim behavior, schemas, locales, PDF, email,
  history, manifest or capabilities. Every existing report/output hash pin and
  both golden files stay unchanged.
- Migrating the asset pipeline or test harnesses off esbuild
  (`scripts/build-search.mjs`, `scripts/build-styles.mjs`,
  `scripts/bench-ansi.mjs`, esbuild-based tests); `esbuild` remains installed.
- Letting tsdown generate or rewrite package `exports`/`bin`, or replacing the
  tarball checks with tsdown's own `publint`/`attw` integrations;
  `scripts/package-check.mjs` remains the authoritative package gate.
- Accepting behaviour-equivalent but non-byte-identical public declarations, or
  upgrading TypeScript to 7.1.x / enabling `isolatedDeclarations` to make
  tsdown's declaration generator work (see decision D2).
- Adding a runtime or peer dependency, changing `engines.node`, changing the
  release workflow, opening a new release job, or moving the package to a
  monorepo.
- Running the full DROP-IN host matrix for this build-only change unless the
  user chooses otherwise; the compatibility shim and report paths are
  behaviour-identical, covered by the existing suites and packed-tarball smoke,
  and the next release reruns all five required rows.

## Capabilities

### Modified Capabilities

- `test-infrastructure`: the package build gains a pinned tsdown JavaScript
  pipeline, preserved declaration/tarball/bin parity, build-parity tests and
  budgets, and a single-commit revert path, without changing the existing
  hygiene, browser or release gates.

### New Capabilities

None.

## Impact

- Build/config: `package.json` (devDependency, `build`, removal of
  `postbuild`; `package:check`, `prepublishOnly` unchanged), `package-lock.json`,
  new `tsdown.config.mjs`, edited `tsconfig.build.json`; removed `esbuild.mjs`,
  `tsconfig.compat-cjs.json` and `scripts/copy-compat-cjs.mjs`.
- Tests: new `test/build-parity.test.ts` and a committed parity fixture from
  the pre-change build; updates to `test/tooling-config.test.ts`,
  `test/package-pdf.test.ts` (inspects the new config instead of
  `esbuild.mjs`) and `test/compat-cjs.test.ts` (packed file-set parity and
  wording); all report characterization, golden, schema, cap, PDF and browser
  suites stay unchanged.
- Docs: `docs/ARCHITECTURE.md` build/tooling and development-pin sections,
  ADR 0002 amendment, ADR 0007 (`playwright-core` external in tsdown),
  `CONTRIBUTING.md` development Node floor (22.18+, matching tsdown's
  `^22.18.0 || ^24.11.0 || >=26.0.0`, which excludes early 24.x and Node 23/25
  while admitting 26+ including odd lines above 26), `README.md` development
  Node line and `docs/BACKLOG.md` after
  implementation; possible `docs/DROP-IN-VALIDATION.md` exception record.
- No `src/` file, public export, runtime/peer dependency, schedule, workflow,
  version literal (stays `0.7.1`) or release artifact changes. Reviews: PIR +
  DXR before code; blind SCR, CR, DAR, STR and SEC after implementation; PCA is
  not mandated for a build-only change (see `design.md` §2.10).

## Decisions required before approval

1. **D1 — tsdown version and development Node floor.** Pin `tsdown` exactly to
   `0.23.10` (MIT; lockfile-resolved; requires a build host on Node
   `^22.18.0 || ^24.11.0 || >=26.0.0`, which excludes early 24.x and Node 23/25
   while admitting 26+ including odd lines above 26) versus using a range.
   Published `engines.node >= 22` stays
   unchanged; `CONTRIBUTING.md` and `README.md` move the development floor from
   Node 22.12 to Node 22.18. Proposed: exact `0.23.10`.
2. **D2 — parity scope and declaration generation.** B-072 asks for
   byte-identical public declarations. tsdown 0.23.10's `dts: true` on the
   current TypeScript 7.0.2 does not error: it falls back to the deprecated
   legacy `tsgo` CLI with a warning and emits bundled declarations
   (`index.d.ts` 8,721 B vs 1,616 B from `tsc`); only an explicit
   `generator: 'tsc'` errors. Declarations are rebundled/normalized, and even
   with TypeScript 7.1.2 tsdown changes all 73 emitted declaration files and
   adds a shared hashed declaration chunk by default. Proposed: keep the
   literal acceptance with a hybrid build — tsdown emits the four JavaScript
   bundles and one `tsc -p tsconfig.build.json` pass emits all 74 declarations
   byte-identically; remove the second tsc pass and the copy script.
   Alternative: relax public declarations to behaviour-equivalent, upgrade
   TypeScript to 7.1.x and re-pin the declaration hash, changing the B-072
   contract (not proposed).
3. **D3 — revert handling.** Remove the old three build-only files
   (`esbuild.mjs`, `tsconfig.compat-cjs.json`, `scripts/copy-compat-cjs.mjs`)
   in the single migration commit that also contains all build wiring
   (`package.json`, `package-lock.json`, `tsconfig.build.json`, new
   `tsdown.config.mjs`) and restores the old build/postbuild script lines and
   `tsconfig.build.json` include with one `git revert`; `esbuild` remains a
   devDependency so rollback needs no reinstall. Red parity tests committed
   before the migration remain in the tree after reverting only that commit
   while the old `npm run build` succeeds; they fail until reverted or
   reworked. Alternative: keep the old files in the tree until after the 0.8
   release as a shadow fallback. Proposed: remove now and revert from git
   history.
4. **D4 — build-time and bundle-size budgets.** Proposed: each JavaScript
   bundle must not exceed its pre-change size by more than 2 % (the B-088 stop
   rule), and full `npm run build` wall time on the reference host must stay
   within 1.2× its pre-change five-run median. Earlier probe: full build
   ~1.75 s post-change vs ~2.03 s pre-change (0.86×); tsdown + tsc ~0.65 s
   excluding assets (gate record re-measure: 1.823 s vs 2.162 s = 0.843×).
   Tests pin the bundle-size ceilings; wall-time medians are
   recorded in the gate record. Confirm these budgets or set different values.
5. **D5 — host validation.** Proposed: record a build-only
   `docs/DROP-IN-VALIDATION.md` exception and rerun all five required rows at
   the next release; no input-adapter, report-shell, print/PDF/email or
   compatibility-shim source changes. Alternative: run required row 1
   (Seed-Test compat shim) on the packed tarball now.
