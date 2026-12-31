# Spec Delta

## ADDED Requirements

### Requirement: Pin tagged PDF declarations and parity surfaces

Relative to the measured pre-change baseline, `tagged-pdf` SHALL change only expected declaration surfaces, declaration manifest, measured bundle baselines/ceilings (+2% rule), help/bare-usage text, docs and tests. Public declarations, counts, report/assets, default outputs and capabilities bytes/SHA SHALL stay equal; `npm run parity:update` SHALL keep `0.9.0`/`2b57000` tokens, re-label on the landed sibling baseline, and no pin, guard or dependency SHALL be weakened.

#### Scenario: Changed and unchanged surfaces

- **WHEN** build outputs before and after the change are compared on the measured pre-change baseline after the preceding landed 0.11.0 PDF siblings
- **THEN** only expected declaration hashes (`dist/pdf.d.ts`, measured CLI declarations), the declaration manifest hash, measured `dist/cli.js`/`dist/index.js` bundle baselines/ceilings and the `tagged-pdf` baseline label differ
- **AND** `dist/index.d.ts`, compat `.d.ts`/`.d.cts`, declaration/dist/tarball counts, report hash, `REPORT_CSS`/`CLIENT_SCRIPT`/`BASELINE_CSS`/`BASELINE_SCRIPT` pins, JSON summary, CI, email, default `renderPdf` print options/fake-engine bytes, history, manifest, index and capabilities bytes/SHA stay equal to the measured baseline
- **AND** `--help` and bare usage are re-pinned to measured new bytes while `--capabilities` and `--version` keep measured baseline pins; landed sibling PDF flag/help lines and options remain present
- **AND** `package.json`, `package-lock.json`, `THIRD-PARTY-NOTICES.md` and package files are unchanged with no new dependency, source root file or tarball entry

#### Scenario: Guarded parity update and line-neutral pin

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=tagged-pdf over <current landed sibling baseline> keeping 0.9.0 baseline 2b57000"` runs through npm (never direct on Windows)
- **THEN** the pre-update hashes/counts/baseline label are recorded; if a sibling landed first the baseline label is re-labeled/re-pinned on that landed baseline, and the `parity.json` diff is inspected to confirm only expected declaration/bundle/help-driven measured changes
- **AND** `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts` and `test/tooling/report-surfaces.test.ts` are updated only where measured values changed; `test/report/display-uri-hardening-s9.test.ts` is at its 2069/2069 `overLimit` ceiling, so pin updates stay line-neutral and never add lines
- **AND** no pin, guard or ceiling is dropped, skipped or loosened

#### Scenario: Pre-implementation and pre-archive sibling rebase

- **WHEN** this change is implemented or reviewed for archive after `pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning` and `pdf-os-sandbox` landed in the canonical order
- **THEN** its MODIFIED requirement blocks, docs/help text and parity pins are rebased on the current main specs, docs and parity fixture, preserving every landed sibling option (`paper`, `footer`, advisory PDF size warning, `chromiumSandbox`) and resolved B status (B-022, B-028, B-029, B-030)
- **AND** stale "custom paper unsupported"/"only deviations" claims are removed; the delta never drops a landed sibling option/status and single-writer/sequential ownership is respected
- **AND** a delta that drops a landed sibling option blocks archive

#### Scenario: Declaration and docs guard alignment

- **WHEN** declaration and documentation tests run
- **THEN** `test/pdf/pdf-tagged.test.ts`, `test/cli/pdf-tagged-cli.test.ts` and `test/docs/pdf-tagged-docs.test.ts` assert `PdfOptions.tagged?: boolean`, the CLI option/plan field, forwarding, the short help line, the full docs non-claims in `docs/PDF.md`/`docs/LIMITATIONS.md`/`docs/AGENT-INTERFACE.md`, packed `llms.txt` PDF index/rules sections (locate by content/tokens or recompute after sibling edits) with `--pdf-tagged`/best-effort/no-compliance/larger-PDF limits, and removal of stale B-027 absence claims without losing landed sibling documentation
- **AND** `test/tooling/package-pdf.test.ts` stays unchanged (its existing peer-type-free `dist/index.d.ts` `renderPdf` check still passes because `PdfOptions` is re-exported by name)
- **AND** `docs/AGENT-INTERFACE.md`'s capabilities JSON block stays byte-equal to live `capabilitiesJson()` and no capability output gains a tagged token
- **AND** current-doc checks cover the canonical surfaces touched by this change (README.md, llms.txt, docs/README.md, docs/AGENT-SNIPPET.md, docs/PDF.md, docs/AGENT-INTERFACE.md, docs/LIMITATIONS.md, docs/PRODUCT.md, docs/ARCHITECTURE.md, DESIGN.md, docs/BACKLOG.md, docs/DROP-IN-VALIDATION.md, docs/adr/0007-optional-pdf-engine.md, GLOSSARY.md) and exclude historical `docs/CHANGELOG.md` sections and `docs/research/**`; pinned facts stay intact
