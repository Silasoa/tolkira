# S28 slim tarball — TDD-Red run record (task 29.6)

- Date: 2026-12-24
- Scope: OpenSpec change `ci-gate-agent-model`, task 29.6 (package source-map
  exclusion from the npm tarball), meta-issue #38.
- Maintainer card approvals: `slim-tarball-timing` ("In 0.9.0 entfernen") and
  `maps-debug-asset` ("einfach weglassen").
- Contract: ADDED `Publish runtime bundles and declarations without source maps`;
  MODIFIED `Keep the tarball set, bin and exports unchanged` and `Prove build
  parity with tests and budgets` in `specs/test-infrastructure/spec.md`.
- Production code / config touched: none (`src/`, `package.json`, `scripts/`,
  `.github/`, `tasks.md`, `spec.md` untouched; `npm run build` wrote gitignored
  `dist/` only).

## Setup and commands

- `npm run build` — succeeded (local `dist/` still 81 entries with all 3 `.js.map`
  files).
- `npx tsc --noEmit` — passed (exit 0).
- `npx oxfmt --write` and `npx oxfmt --check` on the four test files — passed.
- Red run (from repo root on Windows):

  `npx vitest run test/package-manifest.test.ts test/build-parity.test.ts test/compat-cjs.test.ts test/display-uri-hardening-s9.test.ts test/package-pdf.test.ts`

- `npm run hygiene` — passed (`hygiene: ok`).

## Per-file results

| File | Total | Failed | Passed |
| --- | ---: | ---: | ---: |
| `test/package-manifest.test.ts` | 16 | 2 | 14 |
| `test/build-parity.test.ts` | 11 | 2 | 9 |
| `test/compat-cjs.test.ts` | 13 | 1 | 12 |
| `test/display-uri-hardening-s9.test.ts` | 373 | 1 | 372 |
| Subtotal (4 Red files) | 413 | 6 | 407 |
| `test/package-pdf.test.ts` (control, untouched) | 7 | 0 | 7 |
| **Overall (5 files)** | **420** | **6** | **414** |

## Failing Red tests grouped by contract area

1. `verifyPackList` source-map guard (`test/package-manifest.test.ts`):
   - `packed manifest > rejects packed source maps and accepts the 97-entry map-free list`
     — the 97-entry map-free positive control passed (`errors` equalled `[]`),
     then failed on `dist/cli.js.map` because `verifyPackList` returned no error
     for the packed `.map` path. Also covers bare and `package/`-prefixed map
     paths for `dist/cli.js.map`, `dist/index.js.map` and
     `dist/compat/cucumber-html-reporter.js.map` under both the real manifest and
     a bare-`dist` manifest.
2. `package.json` `files` positive dist globs:
   - `test/package-manifest.test.ts` — `packed manifest > uses positive dist globs without bare dist or .map in real package files`
     (expected leading globs `dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`,
     `dist/**/*.d.cts`, got `['dist', 'README.md', 'llms.txt', 'DESIGN.md']`).
   - `test/build-parity.test.ts` — `published metadata invariants > keeps name, version, bin, exports, types, engines and dependencies unchanged with files positive dist globs`
     (`pkg.files` still starts with bare `'dist'`; all other metadata invariants
     in the test are unchanged).
3. 97-entry / 78-`dist` packed set vs current 100-entry fixture/tarball:
   - `test/build-parity.test.ts` — `build parity fixture > pins the approved pre-change baseline without local paths`
     (`fixture.tarballEntries` length 100 vs 97).
   - `test/compat-cjs.test.ts` — `compat package build > packs the CJS wrapper, declarations and bundles`
     (real `npm pack` tarball length 100 vs 97; runtime smoke part unchanged).
   - `test/display-uri-hardening-s9.test.ts` — `display URI build, declaration and characterization pins > keeps the single source module and build-parity pins`
     (`parity.tarballEntries` length 100 vs 97; hash/ceiling pins untouched).

All 6 failures are intentional `AssertionError` mismatches — no TypeScript,
syntax or helper errors.

## Unchanged green controls

- Local source-map assertions in `test/build-parity.test.ts` remain green:
  `built dist parity > keeps the three ESM source maps valid and emits no CJS map`
  and the 81-file local `dist` set checks (`distEntries` still 81, 3 maps,
  `sourceMappingURL` comments intact).
- `test/package-pdf.test.ts` (control): 7/7 passed untouched.
- Existing synthetic `files: ['dist', ...]` tests in
  `test/package-manifest.test.ts` remain green.
