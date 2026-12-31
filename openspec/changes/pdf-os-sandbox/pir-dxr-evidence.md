# PIR and DXR review evidence

Change: `pdf-os-sandbox` (backlog **B-029**). Base: `main`, HEAD `034bdc2`
(`docs(release): record 0.10.0 live release and verification (#42)`), clean
tracked tree. This folder is untracked planning work; no production code exists
and no task in `tasks.md` is ticked.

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
landed sibling option. This change is fourth; it rebases on the three earlier
siblings when landed (0.10.0 values are historical/indicative only).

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

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- Opt-in CLI `--pdf-sandbox` (boolean, off by default, requires `--pdf`) and API
  `PdfOptions.chromiumSandbox?: boolean` (default `false`); when enabled launch
  Chromium with `chromiumSandbox: true`, with no silent fallback or retry in
  either direction (no sandboxed-to-unsandboxed fallback and no
  default-to-sandboxed auto-enable).
- Default unsandboxed path (`chromiumSandbox: false`/`--no-sandbox`) stays
  unchanged with the CSP plus escaped-attachment boundary and container/VM
  advice for untrusted attachments; sandbox failure gives fixed guidance and
  the existing exit 1/no partial PDF/report kept/later outputs skipped contract.
- Required non-root Linux sandbox proof pending: the feature cannot claim Linux
  host sandbox success until the recorded non-root proof verifies it; root lacks
  sandbox privileges and fails clearly; Windows/macOS use OS sandbox mechanisms.
- `--capabilities` stays schema-1 byte-identical and does not enumerate
  `--pdf-sandbox`; help and docs own it.
- B-029 resolved in branch with evidence, preserving landed sibling statuses and
  options; 0.11.0 release scope/approval stays separate.
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
