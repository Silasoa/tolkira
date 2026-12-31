# Design

## Context

Backlog item B-029 asks for a Chromium OS sandbox path for PDF renders. Today
`src/pdf.ts` launches Playwright Chromium with `chromium.launch({ headless: true
})`; Playwright's `chromiumSandbox` option defaults to `false`, which passes
`--no-sandbox`. `docs/PDF.md` records that default as deliberate so root and
container CI keeps working, with the report CSP plus escaped attachment content
as the security boundary and a container or VM for untrusted attachments.

`playwright-core` is an optional peer (`^1.65.0 || ^1.66.0`; CI and lockfile
pin `1.66.1`) and its launch option is `chromiumSandbox?: boolean`: "Enable
Chromium sandboxing. Defaults to `false`." No new dependency or browser engine
is needed.

Evidence already in the repo and re-checked for this design:

- `docs/DROP-IN-VALIDATION.md` records that a 2026-11-20 wild-install probe on
  Windows ran PDF with `chromiumSandbox: true` successfully.
- A direct probe on Windows 11 on 2026-12-31 with `playwright-core` `1.66.1`,
  Chromium headless shell `161.0.8219.4`, `chromium.launch({ headless: true,
  chromiumSandbox: true })`, `page.setContent` and `page.pdf({ format: 'A4' })`
  returned a valid `%PDF` (15,441 bytes, about 190 ms). This is supplementary
  Windows evidence, not the required Linux non-root proof.
- Linux sandbox prerequisites are host/container concerns and are not verified
  by the Windows probe: Chromium needs a non-root user and Linux host sandbox
  support (for example unprivileged user namespaces, or another host-supported
  mechanism), plus a container runtime/seccomp policy that permits it. SUID
  sandbox-helper wording is provisional only and SHALL NOT be documented as
  available until the Linux proof verifies it. Root cannot enable the Chromium
  sandbox. The non-root Linux proof is a required implementation evidence task
  (D4).

This change is prepared after the 0.10.0 release for a possible next 0.11.0
"PDF delivery controls" minor pending approval. It is spec-only until explicit
maintainer approval and PIR/DXR review. Sibling 0.11.0 changes may be prepared
in parallel; the exact pre-change baseline is measured at implementation start
and parity/report-pin-changing changes never run concurrently.

0.11.0 PDF-delivery implementation and archive order is `pdf-paper-size` ->
`pdf-footer-text` -> `pdf-size-warning` -> `pdf-os-sandbox` (this change) ->
`tagged-pdf` -> `email-default-wrap`, never concurrent; all pin-changing
changes are sequential. Shared files have a single writer at a time: `src/pdf.ts`,
`src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, the parity fixture/build-parity/
display-uri/report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
`docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
help/docs surfaces. Each later change rebases its MODIFIED requirement blocks,
docs/help text and parity pins on already-landed sibling changes before
implementation and before archive, preserving every landed sibling option,
status and docs/backlog resolution and removing stale "custom paper
unsupported"/"only deviations" claims; never archive a delta that drops a
landed sibling option. `--pdf-sandbox` is included in the CLI opt-in inventory
at rebase (D6).

Relevant ADRs: ADR 0001 (hybrid report engine; Tolkira owns adapters, shell and
security policy), ADR 0002 (single ESM package, Node 22+), ADR 0004 (normalize
input to Cucumber Messages, one renderer), ADR 0005 (server-rendered shell with
progressive-enhancement client), ADR 0006 (inline attachments; offline/CSP
invariants) and ADR 0007 (optional Playwright Chromium PDF engine, including
the default `chromiumSandbox: false` consequence). ADR 0007's consequence needs
a small factual update to record the opt-in sandbox; no architectural decision
is reversed and no custom Gherkin renderer or old-reporter template fork is
involved.

## Data flow

The input-to-output pipeline is unchanged; the sandbox decision sits only at
the PDF browser launch:

```
input files
  -> input loader/adapters -> sanitized Cucumber Messages envelopes
  -> buildReportModel + summary (src/report, src/summary)
  -> render chunks (src/render/chunks.ts): shell head/CSP, views, inline client
  -> one self-contained HTML file (or in-memory HTML for a PDF-only route)
  -> optional PDF (src/pdf.ts)
       -> dynamic playwright-core import (optional peer)
       -> loadChromium()
       -> launch Chromium headless
            default: { headless: true }              (Playwright no-sandbox)
            --pdf-sandbox / chromiumSandbox: true:
                     { headless: true, chromiumSandbox: true }
       -> page.route abort HTTP(S), page.setContent, lazy image/font wait,
          page.pdf(printOptions)
       -> PDF bytes
  -> email, JSON/CI/history/manifest/index/stdout in the existing write order
```

The CLI path is argv -> `src/cli/args.ts` -> `src/cli/options.ts` validation ->
`src/cli/plan.ts` (`pdfSandbox?: boolean`, only when enabled) ->
`src/cli/execute.ts` `writePdf` -> `renderPdf(html, options)`. The API path is
`renderPdf(html, { chromiumSandbox: true })`. Report HTML, CSP, escaping,
attachment handling, print CSS and PDF print options do not branch on the
sandbox option.

## Goals / Non-Goals

**Goals:**

- Add an explicit opt-in Chromium OS sandbox path for PDF export through CLI
  `--pdf-sandbox` and API `PdfOptions.chromiumSandbox?: boolean`, default off.
- Keep the default unsandboxed path, print options, PDF bytes and all other
  outputs unchanged for existing users and root/container CI.
- Guarantee no silent fallback or retry without the sandbox when enabled, with
  a clear actionable error on unsupported hosts and the existing PDF failure
  contract (exit 1, PDF path named, report kept, later outputs skipped, no
  partial PDF).
- Keep `--capabilities` schema-1 byte-identical, document the security model and
  host limits accurately, and prove the enabled sandbox works on a non-root
  Linux host/container rather than only asserting the launch option.

**Non-Goals:**

- No default switch to sandboxed, no automatic host probing or auto-enable, no
  silent fallback in either direction (no sandboxed-to-unsandboxed fallback on
  failure and no default-to-sandboxed auto-enable).
- No custom seccomp/user-namespace/container tooling, SUID helper provisioning,
  browser path/channel option, or container runtime changes.
- No attachment policy, CSP, escaping, offline/network, report shell, CSS,
  client script, catalog/i18n or non-PDF Chromium launch changes.
- No tagged PDF/accessibility, size cap/streaming, custom paper or custom
  footer text implementation in this change; those belong to sibling changes
  and their landed options/statuses SHALL be preserved at rebase.
- No new dependency, capabilities schema bump or new locale/catalog key; no
  release, version, tag, stage, publish or archive decision in this change.

## Decisions

### D1 - CLI flag and API option contract

- **Names and defaults:** CLI `--pdf-sandbox` (boolean, off by default,
  requires `--pdf`); API `PdfOptions.chromiumSandbox?: boolean` (default
  `false`; `undefined` and `false` are equivalent).
- **CLI parsing and validation:**
  - `src/cli/args.ts`: add `'pdf-sandbox': { type: 'boolean' }`. As with
    `--pdf-header`, Node `parseArgs` rejects `--pdf-sandbox=false`, `=true`,
    `=1` and `=` with exit 2 naming the option; no `=value` form is added.
  - `src/cli/options.ts` in `planOptions` next to the existing PDF checks, after
    the `--pdf ''` empty-path check and before any path validation, metadata
    parsing, input read or write:
    `if (parsed.values['pdf-sandbox'] && pdf === undefined) return
    fail('--pdf-sandbox requires --pdf');`.
    `--pdf '' --pdf-sandbox` keeps the existing `--pdf requires a file path`
    error. `--help`/`--version` and the `--capabilities` "no other option" check
    stay earlier, so `--capabilities --pdf-sandbox` exits 2 with the
    capabilities-alone message and no reads/writes.
  - `CliOptions` and `CliPlan` gain `pdfSandbox?: boolean`; set it only when
    the flag is true (`Object.hasOwn(plan, 'pdfSandbox')` is false otherwise),
    matching `pdfHeader`/`pdfPageNumbers`. The flag is a modifier, not an
    output, and does not satisfy the at-least-one-output rule.
  - `src/cli/execute.ts` `writePdf` gains a sandbox flag (or equivalent option
    builder) and includes `chromiumSandbox: true` only when enabled. The
    existing execute-time option guard at `src/cli/execute.ts:210-218`
    (`timeoutMs === undefined && format === undefined && !header &&
    !pageNumbers`) SHALL be updated to treat `sandbox !== undefined` as enabled,
    so a lone `--pdf-sandbox` builds `{ chromiumSandbox: true }` (not
    `undefined`). Without the flag, the existing option object/undefined
    behavior is unchanged and no `chromiumSandbox` key is passed even when
    `--pdf-format`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers` or
    landed sibling options are present. At rebase, the same guard and
    forwarding extend to every landed sibling option.
  - `src/cli.ts` adds one help line:
    `      --pdf-sandbox    Launch Chromium with the OS sandbox (no silent fallback); off by default, needs --pdf`
    (aligned with adjacent PDF lines; tests match `--pdf-sandbox`, sandbox
    wording, off/default and the standalone `--pdf` requirement).
  - `src/cli/capabilities.ts` is not edited. The schema-1 document stays
    byte-identical (measured pre-change bytes/SHA; current 0.10.0 pin is
    1,464 B / `fa405b04...`, indicative only if sibling changes run first) and
    contains no `pdf-sandbox`/`pdfSandbox` string or field.
- **API validation:** in `src/pdf.ts` `renderPdf`, before `loadChromium()` and
  before any launch:
  `if (chromiumSandbox !== undefined && typeof chromiumSandbox !== 'boolean')
  throw new Error('Invalid chromiumSandbox: use true or false.');`
  (parallel to `Invalid header: use true or false.`). Invalid values (null,
  number, string, object, array, function) reject naming `chromiumSandbox`
  before engine import/launch, read or write.
- **Option mapping:** `PdfOptions` doc comment `/** Enable the Chromium OS
  sandbox; off by default. */`. No other public option is added or renamed by
  this change; the existing `format`, `header`, `pageNumbers`, `title`,
  `timeoutMs` and every landed sibling option contract (paper, footer, tagged
  PDF and others as landed at rebase) stay unchanged and SHALL be preserved.

### D2 - Launch model, no fallback and failure contract

- **Default path unchanged:** compute `const sandbox = options.chromiumSandbox
  === true;` and launch with
  `sandbox ? { headless: true, chromiumSandbox: true } : { headless: true }`.
  Do not pass `chromiumSandbox: false` explicitly: Playwright defaults it to
  false, so omitting the key keeps the exact pre-change launch call and
  existing unit assertions (`toHaveBeenCalledWith({ headless: true })`) while
  still being Playwright's documented no-sandbox default. `false`, omitted and
  the absent CLI flag all take this branch and stay behavior/byte-identical.
- **Enabled path:** `chromiumSandbox: true` is passed once to
  `chromium.launch`. There is no second launch, no retry with
  `chromiumSandbox: false`, no `--no-sandbox` argument, no host probe and no
  auto-enable. Page setup (`route`, `setContent`, `evaluate`, `pdf`) and the
  print options are unchanged; only the launch mode differs.
- **Launch failure classification:** missing `playwright-core` fails in
  `loadChromium()` before any launch (its own install guidance, no launch). A
  missing Chromium browser executable is detected by the single sandboxed
  launch (one `chromium.launch` call with `chromiumSandbox: true`) and matches
  `missingBrowser(error)`; it maps to the existing `INSTALL_GUIDANCE` error and
  exit 1 instead of sandbox guidance, with no retry or fallback launch. Keep
  the existing `try/catch` around `chromium.launch`. In the catch:
  1. `missingBrowser(error)` (missing executable / `playwright install`) ->
     existing `INSTALL_GUIDANCE` error unchanged; missing engine or browser is
     an install problem even when sandbox is requested, so the sandbox message
     must not mask it. Only that single launch is attempted; no retry/fallback.
  2. else if `sandbox` -> throw a new `Error(SANDBOX_GUIDANCE, { cause: error
     })` with a fixed one-line message:
     `Chromium could not start with the OS sandbox enabled. The sandbox needs a
     non-root user and OS sandbox support (for example unprivileged user
     namespaces on Linux; a container must allow them). Run as a non-root user
     on a supported host, or omit --pdf-sandbox / chromiumSandbox to use the
     unsandboxed default.`
  3. else rethrow the raw error as today.
  The message is under the CLI's 500-character one-line cap, names the sandbox,
  the non-root requirement, Linux sandbox support (user namespaces or another
  verified host-supported mechanism; SUID-helper wording stays provisional
  until the Linux proof), container privileges and the explicit opt-out back
  to the unsandboxed default, and does not echo raw Chromium command lines or
  local paths (raw detail stays on `cause` for API callers, matching the
  existing engine-error hygiene). No root pre-flight check is added: Chromium
  launch itself is the authority and root detection would be platform-specific
  and misfire inside containers.
- **Failure behavior end to end:** the browser is never created when launch
  fails, so no page or bytes exist; the finally close stays as today for
  failures after a successful launch (and browser close keeps its five-second
  deadline). `renderPdf` rejects and never returns partial bytes. The CLI's
  existing `writePdf` wrapper produces
  `tolkira: Cannot render PDF for <one-line path>: <SANDBOX_GUIDANCE>` on
  stderr, exits 1, keeps an already written report, skips email, history,
  `--ci-out`, index, manifest and stdout, and writes no PDF or temporary file
  because bytes are only written after `renderPdf` resolves and the write is
  atomic. A failure after a sandboxed launch (page load, wait, print, timeout)
  follows the existing error/timeout contract with no fallback and browser
  close in `finally`.

### D3 - Security model and documentation claims

- **Default stays unsandboxed:** `chromiumSandbox: false` (`--no-sandbox`)
  remains the default so root/container CI keeps working. The boundary stays
  the CSP plus escaped attachment content; untrusted attachments still belong
  in a container or VM. This change does not claim the sandbox makes arbitrary
  untrusted attachments safe.
- **Opt-in sandbox is defense-in-depth:** with `--pdf-sandbox` /
  `chromiumSandbox: true`, the Chromium renderer runs under Chromium's OS
  sandbox (Linux host-supported mechanism such as verified user namespaces,
  Windows and macOS OS mechanisms) while the offline rule (HTTP(S) subresources
  aborted, inline `data:` images render), header/page-number escaping and
  attachment presentation stay unchanged.
- **Host limits and no fallback:** root lacks sandbox privileges, so
  `--pdf-sandbox` fails clearly as root rather than falling back. A container
  needs a non-root user with Linux sandbox support (for example unprivileged
  user namespaces, or another host-supported mechanism verified in D4) and a
  runtime/seccomp policy that permits it. SUID-helper wording is provisional
  and SHALL NOT be documented as available until the Linux proof verifies it.
  Windows/macOS use their OS sandbox mechanisms; the Windows probe above
  passed, while Linux requires the non-root proof in D4. The CLI error and docs
  cannot and do not promise that every host/container supports the sandbox.
- **Doc updates (mandatory, exact claims to pin by test):** every canonical
  current-doc surface touched by PDF delivery or security claims is a required
  update (not check-if-stale): `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the `renderPdf` option table), `docs/CI.md` (PDF flags and write order),
  `docs/COMPATIBILITY.md` (PDF flags and limit summary, preserving landed
  sibling paper/footer/tagged claims), `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `GLOSSARY.md` (stale-list/term check only; update only if a PDF/sandbox term
  is defined), `SECURITY.md` and `docs/CHANGELOG.md` `[Unreleased]`.
  Historical `docs/CHANGELOG.md` sections and `docs/research/**` are excluded
  from current-state comparisons. Exact new-claim guards cover the surfaces
  above except `GLOSSARY.md`, which is stale-list/term-checked only because it
  defines no PDF/sandbox term today. Packaged docs (`package.json` `files`:
  `README.md`, `llms.txt`, `DESIGN.md`, `SECURITY.md`, `docs/README.md`,
  `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/CI.md`, `docs/COMPATIBILITY.md`, `docs/LIMITATIONS.md`,
  `GLOSSARY.md`) change tarball metadata/content but not entry counts;
  `package:check` covers packaging.
  - `docs/PDF.md`: add `--pdf-sandbox` to examples/CLI contract (boolean,
    off by default, needs `--pdf`, `=value`/missing-`--pdf` exit 2, no silent
    fallback, error/exit 1/no partial/report kept/later outputs skipped, no new
    launch option key when off); add `chromiumSandbox` to the API options table
    and validation paragraph (boolean default `false`, invalid rejects naming
    the option before launch, defaults unchanged); rewrite Security to state
    the default `chromiumSandbox: false` boundary and container/VM advice, the
    opt-in OS sandbox and its host requirements/root/container limits (SUID
    helper provisional), no fallback, Windows/macOS behavior and unchanged
    offline/escaping invariants; update Limits to remove the open B-029 wording
    and point at the opt-in path (default still unsandboxed).
  - `SECURITY.md`: add one PDF sandbox paragraph in Scope/security notes: opt-in
    `--pdf-sandbox`/`chromiumSandbox: true` launches Chromium with the OS
    sandbox; off by default with unchanged unsandboxed boundary and
    container/VM advice; no silent fallback; root/container requirements with
    provisional helper wording; error uses fixed guidance without raw Chromium
    command-line/path detail.
  - `docs/LIMITATIONS.md`: update the Print and PDF row: default launch keeps
    `chromiumSandbox: false`; opt-in `--pdf-sandbox` / `chromiumSandbox: true`
    enables the OS sandbox with no fallback, fails clearly as root/unsupported
    container, needs non-root plus Linux sandbox support (for example user
    namespaces; SUID helper provisional); remove the stale "(B-029)" open
    marker; keep untrusted-attachment container/VM guidance.
  - `docs/AGENT-INTERFACE.md`: PDF export section bullet/example, `PdfOptions`
    paragraph and options table row for `--pdf-sandbox`/`chromiumSandbox`;
    state capabilities stays schema-1 byte-identical and
    `--capabilities --pdf-sandbox` exits 2; update the PDF summary bullet near
    the end (default launch still unsandboxed, opt-in sandbox available).
  - `README.md`, `llms.txt`, `docs/README.md` and `docs/AGENT-SNIPPET.md`:
    update the PDF export/security summaries and any option/default lists to
    state the default unsandboxed boundary, opt-in `--pdf-sandbox` with no
    fallback, and root/container limits; remove stale open-B-029 or
    "no opt-in sandbox" claims.
  - `docs/CI.md`: update the PDF flags list and PDF write-order/security/limit
    summary to add `--pdf-sandbox` (off by default, no fallback, root/container
    limits) and remove stale open-B-029/no-sandbox-option wording while
    preserving landed sibling paper/footer/tagged options and write order.
  - `docs/COMPATIBILITY.md`: update the PDF flags list and limit summary to
    add `--pdf-sandbox` and replace stale sibling claims (for example "no custom
    paper, custom footer text or landscape") with the landed paper/footer/
    tagged behavior, preserving every landed sibling option/status.
  - `docs/PRODUCT.md` PDF export and Deferred/later (remove B-029 from
    deferred; mention opt-in sandbox), `docs/ARCHITECTURE.md` `src/pdf` and CLI
    PDF sections, `DESIGN.md` PDF fact, `docs/adr/0007-optional-pdf-engine.md`
    consequence (opt-in sandbox, B-029 resolved, default unchanged),
    `docs/BACKLOG.md` resolve B-029 and update the PDF slice paragraph while
    preserving landed sibling resolutions/statuses, `docs/DROP-IN-VALIDATION.md`
    host-row record, `GLOSSARY.md` stale-list/term-check only (update only if a
    PDF/sandbox term is defined), and `docs/CHANGELOG.md` `[Unreleased]` with a
    bullet describing the opt-in PDF sandbox consistent with sibling entries
    (no version bump/tag).

### D4 - Verification and CI design

- **Unit tests (`test/pdf/pdf-sandbox.test.ts`, mocked `playwright-core`, no
  browser; follow `pdf.test.ts`/`pdf-header-s18.test.ts` style):**
  - Source/type declaration contains `chromiumSandbox?: boolean`.
  - Omitted and explicit `false`: `chromium.launch` receives exactly
    `{ headless: true }` (no `chromiumSandbox` key), default print options and
    returned bytes are unchanged; `headless`, route abort, setContent,
    evaluate, pdf and close call order unchanged.
  - `true`: launch receives `{ headless: true, chromiumSandbox: true }` exactly
    once; print options/HTML/wait behavior match the same call without it;
    engine bytes are returned as the same view; browser closes.
  - Composition: `true` plus `format`, `header`, `pageNumbers`, `title`,
    `timeoutMs` and every landed sibling print option (paper, custom footer,
    tagged PDF as landed) yields the same print options/timeouts as without
    sandbox and only the launch option differs; the CLI-only PDF size warning
    remains a post-write behavior, not a `renderPdf` option, and is tested
    separately at CLI level.
  - Invalid `chromiumSandbox` types reject naming `chromiumSandbox` before
    launch (assert launch not called).
  - Launch failure with `true` (simulated root error, e.g. "Running as root
    without --no-sandbox is not supported") rejects with the sandbox guidance
    naming non-root, Linux sandbox support (user namespaces/verified
    mechanism), container and omit option; launch call count is exactly 1 and
    every call has `chromiumSandbox: true` (no fallback); `newPage`/`page.pdf`
    not called. Missing `playwright-core` rejects before launch with install
    guidance and launch not called; a missing-browser error thrown by the
    single sandboxed launch maps to install guidance with launch called once
    with `chromiumSandbox: true` and no retry/fallback. A post-launch failure
    (`newPage`, `setContent`, `pdf`, timeout) rejects with the existing
    error/timeout message, closes the browser and does not relaunch.
- **CLI unit tests (`test/cli/pdf-sandbox-cli.test.ts`, mocked `renderPdf`,
  never launches a browser):** plan field absent by default / `true` with the
  flag; value forms and missing `--pdf` across the output surfaces exit 2
  before reads/writes, broken-input and existing-`--out` precedence, empty
  `--pdf '' --pdf-sandbox`; `--capabilities` byte-identical and rejects
  `--capabilities --pdf-sandbox`; help lists the flag and `--help`/`--version`
  precedence; forwarding matrix (no key when absent even with other options;
  `{ chromiumSandbox: true }` alone and combined with format/header/page
  numbers/timeout/title/locale); mocked sandbox error yields exit 1,
  `tolkira: Cannot render PDF for <path>: <guidance>` stderr, report kept,
  later outputs/stdout skipped, no partial/temp PDF; report/email/JSON/CI/
  history/manifest/index bytes unchanged by the flag.
- **Docs guards (`test/docs/pdf-sandbox-docs.test.ts`):** help line; mandatory
  updates across every canonical current-doc surface listed in D3 (packaged
  docs noted; exact new-claim assertions cover all except `GLOSSARY.md`, which
  is stale-list/term-checked only); stale-list scan over all those surfaces
  (including `docs/CI.md`, `docs/COMPATIBILITY.md` and `GLOSSARY.md`) for open
  B-029 / "not OS-sandboxed" / "no opt-in OS sandbox" / "custom paper
  unsupported" / "no custom paper" / "no custom footer" / "only deviations"
  claims, excluding historical `docs/CHANGELOG.md` sections and
  `docs/research/**`; capabilities byte/SHA unchanged and free of the new flag.
  Existing S17/S18 docs tests and `test/cli/capabilities.test.ts` pins stay
  unchanged; `test/cli/cli-equivalence.test.ts` pins both `--help` and bare
  usage to the same measured changed bytes/SHA and leaves `--version`
  unchanged; update only stale assertions, never weaken guards.
- **E2E:** existing Chromium-only `test/e2e/pdf.spec.ts` matrix and default PDF
  smoke run unchanged (default no-sandbox path). Add a Chromium sandbox smoke
  (for example `test/e2e/pdf-sandbox.spec.ts` or an env-gated case using the
  existing `writePdf` helper) that is skipped by default unless
  `TOLKIRA_PDF_SANDBOX_E2E=1` so unsupported Linux CI runners do not make the
  normal browser gate fail, and that skips non-Chromium projects
  (`browserName !== 'chromium'`) even when enabled because the PDF engine is
  Chromium-only. The verification task runs it with the gate set on a
  supported host (Windows/macOS local smoke and the required non-root Linux
  run). It asserts a valid PDF (`%PDF`, A4/Letter box, archive text/images as
  applicable), exit 0, other outputs unchanged and no temporary files. A Linux
  root/sandbox-restricted negative check (manual command or env-gated test
  where reproducible) asserts exit 1, guidance stderr, report kept, no partial
  PDF and no fallback.
- **Required non-root Linux proof:** on a pinned non-root Linux host or
  container with the project's `playwright-core` `1.66.1` and Chromium
  headless shell, run `--pdf --pdf-sandbox` (and/or the gated e2e) as a
  non-root user with working Linux sandbox support (for example unprivileged
  user namespaces, or another verified host-supported mechanism; SUID-helper
  wording stays provisional until proven). Record: host/container image and
  OS/kernel, non-root uid, user-namespace or verified mechanism setup,
  container/seccomp note, Node, `playwright-core` and Chromium versions, exact
  command, exit code, PDF validity and unchanged outputs. Prove the sandbox is
  active, not merely requested: capture evidence that Chromium is not running
  with `--no-sandbox` (for example inspect `/proc/<pid>/cmdline` for the
  headless shell during a render) and/or renderer isolation/seccomp evidence
  (`/proc/<pid>/status` `Seccomp: 2`), plus the negative control: the same
  `--pdf-sandbox` run as root or with sandbox privileges removed must fail with
  the clear guidance and no partial PDF (reproduce where possible; if no such
  environment is available record why and rely on the mocked failure test).
  Windows/macOS behavior is recorded as above (Windows probe/rerun; macOS
  smoke if a host is available, otherwise an explicit not-run note) and is
  supplementary, never a substitute for the Linux run. If the pinned headless
  shell cannot run sandboxed on an available supported Linux host, stop and
  report a blocker instead of weakening the contract, silently falling back or
  claiming unsupported success.
- **DROP-IN impact:** PDF launch code changes, so run the required host rows
  from `docs/DROP-IN-VALIDATION.md` before handover; a written exception is
  permitted only for a red host with explicit maintainer approval per the
  protocol. Compare default `--pdf` output shape/page count/images/insets/text
  with the previous baseline, optionally run `--pdf-sandbox` on a supported
  host (Windows is proven above), record host pins/results in change evidence
  and the DROP-IN host status, and commit no host artifacts, screenshots or
  local paths.
- **CI policy:** no new workflow job is required by this spec. If a repository
  Linux CI runner is proven to support the non-root sandbox without widening
  privileges or weakening the job, the coordinator may add a focused gated
  check; otherwise the recorded host/container evidence is the required proof
  (and the 0.11.0 release host matrix re-runs it). Do not add privileged
  containers or `SYS_ADMIN` to CI just to make the check pass.

### D5 - Byte scope, parity and guarded re-pin rules

Measure everything against the pre-change tree at implementation start after
the already-landed earlier 0.11.0 siblings (`pdf-paper-size`, `pdf-footer-text`
and `pdf-size-warning` per the canonical order in D6; the current 0.10.0 values
quoted in this design are indicative only and must not be copied as normative
literals). Re-check the measured baseline and pins at pre-implementation and
pre-archive rebase (D6):

| Surface | Expected change | Handling |
| --- | --- | --- |
| `dist/pdf.d.ts` / declaration manifest | `chromiumSandbox?: boolean` added; `declarationCount` unchanged; manifest hash changes | Record measured hashes; guarded `parity:update`; update parity pins and any declared-surface test |
| `dist/cli.js`, `dist/index.js` bundles | Small size increase from option validation/guidance/help; within existing bundle ceilings | Re-pin measured `preChangeBytes`/`ceilingBytes` via guarded parity update; no cap loosened |
| `--help` and bare usage output | One new `--pdf-sandbox` line changes both; `cli-equivalence` pins `--help` and bare usage to the same bytes/SHA | Re-pin both pins in `test/cli/cli-equivalence.test.ts` to the same measured bytes/SHA; `--version` stays unchanged |
| `--capabilities` | None: schema 1 byte-identical, no new field/string | Keep `test/cli/capabilities.test.ts`, S17/S18 docs pins and new docs guard equal to measured baseline; `--capabilities --pdf-sandbox` exits 2 |
| Report HTML, summary JSON, CI, email, history, manifest, index, client/CSS/catalog assets | None | Verify byte-identical to measured pre-change baseline; no report pin re-pin |
| Default PDF launch/print options/bytes | None for flag/option absent/false | Unit launch/print assertions unchanged; default Chromium PDF e2e unchanged; no PDF byte pin change |
| Public declaration hashes (`dist/index.d.ts`, compat d.ts/d.cts) | Expected unchanged (type lives in `pdf.d.ts`; `index.d.ts` re-export text unchanged); measure | If measured changed, inspect cause before updating; otherwise keep equal to baseline |
| `distEntries` / `tarballEntries` counts, dependencies | No new dist, tarball or package entry and no new runtime/dev dependency; enumerated test files (`test/pdf/pdf-sandbox.test.ts`, `test/cli/pdf-sandbox-cli.test.ts`, `test/docs/pdf-sandbox-docs.test.ts`, gated Chromium sandbox e2e) are permitted | Verify counts equal baseline; `package.json`/lockfile/third-party notices untouched; packaged docs content changes do not alter entry counts |

Guarded re-pin sequence: record measured baseline; implement, `npm run build`;
record pre-update declaration/public/report hashes and counts; run
`npm run parity:update -- "--baseline=<coordinator-approved 0.11.0 baseline label>"` (via `npm run`,
never the script directly on Windows; keep existing required baseline tokens
such as `2b57000`/`0.9.0` that the parity test expects); inspect the diff and
ensure only measured declaration/manifest/bundle/baseline changes appear;
update `test/tooling/build-parity.test.ts`, `test/tooling/report-surfaces.test.ts`
only if `dist/index.d.ts` changed, and `test/report/display-uri-hardening-s9.test.ts`
only for measured manifest/bundle changes; re-run focused parity tests and
record every diff cause in change evidence. No pin is dropped, skipped or
loosened.

### D6 - 0.11.0 sibling order, single-writer and rebase rules

- **Canonical order:** implementation and archive order for the six 0.11.0
  PDF-delivery changes is `pdf-paper-size` -> `pdf-footer-text` ->
  `pdf-size-warning` -> `pdf-os-sandbox` (this change) -> `tagged-pdf` ->
  `email-default-wrap`. Never concurrent; all pin-changing changes are
  sequential.
- **Single writer:** shared files have one writer at a time: `src/pdf.ts`,
  `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`,
  `test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/
  display-uri/report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
  help/docs surfaces.
- **Pre-implementation rebase:** before writing code, rebase this change's
  MODIFIED requirement blocks (`Keep the PDF A4 and header-free`,
  `Keep the PDF API small`, `Expose renderPdf`, `Keep default outputs and
  opt-in boundaries`/opt-in flag inventory), docs/help text, tests and parity
  pins on the already-landed siblings (`pdf-paper-size`, `pdf-footer-text`,
  `pdf-size-warning`). Preserve every landed sibling option/behavior/status
  (for example `paper`, `footer`, the CLI-only PDF size-warning post-write
  behavior and their docs/backlog resolutions),
  include `--pdf-sandbox` in the additive CLI opt-in inventory alongside
  landed sibling flags, extend the execute-time option guard and forwarding to
  landed sibling options, and remove stale "custom paper unsupported"/"only
  deviations" and closed-option-list wording. Additive wording SHALL NOT drop
  upcoming `tagged-pdf` or other sibling options.
- **Pre-archive rebase:** before archive, re-check against every landed sibling
  in canonical order (or any sibling that landed earlier), re-run the rebase of
  MODIFIED blocks, docs/help and parity pins from the latest baseline,
  preserve all landed sibling options/statuses and docs/backlog resolutions,
  and never archive a delta that drops a landed sibling option. Record the
  rebase in `baseline-evidence.md`/`gate-evidence.md` and re-validate strict.

## Risks and hard parts

- **Linux sandbox proof is the hard part.** Windows evidence and mocked tests
  do not prove Linux host sandbox behavior of the Playwright headless shell. A
  Linux container may lack userns privileges (or have AppArmor/rootless
  restrictions), and CI runners vary. SUID-helper wording stays provisional
  until that proof; do not document it as available before then. The
  implementation must produce the recorded non-root Linux proof (or
  block/report), not infer success from the flag being passed. The contract
  deliberately fails clearly and never falls back, so a host without
  privileges stays honest.
- **No-fallback testability:** the strongest local check is the mocked
  single-launch assertion plus the negative control on a real unsupported
  environment where reproducible. E2E default smoke stays on the default path;
  gating the sandbox e2e avoids turning an unsupported Linux runner into a
  false failure while keeping evidence explicit and required.
- **Error wording and leakage:** raw Chromium errors can include the command
  line and local paths; the sandbox failure uses fixed guidance, keeps raw
  detail only as `cause`, and stays under the CLI's existing 500-character
  one-line cap. Missing `playwright-core` fails before launch; a missing
  Chromium browser is detected by the single sandboxed launch and its install
  guidance must win over sandbox guidance (no retry/fallback), so users are not
  sent to privilege troubleshooting for an install problem.
- **Docs overpromise risk:** the sandbox is defense-in-depth, not a replacement
  for container/VM isolation of untrusted attachments; root/containers may
  still fail; Windows/macOS behavior differs. Docs and tests must state this
  precisely and remove the open-B-029 wording without claiming the default
  became sandboxed.
- **Baseline drift from siblings:** 0.11.0 changes are sequential but later
  changes may shift declarations, bundles, help, docs and parity pins. Always
  rebase and measure the baseline at implementation start and again before
  archive (D6); never use 0.10.0 literals or pre-sibling pins as fixed
  expectations, and never drop a landed sibling option/status.
- **Headless shell vs full Chromium:** the peer and install route use the
  Chromium headless shell. If the headless shell cannot run the OS sandbox on a
  supported Linux host while full Chromium can, that is a product/scope
  blocker to report (possible follow-up: browser channel option), outside this
  change; no silent fallback or misleading docs.

## Alternatives considered

- **Enable the sandbox by default / auto-detect or auto-enable a capable
  host:** rejected. It breaks root/container CI and makes PDF security
  host-dependent and non-deterministic; existing users would see behavior
  changes. Explicit opt-in preserves the default and lets a security-conscious
  host choose it. There is no silent fallback in either direction.
- **Silent fallback from sandboxed to no-sandbox on launch failure:** rejected.
  A user who asked for the sandbox would believe the render was sandboxed when
  it was not. Clear failure with actionable guidance is the contract.
- **Pre-flight root/privilege probing and custom seccomp/userns setup:**
  rejected. Platform-specific detection is brittle inside containers and would
  duplicate Chromium's own sandbox checks; provisioning SUID helpers, userns
  or container profiles is host/runtime tooling outside Tolkira. Let Chromium
  attempt the sandbox and map its failure.
- **Tristate flag (`auto|on|off`) or environment variable:** rejected as
  unnecessary surface; a boolean opt-in matches `--pdf-header`/
  `--pdf-page-numbers` and the API `chromiumSandbox` boolean.
- **Always pass `chromiumSandbox: false` in the launch object:** rejected as
  unnecessary churn; Playwright's default is false and omitting the key keeps
  the exact pre-change launch config and unit expectations byte-identical.
- **Expose the sandbox in `--capabilities` or bump schema:** rejected. Schema 1
  stays byte-identical by precedent (0.10.0 and S17/S18 modifier flags); the
  flag is in help, docs and tests.
- **New dependency (e.g. Puppeteer sandbox tooling or a wrapper):** rejected.
  Playwright already exposes `chromiumSandbox` in the supported peer range;
  adding a dependency requires maintainer approval and buys nothing.

## Verification plan

- Focused unit/CLI/docs tests: `npx vitest run test/pdf test/cli/pdf-sandbox-cli.test.ts test/docs/pdf-sandbox-docs.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/cli/capabilities.test.ts test/cli/cli-equivalence.test.ts`.
- Default browser gate: `npm run test:e2e` across Chromium/Firefox/WebKit and
  the existing viewports, with `test/e2e/pdf.spec.ts` unchanged (Chromium-only
  PDF tests skip on other engines as today); gated sandbox e2e run separately
  with `TOLKIRA_PDF_SANDBOX_E2E=1` on supported hosts and skips non-Chromium
  projects even when enabled.
- Non-root Linux proof and root/unsupported negative control recorded in
  `openspec/changes/pdf-os-sandbox/sandbox-evidence.md` with host pins, exact
  commands, proof of active sandbox and results; Windows/macOS notes included.
- DROP-IN PDF host rows per `docs/DROP-IN-VALIDATION.md` recorded in change
  evidence/DROP-IN page; a written exception is permitted only for a red host
  with explicit maintainer approval.
- Pre-implementation and pre-archive sibling rebase per D6 recorded in
  `baseline-evidence.md`/`gate-evidence.md` before code and before archive.
- Gates: `npm run hygiene`, `npm run check`, `npm run test:e2e`,
  `npm run package:check`; guarded parity re-pin; `openspec validate
  pdf-os-sandbox --strict` zero warnings.
- Reviews: PIR + DXR before code; blind SCR, CR, DAR, STR plus triggered SEC
  (sandbox/no-fallback/error text/security docs), PCA (only if bundle/launch
  review is triggered; record not-triggered reason otherwise) and CMP
  (user-facing PDF parity/vision); a separate fixer resolves blockers.
