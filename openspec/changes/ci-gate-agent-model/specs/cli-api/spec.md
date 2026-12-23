# Spec Delta

## ADDED Requirements

### Requirement: Add an opt-in extended summary model

The CLI SHALL accept `--details` to add optional fields to the schema-2 JSON summary; summary/generate APIs SHALL accept `details?: boolean` default false. `--details` SHALL require `--json`, `--ci`, `--manifest` or `--index` (else exit 2 before reads/writes). Without it, summary bytes, key order and schema 2 SHALL be unchanged; schema SHALL NOT bump to 3.

#### Scenario: Default summary unchanged

- **WHEN** `--json` runs without `--details` on any supported fixture
- **THEN** the summary has `schemaVersion: 2`
- **AND** it has no new keys or changed key order compared with 0.8.0
- **AND** the bytes are identical to the 0.8.0 default for the same input and
  options
- **AND** the API default (omitted or `details: false`) produces the same
  summary shape and bytes

#### Scenario: Detail summary shape

- **WHEN** `--json --details` runs
- **THEN** the summary is valid JSON with `schemaVersion: 2`
- **AND** it includes `warnings.skippedAttachments`, optional `environment`,
  optional `startedAt`/`finishedAt`, `flaky` and optional per-scenario
  `line`/`column`/`rule`/`backgrounds`/`retries`/`flaky`
- **AND** keys appear in the documented fixed order
- **AND** repeating the same run produces byte-identical JSON

#### Scenario: API parity

- **WHEN** `summarizeReport` or `generateReport` receives `details: true`
- **THEN** the returned summary equals the CLI `--details --json` summary for
  the same inputs and options
- **AND** neither `renderReport` nor `CucumberHtmlStream` accepts a `details`
  option; their HTML is unchanged
- **AND** the option type is exported from the package

#### Scenario: Invalid or absent detail surface

- **WHEN** `--details` is used with only `--out`, `--pdf`, `--email` or
  `--out --history`, or with no surface
- **THEN** the CLI exits 2 with a message naming the supported machine/CI
  surfaces
- **AND** nothing is read from input content and nothing is written

#### Scenario: Old readers and baselines accept the fields

- **WHEN** a detail summary is compared as a `--baseline` file or read by an
  existing schema-2 reader
- **THEN** the comparison and reader succeed
- **AND** they ignore the additive optional fields without changing identity or
  status classification

### Requirement: Expose source locations, rules and backgrounds under details

With `--details`, summary scenarios SHALL optionally include positive safe integer `line`, `column` only with line, non-empty `rule`, and real `backgrounds` labels in feature-then-rule order; missing/zero/fractional/non-numeric/unsafe locations and synthetic legacy backgrounds SHALL be omitted. `uri` SHALL stay the display URI; extraction SHALL follow the input-formats delta and JUnit SHALL NOT invent locations.

#### Scenario: Adapters with locations

- **WHEN** a Messages, Playwright or legacy input with a positive scenario line
  is summarized with `--details`
- **THEN** `line` is that positive integer
- **AND** `column` is present only when the producer supplied a positive column
  (Messages/Playwright)
- **AND** `uri` is the existing display URI with no local user name or drive
  prefix

#### Scenario: Missing locations

- **WHEN** a scenario has no line, line `0`, a fractional line or a JUnit input
- **THEN** no `line` or `column` key is added
- **AND** no `:1` or other placeholder is invented
- **AND** the scenario keeps its existing `uri`, name and status

#### Scenario: Rules and backgrounds

- **WHEN** a Messages scenario is nested under a Rule and real backgrounds
- **THEN** `rule` carries the sanitized non-empty rule name (omitted when empty
  after sanitization)
- **AND** `backgrounds` lists real feature-then-rule labels in order, using the
  background name or description when unnamed
- **AND** labels are single-line sanitized of ANSI/OSC/bidi/control characters
  and line breaks, capped at 200 code points without splitting surrogates,
  and empty labels are omitted
- **AND** legacy synthetic backgrounds and empty structures are omitted
- **AND** at most 20 background labels are emitted per scenario

#### Scenario: Untrusted source text

- **WHEN** a source URI or environment string contains absolute, prefixed,
  relative or encoded home paths, HTML, control characters or bidi marks
- **THEN** the source fields use the canonical display-URI rule (fixed-point
  percent decoding, terminal/control stripping and one de-homing pass) or the
  single-line rule for non-URI metadata, plus JSON escaping
- **AND** path-like metadata values are omitted
- **AND** no raw local absolute or home path, HTML document or live script is
  emitted
- **AND** legacy screenshots, attachments and embedding semantics are unchanged

#### Scenario: Canonical display URI on summary surfaces

- **WHEN** a scenario has an absolute/file/drive/UNC/authority URI with
  encoded, multi-layer or control-bearing content, or a relative URI (with or
  without harmless percent escapes, backslashes, controls or gaps)
- **THEN** the summary `uri`, manifest failure row `uri`, CI locations (GitHub
  `file=`, generic location prefix, Markdown URI; Azure stays location-less),
  report display URI, copied failure URI, step-definition `source` labels
  (report `definitionSource` and summary step `source`) and `--index` Markdown
  body all use the shared canonical display result: absolute forms emit
  canonical decoded visible text with no controls, lone surrogates or user name
  (empty instead of a raw fallback), including gap-transparent `%HH`
  (`%4\u00071` -> `A`, `%C3%\u0007A9` -> `é`) and ordinary path `@` preserved
  (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`), split pre-`@` authority userinfo de-homed
  (`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`), while relative paths are never
  home/drive/file/dot-redacted and emit canonical visible text (byte-identical
  only when canonical visible text equals the input, including scheme-like
  `http://host/path` which is not guard-stripped), with idempotence on every
  surface
- **AND** hidden authority home roots stay fail-closed: if the joined
  authority-region tokens (segments `0..k` ignoring separators, edge visible
  whitespace trimmed) or the host tokens of a gap-bearing authority region
  contain a home/homePrefix marker (`home`, `Users`,
  `Documents and Settings`, trailing visible dots/spaces ignored), with a
  visible `@` treated as a marker boundary (split the joined authority-region
  tokens and host tokens on every visible `@` and test each resulting part
  gap-tolerantly as a standalone candidate: edge visible whitespace trimmed,
  the part edge ends a marker allowing trailing visible dots/spaces and `GAP`
  tokens, empty parts ignored, `@` never matches marker text, so marker
  matching ignores surrounding userinfo), the
  authority is dropped without emitting its tokens and still counts as a home
  root: a synthetic home segment is prepended after the dropped authority,
  before the path tokens, so empty/GAP-only/whitespace/dot segment skipping,
  `..` resolution with home-root protection and drive/file + `mnt`+letter
  removal run first, and the home-pair rule then drops the synthetic home, any
  immediately following home/homePrefix segments and the next surviving path
  segment as the user (surviving = after segment skipping, dot/`..` resolution
  and removal passes) with `absolute: true` and parts
  `['proj','login.feature']` for `file://Use\u0007rs/alice/proj/login.feature`
  -> `proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature` -> `proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature` -> `proj/login.feature`, fold
  `file://Use/rs\u0007@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice@h\u0007ome/alice/proj/login.feature` ->
  `proj/login.feature`, `@`-boundary
  `file://Use\u0007rs@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://h\u0007ome/proj/login.feature` -> `login.feature` (`absolute: true`,
  parts `['login.feature']`), `file://Use\u0007rs` -> `""`,
  `file://Use\u0007rs/alice` -> `""` and
  `file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`, parts `[]`),
  and over-drop `file://Use\u0007rs/share/proj/login.feature` ->
  `proj/login.feature`;
  existing hidden-authority
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
  `proj/login.feature` because the CSI consumes `@`, no visible `@` boundary
  applies, and their authority tokens/host do not match a home
  marker
- **AND** `analyzePath` returns `{ absolute: false, path, parts: [] }` for
  relative forms and `{ absolute: true, path, parts }` for absolute forms
  (path = canonical visible text after scheme removal/backslash normalization/
  trimming; parts = redacted segments)
- **AND** `--details` environment metadata (producer/runtime/os/cpu/protocol and
  CI name/url/revision/branch/tag) de-homes or omits path-like values through
  the same display rule with no user name, and an encoded compatibility-shim
  case keeps the sidecar raw URI unchanged while report/summary display is
  hardened
- **AND** raw model URIs, attachment/log bodies and the compatibility sidecar
  raw URI stay unchanged
- **AND** stored baseline URIs are re-normalised through `displayUri` when
  compared, so some old encoded URIs still match; mismatches arise only where
  the fallback feature changed or the old stored display text differs after
  re-normalisation, and old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0 (no automatic migration)

### Requirement: Expose retries, warnings and run metadata under details

With `--details`, the summary SHALL carry `warnings.skippedAttachments` (count only, 0 allowed), optional sanitized `environment` including safe CI subset (no remote/buildNumber), optional input-derived `startedAt`/`finishedAt`, run-level `flaky`, optional per-scenario `retries` and `flaky: true` (omitted when absent/false), with no earlier-attempt detail and no invented metadata. The first raw non-empty `meta.ci` block SHALL be frozen before filtering.

#### Scenario: Summary-only skipped warning

- **WHEN** a Playwright run skips a path attachment and uses `--json --details`
- **THEN** `warnings.skippedAttachments` is the full skipped count
- **AND** the count equals `GeneratedReport.skippedAttachments` and the manifest
  `warnings.skippedAttachments`
- **AND** no skip name, path or root appears in the summary
- **AND** no stderr warning is added by the summary-only path

#### Scenario: Retries and flaky

- **WHEN** a Playwright or Messages scenario has earlier executed starts and a
  passed final retry
- **THEN** `retries` is the earlier executed start count
- **AND** the run-level `flaky` count and `flaky: true` follow the documented
  proxy
- **AND** the summary scenario remains the final attempt and exposes no earlier
  message, status or attachment

#### Scenario: Legacy and JUnit do not invent metadata

- **WHEN** a legacy JSON, JUnit XML or the provided Playwright input has no CI
  block or timestamp
- **THEN** absent `environment.ci`, `startedAt` and `finishedAt` keys are
  omitted
- **AND** no 1970 timestamp, empty CI link or guessed revision is emitted

#### Scenario: Safe CI subset and timestamps

- **WHEN** `meta.ci` has a non-http(s) URL, a remote with credentials, a
  revision, branch and tag, and the run has valid non-zero timestamps
- **THEN** `environment.ci` has the name, revision, branch and tag
- **AND** it omits the unsafe URL, remote and build number
- **AND** `startedAt`/`finishedAt` are ISO strings derived only from input
  timestamps

#### Scenario: First raw non-empty CI block is frozen

- **WHEN** the first `meta.ci` block has only an omitted or sanitized-away raw
  field, such as `buildNumber` or a control-only name, and a later block is
  valid
- **THEN** the first block wins before filtering
- **AND** an empty safe subset emits no `ci` object
- **AND** the later block is ignored in the summary and report model

### Requirement: Add an opt-in CI failure gate

The CLI SHALL accept `--fail-on <statuses>`, a comma-separated lowercase subset of `failed`, `undefined`, `ambiguous`, `pending`, `skipped`, `unknown` (invalid: exit 2 before reads/writes). It SHALL trigger when any executed scenario or overall summary status is listed; unexecuted rows never match alone. Non-manifest outputs and stdout SHALL stay byte-identical; the manifest alone gains the optional `gate` block. Successful triggered runs exit 3, else 0, with precedence 2 > 1 > 3 > 0. CLI-only.

#### Scenario: Default exit 0 preserved

- **WHEN** the input has failed tests and `--fail-on` is absent
- **THEN** the CLI generates outputs and exits 0 exactly as in 0.8.0
- **AND** output bytes and stderr are unchanged

#### Scenario: Matching statuses

- **WHEN** scenarios have `[passed, skipped]` and `--fail-on skipped` is used
- **THEN** the gate triggers
- **WHEN** `--fail-on failed` is used with the same run
- **THEN** the gate does not trigger

#### Scenario: Hook-only, empty and unexecuted runs

- **WHEN** a run-level hook fails with no failed scenario and `--fail-on failed`
  is used
- **THEN** the gate triggers because overall status is `failed`
- **AND** `--fail-on unknown` alone does not trigger on that hook-only failed run
- **WHEN** a run has zero executed scenarios, no failed hook and `--fail-on
  unknown` is used
- **THEN** the gate triggers because overall status is `unknown`
- **WHEN** the same run uses `--fail-on failed`
- **THEN** the gate does not trigger
- **AND** unexecuted scenario rows never trigger a status match by themselves

#### Scenario: Multiple statuses and precedence

- **WHEN** executed scenarios have `failed` and `skipped` statuses and
  `--fail-on failed,skipped` is used
- **THEN** the gate triggers once and reports both matched statuses in
  canonical order (`failed, skipped`)
- **AND** if another requested output write fails, exit 1 overrides the gate's
  exit 3

#### Scenario: Exit 3 writes everything first

- **WHEN** a triggered `--fail-on` run writes HTML, JSON, CI, manifest or index
- **THEN** every requested non-manifest output is written and machine stdout is
  emitted byte-identically to the same run without `--fail-on`
- **AND** the CLI exits 3
- **AND** one stderr line reads
  `tolkira: fail-on gate triggered (<matched statuses in canonical order>)`
- **AND** the manifest, when requested, differs only by the optional
  `gate: { failOn, triggered: true }` in canonical status order
  (`failed, undefined, ambiguous, pending, skipped, unknown`)

#### Scenario: Precedence

- **WHEN** a triggered gate run has a malformed input or a failed write
- **THEN** the CLI exits 1, not 3
- **AND** the failed-write error and partial-output rules are unchanged
- **WHEN** `--fail-on` has an invalid value
- **THEN** the CLI exits 2 before any input read or write

#### Scenario: Documentation example

- **WHEN** the CI docs examples are inspected by tests
- **THEN** they show `--fail-on failed,undefined,ambiguous` with exit 3 and the
  default failing-tests-exit-0 contract remains documented

### Requirement: Emit source-aware GitHub annotations under details

With `--details`, `--ci github` SHALL add `file=<display uri>,line=<line>[,col=<column>],title=<title>` only when display URI and positive line exist; otherwise keep location-less bytes. In all modes annotation text SHALL strip ANSI/OSC/bidi and C0/C1 controls except CR/LF and line separators U+2028/U+2029/U+0085, escape properties/messages (CR `%0D`, LF/line separators `%0A`), truncate by code point, and prevent command injection.

#### Scenario: Source properties present

- **WHEN** a failed scenario has `uri = "features/checkout.feature"`, `line =
  6`, `column = 3` and `--details` is set
- **THEN** the GitHub error line begins with
  `::error file=features/checkout.feature,line=6,col=3,title=` and ends with
  the escaped message after the command separator
- **AND** a notice for a skipped scenario with the same source includes the
  same file/line/col properties before its status title

#### Scenario: Source properties absent

- **WHEN** `--details` is set but a scenario has no positive line or an empty
  display URI, or `--details` is omitted
- **THEN** the annotation has no `file=`, `line=` or `col=` property
- **AND** ordinary annotation bytes remain identical to 0.8.0

#### Scenario: File property caveat and control escaping

- **WHEN** a location's display URI is shortened/de-homed or contains commas,
  colons, `%`, spaces, Unicode, CR/LF, ANSI or bidi controls
- **THEN** the `file` property is the sanitized display URI, not an absolute or
  cwd path, and is escaped by the property rules
- **AND** CR/LF/U+2028/U+2029/U+0085 in message text become `%0D`/`%0A`
  escapes while other C0/C1 controls are stripped
- **AND** documentation states that decoded display URIs may contain spaces or
  Unicode and GitHub's workspace file mapping is best-effort for the display
  URI (`docs/CI.md` note)

#### Scenario: Escaping and injection

- **WHEN** a title, message or file property contains `%`, `:`, `,`, newlines,
  ANSI/OSC sequences, bidi marks or `::error title=x::`
- **THEN** property and message separators are escaped
- **AND** ANSI/OSC/bidi/other controls are removed before truncation/escaping,
  while CR/LF are escaped as `%0D`/`%0A` (and U+2028/U+2029/U+0085 as `%0A`)
- **AND** the output remains one command line per annotation and cannot create
  an extra annotation

#### Scenario: Truncation boundary

- **WHEN** a title or message is longer than its code-point limit and contains a
  surrogate pair at the boundary
- **THEN** the value is cut at the limit and `[truncated]` is appended outside
  the escaped data
- **AND** no lone surrogate is emitted

### Requirement: Add a generic CI annotation format

The CLI SHALL accept `--ci generic` as a deterministic stdout annotation format: `tolkira: error:` for failing statuses, `tolkira: warning:` for skipped/pending/unknown, optional `<uri>:<line>[:<column>]: ` prefix, run-level error, caps (50 errors/20 warnings) with omission line, and a final `tolkira: summary:` line. Text SHALL be sanitized, single-line, code-point capped; generic SHALL own stdout, reject `--ci-out` and `--json` on stdout, and make no network call.

#### Scenario: Generic lines with and without location

- **WHEN** `--ci generic --details` runs with a failed scenario at
  `features/checkout.feature:6:3` and a skipped scenario without a line
- **THEN** the error line starts with `tolkira: error:
  features/checkout.feature:6:3: `
- **AND** the warning line starts with `tolkira: warning: ` without a location
- **AND** the file ends with the summary line and complete counts

#### Scenario: Generic sanitisation and caps

- **WHEN** a message contains newlines, `::error`, ANSI/bidi controls or is
  longer than 4,000 code points, and more than 50 errors exist
- **THEN** each annotation is one inert `tolkira:` line with whitespace
  collapsed and controls removed
- **AND** at most 50 errors and 20 warnings are emitted with an omitted count
  line
- **AND** the summary line keeps the complete counts

#### Scenario: Stdout combinations

- **WHEN** `--ci generic` is combined with `--ci-out` or with `--json` without
  `--ci-out`
- **THEN** the CLI exits 2 with the same stdout-conflict behavior as GitHub and
  Azure
- **AND** nothing is written

#### Scenario: Determinism and offline

- **WHEN** the same inputs and options run twice with `--ci generic`
- **THEN** the output bytes are identical
- **AND** no network, provider API or source-file read occurs

### Requirement: Show warnings and retries in Markdown CI under details

With `--details` and `--ci markdown` (or `--index` body), the formatter SHALL add after counts/baseline lines: `Warnings: <n> skipped attachment(s)` when skippedAttachments > 0, and `Retries: <r> retried scenario(s) · <f> flagged flaky` when r or f > 0 (`scenario` singular at 1, `flagged flaky` invariant; middle dot separator). Both lines SHALL be absent without `--details`.

#### Scenario: Detail lines

- **WHEN** a run with one skipped attachment, one retried scenario and one
  flagged-flaky scenario is formatted with `--ci markdown --details`
- **THEN** the output contains `Warnings: 1 skipped attachment` and
  `Retries: 1 retried scenario · 1 flagged flaky` in that order before the
  failed list or empty-run return
- **WHEN** two scenarios were retried, it uses `2 retried scenarios`
- **AND** repeating the run gives identical bytes

#### Scenario: Zero values omitted

- **WHEN** `skippedAttachments` is 0 and both `r` and `f` are 0 under
  `--details`
- **THEN** neither warnings nor retries line is emitted
- **WHEN** `--details` is absent
- **THEN** neither line is emitted even if the run has skips or retries

### Requirement: List named baseline changes in summary and Markdown CI

With `--baseline`, the summary `baseline` block SHALL add `newFailures` and `fixed` arrays after `counts` and before `notInThisRun`, each capped at 50 current-row entries sorted by feature, name, numeric/missing example, then URI; counts stay complete. Markdown CI SHALL add inert `### New failures`/`### Fixed` sections capped at 20 entries with omitted-count note; schema stays 2 and no-baseline/GitHub/Azure bytes stay unchanged.

#### Scenario: Summary baseline arrays

- **WHEN** a run with a baseline has two new failures (including a new
  scenario), one fixed row and one absent row
- **THEN** `baseline.newFailures` has the two current rows in sorted order
- **AND** `baseline.fixed` has the fixed current row
- **AND** `baseline.counts` stays complete and unchanged in meaning
- **AND** `schemaVersion` remains 2 and no `id` or baseline path is present

#### Scenario: Caps and ordering

- **WHEN** 60 rows are new failures with examples `#1.2`, `#1.10` and rows
  without `example`
- **THEN** `baseline.newFailures` has 50 entries sorted by feature, name,
  numeric example (missing last), then URI
- **AND** `counts.newFailures` is 60
- **AND** Markdown lists at most 20 entries and states the omitted count

#### Scenario: Inert Markdown lists

- **WHEN** a baseline feature/name contains HTML, backticks, newlines or
  Markdown links
- **THEN** the Markdown list renders it as inert code spans with line breaks
  collapsed
- **AND** no raw HTML, active link or image is created
- **AND** the existing `Baseline:` line stays byte-identical

#### Scenario: No baseline and other CI formats

- **WHEN** `--ci markdown` runs without `--baseline`
- **THEN** no baseline arrays or sections exist
- **AND** Markdown bytes are unchanged from 0.8.0
- **WHEN** `--ci github` or `--ci azure` runs with a baseline and another
  comparison surface
- **THEN** annotation bytes do not gain baseline lists

### Requirement: Align CI labels and add an optional history revision

`--ci markdown` SHALL use `Test time`; GitHub, Azure and generic final lines SHALL use `scenarios with results`. History SHALL accept optional `revision` (schema 1/2 unchanged) derived by the shared entry builder for `buildHistoryRun`/`generateReport({details:true,history})`: trim/strip controls/bidi, omit if empty, cap 200 code points; readers reject non-string, empty `""` or over-cap values. `--details`+`--history` requires a machine/CI surface.

#### Scenario: CI label alignment

- **WHEN** `--ci markdown` formats any run
- **THEN** the counts table row is `Test time` and no `Duration` row is emitted
- **WHEN** `--ci github`, `--ci azure` or `--ci generic` formats an empty or normal run
- **THEN** its final count line uses `scenarios with results`
- **AND** counts, caps and truncation limits are unchanged

#### Scenario: History revision copied and sanitized only with details

- **WHEN** a detail-mode run with `environment.ci.revision` also writes history
  through the CLI, `buildHistoryRun` or `generateReport({ details: true,
  history })`
- **THEN** the new history entry carries sanitized `revision`
- **AND** reading it back preserves the value
- **WHEN** the revision is empty/whitespace-only or controls-only after trim/strip
- **THEN** the entry has no `revision` key
- **WHEN** no detail revision exists or history is written without details
- **THEN** the entry has no `revision` key and the file bytes/id equal 0.8.0

#### Scenario: History revision validation and history/details surface

- **WHEN** a history file contains a non-string, empty (`""`) or over-cap
  `revision`
- **THEN** the reader refuses it with the existing file/reason error path and
  does not rewrite it
- **WHEN** `--out report.html --history history.json --details` is run without
  a machine/CI surface
- **THEN** the CLI exits 2 and writes nothing
- **AND** help and AGENT-INTERFACE document the required machine surface

### Requirement: Add a Markdown artifact index output

The CLI SHALL accept `--index <file>` as a validated atomic `0600` sole or additional output, written after ci-out and before manifest, with confirmation only when stdout is free and `Cannot write index to <target>` on failure. It SHALL contain the Markdown CI body plus `## Artifacts` with relative RFC 3986 links (including a requested manifest); cross-volume links exit 2 before writes; `--index` is a baseline surface and collides with inputs/baseline/outputs; manifest lists `index`.

#### Scenario: Complete index

- **WHEN** `--out report.html --pdf run.pdf --email email.html --ci markdown
  --ci-out summary.md --manifest run.json --index index.md` runs successfully
- **THEN** the index starts with the exact Markdown CI body
- **AND** `## Artifacts` lists report, pdf, email, ci-markdown and manifest in
  that order with relative links that resolve to the written files
- **AND** the manifest artifacts list includes `index` after `ci-markdown` and
  before the manifest's own end
- **AND** the confirmation order includes `Index written to ...` before
  `Manifest written to ...`
- **AND** JSON/CI stdout bytes are unchanged when they own stdout

#### Scenario: Encoding and POSIX/Windows paths

- **WHEN** artifact names contain spaces, Unicode, `#`, `%`, parentheses or a
  sibling/parent directory component on Windows or POSIX
- **THEN** links use `/` separators, keep `.`/`..` path segments, and
  percent-encode other UTF-8 bytes per RFC 3986
- **AND** artifact labels are inert escaped basenames capped at 200 code points
- **AND** two repeated runs produce byte-identical index files

#### Scenario: Cross-volume and collisions

- **WHEN** any index-linked artifact cannot be expressed relative to the index
  (for example another Windows drive/UNC)
- **THEN** the CLI exits 2 naming `--index` before any write
- **WHEN** `--index` is empty or names an input, baseline, logo, other output
  or path inside an input directory
- **THEN** the CLI exits 2 and nothing is written

#### Scenario: Index write failure and partial state

- **WHEN** writing the index fails after earlier outputs
- **THEN** the CLI exits 1 with `Cannot write index to <target>` and optional
  error code, no temp/UUID name and no partial index
- **AND** earlier outputs stay and manifest/stdout are skipped

#### Scenario: Index body with baseline and details

- **WHEN** `--index` is combined with `--baseline` and/or `--details`
- **THEN** the embedded Markdown CI body matches the same run's `--ci markdown`
  output including baseline lists/details lines
- **AND** the embedded body uses the shared canonical display URI (edge user
  name absent, idempotent) and no-baseline/no-details behavior remains the
  standard CI body

#### Scenario: Index as sole output and baseline surface

- **WHEN** `--index index.md` is the only output, or
  `--baseline previous.json --index index.md` is used with a valid schema-2
  baseline
- **THEN** the CLI exits 0 and writes the index
- **AND** the index contains the Markdown CI body, including baseline sections
  when a baseline is supplied
- **AND** `--static --index` without `--out` or `--pdf` still exits 2

### Requirement: Extend capabilities for the new outputs and gate exit

`--capabilities` SHALL remain schema 1 and include additive entries for
`ci-generic` (`--ci generic`) and `index` (`--index`) in the outputs list and
`exitCodes.gate: 3`, while keeping existing keys, values, deterministic order,
under-4,096-byte bound and pinned documentation example. It SHALL continue to
source every value from the module/type that enforces it.

#### Scenario: Capabilities document

- **WHEN** `tolkira --capabilities` runs
- **THEN** the outputs include `ci-github`, `ci-azure`, `ci-generic`,
  `ci-markdown` (with `fileFlag: --ci-out`), `history`, `manifest` and `index`
- **AND** `exitCodes` contains `generated: 0`, `inputOrWriteFailure: 1`,
  `usage: 2`, `gate: 3`
- **AND** the document is under 4,096 bytes and identical across repeated runs
- **AND** the `AGENT-INTERFACE.md` example equals the live document by test

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed security/bug/label fixes and version surfaces. No new runtime/peer dependency, network call, telemetry or attachment policy change is introduced.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci markdown`, `--email`, `--manifest`, `--history` and report
  API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass
  unchanged except the documented CI/GitHub label/security pins
- **AND** no new dependency appears in package metadata
- **AND** no network call is made

#### Scenario: Opt-in flag inventory

- **WHEN** the new flags (`--details`, `--fail-on`, `--index`, `--details`-gated
  locations, `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`,
  `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`) are absent
- **THEN** no corresponding new field, line, file, panel, annotation property or
  exit code appears in default outputs

### Requirement: Read a logo through one bounded handle

Logo reading SHALL validate extension, open once, `fstat` as a regular file, read at most `MAX_LOGO_BYTES + 1` bytes, reject extra bytes and non-regular handles, validate magic with a linear/backtracking-free SVG prefix scanner, close in all paths, and preserve valid data URIs/errors. Non-regular/oversized/invalid logos exit 2 before input reads and leave no output.

#### Scenario: Size and growth boundaries

- **WHEN** a logo is exactly 2 MB and valid
- **THEN** it is accepted and produces the same data URI as before
- **WHEN** a logo is one byte over 2 MB or grows after the handle is opened
- **THEN** reading stops at `MAX_LOGO_BYTES + 1`, the logo is rejected with the
  size error and the CLI exits 2 with no output/report written

#### Scenario: SVG prefix check is linear and matches valid prefixes

- **WHEN** an SVG logo starts with an XML declaration, optional DOCTYPE and
  repeated comments before `<svg>` within the 1,024-byte prefix
- **THEN** it is accepted with the same data URI
- **WHEN** a hostile SVG prefix repeats `<!--`/`-->`/`<?xml` or unterminated
  comment/doctype text near the first 1,024 bytes
- **THEN** the check completes in linear time without backtracking (bounded
  regression time/iteration assertion) and rejects or accepts deterministically
  and safely
- **AND** MAX_LOGO_BYTES + 1 read bound still applies to all logo sizes

#### Scenario: Non-regular and race fixtures

- **WHEN** the logo path is a directory, FIFO, device node, or is swapped
  before open to a non-regular target or after open to different contents
- **THEN** a non-regular opened handle is rejected without blocking or
  unbounded memory use and a post-open swap/growth cannot bypass the read cap
- **AND** the existing valid extension/magic checks still reject mismatches
- **AND** no partial output or temp file remains

#### Scenario: Platform coverage

- **WHEN** tests run on POSIX
- **THEN** FIFO/device/symlink-swap cases run; on Windows those fixtures skip
  cleanly with the file-based cases still run
- **AND** valid PNG/JPEG/GIF/WebP/SVG logo bytes and existing CLI logo tests
  stay green

### Requirement: Accept the slowest-scenarios option

The CLI SHALL accept `--slowest <n>`, strict positive decimal 1-50, requiring `--out` or `--pdf`; invalid values or missing report surface exit 2 before reads/writes. `renderReport` and `generateReport` file options SHALL accept `slowest?: number` (not stream or summarize APIs); invalid API values reject before rendering. `--slowest` only adds the report panel.

#### Scenario: Valid and invalid values

- **WHEN** `--slowest 10 --out report.html` is used
- **THEN** the command is accepted and the report contains the slowest panel
- **WHEN** `--slowest 0`, `--slowest 51`, `--slowest 01`, `--slowest 1.5` or
  `--slowest 10 --json` is used
- **THEN** the CLI exits 2, names the option and writes nothing
- **WHEN** the API receives an invalid `slowest`
- **THEN** it rejects with a clear error before rendering

### Requirement: Flatten history I/O error detail

`readHistory`'s `Cannot read history file <file>: <detail>` error and
`writeHistory`'s stored-schema peek I/O error (`Cannot write history file
<file>: <detail>`) SHALL each apply `oneLine` to both the file name and the
underlying I/O detail, so attacker-chosen path controls cannot echo. The
flattened messages are accepted; other history messages stay unchanged.

#### Scenario: History I/O errors have no raw control characters

- **WHEN** a history read or stored-schema write-peek fails with an I/O error
  whose path contains control characters or line breaks
- **THEN** the thrown message contains no raw control characters
  (`oneLine(detail)`), names the file, and no file is rewritten
- **AND** the read error keeps its `Cannot read history file` prefix and the
  write-peek error keeps its `Cannot write history file` prefix
- **AND** existing message tests except these explicit flattenings stay
  unchanged

### Requirement: Align summary CI URL and definition source with HTML

With `--details`, `environment.ci.url` SHALL use the same shared `safeCiUrl` result that HTML CI links use, while summary key order and schema 2 stay unchanged and default (no-`--details`) summary bytes stay identical. Summary `steps[].definitions[].source` SHALL use the same shared definition-source formatter as model and HTML.

#### Scenario: Credentialed or non-http CI URL omitted identically

- **WHEN** the first raw non-empty `meta.ci` block has a URL with credentials or a non-`http(s)` scheme plus a safe `name`, `revision`, `branch` and `tag`
- **THEN** `--details` summary `environment.ci` omits `url` and keeps only safe fields in existing key order (`name`, `revision`, `branch`, `tag`)
- **AND** HTML also omits the URL link without exposing credentials or URL text, and default summary JSON bytes are unchanged

#### Scenario: Safe CI URL is the normalized href on both surfaces

- **WHEN** `meta.ci.url` is `HTTP://CI.example.com/run 1` (an acceptable http(s) URL without credentials or controls)
- **THEN** both `--details` summary `environment.ci.url` and HTML CI `href` use the exact same normalized `url.href` (`http://ci.example.com/run%201`)

#### Scenario: Summary definition source uses the shared formatter

- **WHEN** an ambiguous step has a `stepDefinition` with a non-relative raw URI and line `9`
- **THEN** summary `steps[].definitions[].source` equals `${displayUri(uri)}:9`, matching the HTML definition source label

## MODIFIED Requirements

### Requirement: Use stable exit codes

The CLI SHALL return 0 on successful generation without a triggered gate, 1 on parse/read/render/engine/write failure, 2 on usage errors, and 3 when all outputs succeed but `--fail-on` triggers. Failing tests SHALL NOT fail generation without `--fail-on`. Precedence SHALL be 2, then 1, then 3, then 0; exit 3 SHALL preserve all non-manifest output and stdout bytes; the manifest alone adds the optional `gate` block.

#### Scenario: Failing tests still generate a report

- **WHEN** the input contains failed test results and `--fail-on` is absent
- **THEN** the CLI writes the report and exits with code 0

#### Scenario: Malformed input

- **WHEN** the input cannot be parsed
- **THEN** the CLI exits with code 1 and writes no partial report

#### Scenario: Missing arguments

- **WHEN** the user omits a required argument
- **THEN** the CLI exits with code 2 and prints usage

#### Scenario: Gate exit code

- **WHEN** a valid run triggers `--fail-on` and all outputs succeed
- **THEN** the CLI exits with code 3
- **AND** a remaining input or write failure exits 1 instead

### Requirement: Add a CI CLI mode

The CLI SHALL accept `--ci github|azure|generic|markdown` and `--ci-out <file>`, valid only with `markdown`. Without `--ci-out`, CI text owns stdout; exit codes stay unchanged except `--fail-on`; `--ci-out` SHALL NOT overwrite inputs, logo or `--out`. `generic` SHALL follow GitHub/Azure stdout rules and reject `--ci-out` or `--json` on stdout.

#### Scenario: CI without HTML

- **WHEN** the user passes `--ci github`, `--ci azure` or `--ci generic`
  without `--out`
- **THEN** the CLI summarises the inputs and writes annotations to stdout
- **AND** no HTML file is written

#### Scenario: CI with HTML

- **WHEN** the user passes `--out report.html --ci markdown`
- **THEN** the HTML report is written
- **AND** the Markdown summary is written to stdout or `--ci-out`

#### Scenario: Output-file safety

- **WHEN** `--ci-out` is used
- **THEN** the CI text is written atomically to a standalone file
- **AND** the path must not overwrite an explicit input, the logo or the `--out`
  file
- **AND** the collision is rejected even when neither file exists yet
- **AND** a file at the same path that starts with `## ` is a previous CI output
  and is not read as an input

#### Scenario: CI text is not mixed with human output

- **WHEN** `--ci` is used without `--json` and without `--ci-out`
- **THEN** stdout contains only the CI text
- **AND** the human “Report written to …” line is not printed

#### Scenario: Ambiguous stdout is rejected

- **WHEN** `--json` and `--ci` are combined without `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** for `azure`, `github` or `generic` the error does not suggest
  `--ci-out`
- **AND** no partial output or report is written

#### Scenario: Invalid combination

- **WHEN** `--ci` has an unknown value, a case-mismatched value, `--ci-out` is
  used without `--ci markdown`, or `github`/`azure`/`generic` is combined with
  `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** the error names the invalid option
- **AND** validation happens before any HTML, CI or index file is written

### Requirement: Warn on stderr about skipped attachments

When the CLI writes HTML or a PDF and the run skipped path attachments, the CLI
SHALL write one warning line to stderr after the file write succeeds, next to
the size warning. It SHALL keep stdout content, the JSON document, the CI text
and exit codes unchanged. `generateReport` SHALL expose the count as
`skippedAttachments`. With `--json --details` the summary carries the count-only
warning flag without printing the stderr warning on the summary-only path.

#### Scenario: HTML with skipped attachments

- **WHEN** the CLI writes an HTML report and the run skipped path attachments
- **THEN** stderr contains one warning line with the count and a placement hint
- **AND** stdout keeps its normal report confirmation

#### Scenario: HTML with JSON

- **WHEN** the CLI writes HTML with `--out` and also prints `--json`
- **THEN** the warning goes to stderr
- **AND** stdout contains only the JSON summary

#### Scenario: JSON only

- **WHEN** the CLI runs with `--json` and no HTML and without `--details`
- **THEN** stdout contains only the JSON summary
- **AND** the summary shape is unchanged
- **AND** no warning is written
- **WHEN** `--json --details` is used
- **THEN** the summary warning count is present and stderr still has no skipped
  attachment warning

#### Scenario: No skipped attachments

- **WHEN** no path attachment was skipped
- **THEN** no warning is written

### Requirement: Write a run manifest

The CLI SHALL accept `--manifest <file>` and write a deterministic schema-1 JSON document with status, counts, attachments, skipped-attachment count, files written before it, and first 10 failed rows (each `uri` using the shared canonical display URI); under `--details` rows add optional `line`/`column`, under `--fail-on` add `gate`, under `--index` artifacts include `index`. No timestamp/input path/duplicates; atomic `0600`; write failure exits 1 with no partial file.

#### Scenario: Summary-only run

- **WHEN** `--json --manifest run.json` is used without a report file
- **THEN** the manifest has an empty `artifacts` array
- **AND** it still carries the status, counts and first failures
- **AND** the default manifest has no `gate` key and no failure `line`/`column`

#### Scenario: Failure list

- **WHEN** 12 rows failed
- **THEN** `failures` has 10 rows in summary order
- **AND** each row `uri` is the shared canonical display URI (no user name,
  idempotent) and `counts.scenarios.failed` is 12
- **AND** an outline row carries its `example` coordinate

#### Scenario: Detail failure locations

- **WHEN** `--manifest --details` is used with 12 failed rows
- **THEN** `failures` has 10 rows in summary order
- **AND** rows with source locations carry optional positive `line`/`column`
- **AND** detail environment metadata de-homes or omits path-like values and
  leaks no user name
- **AND** `counts.scenarios.failed` is 12

#### Scenario: Gate fields

- **WHEN** `--manifest run.json --fail-on failed` is used on a failed run
- **THEN** manifest keys keep order with `gate` after `warnings` and before
  `artifacts`
- **AND** `gate` is `{ "failOn": ["failed"], "triggered": true }`
- **AND** `gate.failOn` uses canonical status order

#### Scenario: Hook-only failure

- **WHEN** a failed run hook leaves `status: failed` without a failed scenario
- **THEN** `failures` is an empty array
- **AND** the status and counts stay authoritative

#### Scenario: Manifest index artifact

- **WHEN** a failed run hook leaves `status: failed` and `--index` is also used
- **THEN** `failures` is an empty array and status/counts remain authoritative
- **AND** `artifacts` includes `{ "kind": "index", "path": "..." }` before the
  manifest is complete

#### Scenario: Collision and empty path

- **WHEN** `--manifest` names an input, the logo, another output, a path inside
  an input directory, or an empty path
- **THEN** the CLI exits 2 and nothing is written

#### Scenario: Write failure

- **WHEN** the manifest cannot be written after the report
- **THEN** the CLI exits 1 and names the manifest path
- **AND** the report stays and no partial manifest remains
- **AND** all later stdout, including `--json`/`--ci`, are skipped

#### Scenario: Machine stdout stays identical

- **WHEN** `--json` or `--ci` owns stdout and `--manifest` is also used
- **THEN** the machine bytes are unchanged

### Requirement: Order and path the manifest artifacts

Only `report`, `pdf`, `email`, `history`, `ci-markdown` and `index` files SHALL
appear in the manifest, in write order. Each `path` SHALL be relative to the
manifest file; an absolute artifact path SHALL be recorded as given only when no
relative path exists. A relative artifact path that cannot be expressed relative
to the manifest SHALL be a usage error before any write. The manifest file itself
SHALL be omitted. `--manifest` alone SHALL satisfy the at-least-one-output
requirement.

#### Scenario: Artifact list

- **WHEN** `--out`, `--pdf`, `--email`, `--history`, `--ci markdown
  --ci-out`, `--index` and `--manifest` are used together
- **THEN** the manifest lists report, PDF, email, history, `ci-markdown` and
  `index` once each, in that order
- **AND** its status, counts and attachments equal the summary values
- **AND** its paths are relative to the manifest file

#### Scenario: No index flag

- **WHEN** `--manifest` is used without `--index`
- **THEN** the artifact set and bytes are unchanged from 0.8.0

### Requirement: Document the history schema

The sidecar SHALL use schema 1 by default and 2 above limit 30 or when existing is 2; readers accept 1/2. Entries SHALL carry `id`, `recordedAt`, capped `title`, `status`, `counts`, `durationMs`, `attachments`, optional `flaky` and optional sanitized `revision` (1-200 code points, omit empty, reject non-string/empty/over-cap). No scenario/path data; reader ignores unknown fields; writer validates and caps at 1 MiB; shared builder derives `revision`.

#### Scenario: Aggregate-only entry

- **WHEN** a run is recorded
- **THEN** the entry contains only the documented aggregate fields
- **AND** old entries may omit `flaky` and `revision`
- **AND** a detail-mode entry may carry sanitized `revision`
- **AND** the documentation shows the schema, the retention/dedupe rules, the
  revision derivation rule and that a shared report embeds the prior-run
  aggregates it was generated with

#### Scenario: Writer matches the reader

- **WHEN** `writeHistory` receives a run with a field the reader rejects
  (including empty `""` or over-cap `revision`), an id longer than 128 UTF-16
  code units, or a serialized result above 1,048,576 bytes
- **THEN** it throws `Cannot write history file <file>: ...` and writes nothing
- **AND** the target file, if any, keeps its bytes

#### Scenario: Schema 2 is readable by 0.6 and rejected by 0.5

- **WHEN** a schema-2 sidecar is read by 0.6
- **THEN** it is accepted and the run fields are unchanged
- **WHEN** a 0.5 reader opens the same file
- **THEN** it exits 1 with `unsupported schema version "2"` and the file is not
  rewritten

### Requirement: Keep root configuration out of machine outputs and capabilities

Summary schema 2, manifest schema 1, history schema 1/2 and capabilities schema 1 SHALL remain the schema versions with or without attachment roots or 0.9 flags. Capabilities SHALL stay deterministic under 4,096 bytes, omit `--attachment-root`, equal bytes with/without roots, and additively include `ci-generic`, `index` and `exitCodes.gate: 3`. Without 0.9 flags summary/manifest keys stay 0.8.0-identical; no root path in any output.

#### Scenario: Summary and manifest schemas stay fixed

- **WHEN** a Playwright run with an out-of-root attachment uses
  `--attachment-root`, `--json` and `--manifest` without 0.9 opt-in flags
- **THEN** the summary has schema version 2 and its 0.8.0 keys only
- **AND** the manifest has schema version 1 and its 0.8.0 keys only
- **AND** `warnings.skippedAttachments` counts the out-of-root skip

#### Scenario: No root path is emitted

- **WHEN** configured roots cause an out-of-root skip
- **THEN** no configured root path introduced by the option appears in the HTML
  report, summary JSON, manifest, history sidecar, email, CI text or
  capabilities document
- **AND** no root path appears even with `--details`, `--index` or
  `--fail-on`

#### Scenario: Capabilities bytes stay unchanged

- **WHEN** `tolkira --capabilities` is run
- **THEN** stdout is one deterministic schema-1 document under 4,096 bytes with
  the 0.9 additive outputs/gate exit code and no `--attachment-root` key
- **AND** its bytes equal a run with no explicit roots
- **AND** `tolkira --help` documents `--attachment-root`

#### Scenario: Caps still fail

- **WHEN** an attachment inside an allowed root exceeds 50 MB or the run
  exceeds the 100 MB total attachment cap
- **THEN** generation still fails with the existing error and no partial report

### Requirement: Expose renderPdf

The package SHALL export `renderPdf(html, options)`, returning PDF bytes without writing files/launching servers, using the same optional engine. It SHALL accept the existing print state/timeout plus additive options `format?: 'a4'|'letter'` (default `a4`), `header?`, `pageNumbers?` (default false) and `title?` (header label, default `Tolkira report`). Defaults SHALL preserve 0.8.0; invalid values reject before rendering.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF and `renderPdf` is called with the same HTML
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without new options
- **THEN** it uses A4, no header/footer/page numbers and the existing timeout
  default
- **AND** output matches the 0.8.0 contract

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers`
  and `renderPdf` is called with `format: 'letter', header: true,
  pageNumbers: true`, title and the same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** invalid option values reject/exit 2 before writes as specified in
  `pdf-export`

### Requirement: Support title, metadata and output options

The CLI SHALL support a report title, repeated metadata entries, a logo, an accent colour, a size warning threshold, help, version and capabilities output. The API SHALL support title, metadata, logo and accent. The CLI SHALL require at least one of `--out`, `--pdf`, `--email`, `--json`, `--ci`, `--manifest` or `--index`. With `--static`, the CLI SHALL require `--out` or `--pdf` instead of accepting `--json` alone.

#### Scenario: Title and metadata

- **WHEN** the user supplies a title and metadata entries
- **THEN** the generated report contains the escaped title and metadata

#### Scenario: Help

- **WHEN** the user requests help
- **THEN** the CLI prints usage and exits successfully

#### Scenario: Static output surface

- **WHEN** `--static` is used with only `--json`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`

#### Scenario: Index as sole output

- **WHEN** `--index index.md` is used with no other output surface
- **THEN** the CLI exits 0 and writes the index
- **AND** no report, PDF, email, JSON or CI output is written

### Requirement: Read an explicit baseline summary

The CLI SHALL accept `--baseline <file>` as a read-only schema-2 summary and SHALL require `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`. A colliding path SHALL exit 2; a missing, unreadable, non-regular, oversized, invalid or wrong-schema baseline SHALL exit 1, writing nothing.

#### Scenario: Baseline with a report

- **WHEN** `--out report.html --baseline previous.json` is used with a valid
  schema-2 baseline
- **THEN** the report contains the comparison panel
- **AND** the baseline file's bytes and modification time are unchanged

#### Scenario: Static report with a baseline

- **WHEN** `--static --baseline previous.json --out report.html` is used with a
  valid schema-2 baseline
- **THEN** the process exits 0
- **AND** the report is the static form
- **AND** the baseline comparison panel is visible without JavaScript
- **AND** the document has one `<main>` and no `<script>`

#### Scenario: Missing baseline

- **WHEN** `--baseline missing.json` is used
- **THEN** the CLI exits 1 and names the file
- **AND** no report, JSON, CI text, email or index is written

#### Scenario: Wrong schema

- **WHEN** the baseline is a history sidecar (any schema version) or any version
  other than 2
- **THEN** the CLI exits 1 and names the supported version
- **AND** no output is written

#### Scenario: Baseline surface required

- **WHEN** `--baseline previous.json` is used with only `--email`, or with only
  `--ci github` or `--ci azure`
- **THEN** the CLI exits 2 and names the surfaces that show the comparison
- **AND** nothing is written

#### Scenario: Baseline path collision

- **WHEN** `--baseline` names an input, the logo, `--out`, `--pdf`, `--email`,
  `--history`, `--ci-out`, `--manifest`, `--index`, or a path inside an input
  directory, even when the baseline file does not exist
- **THEN** the CLI exits 2 and writes nothing

#### Scenario: Oversized or non-regular baseline

- **WHEN** the baseline is larger than 10,485,760 bytes, a directory, a symlink
  to a directory or another non-regular file
- **THEN** the CLI exits 1 and names the file and the limit
- **AND** a summary larger than 10 MiB cannot be a baseline
- **AND** no output is written

#### Scenario: BOM and `..` URI

- **WHEN** the baseline starts with a UTF-8 BOM or carries a `..` segment in a
  scenario URI
- **THEN** the BOM is stripped before parsing
- **AND** the URI is passed through the canonical display-URI rule (percent
  fixed point, terminal stripping, in-memory dot/`..` resolution with home-root
  protection), never resolved against the file system

#### Scenario: Encoded baseline identity

- **WHEN** a baseline scenario or current row has an absolute/file/drive/UNC/
  authority or relative URI
- **THEN** the comparison uses the canonical decoded display URI for identity,
  re-normalising stored baseline URIs through `displayUri` when read
- **AND** some old encoded URIs still match; mismatches arise only where the
  fallback feature changed or the old stored display text differs after
  re-normalisation, and old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0 (no automatic migration)

#### Scenario: Help lists the option

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--baseline <file>`

#### Scenario: Index is a baseline surface

- **WHEN** `--baseline previous.json --index index.md` is used with a valid
  schema-2 baseline
- **THEN** the CLI exits 0 and writes the index with baseline comparison
  Markdown
- **AND** no report, PDF, JSON or CI output is required

### Requirement: Emit GitHub Actions annotations

Tolkira SHALL emit the report summary as GitHub Actions workflow commands: failed/undefined/ambiguous errors, skipped/pending/unknown notices, unexecuted counts separately, and a final notice with every non-zero status bucket and unexecuted count. All modes strip ANSI/OSC/bidi and C0/C1 except CR/LF and line separators U+2028/U+2029/U+0085; properties escape `%`, CR, LF, `:`, `,`; messages escape `%`, CR/LF and line separators as `%0D`/`%0A`; ordinary text bytes stay unchanged.

#### Scenario: Failed scenario annotation

- **WHEN** the summary contains a failed scenario with a feature, name and URI
- **THEN** the output contains an error annotation with that identity
- **AND** the first failure message is included when present
- **AND** the annotation is not treated as HTML

#### Scenario: Skipped and empty runs

- **WHEN** the summary contains skipped scenarios or no scenarios
- **THEN** skipped scenarios produce notice annotations
- **AND** an empty run produces a single “No scenarios” notice

#### Scenario: Non-passing status coverage

- **WHEN** the summary contains undefined, ambiguous, pending or unexecuted
  scenarios
- **THEN** undefined and ambiguous are error annotations
- **AND** pending is a notice annotation
- **AND** unexecuted scenarios are counted in the final notice
- **AND** the final notice contains every non-zero status bucket

#### Scenario: Escaping

- **WHEN** a scenario name or failure message contains `%`, `:`, `,`, CR, LF,
  ANSI/OSC/bidi, another C0/C1 control or U+2028/U+2029/U+0085
- **THEN** property values escape `%`, CR, LF, `:` and `,`
- **AND** message text escapes `%`, CR and LF and renders line separators as
  `%0A`
- **AND** ANSI/OSC/bidi and other C0/C1 controls except CR/LF and the line
  separators are stripped before truncation/escaping
- **AND** the output remains one workflow command per line

#### Scenario: Annotation injection is data

- **WHEN** a scenario name or message contains `\n::error title=x::`
- **THEN** it remains part of the original annotation
- **AND** it cannot create a second workflow command

#### Scenario: Annotation cap

- **WHEN** more than 50 error scenarios (failed, undefined or ambiguous) are
  present
- **THEN** at most 50 error annotations are emitted
- **AND** a notice states how many more were omitted
- **AND** the final count notice keeps the exact failure count

#### Scenario: All-mode sanitisation and default bytes

- **WHEN** a summary is formatted with `--ci github` without `--details`
- **THEN** ANSI/OSC/bidi and C0/C1 controls are stripped and CR/LF or line
  separators in message text are escaped as `%0D`/`%0A`
- **AND** ordinary text output bytes remain identical to 0.8.0
- **AND** no `file=`, `line=` or `col=` property is emitted
