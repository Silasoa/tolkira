# Gate evidence — message-format-leaf (B-057)

## Approval record

- User approved the change contract/spec on 2027-01-02.
- Coordinator accepted `skip_specs: true` (internal seam), the build-parity
  re-record through the approved npm path with lineage tokens `0.9.0` and
  `2b57000`, and the DROP-IN no-host-row exception for byte-identical outputs
  (reason recorded in the pre-review gate section below; fallback if revoked is
  the full five-row host matrix).
- PIR/DXR verdicts and coordinator decisions are recorded in
  `openspec/changes/message-format-leaf/pir-dxr-evidence.md`.

## Task 4.1 — pre-update parity facts

Recorded before touching `test/fixtures/build/parity.json`:

- Baseline label: `0.11.0 release on email-default-wrap over tagged-pdf over
  pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
- Counts: dist entries 90, non-map dist 87, tarball 106, declarations 83
  (82 `.d.ts` + 1 `.d.cts`).
- Manifest SHA-256:
  `0d536bd2e49ffcd596522d7d7b6ac436f75f5f36b024ed75316b81bc30ad0cf4`.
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
  - `dist/cli.js`: 517,307 / 527,653 B
  - `dist/index.js`: 441,239 / 450,063 B
  - `dist/compat/cucumber-html-reporter.js`: 18,761 / 19,136 B
  - `dist/compat/cucumber-html-reporter.cjs`: 300 / 306 B

## Task 4.1 — build and package check before parity update

- `npm run build` green (tsdown + `tsc -p tsconfig.build.json`); measured
  post-change bundle sizes: `dist/cli.js` 517,384 B, `dist/index.js` 441,316 B,
  compat ESM 18,761 B, compat CJS 300 B; `dist/i18n/message-format.d.ts`
  emitted (83 `.d.ts` + 1 `.d.cts` = 84 declarations).
- `npm run package:check` green: publint `All good!`, attw `node16`/`bundler`
  green for `tolkira` and `tolkira/compat/cucumber-html-reporter`, tarball 107
  entries.

## Task 4.2 — build-parity re-record and pins

- Ran through npm:
  `npm run parity:update -- "--baseline=message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Output: `parity fixture updated: 84 declarations, 91 dist entries, 107
  tarball entries`.
- Fixture diff inspection (`test/fixtures/build/parity.json`): one baseline
  label changed; added `dist/i18n/message-format.d.ts` to `distEntries`,
  `tarballEntries` and `declarationHashes`
  (`5113e5a034030839622ece7e75e738b9da2e67f914402c677393c345eb310e98`);
  `dist/render/i18n.d.ts` hash changed
  `5ab8b56800877ffc6eec80e4644b87ca5744b09360b48d13df19a7f7c1c496dd` →
  `6015b43327d08eede33522784d07d656d576e774cf76208dee51c90aebf9ca9a`;
  counts 83 → 84 declarations, 90 → 91 dist entries, 87 → 88 non-map dist,
  106 → 107 tarball entries (82 → 83 `.d.ts`, 1 `.d.cts`); manifest SHA-256
  `0d536bd2…` → `00f520eaca5438f2e89995aa0d32f3ff8b1fe956190b36dcb61268e84706005d`;
  public declaration hashes and report SHA `eba3e404…` unchanged.
- Bundle outcome: two server bundles shifted by +77 B each, inside the ±500 B
  diagnostic trigger and far below the 2% stop; compat ESM/CJS byte-identical.
  Diagnosed by diffing the pre-change build at `0c9b586` against the new build:
  `dist/cli.js` 517,307 → 517,384 B (+77 B, +0.015%) and `dist/index.js`
  441,239 → 441,316 B (+77 B, +0.017%); `dist/compat/cucumber-html-reporter.js`
  18,761 → 18,761 B (0 B); `dist/compat/cucumber-html-reporter.cjs`
  300 → 300 B (0 B). The +77 B in both server bundles is entirely
  module-boundary/rename churn: source comment header swap and new
  `// src/render/i18n.ts` boundary line (+31 B), `isEnglish` →
  `isEnglishLocale` rename in three places (+18 B), and rolldown extracting
  `createTranslator`'s `t()` inline `formatMessage(...)` expression into a
  `const message` local (+28 B). `analyzeMessage` is tree-shaken out of all
  production bundles. No behavior change. Re-baselined only through the
  approved npm path: fixture bundle pins updated to measured 517,384/527,731 B
  and 441,316/450,142 B; compat pairs unchanged.
- Pins updated consistently:
  `test/tooling/build-parity.test.ts` (manifest hash, `message-format-leaf`
  baseline token + preserved `0.9.0`/`2b57000`, dist 91/non-map 88/tarball 107,
  declarations 84/hashes 84/`.d.ts` 83, measured `expectedPreChangeBytes`);
  `test/report/display-uri-hardening-s9.test.ts` (counts 84/84/91/107,
  manifest prefix `00f520ea`, ceilings 527_731/450_142/19_136/306; still exactly
  2,069 lines); `test/pdf/pdf-size-warning-api.test.ts` (manifest hash only;
  `dist/pdf.d.ts` hash unchanged). Public hashes/report SHA/unchanged prefixes
  kept intact.

## Task 3 — implementation notes (for the record)

- `src/i18n/message-format.ts` created at 236 lines; moved bodies verbatim from
  `src/render/i18n.ts` with `isEnglish` renamed `isEnglishLocale`, plus
  `analyzeMessage` walking the cached parse tree. `src/render/i18n.ts` at 211
  lines with one leaf import and local `export { formatMessage };`.
- Targeted tests green:
  `test/i18n/message-format.test.ts`, `test/i18n/i18n-catalog.test.ts`
  (`npm run i18n:check`, 30 tests), `test/render/render-modules.test.ts`,
  `test/i18n/i18n.test.ts`, `test/render/client-i18n.test.ts`.
- `npm run assets` regenerated `client-bundle.ts`, `styles.ts`, `catalogs.ts`
  byte-identically (client 17,487 B / baseline 3,353 B; tracked files
  unchanged; SHA-256 `client-bundle.ts`
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`,
  `styles.ts`
  `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`,
  `catalogs.ts`
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`).

## Task 4.4 — pre-review byte/coverage/browser gate

- `npm run hygiene` green: `hygiene: ok`, ratchet ok (412 files checked, 14
  allowlisted, 60 over soft).
- `npm run assets` green and byte-identical (only expected tracked files
  changed; headroom 13 B allocated to client budget: 17,487 / 17,500 B).
- `npm run check` green: i18n:check 30 tests, typecheck both projects, oxlint
  0 warnings, knip, oxfmt format check (465 files), build, coverage; 248 test
  files, 4,870 passed, 64 skipped, 0 failed. Coverage totals: statements
  96.68%, branches 92.92%, functions 97.42%, lines 97.61%; new leaf
  `src/i18n/message-format.ts`: statements 99.32%, branches 94.79%, functions
  100%, lines 100%; `src/render/i18n.ts`: 98.57% statements, 86.48% branches,
  100% functions, 100% lines. All report characterization/golden/parity and
  pin suites passed, including report parity SHA `eba3e404…`, CLIENT_SCRIPT
  SHA/length, BASELINE_SCRIPT, CSS and catalog pins. No new suppression
  directive added.
- `npm run test:e2e` green: 1,005 tests across Chromium, Firefox and WebKit,
  940 passed, 65 skipped, 0 failed (engine-specific Chromium PDF skips plus
  opt-in skips unchanged).
- `npm run package:check` green: publint `All good!`, attw green, tarball 107
  entries.
- DROP-IN reason recorded in the exception section above.

## Task 5.2 — final full gate

Final full gate after docs/pin updates (foreground): `npm run hygiene` green,
`npm run check` green (248 files, 4,870 passed, 64 skipped; coverage totals
above), `npm run test:e2e` green (940 passed, 65 skipped), `npm run
package:check` green (107 tarball entries). `test/report/display-uri-hardening-s9.test.ts`
remains exactly 2,069 lines. No new dependency, no new suppression, public
declaration hashes and report SHA unchanged.

## Fixer pass — review minors (B-057)

Applied the blind-review minor notes without production logic or Red-test
assertion changes:

- `gate-evidence.md`: ratchet count corrected 411 → 412 files (measured).
- `test/tooling/build-parity.test.ts`: baseline comment names the
  message-format-leaf +77 B re-baseline; dist-set test title 81 → 91 files.
- `docs/BACKLOG.md`: B-102/B-103 `src/render/i18n.ts` anchors updated to
  `:24-38` and `:37`; all other anchors re-checked and unchanged.
- `red-run.md`: base `c04132d` described as after the 0.11.0 release commit
  `37209ce`.
- `docs/I18N.md`: shipped-message parity limits named (invalid plural
  parameters keep the server-throw/browser-fallback policy split; the browser
  adapter only renders canonical plural spacing).
- `test/i18n/message-format.test.ts`: dynamic parity block documents the
  deliberate invalid-plural and non-canonical-spacing exclusions.
- `test/render/render-modules.test.ts`: test renamed to "keeps the generated
  catalog a leaf and i18n on its leaves".

Final gate after the fixer pass (foreground): `npm run hygiene` green
(`hygiene: ok`, ratchet 412 files, 14 allowlisted, 60 over soft); `npm run
check` green (248 files, 4,870 passed, 64 skipped; coverage totals unchanged:
statements 96.68%, branches 92.92%, functions 97.42%, lines 97.61%); `npm run
test:e2e` green (1,005 tests, 940 passed, 65 skipped); `npm run package:check`
green (publint `All good!`, attw green, 107 tarball entries). No source or
production-file changes in this pass.

## Task 5.3 — handover notes

- `src/i18n/message-format.ts` is the single server/catalog message parser;
  `src/render/client-i18n.ts` remains the import-free compact browser adapter
  with its pinned invalid-plural policy and the new shipped-message parity pin.
- B-057 remains open for the other slices; `feature-layout-planner` rebases on
  this landed state (expected counts 92 dist / 108 tarball / 85 declarations /
  89 non-map after its own slice; re-measure at its base).
- Independent review set (SCR, CR, DAR, STR, ILA) is run by the coordinator
  after handover. No version bump, changelog, tag, stage or publish.

## DROP-IN exception

Coordinator-accepted no-host-row exception for this byte-identical internal
seam: all observable output bytes stay identical (report, email, CLI, summary,
CI, history, manifest, capabilities, help, version, client script, baseline
script, CSS and catalogs); no input adapter, report shell markup, print, PDF,
email option or compatibility-shim behavior changes. Fallback if revoked is the
full five-row host matrix, since the moved formatter is shared by every
report/email/PDF host row.

## Final review verdicts (task 5.1)

Blind, read-only reviews on implementation base `a2c6b45` (diff
`c04132d..a2c6b45` excluding the unrelated `docs/BACKLOG.md` commit):
SCR PASS (no findings), CR PASS (no findings), DAR PASS with 5 MINOR
documentation/evidence notes, ILA PASS with 2 MINOR localization-doc/test
clarity notes, STR PASS with 1 MINOR test-name note. A separate fixer applied
all eight minors in `003859f` (docs/test wording only; no production logic or
Red-test assertions changed) and re-ran the full gate green (hygiene 412
files; check 248 files, 4,870 passed, 64 skipped; e2e 1,005 tests, 940 passed,
65 skipped; package:check 107 entries). PCA not triggered (bundle delta
+77 B per CLI/index bundle is within the ±500 B diagnostic). All required
reviewers PASS; details in `review-evidence.md`.
