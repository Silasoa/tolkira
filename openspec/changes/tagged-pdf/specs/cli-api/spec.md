# Spec Delta

## ADDED Requirements

### Requirement: Add the tagged PDF option

The CLI SHALL accept `--pdf-tagged` as an off-by-default boolean requiring `--pdf`; invalid values, missing `--pdf` or `--capabilities` SHALL exit 2 before reads/writes. Enabled, it SHALL pass `tagged: true` to `renderPdf`; off/unset SHALL omit it and keep default options/bytes and other outputs unchanged, preserving landed sibling options/statuses. `--help` SHALL list it shortly after landed sibling flags; `--capabilities` SHALL stay schema-1 byte-identical without enumerating it.

#### Scenario: Flag validation

- **WHEN** `--pdf-tagged` is used without `--pdf` (with no other output, `--out`, `--json`, `--ci github`, `--ci markdown --ci-out`, `--email`, `--manifest`, `--index` or `--history`)
- **THEN** the CLI exits 2, writes nothing and names `--pdf-tagged` and `--pdf`
- **WHEN** `--pdf-tagged=false`, `--pdf-tagged=true`, `--pdf-tagged=1` or `--pdf-tagged=` is used
- **THEN** the CLI exits 2 naming `--pdf-tagged`, not an unknown option, and writes nothing
- **WHEN** a broken input, existing report/PDF paths and `--pdf-tagged` without `--pdf` are combined
- **THEN** the CLI exits 2 before reading the input or replacing the existing files, with no parse error
- **WHEN** `--pdf '' --pdf-tagged` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--pdf`
- **AND** landed sibling validation/rejections stay intact (`--pdf-paper`/`--pdf-format` conflict and require `--pdf`, `--pdf-footer` missing-value/empty-as-off/require `--pdf`, `--pdf-sandbox` value-form/require `--pdf`, `--capabilities --pdf-paper`/`--pdf-footer x`/`=`/`--pdf-sandbox`/`--max-size 5`); `--pdf-tagged` is a modifier and does not satisfy the at-least-one-output rule

#### Scenario: Flag composes with landed PDF options and outputs

- **WHEN** `--pdf run.pdf --pdf-tagged` runs alone or with any valid combination of `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index`, `--locale`, `--pdf-format` or `--pdf-paper` (mutually exclusive; never both; 30–5000 mm/two decimals, orientation follows width × height, narrow 30 mm = 6 mm content box), `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer` (literal sanitized/escaped/capped text with literal caller-text caveat/no path redaction, centered alone and 12 mm-inset combined row with page numbers, long/wide/narrow wrapping/clipping accepted limit), `--pdf-sandbox` (off by default; opt-in OS sandbox launch once with no silent fallback, root/container limits, verified non-root user namespaces/permitting policy, no SUID helper shipped/documented as available, Windows/macOS OS sandbox) or `--pdf-timeout`
- **THEN** `renderPdf` receives `{ tagged: true }` together with the other enabled PDF options; `--pdf-tagged` alone forwards `{ tagged: true }` (not `undefined`) and composes with landed sibling options without changing them, their defaults, validation or the 12 mm `@page` insets
- **AND** the tagged PDF is written; report HTML, JSON summary, CI text, email, history, manifest and index bytes equal the same run without `--pdf-tagged`
- **AND** a larger tagged PDF triggers the shared landed advisory `--max-size` PDF warning (default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB, plain English in every locale) on a successful CLI write, emitted post-write after the report HTML warning and before the skipped-attachment warning; email/history failure suppresses it and later `--ci-out`/index/manifest failure occurs after it; there is no new cap, abort, compression, streaming, fallback or API warning, `renderPdf` stays silent, and raising `--max-size` silences both warnings
- **AND** stdout confirmation or machine stdout behaves as before (no new confirmation line; the PDF line is printed only when stdout is free)
- **WHEN** `--pdf run.pdf` runs without `--pdf-tagged`
- **THEN** `renderPdf` receives exactly the previous options with no `tagged` property, preserving landed sibling options/keys
- **AND** default PDF options, behavior and deterministic fake/mocked engine bytes stay unchanged

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-tagged` after the landed sibling PDF flag lines (`--pdf-sandbox` last), states that it is off by default and needs `--pdf`, and describes Chromium best-effort tagged structure with no compliance claim
- **AND** the full documentation non-claim list is not required in the short help line; every landed sibling help line (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox`) and the `--max-size <mb>` line stay intact in existing order
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and values as the measured pre-change baseline (1,464 B / `fa405b04…` at prep), under 4,096 bytes and deterministic; its JSON block in `docs/AGENT-INTERFACE.md` stays byte-equal and `defaults.reportWarnMb: 10` stays documented as the shared default for report HTML and PDF warnings
- **AND** no `--pdf-tagged`/`pdfTagged` string and no `modifiers` field appears; landed rejections stay
- **WHEN** `--capabilities --pdf-tagged` is used
- **THEN** the CLI exits 2 with the `--capabilities takes no input and no other option` message while `--capabilities --pdf-paper`, `--pdf-footer x`/`=`, `--pdf-sandbox` and `--max-size 5` keep rejecting with the same message
- **AND** `--help --pdf-tagged` and `--version --pdf-tagged` keep their precedence, and `--version` stays 7 B / `dc24feb5…`

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--out`, `--pdf`, `--json`, `--ci github`, `--ci azure`, `--ci generic`, `--ci markdown`, `--email`, `--history`, `--manifest`, `--index` and report/PDF API calls without `--pdf-tagged`
- **THEN** default report HTML, JSON summary, CI, email, history, manifest, index, capabilities and `renderPdf` print options/fake-engine bytes equal the measured pre-change baseline at implementation start; real Chromium default output is compared by shape, markers, page count, MediaBox, text and images
- **AND** no `tagged` property, `pdf-tagged` capabilities entry, tagged structure marker, custom-paper/footer-text/sandbox/size-warning behavior regression or landed sibling pin loss appears in default outputs; landed sibling defaults and resolved statuses (B-022/B-028/B-029/B-030) stay preserved
- **AND** the additive opt-in boundaries in the MODIFIED `Keep default outputs and opt-in boundaries` block below remain true

## MODIFIED Requirements

### Requirement: Expose renderPdf

`renderPdf(html, options)` SHALL return PDF bytes without writing files or a server via the optional engine. Options SHALL include `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `paper?`, `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `footer?`, `tagged?` (default false) and `chromiumSandbox?` (default false), plus landed sibling options; the list is additive. Defaults preserve behavior; invalid values reject before launch; tagged/sandbox follow `pdf-export`; no fallback.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF with supported opt-in PDF options (including landed `--pdf-format` or `--pdf-paper` as valid alternatives, never together, plus `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox` and `--pdf-tagged`) and `renderPdf` is called with the same HTML, equivalent options and engine
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API
- **AND** every landed sibling option/value (paper dimensions/conflict/orientation, literal footer text/12 mm inset row/narrow facts, sandbox launch mode/no fallback, header/page numbers/timeout) is preserved, not dropped

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without any new options, or with `paper`, `footer`, `tagged` or `chromiumSandbox` absent or off/default
- **THEN** it uses A4, no custom paper, no header/footer/page numbers or footer text, tagged off, no OS sandbox launch option (`chromiumSandbox: false`/`--no-sandbox` semantics, no key) and the existing timeout default, with the 12 mm `@page` insets
- **AND** `page.pdf` receives no `tagged` property and output matches the existing default contract and deterministic fake/mocked engine bytes; landed sibling defaults stay unchanged, including `title` default `Tolkira report` and ignored without `header`
- **AND** `renderPdf` emits no PDF size warning and adds no size/warning option

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (format Letter without `--pdf-paper`) and `renderPdf` is called with equivalent `format`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **WHEN** the CLI uses `--pdf-paper <w>x<h> --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (custom paper without `--pdf-format`) and `renderPdf` is called with equivalent `paper`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** `--pdf-format` and `--pdf-paper` are never passed together; combining them is a validation error (exit 2/reject naming both) per `pdf-export`
- **AND** `paper` stays 30–5000 mm with up to two decimals, maps to Chromium width/height mm without `format`, and orientation follows width × height; `footer` stays literal sanitized/escaped/capped with literal caller-text caveat/no path redaction, centered alone or 12 mm-inset row with page numbers, long/wide/narrow accepted limits
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with `chromiumSandbox: true` for the same HTML and engine
- **THEN** both produce equivalent PDFs on a supported host and both reject/exit 1 with sandbox guidance when the sandbox cannot start, with no silent fallback/retry; default launch stays unsandboxed, root/container limits, verified non-root user namespaces/permitting policy and no SUID helper shipped/documented as available stay preserved
- **AND** invalid option values (including non-string `footer`, bad `paper`, `format` with `paper`, non-boolean `tagged` or `chromiumSandbox`) reject/exit 2 before writes, checked in landed validation order (format/paper conflict first, format, paper, header, pageNumbers, title, footer, chromiumSandbox, then `tagged` after `chromiumSandbox` and before engine import/launch), so combined-invalid precedence is pinned, as specified in `pdf-export`
- **AND** `--capabilities` stays schema-1 byte-identical (1,464 B / `fa405b04…` at prep; JSON block byte-equal; `reportWarnMb` shared-default prose and landed rejections preserved; no `tagged`/`modifiers`)

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number, string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing or launching the engine
- **AND** no PDF bytes or file are produced
- **AND** `chromiumSandbox: false` and an omitted value both keep the existing launch config and bytes

#### Scenario: Tagged API parity

- **WHEN** `renderPdf(html, { tagged: true })` is called with the same HTML and engine as the CLI `--pdf-tagged` run, including composition with landed paper/footer/sandbox options
- **THEN** both produce equivalent tagged PDFs on supported Playwright/Chromium versions with the same structure markers, page count, MediaBox, extracted text and embedded images
- **AND** `tagged: false` leaves the default options and bytes unchanged and preserves landed sibling options/statuses

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed fixes/version surfaces. No new runtime/peer dependency, network, telemetry or attachment policy change is introduced. Without `--pdf-tagged`, default outputs, landed sibling behavior and capabilities stay equal to the measured baseline; the opt-in inventory stays additive.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`, `--ci azure`, `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history` and report API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass unchanged except the documented CI/GitHub label/security pins
- **AND** default PDF print options/fake-engine bytes equal the measured pre-change baseline with landed sibling defaults preserved (A4/Letter/custom paper, header/page numbers, literal footer text/12 mm inset, unsandboxed default launch, CLI-only post-write PDF size warning) and `renderPdf` silent
- **AND** no new dependency appears in package metadata, no network call is made, and no `tagged` property, `pdf-tagged` capabilities entry, tagged structure marker or telemetry appears
- **AND** no existing main-spec opt-in boundary, landed sibling behavior or sibling status (B-022/B-028/B-029/B-030) is removed, weakened or reopened

#### Scenario: Opt-in flag inventory

- **WHEN** the new opt-in flags (`--pdf-tagged` and landed 0.11.0 sibling flags `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`; existing `--details`, `--fail-on`, `--index`, `--details`-gated locations, `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`, `--redact-paths`) are absent, and the future additive sibling `email-default-wrap` (no new CLI flag or API option) has not yet landed
- **THEN** no corresponding new field, line, file, panel, annotation property, redaction marker, `tagged` print option, tagged marker, launch option, warning or exit code appears in default outputs
- **AND** the inventory is additive and rebased on landed siblings, including `--pdf-tagged` alongside `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`; no landed sibling flag/option/status (B-022/B-028/B-029/B-030) is dropped and no closed option list is introduced; future `email-default-wrap` remains an additive sibling (not an opt-in flag or API option) after this change; `--capabilities` stays schema-1 byte-identical with `reportWarnMb` shared-default prose and landed rejections
