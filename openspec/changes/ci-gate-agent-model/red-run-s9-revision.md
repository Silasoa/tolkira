# TDD-Red record — S9 revision (canonicalize-then-redact, B-067)

Date: 2026-12-21. Host: Windows, Node v26.15.1. Production code, docs and the
old `red-run-s9.md` were not edited. The spec gate and user approval are
recorded in commit `4ef1ba7` (tasks 22.2 and 22.3 ticked); the test commit
follows this record.

## Commands

Targeted non-perf Red run:

```text
npx vitest run test/display-uri-s9.test.ts test/display-uri-utf8-s9.test.ts \
  test/display-uri-hardening-s9.test.ts test/display-uri-cli-s9.test.ts \
  test/display-uri-docs-s9.test.ts
```

Targeted perf Red run:

```text
npx vitest run test/display-uri-perf-s9.test.ts
```

Quality checks:

```text
npx tsc --noEmit
npx oxlint --type-aware --max-warnings=0 test/display-uri-s9.test.ts \
  test/display-uri-utf8-s9.test.ts test/display-uri-hardening-s9.test.ts \
  test/display-uri-cli-s9.test.ts test/display-uri-docs-s9.test.ts \
  test/display-uri-perf-s9.test.ts
npm run format:check
npm run lint:dead
npm run hygiene
```

Guard run (existing pins and behavior that must stay unchanged):

```text
npx vitest run test/build-parity.test.ts test/render-characterization.test.ts \
  test/summary-details.test.ts test/cli-details.test.ts \
  test/featureless-messages-docs-s8.test.ts
```

## Results

Non-perf Red (45 declarations, 490 executed cases, 0 skipped):
**113 failed, 377 passed.**

| File | Declarations | Executed | Failed | Passed |
| --- | ---: | ---: | ---: | ---: |
| `test/display-uri-s9.test.ts` | 11 | 141 | 38 | 103 |
| `test/display-uri-utf8-s9.test.ts` | 7 | 33 | 15 | 18 |
| `test/display-uri-hardening-s9.test.ts` | 11 | 300 | 46 | 254 |
| `test/display-uri-cli-s9.test.ts` | 10 | 10 | 8 | 2 |
| `test/display-uri-docs-s9.test.ts` | 6 | 6 | 6 | 0 |
| **Total** | **45** | **490** | **113** | **377** |

Perf Red (12 declarations, 38 executed cases, 0 skipped):
**8 failed, 30 passed** in `test/display-uri-perf-s9.test.ts`.

Guards: **116 passed, 0 failed** — `test/build-parity.test.ts` 11,
`test/render-characterization.test.ts` 11, `test/summary-details.test.ts` 66,
`test/cli-details.test.ts` 16, `test/featureless-messages-docs-s8.test.ts` 12.

Quality: `npx tsc --noEmit` clean; targeted `oxlint --type-aware
--max-warnings=0` clean; `npm run format:check` clean (314 files);
`npm run lint:dead` clean (two pre-existing knip configuration hints only);
`npm run hygiene` clean.

All 113 non-perf and 8 perf failures are runtime assertion failures
(`AssertionError`) caused by the old implementation or old documentation; there
are no syntax, type, import or missing-module errors.

## Failure categories (task 22.4 bullets)

- **Canonicalization / percent fixed point / strict UTF-8** (base 38, UTF-8 15,
  perf fixed-point and invalid-UTF-8 rows): old code preserves surviving raw
  percent encodings (`features/caf%C3%A9.feature`, `proj/login%20x.feature`,
  `proj/%C3%28.feature`), caps decoding at four passes (`file:///%2525252568ome`
  and 8/16-layer forms leak `alice/proj/login.feature`), does not recognize
  GAP-transparent `%HH` (`%4\u00071` stays `%41`), emits `%C3%A9` instead of `é`
  for control-joined bytes, leaves lone surrogates/noncharacters as replacement
  characters instead of removing them, and preserves `%25252541` residuals
  instead of reaching `A`.
- **Terminal state machine, CSI drive-colon guard, C1 consume-rest, controls**
  (hardening 46): old code turns `ESC \` into `/`, leaves C1 string payloads
  visible (unterminated C1 OSC/DCS/SOS/PM/APC returns `apayload`/`proj/...`
  instead of consuming the rest), misses the CSI guard with removable controls
  (`a\u001b[%3A\u0007/Users/...` and `a\u001b[%3A\u001b[0m/Users/...`), does not
  treat the guarded `a:` as a gap-tolerant drive token, drops the following
  letter on a literal BEL (`features/a\u0007b.feature` becomes `features/a`),
  and leaks `lice/proj/login.feature` on the malformed CSI abort.
- **Redaction, authority fold, ordinary path `@` and over-drops** (hardening
  46, CLI fixture/summary): old code leaks split pre-`@` userinfo
  (`alice/bob@localhost/login.feature`, `bob@localhost/proj/login.feature`,
  `alice/bob/@localhost`), does not fold five-pass authority userinfo/home,
  preserves ordinary path `%40` raw, preserves `server/proj/login@x.feature`
  instead of over-dropping to `x.feature`, preserves `@scope/pkg` instead of
  `scope/pkg`, keeps `%2525252541`/`%25252525FF` host residuals raw, and leaks
  `alice@localhost` on the structured seed corpus.
- **Relative, analyzePath and `file:` forms** (base, UTF-8, hardening, CLI
  legacy adapter): old code returns raw encoded relative text instead of
  canonical visible text, keeps `file:home/<user>` relative instead of
  emptying/de-homing it, leaves `%C3%28.feature` raw in legacy fallback, and
  has the old `analyzePath` shape for the split authority fold.
- **Surfaces and migration** (CLI 8 failures): fixture summary/HTML features do
  not match the new canonical names (encoded café, split fold, ordinary path
  `@`, CSI guard, gap percent); CLI JSON still contains `alice`; `--details`
  environment keeps `caf%C3%A9-1`; step-definition sources keep raw encoding;
  the encoded baseline matches the old encoded identity instead of being a
  different identity; compat report/summary keeps `features/caf%C3%A9.feature`
  raw while the sidecar raw URI assertion passes.
- **Docs pins** (6 failures): old public docs lack the approved relative
  sentence, canonical/GAP/state-machine/authority-fold/`analyzePath`/trade-off
  wording, the new CI spaces/Unicode note, and still contain four-pass,
  raw-slice, five-pass-residual, `removed or collapsed` and old relative
  byte-identity claims; the BACKLOG B-067 block and decode-cap decision are
  still the old design.
- **Perf** (8 failures): five-pass/8-layer/16-layer home markers, nested home
  marker scaling and unterminated C1 OSC 4 MB rows fail the canonical expected
  output; `%C3%28` fails expected `%C3(`; `%25` fails expected decoded `%`; the
  slash-bearing escape row fails expected canonical merged segment output. The
  remaining 30 perf rows pass today as absolute-ceiling/linearity guards and
  memory guards.

## Removed or replaced from the old S9 suite

- `test/display-uri-s9.test.ts`: removed the `display-uri-timing-s9.ts` import,
  the in-process 1/4 MB timing tests, the four-pass cap assertion and the old
  raw-encoding expectations; kept the privacy edge/ordinary/home-only cases with
  canonical expected text and added fixed-point, strict-UTF-8, gap-transparent
  `%HH`, lone-surrogate, relative fast-path/canonical emission, `analyzePath`
  exact shapes, no-global-state and relative-with-gaps tests.
- `test/display-uri-utf8-s9.test.ts`: removed raw-slice/later-pass wording and
  raw authority/UTF-8 expectations; now a strict UTF-8 truth table (valid
  1–4 byte, invalid/overlong/surrogate/truncated/out-of-range/continuation,
  case preservation for invalid literals, later valid escapes, gap absorption
  inside/across escapes, canonical authority host, idempotence).
- `test/display-uri-hardening-s9.test.ts`: replaced the old 110 declarations of
  raw-map/CSI-final-retention/raw-slice/round matrices with 11 table-driven
  declarations (300 executed cases): terminal state machine table, CSI
  drive-colon guard and leading-GAP matching, GAP-never-colon relative forms,
  controls/noncharacters, authority/userinfo scoped `@` fold (including split
  pre-`@` repros and ordinary path `@`/over-drops), drive/UNC/backslash/dot/home
  rules and WSL order, escape-split privacy corpus, fixed-point residuals,
  deterministic seeded fuzz (2000 generated URIs + structured seed corpus), and
  single-module/build-parity fixture pins. Obsolete internal source legend,
  `K`/`E`/`Nd`/`AS`/`V.r` bitsets, raw-boundary maps and four/five-pass
  residual assertions are removed.
- `test/display-uri-cli-s9.test.ts`: preserved the five surface tests and added
  fixture scenarios plus explicit checks for manifest failure row `uri`,
  `--index` Markdown body, `--details` environment de-homing, step-definition
  `source`/`definitionSource`, encoded compat raw/display split, encoded
  baseline re-baselining, encoded café/C1/invalid-UTF-8 HTML/summary/model
  output and legacy adapter edge/encoded fallback; added idempotence assertions
  per surface. `test/fixtures/messages/display-uri-s9.ndjson` and its README
  gained five scenarios (split pre-`@` fold, ordinary path `@`, CSI guard with
  hidden control, gap-transparent percent, encoded café).
- `test/display-uri-docs-s9.test.ts`: replaced 9 tests / 597 assertions
  (including `src/display-path.ts`/`src/text.ts` comment and round-history pins)
  with 6 public docs tests: AGENT-INTERFACE canonical contract and examples,
  LIMITATIONS Display URI row, ARCHITECTURE display-path section, BACKLOG
  B-067 resolution + display decision, CI decoded display-URI note, whole-file
  stale-term scan + S8 phrase preservation + tasks revision block. No `src/`
  read remains.
- `test/display-uri-perf-s9.test.ts`: replaced all 31 old raw-map/cache/ring/
  post-home perf rows with 12 declarations / 38 executed cases: malformed
  `%ZZ/`/`%`/`%2` at 1/2/4/8 MB, nested `%25` and multi-layer authority folds,
  4 MB CSI/OSC/DCS/APC/PM/SOS terminated/unterminated and C1-introducer rows,
  mixed hidden-final/many-gap/control-joined UTF-8, marker/separator repeats,
  overlong/invalid/truncated UTF-8, 4 MB long-segment peak/retained memory
  ceilings, and median-of-five linear-scaling pairs. `display-uri-perf-child-s9.ts`
  stays imported. Orphan `test/display-uri-timing-s9.ts` deleted (knip clean).

## Doc-pin expectations for the implementer

- Both `docs/AGENT-INTERFACE.md` and `docs/LIMITATIONS.md` must contain the
  approved sentence: “Relative paths are never home/drive/file/dot-redacted;
  they are canonicalized/trimmed (controls/escapes stripped, backslashes
  normalized, valid percent escapes decoded, edge whitespace trimmed), and
  return byte-identical only when the canonical visible text equals the input”.
- Public docs must describe the canonical stream/GAP tokens, fixed-point strict
  UTF-8 decoding, gap-transparent `%HH`, the terminal state machine
  (7/8-bit/C1, OSC/DCS/APC/PM/SOS termination, unterminated consume-rest, lone
  surrogates/noncharacters), gap-aware redaction (scoped authority `@` fold
  across segments `0..k` with home-marker discriminator, ordinary path `@`
  preserved, accepted over-drops `file://server/proj/login@x.feature` ->
  `x.feature` and `file://localhost/@scope/pkg` -> `scope/pkg`, WSL/drive order,
  `file:home/<user>` pair), relative-never-redaction, exact `analyzePath`
  shapes, raw model/attachment/log/sidecar preservation and 0.9.0 re-baselining.
- Remove stale terms from public docs (`AGENT-INTERFACE.md`, `LIMITATIONS.md`,
  `ARCHITECTURE.md`, `CI.md`; and the rewritten `BACKLOG.md` B-067 resolution
  and display decision block): `four-pass`, `four bounded`, `four regular`,
  `gap-only cleanup`, `raw slices`, `raw-slice`, `five-pass residual`/
  `five-pass encoded`, `65,536 raw`, `256-entry short raw-URI cache`,
  `81-code`, `typed-array raw-start`, `removed or collapsed`, old
  `ordinary relative URIs stay byte-identical` / `ordinary relative and absolute
  URIs stay byte-identical` / `Relative URIs are single-line-sanitized` claims,
  and old malformed-CSI/five-pass residuals.
- Update the `--details` `line`/`column` bullet (AGENT-INTERFACE ~line 1643)
  and the migration paragraphs (~line 2017) to the new relative canonical rule;
  note that `removed or collapsed` also currently appears in the unrelated
  `--details` `rule` bullet (~line 1648), so the whole-file scan requires
  rewording that occurrence too.
- Add the `docs/CI.md` note that decoded display URIs may contain spaces/Unicode
  and GitHub `file=` workspace mapping is best-effort.
- Preserve S8 pins: LIMITATIONS `Last verified: **2026-12-20**` and featureless
  rows, AGENT-INTERFACE `raw pickle URI, else one shared fallback key`, CI
  `when the display URI is empty`, and featureless docs tests.

## Spec ambiguities / notes (not invented)

1. **Gap-bearing authority host that would have matched a home marker.** The
   approved design drops the whole authority region when any authority token is
   a `GAP` and then starts path tokens after segment `0`'s terminator; it does
   not state that a following user segment is removed when the dropped host was
   a gap-split home marker. Old rows such as `//Use${G}rs/alice/proj/login.feature`
   or `file://h${G}ome/alice/proj/login.feature` would therefore leave `alice`
   in the path under the literal design text. Such rows are not pinned; only
   `file://h\u0007ome/proj/login.feature` (path has no user segment after the
   dropped authority) and the approved `file://<user>\u001b[0@localhost/home/<user>/...`
   form are pinned. Clarify whether the authority gap rule should also drop a
   following user segment after a dropped home-like host.
2. **Triple-slash empty authority with a leading ordinary `@` path segment.**
   `file:///alice@localhost/home/alice/proj/login.feature` has empty authority
   segment `0`, so the scoped `@` fold is skipped and ordinary path `@` is
   preserved; after home removal the leading path segment `alice@localhost`
   remains and the last-three display shows `alice@localhost/proj/login.feature`.
   This is not in the approved examples; it was removed from the fuzz seed
   corpus rather than inventing an expectation. Clarify if `///` paths need a
   privacy rule for leading `user@host`-looking path segments.
3. **Remote host in `analyzePath.parts`.** Per design a remote host becomes the
   first path segment, so `analyzePath('file://server/share/home/alice/proj/login.feature')`
   pins `parts: ['server','share','proj','login.feature']` while `displayUri`
   shows the last three `share/proj/login.feature`. This is consistent with
   the approved design and is called out because the display string alone
   omits `server`.

## 22.1e addendum — hidden authority home-root preservation

Date: 2026-12-21, after the spec amendment in `a4fa61c` (tasks 22.1e).
Production code, docs and old `red-run-s9.md` were not edited.

Test changes in `test/display-uri-hardening-s9.test.ts`:

- Re-pinned `file://h\u0007ome/proj/login.feature` from `proj/login.feature`
  (parts `['proj','login.feature']`) to the amended spec expectation
  `login.feature` (parts `['login.feature']`): the hidden authority is a
  `home` home root, so `proj` is dropped as the user segment. Current `src/`
  already returns `login.feature`, so this row moves from failed to passed.
- Added the 22.1e hidden-authority rows
  `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `file://Use\u0007rs/share/proj/login.feature`,
  `file://alice\u001b[0@localhost/home/alice/proj/login.feature` and
  `file://bob\u001b[0@localhost/home/bob/proj/login.feature` with exact
  outputs (`proj/login.feature`, `absolute: true`, parts
  `['proj','login.feature']`, idempotence and no `alice`/`bob`/`@localhost`
  in output). The fold row fails against current `src/` (`alice/proj/login.feature`
  returned); the other seven rows pass today and pin the 22.1e invariants.
- Added two structured fuzz seeds:
  `file://Use\u0007rs/alice/proj/login.feature` and
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`.

Updated non-perf Red counts (45 declarations, 498 executed cases, 0 skipped):
**113 failed, 385 passed** (previous run: 490 executed, 113 failed, 377 passed;
perf numbers unchanged and not re-run).

| File | Declarations | Executed | Failed | Passed |
| --- | ---: | ---: | ---: | ---: |
| `test/display-uri-s9.test.ts` | 11 | 141 | 38 | 103 |
| `test/display-uri-utf8-s9.test.ts` | 7 | 33 | 15 | 18 |
| `test/display-uri-hardening-s9.test.ts` | 11 | 308 | 46 | 262 |
| `test/display-uri-cli-s9.test.ts` | 10 | 10 | 8 | 2 |
| `test/display-uri-docs-s9.test.ts` | 6 | 6 | 6 | 0 |
| **Total** | **45** | **498** | **113** | **385** |

Quality re-run: `npx tsc --noEmit` clean; targeted `oxlint --type-aware
--max-warnings=0 test/display-uri-hardening-s9.test.ts` clean;
`npm run format:check` clean (314 files); `npm run lint:dead` clean (two
pre-existing knip configuration hints only); `npm run hygiene` clean.

The 22.1e rule resolves spec-ambiguity note 1 above: a hidden home-root
authority now drops the following user segment.

## 22.1f addendum — hidden authority home-root through the normal path pipeline

Date: 2026-12-21, after the spec amendment in `b806ec3` (tasks 22.1f).
Production code, docs and old `red-run-s9.md` were not edited; all earlier
sections and counts above are kept.

Test changes in `test/display-uri-hardening-s9.test.ts`:

- Added the 22.1f spec rows to the authority/userinfo table
  (`file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts
  `['proj','login.feature']`; `file://Use\u0007rs/alice` and
  `file://Use\u0007rs` -> `""` with `absolute: true`, parts `[]`).
- Added sibling 22.1e authority forms across the synthetic-home pipeline:
  hidden `home` (`file://h\u0007ome/../alice/proj/login.feature`, plus `.` and
  `C:` variants), UNC `Users` (`//Use\u0007rs/../alice/proj/login.feature`,
  plus `.` and `C:` variants), fold homePrefix
  (`file://Use/rs\u0007@localhost/../alice/proj/login.feature`, plus `.` and
  `C:` variants), host-after-`@` home
  (`file://alice@h\u0007ome/../alice/proj/login.feature`, plus `.` and `C:`
  variants) and over-drop release
  `file://Use\u0007rs/share/../alice/proj/login.feature`: all hand-traced to
  `proj/login.feature` with `absolute: true`, parts
  `['proj','login.feature']` (`..` cannot pop the hidden home root, the
  preceding `share` is popped by `..`, `.`/GAP-only segments are skipped and
  `C:` drive is removed before the next surviving `alice` is dropped as user).
- Added two structured fuzz seeds:
  `file://Use\u0007rs/../alice/proj/login.feature` and
  `file://Use/rs\u0007@localhost/../alice/proj/login.feature`.
- All 22.1e rows and seeds are unchanged and keep their pinned expectations;
  their status against current `src/` is unchanged (the fold row still fails).

Updated non-perf Red counts (45 declarations, 517 executed cases, 0 skipped):
**116 failed, 401 passed** (previous run: 498 executed, 113 failed, 385 passed;
19 new table rows: 16 pass and 3 fail against current `src/`; perf numbers
unchanged and not re-run).

| File | Declarations | Executed | Failed | Passed |
| --- | ---: | ---: | ---: | ---: |
| `test/display-uri-s9.test.ts` | 11 | 141 | 38 | 103 |
| `test/display-uri-utf8-s9.test.ts` | 7 | 33 | 15 | 18 |
| `test/display-uri-hardening-s9.test.ts` | 11 | 327 | 49 | 278 |
| `test/display-uri-cli-s9.test.ts` | 10 | 10 | 8 | 2 |
| `test/display-uri-docs-s9.test.ts` | 6 | 6 | 6 | 0 |
| **Total** | **45** | **517** | **116** | **401** |

The three new failures are the fold-homePrefix pipeline rows
(`file://Use/rs\u0007@localhost/../alice/proj/login.feature`,
`..././alice/...`, `.../C:/alice/...`): current `src/` returns
`alice/proj/login.feature` (parts `['Use','alice','proj','login.feature']`)
instead of `proj/login.feature` with parts `['proj','login.feature']`. The
other 16 new rows pass against current `src/` and pin the pipeline-order
requirement (including the 22.1f spec rows and sibling `..`/`.`/drive rows).

Quality re-run: `npx tsc --noEmit` clean; targeted `oxlint --type-aware
--max-warnings=0 test/display-uri-hardening-s9.test.ts` clean;
`npm run format:check` clean (314 files); `npm run lint:dead` clean (two
pre-existing knip configuration hints only); `npm run hygiene` clean.

Hand-trace check: every new 22.1f row is consistent with the spec rule; no
spec inconsistency found, so no expectation was guessed.

## Post-Red contradiction correction

Date: 2026-12-21. The Red CLI test and the perf Red test canonicalized to the
same stream: `file:///home/alice/proj/%C2%9Dfoo/login.feature` and
`file:///home/alice/proj/` + literal `\u009d` + payload both leave
`file:///home/alice/proj/` followed by a trailing `GAP` (the unterminated C1
OSC consumes the remainder). The Red CLI expectation `""` was wrong: the
trailing GAP-only segment is skipped, the home pair removes `home` and `alice`,
and the surviving `proj` segment displays `proj`. The design's
`file:///home/<user>%C2%9Dfoo/proj/login.feature` -> `""` example is a
different stream where the C1 introducer starts inside the user segment. The
CLI expectation was corrected to `proj` (summary `uri`/`feature`, model
feature, HTML heading) per the spec, the perf Red expectation `proj` was kept,
and the implementation's raw-URI `/%C2%9D/i` special case plus trailing-segment
pop were removed so `pathSegs` skips GAP-only segments normally. No earlier Red
sections or counts above were rewritten.
