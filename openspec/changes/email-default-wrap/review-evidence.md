# Review evidence - email-default-wrap (B-099)

Date: 2027-01-02. Change `email-default-wrap` (backlog **B-099**; no remote
tracking issue exists/required per tasks 1.1, coordinator decision recorded:
local backlog only). Review base: prep `42b3c05` (starting baseline `ef5634e`);
implementation/docs/gate diff `42b3c05..439cf1d` (implementation `5fb7add`,
docs/pins `8991deb`, lint fix `314383a`, missed email pin `7187904`, gate/host
evidence `439cf1d`); review-fix commits `645f568`, `38b1ab2`, `2170e34`.

## Blind review batch (task 5.3)

- **Reviewers:** SCR, CR, DAR, STR (required) plus triggered UXR (320 px/200 %
  email wrap across engines), ILA (en/de heading wrap, no copy/catalog change),
  CMP (user-facing email parity) and SEC (inline static CSS only, no
  script/link/asset/font/network, escaping unchanged). **PCA not triggered:**
  single static 27-byte rule in an existing template string, no hot path,
  streaming or large-report impact; default email growth bounded to +27 B
  (bundles actually -60 B from removing the conditional local); no PCA run
  requested.
- **Round 1 at `439cf1d`:**
  - SCR PASS - no blockers; verified implementation/CLI/docs/pins/evidence and
    focused suites; notes: disclosed default-worker timing flake (CI clean-run
    confirmation), DROP-IN pinned-input reuse documented, e2e doesn't assert
    numeric counts (byte-diff unit covers all content).
  - CR PASS - source minimal/correct, tests discriminating, pins measured;
    notes: English metadata e2e word-break not explicit (German asserted),
    metadata guard passed pre-fix as regression guard (recorded in red-run).
  - STR PASS - budgets/layout/evidence coherent (new files 670/488/292 under
    soft limits; display-uri 2,069 line-neutral; helpers 521), no weakened
    pins; note: 5.4 should confirm default check on idle machine/CI; awkward
    LIMITATIONS summary phrase (fixed).
  - UXR PASS - independent focused unit/docs/e2e runs green; discriminating
    assertions verified (Range word-internal break, scrollWidth <=1, heading
    bounds, computed overflow-wrap); rule h2-only, width-independent, no
    report/CSS/PDF changes; notes: email e2e covers 320/200 and 600/320 (other
    widths via global gate), STYLE_TAIL slight coupling, empty/all-passed
    wording (fixed).
  - ILA PASS - no catalog/copy changes (232 keys en/de byte-identical, no new
    strings), per-locale rendering unchanged (+27 B CSS only), German
    `Fehlgeschlagene` wraps at 320/200, direction-neutral, docs honest; notes:
    optional I18N note skipped, loose all-passed/empty wording (fixed).
  - CMP PASS - no blockers; comparison order official formatter (no email),
    Allure 3 mail (640 px MJML no wrap CSS), MCHR 4.6.0 (960 px CDN no wrap
    CSS), classic cucumber-html-reporter (no email), Playwright (no official
    email reporter); no regression/gap; notes: empty-run wording (fixed),
    "byte-identical" referent (fixed), static template inspection disclosed.
  - SEC PASS - only fixed literal 27 B inline rule in base style; no
    interpolation/url/import/script/link/img/font/network; escaping unchanged;
    metadata emails byte-identical; default only +27 B; no new file/API/flag/
    schema; docs claims accurate; notes: cosmetic hash-abbrev encoding,
    test-only injected fonts, email has no CSP (report CSP untouched).
  - DAR FAIL - content/claims/pins/evidence accurate, but stale change-artifact
    status: `tasks.md` "Planning contract only" header, present-tense prep/
    "no production code exists yet" in `proposal.md`/`pir-dxr-evidence.md`,
    `evidence.md` stale pending/worker-not-commit phrasing; notes: loose
    all-passed/empty wording, byte-identical referent, LIMITATIONS phrasing.
- **Fixer round 1 (`645f568`, separate fixer):** updated `tasks.md` status
  header/ticks, `pir-dxr-evidence.md` status + dated prep scoping,
  `proposal.md` past-tense approval, `evidence.md` status/integration notes,
  `baseline-evidence.md` dated snapshot label; tightened empty-run/all-passed
  wording across docs and added docs guard; clarified README/COMPATIBILITY
  byte-identical referents; rephrased LIMITATIONS summary sentence; skipped
  optional I18N note. Docs 24 files/162 passed; hygiene/format/strict
  validation green.
- **DAR re-review 1 at `645f568`:** FAIL - new wording wrongly implied
  all-passed runs lack a failed section (they keep their no-failure heading;
  only an empty run has no failed-section heading).
- **Fixer round 2 (`38b1ab2`):** corrected all-passed/empty wording across the
  eight docs surfaces and docs guard; docs 24/162 green.
- **DAR re-review 2 at `38b1ab2`:** FAIL - "only an empty run has no `<h2>`"
  was false with rendered metadata heading on an empty run; metadata-free
  empty run has no h2, rendered metadata heading uses same rule.
- **Fixer round 3 (`2170e34`):** qualified empty-run/metadata heading wording
  across eight docs and `specs/email-summary/spec.md` scenario; strengthened
  docs guard against unqualified claims; strict validation valid/zero
  warnings; docs 24/162 green; format/hygiene green.
- **DAR re-review 3 at `2170e34`:** **PASS** - qualified wording accurate in
  all eight docs/spec delta/guard; prior blockers fixed; no production/pins/
  catalogs/`openspec/specs` changes in fixer commits. **All eight engaged
  review roles PASS** (SCR, CR, DAR, STR, UXR, ILA, CMP, SEC); PCA not
  triggered with recorded reason; no finding discarded (all fixed in-slice or
  accepted non-blocking).

## Task 5 references

- Gate 5.1 and DROP-IN/CMP 5.2: `gate-evidence.md`, `evidence.md`,
  `docs/DROP-IN-VALIDATION.md` (dated `email-default-wrap` section).
- Review-fix commits: `645f568`, `38b1ab2`, `2170e34` (docs/evidence/test
  guard only; build/pins unchanged since `439cf1d`).
