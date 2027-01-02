# Proposal

## Why

The same small ICU message grammar is implemented more than once:

- `src/render/i18n.ts` owns the server parser/formatter (`formatMessage`,
  `MAX_MESSAGE_LENGTH`, the parse cache and the `Intl` plural/number caches).
- `test/i18n/i18n-catalog.test.ts` carries a second grammar scanner
  (`closingBrace`, `HEADER`, `pluralBranches`, `scanMessage`,
  `placeholdersOf`) to validate placeholders and active plural categories.
  The two accepters do not agree: `docs/I18N.md` records that a stray `}` is
  rejected only by the renderer, and the current scanner also accepts
  `{name,}`, `{name extra}`, `{name{foo}}` and `{name!}` while the runtime
  parser rejects them. Other drift can enter the test scanner independently
  of runtime changes.
- `src/render/client-i18n.ts` implements the browser subset with a compact
  regular-expression formatter. Its invalid-parameter policy differs on
  purpose and is pinned (`test/render/client-i18n.test.ts:49-55`: a missing
  or non-numeric plural count becomes `0`; the server throws in
  `test/i18n/i18n.test.ts:251-264`). The round-1 review also verified zero
  server/client divergence over all 232 `en` + 232 `de` catalog keys with
  numeric boundary values `0/1/2/5/1234` (2,320 cases), and zero divergence
  for representative valid string/empty/edge probes including `de-AT`,
  excluding that already-pinned invalid-plural policy split.

The catalog/runtime divergence is a real quality gap: the catalog gate can
accept messages the runtime later rejects. At the same time the browser
formatter cannot be merged into the server formatter without either changing
pinned behavior or growing `CLIENT_SCRIPT`, which is currently 17,487 bytes
against a strict 17,500-byte cap (13 B headroom) and whose bytes are embedded
in every report. That full merge is therefore out of scope for a zero-behavior
0.11.1 refactor.

This slice is the safe part of the session review's "one ICU message parser"
candidate (`docs/research/architecture-session-2026-11.md`, item 6; B-057):
one server/catalog parser leaf, the catalog check consuming that parser, and
one parity test pinning the server and browser formatters over every shipped
catalog key with valid numeric, string, empty, missing non-plural and edge
probes (excluding the pinned invalid-plural split). The browser formatter
stays a documented compact adapter. It is the first 0.11.1 slice;
`feature-layout-planner` rebases on it afterwards.

No remote tracking issue exists for this slice; the tracker is the local
backlog row B-057 and the audit note
`docs/research/architecture-2027-01.md`. If an issue is opened for this work,
one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add one internal leaf `src/i18n/message-format.ts` (~235-245 lines) that
  owns the message grammar, parser cache, `formatMessage`,
  `MAX_MESSAGE_LENGTH`, the shared English-locale predicate, and exposes
  `analyzeMessage` so the catalog check inspects the exact AST the runtime
  parses.
- `src/render/i18n.ts` keeps locale resolution, the catalog translator,
  locale-aware number/percent/duration/date helpers and `localeShellCss`; it
  imports the leaf with one `import { formatMessage, isEnglishLocale } from
  '../i18n/message-format.js';` statement plus a local
  `export { formatMessage };` and removes its `MAX_MESSAGE_LENGTH` export
  (moved to the leaf).
- Replace the duplicate grammar scanner in `test/i18n/i18n-catalog.test.ts`
  with the leaf's `analyzeMessage`; the active-plural-category and
  placeholder-parity checks stay in the catalog test as policy on top of the
  shared parse. Add one inline catalog boundary regression case for a stray
  `}` using `validatePair(...)` (no new i18n fixture; render/E2E fixtures and
  goldens stay frozen; only the approved `test/fixtures/build/parity.json`
  re-record changes).
- Add `test/i18n/message-format.test.ts`: pure `analyzeMessage` and error
  tests, a structural pin that the parser lives only in the leaf, and a
  cross-formatter parity table over every shipped English and German catalog
  key with valid numeric boundary values, non-plural string/empty/missing/
  edge probes and `de-AT`.
- Update the i18n documentation: the catalog check now shares the runtime
  grammar, so the stray-`}` exception and the extra accepted forms are
  removed and the leaf and browser adapter responsibilities are named.
- Re-record the build-parity fixture (part of this change's approval) and
  the pinned declarations and test expectations listed in `design.md` (this
  change adds one internal declaration and changes `dist/render/i18n.d.ts`);
  no runtime or report bytes change.

Out of scope, deliberately:

- any change to report, email, summary, CI, history, manifest, PDF, CLI or
  client bytes; any change to `src/render/client-i18n.ts`,
  `src/render/report-client.ts`, `src/render/client-bundle.ts`,
  `src/i18n/catalogs.ts`, `src/i18n/locales/*.json`, CSS or E2E behavior;
- unifying the browser formatter with the server parser, changing the browser
  missing/invalid-plural policy, raising the 17,500-byte client budget or
  re-pinning report bytes;
- changing any catalog key, copy, placeholder, plural branch, locale,
  supported syntax, error contract for invalid runtime catalogs, public API
  or package dependency;
- any fixture or golden change other than the approved
  `test/fixtures/build/parity.json` re-record listed in `design.md`; the
  render/E2E fixtures and goldens stay frozen;
- the filter seam, the render context, output-path planning, the attachment
  ledger, input registry, layout planner (`feature-layout-planner` is a
  separate later change), B-073 verification items, B-091, B-092, B-020,
  B-023, B-024 or B-100;
- a version bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is an internal seam with `skip_specs: true`
accepted by the coordinator per `docs/agents/internal-seam-template.md` and
the archived `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary`, `2026-11-28-report-view-split`,
`2026-11-28-sidecar-reader` and `2026-11-29-path-identity` precedents. The
catalog check's stray-`}` and malformed-placeholder tightening is a test-only
validation correction covered by AC3 and pinned by the inline catalog
boundary regression case; no runtime behavior or main spec changes.
Acceptance criteria AC1-AC8 live in `design.md` and are exercised by the
tests named in `tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts` is untouched; `dist/index.d.ts` and
  the public declaration hashes stay byte-identical; no dependency, option,
  catalog key or schema changes.
- Output bytes: unchanged. Report characterization hashes, goldens, report
  parity SHA `eba3e404…`, summary, CI, email, history, manifest,
  capabilities, help and version bytes stay identical; the client script
  (17,487 B, `CLIENT_SCRIPT_SHA256` `fb906f80…`), `BASELINE_SCRIPT`, CSS and
  catalogs stay untouched.
- Catalog validation: future invalid catalog text now fails the same parser
  the runtime uses (stray `}`, `{name,}`, `{name extra}`, `{name{foo}}`,
  `{name!}` and every other parser rejection), while the active-category and
  placeholder-parity checks remain in the catalog test. Shipped catalogs are
  unchanged; all existing checker fixtures still fail with file and key, and
  the new inline stray-`}` regression case does too.
- Package (single-slice baseline at current `main`): one new internal
  declaration `dist/i18n/message-format.d.ts`; `dist/render/i18n.d.ts` loses
  the `MAX_MESSAGE_LENGTH` declaration and gains the `formatMessage`
  re-export from the leaf. Dist entries 90 → 91, non-map dist 87 → 88,
  tarball entries 106 → 107, declarations 83 → 84 (82 → 83 `.d.ts` plus one
  `.d.cts`). If `feature-layout-planner` later lands on top, its counts are
  expected 92/108/85/89; always re-measure at the implementation base.
- Build-parity re-record: part of this change's approval, using the approved
  npm path only with a baseline label preserving the `0.9.0` / `2b57000`
  lineage tokens; see `design.md` for the recorded baseline facts, diff
  inspection, bundle outcome policy and every pinned test update.
- Bundles: expected near-flat for `dist/index.js` and `dist/cli.js` (the
  same parser code moves behind a module boundary; tsdown/bundler rename or
  shift cascades may change unrelated bytes) and near-flat for the compat
  bundle. If all bundles stay byte-identical, existing baselines/ceilings
  keep their numbers; if any shifts, re-baseline only through the approved
  parity path, diagnose and record the old→new delta (±500 B diagnostic,
  above 2 % stop) and update the pinned expectations consistently.
- Test surface: one new test file; the catalog test replaces its private
  scanner with the shared leaf and adds the inline stray-`}` regression;
  `test/render/render-modules.test.ts` updates the expected `i18n.ts` import
  list; the approved parity-pin files `test/tooling/build-parity.test.ts`,
  `test/fixtures/build/parity.json`,
  `test/report/display-uri-hardening-s9.test.ts` (line-neutral within its
  2,069-line pin) and `test/pdf/pdf-size-warning-api.test.ts` change only
  their measured pins. No assertion is weakened, skipped or deleted.
- DROP-IN: coordinator accepted the no-host-row exception for this
  byte-identical change (all observable output bytes stay identical; no
  input adapter, report shell markup, print, PDF, email or compatibility-shim
  behavior changes). The byte-identity reason will be recorded in
  `openspec/changes/message-format-leaf/gate-evidence.md`; the fallback if
  revoked is the full five-row host matrix, since the moved formatter is
  shared by every report/email/PDF host row.
