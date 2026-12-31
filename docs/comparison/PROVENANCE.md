# Comparison raster provenance

All 13 `new-shell-*.png` images and `tolkira-report.png` were regenerated on
2026-12-31 from the 0.10.0 release candidate build on HEAD `55b9da4` plus the
version bump, docs and OpenSpec archive. The `new-shell-*` file names are
retained as stable links; the images show the compact incident panel, closed
non-screenshot incident text/log disclosures and the 0.10.0 report shell.

- Host: Windows, Chromium via the repository's Playwright dev dependency.
- Viewport: 1440 × 900, device scale factor 1, light colour scheme unless the
  file name says `dark`.
- `*expanded` captures click `Expand all scenarios` before the screenshot and
  use a full-page capture so the expanded rows and the row link are visible;
  the other captures are viewport-only.
- `new-shell-scenario*`: `test/fixtures/legacy/minimal.json`, title `Seed-Test`.
- `new-shell-story*`: `test/fixtures/legacy/happy.json`, title
  `Seed-Test story`; `-analysis` opens the Details tab; `-offline` uses an
  offline browser context.
- `new-shell-group*`: `happy.json`, `unhappy.json` and `minimal.json`, title
  `Seed-Test group`.
- `new-shell-failed*` and `new-shell-dark.png`: `failed.json`, title
  `Seed-Test failed`. `failed.json` carries the only real failed step in these
  fixtures.
- `new-shell-screenshot*` and `tolkira-report.png`:
  `test/fixtures/messages/screenshot.ndjson`, title `Tolkira report`, with its
  inline PNG moved from the passing scenario's step to the failing scenario's
  failed step so the incident panel shows the screenshot as evidence. The base
  fixture itself attaches the image to the passing scenario. Reproduce the
  derived input end to end:

  ```sh
  node -e 'const fs=require("node:fs");const lines=fs.readFileSync("test/fixtures/messages/screenshot.ndjson","utf8").trim().split(/\r?\n/).map((line)=>JSON.parse(line));const failed=lines.find((line)=>line.testStepFinished?.testStepResult?.status==="FAILED").testStepFinished;const attachment=lines.find((line)=>line.attachment).attachment;attachment.testCaseStartedId=failed.testCaseStartedId;attachment.testStepId=failed.testStepId;fs.writeFileSync("screenshot-failed.ndjson",lines.map((line)=>JSON.stringify(line)).join("\n")+"\n")'
  node dist/cli.js screenshot-failed.ndjson --out report.html \
    --title "Tolkira report"
  ```

- `tolkira-report.png` is the byte-identical viewport capture of
  `new-shell-screenshot.png` and is the README release hero image.

## Reproducing the rasters

1. Run `npm run build`. Copy the four legacy fixtures into a clean temporary
   folder and generate `screenshot-failed.ndjson` there with the derivation
   command above.
2. Generate each report with the built CLI from that folder, passing the fixture
   files listed for the image and the matching `--title`:
   `node <repo>/dist/cli.js <inputs> --out <report>.html --title "<title>"`.
   For the group image pass `happy.json`, `unhappy.json` and `minimal.json`
   together.
3. Open each report file URL in Playwright Chromium with
   `viewport: { width: 1440, height: 900 }`, `deviceScaleFactor: 1` and
   `colorScheme: 'light'`; use `colorScheme: 'dark'` for `new-shell-dark.png`
   and an offline browser context for `new-shell-story-offline.png`. Wait for
   load and fonts, click `Details` for `new-shell-story-analysis.png`, click
   `Expand all scenarios` for `*expanded`, then capture with `fullPage: true`
   for `*expanded` and viewport-only otherwise.
4. Copy `new-shell-screenshot.png` byte-for-byte to `tolkira-report.png`.

The `old-*.png` images are the unchanged `cucumber-html-reporter@7.2.0`
captures from the 0.6.0 comparison and were not regenerated.
