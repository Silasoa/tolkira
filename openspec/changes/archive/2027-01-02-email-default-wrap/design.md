# Design

## Context

See `proposal.md` - Why. B-099 is the pre-existing German default-email overflow
recorded after the 0.10.0 `email-metadata` change (B-025, #48). The 0.10.0
release shipped 2026-12-31; the next release/batch is not chosen here. The
maintainer approved activating the B-099 trigger on 2027-01-01 as part of all
six 0.11.0 "PDF delivery controls" specs (card `spec-approval-011`, "Alle 6
Specs freigeben (Empfohlen)"), so B-099 is approved to implement in the 0.11.0
scope with the intentional +27 B metadata-free/off/empty default-email change
and measured re-pins; emails rendering a non-empty metadata block stay
byte-identical.

Relevant ADRs: ADR 0001 (own shell/adapters, do not fork old templates), ADR
0002 (single package, ESM, Node >=22), ADR 0005 (server-rendered shell, no
extra client script), ADR 0006 (single self-contained file, inline assets
only). No new dependency: the fix is one static CSS rule already present in
the template. An alternatives analysis is not needed because no package is
added (the current template/string literal suffices).

Sequence and single-writer rule: all six 0.11.0 pin-changing changes run
strictly sequentially in the canonical order `pdf-paper-size` ->
`pdf-footer-text` -> `pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` ->
`email-default-wrap`, never concurrent. `email-default-wrap` sits last
(independent product surfaces, but it shares parity bundle pins). All
pin-changing changes are sequential and shared parity/bundle/help/doc pin files
are single-writer; rebase on all landed siblings before implementation and
archive, and measure the pre-change baseline on the tree with those siblings
already landed. All five preceding siblings landed on `main` at HEAD `ef5634e`
(clean tree); this contract was rebased on them on 2027-01-02 and the measured
pre-change baseline is recorded in `baseline-evidence.md`. Every landed sibling
option/behavior/status and resolved backlog entry stays unchanged: `--pdf-paper`
bounds and narrow 6 mm content box; `--pdf-footer` literal text/12 mm inset/
narrow limits; shared `--max-size` advisory ordered warning/English/API-silent/
`reportWarnMb`; `--pdf-sandbox` default false/no fallback/verified user
namespaces/no SUID helper; `--pdf-tagged` default off/no outline/no PDF-UA-WCAG
claim/size growth/reading-order limits/B-100 quirk trigger; resolved B-022/
B-028/B-029/B-030/B-027. The rebased parity baseline label is `tagged-pdf over
pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom
paper on 0.10.0 release on 0.9.0 baseline 2b57000`.

Data flow: unchanged. Input -> normalized summary (`ReportSummary`) ->
`renderEmail(summary, options)` in `src/email.ts` builds one HTML string ->
existing atomic email write (order report, PDF, email, history, `--ci-out`,
index, manifest, stdout; the landed PDF siblings keep their own behavior before
the email write). CLI/API options, locale translation, catalog keys, metadata
block rendering, failed-list rendering, escaping and write paths do not change.
The only code change is where the existing heading wrap rule is emitted in the
email `<style>` block.

## Root Cause and Evidence

- In the archived `email-metadata` CI failure (`evidence.md`, section "CI
  failure fix - German metadata email overflow at 320 px / 200%"):
  GitHub Actions run `52856266811` on `974806e` failed the three browser
  engines only on `test/e2e/email-metadata.spec.ts:46`: the German
  metadata-rendering (non-empty block) email at 320 px and 200 % text had
  `pageOverflow` 6 px
  (expected <= 1); English and normal-size German passed.
- Diagnosis with a temporary DejaVu injection at 320x900 (outside the repo):
  the overflow was the shared failed-section `<h2>` (`Fehlgeschlagene
  Szenarien`, 32 px bold at 200 % text) whose unbreakable German word
  `Fehlgeschlagene` forced the presentation table wider than the viewport.
  The German metadata-free email showed the same pre-existing 49 px overflow
  under the Windows DejaVu simulation; CI Linux metrics produced the 6 px
  failure on the metadata email. English `Failed scenarios` wrapped at the
  space.
- The `363a083` fix appended `h2{overflow-wrap:anywhere}` to the existing
  `<style>` block only when a metadata block rendered. Default/off/empty
  metadata emails emitted the original style bytes unchanged, so the German
  metadata-free default email stayed open as accepted risk B-099 because
  default-email bytes were pinned by D4 of that change.
- Linux browsers resolve the email inline system font stack to DejaVu Sans
  metrics; Windows Segoe UI is narrower, which hid the defect in local
  Windows runs. The earlier report CSS hardening (`ci-gate-agent-model` S26,
  `s26-evidence.md`) hit the same Linux DejaVu vs Windows Segoe UI gap and
  used a temporary wide-glyph/DejaVu probe to verify pre-fix failure.
- Current source (`src/email.ts`): the base `<style>` block contains `body`,
  `table`, `@media (max-width:480px)` and `@media (forced-colors:active)`
  rules; both metadata and failed-section headings render as plain `<h2
  style="margin:0;font-size:16px;line-height:1.4;color:#111827">` without an
  inline wrap declaration. A local `metadataStyle` variable is either the
  literal `'h2{overflow-wrap:anywhere}\n'` (27 UTF-8 bytes: 26-byte rule plus
  newline) when metadata renders, or empty; it is interpolated immediately
  before `</style>`.
- Prep reproduction baseline at HEAD `ef5634e` (`baseline-evidence.md`, via a
  temporary diagnostic outside the repo): German metadata-free default email
  (`german-testdata.json`, `--locale de`, no `--email-meta`) at 320x900,
  injected DejaVu/monospace metrics and 200 % text doubled once gives a 49 px
  document horizontal overflow on Chromium 161.0.8219.4, Firefox 162.0.1 and
  WebKit 27.2; the failed h2 computes `overflow-wrap: normal`, its word
  `Fehlgeschlagene` stays on one line and the heading right edge is 336.08 px.
  The metadata-rendering German email has 0 px overflow, `overflow-wrap:
  anywhere`, a word-internal break and one shared rule. The TDD-Red run must
  confirm the same pre-fix failure on all three engines with measured
  per-engine values in `red-run.md`.

## Goals / Non-Goals

**Goals:**

- Make the failed-scenario heading wrap at 320 px / 200 % text in every email,
  including metadata-free default emails, all supported locales, metadata on
  or off, all-passed and no-failed-section/empty runs; keep bytes and behavior
  of emails that render a non-empty metadata block unchanged while
  metadata-off/empty emails equal the new default output (+27 B rule only).
- Make the intentional default-email byte delta explicit: only the added
  shared rule, measured bytes/SHA pins and measured parity bundle values
  re-pinned; no other output changes.
- Prove the failure before and the fix after deterministically across
  Chromium, Firefox and WebKit without adding fonts, assets or dependencies.

**Non-Goals:**

- No other email shell/layout/content/design change, no email feature, flag,
  option, catalog key or schema change; no metadata behavior change.
- No report shell/CSS/PDF/HTML/summary/CI/history/manifest/index/client-script
  change, no new font or external asset, no network call, no new dependency;
  landed sibling PDF options/outputs and their resolved backlog entries stay
  unchanged.
- No rewrite of archived evidence, released 0.10.0 notes or historical host
  rows; no release version pick/tag/stage/publish in this change.

## Decisions

### D1 - Exact CSS change: move the existing rule into the shared base style

- In `src/email.ts`, remove the `metadataStyle` local (and its one-line
  comment) and place `h2{overflow-wrap:anywhere}\n` unconditionally in the base
  `<style>` block immediately before `</style>`, at the exact position where
  the conditional rule previously appeared after the media queries. The
  resulting style tail is:

  ```html
  @media (forced-colors:active){body{background-color:Canvas}table{background-color:Canvas}}
  h2{overflow-wrap:anywhere}
  </style>
  ```

- The selector stays `h2` (no class/markup change), so it covers both the
  failed-scenario heading and the metadata heading exactly as the conditional
  rule did for metadata emails. It is emitted for every email, including an
  empty run with no failed section (no h2 exists there, so the 27 bytes are
  inert for rendering).
- Byte result: metadata-free emails and emails with metadata off or
  `includeMetadata: true` with absent/empty/all-omitted metadata (default,
  `--email-limit`, `--email-errors`, `--redact-paths`, `--meta` without
  `--email-meta`, empty runs) gain exactly the 27-byte line (0x68 0x32 0x7b ...
  plus `\n`) and equal the new default output. Emails that render a non-empty
  metadata block are byte-identical to the measured pre-change baseline
  (unchanged from 0.10.0 because the five landed PDF siblings do not touch
  `src/email.ts` or email output) because the same 27 bytes sit at the same
  position just before `</style>`; no second rule, override or inline copy is
  emitted.
- Alternatives considered and rejected:
  - Keep the conditional metadata rule and always append the same rule to the
    base style (duplicates `h2{overflow-wrap:anywhere}` in emails rendering a
    non-empty metadata block, adding 27 B there too and breaking their byte
    identity).
  - Add `overflow-wrap:anywhere` inline to the failed-section `<h2>` only
    (changes the failed heading markup, duplicates/conflicts with the
    metadata CSS rule or requires separate metadata inline handling, and
    changes bytes of emails rendering a non-empty metadata block; larger diff
    than moving one existing literal).
  - Add a class/selector (e.g. `.failedTitle`) and a new rule (extra markup
    and bytes, no rendering benefit; rejected).
  - Put `overflow-wrap:anywhere` on `body`/table globally (broader inherited
    wrapping behavior on elements outside the existing wrap declarations, such
    as the footer paragraph; rejected for a layout change beyond the defect).
  - Defer B-099 again (trigger is the next intentional default-email byte
    change or email shell change; this change is that intentional change, so
    deferring would keep a known 320 px/200 % overflow without a measured
    reason; rejected under the recommended product rule).

### D2 - Byte, pin and parity impact plan (measured, not copied)

- Record the measured pre-change baseline at implementation start in
  `openspec/changes/email-default-wrap/baseline-evidence.md`: exact starting
  commit (with all siblings landed; `ef5634e`), clean tree, default-email
  bytes/SHA for the S15 screenshot/8-failure summaries, S16 fixture, S21/S22
  redaction synthetic default and errors-default emails, and emails that render
  a non-empty metadata block (en/de, fixture and summary cases) with pinned
  clock/options; `dist/cli.js`,
  `dist/index.js`, compat bundle sizes and ceilings; `parity.json` report
  SHA-256, declaration manifest/public hashes, counts and baseline label; and
  `--capabilities`, `--help`, `--version`, client script/report CSS hashes.
  The prep baseline is recorded at HEAD `ef5634e` in `baseline-evidence.md`
  (including the invariant hashes for rendered non-empty metadata-block
  emails and the German metadata-free default overflow reproduction).
- Expected post-change byte deltas:
  - Every metadata-free/off/empty/affected default email (including
    `--email-meta`/`includeMetadata: true` with absent, empty or all-omitted
    metadata and `--meta` without `--email-meta`): exactly +27 B (the added rule
    line) and equal the new default output; default email SHA-256 values
    change accordingly and must be measured from the real render before
    pinning.
  - Every email that renders a non-empty metadata block: 0 B change; its
    measured pre-change SHA is pinned as an invariant proving byte identity.
  - Metadata-off/empty/`--meta`-without-`--email-meta` emails: equal the
    metadata-free default output for that build, not the pre-change
    metadata-free baseline.
  - Email HTML has no report-size footer digits, so no footer digit change
    applies; report bytes and report footer size digits stay identical.
  - `dist/cli.js` and `dist/index.js`: small measured delta from removing the
    conditional branch and moving the 27-byte literal in `src/email.ts`;
    re-pin `test/fixtures/build/parity.json` via
    `npm run parity:update -- "--baseline=<label>"` (always via npm on
    Windows) with a baseline label that keeps the asserted `0.9.0` and
    `2b57000` tokens; the rebased pre-change label is `tagged-pdf over
    pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
    custom paper on 0.10.0 release on 0.9.0 baseline 2b57000` and the label
    must keep all landed-sibling tokens. Inspect the diff: only the `baseline`
    label and the measured `bundles['dist/cli.js']` /
    `bundles['dist/index.js']` `preChangeBytes` and standard
    `floor(preChangeBytes * 1.02)` ceilings may move (compat bundles
    unchanged; report SHA, declarations, manifest, declarations counts,
    dist/tarball entry lists and public declaration hashes must stay equal to
    the measured baseline; if any other field moves, stop and report). Update
    expected values in `test/tooling/build-parity.test.ts` and bundle ceilings
    in `test/report/display-uri-hardening-s9.test.ts`, plus current measured
    bundle-size notes in `DESIGN.md`/`docs/ARCHITECTURE.md` only. Never raise
    a ceiling manually.
- Existing tests that pin default email bytes/SHA and therefore need measured
  re-pins after implementation (keep all assertions, no weakening):
  - `test/email/email-limit-s15.test.ts`: screenshot default `1a9290eb...`
    (4,945 B baseline) and 8-failure default `b73186e4...` (6,253 B).
  - `test/email/email-errors-s16.test.ts`: screenshot `1a9290eb...` and
    `DEFAULT_FIXTURE_SHA256` `74fb89bb...` (6,274 B).
  - `test/email/email-metadata.test.ts`: `SCREENSHOT_SHA256`,
    `FIXTURE_SHA256`, `EIGHT_FAILURES_SHA256`.
  - `test/email/redact-paths-email.test.ts`: `EMAIL_DEFAULT_BYTES` 4,771 /
    `EMAIL_DEFAULT_SHA` `0273cddf...`, `EMAIL_ERRORS_DEFAULT_BYTES` 4,940 /
    `EMAIL_ERRORS_DEFAULT_SHA` `d6920f2b...`, screenshot `1a9290eb...`,
    fixture `74fb89bb...`.
  - `test/cli/email-limit-cli-s15.test.ts` `DEFAULT_EMAIL_SHA256`
    `d4a6c581...`; `test/cli/email-errors-cli-s16.test.ts` and
    `test/cli/email-metadata-cli.test.ts` `DEFAULT_EMAIL_SHA256`
    `74fb89bb...`.
  - Update stale test titles/comments that claim default email bytes equal
    0.8.0 or are unchanged across releases where that is no longer true;
    keep behavior assertions intact. Values quoted above are verified
    unchanged at the prepped baseline `ef5634e` and recorded with bytes and
    rendered-metadata invariant hashes in `baseline-evidence.md`; they are
    inspection hints only and implementation records and pins the actual
    pre-change/post-change measurements.
- Explicitly unchanged surfaces (verify against the measured baseline, do not
  re-pin): report/characterization/golden snapshots and report footer size
  digits, client script and report CSS asset hashes, catalogs and catalog
  counts, declarations (`dist/email.d.ts` and all public/internal hashes),
  declaration manifest, counts, summary JSON, CI text, PDF, history, manifest,
  index, capabilities bytes/SHA (1,464 B / `fa405b04…`), help and bare usage
  (4,168 B / `8fb22b03…`, already listing the landed five PDF sibling flags;
  no new flag), version output (7 B / `dc24feb5…`), compat bundles (18,761 B ESM
  / 300 B CJS). The landed sibling PDF options and outputs (`--pdf-paper`,
  `--pdf-footer`, shared `--max-size` advisory PDF warning, `--pdf-sandbox`,
  `--pdf-tagged`) and resolved B-022/B-028/B-029/B-030/B-027 entries plus the
  B-100 quirk trigger stay equal to the baseline.
- Docs: update `docs/BACKLOG.md` (remove B-099 open row/trigger; add resolved
  entry naming this change and evidence with archive links preserved), update
  current email facts in `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`,
  `docs/PRODUCT.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`,
  `DESIGN.md`, `README.md` and any other canonical current-doc surface where
  default-email byte or wrap claims exist (`llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/adr`, `GLOSSARY.md`); include only what this
  change touches and exclude historical `docs/CHANGELOG.md` sections and
  `docs/research/**`. `docs/PRODUCT.md` must state option-relative byte wording,
  the shared 27 B rule in every email, rendered-metadata byte identity and the
  shared failed-heading wrap; preserve existing guard-required
  `/unchanged|identical|same/i` + "byte(s)" tokens near `--email-limit` /
  `--email-errors` by phrasing "adds no bytes / unchanged relative to the
  default email". Add an `[Unreleased]` changelog entry and a new dated email
  host-row section in `docs/DROP-IN-VALIDATION.md`. Do not rewrite archived
  change evidence, archived links, `docs/research/**` or released historical
  host rows. Add a small docs guard test for the resolved B-099, shared heading
  wrap, rendered-metadata byte identity, PRODUCT.md wording and measured
  byte-delta wording. Preserve the landed sibling PDF docs/statuses in those
  canonical surfaces (`--pdf-paper`, `--pdf-footer`, shared `--max-size`
  advisory PDF warning and `reportWarnMb`, `--pdf-sandbox`, `--pdf-tagged`,
  B-022/B-028/B-029/B-030/B-027 resolved, B-100 trigger).

### D3 - Verification and test strategy

- **Browser e2e (`test/e2e/email-wrap.spec.ts`, small focused spec; keep
  email.spec.ts and email-metadata.spec.ts within soft budgets):**
  - Generate the German metadata-free default email with existing
    `writeEmail` and `test/fixtures/i18n/german-testdata.json` (title
    `Monatsbericht`, `--locale de`, no `--email-meta`); failed section renders
    `Fehlgeschlagene Szenarien` and `Überweisung ohne Deckung`.
  - Open at 320x900 viewport, inject a deterministic wide-metric override
    `*{font-family:'DejaVu Sans','Courier New',monospace !important}` (Linux
    CI uses DejaVu Sans metrics like the original failure; Windows/macOS use
    the guaranteed wider monospace fallback where DejaVu is absent), then
    double each element's computed font size once (the established 200 % text
    method for inline-px email tests). This reproduces the unbreakable
    `Fehlgeschlagene` word exceeding the card content box before the fix on
    every engine; record the measured pre-fix overflow per engine in
    `red-run.md`. No engine skip; if a host's fallback needs more track to
    overflow, adjust only the injected test style (for example a small
    letter-spacing on h2) and record it; never weaken overflow assertions.
  - Assertions (primary RED discriminators): failed-section h2 computes
    `overflow-wrap:anywhere`; the word `Fehlgeschlagene` makes a word-internal
    break (a Range over the word spans at least two lines / line rects, not
    merely wrapping at the space between words); document horizontal overflow
    `scrollWidth - innerWidth <= 1`; heading stays inside the card and
    viewport. Heading multi-line height alone is insufficient because the
    pre-fix tree can wrap at the space. Also assert title
    `Monatsbericht — Fehlgeschlagen`, heading text, failed scenario name,
    counts and report note stay visible; no script/link/image/remote requests.
  - Add a metadata-rendering (non-empty block) German/English case under the
    same wide metrics/200 % conditions asserting no overflow, exactly one
    shared rule and the word-internal break; add a metadata-off/empty case to
    confirm it keeps the same rule. The metadata case passes pre-fix with the
    conditional rule (guard) and must stay green after.
  - Confirm the new default German test fails on the pre-change tree on
    Chromium, Firefox and WebKit on the primary assertions above; after
    implementation it passes on all three.
- **Unit/inline HTML (`test/email/email-wrap.test.ts`):**
  - Matrix: en and de; metadata absent/false/`includeMetadata: true` with
    entries/`includeMetadata: true` with empty or omitted entries; failed run,
    all-passed run (no failed rows, no-failure line) and empty run with zero
    scenarios (no failed section, no h2) — assert the `<style>` block contains
    exactly one `h2{overflow-wrap:anywhere}` occurrence (one rule) in every
    case, no h2 carries an inline `overflow-wrap` declaration, no second h2
    wrap rule or conflicting wrap value exists; the empty run has no h2 and
    still carries exactly one rule; the all-passed run has no failed heading
    or keeps its no-failure state and exactly one rule; output rendering a
    non-empty metadata block has no duplicate rule.
  - Default, metadata-off, `--meta`-without-`--email-meta`, absent/empty
    metadata (including `includeMetadata: true` with absent/empty/all-omitted
    metadata) renders equal each other for the same summary/options/clock and
    carry the +27 B rule vs the 0.10.0 baseline.
  - Render with a non-empty metadata block for representative summaries/options
    matches its measured pre-change SHA byte-for-byte (invariant captured in
    baseline evidence and pinned in this test), proving the conditional-to-base
    move changed no rendered-metadata email bytes.
  - Default email vs measured baseline has exactly the one added 27-byte line;
    assert the only difference is the inserted `h2{overflow-wrap:anywhere}\n`
    before `</style>` (or compare measured size delta +27 B and inspect the
    diff at implementation; do not pin unmeasured SHAs early).
  - Keep checks on metadata/failed headings and existing content unchanged;
    no markup, script, link, image or external font is introduced.
- **Docs/browser/security and review set:** docs guard test for updated
  docs/backlog including `docs/PRODUCT.md`; CMP parity comparison recorded in
  evidence in this order: official Cucumber HTML formatter first (no email
  artifact), then Allure 3 mail, MCHR, classic cucumber-html-reporter and
  Playwright (no gap/regression; these tools do not provide a better offline
  narrow-wrap guarantee). SEC confirms static inline rule only, no new script,
  link, external font or network. Review set: SCR, CR, DAR and STR required;
  UXR (320 px/200 % email wrap all engines), ILA (en/de heading wrap, no copy/
  catalog change), CMP and SEC triggered. PCA not triggered, rationale recorded
  in review evidence: single static 27-byte rule in an existing template
  string, no hot path, streaming or large-report impact; default email growth
  is bounded to +27 B.

### D4 - Risks, rollback and migration

- **Risk: non-Linux hosts hide the pre-fix overflow.** Mitigation: forced
  DejaVu-first with wider monospace fallback injection plus recorded pre-fix
  failure on all three engines; never rely on the default Windows font stack.
- **Risk: bytes of emails rendering a non-empty metadata block change
  accidentally (or off/empty metadata is treated as baseline-identical).**
  Mitigation: move the exact existing 27-byte literal to the same position; pin
  the measured pre-change rendered-metadata SHA as invariant; explicitly test
  metadata-off and enabled-with-absent/empty metadata equal the new default
  output (+27 B rule only); assert no duplicate rule.
- **Risk: default pins or parity values re-pinned without measurement or
  ceilings raised.** Mitigation: measure baseline before code; pin only
  measured values; inspect `parity.json` diff for only allowed fields and use
  the standard +2 % formula; verify unchanged surfaces stay equal.
- **Risk: stale docs claiming default email equals 0.8.0 or wraps only with
  metadata.** Mitigation: update current docs/README/changelog/backlog with
  measured facts, preserve guard phrases and archive links, add docs guard.
- **Risk: scope creep beyond the approved B-099 semantics or stale pending/
  0.10.0-only claims.** Mitigation: maintainer spec approval recorded 2027-01-01
  (card `spec-approval-011`); implement only the shared 27-byte rule and
  measured re-pins; keep landed sibling options/statuses and resolved backlog
  entries intact; if approval is withdrawn, stop and keep B-099 open.
- **Migration/rollback:** no data migration; outputs are one HTML file.
  Reverting the source move, test re-pins, docs/backlog entry and parity update
  together restores 0.10.0 bytes. Release notes: add `[Unreleased]` bullet
  noting the intentional +27 B metadata-free/off/empty default email delta and
  that emails rendering a non-empty metadata block stay unchanged; choosing the
  next version/batch, tagging, staging and publishing require separate explicit
  approval.

## Open Questions

1. **Spec approval / trigger activation (maintainer decision): resolved
   2027-01-01.** The maintainer approved all six 0.11.0 "PDF delivery
   controls" specs (card `spec-approval-011`, "Alle 6 Specs freigeben
   (Empfohlen)"), including B-099: trigger activated, B-099 included in the
   approved 0.11.0 scope with the deliberate ~27-byte increase for
   metadata-free, metadata-off and empty/omitted-metadata default emails and
   measured re-pins, with emails rendering a non-empty metadata block
   byte-identical. No separate trigger-activation approval exists beyond this
   card.
2. **Tracking issue:** no remote tracking issue exists for B-099 (Issue column
   `—`). IR review and a remote issue are optional; the coordinator may open one
   after an IR review if desired or record the no-remote decision in change
   evidence; not required to implement after spec approval.
