# Proposal

## Why

The opt-in PDF export launches Playwright Chromium with its default
`chromiumSandbox: false` (`--no-sandbox`) so root and container CI keeps
working. The accepted security boundary is therefore the report Content
Security Policy plus escaped attachment content, and `docs/PDF.md` tells users
to run untrusted attachments in a container or VM. Backlog item B-029,
"Chromium OS sandbox for PDF renders", records the gap: a host or container that
can run the Chromium OS sandbox has no way to opt in, and the accepted
`--no-sandbox` risk stays the only PDF path.

This change adds the opt-in Chromium OS sandbox path for PDF export. The
default PDF path must stay exactly as it is: no silent sandbox enable, no silent
fallback in either direction (neither sandboxed-to-unsandboxed on failure nor
default-to-sandboxed), and no behavior or byte change for existing users and
root/container CI.

Spec status: approved 2027-01-01 as part of the six 0.11.0 "PDF delivery
controls" specs (PIR and DXR pre-review PASS recorded in `pir-dxr-evidence.md`;
post-approval PIR PASS with non-blocking notes and DXR FAIL with three blockers
plus notes were addressed in the first 2027-01-01 fixer round, then DXR PASS
and a PIR re-review FAIL with two contract blockers were addressed in the
second 2027-01-01 fixer round, with coordinator blind re-review remaining
task 1.3); the release decision and 0.11.0 scope/approval stay separate. The
pre-implementation rebase on landed `pdf-paper-size`, `pdf-footer-text` and
`pdf-size-warning` is complete at HEAD `8513941` (baseline in
`baseline-evidence.md`).

Tracking issue: [#51](https://github.com/Silasoa/tolkira/issues/51) (opened
2027-01-01 after an independent IR review passed; labels `area:cli-api`,
`priority:p2`, `ready-for-agent`). `docs/BACKLOG.md` row B-029 is the local
intake record; the linked #13 is closed provenance for the earlier PDF slices,
not open issue work.

## What Changes

- Add opt-in CLI flag `--pdf-sandbox` (boolean, off by default, requires
  `--pdf`) and API option `PdfOptions.chromiumSandbox?: boolean` (default
  `false`).
- When enabled, launch Chromium with the OS sandbox enabled
  (`chromiumSandbox: true`) and never fall back, retry or silently relaunch
  without the sandbox. When the sandboxed launch fails (for example as root, or
  on a host/container without the required sandbox privileges), fail clearly:
  API rejects with sandbox and host-requirement guidance, the CLI exits 1 naming
  the PDF path with the guidance on stderr, keeps an already written report,
  skips later outputs and stdout, and leaves no partial PDF.
- When the flag/option is absent or `false`, keep the current Chromium launch,
  print options, PDF bytes and every other output unchanged (no new launch key,
  no behavior change). The option changes only the launch mode; it composes
  unchanged with `--pdf-header`, `--pdf-page-numbers`, `--pdf-format`,
  `--pdf-timeout`, `--title`, `--locale`, `--out`, `--email`, `--json`, `--ci`/
  `--ci-out`, `--history`, `--manifest`, `--index`, `--static`, the other
  existing options and every landed 0.11.0 sibling option: landed custom paper
  (`--pdf-paper <width>x<height>`/`paper`), landed literal footer text
  (`--pdf-footer <text>`/`footer`, centered alone and the 12 mm-inset combined
  footer row with page numbers, long/wide/narrow accepted limits) and the
  CLI-only advisory PDF size warning (shared `--max-size` default 10 MB,
  post-write, exact line and ordering, plain English in every locale, silent
  API; not a `renderPdf`/print option). It preserves every landed sibling
  option/behavior and never drops one; the list stays additive for later
  siblings such as `tagged-pdf` and `email-default-wrap` when they land.
- Keep `--capabilities` schema 1 byte-identical and do not enumerate
  `--pdf-sandbox` there (a modifier, like `--pdf-header`, `--pdf-page-numbers`,
  landed `--pdf-paper`/`--pdf-footer` and the shared `--max-size` behavior);
  `--capabilities --pdf-sandbox` exits 2 with the capabilities-alone message
  and landed `--capabilities --pdf-paper`/`--pdf-footer`/`--max-size 5`
  rejections stay. Its `defaults.reportWarnMb: 10` key and shared-default prose
  and the `docs/AGENT-INTERFACE.md` JSON example stay byte-identical. List the
  flag in `--help` after the landed sibling PDF flag lines, preserving every
  landed sibling help line.
- Document the security model and host limits: the default remains unsandboxed
  with the CSP plus escaped-attachment boundary and container/VM advice for
  untrusted attachments; the opt-in path adds the Chromium OS sandbox as
  defense-in-depth, has no silent fallback, root lacks sandbox privileges and
  fails clearly, containers need a non-root user with Linux sandbox support
  (for example unprivileged user namespaces and a runtime policy that allows
  them; SUID-helper wording stays provisional until the Linux proof), and
  Windows/macOS use their OS sandbox. Update every canonical current-doc
  surface touched by PDF delivery/security claims (mandatory, not
  check-if-stale) while preserving every landed sibling option and docs/backlog
  resolution (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`, header/page
  numbers, advisory PDF size warning, resolved B-030/B-022/B-028 statuses):
  `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the `renderPdf` option table), `docs/CI.md` (PDF flags and write order),
  `docs/COMPATIBILITY.md` (PDF flags and limit summary, preserving landed
  sibling paper/footer claims and any later landed sibling),
  `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `GLOSSARY.md` (stale-list/term check only: it already defines the landed "PDF
  size warning" term, which stays accurate; no new sandbox term is added and
  no edit is required unless flagged), `SECURITY.md` and a `docs/CHANGELOG.md`
  `[Unreleased]` bullet consistent with siblings; note packaged docs, and
  exclude historical CHANGELOG sections and `docs/research/**` from
  current-state checks. Reword the landed size-warning sentences that say
  "`PdfOptions` is unchanged and adds no size or warning option" to drop "is
  unchanged"/"unchanged" while retaining "adds no size or warning option",
  silent API and CLI-only warning (chromiumSandbox is added); preserve plain
  English in every locale for the advisory warning.
- Verify the option without launching a browser in the default suite (mocked
  launch-config and no-fallback tests, CLI plan/forwarding/error-order tests,
  unchanged default PDF smoke), and prove the sandbox is active with a recorded
  non-root Linux host/container run plus a root or sandbox-restricted negative
  control where reproducible. Record Windows/macOS behavior and run the
  required PDF DROP-IN host row impact check preserving landed sibling default
  PDF options/status; a written exception is permitted only for a red host
  with explicit maintainer approval. Resolve B-029 in the branch with evidence
  while preserving landed sibling statuses/options; 0.11.0 release
  scope/approval stays separate.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: ADDED `Opt in to the Chromium OS sandbox for PDF` for launch
  mapping, no fallback and failure contract, and `Keep sandbox composition and
  security claims` for option composition, offline/escaping invariants and
  documented security claims; MODIFIED `Keep the PDF A4 and header-free` and
  `Keep the PDF API small` for the opt-in sandbox option, unchanged defaults
  and landed sibling options/statuses (paper, footer, CLI-only advisory PDF
  size warning, later siblings additive).
- `cli-api`: ADDED `Add the PDF sandbox option` for flag validation, plan and
  forwarding, help placement after landed sibling flags, capabilities
  stability and composition; MODIFIED `Expose renderPdf` and `Keep default
  outputs and opt-in boundaries` preserving landed paper/footer options, size
  warning behavior, capabilities/`reportWarnMb` prose and the additive opt-in
  inventory.
- `test-infrastructure`: ADDED `Verify the opt-in Chromium sandbox for PDF`,
  `Prove the opt-in sandbox on Linux and record DROP-IN evidence` and `Keep
  sandbox-off surfaces unchanged and re-pin only measured surfaces` for the
  unit/CLI/e2e matrix, non-root Linux proof, negative control, DROP-IN rows and
  guarded parity/pin rules relative to landed siblings.

## Impact

- **Product surfaces:** CLI `--pdf-sandbox`, API `PdfOptions.chromiumSandbox`,
  `--help`/bare usage text and PDF launch behavior. No report HTML, CSS,
  client script, catalog/i18n key, JSON summary, CI, email, history, manifest,
  index, locale or summary schema change. No new runtime or dev dependency and
  no new dist, tarball or package entry; enumerated new test files are
  permitted and `playwright-core` peer range and lockfile stay unchanged.
- **Default behavior:** without the flag/option, Chromium launch, print options,
  PDF bytes and all other outputs stay equal to the measured pre-change
  baseline, preserving landed sibling defaults, the CLI-only advisory PDF size
  warning (shared `--max-size`, line, order, unchanged outputs) and
  `--capabilities` schema-1 byte identity with `defaults.reportWarnMb: 10` and
  its shared prose. With the flag on, report/email/JSON/CI/history/manifest/
  index/stdout and PDF archive content stay equivalent to the same run without
  the flag; only the launch mode changes.
- **Byte/parity impact (intentional, measured):** `dist/pdf.d.ts` gains
  `chromiumSandbox?: boolean` and the CLI declarations (`dist/cli/args.d.ts`,
  `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` or measured equivalent) gain
  the new option field, so the declaration manifest hash changes; the new help
  line changes both the `--help` and bare usage pins (re-pinned to the same
  measured bytes/SHA in `test/cli/cli-equivalence.test.ts`);
  `dist/cli.js`/`dist/index.js` bundle sizes change within the existing bundle
  rule. Public declaration hashes, report hashes, declaration/dist/tarball
  counts, capabilities and `--version` are expected to stay equal to the
  measured baseline (HEAD `8513941`: `--help`/bare usage 3,929 B /
  `22252241…`, capabilities 1,464 B / `fa405b04…`, version 7 B / `dc24feb5…`,
  bundles 515,562/525,873 B and 440,425/449,233 B, compat 18,761/300 B,
  manifest `6c30b2d7…`, report `eba3e404…`, 83/90/106 entries, parity label
  `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000`); re-pin only measured surfaces in one
  guarded parity update keeping the required `0.9.0`/`2b57000` tokens.
  Canonical 0.11.0 implementation/archive order is `pdf-paper-size` ->
  `pdf-footer-text` -> `pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf`
  -> `email-default-wrap`, never concurrent; shared files have one writer at a
  time. This change is fourth; its pre-implementation rebase of MODIFIED
  requirement blocks, docs/help text and parity plan on the landed
  `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning` changes is
  complete at HEAD `8513941`, preserving every landed sibling option/status and
  docs/backlog resolution, and it re-checks them before archive; never archive
  a delta that drops a landed sibling option. The option list stays additive
  for later siblings such as `tagged-pdf` and `email-default-wrap`. The
  measured baseline is recorded in `baseline-evidence.md`; 0.10.0 values quoted
  in this change are historical only.
- **Verification:** `npm run hygiene`, `npm run check`, `npm run test:e2e`
  (default PDF smoke unchanged; gated sandbox e2e skips non-Chromium
  projects), `npm run package:check`, mocked sandbox unit/CLI/e2e tests, a
  recorded non-root Linux sandbox proof with negative control where
  reproducible, Windows/macOS behavior notes, and the required PDF host rows in
  `docs/DROP-IN-VALIDATION.md` (a written exception only for a red host with
  explicit maintainer approval).
- **Process:** approved 2027-01-01 for implementation as part of the six 0.11.0
  "PDF delivery controls" specs; tasks `1.1` (issue [#51](https://github.com/Silasoa/tolkira/issues/51)
  posted after IR PASS), `1.2` and `1.4` are complete; blind PIR/DXR re-review
  over the rebased/fixed artifacts (`1.3`) remains coordinator-open (DXR PASS;
  PIR re-review FAIL with two contract blockers fixed in the second fixer
  round, re-review pending). One
  implementer per change, TDD-Red then implementer; pre-implementation PIR +
  DXR and blind SCR, CR, DAR, STR plus triggered SEC, CMP and PCA (only if
  triggered; record not-triggered reason otherwise); a separate fixer resolves
  blockers. Never run parity/report-pin-changing changes concurrently with
  siblings. Version bump, release, tag, stage, publish or archive require
  explicit separate approval; pre-archive sibling rebase is required (never
  archive dropping a landed sibling option); 0.11.0 release scope/approval
  remains separate and not yet approved.

## Out of Scope (Non-goals)

- No default change to sandboxed PDF, no automatic sandbox enable or host
  probing, and no silent fallback in either direction (no
  sandboxed-to-unsandboxed fallback on failure and no default-to-sandboxed
  auto-enable).
- No custom seccomp, user-namespace or container-runtime tooling, no SUID
  sandbox-helper installation/provisioning or documentation as available before
  Linux proof, no browser path/channel option, and no container image changes.
- No attachment policy, CSP, escaping, inline data-URI or offline/network
  behavior change; untrusted attachments still belong in a container or VM.
- No non-PDF Chromium launches or browser-test sandbox behavior, and no PDF
  tagged/accessibility, size cap, custom paper or custom footer implementation;
  those belong to sibling changes. Landed sibling options/statuses
  (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`, the CLI-only advisory PDF
  size warning and resolved B-030/B-022/B-028) are preserved, and the option
  list stays additive for upcoming siblings such as `tagged-pdf` and
  `email-default-wrap`.
- No new locale, catalog key, capabilities schema bump, `--capabilities` field,
  runtime/dev dependency, dist/tarball/package entry or refactor; enumerated
  test files are permitted. No release, version, tag, stage, publish or
  archive decision in this change; B-029 is resolved in the branch with
  evidence while 0.11.0 release scope/approval stays separate.
