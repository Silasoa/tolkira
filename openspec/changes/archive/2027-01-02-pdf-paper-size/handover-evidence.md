# Handover evidence — pdf-paper-size (B-030)

Date: 2027-01-01. Task 5.4 final contract verification and handover. Branch
`main`, HEAD before this evidence commit `894a72b`
(`docs(pdf): record post-review gate rerun (B-030)`), clean tracked tree. This
handover commit adds `review-evidence.md`, `handover-evidence.md`, the
`tasks.md` ticks 5.3/5.4 and the accepted-notes section in `docs/BACKLOG.md`;
no production code, tests, pins, specs or sibling folders. No model names or
trailers.

## Contract validation

- `openspec validate pdf-paper-size --strict`: exit 0,
  `Change 'pdf-paper-size' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, **10 passed / 0 failed**; only the 16
  pre-existing long-requirement (>500 characters) warnings on unchanged main
  specs (`cli-api` 4, `compatibility` 1, `input-formats` 3, `report-rendering`
  8). No new warning or failure; `openspec/specs/**` untouched.

## Gate and hygiene

- `npm run hygiene`: exit 0 (recorded post-review state `894a72b`; after this
  docs-only commit re-run green).
- `git diff --check`: exit 0, clean.
- Post-review gate rerun on `894a72b` (`gate-evidence.md`): `npm run check`
  exit 0 (231 test files, **4,674 passed / 64 skipped**), `npm run test:e2e`
  exit 0 (**948 tests, 918 passed / 30 skipped** across Chromium, Firefox and
  WebKit), `npm run package:check` exit 0 (tarball **106 entries**),
  `npx vitest run test/docs` **19 files / 127 passed**; no retries or
  incidents. No code, tests, pins, assets or fixtures changed since the green
  gate `3e8de19`, so those measurements remain valid.
- `npx vitest run test/docs` re-run after the BACKLOG edit: green (127 tests).

## Scope and invariant verification

- `git diff --name-only b83db13..894a72b` (reviewed state) contains only:
  implementation `src/pdf.ts`, `src/cli.ts` and `src/cli/{args,execute,
  options,plan}.ts`; tests `test/pdf/pdf-paper.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`, `test/cli/capabilities.test.ts`,
  `test/cli/cli-equivalence.test.ts`, `test/e2e/helpers.ts`,
  `test/e2e/pdf-paper.spec.ts`, `test/docs/pdf-paper-docs.test.ts`,
  `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts`; fixture
  `test/fixtures/build/parity.json`; current-state docs plus
  `docs/DROP-IN-VALIDATION.md`; and `openspec/changes/pdf-paper-size/**`.
- No `openspec/specs/**`, `openspec/changes/<sibling>/**`
  (`pdf-footer-text`, `pdf-size-warning`, `pdf-os-sandbox`, `tagged-pdf`,
  `email-default-wrap`), `package.json`, `package-lock.json`,
  `THIRD-PARTY-NOTICES.md`, `scripts/size-ratchet-allowlist.json` or
  `docs/CHANGELOG.md` change: `git diff --exit-code b83db13..894a72b` on those
  paths is empty; final commit adds only the four evidence/tick files and
  BACKLOG section.
- `test/report/display-uri-hardening-s9.test.ts` is exactly **2,069 lines**
  (`overLimit` 2069/2069, allowlist untouched).
- Baseline invariants held: `--capabilities` **1,464 B** /
  `fa405b04…` equal to baseline and free of `paper`/`pdfPaper`; `--version`
  7 B equal to baseline; `--help`/bare usage intentionally re-pinned
  **3,823 B** / `eb50e0dd…` with `--pdf-paper` immediately after
  `--pdf-format`; `dist/index.d.ts` 1,684 B / `1a222efa…` and both compat
  declarations unchanged; parity report `eba3e404…` unchanged; default
  report/summary/email/CI/history/index/manifest pins unchanged; default A4
  and Letter MediaBoxes match baseline; `report-surfaces.test.ts` untouched.
- Canonical six-change order and single-writer rules held: `pdf-paper-size`
  is first and no sibling landed or was edited (`openspec/changes` shows the
  five sibling folders unchanged and only this change folder modified). No
  rebase needed before handover/archive.
- Task list: all tasks `1.1`–`5.4` are `[x]` (5.3 and 5.4 ticked by this
  commit). Evidence files present: `baseline-evidence.md`, `red-run.md`,
  `evidence.md`, `gate-evidence.md`, `host-evidence.md`,
  `pir-dxr-evidence.md`, `review-evidence.md`, `handover-evidence.md`.
- B-030 resolved entry exists in `docs/BACKLOG.md` with the evidence link;
  accepted non-blocking review notes are recorded in the new "Review
  follow-ups (2027-01-01)" section. No finding is dropped silently.

## Archive and release-pending items

- Archive happens only at 0.11.0 release closeout: move the `docs/BACKLOG.md`
  resolved link to the archive path, archive the change and sync the spec
  delta into main specs then — **never edit main specs now**. No release,
  version bump, tag, stage, push or archive is part of this change.
- The 0.11.0 release (and any sibling PDF-delivery change) requires explicit
  per-version user approval. The packed-tarball five-row host matrix belongs
  to release preparation; this change validated the built CLI host rows only.

## Commit chain

- `8e5deb9` — baseline/approval evidence
- `edf453e` — feat(pdf): add opt-in custom paper size
- `c5f1934` — docs/pins: document custom paper and re-pin help/parity
- `ef28b87` — lint fix (`isRecord`, test casts)
- `667598d` — format `parsePdfPaper` regex
- `fe66336` — bundle re-pin (513,982/524,261 and 439,792/448,587)
- `3e8de19` — gate evidence (task 5.1)
- `e739900` — host validation and CMP evidence (task 5.2)
- `c4e6d5a` — DAR review docs fixer round
- `894a72b` — post-review gate rerun
- final commit (`docs(pdf): record review evidence and finalize handover
  (B-030)`) — review/handover evidence, task 5.3/5.4 ticks, BACKLOG notes

Final measured facts: `dist/cli.js` **513,982 / 524,261** (`+0.450 %`),
`dist/index.js` **439,792 / 448,587** (`+0.207 %`), ceilings
`floor(preChangeBytes × 1.02)`; `--help` **3,823 B**; `--capabilities`
**1,464 B** baseline; declaration/manifest/tarball counts **83/90/106**;
tarball **106 entries**; no new dependency, no package or lockfile change.

## Post-push CI evidence (2027-01-01)

`main` pushed `b83db13..64cd87d` to `origin/main` on 2027-01-01. All Actions
workflows on `64cd87d15733f22a0e9f649114988150828dd7f8` completed **success**:

- CI run `53080722014`: every job success (`changes`, `check (22)`,
  `check (24)`, `check (26)`, `check-windows`, `e2e (chromium)`,
  `e2e (firefox)`, `e2e (webkit)`, `e2e-macos`, `hygiene`, `package`,
  `workflows`).
- Container smoke `53080722053`: success.
- CodeQL `53080722066`: success (no new alerts; expected open Scorecard
  findings unchanged).
- Scorecard `53080722025`: success.

Workers did not push, tag, archive, stage, publish or open/close an issue.
The change folder remains unarchived until the 0.11.0 release closeout.
