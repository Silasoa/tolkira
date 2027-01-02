# Review evidence - pdf-os-sandbox (B-029)

Date: 2027-01-01. Change `pdf-os-sandbox` (backlog **B-029**, issue #51).
Review base: prep HEAD `1f38c60`; implementation diff `1f38c60..ae6f358`
(implementation `596df0e`, docs/pins `dcb8b11`, lint `daff065`, host rows
`5197f0a`, Linux sandbox proof/negative control `8c60514`, gate `ae6f358`);
review-fix/status commit `34b7feb` + gate note `527d7e9`.

## Blind review batch (task 6.1)

- **Reviewers:** SCR, CR, DAR, STR (standard) plus triggered SEC (sandbox
  boundary, no fallback, error mapping/leakage, security docs claims) and CMP
  (user-facing PDF/CLI parity/vision). PCA decision: **not triggered** - the
  change adds option validation, launch-option forwarding and CLI plumbing with
  no hot-path, streaming or memory regression; bundle growth is measured within
  ceilings (+1,157 B CLI, +669 B index) and pins are re-pinned. UXR not
  triggered (no report shell/visual change); ILA not triggered (no catalog or
  localized UI change; CLI warnings/guidance stay English); PSA not triggered
  (no prompts/skills changes).
- **Round 1 at `ae6f358`:**
  - CR PASS - no blockers; notes: `design.md` quoted guidance slightly older
    wording than code (fixed in fixer round), exact string only pattern-pinned
    at API level (non-blocking), hypothetical `sandbox:false` `{}` unreachable
    through CLI (non-blocking).
  - STR PASS - no blockers; notes: two unit files over soft/under hard budgets
    (926/1,041 lines < 1,200 hard, recorded in hygiene), docs test SUID label
    stale after verified proof (fixed), loose DROP-IN docs assertion optional,
    `evidence.md` status snapshot/historical line counts (fixed).
  - SEC PASS - no blockers; verified validation/launch/no-fallback/guidance,
    CLI strict boolean/parse before reads-writes, single error line contract,
    transparent Linux proof (uid 1000, CapEff 0, unprivileged userns with
    permitting seccomp profile, Seccomp:2 active, own user/PID namespace, no
    `--no-sandbox`, no SUID claim), root negative control, capabilities
    byte-identity, no new dependencies/CI network; notes: Linux-centric
    guidance wording on Windows/macOS, `--pdf-sandbox false` parses like sibling
    booleans (no bypass), macOS expected-only.
  - CMP PASS - no blockers; no competitor PDF sandbox baseline; opt-in
    fail-closed posture matches Playwright `chromiumSandbox` default false and
    docs keep container/VM advice for untrusted attachments; notes: Linux-centric
    guidance on non-Linux, macOS unverified platform expectation optional
    caveat.
  - SCR FAIL - only stale status blockers: `tasks.md` header/1.3
    parenthetical, `proposal.md`/`design.md` 1.3-open text, `evidence.md` 5.x
    snapshot (implementation/tests/docs/pins/gate verified compliant).
  - DAR FAIL - only stale status blockers: `evidence.md` status/snapshot/wrong
    5.2 label, `tasks.md` header, `proposal.md`/`design.md`/`pir-dxr-evidence.md`
    1.3 status; notes: DROP-IN line-break word, LIMITATIONS Last verified date,
    ARCHITECTURE e2e inventory omitting `pdf-sandbox.spec.ts`.
- **Fixer round (separate fixer, not implementer):** `34b7feb` fixed status
  blockers and notes across `tasks.md`, `proposal.md`, `design.md`,
  `pir-dxr-evidence.md`, `evidence.md`, `red-run.md`, `baseline-evidence.md`,
  `test/docs/pdf-os-sandbox-docs.test.ts` (SUID assertion now requires verified
  no-SUID-helper wording while retaining no-availability guard),
  `docs/DROP-IN-VALIDATION.md` word join, `docs/LIMITATIONS.md` date,
  `docs/ARCHITECTURE.md` e2e inventory; design D2 guidance quote aligned
  exactly to `src/pdf.ts`; `docs/AGENT-INTERFACE.md` table kept because landed
  `pdf-paper` docs guard pins the exact main signature; macOS caveat left to
  sandbox-evidence not-run note; gate note `527d7e9` records post-fix
  hygiene/check green (241 files, 4,770 passed, 64 skipped) and carried-over
  e2e (unchanged build `ae6f358`, 927 passed/54 skipped).
- **Round 2 re-reviews at `527d7e9`:** SCR PASS (blockers/notes resolved; live
  focused tests 9 files/64 passed, strict validation, hygiene; cosmetic
  gate-evidence HEAD label note); DAR PASS (blockers/notes resolved; `test/docs`
  22 files/150 passed; optional historical markers only). **All six engaged
  review roles PASS** (SCR, CR, DAR, STR, SEC, CMP); no blockers remain; no
  finding was discarded. No review finding required a GitHub issue or backlog
  trigger (all fixed in-slice or recorded as non-blocking notes).

## Task 5 verification references

- Host rows 1-5 PASS incl. Windows `--pdf-sandbox` on all six variants:
  `docs/DROP-IN-VALIDATION.md` (pdf-os-sandbox section), `evidence.md`
  (commit `5197f0a`).
- Linux non-root proof, root negative control, Windows smoke and macOS not-run
  note: `sandbox-evidence.md` (commit `8c60514`).
- Full gate and post-fix verification: `gate-evidence.md` (`ae6f358`,
  `527d7e9`).
