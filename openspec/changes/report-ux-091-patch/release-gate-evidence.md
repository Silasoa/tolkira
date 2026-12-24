# 0.9.1 full local gate evidence (task 8.4)

Date: 2026-12-24
Candidate commit: `1491282649a75422b46f81328ca11f9aef6c8b0d` (clean working tree,
no `v0.9.1` tag created, no push of release commit before 8.5 review).

## Local gate runs (foreground, coordinator)

- `npm run hygiene`: **PASS** (checked 1,201 tracked files and 986 commits, 0 findings).
- `npm run check` (verified on `1491282` by Slice D implementer and re-verified in
  slice B/C runs on identical source bytes): **PASS** (exit 0) —
  `i18n:check` 24/24, typecheck, oxlint (`--max-warnings=0`), knip (only the 2
  pre-existing config hints), `format:check` (365 files), `build` and Vitest
  coverage: **197 test files passed, 4,201 passed / 64 skipped / 0 failed
  (4,265 total)**; coverage statements 96.5 %, branches 92 %, functions 97.34 %,
  lines 97.54 %.
- `npm run test:e2e` on `1491282` (coordinator run, Playwright 1.66.1 browsers,
  Chromium, Firefox and WebKit across viewports 320 / 390 / 768 / 1024 / 1440 px
  plus 320 px at 200 % text zoom): **PASS** (exit 0) — **850 passed, 20 skipped,
  0 failed (870 total)**, wall time **3.5 min** (comparable to the 0.9.0 baseline
  of ~3.2–3.5 min on the same machine; no >20 % regression). WebKit
  `falls back above the ANSI byte boundary` completed in 58.5 s under its
  WebKit-only 120 s timeout with all assertions unchanged.
- `npm run package:check`: **PASS** (exit 0) — `tolkira v0.9.1`, **97 tarball
  entries**, **0 `.map` files**, publint `All good!`, `@arethetypeswrong/cli`
  green on node16 CJS/ESM and bundler resolutions.
- `npm run build` + `npm run release:housekeeping`: **PASS** (exit 0) —
  `release:housekeeping: tarball: 97 entries, 417961 bytes; tracked files: 1201`,
  `release:housekeeping: ok`. Tarball growth vs published 0.9.0 baseline
  (416,596 B) is **+0.33 %** (+1,365 B), far below the 10 % limit.
- OpenSpec strict validation: `npx openspec validate report-ux-091-patch
  --strict` **PASS** (`Change 'report-ux-091-patch' is valid`, 0 warnings).
- `git tag -l v0.9.1`: empty (no tag exists).
- `git status --short` after gate runs: clean (no untracked scratch files).

## Scope audit (`git diff 33e5bb2..HEAD` — 62 files)

- `AGENTS.md` has **0 changes** (no file-size ratchet, no folder restructure
  rules mixed in). No files moved in `src/` or `test/` (all changes are in-place
  edits to existing files; no new source folders).
- Production `src/` / `scripts/` changes are strictly confined to:
  - `src/render/report-client.ts` (client-only D1/D3/D4/D5 UX fixes;
    `CLIENT_SCRIPT` 17,492 B, SHA-256 `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604`),
  - `scripts/baseline-client.ts` (D2 `?change=` awareness; `BASELINE_SCRIPT`
    3,353 B),
  - generated `src/render/client-bundle.ts` (regenerated via `npm run assets`),
  - `src/i18n/locales/de.json`, `src/i18n/locales/en.json` and generated
    `src/i18n/catalogs.ts` (German `report.slowestNote` ICU plural only),
  - `src/pdf.ts` (`playwright-core@^1.65.0` -> `playwright-core@^1.66.0` guidance,
    byte-length neutral),
  - `src/version.ts` (`'0.9.1'`).
- **No server markup, CSS or HTML renderer source changed**:
  `src/render/report.ts`, `scenarios.ts`, `incident.ts`, `details.ts`,
  `triage.ts`, `steps.ts`, `chunks.ts` and `styles.ts` are all unchanged.
- Byte-identity proofs:
  - `--static` render of `test/fixtures/legacy/minimal.json` is byte-identical to
    the pre-change baseline captured before Slice A: 52,738 B, SHA-256
    `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`
    (contains no `<script>` and no version literal).
  - Public entry/compat declarations (`dist/index.d.ts` and compat `.d.ts`/`.d.cts`)
    unchanged (`publicDeclarationHashes` identical to 0.9.0); in
    `declarationHashes` only `dist/version.d.ts` changed (`"0.9.0"` -> `"0.9.1"`
    literal type), reflected in `declarationManifest.sha256`
    (`d94aa702b79ef2dcaad0f8537bf5a31099d3af58d50543b7631f2509cf330192`).
  - Summary JSON, CI text, email and history byte pins unchanged; only manifest
    `tool.version` pin updated to `0.9.1`.
- Packaging:
  - 97 tarball entries (unchanged set of paths), 81 `dist/` files (local `.map`
    files emitted locally as usual, 0 `.map` in tarball), 74 declarations.
  - Bundled runtime dependencies (`@cucumber/tag-expressions`) unchanged;
    `THIRD-PARTY-NOTICES.md` byte-identical. `fast-xml-parser` (`5.12.2` via
    `^5.12.2`) and optional peer `playwright-core` (`1.66.1`) stay external.
