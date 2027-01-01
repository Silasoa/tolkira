# Review evidence — pdf-paper-size (B-030)

Date: 2027-01-01. Change `pdf-paper-size`, backlog **B-030** (closed issue
#13 provenance). Branch `main`, base `b83db13` (proposal). Blind review batch
ran over the contract and implementation diff `b83db13..e739900`; review docs
fixer `c4e6d5a`; post-review gate rerun `894a72b`; final review-evidence and
handover commit on top of `894a72b`. No model names in files.

## Review inputs and outcome

Parallel blind reviewers received only the spec/design/tasks contract and the
diff (`b83db13..e739900`), never the implementer's self-report. Triggered set:
SCR, CR, DAR, STR, SEC, PCA, CMP. UXR and ILA were recorded as not triggered.

| Reviewer | Verdict | Blockers | Notes |
| --- | --- | ---: | --- |
| SCR — Spec-Compliance | **PASS** | 0 | Docs `docs/CI.md` omitted `--pdf-paper` and `docs/PDF.md` composition omitted paper (fixed in `c4e6d5a`); test-hardening ideas accepted (symmetric inherited-width/own-height API row, some valid boundaries tested via `planCli` not `runCli`→`renderPdf`, paper-only output dir only-run.pdf assertion, `preferCSSPageSize` override test, over-broad docs-test prose windows). |
| CR — Code Review | **PASS** | 0 | Text-based parse-time special case `detail.includes('--pdf-paper')` in `src/cli/options.ts`; unpinned `--pdf-format requires --pdf` precedence vs conflict when `--pdf` is absent; redundant `PaperPdfOptions`/`PaperPlan` aliases; redundant docs parenthetical (fixed in `c4e6d5a`). |
| DAR — Documentation & Agent-Readability | **FAIL** → rerun **PASS** | 2 | `docs/PDF.md:106-107` and `DESIGN.md:412` still called browser print the landscape route despite landscape-shaped `--pdf-paper`. Other notes: `docs/AGENT-INTERFACE.md` redundant parenthetical, `docs/PDF.md` "in this slice", `docs/DROP-IN-VALIDATION.md` "rows 1–5" with six numbers, `host-evidence.md` preset citation/browser-print wording/competitor version labels, `evidence.md`/`red-run.md` stale line/commit attribution. |
| STR — Structure/Test-Health | **PASS** | 0 | `test/e2e/helpers.ts` 515 lines (extract PDF helpers if next sibling grows it); `test/cli/pdf-paper-cli.test.ts` 791/800 soft; `src/cli/options.ts` text sniffing; source-regex interface check; redundant aliases; coverage gaps noted above. |
| SEC — Security | **PASS** | 0 | Getter TOCTOU re-read in validation/mapping trusted in-process only (Playwright re-parses mm strings); `oneLine` lacks U+2028/U+2029; optional error-reflection length cap; missing getter/U+2028 tests. No URL/date/path leak, no network or dependency change. |
| PCA — Performance/Complexity | **PASS** | 0 | Bundle deltas +0.450 % / +0.207 % under the 2 % stop, ceilings `floor(×1.02)`, linear regex <2 ms on 1e6 chars. Notes: `docs/PDF.md` narrow-paper page-count/volume + `--pdf-timeout` sentence (added in `c4e6d5a`); 5000 mm unit-only; built CLI used rather than packed tarball. |
| CMP — Competitor/Parity | **PASS** | 0 | No built-in PDF in official formatter/MCHR/Allure/legacy; Playwright `page.pdf` reference. Notes fixed in `c4e6d5a`: `host-evidence.md` preset citation/versions/browser-print wording, `docs/AGENT-INTERFACE.md` redundant parenthetical, `docs/CI.md` flag, `docs/PDF.md` landscape pointer. No durable follow-up. |

**UXR not triggered:** no report shell/CSS/mobile UI change; narrow custom
paper is a documented print/delivery limit (`design.md` D2, e2e/`red-run.md`,
`docs/PDF.md`, `gate-evidence.md`).

**ILA not triggered:** no UI/catalog/localized string change.

## Review fix round (`c4e6d5a`)

The DAR FAIL spawned a separate fixer worker (not the implementer of record).
Fixer `c4e6d5a` (`docs(pdf): resolve custom-paper review contradictions and
doc gaps (B-030)`) changed 8 docs/evidence files, +29/-18: `DESIGN.md`,
`docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/DROP-IN-VALIDATION.md`,
`docs/PDF.md`, `openspec/changes/pdf-paper-size/{evidence,host-evidence,
red-run}.md`. No `src/`, `test/`, fixtures or pins changed. Docs tests: **19
files / 127 tests passed**; `npm run hygiene` ok. DAR re-review: **PASS**; all
blockers resolved. The post-review gate rerun on `894a72b` (after `c4e6d5a`)
was green: hygiene, check (231 files / 4,674 passed / 64 skipped), e2e (948
tests, 918 passed / 30 skipped across Chromium/Firefox/WebKit),
`package:check` (106 tarball entries), test/docs (127 passed) — no retries or
incidents (details in `gate-evidence.md`).

## Fix rounds timeline

- `ef28b87` — lint fix: `isRecord` guard in `src/pdf.ts`, unnecessary test
  casts removed.
- `667598d` — formatting fix: wrap `parsePdfPaper` regex in `src/cli/args.ts`.
- `fe66336` — bundle re-pin after lint fix: measured 513,982/524,261 and
  439,792/448,587; declaration manifest unchanged.
- `3e8de19` — full local gate green (task 5.1 evidence, `gate-evidence.md`).
- `e739900` — host validation and CMP parity evidence (task 5.2,
  `host-evidence.md`, `docs/DROP-IN-VALIDATION.md`). This is the last code/docs
  state reviewed in the blind batch (`b83db13..e739900`).
- `c4e6d5a` — DAR review fixer round (8 docs/evidence files).
- `894a72b` — post-review gate rerun recorded in `gate-evidence.md`.
- Final docs commit — this `review-evidence.md`, `handover-evidence.md`,
  `tasks.md` ticks 5.3/5.4 and the `docs/BACKLOG.md` accepted-notes record.

## Accepted non-blocking findings (written reasons and triggers)

Recorded in `docs/BACKLOG.md` under "Review follow-ups (2027-01-01)" as the
`pdf-paper-size (B-030)` bullet. No finding was discarded silently; durable
items are trigger-gated.

- **Getter TOCTOU re-read in validation/mapping:** in-process only, not a
  privilege boundary because Playwright re-parses the validated mm strings;
  revisit only if API option objects from untrusted callers appear.
- **`oneLine` lacks U+2028/U+2029:** existing helper behavior; trigger if
  terminal-escape or single-line requirements expand.
- **Optional error-reflection length cap:** follows existing
  `parsePdfFormat`/`parseHistoryLimit`; trigger a new validation policy.
- **Redundant `PaperPdfOptions`/`PaperPlan` aliases:** harmless; clean up if
  the files are touched.
- **Coverage gaps (symmetric inherited-width/own-height row, some valid
  boundaries via `planCli` not `runCli`→`renderPdf`, paper-only output dir
  only-run.pdf assertion, `preferCSSPageSize` override, getter/U+2028 tests):**
  existing contract coverage retained; add when next touching PDF tests or a
  regression escapes.
- **`test/e2e/helpers.ts` 515 lines (under 600 hard):** extract PDF helpers
  before the next PDF sibling grows it.
- **5000 mm upper bound unit-only:** deliberate per design D2; add a render
  test if an upper-bound issue is reported.
- **Built CLI host rows, not packed tarball:** packed host matrix belongs to
  0.11.0 release preparation.
- **Text-sniffing special case in `options.ts`:** make structural if the
  `parseArgs` error contract changes.
- **Unpinned requires-vs-conflict precedence when `--pdf` is absent:** pin if
  a user reports it.
- **Broad docs-test prose windows:** tighten if stale docs slip through.

## Trigger assessment and final status

SCR, CR, STR, SEC, PCA, CMP **PASS** in the parallel batch; DAR **FAIL** → fixed
by `c4e6d5a` → re-review **PASS**. UXR and ILA not triggered with reasons
above. No open blocker remains; every non-blocking note is accepted with a
written reason and trigger in `docs/BACKLOG.md`. Post-review gate rerun
`894a72b` green; handover verification recorded in `handover-evidence.md`.
