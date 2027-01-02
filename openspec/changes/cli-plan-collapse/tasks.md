# Tasks — cli-plan-collapse

Estimate: 4-5 h total (TDD-Red ≈ 1 h, implementer ≈ 1 h, proofs/parity/browser/
docs/final gate ≈ 1.5-2 h, fixer ≈ 0.5-1 h), two workers, no new dependency,
no new fixture file. This is the B-108 internal seam: `CliOptions` stays the
one option field list, `CliPlan` extends an explicit `Omit<CliOptions, …>`
plus ten plan-derived/transformed fields, and `planCli` spreads the shared
fields once. Commit only after the explicit final full-gate task is green.
This proposal worker created only this change folder and ran no git
add/commit/push.

## 1. Contract and pre-implementation review

- [ ] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact field disposition (30 inherited,
  six omitted, ten declared), target `CliPlan`/construction shape, file-level
  scope, the two structural pin updates, the approved build-parity re-record
  policy with `7c7eb99` base facts, stop conditions and verification plan.
  Run `openspec validate cli-plan-collapse --strict --no-interactive` and
  record it in `gate-evidence.md`.
- [ ] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
  PIR checks that no user-visible or byte change is claimed, no behavior or
  path-check/message/order change is hidden in the constructor reshape, no
  B-101..B-109 sibling is absorbed, and the smaller seam reduction (keeping
  `options.ts`/`planOptions`) is explicitly justified against full collapse
  and the archived `cli-plan-execute` constraint. DXR checks that the
  `CliPlan extends Omit<CliOptions, six>` shape compiles under
  `exactOptionalPropertyTypes` with inherited required fields, the plan.ts
  destructure/spread preserves own-key presence/absence and never leaks raw
  fields, the underscore rest-exclusion bindings pass typecheck and oxlint
  without a suppression, `options.d.ts` stays byte-identical while `plan.d.ts`
  changes coherently, no runtime cycle exists (`options.ts` does not import
  `plan.ts`), the structural pins can be strengthened without deleting
  assertions, every pinned file/line (build-parity, display-uri at 2,069
  lines, pdf-size-warning-api, pdf-tagged/pdf-sandbox) and the Red state are
  genuine.
- [ ] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record
  verdicts, resolutions and the coordinator's accepted `skip_specs`, smaller
  seam decision, parity re-record and DROP-IN decisions in
  `openspec/changes/cli-plan-collapse/pir-dxr-evidence.md` and
  `gate-evidence.md`.

## 2. TDD-Red

- [ ] 2.1 (max 2 h) Add only `test/cli/cli-plan-seam.test.ts` after the other
  tests in the same Red slice are specified:
  - structural pin for AC1: `options.ts` still declares `CliOptions` with the
    shared fields and exports `planOptions`/`fail`/`fromError`; `plan.ts`
    imports `CliOptions` as a type from `./options.js`, declares
    `CliPlan extends Omit<CliOptions, …>` with exactly the six omitted keys
    (`details`, `meta`, `maxSize`, `accent`, `logo`, `attachmentRoots`), its
    body declares exactly the ten derived/transformed fields (`mode`,
    `details`, `metadata`, `accent`, `logoDataUri`, `maxSizeMb`,
    `attachmentRoots`, `writes`, `stdout`, `exitCodes`) and none of the 30
    shared option fields, and `planCli` spreads the shared fields once with
    only the four transformed conditional assignments (`details`, `accent`,
    `logoDataUri`, `attachmentRoots`) and no `plan.<field> = options.<field>`
    guarded copy for shared fields. Keep the parsing tolerant of formatting
    and line breaks (it must fail on the base tree, not on style).
  - runtime AC2 own-property/value matrix: minimal generate and summary plans
    with every absent optional key asserted absent (`Object.hasOwn` false),
    including raw `meta`, `maxSize`, `logo`, raw `accent`/`attachmentRoots`
    never on the plan; full flag matrix with parsed `metadata`/`maxSizeMb`/
    `accent`/`logoDataUri` and normalized `attachmentRoots`, empty `--title
    ''` and `--pdf-footer ''`, last-wins/multiple `--meta` and empty metadata
    value; false-boolean boundary (absent unless enabled, `details` true only
    when flag set); attachment-root normalization/dedupe and absent when
    omitted; raw-vs-derived decision table and pairwise flag combinations.
  - error-order/action anchors: representative cross-phase multi-defect argv
    (early scalar error before later path collision; path collision before
    later `--meta` parsing; `--capabilities` conflict; help/version precedence;
    bare usage) with exact `planCli` result and one `runCli` exit-2/stderr
    first-line check, plus degenerate invalid raw inputs (`--max-size 0`,
    `--accent red`, invalid `--meta`, missing logo) keeping their existing
    errors and never yielding a plan.
  - typed use of `CliPlan`/`CliOptions` exports and no new fixture.
- [ ] 2.2 (max 2 h) Update the two interface-body structural pins in the same
  Red slice: `test/cli/pdf-tagged-cli.test.ts:162-198` and
  `test/cli/pdf-sandbox-cli.test.ts:158-193`. Require the PDF flag field and
  all landed sibling fields on the `CliOptions` block, require `CliPlan
  extends Omit<CliOptions, …>` with the exact six-key exclusion list not
  containing the flag or siblings (proving inheritance), keep the boolean arg
  source check and every runtime plan assertion (`pdfTagged`/`pdfSandbox`
  present only with flag/PDF and absent by default). Do not delete or weaken
  any sibling assertion. No other test file is touched in Red.
- [ ] 2.3 (max 2 h) Record the Red state in
  `openspec/changes/cli-plan-collapse/red-run.md`: exact failures of the AC1
  structural assertions and the two updated interface-body pins on the base
  tree (current `CliPlan` has no `extends Omit<CliOptions, …>`, redeclares
  shared fields, has the guarded copy block), while the new behavior matrix
  and existing CLI/equivalence suites pass as the baseline-equivalence proof.
  Record base hashes/lines/pins (`options.ts` 339 / hash `4f87690f…` and
  `options.d.ts` `98d4cc61…`; `plan.ts` 344 / `dfd6715b…`; manifest
  `49016604…`; bundle pairs). No production code in Red.

## 3. Implementation

- [ ] 3.1 (max 2 h) Edit only `src/cli/plan.ts`: add the type-only
  `CliOptions` import to the existing `./options.js` import; declare
  `CliPlan extends Omit<CliOptions, 'details' | 'meta' | 'maxSize' | 'accent'
  | 'logo' | 'attachmentRoots'>` with exactly the ten fields and retained
  comments; replace only the plan construction at `:295-343` with the
  destructure/spread (`meta: _meta`, `maxSize: _maxSize`, `accent: _accent`,
  `logo: _logo`, `attachmentRoots: _attachmentRoots`, `details`, `...shared`)
  plus conditional assignments for `details`, `accent`, `logoDataUri` and
  `attachmentRoots`. Keep every other `planCli` line, check, path block,
  metadata/logo parse, derivation and return unchanged and in order. No
  suppression directive. Check: focused typecheck/lint and new structural
  pins green.
- [ ] 3.2 (max 2 h) Make Red green without deleting, skipping or loosening an
  assertion. Run `cli-plan-seam`, `cli-plan-options`, `cli-plan`,
  `cli-plan-paths`, `cli-options-execute`, `cli-attachment-roots`,
  `pdf-tagged-cli`, `pdf-sandbox-cli`, `cli-equivalence`, `cli-execute`,
  `cli-edge`, `cli-gate`, `capabilities` and the CLI suite; confirm
  `git diff -- src` shows only `src/cli/plan.ts` (options.ts/args.ts/
  execute.ts/cli.ts/paths.ts/logo.ts/capabilities.ts/warnings.ts
  byte-identical) and the plan.ts line count shrank (measure and record).
  Leave changes uncommitted for the parity/docs/final-gate sequence.

## 4. Pre-update facts, parity re-record, pins, docs and verification

- [ ] 4.1 (max 2 h) Record pre-update facts and build/package-check in
  `openspec/changes/cli-plan-collapse/gate-evidence.md`: approval record for
  the parity re-record, baseline label containing `0.11.1 release on
  feature-layout-planner over message-format-leaf over 0.11.0 release … on
  0.9.0 baseline 2b57000`, counts 92 dist/89 non-map/108 tarball/85
  declarations (84 `.d.ts` + 1 `.d.cts`), manifest hash `49016604…`, options
  declaration `98d4cc61…`, plan declaration `dfd6715b…`, public hashes
  `1a222efa…`/`cfc76693…`/`eaf9f492…`, report SHA `eba3e404…`, four bundle
  pairs (517,728/528,082; 441,660/450,493; 18,761/19,136; 300/306). Run
  `npm run build` and `npm run package:check`; inspect/record outputs. Do not
  touch the parity fixture yet.
- [ ] 4.2 (max 2 h) Build-parity re-record and pin updates (AC5): use the
  approved path only (through npm, never direct script on Windows). Run
  `npm run parity:update -- "--baseline=cli-plan-collapse over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Inspect the `test/fixtures/build/parity.json` diff: confirm entries/counts
  unchanged 92/108/85/89, `options.d.ts` hash unchanged, public hashes/report
  SHA unchanged (any change stops), only `plan.d.ts` hash and manifest hash
  change (any other declaration/file diff stops), baseline label updated.
  Measure all four bundles: expected `dist/cli.js` shrink/near-flat and
  `dist/index.js`/compat byte-identical; if any shifts, diagnose/record
  old→new deltas in `gate-evidence.md` (±500 B diagnostic/PCA trigger; >2%
  per bundle stop) and re-baseline only through the approved path. Update
  only the measured pins: `test/tooling/build-parity.test.ts`
  (`EXPECTED_MANIFEST_SHA256` :20-21, add `cli-plan-collapse` baseline token
  assertion :180-183, re-baseline comment/`expectedPreChangeBytes` :211-222
  only per outcome; counts/public/report pins unchanged);
  `test/report/display-uri-hardening-s9.test.ts` line-neutrally at exactly
  2,069 lines (:1929 manifest prefix, :1937 cli ceiling only per outcome;
  counts 85/85/92/108, display-path hash, public index hash and report prefix
  unchanged); `test/pdf/pdf-size-warning-api.test.ts` (:198-200 measured
  manifest hash; keep `dist/pdf.d.ts` :195-197 unchanged). Verify the
  display-URI test is still 2,069 lines and record measurements/diff
  inspection/pins in `gate-evidence.md`.
- [ ] 4.3 (max 2 h) Docs (AC7): insert exactly one sentence in
  `docs/ARCHITECTURE.md` after the `planCli` paragraph (`:1233-1238`, after
  "prints those bytes without a `CliPlan`."): "`CliOptions` is the one option
  field list: `CliPlan` extends `Omit<CliOptions, 'details' | 'meta' |
  'maxSize' | 'accent' | 'logo' | 'attachmentRoots'>` and adds only the
  plan-derived and transformed fields (`mode`, `details`, `metadata`,
  `accent`, `logoDataUri`, `maxSizeMb`, `attachmentRoots`, `writes`, `stdout`,
  `exitCodes`), so `planCli` spreads the shared fields once and only assigns
  transformed fields when present." No other doc edit (no README, changelog,
  package, GLOSSARY, backlog or spec).
- [ ] 4.4 (max 2 h) Pre-review byte/coverage/browser gate (AC3/AC4/AC6): run
  `npm run hygiene`; `npm run assets` and confirm generated
  `src/render/client-bundle.ts`, `src/render/styles.ts`, `src/i18n/catalogs.ts`
  are byte-identical; run `npm run check` (i18n check, assets, typecheck both
  projects, lint, knip, format:check, build, coverage at existing thresholds,
  no new suppression) and confirm characterization hashes, goldens, report
  parity SHA, summary/CI/email/history/manifest/index/capabilities/help/
  version pins and client/CSS/catalog pins unchanged; run `npm run test:e2e`
  on Chromium, Firefox and WebKit (optionally `npm run package:check` before
  review). Task 5.2 remains the post-fixer final full gate. Record results,
  coverage, no new suppression and the coordinator-accepted DROP-IN
  no-host-row reason (all observable output bytes identical; no adapter,
  shell markup/CSS, print, PDF, email or shim behavior change) in
  `gate-evidence.md`; fallback if revoked is the full five-row host matrix.

## 5. Review, final full gate, commit and handover

- [ ] 5.1 (max 2 h) Run the reviewer set SCR, CR, DAR, STR and SEC (plan.ts
  owns path planning although path-check lines are unchanged); add PCA if a
  bundle delta leaves ±500 B or the change counter reaches three. No CMP/UXR/
  ILA/PSA. Fix findings through a separate fixer; record final verdicts,
  bundle diagnosis/PCA outcome if any, and unresolved risks in
  `review-evidence.md`/`gate-evidence.md`.
- [ ] 5.2 (max 2 h) Explicit final full gate after 4.4 and any fixer pass:
  run `npm run hygiene`, `npm run check`, `npm run test:e2e` and
  `npm run package:check` in the foreground; record all results in
  `gate-evidence.md`. Commit only after this full gate is green, using
  explicit path staging, a conventional prefix with the B-108/change
  reference, and no `Co-authored-by` trailer. If any fixer pass changes files,
  repeat the full gate before committing.
- [ ] 5.3 (max 2 h) Handover: record gate results and any deferred follow-up
  in `gate-evidence.md`; workers do not close, archive, publish or edit the
  backlog/changelog/version. B-108 stays for the coordinator's 0.12.0
  bookkeeping/archive.

## Stop conditions

- Any report, email, CLI stdout/stderr/help/usage/version/capabilities,
  summary, CI, history, manifest, index, characterization, golden or
  client/CSS/catalog byte differs, or any first-error order/message, path
  check, attachment-root validation, stdout/write order or exit code changes →
  stop; never re-pin.
- Any production file other than `src/cli/plan.ts` changes (notably
  `options.ts`, `args.ts`, `execute.ts`, `cli.ts`, `paths.ts`, `logo.ts`,
  `src/index.ts`), or a new file/export/dependency/suppression directive is
  needed → stop.
- `CliPlan` redeclares a shared field, leaks raw `meta`/`maxSize`/`logo`/raw
  `accent`/raw `attachmentRoots`, carries `details: false` or false booleans,
  or changes any own-key presence/value → stop.
- `dist/cli/options.d.ts` changes, a public declaration hash or report SHA
  changes, counts change from 92/108/85/89,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, a bundle delta
  exceeds 2 % or leaves ±500 B undiagnosed → stop/diagnose.
- The approved npm parity path cannot produce the expected measured fixture
  values, or the fixture diff contains an unexpected declaration/file/option/
  entry change → stop.
- A structural or parity pin can only be updated by deleting, skipping or
  loosening an assertion (including sibling-field or runtime plan checks) →
  stop.
- A new ordinary flag would still need a per-field guarded copy in `plan.ts`
  or a reviewer finds the mirror not removed → stop and reopen the design
  instead of widening scope.
- Any commit is attempted before the final full gate in task 5.2 is green →
  stop and run the gate first.
