# Proposal — Tolkira 0.9.0 Focus Bundle

## Why

Tolkira 0.8.0 is released. The user approved (2026-12-19, D10b) filing one
GitHub meta-issue with the slice checklist before code starts, after an
independent IR review per `docs/agents/review.md`; only the IR-reviewed
public-safe body was posted. It was filed as
[#38](https://github.com/Silasoa/tolkira/issues/38) after IR PASS
(2026-12-19), and slice commits reference #38; this OpenSpec change remains
the local tracking contract.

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
SARIF uploaded (recorded in D8 and S20). The CodeQL alert inventory at
approval (GitHub API, 2026-12-22 snapshot; 32 open CodeQL alerts) separated
inherited default-setup alerts #1/#3/#6 from advanced-run alerts #7–#36
(created 2026-12-22T00:23:08Z by run `50934069483` on `3e815ed`,
`security-and-quality` suite). Scorecard SARIF uploads separately added 11 open
Scorecard code-scanning alerts #37–#47 (created 2026-12-22T12:17:23Z:
BranchProtection, PinnedDependencies ×6, Fuzzing, Maintained, CodeReview,
CIIBestPractices); they are not CodeQL or B-097 findings. Inherited: #1 (logo
SVG ReDoS) was fixed by S7 (verified fixed 2026-12-20), #3 (inline-script CSP
end-tag parser, `src/render/chunks.ts:32`) was fixed by S21's `src` change, and
#6 (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) was fixed in S23's
test helper (not by S21's `src` change); #2/#4/#5 were dismissed as test-only
and need no code change. Advanced run: source #12/#13 (`js/file-system-race`,
`src/compat/options.ts:183`, `src/input/load.ts:152`) were fixed in S23
(B-095); scripts #7–#11 (`js/insecure-temporary-file` #7–#9 in
`scripts/bench-compare-contract.mjs`, `js/file-system-race` #10–#11 in
`scripts/bench-compare.mjs`/`scripts/stress.mjs`) were fixed in S23 (B-096);
tests/fixtures #14–#36 (23 findings) were handled in S23 (B-097): #14–#23/#34
fixed in test code and #6 fixed in the test helper, verified post-push, and
golden-fixture #24–#33/#35–#36 dismissed as `used in tests` on 2026-12-22 and
read back (see `s23-evidence.md`). The user finalized D1–D10 and D10b on
2026-12-19 and D11 on 2026-12-22 (see Decisions below): Scorecard publishes
results publicly, the index links the requested manifest, filing the
IR-reviewed meta-issue before code, S22 parser property tests, S23
CodeQL/test-hygiene pass, and S20 release asset attestation; on 2026-12-22
the user also approved B-097 fixture dismissals (executed in S23 after
fixes/verification; 12 dismissed and read back) and immutable-release
enablement (executed by the coordinator in S20 on 2026-12-23 after
release-workflow asset-before-publish ordering/read-back verification;
post-enablement GET `{"enabled":true,"enforced_by_owner":false}`, new releases
only). S20 and S28 maintained status (2026-12-24 — release completed):
Tolkira **0.9.0 is released and verified**. All pre-S28 user scope/action
approvals are executed; S23 completed and verified on 2026-12-22 (Red
`8e4cc9b`, implementation `28144e1`–`d5908ac`); S22 completed and verified on
2026-12-22 (Red `d817a34`; evidence in `red-run-s22.md`). S20 21.1–21.4
(including 21.3 on `a32fd56`, CI run `51439630530` green, subsequent approved
dispositions through `726faed` leaving 0 CodeQL and 10 expected Scorecard
alerts open) are done, S28 (pre-tag hardening, scope approved 2026-12-23,
PIR/DXR PASS and maintainer spec approval on 2026-12-24, contract commits
`5d36caa`/`57f383a`/`53d046a`) completed tasks 29.1–29.7 with 29.6/29.7
reviews all PASS on `9b7a709`/`9b16a8b`/`045cf60` and pre-tag CI run
`51490234198` green on `045cf60`, tag `v0.9.0` was cut on `045cf60`, release
workflow run `51494298067` succeeded (attempt 2 after a capacity-only
`gate-macos` cancellation), npm `latest` is `0.9.0`, GitHub Release `v0.9.0`
is published and immutable with 5 SHA-verified assets, and task 21.5
post-approval online and offline `gh attestation verify` PASSed on both
tarball and SBOM on 2026-12-24 (meta-issue #38 closed). Earlier dated pending
notes below stay historical as recorded. PIR and
DXR blind reviews of the S22/S23/S20 contract
additions PASSed on 2026-12-22 (contract 4d53117, clarifications aad9f9d).
The S24/S25 contract additions PASSed PIR + DXR re-review on 2026-12-22 (PIR
on `529e357`, DXR on `2beeba1`). On 2026-12-22 the user requested a small UI
bug-fix pass and lightweight local visual history after the internal 2026-12-22
UI audit (`research-internal/ui-audit-2026-12-22.md`, gitignored; never
committed). Two pre-S20 contract slices were added: **S26** (client-side report
UI bug fixes after S25, before S20) and **S27** (local-first visual gallery dev
tooling, not a product feature and not an S20 dependency). The S26/S27 contract
additions PASSed focused PIR + DXR re-review on 2026-12-22 (contract `5fa3fbd`,
fixer `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`). On 2026-12-23 the
user approved the scope of **S28** (pre-tag release-candidate hardening and
ledger closure, tracked under meta-issue #38); S28 runs after S20-C and before
any 0.9.0 tag request.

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

### 3. Verification, security tooling and pre-tag hardening (S10–S11, S21–S23, S27, S28; S21–S23 before S20; S28 after S20-C and before any 0.9.0 tag; S27 local dev tooling, not an S20 gate)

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
  uploaded. CodeQL alert inventory at approval (32 open CodeQL alerts,
  2026-12-22 snapshot) separated inherited default-setup alerts #1/#3/#6 from
  advanced-run alerts #7–#36 (run `50934069483` on `3e815ed`,
  `security-and-quality`). Separately, Scorecard SARIF uploads added 11 open
  Scorecard code-scanning alerts #37–#47 (not CodeQL/B-097 findings).
  Inherited: #1 (logo SVG ReDoS) was fixed by S7 (verified fixed 2026-12-20),
  #3 (`js/bad-tag-filter`, `src/render/chunks.ts:32`) was fixed by S21's `src`
  change, and #6 (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) was
  fixed in S23's test helper (not by S21's `src` change); #2/#4/#5 were
  dismissed test-only. Advanced run: source #12/#13 (`src/compat/options.ts:183`,
  `src/input/load.ts:152`) were fixed in S23 (B-095), scripts #7–#11
  (`scripts/bench-compare-contract.mjs`, `scripts/bench-compare.mjs`,
  `scripts/stress.mjs`) were fixed in S23 (B-096), and tests/fixtures #14–#36
  (23 findings) were handled in S23 (B-097: #14–#23/#34 test-code fixes, #6
  test-helper fix, #24–#33/#35–#36 `used in tests` dismissals on 2026-12-22
  after post-push test-code verification and read back). S23 completed and
  verified 2026-12-22 (see `s23-evidence.md`). The weekly schedule is
  an explicit override of B-073's no-new-weekly-job preference and S20 updates
  B-073.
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
  defect or a settings change in this bundle. Scorecard SARIF uploads also
  created 11 open Scorecard code-scanning alerts #37–#47 (separate from the 32
  CodeQL alerts and outside B-097 scope); S20 documents that Signed-Releases
  improvement is gradual over the last five releases.
- **S21 — CSP inline-script end-tag hardening (CodeQL alert #3).** Fix
  `inlineScriptHashes` to parse HTML-compliant `</script` end tags (whitespace,
  attributes and appended `/`, case-insensitive) and not match `</scriptx>` or
  over-capture into a later script, with regression tests and unchanged CSP
  bytes for existing reports. Inherited default-setup alert #6
  (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) was a test-only
  finding fixed in S23's test helper (not by S21's `src` change); #2/#4/#5
  were dismissed as test-only and need no code change. Advanced-run alerts
  #7–#36 were handled in S23 (B-095–B-097), not by S21.
- **S22 — Parser property/fuzz tests with `fast-check` (before S20).** Use
  exact devDependencies `fast-check` `4.11.1` and `@fast-check/vitest` `0.6.2`
  (verified 2026-12-22; dev-only, no runtime dependency or bundle change;
  `package.json`/`package-lock.json` and packed tarball metadata bytes/hash
  change, 100 entries stay) for bounded deterministic property tests of the
  legacy JSON, Messages NDJSON, JUnit XML and Playwright JSON parsers: fixed
  seeds, bounded runs/sizes/depth, explicit timeouts, normal return or
  ordinary-`Error` rejection (never hang/crash/non-Error/unbounded allocation),
  determinism, no Playwright path-attachment reads, real bugs fixed with
  narrowed regressions, default bytes/fixtures unchanged. `docs/BACKLOG.md`
  B-073 records that property tests are now scheduled in 0.9.0 S22 for four
  parsers including Playwright, not post-release or a separate change.
- **S23 — CodeQL security pass and test hygiene (before S20).** Fix B-095
  handle-based bounded reads in `src/input/load.ts` and `src/compat/options.ts`
  (preserve bytes, errors, duplicate/BOM behavior, warnings and cap order;
  tight bundle headroom 130/65/348 B, reuse/compact first and ask the user if a
  ceiling cannot be met); fix B-096 secure exclusive mode-`0600` fixture/runner
  creation and handle-based static/stress reads in
  `scripts/bench-compare-contract.mjs`, `scripts/bench-compare.mjs` and
  `scripts/stress.mjs` with tests/probes; test hygiene B-085 (`oneLine(detail)`
  flattened history I/O error details for read and write-peek), B-086
  (reconciled: existing `test/history-window.test.ts:486-503` already pins
  exact 1,048,576 bytes accepted and +1 rejected, no duplicate row), B-087
  shared filesystem probe helper (including the S7 copy), B-090 scoped
  `isContained` zero-I/O spy; and
  B-097 test-code fixes (#14–#23 handle snapshots, #34 conditional fillStyle,
  #6 HTML-compliant test scanner; golden fixtures untouched); golden-fixture
  alerts #24–#33/#35–#36 were user-approved for `used in tests` dismissal on
  2026-12-22 and dismissed in S23 after post-push test-code verification (12
  alerts dismissed and read back) with no CodeQL settings or `paths-ignore`
  changes. S23 completed and verified on 2026-12-22 (Red `8e4cc9b`, commits
  `28144e1`–`d5908ac`; evidence in `s23-evidence.md`). Verify alerts via
  read-only API after push; run
  input-adapter host rows 1–5 or record a written approved exception; review
  set SCR CR DAR STR SEC PCA.
- **S27 — Lightweight local visual gallery / visual history (dev tooling).**
  Add `scripts/visual-gallery.mjs`, strict TypeScript/NodeNext declarations
  `scripts/visual-gallery.d.mts` for test imports of exported helpers, and npm
  script `visual:gallery`, using the existing Playwright devDependency and the
  built `dist/cli.js` (no new dependency, no product bundle change, no
  default-test browser launch, no CI gate). Capture a deterministic
  fixture/state/viewport/color-scheme matrix from the 2026-12-22 audit (demo
  combination, empty-statuses, tag, baseline new-failure/fixed, failed-log,
  static; default, failed-off, preset, search hit/no-match, baseline fixed,
  dark, 1440×900, 390×844, 320×700 + 200 % text, Details, lightbox,
  print/static) into gitignored `.tmp/visual-history/<YYYY-MM-DD>-<sha7>/` base
  run directories: when the base exists (same-day/same-sha iterations), append
  a unique suffix and never overwrite a prior run. Each run has `manifest.json`
  (git SHA and dirty state, tag, unique run dir/suffix, Node/Playwright
  versions, engine/OS, report hashes, captures with
  state/viewport/color-scheme/selectors/actions), a self-contained local
  `index.html` comparing latest vs the previous distinct same-engine/OS run
  found from history (relative images, no network; same-sha before/after
  iterations work), a `latest.json` pointer updated only after success, and
  optional explicit `--compare <prev>` canvas pixel-diff (`diff.png`/`diff.json`,
  same engine/OS only including same-sha previous dirs, manual threshold, never
  in `npm run check` or CI). Unit tests cover pure helpers/matrix/manifest/guard
  logic without heavy browser work, including non-clobbering run dirs and
  previous distinct same-engine/OS selection; add a workflow doc for agents
  (`docs/agents/visual-history.md`, linked from
  `CONTRIBUTING.md`/`docs/README.md`) covering same-sha before/after
  iterations. Generated screenshots/manifests stay ignored and untracked;
  workspace `package.json` gains only the script entry (packed metadata
  changes, 100 entries stay; no dist/runtime change).
- **Dependency-review-action decision:** deferred for 0.9.0 because no licence
  or dependency-diff policy has been approved; see Deferred below.
- **S28 — Pre-tag release-candidate hardening and ledger closure
  (user-approved scope 2026-12-23; after S20-C and before any 0.9.0 tag; full
  contract in design S28 section, tasks §29 and spec deltas).**
  1. **HTML `ci.url` parity with `--details` summary:** one shared `safeCiUrl`
     (exported from internal `src/report/index-run.ts` and imported by
     `src/summary.ts`, `src/report/model.ts` and `src/render/ci.ts`, never
     exported from `src/index.ts`) enforces one rule — absolute `http:`/`https:`
     URL, no `username`/`password`, no raw control/line-break characters
     (`\p{Cc}\p{Zl}\p{Zp}`), returning normalized `url.href` or omitting the
     URL. Only a credential-free absolute `http(s)` URL without raw control or
     line-break characters becomes an HTML link or `--details`
     `environment.ci.url`; a rejected URL never appears in `href` or visible
     text, `ci.name` renders as plain escaped text, and with neither name nor
     safe URL the CI name row is omitted. First raw non-empty CI block freeze
     and summary ambiguous-only vs model all-`stepDefinitionIds` emission
     rules are preserved.
  2. **One shared definition-source formatter:** shared `definitionSourceOf`
     (exported from internal `src/report/index-run.ts`, used by model
     `ReportStep`, summary `steps[].definitions[].source`, and directly in
     HTML `definitionSource` and `data-search` without re-running
     `displayUri`) formats a raw `uri`/`line` pair once via `displayUri(uri)`
     plus `:${line}` only for a positive safe integer `line` (else bare
     `displayUri(uri)` when non-empty, omitted when empty); `displayUri` is
     never called on an assembled `uri:line` string. Summary emits
     `definitions` for ambiguous steps in the default summary (not
     `--details`-only) while model builds them for all `stepDefinitionIds`.
     Normal relative URIs and default golden/fixture report bytes stay
     unchanged.
  3. **Legacy argument/docString/keyword shape validation:** `validateStep`
     in `src/input/legacy.ts` requires each `arguments` element to be a
     non-null, non-array object (`isRecord`: `value !== null && typeof value ===
     'object' && !Array.isArray(value)`), defined `arguments[].content` and
     camelCase record `docString.content`/`value` to be strings, and `keyword`
     (step and element) to be a string when present and non-null (omitted or
     `null` keyword stays valid). Failures start with exact prefix
     `"Invalid legacy JSON in <source>: "` (colon + space) with no `TypeError:`
     text in final stderr (non-string `element.keyword` gets a clean
     `keyword must be a string.` message and non-string `element.type` mapping
     failures strip leading `TypeError:` in the clean catch), exit 1 and write
     no output files. Snake_case `doc_string` (present with `value`/
     `content_type` in `test/fixtures/legacy/cucumber-jvm-hook-output.json`)
     remains pre-existing unread adapter behavior untouched and not rejected.
     Legacy screenshots/embeddings/attachments and valid shapes stay unchanged.
  4. **`markdown-it` patch security refresh:** bump existing runtime
     dependency range `^15.2.0` to `^15.2.1` (upstream release 2026-12-23:
     "Fixed slow parsing of deeply nested images and brackets" via
     `parseLinkLabel` label-position caches, plus 999-code-point reference
     label limit and silent-mode linkify fix). Update lockfile (`resolved`/
     `integrity`), `build-parity`/`report-surfaces` dependency pins; add a
     bounded ReDoS acceptance guard on nested image/bracket descriptions
     through `renderDescription`/`renderReport` within a generous 5 s budget
     and unchanged alt-text/escaping policy. Deterministic TDD-Red is the pin
     tests failing on `^15.2.0`/lockfile 15.2.0 before the bump.
  5. **Ledger, docs, Dependabot and issue #38 hygiene:** historical labels for
     2026-12-22 approval/status snapshots; accurate per-alert reasons for the
     10 accepted-open Scorecard findings; resolve B-018 ID collision (rename
     CR-only entry to unused `B-098` and note its archive origin) and stale
     B-001/B-002/B-007/B-079 notes; record S28 legacy-shape resolution target
     on B-018; record the 2026-12-23 post-0.9.0 governance ratchet and combined
     structure release decision (with OpenSpec + PIR/DXR + maintainer approval
     gate, public `index.d.ts` byte-identical, `report-client.ts` untouched)
     and the archive-time doc-test path decoupling note; Dependabot `ignore`
     rules for `playwright`/`@playwright/test` versions `>=1.66.0 <2.0.0`
     keeping the 1.65 pin; coordinator-only `gh` update of #38 checklist after
     the green gate. `SECURITY.md` bytes (packed file) change, so S20 packed
     tarball hash/size record is refreshed in S28/21.5 notes, not silently.

**Explicit runtime-dependency written reason (AGENTS.md gate, user-approved
scope 2026-12-23):** `markdown-it` is an **existing** external runtime
dependency (never bundled — `tsdown.config.mjs` `neverBundle` lists
`package.json` dependencies) bumped from `^15.2.0` to `^15.2.1` solely for the
upstream 15.2.1 security fix ("Fixed slow parsing of deeply nested images and
brackets", published 2026-12-23) protecting `renderDescription` on untrusted
Gherkin descriptions. Zero new package names, zero transitive dependency
changes expected (`linkify-it` stays within `^6.1.2`, audited via lockfile and
`npm audit` = 0), zero devDependency range changes (`playwright` dev
`^1.65.0` and `@playwright/test` dev `^1.64.1` stay unchanged, and
`playwright-core` peer `^1.65.0` is unchanged; lockfile Playwright packages
stay `1.65.x`). Maintainer spec approval of S28 covers this patch
range bump and the Dependabot `ignore` rules for `playwright` and
`@playwright/test`.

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

### 5. Product wins (chosen subset; slices S13–S18, after hardening; S19 small fix; S26 UI audit bug-fix pass after S25)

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
  existing plural/rest wording and typical 100 KB budget hold (escape-heavy
  names or messages can exceed it).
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
- **S24 — Incident panel follows active filters (bug fix).** Client-side filter
  hiding the incident scenario's row also hides `#incident` and restores it
  when the row is visible, including search/tag/status/preset and URL state;
  static/no-JS behavior unchanged; the first of three intentional default
  report byte changes (shared client bundle/pins), S14 → S24 → S25 → S26
  sequential.
- **S25 — Collapsible "What happened" incident panel.** Default expanded
  localized toggle (`client.incidentToggleCollapse`/`client.incidentToggleExpand`,
  `aria-expanded`/`aria-controls`, accessible name contains visible label),
  in-memory toggle state, static/no-JS/print/PDF expanded, `renderIncident(...,
  staticMode=true)` bytes unchanged; second of three intentional default report
  byte changes in 0.9.0 (after S24, before S26). Full contract in design §6.7–§6.8 and report-rendering spec;
  PIR + DXR re-review PASSed on 2026-12-22 (PIR `529e357`, DXR `2beeba1`).
- **S26 — UI audit bug-fix pass (client-side report shell; after S25, before
  S20).** From the 2026-12-22 user report/audit: normalize search queries
  consistently so whitespace-only input normalizes to empty (no `?query`, all
  rows visible, triage/sources visible, no note/highlights; input event runs
  `apply()` and updates the full live count) and fresh-load `?query=%20%20`/
  `?query=+` behaves like a normal unfiltered load (live region stays empty on
  fresh load until an input/filter event runs `apply()`, full count after);
  exclude non-DETAILS incident rows (`div.scenario`) from the 20-row search
  auto-open cap and expanded/note counts so only real `details[data-scenario]`
  rows count (helper takes only real detail rows or an explicit detail flag);
  keep `#tolkira-search-note` current after Expand all, Collapse all and manual
  `<details>` toggles (no stale "20 of N expanded" or "open the rest" when no
  closed visible detail remains); defer fresh-load `revealHash()` until the
  window `load` event when `document.readyState !== 'complete'` using
  `window.addEventListener('load', revealHash)` (run immediately when
  `document.readyState === 'complete'`) so initial `#scenario-*` deep links keep focus on the target
  summary in Chromium, Firefox and WebKit (hidden targets stay skipped per S24
  because restored URL state and baseline script apply before `load`;
  `#incident` behavior preserved); clean recognized lowercase `hide`, `tag`
  and `query` URL params via `syncUrl` when their effective state is empty
  after parsing (unknown/empty values, whitespace-only query; duplicates
  collapse) while preserving case-variant `HIDE`/`TAG`/`QUERY` keys and
  unrelated params/hash untouched; hide the S14 slowest panel while any shared
  search/tag/status/preset filter state is active (same whole-panel rule as
  triage/sources; `?change=` alone leaves it visible, combined shared filter
  hides it) and restore it when cleared, with static/no-JS unchanged. Keep
  S24/S25 semantics, static incident/server markup, summary/CI/email/history/
  manifest/capabilities/help/version and `renderIncident(..., staticMode=true)`
  bytes intact; no new catalog key or script file/CSS change expected at S26
  implementation (the S26 review fix pluralizes the existing `client.searchNote`
  en/ de copy and updates its English description; catalogs are regenerated and
  the 21 `client.*` keys stay; the post-S26 CI fix for issue #38 (`26c2a3b`,
  historical/pre-hardening) later added `overflow-wrap:anywhere` to shared
  `.triageCounts`, +23 B `REPORT_CSS` = 45,979 B, measured cli
  492,634/493,000 B (366 B), index 418,821/419,000 B (179 B), compat/client/
  ceilings unchanged and re-pinned report bytes; the post-S26 CSS hardening
  follow-up now adds +95 B to shared `REPORT_CSS` for `.triage h2`/`.triageLead`
  wrapping, shrinkable `.triageStatus` and `.triageScenarios a`, final
  `REPORT_CSS` = 46,074 B (SHA-256 `45e90718…`), measured cli
  492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), compat/ceilings
  unchanged, and re-pins affected static and non-static report bytes; see
  `s26-evidence.md`). This is the third intentional default non-static report/client-script
  byte change in 0.9.0 (via `CLIENT_SCRIPT` after S24/S25; pre-S26 post-S19
  baseline client 16,604/17,000 B (396 B headroom), cli 492,132/493,000 B
  (868 B), index 418,319/419,000 B (681 B), compat 18,696/300 B under
  18,715/306 B ceilings (19/6 B); the post-S18 491,892/418,079 B sizes are
  historical). S26 implementation measured `CLIENT_SCRIPT` 16,995/17,000 B
  (5 B), cli 492,539/493,000 B (461 B), index 418,726/419,000 B (274 B); the
  S26 review fix (pre-CI-fix history) measured `CLIENT_SCRIPT` 16,999/17,500 B
  (501 B headroom; cap raised stepwise from 17,000 B under the recorded
  2026-12-22 lead budget decision and fresh 2026-12-22 public-safe market
  comparison), cli 492,611/493,000 B (389 B), index 418,798/419,000 B (202 B),
  compat 18,696/300 B unchanged; no bundle ceiling was changed. The 17,500 B
  client cap and compat ceilings still stop/report options for explicit user
  decision if exceeded; per the recorded 2026-12-22 lead budget decision under
  user autonomy, after reuse/compaction the implementer may raise the
  `dist/cli.js` ceiling stepwise (index only on measured overrun) within
  sensible measured bounds with the fresh 2026-12-22 market comparison (no
  equal/superset peer; qualified smallest feature-rich single-file report on
  tested fixtures) documented in `docs/BACKLOG.md`/design/tasks and the parity
  fixture updated explicitly; no separate user approval is needed there, but
  ceilings are never changed silently. Baseline change filter (`BASELINE_SCRIPT`) combined cases,
  independent slowest awareness under `?change=` alone, UI-6 hidden-target
  deep-link auto-unhide, Expand-all opening filtered-out rows, tabs roving
  tabindex and the incident-panel noise/open-attachments brainstorm remain out
  of scope with recorded backlog triggers. Full contract in design §6.9 and
  report-rendering spec; S26/S27 PIR + DXR re-review PASS on 2026-12-22
  (contract `5fa3fbd`, fixer `8ca46ff`).

### 6. Release preparation (slice S20; after all slices including S21–S26 are green and reviewed, with S28 landed before explicit 0.9.0 tag/release approval; S27 is independent dev tooling and not an S20 dependency)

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
  (including B-073 update, S22 property-test outcome, S23 CodeQL/test-hygiene
  outcomes, Scorecard public results/badge, disabled default-setup evidence and
  CodeQL-vs-Scorecard alert inventory), full host matrix on the packed tarball,
  pre-release audit and final gate. **No tag, stage or publish without the
  user's explicit 0.9.0 approval.**
- Add GitHub Release asset attestation/provenance for the checked tarball and
  CycloneDX SBOM with a pinned `actions/attest` action (upstream action
  metadata/SHA verified at implementation; no guessed pins) in a separate
  non-build `attest` job after `package`: no checkout/install/build/pack, no
  `NPM_TOKEN` or secrets, same-run `tolkira-release`/`tolkira-sbom` downloads,
  tarball digest verification, job-scoped `id-token: write` and
  `attestations: write` (plus `artifact-metadata: write` only if
  upstream-verified required), Sigstore bundle files uploaded as
  `tolkira-provenance`, attached to the GitHub Release by the maintainer after
  approval; document online/offline `gh attestation verify` and update the
  workflow token-scope contract/tests. Older releases (including v0.7/v0.8) are
  not retroactively signed. The immutable-release setting was read back
  before enablement (`enabled: false`, `enforced_by_owner: false` on
  2026-12-22 — historical snapshot); user-approved enablement on 2026-12-22 was
  executed by the coordinator on 2026-12-23 after release-workflow
  asset-before-publish ordering/read-back verification, with post-enablement
  GET `{"enabled":true,"enforced_by_owner":false}` applying only
  to new releases. Scorecard
  Signed-Releases improvement is gradual over the last five releases; live
  attestation verification runs only after explicit 0.9.0 release approval, not
  by creating a tag or release early.

## Breaking-change policy

The chosen direction has **no breaking change**: summary stays schema 2 with
opt-in additive fields (D1), history stays schema 1/2 with an additive optional
field, manifest/capabilities stay schema 1 with additive entries, new features
are opt-in and the default exit 0 contract is preserved. Any future breaking
API/schema proposal must be flagged as Breaking in its slice's design and
release notes with a migration section and updated docs/tests before
implementation. Intentional non-breaking behaviour changes in 0.9.0 are
limited to the bug/security fixes (B-078 + SVG ReDoS, B-069, B-067, B-076 on
retried rows, CSP script end-tag parser S21, B-085 flattened history I/O error
details, S26 client UI fixes, S28 `ci.url` safety parity, definition-source
formatting, legacy argument/docString shape rejection and `markdown-it`
15.2.1 ReDoS fix), CI label/safety corrections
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
  client budget; trigger shell/filter rework or user report); UI-6
  hidden-target deep-link behavior (conflicting filters are never auto-cleared
  in S26; trigger a user report asking for conflict cleanup or the next
  anchor/deep-link contract change, then decide clearing conflicting
  `query`/`hide`/`tag`/`change` or a visible notice with tests/docs);
  baseline change filter combined incident-panel/toggle awareness and
  independent slowest-panel awareness under `?change=` alone (a combined active
  shared filter still hides the slowest panel; excluded from S26; trigger next
  `scripts/baseline-client.ts`/`BASELINE_SCRIPT` change or user report of row
  hidden while panel remains visible); incident-panel noise/open-attachments
  brainstorm (deferred findings: duplicated error/meta, single-incident
  triple display, ~70 px duplicate block, incident opens all text attachments
  and over-framed visual density; trigger user report of a noisy panel or
  open-attachments overload, then decide together in one report-rendering
  change); tabs roving `tabindex` (both tab buttons stay in tab order; arrow/
  Home/End work; trigger next keyboard/tablist change or a11y report);
  Expand-all opening filtered-out rows and Collapse-all resulting note/undo
  behavior (trigger next toolbar/expand-collapse change or user report; then
  scope expansion to visible rows or preserve manual state and re-pin client
  bytes); incident-row `div.scenario` focus target (fresh `#scenario-1-1`
  scrolls without focus; trigger next incident/anchor-focus change or user
  report); JUnit testcase
  `file`/line extraction (no standard line attribute; changing URI affects
  grouping/baseline identity; trigger producer fixture); run-hook detail in
  summary/CI; history from `--json`/`--ci` without HTML; email baseline depth;
  B-068 producer-text redaction; S27 visual gallery is local dev tooling with
  no new dependency, CI gate or committed visual baseline (no product
  screenshot diffing).
- **Release provenance and settings boundaries:** S20 adds GitHub-native
  attestations for the checked tarball and SBOM and enables GitHub release
  immutability (user-approved 2026-12-22) only after release-workflow
  asset-before-publish ordering/read-back verification; retroactive signing of
  older releases (including v0.7/v0.8), automatic GitHub Release creation by
  the workflow, and other repository settings without explicit user approval
  are out of scope. Live attestation verification waits for explicit 0.9.0
  tag/release approval.
- **Out of scope / non-goals:** split assets/external attachments (ADR 0006),
  lazy rendering, themes/charts gallery, live server, CI provider API calls or
  PR comments, SMTP/mail sending, new locales/RTL, scenario-level history/run
  store, automatic baseline writer, product trace viewer/committed screenshot
  diffing or a CI visual-diff gate (S27 is local ignored dev tooling only), a
  second machine model file, SARIF/JUnit output, extra CI providers beyond
  `github`, `azure`, `markdown`, `generic`, auto-clearing conflicting URL
  filters for hidden deep-link targets (UI-6), retroactive release signing,
  unapproved repository settings changes, release tag/stage/publish, and (for
  S28) the post-0.9.0 dependency-governance ratchet/structure refactor
  themselves (recorded as approved post-0.9.0 backlog decisions only), a new
  runtime package name, `report-client.ts` or `CLIENT_SCRIPT` changes, custom
  legacy rows/table schema expansion beyond the listed argument/docString/
  keyword shapes, and B-035 structural moves.

## Capabilities

### Modified Capabilities

- `cli-api`: extended summary option and API, `--fail-on` gate/exit 3,
  source-aware GitHub/generic CI annotations, Markdown details and label
  alignment, baseline summary/CI lists, `--index` contract, capabilities/
  manifest/history alignment, bounded logo read, flattened history I/O error
  details (B-085), `--slowest`/Playwright option validation, and S28 shared
  summary/report `ci.url` (`safeCiUrl`) and definition `source` parity.
- `input-formats`: source/rule/background extraction rules, opt-in aggregate
  warnings/retries, featureless Messages grouping fix, display-URI hardening,
  Playwright file-level grouping option, bounded one-handle input/compat
  reads (B-095), and S28 legacy `arguments`/`docString`/`keyword` shape
  validation (B-018 part).
- `report-rendering`: baseline panel named lists, baseline change filter,
  slowest-scenarios panel, featureless Messages feature row, final-attempt
  label, HTML-compliant CSP inline-script hashing (S21), S26 UI bug fixes
  (query normalization, detail-row-only search cap/note, fresh-load deep-link
  focus, canonical filter URL state, slowest panel hiding under shared filters),
  S28 HTML `ci.url` `safeCiUrl` parity and definition-source display formatting.
- `test-infrastructure`: fast-check parser property/fuzz tests with bounded
  deterministic runs (S22), shared filesystem probe helper, `isContained`
  zero-I/O spy, history at-cap boundary reconciliation, explicit CodeQL
  test/fixture disposition rules, secure development-script tests (S23),
  the local visual-history gallery script/helpers/contract (S27), and S28
  external `markdown-it` 15.2.1 dependency parity/NOTICE/bundle guards.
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
  least-privilege permissions, separated CodeQL (32) vs Scorecard (#37–#47)
  code-scanning alert inventory, and release asset attestation/provenance with
  an `attest` job, updated token scopes, `gh attestation verify` docs,
  no-retroactive-signing and the 2026-12-22 user-approved immutable-release
  enablement gate in S20 (executed 2026-12-23 after release-workflow
  asset-before-publish ordering/read-back verification, `enabled: true`),
  plus S28 accurate Scorecard per-finding explanations in `SECURITY.md` and
  Dependabot Playwright `ignore` version-range rules.

### New Capabilities

None.

## Impact

- Code/docs/tests across the slices listed above; new workflow files,
  regression fixtures and browser/PDF/email tests; no new runtime or peer
  dependency for product code. S22 adds exact devDependencies `fast-check`
  `4.11.1` and `@fast-check/vitest` `0.6.2` (dev-only; `package.json`/
  `package-lock.json` and packed tarball metadata bytes/hash change; 100
  entries stay; no bundle/runtime change). S23 changes the input/compat read
  path, developer scripts and test code with tight bundle headroom
  (cli/index/compat 130/65/348 B; reuse/compaction first, explicit user
  approval if a ceiling is exceeded); S20 adds the release `attest` workflow
  job and tests/docs without runtime/product change. S26 changes the shared
  client bundle/default non-static report bytes a third time (after S24/S25)
  with no new dependency or new server markup template, under the 17,500 B
  client cap (pre-S26 post-S19 baseline 16,604/17,000 B with 396 B headroom;
  S26 review fix measured 16,999/17,500 B with 501 B headroom, cap raised
  stepwise under the recorded lead budget decision and fresh 2026-12-22
  public-safe market comparison; the post-S18 491,892/418,079 B sizes are
  historical) and 2026-12-22 bundle ceilings (S16 raised only `dist/cli.js`
  stepwise to 489,500 B, S17 raised both stepwise to the historical
  490,500/417,500 B and S18 raised both stepwise to the current
  493,000/419,000 B; compat 18,715/306 B). The pre-S26 post-S19 baseline was
  cli 492,132/493,000 B (868 B), index 418,319/419,000 B (681 B), compat
  18,696/300 B (19/6 B); S26 implementation measured cli 492,539/493,000 B
  (461 B), index 418,726/419,000 B (274 B); the S26 review-fix/pre-CI-fix
  historical values were cli 492,611/493,000 B (389 B), index 418,798/419,000 B
  (202 B), compat 18,696/300 B unchanged; the post-S26 CI fix (`26c2a3b`,
  historical/pre-hardening) added +23 B to shared `REPORT_CSS` (45,979 B) and
  measured cli 492,634/493,000 B (366 B), index 418,821/419,000 B (179 B); the
  current post-S26 CSS hardening final values are `REPORT_CSS` 46,074 B
  (SHA-256 `45e90718…`, +95 B for triage heading/lead wrapping, shrinkable
  status and scenario-link column), cli 492,729/493,000 B (271 B), index
  418,916/419,000 B (84 B), `CLIENT_SCRIPT` 16,999/17,500 B (501 B), compat
  18,696/300 B under 18,715/306 B ceilings; no bundle ceiling was changed, but
  the intentional shared-CSS changes re-pinned static and non-static report
  bytes. If the 17,500 B client cap would be exceeded,
  stop and report options for explicit user decision; for bundle ceilings the recorded
  2026-12-22 lead budget decision under user autonomy allows stepwise
  `dist/cli.js` raise (index only on measured overrun) after reuse/compaction
  with the fresh 2026-12-22 market comparison (no equal/superset peer;
  qualified smallest feature-rich single-file report on tested fixtures)
  documented in `BACKLOG`/design/tasks/parity, never silently. S27 adds a dev
  script, `scripts/visual-gallery.d.mts` declarations, npm script entry, unit
  tests and workflow docs: no new dependency, no runtime/bundle change,
  workspace `package.json` metadata changes while packed entries stay 100, and
  generated screenshots/manifests stay in ignored unique `.tmp/visual-history/`
  run directories. `THIRD-PARTY-NOTICES.md`
  is expected unchanged unless a bundled dependency version changes; verify in
  S20. Changelog gets one 0.9.0 entry in S20; version literals change only in
  S20 after separate user approval for the release. S28 changes one existing
  runtime dependency range (`markdown-it` `^15.2.0` -> `^15.2.1`, external and
  never bundled: the `markdown-it` bump alone has 0 B bundle delta, measured by
  before/after build on unchanged `src/` in 29.2 evidence `s28-evidence.md`,
  and `npm audit` stays 0) and updates its two range pins in
  `test/build-parity.test.ts` and `test/report-surfaces.test.ts`. Shared helpers
  `safeCiUrl` and `definitionSourceOf` are exported from internal
  `src/report/index-run.ts` (NOT exported from `src/index.ts`; public
  `dist/index.d.ts` and compat `.d.ts`/`.d.cts` hashes and
  `EXPECTED_PUBLIC_HASHES` stay byte-identical). Only
  `dist/report/index-run.d.ts` changes among the 74 declarations: re-pin
  `parity.json` `declarationHashes['dist/report/index-run.d.ts']` and
  `declarationManifest.sha256`, `test/build-parity.test.ts`
  `EXPECTED_MANIFEST_SHA256`, and the `test/display-uri-hardening-s9.test.ts`
  manifest prefix `/^9ed211e5/` to the new measured prefix (`/^<new8>/`);
  `dist/display-path.d.ts` `/^24047463/` pin and `declarationCount` 74 /
  `distEntries` 81 / `tarballEntries` 100 stay unchanged. Items 1–2 `src/`
  edits may shift `dist/cli.js`/`dist/index.js` slightly: final measured sizes
  must be `<= 502,583` B and `<= 427,294` B (hard non-regression
  byte bounds, never exceeded). By the S20-B rule, `parity.json`
  `preChangeBytes` is set to the measured final S28 build sizes (it is the
  recorded current-build baseline size in this fixture, asserted equal to the
  measured file size in `build-parity.test.ts`) and `ceilingBytes` is set to
  `floor(preChangeBytes * 1.02)` (+2% derived ceiling, never confused with the
  fixed 502,583/427,294 B hard non-regression bounds); `expectedPreChangeBytes`
  in `test/build-parity.test.ts` is set to those same measured final S28 sizes
  (compat `preChangeBytes` 18,696/300 and ceilings unchanged). Compat bundles,
  `CLIENT_SCRIPT`, `REPORT_CSS` and `THIRD-PARTY-NOTICES.md` stay
  byte-identical; parity `report.sha256` is re-pinned only if actually changed
  by the measured build (revert to `79bfda0b…` if unchanged after
  `parity:update`). HTML bytes change only on inputs with unsafe/credentialed
  `ci.url` or non-canonical definition URIs; default report hash `79bfda0b…`
  and goldens are expected unchanged (tests must verify; re-pin only if an
  affected tracked fixture is proved and record why). Packed `SECURITY.md`
  gains accurate Scorecard explanations, changing packed tarball bytes/size
  relative to the S20-C candidate record (100 entries stay; refreshed packed
  evidence recorded before tag). S28 ledger/docs/Dependabot edits also touch
  `docs/BACKLOG.md`, `docs/CHANGELOG.md`, `.github/dependabot.yml` and
  workflow-config tests (Dependabot `ignore` structure pin).
  Review set for S28: SCR, CR, DAR, STR, SEC, PCA.
- Default output expectations: core new features are opt-in; existing default
  report, summary, email, history and manifest outputs stay byte-identical
  without the new flags/baseline, except the explicitly documented fixes
  (including B-085's flattened history I/O error details) and CI/GitHub
  safety/label corrections. `--help`, `--capabilities`, public declarations,
  baseline-present outputs and retried-scenario HTML are intentionally
  re-pinned once per touching slice with gate evidence. S24/S25/S26
  intentionally change the shared client bundle and default non-static
  report/golden bytes three times (first S24, then S25, then S26) under the
  2026-12-22 user-approved 17,000 B client-script cap (raised from 16,000 B,
  then stepwise to 17,500 B for the S26 review fix under the recorded
  2026-12-22 lead budget decision and fresh public-safe market comparison) and
  current 493,000/419,000 B ceilings (S16 raised only cli stepwise to
  489,500 B, S17 raised both stepwise to the historical 490,500/417,500 B and
  S18 raised both stepwise to the current 493,000/419,000 B under the recorded
  lead budget decision; compat unchanged 18,715/306 B);
  `renderIncident(..., staticMode=true)` static markup and server markup stay
  unchanged, but static reports embed shared `REPORT_CSS`: the post-S26 CI fix
  (`26c2a3b`, historical/pre-hardening) added `.triageCounts` wrapping (+23 B =
  45,979 B) and the current post-S26 CSS hardening adds triage heading/lead
  wrapping, shrinkable status/scenario columns (+95 B = 46,074 B, SHA-256
  `45e90718…`), intentionally re-pinning both static and non-static report
  bytes. The pre-S26 post-S19 baseline was 396 B client headroom
  (16,604/17,000 B) and 868/681 B bundle headroom (492,132/493,000 B cli,
  418,319/419,000 B index; compat 18,696/300 B under 18,715/306 B ceilings,
  19/6 B; the post-S18 491,892/418,079 B sizes are historical). S26
  implementation measured `CLIENT_SCRIPT` 16,995 B and bundles 492,539/493,000 B
  cli, 418,726/419,000 B index; the S26 review-fix/pre-CI-fix historical values
  were `CLIENT_SCRIPT` 16,999/17,500 B (501 B headroom) and bundles
  492,611/493,000 B cli (389 B), 418,798/419,000 B index (202 B), compat
  18,696/300 B unchanged; post-S26 CI fix measured 492,634/418,821 B with
  45,979 B CSS (historical), and current final post-hardening values are
  `REPORT_CSS` 46,074 B, `CLIENT_SCRIPT` 16,999/17,500 B, cli
  492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), compat
  18,696/300 B under 18,715/306 B ceilings, with no bundle ceiling changed.
  S27 has no
  product bytes; only workspace `package.json` metadata changes (100 packed
  entries stay).
- Host validation: report-shell/input/email/PDF slices run the relevant
  `docs/DROP-IN-VALIDATION.md` rows (or record a written user-approved
  exception) and record host pins/results; S23 runs input-adapter rows 1–5 for
  the loader/compat behavior (or records a written user-approved exception);
  S26 runs report-shell rows 1–5 (or a written approved exception); S27 is dev
  tooling with no host rows; S28 runs input-adapter and report-shell smoke on
  rows 1–5 (or a written approved exception; full five-row packed matrix re-run
  only on rows/outputs affected by `ci.url`/legacy validation — expected 0 on
  clean host fixtures — before tag); S20 runs the full five-row matrix on the
  packed tarball before any tag/stage/publish.
- Review sets per slice are listed in `design.md`: SCR, CR, DAR, STR always for
  code; triggered SEC, UXR, ILA, CMP, PCA, PSA and MKT as applicable; PIR + DXR
  before implementation; CMP for report features; MKT before release. S26 uses
  SCR CR DAR STR UXR ILA SEC (PCA when bundle/CSS change is material, stop
  before exceeding budget); S27 uses SCR CR DAR STR SEC PSA (PCA advisory for
  dev-tool runtime cost).

## Decisions (D1–D10, D10b, D11, D12 and D13) — D1–D10/D10b decided 2026-12-19, D11 and D12 decided 2026-12-22, D13 scope approved 2026-12-23

All D1–D10 and D10b decisions were made by the user on 2026-12-19, D11/D12
on 2026-12-22 and D13 scope on 2026-12-23; no D1–D13 design decision remains
open, but S28 still runs through PIR/DXR and maintainer S28 spec approval before
implementation. On 2026-12-22 the user approved the two formerly pending
actions: B-097 golden-fixture CodeQL alert dismissals (#24–#33/#35–#36),
executed in S23 on 2026-12-22 after post-push test-code verification (12
dismissed and read back), and enabling GitHub immutable releases, executed in
S20 on 2026-12-23 after release-workflow asset-before-publish ordering/read-back
verification (`enabled: true`, `enforced_by_owner: false`, new releases only;
2026-12-22 text stating no API calls made yet was a historical snapshot).
Detailed alternatives and
effects are in `design.md`.
PIR and DXR blind reviews of the S22/S23/S20 contract additions PASSed on
2026-12-22 (contract 4d53117, clarifications aad9f9d). Production code still
starts only after the recorded decisions are reflected in the approved spec,
PIR + DXR review passes, and each slice's tests are written Red first.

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
   dismissed as test-only; inherited #6 test-only, fixed in S23's test helper;
   advanced-run #7–#36 handled in S23 (B-095–B-097, D11), with S23 completed
   and verified on 2026-12-22.
8. **D8 — Workflows (chosen):** CodeQL **advanced configuration** via committed
   `.github/workflows/codeql.yml` (`javascript-typescript` + `actions`,
   `security-and-quality` if supported else `security-extended`, push/PR/weekly
   schedule/dispatch, least privilege, verified SHA pins; GitHub default setup
   disabled via admin API switch, `state: not-configured` verified 2026-12-22,
   and advanced run `50934069483` on `3e815ed` succeeded with SARIF uploaded;
   weekly schedule explicitly overrides B-073 and S20 updates B-073; CodeQL
   alert inventory at approval (32 open CodeQL alerts on 2026-12-22 snapshot:
   inherited #1 fixed by S7 (verified fixed 2026-12-20), #3 fixed by S21's
   `src` change, #6 fixed in S23's test helper (not by S21's `src` change),
   #2/#4/#5 dismissed test-only; advanced-run #7–#36 source #12/#13 B-095,
   scripts #7–#11 B-096, tests/fixtures #14–#36 B-097 handled in S23, with
   12 golden-fixture alerts #24–#33/#35–#36 dismissed as `used in tests` on
   2026-12-22 after post-push test-code verification and read back; S23
   completed 2026-12-22; separately 11 Scorecard
   code-scanning alerts #37–#47 from Scorecard SARIF uploads, not CodeQL/B-097
   findings). **Scorecard publishes results publicly**:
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
12. **D11 — S22/S23 and S20 release provenance (user, 2026-12-22):** add S22
    parser property/fuzz tests with exact devDependencies `fast-check` `4.11.1`
    and `@fast-check/vitest` `0.6.2` (verified real/current on 2026-12-22;
    latest `fast-check` is `5.0.1` but the B-073 4.11 line is kept; dev-only)
    for legacy JSON, Messages NDJSON, JUnit XML and Playwright JSON; add S23
    CodeQL security pass and test hygiene (B-095 handle-based input/compat
    reads, B-096 secure script temp/handle fixes, B-085/B-086/B-087/B-090, and
    B-097 test-code fixes) with no CodeQL settings/`paths-ignore` changes and
    B-086 reconciled against the existing `test/history-window.test.ts:486-503`
    row; add S20 GitHub Release asset attestation/provenance for the checked
    tarball and SBOM via pinned `actions/attest` in a separate non-build
    `attest` job (token-scope contract updated: `id-token: write` additionally
    in release attest; `attestations: write`, plus `artifact-metadata: write`
    only if upstream-verified required, only in release attest), Sigstore
    bundles attached to the Release after explicit per-version approval,
    online/offline `gh attestation verify` docs, no retroactive signing of
    v0.7/v0.8, and gradual Scorecard Signed-Releases improvement. On
    2026-12-22 the user approved the two formerly pending actions: dismissing
    golden-fixture CodeQL alerts #24–#33/#35–#36 as `used in tests` in S23
    only after post-push test-code fixes/verification (executed on 2026-12-22:
    12 alerts dismissed and read back; #6 fixed in the test helper), and
    enabling GitHub immutable releases in S20 only after release-workflow
    asset-before-publish ordering/read-back verification (as of the 2026-12-22
    decision snapshot `enabled: false`, `enforced_by_owner: false` — historical;
    executed by the coordinator on 2026-12-23: post-enablement GET
    `{"enabled":true,"enforced_by_owner":false}`; applies only to new releases).
    PIR and DXR blind reviews of the S22/S23/S20 contract additions PASSed on
    2026-12-22 (contract 4d53117, clarifications aad9f9d). S23 completed and
    verified on 2026-12-22 (Red `8e4cc9b`, implementation `28144e1`–`d5908ac`;
    evidence in `s23-evidence.md`); S22 completed and verified on 2026-12-22
    (Red `d817a34`; evidence in `red-run-s22.md`). Maintained status on
    2026-12-24 (supersedes the 2026-12-23 and earlier S20-unimplemented
    statuses): S20-A, S20-B and task 21.3 completed (candidate `a32fd56`, CI
    `51439630530` green), S28 completed before tag, 0.9.0 was released with
    explicit per-version approval, and task 21.5 post-approval online and
    offline attestation verification PASSed on 2026-12-24 (no open S20 task).
    S14 landed at `be8ae5c`; S24 runs after S14 and S25 runs sequentially
    after S24 (shared files/pins, no parallel S24/S25), both before S20. The
    S24/S25 contract additions PASSed PIR + DXR re-review on 2026-12-22 (PIR
    on `529e357`, DXR on `2beeba1`). S20 waits for S21, S22, S23, S24, S25 and
    S26 green/reviewed, and S28 green/reviewed before explicit 0.9.0 tag/release
    approval.
13. **D12 — UI audit bug-fix pass and visual history (user, 2026-12-22):**
    following the internal 2026-12-22 UI audit (`research-internal/ui-audit-
    2026-12-22.md`, gitignored) and the user's request for UI bug fixes plus
    lightweight visual history, add S26 (client-only report-shell bug-fix pass
    after S25 and before S20) and S27 (local-first deterministic visual gallery
    and history dev tooling, not a product feature, no new dependency, no CI
    gate, not an S20 dependency). S26 scope: whitespace-only query equals empty
    query for input/URL (fresh-load whitespace URL behaves like normal
    unfiltered load with live region empty until `apply()` runs, full count
    after input/filter events); non-DETAILS incident rows excluded from the
    20-row auto-open cap and note (open-row helper accepts only real details
    rows or explicit detail flag); search note recomputed/hidden after manual
    expansion changes; initial fresh-load deep-link focus deferred until the
    window `load` event when `document.readyState !== 'complete'` using
    `window.addEventListener('load', revealHash)` (run immediately when
    `document.readyState === 'complete'`; hidden targets stay skipped because
    restored URL state and baseline script apply before load); canonical URL cleanup via `syncUrl` for
    recognized lowercase `hide`/`tag`/`query` params whose effective state is
    empty (unknown/empty values, whitespace-only query; duplicates collapse)
    while preserving case-variant `HIDE`/`TAG`/`QUERY` and unrelated params/hash
    untouched; hide the S14 slowest panel while any shared filter state is
    active, restoring when cleared (`?change=` alone leaves it visible; a
    combined shared filter hides it; independent baseline awareness excluded).
    S26 is the third intentional default non-static report/client-script byte
    change in 0.9.0; keep S24/S25 semantics, server/static markup and
    `renderIncident(..., staticMode=true)` markup unchanged, while shared CSS
    changes intentionally re-pin static and non-static report bytes; no new
    catalog key (the S26 review fix pluralizes existing `client.searchNote`
    en/de copy and updates its English description; catalogs regenerated) or
    new script file; S26 implementation added no server markup/CSS change, then
    post-S26 CI fix (`26c2a3b`, historical/pre-hardening) added
    `.triageCounts` wrapping (+23 B `REPORT_CSS` = 45,979 B) and current
    post-S26 CSS hardening adds +95 B (`REPORT_CSS` = 46,074 B, SHA-256
    `45e90718…`: `.triage h2`/`.triageLead` wrap, shrinkable `.triageStatus`
    and `.triageScenarios a`), re-pinning static and non-static HTML;
    pre-S26 post-S19 baseline client cap 17,000 B with 396 B headroom
    (16,604 B) and bundles cli 492,132/493,000 B (868 B), index
    418,319/419,000 B (681 B), compat 18,696/300 B under 18,715/306 B ceilings
    (19/6 B; post-S18 491,892/418,079 B sizes are historical); S26
    review-fix/pre-CI-fix history is `CLIENT_SCRIPT` 16,999/17,500 B (501 B
    headroom; cap raised stepwise under the recorded 2026-12-22 lead budget
    decision and fresh public-safe market comparison: no equal/superset peer,
    qualified smallest feature-rich single-file report on tested fixtures), cli
    492,611/493,000 B (389 B), index 418,798/419,000 B (202 B), compat
    18,696/300 B unchanged; post-S26 CI fix measured cli 492,634/493,000 B
    (366 B), index 418,821/419,000 B (179 B) (historical/pre-hardening);
    current final post-hardening values are `REPORT_CSS` 46,074 B,
    `CLIENT_SCRIPT` 16,999/17,500 B, cli 492,729/493,000 B (271 B), index
    418,916/419,000 B (84 B), compat 18,696/300 B under 18,715/306 B ceilings,
    no ceiling changed; stop and report options if the 17,500 B client cap
    would be exceeded, while bundle ceilings follow the recorded 2026-12-22
    lead budget decision under user autonomy (reuse/compact first, stepwise
    `dist/cli.js` raise, index only on measured overrun, documented in
    BACKLOG/design/tasks/parity; never silent, no separate user approval within
    sensible measured bounds). Out of scope with triggers in
    `docs/BACKLOG.md`: UI-6 hidden-target deep-link auto-unhide/conflict
    clearing, baseline change-filter combined incident/toggle awareness and
    independent slowest awareness under `?change=` alone, Expand-all opening
    filtered-out rows, tabs roving tabindex, incident-row `div.scenario` focus,
    and the incident noise/open-attachments brainstorm. S27 scope:
    `scripts/visual-gallery.mjs` + `scripts/visual-gallery.d.mts` (strict
    TS/NodeNext test import declarations) + `npm run visual:gallery`,
    deterministic fixture/state/viewport matrix, gitignored non-clobbering
    unique `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-suffix]/` run dirs with
    `manifest.json` (unique run dir/suffix), self-contained local `index.html`,
    `latest.json` pointer updated only after success, previous distinct
    same-engine/OS selection from history (same-date/same-sha before/after
    iterations work), optional explicit `--compare <prev>` canvas pixel diff
    (same engine/OS only including same-sha previous dirs), unit tests for
    helpers/non-clobbering/previous selection and a workflow doc for agents;
    generated artifacts never tracked. The S26/S27 contract additions PASSed
    focused PIR + DXR re-review on 2026-12-22 (contract `5fa3fbd`, fixer
    `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`).
14. **D13 — Pre-tag release-candidate hardening and ledger closure (S28, user
    scope approval 2026-12-23):** land S28 (HTML `ci.url` `safeCiUrl` parity
    with `--details` summary, one shared `displayUri(uri)`-then-`:line`
    definition-source helper, legacy `arguments`/`docString`/`keyword` shape
    validation with clean `Invalid legacy JSON` errors and exit 1/no files,
    external `markdown-it` `^15.2.1` security patch bump with bounded ReDoS
    guard, ledger/docs/Scorecard-reason accuracy, B-018 ID collision fix via
    free `B-098` for CR-only text, Dependabot `>=1.66.0 <2.0.0` ignore rules for
    `playwright`/`@playwright/test`, and coordinator-run #38 checklist update
    after gate). Maintainer spec approval of S28 covers the `markdown-it`
    patch range bump and the Dependabot `ignore` rules. The same decision
    records post-0.9.0 governance ratchet and one combined structure release
    as a future OpenSpec change (design S28 section, `docs/BACKLOG.md` decision
    entry), not implemented in S28. Tag/stage/publish still require the
    separate explicit per-version 0.9.0 approval.
