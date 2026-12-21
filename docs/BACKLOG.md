# Backlog and decision log

This is the durable runbook for review findings, architecture candidates and
product ideas. Nothing is silently discarded: every finding is either **fixed**,
**filed as a GitHub issue**, or **recorded as a decision** here with the reason.

## Workflow

1. A review, architecture pass or planning session produces a finding.
2. The coordinator gives it an ID (`B-001`), an area and a priority.
3. Choose one:
   - **Fix now** — small enough for the current slice.
   - **Issue** — draft it, pass the IR review, then file it on GitHub with the
     `area:*` and `priority:*` labels and link it here. A spec is written
     before implementation.
   - **Decision** — reject or defer with a concrete reason and a trigger for
     revisiting. This is the only allowed way to not act.
4. Issues move through the normal workflow: IR review → OpenSpec change and
   PIR/DXR spec review → TDD-Red → implementer → review swarm → archive.
5. Re-check this list at every release and after every review swarm.

## How agents work

- This file is intake. A GitHub issue is for durable, actionable, testable
  work; the decision tree is in
  [`docs/agents/issue-tracker.md`](agents/issue-tracker.md).
- One issue per OpenSpec change; keep each issue to one coherent change. Batch
  related chores under one meta issue instead of opening an issue per note.
- `ready-for-agent` means testable acceptance criteria and a linked
  spec/change. Labels route work and never replace the issue body; see
  [`docs/agents/triage-labels.md`](agents/triage-labels.md).
- Commit one logical change with a conventional prefix, reference the
  issue/change, run `npm run hygiene` and `npm run check`, and never add a
  `Co-authored-by` trailer, a generated artifact or a local path.
- Specs are the contract. The OpenSpec CLI and its skills are installed
  globally; do not hardcode CLI flags in issues, specs or docs.
- Only the coordinator closes issues; workers never close, archive or publish.

## Open work

| ID | Area | Priority | Item | Revisit trigger | Issue |
| --- | --- | --- | --- | --- | --- |
| B-018 | Input | P3 | CR-only text keeps CR (fast-path probe ignores CR; pre-existing) | A producer fixture or user report carries CR-only text. | — |
| B-020 | Report | P3 | Print button: the browser print command needs no in-report UI or catalog key | A measured usability failure shows users cannot find the browser print command; it then needs a catalog key. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-021 | Report | P3 | Repeated print title/page header on pages after the first | A shared multi-page PDF or browser print needs page identity with browser headers/footers off; the PDF engine now exists, so this is a page-layout change; pair with B-022. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-022 | Report | P3 | Custom print page numbers or footer text | A shared PDF needs page numbers while the browser footer stays off (it can expose local paths); pair with B-021. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-023 | Email | P3 | `.eml` draft with a real subject | A user needs a ready-to-open draft or a subject that travels with the file; the HTML body cannot set one. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-024 | Email | P3 | Small capped CID or inline logo in the email | A brand requirement shows the text header is not enough and the added bytes stay inside the 100 KB budget and client limits. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-025 | Email | P3 | Build/branch/PR metadata or error snippets in the email | Recipients need triage context in the body itself, or the mail is the only artifact; `--meta` and short errors are the candidates. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-026 | Email | P3 | Configurable failed-scenario cap | Five rows are too few because the email is sent without the report, or a team asks for an Allure-style cap. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-027 | Report | P3 | Tagged PDF/accessibility | A user has an accessibility or compliance requirement for a tagged PDF or reading order; start with Chromium's `tagged` option and verify the text order with a screen reader. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-028 | Report | P3 | PDF size cap, warning or streaming | A large suite produces a PDF that exceeds a CI artifact, mail or memory limit; the five-minute deadline and print volume limits apply first. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-029 | Report | P3 | Chromium OS sandbox for PDF renders | A CI runner or container supports the Chromium OS sandbox and the PDF path processes untrusted attachments; until then the accepted `--no-sandbox` risk is documented in PDF.md. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-030 | Report | P3 | Letter/custom paper size for PDF | A user needs US Letter or a custom paper size; A4 comes from `format: 'A4'` and the 12 mm inset from `@page`, so this is a page-size option plus docs and tests. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-031 | Test | P3 | Performance e2e can exceed its 10 s budget under full parallel load | The spec passes alone and on rerun; repeat CI failures or a real slowdown mean isolate the perf spec or recalibrate the budget after measuring. | — |
| B-051 | Report | P3 | Extract the shared outline-coordinate helper duplicated in `src/summary.ts` and `src/report/model.ts` | The next change touches `src/summary.ts` or `src/report/model.ts`; then move the helper to one leaf module and keep both labels equal. | — |
| B-053 | Test | P3 | No container smoke: CI covers Linux, Windows and macOS runners, but not `node:22-alpine` (musl) or a slim/distroless image | Before claiming container support, or when a user reports an install or run failure in Docker, Alpine or a distroless CI image; then add install-plus-report smokes for `node:22-alpine` and `node:22-slim` and record the host. | - |
| B-057 | Quality | P3 | The architecture review (`docs/research/architecture-2026-11.md`) rates 7 of 14 areas weak: status vocabulary in 8 modules, diverging sidecar readers, a 779-line CLI with a 461-line `runCli` and 38 `return 2` sites, a 14-field `RenderOptions` with double sanitising, path containment in 4 places and 12 files over 400 lines; the ponytail audit adds dead model fields and the `phase` export, copied `excerpt`/`readBounded` helpers, and unused `testRunFinished.success`; a second architecture pass (`docs/research/architecture-session-2026-11.md`) adds the server/browser filter-decision seam and the one ICU message parser, and refines the attachment ledger (at 2026-11-26: 993 lines, a 598-line `runCli`, 42 `return 2` sites; CLI plan/execute slice done 2026-11-26 (`1ee837e`..`b39ba99`): `src/cli.ts` 93 lines, `src/cli/` modules 103/427/336/57/60, total 1,076, all CLI-observable bytes unchanged; report pipeline seam slice done 2026-11-26 (`fc3dfac`..`95a7567` plus the fixer pass): new `src/loaded-run.ts` 95 lines, `src/render/html.ts` 98, `src/stream.ts` 37, caller options reject the three run facts with `never`, 105 unit files / 2,116 passed / 11 skipped, 478 browser passed / 8 skipped, 92 tarball entries, `dist/index.js` 365,512 B (+1,098 B / +0.301 % over 364,414 B), `dist/index.d.ts` byte-identical, report and CLI bytes unchanged; status vocabulary slice done 2026-11-28 (`4bb4868`..`72b6292` plus the handover docs): `src/report/status.ts` is the single authority (canonical tuple, set, guard, label keys, display order; 88 lines; severity keeps its own order), all 12 sites derived, 109 unit files / 2,208 passed / 11 skipped, 518 browser passed / 10 skipped on chromium+firefox+webkit, 94 tarball entries, `dist/index.js` 378,487 B (−579 B / −0.153 % over 379,066 B), `dist/index.d.ts` byte-identical, report, summary, CI, email and history bytes unchanged; report view split slice done 2026-11-28 (`ab737e4`..`ad7812d` plus the handover docs): `src/render/report.ts` 1,076 to 119 lines, new `steps.ts` 150 / `scenarios.ts` 702 / `incident.ts` 156 behind three small interfaces, every output byte unchanged, 109 unit files / 2,212 passed / 11 skipped, 518 browser passed / 10 skipped on chromium+firefox+webkit, 97 tarball entries (94 before, exactly the three new `dist/render/*.d.ts`), `dist/index.js` 378,566 B (+79 B / +0.021 % over 378,487 B), `dist/cli.js` 428,699 B (+79 B / +0.018 % over 428,620 B), `dist/index.d.ts` byte-identical; SCR/CR/DAR/STR all PASS, no blocker); sidecar reader seam slice done 2026-11-29 (`1a841c6`..`0a627bb` plus the handover docs): `src/sidecar.ts` is the one capped-text leaf (`readCappedText`, 68 lines, options reject/cap/capReason/decoding; `RejectSidecar`/`SidecarDecoding` module-private per the knip gate), both readers rewired with their exact messages, caps and decode policies, `excerpt` homed in `src/text.ts`, 110 unit files / 2,224 passed / 15 skipped, 518 browser passed / 10 skipped on chromium+firefox+webkit, 98 tarball entries (exactly `dist/sidecar.d.ts`), `dist/index.js` 378,566 → 379,001 B (+435; baseline's reader was never bundled there), `dist/cli.js` 428,699 → 427,825 B (−874 / −0.20 %, outside the ±500 B soft range, diagnosed as esbuild rename cascade, PCA additionally PASS), `dist/index.d.ts` byte-identical, SCR/CR/DAR/STR/SEC/PCA all PASS, no blocker; findings folded by a separate fixer and ledgered B-085–B-088 | 2026-11-26 user scope decision for 0.7, one change at a time: the feature bundle is done, then CLI plan/execute, then the report pipeline seam, then the redesign last; status vocabulary only if cheap; sidecar reader, input pipeline, filter seam and ICU message parser deferred. Never bundle a refactor with a behaviour or markup change; fold small cleanups into the change that touches the area. | - |
| B-068 | Security | P3 | Producer-written text is shown and copied without redaction (except the Playwright adapter's documented error-text path scrub), so a local user name or absolute path can reach the HTML failure block and `data-search`, the `--json` step message, the CI Markdown and the copied text (Cucumber-js failure stack), and the HTML attachment body and copy button (nine PetClinic `system-out` lines; not `--json` or CI). Both cases also exist in the 0.5.1 reports and the display URIs stay clean. Approved limit for 0.6.1 on 2026-11-25, documented in `SECURITY.md` and `docs/LIMITATIONS.md`. | When reports are shared with an untrusted audience by default, a user asks for scrubbing, or a CI provider flags the path; then offer an opt-in redaction mode (home and absolute-path shapes in failure/log text) with a before/after fixture and a documented default, not a silent change. Keep the raw text available as evidence and out of the default change. | - |
| B-070 | Report | P3 | The native tag `<select>` clips a long selected label at 320 px with 200 % text zoom, so the active tag is unreadable in the control | When the next shell or 320 px change touches the tag filter; then let the selected label wrap or shorten with a `title`, and add a 320 px / 200 % browser assertion. | - |
| B-073 | Verification | P3 | Release/CI hardening leaves verification work for 0.7: no CodeQL default setup for JS/TS (taint analysis for the HTML sinks), no dependency-review-action, no OpenSSF Scorecard, no property tests for the legacy JSON, Messages and JUnit XML parsers, no mutation run, and no knip MCP/LSP or repo skills | 0.7, in this order: CodeQL default setup, dependency-review-action for licence and diff policy, Scorecard; then `fast-check` 4.11 with `@fast-check/vitest` 0.6 property tests for the three parsers as a separate change (it will find bugs); StrykerJS when its Vitest 5 runner works upstream, on nightly/changed files only, never the PR gate; knip MCP/LSP and repo skills for the release and a new input adapter. No new weekly job: Dependabot keeps its existing weekly schedule and the signature/SBOM checks stay release-only. | - |
| B-076 | Report | P3 | A retried Messages scenario shows the raw zero-based final attempt (`Attempt: 1`) next to `Earlier attempts (2)`, so the two labels use different numbering | When the next retry or attempt-label change touches the scenario meta; then label the final row positionally or print `Final attempt` and keep the earlier rows readable, with a report test. | - |
| B-079 | Quality | P3 | `src/cli/plan.ts` is 427 lines because it was compacted to meet a soft budget, not split at a seam; `planOptions` is synchronous and could move to `src/cli/options.ts` if the planner grows or a second consumer appears. The 430-line cap is a soft budget, not a gate. | The next substantive addition to `plan.ts` or any second caller of `planOptions`; then move the options and action block to `src/cli/options.ts` and keep the plan tests green. | - |
| B-081 | Quality | P3 | `STATUS_CLASSES` (`src/render/trends.ts:37`) is the one remaining loose seven-status map (`Record<string, string>`): a status rename or addition compiles silently and the trends row falls back to the `unknown` class at runtime; flagged independently by SCR, CR and STR of the 2026-11-28 status-vocabulary review | The next change that touches `src/render/trends.ts` or the status vocabulary; then apply the one-word `Record<ReportStatus, string>` annotation (type-only, no output-byte change) and keep the `?? 'unknown'` lookup fallback. | - |
| B-082 | Quality | P3 | `REPORT_STATUS_SET` in `src/report/status.ts` is exported with no production consumer (the guard wraps it; only the test imports it) and lacks a JSDoc one-liner; both per the approved design target shape | The next change that touches `src/report/status.ts`; then un-export the set if no set-semantics consumer has appeared and add the missing JSDoc line. | - |
| B-084 | Test | P3 | The render byte suites overlap: `render-characterization`, `render-golden` and `render-incident-html` all assert full-document bytes over overlapping fixtures, so one markup change fails three suites at once; pre-existing and untouched by the 2026-11-28 report-view split (STR finding of that review) | The next change that edits a render byte suite or adds a fourth; then decide whether to consolidate to one canonical full-document suite plus targeted per-feature suites, without weakening or deleting any existing assertion. | - |
| B-085 | Quality | P3 | history's `readError` (`src/history.ts`) does not flatten its `detail` through `oneLine`, while baseline's `readError` does, so a raw I/O message can echo control characters from an attacker-chosen path; pre-existing and deliberately kept byte-identical by the 2026-11-28 sidecar-reader change (SEC finding of that review) | The next error-message or history change; then wrap the detail with `oneLine` in one line and pin the flattened message, accepting the message change explicitly. | - |
| B-086 | Test | P3 | The history reader's at-cap accepted boundary (a sidecar of exactly 1,048,576 bytes resolving) is pinned nowhere — `history.test.ts` pins only the reject side (+1), unlike baseline's ±1 CLI row; pre-existing gap confirmed by STR of the 2026-11-28 sidecar-reader review | The next change that touches `src/history.ts` or a test-hygiene pass; then add one accepted-at-cap row to the history suite. | - |
| B-087 | Test | P3 | The `symlinkSupported` probe is copy-pasted between `test/baseline-reader.test.ts` and `test/sidecar-reader.test.ts`; hoisting it edits an existing test file, which the sidecar-reader contract forbade (STR finding of that review). The third probe now exists in `test/path-identity.test.ts` (2026-11-29 path-identity seam), where the hoist stays deferred to a test-only hygiene pass because that contract keeps every existing test file byte-identical. The fourth probe now exists in `test/cli-output-scan.test.ts` (2026-11-30 output scan exclusion), and the fifth in `test/compat.test.ts` (2026-11-30 output-dotdot-identity), with the hoist still deferred | Fired. The next test-only hygiene pass hoists both `symlinkSupported(type)` copies (`test/baseline-reader.test.ts`, `test/sidecar-reader.test.ts`), the async file-only probe in `test/path-identity.test.ts`, `directoryLinksSupported` in `test/cli-output-scan.test.ts` and `test/compat.test.ts` and the inline silent EPERM/EACCES probes in `test/cli-plan-paths.test.ts` into one shared helper without weakening any suite's skip guard. | - |
| B-088 | Docs | P3 | The internal-seam template's bundle expectation "\|Δ\| ≤ 500 B hard range" is contradicted by its own precedents (−579 B status vocabulary, −874 B sidecar reader) because esbuild rename cascades propagate through unrelated locals; the operative rule is the stop-condition text (diagnose on a range leave, hard stop at 2 %) (SCR and PCA findings of the 2026-11-28 sidecar-reader review) | The next byte-identical internal seam's design; then phrase the delta expectation per bundle — a consumer bundle shrinks only if it carried both copies — and keep the diagnose/2 % stop as the rule. | - |
| B-090 | Test | P3 | The path-identity table pins `isContained`'s answers but not its zero-I/O cost: a `realpathSync`-with-fallback implementation would pass every row because production callers already pass real paths; the 2026-11-29 seam rests the guarantee on the verbatim body (SCR finding) | The next test-hygiene pass, or the next change that touches `src/path-identity.ts` or the attachment hot path; then pin the absence of a filesystem call in `isContained` with a scoped `node:fs` spy/mock that does not mock the module under test, and keep the table rows. | - |
| B-091 | Performance | P3 | The B-089 OS-resolved identity walk removed the `direct` fast path to keep the compat bundle under the 2 % stop, so existing planner paths pay one `realpathSync.native` per existing component instead of one fast call | When the compat budget allows or a profile shows planner cost; then restore the fast path with the 2 % stop measured per bundle, or cache resolved components per plan. | - |
| B-092 | CLI | P3 | On a case-sensitive Windows/macOS volume, the B-089 folded target stat can miss an uppercase real-path component because the documented model treats those platforms as case-insensitive; the B-058 review (SEC Low#1) found the same folding in `isContained`/`pathKey` can treat a sibling `...\assets\secret` as inside root `...\Assets` (`normalizeAttachmentRoots` now deduplicates by exact resolved path; changing `isContained` conflicts with the pinned B-057 win32 case-insensitive row) | When a case-sensitive Windows/macOS volume is reported or a producer emits mixed-case real paths; then use an unfolded walk for the stat, compare realpath-resolved containment segments case-sensitively, and add a volume-specific fixture. | - |
| B-094 | Report | P3 | Optional passed/failed/skipped summary chart as inline SVG (no CDN, keeps the single file; about 436 B on the 93.8 KB probe report from `test/fixtures/legacy/happy.json`) | A consumer needs a visual the pass bar cannot express; then target 0.8. Charts stay a non-goal until this trigger fires, and the old cucumber-html-reporter themes/charts are still not reproduced. | [#33](https://github.com/Silasoa/tolkira/issues/33) (closed non-goal decision; provenance) |

#13 is closed after #13a–#13c shipped; the #13 links above are provenance, not
open issue work. The remaining rows are trigger-based backlog items.

**PDF slice (2026-11-20).** The optional Chromium engine is done (#13c):
`--pdf <file>`, `--pdf-timeout <ms>`, `renderPdf(html, options)`, the A4/12 mm
archive, the report → PDF → email order, path validation and the install error.
The default install and runtime dependency surface, report, JSON, CI and email
bytes are unchanged; the package gains the PDF docs. Page identity and page
numbers are B-021/B-022, tagged PDF/accessibility is B-027, a size
cap/streaming is B-028, the Chromium OS sandbox is B-029 and Letter/custom paper
is B-030; landscape is unscheduled. See [`PDF.md`](PDF.md) and
[ADR 0007](adr/0007-optional-pdf-engine.md).

**Print slice (2026-11-20).** The browser print slice is done: by default it
prints the complete report, while an active search or filter still narrows the
Report view, so clear the filter for the whole run. The failed-only filter plus
print is the failures-only archival print, not the concise summary. Without
JavaScript the active Report prints with closed details unchanged; see
[`LIMITATIONS.md`](LIMITATIONS.md). The email summary (#13b) now covers the
concise mail body; the PDF engine (#13c) now covers headless print.

**History window slice (2026-11-23).** Done and recorded under Resolved as
B-044; see [`AGENT-INTERFACE.md`](AGENT-INTERFACE.md#run-history).

**Label taxonomy (2026-11-13).** Remote labels now match
[`triage-labels.md`](agents/triage-labels.md): one surface `area:*`, one
`priority:*` and one readiness label. `accepted` was added for triaged work
without an approved spec; the old theme labels (`area:parity`,
`area:architecture`, ...) were removed.

**IR review (2026-11-13).** The remaining open issues passed. Optional
refinements before promotion: #8 refresh the line count and name the e2e
specs; #12 keep the locale trigger explicit; #13 narrow to print CSS or one
delivery format; #15 name the fixture and the missing Behave shapes; #17 name
the benchmark path and budget.

**Localisation triggers (2026-11-20).** The `en`/`de` change deliberately stops
at neutral copy and one catalog per language. Revisit these only when a user
asks or a locale needs them:

- **Pseudo-locale** — add when a translation change needs an automated
  expansion/overflow check beyond the German viewport gate.
- **Localized default title** — the title stays `Tolkira report` because it
  feeds the history id; add only with a stable id strategy.
- **RTL** — add when an RTL locale ships; `dir` is already resolved from the
  locale entry but no RTL catalog or mirroring work exists.
- **In-report switcher** — add only if one file must carry several locales;
  today one report holds one locale and the client bundle carries no non-English
  catalog.
- **Select/gender** — add when a real string needs grammatical gender or a
  `select`; the formatter intentionally supports placeholders and plural only.
- **English singular grammar in triage/health** — pre-existing sentences such as
  `1 of 2 scenarios need attention` and the screen-reader health text
  `1 of 1 attempted scenarios passed` are deliberately left unchanged so the
  English output stays as today. Fix with the next English copy change or when a
  user reports it; the German copy is already correct and this change does not
  correct the English wording.

## Resolved

- **B-067 Display-URI hardening** — resolved on 2026-12-20 in S9 of
  `ci-gate-agent-model` (Red `70a59a4`, implementation `7960a93` and `3c30506`,
  fixer `1cc3878`, second-round fixer `5a1358c`, third-round fixer,
  fourth-round fixer `4a25142` and follow-up fixer `681c8e4`; meta-issue
  #38):
  `src/display-path.ts` uses a URL-specific analysis
  normalizer that removes literal BOMs and other `Cf` controls, ANSI/OSC/bidi
  and all `Cc`/line controls including tab, LF and CR (not spaces), trims and
  normalises backslashes before scheme/path analysis. Analysis decodes and
  sanitizes in at most four bounded passes: each pass removes ANSI/OSC escapes
  and `Cc`/`Cf`/`Zl`/`Zp` controls, including non-BMP `Cf` surrogate pairs as
  one unit, while keeping raw-start/end boundary maps; decoded segments are
  split only after ANSI/OSC removal, so encoded separators inside OSC/CSI
  payloads cannot split mid-escape. Scheme, leading-root and drive-absolute status cover the full
  decoded and sanitized analysis text: the former first 65,536 raw code units
  decoded classification window is removed, so an encoded scheme/root/drive
  token that fits, straddles or starts beyond 65,536 raw code units behind an
  encoded-ignored prefix still classifies; percent-encoded scheme characters
  (`%66ile:`, `file%3A`), encoded leading authority separators
  (`%2F%2F`, `%5C%5C`, mixed, `%20%2F%2F`), encoded prefix
  controls/whitespace/BOM and encoded drive colons/separators classify like
  literal forms while raw slices stay for display. Repeated leading `file:`
  prefixes (also encoded) are consumed with one cursor without re-cleaning or
  re-decoding the rest, the rest is sanitized and trimmed, and a relative result
  cannot begin with a scheme, drive or absolute marker. Whenever the decoded
  sanitized leading prefix is `//` (literal UNC, `file://`, repeated-scheme,
  encoded/mixed slash/backslash, ignored-prefix forms), authority analysis
  splits the decoded authority at the first decoded `/` or `\` into host and
  remainder, strips userinfo (`@`) only from the host part (encoded separators
  directly before `@` remain userinfo), removes empty/`localhost`, turns a
  remote decoded host into the first path segment, and counts decoded
  backslashes as separators; authority and path segments share one single
  decoded representation and raw-start/end boundary map, so authority-derived
  text is not decoded a second time. Each decoded segment is sanitized with the same
  ANSI/OSC/bidi/Cf/Cc removal and trimmed before emptiness, dot/`..`, home,
  drive and `file:` checks, so a control-only decoded segment is skipped
  instead of absorbing the home rule; raw slices are preserved only for display
  and surviving chunks keep their raw encoding while split separators render as
  `/`. The manual decoder is compact and bounded: typed-array raw-start/end
  boundary maps (`b` raw starts with wide/provisional bits, `a` raw ends)
  replace per-group unit objects, a pre-scan
  requires a syntactically valid percent escape that actually decodes before
  allocating output (so `%FF`/`%C3`-only inputs allocate no offset map), at
  most four decode passes run with one shared fatal BOM-preserving UTF-8
  decoder and a bounded 256-entry short raw-URI cache (invalid `%` escapes and
  invalid UTF-8 stay raw/literal on that pass; an invalid UTF-8 sequence freezes only its
  invalid leading bytes: `%FF` stays `%FF`, and in `%C3%28` only `%C3` freezes
  while `%28` can still decode, raw slices preserve `%C3%28` after literal
  separators and an encoded-separator authority remainder can render `%C3(`;
  permanently invalid bytes or sequences such as `%FF`, overlong `%E0%80%80` and
  standalone continuation bytes that never gain a valid leading byte stay
  opaque, while invalid fragments can decode on a
  later pass once removal makes `%XX` bytes adjacent valid, for example
  `file://alice%40localhost%2F%C3%07%A9/login.feature` displays
  `é/login.feature`; subsequent valid escapes resume so `%2F`/`%5C`/`%40` still
  resolve). Sanitizing between passes rebuilds per-unit maps so a decoded
  control/`Cf`/ANSI sequence removed from inside a `%XX` escape lets newly
  adjacent `%XX` units decode on a later pass within the four-pass cap while
  invalid UTF-8 stays raw/literal on that pass. Separator insertion uses one linear precomputation
  of complete kept-token runs from kept, decoded and sanitized characters only
  (removed spans are excluded and raw `%XX` text is re-evaluated after
  decoding); a removed span containing `/` or `\` contributes a separator only
  when removal would otherwise merge kept non-separator text and never
  increments an existing separator run (`//`, `///` and `file:/span/` are
  guarded while `file:<span>/userinfo@` is preserved). It joins `file:` and
  `[A-Za-z]:` tokens across spans and authority `localhost` hosts; inside the
  authority token a span that reaches `@` before the next kept separator is
  dropped without inserting a separator so userinfo stays a unit, and this
  `@` exception applies only to authority userinfo, never path context. There
  is no fixed lookahead window or raw-slice lookahead for separator decisions.
  Separator candidates inside a kept `%HH` escape join the token so the next
  pass decodes the restored `%XX`; boundary slash candidates stay provisional
  and re-evaluate across passes, adjacent slash-bearing removed spans preserve
  separator multiplicity, a span beside one adjacent kept separator forms `//`
  without extending existing `//`, `///` or `file:/span/` runs, and authority
  home prefixes join before the `@`/`localhost` exception. Contributed
  separators are zero-width in raw maps in both literal-base and decoded views;
  a post-home user token is dropped atomically even when a removed span
  contributes a separator inside it, a lone ESC, C1 CSI or malformed escape
  prefix does not consume the first ASCII letter of a `file:` or drive or
  home/`Users` token, and leading candidates are suppressed before a `file:` or
  drive token or an existing separator run of two or more. Relative `path` and
  display slices use final kept-character boundaries excluding removed raw
  spans, dropped separator gaps and trimmed edge bytes while preserving
  internal surviving encoded chunks. Returning a sanitized view rebuilds its
  per-unit maps so newly adjacent `%XX` units decode on a later pass within the
  four-pass cap, and residual percent encodings after the four-pass cap are emitted
  from kept raw spans to stay re-parse-stable. Dot/`..` resolution protects the
  home root and canonicalizes
  trailing dot/space dot segments (all-dot+space skipped); trailing Windows
  dot/space home segments canonicalize; adjacent home segments drop every
  adjacent home segment plus the next non-home segment; flat raw/kind segment
  storage drops empty-display and drive-token/`file:`-prefix segments before
  joining, so `displayUri` and baseline normalization are idempotent. HTML
  report, summary, copy metadata, CI Markdown/GitHub/Azure/generic and
  featureless synthetic names no longer carry the edge user name; `ReportModel`
  raw URIs, attachment/log bodies and compat sidecar raw URIs stay unchanged,
  ordinary URIs and the default report hash `d941cd76…` stay byte-identical,
  and `displayUri` is linear (round-4 median timings on this host, Node
  26.15.1: repeated literal `file:` 20k/100k prefix repeats (100k/500k raw
  chars) 1.3/4.2 ms; repeated encoded `%66ile:` 20k/100k prefix repeats
  (120k/600k raw chars) 6.1/19.2 ms; `%07` ignored prefix 20k/100k prefix
  repeats (60k/300k raw chars) 2.6/11.6 ms; `%20` ignored prefix 20k/100k
  prefix repeats (60k/300k raw chars) 1.6/8.8 ms; `%07` UNC-authority prefix
  20k/100k prefix repeats (60k/300k raw chars plus suffix) 1.8/9.9 ms;
  malformed `%ZZ/` 1/2/4/8 MB 16.5/29.2/93.1/214.0 ms, 4 MB against the
  1,000 ms ceiling; 250k-`%` segment 0.8 ms; 4 MB decoder-entering corpora
  with >64-code-unit segments, bypassing the short raw-URI cache, `%C3%28/`
  171.7 ms, `%25/` 138.2 ms, `%C3%A9/` 413.1 ms, `%41/` 109.9 ms, mixed
  `%C3%A9%C3%28/` 315.1 ms and `%E0%80%80/` 1,293.9 ms). Isolated worst-case
  memory harness (Node 26.15.1 fresh process with `--expose-gc`, URI built
  before GC, one `displayUri` call; heapUsed and arrayBuffers delta before GC /
  after GC, max RSS): 4 MB single `%25` segment 152.4 ms, heap +40.8/+4.0 MiB,
  arrayBuffers +30.5/+0.0 MiB, external +30.6 MiB, RSS +52.5 MiB, max RSS
  106.1 MiB; 4 MB single `%C3%28` 202.8 ms, heap +74.9/+4.0 MiB, arrayBuffers
  +30.5/+0.0 MiB, external +30.6 MiB, RSS +98.5 MiB, max RSS 152.1 MiB; 4 MB
  single `%07` (sanitizer control removal) 186.5 ms, heap +31.4/+4.0 MiB,
  arrayBuffers +40.7/+0.0 MiB, external +40.7 MiB, RSS +100.4 MiB, max RSS
  153.7 MiB; 4 MB single `%E0%80%80` pre-scan failure 1,135.9 ms, heap
  +8.6/+4.0 MiB, arrayBuffers +0.0/+0.0 MiB, external +0.0 MiB, RSS +10.0 MiB,
  max RSS 63.4 MiB; 4 MB single `%FF` 36.8 ms and `%C3` 54.8 ms, heap
  +7.9/+4.0 MiB, arrayBuffers +0.0/+0.0 MiB, external +0.0 MiB, RSS
  +8.2/+8.1 MiB, max RSS 61.6/61.5 MiB. The automated perf suite also covers
  the 256-entry short raw-URI cache churn cap and 4 MB `%07`/`%E0%80%80`
  memory ceilings. Changed edge display URIs can differ from 0.8.0; old baselines
  whose repeated-row identity used one are a different identity and need
  re-baselining with 0.9.0 (no automatic migration). Evidence:
  `test/fixtures/messages/display-uri-s9.ndjson`, `test/display-uri-s9.test.ts`,
  `test/display-uri-cli-s9.test.ts`, `test/display-uri-docs-s9.test.ts`,
  `test/display-uri-utf8-s9.test.ts`,
  `test/display-uri-hardening-s9.test.ts`,
  `test/display-uri-perf-s9.test.ts`, `test/display-uri-timing-s9.ts` and
  `red-run-s9.md`; docs updated in `AGENT-INTERFACE.md`, `LIMITATIONS.md`,
  `ARCHITECTURE.md`, `BACKLOG.md` and `tasks.md`. Gate on the third-round
  fixer: `npm run check`, `npm run test:e2e`, `npm run package:check`,
  strict OpenSpec validation and `npm run hygiene` green; public declarations
  unchanged and internal `dist/display-path.d.ts` pin unchanged
  (`24047463…`, declaration manifest `7df01059…`). Bundles on this round:
  `dist/cli.js` 464,933 B (ceiling 465,359, headroom 426), `dist/index.js`
  394,998 B (ceiling 407,672, headroom 12,674), compat ESM 18,463 B (ceiling
  18,715, headroom 252) and CJS 300 B (ceiling 306, headroom 6). Fourth-round
  fixer `4a25142` resolved SEC High escape-boundary and decoded-control
  adjacency leaks plus PCA/STR/DAR lows: literal/decoded escape spans
  containing `/` or `\`
  preserve a separator (except joined home tokens), frozen markers clear after
  sanitizer removal so `%5C`/`%2F`/`%40` formed across removed controls decode
  within the four-pass cap, relative analysis returns empty `parts`, and the
  256-entry short raw-URI cache is bounded and tested; a follow-up fixer
  addition handled repeated escapes in one home token; the fifth-round fixer
  replaced that bounded lookahead scheme with complete kept-token runs. Gate on `681c8e4`: `npm run check` green (159 files
  / 3,281 passed / 58 skipped, 95.89 % statements,
  90.0 % branches, 97.2 % functions, 97.01 % lines; display-path 99.69 %
  statements, 96.42 % branches, 100 % functions, 99.64 % lines), `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit),
  `npm run package:check` (100 entries), strict OpenSpec validation and
  `npm run hygiene` green. Default report hash `d941cd76…`, ordinary fixtures,
  public declarations and internal `dist/display-path.d.ts` pin unchanged
  (`24047463…`, manifest `7df01059…`). Bundles this round: `dist/cli.js`
  465,343 B (ceiling 465,359, headroom 16), `dist/index.js` 395,408 B (ceiling
  407,672, headroom 12,264), compat ESM 18,463 B (ceiling 18,715, headroom
  252) and CJS 300 B (ceiling 306, headroom 6). Tasks 9.1 stays ticked and
  9.2 stays unchecked pending host rows 1–5. Fifth-round fixer `0698a6e`
  (budget commit `eeaa8d0`) replaced the
  bounded lookahead/sticky-home/raw-slice separator scheme with one linear
  complete kept-token precomputation, raw-start/end boundary maps with
  wide/provisional flags, retained literal `vw` maps as the `dc` base,
  provisional re-evaluation across later decode passes, scheme/drive/localhost
  joins, authority-only `@` suppression and separator-run guards; fixed all
  re-review High/Medium/Low findings without weakening the 314 existing S9
  tests and added 55 regressions for S9 total 369/369 green. Docs/pins
  refreshed in `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md`,
  `BACKLOG.md`, `red-run-s9.md`, `tasks.md` and
  `display-uri-docs-s9.test.ts`; default report hash `d941cd76…`, ordinary
  fixtures and public declarations unchanged, internal
  `dist/display-path.d.ts` pin unchanged (`24047463…`, manifest
  `7df01059…`). Verification: `npm run check` green (159 files / 3,336 passed
  / 58 skipped) including build-parity after the user-approved one-time S9
  step in `eeaa8d0` raised the `dist/cli.js` ceiling to 473,820 B (+12%);
  current `dist/cli.js` 470,322 B (headroom 3,498 B), `dist/index.js` 400,387 B
  (ceiling 407,672 B, headroom 7,285 B), compat ESM 18,463 B (ceiling 18,715
  B) and CJS 300 B (ceiling 306 B); `npm run test:e2e` ran 570 passed / 10
  skipped plus 2 Firefox environment/teardown timeouts (no assertion
  failures) that both passed on targeted rerun (an earlier full run was 572
  passed / 10 skipped) on Chromium, Firefox and WebKit; `npm run package:check` 100
  entries good; strict OpenSpec validation and `npm run hygiene` green.
  Further CLI growth needs byte reduction or a new explicit user approval.
  Isolated 4 MB rows: `%25`
  134.5 ms heap +40.8/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS +52.2 MiB;
  `%C3%28` 180.9 ms heap +80.7/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS
  +108.9 MiB; `%07` 141.6 ms heap +40.8/+4.1 MiB, arrayBuffers +40.7/+0.0
  MiB, RSS +52.4 MiB; `%E0%80%80` 1,116.2 ms heap +8.6/+4.1 MiB, arrayBuffers
  +0.0/+0.0 MiB, RSS +10.0 MiB; `%FF`/`%C3` 36.1/49.0 ms heap +7.9/+4.1 MiB,
  arrayBuffers +0.0/+0.0 MiB; 4 MB `\x1b/\x07` repeats 119.8 ms heap
  +4.6/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS +6.6 MiB; 4 MB
  `\x1b]0;foo/bar\x07` repeats 60.4 ms heap +4.5/+4.1 MiB, arrayBuffers
  +30.5/+15.3 MiB, RSS +6.2 MiB; 4 MB escape repeats timing 71.5-76.7 ms and
  32 long 4 MB OSC spans 106.0 ms.
  Round 6 fixer `b243f4d` closed all six round-5 findings: kept-`%HH` escape interior
  gaps join in the literal base and decode passes; compact synthetic-free raw
  base with zero-width contributed separators and kept-boundary trimmed
  relative `path`/display edge slices; boundary and leading slash candidates
  retained and re-evaluated with per-escape multiplicity, single-separator
  `//` formation and existing-run guards; authority home-prefix join before
  the `@`/`localhost` exception; trailing `file:` whitespace; grouped equal
  candidate decisions fixing the multi-pass O(n²) shape; output-sized maps
  and compact separator emission lowering 4 MB memory. Added 128 regressions
  for S9 total 497/497 green (369 prior tests intact); docs legend,
  raw/literal invalid-UTF-8 qualifiers, scoped raw-slice wording, restored
  baseline pins, `update-build-parity.mjs` ceiling comment and round-5 e2e
  accuracy updated. HEAD `f20bbd4` widened the `%E0%80%80` no-offset-map
  timing ceiling 3000→5000 ms after a parallel-load 3160 ms flake (assertions
  and memory limits unchanged). Verification: `npm run check` green (159/159
  files, 3,464 passed / 58 skipped; coverage 96.02 %/90.36 %/97.21 %/97.13 %;
  display-path 99.33 %/97.38 %/100 %/99.8 %); `npm run test:e2e` green this
  run (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good), strict OpenSpec
  validation and `npm run hygiene` green; default report hash `d941cd76`
  unchanged, ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 472,245 B (ceiling 473,820, headroom 1,575),
  `dist/index.js` 402,310 B (ceiling 407,672, headroom 5,362), compat ESM
  18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); further CLI
  growth needs byte reduction or explicit user approval. Isolated 4 MB rows:
  separated spans 445.9 ms heap +33.5/+4.2 MiB, arrayBuffers +15.3/+0.0 MiB,
  RSS +113.1 MiB; OSC repeats 93.1 ms heap +14.6/+4.5 MiB, arrayBuffers
  +2.5/+0.0 MiB, RSS +29.4 MiB; 32 long OSC spans 89.4 ms heap +4.2/+4.4
  MiB, arrayBuffers +0.0/+0.0 MiB, RSS +4.9 MiB; multi-pass shape
  2k/4k/8k/16k/32k 10.4/9.5/16.3/19.1/33.4 ms.
  Round 7 fixer `a650fcb` closed all six round-6 findings: post-home user tokens are now
  dropped atomically even when a removed span contributes a separator inside
  the token (literal/encoded/CSI/OSC/ST and Users/drive/UNC variants); a lone
  ESC, C1-CSI or malformed escape prefix no longer consumes the first ASCII
  letter of a `file:`/drive/home/Users token (`E`/`K` guard, encoded and
  literal); emitted raw/display/relative slices are rebuilt from trimmed kept
  character spans, excluding removed raw spans, dropped separator gaps and
  trimmed edge bytes while preserving surviving encoded chunks, and decoded
  contributed separators are aligned to zero-width maps too;
  leading candidates are suppressed before a `file:`/drive token or an
  existing separator run of two or more; returning any decoded view clears
  frozen markers so newly adjacent `%XX` units decode consistently; residual
  percent encodings after the four-pass cap are emitted from kept raw spans
  so output stays re-parse-stable; PartObj edge variants were replaced by
  uniform kept-span slices. Tests: 127 regressions added (standalone `%1B`,
  `%2F`, `%1B%2F7` and short token fuzz pieces, direct four/five-pass residual
  and separator chains, full home/escape/raw-span/leading-candidate matrices,
  edge start/middle/end/only-edge control/Cf/bidi forms, >4-pass residual
  hosts/schemes/drives) for S9 total 624/624 green; five prior hardening
  expectations were updated to the new secure outputs (removed raw `%07`/ANSI
  spans no longer exposed; bare ESC slash+home de-homes) while all prior test
  cases stay. Perf/memory: tightened ceilings to separated 96/24/48/192,
  OSC-32 24/8/40/64, OSC repeats heap/buffer/RSS 48/16/64, gap 96/24/128,
  single rows 80/56/128, 144/64/192, 72/56/112, 48/8/96; GC settle before
  retained-buffer assertions, median-5 runs with *8+5 ratio ceilings while
  keeping the *12+2 multi-pass shape guard; output-sized P/R preallocation
  and lazy escape bounds cut the 4 MB separated row to ~345 ms with heap
  +75.1/+4.0 MiB, arrayBuffers +15.3, external +15.3 and RSS +171-174 MiB
  (isolated warmup); OSC32 78 ms heap +4.2, arrayBuffers 0.0, RSS +4.9; gap
  ESC/BEL 146 ms heap +79.9, arrayBuffers +7.6, RSS +97.8; OSC repeats 137 ms
  heap +17.2, arrayBuffers +2.5, RSS +32.4; single `%25`/`%C3%28`/`%07` heap
  +24.1/+50.8/+30.3 MiB, arrayBuffers +30.5/+30.5/+30.5 MiB. Docs:
  standalone-continuation qualifier (`standalone continuation bytes that never
  gain a valid leading byte`), zero-width both-view statement, restored baseline
  authority-split pin, BOM/marker hygiene, evidence and pins aligned.
  Verification on this host: `npm run check` green (159/159 files, 3,591
  passed / 58 skipped; coverage 95.96 %/90.36 %/97.23 %/97.11 %; display-path
  98.21 %/96.45 %/100 %/99.31 %); `npm run test:e2e` green this run (572
  passed / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check`
  (100 entries, publint/attw good); `openspec validate ci-gate-agent-model
  --strict` valid; `npm run hygiene` green. Default report hash `d941cd76`
  unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 473,768 B (ceiling 473,820, headroom 52),
  `dist/index.js` 403,833 B (ceiling 407,672, headroom 3,839), compat ESM
  18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6).
  Residual: a relative path starting with a home segment stays unchanged;
  more than four nested decode passes stay raw, so a five-pass encoded home
  name is not recognized and its following user segment can remain visible, and
  a five-pass encoded authority home name or userinfo separator is likewise not
  recognized because authority text is not decoded twice
  (`file://alice%2525252540localhost/home/alice/proj/login.feature` displays
  `alice%2525252540localhost/proj/login.feature`); the former 65,536 raw code-unit
  classification window is no longer a residual; attachment/log bodies stay
  verbatim (B-068); and browser/host rows 1–5 for URI/name-leak inspection are
  left to the separate host worker after reviews/fixer (documented in
  `AGENT-INTERFACE.md` and `LIMITATIONS.md`).
  Round 8 fixer `006682e` resolved all R7 findings in `src/text.ts` and
  `src/display-path.ts`: `csiEnd` accepts only a real CSI final byte
  `0x40`-`0x7E` (astral malformed endings keep their historical consume, C0/C1
  controls and ESC abort the CSI so the next escape is scanned separately);
  escape scanning stops before valid `%HH` percent escapes in both CSI and
  generic ESC branches; decoded views rebuild per-unit raw maps (frozen-bit
  mechanism removed), frozen/failed UTF-8 groups map per unit instead of a whole
  span, non-contiguous decoded code points fall back to the decoded character
  (é for `%C3%07%A9`) instead of re-emitting a removed gap, and loose
  single-char raw slicing uses `G`; `G` falls back to decoded unit text for
  zero-width map units and concatenates only kept raw chunks; the post-home
  suppression state in round 8 used a short-prefix (<5 code units) threshold
  with boundary preservation after longer/dot-bearing prefixes (superseded by
  round 9's all-length suppression; all `alice` splits pass); authority escape
  spans track `@` inside an authority removal span
  (emits a synthetic `@` so userinfo stays a unit and the host split works;
  round 8 also kept a trailing `@` at the escape end, superseded by round 11's
  unconditional non-letter final-byte consumption);
  residual `%3A` colon is classification-changing in `Z` for depth-5
  scheme/drive stability; exact `proj/%FFlogin.feature` / `proj/login.feature`
  removed-span decisions retained (R6-requested `sl===0` pins keep the corrected
  exclusion of every removed raw span, including internal control spans, because
  re-emitting `%07`/ANSI bytes would break idempotence and expose controls; the
  `%00\x1b/home`/`%2F\x1b/home` empty results follow from the escape guard and
  are documented/pinned consistently). Added 81 regressions (R8 repros,
  literal/encoded/C1/malformed escape variants, `%0A`/`%0D`/`%09` split chains,
  authority `@`/OSC payload userinfo, frozen/multibyte overlap, non-contiguous
  UTF-8 chunk exclusions, two-gap home/user matrices, boundary vs internal split
  matrices, depth-5 residual `%3A` hosts), extended deterministic fuzz pieces
  (`%0A`/`%0D`/`%09`, lone `%`, multibyte/control/escape combos), removed the
  duplicate `%2F` piece and conditional residual duplicate, tightened perf rows
  to exact stable results, removed the duplicate `interface V`, and corrected
  source legend/cache/early-return comments. S9 total 705/705 green (624 prior
  tests intact). Verification on this host: `npm run check` green (159/159
  files, 3,672 passed / 58 skipped; coverage 96.05 % statements, 90.52 %
  branches, 97.23 % functions, 97.15 % lines; display-path
  99.25 %/97.85 %/100 %/99.65 %; text 96.96 %/88.88 %/100 %/97.67 %);
  `npm run test:e2e` green this run (572 passed / 10 skipped on Chromium,
  Firefox and WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged, ordinary fixtures/public
  declarations and internal `dist/display-path.d.ts` pin unchanged (`24047463`,
  manifest `7df01059`). Bundles `dist/cli.js` 473,743 B (ceiling 473,820,
  headroom 77; 25 B below the prior round), `dist/index.js` 403,808 B (ceiling
  407,672, headroom 3,864), compat ESM 18,463/18,715 B (headroom 252) and CJS
  300/306 B (headroom 6); no ceiling changed and further CLI growth needs byte
  reduction or explicit approval. Isolated 4 MB one-call evidence on this host
  (Node 26.15.1, `--expose-gc`): `%25` 155.2 ms heap +40.8/+7.8 MiB post-GC,
  arrayBuffers +30.5 MiB, RSS +55.5 MiB; `%C3%28` 204.5 ms heap +63.0/+7.7 MiB,
  arrayBuffers +30.5, RSS +124.3; `%07` 126.4 ms heap +30.3/+3.9, arrayBuffers
  +30.5, RSS +46.6; `%E0%80%80` 1,117.9 ms heap +31.8/+7.6, arrayBuffers +0.1,
  RSS +11.6; `%FF`/`%C3` 41.8/53.3 ms heap +7.7/+7.7, arrayBuffers 0, RSS
  +3.7/+3.8; 4 MB separated `ESC / BEL` 414.4 ms heap +95.1/+3.9, arrayBuffers
  +15.3, RSS +127.8; 4 MB OSC repeats 119.0 ms heap +41.2/+3.3, arrayBuffers
  +2.2, RSS +7.8; 32x128k OSC 66.3 ms heap +4.0/+3.9, arrayBuffers 0, RSS -0.1.
  Timing medians: malformed `%ZZ/` 1/4 MB 3.3/11.9 ms; 250k/1M `ESC / BEL`
  repeats 34.3/139.4 ms; 32 OSC spans 32k/128k 15.9/62.8 ms. Residual/decision:
  post-home split user tokens are suppressed at every length across contributed
  separators until the region's next true kept separator, over-dropping the
  following segment when a malformed gap directly follows the user name
  (privacy-safe display trade-off; R9 decision); a non-contiguous decoded
  normal code point emits the decoded character (é) while
  the literal-control `%C3\u0007%A9` form preserves `%C3%A9`; per-unit map
  replacement preserves observable decode/resume behavior; task 9.2 stays
  unchecked pending host rows 1-5.
  Round 9 fixer `87ecd8b` resolved all R8 findings without changing ordinary URI/report
  bytes, attachment/log bodies or compat raw URIs: a post-home user token
  suppresses every contributed-separator candidate at every length and in
  every state until the region's next true kept separator (no prefix or dot
  heuristic), accepting the lead-approved over-drop for a malformed gap directly
  after the user name (`file:///home/alice%1B%2F%07proj/login.feature` displays
  `login.feature`, `file:///home/alice%1B%2F%07login.feature` displays an empty
  URI, likewise for `Users`, drive, UNC and authority forms; privacy-first and
  limited to malformed gap inputs); the token-start guard is a bounded
  allocation-free percent-aware match over `file:`, `[a-z](?:%3A|:)[\\/]`,
  `Users`, `home` and `Documents and Settings` per character (literal or `%HH`)
  (superseded by round-11/12 `[A-Za-z]:[\\/]` nested/encoded grammar below)
  so mixed tokens (`h%6fme`, `f%69le:`, `U%73ers`, `C%3A/`,
  `D%6f%63uments%20and%20Settings`) keep their first letter after literal,
  encoded, C1-CSI and malformed-CSI prefixes; every decoded escape (including
  single-byte decodes) checks raw contiguity and falls back to zero-width decoded
  text across removed gaps so removed raw spans and OSC payloads cannot be
  re-emitted; synthetic authority `@` selects the compact literal raw base
  (`V.r`) while emitted separators/`@` count toward P preallocation, fixing
  literal-versus-encoded idempotence; `Z(x, all)` covers any syntactically
  valid `%HH` in the authority-remainder `dd` branch so depth-5 residual
  encodings emit kept raw spans; the authority `@` position set is a Uint8Array
  bitset and decoded passes reuse existing map backing stores in place, cutting
  the 4 MB authority-`@` row and non-contiguous UTF-8 fallback buffers; `pct`
  uses direct codePointAt hex checks without per-byte slice/regex; CSI docs
  qualify the astral malformed-ending exception and source legend records the
  real `at0`/`AS`/`nx` names and `d` dual role. The post-home over-drop is a
  recorded lead decision: suppression covers all lengths and states and accepts
  dropping the following segment only for malformed gap inputs directly after
  the user name, because split username versus boundary gaps cannot be told
  apart and privacy beats display. Tests: 66 new tests (63 hardening: post-home
  length 6-12 split-at-every-position matrix, dot suffixes, one/two literal and
  encoded gaps across home/Users/drive/UNC/authority and home-only empty
  results, percent-aware mixed-token prefix matrix, single-byte cross-gap and
  OSC-payload regressions, literal-`@` vs encoded parity display/parts/path,
  depth-5 `%41`/`%FF`/`%C3` scheme/drive/relative/host residuals and ordinary
  output guard; 3 perf: 4 MB authority `@`-gap memory/time row, unwarmed
  100k/400k post-home no-dot gap scaling, 4 MB CSI intermediate `%` timing
  row) for S9 total 771/771 green (705 prior tests intact; only the
  lead-directed post-home over-drop expectations and test/doc wording changed).
  Verification on this host: `npm run check` green (159 files, 3,738 passed /
  58 skipped; coverage 96.06 % statements, 90.49 % branches, 97.25 % functions,
  97.15 % lines; display-path 99.4 %/97.62 %/100 %/99.65 %; text
  96.93 %/89.1 %/100 %/97.59 %); `npm run test:e2e` green this run (572 passed
  / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries, publint/attw good); `openspec validate ci-gate-agent-model --strict`
  valid; `npm run hygiene` green; default report hash `d941cd76` unchanged;
  ordinary fixtures/public declarations and internal `dist/display-path.d.ts`
  pin unchanged; compat ESM/CJS unchanged. Bundles `dist/cli.js` 473,733 B
  (ceiling 473,820, headroom 87), `dist/index.js` 403,798 B (ceiling 407,672,
  headroom 3,874), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Isolated 4 MB one-call evidence (Node
  26.15.1, `--expose-gc`): authority `@`-gap row 320.8 ms heap +60.6/+5.8 MiB
  post-GC, arrayBuffers +15.7/+0.0, external +15.7, RSS +102.3; non-contiguous
  `%C3%07%A9` row 542.9 ms heap +101.7/+2.4 MiB, arrayBuffers +50.9/+0.0,
  external +51.0, RSS +151.2; cold/unwarmed post-home no-dot gap shape
  100k/400k 86.1/208.5 ms (display empty); 4 MB CSI of 4M intermediate `%`
  bytes 51.3 ms (display `a`).
  Round 10 fixer `bc48b19` resolved all twelve R9 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs: the token-start
  guard now folds only ASCII letters, matches nested `%25` chains up to the
  four-pass cap and encoded drive separators (`%2F`/`%5C`); R10 temporarily
  restricted CSI final-byte retention (a bare CSI or generic ESC kept an
  ambiguous literal or single-layer token letter, a parameterized CSI kept only
  a literal non-drive or nested token, `a\u001b[0m%3A/x` displayed `x` and
  `\u001b[0f%69le:` did not form `file:`), superseded by round 11's explicit
  retention matrix below; mixed literal/encoded escape components are paired by
  pre-decoding when an introducer or encoded escape component is present,
  covering C1/ESC OSC/CSI gaps across home/Users/drive/UNC; remote authority
  host slices with any residual `%HH` emit kept raw spans
  (`file://x%2525252541y/a/b` displays `x%2525252541y/a/b`); the
  hex-check doc was corrected to `codePointAt` and the round-8
  short-prefix record reworded. Performance tests run each test case or
  `runPerfChild` call in a fresh coverage-free child process (paired small/large
  timing measurements share one child where `__measured` warms once and reports
  the median of five runs; cold only for single-call post-home/memory rows; a
  100 ms ratio floor handles parallel/coverage load) with cold ceilings:
  authority `@`-gap 96/24/56/144 MiB, non-contiguous UTF-8 fallback 144/56/240
  (round 11: 160/64/272 with envelope comment), separated escape spans
  144/24/48/240 (round 11 adds a cold-envelope comment), timing rows generous
  and child-isolated (CSI intermediate `%` documented as catastrophic-time
  smoke guard), unwarmed post-home sizes in fresh children; 147 new tests (146 hardening: nested
  mixed-token prefix/token matrix, exact-folding negative guards, encoded drive
  separator/colon matrix, CSI final-byte regressions, mixed literal/encoded
  OSC/CSI gap matrix across home/Users/drive/UNC, host residual raw-span
  regressions and literal/encoded/mixed R8 parity; 1 docs pin test) for S9
  total 918/918 green (771 prior tests intact; the five-pass authority userinfo
  expectation now asserts the raw host span required by finding 6 and the UTF-8
  test title drops frozen terminology, both directed; perf rows rewritten with
  child-process isolation). Verification on this host (Node 26.15.1):
  `npm run check` green (159 files, 3,885 passed / 58 skipped; coverage
  95.97 % statements, 90.28 % branches, 97.25 % functions, 97.09 % lines;
  display-path 98.4 %/95.24 %/100 %/98.98 %; text 96.93 %/89.1 %/100 %/97.59 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures/public
  declarations and internal `dist/display-path.d.ts` pin unchanged; compat
  ESM/CJS unchanged. Bundles `dist/cli.js` 473,787 B (ceiling 473,820,
  headroom 33), `dist/index.js` 403,852 B (ceiling 407,672, headroom 3,820),
  compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); no
  ceiling changed. Perf suite green sequentially and as two concurrent runs
  (25/25 each, ~15-17 s). Fresh child-process 4 MB evidence: `%25` 149 ms heap
  +40.8 buffers +30.5 RSS +52.2; `%C3%28` 213 ms +89.4/+30.5/+117.6; `%07`
  145 ms +37.0/+30.5/+48.5; `%E0%80%80` 1,327 ms +8.6/+0.0/+9.8; separated
  `ESC / BEL` 382 ms +107.2/+15.3/+207.2; OSC repeats 80 ms +17.3/+2.5/+32.1;
  32 OSC spans 77 ms +4.2/+0.0/+4.4; authority `@`-gap 242 ms
  +60.7/+15.7/+104.0; non-contiguous `%C3%07%A9` 533 ms +131.8/+50.9/+224.8;
  `%FF`/`%C3` 45/57 ms +7.8/+8.6, buffers 0, RSS +7.8/+10.0. Cold post-home
  100k/400k 58-60/198-203 ms (display empty); CSI 1M/4M 22/76-77 ms (smoke
  guard). Residual: post-home gap directly after the user name over-drops the
  following segment (lead-approved privacy trade-off), five-pass encoded
  home/authority residuals remain, prealloc-only revert is not discriminated by
  the authority 96 MiB cold row (old/Set reverts are), task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.
  Round 11 fixer `047a30a` resolved all six R10 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs: the mixed
  pre-decode trigger (`EI`) is percent- and layer-aware (encoded `%07`, `%1B`,
  `%2F`, `%5C`, encoded C1 forms `%C2%9[08BCDEF]`, nested `%25` layers of those,
  literal ESC followed by an encoded ESC continuation `%5B`/`%5C`/`%5D`/`%5E`/
  `%5F`/`%50`/`%58` or nested layers, literal ESC `[` or C1 CSI `0x9B` plus an
  encoded CSI byte before the final; literal C1/OSC introducers alone no longer
  trigger pre-decode, fixing the 4 MB literal-C1 `%25` allocation and
  mixed-undecodable double-process regressions); `dc` decodes up to four percent
  layers before each sanitize; a literal `/` or `\` directly between two removed
  escape/control spans stays inside the removed gap instead of splitting a
  post-home user; the CSI final-byte retention matrix is exact: a bare CSI (no
  parameters/intermediates) or generic ESC retains its final byte whenever the
  percent-aware token-start guard `K` matches a token at that byte, including
  literal, single-layer and nested percent-encoded named (`file:`, `Users`,
  `home`, `Documents and Settings`) and drive tokens; a parameterized CSI
  (introducer plus parameter/intermediate bytes, `ESC [` or C1 CSI `0x9B`, final
  byte `0x40`-`0x7E`) likewise retains a final letter for every `K` match at the
  token start, named or drive, literal, single-layer or nested percent-encoded,
  and consumes the final byte only when `K` matched a drive token and the
  character immediately before the escape is a literal or `%HH`-encoded ASCII
  letter (`a\u001b[0m%3A/x` displays `x` as drive `a%3A/x`,
  `\u001b[0f%69le:/home/<user>/proj/login.feature` forms `file:` at token start
  and de-homes to `proj/login.feature`); Non-letter final bytes, including `@`,
  are consumed with the escape span and authority `@` userinfo is tracked by the
  `AS` bitset and emits a synthetic `@` (removing the unconditional trailing-`@`
  branch); `eq` reports depth through an explicit out-parameter instead of a
  hidden module-global, the unreachable non-`all` `Z` branch became one `%HH`
  regex, and the source legend describes the actual helpers, flags, trigger and
  `run` locals. Round 12 supersedes the R11 trigger byte range (now CSI-legal
  `%[2-7][0-9A-F]` excluding `%7F`, with `0x9B` excluded from the interior),
  per-cycle dc pass semantics (immediate sanitize when a decoded control splits
  a `%HH`), the separator-run and pre-gap home-marker split, the CSI colon stop,
  the bare-CSI/C1-CSI/generic-ESC drive-final rule and the simplified K codes (1
  named, 2 drive; eq depth out-param removed); Round 13/14 supersede the R11
  token matcher with the iterative effective-stream lookahead, token-boundary
  retention, pending-candidate escape truncation, escape-span split detection,
  adjacent-percent pre-decode trigger, compact-map gap cleanup and up to eight
  decode iterations (four regular passes plus up to four gap-only cleanup
  rounds). Performance: fresh coverage-free child per test case/`runPerfChild`
  call, paired small/large sharing one child with `__measured` warm-once median
  of five, cold only for single-call rows, 100 ms ratio floor under
  parallel/coverage load, timing-row idempotence checks, slash-bearing RSS
  ceiling 128→160 MiB (fresh 8-run envelope 121.0-126.2, coverage spike 143.1),
  non-contiguous ceilings 160/64/96/272 MiB with cold-envelope comments,
  separated ceilings 144/24/48/240 with cold-envelope comment, new 4 MB literal
  C1/OSC + `%25` rows (ceilings 32/4/8/64 MiB, ms 2000), and mixed-undecodable
  time/memory guards for `%E0%80%80`/`%FF` with plain-payload ratio plus explicit
  ceilings. Tests: hardening rows for split/nested introducers, literal/encoded
  terminators, CSI-embedded encoded parameters/finals, authority `@` gaps,
  final-`@` consumption across home/Users/drive/UNC, suffix-with-user CSI matrix
  rows and literal/nested token/drive retention; updated four leaking R10 CSI
  expectations (`\u001b[0f%69le:/...`, `file:///\u001b[0f%69le:/...`,
  `file:///\u001b[0h%6fme/x`, `file:///\u001b[0C%3A/Users/...`) and added 2 perf
  tests for S9 total 1011/1011 green (918 prior tests intact except directed CSI
  leak corrections and updated docs pins) and a round-11 docs contract pin.
  Verification on this host (Node 26.15.1): `npm run check` green (159 files,
  3978 passed / 58 skipped; coverage 95.95 % statements, 90.46 % branches,
  97.26 % functions, 97.09 % lines; display-path 98.26 %/97.01 %/100 %/98.98 %;
  text 96.93 %/89.1 %/100 %/97.59 %), repeated including coverage; `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene` green; default report
  hash `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged. Bundles `dist/cli.js` 473,755 B
  (ceiling 473,820, headroom 65), `dist/index.js` 403,820 B (ceiling 407,672,
  headroom 3,852), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Fresh child-process 4 MB evidence: slash
  `ESC / BEL` 197-201 ms heap +54.0-70.7, buffers +10.2, RSS +121.4-126.4;
  non-contiguous `%C3%07%A9` 548-562 ms heap +60.8-132.0, buffers +50.9, RSS
  +182.5-228.3; separated 370-373 ms heap +107.2, buffers +15.3, RSS
  +207.4-207.6; literal C1 OSC `%25` 100 ms heap +4.2, buffers 0, RSS +6.3;
  mixed overlong 1,247-1,304 ms (plain baseline ~1,260 ms) heap +4.6, buffers
  +30.5, RSS +37.1; mixed `%FF` 142-144 ms (plain ~142 ms) heap +4.1, buffers
  +30.5, RSS +35.0. Residual: post-home gap directly after the user name
  over-drops the following segment (lead-approved privacy trade-off), five-pass
  encoded home/authority residuals remain, `Z` only emits kept raw spans for any
  syntactically valid `%HH` residual, task 9.1 stays ticked and task 9.2 stays
  unchecked pending host rows 1-5 and final review sign-off.
  Round 12 fixer `12d8428` resolved all ten R11 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs: `EI`'s CSI
  alternative now matches only CSI-legal encoded bytes (`%[2-7][0-9A-F]`) and
  excludes `0x9B` from the interior, restoring linear scans for repeated C1 CSI
  16k/131k 4.4-6.0 ms (old quadratic 128k ~3.9 s); `dc` sanitizes immediately
  when a decoded control splits a percent escape (`%6%078ome`, `%6%076ile:///`,
  `C%3%07A/Users/...` with a `%25252541` decoy) while nested encoded escape
  introducers still batch layers; a bounded 81-unit `pl` suffix resolves the
  effective preceding ASCII letter through up to four percent layers and `E`
  consumes a drive final after that letter for bare CSI, C1 CSI, parameterized
  CSI and generic ESC alike (retaining named-token finals or drive finals at
  path start); `rg` swallows complete separator/whitespace runs and trailing
  runs after an already swallowed separator, with a pre-gap complete home
  marker split (`Users\u0007/\u0007.alice`) so `HP` cannot cross the gap; the CSI
  scanner stops its parameter list before a colon followed by `/` or `\`, so
  `a\u001b[%3A/Users/...` and encoded introducers de-home; `K` returns 1 named /
  2 drive and `eq` drops the unused depth out-parameter, keeping the legend
  current. Docs now state OSC/DCS/APC/PM/SOS semantics for BEL vs ST/ESC-`\` terminators
  (unterminated encoded DCS/APC/PM/SOS consumes the remainder to empty/server),
  encoded C1 ST `%C2%9C`/`%C2%259C` rows, the CSI colon stop, the updated
  retention matrix, B pass semantics and the documented malformed CSI-internal
  abort residual (`lice/proj/login.feature`). Performance rows: repeated
  `\u009b` (with and without `%GG`) fresh-child absolute 600 ms/8x linear
  guard; mixed-undecodable rows use a same-child same-length map-cost control
  prefix, keep the overlong ratio (`control + plain*1.6 + 100 ms`) and drop the
  non-discriminating `%FF` ratio; explicit 4 MB literal-CSI `%25\u0007` row
  (ceilings 96/16/48/160 MiB, measured 392-395 ms, heap +61.3, buffers +7.6,
  external +38.2, RSS +118.6); CSI-prefixed `%E0%80%80`/`%FF` rows in the
  mixed guard (measured 1,267-1,300/145 ms, heap +11.8/+11.7, buffers +30.5,
  external +30.6, RSS +47.1/+42.8; ceilings 48/40/48/96); raised-ceiling
  comments state inline envelopes, margins and what reverts/mutations each
  ceiling catches (non-contiguous 160/64/96/272 with external=96, 13-45 MiB,
  buffers tightest). Tests: 1237/1237 S9 green (1011 prior tests intact;
  223 hardening + 2 perf + 1 docs contract pin added; only directed R12
  contract-doc pins and superseded CSI/trigger wording changed). Verification
  on this host (Node 26.15.1): `npm run check` green (159 files, 4204 passed /
  58 skipped; coverage 95.96 % statements, 90.45 % branches, 97.27 % functions,
  97.09 % lines; display-path 98.27 %/97.04 %/100 %/98.99 %; text
  97.02 %/89.87 %/100 %/97.67 %), repeated including coverage; `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene` green; default report
  hash `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged. Bundles `dist/cli.js` 473,795 B
  (ceiling 473,820, headroom 25), `dist/index.js` 403,860 B (ceiling 407,672,
  headroom 3,812), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Residual: post-home gap directly after the
  user name over-drops the following segment (lead-approved privacy trade-off),
  five-pass encoded home/authority residuals remain, the malformed CSI-internal
  abort residual is documented, task 9.1 stays ticked and task 9.2 stays
  unchecked pending host rows 1-5 and final review sign-off.
  Round 13 fixer resolved all seven R12 findings A-G without changing ordinary
  URI/report bytes, attachment/log
  bodies or compat raw URIs: token-start and predecessor decisions evaluate on
  the effective kept/decoded stream (`K`/`E`/81-code-point ring fast-exit skip
  controls and removable escapes, a consumed escape never supplies a
  predecessor, and percent chains resolve literal, nested and adjacent `%HH`
  including marker splits for `Users`, `home` and `Documents and Settings`);
  an escape span or partial introducer splitting a `%HH` candidate truncates
  to its introducer or generic final hex byte and `spl` triggers immediate
  sanitize for escape spans as well as controls, so literal/encoded
  CSI/OSC/ESC splits with and without four-layer decoys de-home across
  home/Users/drive/UNC/authority (`%6%1B8ome`, `%6%1B[0m8ome`,
  `%6%1B]0;x%078ome`, `%5%1B[0m5sers`, `%6%C2%9B;m8ome`, `%6\u001b8ome`);
  literal ESC adjacent/mixed percent-encoded continuations such as `%25%35%44`
  are pre-decoded (`ei`), `EI`'s CSI trigger excludes `%7F`, and pass-cap
  escape-gap raw-slice joins run a bounded gap-only cleanup (`ps(v,true)`) so
  `%25252541%\u001bx07%07` displays `%25252541` and
  `C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
  `proj/%25252541login.feature` idempotently. Docs state 7-bit ESC-introduced
  OSC/DCS/APC/PM/SOS termination (unterminated consumes the remainder to
  empty/`server`, e.g. `%1B%5D`) versus 8-bit C1 introducers
  (`0x90`/`0x98`/`0x9D`-`0x9F`, e.g. `%C2%90`) losing only the introducer
  byte, the CSI byte trigger/final range wording, the contributed-separator
  scope of the post-home sentence with a cross-reference to the malformed
  CSI-internal abort residual, and the Round 12/13 supersedes note for R11 in
  red-run/tasks mirrors. Perf: `__runMemory` settles before the snapshot and
  records deterministic `da` allocation proxy for the literal-CSI row
  (settled 411-477 ms, heap +6.9/+9.78 retained, buffers 0, external 0.06,
  RSS +110, da 329.6-332.3; mutation removing CSI alternative fails ok,
  da 280.4-282.7, RSS +146.5-146.8); mixed overlong guard uses warmed
  median-of-3 plain/control baselines with factor 1.3 + 100 ms (measured
  1,262-1,273 ms, plain 1,150-1,168, control 129-134, heap +4.8,
  buffers/external +30.5, RSS +38.8-39.0; `%FF` 174-175 ms, heap +3.9,
  buffers/external +30.5, RSS +34.2-34.3); new 4 MB drive-final rows measure
  715-775/522-573 ms (heap +4.1/+7.1, RSS +130-131/+56-57) and SPLIT decoy rows
  527-590/467-528 ms (heap +4.4/+7.9, RSS +122-123/+147-151); repeated C1 CSI
  covers 16k/64k/131k (~1-6 ms); inline envelopes for slash, non-contiguous and
  mixed rows recaptured. Tests: 1321/1321 S9 green (1237 prior tests intact plus
  82 hardening + 1 perf + 1 docs contract pin; directed docs pins updated).
  Verification: `npm run check` green (159 files, 4,288 passed / 58 skipped
  including coverage and build-parity; 95.96 % statements, 90.3 % branches,
  97.29 % functions, 97.08 % lines; display-path
  97.58 %/93.93 %/100 %/98.41 %; text 98.01 %/90.5 %/100 %/97.67 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures,
  attachment/log bodies, public declarations and compat raw URIs unchanged.
  Bundles `dist/cli.js` 479,320 B (ceiling 479,500, headroom 180),
  `dist/index.js` 409,385 B (ceiling 409,500, headroom 115), compat ESM
  18,659/18,715 B (headroom 56) and CJS 300/306 B (headroom 6). The
  2026-12-21 user budget decision approved ceilings 479,500 B for `dist/cli.js`
  and 409,500 B for `dist/index.js` after the verified R13 fix; the 2026-12-20
  market comparison found no peer with an equal feature list and Tolkira
  remains the smallest feature-rich single-file report. Residual: post-home
  over-drop remains (lead-approved), five-pass encoded home/authority
  residuals remain, the malformed CSI-internal abort residual is documented
  and scoped, task 9.1 stays ticked and task 9.2 stays unchecked pending host
  rows 1-5 and final review sign-off.
  Round 14 fixer `a5c4973` consolidated all fourteen R13 findings A-N without
  changing ordinary URI/report bytes, attachment/log bodies or compat raw URIs:
  recursive `nx`/`fillp`/`Pp`/`Fs` lookahead was replaced with an iterative
  effective-stream token/guard design (`ds1`/`Ds`/`Ss`/`Cs` string-canonical
  decode+sanitize, 81-code-point ring `Fb`/`Fh`/`Fn`/`Fp`/`Fi` with
  `Fq`/`Rs`/`Rr`/`Ne`/`Fe`/`Fl`, escape-end guard `Nd`, bounded 81-code-unit
  raw-slice token classifier `K`, adjacent/mixed percent trigger `Dg`, and
  `spl` deferral); `Nd` keeps a minimal generic ESC hex final, truncates a C1
  escape to its introducer only when removing it whole would not complete a
  printable token byte, removes complete C1 CSI/OSC and generic multi-byte
  spans wholly, and resolves decoded `%`/`%H` suffixes (`%25`→`%`,
  `%25%36`→`%6`); named-token finals are retained only at a real token
  boundary (duplicate-letter forms such as `h\u001b[0home` and
  `f\u001b[0fi\u001b[0fle:` no longer duplicate letters) and inner-escape finals
  are not visible to outer matching; compact literal maps carry a GF
  discontinuity bit so pass-cap cleanup detects joins/removals independently of
  compact offsets and runs up to four gap-only cleanup rounds (at most eight
  decode iterations), keeping the D-decoy joins idempotent (`%5%2525254%1%423`
  displays empty and `%5%2525254%25%31%42%33@ome%36%C2%9B` displays
  `@ome%36`, not R12's `%5%2525254`/`%5%2525254@ome%36`, because finding G's
  backslash normalization and GF cleanup intentionally decode newly formed
  `%5C`); whitespace-only runs between removal spans are kept text (`Documents
  and Settings`); home state uses final split/decoded kept pieces after
  repeated `file:`/drive prefix stripping; final `tn` normalizes decoded
  literal backslashes; adjacent/mixed encoded introducers and continuations
  (`%25%31%42`, `%25%35D`, encoded C1/OSC) pre-decode through `ei`/`Dg`; `spl`
  defers immediate sanitize while a lone literal introducer awaits a valid
  percent continuation (`\u001b%5D`, `\u001b%255D`, `\u001b%25%35%44` with
  competing splits); C1 DCS/OSC test labels corrected and unterminated `%C2%9D`
  OSC rows added. Docs/pins: AGENT-INTERFACE/ARCHITECTURE/LIMITATIONS/BACKLOG
  now state four regular bounded decode+sanitize passes plus up to four
  gap-only cleanup rounds (at most eight decode iterations), the exact
  pending-candidate preservation and token-boundary retention rules, the 8-bit
  C1 introducer set (`0x90`/`0x98`/`0x9B`/`0x9D`-`0x9F`), exact
  `%1B%5D`/`%C2%90foo`/`%C2%9Dfoo` home/UNC outputs, whitespace and home-state
  rules, and the R11/R13 supersedes notes; removed old `loses only its
  introducer`/R12-scope/allocation-free-guard wording is pinned absent, the
  source legend and `src/text.ts` `csi` comment are pinned,
  `scripts/update-build-parity.mjs` matches the approved ceilings, and the C1
  test labels are corrected. Perf: `__runMemory` feature-detects
  `total_allocated_bytes` (Node 26 `da` 326) and records portable pre-settle
  peak proxies `ph`/`pb`/`pe`/`pr` with Node 22/24 fallback guards (literal CSI
  `ph`/`pb` 157/38, ceilings 300/64); slash comment recaptured (Node 26 four
  runs heap +54.0-70.8, buffers +10.2, external +10.3, RSS +121.8-122.0);
  separated-escape ceilings raised to 192/24/48/256 with Node 26/24/22 evidence
  (heap +112.4/+123.7/+161.7, RSS +224.5-224.7/+232.6-233.3/+213.8-214.2);
  mixed overlong ceiling raised to 4000 ms with Node 26/24/22 evidence
  (1228/1862/2914 ms; plain 1133/1751/2796, control 136/131/142; `%FF` 213/223
  ms); new literal-escape SPLIT row `%6\u001b[0m8ome` 400,000 reps measures
  420/442/497 ms on Node 26/24/22 (heap +6.4, buffers 0, external 0.06-0.08,
  RSS +64-108); new fresh-child scaling rows cover repeated token-final escapes
  (`\u001b[0h`, `\u001b[0m`, `\u009ba`, `\u001bA`, `%A\u001b[0m`,
  `%25\u001b[0m/`), nested fillp home-final patterns and literal-escape SPLIT
  patterns. Tests: 1395/1395 S9 green (1321 prior tests intact except directed
  docs pins and C1 label correction; 72 hardening + 1 perf + 1 docs contract pin
  added; directed docs pins updated). Verification: `npm run check` green (159
  files, 4,362 passed / 58 skipped including coverage and build-parity; 96.08 %
  statements, 90.65 % branches, 97.31 % functions, 97.2 % lines; display-path
  98.48 %/96.34 %/100 %/99.36 %; text 98.01 %/90.5 %/100 %/97.67 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures,
  attachment/log bodies, public declarations and compat raw URIs unchanged.
  Node 22.23.4, 24.22.2 and 26.15.1 each ran the full 31-test S9 perf suite green
  and the full 1364-test non-perf S9 suite green. Bundles `dist/cli.js` 479,396 B
  (ceiling 479,500, headroom 104), `dist/index.js` 409,461 B (ceiling 409,500,
  headroom 39), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); ceilings unchanged. The 2026-12-21 user budget decision approved
  ceilings 479,500 B for `dist/cli.js` and 409,500 B for `dist/index.js`; the
  2026-12-20 market comparison found no peer with an equal feature list and
  Tolkira remains the smallest feature-rich single-file report. Residual:
  post-home over-drop remains (lead-approved), five-pass encoded
  home/authority residuals remain, the malformed CSI-internal abort residual is
  documented and scoped, task 9.1 stays ticked and task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.
- **B-069 Featureless Messages grouping** — resolved on 2026-12-20 in S8 of
  `ci-gate-agent-model` (Red `b8ba71f`, implementation `93c156d`, fixer
  `1eeaa5f`, second-round fixer `2173cd4`; meta-issue #38): Messages pickles
  without a `gherkinDocument`
  feature get one
  deterministic synthetic feature per source from the shared `featurelessSource`
  seam (raw pickle URI, else one shared fallback key when missing or empty),
  named `displayUri(uri)` or `Feature` when the display URI is empty, with
  keyword `Feature` and empty tags, backgrounds and description. Synthetic rows
  append after real features in model order and follow the existing
  exception-first HTML order; real features win for a shared URI or scenario id
  (the first feature document wins for a duplicate URI; a duplicate scenario id
  uses the last definition). One shared
  `featureForPickle`/`featureDocumentUris`/`featureNameForPickle` seam aligns
  the model feature heading, summary, HTML detail meta and baseline identity: a real feature with a missing, empty or whitespace-only name uses
  the same `displayUri(uri)`/`Feature` fallback as a synthetic row, resolved
  from that feature document's URI so mixed-URI pickles agree, while a named
  real feature keeps its name. Summary `counts.features` and
  `scenarios[].feature` include the synthetic features, baseline identity
  matches new fallback rows, and old 0.8 `feature: ""` baselines for featureless
  rows or blank-named real features (`feature: ""` or whitespace) are different
  identities documented for re-baselining with 0.9.0. The HTML
  feature/matrix source label and triage tooltip are suppressed when identical
  to the feature name; an empty or whitespace-only scenario name shows the
  localized
  `report.unnamedScenario` (`(unnamed)`/`(unbenannt)`) UI fallback in row,
  incident, triage, copy metadata and search while summary `name` stays raw,
  and the inline failure-copy attribute uses the rendered fallback for a
  whitespace-only name. Distinct raw sources that collapse to the same display
  fallback stay separate
  rows with the same visible heading (accepted limit in `LIMITATIONS.md` with a
  user-report trigger); the uncapped synthetic display name is a recorded
  decision with trigger below (2,000+ character retention pinned). Ordinary
  named real-feature inputs stay byte-identical (report hash
  `d941cd76…`, goldens, characterization and public declarations unchanged);
  intentional build-pin moves: internal `dist/report/index-run.d.ts`,
  `dist/render/format.d.ts`, `dist/i18n/catalogs.d.ts` and the declaration
  manifest hash. Evidence: `test/fixtures/messages/featureless.ndjson`,
  `test/featureless-messages-s8.test.ts`,
  `test/featureless-messages-cli-s8.test.ts`,
  `test/featureless-messages-docs-s8.test.ts` and
  `test/e2e/featureless.spec.ts`; docs updated in `AGENT-INTERFACE.md`,
  `LIMITATIONS.md`, `ARCHITECTURE.md`, `CI.md`, `CUCUMBER-COMPATIBILITY.md`,
  `I18N.md`, `PLAYWRIGHT-JSON.md`, `GLOSSARY.md`, `DROP-IN-VALIDATION.md`,
  `red-run-s8.md` and `openspec/changes/ci-gate-agent-model/design.md`/
  `proposal.md`. Gate on final code `2173cd4`: `npm run check` green (153 files
  / 2,963 passed / 58 skipped, 95.68 % statements;
  typecheck/lint/knip/format/build), `npm run test:e2e` green (569 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and `npm run
  hygiene` green; default report hash `d941cd76…` unchanged. Intentional build
  pins: `dist/report/index-run.d.ts` `e1e12032…`, `dist/render/format.d.ts`
  `2c76d2c6…`, `dist/i18n/catalogs.d.ts` `034026e7…` and declaration manifest
  `e63e5a2b…`; public declarations/compat bundles untouched. Bundles
  `dist/cli.js` 458,389 B (ceiling 465,359, headroom 6,970) and
  `dist/index.js` 388,454 B (ceiling 407,672, headroom 19,218). Tasks 8.1 and
  8.2 ticked. Final host rows 1–5 closed on packed `tolkira-0.8.0.tgz` at HEAD
  `1eeaa5f` (797,155 B, 100 entries, SHA-256 `4811CC7B...`, version literal
  0.8.0): pinned real-feature host inputs were compared with the refreshed S4
  evidence, 69 files with 62 byte-identical (default/static/German/baseline
  HTML, summaries, static baseline, shim and sidecar); the 7 baseline Markdown
  CI bodies differ only by S6's intentional `Duration` -> `Test time` label
  (+1 B), with new hashes in `docs/DROP-IN-VALIDATION.md`. Chromium smoke, CSP,
  filter/URL/live counts, print and no-overflow checks passed; feature/scenario
  counts intact. Second-round fixer `2173cd4` re-ran all five host rows from a
  fresh packed tarball on the same pinned inputs: all 69 host output files are
  byte-identical to the `1eeaa5f` outputs, so the S4 comparison and Chromium
  smoke results are unchanged (`docs/DROP-IN-VALIDATION.md` addendum).
  Residuals: the duplicate fallback visible heading remains the accepted
  `LIMITATIONS.md` limit; B-067 display-URI edge classes remain for S9; host
  suites/Maven/Docker and actual PDF/email/German baseline host variants were
  not rerun, and featureless-specific browser coverage is fixture/e2e.
  Third-round fixer `7f65b6b` resolved the remaining DAR/CR findings without
  changing default bytes or weakening Red tests: real-feature fallback URI
  resolves from the feature document across heading, detail, summary and
  baseline identity even for mixed-URI pickles; whitespace-only scenario names
  emit the rendered localized fallback in inline failure-copy metadata; both
  S8 delta specs were corrected and guarded; the hostile fixture pins
  >2,000-character synthetic feature-name retention; migration notes,
  GLOSSARY, proposal and tasks wording cover blank-named real-feature
  baselines and precedence. Final gate on `7f65b6b`: `npm run check` green (153
  files / 2,967 passed / 58 skipped, 95.68 % statements;
  typecheck/lint/knip/format/build), `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76…` unchanged. New
  intentional pins vs `2173cd4`: internal `dist/report/index-run.d.ts`
  `f3c1e8f2…` and declaration manifest `98da55b3…`; public declarations/compat
  untouched; bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258)
  and `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506). Packed
  `tolkira-0.8.0.tgz` at `7f65b6b` (799,418 B, 100 entries, SHA-256
  `C8AEB322...`) re-ran all five pinned host rows: all 69 host output files are
  byte-identical to the `1eeaa5f` outputs (`docs/DROP-IN-VALIDATION.md`
  addendum). Fourth-round fixer `560db59` resolved the remaining Low
  CMP/DAR/STR/UXR findings with docs/specs/tests-only changes (no `src/`
  change): ordinary named real-feature byte identity is qualified and name
  equality split from bytes in the `report-rendering` delta, the
  empty/whitespace-only scenario-name fallback contract and pins were added,
  shared helper names/guards use
  `featureDocumentUris`/`featureNameForPickle`, and the whitespace-only copy
  e2e targets a non-incident row in English and German. Gate on `560db59`:
  `npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
  statements), `npm run test:e2e` green (572 passed / 10 skipped on Chromium,
  Firefox and WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  default report hash `d941cd76…`, build pins and bundles (`dist/cli.js`
  459,101 B, headroom 6,258; `dist/index.js` 389,166 B, headroom 18,506;
  compat 18,367/300 B) unchanged; host bytes/tarball evidence from `7f65b6b`
  remain valid (no host re-run required). Tasks 8.1 and 8.2 remain ticked.
  Fifth-round fixer `6516e03` resolved the remaining Low CMP/DAR wording
  findings with docs/spec/test-only changes (no `src/` change; production code
  unchanged since `7f65b6b`): the `Named real feature byte exceptions` scenario
  covers empty or whitespace-only scenario names and the localized fallback
  surfaces, the docs guard pins the new wording, and the fourth-round DROP-IN
  note records `560db59`'s docs-guard test change plus `0f8f040` evidence-only
  docs/guard pins with the docs test re-run afterward. Gate on `6516e03`:
  `npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
  statements), `openspec validate ci-gate-agent-model --strict` and `npm run
  hygiene` green; default report hash `d941cd76…`, build pins and bundles
  (`dist/cli.js` 459,101 B, headroom 6,258; `dist/index.js` 389,166 B, headroom
  18,506; compat 18,367/300 B) unchanged; host bytes/tarball evidence from
  `7f65b6b` remain valid (no host re-run required). Tasks 8.1 and 8.2 remain
  ticked.
  Sixth-round fixer `1c2fefb` corrected the fourth-round guard-assertion count
  wording in `docs/DROP-IN-VALIDATION.md` and `red-run-s8.md` (`0f8f040` added
  11 guard assertions across 23 added test lines, not 23 guard assertions)
  with docs-only changes (no `src/` change; production code unchanged since
  `7f65b6b`). Gate on `1c2fefb`: `npm run check` green (153 files / 2,967
  passed / 58 skipped, 95.68 % statements), `openspec validate
  ci-gate-agent-model --strict` and `npm run hygiene` green; default report
  hash `d941cd76…`, build pins and bundles (`dist/cli.js` 459,101 B, headroom
  6,258; `dist/index.js` 389,166 B, headroom 18,506; compat 18,367/300 B)
  unchanged; host bytes/tarball evidence from `7f65b6b` remain valid (no host
  re-run required). Tasks 8.1 and 8.2 remain ticked.
- **B-078 Bounded logo read and linear SVG prefix scanner** — resolved on
  2026-12-20 in S7 of `ci-gate-agent-model` (Red `a3ff570`, implementation
  `1b85718`, fixer pass; meta-issue #38). This is the user-approved Focus
  Bundle override (D7) of the backlog note that B-078 should be a standalone
  dedicated OpenSpec change; S20 records the override in the 0.9.0 release
  notes. `readLogo` now opens the logo once read-only and non-blocking where
  supported, `fstat`s the opened handle, rejects directories, FIFOs, devices
  and non-regular symlink targets with the new documented `Logo is not a
  regular file.` error (on POSIX, a socket fails closed at open with the OS
  error), rejects a known size over 2 MB, reads at most `MAX_LOGO_BYTES + 1`
  bytes in a loop (rejecting post-open growth), validates magic bytes on the
  bounded buffer, closes the handle on every path and keeps valid data URIs
  and report bytes unchanged. The SVG prefix check is a linear,
  backtracking-free scanner over the same 1,024-byte prefix (optional XML
  declaration, optional DOCTYPE with quote and internal-subset tracking,
  repeated comments, then `<svg` with a word boundary), replacing the
  ReDoS-prone regex; CodeQL alert #1 was verified fixed remotely on 2026-12-20
  via `gh api repos/Silasoa/tolkira/code-scanning/alerts/1` (`state: fixed` on
  `refs/heads/main`, updated 2026-12-20T02:33:19Z). Evidence:
  `test/logo-bounded-read-s7.test.ts`, `test/logo-read-handle-s7.test.ts`,
  `test/logo-svg-scanner-s7.test.ts`, `test/logo-cli-s7.test.ts` and
  `test/logo-handle-extra-s7.test.ts` cover formats, exact 2 MB/cap+1, growth,
  short reads, directory/missing/unreadable, POSIX FIFO/device/socket, symlink
  swaps, valid/malformed DOCTYPE internal subsets and quoted `>`, CLI exit 2
  before input parsing with no partial output, and adversarial SVG
  `<!--`/`-->`/`<?xml`/DOCTYPE prefixes with bounded child-process time; POSIX
  rows skip cleanly on Windows. Docs updated in `SECURITY.md`,
  `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `docs/AGENT-INTERFACE.md` and
  the S7 host-smoke record in `docs/DROP-IN-VALIDATION.md`. Gate:
  `npm run check` (150 files / 2,927 passed / 58 skipped, 95.64% statements),
  `npm run package:check`, `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76…` and logo report pin
  `fdd6b83c…` unchanged; bundles `dist/cli.js` 455,742 B (as-run +8% ceiling
  456,898, headroom 1,156) and `dist/index.js` 385,805 B (as-run +8% ceiling
  400,259, headroom 14,454) at `7c83f92`, later raised to +10% ceilings
  465,359/407,672 by `42e062f`; declarations and build parity pins unchanged.
  DTD comment/PI inside an internal subset is a recorded decision below. The
  implementer and fixer addenda in `red-run-s7.md` record the extra tests and
  host smoke without weakening any Red test.
- **CI summary labels** — resolved on 2026-12-20 in S6 of
  `ci-gate-agent-model` (Red `1b908a8`, implementation `269db2d`, fixer pass
  resolving DAR/SEC/STR/SCR/CR findings; meta-issue #38): `--ci markdown` uses
  `Test time` in the counts table; GitHub, Azure and generic final count lines
  use `scenarios with results` (including empty and run-failed runs) while
  counts, caps and truncation stay unchanged. Review set SCR/CR/SEC/STR PASS;
  DAR findings fixed (history-revision surfaces and aligned-label 0.9 floors
  documented, scoped S6 docs pins and whole-doc stale-label guards, stale
  CI-unchanged claims removed, Red addendum). Gate: `npm run check` (145 files /
  2,838 passed / 51 skipped), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict`, `npm run hygiene` and S5
  index/CI re-verification green; report hash `d941cd76…` unchanged; bundles
  `dist/cli.js` 453,174 B (ceiling 456,898), `dist/index.js` 385,805 B
  (ceiling 400,259); no host rows required for S6 per design. Residual: S12
  refreshes public README/snippet positioning.
- **History `revision` field** — resolved on 2026-12-20 in S6 of
  `ci-gate-agent-model` (Red `1b908a8`, implementation `269db2d`, fixer pass;
  meta-issue #38; 0.9 trigger: `--details` exposes sanitized
  `environment.ci.revision`): schema versions 1 and 2 accept an optional
  sanitized `revision` derived only by the shared builder for
  `buildHistoryRun` and `generateReport({ details: true, history })` (trim,
  strip ANSI/OSC/controls/bidi, omit empty, cap 200 code points without
  splitting surrogates); `readHistory`/`writeHistory` validate a stored value
  as a non-empty string within 200 code points, preserve it verbatim, reject
  non-string/empty/over-cap with the existing error path and leave the file
  untouched; the key enters the aggregate id only when present, so old entries
  and default history ids/bytes stay unchanged. `--details` with `--history`
  requires `--json`, `--ci`, `--manifest` or `--index` (`--out --history
  --details` alone exits 2). SEC Low decided: reader/writer sanitization on
  read stays deferred with a trigger (see Decisions). Gate and bundle evidence
  as above.
- **B-077 Markdown artifact index (`--index`)** — resolved on 2026-12-20 in S5
  of `ci-gate-agent-model` (Red `1cba0a4`, implementation `e912e5b`, fixer pass
  resolving DAR/SCR/STR/SEC/CR findings; meta-issue #38): `--index <file>`
  writes a deterministic Markdown artifact index (exact Markdown CI body plus
  `## Artifacts` relative RFC 3986-encoded links to files written before it and
  a planned link to a requested manifest), is a sole/baseline/details surface,
  validates collisions and cross-volume links before reads/writes, writes
  atomically with mode `0600` between `--ci-out` and the manifest, and adds the
  `index` manifest/capabilities kind; report/PDF/email/history/CI/default bytes
  stay unchanged without the flag. STR/SEC/CR passed with findings; DAR/SCR
  blockers were fixed (docs surfaces/orders/collisions, scoped pins and live
  body example, history byte identity, reported symlink skip, shared helper and
  `writeIndexOutput` extraction). Gate: `npm run check` (142 files / 2,786
  passed / 51 skipped, 95.64% statements), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  report hash `d941cd76…` unchanged; bundles `dist/cli.js` 452,231 B (ceiling
  456,898), `dist/index.js` 385,009 B (ceiling 400,259); no host rows required
  for S5 per design. Residual: S6 (lead decision 2026-12-20) ran next and closed
  without S5 index/CI re-pins (it re-verified them against the aligned labels);
  S12 refreshes public README/snippet positioning; email baseline depth stays
  deferred.
- **B-050 Baseline named lists and report change filter** — resolved on
  2026-12-20 in S4 of `ci-gate-agent-model` (Red `6401a72`, implementation
  `d4b37e6`, fixer `1c0800c` resolving review findings A-D, follow-up fixer
  `ce384e2`, budget `8a9a05e`; host/docs handoff `8aeca73`): `--baseline`
  summaries add schema-2 `baseline.newFailures`/`fixed` arrays (50-entry cap,
  sorted, current statuses, no baseline path/id), HTML panels render localized
  named lists capped at 10 with honest `--json` more notes and a localized
  All/New failures/Fixed/Changed filter (URL `?change=` state, AND with
  search/status/tag, static omits the control), and Markdown CI appends
  `### New failures`/`### Fixed` sections capped at 20; no-baseline
  reports/JSON/CI stay byte-identical (`CLIENT_SCRIPT` 15,812 B and
  `REPORT_CSS` 45,310 B unchanged; conditional `BASELINE_CSS` 1,350 B +
  `BASELINE_SCRIPT` 3,133 B = 4,483 B, print rules keep lists whole and panel
  breakable). Gate on final code: `npm run check` (139 files / 2,750 passed /
  47 skipped) and `npm run test:e2e` (560 passed / 10 skipped on
  Chromium/Firefox/WebKit) green. Host rows 1-5 passed on final packed
  `tolkira-0.8.0.tgz` at HEAD `8a9a05e` (779,434 B, 100 entries, SHA-256
  `5E35519C...`, version literal 0.8.0): no-baseline outputs byte-identical to
  0.8.0, baseline arrays/panel/filter/Markdown/static/CSP/Chromium smoke and
  print-media checks verified; baseline HTML/static HTML are +83 B from the
  inline print CSS while summaries/CI stay unchanged; evidence in
  `docs/DROP-IN-VALIDATION.md`. Residual: baseline depth in email stays
  deferred per design 4.4; host suites/Maven/Docker not rerun; actual PDF/email
  and German baseline host variants not rerun (fixture/e2e covers).
- **B-083 DESIGN.md baseline.ts bullet** — resolved on 2026-12-20 in the S4
  fixer pass: `DESIGN.md` now lists `baseline.ts` in the Renderer modules with
  the comparison panel, named lists and row badges; the toolbar/change-filter
  row and client bundle size are refreshed.
- **B-072 tsdown package build** — implemented on 2026-12-19 in
  `2026-12-19-tsdown-build` (spec `3da87d4`, Red `99c2e6e`, migration
  `509b69b`, docs `7934825`, fixer `741cd34`+`f71020b`, doc sync `4c29d36`,
  gate close `25775b3`; archived 2026-12-19, `test-infrastructure` spec synced).
  tsdown 0.23.10 (exact dev pin;
  lockfile nested `rolldown@1.5.1` and `rolldown-plugin-dts@0.31.3`, root
  `rolldown@1.2.19` unchanged) emits the four JS bundles; one
  `tsc -p tsconfig.build.json` pass emits all 74 declarations byte-identically
  (manifest `29f165e7...`, public hashes unchanged); tarball stays 100 entries
  (81 `dist`, no chunks/maps added); built CLI report and all report/output
  hashes unchanged (`d941cd76...`); packed smoke report
  `1a7d1e48...`; bundles -3.33% / -3.25% / -2.35% / -46.14%; build five-run
  median 1.823 s vs 2.162 s pre-change (0.843x; earlier probe 1.671 s vs
  ~2.03 s); `npm run check`, hygiene,
  package:check and e2e (518 passed / 10 skipped) green; old `esbuild.mjs`,
  `tsconfig.compat-cjs.json` and `scripts/copy-compat-cjs.mjs` removed in the
  single revertible migration commit while `esbuild` stays for assets/tests.
  Fixer follow-up adds `scripts/update-build-parity.mjs` (`npm run parity:update`,
  lead approval required, retire fixture/tests with a replaced contract) and
  derives tsdown runtime externals from `package.json`. Two blind review rounds
  (SCR, CR, DAR, STR, SEC) all PASS; CI run 50432679088 on `4c29d36` green.
  D5 build-only DROP-IN exception recorded; PCA not mandated (build-only,
  counter reset by B-056); full host matrix reruns at the next release.
  Deferred non-blocking STR Lows with trigger: the tsdown-config test helpers
  in `test/package-pdf.test.ts` and `test/tooling-config.test.ts` stay
  duplicated (extract when either file changes for another reason); the
  `parity:update` generator has no direct test mode (add `--check` when the
  next baseline change or a parity drift is suspected); `parity:update` writes
  the fixture non-atomically and accepts a free-text `--baseline=` label (dev
  tool, revisit only if it becomes automated). 0.8.0 release re-baseline
  (2026-12-19): `npm run parity:update -- --baseline="0.8.0 release tree at
  4248020 with version literal 0.8.0"` refreshed
  `test/fixtures/build/parity.json` for the post-tsdown 0.8.0 tree (version
  literal and bundle sizes);
  declaration manifest `031c164a...` (`dist/version.d.ts` only), public
  declaration hashes unchanged; report hash unchanged (`d941cd76...`), 74
  declarations, 81 dist entries, 100 tarball entries; bundle baselines/ceilings
  reset to post-tsdown sizes: index.js 370,611/378,023, cli.js 423,054/431,515,
  compat js 18,349/18,715, compat cjs 300/306 (was 383,360/391,027;
  437,266/446,011; 18,790/19,165; 557/568).

- **B-056 Large-report performance (5,000/10,000 scenarios)** — resolved on 2026-12-19 in `2026-12-18-large-report-performance` (spec d43658e, Red eee6e6d, implementation 1aac2c9 + 2661b41, fixer c40431e + d529363 + b25ae0b, gate handover 05b9b0b; archived; performance spec synced). Adopted a buffered chunk renderer (`src/render/chunks.ts`, no true streaming; one new internal module, `dist/render/chunks.d.ts` 580 B, pack 100 entries) + `writeAtomicChunks` (UTF-8 Buffer short-write loop, explicit failure flag, temp `wx` 0600, close before cleanup, previous output intact, render errors untouched vs fs errors wrapped) and a single-pass UTF-8 size accounting; all hashes in `test/render-characterization.test.ts` and both goldens, public declarations and all output surfaces stay byte-identical; bundles +0.568 % / +1.082 % / +0.144 % under the B-088 2 % stop; no new dependency. Binding targets met byte-identically on the 2026-12-18 reference host: 5,000 Messages 213.0 MiB RSS / 571.9 ms generation / 1,546.5 ms load; 10,000 Messages 312.3 / 943.1 / 4,461.9; legacy 5,000 217.6 / 552.7 / 1,538.6 and 10,000 310.1 / 921.8 / 4,468.9. The stop rule fired once (first prototype 10,000 Messages 345.4 MiB > 336) – profiled, chunk flatten fixed before adoption, no partial writer shipped, no target/test weakened. Baseline provenance: targets derived from the protocol baseline `d7e3f11` (22:17Z); post run evaluated against the fixed-harness re-capture `eee6e6d` (23:29Z); both recorded. Process: PIR/DXR FAIL then PASS; two blind review rounds with SCR, CR, DAR, STR, SEC and the mandatory PCA – all PASS (PCA reset the counter); CI run 50420188333 on b25ae0b green incl. e2e and e2e-macos; six Red-test corrections were test-defect fixes, documented in red-run.md; harness fast tests added (`test/bench-compare.test.ts`, 20 tests, `scripts/bench-compare-contract.mjs`). Residuals: browser load is a no-regression ceiling only (a real improvement needs a separate report-byte decision); lower RSS needs an approved input/model-lifetime change; DROP-IN host rows not re-run (byte-identity exception recorded; next release reruns all five).

- **B-058 Untrusted report input / explicit Playwright attachment roots** — resolved on 2026-12-18 in `2026-12-17-attachment-roots` (spec 6bb73c7, Red 5669c5a, implementation 9ccc62c, review fix bc20370, gate handover ff10401; archived; specs synced). Playwright path attachments may read only files whose OS-resolved real target is contained in an explicit allowed root: CLI `--attachment-root <dir>` (repeatable), API/compat `attachmentRoots?: string[]`; explicit roots replace the default `[inputDir, cwd]`, `[]` in API/compat denies all path attachments (CLI has no deny-all flag). Invalid roots fail closed before input content is read; out-of-root/unreadable attachments are skipped and counted with the existing reasons and notices; caps still error; retry evidence is bounded by the same roots. Without the option, defaults and every valid output byte are unchanged; schemas, capabilities (1,318 B) and `dist/index.d.ts` stay unchanged. Process: PIR/DXR FAIL then PASS; all four blind reviews PASS (SCR, CR, DAR, SEC) after one fixer round; CI run 50392889650 green including e2e and e2e-macos; host rows 1 (Seed-Test) and 3 (Playwright movies-app) byte-identical; no report-module change (no browser gate required). Residuals: the `isContained` Windows case-fold edge stays under B-092 (root dedup is exact); B-078 (logo cap) was later resolved in S7 of the 0.9.0 Focus Bundle (see below). PCA counter: code change #2 since the last PCA; B-056 would be #3.

- **B-093 Seed-Test scenario-count parity** — resolved on 2026-12-07: Tolkira's
  count is correct for the reported run. cucumber-html-reporter 7.2.1 drops a
  before/after hook without an `embeddings` array, skips a step without a
  `result` and skips a hidden step with no text or image, so an element whose
  only steps or hooks match those filters is omitted from its summary while its
  feature list keeps the row. Tolkira counts each scenario element with at least
  one step or hook (an element without steps or hooks is not counted). Pinned by
  `test/fixtures/legacy/hook-only-failure.json` (3 elements: 2 passed, 1 failed
  in its before hook with `steps: []` and deliberately no `embeddings`) and the
  `test/compat.test.ts` row asserting total 3, passed 2, failed 1. No count
  logic changed. [#32](https://github.com/Silasoa/tolkira/issues/32) closed on
  2026-12-07.
- **B-080 Agent interface docs drift** — resolved on 2026-11-30 in `1eec9a4`:
  `test/agent-interface-docs.test.ts` compares the documented `## Capabilities`
  example byte-for-byte with `capabilitiesJson()` and checks the `## Run
  manifest` example's `tool.version` against the running version, so a version
  bump fails until both examples move. The docs now use the canonical 2-space
  JSON shape; the row's "compact live output" premise was stale. The browser
  gate was skipped because no runtime bytes changed. The 0.7.1 bump exercised
  the pin: both `docs/AGENT-INTERFACE.md` examples moved to `0.7.1` and the test
  passed unchanged. The 0.8.0 bump exercised the pin again: both examples moved
  to `0.8.0` and the test passed unchanged.
- **B-089 Output identity through POSIX alias/..** — resolved on 2026-11-30 in
  `2026-11-30-output-dotdot-identity`: both identity predicates resolve each
  existing component through the OS, and `outputOverwritesInput` stats and
  compares the spelling, with a lazy rename-target stat when the spelled stat
  fails. A real input at the POSIX alias/.. target, behind a missing segment,
  behind a missing segment and a link, or behind a link and a missing segment
  exits 2 and stays byte-identical; the alias-leaf widening and out-link
  loosening are pinned; Windows keeps the lexical parent. Residuals: the
  drive-relative `C:foo` test gap and UNC self-spelling (pre-existing), the
  planner fast-path cost (B-091) and case-sensitive volumes (B-092).
- **B-065 Output scan exclusion** — resolved on 2026-11-30 in
  `2026-11-30-output-scan-exclusion`: the current run's explicit `--out` and
  `--ci-out` paths are excluded from the scanned input list after the single
  `resolveInputFiles` call, recognized by the writers' prefixes. A real input
  at an ordinary output path still exits 2 with the existing message, and a
  first run's bytes are unchanged. Two runs produce byte-identical report, CI
  and JSON; the compat bundle grows 215 B (+1.29 %). Residuals: previous outputs
  not named by the current run are still scanned; case-variant spellings pay the
  bounded O(N) scan. The POSIX `alias/..` overwrite was closed by the
  2026-11-30 output-dotdot-identity change.
- **B-066 Locale layout gate** — resolved on 2026-11-29 in
  `2026-11-29-locale-layout-gate`: `localeShellCss` emits the German layout
  block only for a primary subtag `de`, not for every non-English locale.
  `src/render/html.ts` stays untouched and the 1,168-byte block is
  byte-identical (SHA-256 `5e35b7a5…`). English and German reports are
  byte-identical; the synthetic `fr`, `fr-CA`, `es` and empty rows no longer
  get the block. One 17-case test and one `docs/I18N.md` bullet; 99 package
  entries, 0 B bundle delta, CI green, host-row exception recorded. The
  stylesheet-pipeline move was declined; the unscoped `.expand` rule waits for
  the next byte-moving German layout change or a third locale.
- **B-075 Bundled license notice** — resolved on 2026-11-27 in
  `bundled-license-notice`: every scripted report appends the installed MIT
  notice of `@cucumber/tag-expressions` 11.2.0 as one comment after the last
  script, the package ships `THIRD-PARTY-NOTICES.md` as a required root file,
  and one drift test guards the installed license, the report constant and the
  notice file. Static reports and the SBOM scope are unchanged; a scripted
  report grows by about 1.2 kB (1,206 B on the measured fixture).
- **B-074 Release token isolation** — resolved on 2026-11-27 in
  `release-token-isolation`: the release workflow splits into a non-privileged
  `package` job (tag guards, `npm ci`, signatures, `package:check`, tarball
  smoke, bare-name SHA-256, SBOM, `tolkira-release` and `tolkira-sbom`
  artifacts, no token or OIDC) and a token-only `publish` job (environment
  `release`, setup-node, artifact download, digest check against
  `needs.package.outputs.sha256`, stage that exact file); runs for one tag queue
  instead of cancelling. Repository settings: active `release-tags` ruleset on
  `refs/tags/v*` (no deletion, update or non-fast-forward, no bypass) and the
  `release` environment with the maintainer as required reviewer, `v*` as its
  only deployment tag and self-review allowed until a second maintainer joins.
  Pinned by the 30 workflow tests in `test/release-workflow.test.ts` and
  `test/workflow-config.test.ts`.
- **B-059 Tag overview** — resolved on 2026-11-26 in `0.7-tag-overview`: the
  Details view renders a server-rendered tag table with executed scenario,
  failed and skipped counts, failing tags first, a 50-row cap with the complete
  tag count, default/static/print forms and no reaction to the toolbar filter.
- **B-062 Capabilities document** — resolved on 2026-11-26 in
  `0.7-agent-surface`: `tolkira --capabilities` prints one deterministic schema-1
  JSON document under 4,096 bytes with the version, Node range, inputs, outputs,
  summary schema, locales, limits, defaults and exit codes, each sourced from its
  single source.
- **B-063 Run manifest** — resolved on 2026-11-26 in `0.7-agent-surface`: opt-in
  `--manifest <file>` writes a schema-1 manifest with status, counts,
  attachments, warnings, artifacts in write order and the first 10 failures, last
  before stdout, atomically as `0600`, alone satisfying the at-least-one-output
  rule; the linked Markdown index shipped later as B-077 in S5.
- **B-064 Agent snippet** — resolved on 2026-11-26 in `0.7-agent-surface`:
  `docs/AGENT-SNIPPET.md` ships in the package and is linked from `llms.txt`,
  `docs/README.md` and the agent interface.
- **B-060 Absolute scenario start** — resolved on 2026-11-26: the scenario
  detail already renders `Started: DD.MM.YYYY, HH:MM UTC` from the Messages
  `testCaseStarted.timestamp` and Playwright start times (`report.startedMeta`
  in `src/render/report.ts`). Legacy JSON and JUnit ship no per-scenario
  timestamp, so nothing is synthesized and the JSON summary stays schema 2 with
  no start field. Reopen only with a producer format that ships a scenario
  timestamp.
- **B-061 Messages retries in Earlier attempts** — resolved on 2026-11-26: the
  input index keeps every `testCaseStarted` and the collapsed `Earlier
  attempts` block renders up to three executed earlier Messages starts
  (`d5fdebe`, `test/messages-retry-evidence.test.ts`); final-attempt counts, the
  summary totals and the schema are unchanged.
- **B-071 Release tarball drift** — resolved on 2026-11-26 in the
  `release-ci-hardening` change: npm 12.2.3 packs 80 entries and omits
  `docs/README.md` because it was not listed explicitly in `files`; npm 10
  included the nested README implicitly. `docs/README.md` is now explicit in
  `files`, so both npm versions pack 81.
  `npm run package:check` packs once and checks that exact tarball (manifest,
  `publint --strict`, `attw`); and the release installs the pinned npm 12.2.3,
  smokes the same `tolkira-<version>.tgz`, records and verifies its SHA-256 and
  passes it to `npm stage publish`. The version stays 0.6.1.
- **B-055 Quality gate** - done on 2026-11-26 in `0.6.2-tooling` (issue #30):
  eleven strict TypeScript checks in two programs (88 errors fixed in 22
  files), the maximal type-aware oxlint gate (335 findings: 314 fixed and 21
  pinned per line; 26 inline directives with reasons, exact-pinned by the
  tooling test), Oxfmt 0.80.0, the 93/86/95/95 coverage floor with
  `passWithNoTests` removed, and the LF policy. Unit 1,796 passed / 10 skipped,
  e2e 454 / 8 on three engines; report bytes, public declarations and the
  package surface unchanged. Version stays 0.6.1.
- **B-054 Visual evidence for green e2e runs** — resolved on 2026-11-24 in the
  `0.6.1-quality-pass` change, commit `cd44010`: one e2e test renders the default
  and `--static` report from `test/fixtures/messages/screenshot.ndjson` at
  1440 px, 390 px and 320 px with 200 % text, writing six PNGs per engine under
  `test-results/visual/<engine>/`; the existing `playwright-visual-*` CI
  artifacts pick them up. There are no pixel assertions, no committed image and
  no new dependency, and each form asserts its title before capture.
- **B-049 BOM before the history sidecar** — resolved on 2026-11-24 in the
  `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073`: the shared
  bounded sidecar read strips exactly one leading U+FEFF, so `readHistory` and
  the schema peek behind `writeHistory` accept a BOM-prefixed file, and a read
  never rewrites it. A BOM-only file and a BOM followed by invalid JSON keep
  the existing `not valid JSON` error. The writer emits no BOM, so its next
  successful write replaces a BOM-prefixed file with BOM-free bytes and keeps
  every run the append would keep.
- **B-048 One main landmark around the report views** — resolved on 2026-11-24 in
  the `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073` and the
  landmark-wrapper follow-up: both report forms render exactly one `<main>` that
  starts before `#report-view` and closes after the last present panel, wrapping
  Report, Details and (when present) Trends. The site header is the only banner
  and each view's run header sits inside main. All panels keep the `tabPanel`
  class, `role="tabpanel"`, `aria-labelledby`, `tabindex`, `hidden` and the
  `report-view`/`analysis-view`/`trends-view` IDs; the static panels keep the
  class, IDs and the `#analysis-view, #trends-view` print page break without tab
  roles. Heading order and tab roles are unchanged, and apart from the B-039
  metadata rule the gate-viewport layout is unchanged.
- **B-039 Details metadata at 320 px and 200 % text** — resolved on 2026-11-24
  in the `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073`: a
  narrow container query stacks each Details metadata label above a start-aligned
  value when the shell is 10 rem or narrower, with a German override because its
  selector outranks the generic rule. A long unbroken URL wraps inside the
  stacked value column and the page does not scroll horizontally. At 100 % text
  from 320 px and at 768 px and wider the two-column, right-aligned layout is
  unchanged.
- **B-052 README report preview** — resolved on 2026-11-24: `README.md` now
  shows `docs/comparison/tolkira-0.6.0-report.png` (1440×900, 47,441 bytes),
  captured from the default English report of
  `test/fixtures/messages/screenshot.ndjson` in Playwright Chromium with a
  failed scenario, its error and an inline screenshot visible; viewport-only,
  no browser chrome, and neither the HTML nor the PNG carries a local path,
  user name, email or token. The preview shows the default report on purpose;
  a baseline-panel capture needs a second input and waits for a dedicated
  baseline section or another announcement asset. The `new-shell-*` captures
  stay as they are; the preview supersedes none of them.
- **B-040 Early input warning** — resolved on 2026-11-24 in the
  `0.6-early-size-warning` change: after path validation and before parsing, the
  CLI resolves and stats the inputs once and warns on stderr when they total at
  least 50 MiB (52,428,800 bytes); the same resolved list feeds the scan and the
  loader. Advisory only: no exit code, cap or output byte changes; the 100 MiB
  input cap and the post-render `--max-size` warning stay. The scan counts paths
  at scan time (identical content under two paths counts twice), while the
  post-render `input` value is content-deduped.
- **B-042 Static no-JS mode** — resolved on 2026-11-24 in the
  `0.6-static-no-js` change: `--static` (with `--out` or `--pdf`) renders one
  expanded, script-free report: no `<script>`, `script-src 'none'`, every
  `<details>` open, the tab bar, lightbox, copy controls and search/filter
  toolbar removed, exactly one `<main>`, and server-rendered Details and Trends.
  It is a report form, not a CSP fix; in 0.6.0 the default report without
  Trends kept its bytes and its pre-existing three `<main>` elements (B-048),
  which 0.6.1 replaced with one.
- **B-044 Configurable history window** — resolved on 2026-11-23 in the
  `0.6-history-window` change: `--history-limit <n>` (needs `--history`) keeps
  the newest 1 to 365 aggregate runs, default 30, and bounds read, append, write
  and Trends. A window above 30 writes sidecar schema 2 (never downgraded); the
  writer validates every run, rejects an id longer than 128 UTF-16 code units
  and a serialized file above 1,048,576 bytes, and prunes to the cap while
  keeping the newest entry; a 0.5 reader rejects schema 2 without rewriting it.
  Lowering the window is destructive on the next successful write. See
  [`AGENT-INTERFACE.md`](AGENT-INTERFACE.md#run-history).
- **B-047 Zero-test JUnit document in a directory** — resolved on 2026-11-23 in
  the `junit-empty-documents` change: a zero-test JUnit document (well-formed
  XML with no `<testcase>`) is skipped when it comes from a directory scan, so
  one skipped Maven suite no longer hides the rest of the run. The skip needs
  exactly one recognised `<testsuites>`, `<testsuite>` or `<testcase>` root and
  no `<testcase>` anywhere; a wrapper root, a multi-root document and malformed
  XML still fail. A document named explicitly still fails with
  `Unsupported JUnit XML ... expected ...`; DTD and entity declarations still
  fail; a directory whose JUnit documents are all zero-test fails with
  `No supported report files found.` The skipped file stays in the
  `inputFiles` count, and a directory without a zero-test document renders the
  same bytes as before.
- **B-045 Numeric `format.bytes` counts** — resolved on 2026-11-23 in the
  `size-details-followups` change: `sizeLabel`, `exactSizeLabel` and the
  attachment size row pass the raw numeric byte count to `format.bytes` instead
  of a pre-formatted `t.number()` string, so a target catalog with a plural
  branch selects the category from the number and never parses a grouped string
  such as `1.048.576`. The default English and German byte text is unchanged,
  and no catalog key or message changed; only the `en.json` description now says
  the count is a raw number. `format.megabytes` keeps the same latent
  pre-formatted-string pattern and stays deferred, because fixing it needs a
  precision-aware design. Revisit when a target catalog adds a plural branch to
  `format.megabytes`, or with the next size-formatting change.
- **B-046 German Details stacking** — resolved on 2026-11-23 in the
  `size-details-followups` change: one narrow-only German override
  (`@media (max-width:560px){:lang(de) .sizeMeta{grid-template-columns:minmax(0,1fr)}}`)
  stacks the Details Run panel at 560 px and below, so the exact byte count no
  longer splits mid-number at 320 px and 200 % text. Above 560 px and in A4
  print (the CLI `--pdf` path) the German two-column layout is unchanged;
  narrower print page boxes follow the stacked layout, as English already does.
  The other metaLists (metadata, custom metadata, environment) were untouched at
  100 % text. 0.6.1 (B-039) adds a container-query stack for the metadata list
  at 320 px and 200 % text, so for that viewport the "other metaLists" sentence
  no longer applies.
  The E2E test pins one used track at 560 px with no horizontal overflow, the
  2fr/3fr share at 561 px, 1440 px and A4 print, two tracks on another metaList
  at 560 px, and an unbroken grouped count with no horizontal overflow at
  320 px.
- **B-041 Report-size unit consistency** — implemented on 2026-11-23 in the
  `report-size-units` change: the Details Report HTML row leads with the exact
  locale-formatted byte count and, at 1 MiB and above, adds one-decimal MB in
  parentheses with a non-breaking space between number and unit; below 1 MiB it
  stays the exact count alone. The leading count still equals the final
  document's UTF-8 byte length. The same non-breaking join reaches the
  neighbouring MB rows through `sizeLabel`. No schema, catalog, CSS, golden,
  email or dependency change.
- **B-043 Earlier-attempt evidence** — implemented on 2026-11-22 in the
  `retry-evidence` change: a retried scenario shows a collapsed `Earlier
  attempts` block with up to three earlier starts (status, duration and the
  first failure message) in the HTML only. A single-input Playwright report
  embeds at most one marked earlier image under a 10 MB evidence budget after
  final attachments; multi-input Playwright reports and Messages inputs show no
  earlier image. Summary schema 2, `--json`, CI, email, history, attachment
  counts/bytes and the dependency surface stay final-attempt-only. Legacy JSON
  has no earlier data.
- **B-036 JUnit nested test classes** — resolved on 2026-11-22 in the
  `host-parity-fixes` change: a `<testsuite>` with a nested-class shape (at least
  two distinct non-empty testcase classnames plus a `$` classname or a dotted
  outer prefix) becomes one feature per classname, using the classname alone as
  the feature name. A one-class suite keeps its suite feature, unclassed
  testcases stay in a suite-named feature, and classname-template suites such as
  jest-junit's `"{classname} {title}"` keep one suite feature. Every testcase,
  status, duration and the source file is preserved. The 2026-11-22 Spring host
  run confirms 15 features / 59 scenarios / 59 passed, an exact match to
  Surefire's 15 class rows. The JSON summary schema, CI, email and dependency
  surface are unchanged; the feature total and `scenarios[].feature` names
  change.
- **B-034 Legacy JSON hook output** — resolved on 2026-11-22 in the
  `host-parity-fixes` change: a `before`/`after` hook with a non-null string or
  string-array `output` becomes a `text/plain` attachment named
  `Before hook output` or `After hook output`, with lines joined by `\n`; null,
  empty strings/arrays and non-hook output add none. The existing hook renderer
  shows it and the summary, CI and email attachment totals count it normally. No
  schema, locale or dependency change. This is better than
  cucumber-html-reporter 7.2.0, which ignores hook output. The real 8.1.0 host
  fixture covers single-line outputs; the `\n` array join is covered by the
  synthetic hook-output test.
- **B-035 Playwright JSON scenario source line** — implemented on 2026-11-22 in
  the `playwright-source-line` change: `ReportScenario` carries the Pickle
  location line (positive integer only), and the scenario summary shows
  `displayUri(uri):line`. `featureSourceLabel` appends a line only when a feature
  has one file and every scenario agrees on one line; mixed or absent lines keep
  the file, multiple files keep `N spec files`, and no trailing colon is rendered.
  The line is not in the default summary, `--json`, CI or email, and no locale or
  dependency changed. In 0.9.0, `--details` (partial) adds positive safe
  `line`/`column` to JSON summary scenarios and manifest failure rows; the
  default summary and email stay location-free, and CI annotation locations
  are planned for a later 0.9.0 change.
- **B-038 Synthetic adapter source lines** — fixed on 2026-11-22 in the
  `playwright-source-line` change: Playwright run-error pseudo-pickles use an
  unknown line 0, and a missing or zero `spec.line`, a JUnit scenario and a
  legacy scenario without a line also stay unknown, so no `:1` is invented. AST
  placeholders are unchanged. Covered by the unit render tests for `errors.json`,
  `junit/basic.xml`, a line-less Playwright spec and legacy input.
- **B-032 Compatibility merged JSON sidecar** — implemented on 2026-11-21 in the
  `compat-merged-json` change: a `jsonDir` run without `jsonFile` writes the
  legacy merged array to `<output>.json` after the HTML. Features merge by
  `uri` (fallback `Feature: URI Not Present`), duplicate features concatenate
  their `elements`, every element gets `retried: 0` and the file is two-space
  indented. Atomic write, parent creation, unique-source collision refusal and
  no sidecar for `jsonFile`. A second same-directory run excludes and replaces
  its own previous sidecar when every feature URI is represented by the other
  inputs; on the strict path, invalid, unparsable or unique-source files at that
  path are refused before the HTML, while `ignoreBadJsonFile: true` skips an
  invalid reserved-path file and replaces the sidecar. No core CLI/API,
  report-byte or dependency change.
- **B-037 JUnit duration semantics** — documented on 2026-11-22 in
  `docs/JUNIT-XML.md`: `Test time` is the sum of `<testcase time>` values; suite
  wall time (Spring context and a Surefire total) is not included. No schema
  change; compare the two numbers with that difference in mind.
- **B-010 Email HTML summary (#13b)** — implemented on 2026-11-20 in the
  `add-email-summary` change: opt-in `--email <file>`, a 600 px inline HTML body
  with the attempted pass rate, all non-zero statuses plus unexecuted, counts,
  duration, inline attachments and the first five failed scenarios in summary
  order; localized `email.*` keys, `renderEmail(summary, options)`, path
  validation and the pinned write order. No sending, SMTP, network, logo or new
  dependency. The report, JSON and CI bytes are unchanged. `.eml`, a logo,
  metadata/snippets and a configurable cap are recorded as B-023 to B-026. The
  print and email slices are done; the PDF engine is resolved as B-019 below.
- **B-019 PDF engine (#13c)** — implemented on 2026-11-20 in the
  `add-pdf-export` change: opt-in `--pdf <file>`, `--pdf-timeout <ms>` and
  `renderPdf(html, options)`, mandatory `page.setContent` (no temporary report),
  eager lazy images, aborted HTTP(S) subresources, A4/12 mm print CSS, one
  optional `playwright-core` peer imported dynamically (with the cwd
  `createRequire` fallback) and external in the bundle, atomic binary write,
  report → PDF → email → history → `--ci-out` → stdout order, path validation,
  missing-engine exit 1 and the Chromium-only limits. The default install and
  runtime dependency surface, report, JSON, CI and email bytes are unchanged; the
  package gains the PDF docs. Page identity/page numbers, tagged PDF, a size cap,
  the Chromium OS sandbox and Letter/custom paper are B-021/B-022, B-027, B-028,
  B-029 and B-030; landscape is unscheduled. The #13a–#13c slices are complete;
  #13 is closed and these remain trigger-based backlog entries.
- **B-009 German UI and localisation** — implemented on 2026-11-20 in the
  `add-report-localisation` change: `--locale en|de` (default `en`, `de-AT` uses
  `de` and keeps its tag), ICU JSON catalogs with a generated typed module,
  German numbers/dates/durations via `Intl`, a localized report shell and
  client messages, and an English/German agent guide. One locale per build; no
  switcher, RTL or CLI/CI translation. The one-file default is unchanged.
  [#12](https://github.com/Silasoa/tolkira/issues/12) is resolved.
- **B-007 Optional history file and trends** - implemented in `main` on
  2026-11-19 in the `add-history-trends` change: opt-in `--history <file>`,
  aggregate-only `schemaVersion: 1` sidecar with a 30-run default window
  (configurable 1 to 365 since 0.6), dedupe,
  atomic write and strict validation, plus a Trends tab with a table and
  sparkline from two runs. The one-file default is unchanged.
  [#10](https://github.com/Silasoa/tolkira/issues/10) is resolved. The change
  remains active for the archive pass.
- **B-008 External or split-assets attachment mode** — decided on 2026-11-19 in
  [ADR 0006](adr/0006-inline-attachments.md): keep one inline HTML file, reject
  remote URLs, `file:`, UNC and outside-root paths, and do not add a
  split-assets mode. Revisit only when a user cannot share a report because of
  media size or a CI artifact limit, then as a new opt-in design with its own
  ADR. [#11](https://github.com/Silasoa/tolkira/issues/11) is resolved.
- **B-005 Split render/e2e suites and fixture helpers** — implemented in `main`
  on 2026-11-19 in the `split-test-suites` change. The render suite is split by
  report flow, the browser report spec by journey, and fixture paths, report
  creation, clipboard stubs and the hostile ANSI payload share one helper.
  [#8](https://github.com/Silasoa/tolkira/issues/8) is resolved.
- **B-006 Attachment byte consolidation** — implemented in `main` on 2026-11-19
  in the `consolidate-attachment-bytes` change. `src/attachment.ts` owns decoded
  byte accounting, the caps, the allowlist, fallback names, kind and text
  presentation; the summary and rendered HTML are unchanged.
  [#9](https://github.com/Silasoa/tolkira/issues/9) is resolved.
- **B-014 `stripAnsi` benchmark** — implemented in `main` on 2026-11-19 in the
  `benchmark-strip-ansi` change. `npm run bench:ansi` measures clean and
  escape-laden corpora against scan-only and char-append references, runs in the
  Node 22 CI check job, and keeps the fast path (about 9.6x on the clean corpus)
  with identical output. [#17](https://github.com/Silasoa/tolkira/issues/17) is
  resolved.
- **B-012 Real Behave run with attachments and doc strings** — implemented on
  2026-11-19 in the `verify-real-behave-run` change. The recorded run covers a
  multiline doc string, a data table, an inline PNG, a multiline error message
  and an `error` status; the adapter joins Behave line arrays and maps the
  `error` and `hook_error` step-result statuses to failed, while accepting
  `cleanup_error` defensively in a step result. Dry-run/WIP statuses and
  scenario-level hook failures without a step result remain documented limits.
  [#15](https://github.com/Silasoa/tolkira/issues/15) is resolved by this
  change.
- **B-004 Renderer split** — implemented in `main` on 2026-11-19. `html.ts` is
  the shell, CSP and `renderHtml` assembly; `report`, `details`, `triage`,
  `matrix`, `attachments`, `ci`, `format` and `types` own the views behind a
  one-way layer test. Output stayed byte-identical against the characterization
  hashes and golden snapshots. [#7](https://github.com/Silasoa/tolkira/issues/7)
  is resolved.
- **B-017 Playwright OSS comparison findings** — addressed on 2026-11-19 via
  #25 (presentation clarity), #26 (attachment warning) and #27 (failed-only
  preset); remaining items have backlog decisions with triggers.
  [#24](https://github.com/Silasoa/tolkira/issues/24) is resolved.
- **B-001 Playwright JSON adapter** — implemented in `main` on 2026-11-18, not
  yet released. The native adapter covers projects, file/describe rules,
  retries, steps, attachments and run-level errors; see
  [`docs/PLAYWRIGHT-JSON.md`](PLAYWRIGHT-JSON.md).
  [#4](https://github.com/Silasoa/tolkira/issues/4) is resolved.
- **B-002 CI annotations and Markdown/PR-step summary text** — implemented in
  `main` on 2026-11-18, not yet released. `--ci github` emits capped GitHub
  Actions annotations and `--ci markdown` writes deterministic summary text for
  stdout, `$GITHUB_STEP_SUMMARY`, a PR-step summary or `--ci-out`; see
  [`docs/CI.md`](CI.md). Posting a PR comment or calling a CI provider API
  remains out of scope. [#5](https://github.com/Silasoa/tolkira/issues/5) is
  resolved.
- **B-003 Seed-Test 2.0 group sidecar** — resolved for Tolkira on 2026-11-13.
  The 0.3.0 smoke proved that Seed-Test owns the ~10-line sidecar pre-merge and
  needs no Tolkira change. [#6](https://github.com/Silasoa/tolkira/issues/6) is
  closed; the public contract and host result are in
  [`docs/COMPATIBILITY.md`](COMPATIBILITY.md#seed-test) and
  [`docs/DROP-IN-VALIDATION.md`](DROP-IN-VALIDATION.md).
- **B-011 Generated-assets build seam** — decision retained; #14 closed. Keep
  the current convention until a second consumer or a stale-output incident.
- **B-013 JUnit suite-level output** — decided: suite-level output stays
  intentionally unattached; `docs/JUNIT-XML.md` documents it and fixtures
  cover both producer shapes. #16 closed.
- **B-015 Node 20 support policy** — decided and implemented: Node 22 is the
  floor (ADR 0002, `docs/COMPATIBILITY.md`); CI covers 22, 24 and 26. #18
  closed.
- **B-016 Public repo hygiene** — audit complete; #20 closed. Removed the
  tracked `model.diff`, added Playwright, cache, editor and swap patterns to
  `.gitignore`, added `docs/README.md` and linked it from `README.md`,
  `CONTRIBUTING.md` and `llms.txt`, archived three unreferenced research notes,
  added the issue/backlog/commit workflow and `npm run hygiene` with CI, and
  replaced the `.opencode` copies with `.agents` skills in `e93b677`.
  Comparison images are kept by decision. Follow-up 2026-12-07: internal
  market, venue, name and person-related research and the Seed-Test integration
  plan moved out of the public tree to a local `research-internal/` directory;
  no public history was rewritten. Follow-up 2026-12-17: the remaining eight
  borderline notes (`reporter-users`, `reporter-compatibility`, `report-tools`,
  `reporting-feature-requests`, `playwright-oss-comparison`, `0.5-scope`,
  `0.6-anchor`, `open-questions`) moved to the same local directory; live
  references fixed, archived OpenSpec changes left unchanged.
- **Backlog tracker #19** — closed; `docs/BACKLOG.md` is the single open-work
  ledger, GitHub issues are the work items.

## Decisions (do not re-open without a trigger)

- **G13 external attachments / split assets.** Resolved by
  [ADR 0006](adr/0006-inline-attachments.md): one inline file only, no remote
  URLs, CDN defaults or split-assets mode. Revisit only when a user cannot share
  a report because of media size or a CI artifact limit, then as a new opt-in
  design with its own ADR.
- **G16 lazy rendering.** Deliberate no-JS trade-off. Revisit only after a
  measured large-run problem; the static report is much smaller.
- **Themes/charts.** Deliberate non-goal. Branding is title, metadata, logo,
  accent and dark mode. An optional inline-SVG summary chart is B-094, only on
  its trigger; until then charts stay a non-goal.
- **Comparison images.** Keep the referenced `docs/comparison` images (about
  3.3 MB, 54% of tracked bytes). Revisit if the repo exceeds 10 MB, the images
  exceed 5 MB, or a lighter format preserves the comparison.
- **Generated assets.** Keep the current convention until a second consumer or
  a stale-output incident occurs (B-011).
- **Node 20.** Keep Node 22 LTS as the supported floor until a green Node 20
  smoke test exists (B-015).
- **Skipped results in Needs attention.** Triage still lists skipped results as
  needing attention while the pass ratio treats them as not attempted.
  Revisit when a user reports the triage as noisy or misleading; changing its
  membership is a separate report-rendering decision.
- **Failed-only preset hides triage and sources.** The preset hides the triage
  index and source strip so only failed rows and their controls remain; both
  return when the preset is undone. Revisit if users use the preset as a triage
  surface.
- **History `revision` sanitization on read.** The reader/writer validate a
  stored `revision` only as a non-empty 1-200 code-point string and preserve it
  verbatim; only the shared builder sanitizes the detail-summary value (trim,
  ANSI/OSC/control/bidi strip, empty omission, 200-code-point cap) and no
  surface renders the stored field. Trigger: a report, CI, email or API surface
  renders stored `revision` or untrusted history crosses a higher trust
  boundary; then reject or sanitize whitespace/control-bearing values on read
  with a spec update and tests.
- **Recording history from `--json`/`--ci` without HTML.** `--history` requires
  `--out`, so a summary-only or CI-only run records nothing. Trigger: an agent
  or CI consumer wants trend data without a report file; then decide whether the
  sidecar is read-only, written, or both, and specify the flow.
- **Attachment warning in `--json` and `--ci` without HTML.** The HTML report
  and the HTML-writing CLI warn about skipped path attachments; summary v2 has
  no warning field by default. In 0.9.0, `--details` (partial) adds the
  count-only `warnings.skippedAttachments` to the summary JSON and the
  count-only `Warnings:` line to Markdown CI; default summary bytes stay
  unchanged (S6 aligns the default CI labels). Generic CI still has no
  skipped-attachment warning line (planned for a later 0.9.0 change). Trigger:
  an agent or CI consumer needs the signal in the default summary or
  annotations without `--details`.
- **Featureless synthetic display name cap.** The synthetic feature name is
  `displayUri(uri)`, uncapped: the 100 MB input cap bounds it and
  `test/featureless-messages-s8.test.ts` pins 2,000-character retention
  (2,050-character synthetic display name retained). B-067 display-URI
  hardening landed in S9. Trigger: a hard output-size bound
  applies or a user report shows an oversized synthetic feature heading; then
  add a shared surrogate-safe cap with spec, docs and boundary tests without
  changing the grouping key (raw pickle URI or the shared fallback key).
- **Display-URI decode cap and analysis window.** `displayUri` runs at most four
  bounded regular decode+sanitize passes plus up to four gap-only cleanup
  rounds (at most eight decode iterations) through one single decoded/sanitized
  view with raw boundary maps shared by classification, authority and path
  segments (no double decoding) and keeps the raw text of surviving chunks, so
  a five-pass encoded separator or home name stays raw instead of splitting or
  dropping; a five-pass encoded home name or five-pass encoded authority home
  name/userinfo separator is not recognized and its following user segment can
  remain visible (or a remote host remains visible). The former 65,536 raw code-unit classification
  window is removed: scheme, root and drive classification covers the full
  decoded sanitized analysis, so a token not wholly contained in the former
  first 65,536 raw code units (encoded scheme/root/drive behind a longer
  encoded-ignored prefix, including just-fits, straddling and fully-beyond
  boundary forms) is still classified; no window residual remains. The decoder
  pre-scan requires a syntactically valid percent escape that actually decodes
  before allocating output, so `%FF`/`%C3`/`%E0%80%80`-only inputs allocate no
  offset map; the decoder remains compact (typed-array raw-start/end boundary
  maps with wide/provisional/gap bits, flat segment storage), and each regular
  pass sanitizes ANSI/OSC/controls before splitting and rebuilds per-unit maps
  so newly adjacent `%XX` units decode on a later pass (invalid fragments can
  decode once removal makes valid bytes adjacent, while permanently invalid
  bytes/sequences such as `%FF`, overlong `%E0%80%80` and standalone
  continuations that never gain a valid leading byte stay opaque). A decoded
  control that splits a percent escape
  (`file:///%6%078ome/<user>/proj/login%25252541.feature`) triggers that
  sanitize immediately so the restored `%XX` decodes within the same four-pass
  cap even when a four-layer decoy follows; nested encoded escape introducers
  still batch their layers before the escape is paired. An escape span or
  partial introducer splitting a `%HH` candidate triggers the same immediate
  sanitize: a minimal generic ESC with a hex final byte keeps that final byte
  (the introducer is removed), and a C1 escape whose leading bytes would
  otherwise consume candidate hex digits is truncated to its introducer only
  when removing it whole would not complete a printable token byte; complete C1
  CSI/OSC and generic multi-byte escape spans are otherwise removed wholly. At
  the pass cap, a sanitize that joins or removes raw pieces into a new
  decodable `%XX` runs up to four bounded gap-only cleanup rounds tracked
  independently of compact raw maps, so joins/removals close idempotently
  (`%25252541%\u001bx07%07` displays `%25252541`,
  `C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
  `proj/%25252541login.feature`). A whole separator/whitespace run between
  removed escape/control spans (and a trailing separator run after an already
  swallowed separator) stays inside the removed gap while whitespace-only runs
  between removal spans are kept text (so `Documents and Settings` survives);
  a swallowed separator after a complete pre-gap home marker still splits the
  marker from a following `.user`/` space+user` suffix
  (`file:///Users\u0007/\u0007.alice/proj/login.feature` de-homes) so `HP`
  cannot extend past the gap. The escape scanner stops CSI parameters before a
  colon followed by `/` or `\`, so `a\u001b[%3A/Users/...` and encoded
  introducer forms de-home instead of losing the drive colon. Token-start and
  drive-predecessor decisions evaluate on the effective kept/decoded stream:
  controls, removable escapes and consumed escapes are skipped (a consumed
  escape never supplies a predecessor), percent chains resolve up to four
  layers including literal, single-layer, nested, adjacent and mixed `%HH`
  including control/escape splits, and token-start matching uses a bounded raw
  slice (81 code units; short named tokens stop after 8 kept characters per
  token letter) whose literal/single-`%HH` fast path is allocation-free while
  complex suffix resolution may allocate. Named-token matches (`file:`,
  `Users`, `home`, `Documents and Settings`) retain a matched final letter only
  at a real token boundary (duplicate-letter forms such as `h\u001b[0home` and
  `f\u001b[0fi\u001b[0fle:` do not duplicate letters, and retained finals of
  inner escapes are not visible to outer token-start matching); a drive-token
  match consumes the final byte whenever the effective preceding unit
  (literal, single-layer, nested, adjacent or mixed `%HH`, including
  control/escape splits) is an ASCII letter, and retains it when no preceding
  effective ASCII letter exists. Complete C1 CSI/OSC/generic multi-byte escape
  spans are removed wholly when pending candidate completion is available from
  the following bytes; non-letter final bytes including `@` are consumed with
  the escape span and authority `@` userinfo is tracked by the `AS` bitset and
  emits a synthetic `@`. Encoded C1 ST `%C2%9C`/`%C2%259C` rows are pinned; a
  7-bit ESC-introduced OSC ends on BEL, ST or ESC `\`, while 7-bit
  DCS/APC/PM/SOS need ST or ESC `\`, so an unterminated encoded
  DCS/APC/PM/SOS or 7-bit ESC OSC consumes the remainder to empty/`server`
  (`file:///home/alice%1B%5D/proj/login.feature` displays empty and the UNC
  form displays `server`); an 8-bit C1 introducer (`0x90`, `0x98`, `0x9B`,
  `0x9D`-`0x9F`; literal or encoded `%C2%90`/`%C2%9D`, etc.) without a
  terminator removes only its introducer byte and leaves the following text
  (`file:///home/alice%C2%90foo/proj/login.feature` displays
  `proj/login.feature`, its UNC form `server/proj/login.feature`, and the
  unterminated `%C2%9D` OSC forms behave the same). The malformed CSI-internal
  abort residual
  (`file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature` displays
  `lice/proj/login.feature`) is explicitly documented and bounded/idempotent.
  Home state for contributed-separator suppression is derived from the final
  split/decoded kept token pieces after repeated `file:`/drive prefix
  stripping; decoded literal backslashes are normalized to `/` after final
  decoding with maps preserved. Separator insertion uses one linear
  precomputation of complete kept-token runs that joins `file:`/`drive` tokens
  and authority `localhost`, never increments an existing separator run, and
  keeps the authority-only `@` exception distinct from path context (documented
  in `AGENT-INTERFACE.md` and `LIMITATIONS.md`). A post-home user token
  suppresses every contributed-separator candidate at every length and state
  until the next true kept separator and over-drops the following segment when
  a malformed gap directly follows the user name (lead-approved privacy-first
  decision limited to malformed gap inputs).
Trigger: a producer fixture or
  user report shows a user name or misclassified scheme surviving through five
  or more encoding layers; then raise the relevant constant deliberately with
  boundary/perf/memory tests and a migration note, or document the new layer.
- **Environment/CI metadata field caps.** Under `--details`, environment and CI
  metadata strings are bounded by the 100 MB input cap and are not copied per
  scenario, so no per-field output cap is applied today. Trigger: a consumer
  needs a tighter output-size bound or a metadata field becomes replicated per
  row; then add shared 200-code-point surrogate-safe caps with spec, docs and
  boundary tests.
- **Flaky status and broader retry history.** The report shows a display-only
  `flaky` badge and a tag-only run-metadata count; the history sidecar records an
  optional per-run `flaky` count that Trends renders as `Flaky` and `Flaky share`
  (a flagged share, not a probability). A per-scenario flaky status, filter,
  summary field or retry trend would still need a schema decision. Earlier
  evidence now ships as a report-only HTML block (up to three starts, one image,
  single-input Playwright, 10 MB). Deferred: every earlier attachment or
  screenshot, an earlier Messages image, an earlier multi-input image, a
  searchable earlier message, and special handling for expected-failure retries,
  which currently show their raw earlier failures. Trigger: a user asks for flake
  forensics, a group needs more than one earlier image, or an expected-failure
  retry misleads a reader.
- **CR-only message text.** The fast-path probe excludes CR while the scan strips
  it, so a CR-only message is returned unchanged and a message with CR plus
  another control loses CR. This predates #17; the benchmark excludes CR to keep
  the change behaviour-neutral. Trigger: when `stripAnsi` logic or its tests are
  next changed (a comment-only edit does not fire it), or a CR-only message is
  reported. Promote to an issue then.
- **ANSI benchmark follow-ups.** Deferred from #17: caching the quick benchmark
  document across tests (the suite is about 3 s; not worth the test
  restructuring), a full-mode structural unit test (the Node 22 Linux CI step
  already runs full mode), a fault-injected output-equivalence path (production
  and the references share the scanner, so it would test the harness), host
  metadata and Linux calibration (the JSON stays host-neutral; the fixed Linux
  run is the stable signal), and a `review` job-summary line (a `review` exits 0
  by design). Trigger: the benchmark is next changed, a mismatch is suspected,
  or the CI budget flakes.
- **Details matrix caption.** The caption still says `Executed scenarios only.`
  and 320 px can split `1` from `failed`; align the wording and the cell layout
  with the next vocabulary pass if users report it.
- **Report scenario/step split.** Keep `report.ts` as one module while it stays
  under about 800 lines and has one consumer. Extract `scenarios.ts`/`steps.ts`
  when it exceeds that size or a second consumer needs scenario/step rendering.
- **B-018 Unvalidated legacy argument and doc-string shapes.** Residual
  unvalidated `arguments[].content` and `docString.content` shapes can still
  throw a raw TypeError. It fails closed before any report is written and is
  pre-existing. Trigger: the next legacy validation change, a user report, or
  untrusted report exchange.
- **B-019 Element-level Behave status is ignored for scenario status.** A
  scenario-level hook failure without a step result can render as passed. It is
  documented in `docs/LIMITATIONS.md`. Trigger: a user reports a Behave hook
  failure rendered as passed, or before claiming full Behave hook support.
- **MB label for 1024² units.** `format.megabytes` divides by 1 MiB but labels
  the value `MB`; Allure labels the same binary unit `MiB`. The default en/de
  text is frozen by 0.5.1, and a rename changes every size string. Trigger: a
  user reports the mismatch, or a units/vocabulary pass touches the size labels;
  then decide between `MiB` and decimal `MB`, including the exact-byte row.
- **Zero-byte attachments.** An attachment whose inline body is empty is
  dropped instead of rendered as an empty image or file; the byte total is
  unchanged and no skip notice is emitted. The Playwright earlier-image path
  filters an empty body by design, and an empty attachment carries no content.
  Trigger: a user reports a missing empty attachment, or an attachment-count
  parity claim needs the raw producer count.
- **Compat `jsonDir` read before a guard.** With `ignoreBadJsonFile: false`,
  the compat shim reads a file in its sidecar pass before any per-file size
  guard, so a very large `.json` can be read before the core loader's 100 MB cap
  applies; the flag's own pre-read accounting is separate. Trigger: the compat
  shim is next touched or a user reports a large-directory/OOM scan; then stat
  before `readFeatures`.
- **GitHub annotation text sanitising.** The GitHub error title/message and
  notice text do not strip ANSI/OSC-8/bidi controls, unlike Azure, Markdown and
  report text; the consequence is display spoofing only. Trigger: CI output
  consumes untrusted fork/PR data or the CI surface is next touched.
- **Directory scan read budget.** Directory scans have no aggregate read budget
  after audit 2; skipped files are read and hashed but not counted. Trigger:
  artifact directories with hundreds of MB of unrelated JSON; then add a
  separate scan/read budget without changing the loaded-file accounting.
- **Attachment selector cost.** The rendered-attachment selector runs twice per
  HTML report, once for the model and once for the summary, about 11 ms at
  10,000 scenarios. Trigger: the 0.7 performance pass or attachment-heavy
  reports.
- **Earlier-retry image input count.** Earlier-retry images use
  `ordered.length === 1`, so one Playwright report plus a skipped empty shard
  loses the earlier-retry image although `inputFiles` is 1. Trigger: retry
  evidence is reported missing in a single-report directory with skipped
  files; then base the budget on loaded groups.
- **Synthetic 1970 finish time.** A Playwright run without timing and with a
  duration of at least 1 s synthesizes a 1970 `testRunFinished` (`finishedAt`)
  while `startedAt` is unknown; it is not rendered today. Trigger: `finishedAt`
  is exposed in any output; then guard it like `startedAt`.
- **`Attempt: 1` label.** The report prints `Attempt: 1` for single-attempt
  Messages runs while the summary stores 0 and the official formatter prints no
  attempt. Because the final result is the last array element on a missing or
  equal `retry`, a synthetic Playwright input that repeats `retry` 0 shows the
  earlier row and the scenario meta as `Attempt 1` / `Attempt: 1`. Trigger: the
  0.7 parity bundle, a user reports the label, or a real report with duplicate
  retry values appears; then hide the label for a single attempt.
- **Incident panel UX follow-ups.** The contract keeps the panel above the
  triage and through toolbar filters, reuses the scenario detail (error box and
  metadata included) and keeps the triage for a single incident. Four review
  findings would change that behaviour and are deferred, not silently applied:
  a no-match filter leaves the panel and its "N more incidents" line on screen
  while the empty copy lands below the fold; the panel repeats the step error
  and the feature/attempt/started meta of the reused detail; a one-incident run
  shows the same scenario three times (panel, triage, row); the duplicate block
  costs about 70 px of the first viewport. Trigger: 0.7.1, or a user reports the
  panel as noisy or the empty state as missing; then decide the four together
  in one report-rendering change, with the empty-state placement first.
- **Incident copy and helper nits.** The source-grep test that pinned the copy
  scope was replaced by the row-copy e2e; a negative "copy log ignores the
  scope" check returns with the next copy change. `firstLine` exists in
  `report.ts` and `triage.ts`, and the two incident test files each build their
  own `incidentSection` slice; fold both into the B-057 test-helper pass.
- **Narrow print page at 200 % text.** On a 320 px print page with 200 % text
  the German status pill wraps; the gated A4 print and the whole screen
  viewport matrix (including 320 px at 200 %) are clean. Trigger: the next
  print or status-pill change; then give the pill a print rule or drop the
  label beside the dot.
- **RTL `text-align`.** The new one-column `.metaList` rule uses
  `text-align:left`; switch to `start` when an RTL locale is added (fits
  B-066's locale trigger).
- **Test-helper duplication.** Shared test-helper work (view slices,
  attempt/tie streams, `cssBlocks`, the two CLI write wrappers) belongs to
  B-057; fold it into that refactor rather than opening a 0.6.1 finding.
- **`NPM_TOKEN` as a repository secret.** The token stays a repository secret
  mapped only by the `publish` job until a second maintainer or any
  non-maintainer with workflow write access exists. Trigger: that second person
  or access grant; then move it to a `release` environment secret so the
  approval also scopes the secret.
- **Digest trust in the release split.** The checked digest comes from the
  `package` job, which runs `npm ci` and builds, so the split prevents replacing
  the tarball after the digest is recorded, not a compromised build. Trigger: a
  second runner or reviewer, or a reproducible-build requirement; then rebuild
  independently and compare the digest, or move to npm trusted publishing.
- **Residual test nits from the 0.6.1 review.** Small uncovered edge classes:
  `attempt: null` or boolean on a Messages start, a `--out` permission failure
  on Windows, a surrogate pair in the CI feature/URI/`--title` fields, and a
  `--title` cut beside a Markdown special character. Each runs through a shared
  path that already has a representative test. The targeted SCR re-review also
  notes two test-strength limits: the equal-attempt acceptance test puts the
  later timestamp on the later envelope, so a regression to "always last
  envelope" would still pass, and the explicit-empty-first dedupe test is an
  order control, not a pre-fix falsifier. Trigger: the next change to attempt
  selection or input dedupe, or 0.7 retry parity; then add the
  later-timestamp-first case rather than a separate change.
- **0.8.0 pre-release MKT positioning review (2026-12-19).** Advisory findings
  recorded, not release blockers: the README competitor table still says
  "Unmaintained since Oct 2024" while the paragraph above records the Nov 2026
  7.2.1 patch ("91 issues" verified open on 2026-12-19) and the check date
  names the 0.6.0 release; `docs/PRODUCT.md` still carries a "Market evidence"
  download-figure section and name/trademark preliminary-check notes; README
  and `docs/AGENT-INTERFACE.md` keep 0.6.0-era qualifiers (baseline on
  `renderHtml`/`CucumberHtmlStream`, scroll-offset script) and the README
  screenshot is named `tolkira-0.7-report.png`; B-058's untrusted/CI-supplied
  rationale is implicit in README/changelog and missing from
  `docs/AGENT-SNIPPET.md`; the npm description does not name the
  cucumber-html-reporter migration. Trigger: the user's 0.8.0 handover
  decision (pre-tag fix), the next README/positioning edit, or the next
  public-hygiene pass.
- **Playwright 1.65.1 pin (2026-12-19).** The dependency refresh (`6c8b8ab`)
  kept `playwright`, `@playwright/test` and `playwright-core` at 1.65.1
  instead of 1.66.1. On 1.66.1's WebKit rev 2413, the two attachment
  `<summary>` expansions in `test/e2e/parity-metadata.spec.ts` each force
  ~26-27 s of layout on the 262 KB `<pre>` (~27.8 s and ~26.1-27.0 s), so the
  test needs ~54 s and hits Playwright's 30 s per-test timeout (isolated run
  passed in ~1.0 min with `--timeout=120000`; the same test passes in 4.5 s
  on 1.65.1). Only that WebKit test failed (Chromium and Firefox passed;
  full 1.66.1 suite 517 passed / 10 skipped / 1 failed). Adopting 1.66.1
  needs a raised timeout or a report CSS/byte change. Trigger: the next
  Playwright bump or a WebKit layout fix; retest then.
- **0.9.0 bundle budget exception (B-088, 2026-12-20; supersedes the
  2026-12-19 +6% approval and the earlier 2026-12-20 +8% approval).** The user
  approved +10% over the 0.8.0 baseline for `dist/cli.js` and `dist/index.js`
  only (ceilings 465359 B and 407672 B; pre-change 423054 B and 370611 B),
  with `preChangeBytes` kept at the 0.8.0 values. Compat bundles stay at the
  existing +2% ceilings (300/306 B and 18349/18715 B). After the measured S9
  round-5 overflow (`dist/cli.js` 470322 B), the user approved a later
  2026-12-20 one-time S9 step raising `dist/cli.js` only by +2 percentage
  points to +12% over the 0.8.0 baseline (ceiling 473820 B, headroom 3498 B);
  `dist/index.js` stays at +10% (ceiling 407672 B, measured 400387 B) and
  compat bundles stay +2% (18463/18715 B and 300/306 B). Further `dist/cli.js`
  growth needs byte reduction or a new explicit user approval. On 2026-12-21
  the user approved a new explicit S9 round-13 budget decision raising the
  0.9.0 ceilings to 479500 B for `dist/cli.js` and 409500 B for
  `dist/index.js` (compat ceilings stay 18,715/306 B; `preChangeBytes` stay
  423054/370611 B), with round-13 measured bundles 479,320 B (headroom 180 B)
  and 409,385 B (headroom 115 B); round 14 remeasured 479,396 B (headroom
  104 B) and 409,461 B (headroom 39 B) within the same ceilings; the
  2026-12-20 market comparison found no peer
  with an equal feature list and Tolkira remains the smallest feature-rich
  single-file report. Trigger: S20 final re-baseline or the next release; S20
  re-pins final 0.9.0 sizes.
- **SVG logo DOCTYPE comments/PIs inside an internal subset (2026-12-20).**
  The linear DOCTYPE scanner tracks quotes and `[...]` depth but does not skip
  XML comments or processing instructions inside an internal subset, so a rare
  valid subset comment/PI containing an unmatched quote or `]` (for example
  `<!DOCTYPE svg [<!-- don't -->]><svg>`) is rejected as a mismatched `.svg`
  logo. Legacy accepted it; there is no security impact and the rejection is
  benign. Keep the conservative quote/bracket scan (CodeQL alert #1 regression
  guard). Trigger: a user reports an SVG logo with a DTD comment or processing
  instruction inside an internal subset; then extend the linear DOCTYPE
  scanning to skip comments/PIs and add a regression test.

## Review follow-ups (2026-11-18)

- **Playwright adapter structure.** Keep one adapter until about 1,800 lines or
  a second JSON shape; then split validation at the existing `validate*` seam.
  A shared millisecond time helper waits for a third adapter.
- **Playwright retry artifacts.** The earlier-attempt block shows status,
  duration and the first failure, and a single-input report embeds at most one
  marked earlier image under 10 MB. All other earlier attachments, the trace
  viewer, search over earlier errors and expected-failure nuance remain
  deferred. Revisit if flake forensics needs more.
- **Attachment containment.** `realpath` blocks symlink and UNC escapes;
  hardlinks inside the roots and growth after the descriptor size check require
  local write access and are accepted for local CI artifacts. Revisit for
  untrusted report exchange.
- **Windows junction/cross-drive and repeat-each** are covered by Linux CI and
  counter IDs, but not by dedicated fixtures; add when a producer needs it.
- **Playwright file-level grouping.** A project feature spanning several files
  can split one spec file across rule sections. Revisit when navigation becomes
  a real user problem; trigger: a user request for a file-level view, then
  specify a view or toggle with one-file-one-group acceptance.
- **Native Playwright report additions.** Copy prompt (agent-ready failure
  text), slowest scenarios and a step filter are candidates in #24; the step
  filter waits for a real report with >30 steps per scenario, and a project
  filter is only useful for multi-project reports. Do not copy the trace
  viewer, report folder, JS-only SPA, snapshot diff or worker gantt.
- **CI output polish.** Add file/line annotations when the summary exposes
  source lines, aggregate skipped notices, add a flaky warning, expose run-hook
  detail beyond one run error, and clarify the attachment-count label. Trigger:
  the next CI usability request or a provider annotation-limit incident.

## Ideas (not scheduled)

- **Export Playwright test definitions/cases.** A report could expose the
  test/spec definitions (title, steps, file/line) as JSON or Markdown for
  migration or test-case management. Trigger: a user asks for case import or
  export; this is not report parity and no issue exists yet.

## Fixed in 0.3

- Outlines/examples, hooks, diagnostics, empty-run semantics, rules/tags,
  Markdown, tag expressions/URL state, CI metadata, attachment polish, CJS
  wrapper, stream adapter, parameter highlighting.
- Architecture: `indexRun` single projection, pure input detection, typed DOM
  contract, CSS filter-status contract.
