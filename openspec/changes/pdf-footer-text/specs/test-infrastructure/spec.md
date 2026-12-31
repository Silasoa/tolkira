# Spec Delta

## ADDED Requirements

### Requirement: Pin the PDF footer text declarations and parity surfaces

Relative to the measured baseline, this change SHALL change only expected declaration surfaces, manifest hash, bundle baselines/ceilings (+2%), help/usage text and tests/docs. `dist/index.d.ts`, compat declarations, counts, report hash/assets, default outputs and capabilities bytes/SHA SHALL stay equal. `npm run parity:update` SHALL use the coordinator-approved baseline label keeping `0.9.0`/`2b57000` tokens and rebasing on landed siblings; no pin/guard is weakened and no dependency is added.

#### Scenario: Changed and unchanged surfaces

- **WHEN** build outputs before and after the change are compared
- **THEN** only the expected declaration hashes (`dist/pdf.d.ts` declaring
  `footer?: string`, `dist/cli/args.d.ts`, `dist/cli/options.d.ts`,
  `dist/cli/plan.d.ts` or the measured equivalent), the declaration manifest
  hash and measured `dist/cli.js`/`dist/index.js` bundle baselines/ceilings
  differ
- **AND** `dist/index.d.ts` (which re-exports `PdfOptions` by name), compat
  `.d.ts`/`.d.cts`, declaration/dist/tarball counts, report hash,
  `REPORT_CSS`/`CLIENT_SCRIPT` hash pins, JSON summary, CI, email, default
  `renderPdf` print options and deterministic fake-engine bytes (not raw
  Chromium PDF hashes), history, manifest, index and capabilities bytes/SHA
  stay equal to the measured pre-change baseline
- **AND** `--help` and bare usage output are re-pinned to the measured new
  bytes after rebasing on landed sibling help text, while `--capabilities` and
  `--version` keep the measured baseline pins
- **AND** `package.json`, `package-lock.json` and `THIRD-PARTY-NOTICES.md` are
  unchanged and no new dependency, source root file or tarball entry appears

#### Scenario: Guarded parity update

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=<coordinator-approved label>"` (candidate pattern: `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`, rebased on the siblings landed at implementation start) runs through npm
- **THEN** the pre-update hashes and counts are recorded and the
  `test/fixtures/build/parity.json` diff is inspected to confirm only the
  expected declaration/bundle/help-driven measured changes and the baseline
  label
- **AND** `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts` and
  `test/tooling/report-surfaces.test.ts` are updated only where measured values
  changed, and `test/fixtures/build/parity.json` keeps both `2b57000` and
  `0.9.0` in its baseline string plus the coordinator-approved label
- **AND** landed sibling declaration/help/parity pins are preserved by rebasing
  before implementation and archive, and no pin is silently dropped, skipped
  or weakened

#### Scenario: Declaration and docs guard alignment

- **WHEN** the declaration and documentation tests run
- **THEN** `test/tooling/package-pdf.test.ts` and the new PDF footer
  unit/CLI/doc tests assert `PdfOptions.footer?: string` in `dist/pdf.d.ts`,
  the CLI option/plan field, the help line, and the current-state docs listed
  in design D4 (including `docs/PDF.md`, `docs/AGENT-INTERFACE.md` and its
  renderPdf option table, `llms.txt`, `docs/README.md`, `docs/CI.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `README.md`, `docs/AGENT-SNIPPET.md`
  PDF lists, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` where relevant and
  `GLOSSARY.md`)
- **AND** stale custom-footer-not-exposed assertions are scoped to current
  docs only, excluding historical `docs/CHANGELOG.md` sections and
  `docs/research/**`
- **AND** the `docs/AGENT-INTERFACE.md` capabilities JSON block stays
  byte-equal to the live `capabilitiesJson()` and no capability output gains a
  footer token
