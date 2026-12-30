# PIR and DXR review evidence

Change: `email-metadata` (backlog **B-025**, GitHub tracking issue **#48**).
Branch `main`, baseline HEAD `a86d620` (`docs: add corrected internal-seam
template wording (B-088)`).

## Task 1.1 — Tracking issue

Verified with `gh issue view 48 --repo Silasoa/tolkira --json
number,title,state,labels,url` on 2026-12-30:

- number **#48**, state `OPEN`, title `feat: add opt-in --meta metadata block to
  the email summary`
- labels: `area:cli-api`, `priority:p2`, `accepted`
- URL: https://github.com/Silasoa/tolkira/issues/48

The coordinator recorded an independent IR (Issue Review) **PASS** before
posting; the body cites B-025, the change path, the design semantics and
non-goals, and verification; no duplicate tracking issue exists.

## Task 1.2 — Pre-implementation PIR + DXR review verdicts (2026-12-28)

All 8 specs were reviewed on 2026-12-28. Verdicts before fixes:

- **PIR (Parity & Vision) — FAIL** with blockers:
  1. Stale report/asset baseline pin literals after sibling report changes.
     Resolved by measured pre-change baseline wording at implementation start;
     0.9.2 literals are historical/indicative only.
  2. CR sanitization wording conflicted with `strip-ansi-cr-fast-path` (B-098).
     Resolved: metadata sanitization strips ANSI/OSC sequences, bidi marks and
     C0/C1 controls including CR; remaining whitespace (tabs, LF, repeated
     spaces, U+2028/U+2029) collapses to single spaces and edges are trimmed;
     tests use LF/CRLF/newlines and add no lone-CR pre-fix pin.
  3. Cross-contract capabilities modifiers note. Resolved by decision D3:
     `--email-meta` is **not** enumerated in `--capabilities`; capabilities
     stays schema-1 byte-identical; `--help` and the docs own the flag.
  Non-blocking verified notes: capabilities 1,463 B / `7ae63b07...`, help
  3,467 B / `8920a6bf...`, default email pins `1a9290eb...`, `74fb89bb...`,
  `b73186e4...`; `email.metadataLabel` sorts between `email.generated` and
  `email.moreFailures`; block placement after metrics and before failed
  scenarios; no links or ambient probing; opt-in plain escaped output fits the
  privacy non-goals.
- **DXR (Developer Experience & Integration) — FAIL** with blocker: hardcoded
  0.9.2 baseline pins collided with sibling 0.10.0 changes. Resolved by
  measured-baseline wording; sequence `email-metadata` before
  `opt-in-path-redaction` before report-byte changes. Non-blocking docs
  additions `DESIGN.md` and `docs/COMPATIBILITY.md` are included in the
  contract.

The fixer applied all blockers and the blind re-review returned **PASS 8/8**
(no blockers) on 2026-12-28.

Validation at baseline HEAD `a86d620` (2026-12-30):

- `openspec validate email-metadata --strict`: exit 0, `Change
  'email-metadata' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain (not introduced by this change).

## Task 1.3 — Decisions presented and explicit maintainer spec approval

Decisions recorded in `design.md` and presented to the maintainer:

- **D1 — CLI/API contract and metadata semantics:** boolean `--email-meta`
  (no `=value` form), off by default, requires `--email`; using it without
  `--email`, with a value or with `--capabilities` exits 2 before any input read
  or output write (`--help`/`--version` precedence stays). `CliOptions`/`CliPlan`
  gain `emailMeta?: boolean` only when true; `executePlan` passes
  `includeMetadata: true` and `metadata: plan.metadata` only when enabled, so
  `--meta` alone leaves the email byte-identical while the report still renders
  metadata. `parseMetadata` is unchanged: split at first `=`, missing `=` or
  leading `=` throws `Invalid metadata entry "<entry>". Use key=value.` (exit 2
  before reads/writes), duplicate keys are last-wins, empty values allowed,
  `c=v=w` keeps `v=w`, keys/values not trimmed. `EmailOptions` gains
  `includeMetadata?: boolean` (default false) and
  `metadata?: Record<string, string>`; non-boolean `includeMetadata` throws
  naming `includeMetadata`, invalid `metadata` (null, array, non-object,
  non-string own enumerable value) throws naming `metadata` even when
  `includeMetadata` is false/undefined; entries are iterated with
  `Object.entries` (own enumerable string keys only). After sanitization empty
  keys/values are omitted; with no entries no heading/block renders and bytes
  equal the default. CLI/API parity is byte-identical for the same summary,
  options, locale and clock.
- **D2 — Rendering, sanitization, cap, escaping and placement:** one block in
  the 600 px table between the metrics section and the failed-scenarios section:
  `<tr><td style="padding:16px 24px 0"><h2 ...>${label}</h2>${rows}</td></tr>`
  with `<div ...><strong>${key}</strong>: ${value}</div>` rows; label from
  `email.metadataLabel` (`Metadata` / `Metadaten`) inserted sorted after
  `email.generated` before `email.moreFailures`. Sanitize with
  `sanitizeSingleLineText` (ANSI/OSC, bidi and C0/C1 controls including CR
  stripped; tabs, LF, CRLF/newlines, repeated spaces, U+2028/U+2029 collapse to
  single spaces; trimmed), omit empty entries, cap each key/value at 200 code
  points total with `truncateCodePoints(clean, 200)` unchanged or
  `truncateCodePoints(clean, 199) + '…'` when truncated (no split surrogate pair,
  no U+FFFD), then `escapeHtml`; values are plain text with **no links** even
  for http(s), no markup/scripts/images/attributes/controls, no ambient git/CI
  probing or network; typical 50-row email with typical metadata stays under
  100 KB (escape-heavy or many entries can exceed it, no entry-count cap).
- **D3 — Capabilities representation:** `--capabilities` stays schema 1 and
  byte-identical (no `modifiers` field, no `--email-meta` entry, expected
  1,463 B / `7ae63b07...` at baseline); `--email-meta` is an opt-in modifier
  documented by `--help` and docs, not enumerated in schema 1;
  `--capabilities --email-meta` exits 2 with the existing no-other-option
  message.
- **D4 — Intentional declaration/bundle/help pin updates on measured baseline:**
  pre-change baseline measured at implementation start; default report HTML,
  report/JSON/CI/PDF/history/manifest/index, default email pins, client/CSS
  assets and capabilities bytes/SHA stay unchanged; intentional updates are
  `dist/email.d.ts`, CLI declarations, `dist/i18n/catalogs.d.ts`, the declaration
  manifest, measured bundle sizes/ceilings under the +2% rule, and the `--help`
  / bare usage pins; parity baseline string keeps `0.9.2` and `2b57000` tokens;
  no new dependency and no schema bump.

Explicit maintainer spec approval:

- OpenChamber user card **`spec-approval-010`** on **2026-12-28**: picked
  **"Alle 8 Specs freigeben (Empfohlen)"**; the approval covers all eight 0.10.0
  contracts, including `email-metadata`.
- The approval precedes any production commit for this change: HEAD at approval
  date was docs-only work; no `email-metadata` implementation commit exists at
  baseline HEAD `a86d620` (`git log --all --grep=email-metadata --grep=#48
  --grep=B-025` returned no commits), and no production code for this change was
  touched before the Red tests below.
- Approval status: **APPROVED (2026-12-28)**.
