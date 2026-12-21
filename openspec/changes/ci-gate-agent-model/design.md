# Design — Tolkira 0.9.0 Focus Bundle

## 1. Context

Tolkira 0.8.0 is released at `package.json` version `0.8.0`. The committed
product shape is:

- inputs -> adapters -> sanitized Cucumber Messages envelopes -> `RunIndex` ->
  `LoadedRun` (`summary`, optional baseline comparison, provenance, skipped
  attachment count, input counts) -> outputs:
  - server-rendered self-contained HTML (`ReportModel` built from envelopes);
  - schema-2 JSON summary (`--json`) and schema-1 manifest (`--manifest`);
  - GitHub, Azure and Markdown CI (`--ci`/`--ci-out`);
  - opt-in HTML email (`--email`), optional Chromium PDF (`--pdf`), aggregate
    history (`--history`), and schema-1 capabilities (`--capabilities`);
  - exit codes 0 (generated), 1 (input/render/read/write failure), 2 (usage).
- `src/input/{legacy,messages,junit,playwright}.ts` normalize to Messages;
  `src/report/index-run.ts` indexes; `src/report/model.ts` builds the HTML
  scenario model (which already keeps `line`, rules, backgrounds, earlier
  attempts, skipped-attachment entries and environment/CI metadata);
  `src/summary.ts` builds the stable flat summary (`schemaVersion: 2`);
  `src/baseline.ts` reads one earlier schema-2 summary and classifies rows;
  `src/ci.ts` formats the summary for GitHub/Azure/Markdown;
  `src/artifacts.ts` writes the manifest; `src/capabilities.ts` prints
  schema 1; `src/cli/{args,plan,execute}.ts` own validation, write order and
  confirmations.
- `docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/EMAIL.md`, `docs/PDF.md`,
  `docs/PLAYWRIGHT-JSON.md`, `docs/BACKLOG.md`, `README.md`, `docs/PRODUCT.md`
  and the packed docs are the contract surfaces.
- Workflows live in `.github/workflows/ci.yml` and `release.yml`; action pins,
  checkout credential handling, token isolation and lint jobs are pinned by
  `test/workflow-config.test.ts` and `test/release-workflow.test.ts`.
- GitHub CodeQL **default setup** is already enabled by the user (actions +
  javascript-typescript/typescript, configured 2026-12-19, default query suite,
  weekly schedule managed by GitHub outside repo workflows). The user chose a
  stronger custom **advanced configuration** workflow for 0.9.0 (S10); default
  setup and advanced config cannot coexist, so landing it requires the
  documented admin switch to disable default setup. Existing CodeQL alerts #1
  (SVG regex ReDoS in `src/cli/logo.ts`, fixed by S7) and #3 (`inlineScriptHashes`
  end-tag regex in `src/render/chunks.ts`, fixed by S21) persist until those
  slices; alerts #2/#4/#5 were dismissed as test-only findings (no code change).

The bundle in this change is intentionally sliced. Each slice below can be one
or more small commits with its own Red tests, implementation, docs and
review/gate. The umbrella spec delta is the common contract; slices are ordered
so shared modules (`summary.ts`, `cli/plan.ts`, `ci.ts`, `render/*`, catalogs,
workflows) do not collide.

## 2. Slice map

| Slice | Area | Depends on | Default byte / exit expectation | Required reviewers | Host / drop-in rows |
| --- | --- | --- | --- | --- | --- |
| S1 | Opt-in extended run model (`--details`) | none | default summary/manifest/report/CI/email/history unchanged; `--details` adds fields | SCR CR DAR STR SEC PCA(advisory) | none (no adapter/parser/report shell behaviour change) |
| S2 | `--fail-on` CI gate | S1 (shared plan/execute/summary tests) | no gate: exit 0 and bytes unchanged; gate: non-manifest writes and stdout unchanged, manifest adds optional `gate`, exit 3 | SCR CR DAR STR SEC PSA (agent snippet exit-code update) | none |
| S3 | GitHub source annotations, `--ci generic`, detail Markdown lines | S1 | ordinary no-details CI bytes unchanged; GitHub control sanitisation fixes hostile text; generic new | SCR CR DAR STR SEC | none |
| S4 | Baseline named lists + report change filter (B-050) | S1 (sequence after S3 to reduce shared CI edits) | no baseline: HTML/JSON/CI bytes unchanged; baseline: new lists/filter; baseline reader unchanged | SCR CR DAR STR SEC UXR ILA CMP PCA (checkpoint) | all five required rows 1–5 (report shell/baseline) or approved written exception |
| S5 | Markdown artifact index (`--index`) | S3, S4, S6 | no `--index`: all existing bytes unchanged; `--index` adds file/manifest kind/confirm | SCR CR DAR STR SEC | none |
| S6 | CI polish + history revision alignment | S1, S3 | CI Markdown/GitHub/Azure/generic label bytes intentionally change; history unchanged without details/revision | SCR CR DAR STR SEC | none |
| S7 | B-078 bounded logo read + CodeQL alert #1 SVG scanner | none | valid logo outputs unchanged; invalid/hostile logo fails cleanly exit 2 | SCR CR DAR STR SEC PCA (ReDoS/perf evidence) | record logo/report smoke on row 1/2 or written exception |
| S8 | B-069 featureless Messages grouping | none | only featureless Messages HTML/summary change; ordinary inputs byte-identical | SCR CR DAR STR SEC UXR CMP | rows 1–5 report smoke (or row 2 + approved exception) |
| S9 | B-067 display-URI hardening | none | ordinary URIs byte-identical; edge URIs change display text; logs/attachments/raw sidecar untouched | SCR CR DAR STR SEC PCA | rows 1–5 (URI/name-leak inspection) or approved exception |
| S10 | CodeQL advanced-configuration workflow (JS/TS + Actions) | none | product/package/tarball bytes unchanged; workflow files only; default setup must be disabled by admin when landing | SCR CR DAR STR SEC | none |
| S11 | Scorecard workflow (publishes public results; no weekly cron) | S10 (shared workflow test helper; can follow) | product/package bytes unchanged; workflow files only | SCR CR DAR STR SEC | none |
| S12 | Public docs / positioning cleanup | cores can inform wording; independent | docs/package description only; no runtime/report bytes | DAR MKT PSA; CR if package metadata edit (docs-only exemption otherwise) | none |
| S13 | Playwright file-level grouping option | S8 (sequence after model grouping) | default project grouping byte-identical; opt-in file grouping changes grouping only with flag; baseline needs same grouping mode | SCR CR DAR STR UXR CMP SEC | row 3 Playwright before/after (input adapter/report); full matrix at S20 |
| S14 | Slowest scenarios opt-in panel | S4, S8 (report shell order) | default report bytes unchanged; flag adds server-rendered panel | SCR CR DAR STR SEC UXR ILA CMP PCA (checkpoint) | rows 1–5 report shell or approved exception |
| S15 | Email configurable failure cap (B-026) | none (sequence before S16) | default email bytes unchanged; flag changes list length only | SCR CR DAR STR UXR | rows 1–5 email check (protocol `email` content) or approved exception |
| S16 | Email opt-in error snippets (B-025 subset) | S15 | default email unchanged; flag adds escaped snippets | SCR CR DAR STR SEC UXR ILA | rows 1–5 email check or approved exception |
| S17 | PDF paper format (B-030) | none (sequence before S18) | default A4 PDF bytes/options unchanged; Letter opt-in | SCR CR DAR STR UXR | rows 1–5 print/PDF check or approved exception |
| S18 | PDF header + page numbers (B-021/B-022) | S17 | default PDF unchanged; opt-in templates only | SCR CR DAR STR SEC UXR | rows 1–5 print/PDF check or approved exception |
| S19 | B-076 final attempt label | S8, S14 (report shell sequence) | non-retried reports byte-identical; retried scenario meta label changes | SCR CR DAR STR UXR ILA | rows 1–5 report check or row 3/2 + approved exception |
| S21 | CSP inline-script end-tag parser (CodeQL alert #3) | none (execute before S20 release) | existing CSP hashes/report bytes unchanged; edge script markup hashing fixed | SCR CR DAR STR SEC | none |
| S20 | 0.9.0 release preparation | all above including S21 | version bump changes version strings intentionally; full gate/host matrix | final review, DAR, MKT, PSA (snippet/release notes), PCA evidence | full five-row matrix on packed tarball; DROP-IN record |

Execution order: **S1 → S2 → S3 → S4 → S6 → S5**, then **S7 → S8 → S9**,
**S10 → S11**, **S21** (small, can run beside S10/S11 after S1 if needed),
**S12** when wording is stable, **S13 → S14 → S19**, **S15 → S16**, **S17 →
S18**, and **S20** last (after S21). S7, S8, S9, S10, S11, S21, S15, S17 can
run in parallel once the core summary/CLI contracts are approved, provided each
worker owns disjoint files; the order above is the default serial fallback.
Slice IDs are labels; S21 is intentionally executed before S20 release prep
because alert #3 must be fixed before release.

Execution-order note (lead decision 2026-12-20): S5 landed after S3/S4 and
before its documented S6 prerequisite. S6 then ran after S5 and closed without
re-pinning the S5 index/CI body tests (it re-verified them against the aligned
labels); S7 is next per plan. The planned slice order and past-slice records
otherwise stay unchanged.

## 3. Data flow

```text
inputs (legacy JSON / Messages / JUnit XML / Playwright JSON)
  -> adapters (existing parsers; S13 adds opt-in Playwright grouping)
  -> loadResolvedInputs groups + skippedAttachments
  -> buildLoadedRun:
       sanitizeEnvelopes -> indexRun -> compareBaseline -> summarizeIndex
       with options: details? (S1), baseline? (S4), ...
  -> one in-memory summary / RunIndex / comparison
       |-> ReportModel -> HTML chunks -> report file (S4 panel/filter,
       |                  S8 featureless fallback, S14 slowest panel,
       |                  S19 final-attempt label; CSP hashes S21)
       |-> JSON summary (schema 2; S1 additive detail fields; S4 baseline lists)
       |-> manifest (schema 1; S1 failure locations; S2 gate; S5 index kind)
       |-> CI formatters (github/azure/generic/markdown; S3 locations/details,
       |                   S6 labels; S4 baseline lists)
       |-> email (S15 cap; S16 snippets; unchanged without flags)
       |-> PDF (S17 format; S18 header/page numbers; unchanged without flags)
       |-> history (S6 optional revision; unchanged default)
       |-> index (S5: Markdown CI body + artifact links)
       |-> gate evaluation (S2: summary + failOn -> exit 3 after writes)
       |-> capabilities (schema 1 additive outputs/exit code)
  -> write order: report -> PDF -> email -> history -> ci-out -> index ->
                  manifest -> stdout -> exit code
```

The CLI remains the planner/executor seam: parsing and validation happen before
input reads/writes; every option collision check includes the new outputs
(`--index`, new optional files) and the existing OS-resolved path rules. The
single loaded run/summary is shared by all outputs; no second input read or
source-file scan is added.

## 4. Core CI-Gate + Agent-Modell (S1–S6)

Existing-contract exceptions are explicit MODIFIED requirements in the spec
deltas: `cli-api` (`Use stable exit codes`, `Add a CI CLI mode`, `Warn on stderr
about skipped attachments`, `Write a run manifest`, `Order and path the manifest
artifacts`, `Document the history schema`, `Keep root configuration out of
machine outputs and capabilities`, `Expose renderPdf`, `Support title, metadata
and output options`, `Read an explicit baseline summary`, `Emit GitHub Actions
annotations`), `email-summary` (`List the failed scenarios`), `report-rendering`
(`Keep the offline and count contracts`,
`Count flaky scenarios per history run`, `Resolve encoded and dot path forms
before the home rule`, `Use the display URI for the model feature name`, `Show
an unambiguous source line`), `input-formats` (`Keep skipped attachments out of
the summary`, `Keep retry evidence out of machine outputs`, `Map Playwright
hierarchy and projects`), `pdf-export` (`Generate an opt-in PDF`, `State the PDF
content limits`, `Keep the PDF A4 and header-free`, `Keep the PDF API small`),
and `release` (`Pin and lint the workflow dependencies`, `Keep the npm token out
of the build job`). Defaults stay as those modified requirements state; opt-in
additions are the only exceptions.

### 4.1 S1 — Opt-in extended run model (`--details`)

**Contract.** `--details` is a boolean modifier that enriches the in-memory
summary with additive optional fields under `schemaVersion: 2`. It is valid when
at least one machine/CI surface is requested (`--json`, `--ci`, `--manifest`,
`--index`); with none of those it exits 2 before input content or outputs are
read/written. Without `--details`, the existing summary keys, order and bytes
are unchanged.

API:

- add exported `SummaryOptions extends BaselineRenderOptions` with
  `details?: boolean` default `false`; `summarizeReport` takes `SummaryOptions`.
- `ReportFileOptions extends BaselineRenderOptions` adds `slowest?: number`
  (S14); `renderReport` takes `ReportFileOptions`. `CucumberHtmlStream` keeps
  `RenderReportOptions` and gets neither `details` nor `slowest`.
- `GenerateReportOptions extends BaselineRenderOptions` accepts `historyLimit?`,
  `details?: boolean` and `slowest?: number`, so `generateReport(inputs, {
  details: true })`, `generateReport(inputs, { details: true, history })` and
  `generateReport(inputs, { slowest: n })` work while returned HTML stays the
  rich report and the returned summary is enriched only with `details: true`.
  `renderReport` does not gain `details`; its HTML is unchanged by `--details`.
- `playwrightGrouping?: 'project' | 'file'` (S13) lives on
  `BaselineRenderOptions` so file APIs get it and the stream does not.
- `ReportSummary` gains optional fields; existing consumers remain valid.
- `--details` with `--history` needs a machine/CI surface (`--json`, `--ci`,
  `--manifest` or `--index`); `--out --history --details` alone exits 2 and is
  documented in help/AGENT-INTERFACE during S6.

Fixed key order under `--details` (optional keys are omitted when absent; `warnings`,
`flaky` are present):

Top-level: existing keys, with these inserted after `attachments` and before
`baseline`/`scenarios`:

```json
{
  "schemaVersion": 2,
  "status": "failed",
  "durationMs": 12.4,
  "counts": { "...": "unchanged" },
  "attachments": { "total": 1, "bytes": 68 },
  "warnings": { "skippedAttachments": 1 },
  "environment": {
    "producer": "cucumber-js 11.2.0",
    "runtime": "node.js 22.0.0",
    "os": "linux 6.8",
    "cpu": "x64",
    "protocol": "27.0.2",
    "ci": {
      "name": "GitHub Actions",
      "url": "https://github.com/acme/tolkira/actions/runs/42",
      "revision": "abcdef1234567890abcdef1234567890abcdef12",
      "branch": "main",
      "tag": "v1.2.3"
    }
  },
  "startedAt": "2026-11-20T09:30:00.000Z",
  "finishedAt": "2026-11-20T09:30:12.400Z",
  "flaky": 1,
  "scenarios": [
    {
      "name": "pays by card",
      "uri": "features/checkout.feature",
      "feature": "Checkout",
      "status": "failed",
      "executed": true,
      "change": "new-failure",
      "durationMs": 4,
      "attempt": 0,
      "example": "#1.2",
      "line": 6,
      "column": 3,
      "rule": "Card rules",
      "backgrounds": ["Checkout background"],
      "retries": 1,
      "flaky": true,
      "tags": ["@smoke"],
      "attachments": 0,
      "steps": []
    }
  ]
}
```

- `warnings`: always `{ skippedAttachments: number }` under `--details` (0
  allowed), copied from the run's final-attempt skip count. It never contains
  skip names, reasons, configured roots or paths.
- `environment`: from the report model's producer/runtime/OS/CPU/protocol and
  first raw non-empty `meta.ci`. `ci` exposes `name`, `url` only when it is an
  absolute `http:`/`https:` URL without credentials (normalized `href`), and
  rejects URL values with controls; `revision`, `branch`, `tag`; it omits
  `remote`, `buildNumber` and unsafe URLs. Strings are trimmed and stripped of
  ANSI/control/bidi characters and CR/LF/tab/line separators as in the report
  model; path-like metadata (absolute or prefixed paths, drive/UNC roots,
  relative or embedded home/user segments and percent-encoded separators) is
  de-homed through the display-URI rule or omitted. The first raw non-empty CI
  block (any non-empty raw field counts, including `buildNumber` or a value
  that sanitizes away) is frozen before safety filtering; its projected safe
  subset may be empty/absent and later blocks do not replace it. Missing fields
  are omitted; empty environment is omitted.
- `startedAt`/`finishedAt`: ISO strings from valid non-zero input timestamps
  (the existing zero-is-unknown rule); omitted when absent or zero. No
  generation-time clock is read.
- `flaky`: run-level flagged count matching history's documented proxy
  (executed, non-skipped scenarios tagged `@flaky`, or passed with `attempt >
  0`); always present under `--details` (0 allowed); not a computed flake rate.
- Scenario optional fields, after existing `example` and before `tags`:
  - `line`, `column`: positive integers from the producer's scenario/pickle
    location; column only when a positive line exists. Never invented (missing,
    zero, fractional or non-numeric is omitted). `uri` remains the existing
    display URI (de-homed/shortened); no raw absolute path is added.
  - `rule`: non-empty rule name when the scenario is under a Rule, single-line
    sanitized (ANSI/OSC/bidi/controls and line breaks removed/collapsed),
    surrogate-safe capped at 200 code points; empty after sanitisation is
    omitted.
  - `backgrounds`: non-empty array of display labels of real feature/rule
    backgrounds in feature-then-rule order (background name, or description
    when unnamed; same sanitized 200-code-point cap); legacy synthetic
    backgrounds and empty structures are not shown; omitted when none; at most
    20 labels per scenario.
  - `retries`: positive count of earlier starts for the selected pickle that
    reported at least one result (same count as the report model's
    `earlierAttemptTotal`); omitted when 0. No earlier status/message/attachment
    is exposed.
  - `flaky`: `true` when the scenario matches the run-level proxy; omitted
    otherwise (no `false` key).
  - All rule/background labels are single-line sanitized (ANSI/OSC/bidi/controls
    and line breaks removed or collapsed), surrogate-safe capped at 200 code
    points, and empty labels are omitted. Background labels use the name, or
    the description when unnamed; synthetic legacy backgrounds and empty
    structures are omitted. `backgrounds` carries at most 20 labels per
    scenario in feature-then-rule order.
- Manifest alignment: with `--details`, each manifest `failures` row may add
  optional positive `line` and `column` (after `uri`) from the same source; the
  manifest schema stays 1 and otherwise unchanged. Without `--details` the
  manifest is byte-identical to 0.8.0. The `report-rendering` MODIFIED `Show an
  unambiguous source line` requirement retains report label rules and allows
  these opt-in summary/CI/manifest location fields while email stays
  location-free.

**S1 gate note (`--index` deferral).** The approved `--details` contract
  names `--index` among eligible surfaces, and the S1 validator keeps that
  exact error string (pinned by the Red tests), but `--index` is not a CLI
  argument until S5. S1 help and docs do not advertise a working `--index`;
  S5 MUST add `--index` to `src/cli/args.ts` and the planner/validation/
  collision/baseline rules and add a positive `--details --index` CLI test.

**Compatibility and determinism.** All new fields are additive optional schema-2
fields; existing readers ignore unknown fields, and `readBaseline` continues to
accept schema 2 and ignores extra scenario/baseline fields. No `schemaVersion: 3`.
Key order is fixed as above; the summary never contains cwd, local absolute
paths, timestamps from the clock or unbounded arrays; repeat runs are byte
identical. Environment/CI strings are untrusted data, JSON-escaped and sanitized
for control/bidi characters; no HTML is generated. The fields are computed only
when `--details` is true so default paths pay no extra work.

### 4.2 S2 — Opt-in CI failure gate (`--fail-on`)

**Grammar.** `--fail-on <statuses>` takes one comma-separated, non-empty,
duplicate-free list of lowercase status names drawn from `failed`, `undefined`,
`ambiguous`, `pending`, `skipped`, `unknown` (`passed` is invalid). Empty
values, whitespace, uppercase, unknown names, `passed`, empty/duplicate tokens
exit 2 before reading inputs or writing output. The canonical order for
manifest/stderr is `failed, undefined, ambiguous, pending, skipped, unknown`.
No flag means disabled.

**Match rule.** Let `failOn` be the set. The gate triggers when:

1. any executed scenario has a status in `failOn`; **or**
2. the overall summary `status` is in `failOn`. The overall status is `failed`
   for a failed test-run hook even with zero executed scenarios, and `unknown`
   only when no scenario executed and no run hook failed.

Unexecuted rows never match by their individual `unknown` status. Equivalently,
match any executed scenario status in the set plus the overall run status in the
set. Decision-table examples: `[passed, skipped]` with `--fail-on failed` -> not
triggered; with `skipped` -> triggered (scenario and overall skipped); `[failed,
skipped]` with `failed` or `skipped` -> triggered (any executed scenario);
empty/zero-executed run with no failed hook and `unknown` -> triggered; the same
empty run with `failed` -> not triggered; hook-only failed run with `failed` ->
triggered and with `unknown` -> **not** triggered (overall is `failed`);
pending-only with `undefined` -> not triggered. When several listed statuses
match, all matched statuses are reported in canonical order. Precedence across
`--fail-on` statuses is only a list/canonical-order concern; every listed status
is evaluated independently before the overall exit precedence (usage 2 >
runtime/write 1 > gate 3 > 0).

**Exit semantics and precedence.**

- Usage error -> 2, before any read/write.
- Any input/read/render/PDF-engine/write failure -> 1, even if the summary
  would meet the gate. A failed output means the gate result is not reported as
  3.
- All requested outputs, manifest, index and stdout succeed and the gate is
  triggered -> 3.
- Otherwise -> 0. The existing default for failing tests without `--fail-on`
  remains 0.
- Output bytes (HTML, JSON, CI, email, PDF, history, manifest fields apart from
  optional `gate`, index) are identical to a run without `--fail-on`; the gate
  never suppresses or rewrites outputs. Machine stdout stays pure (JSON or CI
  only).
- When triggered and all outputs succeed, one stderr line is written:
  `tolkira: fail-on gate triggered (<matched statuses in canonical order>)\n`.
  No extra stderr line when not triggered. The line is not localized (CLI text
  is English).
- Manifest: when `--fail-on` is present, add optional top-level `gate` after
  `warnings` and before `artifacts`: `{ "failOn": [...], "triggered": boolean
  }` (canonical order, deduplicated). Default manifest without the flag stays
  byte-identical and schema 1.

**API.** CLI-only in 0.9.0; no new public export or exit-code helper. Programmatic
callers can evaluate `summary.status`/`scenarios[].status` themselves; a helper
can be added later if a consumer exists.

### 4.3 S3 — Source-aware CI annotations and generic fallback

**Opt-in and provider matrix.**

- Source properties are emitted only when `--details` is set and the scenario
  has a non-empty display `uri` and a positive integer `line`. `column` is added
  only when positive.
- `--ci github`: errors remain `::error` and notices remain `::notice`; with a
  location, emit `::error file=<file>,line=<line>[,col=<column>],title=<title>::<message>`
  (and the notice equivalent with `title=<Status>`). `file` is the report-relative,
  de-homed display URI (best-effort GitHub workspace mapping; docs/CI.md must
  state it may not resolve for shortened/outside paths). Without `--details`, or
  without a valid location, retain the existing location-less bytes (no empty
  `file=`/`line=`).
- `--ci generic` (new stdout format): deterministic plain-text lines:
  - `tolkira: error: <location><identity>: <message>` for failed/undefined/
    ambiguous scenarios;
  - `tolkira: warning: <location><identity> was <status>` for skipped/pending/
    unknown;
  - `<location>` is `<uri>:<line>[:<column>]: ` when a valid location exists,
    otherwise empty; `<identity>` is `feature: name` or `name`;
  - run-level failed error when no scenario error;
  - caps at 50 errors and 20 warnings, with
    `tolkira: warning: <N> more annotations omitted`;
  - final `tolkira: summary: <final notice body>` line (same counts wording as
    GitHub's final notice, including empty/run-failed cases; after S6 this uses
    `scenarios with results` across GitHub/Azure/generic);
  - generic owns stdout like GitHub/Azure, rejects `--json` without
    `--ci-out`, rejects `--ci-out`; `--ci-out` remains Markdown-only.
- `--ci azure`: bytes remain location-less in this bundle (no `sourcepath`);
  S6 label alignment applies. `--ci markdown`: S3 adds detail lines (below),
  S6 aligns labels; baseline lists are S4.
- No provider API calls, network requests or source-file reads; annotations are
  derived only from the in-memory summary.

**Sanitisation and escaping.**

- GitHub dynamic text (titles, messages, status/identity, file) is sanitised
  against ANSI/OSC/bidi and C0/C1 controls other than CR and LF before
  truncation, then truncated at existing code-point limits (200 identity/file,
  4,000 message) without splitting a surrogate. CR and LF are preserved through
  sanitisation and then escaped: properties escape `%`→`%25`, CR→`%0D`, LF→`%0A`,
  `:`→`%3A`, `,`→`%2C`; message text escapes `%`→`%25`, CR→`%0D`, LF→`%0A`, and
  treats U+2028/U+2029/U+0085 as line breaks → `%0A`. Tabs/other C0/C1 controls
  are stripped. A `::` or newline in untrusted text cannot start a second
  workflow command. This sanitisation applies to all GitHub annotations, so
  ordinary text bytes are unchanged while control-laden hostile text is fixed
  (security change; independent from the S6 label copy change). The main
  `Emit GitHub Actions annotations` requirement is MODIFIED to replace its old
  message-escape-only contract with this all-mode sanitisation and
  line-separator escaping; ordinary default bytes stay 0.8.0.
- Generic text strips ANSI/OSC/controls/bidi, replaces CR/LF/U+2028/U+2029/
  U+0085 and tabs with single spaces (collapse whitespace), truncates identity
  at 200 and message at 4,000 code points with literal `[truncated]`; fixed
  `tolkira: ` prefix means a line can never begin with `::`. Messages remain
  unredacted (B-068 is out of scope); secret handling is documented.
- Markdown under `--details`: after the baseline block/lines and before the
  empty-run/zero-executed returns, add deterministic lines:
  - `Warnings: <n> skipped attachment` / `Warnings: <n> skipped attachments`
    when `warnings.skippedAttachments > 0`;
  - `Retries: <r> retried scenario · <f> flagged flaky` (singular
    `retried scenario` at 1; `retried scenarios` otherwise; `flagged flaky`
    invariant) when `r > 0 || f > 0`, where `r` counts scenarios with
    `retries > 0` and `f` is `flaky`.
  No dynamic names; plain English; absent without `--details`.

### 4.4 S4 — Baseline named lists and report change filter (B-050)

**Summary block.** With `--baseline`, the `baseline` object gains `newFailures`
and `fixed` arrays in fixed key order: `status`, `counts`, `newFailures`,
`fixed`, `notInThisRun`. Each array has at most 50 entries (complete counts stay
in `counts`), sorted by feature, name, example coordinate (numeric; rows without
`example` last), then URI using the shared UTF-16 comparator. Each entry has
`feature`, `name`, `uri` (display), `status` (current-row status: new failures
are failing statuses; fixed are `passed`), `executed: true`, and optional
`example`. Unmatched current failing rows are new failures; fixed requires a
matched baseline failure and current passed. No scenario id, baseline path or
extra claim is added. Schema stays 2; baseline reader ignores the arrays and
old summaries without them remain valid.

**HTML panel.** In addition to the existing counts and `notInThisRun` list, the
server-rendered panel shows non-empty "New failures" and "Fixed" lists, at most
10 entries each, using the existing entry rendering (feature · name, optional
example, current status), escaped with `panelText` and no links. Beyond 10, use
the existing no-JS "more in JSON summary" message/remaining count (`--json`).
Order and content come from the summary arrays; complete counts stay in the
counts list. Panel works with scripting off, print/PDF and static mode, stays
visible with filters active and at 320 px/200% zoom. English/German headings are
new catalog keys; no-baseline report bytes and conditional CSS stay unchanged.

**Markdown CI.** After the existing `Baseline:` line (and a blank line) append
`### New failures` / `### Fixed` sections only when the corresponding array is
non-empty. Cap each at 20 entries; entries are inert `codeSpan` feature/name
(and optional example) with status, capped at 200 code points per identity
before escaping; if `counts` exceed shown entries, state the omitted count and
point to `--json`. Counts line stays exact; GitHub/Azure bytes are unchanged by
baseline; no-baseline Markdown bytes remain unchanged.

**Report change filter.** When a baseline was supplied, render a localized
toolbar filter control (segmented buttons or labelled select) with options All /
New failures / Fixed / Changed, default All. `Changed` matches any scenario with
a `change` value (`new-failure`, `fixed`, `still-failing`, `added`); static
reports omit the control. Filtering combines with search, status and tag
filters with AND semantics: scenarios must satisfy the existing filters and the
change filter; features/outlines/rules with no visible rows hide; the live
count updates; empty-state copy remains existing. URL state uses
`?change=new-failure|fixed|changed`; invalid/unknown values are removed; other
URL parameters keep working; no-JS static mode ignores it. Keyboard/focus and
320 px/200% views are covered.

To keep no-baseline report bytes identical, the filter markup is rendered only
with a baseline, and its CSS and client behaviour are conditional assets
(`BASELINE_CSS` plus a separate baseline script asset, not a change to the
shared default client bundle). The conditional script integrates with the
existing filter state (adds a visibility class/AND check, hides empty groups,
updates the existing live region, URL state) without changing the default
script bytes. The conditional script/CSS assets have pinned size ceilings
(measured in tests; PCA checkpoint reviews the delta and script budget; no
shared client bundle growth). If a slice cannot keep the default bundle
byte-identical, it stops and asks the user before altering default report bytes.

No automatic baseline writer, scenario history store or background cache is
added; email baseline depth is deferred.

### 4.5 S5 — Markdown artifact index (`--index <file>`)

`--index <file>` is a file output, validated like report/PDF/email/manifest:
non-empty path, no collision (OS-resolved) with an input, input directory,
logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--baseline` or
`--manifest`; rejected before any write/read where existing planner checks
apply. It is valid as the only output and as a `--baseline`/`--details`
surface. The `cli-api` MODIFIED requirements `Support title, metadata and
output options` and `Read an explicit baseline summary` add `--index` to the
sole-output list, baseline surfaces and collision list; scenarios pin both.

Write order becomes: report -> PDF -> email -> history -> `--ci-out` -> index ->
manifest -> stdout. `Index written to <path>` is a confirmation printed only
when stdout is free (not with JSON/CI stdout); machine stdout bytes stay
unchanged. Index write failure exits 1 with `Cannot write index to <target>
(<code>)` naming the requested target (one-lined, no temp/UUID), leaves earlier
outputs, skips manifest/stdout and leaves no partial file. The manifest artifact
kinds gain `index`; when both are used the manifest lists index after
`ci-markdown` (before itself, which is never listed).

Content is deterministic UTF-8 Markdown:

```markdown
<exact Markdown CI body for this run, using --title, baseline/details lines>

## Artifacts

- report: [report.html](report.html)
- pdf: [run.pdf](run.pdf)
- email: [email.html](../mail/email.html)
- history: [history.json](history.json)
- ci-markdown: [summary.md](summary.md)
- manifest: [run.json](run.json)
```

- The Markdown CI body is the same bytes as `--ci markdown` for the same
  options (including baseline lists and details lines; without baseline/details
  it is the existing summary body).
- Artifacts are listed in write order for files requested before the index;
  `--manifest` is appended as a planned manifest link because it is written
  immediately after the index on success. If manifest writing fails after the
  index, the earlier index remains with that link and exit is 1 (documented
  partial-output behavior matching earlier outputs on later failure). If no
  file artifacts are requested, state `No file artifacts were written before
  this index.` `--json` stdout and the index itself are never listed.
- Link URL: `path.relative(dirname(index), target)` normalized to `/`, each
  segment percent-encoded per RFC 3986 (unreserved `A-Z a-z 0-9 - . _ ~` kept;
  all other UTF-8 bytes uppercase `%HH`, `/` kept as separator, `..` segments
  kept). If `path.relative` yields an absolute path (Windows cross-volume/UNC)
  for any listed target, planning exits 2 naming `--index` before any write.
  Link labels are the target basename as inert Markdown escaped text (max 200
  code points, controls/newlines collapsed, `[truncated]` outside), with the
  fixed kind prefix; no raw HTML, no external URLs, no cwd/absolute paths.
- Determinism: no timestamps, sizes, mtimes, environment values or host
  separators; identical inputs/options yield identical bytes across Windows and
  POSIX.
- D5 decision (user, 2026-12-19): keep the planned manifest link in the index
  (mutual discoverability with the manifest listing `index`). If manifest
  writing later fails, the index retains its planned link and the run exits 1
  with the documented partial-output behavior; tests and docs pin that case.

**Execution-order note (lead, 2026-12-20).** S5 landed before the documented
S6 prerequisite. S5 tests are S6-resilient (index bodies compare runtime
Markdown CI output or placeholders, while artifact bullets are pinned against
live output). S6 ran immediately next and re-verified the S5 index/CI body tests
(`test/cli-index.test.ts`, `test/cli-index-paths.test.ts`,
`test/index-docs.test.ts`) against the aligned labels without re-pins; the S6
closure is recorded in `tasks.md`.

### 4.6 S6 — CI polish and history revision alignment

- **CI labels:** Markdown counts row `Duration` becomes `Test time`; GitHub
  final notice, Azure final section and generic `tolkira: summary:` line use
  `scenarios with results` (including `0 scenarios with results`) instead of
  `scenarios`/`executed scenarios`. Counts, caps and truncation stay unchanged.
  This is a separate intentional copy-byte change from S3's security
  sanitisation; existing CI byte pins are re-pinned in this slice and docs
  examples updated.
- **History revision:** a shared entry builder used by `buildHistoryRun` and
  `generateReport({ details: true, history })` derives optional `revision` from
  `summary.environment?.ci?.revision` when the summary has details: trim, strip
  ANSI/OSC/control/bidi characters, omit the field when the sanitized result is
  empty (writer never writes `""`), and cap at 200 code points (ellipsis allowed
  as the final code point) without splitting surrogates. `readHistory`/
  `writeHistory` validate `revision` as an optional non-empty string within the
  cap; empty string/over-cap/non-string is rejected with the existing error path
  and file untouched. Older entries without it stay valid; schema stays 1/2;
  aggregate hash includes revision only when present so default history IDs/bytes
  are unchanged. History without HTML and scenario-level history remain
  deferred. Help/AGENT-INTERFACE document that `--details` with `--history`
  requires `--json`, `--ci`, `--manifest` or `--index`; `--out --history
  --details` alone exits 2.

**Execution-order note (lead, 2026-12-20).** S6 ran immediately after S5 rather
than before it; its CI label re-pin re-verified the S5 index body and tests
(`test/cli-index.test.ts`, `test/cli-index-paths.test.ts`,
`test/index-docs.test.ts`) and needed no S5 re-pin. S6 is closed.

## 5. Acute hardening (S7–S9)

### 5.1 S7 — B-078 bounded logo read

`readLogo(file)` keeps extension/MIME validation and output data-URI bytes.
Replace pre-read `stat` + unbounded `readFile` with one open handle:

1. validate extension;
2. open once with a non-blocking read flag where supported (POSIX
   `O_RDONLY | O_NONBLOCK`; Windows equivalent best effort), then `fstat` the
   handle; reject anything not a regular file (directory, FIFO, device) with
   `Logo is not a regular file.` (on POSIX, a socket fails closed at open with
   the OS error); reject a known size > `MAX_LOGO_BYTES`
   with the existing `Logo is larger than 2 MB.` message;
3. read from the handle in a loop up to `MAX_LOGO_BYTES + 1` bytes; if the
   extra byte is read, reject with the size error; never read unbounded data
   and never re-open the path;
4. validate magic bytes on the bounded buffer exactly as today; return the same
   `data:` URI; close the handle in `finally`.
5. SVG prefix validation SHALL be a backtracking-free/linear prefix scanner
   (same 1,024-byte prefix semantics: optional XML declaration/DOCTYPE/repeated
   comments before `<svg`), replacing the ReDoS-prone regex (CodeQL alert #1).
   Tests include adversarial `<!--`/`-->`/`<?xml`/unterminated sequences and a
   bounded-time/iteration regression assertion.

This slice is the user-approved Focus Bundle override of B-078's backlog note
that it should be a standalone dedicated OpenSpec change; S20 records the
override. A path swapped before open to a FIFO/device is rejected by non-blocking
open + `fstat`; a swap/growth after open cannot affect the handle or exceed the
cap; a leaf symlink opened to a regular non-blocking file is safe by handle
(rejecting non-regular targets remains the rule); invalid logo errors continue
to exit 2 before input content is parsed and leave no output. Tests cover exact
cap acceptance, cap+1 rejection, growing file/handle, directory, missing,
permission where available, FIFO/device on POSIX (skip cleanly on Windows),
symlink swap, SVG ReDoS prefix fixtures, valid PNG/JPEG/GIF/WebP/SVG unchanged,
and no partial output.

### 5.2 S8 — B-069 featureless Messages grouping

Messages without a `gherkinDocument` feature still have pickles/test cases/
results. Today `buildReportModel` only creates feature rows from Gherkin
documents, so HTML shows zero features while summary carries rows.

Fix in one shared grouping/fallback seam used by both model and summary:

- A scenario with no matching AST feature gets a synthetic feature identity
  keyed by its raw pickle URI, or one shared fallback key when the URI is
  missing or empty (the display-URI rung is unreachable because an empty raw
  URI also has an empty display URI). Feature display name is `displayUri(uri)`
  when non-empty, otherwise `Feature`; the synthetic feature has empty
  tags/backgrounds/descriptions, keyword `Feature`, and a deterministic id.
- Multiple featureless scenarios from the same source share one synthetic
  feature row; real feature documents still win for their URI/scenario id (the
  first feature document wins for a duplicate URI; a duplicate scenario AST id
  uses the last definition). Synthetic rows append after known feature rows in
  model order and first-appearance order; existing exception-first ordering
  inside the Report view, summary URI/name sorting, tags, matrix, triage,
  incident and row anchors operate on the generated `ReportFeature`/scenario
  rows unchanged.
- Fixer pass: one shared `featureForPickle`/`featureDocumentUris`/
  `featureNameForPickle` seam resolves real and synthetic names for the model
  feature heading, detail meta, summary and baseline identity: a real feature
  with a missing, empty or whitespace-only name uses the same
  `displayUri(uri)`/`Feature` fallback as a synthetic row,
  resolved once from its feature document URI so mixed-URI pickles agree, while
  a named real feature keeps its name; the HTML feature/matrix source
  label and triage tooltip are suppressed when identical to the feature name;
  an empty or whitespace-only scenario name shows the localized
  `report.unnamedScenario` fallback (`(unnamed)`/`(unbenannt)`) in HTML only
  while summary `name` stays raw; duplicate visible headings from distinct raw
  sources that collapse to the same display fallback are recorded as an accepted
  `LIMITATIONS.md` limit with a user-report trigger.
- Summary: `counts.features` includes synthetic features and
  `scenarios[].feature` uses the same fallback name (instead of `""`), so HTML
  and JSON agree for the bug case. Update the documented featureless contract
  and existing tests; add a Messages fixture with no Gherkin document containing
  passed and failed scenarios (failed visible in HTML, one feature, tags,
  matrix and counts consistent). Ordinary named real-feature inputs and all
  existing goldens are byte-identical. This is a documented bug fix (migration note in changelog:
  featureless summary `feature`/`counts.features` now populated; old baselines
  with `feature: ""` for featureless rows or `feature: ""`/whitespace for a
  missing, empty or whitespace-only real-feature name must be regenerated with
  0.9.0).

### 5.3 S9 — B-067 display-URI hardening

Only `src/display-path.ts`/`displayUri` analysis changes; `ReportModel` raw URI,
attachment/log bodies, copy/tooltip text (except display URI substitution) and
the compat sidecar raw URIs are untouched.

- Replace single `decodeURIComponent` with a manual, bounded percent decoder:
  up to `MAX_DECODE_PASSES` (4) passes; invalid `%` escapes stay literal;
  total work is linear in the input (each code unit examined at most a small
  constant number of times), with no regex backtracking and no allocation
  proportional to decoded expansion beyond the bounded cap. A pathological
  many-`%` path is fast and tested against a generous host/CI ceiling and
  linear scaling.
- Decode iteratively for analysis: encoded separators (`%2F`, `%5C`, including
  nested `%252F` forms) split path segments at every pass; encoded dot
  segments and `..` are resolved before the home rule; encoded authority in
  `file:` URLs is decoded for localhost/remote-host classification before
  stripping userinfo; display text keeps original encoding for surviving raw
  chunks while separators that caused splitting are rendered as `/` so display
  stays canonical and **idempotent**. Ordinary relative/absolute URIs keep
  their current display bytes.
- Home matching compares canonicalise analysis segments: lowercase/Unicode
  matching as today, trim Windows-trailing dots/spaces (e.g. `Users.`,
  `Users `) before comparing against `Users`, `home`, `Documents and Settings`.
  Adjacent home segments (`home/home/user`) are handled by dropping home
  segments repeatedly: each home segment drops all immediately following home
  segments and the next non-home segment (the user), repeatedly; dot/`..`
  cancellation before the home root cannot restore a dropped user segment.
  Fixtures cover double-encoded names/separators, adjacent home pairs, trailing
  dot/space, encoded authority, `..` cancellation and malformed `%` cost.
- Guarantees: no local user name in display URI for tested forms; empty result
  instead of fallback raw path; relative URIs unchanged; no change to
  attachment/log bodies (B-068 stays separate); no new dependency. Migration
  note: edge-form display URIs can differ from 0.8.0; old baselines whose
  repeated-row identity used such a display URI must be regenerated with 0.9.0.

## 6. Verification and security tooling (S10–S11, S21)

Workflow policy from `openspec/specs/release`: every external action is a
40-hex commit with a matching `# vX.Y.Z` comment; Dependabot keeps pins
current; CI runs actionlint/zizmor with no unreasoned suppressions; checkouts
use `persist-credentials: false`; top-level permissions stay `contents: read`
(no workflow-level write permissions). `id-token: write` is scoped only to the
release publish job and the Scorecard analysis job (D8 public publishing); no
`NPM_TOKEN` outside the release publish job and no secrets in Scorecard. New
workflow tests extend the scan to every `.github/workflows/*.yml`, not only
`ci.yml`/`release.yml`.

### 6.1 S10 — CodeQL advanced configuration (JS/TS + Actions)

**User decision and GitHub state.** GitHub CodeQL **default setup** is already
enabled by the user (actions + javascript-typescript/typescript, configured
2026-12-19, default query suite, weekly schedule managed by GitHub outside the
repository workflows). The user chose a custom **advanced configuration**
workflow as strong as possible for 0.9.0. Default setup and advanced
configuration cannot coexist: when the committed workflow lands, an admin must
disable default setup via GitHub settings/API; this admin switch and evidence
are documented in the slice/release record. Existing open default-setup alerts
#1 (SVG logo regex ReDoS, fixed by S7) and #3 (`inlineScriptHashes` end-tag
regex, fixed by S21) persist until those slices land. No upstream action SHA or
version is invented here; exact SHAs and version comments are verified against
upstream releases at implementation time.

Add `.github/workflows/codeql.yml` (name `CodeQL`):

- triggers: `push` to `main`, `pull_request` to `main` (never
  `pull_request_target`), a weekly `schedule`, `workflow_dispatch`. The weekly
  repository schedule is an explicit override of B-073's no-new-weekly-job
  preference (user wants strongest scanning); record the override in the slice
  gate record and S20 updates B-073.
- top-level `permissions: contents: read`; one analyze job with
  `permissions: contents: read, security-events: write, actions: read` (the
  `actions` language/analysis requires actions read; verify minimal set at
  implementation); no secrets, no `id-token`, no write token at workflow level;
  explicit timeout and concurrency (group by workflow/ref, cancel);
- languages `javascript-typescript` and `actions`; strongest supported built-in
  query suite: `security-and-quality` when supported by the verified CodeQL
  action version for those languages, otherwise `security-extended`; JS/TS uses
  `build-mode: none` (Actions analysis reads workflows; verify CodeQL inputs at
  implementation);
- steps: pinned `actions/checkout` with `persist-credentials: false`; pinned
  `github/codeql-action/init` with the chosen languages/queries; pinned
  `github/codeql-action/analyze`; timeout. Exact SHAs/version comments verified
  upstream; no guessed pins;
- fork PRs get the read-only token and must not receive elevated secrets;
  verify GitHub's CodeQL upload behavior on a fork PR or document the accepted
  limitation;
- tests: workflow config test extensions assert trigger set, permissions
  (exact job/top-level), SHA pins/comments, checkout credentials, no
  `pull_request_target`, no secrets, timeout/concurrency, init/analyze
  languages/queries/actions; existing actionlint/zizmor CI job lints it. Docs:
  `CONTRIBUTING.md`/`docs/ARCHITECTURE.md`/`SECURITY.md` describe advanced
  configuration, the default-setup admin switch, the B-073 schedule override
  and where alerts appear.
- CodeQL alert disposition: #1 fixed in S7, #3 fixed in S21; alerts #2/#4/#5
  were dismissed as test-only findings and need no code change.

### 6.2 S11 - OpenSSF Scorecard workflow (publishes results; no weekly cron)

User decision D8 (2026-12-19): publish Scorecard results publicly
(`publish_results: true`) with `id-token: write` for the OpenSSF Scorecard
API/badge, while keeping the no-new-weekly-repository-cron preference (B-073),
push-to-main + `workflow_dispatch` triggers and deferred dependency-review.
Add `.github/workflows/scorecard.yml`:

- triggers: `push` to `main` and `workflow_dispatch` only; no `schedule` (no
  new repository weekly cron, honouring B-073; the CodeQL weekly schedule
  remains the only B-073 override). Triggers remain as chosen unless upstream
  publishing requirements force a change; verify and record that evidence
  before altering them or adding a weekly cron/B-073 override;
- **Before pinning tests or action SHAs**, verify exact upstream publishing
  requirements from official Scorecard docs/action metadata and record the
  evidence in slice notes: required top-level permissions/restrictions (no
  workflow-level write permissions or env/defaults; exact top-level
  `contents: read` or stricter set), exact job permissions (including whether
  `actions: read` is required alongside `contents: read`,
  `security-events: write` and job-scoped `id-token: write`), trigger
  restrictions (`push` to default branch; `workflow_dispatch` experimental),
  approved action allowlist, Ubuntu hosted runner and no job
  env/defaults/containers/services. Do not guess pins; reconcile any
  difference in docs/design before pinning tests/SHAs;
- job shape after that verification (current expectation): top-level read-only
  permissions; single Ubuntu-hosted Scorecard analysis job with the verified
  least-privilege permission set (`contents: read`, `security-events: write`
  and job-scoped `id-token: write`; `actions: read` only if verified required);
  only that job may have `id-token: write`, and no
  secrets/`pull_request_target`/`NPM_TOKEN` are used; timeout and concurrency
  stay set;
- steps: pinned checkout with `persist-credentials: false`; pinned
  `ossf/scorecard-action` with `results_file: results.sarif`,
  `results_format: sarif`, `publish_results: true`; verify upstream
  `fail_on_publish_error` behavior, document it and keep Scorecard findings
  from failing CI by themselves; pinned `github/codeql-action/upload-sarif`
  with that file; exact SHAs/comments verified at implementation (no guessed
  pins);
- public visibility/docs: `publish_results: true` documents public Scorecard
  API/badge publication (enabling the badge/viewer); make no claim about
  replacing any upstream scan. Document that results are public, add the README
  badge/comments as appropriate with S12/S20 docs, update
  `SECURITY.md`/`ARCHITECTURE.md`/`CONTRIBUTING.md` and S20 backlog (B-073
  records CodeQL weekly override and Scorecard public publishing with no new
  weekly cron);
- expected finding: Branch-Protection will be reported because `main` is
  currently unprotected (the release-tags ruleset exists); this is a repository
  setting, not a code defect, and this change does not alter branch
  protection/rulesets. Record the expected finding in the slice gate record and
  docs; do not fail CI on Scorecard findings by itself;
- tests: workflow test contract as CodeQL plus no `schedule` trigger,
  `publish_results: true`, `id-token: write` only on the Scorecard job,
  upload-sarif wiring, no secrets, and the upstream publishing workflow
  restrictions as verified and recorded (top-level read-only/no env/defaults,
  Ubuntu runner, approved actions, no job env/defaults/containers/services);
  actionlint/zizmor must pass on the publishing workflow without unreasoned
  suppressions; verify their handling of `publish_results`/OIDC permissions
  during implementation.

### 6.3 Dependency-review-action

Deferred by D8 (user, 2026-12-19): no approved licence policy, severity
threshold or diff policy exists; a generic default can produce arbitrary
failures or noise and needs a new workflow/permission decision. Revisit
trigger: user specifies allowed/denied licences and `fail-on-severity`; then
add a PR-only workflow using a pinned SHA, `contents: read` (no PR write unless
a summary comment is explicitly wanted), `pull_request` only, fork-safe
permissions, and workflow contract tests.

### 6.4 S21 — HTML-compliant inline-script hashing (CodeQL alert #3)

`inlineScriptHashes` currently uses a regex that only recognizes the literal
`</script>` end tag (CodeQL alert `js/bad-tag-filter`). Replace the regex scan
with a linear-time, backtracking-free tag scanner that matches HTML parsing:

- start tag: case-insensitive `<script` followed by whitespace, `/` or `>`;
  parse attributes up to the unquoted `>` while respecting single/double quoted
  attribute values (including `>` inside quotes); read the `type` attribute
  case-insensitively and keep the existing skip rule for non-JS types;
- end tag: case-insensitive `</script` followed by whitespace, `/` or `>`
  (then scan to the closing `>`), so `</script >`, `</script foo>`,
  `</script/>` and `</SCRIPT>` all close the element at the HTML-compliant
  position, while `</scriptx>` does not;
- content is the exact inner text before the end tag and is hashed with
  SHA-256; dedupe and document-order output stay unchanged; no `<script>` text
  inside content can re-open scanning before the first valid end tag;
- existing generated reports already end scripts with `</script>`, so CSP
  hashes/meta bytes stay byte-identical; static reports remain `script-src
  'none'`. Regression tests cover the end-tag forms, near-miss `</scriptx>`,
  quoted `>` attributes, later script after content, non-JS type skipping and
  linear/bounded scanning; alerts #2/#4/#5 remain dismissed test-only findings.
- S21 is a small slice executed before S20 release prep; review set SCR CR DAR
  STR SEC; no host-row requirement (pure internal hash helper, no rendered
  output change for valid reports).

## 7. Public docs and positioning cleanup (S12)

No product code changes; these are public-facing edits and must not invent
market numbers.

- `README.md`: replace the stale competitor table cell “Unmaintained since Oct
  2024” with the verified facts already in the paragraph: dormant Oct 2024–Nov
  2026, 7.2.1 patch 2026-11-25, 91 open issues verified 2026-12-19; update
  “Last checked” to 2026-12-19 (current facts/0.8.0; update release label in
  S20 only for version references). Remove stale `0.6.0` qualifiers
  (`--baseline` on `renderHtml`/`CucumberHtmlStream`, scroll-offset script,
  compat shim option lists, PDF limits) and replace with the current contract
  wording without changing behaviour claims. Keep comparison neutral and
  factual.
- Rename the screenshot `docs/comparison/tolkira-0.7-report.png` to a neutral
  `docs/comparison/tolkira-report.png` (update README and all public references
  with `git mv` in implementation; check screenshot still represents the shell
  or recapture from a fixture without browser chrome/personal data if report
  changes make it misleading). No local paths/user names in captures.
- `docs/AGENT-SNIPPET.md` and README: add the B-058 rationale — test results and
  inline attachments are untrusted CI/fork data; bound Playwright path reads
  with `--attachment-root`; keep results/assets trusted or run untrusted inputs
  in a container; machine outputs (summary, manifest, CI, email, index) are not
  redacted (producer text stays evidence; display URIs are de-homed). Do not
  claim full sandboxing.
- `package.json` `description`: mention the `cucumber-html-reporter` migration
  path alongside the offline report/summary/agent wording; keep name/exports/
  dependencies unchanged. Update any metadata/readme test pins.
- `docs/PRODUCT.md`: remove the public “Market evidence” section with download
  figures (2.1M/815k/10.8M) and remove the preliminary name/trademark
  clearance/name-availability notes. Move that material only into the local
  gitignored `research-internal/` directory (never committed; if absent, do not
  create tracked files); keep only public-safe product vision/scope/non-goals
  and the non-affiliation disclaimer if needed. Scan public docs for download
  figures/trademark/clearance language and do not introduce new numbers.
- Update `docs/PRODUCT.md` stale scope wording where needed to current 0.8/0.9
  reality only when factual (no invented roadmap); S20 updates release/version
  lines. Reviews: MKT (positioning/factual), DAR; CR if package metadata is
  edited; docs-only changes skip code review per AGENTS unless metadata/test
  pins are touched. Hygiene gate catches local paths/private artifacts.

## 8. Product wins (S13–S19)

### 8.1 S13 — Playwright file-level grouping option

Add opt-in input grouping for native Playwright reports:

- CLI `--playwright-group-by project|file` (default `project`, exact lowercase;
  invalid/empty exits 2 before read/write) and matching API option
  `playwrightGrouping?: 'project' | 'file'` on the file APIs (not
  `CucumberHtmlStream` or the compat shim; they take envelopes/legacy options).
- `project` is today's behaviour: one feature per project (or per file when no
  project), rules = file › describe path. `file` splits each project across its
  files: feature = `project › file` when a project exists (else the file),
  deterministic feature URI keyed by project+file (file URI keeps the scenario
  URI as today), rule = describe path joined by ` › ` (falling back to the file
  when none). Specs without `file` inherit the enclosing suite file as today;
  a spec run in several projects yields one feature per project+file; run-level
  errors stay the Playwright errors feature. Scenario URI/file/line/tags and
  summary sorting stay unchanged; summary `feature`, HTML feature grouping and
  baseline identity reflect the chosen mode. Default project mode bytes are
  unchanged. Baseline identity requires the same Playwright grouping mode on
  both sides; switching `--playwright-group-by`/`playwrightGrouping` changes
  feature names/identity and requires re-baselining (migration note). Tests:
  adapter fixture multi-file project/multi-project same file/inherited file/no
  project/outlines; summary/HTML/baseline/browser; docs `PLAYWRIGHT-JSON.md`,
  `AGENT-INTERFACE.md`, `--help`; host row 3 (Playwright).

### 8.2 S14 — Slowest scenarios panel

Opt-in report panel:

- CLI `--slowest <n>` (strict `^[1-9]\d*$`, 1–50, requires `--out` or `--pdf`;
  otherwise exit 2 before writes) and API `slowest?: number` only on
  `ReportFileOptions` for `renderReport` and on `GenerateReportOptions` for
  `generateReport`; it SHALL NOT appear on `SummaryOptions` for
  `summarizeReport` or on `RenderReportOptions` for `CucumberHtmlStream`. Invalid
  API value throws a clear error before rendering. Existing default bytes
  unchanged.
- Server-rendered section in the Report view after the incident and baseline
  panels (before triage), shown only when the option is set and at least one
  scenario executed. It lists at most `n` executed scenarios ordered by
  `durationMs` descending, tie-broken by existing summary order (URI then
  name), showing rank/feature/scenario label (outline label included), status,
  duration and source; rows link to the existing scenario anchors (no new
  client JS); no unexecuted rows; escaped text; localized heading/note/aria
  (en/de catalog keys; `report.slowestNote` `{count}` is the number of rows
  actually shown = min(requested n, executed scenarios), not requested n);
  visible in static, print and PDF; reuses existing panel/list styles or
  conditional CSS so no-flag bytes stay unchanged (pin conditional asset size
  evidence and run PCA checkpoint).
- Tests: unit ordering/ties/cap/empty/no-flag bytes/localized/escaped names;
  e2e at 320/200%, static, print, no-JS; docs/help/AGENT-INTERFACE/I18N; host
  report-shell rows.

### 8.3 S15 — Email configurable failure cap (B-026)

- CLI `--email-limit <n>` (strict positive integer 1–50, requires `--email`,
  default 5; invalid/missing email exits 2 before writes). API
  `EmailOptions.maxFailed?: number` (integer 1–50, default 5; invalid throws a
  clear error naming `maxFailed`).
- `renderEmail` lists the first `maxFailed` failed scenarios in summary order
  (same fields as today), and uses the existing localized `email.moreFailures`
  plural for `failed.length - shown`; no new catalog key. HTML structure/labels
  unchanged; default 5 output byte-identical to 0.8.0. Standard summary remains
  under 100 KB even at 50 long (200-char) names; assert budget. CLI docs/help/
  EMAIL/AGENT-INTERFACE; capabilities defaults/limits remain unchanged
  (document in help/API only; no capabilities byte change in this slice). Host
  email rows; UXR wrap/long list checks.

### 8.4 S16 — Email opt-in short failure snippets (B-025 subset)

- CLI `--email-errors` boolean requires `--email`; API
  `EmailOptions.includeErrors?: boolean` default false. Default email bytes
  unchanged.
- When enabled, each listed failed scenario shows one short failure snippet:
  use the shared failure-message selection (first failing step message, then
  first non-passed/non-skipped message, fallback omitted if empty), strip
  ANSI/OSC/C0/C1/bidi, collapse newlines/whitespace to single spaces, cap at
  200 code points with an ellipsis, HTML-escape; no attachment content/step
  bodies. New localized label key `email.errorLabel` (`Error` / `Fehler`).
  Document that snippets are producer text and unredacted (B-068), opt-in only,
  and that body size stays under the 100 KB budget. Tests: hostile HTML/ANSI/
  bidi/surrogate/long message/locale/off-by-default byte identity/size budget.
  Docs EMAIL/I18N/AGENT-INTERFACE; host email rows; ILA/UXR/SEC/DAR.

### 8.5 S17 — PDF paper format (B-030)

The S17/S18 design follows the MODIFIED `pdf-export`/`cli-api` requirements:
the default PDF remains A4, header-free, no page numbers, and the existing
`PdfOptions` defaults stay unchanged; `format`, `header`, `pageNumbers` and
`title` are additive opt-in options, and existing option/print-state pins are
updated in S17/S18 rather than only adding new tests.

- CLI `--pdf-format a4|letter` (exact lowercase, requires `--pdf`; invalid
  exits 2 before writes); API `PdfOptions.format?: 'a4' | 'letter'` default
  `a4`; invalid API value throws. Maps to Chromium `format: 'Letter'` or `A4`;
  12 mm margins and other print options unchanged; `preferCSSPageSize` stays.
  Without the flag options/PDF bytes are unchanged. Tests mock the PDF engine
  to pin format and CLI validation; PDF integration smoke generates Letter and
  checks page dimensions/host record without adding a dependency. Docs/PDF/
  AGENT-INTERFACE/help; host print/PDF rows; UXR.

### 8.6 S18 — PDF header and page numbers (B-021/B-022)

- CLI `--pdf-header` (boolean) and `--pdf-page-numbers` (boolean), both require
  `--pdf`; API `PdfOptions.header?: boolean`, `pageNumbers?: boolean`,
  `title?: string` (header label; default `Tolkira report`; ignored when header
  false). Invalid/combined-without-pdf CLI usage exits 2 before writes.
- When neither option is enabled, keep `displayHeaderFooter: false` and
  identical PDF options/bytes. When either is enabled, set
  `displayHeaderFooter: true` with templates:
  - header: empty `<span></span>` unless `header`; otherwise a centered,
    escaped text span (inline style, 8 px, no color URL/date) built from the
    sanitized/capped title (strip controls/bidi, max 200 code points, HTML
    escape `&<>"'` so the title cannot inject markup into Chromium's template);
  - footer: empty unless `pageNumbers`; otherwise centered
    `<span class="pageNumber"></span> / <span class="totalPages"></span>` with
    the same inline style. Page numbers are language-neutral, so no catalog key
    is added; no browser URL/date/footer text is exposed.
- CLI passes the resolved report title (`--title` or default) to the PDF
  renderer; API uses `title`. Tests: mock engine captures `displayHeaderFooter`,
  header/footer templates, hostile title escaping, disabled flags leave options
  untouched, CLI validation; PDF e2e smoke with header/page numbers and host
  records; docs/PDF/AGENT-INTERFACE/help; SEC template-injection review; host
  print/PDF rows.

### 8.7 S19 — B-076 final attempt label

- When a scenario has earlier attempts (`earlierAttempts.length > 0`), scenario
  detail metadata and the incident panel show the localized `Final attempt`
  label instead of `Attempt: <raw attempt + 1>`; earlier attempts keep their
  positional labels. Add catalog key `report.finalAttemptMeta` (`Final attempt`
  / `Letzter Versuch`). Single-attempt scenarios keep the existing
  `Attempt: <n>` bytes; summary `attempt` stays the raw attempt index; docs
  `PLAYWRIGHT-JSON.md`/`AGENT-INTERFACE.md`/`I18N.md` updated. Tests: unit
  render for retried and non-retried, e2e retry evidence, German locale,
  default non-retried characterization bytes unchanged. Report-shell host rows
  or approved exception.

## 9. Release preparation (S20) and scope boundaries

S20 (after every slice including S21 is green and reviewed):

- bump package version to `0.9.0` (package.json and lockfile), update README
  current release links/screenshot references if needed, update
  `docs/AGENT-INTERFACE.md` capabilities/manifest/version examples so pinned
  doc tests pass;
- add `docs/CHANGELOG.md` `[0.9.0]` section grouped Added/Changed/Fixed/
  Security with migration notes: no breaking schema; summary schema 2 additive,
  history schema 1/2 additive revision, manifest/capabilities schema 1 additive;
  list intentional default changes (B-078 + SVG ReDoS, B-069, B-067, B-076
  retried rows, CSP end-tag parser S21, GitHub annotation sanitisation, CI
  labels, baseline-present outputs) and all new opt-in flags; include baseline
  re-baseline notes for featureless `feature: ""` and blank/whitespace-only
  real-feature-name baselines, changed edge display URIs and Playwright
  grouping mode; record S7's override of B-078's dedicated-change
  note, CodeQL weekly-schedule override of B-073 and Scorecard public
  publishing (`publish_results: true`, job-scoped `id-token: write`, no new
  weekly cron); user must approve the final 0.9.0 release before
  tag/stage/publish per AGENTS;
- verify `THIRD-PARTY-NOTICES.md` matches bundled components (expected
  unchanged unless dependency updates from outside this bundle); update only if
  the bundled version/license changed; `package:check` confirms packed entries;
- re-baseline build-parity fixture/declaration/bundle budgets deliberately for
  0.9.0 and record pre/post sizes; public declarations changed additively
  across slices, re-pinned per slice and confirmed at release; the 2026-12-20
  user-approved B-088 exception (superseding the 2026-12-19 +6% approval and
  the earlier 2026-12-20 +8% approval) allows +10% over the 0.8.0 baseline
  for `dist/cli.js` (pre 423054 B, ceiling 465359 B) and `dist/index.js`
  (pre 370611 B, ceiling 407672 B) only, while compat bundles stay at +2%
  (300/306 B, 18349/18715 B); after the measured S9 round-5 overflow
  (470322 B) the user approved a later 2026-12-20 one-time S9 step raising
  `dist/cli.js` only to +12% over the 0.8.0 baseline (ceiling 473820 B,
  headroom 3498 B) while `dist/index.js` stays at +10% (ceiling 407672 B)
  and compat stays at +2%; further CLI growth needs trimming or a new
  explicit user approval; on 2026-12-21 the user approved the S9 round-13
  budget decision raising the 0.9.0 ceilings to `dist/cli.js` 479500 B and
  `dist/index.js` 409500 B (compat stays 18,715/306 B; `preChangeBytes` stay
  423054/370611 B), with round-13 measured bundles 479,320 B (headroom 180 B)
  and 409,385 B (headroom 115 B); round 14 remeasured 479,396 B (headroom
  104 B) and 409,461 B (headroom 39 B) within the same ceilings; the
  2026-12-20 market comparison found no
  peer with an equal feature list and Tolkira remains the smallest
  feature-rich single-file report; S20 records final pre/post sizes and
  re-baselines the fixture;
- update `docs/BACKLOG.md`: resolve B-050, B-067, B-069, B-077, B-078 (record
  S7 Focus-Bundle override of the dedicated-change note), B-073 (CodeQL
  advanced workflow README, weekly-schedule override recorded, Scorecard
  publishes public results with `publish_results: true`/`id-token: write` on
  its job and keeps no new weekly cron; dependency-review still deferred),
  B-030, B-021/B-022, B-026, B-076, B-070 (explicitly deferred) and the
  0.8.0 MKT review; mark B-025 partial; record deferred entries/reasons (B-023,
  B-024, B-025 remainder, B-027, B-028, B-029, B-020, dependency-review,
  Playwright remaining triggers, JUnit file extraction, etc.) with triggers per
  project rules; record CodeQL default-setup disabled admin-switch evidence,
  Scorecard public-results/badge docs, and that alerts #2/#4/#5 were dismissed
  as test-only while #1/#3 are fixed by S7/S21;
- run `docs/DROP-IN-VALIDATION.md` full five-row matrix on the packed 0.9.0
  tarball with pinned hosts, record results/exception rules; run pre-release
  audit checks from AGENTS (identities, secret scan categories, `gh api`
  alert check, `gh secret list`, `npm view maintainers`, committed screenshots
  /release notes check); `npm run hygiene`, `npm run check`,
  `npm run package:check`, `npm run test:e2e` all green; final review including
  MKT; **no tag, stage or publish without explicit user approval for 0.9.0**.

## 10. Decisions D1–D10 and D10b — decided by user on 2026-12-19

All decisions below were made by the user on 2026-12-19; no decision remains
open before implementation. PIR + DXR and Red tests still gate code.

### D1 — Summary schema evolution
- **Decision (user, 2026-12-19):** (a) additive optional fields under schema 2
  behind `--details`.
- **Why:** keeps default bytes, old readers and 0.8 baselines compatible,
  avoids a breaking version bump, and matches the project's additive schema-2
  precedent (`example`, `change`, diagnostics). No schema 3; the schema-3 and
  separate `--model` file options were not chosen.
- **Effects:** new optional types/declarations re-pinned; baseline reader
  ignores fields; docs list fields/key order; strict consumers must tolerate
  optional additions.

### D2 — `--fail-on` gate semantics
- **Decision (user, 2026-12-19):** (a) six non-passing statuses, trigger when
  any executed scenario status is listed **or** overall `summary.status` is
  listed (so hook-only failed run is `failed`, not `unknown`; empty/no-failed-
  hook run is `unknown`; unexecuted rows never match individually), dedicated
  exit 3 after all writes, CLI-only.
- **Why:** matches actual overall/scenario status semantics, unique exit 3
  distinguishes gate from parse/write failure, CLI-only avoids surface creep.
- **Effects:** docs/help/capabilities/tests updated; manifest optional `gate`;
  CI workflows that treat non-zero as failure work as intended; default exit 0
  preserved; API consumers evaluate summary themselves; S2 updates the agent
  snippet exit-code copy and runs PSA.

### D3 — CI annotation opt-in, providers, sanitisation, labels
- **Decision (user, 2026-12-19):** all three CI items: (a) source properties
  only under `--details`; GitHub + generic; Azure unchanged; `--ci-out`
  Markdown-only; (b) unconditional security sanitisation of GitHub annotation
  text/C0/CRLF escaping; (c) CI label alignment (`Test time`, `scenarios with
  results` in Markdown/GitHub/Azure/generic) as an intentional copy-byte change.
- **Why:** sanitisation is a security fix and label alignment is a copy
  correction; they are separable changes with different justifications and
  byte effects. Docs/CI.md must state `file=` is a best-effort report-relative/
  de-homed display URI, not a guaranteed workspace path.
- **Effects:** `--ci generic` new format; GitHub escaping/sanitisation tests;
  Markdown details lines only with `--details` and singular/plural `Retries:`;
  CI label pins/docs updated including generic `tolkira: summary:`; Azure
  remains location-less.

### D4 — Baseline depth and report filter
- **Decision (user, 2026-12-19):** (a) named lists in summary/HTML/Markdown CI
  plus conditional report change filter with URL state; conditional baseline
  CSS/script so no-baseline report bytes stay identical; email baseline depth
  deferred; filter `changed` matches any `change` claim.
- **Guardrail:** if conditional integration cannot preserve default
  bundle/bytes, stop and ask user before accepting a default byte change.
- **Effects:** baseline-present outputs intentionally re-pinned; new en/de
  catalog keys; filter e2e/URL tests; summary arrays foundation for email later.

### D5 — `--index` contract
- **Decision (user, 2026-12-19):** (a) CI Markdown body + `## Artifacts`
  relative RFC 3986 links, written before manifest (which lists `index`); the
  index links a requested manifest written after it; cross-volume links reject
  at plan time before writes.
- **Why:** gives mutual discoverability between index and manifest; a later
  manifest write failure leaves the planned link and exits 1 with the documented
  partial-output behavior. No absolute fallback links and no omission of the
  manifest link.
- **Effects:** new write order/confirmation/error/manifest kind/capabilities
  output; docs/tests cover the planned manifest link and later-failure state;
  no default bytes change.

### D6 — Manifest, capabilities and history alignment
- **Decision (user, 2026-12-19):** (a) manifest schema 1 adds optional failure
  line/column, gate, index kind; capabilities schema 1 adds `ci-generic`,
  `index`, `exitCodes.gate: 3`; history schema 1/2 adds optional `revision?`
  when detail summary has one, derived by the shared entry builder (omit empty
  after trim/strip; reader rejects `""`; `buildHistoryRun` and `generateReport({
  details: true, history })` parity); `--details`+`--history` requires a
  machine/CI surface; history without HTML remains deferred.
- **Why:** all additions are additive within existing schemas, capabilities
  remains the discoverable surface, and B-050/history triggers are satisfied
  without a schema bump.
- **Effects:** docs examples/capability tests updated intentionally; history
  default bytes/ids unchanged; `--out --history --details` alone exits 2 and is
  documented; deferred history-without-HTML remains a backlog trigger.

### D7 — Hardening behaviour
- **Decision (user, 2026-12-19):** (a) B-078 handle-only bounded logo read +
  linear/backtracking-free SVG prefix scanner (CodeQL alert #1; S7 overrides the
  backlog dedicated-change note), B-069 synthetic feature rows in HTML and
  summary with feature fallback populated (old featureless `feature: ""` and
  blank/whitespace-only real-feature-name baselines re-baselined), B-067 bounded decode layers + adjacent/trailing-dot home rules,
  display only (old edge-display baselines re-baselined), S21 HTML-compliant CSP
  script end-tag scanner (CodeQL alert #3; alerts #2/#4/#5 dismissed
  test-only).
- **Why:** fixes the actual safety/correctness holes and both open code alerts,
  keeps HTML and summary consistent for baseline identity, and respects the
  B-068 scope boundary. B-078 override is recorded because the user approved
  the Focus Bundle containing it.
- **Effects:** targeted tests/fixtures and docs; B-078 errors exit 2 and SVG
  ReDoS fixture/regression test; B-069/B-067 migration notes; S21 CSP tests;
  B-067 conformance/perf tests and host rows.

### D8 — Security tooling
- **Decision (user, 2026-12-19):**
  - **CodeQL:** GitHub **advanced configuration** via committed
    `.github/workflows/codeql.yml` (strongest custom setup:
    `javascript-typescript` + `actions`, `security-and-quality` if supported
    else `security-extended`, push/PR/weekly schedule/dispatch, least privilege
    with actions read as needed, SHA pins verified upstream, admin switch to
    disable currently enabled GitHub default setup when it lands; weekly
    schedule explicitly overrides B-073's no-new-weekly-job preference and S20
    updates B-073; alerts #1/#3 persist until S7/S21).
  - **Scorecard:** publish results publicly (`publish_results: true`) with
    `id-token: write` scoped to the Scorecard analysis job for the OpenSSF
    Scorecard API/badge; push to main + `workflow_dispatch` only (no new weekly
    repo cron, honours B-073; docs/comments state results are public and note
    upstream workflow restrictions/experimental `workflow_dispatch`), least
    privilege, SARIF upload.
  - **Dependency-review-action:** deferred pending an approved
    licence/severity policy.
- **Why:** strongest scanning for CodeQL, public Scorecard visibility/badge as
  the user chose, tokens scoped to their jobs (release publish keeps
  `NPM_TOKEN` exclusively), no new weekly repository cron beyond the recorded
  CodeQL override, and no arbitrary dependency policy.
- **Effects:** two new workflows and workflow tests scanning all workflows;
  GitHub default setup must be disabled via admin switch with evidence;
  `id-token: write` only in the release publish job and Scorecard analysis job;
  Scorecard publishes public results/badge and its expected branch-protection
  finding remains a repo-setting observation; actionlint/zizmor and tests
  cover publishing restrictions; B-073 updated in S20.

### D9 — Product win subset
- **Decision (user, 2026-12-19):** (a) Playwright file grouping (same grouping
  mode baseline identity) + slowest scenarios (`slowest` only on file report
  options, not summarize/stream; note count = shown rows); email cap + opt-in
  error snippets; PDF A4/Letter + header/page numbers.
- **Why:** each chosen item is opt-in (or bug-fix scoped), testable without new
  dependencies, and keeps default bytes/budgets; the remainder is deferred with
  explicit triggers. Email error snippets are opt-in and documented unredacted.
- **Effects:** flags/options/API/catalog keys/docs/tests; email/PDF host rows;
  PDF header title escaping/security tests; no new runtime dependency.

### D10 — Docs cleanup, quick fix and release scope
- **Decision (user, 2026-12-19):** (a) include B-076 final-attempt label only,
  **explicitly defer B-070**; docs/positioning cleanup as approved; S21 before
  S20 local release prep with tag/stage/publish needing separate explicit user
  approval.
- **Why:** B-076 is small and scoped to retried scenarios; B-070 stays deferred
  with its trigger (broad native-select control redesign). Docs cleanup removes
  public hygiene risk without inventing data. Release preparation keeps the
  gate/audit ready while preserving the user's per-version release authority.
- **Effects:** B-076 new catalog key/conditional HTML change; B-070 remains in
  backlog; README/PRODUCT/package description/docs updated; S20 changelog/
  version/host matrix/audit/backlog changes only in the release slice.

### D10b — Meta-issue filing
- **Decision (user, 2026-12-19):** approved filing one GitHub meta-issue with
  the slice checklist before code starts (task 0.4). Run an independent IR
  review per `docs/agents/review.md` before posting: real/durable work, one
  coherent change, public-safe agent-actionable body with no sensitive internals.
  Post only after IR passes, reference the issue in slice commits, and never
  post an unreviewed or internal-only body. This OpenSpec edit does not itself
  post an issue.

## 11. Hard parts, risks and mitigations

| Risk / hard part | Mitigation |
| --- | --- |
| Shared files (`summary.ts`, `cli/plan.ts`, `ci.ts`, `catalogs`, `render/*`) collide across slices | Slice order and file ownership in slice map; each slice one commit/review, rebase before next; tests pin defaults per slice |
| Additive summary fields break strict consumers or baseline matching | Optional fields only under `--details`; no schema bump; old readers/baseline ignore unknown; fixed key order; docs/type exports; D1 keeps schema 2 additive |
| Default byte-identity across many slices | Explicit per-slice pins: no-baseline/no-flag tests, characterization/golden hashes, conditional baseline CSS/script, guards that flag any unintended default diff; re-pin only listed intentional changes |
| Client bundle/report budget with baseline filter and slowest panel | Baseline filter script/CSS conditional assets, no default client changes, under 16 KB existing client budget and measured conditional asset cap; slowest reuses existing CSS/server HTML; tests + PCA check |
| CI command injection/escaping across GitHub/generic/Markdown/Azure | Sanitise controls/bidi before truncation; escape workflow properties/messages; fixed prefixes for generic; inert code spans/fences in Markdown; hostile fixtures and injection tests in all modes |
| `--fail-on` exit 3 precedence/stdout purity | Plan validation before reads; evaluate gate after successful writes using scenario-or-overall-status match; hook-only failed matches `failed` not `unknown`; 1 overrides 3; pure machine stdout tests; manifest gate block; docs/CI examples pinned |
| Source extraction mismatch across adapters | Shared location/rule/background rules in input specs; reuse index/model helpers; no invented line 1; JUnit no line; fixtures per adapter; legacy screenshots/attachments preserved |
| Index path encoding/cross-volume/partial writes | Relative only via path.relative + RFC 3986 encoding; pre-write planning error; POSIX/Windows tests; no cwd in bytes; atomic writer/error naming; planned manifest link documented/tested with later-failure partial-output behavior (D5) |
| B-067 bounded decoding correctness/perf or breaking ordinary URIs | Idempotence/ordinary-URI golden tests; explicit 4-pass linear decoder cap; malformed `%` corpus time/linear test; attachment/log/compat raw invariants; host inspection; re-baseline note for changed edge display URIs |
| B-078 platform differences (FIFO/device/symlink) and SVG ReDoS | Non-blocking open + fstat handle checks + bounded read loop; linear/backtracking-free SVG prefix scanner with adversarial `<!--`/`-->` fixtures and bounded-time/iteration regression; POSIX tests skips on Windows; growth/symlink swap fixtures; no partial outputs; S7 override of B-078 dedicated-change note recorded |
| B-069 subtle model/summary divergence | One shared synthetic feature key/fallback helper for model and summary; fixture asserts HTML feature/scenario + summary counts/feature; normal goldens unchanged; migration note and re-baseline old featureless/blank-named real-feature `feature: ""`/whitespace baselines |
| S21 CSP script hash parsing | Linear HTML-compliant start/end-tag scanner; regression tests for `</script >`, `</script foo>`, `</script/>`, `</SCRIPT>`, `</scriptx>`, quoted `>` attributes, later scripts; ordinary report CSP bytes unchanged |
| PDF S17/S18 conflict with existing requirements | `pdf-export`/`cli-api` MODIFIED requirements preserve default A4/header-free/no-page-numbers and small API options; opt-in Letter/header/page numbers/title validated in tests/host rows |
| Workflow security/action pin mistakes, default-setup coexistence, token scope creep | Verify exact upstream SHAs/version comments at implementation; tests scan all workflows for pins/checkouts/permissions/secrets; actionlint/zizmor; CodeQL advanced configuration documents admin switch to disable default setup + existing #1/#3 alerts; B-073 weekly override recorded/updated; Scorecard publish_results true with job-scoped id-token write/public badge/upstream workflow restrictions and no new weekly cron; expected branch-protection finding recorded |
| History/manifest/capability contract drift | Shared history entry builder parity (`buildHistoryRun`/`generateReport`), empty-after-sanitize omission and reader-reject `""`; capabilities additive schema 1; manifest additive optional fields only under flags; docs examples pinned |
| Product wins privacy/accessibility/PDF/email rendering | Opt-in flags, localized catalogs/key parity, escaped snippets/templates, 100 KB email budget, 320/200% e2e, PDF/email host rows, SEC/UXR/ILA reviews; `.eml`/logo/tagged PDF deferred |
| Release coupling and user authority | S20 only after all slices; version/changelog/NOTICE/parity/host matrix/audit; explicit per-version approval before tag/stage/publish; workers never publish/close |
| Public-hygiene removal without losing internal knowledge | Move market/trademark notes only to gitignored `research-internal/`; no public figures; hygiene scan; MKT/DAR review; no invented numbers |

## 12. Validation and reviews

- **Per slice:** TDD-Red worker writes failing acceptance/edge tests from the
  spec delta and design, then implementer makes them green without weakening
  tests; vertical slice includes docs, snippets and gate; run `npm run hygiene`
  and `npm run check`; browser gate for report/email/PDF shell changes
  (`npm run test:e2e`, Chromium/Firefox/WebKit, viewports 320/390/768/1024/1440
  plus 320 at 200% text); packed smoke for CLI/package-visible flags when built
  artifacts change; host rows per slice table or written approved exception.
  Baseline/URI/Playwright migration changes include re-baseline notes in slice
  docs and S20 changelog.
- **Pre-implementation:** PIR + DXR over proposal/specs/design/tasks; D1–D10
  and D10b were decided by the user on 2026-12-19 and recorded; fold blockers
  before code. Each slice may run a focused PIR/DXR check if its scope changes.
- **Post-implementation reviews:** standard SCR, CR, DAR, STR per code slice;
  SEC for input/output/path/HTML/CI/PDF/email/workflow changes; UXR for report
  shell/email/PDF UI/layout; ILA for new en/de catalog text; CMP for
  user-facing report features; PCA for the display-URI hot path and periodic
  large-report/report-bundle checkpoints (S1/S4/S9/S14, plus the repo counter
  every third merged code change; slices between checkpoints record why PCA is
  not required); PSA whenever agent-facing guidance or the agent snippet is
  materially changed (S2 exit-code/gate snippet update, S12 full snippet/docs
  refresh, S20 release snippet; any other slice touching the snippet);
  MKT before release (and docs cleanup). Reviewers are blind (spec + diff only);
  a failing review spawns a separate fixer, then re-run gate and affected
  reviewers; no finding is silently dropped (fix, issue, or backlog decision
  with trigger).
- **Docs/contracts:** update `AGENT-INTERFACE.md`, `AGENT-SNIPPET.md`, `CI.md`,
  `ARCHITECTURE.md`, `LIMITATIONS.md`, `I18N.md`, `EMAIL.md`, `PDF.md`,
  `PLAYWRIGHT-JSON.md`, `SECURITY.md`, `README.md`, `llms.txt`/`docs/README.md`
  links, `docs/DROP-IN-VALIDATION.md`, `docs/BACKLOG.md`, `CHANGELOG.md`,
  `THIRD-PARTY-NOTICES.md` (verify only) and catalog sources as slices land;
  doc-pin tests (`test/agent-interface-docs.test.ts`, CLI equivalence help/
  capabilities pins, report-surface/parity pins) are updated intentionally in
  the slice that changes them.
- **Gate before handover/merge:** `npm run hygiene`, `npm run check`,
  `npm run test:e2e`, `npm run package:check`; packed tarball smoke; host rows;
  no generated artifacts/local paths/secrets; every slice committed with
  conventional reference to this change; no worker tags, stages, publishes,
  closes issues or archives; coordinator archives after user approval.
