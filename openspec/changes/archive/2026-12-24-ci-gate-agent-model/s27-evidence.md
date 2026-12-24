# S27 implementer evidence

Date: 2026-12-23
Scope: task 28.2 of `ci-gate-agent-model` (meta-issue #38), lightweight local
visual gallery / visual history dev tooling. Commits (full SHAs): Red
`b510b1dccbe469952da4217a9ffc246c61a5c9d0` (`b510b1d`, `test(s27): add failing
visual gallery contract tests (#38)`), implementation
`9b614f0292594f81efa12f036e18757ed6af45ff` (`9b614f0`, `feat(s27): add
lightweight visual gallery tooling (#38)`), round-1 fixer
`c3b6a8cd20e4d1c10d9259174a6f76e9733caba0` (`c3b6a8c`, `fix(s27): harden visual
gallery manifest and path handling (#38)`), final docs/evidence correction
`523d6c6542a722afad38a04d68bc9e894da06c48` (`523d6c6`, `docs(s27): correct
evidence declaration and review status (#38)`). No release, tag, stage,
publish or archive was performed; S27 is independent local dev tooling and
not an S20 dependency. S20 status below was a historical time-of-implementation
note at S27 closeout: S20-C task 21.3 subsequently completed on `a32fd56` (CI
run `51439630530` green) and only S20 task 21.5 (plus pre-tag S28 in §29)
remains before/after release as recorded in `tasks.md`.

Status: complete; all reviews PASS (final review status below). Initial review
round 1 on `9b614f0`: SCR, DAR, STR, PSA and PCA (advisory) PASS; SEC and CR
FAIL on manifest/path handling, fixed in `c3b6a8c` (see below). Re-review on
`c3b6a8c`: SEC and CR PASS; DAR re-review found a stale declaration line in
this record, corrected in docs-only `523d6c6`, and DAR re-review 3 PASS on
`523d6c6`. Task 28.2 is complete.

## Implemented behavior

- `scripts/visual-gallery.mjs` exports the pure contract declared in
  `scripts/visual-gallery.d.mts` (`VISUAL_HISTORY_DIR`,
  `VISUAL_MATRIX_VERSION`, `VISUAL_MATRIX_DESCRIPTION`, `GALLERY_USAGE`,
  `VISUAL_MATRIX`, `escapeHtml`, `sanitizeTag`, `sha256Hex`,
  `formatLocalDate`, `normalizeSha7`, `baseRunDirName`, `nextRunDirName`,
  `allocateRunDirectory`, `buildManifest`, `readLatestPointer`,
  `writeLatestPointer`, `finalizeGalleryRun`, `selectPreviousRun`,
  `findPreviousRun`, `readRunManifest`, `validateComparePair`, `summarizeDiff`,
  `parseGalleryArgs`, `assertBuiltCli`, `renderGalleryHtml`). The main runs
  only when `import.meta.url` matches the invoked script; importing it in
  Vitest loads only Node built-ins and never starts Chromium/Playwright.
  Playwright is dynamically imported in the capture/compare browser path
  (Chromium default, recorded in the manifest). No dependency was added.
- Deterministic matrix covers all six report categories (`demo` with the
  exact three tracked fixtures, `empty-statuses`, `tag`, `baseline`
  new-failure/fixed pair, `failed-log`, `static` with `--static`) and all 13
  states (default, failed-off, preset, search-hit, search-no-match,
  baseline-fixed, dark, mobile-390, mobile-320-zoom, details, lightbox, print,
  static) with fixed viewports, color schemes, media, actions/selectors and
  repro text. No timestamps or random values are embedded in the matrix.
- Baseline inputs are deterministic temp derivations from tracked
  `test/fixtures/legacy/failed.json` (current side, first scenario failed) and
  `test/fixtures/legacy/screenshot.json` (baseline side, second scenario
  failed). A probe confirmed the generated report carries exactly one
  `data-change="new-failure"` and one `data-change="fixed"` row plus the
  `data-change-filter` control. Manifest input hashes cover the tracked
  sources; derived files live only in the OS temp directory and are removed.
- Missing `dist/cli.js` fails synchronously with a build-first error before
  any history allocation and never auto-builds. Reports and inputs are
  generated in an OS temp `mkdtemp` directory via the built `dist/cli.js` and
  cleaned up. A failed run after allocation cleans its new run directory and
  never touches `latest.json`.
- Unique run directories live under ignored
  `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-<suffix>]/`; exclusive `mkdir`
  retries produce `-2`, `-3`, ... without clobbering prior runs. Each run
  directory contains `manifest.json`, self-contained `index.html` (inline CSS,
  relative PNGs, no script/link/network/external URLs, escaped tag/title/repro
  text, latest vs previous distinct same-engine/OS/platform run), and one PNG
  per capture. `latest.json` is written last via `finalizeGalleryRun`.
- Explicit `--compare <prev>` resolves a previous run directory path (or run
  name under `.tmp/visual-history`), accepts same-engine/OS/platform pairs
  including same-date/same-sha iterations, exits non-zero with a clear message
  on mismatch before allocation, and canvas-diffs matching PNGs in Playwright
  Chromium. It writes run-root `diff.json` (schemaVersion 1, per-capture
  status/summary/bbox) and highlighted `diffs/<capture-id>.png` for changed
  captures. Report-only: no threshold, no exit failure from pixel counts.
- `docs/agents/visual-history.md` documents build-first usage,
  `npm run visual:gallery -- --tag <change>`, same-date/same-sha unique
  directories, history/latest, inspection, explicit `--compare`, e2e
  relationship, CI isolation and never committing ignored history; linked
  from `CONTRIBUTING.md` and `docs/README.md`.
- Workspace metadata change only: `package.json` adds
  `"visual:gallery": "node scripts/visual-gallery.mjs"`. No `files`, `knip`,
  `tsdown`, dependency, product, bundle, CSS, client or gate script/workflow
  change. `scripts/visual-gallery.d.mts` initially matched the first
  implementation contract (`9b614f0`); the round-1 fixer added the
  `readRunManifest` declaration in `c3b6a8c` (see fixer section below).

## Manual smoke evidence (Windows dev host)

Host facts recorded by the run: engine `chromium`, OS
`Windows 11 Pro 10.0.26300`, platform `win32 x64`, Node `v26.15.1`,
Playwright `1.65.1`; Git SHA `26c2a3b67d478caa0b7902cbca1271b35fa21b4d`
(`26c2a3b`), dirty `true` because the S27 working changes were uncommitted
during smoke.

Build:

```text
npm run build
```

Result: exit 0 (assets, tsdown bundles and declarations; no product files
changed).

### First run (no previous)

```text
node scripts/visual-gallery.mjs --tag smoke
```

Result: exit 0; run directory
`.tmp/visual-history/2026-12-23-26c2a3b`; `17` captures, `6` reports, `17`
PNG files. Manifest keys: `schemaVersion`, `sha`, `sha7`, `branch`, `dirty`,
`tag`, `date`, `createdAt`, `runDir`, `runName`, `runBase`, `runSuffix`,
`engine`, `os`, `platform`, `node`, `playwright`, `matrix`, `reports`,
`captures`.

Capture PNG dimensions: `1440x900` (14 captures), `390x844` (mobile-390),
`320x700` (mobile-320-zoom), `794x1123` (print); print media capture recorded
`media: print`, static capture recorded `state: static`. All captures had
64-hex SHA-256 hashes and byte counts. Reports recorded output hashes, bytes
and input hashes for all 6 categories (baseline also has `baselineInputs`).
`latest.json` pointed at `.tmp/visual-history/2026-12-23-26c2a3b` with tag
`smoke`. `index.html` contained inline CSS, no `<script>`, `<link>`, external
URL or `@import`, zero previous links and zero diff links.

Baseline derivation probe result: `{"status":0,"changeAttrs":
{"new-failure":1,"fixed":1},"hasNewFailure":true,"hasFixed":true,
"hasChangeFilter":true}`.

### Second same-date/same-SHA run with explicit compare

```text
node scripts/visual-gallery.mjs --tag smoke-after --compare 2026-12-23-26c2a3b
```

Result: exit 0; run directory
`.tmp/visual-history/2026-12-23-26c2a3b-2` (`runBase`
`2026-12-23-26c2a3b`, `runSuffix` `-2`, tag `smoke-after`). First run
directory, PNGs and manifest remained intact. `latest.json` moved to the `-2`
run. Gallery selected previous `.tmp/visual-history/2026-12-23-26c2a3b`
and emitted 17 relative previous capture links (`../2026-12-23-26c2a3b/
captures/<id>.png`). `diff.json` had `schemaVersion: 1`, latest run `-2`,
previous run base, 17 captures all `unchanged` in that smoke run, and no
`diffs/` directory because no pixels changed.

### Changed-capture diff check (ignored scratch previous)

Copied the first run to ignored `.tmp/s27-visual-diff-prev`, replaced its
`captures/demo-default.png` with its same-viewport `captures/demo-dark.png`
to simulate one changed capture, then ran:

```text
node scripts/visual-gallery.mjs --tag smoke-diff --compare .tmp/s27-visual-diff-prev
```

Result: exit 0; run directory
`.tmp/visual-history/2026-12-23-26c2a3b-3` (`-3` suffix, tag `smoke-diff`).
`diff.json` recorded `changed: 1` (`demo-default`, summary `1440x900`, total
`1,296,000` pixels, changed `1,295,870`, `99.98996913580247`%, bbox
`{x:0,y:0,width:1440,height:900}`, `diffPng: diffs/demo-default.png`) and
`unchanged: 16`. `diffs/demo-default.png` was written (`1440x900`, 29,412
bytes); `index.html` included the diff link; previous selection remained the
distinct `-2` history run.

### Mismatch guard

Copied the first run to ignored `.tmp/s27-visual-mismatch-prev` with
`engine: firefox` in its manifest and ran:

```text
node scripts/visual-gallery.mjs --tag mismatch --compare .tmp/s27-visual-mismatch-prev
```

Result: exit 1 with `visual-gallery: Cannot compare runs with different
engine values: chromium vs firefox`; no new run directory or diff was
created and `latest.json` stayed on the `-3` run.

### Isolation and clean tree

`git check-ignore -v` matched `.tmp/` (`.gitignore:19`) for
`.tmp/visual-history` and generated manifest paths. No generated images,
manifests, HTML or diffs appeared in tracked/untracked non-ignored paths.
Before commit `git status --short` listed only intended S27 edits/new files
(`scripts/visual-gallery.mjs`, `docs/agents/visual-history.md`,
`package.json`, `CONTRIBUTING.md`, `docs/README.md`, `tasks.md`,
`s27-evidence.md`).

## Gate results

- Targeted Red/Green suite: `npx vitest run test/visual-gallery-s27.test.ts` —
  1 file, 21 passed on implementation `9b614f0`. After the round-1 fixer
  (`c3b6a8c`): **28 tests, 27 passed, 1 skipped** on Windows (the symlink
  capture test is skipped on the host because symlink creation is denied with
  EPERM; it executes on Linux CI).
- Latest full gate on `46abc9d` (`fix(s26): harden triage/slowest CSS and
  reconcile docs (#38)`; the S26 CSS hardening commit did not touch any S27
  file): `npm run check` green — i18n check, assets, typecheck, oxlint
  `--type-aware --max-warnings=0`, knip, oxfmt check, build, coverage all
  passed; coverage suite **190 files, 4,008 passed, 64 skipped** (4,072 tests;
  Windows host, S27 symlink test skipped on host due EPERM and executed on
  Linux CI); coverage 96.5% statements / 91.77% branches / 97.34% functions /
  97.56% lines. Implementation `9b614f0` ran 190/190 files, 4,002 passed, 63
  skipped (4,065 tests) before the fixer tests were added.
- `npm run test:e2e` on `46abc9d` — green: **741 tests, 721 passed, 20 skipped,
  0 failed** across Chromium, Firefox and WebKit. (An earlier full run under
  load hit 6 Firefox timeout failures in `email.spec.ts` and
  `failed-only.spec.ts`; a targeted Firefox rerun passed 20/20 and the full
  rerun passed cleanly. No product code changed.)
- `npm run package:check` on `46abc9d` — green; packed tarball **100 entries**,
  `publint` all good, `attw` green (ignored rules/resolutions unchanged).
- `npm run hygiene` — `hygiene: ok` (tracked files and full commit history;
  run after staging the S27 files and before commit).
- `openspec validate ci-gate-agent-model --strict` — valid.
- `npm audit --audit-level=high` — 0 vulnerabilities.
- Gate isolation: S27 unit tests assert every package script except
  `visual:gallery` and every `.github/workflows/*.yml` file contains no
  `visual-gallery` / `visual:gallery` / `visual-history` reference; the
  gallery is not invoked by `npm run check`, `npm test`, `npm run test:e2e`,
  CI, or pretest hooks.
- No host rows were required or run (local-only dev tooling, not a product
  report change). GitHub Actions on `523d6c6`: CI `51225013494` failure only
  because `e2e-macos` was not acquired by a hosted runner (`hygiene`,
  `workflows`, `check` 22/24/26, `check-windows`, Linux `e2e` and `package`
  all success), CodeQL `51225013470` success, Scorecard `51225013391`
  success.

## Review round 1 fixer (SEC/CR blockers)

Scope: fix SEC and CR blockers on manifest validation and capture path handling
(SCR, DAR, STR, PSA and PCA advisory were already PASS). Commit:
`c3b6a8c` (`fix(s27): harden visual gallery manifest and path handling
(#38)`).

- Strict manifest schema validation in `scripts/visual-gallery.mjs`
  (`isRunManifest`, report/capture/action/hash validators): requires
  `schemaVersion === 1`, valid SHA/SHA-7, branch/dirty/tag, calendar `date`,
  parseable finite `createdAt`, safe single-segment `runName`/`runBase`,
  `runDir === ".tmp/visual-history/<runName>"`, engine/OS/platform/node/
  Playwright/matrix facts, and strict report/capture items (category, args,
  input/output hashes/bytes/paths, viewport, state, colorScheme, media,
  actions, repro, PNG path/hash/bytes).
- Capture `png` paths must be a single safe basename under `captures/`
  (`captures/<safe>.png`); absolute paths, backslashes, `..` traversal, wrong
  prefixes, non-PNG names and control characters are rejected. `runName`
  traversal and `runDir`/`runName` mismatches are rejected.
- Physical containment before reads (`resolveContainedFile`,
  `assertCapturesContained`): manifest/capture paths resolve lexically under
  the run directory and `realpath(target)` must stay inside `realpath(runDir)`,
  blocking symlink/junction escapes. History-scanned manifests skip invalid or
  escaping runs silently; explicit `--compare` validates through exported
  `readRunManifest` before run allocation (clear `invalid manifest.json` error,
  exit 1, no partial run or pointer change). Compare reads both current and
  previous PNGs through the contained resolver.
- `selectPreviousRun` filters schema-invalid entries, requires finite
  `createdAt` timestamps, and breaks equal-time ties deterministically by
  `runName`. `findPreviousRun` requires the scanned directory name to match
  `manifest.runName`, so relative gallery links point at the actual run
  directory. `renderGalleryHtml` drops invalid previous manifests, guards
  latest/previous/diff image sources, and degrades malformed previous data
  instead of throwing.
- `scripts/visual-gallery.d.mts` declares the new `readRunManifest` export
  (used by tests; no other exports/contract shapes changed).
- Tests added to `test/visual-gallery-s27.test.ts` (7 new tests; suite now
  **28 tests: 21 existing + 7 new**):
  malformed history manifests skipped (invalid dates, `captures: [null]`,
  `reports: [{}]`, missing schemaVersion/matrix) with `findPreviousRun`
  picking the valid newer run; `selectPreviousRun` invalid-entry/finite-date
  filtering and deterministic tie-breaking; capture PNG path traversal/prefix/
  backslash/control cases rejected and skipped; symlink capture escape
  rejected (host-denied symlink creation skips gracefully on Windows here;
  Linux CI covers); `runName` traversal and `runDir` mismatch rejected;
  gallery never emits escaping image links and degrades malformed previous
  data; explicit `--compare` malformed/traversal manifest exits 1 before
  creating a run (history unchanged).
- Docs `docs/agents/visual-history.md`: added explicit `baseline-fixed` state,
  manual pruning note for growing `.tmp/visual-history` (not auto-pruned; old
  runs safe to delete), baseline manifest-source-hash vs discarded temp report
  note, compare manifest/path validation note, and same-host antialiasing
  drift report-only note.
- Fixer validation run on the Windows dev host:
  `npx vitest run test/visual-gallery-s27.test.ts` — **27 passed, 1 skipped**
  (28 total; symlink test skipped because host denied symlink creation with
  EPERM); `npx tsc --noEmit` — pass; targeted
  `npx oxlint --type-aware --max-warnings=0` on changed S27 files — pass;
  targeted `npx oxfmt --check` on changed files — pass; `npm run hygiene` —
  pass; `openspec validate ci-gate-agent-model --strict` — valid. No
  `npm run build`, full `npm run check`, package check or e2e run was started
  by the fixer to avoid clobbering the concurrent CSS fixer's working tree;
  those were covered by the coordinator's full gate on `46abc9d` (see Gate
  results).

## Residuals and review status

- Final review status (all PASS): initial review round 1 on `9b614f0`: SCR,
  DAR, STR, PSA and PCA (advisory) PASS; SEC and CR FAIL (fixed in `c3b6a8c`).
  Re-review on `c3b6a8c`: SEC and CR PASS. DAR re-review found the stale
  `scripts/visual-gallery.d.mts` declaration line in this record; corrected in
  docs-only `523d6c6`, and DAR re-review 3 PASS on `523d6c6`. Task 28.2 closed.
- S26 CSS hardening `46abc9d` did not touch any S27 file; its full gate is the
  latest gate covering S27 (190 files, 4,008 passed, 64 skipped; e2e 741 tests,
  721 passed, 20 skipped; package 100 entries; S27 targeted suite 28 tests =
  27 passed/1 skipped on Windows).
- No host rows were required (local dev tooling); no dependency, `files`,
  gate, CI, pin or product change; no S20/tag/stage/publish.
- S27 is intentionally local-only dev tooling. `--compare` requires matching
  engine/OS/platform; cross-engine comparisons are rejected by design. Diff
  output is report-only with no pass/fail threshold.
- Same-host repeat runs are usually unchanged (the second smoke run produced
  17/17 unchanged captures against the first), but screenshots are not
  guaranteed byte-identical: SCR observed same-host Chromium subpixel-AA
  flutter on lightbox close. Diffs surface such changes as report data, never
  as a gate; different hosts/browser versions may rasterize differently, which
  is why comparison is same-engine/OS/platform only.
- The baseline pair is derived deterministically at runtime from two tracked
  legacy fixtures rather than adding new tracked fixtures; manifest inputs
  hash the tracked source fixtures, while derived temp JSON/HTML inputs and
  the rendered report output path refer to discarded OS temp files cleaned
  after capture.
- Browser failure paths beyond the bounded smoke (for example mid-capture
  Playwright crashes) rely on the run-directory cleanup and previous-pointer
  intactness covered by the pure finalize/allocation tests; no CI gate was
  added.
- Windows dev-host test run skipped only the symlink capture test because
  symlink creation was denied; the same test runs on Linux CI where symlinks
  are available.
