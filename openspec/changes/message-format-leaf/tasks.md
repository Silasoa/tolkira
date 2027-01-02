# Tasks — message-format-leaf

Estimate: 6-7 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/parity/browser/
docs ≈ 2 h, fixer ≈ 1 h), two workers, no new dependency, no new fixture file.
This change lands first; `feature-layout-planner` rebases on it afterwards.

## 1. Contract and pre-implementation review

- [ ] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact parser line ranges in
  `src/render/i18n.ts` (12-19, 32-55, 107-212, 214-279; ~235-245-line leaf),
  the catalog scanner range in `test/i18n/i18n-catalog.test.ts`, the new leaf
  interface and single-import/local-export shape, the inline stray-`}`
  catalog boundary regression, the numeric + string/empty/missing/edge parity
  probes, the build-parity re-record policy and every pinned test update.
- [ ] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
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
- [ ] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record the
  verdicts, resolutions and the coordinator's accepted `skip_specs` / parity
  re-record / DROP-IN decisions in
  `openspec/changes/message-format-leaf/gate-evidence.md`.

## 2. TDD-Red

- [ ] 2.1 (max 2 h) Before moving code, verify the planned parity table
  against the current tree and record the result in
  `openspec/changes/message-format-leaf/red-run.md`: compare `formatMessage`
  and `createClientFormatter` over all 232 `en` + 232 `de` keys with numeric
  boundary values `0/1/2/5/1234` (2,320 cases), plus representative valid
  non-plural string probes (`'Ada'`, `''`, `'a{name}#b'`, long text), missing
  non-plural parameters and `de-AT`, excluding invalid plural parameters; also
  record the current scanner acceptance probes (`}`, `{name,}`,
  `{name extra}`, `{name{foo}}`, `{name!}`) and the expected 0-divergence
  baseline. If any valid shipped message diverges, stop and report it.
- [ ] 2.2 (max 2 h) Add `test/i18n/message-format.test.ts` only: structural
  pin (`src/i18n/message-format.ts` exists and imports no project module;
  `src/render/i18n.ts` declares none of the parser/formatter functions, uses
  one import from the leaf and exports `formatMessage` locally),
  `analyzeMessage` shape/edge/error tests typed through `MessageInfo` and
  using `MAX_MESSAGE_LENGTH` (plain and plural placeholders, branch
  placeholders, duplicates, `pluralParams`, categories, empty text, cached
  determinism and every invalid family including stray `}`, `{name,}`,
  `{name extra}`, `{name{foo}}`, `{name!}`), and the cross-formatter parity
  table over every shipped `en`/`de` key with the numeric boundary and
  non-plural string/empty/missing/edge + `de-AT` probes. Update
  `test/render/render-modules.test.ts` expected `i18n.ts` imports to exactly
  `['../i18n/catalogs.js', '../i18n/message-format.js']`.
- [ ] 2.3 (max 2 h) Replace the local grammar in
  `test/i18n/i18n-catalog.test.ts` with the thin `analyzeMessage` adapter
  (keeping `where`, active plural categories and placeholder parity), leaving
  all fixture expectations and shipped catalog key-count assertions unchanged;
  drop the moved `MAX_MESSAGE_LENGTH` import. Add one inline `validatePair`
  stray-`}` boundary regression case (no new fixture file) and assert its
  error names file and key. Record the Red state in
  `openspec/changes/message-format-leaf/red-run.md`: the new test cannot
  collect because the leaf is missing; the catalog test cannot resolve
  `analyzeMessage`; the render-modules import assertion fails. No existing
  assertion is deleted, skipped or loosened.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 (max 2 h) Create `src/i18n/message-format.ts` with the parser node
  types, parse cache, `pluralRules`/`numberFormat` caches,
  `MAX_MESSAGE_LENGTH`, `invalid` through `parse`, `isEnglishLocale`
  (renamed from `isEnglish`), `hashValue`, `paramValue`, `pluralValue`,
  `formatNodes` and `formatMessage` moved verbatim from
  `src/render/i18n.ts` (lines 12-19, 32-55, 107-212, 214-279), plus
  `analyzeMessage` walking the parsed tree. Export exactly
  `MAX_MESSAGE_LENGTH`, `MessageInfo`, `analyzeMessage`, `formatMessage` and
  `isEnglishLocale`. Check: new pure tests green; no other production file
  touched yet.
- [ ] 3.2 (max 2 h) Rewire `src/render/i18n.ts`: remove the moved bodies; use
  one `import { formatMessage, isEnglishLocale } from
  '../i18n/message-format.js';` after the catalogs import and a local
  `export { formatMessage };`; remove the `MAX_MESSAGE_LENGTH` export; keep
  locale resolution, translator, Intl helpers and `localeShellCss`
  byte-identical in behavior. Make the catalog adapter, inline stray-`}`
  regression, structural pin and parity tests green without editing any
  expectation; confirm `client-i18n.ts` is untouched and remains import-free.
  Check: `npm run i18n:check`, i18n tests, render-modules test.
- [ ] 3.3 (max 2 h) Run `npm run assets` and confirm generated
  `client-bundle.ts`, `styles.ts` and `catalogs.ts` are byte-identical; run the
  report characterization, golden, incident and render suites unchanged.
  Commit the implementation slice locally after `npm run hygiene`.

## 4. Proofs, parity, browser and docs

- [ ] 4.1 (max 2 h) Byte-identity proof (AC5): record the pre-update baseline
  facts in `openspec/changes/message-format-leaf/gate-evidence.md` (baseline
  label, counts, manifest/public/report hashes, four bundle
  preChange/ceiling pairs), then run `npm run check` (assets, typecheck, lint,
  knip, format, build, coverage); confirm characterization hashes, goldens,
  report parity SHA, summary/CI/email/history/manifest/capabilities/help/
  version pins and `CLIENT_SCRIPT`/`BASELINE_SCRIPT`/CSS/catalog pins are
  unchanged; record coverage and no new suppression.
- [ ] 4.2 (max 2 h) Package/bundle and build-parity re-record (AC6): record
  the change-approval record for the parity re-record in
  `openspec/changes/message-format-leaf/gate-evidence.md`, then run
  `npm run build` and `npm run package:check`; follow the approved path only
  (through npm, never direct script on Windows):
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
  `openspec/changes/message-format-leaf/gate-evidence.md`.
- [ ] 4.3 (max 2 h) Browser gate and DROP-IN (AC7/AC8): run `npm run test:e2e`
  on Chromium, Firefox and WebKit; existing browser invalid-parameter tests
  stay unchanged. Record the coordinator-accepted no-host-row exception
  reason (all observable output bytes identical; no adapter, shell markup,
  print, PDF, email or shim behavior change; rows 1 and 3 only if revoked) in
  `openspec/changes/message-format-leaf/gate-evidence.md`.
- [ ] 4.4 (max 2 h) Docs (AC8): update `docs/ARCHITECTURE.md` foundation
  paragraph "Two shared foundation modules carry localisation: `i18n.ts` owns
  locale resolution, the catalog translator and locale-aware
  number/percent/duration/date helpers, caching `Intl` formatters per
  translator; `client-i18n.ts` owns the browser formatter for the embedded
  `client.*` block, with every `Intl.PluralRules` category and numeric `#`
  parameters." (add `src/i18n/message-format.ts` grammar/formatter leaf, keep
  `i18n.ts` locale resolution/translator, note browser parity pin);
  `docs/I18N.md` supported-syntax paragraph "The catalog check rejects all of
  these except a stray `}`, which only the renderer rejects." (replace with
  shared-parser wording covering stray `}` and malformed placeholder forms)
  and "The client formatter lives in `src/render/client-i18n.ts`." (add the
  shipped-message parity test); `DESIGN.md` bullets "- `i18n.ts` - locale
  resolution, catalogs, translator and locale-aware number, percent, duration
  and date helpers; caches `Intl` formatters per translator." and
  "- `client-i18n.ts` - browser formatter for the embedded `client.*` block,
  with every `Intl.PluralRules` category and numeric `#` parameters." (add
  leaf and parity pin). No README, changelog, package, `GLOSSARY.md` or other
  doc edit unless a stale claim is directly caused by the moved leaf.

## 5. Review and handover

- [ ] 5.1 (max 2 h) Run the reviewer set SCR, CR, DAR, STR and ILA; add PCA
  if a bundle delta leaves ±500 B or the change counter reaches three. Fix
  findings through a separate fixer and re-run the gate; record final verdicts
  in `openspec/changes/message-format-leaf/gate-evidence.md`.
- [ ] 5.2 (max 2 h) Run `npm run hygiene` before every commit; one logical
  change per commit with a conventional prefix and a B-057/change reference;
  explicit path staging; no Co-authored-by trailer.
- [ ] 5.3 (max 2 h) Handover: record gate results and any deferred follow-up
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
