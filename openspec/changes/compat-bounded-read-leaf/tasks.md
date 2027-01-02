# Tasks — compat-bounded-read-leaf

Estimate: 4-5 h total (TDD-Red ≈ 1 h, implementer ≈ 1 h, proofs/parity/browser/
docs/final gate ≈ 1.5 h, fixer ≈ 1 h), two workers, no new dependency, no new
fixture file. The compat bundle budget decision (see `design.md`, "Bundle
expectation and budget") is taken before the parity re-record; an unapproved
>2 % delta stops the change. Commit only after the final full-gate task is
green.

## 1. Contract and pre-implementation review

- [ ] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC7, the exact `src/compat/options.ts` scan range
  (:159-209; loop :167-209, 43 lines; 214 lines total), the existing
  `readCappedText` option hooks (`src/sidecar.ts:10-23,29-72`), the four
  callers (`baseline.ts:92-97`, `history.ts:301-306`,
  `input/load.ts:155-170`, `compat/options.ts`), the exact warning strings,
  pre-read `onSize` total-cap timing, test additions, bundle decision policy,
  parity re-record policy and stop conditions.
- [ ] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
  PIR checks that no user-visible or compatibility-parity change is claimed,
  the compat scan warnings/order/caps/merge stay identical, no other B-107
  sibling or backlog item is absorbed and no release work is included. DXR
  checks that the leaf import direction (`compat/options.ts` -> `../sidecar.js`)
  has no cycle, `src/sidecar.ts` and `src/compat/options.ts` declarations stay
  unchanged, the `node:fs/promises` mock in the compat handle suite still
  intercepts the shared leaf's `open`, `compat/options.ts` is imported only by
  the compat ESM entry, the structural Red pin is genuine (current fs imports
  and loop symbols), all pinned files/lines in `design.md` match the tree at
  `7c7eb99`, and the bundle-budget decision/approval path is coherent.
- [ ] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record
  verdicts, resolutions, the coordinator's `skip_specs` decision and the DROP-IN
  disposition in `openspec/changes/compat-bounded-read-leaf/gate-evidence.md`.
  Record the current parity facts (baseline label, counts 92/108/85,
  manifest `49016604…`, public hashes, report SHA `eba3e404…`, four bundle
  pairs) and state that no parity fixture/pin is edited until the measured
  compat delta and the bundle-budget decision are recorded.

## 2. TDD-Red

- [ ] 2.1 (max 2 h) Before production edits, run the existing focused suites
  (`test/compat`, `test/baseline/sidecar-reader.test.ts`,
  `test/input/input-handle-read-s23.test.ts`) and record the baseline behavior
  probes in `openspec/changes/compat-bounded-read-leaf/red-run.md`: current
  warning strings/order for valid/BOM/malformed/non-feature/oversized/open/
  non-regular/total-cap cases, lossy decode and one-BOM acceptance, all-invalid
  error, and the current four bundle sizes/declaration hashes. Confirm the
  existing assertions are green on the pre-change tree.
- [ ] 2.2 (max 2 h) Extend the structural pin in
  `test/baseline/sidecar-reader.test.ts` (:37-47) to assert all four bounded
  readers import `readCappedText` (`baseline.ts` and `history.ts` from
  `./sidecar.js`; `input/load.ts` and `compat/options.ts` from
  `../sidecar.js`), and that `src/compat/options.ts` imports nothing from
  `node:fs` or `node:fs/promises`, contains none of `O_NONBLOCK`, `Buffer.alloc`,
  `handle.stat`, `handle.read` or `handle.close`, and still imports
  `addInputBytes`/`MAX_TOTAL_INPUT_BYTES` from `../input/load.js`. Keep the
  existing behavior rows in that file unchanged.
- [ ] 2.3 (max 2 h) Extend `test/compat/compat-ignore-bad-handle-s23.test.ts`
  with the edge rows in `design.md` "Test design": `stat` error and `read`
  error warnings with handle close and later valid files continuing; a
  chunked/short-read helper (default full read, optional `chunkSize`) proving
  accumulation to descriptor size; growth beyond descriptor size bounded by
  that size; lossy UTF-8 invalid byte inside a JSON string accepted with no
  warning; exactly-one-BOM accepted and double BOM rejected with a
  `skipped invalid JSON file` warning; all-invalid candidates throwing
  `No valid JSON reports in <jsonDir>.` after their warnings; close-on-reject/
  parse failure/cleanup; and open flags/one-handle expectation (keeping the
  existing `open`/`readFile`/`stat` mock assertions). Do not use a real 100 MB
  payload where a fake handle/sparse file boundary works. No existing assertion
  is deleted, skipped or loosened; expect the file to stay under the 800-line
  unit soft budget.
- [ ] 2.4 (max 2 h) Record the Red state in
  `openspec/changes/compat-bounded-read-leaf/red-run.md`: the structural pin
  fails on the pre-change tree (no `../sidecar.js` import; fs imports and loop
  symbols present), and the edge behavior tests pass as characterization probes
  (if any edge probe fails pre-change, stop and report the existing behavior
  gap instead of changing behavior). Do not implement production code.

## 3. Implementation (one slice; no commit before the final full gate)

- [ ] 3.1 (max 2 h) Rewrite the `ignoreBadJsonFile` scan in
  `src/compat/options.ts` to call `readCappedText(f, { reject, cap:
  MAX_TOTAL_INPUT_BYTES, capReason: 'over 100 MB', decoding: 'lossy', onSize })`
  as specified in `design.md`: remove the `node:fs` and `node:fs/promises`
  imports and the duplicate open/stat/read/decode/BOM loop; keep `reject`'s
  oversized warning vs other-reason mapping, the private abort sentinel,
  `onSize`'s `addInputBytes` pre-read total cap with fatal rethrow, JSON parse +
  `isFeatureLike` array check, warning order, valid-file push order,
  `No valid JSON reports in ${jsonDir}.`, `stripBom`'s export and every other
  export/signature. Leave `src/sidecar.ts`, `src/compat/cucumber-html-reporter.ts`
  and all merge/write logic untouched.
- [ ] 3.2 (max 2 h) Make every old and new test green without deleting,
  skipping or loosening an assertion. Run the focused compat/baseline/input
  handle suites and `npm run typecheck`/`npm run lint` as needed; inspect
  `git diff` to confirm only `src/compat/options.ts` changed in production
  source and its line count is ~205-215 (below the 600 soft budget). Leave
  changes uncommitted for the verification/parity/docs sequence.

## 4. Pre-update facts, parity/bundle decision, pins, docs and verification

- [ ] 4.1 (max 2 h) Record pre-update facts and run build/package check: in
  `gate-evidence.md` record the current baseline label/counts/manifest/public
  hashes/report SHA/four bundle pairs and the measurement command; run
  `npm run build` and `npm run package:check`; measure all four bundle sizes and
  compare with pre-change. `dist/cli.js`, `dist/index.js` and compat CJS must be
  byte-identical (any delta stops/diagnoses); record `src/compat/options.ts`
  line count and the declaration set/hashes (all expected unchanged). Do not
  touch the parity fixture yet.
- [ ] 4.2 (max 2 h) Apply the bundle decision and parity re-record (AC4) per
  `design.md`: if the compat ESM bundle is unchanged keep all pins; if it
  changes within the existing +2 % rule (or the user/coordinator explicitly
  records the Option A exception for a measured >2 % delta) diagnose the
  old→new delta (run PCA if the change leaves ±500 B), record the decision and
  diagnosis, then update through npm only:
  `npm run parity:update -- "--baseline=compat-bounded-read-leaf over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Inspect the `test/fixtures/build/parity.json` diff: confirm only the baseline
  label and `bundles['dist/compat/cucumber-html-reporter.js']` change; all
  declarations, counts 92/108/85/89, manifest `49016604…`, public hashes,
  report SHA `eba3e404…` and the other three bundles stay identical (else stop
  and revert the re-record). Update only:
  `test/tooling/build-parity.test.ts` (add the `compat-bounded-read-leaf`
  baseline token assertion at :180-183, update
  `expectedPreChangeBytes['dist/compat/cucumber-html-reporter.js']` at :220 and
  the comment at :211-216) and `test/report/display-uri-hardening-s9.test.ts`
  (compat ESM ceiling at :1940-1941 only, line-neutral at exactly 2,069 lines).
  Record all measured values and diff inspection in `gate-evidence.md`.
  If the compat delta exceeds 2 % without approval, stop here and ask the user;
  do not edit ceilings by hand.
- [ ] 4.3 (max 2 h) Docs (AC5): replace the `docs/ARCHITECTURE.md` sentence at
  :124-127 with the shared-leaf wording in `design.md`; if a compat baseline
  re-record happened, append the measured compat bundle sentence to the 0.11.1
  parity paragraph at :562-569 with the actual integers. Confirm no other doc,
  README, changelog, `DESIGN.md`, `docs/BACKLOG.md`, package or spec changed.
- [ ] 4.4 (max 2 h) Pre-review byte/coverage/browser gate (AC3/AC6):
  `npm run hygiene`; `npm run assets` and confirm generated
  `client-bundle.ts`, `styles.ts` and `catalogs.ts` are byte-identical; run
  `npm run check` (typecheck, lint, knip, format, build, coverage) and confirm
  characterization 21 pins, both goldens, report parity SHA, summary/CI/email/
  history/manifest/index/capabilities/help/version pins, client/CSS/catalog pins
  and compat generated outputs stay unchanged; run `npm run test:e2e` on
  Chromium, Firefox and WebKit at the standard viewport matrix. Record coverage,
  no new suppression, and the coordinator-accepted DROP-IN no-host-row reason
  (all observable output bytes identical; only the scan's internal read
  mechanics move; fallback full five-row host matrix if revoked) in
  `gate-evidence.md`. Task 5.2 remains the post-fixer final full gate.

## 5. Review, final full gate, commit and handover

- [ ] 5.1 (max 2 h) Run the blinded reviewer set SCR, CR, DAR and STR plus SEC
  (file-read/cap input boundary); add PCA because a compat bundle delta likely
  leaves ±500 B (and always if the change counter reaches three). No UXR, CMP,
  ILA or PSA (no markup/CSS/client/catalog/user-facing feature). Fix findings
  through a separate fixer (not the implementer of record); record final
  verdicts in `gate-evidence.md`. Reviewers receive only the spec/design and
  diff, never the implementer's self-report.
- [ ] 5.2 (max 2 h) Explicit final full gate after 4.4 and any fixer pass: run
  `npm run hygiene`, `npm run check`, `npm run test:e2e`,
  `npm run package:check` and `openspec validate compat-bounded-read-leaf
  --strict --no-interactive` in the foreground; record all results in
  `gate-evidence.md`. Commit only after this full gate is green, using explicit
  path staging, a conventional prefix with the B-107/change reference, and no
  Co-authored-by trailer. If any fixer pass changes files, repeat the full gate
  before committing.
- [ ] 5.3 (max 2 h) Handover: record gate results, bundle/PCA evidence, DROP-IN
  decision and any deferred follow-up in `gate-evidence.md`; workers do not
  close, archive or publish. B-107 remains open for the coordinator's archival
  bookkeeping; no version/changelog/tag/stage/publish work is part of this
  change.

## Stop conditions

- Any report, summary, CI, email, history, manifest, index, capabilities, help,
  version, compat HTML/sidecar or warnings byte differs → stop; never re-pin
  here.
- A compat warning format/order, valid-file selection, oversized warning,
  pre-read total-cap timing/error, BOM strip or lossy decode changes, or the
  total-cap error is swallowed/read happens before the cap → stop.
- `src/sidecar.ts` or any production file other than `src/compat/options.ts`
  changes; `src/compat/options.ts` still imports `node:fs`/`node:fs/promises`
  or keeps a private handle loop → stop.
- `dist/cli.js`, `dist/index.js` or compat CJS bundle bytes change, a
  declaration path/hash/manifest/public hash or report SHA changes,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, a dependency/export
  moves, or a new allowlist/suppression is needed → stop/diagnose.
- Compat ESM delta exceeds 2 % (top of 19,136 B) without the explicit recorded
  bundle-budget approval, or the approved parity path cannot produce the
  expected fixture diff (any unexpected declaration/file/count/hash/option
  change) → stop.
- Any existing assertion is deleted, skipped or loosened, or a test/fixture/
  golden outside the scope table is edited → stop.
- The DROP-IN no-host-row exception is rejected and the required host matrix
  fails → stop.
- Any commit is attempted before the final full-gate task 5.2 is green (or
  before the bundle-budget decision when required) → stop and run the gate
  first.
