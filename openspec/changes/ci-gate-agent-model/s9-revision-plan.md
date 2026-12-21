# S9 revision plan — test impact inventory and effort

Status: spec/design revision for the canonicalize-then-redact S9 contract
(`design.md` §5.3, spec deltas, `tasks.md` §22). No production, test, docs or
old `red-run-s9.md` file was changed in this step.

## Measured current S9 suite

`npx vitest list` (non-perf files) and declaration/expansion counting on
2026-12-21:

- **136 non-perf tests** in five files: 110
  `test/display-uri-hardening-s9.test.ts`, 8
  `test/display-uri-s9.test.ts`, 4 `test/display-uri-utf8-s9.test.ts`, 5
  `test/display-uri-cli-s9.test.ts`, 9 `test/display-uri-docs-s9.test.ts`.
- **31 perf cases** in `test/display-uri-perf-s9.test.ts` (18 plain `it(...)`
  declarations + two `it.each` groups of 8 and 5 rows; the earlier "20/31"
  note counts 20 declarations including the two `it.each` declarations vs 31
  executed cases). Total executed S9 cases today: **167** (if only the 20 perf
  declarations are counted the total is 156; the 31 expanded cases are the
  ones that run).
- `test/display-uri-docs-s9.test.ts` currently pins **597 expectations** across
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`,
  `docs/BACKLOG.md`, `red-run-s9.md`, `tasks.md`, `src/display-path.ts` and
  `src/text.ts` (including exact source comments/legend and round evidence).

## Impact classification

### `test/display-uri-cli-s9.test.ts` (5 tests) — preserve

All five tests encode still-required behavior and stay as acceptance tests:

- user name absent from HTML/summary/model fallback/copy metadata while log
  bodies and raw model URIs stay unchanged;
- named real feature keeps its name while its edge source URI is de-homed;
- CLI JSON/report/Markdown/GitHub/Azure/generic CI surfaces leak no edge user
  name;
- pre-hardening edge baseline is a different identity from the hardened one;
- compat sidecar raw URI stays unchanged while the report display URI is
  hardened.

Updates: refresh expected display strings only where canonical decoding changes
them; add at least one encoded absolute fixture (`caf%C3%A9.feature` -> café)
and a C1/undecoded edge case; add explicit idempotence assertion for each
surface. Keep the raw log/attachment/model/sidecar assertions unchanged.

### `test/display-uri-s9.test.ts` (8 expanded tests) — preserve + rewrite outputs

Keep the table structure and every privacy case class; update expected values:

- **Preserve as-is:** relative path unchanged rows (`features/login.feature`,
  `./features/login.feature`, `home/<user>/...`, `src/features/...`, empty),
  home-only empty results, adjacent home pairs, trailing Windows dot/space,
  encoded authority/localhost/userinfo, dot/`..` cancellation and home-root
  protection, hostile control/bidi/ANSI stripping (expected same canonical
  visible text where no percent escapes are in an absolute surviving segment).
- **Rewrite expected to new canonical contract:** four-pass/five-pass encoded
  rows now resolve to fixed point (`five-pass encoded separator` ->
  `proj/login.feature`, not raw residual); absolute surviving percent escapes
  decode (`login%20x.feature` -> `login x.feature`, `%68ello.feature` ->
  `hello.feature`, added `caf%C3%A9.feature` -> `café.feature`); invalid
  multi-byte literal changes (`%C3%28` -> `%C3(`; `%FF`/`%E0%80%80` stay
  literal); malformed `%` rows keep literal `%ZZ`/`%2`/trailing `%`.
- **Obsolete/remove:** `caps iterative decoding at four passes` assertion and
  any raw-encoding-preservation expectation inside absolute sanitized URIs.
- **Timing assertions:** remove the in-process 1 MB/4 MB ratio/timing rows from
  this file; keep a small smoke ceiling or defer all performance rows to the
  fresh-child perf file (no single-sample ratios).

### `test/display-uri-utf8-s9.test.ts` (4 expanded tests) — rewrite expectations

Privacy/decoding property preserved; old raw-slice wording removed:

- valid multi-byte UTF-8 decodes in absolute/relative fast-path rules;
- invalid bytes stay literal and re-parse-stable (`%FF`, truncated lead,
  overlong `%E0%80%80`, stale continuation bytes) while later valid escapes
  still decode; control-joined `%C3%07%A9` -> `é` via fixed point;
- multi-byte authority host decodes to canonical visible host when emitted
  and idempotent;
- remove `raw slices`/resume-in-later-pass wording and fixtures that depend on
  raw span preservation.

### `test/display-uri-hardening-s9.test.ts` (110 tests, 32 describe blocks)

**Preserve privacy invariants (re-express expected outputs):**

- authority backslashes, encoded authority/userinfo, userinfo removal, remote
  host classification, authority home prefix joins;
- prefix/control removal and encoded drive colon/letter/backslash analysis;
- trailing Windows dot/space dot segments and all-dot+space skip;
- malformed CSI abort (`file:///home/a\u001b[%1b%30m/\u0007lice/...` must now
  display `proj/login.feature`, no `lice`), fixed-point five-pass residuals and
  authority userinfo residuals (now safe);
- decoded prefix classification, nested schemes/repeated `file:` chains,
  post-scheme whitespace, encoded leading authority separators, non-BMP
  control removal, full decoded boundary (no 65,536 window), decoded authority
  separator/userinfo split, control adjacency recovery, dirty relative
  analysis (`parts: []`), relative fallback/idempotence invariants;
- rounds 7–14 chained escape/token/privacy matrices: keep every adversarial
  user-leak scenario (home/Users/drive/UNC/authority, hidden separators,
  percent/control/escape splits, gap-heavy chains) but rewrite expected display
  results to canonical decoded text and assert `displayUri(display) ===
  display`, no user/`lice`/`alice`/poison substring, `absolute` and `parts`
  consistency. These become the core privacy corpus; do not delete cases
  merely because their old expected string was a raw residual.

**Obsolete internal/raw assertions to rewrite or remove:**

- `boundary-preserving escape removal`,
  `complete kept-token separator boundaries`, `percent-escape interior
  separator joins`, `contributed-separator raw boundaries`,
  `boundary and doubled separator multiplicity`, and exact `parts` values that
  embed surviving raw encoding (for example `%C3%28`, `%25252541`,
  `%6Cogin`) — replace with canonical decoded visible expectations or remove
  duplicate combinatorial rows that exist only to exercise raw boundary maps;
- CSI final-byte retention matrix / synthetic authority `@` / `AS` bitset
  expectations — replace with gap-model behavior examples (hidden final/
  structural char via gap-restored marker, authority-with-gap dropped);
- single-decoded authority raw-host residual rows (`x%2525252541y/a/b`) —
  expected fixed point canonical decoded host (`xAy/a/b` or equivalent after
  display shortening);
- raw-slice-preservation expectations for surviving chunks; the new contract
  emits decoded visible text for absolute URIs;
- source legend/helper names (`K`, `E`, `Nd`, `GF`, `AS`, `V.r`, etc.) and
  round-specific duplicate rows; consolidate into table-driven privacy,
  state-machine and idempotence tables.

### `test/display-uri-docs-s9.test.ts` (9 tests, 597 expectations) — obsolete pins

The current file pins implementation comments, round histories and old
four-pass prose; keep none of the 597 assertions as-is. Replace with public
contract tests (about 5–6 tests) reading docs only, never `src/`:

- `AGENT-INTERFACE.md` display-URI/migration contract: clean relative byte
  identity incl harmless escapes, absolute canonical decoded examples, state
  machine summary (7-bit/CSI/osc/dcs/c1/unterminated consume rest), fixed-point
  and invalid-literal behavior, privacy rules, `analyzePath` shape, raw
  surfaces unchanged, re-baseline note;
- `LIMITATIONS.md` Display URI row: canonical rules, changed encoded/C1
  behavior, deterministic hidden-separator whole-segment privacy drop, no
  four-pass residuals, baseline migration trigger;
- `ARCHITECTURE.md` display-path section and `BACKLOG.md` B-067 resolution
  mention canonical pipeline/shared result/linearity/privacy, not internal
  helper names or source comments;
- optional tasks check that the revision block exists and no stale "max four
  passes"/"raw slices"/"five-pass residual remains" public-doc claims survive;
- assert public examples only, not internal function names, source legend or
  historical round numbers.

### `test/display-uri-perf-s9.test.ts` (31 cases) — rewrite entirely

All 31 rows target the removed raw-map/ring/cache/gap-cleanup implementation
(offset-map allocation, 256-entry cache churn, provisional-separator shape,
`fillp` nesting, post-home no-dot gap, C1/CSI retention, raw ceiling evidence
strings). Replace with fresh-child absolute-ceiling rows:

1. malformed percent segments (`%ZZ/`, `%`, `%2`) at 1/2/4/8 MB;
2. nested `%25` chains and multi-layer markers (depth 5/8/16) plus deep
   mixed `%2525...68ome` / `%2525252F` authority/userinfo chains;
3. escape repeats: CSI, OSC BEL/ST/ESC-`\`, DCS/APC/PM/SOS, terminated and
   unterminated at 4 MB; repeated single C1 introducers;
4. mixed percent/control/escape token splits (`%6%1B[0m8ome`, chained hidden
   final letters, control-joined UTF-8) and many-gap segment DP (thousands of
   gaps in one segment);
5. markers/separators: repeated literal/encoded `file:` prefixes, repeated
   `home/../`, `/`, `\`, `Users`, drive tokens, authority `@`, 4 MB
   escape-heavy marker paths;
6. overlong/invalid UTF-8 (`%E0%80%80`, `%FF`, `%C3%28`) and 4 MB single
   long-segment heap/arrayBuffers/external/RSS/retained ceilings;
7. linear-scaling pairs with absolute ceilings + median of five (fresh child,
   no coverage), Node 22/24/26 evidence recorded, no fragile single-sample
   ratio guards.

Target roughly 12–16 perf test cases covering the matrix via `it.each` with
per-row absolute ceilings and recorded headroom.

## New test categories to add (in addition to preserved corpus)

- Percent decoder truth table (valid 1–4 byte UTF-8, invalid lead/continuation,
  overlong, surrogate, >U+10FFFF, truncated, invalid hex, case preservation,
  `+` literal, no normalization, no growth, all-layer fixed point).
- Terminal state machine table-driven tests for every row in `design.md`
  §5.3.1 (7-bit/8-bit introducers, CSI finals/aborts/reprocess, OSC/DCS/APC/
  PM/SOS terminators, unterminated consume-rest, C0/Cf/bidi/line controls,
  one gap per removed span).
- Gap-aware redaction examples from the §5.3.3 table (gap-restored hidden
  markers, chained gaps, escape-split user fragment, authority gap drop,
  hidden separator merged-segment drop, malformed CSI abort, dots/home root).
- Deterministic seeded fuzz/property suite: generate strings from `%`, hex,
  `%25`, ESC, C1, controls/bidi, `/`, `\`, `@`, `:`, `.`, `file:`, `home`,
  `Users`, `Documents and Settings`, drive letters, `localhost`, `features`,
  long repeats; assert no throw, output single-line/no controls/ANSI, no
  `\uFFFF` gap sentinel leak, `displayUri(display) === display` (repeat twice),
  `analyzePath` relative parts invariant, and structured home/privacy fixtures
  never leak the user segment.
- `analyzePath` exact-shape/parity tests for relative/clean-dirty/absolute/
  scheme/authority/drive/UNC, legacy adapter fallback, shared display decision
  parity across summary/model/CI/report/copy/baseline/compat raw.
- Property/example tests for no global state: interleaved calls with different
  URIs produce same result as isolated calls.

## Effort estimate (after user spec approval)

| Step | Estimate |
| --- | --- |
| PIR + DXR blind review, blocker fold, strict validation | 0.5 day |
| TDD-Red rewrite (6 test files, docs pins, new state-machine/percent/fuzz/perf harness) | 1.5–2 days |
| Implementer (`src/display-path.ts` rewrite, docs/AGENT-INTERFACE/LIMITATIONS/ARCHITECTURE/BACKLOG, pins, Node 22/24/26 perf evidence) | 2–2.5 days |
| Reviews (SCR/CR/DAR/STR/SEC/PCA + applicable UXR/CMP) and one or two fixer rounds | 1.5–3 days |
| Host rows 1–5, packed tarball checks, full gate + re-runs | 0.5–1 day |
| **Total** | **~6–9.5 working days (~50–75 hours)** |

Test-suite size target after rewrite: about 90–120 non-perf S9 tests (privacy
matrix rows remain; duplicate raw-internal rows and obsolete docs tests are
removed) and 12–16 perf cases covering the larger input matrix. No tests were
edited in this spec task; current pins are expected to stay green until the
TDD-Red step intentionally replaces them.
