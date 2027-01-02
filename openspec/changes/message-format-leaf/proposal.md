# Proposal

## Why

The same small ICU message grammar is implemented more than once:

- `src/render/i18n.ts` owns the server parser/formatter (`formatMessage`,
  `MAX_MESSAGE_LENGTH`, the parse cache and the `Intl` plural/number caches).
- `test/i18n/i18n-catalog.test.ts` carries a second grammar scanner
  (`closingBrace`, `HEADER`, `pluralBranches`, `scanMessage`,
  `placeholdersOf`) to validate placeholders and active plural categories.
  The two accepters do not agree: `docs/I18N.md` records that a stray `}`
  is rejected only by the renderer, and other drift can enter the scanner
  independently of runtime changes.
- `src/render/client-i18n.ts` implements the browser subset with a compact
  regular-expression formatter. Its invalid-parameter policy differs on
  purpose and is pinned (`test/render/client-i18n.test.ts:49-55`: a missing
  or non-numeric plural count becomes `0`; the server throws in
  `test/i18n/i18n.test.ts:251-264`).

The documented scanner/runtime divergence is a real quality gap: the
catalog gate can accept a message the runtime later rejects. At the same
time the browser formatter cannot be merged into the server formatter
without either changing pinned behavior or growing `CLIENT_SCRIPT`, which is
currently 17,487 bytes against a strict 17,500-byte cap (13 B headroom) and
whose bytes are embedded in every report. That full merge is therefore out of
scope for a zero-behavior 0.11.1 refactor.

This slice is the safe part of the session review's "one ICU message parser"
candidate (`docs/research/architecture-session-2026-11.md`, item 6; B-057):
one server/catalog parser leaf, the catalog check consuming that parser, and
one parity test pinning the server and browser formatters against every
shipped catalog message. The browser formatter stays a documented compact
adapter.

No remote tracking issue exists for this slice; the tracker is the local
backlog row B-057 and the audit note
`docs/research/architecture-2027-01.md`. If an issue is opened for this work,
one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add one internal leaf `src/i18n/message-format.ts` that owns the message
  grammar, parser cache, `formatMessage`, `MAX_MESSAGE_LENGTH` and the shared
  English-locale predicate, and exposes `analyzeMessage` so the catalog check
  inspects the exact AST the runtime parses.
- `src/render/i18n.ts` keeps locale resolution, the catalog translator,
  locale-aware number/percent/duration/date helpers and `localeShellCss`; it
  imports the leaf and preserves its existing `formatMessage` export name so
  existing callers do not move. `MAX_MESSAGE_LENGTH` is exported from the leaf
  (only the catalog/new grammar tests consume it).
- Replace the duplicate grammar scanner in `test/i18n/i18n-catalog.test.ts`
  with the leaf's `analyzeMessage`; the active-plural-category and
  placeholder-parity checks stay in the catalog test as policy on top of the
  shared parse.
- Add `test/i18n/message-format.test.ts`: pure `analyzeMessage` and error
  tests, a structural pin that the parser lives only in the leaf, and a
  cross-formatter parity table over every shipped English and German catalog
  message with valid parameters.
- Update the i18n documentation: the catalog check now shares the runtime
  grammar, so the stray-`}` exception is removed and the leaf and browser
  adapter responsibilities are named.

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
- the filter seam, the render context, output-path planning, the attachment
  ledger, input registry, layout planner, B-073 verification items, B-091,
  B-092, B-020, B-023, B-024 or B-100;
- a version bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is an internal, behavior-identical seam, so
`skip_specs` is set, following the archived
`2026-11-26-report-pipeline-seam`, `2026-11-28-status-vocabulary`,
`2026-11-28-report-view-split`, `2026-11-28-sidecar-reader` and
`2026-11-29-path-identity` precedents. Acceptance criteria AC1-AC8 live in
`design.md` and are exercised by the tests named in `tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts` is untouched; `dist/index.d.ts` and
  the public declaration hashes stay byte-identical; no dependency, option,
  catalog key or schema changes.
- Output bytes: unchanged. Report characterization hashes, goldens, report
  parity SHA, summary, CI, email, history, manifest, capabilities, help and
  version bytes stay identical; the client script (17,487 B,
  `CLIENT_SCRIPT_SHA256` `fb906f80…`), `BASELINE_SCRIPT`, CSS and catalogs
  stay untouched.
- Catalog validation: future invalid catalog text now fails the same parser
  the runtime uses (including a stray `}`), while the active-category and
  placeholder-parity checks remain in the catalog test. Shipped catalogs are
  unchanged; all existing checker fixtures still fail with file and key.
- Package: one new internal declaration
  `dist/i18n/message-format.d.ts`; the declaration manifest gains one entry
  and `dist/render/i18n.d.ts` changes by the leaf re-export. Tarball entries
  106 → 107, dist entries 90 → 91, declarations 83 → 84 (87 → 88 non-map dist
  entries). The build-parity fixture and its pinned counts/hash are
  re-recorded as an approved build-contract change.
- Bundles: expected near-flat for `dist/index.js` and `dist/cli.js` (the
  same parser code moves behind a module boundary; esbuild rename cascades
  may shift unrelated bytes) and near-flat for the compat bundle. Per-bundle
  ±500 B is the diagnostic trigger and above 2 % is a hard stop.
- Test surface: one new test file; the catalog test replaces its private
  scanner with the shared leaf; `test/render/render-modules.test.ts` updates
  the expected `i18n.ts` import list. No existing runtime assertion is
  weakened, skipped or deleted.
