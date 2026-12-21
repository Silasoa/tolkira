# S9 revision plan — test impact inventory and effort

Status: spec/design revision for the canonicalize-then-redact S9 contract
(`design.md` §5.3, spec deltas, `tasks.md` §22), updated after PIR/DXR
pre-implementation blockers (rounds 1–3) and the SEC review `@`-boundary
clarification (22.1g): relative paths are never
home/drive/file/dot redacted (canonicalized/trimmed only; byte identity only
when canonical visible text equals input and relative outputs bypass the
absolute leading-marker guard, so scheme-like `http://host/path` stays
byte-identical), scoped fail-closed authority `@` fold (literal
`userinfo@host` in segment 0 or non-empty segment 0 plus the first later
segment `k >= 1` containing a visible `@`, folding segments `0..k` through the
last `@` unless a home/Users/Documents marker appears among segments `0..k-1`;
preserving ordinary path `@` and documenting privacy-first over-drops
`file://server/proj/login@x.feature` -> `x.feature` and
`file://localhost/@scope/pkg` -> `scope/pkg`; split pre-`@` repros
`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
`file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
`proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
`alice`/`bob`/`@localhost`), CSI drive-colon guard with
gap-transparent lookahead over removable controls/escape spans, leading `GAP`
retention with letter-only substitution and visible colon for `[A-Za-z]:`/
`file:` (`a\u0007/b` stays relative `a/b`), drive/file removal before
`mnt`+letter, gap-transparent `%HH` recognition with absorbed GAPs
(`%4\u00071` -> `A`, `%C3%` GAP `A9` -> `é`, `%C3` GAP `%A9` -> `é`) plus gap
absorption across invalid percent bytes, concrete `file:home/<user>` pair,
hidden authority home-root preservation (a gap-bearing authority region is
dropped without emitting its tokens, but if the joined segments `0..k` tokens
or the host tokens contain a home/homePrefix marker it counts as
a home root: a visible `@` is a marker boundary, so split the joined
authority-region tokens and host tokens on every visible `@` and test each
resulting part gap-tolerantly as a standalone candidate (part edge ends the
marker, trailing visible dots/spaces and `GAP` tokens allowed, empty parts
ignored; marker matching ignores surrounding userinfo). A synthetic home
segment is prepended after the dropped authority
before the path tokens so empty/GAP-only/whitespace/dot segment skipping, `..`
resolution with home-root protection and drive/file + `mnt`+letter removal run
first, then the home-pair rule drops adjacent home/homePrefix segments and the
next surviving path segment as the user:
`file://Use\u0007rs/alice/proj/login.feature`,
`file://h\u0007ome/alice/proj/login.feature`,
`//Use\u0007rs/alice/proj/login.feature`,
`file://Use/rs\u0007@localhost/alice/proj/login.feature`,
`file://alice@h\u0007ome/alice/proj/login.feature`,
`file://Use\u0007rs@localhost/alice/proj/login.feature`,
`file://h\u0007ome@localhost/alice/proj/login.feature`,
`//Use\u0007rs@localhost/alice/proj/login.feature` and
`file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
`proj/login.feature`
(`absolute: true`, parts `['proj','login.feature']`),
`file://h\u0007ome/proj/login.feature` -> `login.feature` (parts
`['login.feature']`), pipeline-order
`file://Use\u0007rs/../alice/proj/login.feature`,
`file://Use\u0007rs/./alice/proj/login.feature`,
`file://Use\u0007rs/C:/alice/proj/login.feature`,
`file://Use\u0007rs/\u0007/alice/proj/login.feature` and
`file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
`proj/login.feature`
(`absolute: true`, parts `['proj','login.feature']`), no-path/user-only
`file://Use\u0007rs`, `file://Use\u0007rs/alice` and
`file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`,
parts `[]`), with accepted over-drop
`file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
existing `file://alice\u001b[0@localhost/home/<user>/...` and
`file://<user>\u001b[0@localhost/home/<user>/...` stay `proj/login.feature`),
lone-surrogate removal, exact whitespace/dot wording, declaration/build parity
pins, expanded integration surfaces, coverage/CHANGELOG/fixture/host/build-
parity/bundle-checkpoint/perf-matrix/doc-scan effort, and accepted trade-offs.
No production, test, docs or old `red-run-s9.md` file was changed in this step.

## Measured current S9 suite

Measured after the round-2 rewrite on 2026-12-21 (`vitest run --reporter=json`
for non-perf files; fresh-child perf run for the perf matrix):

- **622 non-perf S9 tests** across six files: 373
  `test/display-uri-hardening-s9.test.ts`, 141
  `test/display-uri-s9.test.ts`, 33 `test/display-uri-utf8-s9.test.ts`, 12
  `test/display-uri-cli-s9.test.ts`, 7
  `test/display-uri-docs-s9.test.ts` and 56
  `test/display-uri-extra-s9.test.ts` executed cases (including table rows).
- **50 perf cases** in `test/display-uri-perf-s9.test.ts` (13 `it`/`it.each`
  declarations expanding to 50 executed rows in fresh coverage-free children).
- `test/display-uri-docs-s9.test.ts` pins public docs/examples only (7 tests;
  no `src/` comment reads, helper names or round-history pins).

## Impact classification

### `test/display-uri-cli-s9.test.ts` (pre-rewrite 5 tests; now 12) — preserve and extend

The original five tests encoded still-required behavior and stay as acceptance
tests:

- user name absent from HTML/summary/model fallback/copy metadata while log
  bodies and raw model URIs stay unchanged;
- named real feature keeps its name while its edge source URI is de-homed;
- CLI JSON/report/Markdown/GitHub/Azure/generic CI surfaces leak no edge user
  name;
- stored baseline URIs are re-normalised through `displayUri` when compared,
  so old encoded URIs still match where the rest of the identity agrees while
  mismatches arise only where the stored fallback feature text changed or the
  old stored display text, after re-normalisation, still differs from the
  current display text;
- compat sidecar raw URI stays unchanged while the report display URI is
  hardened.

Updates: refresh expected display strings only where canonical decoding changes
them; add at least one encoded absolute fixture (`caf%C3%A9.feature` -> café)
and a C1/undecoded edge case; add explicit idempotence assertion for each
surface. Extend surface coverage beyond HTML/summary/model/CI/compat:
- manifest failure row `uri` (`--manifest --details` with edge fixture);
- `--index` Markdown body matches the shared display result and has no user
  name;
- `--details` environment de-homing (producer/runtime/os/cpu/protocol and CI
  name/url/revision/branch/tag path-like values de-homed or omitted);
- step-definition `source` labels in the report (`definitionSource`) and
  summary step `source` (ambiguous/undefined definitions with edge source URI);
- copied failure URI plus report `data-uri`/copy metadata, baseline identity,
  and an encoded compatibility case (raw sidecar URI unchanged while
  report/summary display is hardened). Keep the raw log/attachment/model/
  sidecar assertions unchanged.

### `test/display-uri-s9.test.ts` (pre-rewrite 8 declarations; now 141 executed cases) — preserve + rewrite outputs

Keep the table structure and every privacy case class; update expected values:

- **Preserve as-is:** relative fast-path rows whose canonical visible text
  equals input (`features/login.feature`, `./features/login.feature`,
  `home/<user>/proj/login.feature`, `src/features/...`, `features/%FF.feature`,
  scheme-like `http://host/path`, empty), home-only empty results, adjacent
  home pairs, trailing Windows
  dot/space, encoded authority/localhost/userinfo, dot/`..` cancellation and
  home-root protection, hostile control/bidi/ANSI stripping (expected same
  canonical visible text where no percent escapes are in an absolute surviving
  segment).
- **Rewrite expected to new canonical contract:** relative valid escapes and
  backslashes decode/normalize (`features/caf%C3%A9.feature` ->
  `features/café.feature`, `features/login%20x.feature` -> `features/login
  x.feature`, `features\login.feature` -> `features/login.feature`,
  `.\features\login.feature` -> `./features/login.feature`); relative-with-gaps
  home/dot/drive/file examples and `a\u0007/b` -> `a/b`,
  `a\u0007/Users/alice/proj/login.feature` ->
  `a/Users/alice/proj/login.feature` stay unredacted
  (`home/alice/\u0007proj/...`, `home/\u0007alice/./proj/../...`,
  `C:Users/\u0007alice/...`, `features/file:\u0007home/alice/...`,
  `a\u0007/b`, `a\u0007/Users/...`); scheme-like relative `http://host/path`
  stays byte-identical (not guard-stripped); four-pass/five-pass encoded rows
  now resolve to fixed point (`five-pass encoded separator` ->
  `proj/login.feature`, not raw residual); absolute surviving percent escapes
  decode (`login%20x.feature` -> `login x.feature`, `%68ello.feature` ->
  `hello.feature`, added `caf%C3%A9.feature` -> `café.feature`);
  gap-transparent `%HH` rows decode (`features/%4\u00071.feature` ->
  `features/A.feature`, `features/%\u000741.feature` ->
  `features/A.feature`, `%C3%` GAP `A9` -> `é`, `%C3` GAP `%A9` -> `é`); invalid
  multi-byte literal changes (`%C3%28` -> `%C3(`; `%FF`/`%E0%80%80` stay
  literal); malformed `%` rows keep literal `%ZZ`/`%2`/trailing `%`.
- **Obsolete/remove:** `caps iterative decoding at four passes` assertion and
  any raw-encoding-preservation expectation inside absolute or relative
  canonical sanitized URIs.
- **Timing assertions:** remove the in-process 1 MB/4 MB ratio/timing rows from
  this file; keep a small smoke ceiling or defer all performance rows to the
  fresh-child perf file (no single-sample ratios). Removing the
  `test/display-uri-timing-s9.ts` import orphans that file: delete it or reuse
  it in a new test so knip stays clean.

### `test/display-uri-utf8-s9.test.ts` (pre-rewrite 4 declarations; now 33 executed cases) — rewrite expectations

Privacy/decoding property preserved; old raw-slice wording removed:

- valid multi-byte UTF-8 decodes in absolute/relative fast-path rules;
- invalid bytes stay literal and re-parse-stable (`%FF`, truncated lead,
  overlong `%E0%80%80`, stale continuation bytes) while later valid escapes
  still decode; control-joined `%C3%07%A9` -> `é` via fixed point;
- multi-byte authority host decodes to canonical visible host when emitted
  and idempotent;
- remove `raw slices`/resume-in-later-pass wording and fixtures that depend on
  raw span preservation.

### `test/display-uri-hardening-s9.test.ts` (pre-rewrite 110 tests; now 15 declarations / 373 executed cases)

**Preserve privacy invariants (re-express expected outputs):**

- authority backslashes, encoded authority/userinfo, userinfo removal, remote
  host classification, authority home prefix joins, scoped fail-closed
  authority `@` fold (literal `userinfo@host` in segment 0, or non-empty
  segment 0 plus the first later segment `k >= 1` containing a visible `@`:
  `%2F%40`, `%5C%40`, multi-layer; skipped when a home/Users/Documents marker
  appears among segments `0..k-1`;
  `file://alice%5C%40localhost%5Chome%5Calice%5Cproj` -> `proj`, no `alice`;
  split pre-`@` repros
  `file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`), ordinary path `@` preserved
  (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`,
  `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` ->
  `proj/login@x.feature`) with accepted over-drops
  (`file://server/proj/login@x.feature` -> `x.feature`,
  `file://localhost/@scope/pkg` -> `scope/pkg`), hidden authority gaps dropped
  with hidden home-root preservation via the synthetic home pipeline
  (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, `file://h\u0007ome/proj/login.feature` ->
  `login.feature` with parts `['login.feature']`, pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts
  `['proj','login.feature']`, no-path/user-only `file://Use\u0007rs`,
  `file://Use\u0007rs/alice` and `file://Use\u0007rs@localhost/alice` ->
  `""` with parts `[]`, over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
  existing `file://alice\u001b[0@localhost/home/<user>/...` unchanged;
  visible `@` is a marker boundary splitting authority-region/host tokens into
  parts tested gap-tolerantly, so marker matching ignores surrounding
  userinfo);
- CSI drive-colon guard (gap-transparent lookahead over removable
  controls/escape spans) and gap-aware drive matching with leading-GAP
  retention and letter-only substitution with visible colon
  (`a\u001b[%3A/Users/...`, `a\u001b[%3A/home/...`,
  `a\u001b[0%3A/Users/...`, `a%1B[%3A/Users/...`,
  `a%1B[%3A%5CUsers/...`, `a\u001b[0C%3A/Users/...`,
  `\u001b[0C%3A/Users/...`, `a\u001b[%3A\u0007/Users/...`,
  `a\u001b[%3A\u001b[0m/Users/...`, `\u001b[0f%69le:/home/...` ->
  `proj/login.feature`, absolute true, parts `['proj','login.feature']`;
  relative `a\u0007/b` -> `a/b` and
  `a\u0007/Users/alice/proj/login.feature` ->
  `a/Users/alice/proj/login.feature`, absolute false, parts `[]`);
- drive/file removal before `mnt`+letter
  (`file:///C:/mnt/c/Users/<user>/proj/login.feature`,
  `/C:/mnt/c/Users/<user>/proj/login.feature`,
  `//mnt/c/Users/<user>/proj/login.feature`,
  `file:/mnt/c/Users/<user>/proj/login.feature` -> `proj/login.feature`);
- gap-transparent `%HH` recognition and gap absorption (`%C3%07%A9` -> `é`,
  `%C3%07%28` -> `%C3(`, `features/%4\u00071.feature` -> `features/A.feature`,
  `features/%\u000741.feature` -> `features/A.feature`, `%C3%` GAP `A9` ->
  `é`, `%C3` GAP `%A9` -> `é`), concrete `file:` forms (`file:home/<user>` -> `""`;
  `file:home/<user>/proj/login.feature` -> `proj/login.feature`),
  lone UTF-16 surrogate removal, exact visible whitespace trim set and
  first-visible-non-GAP dot wording;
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

### `test/display-uri-docs-s9.test.ts` (pre-rewrite 9 tests, 597 expectations; now 7 public-contract tests) — obsolete pins replaced

The pre-rewrite file pinned implementation comments, round histories and old
four-pass prose; the rewritten file keeps none of the 597 assertions and instead
replaces them with public contract tests (7 tests) reading docs only, never
`src/`:

- `AGENT-INTERFACE.md` display-URI/migration contract: relative-never-redaction
  and fast-path canonical-text condition, relative-with-gaps home/dot/drive/
  file examples, absolute canonical decoded examples, state machine summary
  (7-bit/CSI including gap-transparent drive-colon guard over removable
  controls/escape spans, leading-GAP retention and letter-only substitution
  with visible colon, osc/dcs/c1/unterminated consume rest, lone surrogates),
  fixed-point and invalid-literal behavior including gap-transparent `%HH`
  (`%4\u00071` -> `A`, `%C3%` GAP `A9` -> `é`, `%C3` GAP `%A9` -> `é`),
  privacy rules including
  scoped authority `@` fold with ordinary path `@` preserved, hidden
  authority home-root preservation via the synthetic home pipeline (segment
  skipping, `..` protection and drive/file removal before the next surviving
  user segment is dropped, with pipeline-order/no-path examples and the
  visible-`@` marker-boundary split of authority-region/host tokens so marker
  matching ignores surrounding userinfo),
  `analyzePath`
  exact shapes, raw surfaces unchanged, re-baseline note; update the line
  ~1643 "removed or collapsed" wording;
- `LIMITATIONS.md` Display URI row: canonical rules, relative-never-redaction
  and canonical relative emission, changed encoded/C1 behavior, deterministic
  hidden-separator whole-segment privacy drop and scoped authority-`@` fold
  (ordinary path `@` preserved), hidden authority home-root preservation
  with visible `@` as a marker boundary and
  its over-drop trade-off, accepted trade-offs (internal GAP never
  emitted and leading GAP retained for matching, decoded absolute re-baseline,
  unterminated 8-bit C1 consume-rest, relative canonicalization, relative
  scheme-like outputs not guard-stripped, standalone package out of scope), no
  four-pass residuals, baseline migration trigger;
- `ARCHITECTURE.md` display-path section and `BACKLOG.md` B-067 resolution
  (~line 136) plus decode-cap decision (~line 1638) rewritten to the canonical
  pipeline/shared result/linearity/privacy, not internal helper names or source
  comments;
- `CI.md` note that decoded display URIs may contain spaces/Unicode and GitHub
  `file=` workspace mapping is best-effort;
- optional tasks check that the revision block exists and no stale "max four
  passes"/"raw slices"/"five-pass residual remains"/"removed or collapsed"/old
  relative-escape byte-identity public-doc claims survive; run a whole-file
  doc-pin scan while preserving S8 doc pins;
- assert public examples only, not internal function names, source legend or
  historical round numbers.

### `test/display-uri-perf-s9.test.ts` (pre-rewrite 31 cases; now 13 declarations / 50 executed rows) — rewritten entirely

The old 31 rows targeted the removed raw-map/ring/cache/gap-cleanup
implementation (offset-map allocation, 256-entry cache churn,
provisional-separator shape, `fillp` nesting, post-home no-dot gap, C1/CSI
retention, raw ceiling evidence strings). The rewritten file uses fresh-child
absolute-ceiling rows:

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
   ratio guards; nested/alternating/interleaved percent-control chains,
   nested colon-guarded CSI spans, lowercase final escape/drive-colon rows and
   the restored `\u009ba%3A/` / `1\u009ba:/` shapes.

Target roughly 12–16 perf test declarations covering the matrix via `it.each`
with per-row absolute ceilings and recorded headroom; report declarations
versus executed cases separately (13 `it`/`it.each` declarations expand to 50
executed rows). Current measurement is 50 executed rows in fresh coverage-free
children; scaling pairs use calibrated 4× inputs with a `small * 12 + 20 ms`
median guard and absolute ceilings. 4 MB memory ceilings are 320 MiB peak heap
and 448 MiB peak RSS (raised from 256/384 on 2026-12-21 because the measured
worst row was 211.7 MiB peak heap, 17.3% headroom under the old ceiling; the
new ceilings leave 33.8% heap and 36.2% RSS headroom; worst measured 285.7 MiB
peak RSS, retained heap 9.0 MiB, peak arrayBuffers/external 19.07 MiB). Give
every 4 MB/memory row an explicit timeout; keep the whole perf file within the
CI check budget on Linux Node 22/24/26 and record Windows Node 22
coverage/evidence. Keep `test/display-uri-perf-child-s9.ts`
imported by the perf test; delete or reuse `test/display-uri-timing-s9.ts` when
the base test drops its import so knip stays clean.

## New test categories to add (in addition to preserved corpus)

- Percent decoder truth table (valid 1–4 byte UTF-8, invalid lead/continuation,
  overlong, surrogate, >U+10FFFF, truncated, invalid hex, case preservation,
  `+` literal, no normalization, no growth, all-layer fixed point, gap
  absorption across invalid bytes `%C3%07%A9` -> `é` and `%C3%07%28` -> `%C3(`,
  gap-transparent `%HH` recognition `features/%4\u00071.feature` ->
  `features/A.feature`, `features/%\u000741.feature` -> `features/A.feature`,
  `%C3%` GAP `A9` -> `é`, `%C3` GAP `%A9` -> `é`).
- Terminal state machine table-driven tests for every row in `design.md`
  §5.3.1 (7-bit/8-bit introducers, CSI finals/aborts/reprocess, CSI drive-colon
  guard with gap-transparent lookahead over removable controls/escape spans,
  OSC/DCS/APC/PM/SOS terminators, unterminated consume-rest, C0/Cf/Cs/bidi/line
  controls including lone surrogates, one gap per removed span).
- Gap-aware redaction examples from the §5.3.3 table (gap-restored hidden
  markers, chained gaps, escape-split user fragment, hidden authority gap drop
  with hidden home-root preservation via the synthetic home pipeline for
  `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`
  (`absolute: true`, parts `['proj','login.feature']`),
  `file://h\u0007ome/proj/login.feature` -> `login.feature` (parts
  `['login.feature']`), pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  (`absolute: true`, parts `['proj','login.feature']`), no-path/user-only
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`,
  parts `[]`), visible-`@` marker boundary splitting authority-region/host
  tokens into parts tested gap-tolerantly (marker matching ignores surrounding
  userinfo; fold `Users` `GAP` `@localhost` yields matching `Users` `GAP`),
  over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`,
  existing `file://alice\u001b[0@localhost/home/<user>/...` unchanged, scoped
  fail-closed authority `@` fold for `%2F%40`/`%5C%40`/multi-layer across
  segments `0..k` with home-marker discriminator and split pre-`@` repros
  `file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`; ordinary path `@` preserved
  (`proj/login@x.feature`, `@scope/pkg/login.feature`) and accepted over-drops
  `file://server/proj/login@x.feature` -> `x.feature`,
  `file://localhost/@scope/pkg` -> `scope/pkg`,
  leading-GAP retention and letter-only substitution with visible colon
  (`\u001b[0C%3A/...`, `\u001b[0f%69le:/home/...` -> `proj/login.feature`,
  absolute true; `a\u0007/b` -> `a/b`, `a\u0007/Users/alice/...` ->
  `a/Users/alice/...`, absolute false, parts `[]`), CSI guard examples,
  drive-before-`mnt` WSL examples, concrete `file:home/<user>` pair, hidden
  separator merged-segment drop, malformed CSI abort, dots/home root).
- Relative-path contract tests: fast path only when canonical visible text
  equals input (including scheme-like `http://host/path` byte-identical and not
  guard-stripped), canonical relative emission with `analyzePath.path`
  assertions (`features\login.feature`, `.\features\login.feature`,
  `features/caf%C3%A9.feature`, `features/login%20x.feature`), and
  relative-with-gaps home/dot/drive/file examples plus `a\u0007/b` ->
  `a/b`, `a\u0007/Users/alice/proj/login.feature` ->
  `a/Users/alice/proj/login.feature` proving no redaction.
- Deterministic seeded fuzz/property suite: generate strings from `%`, hex,
  `%25`, ESC, C1, controls/bidi, lone surrogates, `/`, `\`, `@`, `:`, `.`,
  `file:`, `home`, `Users`, `Documents and Settings`, drive letters,
  `localhost`, `features`, long repeats, including the split pre-`@` repro
  corpus (`file://alice%2Fbob%40localhost/login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature`,
  `file://alice%5Cbob%5C%40localhost`), hidden authority home-root forms
  (`file://Use\u0007rs/...`, `file://h\u0007ome/...`, `//Use\u0007rs/...`,
  `file://Use/rs\u0007@localhost/...`, `file://alice@h\u0007ome/...`,
  `file://Use\u0007rs@localhost/...`, `file://h\u0007ome@localhost/...`,
  `//Use\u0007rs@localhost/...`, `file://alice@h\u0007ome@localhost/...`) with
  synthetic-home pipeline seeds
  (`file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature`,
  `file://Use\u0007rs/alice`, `file://Use\u0007rs`,
  `file://Use\u0007rs@localhost/alice`,
  `file://h\u0007ome/proj/login.feature`) and
  literal gap-transparent `%HH` forms
  (`%C3%\u0007A9`, `%C3\u0007%A9`, `%C3%07%28`); assert no throw, output single-line/
  no controls/ANSI/lone surrogates, no `\uFFFF` gap sentinel leak,
  `displayUri(display) === display` (repeat twice), `analyzePath` relative
  parts invariant, and structured home/privacy fixtures never leak the user
  segment (`alice`/`bob`/`@localhost`).
- `analyzePath` exact-shape/parity tests for relative/clean-dirty/absolute/
  scheme/authority/drive/UNC, legacy adapter fallback, shared display decision
  parity across summary/model/CI/report/copy/manifest failure row/`--index`
  body/`--details` environment/step-definition `source` labels/baseline/compat
  raw.
- Property/example tests for no global state: interleaved calls with different
  URIs produce same result as isolated calls.
- Fixture additions for scoped authority fold across segments `0..k` plus
  ordinary path `@`/home-marker discriminator and accepted over-drops, hidden
  authority home-root examples (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `@`-boundary `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature`,
  `file://h\u0007ome/proj/login.feature` -> `login.feature` with parts
  `['login.feature']`, pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  with `absolute: true`, parts `['proj','login.feature']`, no-path/user-only
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` with parts `[]`,
  `file://Use\u0007rs/share/proj/login.feature`, existing hidden-authority gaps
  unchanged), split
  pre-`@` repros (`file://alice%2Fbob%40localhost/login.feature` ->
  `login.feature`, `file://alice%2Fbob%40localhost/home/alice/proj/login.feature`
  -> `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`), CSI
  guard with removable-span lookahead, WSL/drive order, leading-GAP retention
  and letter-only substitution, relative-with-gaps (`a\u0007/b`,
  `a\u0007/Users/...`), gap absorption inside `%HH` (`%4\u00071` -> `A`,
  `%C3%` GAP `A9` -> `é`, `%C3` GAP `%A9` -> `é`), concrete `file:home/<user>`
  pair, scheme-like relative fast path, lone surrogates, encoded compat
  raw-URI/display, and manifest/index/environment/step-definition surfaces.
- Build-parity/declaration pins: keep `src/display-path.ts` the only source
  module and `dist/display-path.d.ts` byte-identical; confirm
  `EXPECTED_MANIFEST_SHA256`, 74 declaration hashes, 81 dist / 100 tarball
  entries, the nine render-characterization fixture hashes (plus outline-summary
  and two-run Trends hashes), seven `summary-details` default summary pins and
  two `cli-details` default JSON pins.

## Accepted trade-offs and open questions for re-review

- Internal `GAP` token is never emitted; leading/trailing `GAP` tokens are
  omitted only on emission; gaps are transparent to canonicalization/redaction
  matching (including inside `%HH` recognition), and `GAP` substitution for
  `[A-Za-z]:`/`file:` is restricted to swallowed letters with a visible colon.
- Absolute display text is decoded canonical visible text; stored baseline URIs
  are re-normalised through `displayUri` when compared, so old encoded URIs
  still match where the rest of the identity agrees while mismatches arise only
  where the stored fallback feature text changed or the old stored display
  text, after re-normalisation, still differs from the current display text;
  old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0 (no automatic migration).
- Unterminated 8-bit C1 string introducers consume the remainder (privacy-safe;
  changes the old introducer-only behavior).
- Hidden-separator fold over-drops the merged segment, and the scoped
  encoded-separator authority-`@` fold drops pre-`@` userinfo across segments
  `0..k` when segment `0` is non-empty and the first later segment containing a
  visible `@` is `k` (literal `userinfo@host` in segment `0` still strips
  userinfo), skipping the fold when a home/Users/Documents marker appears among
  segments `0..k-1`. Ordinary path `@` with empty segment `0` or after a home
  marker is preserved; `@` in an ordinary path without an earlier home marker
  may over-drop (`file://server/proj/login@x.feature` -> `x.feature`,
  `file://localhost/@scope/pkg` -> `scope/pkg`). This is a deliberate
  privacy-first trade-off limited to malformed gap/encoded-separator inputs and
  scoped-fold edge cases. Hidden authority regions containing a `GAP` are
  dropped without emitting their tokens, but if their joined tokens or host
  contain a home/homePrefix marker they keep the home-root meaning: a visible
  `@` is a marker boundary, so split the joined authority-region tokens and
  host tokens on every visible `@` and test each resulting part gap-tolerantly
  as a standalone candidate (part edge ends the marker, trailing visible
  dots/spaces and `GAP` tokens allowed, empty parts ignored; marker matching
  ignores surrounding userinfo, e.g. `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` and
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`,
  and `file://Use\u0007rs@localhost/alice` -> `""` with parts `[]`).
  A synthetic home segment is prepended after the dropped authority before the
  path tokens, so empty/GAP-only/whitespace/dot segment skipping, `..`
  resolution with home-root protection and drive/file + `mnt`+letter removal
  run first, then the home-pair rule drops adjacent home/homePrefix segments
  and the next surviving path segment as the user (privacy-first; pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` and
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  with `absolute: true`, parts `['proj','login.feature']`;
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` with parts `[]`;
  `file://h\u0007ome/proj/login.feature` -> `login.feature` with parts
  `['login.feature']`; e.g.
  `file://Use\u0007rs/share/proj/login.feature` over-drops `share` to
  `proj/login.feature`, while existing hidden-authority examples whose tokens
  do not match a home marker (CSI consumes `@`, so no visible `@` boundary)
  stay `proj/login.feature`).
- Relative paths are never home/drive/file/dot-redacted; valid percent escapes
  and backslashes in relative paths canonicalize (decode/normalize), so only
  relative inputs whose canonical visible text equals the input stay
  byte-identical. Relative-form output bypasses the absolute leading-marker
  guard, so scheme-like `http://host/path` stays byte-identical and idempotent.
- Standalone package extraction of display-path is out of S9 scope.
- No remaining product/scope question is open; PIR/DXR re-check should confirm
  the accepted trade-offs and example table, including the round-3 examples
  (split pre-`@` userinfo repros, home-marker discriminator preserving ordinary
  path `@`, accepted over-drops, literal gap-transparent `%HH` forms and the
  `%C3%07%28` intermediate `%C3` GAP `(` trace), round-2 examples (relative
  `a\u0007/b`, leading-GAP CSI/file, concrete `file:home/<user>` pair and
  relative scheme-like fast path) and the hidden authority home-root examples
  (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature` -> `proj/login.feature`,
  22.1g visible-`@` marker-boundary examples
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`,
  `file://Use\u0007rs@localhost/alice` -> `""` with parts `[]`,
  `file://h\u0007ome/proj/login.feature` -> `login.feature` with parts
  `['login.feature']`, 22.1f pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  with `absolute: true`, parts `['proj','login.feature']`, no-path/user-only
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` with parts `[]`,
  over-drop `file://Use\u0007rs/share/proj/login.feature` ->
  `proj/login.feature`).

## Round-2 fixer evidence (2026-12-21)

- Resolved remaining round-2 blockers: O(1) amortized gap-run lookback with
  per-token stack metadata (monolith `meta`: previous non-GAP index for GAPs,
  percent-triple end flag for non-GAPs) plus a plain-printable-ASCII fast path;
  deferred CSI colon-guard abort semantics (pending control/span before a
  non-slash visible token emits the CSI-prefix and deferred GAPs and reprocesses
  the token in GROUND); between-triple GAP absorption across decoded and literal
  triple units using decodePercent unit flags; calibrated 4x scaling pairs with
  `small * 12 + 20 ms` guard; explicit relative metadata and deduplicated
  hardening rows; accurate rule/background sanitisation wording and
  `<user>` placeholder standardisation.
- Fresh-child perf evidence (Windows 11, Node v26.15.1): 50 perf rows pass
  (~70 s); calibrated small medians 26–35 ms with linear ratios 2.5–6.2;
  malformed `%ZZ/` 1/2/4/8 MB medians 211/432/849/1,677 ms, `%`
  103/217/401/836 ms, `%2` 112/230/434/886 ms; old quadratic `%0\u00071`
  60k/120k repeats took 1,386/5,615 ms and fails the calibrated guard/ceiling.
  Worst 4 MB memory: 211.7 MiB peak heap, 285.7 MiB peak RSS, 9.0 MiB retained
  heap, 19.07 MiB peak arrayBuffers/external (ceilings 320/448/96/128 MiB).
- Bundles: `dist/cli.js` 479,370 B (ceiling 479,500, headroom 130),
  `dist/index.js` 409,435 B (ceiling 409,500, headroom 65), compat 18,367/300
  B; `src/display-path.ts` 1,118 physical lines (waiver stays operative);
  full `npm run check` green (3641 passed, 58 skipped); docs stale scan 0 hits;
  strict OpenSpec validation valid. Node 22/24/26 Linux and Windows Node 22 CI
  matrix evidence remains after push; 22.5 stays unticked.

## Effort estimate (after user spec approval)

| Step | Estimate |
| --- | --- |
| PIR + DXR blind review, blocker fold, strict validation | 0.5 day |
| TDD-Red rewrite (6 test files, docs pins, new state-machine/percent/relative/fuzz/perf harness, fixture additions) | 2–2.5 days |
| Implementer (`src/display-path.ts` rewrite, docs scan/update incl AGENT-INTERFACE:1643, BACKLOG:136/:1638, LIMITATIONS/ARCHITECTURE/CI note, pins, Node 22/24/26 + Windows Node 22 perf evidence) | 2.5–3 days |
| Coverage closure to 93/86/95/95 (statements/branches/functions/lines) and orphan `test/display-uri-timing-s9.ts` cleanup/reuse | 0.5 day |
| CHANGELOG S20 migration note, DROP-IN-VALIDATION host record (1440x900/390x844 screenshots; e2e matrix separate), build-parity refresh decision/check | 0.5 day |
| Early bundle-size checkpoint/contingency (479,500/409,500 B ceilings must shrink from 479,396/409,461 B; 104/39 B headroom) | 0.25 day |
| Reviews (SCR/CR/DAR/STR/SEC/PCA + applicable UXR/CMP) and one or two fixer rounds | 1.5–3 days |
| Host rows 1–5, packed tarball checks, full gate + re-runs | 0.5–1 day |
| **Total** | **~8.25–11.25 working days (~66–90 hours)** |

The hidden-authority home-root amendment (22.1e/22.1f/22.1g) adds a handful of
spec examples, test rows and fuzz seeds without a new harness, so the effort
estimate above is unchanged (it fits within the existing TDD-Red/implementer
estimates).

Test-suite size after rewrite: 13 perf declarations covering 50 executed rows
and 622 non-perf executed cases (373 hardening, 141 base, 33 UTF-8, 12 CLI, 7
docs-pin, 56 edge-extra) across six files. The spec task itself edited no tests;
the TDD-Red step later replaced the old pins.
