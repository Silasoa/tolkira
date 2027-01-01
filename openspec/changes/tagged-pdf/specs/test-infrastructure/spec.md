# Spec Delta

## ADDED Requirements

### Requirement: Pin tagged PDF declarations and parity surfaces

Relative to the measured pre-change baseline (prep HEAD `1c504ff`; re-measure if the tree changed), `tagged-pdf` SHALL change only expected declarations, manifest, bundle baselines/ceilings (+2% rule), help/bare usage, docs and tests. Public declarations, counts, report/assets, default outputs, landed sibling defaults/pins and capabilities bytes/SHA stay equal; `npm run parity:update` keeps `0.9.0`/`2b57000`, re-labels on the landed baseline, and no pin/guard/dependency is weakened.

#### Scenario: Changed and unchanged surfaces

- **WHEN** build outputs before and after the change are compared on the measured pre-change baseline after the preceding landed 0.11.0 PDF siblings
- **THEN** only expected declaration hashes (`dist/pdf.d.ts`, measured CLI declarations), the declaration manifest hash, measured `dist/cli.js`/`dist/index.js` bundle baselines/ceilings and the `tagged-pdf` baseline label differ
- **AND** `dist/index.d.ts`, compat `.d.ts`/`.d.cts`, declaration/dist/tarball counts (83/90/106 at prep), report hash, `REPORT_CSS`/`CLIENT_SCRIPT`/`BASELINE_CSS`/`BASELINE_SCRIPT` pins, generated catalogs, JSON summary, CI, email, default `renderPdf` print options/fake-engine bytes, history, manifest, index and capabilities bytes/SHA (1,464 B / `fa405b04…` at prep; `reportWarnMb` shared-default prose and landed rejections preserved; schema-1 JSON block in `docs/AGENT-INTERFACE.md` byte-equal) stay equal to the measured baseline
- **AND** `--help` and bare usage are re-pinned to measured new bytes while `--capabilities` and `--version` (7 B / `dc24feb5…` at prep) keep measured baseline pins; landed sibling PDF flag/help lines (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox`), `--max-size` line and options/statuses remain present
- **AND** `package.json`, `package-lock.json`, `THIRD-PARTY-NOTICES.md` and package files are unchanged with no new dependency, source root file or tarball entry

#### Scenario: Guarded parity update and line-neutral pin

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"` (label example at prep baseline; if the landed baseline changes first, use that exact label) runs through npm (never direct on Windows)
- **THEN** the pre-update hashes/counts/baseline label are recorded; the baseline label is re-labeled/re-pinned on the exact landed baseline, and the `parity.json` diff is inspected to confirm only expected declaration/bundle/help-driven measured changes
- **AND** `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`, `test/pdf/pdf-sandbox.test.ts` (append `tagged` after `chromiumSandbox` in `PDF_OPTION_KEYS` in interface order; keep sibling-presence/chromiumSandbox and no size/warning-option assertions intact), `test/pdf/pdf-size-warning-api.test.ts` (measured `dist/pdf.d.ts`/manifest hashes and append `tagged` after `chromiumSandbox` in interface order to `PDF_OPTION_KEYS`, preserving its no size/warning option guard) and `test/tooling/report-surfaces.test.ts` are updated only as required above and for measured values; `test/report/display-uri-hardening-s9.test.ts` is at its 2069/2069 `overLimit` ceiling, so pin updates stay line-neutral and never add lines
- **AND** no pin, guard or ceiling is dropped, skipped or loosened

#### Scenario: Pre-implementation and pre-archive sibling rebase

- **WHEN** this change is implemented or reviewed for archive after `pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning` and `pdf-os-sandbox` have landed in the canonical order (prep rebased at HEAD `1c504ff` and recorded in `baseline-evidence.md`)
- **THEN** its MODIFIED requirement blocks (including `Generate an opt-in PDF`, `Keep the PDF A4 and header-free`, `Keep the PDF API small`, `Expose renderPdf` and `Keep default outputs and opt-in boundaries`), docs/help references and parity pins are rebased on the current main specs, docs and parity fixture, preserving every landed sibling option/behavior (`paper`, `footer` incl. 12 mm inset/literal caveat/narrow facts, shared `--max-size` advisory PDF size warning ordered/English/API-silent/`reportWarnMb` shared prose, `chromiumSandbox` default false/no fallback/verified user namespaces/no SUID helper) and resolved B status (B-022, B-028, B-029, B-030)
- **AND** no stale absence claim for a landed sibling option/status remains and no closed option list is introduced; `--pdf-tagged` joins the additive opt-in inventory alongside `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox` and future additive sibling `email-default-wrap` (no new CLI flag or API option), the delta never drops a landed sibling option/status and single-writer/sequential ownership is respected
- **AND** a delta that drops a landed sibling option blocks archive

#### Scenario: Declaration and docs guard alignment

- **WHEN** declaration and documentation tests run
- **THEN** `test/pdf/pdf-tagged.test.ts`, `test/cli/pdf-tagged-cli.test.ts` and `test/docs/pdf-tagged-docs.test.ts` assert `PdfOptions.tagged?: boolean`, the CLI option/plan field, forwarding, the short help line, the full docs non-claims in `docs/PDF.md`/`docs/LIMITATIONS.md`/`docs/AGENT-INTERFACE.md`, packed `llms.txt` PDF index/rules sections (locate by content/tokens or recompute after sibling edits) with `--pdf-tagged`/best-effort/no-compliance/larger-PDF limits, and removal of stale B-027 absence claims without losing landed sibling documentation
- **AND** `test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-size-warning-api.test.ts` exact-key `PDF_OPTION_KEYS` lists add `tagged` after `chromiumSandbox` in interface order while preserving sibling presence, chromiumSandbox presence, no size/warning-option guards, and the size-warning API declaration/manifest pins; both suites stay green
- **AND** `test/tooling/package-pdf.test.ts` stays unchanged (its existing peer-type-free `dist/index.d.ts` `renderPdf` check still passes because `PdfOptions` is re-exported by name)
- **AND** `docs/AGENT-INTERFACE.md`'s capabilities JSON block stays byte-equal to live `capabilitiesJson()` and no capability output gains a tagged token
- **AND** current-doc checks cover the canonical surfaces touched by this change (README.md, llms.txt, docs/README.md, docs/AGENT-SNIPPET.md, docs/PDF.md, docs/AGENT-INTERFACE.md, docs/LIMITATIONS.md, docs/PRODUCT.md, docs/ARCHITECTURE.md, DESIGN.md, docs/CI.md, docs/COMPATIBILITY.md, docs/BACKLOG.md, docs/DROP-IN-VALIDATION.md, docs/adr/0007-optional-pdf-engine.md, GLOSSARY.md, SECURITY.md) and exclude historical `docs/CHANGELOG.md` sections and `docs/research/**`; pinned facts stay intact, the current B-027 row/PDF-slice paragraph resolve while the historical B-019 record stays, no stale paired-open B-027/B-029 wording remains, and `docs/ARCHITECTURE.md` synopsis/option lists keep `[--pdf-tagged]` after `[--pdf-sandbox]`
