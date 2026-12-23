# Visual History Workflow

Local-first visual inspection and before/after history for report-shell,
client and CSS changes. It is developer tooling: it never runs in
`npm run check`, `npm test`, `npm run test:e2e` or CI, and it is not a pixel
gate.

## Build first

The gallery renders reports with the already-built CLI and uses the existing
Playwright Chromium install:

```shell
npm run build
npm run visual:gallery -- --tag <change>
```

The script never auto-builds. If `dist/cli.js` is missing it exits non-zero and
tells you to run `npm run build`; nothing is allocated under
`.tmp/visual-history` before that check.

## Runs, history and latest

Each successful run creates a unique ignored directory under
`.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-<suffix>]/` (local date plus the
first seven characters of `git rev-parse HEAD`). If the base directory already
exists, the next run uses `-2`, `-3`, and so on without overwriting any prior
run. Before/after iterations on the same date and SHA (for example uncommitted
edits) therefore stay distinct.

The run directory contains:

- `manifest.json` — git SHA/sha7, branch, dirty flag, `--tag`, date, unique run
  directory/suffix, engine, OS/platform, Node and Playwright versions, matrix
  version/description, report inputs/args/output SHA-256 and bytes, and each
  capture's state, viewport, color scheme, media, actions/selectors, repro
  steps, PNG path and hashes.
- `index.html` — self-contained latest-vs-previous gallery (inline CSS,
  relative PNG links, escaped manifest/tag text, no network, external fonts,
  scripts or links). The previous run is the most recent distinct run with the
  same engine, OS and platform; without one the gallery shows latest only.
- `captures/*.png` — one viewport screenshot per deterministic matrix capture.
- With explicit `--compare`, `diff.json` plus highlighted `diffs/<capture-id>.png`
  images for changed captures.

A root `.tmp/visual-history/latest.json` pointer records the newest successful
run and is updated only after `manifest.json` and `index.html` are written.
Temporary reports and derived inputs are generated in the OS temp directory and
cleaned up; only gallery outputs stay in the run directory. For the baseline
report, manifest `inputs`/`baselineInputs` hash the tracked source fixtures; the
derived temp JSON/HTML inputs are discarded, so the recorded
`reports/<id>.html` output path/hash refers to a temp report that no longer
exists.

`.tmp/visual-history` is not pruned automatically. Old run directories are safe
to delete manually (keep the newest run if you want it as the previous
comparison); `latest.json` is overwritten by the next run.

## Compare an explicit previous run

```shell
npm run visual:gallery -- --tag <change> --compare <previous-run-dir>
```

`--compare` accepts a path to a previous run directory or a run name under
`.tmp/visual-history` and only runs when passed explicitly. The previous run
must use the same engine, OS and platform (including a same-date/same-sha
previous directory from an uncommitted iteration); a mismatch exits non-zero
with a clear message and writes no diff. Manifest schema and relative capture
paths are validated, and manifest/capture reads stay physically inside the run
directory (path traversal, `runName`/`runDir` mismatches and symlink escapes are
rejected or skipped); invalid explicit `--compare` manifests exit non-zero
before a run directory is allocated. Matching PNGs are diffed on a Playwright
Chromium `<canvas>` with no extra dependency. `diff.json` records changed-pixel
counts, percentage and bounding box per capture; changed pixels are highlighted
in `diffs/<capture-id>.png`. The diff is report-only: there is no threshold,
baselining or auto-commit, and a pixel count never fails the run. Small
same-host antialiasing differences can appear between runs (for example
subpixel text rendering); `--compare` surfaces them as report data rather than
a gate.

## Inspecting results

Inspect `.tmp/visual-history/<run>/manifest.json` and open
`.tmp/visual-history/<run>/index.html` locally. Use the manifest to confirm the
SHA, tag, dirty state, report hashes and capture repro steps; use the gallery
to compare latest and previous captures side by side. The matrix covers demo,
empty-statuses, tag, baseline new-failure/fixed, failed-log and static reports,
with default, failed-off, preset, search hit/no-match, baseline-fixed (the
baseline report's fixed-change filter), dark, mobile 390, mobile 320 at 200%
text, Details, lightbox, print and static states. History scans skip manifests
that fail strict validation.

## Relationship to e2e and CI

Keep `npm run test:e2e` for interaction contracts and cross-engine CI visual
artifacts. The gallery is a local inspection aid with no pass/fail gate and is
not wired into check, e2e or workflow scripts. Everything under
`.tmp/visual-history/` is gitignored: never commit generated PNGs, manifests,
HTML or diff files, and do not treat the history as CI output. Run
`npm run visual:gallery -- --help` for the option summary.
