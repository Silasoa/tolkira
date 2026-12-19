# Red run — tsdown package build (B-072)

Date: 2026-12-19. Host: Windows 11 Pro, Node v26.15.1, npm 10.8.2.
Tree: `main` at `3da87d4`, pre-change `dist/` built by the old esbuild chain
(81 files, 74 declarations, 3 ESM maps).

Command (produce the Red evidence before implementation):

```bash
npx vitest run test/build-parity.test.ts test/tooling-config.test.ts test/package-pdf.test.ts test/compat-cjs.test.ts --reporter=verbose
```

Result: 4 test files, 3 failed / 1 passed; 74 tests, 12 failed / 62 passed.
No production code, `package.json`, build script, tsconfig or config was
changed. Only tests, the committed pre-change parity fixture and this record
were added/edited.

## Failing tests (12)

1. `test/build-parity.test.ts > built dist parity > keeps the three ESM source
   maps valid and emits no CJS map` — the current esbuild maps omit the `file`
   field (`dist/cli.js.map: expected 'undefined' to be 'string'`). The tsdown
   build must emit valid maps with matching `file`, resolvable `src/` sources,
   complete `sourcesContent` and the existing sourceMappingURL comments.
2. `test/package-pdf.test.ts > PDF package metadata > marks playwright-core
   external in the shared tsdown config` — `tsdown.config.mjs` does not exist
   yet (ENOENT); tsdown config must mark `playwright-core` external.
3. `test/package-pdf.test.ts > PDF package metadata > keeps the shared
   externals and compat index external in the tsdown config` — `tsdown.config.mjs`
   does not exist yet; config must keep runtime externals and the literal
   `../index.js` compat external.
4. `test/tooling-config.test.ts > dev dependency pins > pins the tooling
   dependencies exactly` — `devDependencies.tsdown` is `undefined`, not
   `0.23.10`.
5. `test/tooling-config.test.ts > dev dependency pins > retains esbuild for
   assets while keeping tsdown development-only` — `tsdown` is missing from
   `devDependencies` (the `esbuild` pin is still `^0.28.2`).
6. `test/tooling-config.test.ts > dev dependency pins > pins tsdown 0.23.10 in
   the lockfile` — `package-lock.json` has no root devDependency or resolved
   `node_modules/tsdown` entry at `0.23.10`.
7. `test/tooling-config.test.ts > dev dependency pins > documents the Node
   22.18+ development floor with runtime engines unchanged` — `CONTRIBUTING.md`
   still says 22.12 and lacks the tsdown range note; `README.md` still says
   22.12. `engines.node` is already `>=22`.
8. `test/tooling-config.test.ts > tsdown build wiring > runs clean, assets,
   tsdown and one tsc declaration pass` — `build` is still the old
   `node esbuild.mjs` + two `tsc` commands and `postbuild` still exists; the
   new build string and absence of `postbuild`/`prepack` are not met.
9. `test/tooling-config.test.ts > tsdown build wiring > removes the old esbuild
   build files` — `esbuild.mjs` (plus `tsconfig.compat-cjs.json` and
   `scripts/copy-compat-cjs.mjs`) still exist.
10. `test/tooling-config.test.ts > tsdown build wiring > emits all declarations
    in one tsc pass including .cts` — `tsconfig.build.json` includes only
    `src/**/*.ts`; it lacks `src/**/*.cts` for the `.d.cts` declaration.
11. `test/tooling-config.test.ts > tsdown build wiring > configures the four
    JavaScript jobs with the published layout and flags` —
    `tsdown.config.mjs` does not exist yet (missing four ESM/CJS jobs, layout,
    flags, externals and CLI-only banner).
12. `test/tooling-config.test.ts > tsdown build wiring > keeps runtime
    dependencies and peer external and compat literals explicit` —
    `tsdown.config.mjs` does not exist yet (missing runtime/peer externals,
    compat relative literals and the `.cts` warning suppression).

## Baseline checks already green on the pre-change artifacts

These assertions pin the pre-change artifacts and must stay green through the
migration (they catch drift after the build changes):

- `test/build-parity.test.ts`: fixture integrity, exact 81-file `dist` set,
  all 74 declaration hashes + manifest `29f165e7…`, three public hashes,
  CLI-only shebang, import audit (allowed externals, compat literals, no
  chunks/src/build tools), bundle-size ceilings, no legal markers, built CLI
  report `d941cd76…` for `legacy/happy.json` with title `Characterization`,
  built CLI `--help`/`--version`, and unchanged package metadata (`version`
  `0.7.1`, `bin`, `exports`, `types`, `files`, `engines`, dependencies).
- `test/compat-cjs.test.ts`: all 13 tests, including the updated title, the
  npm 10 array / npm 12 object pack-output normalization, the exact 100-entry
  tarball list (81 `dist` entries) and the pack-disabled fallback.
- `test/package-pdf.test.ts`: the five metadata/declaration/CI smoke tests.
- `test/tooling-config.test.ts`: all existing config, lint, format, coverage,
  script-order, dead-code and probe tests, plus the unchanged-script pins.

## Targeted edge coverage

- Equivalence classes: allowed bare imports vs forbidden build tools/bundled
  deps; declaration vs JS vs map vs chunk files; 100 tarball entries vs 81
  `dist` entries; npm 10 array vs npm 12 object pack shapes.
- Boundary values: bundle ceiling `floor(preChangeBytes × 1.02)`, exactly one
  shebang line in `dist/cli.js` and none elsewhere, manifest joined with `\n`
  and no trailing newline, 19 root/docs entries, 74 declarations (73 `.d.ts` +
  1 `.d.cts`).
- Decision tables: per-job format/entry/sourcemap/banner/external matrix in
  `test/tooling-config.test.ts`; CLI-only banner and shebang; CJS map absent.
- State/behaviour boundaries: CJS dynamic import literal with no static
  `require`, no default export, ESM shim relative import only `../index.js`.

## Fixer round (2026-12-19)

No Red assertion was deleted, skipped or loosened. Round-1 review fixes
tightened `test/build-parity.test.ts` (each map `sourcesContent` now equals the
real source file), replaced source-text regex checks in
`test/tooling-config.test.ts` and `test/package-pdf.test.ts` with structured
tsdown config inspection (shared externals, compat plugin literals,
`COMMONJS_VARIABLE_IN_ESM` only on the compat CJS job), derived runtime
externals from `package.json` dependencies + optional peer, pinned the new
`parity:update` script, and updated the Node-floor doc assertion to allow the
corrected "knip needs 22.12+" attribution (review finding (e)). The fixture
JSON shape is unchanged.
