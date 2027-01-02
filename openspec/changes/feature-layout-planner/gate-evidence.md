# Gate evidence — feature-layout-planner (B-057)

## Approval record

- User approved the change contract/spec on 2027-01-02.
- Coordinator accepted `skip_specs: true` (internal seam), the build-parity
  re-record through the approved npm path with lineage tokens `0.9.0` and
  `2b57000`, and the DROP-IN no-host-row exception for byte-identical outputs
  (reason recorded below; fallback if revoked is the full five-row host matrix).
- PIR/DXR verdicts and coordinator decisions are recorded in
  `openspec/changes/feature-layout-planner/pir-dxr-evidence.md` (round 3 DXR
  PASS, PIR PASS; all blockers resolved in `4e2ed22`/`010e314`).
- TDD-Red state and base facts are recorded in
  `openspec/changes/feature-layout-planner/red-run.md` (base `fc2e6b4`).

## Task 4.1 — pre-update parity facts

Recorded before touching `test/fixtures/build/parity.json`:

- Baseline label: `message-format-leaf over 0.11.0 release on email-default-wrap
  over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text
  over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
- Counts: dist entries 91, non-map dist 88, tarball 107, declarations 84
  (83 `.d.ts` + 1 `.d.cts`).
- Manifest SHA-256:
  `00f520eaca5438f2e89995aa0d32f3ff8b1fe956190b36dcb61268e84706005d`.
- Public declaration hashes:
  - `dist/index.d.ts`:
    `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  - `dist/compat/cucumber-html-reporter.d.ts`:
    `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
  - `dist/compat/cucumber-html-reporter.d.cts`:
    `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- Report SHA-256:
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Bundle `preChangeBytes`/`ceilingBytes` pairs:
  - `dist/cli.js`: 517,384 / 527,731 B
  - `dist/index.js`: 441,316 / 450,142 B
  - `dist/compat/cucumber-html-reporter.js`: 18,761 / 19,136 B
  - `dist/compat/cucumber-html-reporter.cjs`: 300 / 306 B

## Task 3 — implementation notes

- `src/render/feature-layout.ts` created at 145 lines, 143 after the fixer
  pass restored the two verbatim indented line comments (final measured,
  ratchet newline-terminated lines): exports `LayoutItem`, `LayoutRuleBlock`,
  `FeatureLayout` and `planFeature`; imports only `../report/status.js`,
  `../report/types.js` and `./format.js`; layout block moved verbatim from
  `scenarios.ts` with the same Map insertion order, `worstExecutedStatus`
  calls, `compareStatus` sorts, `Math.min` order and `{ idIndex, topItems }`
  return.
- The two original severity-order comment lines moved into `planFeature`
  verbatim above `const idIndex` as two-space-indented `//` line comments
  (`  // Triage ...` / `  // the display ...`), per design.md:146-153 and task
  3.1; oxfmt keeps them in place.
- `src/render/scenarios.ts` reduced to 595 ratchet lines (from 713): removed
  `RenderItem`/`RuleBlock` (and one collapsed blank line), status imports,
  `compareStatus` import, the moved comment/layout block; added `planFeature`
  import, the one-line `import type { LayoutItem, LayoutRuleBlock }` import and
  `const layout = planFeature(feature, scenarios);`; renders
  `layout.topItems`/`layout.idIndex`; `displayUri` imported from
  `../display-path.js`.
- Focused unit run before parity update: `test/render/feature-layout.test.ts`
  (21), `test/render/render-modules.test.ts`, `test/tooling/module-layout.test.ts`
  all green (61 tests); `npm run assets` byte-identical (only the source changes
  in `git status`).

## Task 4.1 — build and package check before parity update

- `npm run build` green (tsdown + `tsc -p tsconfig.build.json`); measured
  post-change bundle sizes: `dist/cli.js` 517,728 B, `dist/index.js` 441,660 B,
  compat ESM 18,761 B, compat CJS 300 B; `dist/render/feature-layout.d.ts`
  emitted (84 `.d.ts` + 1 `.d.cts` = 85 declarations, 92 dist files).
- `npm run package:check` green: publint `All good!`, attw `node16`/`bundler`
  green for `tolkira` and `tolkira/compat/cucumber-html-reporter`, tarball 108
  entries.

## Task 4.2 — build-parity re-record and pins

- Ran through npm:
  `npm run parity:update -- "--baseline=feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Output: `parity fixture updated: 85 declarations, 92 dist entries, 108
  tarball entries`.
- Fixture diff inspection (`test/fixtures/build/parity.json`): one baseline
  label changed; added `dist/render/feature-layout.d.ts` to `distEntries`,
  `tarballEntries` and `declarationHashes`
  (`bf972a91322aeff5c358eaa2a71707b72be4269897af1f3df55520d17ab83cb1`);
  `dist/render/scenarios.d.ts`, `dist/index.d.ts`, public declaration hashes and
  report SHA `eba3e404…` unchanged; counts 84 → 85 declarations, 91 → 92 dist
  entries, 88 → 89 non-map dist, 107 → 108 tarball entries (83 → 84 `.d.ts`,
  1 `.d.cts`); manifest SHA-256 `00f520ea…` →
  `d18fe5ede6a0679f2de70158eb2110a13f2ecbc233fe1953099cc46b160b135c`.
- Bundle outcome: two server bundles shifted by +344 B each, inside the ±500 B
  diagnostic trigger and far below the 2% stop; compat ESM/CJS byte-identical
  (SHA-256 unchanged). Diagnosed by building the pre-change base `159d7b7` in a
  temporary detached worktree and diffing the four bundles:
  `dist/cli.js` 517,384 → 517,728 B (+344 B, +0.066%) and `dist/index.js`
  441,316 → 441,660 B (+344 B, +0.078%); `dist/compat/cucumber-html-reporter.js`
  18,761 → 18,761 B (0 B, SHA-256 `8278d0da…` both);
  `dist/compat/cucumber-html-reporter.cjs` 300 → 300 B (0 B, SHA-256
  `9b06de9c…` both). The +344 B in both server bundles is exactly two diff
  hunks: the extracted `// src/render/feature-layout.ts` boundary, JSDoc and
  `function planFeature(...)` wrapper (`82` added lines in the bundle) plus the
  one-line `const layout = planFeature(feature, scenarios);` plumbing and the
  `layout.topItems`/`layout.idIndex` references (`69` removed/rewritten lines);
  no rename cascade and no behavior change. Re-baselined only through the
  approved npm path: fixture bundle pins 517,728/528,082 B and
  441,660/450,493 B; compat pairs unchanged.
- Pins updated consistently: `test/tooling/build-parity.test.ts` (manifest
  hash, added `feature-layout-planner` baseline token with `message-format-leaf`
  / `0.9.0` / `2b57000` preserved, dist 92/non-map 89/tarball 108, declarations
  85/hashes 85/`.d.ts` 84, measured `expectedPreChangeBytes` and re-baseline
  comment, dist-set title 92); `test/report/display-uri-hardening-s9.test.ts`
  (counts 85/85/92/108, manifest prefix `d18fe5ed`, ceilings
  528_082/450_493/19_136/306; still exactly 2,069 lines); `test/pdf/pdf-size-warning-api.test.ts`
  (manifest hash only; `dist/pdf.d.ts` hash unchanged). Public hashes/report
  SHA/unchanged prefixes kept intact. No assertion deleted, skipped or loosened.

## Task 4.3 — docs

- `docs/ARCHITECTURE.md`: renderer module-map sentence now names
  `feature-layout.ts` on the four further layers; `scenarios.ts` description is
  the feature-row markup tree calling `planFeature` for outline/rule order and
  `idIndex`; added the exact AC8 `feature-layout.ts` ownership sentence ending
  with `.` after `scenarios.ts`, followed by a new `steps.ts` sentence;
  replaced "emits all 82 declarations" with "emits one declaration per `src`
  module in one `tsc -p tsconfig.build.json` pass".
- `DESIGN.md`: added the `feature-layout.ts` renderer bullet and changed the
  peer/layer sentence to four further layers.
- No README, changelog, package, `docs/I18N.md`, `GLOSSARY.md`, backlog or
  other B-057 candidate was touched.

## Task 4.4 — pre-review byte/coverage/browser gate

- `npm run hygiene` green (pre-commit snapshot before the Red/implementation
  commits `159d7b7`/`5d2f3b5`): `hygiene: ok`, checked 1482 tracked files and
  1179 commits; ratchet ok (413 files checked, 14 allowlisted, 59 over soft).
  Current post-commit HEAD `5d2f3b5` snapshot is 1484 tracked files, 1180
  commits and 414 ratchet files checked.
- `npm run assets` green and byte-identical (tracked generated modules
  unchanged; SHA-256 `client-bundle.ts`
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`,
  `styles.ts`
  `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`,
  `catalogs.ts`
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`).
- `npm run check` green: i18n:check 30 tests, typecheck both projects, oxlint
  0 warnings, knip clean, oxfmt format check (467 files), build, coverage; 249
  test files, 4,893 passed, 64 skipped, 0 failed. Coverage totals: statements
  96.68%, branches 92.92%, functions 97.43%, lines 97.61%; new leaf
  `src/render/feature-layout.ts`: statements 97.56%, branches 88.88%, functions
  100%, lines 100%; `src/render/scenarios.ts`: 98.57% statements, 95.47%
  branches, 100% functions, 99.26% lines. All report characterization/golden/
  parity and pin suites passed, including the 21 characterization pins, report
  parity SHA `eba3e404…`, CLIENT_SCRIPT 17,487 B SHA/length, BASELINE_SCRIPT,
  CSS and catalog pins. No new suppression directive, dependency or allowlist
  entry added.
- `npm run test:e2e` green: 1,005 tests across Chromium, Firefox and WebKit,
  940 passed, 65 skipped, 0 failed (engine-specific Chromium PDF skips plus
  opt-in skips unchanged; 3.6m).
- DROP-IN no-host-row reason (coordinator accepted): all observable output
  bytes stay identical (report, email, CLI, summary, CI, history, manifest,
  capabilities, help, version, client script, baseline script, CSS and
  catalogs); no input adapter, report-shell markup/CSS, print, PDF, email,
  compatibility-shim or output-byte change. Fallback if revoked: the full
  five-row host matrix, because this renderer seam affects every host report.

## Task 5.2 — final full gate

Final full gate run in the foreground after docs/pin updates and task ticks
(pre-commit snapshot before `159d7b7`/`5d2f3b5`):
`npm run hygiene` green (`hygiene: ok`, checked 1482 tracked files and 1179
commits; ratchet 413 files checked, 14 allowlisted, 59 over soft);
`npm run check` green (249 files, 4,893 passed, 64 skipped; coverage totals
statements 96.68%, branches 92.92%, functions 97.43%, lines 97.61%);
`npm run test:e2e` green (1,005 tests, 940 passed, 65 skipped, 0 failed, 3.9m);
`npm run package:check` green (publint `All good!`, attw green, 108 tarball
entries). `test/report/display-uri-hardening-s9.test.ts` remains exactly 2,069
lines. No new dependency, suppression directive, root allowlist entry or config
entry; `dist/index.d.ts`, `dist/render/scenarios.d.ts`, public declaration
hashes and report SHA unchanged.

## Fixer pass — review findings on 5d2f3b5

Applied all blind-review findings without weakening acceptance intent:

- BLOCKER (SCR FAIL / CR FAIL / STR major): `src/render/feature-layout.ts`
  lines 42-43 now use the original two-space-indented `//` comment lines
  directly above `const idIndex` inside `planFeature`, replacing the
  `/* ... */` wrapper. `test/render/feature-layout.test.ts` now pins the exact
  indented two-line text and placement (after `export function planFeature(`,
  immediately before `  const idIndex = new Map(`); the comment pin correction
  was explicitly authorized by the reviews.
- STR MINOR: `test/render/feature-layout.test.ts` replaces raw import-line
  text pins with a `namedImports` helper plus `importSpecifiers` to prove
  `scenarios.ts` imports `planFeature` from `./feature-layout.js` and the
  `LayoutItem`/`LayoutRuleBlock` names, imports `displayUri` from
  `../display-path.js` (not `../summary.js`), uses
  `planFeature(feature, scenarios)` plus `layout.topItems`/`layout.idIndex`,
  and keeps all banned-symbol/comment assertions.
- DAR MINOR: planner line estimate corrected to measured 143 lines in
  `proposal.md` and `design.md` (145 at creation, 143 final after the fixer
  pass; Task 3 and handover record actual 143).
- DAR MINOR: `docs/ARCHITECTURE.md` carries the exact AC8 `feature-layout.ts`
  sentence ending with `.` after `scenarios.ts`, followed by a new sentence
  starting `steps.ts`.
- DAR MINOR: hygiene snapshots are clearly labelled pre-commit vs
  post-commit; the current HEAD (`5d2f3b5`) snapshot is 1484 tracked files,
  1180 commits, 414 ratchet files checked.

### Fixer pass — final full gate rerun

Run in the foreground on HEAD `5d2f3b5` plus the fixer changes:

- `npm run format:check` green (467 files).
- Focused tests green: `test/render/feature-layout.test.ts`,
  `test/render/render-modules.test.ts`,
  `test/tooling/module-layout.test.ts`,
  `test/docs/display-uri-docs-s9.test.ts` and
  `test/docs/index-docs.test.ts` (5 files, 77 passed).
- `npm run hygiene` green: `hygiene: ok`, checked 1484 tracked files and 1180
  commits; ratchet ok (414 files checked, 14 allowlisted, 59 over soft) —
  pre-commit snapshot. Post-commit snapshot after this fixer commit: 1484
  tracked files, 1181 commits, 414 ratchet files checked.
- `npm run check` green: i18n:check 30 tests, typecheck both projects, oxlint
  0 warnings, knip clean, oxfmt format check (467 files), build, coverage;
  249 test files, 4,893 passed, 64 skipped, 0 failed; coverage totals
  statements 96.68%, branches 92.92%, functions 97.43%, lines 97.61%; new leaf
  `src/render/feature-layout.ts` statements 97.56%, branches 88.88%, functions
  100%, lines 100%; `src/render/scenarios.ts` 98.57% statements, 95.47%
  branches, 100% functions, 99.26% lines.
- `npm run test:e2e` green: 1,005 tests across Chromium, Firefox and WebKit,
  940 passed, 65 skipped, 0 failed (4.4m).
- `npm run package:check` green: publint `All good!`, attw node16/bundler
  green for `tolkira` and `tolkira/compat/cucumber-html-reporter`, tarball 108
  entries.
- `test/report/display-uri-hardening-s9.test.ts` remains exactly 2,069 lines;
  no new dependency, suppression directive, root allowlist entry or config
  entry; `dist/index.d.ts`, `dist/render/scenarios.d.ts`, public declaration
  hashes and report SHA unchanged. Task 5.1 remains unticked for coordinator
  re-review.

## Task 5.3 — handover notes

- `src/render/feature-layout.ts` is the pure per-feature layout planner at
  measured 143 lines; `src/render/scenarios.ts` keeps markup, feature open
  policy, search text and detail rendering at 595 lines.
- Both approved 0.11.1 slices are complete after this change (B-057 remains a
  ledger for the backlogged triggers B-101–B-109); no version bump, changelog,
  tag, stage or publish here (0.11.1 release prep follows separately).
- Independent review set (SCR, CR, DAR, STR; PCA not triggered) ran after
  handover; details and round-2 re-review verdicts are in `review-evidence.md`.

## Final review verdicts (task 5.1)

Blind, read-only reviews on implementation base `5d2f3b5` (diff
`fc2e6b4..5d2f3b5`): SCR FAIL (1 BLOCKER — comment moved as a `/* ... */`
workaround, not verbatim indented `//` lines; all other ACs passed), CR FAIL
(same BLOCKER), STR PASS with 1 MAJOR (same comment workaround) and 1 MINOR
(brittle exact import-line pins), DAR PASS with 3 MINOR documentation notes.
PCA not triggered (bundle delta +344 B per CLI/index bundle is within the
±500 B diagnostic; compat byte-identical). A separate fixer pass `d4e7f03`
restored the original two-space-indented comment lines above `const idIndex`,
corrected the mis-specified comment pin (authorized by SCR/CR/STR without
weakening intent), replaced raw import-line pins with
`namedImports`/`importSpecifiers` assertions, and fixed the DAR minors; full
gate re-run green (format:check 467 files; focused 77 passed; hygiene 1,484
tracked / 1,181 commits / 414 ratchet files; check 249 files, 4,893 passed,
64 skipped; e2e 1,005 tests, 940 passed, 65 skipped; package:check 108
entries). Round-2 blind re-reviews on `d4e7f03`: SCR PASS (2 MINOR wording),
CR PASS (1 MINOR line-count wording), STR PASS (1 MINOR line-count wording),
DAR round-1 PASS. The round-2 wording minors were folded by the coordinator:
planner final size 143 lines recorded across proposal/design/gate-evidence,
and AC3 wording aligned to the semantic named-import pin. All required
reviewers PASS; details in `review-evidence.md`.
