# Design

## Context

See `proposal.md` - Why. B-025 closes the last open slice of email metadata:
`--meta key=value` already renders in the HTML report (including safe http(s)
links) and `--email-errors` / `EmailOptions.includeErrors` already ships
opt-in failure snippets in the email. The email is a server-rendered inline
table document from `ReportSummary`; `renderEmail` is pure, synchronous and
makes no request. `src/email.ts` currently accepts `title`, `locale`,
`reportName`, `accent`, `now`, `maxFailed` and `includeErrors`.

Data flow: CLI argv -> `src/cli/args.ts` (`parseCliArgs`, `parseMetadata`) ->
`src/cli/options.ts` (`planOptions` validation) -> `src/cli/plan.ts`
(`planCli`, path checks and parsed metadata map) -> `src/cli/execute.ts`
(passes `emailOptions` to `writeEmailSummary` in the summary and generate
paths) -> `src/email.ts` (`renderEmail` builds one HTML string) -> existing
atomic email write (same write order: report, PDF, email, history, `--ci-out`,
index, manifest, stdout). The API path goes directly to `renderEmail(summary,
options)`. No git, CI environment, network or filesystem probe is added.

Relevant ADRs: ADR 0001 (own shell/adapters, do not fork old templates), ADR
0002 (single package, ESM, Node >=22), ADR 0005 (server-rendered shell, no
extra client script), ADR 0006 (single self-contained file, inline assets
only). No new dependency: existing shared `sanitizeSingleLineText`,
`truncateCodePoints` (`src/text.ts`) and `escapeHtml` (`src/render/escape.ts`)
cover sanitization, cap and escaping; an alternatives analysis is not needed
because no package is added (platform/current code suffices).

Sequence and baseline: this is the first product change in the agreed 0.10.0
implementation order: `ci-browser-matrix` (#46) -> `container-install-smoke`
(#45) -> `seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` (this change) -> `opt-in-path-redaction` ->
`strip-ansi-cr-fast-path` -> `incident-panel-density` (#43) ->
`report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
changes concurrently. The pre-change baseline for report/CSS/client/declaration
surfaces is the tree measured at implementation start; 0.9.2 values quoted in
this design are indicative/historical only and non-normative.

## Goals / Non-Goals

**Goals:**

- Add opt-in build/branch/PR metadata to the email from the existing `--meta`
  map or API `metadata` option, off by default and byte-identical when off.
- Keep the block small, escaped, inert (no links), localized only in its
  label, and under the 100 KB typical 50-row budget.
- Expose `--email-meta` in `--help` (keeping `--capabilities` schema 1
  byte-identical), update catalogs and docs, and re-pin only the measured/hash
  surfaces that intentionally change.

**Non-Goals:**

- No ambient git/CI probing, no automatic metadata, no network, no SMTP/`.eml`
  or image/logo, no redaction mode, no link rendering, no HTML report metadata
  behavior change, no JSON summary/CI/PDF/history/manifest/index change, no
  new locale, no capabilities schema bump, no compatibility-shim email option,
  no metadata entry-count cap, no new runtime/dev dependency.

## Decisions

### D1 - CLI and API contract and exact metadata semantics

- **CLI flag:** add boolean `--email-meta` in `src/cli/args.ts` (no `=value`
  form; Node `parseArgs` boolean rejects `--email-meta=false|true|1|` with
  exit 2 and a message naming the option). In `src/cli/options.ts`
  (`planOptions`), validate next to `--email-errors`:
  `if (parsed.values['email-meta'] && email === undefined) return
  fail('--email-meta requires --email');`. This runs before `planCli` path
  checks, metadata parsing, input loads or writes; `--help`/`--version`
  precedence and the `--capabilities` "no other option" check stay earlier.
  `--email-meta` does not satisfy the at-least-one-output rule and composes
  with every existing output (it is a modifier like `--email-errors`).
- **Plan/execute:** add `emailMeta?: boolean` to `CliOptions` and `CliPlan`;
  set it only when the flag is true (`Object.hasOwn(plan, 'emailMeta')` false
  otherwise). In `executePlan`, extend `emailOptions` only when
  `plan.emailMeta` is true:
  `...(plan.emailMeta ? { includeMetadata: true, metadata: plan.metadata } : {})`.
  Without the flag, `renderEmail` receives exactly the previous option set, so
  `--meta` alone leaves the email unchanged while the report still receives
  `plan.metadata` as before. Add one help line to `src/cli.ts`:
  `--email-meta     Include --meta entries in the email (off by default); needs --email`
  (spacing aligned with adjacent lines; tests match on `--email-meta`,
  `--email`, default/off and metadata wording).
- **`--meta` parser unchanged:** `parseMetadata` in `src/cli/args.ts` stays the
  single source: split at the first `=`; missing `=` or leading `=` (empty key)
  throws `Invalid metadata entry "<entry>". Use key=value.` (exit 2 in
  `planCli` before any write/input parse, existing report behavior); duplicate
  keys are last-wins in the existing object slot; empty values are allowed
  (`key=`); values may contain additional `=` (`c=v=w` keeps `v=w`); keys and
  values are not trimmed by the parser. Do not change report metadata or its
  URL-link rule; the email renders the same map as plain escaped text without
  links.
- **Empty and duplicate semantics:** in `renderEmail`, only `includeMetadata
  === true` enables the block. After sanitization (D2), entries with an empty
  key or empty value are omitted; if no entries remain (no `--meta`, `metadata:
  {}`, all empty/whitespace/control-only), no heading or block is emitted and
  the email bytes equal the run without the option. In the CLI, `--email-meta`
  with no `--meta` is valid, exits 0 and writes a default email; duplicate CLI
  keys keep the last value and render in `Object.entries(metadata)` property
  order (first-seen slot for string keys; JavaScript integer-key order applies).
  API metadata is likewise iterated with `Object.entries` (own enumerable
  string keys only; no prototype probing or merge into another object).
- **API options:** `EmailOptions` gains:
  - `includeMetadata?: boolean` - default false; opt-in switch.
  - `metadata?: Record<string, string>` - key/value entries; ignored when
    `includeMetadata` is false/undefined, rendered only when true.
- **API validation (before rendering, deterministic):**
  - `includeMetadata` defined and non-boolean (null, number, string, object,
    array, function, etc.) throws `Error('Invalid includeMetadata: use true or
    false.')`, naming `includeMetadata` (parallel to `includeErrors`).
  - `metadata` defined and not a non-null, non-array object, or any own
    enumerable value not a string, throws `Error('Invalid metadata: use a
    record of string values.')`, naming `metadata`. Validate whenever
    `metadata` is provided, even when `includeMetadata` is false/undefined, so
    an invalid option never silently passes; a valid record with
    `includeMetadata` false is simply not rendered.
  - Existing `maxFailed`/`includeErrors` validation, locale resolution,
    accent/now handling and default output stay unchanged; add the new checks
    before any output string is built.
- **CLI/API parity:** the CLI passes `plan.metadata` (the parsed `--meta` map)
  as `metadata` and `includeMetadata: true`; the same summary, options, locale
  and pinned clock produce byte-identical HTML from CLI and `renderEmail`.

### D2 - Rendering, sanitization, cap, escaping and placement

- **Placement and markup:** render one block in the 600 px table between
  `metricSection` and `failedSection`:
  `<tr><td style="padding:16px 24px 0"><h2 style="margin:0;font-size:16px;line-height:1.4;color:#111827">${label}</h2>${rows}</td></tr>`.
  Each row is
  `<div style="padding:4px 0;font-size:13px;line-height:1.5;color:#111827;overflow-wrap:anywhere"><strong>${key}</strong>: ${value}</div>`
  (plain `key: value`, same inline-style, table-safe pattern as the failed
  rows; wraps anywhere at 320 px and 200% text). `label` is
  `escapeHtml(t.t('email.metadataLabel'))`. No scripts, images, links,
  external assets or preheader; no new client script/CSS file or shared
  report CSS change. Escape-heavy or many entries can grow the body; typical
  50-row emails with typical metadata stay under 100 KB.
- **Sanitize then cap then escape each key and value:**
  1. `sanitizeSingleLineText(value)` from `src/text.ts`: strips ANSI/OSC
     sequences, bidi marks and C0/C1 controls including CR; collapses remaining
     whitespace (tabs, LF, repeated spaces, U+2028/U+2029) to single spaces;
     trims edges. (Once `strip-ansi-cr-fast-path` lands, CR is stripped on both
     `stripAnsi` paths; metadata tests use LF/CRLF/newlines and add no lone-CR
     pre-fix pin.)
  2. If the sanitized key or value is empty, omit the entry.
  3. Cap at 200 Unicode code points total including the ellipsis: use
     `truncateCodePoints(clean, 200)`; if the result equals `clean` keep it
     (exactly 200 code points unchanged, no ellipsis); otherwise use
     `truncateCodePoints(clean, 199) + '…'` (at most 200 code points; a
     surrogate pair is never split, no U+FFFD/lone surrogate).
  4. `escapeHtml` both key and value (and label) as text; never call
     `metadataValueHtml`/`safeHttpUrl`, so `http(s)://...` and other URL-like
     values stay plain text with no `<a>`/`href`.
- **Catalog label:** add `email.metadataLabel` to
  `src/i18n/locales/en.json` with message `Metadata` and a non-empty English
  description (for example "Heading above the optional metadata block in the
  email"), and to `src/i18n/locales/de.json` with `Metadaten`; insert in
  sorted key order (after `email.generated`, before `email.moreFailures`).
  Run `npm run assets` to regenerate `src/i18n/catalogs.ts` (never hand-edit
  it). No `client.*` key changes; the client bundle must stay byte-identical.
- **Default bytes:** when `includeMetadata` is absent/false or no entries
  remain, `renderEmail` returns the exact previous HTML string (no added
  whitespace/newline), keeping the S15/S16 default 0.8.0 hashes and all
  default report/summary/CI/PDF/history/manifest/index outputs unchanged.
- **No ambient metadata:** only the explicit `--meta` map or API `metadata`
  reaches the block; there is no git command, environment-variable read, CI
  probe, network, or link generation.

### D3 - Capabilities representation

- `--capabilities` stays schema 1 and byte-identical: do NOT add a `modifiers`
  field or any `--email-meta` entry. `--email-meta` is an opt-in modifier
  documented by `--help` and `docs/AGENT-INTERFACE.md`, where schema 1 states
  that modifiers (`--static`, `--attachment-root`, `--details`, `--slowest`,
  `--email-limit`, `--email-errors`, `--redact-paths` and the other modifiers)
  are not enumerated; `--email-meta` follows that rule.
- `--capabilities --email-meta` exits 2 before any write with the existing
  `--capabilities takes no input and no other option; run tolkira --capabilities
  alone` message. `--help` lists `--email-meta`; `--help`/`--version` keep
  precedence.
- Capability bytes/SHA pins in `test/cli/cli-equivalence.test.ts`,
  `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/agent-interface-docs.test.ts` and the `AGENT-INTERFACE.md` example
  stay equal to the measured pre-change baseline at implementation start
  (expected unchanged; 0.9.2 baseline indicative 1,463 B / `7ae63b07…`) and
  must not be re-pinned in this change.
- Alternatives considered: adding `modifiers: ["--email-meta"]` to the email
  entry (rejected: contradicts the documented schema-1 modifier rule and would
  break byte-identical capability pins, which stay unchanged); top-level
  `modifiers` array (rejected: changes top-level key order and implies an
  exhaustive list); a new output entry (wrong, `--email-meta` is a modifier,
  not an output); schema 2 (unnecessary breaking bump; rejected); leaving
  capabilities unchanged (selected).

### D4 - Byte, declaration, parity and test-pin impact (exact surfaces)

Default outputs that MUST equal the measured pre-change baseline at implementation start (verified by existing/new tests):

- Email default pins: `test/email/email-limit-s15.test.ts` screenshot SHA
  `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5`
  and eight-failure SHA
  `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb`;
  `test/email/email-errors-s16.test.ts` screenshot SHA `1a9290eb...` and
  fixture SHA `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`;
  `test/cli/email-errors-cli-s16.test.ts` `DEFAULT_EMAIL_SHA256`
  `74fb89bb...`. New tests assert the same bytes with `--meta` but without
  `--email-meta`, and with `--email-meta` and empty metadata.
- Report/characterization/parity: relative to the measured pre-change baseline
  at implementation start, `report.sha256` (`test/fixtures/build/parity.json`,
  `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts`,
  `test/render/render-characterization.test.ts`), client script SHA and CSS
  SHA (`test/helpers/asset-pins.ts`), and report/JSON/CI/PDF/history/manifest/
  index goldens stay unchanged and must not be re-pinned in this change. Verify
  they stay green against that baseline without editing; do not re-pin them.

Intentional updates:

- **Catalog/generated:** `src/i18n/locales/en.json`,
  `src/i18n/locales/de.json`, regenerated `src/i18n/catalogs.ts`;
  `test/email/email-catalog.test.ts` `REQUIRED_EMAIL_KEYS`;
  `test/docs/email-errors-docs-s16.test.ts` exact `email.*` key list (add
  `email.metadataLabel`); `docs/I18N.md` Email labels table.
- **Failures/behavior tests:** add `test/email/email-metadata.test.ts`,
  `test/cli/email-metadata-cli.test.ts`,
  `test/docs/email-metadata-docs.test.ts`, and browser metadata assertions in
  `test/e2e/email.spec.ts` (511 lines now; stay under its 600 soft line budget
  or add a focused `test/e2e/email-metadata.spec.ts` using existing e2e
  helpers such as `writeEmail(..., extraArgs)`).
- **Capabilities and help pins/tests:**
  - `test/cli/capabilities.test.ts`: keep the schema-1 output structure and
    per-output key arrays unchanged (no `modifiers` field); add `--email-meta`
    to the rejected-with-`--capabilities` options list, assert the help
    listing, assert `--capabilities` output stays byte-identical to the
    measured pre-change baseline and under 4,096 bytes/deterministic; keep
    existing omission checks.
  - `test/cli/cli-equivalence.test.ts`: re-pin `--help` and bare usage to the
    measured new bytes/SHA-256 (0.9.2 baseline indicative 3467 B /
    `8920a6bf…`; measure at implementation); keep `--capabilities` and
    `--version` rows equal to the measured pre-change baseline (expected
    unchanged; do not re-pin).
  - `test/docs/pdf-format-docs-s17.test.ts`: keep the capabilities bytes/SHA
    pins and no-pdf-field assertion equal to the measured pre-change baseline;
    no re-pin or rename needed.
  - `test/docs/pdf-header-docs-s18.test.ts`: same unchanged capabilities pins
    and no-pdf-field assertion.
  - `test/cli/cli-attachment-roots.test.ts`: `CAPABILITIES_BYTES`/
    `CAPABILITIES_SHA` stay equal to the measured pre-change baseline; keep
    the `not.toContain('--attachment-root')` assertion and add/keep the
    `--email-meta` omission check.
  - `test/docs/agent-interface-docs.test.ts`: the `## Capabilities` JSON block
    in `docs/AGENT-INTERFACE.md` stays byte-for-byte equal to the live
    `capabilitiesJson()` (unchanged relative to the measured pre-change
    baseline).
  - `test/docs/index-docs.test.ts`, `test/docs/ci-s3-docs.test.ts`,
    `test/docs/gate-docs.test.ts` inspect index/ci-generic/exitCodes entries
    and stay compatible; add `--email-meta` help/capabilities-rejection
    assertions to the new docs test. `test/cli/email-limit-cli-s15.test.ts`
    and `test/cli/email-errors-cli-s16.test.ts` capabilities absence checks
    stay green against the measured baseline (no `--email-limit`/
    `--email-errors`/`--email-meta` strings added to capabilities).
- **Declaration/parity pins:**
  - `EmailOptions` gains fields in `src/email.ts`, so `dist/email.d.ts`
    changes; CLI option/plan additions change `dist/cli/args.d.ts`,
    `dist/cli/options.d.ts` and `dist/cli/plan.d.ts`; the new catalog key
    changes the `MessageKey` union in `dist/i18n/catalogs.d.ts`. Because
    `src/index.ts` re-exports `type { EmailOptions }` by name and the compat
    shim does not expose email, `dist/index.d.ts` and the compat `.d.ts`/
    `.d.cts` are expected to stay byte-identical; verify and re-pin
    `publicDeclarationHashes`/`EXPECTED_PUBLIC_HASHES` only if a public
    declaration actually changes.
  - After `npm run build`, run
    `npm run parity:update -- "--baseline=0.10.0 email metadata over 0.9.2 on 0.9.0 release baseline 2b57000"`
    (run through npm, never invoke the script directly on Windows; the
    baseline string must keep the `2b57000` and `0.9.0` tokens asserted by
    `test/tooling/build-parity.test.ts`). Keep the standard +2% ceiling rule
    `floor(preChangeBytes * 1.02)`; never raise a ceiling manually.
  - Update `test/fixtures/build/parity.json` via that script, then update
    `test/tooling/build-parity.test.ts`: `EXPECTED_MANIFEST_SHA256`,
    `EXPECTED_PUBLIC_HASHES` only if changed, `EXPECTED_REPORT_SHA256` must
    equal the measured pre-change report hash, `expectedPreChangeBytes` for
    measured bundle sizes (compat only if measured changed), and verify the
    declaration/dist/tarball counts against the measured pre-change baseline at
    implementation start (no new source file, dist entry or dependency is
    added; 0.9.2 baseline was indicative 82 declarations / 89 dist entries /
    105 tarball entries; measure current counts rather than assuming them).
  - Update `test/report/display-uri-hardening-s9.test.ts`: update the
    declaration manifest prefix to the measured new prefix; keep the
    `dist/display-path.d.ts` prefix, report prefix and
    `publicDeclarationHashes['dist/index.d.ts']` equal to the measured
    pre-change baseline, and update the four bundle `ceilingBytes` pins from
    the new `parity.json` only where measured values changed.
  - Update `test/tooling/report-surfaces.test.ts` `dist/index.d.ts` hash only
    if it changed; dependency assertions and public runtime export list stay
    unchanged. Update any recorded bundle sizes in `DESIGN.md`/
    `docs/ARCHITECTURE.md` to measured values; never rewrite historical
    `docs/DROP-IN-VALIDATION.md` or backlog records.
- **Docs/tests:** update `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`,
  `docs/I18N.md`, `README.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`, `DESIGN.md`,
  `docs/COMPATIBILITY.md`, `SECURITY.md`, `docs/CHANGELOG.md` (`[Unreleased]`)
  and `docs/BACKLOG.md` (B-025 row and resolution note; keep the historical S16
  note). Add the opt-in metadata block fact to the `DESIGN.md` email bullet
  (~line 438) and the default-vs-opt-in nuance to `docs/COMPATIBILITY.md`
  (~line 256: default email has no per-feature cards, metadata or logo; the
  explicit `--email-meta` opt-in adds the metadata block). Remove stale claims
  that the email has no `--meta` content. Keep existing doc-guard sentences
  that `test/docs/email-errors-docs-s16.test.ts`,
  `email-limit-docs-s15.test.ts`, `display-uri-docs-s9.test.ts`,
  `agent-interface-docs.test.ts` and `featureless-messages-docs-s8.test.ts`
  require (for example by-default basename-only path-like content, "adds no
  source-location fields", escape-heavy caveat, and historical provenance).

### D5 - Alternatives, risks and migration

- **Alternatives considered:** making `--meta` automatic in the email (breaks
  default byte identity and privacy expectations; rejected); ambient git/CI
  detection (non-deterministic, unnecessary environment/process reads;
  rejected); rendering metadata values as links (phishing/URL-normalization
  risk; rejected, plain escaped text only); putting the block after failures
  (less visible for status mail; rejected in favor of before the failed list);
  including metadata without an opt-in boolean (API callers passing metadata
  for the report would silently change email bytes; rejected); capping the
  number of entries (not requested; per-key/value cap and documentation
  suffice for typical 50-row budget; rejected).
- **Risks / mitigations:** unredacted metadata values can contain paths,
  tokens or sensitive text -> opt-in flag, documented in `EMAIL.md`,
  `SECURITY.md` and `LIMITATIONS.md`; hostile markup/controls/bidi/overlong
  text -> shared sanitizer, surrogate-safe 200-code-point cap, HTML escaping,
  no links/scripts/network, hostile tests; many entries or escape-heavy text
  can exceed 100 KB -> documented caveat and typical budget test; `--meta`
  parser changes would regress the report -> no parser change, existing
  report/metadata tests stay green; capabilities must stay byte-identical ->
  verify capability bytes/SHA pins and docs equality stay equal to the
  measured pre-change baseline, re-pinning only `--help`/bare usage;
  public declaration assumption could be wrong -> verify
  `dist/index.d.ts`/compat hashes and re-pin deliberately rather than editing
  blindly.
- **Migration/rollback:** additive options only; no data migration. Revert
  the slice (code, catalogs, docs and pins together) restores the previous
  default and byte pins. Release notes: add an `[Unreleased]` bullet; the next
  release is 0.10.0, and tagging/staging/publishing requires explicit
  per-version user approval.

## Open Questions

None required for implementation. Product choices resolved here: no entry-count
cap, no links, no ambient probing, block placed between metrics and failures,
200-code-point total cap including ellipsis, and `--capabilities` stays
byte-identical (modifiers are not enumerated in schema 1).
