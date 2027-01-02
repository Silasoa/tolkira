# TDD-Red run — pdf-size-warning (B-028)

Date: 2027-01-01. Branch `main`, starting HEAD `3f60726` (clean tree before
this Red run). Change `pdf-size-warning` (backlog **B-028**, issue #50).
Specs approved 2027-01-01; tasks 1.1–2.1 complete; landed siblings
`pdf-paper-size` and `pdf-footer-text` preserved. Tests only: no production
code, docs, scripts, package or existing test assertions changed.

## Commands and results

| Command | Result |
| --- | --- |
| `npx vitest run test/cli/pdf-size-warning.test.ts` | **8 failed \| 6 passed (14 tests)**, file failed |
| `npx vitest run test/pdf/pdf-size-warning-api.test.ts` | **3 passed (3 tests)**; baseline regression guard, not RED |
| `npx vitest run test/cli/pdf-size-warning-order.test.ts` | **5 failed \| 3 passed (8 tests)**, file failed |
| `npx vitest run test/docs/pdf-size-warning-docs.test.ts` | **8 failed \| 0 passed (8 tests)**, file failed |
| `npx vitest run test/cli/pdf-size-warning.test.ts test/pdf/pdf-size-warning-api.test.ts test/cli/pdf-size-warning-order.test.ts test/docs/pdf-size-warning-docs.test.ts` | **3 failed files \| 1 passed file; 21 failed \| 12 passed (33 tests)** |
| `npx tsc --noEmit` | exit 0 (no type/setup errors) |
| `npx vitest run test/cli/cli-execute.test.ts test/cli/cli-size-warning.test.ts test/cli/cli-pdf.test.ts test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts test/pdf/pdf.test.ts test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/agent-interface-docs.test.ts test/report/display-uri-hardening-s9.test.ts` | **12 passed files; 528 passed \| 1 skipped (529 tests)** |
| `npx oxfmt --check test/cli/pdf-size-warning.test.ts test/cli/pdf-size-warning-order.test.ts test/pdf/pdf-size-warning-api.test.ts test/docs/pdf-size-warning-docs.test.ts` | exit 0 |

## Failure reasons per new test file

- `test/cli/pdf-size-warning.test.ts` (RED): 8 failing tests expect the new
  PDF size warning line at the exact boundary (`--max-size 1` with
  1,048,577 bytes), the 2 MiB + 1 byte display, the 10 MB default (11 MiB),
  warning-run vs quiet-run byte/stdout invariance (including `--locale de`),
  CI Markdown stdout invariance, `--fail-on` exit 3 with warning, PDF-only
  both warnings, and HTML-below/PDF-above only PDF warning. Baseline stderr
  is empty or omits `tolkira: warning: PDF is ...` because the CLI never
  measures the written PDF. The 6 passing tests are baseline guards: no
  warning without `--pdf`, render rejection/PDF write failure exit 1 without
  a warning or partial PDF, invalid `--max-size` exit 2 before reads/writes,
  unknown `--pdf-max-size`/`--pdf-size` flag rejection, and unchanged
  capabilities/rejection.
- `test/pdf/pdf-size-warning-api.test.ts` (PASS, recorded separately as
  required): fake-engine `renderPdf(html, options)` returns exact fixed bytes,
  makes no stdout/stderr/fs-write calls, emits no warning, keeps the exact
  seven existing `PdfOptions` keys, `src/pdf.ts` free of warning/IO symbols,
  and the `dist/pdf.d.ts` / declaration manifest baseline hashes unchanged.
  It guards against API drift during implementation.
- `test/cli/pdf-size-warning-order.test.ts` (RED): 5 failing tests expect the
  PDF warning in `executePlan`'s post-write block after the report HTML warning
  and before the skipped-attachment warning, then before `--ci-out`, index,
  manifest and stdout; HTML-below/PDF-above emits only the PDF warning; later
  `--ci-out`/index/manifest failures happen after the emitted PDF warning.
  Baseline omits that line. The 3 passing tests are baseline guards: PDF at
  threshold silent, and email/history write failure suppressing the warning
  (passing at baseline only because no warning exists yet; they protect the
  GREEN ordering).
- `test/docs/pdf-size-warning-docs.test.ts` (RED): all 8 tests fail because
  docs are still at baseline: `--help` lacks the PDF wording, AGENT-INTERFACE
  lacks shared `reportWarnMb` prose/PDF section/row/limits, `docs/PDF.md`
  lacks the full contract (`--max-size`, exact warning copy, rounding example,
  ordering/suppression, invariants, API silence), LIMITATIONS/PRODUCT/
  ARCHITECTURE/I18N/README/llms/docs map/snippet/glossary/DESIGN/ADR/BACKLOG/
  CHANGELOG lack the new per-document facts, and the stale-claim scan hits
  the baseline HTML-only/no-cap/B-028 claims.

## Test defects found and corrected

1. API guard's source regex `/PDF is /i` matched the existing comment "a PDF is
   requested" in `src/pdf.ts`; removed that over-broad alternative (not a
   production issue).
2. Order test asserted a `pdf-render` event after `mockResolvedValue`
   replaced the default event-pushing mock implementation; changed to assert
   `renderPdf` was called once.
3. CLI unknown-flag loop initially tested `--pdf-max-size=5` twice; corrected
   to test both `--pdf-max-size 5` and `--pdf-max-size=5`, plus `--pdf-size 5`.
4. Docs test removed an accidental invalid assertion fragment and unused
   helper/constant, widened context windows, and broadened intended-wording
   regexes (strict/rounding/quiet negation) without weakening any spec fact.

## Invariants checked

- No production code (`src/**`, `scripts/**`, `package.json`, etc.), docs,
  sibling changes or `openspec/specs/**` edited.
- No existing test assertion weakened, skipped or deleted; existing doc guards
  untouched and green in the focused batch.
- `test/cli/cli-execute.test.ts` stays at 1,503 lines (allowlist ceiling), so
  task 2.3's focused `executePlan` cases live in the new
  `test/cli/pdf-size-warning-order.test.ts`.
- `test/report/display-uri-hardening-s9.test.ts` stays at 2,069 lines and the
  allowlist is untouched.
- No new e2e spec file; existing PDF e2e specs were not modified or run in
  this Red step.
- New test files are within size-ratchet soft budgets (502, 590, 216 and 676
  lines respectively).
- Changes left uncommitted in the working tree: four new test files, this
  `red-run.md` and tasks `2.2`–`2.5` ticks.
