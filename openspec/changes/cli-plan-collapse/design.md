# Design — cli-plan-collapse

## Context

Measured on `main` at `7c7eb99` (0.11.1 release, 2027-01-02), using the size
ratchet's newline-terminated line convention:

| File | Lines | Current role |
| --- | --- | --- |
| `src/cli/options.ts` | 339 | `CliOptions` (36 fields, 16-54), `CliOptionsResult` (56-60), `CliFailure` (62-64), `fail`/`fromError` (66-71) and `planOptions` (73-339) |
| `src/cli/plan.ts` | 344 | `CliPlan` (40 fields, 33-95), `CliAction`/`CliPlanResult` (96-104) and `planCli` (106-344) |
| `src/cli/args.ts` | 225 | `parseCliArgs` option table (47-92) and scalar parsers (94-225); untouched |
| `src/cli.ts` | 115 | `USAGE`, `runCli`, main guard; untouched |
| `src/cli/execute.ts` | 618 | `executePlan(plan, io)` and `CliIO`; imports only the `CliPlan` type; untouched |
| `src/cli/paths.ts` | 49 | collision helpers; untouched |
| `src/cli/logo.ts` | 164 | logo validation/reading; untouched |

`planOptions` performs `parseArgs` error mapping, the help/version/capabilities
actions and ordered checks 1-23 (including empty paths, PDF/email/locale/CI
dependencies, value parsing for PDF fields, limits, locale, CI and `--fail-on`,
the at-least-one-output usage failure, logo/history emptiness and
`parseHistoryLimit`), then builds `CliOptions` at `options.ts:294-338` with
36 own fields, always present `inputs`/`json`/`details`/`static`, and every
other key assigned only when present (including empty `--title ''` and
`--pdf-footer ''`; false booleans never assigned).

`planCli` calls `planOptions` first (`plan.ts:106-115`), then validates and
normalizes `attachmentRoots` (`118-131`), runs the untouched asymmetric path
collision checks in order (`142-249`), parses/reads metadata, max size, accent
and logo (`251-262`), derives `mode`, `writes`, `stdout` and `exitCodes`
(`264-293`), builds the base `CliPlan` (`295-305`) and then repeats the
guarded copy of the option fields (`306-343`). That second copy is the mirror
drift risk: a new field must be declared and assigned in both
`CliOptions` and `CliPlan`.

Current observable pins that must stay byte-identical:

- Report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  characterization hashes, goldens, summary/CI/email/history/manifest/index
  bytes unchanged.
- Built CLI spawn pins (`test/cli/cli-equivalence.test.ts:608-658`): help
  `4168` B / `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`,
  version `7` B / `fe8b23410c0d9003e70c141ca726f3c669bbc0bf7e3acb7ba35f23cf7260332b`,
  capabilities `1464` B / `371eeb787f781fe6208724b98808460c69bf463946358d1fa0e672d7b5a322fe`,
  bare usage `4168` B / `8fb22b03…` on stderr.
- Build-parity fixture at this base: dist entries `92`, non-map dist `89`,
  tarball entries `108`, declarations `85` (`84` `.d.ts` + `1` `.d.cts`),
  declaration-manifest SHA
  `49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`;
  `dist/cli/options.d.ts`
  `98d4cc61851561f3a64e02f268914223fe45fe488900d02a79d6fad08a04de03`;
  `dist/cli/plan.d.ts`
  `dfd6715b5c07280837c6d08e7bf73cab40124f83506d8c8d641ddeae0afec63f`;
  public hashes `dist/index.d.ts`
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
  compat `.d.ts` `cfc76693…`, compat `.d.cts` `eaf9f492…`.
- Current bundle `preChangeBytes`/`ceilingBytes`: `dist/cli.js`
  517,728/528,082 B; `dist/index.js` 441,660/450,493 B; compat ESM
  18,761/19,136 B; compat CJS 300/306 B.
- Existing CLI oracles: `test/cli/cli-plan-options.test.ts` (618 lines,
  `planOptions` shape/defaults, actions, purity, single-defect checks 1-23,
  boundaries and precedence), `test/cli/cli-plan.test.ts` (625 lines, full
  plan shape, writes/stdout, messages 32-34 and cross-family precedence),
  `test/cli/cli-plan-paths.test.ts` (975 lines), `test/cli/cli-execute.test.ts`
  (1,503 lines, pinned over-limit), `test/cli/cli-equivalence.test.ts` (659
  lines) and the other 20+ CLI/PDF/email/history/CI suites.
- Structural/seam pins: `test/cli/cli-options-execute.test.ts:281-405`
  asserts `options.ts` exists, owns `resolveLocale`, exports
  `planOptions`/`fail`/`fromError`, and `plan.ts` imports those instead of
  defining them; `test/cli/cli-attachment-roots.test.ts:175-201` asserts
  `planOptions` returns raw roots and only `planCli` validates them;
  `test/cli/pdf-tagged-cli.test.ts:162-198` and
  `test/cli/pdf-sandbox-cli.test.ts:158-193` parse both interface bodies and
  require the PDF field plus all landed siblings in both.
- Docs: `docs/ARCHITECTURE.md:1212-1260` (CLI module map and plan/execute
  description), `GLOSSARY.md:325-332` (CLI plan/execute vocabulary, still
  accurate); `docs/BACKLOG.md:51` is B-108; the report candidate is
  `research-internal/architecture-review-2027-01-02.html` article
  `#cli-options-plan` (lines 220-302).

## Goals / Non-Goals

**Goals**

- Remove the duplicated option field declaration and the second guarded-copy
  block: one declared option field list (`CliOptions`), with `CliPlan`
  inheriting its 30 shared fields and declaring only plan-specific/transformed
  fields, and one spread of shared values in `planCli`.
- Preserve every CLI-observable byte and behavior: first-error order, exact
  messages, path checks, help/usage/version/capabilities bytes, stdout,
  write order, exit codes and report/email/etc. output bytes.
- Keep `options.ts`, `planOptions` and the entire checks 1-23 oracle intact;
  keep `executePlan`, `runCli`, `args.ts`, `paths.ts` and `logo.ts`
  byte-identical.
- Keep the package entry/declaration set unchanged (92/108/85/89),
  `options.d.ts` byte-identical, public declarations and report SHA unchanged,
  and update only the measured internal `plan.d.ts`/manifest/bundle pins
  through the approved npm parity path.
- Keep all existing tests unchanged except the two interface-body structural
  pins and the approved parity pins; add one focused seam test.

**Non-Goals**

- No full deletion of `options.ts`, `CliOptions`, `planOptions`, `fail` or
  `fromError`; no rewrite of `test/cli/cli-plan-options.test.ts` or
  `test/cli/cli-options-execute.test.ts`.
- No behavior, validation, message, error-order, path-collision, stdout,
  write-order, exit-code, report, summary, CI, email, PDF, history, manifest,
  index, client-script, CSS or catalog change.
- No new flag, option field, public export, dependency, config, suppression
  directive, fixture or golden; only the approved `parity.json` re-record.
- No `executePlan` tail dedupe (B-105), `writePdf` signature change (B-104),
  path-check table redesign, other B-101..B-109 candidate, backlog edit,
  version/changelog/tag/stage/publish.

## Chosen seam: smallest reduction, not full collapse

Two shapes were compared:

| Option | Effect | Decision |
| --- | --- | --- |
| Full collapse: delete `options.ts`, move checks 1-23 and `CliOptions` into `plan.ts`, return one object built in one function | Removes mirror, but rewrites the 618-line checks 1-23 oracle (`test/cli/cli-plan-options.test.ts`), reverses the `codebase-structure-ratchet` structural pin (`test/cli/cli-options-execute.test.ts:281-405`), changes `cli-options-execute`/`cli-attachment-roots` contract tests, deletes `dist/cli/options.d.ts` (counts 92/108/85/89 → 91/107/84/88), grows `plan.ts` near the 600-line soft budget | Rejected for this slice as higher risk/churn; revisit only if the smaller shape fails review |
| Smallest reduction: `CliOptions` stays the single option field list in unchanged `options.ts`; `CliPlan` extends `Omit<CliOptions, six transformed/raw keys>` and declares only ten derived/transformed fields; `planCli` spreads the shared fields once and conditionally adds the four transformed values | Removes the duplicate field declaration and the guarded copy block; ordinary new flags touch `args.ts`, `options.ts` (field + validation + one assignment) and `execute.ts` when consumed, with `plan.ts` automatic through inheritance/spread; path/output/derived flags still touch `plan.ts` as they must. All existing CLI oracles, module split, exports and package counts stay intact | **Chosen** |

The six keys omitted from inheritance and the ten fields redeclared on
`CliPlan` are the complete difference between the two records:

| CliOptions field | CliPlan disposition |
| --- | --- |
| `inputs`, `report?`, `pdf?`, `email?`, `history?`, `ciOut?`, `manifest?`, `baseline?`, `index?`, `json`, `failOn?`, `ci?`, `title?`, `locale?`, `static`, `pdfFormat?`, `pdfPaper?`, `pdfFooter?`, `pdfTimeout?`, `pdfHeader?`, `pdfPageNumbers?`, `pdfSandbox?`, `pdfTagged?`, `historyLimit?`, `emailLimit?`, `emailErrors?`, `emailMeta?`, `redactPaths?`, `playwrightGrouping?`, `slowest?` (30 fields) | Inherited unchanged through `Omit` |
| `meta?` | Omitted; parsed into `metadata` (required on plan) |
| `maxSize?` | Omitted; parsed into `maxSizeMb` (required number on plan) |
| `accent?` raw string | Omitted; redeclared `accent?: string` = parsed/validated accent |
| `logo?` raw path | Omitted; read into `logoDataUri?: string` |
| `attachmentRoots?` raw strings | Omitted; redeclared `attachmentRoots?: string[]` = normalized existing real directories |
| `details` required boolean (always `false` or `true`) | Omitted; redeclared `details?: boolean` present only when true |
| Plan-only fields | `mode`, `metadata`, `maxSizeMb`, `logoDataUri?`, `writes`, `stdout`, `exitCodes` plus the three redeclared transformed fields above |

`30 inherited + 10 declared = 40` fields, same semantic shape as today.
`exactOptionalPropertyTypes` stays honest because `Omit` preserves the
optionality of every inherited property and the four transformed fields are
assigned only when defined/truthy (never set to `undefined`).

## Target shape

### `src/cli/plan.ts` (only production file changed)

Keep the existing imports and add the type-only `CliOptions` import to the
existing `./options.js` import:

```ts
import {
  fail,
  fromError,
  planOptions,
  type CliOptions,
} from './options.js';

export interface CliPlan
  extends Omit<
    CliOptions,
    'details' | 'meta' | 'maxSize' | 'accent' | 'logo' | 'attachmentRoots'
  > {
  mode: 'summary' | 'generate';
  details?: boolean;
  metadata: Record<string, string>;
  accent?: string;
  /** Validated data URI, not a path. */
  logoDataUri?: string;
  maxSizeMb: number;
  /** Validated real attachment root directories; absent keeps defaults. */
  attachmentRoots?: string[];
  writes: readonly CliOutputKind[];
  stdout: {
    machine: 'json' | 'ci' | null;
    confirmations: readonly CliConfirmationKind[];
  };
  exitCodes: { readonly success: 0; readonly failure: 1 };
}
```

Keep the existing doc comments/JSDoc on plan-specific fields (`mode`,
`logoDataUri`, `attachmentRoots`, `writes`, `stdout`, `exitCodes`) and keep
every other `planCli` line, order and check unchanged, including the
`attachmentRoots` validation, path checks, try/catch metadata/max-size/accent/
logo block, `mode`/`writes`/`stdout` derivation and actions. Replace only the
`CliPlan` declaration and the construction at `plan.ts:295-343` with:

```ts
  const {
    meta: _meta,
    maxSize: _maxSize,
    accent: _accent,
    logo: _logo,
    attachmentRoots: _attachmentRoots,
    details,
    ...shared
  } = options;
  const plan: CliPlan = {
    ...shared,
    mode,
    metadata,
    maxSizeMb,
    writes,
    stdout: { machine, confirmations },
    exitCodes: { success: 0, failure: 1 },
  };
  if (details) plan.details = true;
  if (accent !== undefined) plan.accent = accent;
  if (logoDataUri !== undefined) plan.logoDataUri = logoDataUri;
  if (attachmentRoots !== undefined) plan.attachmentRoots = attachmentRoots;
  return { ok: true, action: { kind: 'run', plan } };
```

The underscore-prefixed destructured aliases exclude the six keys without
tripping `noUnusedLocals`/oxlint `no-unused-vars` and without a suppression
directive (verified: TypeScript 7 accepts rest-sibling bindings and oxlint
accepts the underscore-prefixed names). `shared` carries exactly the 30
inherited fields, including always-present `inputs`/`json`/`static`; the four
`if` statements preserve the current own-property absence and empty-string
behavior. Object key insertion order changes (not observable in any pinned
output; `toEqual`/`Object.hasOwn`/execute reads are all value/key-presence
based). The raw fields `meta`, `maxSize`, `logo`, raw `accent` and raw
`attachmentRoots` cannot leak into `plan`.

### Unchanged types and exports

- `src/cli/options.ts`: byte-identical. Exports `CliOptions` (the one field
  list for the 30 shared fields + six raw/required fields), `CliOptionsResult`,
  `CliFailure`, `fail`, `fromError`, `planOptions`.
- `src/cli/plan.ts`: exports `CliPlan` (now the inherited projection plus ten
  fields) and `planCli` with the same signature. `CliOutputKind`,
  `CliConfirmationKind`, `CliAction`, `CliPlanResult` stay private.
- No new or removed export anywhere; no public API (`src/index.ts`) change;
  no `package.json`/entry change.

## Data flow (input to single HTML file — unchanged)

```
argv
  -> args.ts parseCliArgs (parse error mapped; PDF ambiguity one-lined)
  -> options.ts planOptions (help/version/capabilities; checks 1-23; CliOptions)
  -> plan.ts planCli
       attachmentRoots normalization -> path collision checks (unchanged order)
       -> metadata / maxSize / accent / logo read
       -> mode / writes / stdout derivation
       -> CliPlan (spread shared fields + derived/transformed fields)
  -> cli.ts runCli: usage/action bytes or executePlan(action.plan, io)
  -> execute.ts executePlan: resolve inputs once, read history/baseline,
     summary or generate report HTML/PDF/email/history/CI/index/manifest,
     warnings, stdout, fail-on gate, exit code
  -> one self-contained HTML file and optional outputs
```

Only the final `CliPlan` construction moves from guarded copies to a spread;
every validation, filesystem read, path-collision order/message, derivation
and execution step stays in its current place. Planning phase order is
normative and untouched: `parseArgs` error → help → version → capabilities →
checks 1-23 in `options.ts:89-292` → `attachmentRoots` (`plan.ts:118-131`) →
index/manifest/history/baseline/out/ci-out/email/pdf path blocks
(`142-249`) → metadata/max-size/accent/logo try block (`251-262`).

## File-level scope

| File | Change |
| --- | --- |
| `src/cli/plan.ts` | Only production edit: import type `CliOptions`; `CliPlan extends Omit<CliOptions, 'details' \| 'meta' \| 'maxSize' \| 'accent' \| 'logo' \| 'attachmentRoots'>` with the ten fields; replace guarded copy block `306-343` with one destructure/spread and four conditional assignments. Every other line (actions, attachment-root validation, path checks, metadata/logo parsing, mode/writes/stdout derivation) stays byte-for-byte in order; the interface/construction reshape is expected to drop roughly 50-60 lines (measure at implementation) |
| `src/cli/options.ts` | None; must remain byte-identical (`4f87690f939845dd…` source hash and `98d4cc61…` declaration hash) |
| `src/cli/args.ts`, `execute.ts`, `cli.ts`, `paths.ts`, `logo.ts`, `capabilities.ts`, `warnings.ts` | None; forbidden to change |
| `test/cli/cli-plan-seam.test.ts` | New test: structural one-field-list/no-guarded-copy pin + runtime own-property matrix + error-order/action anchors (ISTQB classes/boundaries/pairwise below); Red because the structural assertions fail on the pre-change tree |
| `test/cli/pdf-tagged-cli.test.ts` | Update structural pin `:162-198`: require `pdfTagged?: boolean` and all sibling PDF fields on `CliOptions`; require `CliPlan extends Omit<CliOptions, …>` with the exact six-key exclusion set not containing `pdfTagged`/siblings (inherited); keep the boolean `--pdf-tagged` arg check and all runtime plan assertions |
| `test/cli/pdf-sandbox-cli.test.ts` | Same update for `:158-193` with `pdfSandbox` and existing sibling fields; keep arg and runtime assertions |
| `test/fixtures/build/parity.json` | Approved re-record via npm path: baseline label adds `cli-plan-collapse`, `declarationHashes['dist/cli/plan.d.ts']` measured, manifest SHA measured, `bundles['dist/cli.js']` measured if shifted; entries/counts/options hash/public/report hashes unchanged |
| `test/tooling/build-parity.test.ts` | Update `EXPECTED_MANIFEST_SHA256` `:20-21`; add `cli-plan-collapse` baseline token assertion `:180-183`; update comment `:211-216` and `expectedPreChangeBytes` `:217-222` for measured bundle outcome (counts 92/108/85/89 and public/report hashes unchanged) |
| `test/report/display-uri-hardening-s9.test.ts` | Line-neutral within exactly 2,069 lines: update manifest prefix `:1929` and cli ceiling `:1937` only per measured outcome; counts `:1925-1928` (85/85/92/108), display-path hash, public index hash and report prefix stay unchanged |
| `test/pdf/pdf-size-warning-api.test.ts` | Update manifest hash `:198-200` to measured value; keep `dist/pdf.d.ts` hash `:195-197` unchanged |
| `docs/ARCHITECTURE.md` | Insert one sentence after the `planCli` paragraph (`:1233-1238`, after "prints those bytes without a `CliPlan`."): "`CliOptions` is the one option field list: `CliPlan` extends `Omit<CliOptions, 'details' \| 'meta' \| 'maxSize' \| 'accent' \| 'logo' \| 'attachmentRoots'>` and adds only the plan-derived and transformed fields (`mode`, `details`, `metadata`, `accent`, `logoDataUri`, `maxSizeMb`, `attachmentRoots`, `writes`, `stdout`, `exitCodes`), so `planCli` spreads the shared fields once and only assigns transformed fields when present." No other doc change |

Forbidden: every other source/test/fixture/golden/doc file, `src/index.ts`,
`package.json`, `src/cli/capabilities.ts` output, `README.md`,
`docs/CHANGELOG.md`, `docs/BACKLOG.md`, `GLOSSARY.md`, specs and archives; no
new fixture, golden, dependency, suppression directive or spec delta.
`test/cli/cli-plan-options.test.ts`, `test/cli/cli-plan.test.ts`,
`test/cli/cli-plan-paths.test.ts`, `test/cli/cli-options-execute.test.ts`,
`test/cli/cli-attachment-roots.test.ts` and `test/cli/cli-equivalence.test.ts`
must pass **unmodified**.

## Build-parity re-record policy

Approved as part of this change; record the approval in
`openspec/changes/cli-plan-collapse/gate-evidence.md` before running the
update. Use the approved path only: always through npm, never the script
directly on Windows, after `npm run build`.

1. **Record pre-update facts at `7c7eb99`** in `gate-evidence.md`: current
   baseline label (`0.11.1 release on feature-layout-planner over
   message-format-leaf over 0.11.0 release … on 0.9.0 baseline 2b57000`),
   counts 92 dist / 89 non-map / 108 tarball / 85 declarations (84 `.d.ts` +
   1 `.d.cts`), manifest hash `49016604…`, `dist/cli/options.d.ts` hash
   `98d4cc61…`, `dist/cli/plan.d.ts` hash `dfd6715b…`, public hashes
   `1a222efa…` / `cfc76693…` / `eaf9f492…`, report SHA `eba3e404…`, and the
   four bundle `preChangeBytes`/`ceilingBytes` pairs (517,728/528,082;
   441,660/450,493; 18,761/19,136; 300/306).
2. **Update through npm**, preserving `0.11.1`/`feature-layout-planner`/
   `message-format-leaf`/`0.11.0`/`0.10.0`/`0.9.0`/`2b57000` lineage tokens:
   `npm run parity:update -- "--baseline=cli-plan-collapse over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
3. **Inspect the fixture diff** before accepting: entries and counts stay
   identical (92/108/85/89); `dist/cli/options.d.ts` hash is byte-identical;
   only `dist/cli/plan.d.ts` hash and the declaration-manifest hash change (a
   public hash or report SHA change stops the change; if any other declaration
   or file changes, stop); baseline label changes as above.
4. **Bundle outcome policy**:
   - Expectations: `dist/cli.js` shrinks slightly or stays near flat (the
     guarded copy block is replaced by destructure/spread; no interface code
     is emitted); `dist/index.js` and both compat bundles are expected
     byte-identical (the CLI modules are only in the CLI entry).
   - If all four bundles are byte-identical, keep existing baseline/ceiling
     numbers and update only the label, `plan.d.ts` hash and manifest hash.
   - If `dist/cli.js` shifts, diagnose and record the old→new delta in
     `gate-evidence.md` (line-by-line or diff against a temporary pre-change
     build; ±500 B is a diagnostic trigger and requires recording/PCA at
     review; above 2% per bundle is a hard stop). Re-baseline only through the
     approved npm path, then update `expectedPreChangeBytes` in
     `test/tooling/build-parity.test.ts:217-222` and the cli ceiling pin in
     `test/report/display-uri-hardening-s9.test.ts:1937`. Never hand-edit
     ceilings outside that path and never claim an old ceiling unconditionally.
5. **Pinned expectations**: update only the named pins in the file table
   (`build-parity.test.ts:20-21,180-183,211-222`;
   `display-uri-hardening-s9.test.ts:1929,1937` line-neutrally at 2,069 lines;
   `pdf-size-warning-api.test.ts:198-200`). Counts/pins that remain true
   (92/108/85/89, public hashes, report SHA, display-path prefix, pdf hash)
   stay untouched. No assertion is deleted, skipped or loosened.

## Acceptance criteria

- **AC1 — One option field list, no guarded mirror copy.** `src/cli/plan.ts`
  imports `CliOptions` as a type from `./options.js`; `CliPlan` extends
  `Omit<CliOptions, 'details' | 'meta' | 'maxSize' | 'accent' | 'logo' |
  'attachmentRoots'>` and declares exactly the ten plan-specific/transformed
  fields (`mode`, `details`, `metadata`, `accent`, `logoDataUri`, `maxSizeMb`,
  `attachmentRoots`, `writes`, `stdout`, `exitCodes`); none of the 30 shared
  option fields is redeclared in `CliPlan`; `planCli` spreads the shared
  values once and contains no `plan.<field> = options.<field>` guarded copy
  for a shared field (only the four transformed conditional assignments:
  `details`, `accent`, `logoDataUri`, `attachmentRoots`); `src/cli/options.ts`
  still declares `CliOptions` with all 36 fields. Proof: structural assertions
  in `test/cli/cli-plan-seam.test.ts` (source parsing tolerant of formatting
  and line breaks, exact exclusion/key sets, no shared-field redeclaration or
  copy) plus diff scope review; the structural test fails on the pre-change
  tree (Red).
- **AC2 — Plan object behavior and own-property presence unchanged.** For the
  same argv/cwd/filesystem/clock, `planCli` returns the same `CliPlan` values
  and the same own-property presence/absence as today:
  - all 30 shared fields are copied through only when the current code sets
    them (including empty strings `--title ''` and `--pdf-footer ''`, and
    false booleans `details`, `pdfHeader`, `pdfPageNumbers`, `pdfSandbox`,
    `pdfTagged`, `emailErrors`, `emailMeta`, `redactPaths` absent unless
    enabled);
  - raw fields `meta`, `maxSize`, `logo`, raw `accent` and raw
    `attachmentRoots` are never own properties of the plan; `metadata`
    (always object, `--meta` last-wins, empty value allowed), `maxSizeMb`
    (default 10), validated `accent`, `logoDataUri` and normalized
    `attachmentRoots` are present/absent and valued exactly as today;
  - `playwrightGrouping`, `slowest`, `historyLimit`, `emailLimit`, `failOn`,
    `ci`, `locale`, `title`, `pdfFormat`, `pdfPaper`, `pdfFooter`,
    `pdfTimeout`, `pdfHeader`, `pdfPageNumbers`, `pdfSandbox`, `pdfTagged`,
    `emailErrors`, `emailMeta`, `redactPaths` carry the same values and
    presence as today;
  - `writes`, `stdout.machine`/`confirmations`, `mode`, `exitCodes` and
    `inputs`/`json`/`static` are unchanged.
  Proof: new runtime matrix in `test/cli/cli-plan-seam.test.ts`, plus
  `test/cli/cli-plan.test.ts`, `test/cli/cli-plan-options.test.ts`,
  `test/cli/cli-plan-paths.test.ts`, `test/cli/cli-execute.test.ts`,
  `test/cli/cli-attachment-roots.test.ts` and all other existing CLI tests
  pass unmodified. New behavioral matrix assertions pass on both base and
  post-change trees (recorded as baseline equivalence), while AC1 fails on
  base (Red).
- **AC3 — CLI-observable behavior, order and bytes unchanged.** `planOptions`
  checks 1-23 and their messages stay byte-identical (source untouched);
  `planCli` keeps the same action precedence (`parseArgs` error → help →
  version → capabilities → run checks), attachment-root validation before
  conflicts/logo, the untouched asymmetric path-check order/messages
  (`plan.ts:142-249`), the metadata/max-size/accent/logo try block order
  (`251-262`), write/stdout policy and the 0/1/2/3 exit codes. Help/usage/
  version/capabilities bytes stay at the pinned values (4168/`8fb22b03…`,
  7/`fe8b2341…`, 1464/`371eeb78…`, bare usage 4168/`8fb22b03…`). Proof:
  `test/cli/cli-equivalence.test.ts:577-658` built-CLI spawn pins,
  `cli-plan-options` checks 1-23/precedence, `cli-plan.test.ts:461-625`,
  `cli-plan-paths`, `cli-execute`, `cli-gate`, `capabilities` and the new
  action/usage/error-order anchors in `cli-plan-seam.test.ts`; no CLI test
  expectation changes except the two structural interface-body pins.
- **AC4 — No observable byte change.** All report characterization hashes,
  both HTML goldens, report parity SHA `eba3e404…`, summary/CI/email/history/
  manifest/index/capabilities/help/version bytes, client script/CSS/catalogs
  stay identical; no fixture or golden is regenerated except the approved
  `test/fixtures/build/parity.json` re-record; `npm run assets` leaves
  `src/render/client-bundle.ts`, `src/render/styles.ts` and
  `src/i18n/catalogs.ts` byte-identical. Proof: full `npm run check` plus
  `npm run assets` diff check, recorded in `gate-evidence.md`.
- **AC5 — Package and bundle contract.** `npm run package:check` is green;
  dist entries `92`, non-map dist `89`, tarball entries `108`, declarations
  `85` (`84` `.d.ts` + `1` `.d.cts`) stay unchanged; `options.d.ts` stays
  byte-identical (`98d4cc61…`); `plan.d.ts` changes to the inherited
  `CliOptions` projection and has the measured hash; the declaration-manifest
  hash is re-recorded once through the approved npm path with the lineage
  label; public declaration hashes and report SHA are byte-identical.
  Measure all four JS bundles: `dist/cli.js` measured (expected shrink/
  near-flat), `dist/index.js` and compat bundles expected byte-identical; if
  any shifts, diagnose/record the old→new delta per bundle (±500 B
  diagnostic, above 2% stop), re-baseline only through the approved path and
  update all pinned values consistently. Proof: `package:check`, parity diff
  inspection and `gate-evidence.md`.
- **AC6 — Gate green and tests not weakened.** `npm run hygiene`,
  `npm run check` (i18n check, assets, both typechecks, lint, knip, format,
  build, coverage at existing thresholds, no new suppression), `npm run
  test:e2e` on Chromium/Firefox/WebKit and `npm run package:check` are green
  in the explicit final full-gate task after docs, pins and any fixer pass;
  commit only after that gate. No existing assertion is deleted, skipped or
  loosened; the only test edits are the new `cli-plan-seam.test.ts`, the two
  structural interface-body pins in `pdf-tagged-cli.test.ts:162-198` and
  `pdf-sandbox-cli.test.ts:158-193` (still checking the field, siblings, arg
  type and inheritance), the approved parity pin files and the approved
  `parity.json` re-record. Proof: gate outputs + diff review in
  `gate-evidence.md`.
- **AC7 — Docs current and boundaries held.** `docs/ARCHITECTURE.md` gains
  the exact sentence in the file table after the `planCli` paragraph
  (`:1238`); no other doc, README, changelog, package, spec, backlog or
  glossary edit. The change touches no input adapter, report shell, print,
  PDF, email or compatibility-shim behavior; the coordinator-accepted DROP-IN
  no-host-row reason (all observable output bytes identical) is recorded in
  `gate-evidence.md`; fallback if revoked is the full five-row host matrix.
- **AC8 — Evidence and approval.** Record `skip_specs: true`, PIR/DXR
  verdicts and blockers, pre-update pins/facts, Red state, parity diff
  inspection, bundle measurements/diagnosis, coverage, reviewer verdicts,
  DROP-IN reason and final gate results in
  `openspec/changes/cli-plan-collapse/red-run.md`,
  `pir-dxr-evidence.md`, `review-evidence.md` and `gate-evidence.md` as
  created during implementation. Workers do not close, archive or publish.

## Proof and verification plan

1. **Proposal gate:** `openspec validate cli-plan-collapse --strict
   --no-interactive` succeeds for this change folder.
2. **Red:** TDD-Red adds `test/cli/cli-plan-seam.test.ts` and updates the two
   structural interface-body pins, runs them on the base tree and records in
   `red-run.md` that the AC1/structural assertions fail (current `CliPlan` has
   no `extends Omit<CliOptions, …>`/shared fields redeclared/guarded copies
   present) while the baseline behavior matrix and existing CLI/equivalence
   suites pass; paste exact failure output and base file/pin facts.
3. **Green/refactor:** implementer edits only `src/cli/plan.ts` per Target
   shape; run focused suite (`cli-plan-seam`, `cli-plan-options`, `cli-plan`,
   `cli-plan-paths`, `cli-plan-options-execute`/`cli-options-execute`,
   `cli-attachment-roots`, `pdf-tagged-cli`, `pdf-sandbox-cli`,
   `cli-equivalence`, `cli-execute`, `cli-edge`, `cli-gate`, `capabilities`),
   `npm run typecheck`, `npm run lint`, and confirm `git diff -- src` touches
   only `src/cli/plan.ts`. Do not commit yet.
4. **Pre-update facts, build and package check:** record pre-update parity
   facts in `gate-evidence.md`, run `npm run build` and `npm run package:check`,
   inspect and record both; do not touch the parity fixture yet.
5. **Parity re-record and pins:** follow the Build-parity re-record policy
   above; inspect fixture diff; update the named pins; verify
   `display-uri-hardening-s9.test.ts` remains exactly 2,069 lines; record
   measurements, diff inspection and bundle diagnosis in `gate-evidence.md`.
6. **Docs:** insert the exact `docs/ARCHITECTURE.md` sentence; verify no other
   doc changed.
7. **Pre-review byte/coverage/browser gate:** `npm run hygiene`,
   `npm run assets` (generated files byte-identical), `npm run check` with
   coverage and no new suppression, `npm run test:e2e` on all three engines
   (optionally `npm run package:check` before review); verify report/golden/
   characterization/summary/CI/email/history/manifest/index/capabilities/help/
   version/client/CSS/catalog pins unchanged; record results, DROP-IN reason
   and coordinator decisions in `gate-evidence.md`.
8. **Reviews/fixer:** SCR, CR, DAR, STR and SEC (plan.ts owns path planning
   even though path-check lines are unchanged); PCA if a bundle delta leaves
   ±500 B or the change counter reaches three. No CMP (no user-facing feature),
   no UXR (no markup/CSS), no ILA (no locale/catalog change), no PSA. Fix
   findings through a separate fixer; record verdicts.
9. **Explicit final full gate and commit:** after docs/pins and any fixer
   pass, run in the foreground `npm run hygiene`, `npm run check`,
   `npm run test:e2e`, `npm run package:check`, record results, and commit
   only if all green using explicit path staging, a conventional prefix with
   the B-108/change reference, and no `Co-authored-by` trailer. Repeat the
   full gate after any fixer change.
10. **Handover:** record gate results and any deferred follow-up in
    `gate-evidence.md`; workers do not close/archive/publish and do not edit
    the backlog/changelog/version.

## Test plan (new test and ISTQB edges)

**`test/cli/cli-plan-seam.test.ts`** (new, under `test/cli/`, no root
allowlist change, no fixture):

- **AC1 structural pins** (source read from `src/cli/options.ts` and
  `src/cli/plan.ts`, tolerant of formatting/line breaks):
  - `options.ts` still declares `export interface CliOptions` with the shared
    fields (`inputs`, `report`, `pdf`, `pdfTagged`, `slowest`,
    `playwrightGrouping`, `attachmentRoots`, `meta`, `maxSize`, `accent`,
    `logo`, `details`, etc.) and exports `planOptions`, `fail`, `fromError`;
  - `plan.ts` imports `CliOptions` as a type from `./options.js`; `CliPlan`
    extends `Omit<CliOptions, …>` whose extracted key set is exactly the six
    keys; the `CliPlan` body declares exactly the ten fields and none of the
    30 shared fields;
  - removed guarded copy pattern: no `if (options.<sharedField> …) plan.
    <sharedField> = …`; plan construction contains `...shared` and only the
    four transformed assignments (`plan.details`, `plan.accent`,
    `plan.logoDataUri`, `plan.attachmentRoots`).
  This fails on the base tree (Red) and passes after the plan.ts edit.
- **AC2 own-property matrix** (runtime `planCli`; baseline equivalence green
  on base and post-change):
  - minimal plan `[fixture, '--out', report]` and summary `[fixture, '--json']`:
    exact plan shape/values, all absent optional keys (`details`, `meta`,
    `maxSize`, `logo`, `accent`, `pdfFormat`, `pdfPaper`, `pdfFooter`,
    `pdfTimeout`, `pdfHeader`, `pdfPageNumbers`, `pdfSandbox`, `pdfTagged`,
    `historyLimit`, `emailLimit`, `emailErrors`, `emailMeta`, `redactPaths`,
    `attachmentRoots`, `playwrightGrouping`, `slowest`, `failOn`, `ci`,
    `title`, `locale`) have no own property;
  - full flag matrix (all output/option families, repeated `--meta` last-wins,
    empty meta value, `--title ''`, `--pdf-footer ''`, `--details` with
    `--json`, `--redact-paths`, limits boundaries 1/50 and 1/365 if supplied):
    all present values match and raw-only keys `meta`, `maxSize`, `logo` are
    absent from the plan; `accent` is the parsed value, `metadata` is the
    parsed object, `maxSizeMb` is parsed, `logoDataUri` is the data URI;
  - attachment roots: raw `--attachment-root` relative/symlink values are
    normalized/deduped on `plan.attachmentRoots` (existing behavior), raw
    input is not exposed; omitted roots absent;
  - false-boolean/absence boundary: every boolean flag absent is absent from
    the plan; enabled flags present `true`; `details` absent unless true;
  - **decision table / pairwise**: each raw-vs-derived pair (`meta`/
    `metadata`, `maxSize`/`maxSizeMb`, `logo`/`logoDataUri`, raw vs validated
    `accent`, raw vs normalized `attachmentRoots`) tested present and absent,
    plus mixed flags across families;
  - **error-order anchors**: representative multi-defect argv pin first error
    and exit path: early scalar value error (`--pdf-timeout abc`) beats a
    later path collision; path collision beats later `--meta` parsing;
    `--capabilities` conflict beats other checks; `--help`/`--version`
    precedence; bare usage. Assert `planCli` structured result (and one
    `runCli` exit-2 first stderr line) without duplicating the full checks
    1-23 table already in `cli-plan-options.test.ts`.
  - **degenerate/negative**: invalid raw values (`--max-size 0`, `--accent
    red`, invalid `--meta`, missing logo) still fail with their existing
    messages before a plan is returned (the plan never carries raw fields).
- **ISTQB coverage**: equivalence classes for inherited vs transformed vs
  plan-only fields and present/absent/empty/false states; boundary values for
  empty strings, numeric boundaries carried by existing suites, absence
  boundary; decision table for raw-to-derived mapping and boolean presence;
  state transition argv → `CliOptions` → path validation → `CliPlan` failure/
  success; pairwise flag combinations; negative/error precedence.
- Existing CLI suites stay untouched: the complete checks 1-23 oracle
  (`cli-plan-options.test.ts`), full plan/writes/stdout/precedence
  (`cli-plan.test.ts`), path identity/containment/collisions/logo
  (`cli-plan-paths.test.ts`), module/helper contract
  (`cli-options-execute.test.ts`), raw roots (`cli-attachment-roots.test.ts`),
  execute write order/failure points (`cli-execute.test.ts`), built-CLI
  equivalence pins (`cli-equivalence.test.ts`), plus all other CLI/PDF/email/
  history/CI/gate/detail/static/locale/redact/index/manifest tests.

## Hard parts and risks

- **Own-property absence and `exactOptionalPropertyTypes`.** Spread copies
  keys, not `undefined` placeholders; the four transformed fields must be
  conditionally assigned exactly as today (`details` truthy, `accent` defined,
  `logoDataUri` defined, `attachmentRoots` defined), and `details` must be
  removed from `shared` or it would appear as `false`. Empty strings must stay
  present. Mitigation: explicit destructure/rename and AC2 matrix covering
  empty strings, false booleans, absent keys and raw-field leaks; stop if any
  `Object.hasOwn` result changes.
- **Type inheritance and declaration emit.** `CliOptions` must stay the one
  field list without creating a runtime cycle: `options.ts` does not import
  `plan.ts`; `plan.ts` imports `CliOptions` as a type only. `plan.d.ts` changes
  and imports `CliOptions`; `options.d.ts` must stay byte-identical and
  `dist/index.d.ts`/compat hashes unchanged. Mitigation: typecheck both
  projects, build, declaration pin review, parity diff inspection; stop if
  `options.d.ts` or a public hash changes.
- **Two structural pins parse interface bodies.** `pdf-tagged-cli.test.ts:162-198`
  and `pdf-sandbox-cli.test.ts:158-193` currently regex both `CliPlan {` and
  `CliOptions {` blocks. Updating them must keep the field and all landed
  sibling checks and add inheritance/exclusion proof, rather than deleting the
  assertions; runtime plan tests still assert `pdfTagged`/`pdfSandbox`
  presence and absence. Mitigation: exact update in file scope; reviewer STR/CR
  checks no weakened pin.
- **Lint on rest-excluded bindings.** TypeScript ignores unused rest siblings,
  but oxlint flags unused destructured names; underscore-prefixed aliases are
  accepted by both (verified in a temp probe) with no suppression directive.
  If formatting/lint still objects, use an explicit key-exclusion helper rather
  than a suppression; stop if a directive would be needed.
- **Bundle/declaration churn and parity pins.** Removing the guarded copy block
  should shrink `dist/cli.js` slightly or leave it near flat; tsdown rename
  cascades can still shift unrelated bytes. `dist/index.js`/compat are expected
  untouched. `plan.d.ts` and manifest hash inevitably change. Mitigation:
  record pre-update facts, use the approved npm parity path only, inspect the
  diff, diagnose every bundle delta (±500 B diagnostic; >2% stop), update only
  measured pins, keep `display-uri-hardening-s9.test.ts` at exactly 2,069
  lines.
- **Error-order regression hiding in code motion.** The change must not move or
  reorder `planCli` checks while reshaping the constructor. Keep every line
  outside the interface/construction untouched; existing checks 1-23,
  cross-phase precedence and path-collision tests are the oracle; stop if any
  first-error message/order changes.
- **Full-collapse temptation.** Do not opportunistically delete `options.ts`,
  `CliOptions`, `planOptions` or the old oracles in this change; if review
  judges the remaining `CliOptions` intermediate unacceptable, stop and reopen
  the design rather than widening scope.
- **Coverage.** No new production branch is added beyond the existing four
  conditional assignments (already executed by existing flags/tests); keep
  coverage thresholds green; no threshold lowering or suppression.

## Rollback

One internal refactor commit (plus docs/parity pins in the same change
scope). Revert the change; no schema, public API, option, dependency, data or
output migration exists. The parity fixture and measured pins return to the
`7c7eb99` baseline (counts 92/108/85/89, manifest `49016604…`, `plan.d.ts`
`dfd6715b…`, bundle pairs 517,728/528,082; 441,660/450,493; 18,761/19,136;
300/306) with the code revert; `options.ts`/`args.ts`/`execute.ts` never
changed.

## ADRs and references

- ADR 0002 (one package, ESM, Node 22+) — unchanged module/package shape,
  exports and dependency surface.
- ADR 0005 (server-rendered shell) — report pipeline, renderer and one HTML
  output unchanged.
- `docs/agents/internal-seam-template.md` — `skip_specs: true`, no spec delta,
  byte-identity contract, per-bundle expectations and ±500 B / 2% stop rule.
- `openspec/specs/test-infrastructure/spec.md` "Keep all emitted declarations
  byte-identical" — approved `npm run parity:update` only after confirming
  public hashes and report SHA unchanged.
- `CONTRIBUTING.md` — build-parity re-baseline needs lead approval; this
  change's approval covers the measured re-record.
- Archived precedents: `2026-11-26-0.7-cli-plan-execute` (plan/execute seam,
  `planOptions` test seam and path-order contract),
  `2026-12-28-codebase-structure-ratchet` (options/plan split),
  `2027-01-02-message-format-leaf` and `2027-01-02-feature-layout-planner`
  (approved npm parity update, lineage tokens, line-neutral display-URI pin,
  PIR/DXR and DROP-IN evidence conventions).

## Estimate

TDD-Red ≈ 1 h (new seam test, two structural pin updates, red-run evidence);
implementer ≈ 1 h (`plan.ts` field-list reshape); proofs, parity re-record,
browser gate and docs ≈ 1.5-2 h; review/fixer ≈ 0.5-1 h. About 4-5 h total,
two workers, no new dependency, no new fixture file.

## Stop conditions

- Any report, email, CLI stdout/stderr/help/usage/version/capabilities,
  summary, CI, history, manifest, index, characterization, golden or
  client/CSS/catalog byte changes, or any first-error order/message, path
  check, stdout policy, write order or exit code changes → stop; never re-pin.
- `src/cli/options.ts`, `args.ts`, `execute.ts`, `cli.ts`, `paths.ts`,
  `logo.ts`, `capabilities.ts`, `warnings.ts`, `src/index.ts` or any other
  non-`plan.ts` production file changes → stop (a needed extension is a
  design change).
- `CliPlan` redeclares a shared field, leaks a raw field (`meta`, `maxSize`,
  `logo`, raw `accent`, raw `attachmentRoots`), carries `details: false` or a
  false boolean, or changes own-key presence/values → stop.
- `dist/cli/options.d.ts` changes, a public declaration hash or report SHA
  changes, declaration/entry counts change from 92/108/85/89,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, a bundle delta
  exceeds 2 % per bundle, or a ±500 B delta is left undiagnosed → stop/diagnose.
- The approved npm parity path cannot produce the expected measured
  fixture values, or the fixture diff contains an unexpected declaration/file/
  option/entry change → stop.
- A structural or parity pin can only be updated by deleting, skipping or
  loosening an assertion, or a new suppression directive/dependency/export/
  fixture is needed → stop.
- A new ordinary flag would still require a per-field guarded copy in
  `plan.ts` after this shape, or a reviewer finds the mirror not removed →
  stop and reopen the design rather than widening scope.
- Any commit is attempted before the explicit final full gate is green → stop
  and run the gate first.
