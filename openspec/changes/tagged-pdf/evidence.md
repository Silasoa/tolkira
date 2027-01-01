# Implementation, docs and pin evidence — tagged-pdf (B-027)

Date: 2027-01-01. Change `tagged-pdf` (backlog **B-027**, tracking issue #52).
Branch `main`; measured pre-change baseline at `1c9cc72` on the landed
`pdf-os-sandbox`/`pdf-size-warning`/`pdf-footer-text`/`pdf-paper-size` tree
(`baseline-evidence.md` is preserved). Implementation slice committed locally
at `96ab9c7`; this docs/pins/evidence slice follows in a local commit. No push,
tag, stage, archive or publish. Tasks 3.1–4.5 are ticked; 5.x/6.x remain open.

## Implementation summary

- `src/pdf.ts`: `PdfOptions.tagged?: boolean` with a short best-effort/off-by-
  default JSDoc; defined non-boolean values reject with
  `Invalid tagged: use true or false.` after landed `chromiumSandbox`
  validation and before engine import/launch; `tagged: true` adds only
  `tagged: true` to `page.pdf` print options (no outline/unknown key, no
  runtime PDF-structure parsing); omitted/`false` adds no key and keeps all
  print options, launch config, templates, wait/route, bytes view, close and
  no-fallback failure behavior unchanged.
- `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`: strict boolean `pdf-tagged`; parse-time value forms
  exit 2 naming the flag; `--pdf-tagged requires --pdf` is checked beside the
  landed PDF flags after the empty-path checks and before reads/writes; plan
  carries `pdfTagged: true` only when enabled; `writePdf` guard includes
  `!tagged` and forwards `{ tagged: true }` only when enabled; every landed
  sibling option/value and post-write PDF size-warning ordering is preserved.
- `src/cli.ts`: one aligned short `--pdf-tagged` help line placed after
  `--pdf-sandbox` and before `--email`; all landed help lines and
  `--max-size <mb>` stay in existing order. `src/cli/capabilities.ts` is
  untouched.
- Primary docs (`docs/PDF.md`, `docs/LIMITATIONS.md`,
  `docs/AGENT-INTERFACE.md`) state the full best-effort scope/non-claims, CLI/API
  contract, validation order, composition, failure/no-fallback and size-warning
  limits; canonical surfaces (`README.md`, packed `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/CI.md`, `docs/COMPATIBILITY.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, ADR 0007,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md` `[Unreleased]`, `docs/I18N.md`) were
  updated; `GLOSSARY.md` and `SECURITY.md` were checked and left unchanged
  (no new shared term/security model). Landed sibling docs/statuses
  (B-022/B-028/B-029/B-030, paper/footer/size-warning/sandbox facts) are
  preserved; B-027 is recorded resolved in the branch and stale absence claims
  are removed. `docs/DROP-IN-VALIDATION.md` host-row evidence and the manual
  reading-order/screen-reader audit remain tasks 5.x.

## Focused test results

- `test/pdf/pdf-tagged.test.ts` + landed PDF API tests (`pdf.test.ts`,
  `pdf-format-s17`, `pdf-header-s18`, `pdf-paper`, `pdf-footer`, `pdf-sandbox`):
  7 files passed, **76 passed**.
- `test/cli/pdf-tagged-cli.test.ts` + landed CLI PDF/execute tests (including
  `cli-execute.test.ts` at 1,503 lines): 10 files passed, **163 passed**.
- Docs/capability/pin suite (`test/docs` + new tagged CLI/PDF/PIN tests):
  34 files passed, **624 passed | 1 skipped (625)**; includes
  `build-parity`, `display-uri-hardening-s9` (2,069 lines), `report-surfaces`,
  `render-characterization`, `package-pdf`, `cli-equivalence`,
  `capabilities`, `pdf-size-warning-api`, `pdf-sandbox`,
  `pdf-tagged-docs`, and all landed sibling docs guards.
- Chromium-only tagged e2e: `npx playwright test test/e2e/pdf-tagged.spec.ts
  --project=chromium --reporter=line` — **4 passed | 1 skipped** (the
  `TOLKIRA_PDF_SANDBOX_E2E=1` gated sandbox composition). Existing Chromium PDF
  specs (`pdf.spec.ts`, `pdf-paper.spec.ts`, `pdf-footer.spec.ts`,
  `pdf-sandbox.spec.ts`): **19 passed | 2 skipped** (existing gated sandbox
  cases).
- `npm run typecheck`, `npm run lint`, `npm run format:check`,
  `git diff --check`: green. `test/e2e/helpers.ts` 521 lines, new tests 612 / 938
  / 970 / 378 lines (within hard budgets).

## Measured CLI surface (built `dist/cli.js`, raw stream bytes)

| Invocation | Exit | Stream | Bytes | SHA-256 | vs baseline |
| --- | ---: | --- | ---: | --- | --- |
| `--help` | 0 | stdout | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` | +130 B (one new line) |
| bare usage (`[]`) | 2 | stderr | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` | +130 B (same usage) |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` | unchanged |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` | unchanged, byte-identical |

`test/cli/cli-equivalence.test.ts` re-pins only the help/bare-usage rows;
`--version` and `--capabilities` keep the measured baseline pins. Capabilities
remain schema-1 byte-identical, free of `pdf-tagged`/`pdfTagged`/`modifiers`,
with `reportWarnMb: 10` shared-default prose, landed rejections and
`--capabilities --pdf-tagged` exit 2.

## Measured bundles, declarations and parity

Parity label:
`tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over
pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
(updated through `npm run parity:update -- "--baseline=..."`; keeps `0.9.0` and
`2b57000`).

| Bundle | Before | After | Ceiling (+2%) | Headroom | Growth |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 516,719 | **517,367** | 527,714 | 10,347 | +648 B / +0.125% |
| `dist/index.js` | 441,094 | **441,299** | 450,124 | 8,825 | +205 B / +0.046% |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,761 | 19,136 | 375 | 0 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 306 | 6 | 0 |

Ceilings are `floor(measured * 1.02)`; no ceiling was raised manually above
the rule. `dist/cli.js` SHA-256
`a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832`;
`dist/index.js` SHA-256
`e3e7540c80bba1d06d606f9cb323317498e165bcd30fd571a252563c1f30b603`.

Counts unchanged: **83** declarations (82 `.d.ts` + 1 `.d.cts`), **90** dist
entries (87 non-map + 3 source maps), **106** tarball entries (19 non-dist).
Declaration manifest SHA-256 changed from `c86b8236…` to
`03fd803840993a52fee6e603494e4c61c10977c1af007c6dcd7bfe379b5ee289`.
Inspectable `parity.json` diff contains only the baseline label, manifest hash,
four changed declaration hashes and the cli/index bundle baselines/ceilings:

- `dist/pdf.d.ts`: 1,449 B, `689d7e5e9e29e6ed8f12dd4f427eb9fdc705cda6f125433df8dfcf2cefe74cf4` (was 1,343 B / `53167a13…`).
- `dist/cli/args.d.ts`: 2,448 B, `6fc162b5695e14761105ab7b67b636bb0e589044056cd6b3d4ed3da3a15e2adc` (was 2,416 B / `0838bb56…`).
- `dist/cli/options.d.ts`: 1,676 B, `98d4cc61851561f3a64e02f268914223fe45fe488900d02a79d6fad08a04de03` (was 1,651 B / `cb7ada56…`).
- `dist/cli/plan.d.ts`: 3,230 B, `dfd6715b5c07280837c6d08e7bf73cab40124f83506d8c8d641ddeae0afec63f` (was 3,121 B / `eacc0585…`).
- `dist/cli/execute.d.ts` stays 403 B / `6b5e1189…`.

Unchanged public/contract pins verified green: `dist/index.d.ts` `1a222efa…`,
compat `.d.ts`/`.d.cts` `cfc76693…`/`eaf9f492…`, report SHA-256 `eba3e404…`,
`REPORT_CSS`/`CLIENT_SCRIPT`/`BASELINE_CSS`/`BASELINE_SCRIPT` and generated
assets (232 keys × 2 locales, 46,394 B CSS, 17,487 B client + 3,353 B baseline),
`dist/display-path.d.ts` prefix `24047463`. `test/report/display-uri-hardening-s9.test.ts`
is line-neutral at 2,069 lines (manifest prefix and cli/index ceiling pins only).
`test/pdf/pdf-size-warning-api.test.ts` re-pins the measured `dist/pdf.d.ts` and
manifest hashes and keeps the additive `tagged` key in `PDF_OPTION_KEYS` and its
no size/warning-option guard. `test/tooling/package-pdf.test.ts` and
`test/tooling/report-surfaces.test.ts` needed no edits.

## Tagged vs untagged fixture measurement (Chromium)

Fixture `test/fixtures/messages/attachments-presentation.ndjson`, title
`Tagged size probe`, `--locale de`, built CLI on the installed Playwright
`1.66.1` / Chromium headless shell `161.0.8219.4` (temporary outputs removed):

- untagged: **111,447 B**, 0 structure markers (`/StructTreeRoot`, `/MarkInfo`,
  `/Marked true`, `/StructParents`, `/ParentTree`, `/StructElem` all 0).
- tagged: **141,442 B** (+29,995 B / **+26.9%**), markers: `/StructTreeRoot` 2,
  `/MarkInfo` 2, `/Marked true` 1, `/StructParents` 4, `/ParentTree` 3,
  `/StructElem` 248.

No size cap or compression was added; the landed advisory `--max-size` warning
fires above the threshold only. The Chromium e2e specs assert markers, page
count, MediaBox, insets, text/image parity, CLI/API parity, composition,
report HTML equality and zero network requests (4 passed | 1 gated skip).

## Packaging and dependency surface

- `npm run package:check`: PASS (`publint` and types green; tarball **106**
  entries).
- `git diff --exit-code -- package.json package-lock.json THIRD-PARTY-NOTICES.md`:
  empty (no dependency/metadata/file change).
- No new source/test root file (new tests live under `test/{pdf,cli,docs,e2e}/`),
  no new dist/tarball entry, `llms.txt` still in `files`, no generated/local
  artifact tracked, `git status` clean except intended docs/pin/evidence edits.
- Playwright's existing optional peer range `^1.65.0 || ^1.66.0` provides
  `tagged`; no new dependency or approval is needed.

## Red-test corrections (non-weakening)

Three Red-test corrections were needed for runtime/lint only; no assertion was
deleted, skipped, loosened or redirected:

1. `test/pdf/pdf-tagged.test.ts`: `expect(Buffer.from(tagged)).toEqual(large)`
   compared a `Buffer` with a plain `Uint8Array` (Vitest type inequality); it
   now compares `Buffer.from(large)` bytes. Byte content and all identity
   assertions (`buffer`/`byteOffset`/`byteLength`) stay intact.
2. `test/e2e/pdf-tagged.spec.ts`: the offline tagged heading assertion used the
   helper's naive `readPdf` text extractor, which inserts spaces between Tj
   runs in tagged PDFs (`T agged offline`); it now uses the spec's existing
   `compact()` whitespace-stripping helper, matching the other heading checks
   in the same spec.
3. `test/e2e/pdf-tagged.spec.ts`: both Promise executors returned
   `server.close(...)` (oxlint `no-promise-executor-return`); braces were added
   without changing the close behavior.

## Open items left for 5.x / coordinator

- Manual reading-order/screen-reader spot-check (5.1), full gate (5.2), PDF
  host row 5.3, blind review batch 5.4–5.5, pre-archive sibling gate 5.6.
- Coordinator updates/archives the tracking issue and change after merge and
  approval; no version bump, tag, stage, archive or publish was performed here.
