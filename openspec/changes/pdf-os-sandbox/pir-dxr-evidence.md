# PIR and DXR review evidence

Change: `pdf-os-sandbox` (backlog **B-029**). PIR/DXR review base: `main`,
HEAD `034bdc2` (`docs(release): record 0.10.0 live release and verification
(#42)`), clean tracked tree. Current pre-implementation base after landed
siblings `pdf-paper-size` (B-030), `pdf-footer-text` (B-022, issue #49) and
`pdf-size-warning` (B-028, issue #50): `main`, HEAD
`85139411e24d3750f1aea14373ad3a915be4fdfa` (`8513941`,
`docs(openspec): record pdf-size-warning reviews and final check (B-028)`),
clean tracked tree (see `baseline-evidence.md`). At PIR/DXR review time this
folder was planning work with no production code; after prep and issue posting
tasks `1.1` (tracking issue
[#51](https://github.com/Silasoa/tolkira/issues/51) posted, verified below),
`1.2` (baseline/rebase) and `1.4` (approval recorded) are complete, and task
`1.3` (coordinator blind PIR/DXR re-review over the rebased artifacts) is
complete: after two 2027-01-01 fixer rounds, PIR and DXR both PASS at `a6b9012`
(final state below; earlier round sections are historical snapshots). At the
review bases `8513941`/`cde86d6` no `pdf-os-sandbox` production code or test
existed (docs-only changes through the issue record; implementation followed
in `596df0e`).

## Canonical 0.11.0 sequence and single-writer rule

Implementation and archive order for all six 0.11.0 PDF-delivery changes is
`pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` →
`tagged-pdf` → `email-default-wrap`, never concurrent; all pin-changing changes
are sequential. Shared files have one writer at a time (`src/pdf.ts`,
`src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`, `test/cli/cli-equivalence.test.ts`,
parity fixture/build-parity/display-uri/report-surfaces pins, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md`, help/docs surfaces). Each later change rebases its
MODIFIED requirement blocks, docs/help text and parity pins on already-landed
siblings before implementation and before archive, preserving every landed
sibling option/requirement/status and never archiving a delta that drops a
landed sibling option. This change is fourth; its pre-implementation rebase on
the landed `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning` changes
is complete (see below; 0.10.0 values are historical/indicative only and the
post-sibling measurements in `baseline-evidence.md` are authoritative).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: FAIL — 2 blockers.**
  1. Missing shipped docs surfaces: `docs/AGENT-SNIPPET.md`, `docs/README.md`,
     `README.md`, `llms.txt` and the other canonical docs.
  2. Sibling delta collisions.
- **Fix → re-review: FAIL — 1 blocker.** `docs/CI.md` and
  `docs/COMPATIBILITY.md` were still omitted from the mandatory doc surfaces.
- **Fix → re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 3 blockers.**
  1. Sibling closed-list overwrites in the modified requirements.
  2. Missing-browser scenario contradicted the single-launch mapping; fixed so
     the single sandboxed launch maps `missingBrowser(error)` to the existing
     install guidance with launch called once and no retry/fallback.
  3. "No new file" forbade new tests; fixed by permitting enumerated new test
     files and keeping no new dist/tarball/package entries.
- Initial notes fixed as well.
- **Re-review after the first fix round: PASS.**

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate pdf-os-sandbox --strict`: exit 0, `Change 'pdf-os-sandbox' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- The required non-root Linux sandbox proof (active-sandbox evidence plus a
  root/sandbox-restricted negative control where reproducible) remains an
  implementation/gate task; Windows probe evidence is supplementary and not a
  substitute. SUID-helper wording stays provisional until the Linux proof.
- The headless-shell sandbox question is a known risk: if the pinned headless
  shell cannot run sandboxed on a supported Linux host, report a blocker rather
  than weakening the contract or falling back.
- Gated sandbox e2e skips non-Chromium engines and is disabled unless
  `TOLKIRA_PDF_SANDBOX_E2E=1`; default PDF smoke stays unchanged.

## Maintainer spec approval (approved 2027-01-01)

**Approved.** Date 2027-01-01, card `spec-approval-011` ("Alle 6 Specs
freigeben (Empfohlen)"), maintainer selected **"Alle 6 Specs freigeben
(Empfohlen)"**, approving the `pdf-os-sandbox` specs (D1–D6 decisions) for
implementation as part of the 0.11.0 "PDF delivery controls" batch. The
six-spec approval card covers D1–D6; no product decision remains unapproved.
0.11.0 release scope/approval stays separate.

Approved decisions:

- D1: CLI `--pdf-sandbox` (boolean, off by default, requires `--pdf`) and API
  `PdfOptions.chromiumSandbox?: boolean` (default `false`; `undefined`/`false`
  equivalent); non-boolean `chromiumSandbox` rejects before engine
  import/launch; `--pdf-sandbox requires --pdf`; `=value` forms exit 2;
  `pdfSandbox` on `CliOptions`/`CliPlan` only when true and no plan property
  by default; `--capabilities` stays schema-1 byte-identical, does not
  enumerate the flag and `--capabilities --pdf-sandbox` exits 2 with the
  capabilities-alone message; one help line after the landed sibling PDF flag
  lines; execute-time guard/forwarding includes `sandbox !== undefined` and
  every landed sibling option (`paper`, `footer`, timeout, format, header,
  page numbers).
- D2: enabled launch is exactly `{ headless: true, chromiumSandbox: true }`
  once with no silent fallback, retry or unsandboxed relaunch; omitted/`false`
  keeps exactly `{ headless: true }` with Playwright's default
  `chromiumSandbox: false`; missing `playwright-core` fails before launch with
  install guidance; a missing Chromium browser detected by the single
  sandboxed launch maps to the existing install guidance with launch called
  once and no retry/fallback; other sandbox launch failures use the fixed
  single-line sandbox guidance naming non-root, Linux sandbox support (user
  namespaces or another verified host-supported mechanism), container
  privileges and the omit option (raw detail stays on `cause`, no raw command
  line/path echo; SUID helper not presented as available); post-launch failure
  keeps the existing error/timeout/close behavior with no relaunch.
- D3: default stays unsandboxed (`chromiumSandbox: false`/`--no-sandbox`) with
  the CSP plus escaped-attachment boundary and container/VM advice; opt-in OS
  sandbox is defense-in-depth with no fallback, root/container limits,
  Windows/macOS OS sandboxes and provisional SUID wording not documented as
  available; mandatory updates across every canonical current-doc surface
  (`README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`,
  `docs/PDF.md`, `docs/AGENT-INTERFACE.md` including the `renderPdf` option
  table, `docs/CI.md` PDF flags/write order, `docs/COMPATIBILITY.md`
  preserving landed sibling paper/footer claims, `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `SECURITY.md` and a `docs/CHANGELOG.md` `[Unreleased]` bullet; `GLOSSARY.md`
  stale-list/term check only; historical CHANGELOG sections and
  `docs/research/**` excluded) while preserving unchanged offline/escaping
  invariants.
- D4: required non-root Linux sandbox proof with active-sandbox evidence
  (command line without `--no-sandbox` and/or renderer isolation/seccomp) and a
  root/sandbox-restricted negative control where reproducible; Windows/macOS
  behavior record is supplementary and never a substitute; no new CI job
  required and no privileged containers or CI privilege widening (optional
  focused gated check only if proven without widening); DROP-IN five PDF host
  rows run (written exception only for a red host with explicit maintainer
  approval); gated Chromium-only sandbox e2e smoke
  (`TOLKIRA_PDF_SANDBOX_E2E=1`) skips non-Chromium projects even when enabled;
  default `test/e2e/pdf.spec.ts` matrix unchanged.
- D5: measured baseline and guarded parity re-pin scope: intentional changes
  only to `dist/pdf.d.ts` and measured CLI declarations (`dist/cli/args.d.ts`,
  `dist/cli/options.d.ts`, `dist/cli/plan.d.ts`), declaration manifest,
  `--help` and bare usage (both pins to the same measured changed bytes/SHA),
  measured bundle baselines/ceilings and the approved baseline label; public
  declaration hashes, report hash, counts, capabilities and `--version` stay
  equal to measured baseline; no pin dropped/skipped/loosened and no new
  dependency or dist/tarball/package entry.
- D6: canonical sibling order `pdf-paper-size` -> `pdf-footer-text` ->
  `pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` -> `email-default-wrap`,
  never concurrent; single writer for shared files; pre-implementation and
  pre-archive rebase of MODIFIED requirement blocks, docs/help text and parity
  pins preserving every landed sibling option/status and docs/backlog
  resolution; `--pdf-sandbox` in the additive CLI opt-in inventory alongside
  landed sibling flags; never archive a delta that drops a landed sibling
  option.

Verified no production commit predates approval: at approval/prep HEAD
`8513941` the only production changes are the landed siblings
`pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning`; `git grep` finds
no `pdf-sandbox`/`chromiumSandbox`/`pdfSandbox`/`pdf-tagged`/`pdfTagged` in
`src`/`test`/`scripts`/`package.json`, no `pdf-os-sandbox` production commit
exists, and the prep commits touch only `openspec/changes/pdf-os-sandbox/**`.

## Tracking issue (posted 2027-01-01)

- Draft `feat: add opt-in Chromium OS sandbox for PDF export`; independent IR
  review initially FAIL with two blockers: label `area:report` contradicted
  the touched CLI/API/PDF-launcher surface (`area:cli-api` like siblings
  #49/#50), and the draft Verification hardcoded an OpenSpec CLI command/flags
  (`docs/agents/issue-tracker.md` forbids CLI names/flags in issues). Fixed to
  `area:cli-api`, generic strict-validation wording, added `red-run`/
  `review-evidence` to the evidence list, and rewrote the review-trigger note
  (SCR/CR/DAR/STR + SEC/CMP, PCA conditional, UXR/ILA/PSA not triggered).
  Change docs (`tasks.md` 1.1, this evidence) synced to `area:cli-api`.
  Re-review PASS with no blockers.
- Posted: [#51](https://github.com/Silasoa/tolkira/issues/51), labels
  `area:cli-api`, `priority:p2`, `ready-for-agent`; verified with
  `gh issue view 51 --json number,title,labels,state` (OPEN, labels match).
  Task `1.1` ticked; no internal card ID or path in the public issue. GitHub
  issue #13 remains closed provenance, not open issue work.

## Validation (2027-01-01, prep base HEAD 8513941 after rebase)

- `openspec validate pdf-os-sandbox --strict`: exit 0,
  `Change 'pdf-os-sandbox' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Pre-implementation rebase on landed `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning` (2027-01-01)

- Starting tree: branch `main`, HEAD
  `85139411e24d3750f1aea14373ad3a915be4fdfa`, clean tracked tree;
  `git diff --exit-code -- src test scripts package.json package-lock.json
  THIRD-PARTY-NOTICES.md` exit 0 before edits and after prep (only
  `openspec/changes/pdf-os-sandbox/**` files changed).
- Validation before edits: `openspec validate pdf-os-sandbox --strict` exit 0,
  `Change 'pdf-os-sandbox' is valid`, zero warnings.
- Diff summary (rebased on landed `pdf-paper-size`, `pdf-footer-text` and
  `pdf-size-warning`):
  - `specs/pdf-export/spec.md`: rebased MODIFIED `Keep the PDF A4 and
    header-free` on the landed footer delta text and preserved `format`,
    `paper` (30–5000 mm, two decimals, width × height orientation, format
    conflict), `footer` (sanitize/cap/escape, literal caller-text caveat,
    centered alone, 12 mm-inset combined row, long/wide/narrow limits), header
    and page numbers, and the CLI-only advisory PDF size warning (shared
    `--max-size` default 10 MB, line, order, unchanged outputs) plus the
    additive option list for later siblings (for example tagged PDF when
    landed); rebased MODIFIED `Keep the PDF API small` on landed `paper?` and
    `footer?: string` declarations/validation/conflict semantics and added
    `chromiumSandbox?`; updated `Keep sandbox composition and security claims`
    to preserve landed sibling options/status, capabilities/`reportWarnMb`
    shared prose and `docs/COMPATIBILITY.md` landed paper/footer facts; removed
    stale "tagged PDF as landed" and "rebased on ... later" wording.
  - `specs/cli-api/spec.md`: rebased MODIFIED `Expose renderPdf` on landed
    `paper`/`footer` defaults and validation; rebased MODIFIED `Keep default
    outputs and opt-in boundaries` on landed paper/footer flags, the CLI-only
    post-write PDF size warning (`--max-size` shared threshold/line/order),
    capabilities byte-identity and `defaults.reportWarnMb` shared prose,
    `--capabilities --max-size 5` rejection and the additive opt-in inventory
    (`--pdf-sandbox` alongside `--pdf-paper`, `--pdf-footer`, later siblings
    such as tagged/email wrap when landed); ADDED `Add the PDF sandbox option`
    records help-line placement after the landed sibling PDF flag lines,
    capability rejection, landed sibling preservation and execute-time
    guard/forwarding for lone `--pdf-sandbox` plus landed sibling options.
  - `specs/test-infrastructure/spec.md`: rebased composition/parity/docs guard
    scenarios on landed sibling options/status (paper, footer, size warning,
    shared `--max-size`, `reportWarnMb`, `--capabilities` byte identity) and
    corrected the parity re-pin scope to include measured CLI declarations
    (`dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts`) plus
    `dist/pdf.d.ts`/manifest; gated Chromium sandbox e2e smoke matches task 2.3.
  - `proposal.md`, `design.md`, `tasks.md`: recorded 2027-01-01 approval and
    completed pre-implementation rebase at HEAD `8513941`; removed stale
    pending-approval, "not yet landed"/"as landed at rebase", closed-option
    list and stale "0.10.0 values indicative only if sibling changes run first"
    wording while keeping D1–D6 product semantics exact; updated baseline pins
    (`--help`/bare usage 3,929 B / `22252241…`, capabilities 1,464 B /
    `fa405b04…`, version 7 B / `dc24feb5…`, bundles 515,562/525,873 B and
    440,425/449,233 B, compat 18,761/300 B, manifest `6c30b2d7…`, report
    `eba3e404…`, 83/90/106, current parity label `pdf-size-warning over
    pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
    baseline 2b57000`); fixed stale `--pdf-paper`/`--pdf-footer`/guard line
    references and `--max-size` help/capabilities facts; ticked `1.2` and
    `1.4`, left `1.1` and `1.3` coordinator-open, and left `2.x`–`6.x` open.
  - `baseline-evidence.md`: created measured implementation-start baseline at
    HEAD `8513941` (canonical sequence/sibling confirmation, CLI outputs/hashes,
    capabilities schema and JSON-block match, landed sibling docs/help state,
    bundles/declarations/public hashes, default report/PDF/email/CI/summary/
    history pins, asset hashes, parity fixture values and focused baseline
    tests).
  - Assertion — no landed sibling option/status dropped: landed help lines and
    order (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
    `--pdf-page-numbers`, `--pdf-footer`; `--max-size` wording and Options-block
    position), `--pdf-paper` validation/conflict/orientation and 30 mm/6 mm
    narrow-paper facts, `--pdf-footer` literal/sanitized/capped/escaped behavior,
    literal caller-text caveat/12 mm-inset combined row/long/wide/narrow limits,
    header/page numbers, CLI-only advisory PDF size warning (shared
    `--max-size`, strict-above, line/order/suppression, silent API), capabilities
    schema-1 byte identity with `reportWarnMb` shared prose and
    `--capabilities --max-size 5` / landed sibling flag rejections, and resolved
    B-030/B-022/B-028 backlog statuses are preserved in the delta/docs/design/
    proposal; no sibling change folder, `docs/DROP-IN-VALIDATION.md` history or
    `openspec/specs/**` was edited.
  - Assertion — parity tokens intact: every baseline-label reference keeps both
    `0.9.0` and `2b57000`; current fixture label
    `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
    release on 0.9.0 baseline 2b57000` stays untouched; candidate pre-archive
    updater label keeps the same required tokens and adds `pdf-os-sandbox over`
    (coordinator approves the exact label at task 4.3).
- Validation after rebase: `openspec validate pdf-os-sandbox --strict` exit 0,
  `Change 'pdf-os-sandbox' is valid`, zero warnings; `openspec validate --specs`
  unchanged 10 passed / 0 failed with only pre-existing main-spec warnings.
- Prep status: tasks `1.1` (issue #51 posted after IR PASS, verified above),
  `1.2` and `1.4` complete; `1.3` (blind PIR/DXR re-review over these rebased
  artifacts) coordinator-open (DXR PASS; PIR re-review FAIL with two contract
  blockers fixed in the 2027-01-01 second fixer round; re-review pending).

## Post-approval PIR/DXR re-review and fixer round (2027-01-01)

Coordinator ran blind PIR and DXR over the rebased artifacts after issue #51
was posted (review base `cde86d6`; change-artifact edits only).

### PIR — PASS with non-blocking notes

Notes fixed in the same round:

- Task 6.3 "0.11.0 remains pending approval." conflicted with the 2027-01-01
  approval header; clarified as 0.11.0 release scope/approval stays separate
  and is not yet approved.
- Add the mandatory `docs/CHANGELOG.md` `[Unreleased]` bullet to the
  `specs/pdf-export/spec.md` and `specs/test-infrastructure/spec.md` current-doc
  surface lists (it was already in proposal/design/tasks).
- Name the landed size-warning "plain English in every locale" preservation in
  D3/D4, spec scenarios and task 4.1, and include landed size-warning tests in
  the focused run lists (tasks 3.1/3.2/4.1/4.2).
- Add landed CLI/docs tests explicitly to tasks 3.2/4.1
  (`test/cli/pdf-{paper,footer}-cli.test.ts`,
  `test/cli/pdf-size-warning*.test.ts`,
  `test/docs/pdf-{paper,footer,size-warning}-docs.test.ts`) and landed PDF API
  tests to 3.1.
- Name `test/report/display-uri-hardening-s9.test.ts:1929` (manifest prefix)
  and the bundle-ceiling pins (`:1937–1944`; locate by `ceilingBytes`) in task
  4.3/design D5, edited in place/line-neutral and pinned at 2,069 lines.
  (Second round corrected the stale reviewer-cited `:1940–1947` range.)
- Update stale "1.1 draft not posted / coordinator-open" prose to issue #51
  posted in tasks, proposal, baseline evidence and this evidence; reflect
  `1.1`/`1.2`/`1.4` complete, `1.3` coordinator-open until re-review passes,
  and `2.x`–`6.x` open.

### DXR — FAIL (3 blockers + notes)

1. **`writePdf` guard wrongly included `title`.** `design.md` D1 listed
   `title` in the guard/forwarding set, but `title` is NOT in the current
   `src/cli/execute.ts` guard and is forwarded only with `header` (`--title`
   alone creates no options); adding `title !== undefined` would violate
   unchanged option behavior. Fixed across design D1/D4, the `cli-api`
   plan/forwarding scenario and tasks 2.1/2.2/3.2: guard set is
   `sandbox !== undefined` plus `timeoutMs`/`format`/`paper`/`footer`/`header`/
   `pageNumbers` (and future landed options additively); `title` is unchanged
   and forwarded only with `header` (`...(header ? { header: true, title:
   title ?? 'Tolkira report' } : {})`).
2. **False `GLOSSARY` baseline claim.** `design.md` D3 claimed `GLOSSARY.md`
   "defines no PDF/sandbox term today", but `GLOSSARY.md:34–42` already defines
   the landed "PDF size warning" term (pinned by
   `test/docs/pdf-size-warning-docs.test.ts`). Corrected rationale across
   proposal, design, tasks and spec scenarios: the term check is triggered for
   that existing term, which stays accurate and needs no edit; no new
   sandbox glossary term is added (option names live in help/docs/API);
   `GLOSSARY.md` remains stale-list/term-checked only with exact new-claim
   assertions excluded (the existing term is owned by the landed size-warning
   docs test).
3. **Landed docs instructions preserved a false claim.** `docs/PDF.md:342–343`
   and `docs/AGENT-INTERFACE.md:891` say "`PdfOptions` is unchanged and adds no
   size or warning option", which becomes false once `chromiumSandbox` is
   added. Fixed design D3/D4, both spec docs scenarios and tasks 2.3/4.1:
   reword those sentences to drop "is unchanged"/"unchanged" while retaining
   the true landed fact "adds no size or warning option", the silent API and
   the CLI-only warning (for example "`PdfOptions` adds no size or warning
   option; the warning is CLI-only."), keeping
   `test/docs/pdf-size-warning-docs.test.ts` green (`:263` PDF.md option guard;
   AGENT-INTERFACE silent/warning assertions `:290–293`).

### Fixer round (2027-01-01, change artifacts only)

Applies the three blockers and the notes above in
`openspec/changes/pdf-os-sandbox/**` only; no production code, tests, scripts,
current docs, `openspec/specs/**` or sibling folders are edited. Validation:
`openspec validate pdf-os-sandbox --strict` exit 0 zero warnings;
`npm run hygiene` PASS; `git diff --exit-code -- src test scripts package.json
package-lock.json` empty.

### Re-review state

Coordinator blind PIR/DXR re-review over the fixed artifacts is pending; task
`1.3` remains unticked/coordinator-open until both PASS. (Superseded by the
PIR re-review FAIL and second fixer round below.)

## PIR re-review FAIL and second fixer round (2027-01-01)

Coordinator re-review after `0bd64f9`: **DXR PASS; PIR FAIL — 2 contract
blockers + non-blocking notes.** Fixed in change artifacts only.

### PIR blockers fixed

1. `specs/test-infrastructure/spec.md` `Unchanged default surfaces` required
   landed sibling declaration hashes (`paper`, `footer` options and CLI
   declarations) equal to baseline, contradicting that `dist/pdf.d.ts` and
   `dist/cli/{args,options,plan}.d.ts` are exactly the files changing and later
   bullets allow measured declaration hashes and manifest to be re-pinned.
   Fixed to require preservation of landed sibling option fields in
   declarations (`paper`/`footer` in `dist/pdf.d.ts`, landed `pdfPaper`/
   `pdfFooter` in CLI declarations) while measured `dist/pdf.d.ts`/CLI
   declaration hashes and manifest are re-pinned per the guarded update; design
   D5 table and tasks 4.3 aligned to option-field preservation, not file-hash
   equality.
2. Landed `test/pdf/pdf-size-warning-api.test.ts` would fail once
   `chromiumSandbox` is added: `PDF_OPTION_KEYS` lacks it, key equality checks
   (`~:171`, `~:210`) fail, and hardcoded `dist/pdf.d.ts` (`cdbf0562…`)/
   declaration-manifest (`6c30b2d7…`) pins (`~:181–198`) go stale, yet tasks
   3.1/2.3/4.x required it green. Added to design D5 table/update list,
   test-infrastructure spec guarded-parity/declared-surface scenario, and tasks
   2.3, 3.1, 3.2, 4.3: add `chromiumSandbox` to `PDF_OPTION_KEYS` (source and
   built declaration key lists), replace hardcoded `dist/pdf.d.ts`/manifest
   pins with measured post-change values, and keep/rename the
   no-size-or-warning guard (`~:172–180`, `~:211–214`) without weakening;
   `renderPdf` stays silent and the warning stays CLI-only.

### Non-blocking notes fixed

- Dropped stale display-uri reviewer range `:1940–1947` in tasks 4.3/design D5
  and recorded actual lines: manifest prefix `:1929`, bundle ceilings
  `:1937–1944` (still 2,069 lines, line-neutral).
- Clarified `test/docs/pdf-size-warning-docs.test.ts` citations: `:263` is the
  `docs/PDF.md` option guard; AGENT-INTERFACE silent/warning assertions around
  `:290–293` cover that rewording (design D3/D4, specs, tasks, baseline).
- Updated current status wording in proposal/tasks/baseline to DXR PASS + PIR
  re-review FAIL blockers fixed; `1.3` remains unticked/coordinator-open.

### Second fixer round (2027-01-01, change artifacts only)

Commit `docs(openspec): fix pdf-os-sandbox declaration-hash and API test plan
(B-029)`; edits limited to `openspec/changes/pdf-os-sandbox/**`.
`openspec validate pdf-os-sandbox --strict` exit 0 zero warnings; `npm run
hygiene` PASS; `git diff --exit-code -- src test scripts package.json
package-lock.json` empty.

### Re-review state

- **Post-fix re-review at `a6b9012`:** DXR PASS (no blockers; verified
  declaration field-preservation vs measured hash re-pin, landed
  `test/pdf/pdf-size-warning-api.test.ts` update plan coherent, docs-test
  citations accurate, stale display-uri cite removed, prior DXR PASS intact);
  PIR PASS (no blockers; blockers fixed, notes fixed and verified against actual
  lines, D1–D6/sibling preservation/spec quality intact). Non-blocking notes:
  rename the landed hash-pin test title when replacing its pins and keep
  `chromiumSandbox` in the same position in `PdfOptions`/`PDF_OPTION_KEYS`;
  task 3.1 defers that landed test's green to task 4.3 after measured pins
  (expected red between 3.1 and 4.3, to be recorded in red-run/evidence);
  cosmetic baseline mention of task 3.2. Task `1.3` ticked;
  `1.1`/`1.2`/`1.4` already complete; `2.x`–`6.x` remain open.
