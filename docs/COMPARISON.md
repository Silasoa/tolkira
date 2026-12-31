# Seed-Test report comparison

This is a visual and functional comparison between the older
`cucumber-html-reporter@7.2.0` (bootstrap theme) and Tolkira, using the Seed-Test
report options and equivalent scenario, story and group inputs.

**Scope (verified 2026-12-31 for the current `0.10` shell with compact incident
panel).** This page compares the report shell and migration content only;
`--static`, history and `--baseline` are not compared here (see
[`README.md`](../README.md), [`CI.md`](CI.md) and
[`AGENT-INTERFACE.md`](AGENT-INTERFACE.md)).

## Method

- Seed-Test source: [`adessoSE/Seed-Test`](https://github.com/adessoSE/Seed-Test)
  v1.8.1.
- Report options copied from `backend/src/helpers/reporting.ts`: metadata
  `App Version`, `Test Environment`, `Parallel`, `Executed`; the same report
  titles are used.
- The Seed-Test application itself needs MongoDB, a browser runner and its full
  stack. The comparison therefore exercises the same three report modes with
  equivalent Cucumber inputs: one scenario (`minimal`), one story (`happy`) and
  a group (`happy` + `unhappy` + `minimal`).
- Old reporter: `cucumber-html-reporter@7.2.0`, `theme: bootstrap`.
- Tolkira: `0.10` release shell, simple report shell, no external assets; the
  scope note above applies. Raster provenance is in
  [`comparison/PROVENANCE.md`](comparison/PROVENANCE.md).

## Screenshots

All Tolkira images show the current shell; `old-*.png` remain the unchanged
7.2.0 reference. All images are in [`docs/comparison/`](comparison/).

| Mode | Old reporter | Tolkira |
| --- | --- | --- |
| Scenario, expanded | [`old-scenario-expanded.png`](comparison/old-scenario-expanded.png) | [`new-shell-scenario-expanded.png`](comparison/new-shell-scenario-expanded.png) |
| Story, expanded | [`old-story-expanded.png`](comparison/old-story-expanded.png) | [`new-shell-story-expanded.png`](comparison/new-shell-story-expanded.png) |
| Group, expanded | [`old-group-expanded.png`](comparison/old-group-expanded.png) | [`new-shell-group-expanded.png`](comparison/new-shell-group-expanded.png) |
| Failed story, expanded | [`old-failed-expanded.png`](comparison/old-failed-expanded.png) | [`new-shell-failed-expanded.png`](comparison/new-shell-failed-expanded.png) |
| Screenshot attachment (incident panel) | [`old-screenshot-expanded.png`](comparison/old-screenshot-expanded.png) | [`new-shell-screenshot-expanded.png`](comparison/new-shell-screenshot-expanded.png) |
| Offline, story | [`old-story-offline.png`](comparison/old-story-offline.png) | [`new-shell-story-offline.png`](comparison/new-shell-story-offline.png) |

## What works

- Scenario, story and group inputs all render one report.
- Legacy cucumber-js JSON is accepted directly; Messages is accepted too.
- Screenshots survive inline and open in the lightbox in scripted reports;
  non-screenshot incident text/JSON/log attachments start collapsed and open on
  click, `Expand all` or in the static/print forms.
- Failed steps show the assertion message; pending, undefined and skipped
  statuses are visible.
- Search, status filters, tags, doc strings, data tables, hooks and metadata are
  rendered.
- `Expand all` / `Collapse all` provide the same quick navigation as the old
  reporter.
- The report is fully offline. The old bootstrap report loads Bootstrap,
  jQuery, Moment and Google Charts from CDNs and loses its layout and charts
  offline.
- Tolkira's shell is server-rendered; it does not embed React or the upstream
  formatter.

## Sizes and performance

- Old story report: about 100 kB, but with four remote dependencies.
- Tolkira story report: one HTML file with CSS and script inline and no
  network dependency. The stylesheet source is 53,300 B; every report embeds
  its 46,394 B minified form.
- Tolkira stress run (`npm run stress -- <count>`):
  - 1,000 scenarios / 3,000 steps: about 0.22 s, 1.4 MB HTML.
  - 5,000 scenarios / 15,000 steps: about 0.42 s, 6.9 MB HTML.
- Large-report benchmark (`npm run bench:report`; 2026-12-18 Windows/PowerShell
  reference host, Node v26.15.1, 1 warmup + 5 runs, Chromium 159.0.8154.6):
  the buffered chunk renderer keeps report bytes byte-identical to the
  single-string renderer and replaces its peak RSS copy stack with one retained
  chunk buffer (not true streaming). Medians on commit `1aac2c9` (baselines:
  approved-target protocol baseline `d7e3f11`; `--baseline` evaluation
  re-capture `eee6e6d`, so recorded baseline medians are 307.1/308.2/452.6/494.5
  MiB):
  - 5,000 Messages: 571.9 ms generation, 213.0 MiB peak RSS (baseline 307.1
    MiB), 10,825,253 B report, 1,546.5 ms browser load.
  - 5,000 legacy: 552.7 ms, 217.6 MiB (baseline 308.2 MiB), 10,800,062 B,
    1,538.6 ms.
  - 10,000 Messages: 943.1 ms, 312.3 MiB (baseline 452.6 MiB), 21,566,892 B,
    4,461.9 ms.
  - 10,000 legacy: 921.8 ms, 310.1 MiB (baseline 494.5 MiB), 21,515,709 B,
    4,468.9 ms.
  All approved targets pass with identical report SHA-256 values and zero
  external requests. Browser load is a no-regression ceiling because the HTML
  bytes stay identical; complete load remains slower than the official
  formatter's historical measurement, while FCP stays early and JS heap stays
  small. See [`research/performance-2026-12.md`](research/performance-2026-12.md).
- The 10 MB warning is expected for very large groups; external attachments
  remain a follow-up.

## cucumber-html-reporter issue themes

The old reporter's open issues were used as a checklist. Covered by Tolkira
today:

- offline styles and CDN dependencies (fixed: hashed inline assets);
- `<`/`>` and HTML escaping in names, tags, doc strings and errors;
- NDJSON/Messages input and merged groups;
- screenshots inline, multiple attachments, short generated file names;
- total duration, summary counts, tags, data tables and search;
- large inputs (100 MB total cap, attachment caps, 1k/5k stress runs);
- report size warnings and a single-file artifact;
- custom title, metadata, logo and accent;
- passing and failing after-hooks are mapped as test steps;
- skipped, pending, undefined and ambiguous statuses.

Still open or intentionally deferred:

- themes (`bootstrap`, `hierarchy`, `foundation`, `simple`) and column layouts;
- per-scenario absolute timestamps (relative time remains);
- legacy outline `examples` reconstruction;
- Rule structure from legacy JSON (the format does not carry it; Messages
  reports show Rule names);
- hide/show hooks and feature-level embeddings;
- external screenshot directories and lazy loading of external image files;
- full Seed-Test stack with MongoDB and live browser execution.

## Remaining parity gaps

- Old themes: `bootstrap`, `hierarchy`, `foundation`, `simple`. Tolkira has one
  accessible modern theme with an accent colour and logo.
- External screenshot directories (`storeScreenshots`) and lazy loading of
  external image files are not implemented; Tolkira stays single-file. Scenario
  thumbnails already use `loading="lazy"`.
- Column layout and feature-vs-scenario header counts are not configurable.
- Relative time is shown; per-scenario absolute timestamps are not configurable.
- Legacy outline `examples` are expanded rows, not reconstructed.
- Rule structure from legacy JSON is not available in that format; Messages
  reports show the Rule name.
- The full Seed-Test stack (MongoDB, browser execution and issue-tracker
  comments) was not run for this comparison.
