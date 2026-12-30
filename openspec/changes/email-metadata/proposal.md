# Proposal

## Why

Recipients of the opt-in email summary need build, branch and PR context in the
body itself, because the mail is often the only artifact they see. `--meta`
already carries this context into the HTML report, and `--email-errors` shipped
the opt-in failure-snippet slice of B-025, but `--meta` stays out of the email
today. This change closes B-025 with an explicit opt-in metadata block, without
ambient git/CI probing, links, network access or a new dependency.

Tracking issue: #13 is closed provenance for the email/PDF work; no new remote
tracking issue exists yet. The coordinator opens one after independent IR review
before implementation (see `docs/agents/review.md` and
`docs/agents/issue-tracker.md`).

## What Changes

- Add `--email-meta`, an opt-in boolean (off by default) that requires
  `--email`. Using it without `--email`, with a value or with `--capabilities`
  exits 2 before any input read or output write. With the flag the CLI passes
  the existing parsed `--meta key=value` map to `renderEmail` with
  `includeMetadata: true`; without it `--meta` never enters the email.
- Add `EmailOptions.includeMetadata?: boolean` (default false) and
  `EmailOptions.metadata?: Record<string, string>`. Only when `includeMetadata`
  is true does the email render one metadata block; invalid option types throw
  errors naming `includeMetadata` or `metadata` before rendering.
- Render one escaped, 200-code-point-capped key/value block after the metrics
  section and before the failed-scenarios section, labelled with the new
  localized catalog key `email.metadataLabel` (`Metadata` / `Metadaten`).
  Entries are sanitized (ANSI/OSC/controls and bidi marks stripped, whitespace
  collapsed, edges trimmed), HTML-escaped and rendered as plain text with no
  links even for http(s) values. Empty/whitespace-only entries are omitted; with
  no remaining entries (no `--meta`, empty metadata or the flag absent) no
  heading or block is rendered and email bytes are unchanged.
- Keep the default email byte-identical to the previous release, keep the CLI,
  JSON summary, HTML report, PDF, CI text, history, manifest and index unchanged
  by `--email-meta`, and keep a typical 50-row email with typical metadata under
  the 100 KB budget. No ambient git/CI probing, no network, no redaction mode
  and no new runtime or dev dependency.
- Keep `--capabilities` byte-identical: `--email-meta` is an opt-in modifier,
  not enumerated in schema 1 (like `--email-limit`, `--email-errors`,
  `--redact-paths`, `--static` and `--details`); `--help` and the docs own the
  flag, and `--capabilities --email-meta` exits 2. Update help/doc tests and
  the intentional declaration and bundle hash pins; capability bytes/SHA and
  their existing pins stay unchanged (`test/cli/capabilities.test.ts` only
  gains rejection and help assertions).
- Add the `email.metadataLabel` catalog key in English and German, regenerate
  the catalogs, and update `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`,
  `docs/I18N.md`, `README.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`, `DESIGN.md`,
  `docs/COMPATIBILITY.md`, `SECURITY.md`, `docs/CHANGELOG.md` and
  `docs/BACKLOG.md` (resolve B-025). `DESIGN.md` records the opt-in email
  metadata fact; `docs/COMPATIBILITY.md` keeps the default email without
  per-feature cards, metadata or logo while noting the explicit
  `--email-meta` opt-in.

Out of scope: SMTP/sending, `.eml` drafts (B-023), logos/images (B-024), failure
redaction (B-068), automatic metadata from git or CI environment variables,
clickable links or URL normalization in the email metadata block, HTML report
metadata-link changes, JSON summary/CI/HTML/PDF/manifest/history/index changes,
new locales, a capabilities schema bump and email support in the compatibility
shim.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `email-summary`: ADDED `Include optional metadata in the email` for the
  opt-in metadata block, sanitization/cap/escaping, empty and off behaviour,
  API validation and parity, size budget and offline rules.
- `cli-api`: ADDED `Add the email metadata option` for flag validation,
  `--email` requirement, composition and help; `--capabilities` stays
  byte-identical and the existing main requirements stay untouched.
- `localisation`: MODIFIED `Localize the email summary` and `Localize the new
  report and email labels` for `email.metadataLabel` (`Metadata` /
  `Metadaten`) and localized metadata labels with verbatim key/value text.

## Impact

- Code: `src/email.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts`, `src/cli.ts`,
  `src/i18n/locales/en.json`, `src/i18n/locales/de.json` and the generated
  `src/i18n/catalogs.ts` (via `npm run assets`). `src/cli/capabilities.ts` is
  unchanged.
- Tests: new `test/email/email-metadata.test.ts`,
  `test/cli/email-metadata-cli.test.ts`,
  `test/docs/email-metadata-docs.test.ts`, e2e email metadata coverage, plus
  intentional updates to `test/email/email-catalog.test.ts`,
  `test/docs/email-errors-docs-s16.test.ts`, `test/cli/capabilities.test.ts`,
  `test/cli/cli-equivalence.test.ts`, `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/agent-interface-docs.test.ts`,
  `test/tooling/build-parity.test.ts`,
  `test/fixtures/build/parity.json`,
  `test/report/display-uri-hardening-s9.test.ts` and
  `test/tooling/report-surfaces.test.ts` only where measured hashes/sizes
  change.
- Byte/parity impact: relative to the measured pre-change baseline at
  implementation start, default report HTML/`report.sha256`, default email
  bytes, summary, CI, PDF, history, manifest, index, client/CSS assets and
  capabilities stay unchanged; the additions change `dist/email.d.ts`, CLI
  declarations, `dist/i18n/catalogs.d.ts`, the declaration manifest,
  `dist/cli.js`/`dist/index.js` sizes (and compat sizes only if measured), a
  new `email.metadataLabel` catalog key and help text; those measured surfaces
  are deliberately re-pinned under the existing +2% bundle rule. No new runtime
  or dev dependency, no network access and no schema bump.
- Sequence: this is the first product change in the agreed 0.10.0 order:
  `ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
  `seam-template-doc-wording` (docs-only, independent) -> `email-metadata` ->
  `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
  `incident-panel-density` (#43) -> `report-filter-print-polish` (#42) last.
  Never run parity/report-pin-changing changes concurrently. The pre-change
  baseline is the tree measured at implementation start; 0.9.2 values are
  historical/indicative only.
- Review set: pre-implementation PIR + DXR; standard SCR, CR, DAR, STR plus
  triggered ILA (German catalog), UXR (email block), SEC (escaped opt-in
  metadata, no links/network) and CMP (user-facing email parity). Email host
  rows in `docs/DROP-IN-VALIDATION.md` apply; `npm run hygiene`, `npm run check`
  and `npm run test:e2e` must be green before handover.
