# Tasks — message-format-leaf

Estimate: 6-7 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/parity/browser/
docs/final gate ≈ 2 h, fixer ≈ 1 h), two workers, no new dependency, no new
fixture file. This change lands first; `feature-layout-planner` rebases on it
afterwards. Commit only after the final full-gate task is green.

## 1. Contract and pre-implementation review

- [x] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact parser line ranges in
  `src/render/i18n.ts` (12-19, 31-55, 107-212, 214-279; ~235-245-line leaf),
  the catalog scanner range in `test/i18n/i18n-catalog.test.ts`, the new leaf
  interface and single-import/local-export shape, the inline stray-`}`
  catalog boundary regression, the numeric + string/empty/missing/edge parity
  probes, the build-parity re-record policy, verification order and pinned
  test updates.
- [x] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
  PIR checks that no user-visible or parity change is claimed, the browser
  formatter split and pinned invalid-parameter behavior are named and
  untouched, and the scope excludes every other B-057 slice. DXR checks that
  the leaf import direction has no cycle, `render-modules.test.ts` sees
  exactly the two specifiers (`../i18n/catalogs.js`,
  `../i18n/message-format.js`) with the local `export { formatMessage };`,
  the build-parity counts/hash claims match `tsconfig.build.json`, all pinned
  files (`build-parity.test.ts`, `display-uri-hardening-s9.test.ts` line-
  neutral at 2,069 lines, `pdf-size-warning-api.test.ts`) and the approved
  parity update path (through npm with lineage tokens `0.9.0`/`2b57000`) are
  coherent, the catalog fixture table keeps failing with file/key, and the
  Red state is genuine (missing leaf).
- [x] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record the
  verdicts, resolutions and the coordinator's accepted `skip_specs` / parity
  re-record / DROP-IN decisions in
  `openspec/changes/message-format-leaf/gate-evidence.md`.

## 2. TDD-Red

- [x] 2.1 (max 2 h) Before moving code, verify the planned parity table
  against the current tree and record the result in
  `openspec/changes/message-format-leaf/red-run.md`: compare `formatMessage`
  and `createClientFormatter` over all dynamically enumerated shipped `en` +
  `de` keys with numeric boundary values `0/1/2/5/1234` (2,320 cases at the
  current catalog size), plus representative valid non-plural string probes
  (`'Ada'`, `''`, `'a{name}#b'`, long text), missing non-plural parameters and
  `de-AT`, excluding invalid plural parameters; also record the current
  scanner acceptance probes (`}`, `{name,}`, `{name extra}`, `{name{foo}}`,
  `{name!}`) and the expected 0-divergence baseline. If any valid shipped
  message diverges, stop and report it.
- [x] 2.2 (max 2 h) Add `test/i18n/message-format.test.ts` only: structural
  pin — `src/i18n/message-format.ts` exists and imports no project module;
  `src/render/i18n.ts` declares none of `function invalid`, `pluralRules`,
  `numberFormat`, `closingBrace`, `topLevelComma`, `parseBranches`,
  `parsePlaceholder`, `parseNodes`, `parse`, `isEnglish`, `hashValue`,
  `paramValue`, `pluralValue`, `formatNodes`, `formatMessage`, uses one
  import from the leaf and exports `formatMessage` locally;
  `test/i18n/i18n-catalog.test.ts` declares no `function closingBrace`,
  `function pluralBranches` or `const HEADER`, imports `analyzeMessage` from
  `../../src/i18n/message-format.js`, keeps importing `formatMessage` from
  `../../src/render/i18n.js`, and drops `MAX_MESSAGE_LENGTH`. Also cover
  `analyzeMessage` shape/edge/error tests typed through `MessageInfo` and
  using `MAX_MESSAGE_LENGTH` (plain and plural placeholders, branch
  placeholders, duplicates, `pluralParams`, categories, empty text, cached
  determinism and every invalid family including stray `}`, `{name,}`,
  `{name extra}`, `{name{foo}}`, `{name!}`), and the cross-formatter parity
  table over dynamically enumerated shipped `en`/`de` keys with the numeric
  boundary and non-plural string/empty/missing/edge + `de-AT` probes. Update
  `test/render/render-modules.test.ts` expected `i18n.ts` imports to exactly
  `['../i18n/catalogs.js', '../i18n/message-format.js']`.
- [x] 2.3 (max 2 h) Replace the local grammar in
  `test/i18n/i18n-catalog.test.ts` with the thin `analyzeMessage` adapter
  (keeping `where`, active plural categories and placeholder parity), leaving
  all fixture expectations and shipped catalog key-count assertions unchanged;
  drop `MAX_MESSAGE_LENGTH` and keep `formatMessage` from `src/render/i18n.js`.
  Add one inline `validatePair` stray-`}` boundary regression case (no new
  fixture file) and assert its error names file and key. Record the Red state
  in `openspec/changes/message-format-leaf/red-run.md`: the new test cannot
  collect because the leaf is missing; the catalog test cannot resolve
  `analyzeMessage`; the render-modules import assertion fails. No existing
  assertion is deleted, skipped or loosened.

## 3. Implementation (one slice; no commit before the final full gate)

- [x] 3.1 (max 2 h) Create `src/i18n/message-format.ts` with the parser node
  types, parse cache, `pluralRules`/`numberFormat` caches,
  `MAX_MESSAGE_LENGTH` (with its line-31 comment), `invalid` through `parse`,
  `isEnglishLocale` (renamed from `isEnglish`), `hashValue`, `paramValue`,
  `pluralValue`, `formatNodes` and `formatMessage` moved verbatim from
  `src/render/i18n.ts` (lines 12-19, 31-55, 107-212, 214-279), plus
  `analyzeMessage` walking the parsed tree. Export exactly
  `MAX_MESSAGE_LENGTH`, `MessageInfo`, `analyzeMessage`, `formatMessage` and
  `isEnglishLocale`. Check: new pure tests green; no other production file
  touched yet.
- [x] 3.2 (max 2 h) Rewire `src/render/i18n.ts`: remove the moved bodies; use
  one `import { formatMessage, isEnglishLocale } from
  '../i18n/message-format.js';` after the catalogs import and a local
  `export { formatMessage };`; remove the `MAX_MESSAGE_LENGTH` export; keep
  locale resolution, translator, Intl helpers and `localeShellCss`
  byte-identical in behavior. Make the catalog adapter, inline stray-`}`
  regression, structural pin and parity tests green without editing any
  expectation; confirm `client-i18n.ts` is untouched and remains import-free.
  Check: `npm run i18n:check`, i18n tests, render-modules test.
- [x] 3.3 (max 2 h) Run `npm run assets` and confirm generated
  `client-bundle.ts`, `styles.ts` and `catalogs.ts` are byte-identical; run the
  report characterization, golden, incident and render suites unchanged.
  Leave the changes uncommitted for the verification/parity/docs sequence and
  final full gate.

## 4. Pre-update facts, parity re-record, pins, docs and verification

- [x] 4.1 (max 2 h) Record pre-update facts and build/package-check: record
  the change-approval record for the parity re-record in
  `openspec/changes/message-format-leaf/gate-evidence.md` (baseline label,
  counts, manifest/public/report hashes, four bundle preChange/ceiling pairs),
  then run `npm run build` and `npm run package:check`; inspect both outputs
  and record them. Do not touch the parity fixture yet.
- [x] 4.2 (max 2 h) Build-parity re-record and pin updates (AC6): follow the
  approved path only (through npm, never direct script on Windows):
  `npm run parity:update -- "--baseline=message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
  Inspect the `test/fixtures/build/parity.json` diff: confirm public hashes and
  report SHA unchanged (else stop) and the exact expected declaration change
  (`+dist/i18n/message-format.d.ts`, changed `dist/render/i18n.d.ts` losing
  `MAX_MESSAGE_LENGTH` and gaining `formatMessage` re-export); counts 90→91
  dist, 87→88 non-map, 106→107 tarball, 83→84 declarations (82→83 `.d.ts`).
  If all four JS bundles are byte-identical keep existing
  `preChangeBytes`/`ceilingBytes` numbers and update only counts/hashes/label;
  if any shifts, diagnose and record old→new deltas (±500 B diagnostic, >2 %
  stop), update `expectedPreChangeBytes` and ceiling pins consistently. Update
  every named pin: `test/tooling/build-parity.test.ts`
  (`EXPECTED_MANIFEST_SHA256` :20-21, baseline tokens :180-181, dist
  :182,184,247,249, tarball :185,187, non-map :193, declarations/hash
  :198-199,252,290, `.d.ts` 82→83 :253-255, bundles :212-227 only per outcome,
  public/report hashes unchanged); `test/report/display-uri-hardening-s9.test.ts`
  line-neutrally at exactly 2,069 lines (:1925-1929 counts 84/84/91/107 and
  measured manifest prefix, :1937-1944 ceilings only per outcome; keep
  display-path/public/report prefixes); `test/pdf/pdf-size-warning-api.test.ts`
  (:198-199 measured manifest hash; keep `dist/pdf.d.ts` hash). Record the
  parity measurements, diff inspection and all pin updates in
  `openspec/changes/message-format-leaf/gate-evidence.md`; verify the
  display-URI test is still 2,069 lines.
- [x] 4.3 (max 2 h) Docs (AC8): update `docs/ARCHITECTURE.md` exact sentence
  "Two shared foundation modules carry localisation: `i18n.ts` owns locale
  resolution, the catalog translator and locale-aware
  number/percent/duration/date helpers, caching `Intl` formatters per
  translator; `client-i18n.ts` owns the browser formatter for the embedded
  `client.*` block, with every `Intl.PluralRules` category and numeric `#`
  parameters." to the "Three localisation modules carry the shared message
  path: `src/i18n/message-format.ts` owns the message grammar, `formatMessage`
  and `analyzeMessage`; ..." replacement in `design.md` AC8 (leave the render
  foundation list at :357-360 unchanged; `src/i18n/message-format.ts` is
  outside `src/render/`); `docs/I18N.md` supported-syntax paragraph "The
  catalog check rejects all of these except a stray `}`, which only the
  renderer rejects." (shared-parser wording covering stray `}` and malformed
  placeholder forms) and the exact mid-sentence clause "the client formatter
  lives in `src/render/client-i18n.ts`." (add shipped-message parity test);
  `DESIGN.md` `i18n.ts`/`client-i18n.ts` bullets. No README, changelog,
  package, `GLOSSARY.md` or other doc edit unless a stale claim is directly
  caused by the moved leaf.
- [x] 4.4 (max 2 h) Pre-review byte/coverage/browser gate (AC5/AC7): run
  `npm run hygiene` and `npm run assets` and confirm generated
  `client-bundle.ts`, `styles.ts` and `catalogs.ts` are byte-identical; run
  `npm run check` (assets, typecheck,
  lint, knip, format, build, coverage) and confirm characterization hashes,
  goldens, report parity SHA, summary/CI/email/history/manifest/capabilities/
  help/version pins and `CLIENT_SCRIPT`/`BASELINE_SCRIPT`/CSS/catalog pins are
  unchanged; record coverage and no new suppression; run `npm run test:e2e` on
  Chromium, Firefox and WebKit (optionally `npm run package:check` before
  review). Task 5.2 remains the post-fixer final full gate. Record results and
  the coordinator-accepted
  DROP-IN no-host-row reason (all observable output bytes identical; no
  adapter, shell markup, print, PDF, email or shim behavior change) in
  `openspec/changes/message-format-leaf/gate-evidence.md`; the fallback if
  revoked is the full five-row host matrix.

## 5. Review, final full gate, commit and handover

- [x] 5.1 (max 2 h) Run the reviewer set SCR, CR, DAR, STR and ILA; add PCA
  if a bundle delta leaves ±500 B or the change counter reaches three. Fix
  findings through a separate fixer; record final verdicts in
  `openspec/changes/message-format-leaf/gate-evidence.md`.
- [x] 5.2 (max 2 h) Explicit final full gate after 4.4 and any fixer pass:
  run `npm run hygiene`, `npm run check`, `npm run test:e2e` and
  `npm run package:check` in the foreground; record all results in
  `openspec/changes/message-format-leaf/gate-evidence.md`. Commit only after
  this full gate is green, using explicit path staging, a conventional prefix
  with the B-057/change reference, and no Co-authored-by trailer. If any fixer
  pass changes files, repeat the full gate before committing.
- [x] 5.3 (max 2 h) Handover: record gate results and any deferred follow-up
  in `openspec/changes/message-format-leaf/gate-evidence.md`; workers do not
  close, archive or publish. B-057 remains open for the other slices;
  `feature-layout-planner` rebases on this landed state (expected counts
  92/108/85/89).

## Stop conditions

- Any report, email, CLI, summary, CI, history, manifest, capabilities, help
  or version output byte differs → stop; never re-pin here.
- Client script/CSS/catalog bytes or length change, or `client-i18n.ts`
  gains an import → stop.
- Valid shipped-message parity fails or requires a behavior change → stop and
  report; do not touch client or server invalid-parameter policies.
- A catalog fixture or the inline stray-`}` regression stops failing with
  file/key, or a non-approved assertion is lost/weakened → stop.
- `dist/index.d.ts`, a public declaration hash or report SHA changes, a
  dependency/export changes, `display-uri-hardening-s9.test.ts` leaves 2,069
  lines, or a bundle delta exceeds 2 % or leaves ±500 B without diagnosis →
  stop/diagnose.
- The approved parity path cannot produce the expected counts/hashes or the
  fixture diff contains an unexpected declaration/file/option change → stop.
- A moved body needs an edit beyond export/rename/import lines → re-open the
  design.
- Any commit is attempted before the final full gate in task 5.2 is green →
  stop and run the gate first.
