# Proposal — Tolkira 0.9.0 Focus Bundle

## Why

Tolkira 0.8.0 is released. **No remote tracking issue exists for this change
yet**; this OpenSpec change is the local tracking contract until an issue is
filed. The user approved (2026-12-19, D10b) filing one GitHub meta-issue with
the slice checklist before code starts, after an independent IR review per
`docs/agents/review.md`; only the IR-reviewed public-safe body is posted and
referenced in slice commits.

The user chose the **Focus Bundle for release 0.9.0**: the CI-Gate + Agent-Modell
direction plus the acute hardening, verification, public-hygiene and selected
product wins approved for this release. The work is an umbrella of separately
committable slices, not one giant change. Two post-0.8.0 scans found no open
GitHub issues and identified the relevant trigger-gated work in
`docs/BACKLOG.md`: B-050 (named baseline lists and report change filter), B-077
(Markdown artifact index), B-078 (bounded logo reads), B-069 (featureless
Messages feature grouping), B-067 (display-URI de-homing edges), B-073
(CodeQL/Scorecard workflow hardening), the 0.8.0 MKT positioning review,
Playwright native-depth and Email/PDF polish candidates, and B-076 (final
attempt numbering). B-070 is deferred (see below). The user also chose the
strongest CodeQL setup: a committed advanced-configuration workflow with
JavaScript/TypeScript and Actions, the strongest supported query suite and a
weekly schedule; this explicitly overrides B-073's no-new-weekly-job preference
for CodeQL. GitHub default setup is disabled (`state: not-configured`, verified
2026-12-22) and advanced workflow run `50934069483` on `3e815ed` succeeded with
SARIF uploaded (recorded in D8 and S20). The open CodeQL alert inventory
(GitHub API, 2026-12-22; 32 open total) separates inherited default-setup
alerts #1/#3/#6 from advanced-run alerts #7–#36 (created 2026-12-22T00:23:08Z
by run `50934069483` on `3e815ed`, `security-and-quality` suite). Inherited:
#1 (logo SVG ReDoS) is fixed by S7 (verified fixed 2026-12-20), #3
(inline-script CSP end-tag parser, `src/render/chunks.ts:32`) remains open
until S21, and #6 (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) is
an open test-only finding to dismiss as used-in-tests or fix alongside S21 (not
fixed by S21's `src` change); #2/#4/#5 were dismissed as test-only and need no
code change. Advanced run: source #12/#13 (`js/file-system-race`,
`src/compat/options.ts:183`, `src/input/load.ts:152`) and scripts #7–#11
(`js/insecure-temporary-file` #7–#9 in `scripts/bench-compare-contract.mjs`,
`js/file-system-race` #10–#11 in `scripts/bench-compare.mjs`/`scripts/stress.mjs`)
are open trigger-gated B-095/B-096 (not fixed); tests/fixtures #14–#36 (23
findings) are open test/fixture findings in B-097, candidates for
dismiss-as-used-in-tests or the next maintenance/security pass; no API
dismissals made. The user
finalized D1–D10 and D10b on 2026-12-19 (see Decisions below): Scorecard
publishes results publicly, the index links the requested manifest, and filing
the IR-reviewed meta-issue before code is approved.

The 0.8.0 machine and CI surface is deliberately stable: default reports,
summary, CI, email, history and manifest bytes are pinned, JSON summary is
schema 2, and failed tests exit 0. The focus bundle keeps that default contract:
new capabilities are opt-in and additive, no summary schema version 3 is
introduced, and no breaking API or package change is planned. Intentional
changes are limited to explicitly listed bug fixes, security hardening, CI
label corrections, baseline-present output, public documentation/metadata and
the 0.9.0 release version. All slices are gated by their own Red tests, reviews,
and gates so each can be implemented, committed and reviewed independently.

## What Changes

### 1. Core CI-Gate + Agent-Modell (slices S1–S6, dependencies S1 → S3 → S4 → S6 → S5; S2 after S1)

- **S1 — Opt-in extended run model (`--details`).** Add optional additive
  fields to the schema-2 JSON summary behind `--details`: scenario source line
  and column (with the existing display URI), rule name and real background
  labels, retry count and flagged-flaky aggregate information, skipped-attachment
  warning count, and available run metadata (producer/runtime/OS/CPU/protocol,
  CI name/safe URL/revision/branch/tag, input-derived timestamps). The
  summary/generate APIs accept an optional detail flag defaulting to off.
  Without the option, summary bytes, key order and `schemaVersion: 2` are
  unchanged, existing readers and the baseline reader ignore the optional
  fields, and there is no schema version 3. Manifest failures gain optional
  location fields only under the detail mode.
- **S2 — Opt-in CI failure gate (`--fail-on <statuses>`).** Accept a
  comma-separated non-empty subset of `failed`, `undefined`, `ambiguous`,
  `pending`, `skipped`, `unknown`. The gate triggers when any executed
  scenario has a listed status **or** the overall summary status is listed:
  a matching executed scenario, a hook-only failed run for `failed`, or a
  zero-executed/no-failed-hook run (overall `unknown`) for `unknown`; a
  hook-only failed run is `failed`, not `unknown`, and unexecuted rows never
  match by their individual `unknown` status. It exits with dedicated code 3
  **after** every requested output and machine stdout have been written; all
  non-manifest outputs and machine stdout are unchanged and the manifest alone
  gains the optional `gate` decision. Usage errors stay 2;
  parse/read/render/write failures stay 1 and take precedence. Without
  `--fail-on`, failed tests still exit 0. The agent snippet exit-code text is
  updated in this slice (PSA review) so it never remains incomplete.
- **S3 — Source-aware CI annotations and generic fallback.** Under `--details`,
  GitHub Actions error/notice annotations add `file=`, `line=` and optional
  `col=` properties from the sanitised display source location; missing
  locations fall back to the existing location-less annotation. GitHub
  annotation text is sanitised against ANSI/OSC/control/bidi spoofing and
  workflow-command injection in every mode (a security fix; ordinary text bytes
  stay unchanged). A new `--ci generic` stdout format provides a provider-neutral
  `tolkira: error|warning:` fallback with location prefix and bounded output.
  Azure stays location-less; `--ci-out` stays Markdown-only. Under `--details`,
  Markdown CI adds deterministic skipped-attachment and retry/flaky signal
  lines.
- **S4 — Baseline depth B-050 with report filter.** With `--baseline`, the
  summary block gains sorted, capped named `newFailures` and `fixed` arrays in
  addition to its complete counts and absent-row list; the HTML comparison panel
  lists both with localized headings; Markdown CI appends inert named lists.
  The report gains an opt-in-when-baseline `change` filter (All / New failures /
  Fixed / Changed) with URL state, keyboard access, count updates and static/print
  behavior. Baseline-present outputs change intentionally; no-baseline HTML,
  summary and CI bytes stay identical (filter assets are conditional on a
  baseline). No automatic baseline writer. Email baseline depth is deferred.
- **S5 — Markdown artifact index B-077 (`--index <file>`).** Write one
  deterministic Markdown file containing the run's Markdown CI body plus an
  Artifacts section with relative, RFC 3986 percent-encoded links to files
  requested before the index, plus a requested manifest written after it.
  Cross-volume or non-relative targets are usage errors before any write; the
  index is validated like another output, written atomically with mode `0600`
  before the manifest, and listed in the manifest as `index`.
- **S6 — CI polish and history revision alignment.** Align CI labels with the
  report (`Test time`, `scenarios with results` across Markdown, GitHub, Azure
  and generic), update the history sidecar with additive optional `revision?`
  when a detail-mode summary carries a CI revision (sanitized; omitted when
  empty after trim/strip; existing schemas 1/2 stay valid, entries without
  revision unchanged; shared builder parity for `buildHistoryRun`/
  `generateReport({details:true, history})`), and keep manifest/capabilities
  alignment current. Documentation notes that `--details` with `--history`
  needs a machine surface (`--json`/`--ci`/`--manifest`/`--index`); `--out
  --history --details` alone exits 2. History without HTML and run-hook detail
  are deferred.

### 2. Acute hardening fixes (slices S7–S9; independent, sequence after core to reduce shared-file conflicts)

- **S7 — B-078 bounded logo read.** Read the logo through one opened handle with
  a descriptor `fstat` that requires a regular file, a bounded read of at most
  `MAX_LOGO_BYTES + 1` bytes, rejection of the extra byte, a size/magic check and
  guaranteed close. Reject FIFOs, devices, directories, symlink swaps and growth
  races without blocking or allocating unbounded memory. Replace the SVG magic
  sniff regex with a backtracking-free/linear prefix check (CodeQL alert #1) and
  add adversarial `<!--`/`-->` regression tests. Valid logo outputs are
  unchanged; failures exit 2 before input content is parsed. This slice is the
  user-approved Focus Bundle override of B-078's note that it should be a
  separate dedicated OpenSpec change; S20 records that override.
- **S8 — B-069 featureless Messages grouping.** A Messages input without a
  Gherkin feature document builds one synthetic feature row per source (raw
  pickle URI or one shared fallback key) from the scenario's display URI/name
  fallback so failed scenarios are visible in HTML and counted in JSON
  (`counts.features` and the scenario `feature` fallback agree). Synthetic rows
  append after real features in model order while HTML keeps its exception-first
  order; order, tags, matrix, triage, row links and baseline identity stay
  consistent (including nameless real features, whose missing, empty or
  whitespace-only name uses the same `displayUri(uri)`/`Feature` fallback
  resolved from its feature document; first document for a duplicate URI, last
  definition for a duplicate scenario AST id); HTML feature/matrix source-label
  and triage tooltip suppression when identical to the feature name; empty or
  whitespace-only scenario names get a localized report fallback while summary
  names stay raw; ordinary named real-feature inputs remain byte-identical. This
  is a documented bug fix; old 0.8 featureless baselines with `feature: ""` and
  blank/whitespace-only real-feature-name baselines need re-baselining with
  0.9.0.
- **S9 — B-067 display-URI hardening (canonicalize-then-redact revision).**
  Reduce `displayUri`/`analyzePath` through one canonical pipeline: full
  fixed-point percent decoding (all layers, strict UTF-8, invalid escapes
  literal and stable, `GAP` tokens transparent inside `%HH` and between percent
  bytes and absorbed, so `%4\u00071` -> `A` and `%C3%\u0007A9` -> `é`), explicit
  VT-style terminal/control state machine (7-bit ESC, CSI finals/aborts with the
  drive colon guard whose gap-transparent lookahead skips removable
  controls/escape spans, OSC/DCS/APC/PM/SOS with BEL/ST/ESC-\ terminators,
  8-bit C1 introducers, C0/Cf/Cs/bidi/line controls, unterminated strings
  consume the remainder), then one home/authority/drive/dot redaction pass using
  an internal gap token (no raw offset maps, raw slices, 4-pass cap, provisional
  separators, global state or recursion). Leading `GAP` tokens are retained for
  classification/pattern matching and omitted only on emission; `GAP`
  substitution for `[A-Za-z]:`/`file:` restores only a swallowed letter with a
  visible colon (`a\u0007/b` stays relative `a/b`), while leading-GAP CSI/file
  examples (`\u001b[0C%3A/Users/...`, `\u001b[0f%69le:/home/...`) still
  de-home. The authority `@` fold is scoped to literal `userinfo@host` in
  segment 0 or a non-empty segment 0 plus the first later segment `k >= 1`
  containing a visible `@` (segments `0..k` fold through the last `@`; skipped
  when a home/Users/Documents marker appears among segments `0..k-1`), so split
  pre-`@` userinfo is never emitted (`file://alice%2Fbob%40localhost/login.feature`
  -> `login.feature`, `file://alice%2Fbob%40localhost/home/alice/proj/login.feature`
  -> `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`) while
  ordinary path `@` is preserved (`proj/login@x.feature`,
  `@scope/pkg/login.feature`); a gap-bearing authority region is dropped
  without emitting its tokens, but if its joined tokens or host gap-tolerantly
  match a home/homePrefix marker (`home`, `Users`, `Documents and Settings`) it
  still counts as a home root. For this check a visible `@` is a marker
  boundary: split the joined authority-region tokens and host tokens on every
  visible `@` and test each resulting part gap-tolerantly (part edge ends the
  marker, trailing dots/spaces and `GAP` tokens allowed; empty parts ignored),
  so marker matching ignores surrounding userinfo (e.g. the fold form
  `Users` `GAP` `@localhost` yields matching part `Users` `GAP` and
  `localhost`). A synthetic home segment is prepended after the
  dropped authority, before the path tokens, so empty/GAP-only/whitespace/dot
  segment skipping, `..` resolution with home-root protection and drive/file +
  `mnt`+letter removal run first, and the home-pair rule then drops adjacent
  home/homePrefix segments and the next surviving path segment as the user
  (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, `absolute: true`, parts `['proj','login.feature']`;
  pipeline-order `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` and
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  with `absolute: true`, parts `['proj','login.feature']`;
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` with
  `absolute: true`, parts `[]`; privacy-first over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`),
  while hidden authorities whose tokens/host do not match a home marker keep
  the dropped-authority behavior (`file://alice\u001b[0@localhost/home/<user>/proj/login.feature`
  -> `proj/login.feature`); privacy-first over-drops such as
  `file://server/proj/login@x.feature` -> `x.feature` and
  `file://localhost/@scope/pkg` -> `scope/pkg` are documented trade-offs.
  Relative paths (no
  `file:` scheme, `//` authority, leading `/` or drive letter plus `/` on the
  canonical stream) are NEVER home/drive/file/dot-redacted and are only
  canonicalized/trimmed (controls/escapes stripped, backslashes normalized,
  valid percent escapes decoded, edge whitespace trimmed); relative output
  stays byte-identical only when the canonical visible text equals the input
  and is not passed through the absolute leading-marker guard (so
  `http://host/path` stays byte-identical and idempotent). Absolute/file/drive/
  UNC/authority forms emit canonical decoded visible text, with the scoped
  fail-closed authority fold, drive removal before `mnt`+letter WSL mounts,
  concrete `file:` forms (`file:home/<user>` -> `""`;
  `file:home/<user>/proj/login.feature` -> `proj/login.feature`) and preserved
  privacy rules for multi-layer encoding, adjacent homes, trailing Windows
  dots/spaces, encoded authority/userinfo and dot/`..` cancellation. Attachment
  bodies, logs and the compat raw URI sidecar stay unchanged; stored baseline
  URIs are re-normalised through `displayUri` when compared, so some old
  encoded URIs still match while mismatches arise only where the fallback
  feature changed or the old stored display text differs after re-normalisation;
  old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0 (no automatic migration).

### 3. Verification and security tooling (S10–S11 and S21; S21 before S20)

- **S10 — CodeQL advanced configuration (strongest setup).** The user chose a
  committed `.github/workflows/codeql.yml` advanced-configuration workflow (not
  GitHub default setup) for `javascript-typescript` and `actions`, using
  `security-and-quality` when supported (otherwise `security-extended`), on
  push to main, pull request, weekly schedule and manual dispatch, with
  least-privilege permissions, SHA-pinned actions (verified at implementation
  time; no guessed pins), workflow tests and actionlint/zizmor. GitHub default
  setup and advanced configuration cannot coexist; the admin switch disabled
  default setup via the API (`state: not-configured`, verified 2026-12-22), and
  advanced workflow run `50934069483` on `3e815ed` succeeded with SARIF
  uploaded. Open alert inventory (32 open on 2026-12-22) separates inherited
  default-setup alerts #1/#3/#6 from advanced-run alerts #7–#36 (run
  `50934069483` on `3e815ed`, `security-and-quality`). Inherited: #1 (logo SVG
  ReDoS) is fixed by S7 (verified fixed 2026-12-20), #3 (`js/bad-tag-filter`,
  `src/render/chunks.ts:32`) remains open until S21, and #6
  (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) is an open test-only
  finding to dismiss as used-in-tests or fix alongside S21 (not fixed by S21's
  `src` change); #2/#4/#5 dismissed test-only. Advanced run: source #12/#13
  (`src/compat/options.ts:183`, `src/input/load.ts:152`) triaged to open
  trigger-gated B-095, scripts #7–#11 (`scripts/bench-compare-contract.mjs`,
  `scripts/bench-compare.mjs`, `scripts/stress.mjs`) to B-096, and tests/fixtures
  #14–#36 (23 findings) to B-097 as open candidates for dismiss-as-used-in-tests
  or the next maintenance/security pass (none fixed; no API dismissals). The
  weekly schedule is an explicit override of B-073's no-new-weekly-job
  preference and S20 updates B-073.
- **S11 — OpenSSF Scorecard workflow (publishes results publicly).** Add a
  least-privilege Scorecard workflow on main push and `workflow_dispatch` only
  (no new repository weekly cron; B-073 preference kept), with
  `publish_results: true` and `id-token: write` scoped to the Scorecard analysis
  job for the public OpenSSF Scorecard API/badge, plus SARIF upload. Verify
  exact upstream publishing permissions/restrictions (including whether
  `actions: read` is required, top-level/job limits and trigger restrictions)
  and record that evidence before pinning tests/SHAs; document public API/badge
  publication without claiming replacement of any upstream scan; verify
  actionlint/zizmor and workflow-contract tests. The expected branch-protection
  finding reflects the currently unprotected main branch and is not a code
  defect or a settings change in this bundle.
- **S21 — CSP inline-script end-tag hardening (CodeQL alert #3).** Fix
  `inlineScriptHashes` to parse HTML-compliant `</script` end tags (whitespace,
  attributes and appended `/`, case-insensitive) and not match `</scriptx>` or
  over-capture into a later script, with regression tests and unchanged CSP
  bytes for existing reports. Inherited default-setup alert #6
  (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) is an open test-only
  finding to dismiss as used-in-tests or fix alongside S21; S21's `src` change
  does not fix it (tracked in B-097); #2/#4/#5 were dismissed as test-only and
  need no code change. Advanced-run alerts #7–#36 are separate open
  trigger-gated follow-ups in B-095–B-097, not fixed by S21.
- **Dependency-review-action decision:** deferred for 0.9.0 because no licence
  or dependency-diff policy has been approved; see Deferred below.

### 4. Public docs and positioning cleanup (slice S12; after core, before release)

- Correct README competitor facts: no stale “Unmaintained since Oct 2024” claim;
  use the verified facts (dormant Oct 2024–Nov 2026, 7.2.1 patch on 2026-11-25,
  91 open issues verified 2026-12-19), refresh the check date and remove stale
  `0.6.0` qualifiers in README and `docs/AGENT-INTERFACE.md`; rename the
  version-pinned screenshot to a neutral name and update references.
- Add the B-058 untrusted/CI-input rationale to README and the agent snippet:
  test results and attachments are untrusted, bound Playwright reads with
  `--attachment-root`, keep inputs/outputs out of scanned trees, and do not treat
  machine outputs as redacted.
- Mention the `cucumber-html-reporter` migration path in the npm description.
- Remove public market-evidence download figures and preliminary
  name/trademark/clearance notes from `docs/PRODUCT.md`; move internal research
  only to the gitignored `research-internal/` workspace, never to public files.
  Do not invent or add new market numbers. No product-code change in this slice.

### 5. Product wins (chosen subset; slices S13–S18, after hardening; S19 small fix)

- **S13 — Playwright file-level grouping option.** Opt-in project/file grouping
  (`--playwright-group-by project|file`, default project; matching API option)
  splits a multi-file project feature into one feature per project+file when
  requested, with deterministic naming, inherited file, rules, summary and
  baseline consistency. Default project grouping is byte-identical. Baseline
  identity requires the same grouping mode on both sides; switching modes needs
  re-baselining.
- **S14 — Slowest scenarios (opt-in report panel).** `--slowest <n>` (file
  report API option, not on `summarizeReport`/stream) adds a server-rendered
  “Slowest scenarios” list for the top `n` executed scenarios by duration
  (1–50), with links, duration, status and source; localized (note `{count}` =
  rows actually shown), print/static-safe, no client script, default bytes
  unchanged.
- **S15 — Email configurable failure cap (B-026).** `--email-limit <n>` /
  `EmailOptions.maxFailed` (default 5, range 1–50) changes the number of failed
  scenarios listed in the email; default email bytes stay unchanged and the
  existing plural/rest wording and 100 KB budget hold.
- **S16 — Email opt-in short error snippets (B-025 subset).** `--email-errors` /
  `EmailOptions.includeErrors` adds a sanitised, escaped, one-line 200-code-point
  failure snippet under each listed failed scenario. Off by default; error text
  remains unredacted when opted in; metadata in email stays deferred.
- **S17 — PDF paper size (B-030).** `--pdf-format a4|letter` /
  `PdfOptions.format` selects Letter or A4 (default A4, 12 mm margins); default
  PDF bytes remain unchanged.
- **S18 — PDF header and page numbers (B-021/B-022).** Opt-in `--pdf-header`
  (repeats the escaped report title) and `--pdf-page-numbers` (language-neutral
  `X / Y` footer) enable Chromium header/footer templates; no URL or date, no
  injection from the title, default PDF unchanged.
- **S19 — B-076 final attempt label.** Retried scenarios show the localized
  “Final attempt” label next to Earlier attempts instead of the raw attempt
  index; single-attempt report output stays byte-identical. Summary `attempt`
  stays the raw attempt index.

### 6. Release preparation (slice S20; after all slices, including S21, are green and reviewed)

- Prepare the 0.9.0 release locally: version bump, changelog with Added /
  Changed / Fixed / Security and migration notes (featureless baselines with
  `feature: ""` and blank/whitespace-only real-feature-name baselines and
  Playwright grouping-mode baselines need regeneration, while hardened display
  URIs are re-normalised through `displayUri` when compared so mismatches arise
  only where the fallback feature changed or the old stored display text differs
  after re-normalisation; revised history CLI semantics; B-078 override,
  B-073 weekly CodeQL schedule override and Scorecard public-publishing
  decision with no new weekly cron; CodeQL default-setup disabled evidence),
  refreshed agent/capability/manifest examples, build-parity/declaration
  re-pins, NOTICE verification, backlog resolution and deferred entries
  (including B-073 update, Scorecard public results/badge and disabled
  default-setup evidence), full host matrix on the packed tarball, pre-release
  audit and final gate. **No tag, stage or publish without the user's explicit
  0.9.0 approval.**

## Breaking-change policy

The chosen direction has **no breaking change**: summary stays schema 2 with
opt-in additive fields (D1), history stays schema 1/2 with an additive optional
field, manifest/capabilities stay schema 1 with additive entries, new features
are opt-in and the default exit 0 contract is preserved. Any future breaking
API/schema proposal must be flagged as Breaking in its slice's design and
release notes with a migration section and updated docs/tests before
implementation. Intentional non-breaking behaviour changes in 0.9.0 are
limited to the bug/security fixes (B-078 + SVG ReDoS, B-069, B-067, B-076 on
retried rows, CSP script end-tag parser S21), CI label/safety corrections
(GitHub control sanitisation and label alignment are separable changes),
baseline-present outputs, public docs/metadata and the version bump. Migration
notes: featureless Messages baselines with `feature: ""`, blank-named
real-feature baselines (`feature: ""`/whitespace) and baselines created under a
different Playwright grouping mode need regeneration with 0.9.0. Other stored
baseline URIs are re-normalised through `displayUri` when compared, so old
encoded URIs still match where the rest of the identity agrees; mismatches
arise only where the stored fallback `feature` text changed or the old stored
display text, after re-normalisation, still differs from the current display
text. Old baseline fallbacks may still render stale user-name text until
re-baselined with 0.9.0; there is no automatic migration.

## Deferred with reason

- **Dependency-review-action (B-073 part):** deferred; a PR-only workflow needs
  an approved licence and severity/diff policy; adding a default policy would
  be arbitrary. Revisit when the user picks `fail-on-severity`/licence rules;
  then a one-workflow slice with test coverage.
- **Playwright native-depth remainder:** project filter (needs project metadata
  and shared client-filter integration; keep trigger), step filter for >30-step
  scenarios (client-bundle/report-budget trigger), copy failure prompt
  (client-bundle/prompt review trigger), earlier-attempt image budget expansion
  (flake-forensics trigger), expected-failure retry nuance (user report/fixture
  trigger).
- **Email remainder:** B-023 `.eml` draft and B-024 inline/CID logo (MIME/header
  encoding, CRLF injection, CID/mail-client compatibility and host matrix before
  a sending-adjacent output), B-025 metadata in email (privacy/size, trigger
  request), metadata snippets in email. B-026 and error snippets are included.
- **PDF remainder:** B-027 tagged PDF (needs manual screen-reader/reading-order
  verification and Chromium version evidence; trigger an accessibility/
  compliance requirement), B-028 size cap/streaming, B-029 Chromium OS sandbox,
  custom paper beyond A4/Letter and landscape.
- **Report/agent remainder:** B-070 tag `<select>` clipping at 320 px/200 %
  (native-select replacement needs a cross-engine toolbar design and shared
  client budget; trigger shell/filter rework or user report); JUnit testcase
  `file`/line extraction (no standard line attribute; changing URI affects
  grouping/baseline identity; trigger producer fixture); run-hook detail in
  summary/CI; history from `--json`/`--ci` without HTML; email baseline depth;
  B-068 producer-text redaction.
- **Out of scope / non-goals:** split assets/external attachments (ADR 0006),
  lazy rendering, themes/charts gallery, live server, CI provider API calls or
  PR comments, SMTP/mail sending, new locales/RTL, scenario-level history/run
  store, automatic baseline writer, trace viewer/screenshot diffing, a second
  machine model file, SARIF/JUnit output, extra CI providers beyond `github`,
  `azure`, `markdown`, `generic`, and release tag/stage/publish.

## Capabilities

### Modified Capabilities

- `cli-api`: extended summary option and API, `--fail-on` gate/exit 3,
  source-aware GitHub/generic CI annotations, Markdown details and label
  alignment, baseline summary/CI lists, `--index` contract, capabilities/
  manifest/history alignment, bounded logo read, and `--slowest`/Playwright
  option validation.
- `input-formats`: source/rule/background extraction rules, opt-in aggregate
  warnings/retries, featureless Messages grouping fix, display-URI hardening,
  Playwright file-level grouping option.
- `report-rendering`: baseline panel named lists, baseline change filter,
  slowest-scenarios panel, featureless Messages feature row, final-attempt
  label, HTML-compliant CSP inline-script hashing (S21).
- `localisation`: new English/German baseline list, filter, slowest-panel,
  final-attempt and email-error labels; machine surfaces stay English.
- `email-summary`: configurable failure cap and opt-in sanitised failure
  snippets; defaults unchanged.
- `pdf-export`: opt-in Letter format, header title and page numbers; defaults
  unchanged.
- `release`: CodeQL advanced-configuration workflow contract (JS/TS + Actions,
  strongest query suite, weekly schedule with recorded B-073 override,
  default-setup disable switch and verified disabled state), Scorecard
  public-publishing workflow contract
  (`publish_results: true`, job-scoped `id-token: write`, public results/badge,
  no new weekly cron), workflow-pin/lint coverage across all workflows,
  least-privilege permissions.

### New Capabilities

None.

## Impact

- Code/docs/tests across the slices listed above; new workflow files,
  regression fixtures and browser/PDF/email tests; no new runtime or peer
  dependency for product code. `THIRD-PARTY-NOTICES.md` is expected unchanged
  unless a bundled dependency version changes; verify in S20. Changelog gets one
  0.9.0 entry in S20; version literals change only in S20 after separate user
  approval for the release.
- Default output expectations: core new features are opt-in; existing default
  report, summary, email, history and manifest outputs stay byte-identical
  without the new flags/baseline, except the explicitly documented fixes and
  CI/GitHub safety/label corrections. `--help`, `--capabilities`, public
  declarations, baseline-present outputs and retried-scenario HTML are
  intentionally re-pinned once per touching slice with gate evidence.
- Host validation: report-shell/input/email/PDF slices run the relevant
  `docs/DROP-IN-VALIDATION.md` rows (or record a written user-approved
  exception) and record host pins/results; S20 runs the full five-row matrix on
  the packed tarball before any tag/stage/publish.
- Review sets per slice are listed in `design.md`: SCR, CR, DAR, STR always for
  code; triggered SEC, UXR, ILA, CMP, PCA, PSA and MKT as applicable; PIR + DXR
  before implementation; CMP for report features; MKT before release.

## Decisions (D1–D10 and D10b) — decided by the user on 2026-12-19

All D1–D10 and D10b decisions were made by the user on 2026-12-19; no decision
remains open before implementation. Detailed alternatives and effects are in
`design.md`. Production code still starts only after the recorded decisions are
reflected in the approved spec, PIR + DXR review passes, and each slice's tests
are written Red first.

1. **D1 — Summary model (chosen):** additive optional fields under schema 2
   behind `--details`; schema 3 and a separate `--model` file are not chosen.
2. **D2 — Gate (chosen):** six non-passing statuses, match any executed
   scenario **or** the overall run status (hook-only failed is `failed`, not
   `unknown`; empty/no-failed-hook is `unknown`), dedicated exit code 3 after
   all writes, CLI-only.
3. **D3 — CI annotations/polish (chosen):** source properties only under
   `--details`, GitHub + `--ci generic`, Azure unchanged, `--ci-out`
   Markdown-only; unconditional security sanitisation (GitHub control/C0/CRLF
   escaping) and CI label alignment (`Test time`, `scenarios with results` in
   Markdown/GitHub/Azure/generic) both included. Docs state `file=` is a
   best-effort report-relative/de-homed display URI.
4. **D4 — Baseline + filter (chosen):** named lists in summary/HTML/Markdown CI
   plus the baseline change filter with conditional assets and `?change=`
   state; email baseline depth deferred; `changed` = any `change` claim.
5. **D5 — Index (chosen):** `--index <file>` with CI body + relative RFC 3986
   links, written before manifest (which lists it), and the index **links the
   requested manifest** written after it; cross-volume usage error before
   writes. The alternative to omit the manifest link is not chosen.
6. **D6 — Alignment (chosen):** history gets additive optional `revision?`
   (schema 1/2 unchanged, shared builder sanitization, omit when empty after
   trim/strip, reader rejects `""`), capabilities stays schema 1 with additive
   outputs/gate code, manifest stays schema 1; history without HTML deferred.
   `--details` with `--history` requires a machine surface; `--out --history
   --details` alone exits 2.
7. **D7 — Hardening (chosen):** bounded-handle logo reader with linear/
   backtracking-free SVG prefix check (S7 overrides B-078's dedicated-change
   note); featureless Messages fallback changes summary `feature`/
   `counts.features` (re-baseline old featureless `feature: ""` and
   blank-named real-feature `feature: ""`/whitespace baselines); display-URI
   hardening re-normalises stored baseline URIs through `displayUri` when
   compared, so mismatches arise only where the stored fallback feature text
   changed or the old stored display text, after re-normalisation, still
   differs from the current display text; old baseline fallbacks may still
   render stale user-name text until re-baselined with 0.9.0 (no automatic
   migration); S21 fixes CSP script end-tag parsing. Inherited #2/#4/#5
   dismissed as test-only; inherited #6 test-only; advanced-run #7–#36 tracked
   as open B-095–B-097 (not fixed).
8. **D8 — Workflows (chosen):** CodeQL **advanced configuration** via committed
   `.github/workflows/codeql.yml` (`javascript-typescript` + `actions`,
   `security-and-quality` if supported else `security-extended`, push/PR/weekly
   schedule/dispatch, least privilege, verified SHA pins; GitHub default setup
   disabled via admin API switch, `state: not-configured` verified 2026-12-22,
   and advanced run `50934069483` on `3e815ed` succeeded with SARIF uploaded;
   weekly schedule explicitly overrides B-073 and S20 updates B-073; open alert
   inventory 32 total on 2026-12-22: inherited #1 fixed by S7 (verified fixed
   2026-12-20), #3 open until S21, #6 open test-only to dismiss as
   used-in-tests or fix alongside S21 (not fixed by S21's `src` change), #2/#4/#5
   dismissed test-only; advanced-run #7–#36 source #12/#13 B-095, scripts
   #7–#11 B-096, tests/fixtures #14–#36 B-097 all open trigger-gated follow-ups,
   none fixed or dismissed). **Scorecard publishes results publicly**:
   `publish_results: true`
   and job-scoped `id-token: write` for the OpenSSF Scorecard API/badge, on
   push to main + `workflow_dispatch` only (no new weekly repo cron, honouring
   B-073; upstream `workflow_dispatch` experimental behavior verified and
   documented), least privilege, SARIF upload; results/badge documentation and
   workflow restrictions/tests/actionlint/zizmor updates. Dependency-review-
   action deferred for lack of an approved licence/severity policy.
9. **D9 — Product wins (chosen):** Playwright file grouping + slowest
   scenarios; email cap + opt-in error snippets; PDF A4/Letter + header/page
   numbers; all remaining product candidates deferred with triggers.
10. **D10 — Docs/quick fixes/release (chosen):** include B-076 only; **B-070 is
    explicitly deferred**; docs cleanup as approved; S21 CSP parser fix before
    S20 0.9.0 release-prep slice; release prep local only with tag/stage/publish
    requiring separate explicit approval.
11. **D10b — Meta-issue (chosen):** file one GitHub meta-issue with the slice
    checklist before code starts (task 0.4), after independent IR review per
    `docs/agents/review.md`; body public-safe, no sensitive internals, issue
    referenced in commits. This change does not post the issue itself.
