# TDD-Red record — S27 lightweight visual gallery / visual history dev tooling

Date: 2026-12-23
Scope: task 28.1 of `ci-gate-agent-model` (meta-issue #38).
Contract: `openspec/changes/ci-gate-agent-model/specs/test-infrastructure/spec.md`
(S27 requirements/scenarios), `design.md` §6.10, `tasks.md` §28,
`research-internal/ui-audit-2026-12-22.md` visual-history proposal.

No production/dev script code, `package.json` entry, docs, dependency,
check/CI workflow, generated artifact or byte pin was changed in this Red
slice. Only the new strict TypeScript/NodeNext declaration stub and failing
tests were added:

- `scripts/visual-gallery.d.mts` — declaration stub for the exported pure
  helpers/constants (the exact import surface the unit tests rely on). No
  `scripts/visual-gallery.mjs` implementation exists yet.
- `test/visual-gallery-s27.test.ts` — 21 tests covering config/workflow pins,
  deterministic matrix coverage, run-dir allocation/non-clobbering, manifest
  shape, latest pointer/finalize failure semantics, previous-run selection,
  gallery HTML escaping/self-containment/relative links, compare guards/diff
  statistics, built-CLI guard, argument parsing/help and dependency/gate
  isolation. No browser launch occurs in default Vitest.
- `openspec/changes/ci-gate-agent-model/red-run-s27.md` — this record.

## Commands and results

Host: Windows, Node v26.15.1.

Static checks on the two new TypeScript/MTS files:

```text
npx tsc --noEmit
npx oxlint --type-aware --max-warnings=0 test/visual-gallery-s27.test.ts scripts/visual-gallery.d.mts
npx oxfmt --check test/visual-gallery-s27.test.ts scripts/visual-gallery.d.mts
```

Result: all clean (exit 0).

Targeted Vitest Red run:

```text
npx vitest run test/visual-gallery-s27.test.ts --reporter=json --outputFile=.tmp/s27-red.json
```

Result: 1 file, 21 tests: **19 failed**, 2 passed, 0 skipped (108 ms; failed
fast on the absent script, no browser launched).

Passing guards (2):

- `does not wire the gallery into check, test or CI gates` — current
  `package.json` gate scripts and `.github/workflows/*.yml` contain no
  `visual-gallery` / `visual:gallery` / `visual-history` reference.
- `keeps dependencies, packed files and knip coverage unchanged` — runtime,
  dev and peer dependency keys match the frozen list; `files` contains no
  `scripts`/`.tmp`/visual entry; `knip.json` still covers `scripts/*.mjs`,
  `scripts/**/*.mjs` and `test/**/*.test.ts`.

Failing tests (19):

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `provides the script, declarations, npm entry and ignored output root` | `scripts/visual-gallery.mjs` and `.d.mts` exist; `scripts["visual:gallery"] === "node scripts/visual-gallery.mjs"`; `.gitignore` covers `.tmp/` | `.d.mts` and `.gitignore` pass, but `.mjs` is absent and the npm entry is missing (`existsSync` assertion fails first) |
| 2 | `documents the visual-history workflow and links it from agent docs` | `docs/agents/visual-history.md` exists with build/run/tag/compare/history/same-date-sha/e2e/ignore content and is linked from `CONTRIBUTING.md` and `docs/README.md` | neither the doc nor the links exist |
| 3 | `covers every required fixture category and tracked fixture` | matrix has demo (exact 3 fixtures), empty-statuses, tag, baseline (old/current pair), failed-log, static (`--static`) reports with captures; tracked fixture paths exist | module absent (import fails) |
| 4 | `covers every required state, viewport, scheme, media and repro step` | all 13 required states, 1440×900 default, 390×844, 320×700 + zoom/32px, dark, baseline fixed, static, print media, interactive actions/selectors and repro text | module absent |
| 5 | `is deterministic across fresh Node processes` | two fresh Node imports serialize identical `VISUAL_MATRIX` with no timestamps | module absent |
| 6 | `escapes HTML and sanitizes tags` | `escapeHtml` escapes `& < > " '` (`&#39;`); `sanitizeTag` trims/collapses/strips controls and returns `""` for non-strings | module absent |
| 7 | `hashes bytes and formats local dates/SHA7 names` | known SHA-256 digests, local `YYYY-MM-DD`, strict lowercase 7-hex SHA7, base dir name; invalid input throws | module absent |
| 8 | `picks the first free run directory suffix without clobbering` | `base`, `-2`, `-3` suffixes with sequences 1–3; creates missing history root; existing dirs/markers untouched | module absent |
| 9 | `builds a manifest with the required reproducible facts` | manifest includes git SHA/sha7/branch/dirty/tag/date/run id suffix/engine/OS/platform/Node/Playwright/matrix/reports hashes/capture state-viewport-scheme-media-actions-repro-png hash; invalid SHA throws | module absent |
| 10 | `reads/writes latest.json and updates it only after a successful finalize` | pointer round-trips/resilient to corrupt JSON; `finalizeGalleryRun` writes manifest + index then latest; a failed index write leaves the previous `latest.json` byte-identical | module absent |
| 11 | `selects the previous distinct same-engine/OS run and excludes current` | pure selection and history scan pick the most recent same engine/OS/platform run that is not the current run, including same-date/same-sha base vs `-2` suffix; skips other engines/OS/platforms/malformed manifests; null when none | module absent |
| 12 | `renders self-contained escaped latest-vs-previous HTML with relative PNGs` | inline CSS, no script/link/network/absolute links; escaped tag/title/repro; latest and previous relative PNG links (`../<prev-run>/...`), diff link, state/viewport/scheme/tag/report hashes/repro present | module absent |
| 13 | `degrades cleanly without a previous run or matching previous captures` | latest-only gallery with no `../` or `diffs/`; missing previous capture leaves latest intact without a broken previous link | module absent |
| 14 | `accepts same-engine/OS/platform pairs including same-sha runs and rejects mismatches` | same engine/OS/platform accepted; engine/OS/platform mismatch throws clear error | module absent |
| 15 | `summarizes changed pixels, percentage and bounding box with bounds checks` | 0 and changed totals/percent/bbox; rejects zero/negative dimensions, negative/excess/NaN changed pixels | module absent |
| 16 | `parses tag/compare/help options and rejects invalid arguments` | `[]`, `--tag`/`--tag=`, `--compare`/`--compare=`, `--help`/`-h`; missing/empty/option-like values and unknown/positional args throw | module absent |
| 17 | `fails clearly when the built CLI is missing and never auto-builds` | missing path or directory at `dist/cli.js` throws an error containing `npm run build`/`cli.js` without creating `dist`; existing file returns path | module absent |
| 18 | `prints help and usage without touching history` | `node scripts/visual-gallery.mjs --help` exits 0 printing `visual:gallery`, `--tag`, `--compare`, help/usage; no `.tmp/visual-history` change; `GALLERY_USAGE` matches | script missing (`node` exits non-zero module-not-found) |
| 19 | `rejects invalid CLI arguments without creating history output` | `--bogus`, missing `--tag`, missing `--compare`, positional argument exit non-zero with clear message; no history output | script missing, output is module-not-found rather than unknown-argument message |

## Implementer touchpoints

- `scripts/visual-gallery.mjs` (new): implement the single script with a
  main guard (`import.meta.url` vs CLI entry) and export exactly the helpers
  declared in `scripts/visual-gallery.d.mts`:
  `VISUAL_HISTORY_DIR`, `VISUAL_MATRIX_VERSION`, `VISUAL_MATRIX_DESCRIPTION`,
  `GALLERY_USAGE`, `VISUAL_MATRIX`, `escapeHtml`, `sanitizeTag`, `sha256Hex`,
  `formatLocalDate`, `normalizeSha7`, `baseRunDirName`, `nextRunDirName`,
  `allocateRunDirectory`, `buildManifest`, `readLatestPointer`,
  `writeLatestPointer`, `finalizeGalleryRun`, `selectPreviousRun`,
  `findPreviousRun`, `validateComparePair`, `summarizeDiff`,
  `parseGalleryArgs`, `assertBuiltCli`, `renderGalleryHtml`.
- Main entry order: parse args/help (no side effects on history); call
  `assertBuiltCli` on repo `dist/cli.js` before allocating/writing anything
  (clear build-first error, no auto-build); allocate unique run dir via
  `allocateRunDirectory`; generate reports/inputs in OS temp via built
  `dist/cli.js`; capture with existing `playwright` Chromium; validate/compare
  only when `--compare` is explicit; write manifest/index and update
  `latest.json` last through `finalizeGalleryRun`; clean temp reports/inputs.
- `package.json`: add only `"visual:gallery": "node scripts/visual-gallery.mjs"`;
  no dependency, `files` or gate script changes.
- `scripts/visual-gallery.d.mts`: keep the exported contract (replace stub
  only with equivalent/stronger declarations matching the implementation).
- `docs/agents/visual-history.md` (new) plus links in `CONTRIBUTING.md` and
  `docs/README.md` per the pinned workflow content.
- `tsdown`/`knip` unchanged: script is dev tooling, not bundled; no new
  dependency (`playwright` + Node built-ins only; canvas diff runs in a
  Playwright Chromium page).

## Notes and ambiguities

- **Export surface is the contract:** helper names/signatures in
  `scripts/visual-gallery.d.mts` are imported by the tests; implementers may
  add internal helpers, but keep these exports and their return shapes.
  `VISUAL_MATRIX` is a constant object; repeated fresh Node imports must
  serialize identically (no current time/random values).
- **Matrix shape:** reports carry `id`, `category`, `title`, `inputs` (POSIX
  repo-relative fixture paths), `args` (e.g. `--static`) and for the baseline
  category `baselineInputs` (old/current pair, tracked or deterministic temp
  derivation described by the spec; tests only require non-empty distinct pair
  for baseline, while demo/empty-statuses/tag/failed-log/static inputs must be
  tracked fixtures that exist). Required capture state names are the
  `VisualState` union: `default`, `failed-off`, `preset`, `search-hit`,
  `search-no-match`, `baseline-fixed`, `dark`, `mobile-390`,
  `mobile-320-zoom`, `details`, `lightbox`, `print`, `static`. Tests require
  demo captures for all demo states (default 1440×900 light, failed-off,
  preset, search hit/no-match, dark, details, lightbox), baseline captures for
  default new-failure + `baseline-fixed`, a static-report capture, a 390×844
  capture, a 320×700 capture whose actions/repro mention zoom/32px/font-size,
  a print-media capture, and non-empty `actions`/`repro` with meaningful
  state wording/selectors. Extra captures are allowed; every report needs at
  least one capture and capture ids/PNG paths must be unique.
- **Manifest shape:** `buildManifest` computes `sha7` via `normalizeSha7`,
  local `date`, sanitized `tag`, sets `schemaVersion: 1`, and preserves
  `reports`/`captures` typed shapes. `reports[].inputs` hold fixture path +
  SHA-256 + bytes; `reports[].output` holds the generated report relative
  path/SHA-256/bytes; captures extend the matrix capture with `pngSha256` and
  `pngBytes`. `runSuffix` is `null` for the base run or `"-2"`, `"-3"`, ...
  (leading dash, matching directory suffix); `runDir` is a repo-relative POSIX
  path under `.tmp/visual-history/`. Invalid SHA/date must throw.
- **Run dir allocation:** `allocateRunDirectory` creates the history root if
  absent and uses exclusive creation/retry semantics so existing same-date/sha
  directories and files are never overwritten. `suffix` is `null`/`"-2"`/...,
  `sequence` is 1-based; `runDir` is the created absolute path.
- **Latest pointer/failure semantics:** `readLatestPointer` returns `null` for
  missing or corrupt/invalid `latest.json`; `writeLatestPointer` writes the
  pointer fields atomically/durably enough that a prior pointer survives a
  failed `finalizeGalleryRun`. The failure test makes `<runDir>/index.html` a
  directory so the index write fails; only the previous `latest.json` content
  is pinned (a partially written manifest before the failure is acceptable).
  The finalize order must write manifest and index before latest.
- **Previous selection:** selection is by same `engine`, `os`, `platform`,
  excluding `current.runDir`, choosing the newest `createdAt` (history scan
  reads `<historyRoot>/<runName>/manifest.json`, skips malformed/manifest-less
  entries and non-directories; it may also use the pointer but must still find
  the distinct same-date/same-sha previous run). Ties are not tested.
- **Gallery HTML:** previous PNGs are linked relative from the current run
  dir as `../<previous.runName>/<capture.png>`; current captures as
  `<capture.png>`; compare diff images use `diffPng` relative to the current
  run dir. No `<script>`, `<link>`, external URLs, `@import`, absolute/file
  paths. Tag/title/repro text must be HTML-escaped with `&#39;` for apostrophe
  like existing `escapeHtml`; report hashes (at least a distinctive prefix) and
  state/viewport/color-scheme metadata are shown for latest and previous.
  Missing previous or a missing previous capture must not emit a broken
  previous link or crash; no-compare output must not contain `diffs/`.
- **Compare/diff:** `validateComparePair` is called with current/previous
  manifests and throws engine/OS/platform mismatch messages; same-sha/same-
  date runs with distinct run dirs are accepted. `summarizeDiff` returns
  `{ width, height, totalPixels, changedPixels, changedPercent, bbox }`,
  validates positive dimensions and `0 <= changedPixels <= totalPixels`
  (finite), and `changedPercent` precision is not pinned beyond approximate
  (`toBeCloseTo`). Actual canvas diff writing (`diff.png`/`diff.json`) is part
  of the explicit `--compare` browser path covered by the S27 manual smoke
  evidence and review, not by default Vitest.
- **CLI args:** `parseGalleryArgs` returns `{ help, tag, compare }`; supports
  `--tag value`, `--tag=value`, `--compare value`, `--compare=value`, `--help`
  and `-h`; unknown/positional args throw an error containing `Unknown
  argument`; missing/empty/option-like (`--`-prefixed) values for `--tag` /
  `--compare` throw mentioning the flag; a whitespace-only tag is invalid;
  parsed tag is sanitized/trimmed. `GALLERY_USAGE` is printed by `--help` and
  contains `npm run visual:gallery`, `--tag`, `--compare`, help/usage. Help
  and argument errors must exit non-zero/zero as appropriate without creating
  `.tmp/visual-history` output.
- **Built CLI guard:** `assertBuiltCli(cliPath)` is synchronous, returns the
  path when it is a file, and throws an error mentioning `npm run build` and
  `cli.js` when missing or a directory, without creating/auto-building `dist`.
  Main must call it before creating run output.
- **Matrix determinism and scope:** matrix/report content must not embed
  timestamps/random values; manifest timestamps come from the run. The suite
  makes no tracked artifacts; temporary directories use OS temp/mkdtemp and
  cleanup. Implementer must still run the bounded manual smoke once on the dev
  host and record manifest keys, PNG count/width, ignored run dir and clean
  `git status` in `s27-evidence.md`, then run `npm run check`, `hygiene`,
  `build`, `package:check` and strict OpenSpec. Test filename chosen is
  `test/visual-gallery-s27.test.ts` (focused equivalent allowed by design).
- **Static `--check` note:** full `npm run check` is intentionally not claimed
  green in this Red slice because the new unit tests fail until 28.2 lands;
  the two guard tests that should pass already pass, and the new files are
  type/lint/format clean.
