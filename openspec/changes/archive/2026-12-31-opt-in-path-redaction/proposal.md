# Proposal — Opt-in path redaction for producer text (B-068)

## Why

Tolkira's display-URI rule de-homes and shortens the URIs it renders itself, but
producer-written text is shown and copied verbatim by default: failure messages
and stack traces (HTML error blocks, `data-search`, `--json` step messages, CI
Markdown, copied failure text), `system-out`/`system-err`, and log or text
attachment bodies (rendered body and copy-log button). Those can contain a local
user name or an absolute path. Backlog item `B-068` records the concrete
evidence (a Cucumber-js failure stack and Spring PetClinic `system-out` lines)
and the approved 0.6.1 limit; `SECURITY.md` and `docs/LIMITATIONS.md` document
the default.

The recorded trigger for changing that limit is a report shared with an
untrusted audience, a user asking for scrubbing, or a CI provider flagging the
path. This change offers an explicit opt-in instead of silently changing the
default: raw text stays the default evidence, and a user who needs to share a
report can request home and absolute-path redaction of producer text.

No GitHub tracking issue exists yet; this change is tracked locally by backlog
item `B-068` and OpenSpec change `opt-in-path-redaction`. If a GitHub issue is
opened later it needs the usual IR review first.

## What Changes

- Add the CLI boolean flag `--redact-paths` (off by default) and matching API
  option `redactPaths?: boolean` on the file/render/summary/stream options and
  `EmailOptions`. Without the option every existing output stays byte-identical
  and raw producer text remains available as evidence.
- When enabled, apply the existing canonical display-path home and absolute-path
  rules to producer-written text in the report (failure and hook messages,
  earlier-attempt messages, text/log/HTML/JSON attachment bodies), its
  `data-search` and copied failure/log text, the `--json` step messages, CI
  output and the artifact index body, and the opt-in `--email-errors` snippets.
  Structured display URIs are already de-homed and stay unchanged. The
  replacement is the canonical display-path result, or a fixed
  `[redacted-path]` marker when that result is empty or unstable (would match
  the rule again; the live rule is in `design.md` §D3 and the
  `report-rendering` delta spec).
- Recognise only deterministic home/absolute path tokens in prose; relative
  paths, ordinary text, URLs and structured fields stay unchanged. The
  transformation is deterministic, idempotent and linear, and adds no
  dependency or client-script/CSS/locale change.
- Keep `--redact-paths` out of schema-1 `--capabilities` (like the other opt-in
  modifiers, including `--email-meta`), reject it when combined with
  `--capabilities`, document the flag and its limits, and record synthetic
  before/after test inputs inline in test files or generated in temporary
  directories at test time for every surface, boundary and default byte pin (no
  new files under `test/fixtures/`, which stays frozen at its 172-file pin).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`: ADDED requirement for opt-in producer-text path
  redaction in the report, including visible text, `data-search`, copy actions,
  attachment/log bodies, static/PDF output, replacement and idempotence, and
  unchanged default/structured/media surfaces.
- `cli-api`: ADDED requirements for the `--redact-paths` flag and API option
  and for redaction of summary, CI and index surfaces; MODIFIED Markdown CI
  summary and default/opt-in boundary requirements to cover opt-in path
  redaction while keeping defaults raw and unchanged.
- `email-summary`: MODIFIED optional failure-snippet requirement for
  `--redact-paths` / `EmailOptions.redactPaths` (default snippets stay
  unredacted; opt-in snippets redact path tokens before the cap).

## Out of scope / non-goals

- No default behavior or silent change: raw producer text remains the default.
- No secret/token/password/credential redaction regex, no entropy scan and no
  guarantee that secrets are removed; only home/absolute path shapes are
  targeted.
- No OCR or scrubbing of screenshots/images/video/audio or binary attachments;
  no change to attachment names, bytes, counts or media types.
- No redaction of feature/scenario/step names, tags, Gherkin descriptions,
  doc strings, data tables, metadata, titles, environment strings, definition
  patterns, suggestion code or test data; these are not producer runtime text.
- No redaction of relative paths, `~/` home-relative paths, single-backslash
  root-relative `\Windows\...` paths, URLs, or percent-encoded leading path
  markers in free prose.
- No compatibility-shim option: like `playwrightGrouping`/`slowest`, the shim
  warns and ignores an unknown `redactPaths`; no `CucumberHtmlReporterOptions`
  field is added.
- No summary schema bump (stays version 2), no manifest/history/capabilities
  schema change, no new runtime or dev dependency, no PDF option, no client
  script/CSS/locale catalog change, no version bump, tag, stage or publish.

## Impact

- Runtime: a small internal redaction leaf under `src/report/`, option plumbing
  through `src/options.ts`, `src/email.ts`, `src/report/model.ts`,
  `src/summary.ts`, `src/loaded-run.ts`, `src/run.ts`, `src/stream.ts`,
  `src/render/types.ts`, `src/render/chunks.ts`, and CLI parsing/planning/
  execution/help in `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts` and `src/cli.ts`. `src/display-path.ts`
  is reused unchanged (at its 1,118-line cap); no `src/render/report-client.ts`,
  `styles.ts` or locale catalog change.
- Public/API: exported option types gain optional `redactPaths?: boolean`
  (`RenderReportOptions` and inherited file/summary options, `EmailOptions`);
  no new runtime export. Declaration hashes for the affected internal
  declaration files and the build-parity manifest are measured and re-pinned
  deliberately; relative to the measured pre-change baseline at implementation
  time (after `email-metadata`), default report/JSON/CI/email/PDF/history/
  manifest/index bytes, `report.sha256`, client/CSS assets and report/
  characterization pins stay unchanged, and `--help`/bare usage pins update for
  the new help line.
- Tests/docs: synthetic before/after test inputs inline or in temporary
  directories (no new `test/fixtures/` files), unit/property/CLI/API/email/CI/
  report/e2e tests, docs and backlog updates, and a documented host check.
- Sequence and baseline: this change runs after `email-metadata` and before
  report-byte changes in the agreed 0.10.0 order: `ci-browser-matrix` (#46) ->
  `container-install-smoke` (#45) -> `seam-template-doc-wording` (docs-only,
  independent) -> `email-metadata` -> `opt-in-path-redaction` (this change) ->
  `strip-ansi-cr-fast-path` -> `incident-panel-density` (#43) ->
  `report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
  changes concurrently. The pre-change baseline is the tree measured at
  implementation start; 0.9.2 values are historical/indicative only.
