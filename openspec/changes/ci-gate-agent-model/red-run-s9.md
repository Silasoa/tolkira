# TDD-Red record — S9 B-067 display-URI hardening

Date: 2026-12-20
Scope: task 9.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, config, generated artifact or existing test was
changed, weakened or skipped. Test-side changes:

- `test/fixtures/messages/display-uri-s9.ndjson` — local featureless Messages
  fixture with four scenarios: a failed scenario whose double-encoded `home`
  URI carries a Cucumber log attachment with a separate producer path
  (`C:\Users\<producer>\...` / `/home/<producer>/...`) that must stay verbatim; a
  passed scenario with an adjacent `home/home` pair; a passed scenario with a
  Windows trailing-dot `Users.` segment; and a passed scenario whose URI is only
  a home directory (empty display URI, `Feature` fallback).
- `test/fixtures/messages/README.md` — documents the new fixture.
- `test/display-uri-s9.test.ts` — unit acceptance and ISTQB-style edge tests
  for `displayUri`: double-encoded home names/separators and nested encoding up
  to the four-pass cap, adjacent home pairs, Windows trailing dot/space home
  segments, encoded authorities/userinfo/UNC separators, dot and `..`
  cancellation, malformed `%` literals, idempotence, ordinary URI byte identity,
  relative paths, empty display results, hostile ANSI/bidi/control stripping,
  and bounded/linear malformed-segment timing.
- `test/display-uri-cli-s9.test.ts` — model/HTML/summary/copy-metadata surfaces,
  named real-feature name preservation, CLI `--json`/report/Markdown/GitHub/
  Azure/generic CI leak checks, edge baseline identity/migration, and compat
  sidecar raw URI preservation.
- `test/display-uri-docs-s9.test.ts` — documentation pins for the hardened
  `AGENT-INTERFACE.md` display-URI contract and the `LIMITATIONS.md` edge-class
  and baseline re-baseline note.

The fixture and tests contain no local paths or secrets. No runtime or dev
dependency changed.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/display-uri-s9.test.ts \
  test/display-uri-cli-s9.test.ts test/display-uri-docs-s9.test.ts \
  --reporter=json --outputFile=.tmp/s9-red.json
```

Result: 3 files, 81 tests: **42 failed**, 39 passed, 0 skipped, 0 todo.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/display-uri-s9.test.ts` | 35 | 39 | 74 |
| `test/display-uri-cli-s9.test.ts` | 5 | 0 | 5 |
| `test/display-uri-docs-s9.test.ts` | 2 | 0 | 2 |

Existing regression suites covering ordinary fixtures, golden/characterization
pins, display-URI ordinary rows, featureless/S8 and compat sidecar behavior
(unmodified, all passing on this host):

```text
npx vitest run test/render-characterization.test.ts test/render-golden.test.ts \
  test/render-baseline.test.ts test/render-tags.test.ts \
  test/render-triage.test.ts test/render-feature-matrix.test.ts \
  test/model-summary-cross-check.test.ts test/model.test.ts \
  test/cli-edge.test.ts test/summary.test.ts \
  test/featureless-messages-s8.test.ts test/featureless-messages-cli-s8.test.ts \
  test/compat-sidecar.test.ts --reporter=dot
# 13 files, 349 passed, 1 skipped
```

The default legacy report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`,
the golden files, characterization hashes and all current ordinary pins are
unchanged. No ordinary fixture pin needs re-pinning.

Other checks on the Red tree:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run hygiene` — clean after staging.

## Why the failures are RED

- **Hardened edge analysis (35 failures in `display-uri-s9.test.ts`):**
  `src/display-path.ts` still decodes each segment once with
  `decodeURIComponent` and matches home segments with a fixed regex. It therefore
  keeps `alice` for double-encoded home names (`%2568ome`, `%2555sers`), keeps
  combined segments or raw paths for double-encoded separators (`%252F`,
  `%255C`, leading/UNC forms), splits adjacent `home/home` pairs incorrectly
  (`alice` survives; home-only forms display `alice`), misses `Users.`,
  `Users `, `Users%20`, `Users%2E`, `home.`, `home ` and
  `Documents and Settings.`, fails to decode authority/userinfo (`%6cocalhost`,
  `alice%40localhost`, `alice%40server`, `%40%6cocalhost`), and lets double-
  encoded dot/`..` or `..` cancelling the home root restore a name-like
  segment. The four-pass encoded separator boundary fails (`%2525252F` is not
  split), and the 4 MB malformed-`%` corpus takes about 1.3 s against the
  1,000 ms ceiling (the old exception-per-segment path).
  Passing rows are intentional guards: ordinary URIs, relative paths, hostile
  ANSI/bidi/control stripping, invalid `%` literals, single-encoded dot rules,
  plain `user@localhost` authority, the five-pass bounded raw result, empty
  home-only ordinary paths and a single long malformed segment.
- **Report/CLI/baseline/compat surfaces (5 failures in
  `display-uri-cli-s9.test.ts`):** featureless synthetic feature names/headings,
  summary `uri`/`feature`, HTML copy metadata (`data-copy-uri`,
  `data-copy-feature`, `data-uri`) and CI Markdown/GitHub/Azure/generic
  locations currently contain `alice` for the edge fixture; a named real
  feature's source URI also leaks `alice`; a pre-hardening baseline
  (`alice/proj/login.feature`) still matches instead of being a different
  identity, while a hardened baseline does not match; and the compat/legacy
  adapter normalizes `file:///home/home/alice` to `alice` instead of the
  `features/legacy-0.feature` fallback. The fixture's log body, raw model URI
  and compat sidecar raw URI are asserted as unchanged evidence.
- **Docs pins (2 failures in `display-uri-docs-s9.test.ts`):**
  `docs/AGENT-INTERFACE.md` still says "The home comparison decodes once" and
  places double-encoded/encoded-authority/adjacent-home/`..`/Windows forms
  outside the no-user-name guarantee (B-067); `docs/LIMITATIONS.md` has no
  display-URI edge-class row with the baseline re-baseline note yet.

## Requirement → test mapping (S9 criteria)

| S9 criterion / spec scenario | Test(s) |
| --- | --- |
| Double-encoded home names and separators, bounded four-pass decode, raw encoding preserved for surviving chunks | `test/display-uri-s9.test.ts`: `de-homes double-encoded home segment…`, `…Users segment…`, `…four-pass encoded home segment…`, `…double-encoded POSIX separators…`, `…Windows separators…`, `…leading separator…`, `…UNC separators…`, `…four-pass encoded separator…`, `…five-pass encoded separator stays bounded…`, `…surviving raw encoding stays unchanged…`; `bounded display URI decoding`: `caps iterative decoding at four passes…` |
| Adjacent `home/home` pairs drop all following home segments plus the next non-home segment; empty display when only home remains | `test/display-uri-s9.test.ts`: `…adjacent home/home pair…`, `…adjacent three home segments…`, `…adjacent Users/home pair…`, `…adjacent home/Users pair…`, `…adjacent home pair only…`, `…adjacent home pair with encoded separators…`, `returns an empty display result for home-only paths…` |
| Windows trailing dot/space home segments canonicalized before the home comparison | `test/display-uri-s9.test.ts`: `…Users with trailing dot…`, `…Users with trailing space…`, `…Users with encoded trailing space…`, `…Users with encoded trailing dot…`, `…home with trailing dot…`, `…home with trailing space…`, `…Documents and Settings with trailing dot…`, `…Windows trailing dot home only…` |
| Encoded authority/userinfo/localhost/remote classification | `test/display-uri-s9.test.ts`: `…percent-encoded localhost authority…`, `…double-encoded localhost authority…`, `…encoded userinfo with localhost…`, `…empty userinfo with encoded localhost…`, `…encoded userinfo with remote host…`, `…plain userinfo with localhost…`, `…encoded localhost home only…` |
| Dot and `..` segments resolved before the home rule; `..` cancelling the home root cannot restore a dropped user segment | `test/display-uri-s9.test.ts`: `…dot segment before home pair…`, `…encoded dot segment before home pair…`, `…double-encoded dot segment before home pair…`, `…parent segment after home user…`, `…double-encoded parent segment after home user…`, `…parent segments cancelling the home root…`, `…encoded separators with parent cancellation…`, `…dot segments before the home root…` |
| Malformed `%` segments stay literal; bounded linear cost and time ceiling; no ReDoS/quadratic behavior | `test/display-uri-s9.test.ts`: `…invalid percent escape stays literal…`, `…truncated percent escape…`, `…trailing percent…`, `…invalid UTF-8 percent sequence…`, `caps iterative decoding…`, `decodes many malformed percent segments linearly within the time ceiling` (1 MB/4 MB scaling + 1,000 ms ceiling), `stays bounded on one long malformed percent segment` (500 ms ceiling) |
| Idempotence of `displayUri` (`displayUri(displayUri(x))` stable) | Every edge, ordinary, relative, hostile, home-only and bounded-decoder row asserts `displayUri(display) === display` |
| Ordinary URI byte-identity; golden/report/characterization pins and default report hash unchanged | `test/display-uri-s9.test.ts`: `keeps ordinary … byte-identical and idempotent` table (15 rows incl. relative, localhost, remote, UNC, drive, features marker, encoded space, WSL); existing `test/render-characterization.test.ts` (default `d941cd76…`), `test/render-golden.test.ts`, `test/model.test.ts`, `test/summary.test.ts`, `test/cli-edge.test.ts` ran green unchanged |
| Relative paths unchanged; empty display result; hostile/control/bidi/ANSI stripping kept | `test/display-uri-s9.test.ts`: `keeps relative path %j unchanged`, `returns an empty display result for home-only paths instead of raw text`, `strips … from the display URI` |
| No user-name leak across HTML report, summary, copy metadata, CI Markdown/annotations, featureless synthetic names/headings, named real features; attachment/log bodies, model raw URI and compat raw URI unchanged | `test/display-uri-cli-s9.test.ts`: `keeps the edge user name out of HTML, summary, model fallback and copy metadata while log bodies and raw model URIs stay unchanged`, `keeps a named real feature name while hardening its edge source URI`, `keeps CLI JSON, report, Markdown, GitHub, Azure and generic CI surfaces free of the edge user name`, `keeps the compat sidecar raw URI unchanged while hardening the report display URI` |
| Baseline re-baseline for changed edge display URIs | `test/display-uri-cli-s9.test.ts`: `treats pre-hardening edge display baselines as a different identity and matches hardened baselines`; `test/display-uri-docs-s9.test.ts` LIMITATIONS/AGENT-INTERFACE re-baseline pins |
| Docs contract and remaining edge classes | `test/display-uri-docs-s9.test.ts`: both tests |

## Intentional existing pin updates for the implementer

No existing test pin needs to be loosened or re-pinned for ordinary inputs. The
new Red tests pin the changed edge display URIs directly. Expected 9.2 work:

- `docs/AGENT-INTERFACE.md` display-URI paragraph must be rewritten (remove
  "The home comparison decodes once" and the B-067 exclusion list; document the
  bounded four-pass decoder, encoded separators/dots/authority, adjacent home
  pairs, Windows trailing dot/space, idempotence/linear cost and re-baselining).
- `docs/LIMITATIONS.md` needs the display-URI edge-class row with the remaining
  limits and the 0.9.0 baseline re-baseline note.
- `docs/ARCHITECTURE.md` still says "comparison decodes once" around its
  `displayUri` paragraph; refresh it with 9.2/DAR even though the Red docs test
  only pins the two task-9.2 docs.
- `test/fixtures/build/parity.json` (`dist/display-path.d.ts`) and public
  declaration pins should stay unchanged unless the implementation
  intentionally changes exported declarations; do not re-pin silently.
- Do not change `ReportModel` raw URIs, attachment/log bodies or compat sidecar
  raw URIs to make the surface tests pass; only display projections change.

## Notes and deferrals

- **Existing S8/S1 pins:** `test/featureless-messages-docs-s8.test.ts` was not
  run in the regression batch above; its featureless contract pins are
  unaffected by S9 and should stay green. `test/summary.test.ts` already pins
  repeated home segments in linear time; keep that green with the new home
  loop.
- **Baseline migration:** old baselines whose repeated-row identity used a
  changed edge display URI no longer match and need regeneration with 0.9.0;
  the Red baseline test pins that behavior and the docs test pins the note.
- **Deferred to 9.2 / host rows:** bounded iterative decoder and segment
  mapping implementation, docs updates, benchmark/perf check, browser/host rows
  1–5 (URI/name-leak inspection) or a written approved exception, B-067 backlog
  resolution (S20 or 9.2), review set SCR/CR/DAR/STR/SEC/PCA and the S9 commit.
  No production code, docs, config or generated artifacts were changed here.


## Fixer addenda (rounds 1-7)

### Round 1 fixer `1cc3878`

- Added hardening regressions for encoded-backslash authority, invalid-UTF-8
  partial freeze/resume, prefix/control trimming, encoded drive colons,
  trailing dot/space dot segments, emission/baseline idempotence, the five-pass
  residual, observable UTF-8 authority and decoder-entering/home-like perf
  scaling in `test/display-uri-hardening-s9.test.ts`,
  `test/display-uri-perf-s9.test.ts` and `test/display-uri-utf8-s9.test.ts`.
- All 89 existing S9 tests stayed intact (81 Red tests plus the 8 multi-byte
  UTF-8 tests from `3c30506`); S9 total 151/151 green.

### Round 2 fixer `5a1358c`

- Added regressions for literal tab/LF/CR and Cf/BOM/bidi/ANSI removal inside
  scheme/home/drive, decoded-segment sanitization and control-only skipping
  with raw-slice preservation, bounded decoded-prefix classification for
  encoded scheme/root/drive/BOM/authority, nested `file:`/post-scheme
  whitespace, frozen/later-pass UTF-8 resume, and shared warmup/median timing
  plus 4 MB long-segment memory/perf ceilings.
- Existing 151 S9 tests intact; S9 total 218/218 green (67 added).
- Gate on `5a1358c`: `npm run check` green (159 files / 3,185 passed / 58
  skipped, 95.81 % statements); `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green. Default report hash `d941cd76?` unchanged;
  ordinary fixtures and public declarations unchanged; internal
  `dist/display-path.d.ts` pin changed (`24047463?`, manifest
  `7df01059?`) only for the stale comment cleanup. Bundles `dist/cli.js`
  465,068 B (ceiling 465,359, headroom 291), `dist/index.js` 395,133 B
  (ceiling 407,672, headroom 12,539), compat ESM 18,466 B (ceiling 18,715,
  headroom 249) and CJS 300 B (ceiling 306, headroom 6).

### Round 3 fixer `6773729`

- Added regressions for encoded leading authority separators/UNC/userinfo,
  non-BMP `Cf` removal, full decoded classification boundary
  (fits/straddles/beyond 65,536 raw units), encoded ANSI/OSC/CSI separator
  removal, decoded authority separator/`@` split, single-decoded five-pass
  authority residual, repeated literal/encoded `file:` and ignored-prefix
  scaling, `%FF`/`%C3` no-allocation and heap/arrayBuffers/external/RSS/
  post-GC memory ceilings; removed the duplicate home regex branch and the
  redundant idempotence loop per review.
- Existing 218 S9 tests intact; S9 total 285/285 green (67 added).
- Gate on `6773729`: `npm run check` green (159 files / 3,252 passed / 58
  skipped, 95.76 % statements, 89.95 % branches, 97.2 % functions, 96.95 %
  lines; display-path 97.36 % statements); `npm run test:e2e` green (572
  passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries), strict OpenSpec validation and
  `npm run hygiene` green. Default report hash `d941cd76?` unchanged;
  ordinary fixtures and public declarations unchanged; internal
  `dist/display-path.d.ts` pin unchanged (`24047463?`, manifest
  `7df01059?`). Bundles `dist/cli.js` 464,933 B (ceiling 465,359, headroom
  426), `dist/index.js` 394,998 B (ceiling 407,672, headroom 12,674),
  compat ESM 18,463 B (ceiling 18,715, headroom 252) and CJS 300 B (ceiling
  306, headroom 6).

### Round 4 fixer `4a25142` and follow-up `681c8e4`

- `4a25142` resolved SEC High escape-boundary and decoded-control adjacency
  leaks plus PCA/STR/DAR lows: literal/decoded escape spans containing `/` or
  `\` preserved a separator (except joined home tokens), frozen markers cleared
  after sanitizer removal so `%5C`/`%2F`/`%40` formed across removed
  controls decoded within the four-pass cap, relative analysis returned empty
  `parts`, and the 256-entry short raw-URI cache was bounded and tested; added
  27 regressions for S9 total 312/312 green (285 prior tests intact).
- Follow-up `681c8e4` added two repeated-escape home-token regressions and the
  matching docs pins; S9 total 314/314 green (312 prior tests intact). The
  follow-up also completed the docs-only evidence commit `5628ca7`.
- Gate on `681c8e4`: `npm run check` green (159 files / 3,281 passed / 58
  skipped, 95.89 % statements, 90.0 % branches, 97.2 % functions, 97.01 %
  lines; display-path 99.69 % statements, 96.42 % branches, 100 % functions,
  99.64 % lines); `npm run test:e2e` green (572 passed / 10 skipped on
  Chromium, Firefox and WebKit); `npm run package:check` (100 entries),
  strict OpenSpec validation and `npm run hygiene` green. Default report
  hash `d941cd76?`, ordinary fixtures, public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463?`, manifest
  `7df01059?`). Bundles `dist/cli.js` 465,343 B (ceiling 465,359, headroom
  16), `dist/index.js` 395,408 B (ceiling 407,672, headroom 12,264), compat
  ESM 18,463 B (ceiling 18,715, headroom 252) and CJS 300 B (ceiling 306,
  headroom 6). Perf/memory on Node 26.15.1: literal `file:` 20k/100k prefix
  repeats 1.3/4.2 ms; `%66ile:` 20k/100k 6.1/19.2 ms; `%07` ignored prefix
  20k/100k 2.6/11.6 ms; `%20` ignored prefix 1.6/8.8 ms; `%07` UNC-authority
  prefix 1.8/9.9 ms; malformed `%ZZ/` 1/2/4/8 MB 16.5/29.2/93.1/214.0 ms;
  250k-`%` 0.8 ms; 4 MB decoder-entering >64-code-unit corpora `%C3%28/`
  171.7 ms, `%25/` 138.2 ms, `%C3%A9/` 413.1 ms, `%41/` 109.9 ms, mixed
  `%C3%A9%C3%28/` 315.1 ms, `%E0%80%80/` 1,293.9 ms; isolated 4 MB memory
  rows `%25` heap +40.8 post-GC +4.0 MiB, `%C3%28` +74.9 post-GC +4.0 MiB,
  `%07` +31.4/+4.0 MiB with arrayBuffers +40.7/+0.0 MiB, `%E0%80%80`
  +8.6/+4.0 MiB with arrayBuffers +0.0/+0.0 MiB, `%FF`/`%C3` +7.9/+4.0
  MiB each.

### Round 5 fixer `0698a6e` (budget commit `eeaa8d0`)

- Replaced the round-4 bounded lookahead/sticky-home/raw-slice separator scheme
  in `src/display-path.ts` with one linear precomputation of complete
  kept-token runs, raw-start/end boundary maps with wide/provisional flags,
  literal `vw` view retained as the `dc` base, provisional re-evaluation for
  later decode passes, scheme/drive/localhost joins, authority-only `@`
  suppression and separator-run guards. Fixed all High/Medium/Low findings
  from re-review round 4 without weakening the 314 existing S9 tests.
- Added 55 regressions in `test/display-uri-hardening-s9.test.ts`,
  `test/display-uri-perf-s9.test.ts` and
  `test/display-uri-docs-s9.test.ts`: every re-review repro (extra separator
  runs, split scheme/drive, home-token split/padding/OSC/CSI/encoded chars,
  authority host/userinfo/`@` split, literal map retention, invalid UTF-8
  fragment behavior), adjacency/boundary matrices, HOME case/trailing-dot and
  non-BMP/bidi variants, the `analyzePath` relative shape pin, tightened
  `%E0%80%80` memory ceilings/no-offset row, and 4 MB escape-heavy/OSC
  linear-scaling and memory rows. S9 total 369/369 green (314 prior tests
  intact); full `npm run check`: 159/159 files / 3,336 passed / 58 skipped
  green.
- Docs updated in `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `docs/BACKLOG.md`,
  `openspec/changes/ci-gate-agent-model/tasks.md` and this record;
  `docs/` pins updated in `test/display-uri-docs-s9.test.ts`. Default report
  hash `d941cd76?`, ordinary fixtures and public declarations unchanged;
  internal `dist/display-path.d.ts` pin unchanged (`24047463?`, manifest
  `7df01059?`).
- Verification on this host: `npm run check` green (159 files / 3,336 passed
  / 58 skipped) including build-parity after the user-approved one-time S9
  step in `eeaa8d0` raised the `dist/cli.js` ceiling to 473,820 B (+12%); all
  other checks are green: `npm run test:e2e` ran 570 passed / 10 skipped plus
  2 Firefox environment/teardown timeouts (no assertion failures) that both
  passed on targeted rerun (an earlier full run was 572 passed / 10 skipped)
  on Chromium, Firefox and WebKit, `npm run package:check` (100 entries,
  publint/attw good), `openspec validate ci-gate-agent-model --strict`,
  `npm run hygiene` and default report hash `d941cd76…`. Isolated 4 MB rows: `%25` 134.5 ms
  heap +40.8/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS +52.2 MiB;
  `%C3%28` 180.9 ms heap +80.7/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS
  +108.9 MiB; `%07` 141.6 ms heap +40.8/+4.1 MiB, arrayBuffers +40.7/+0.0
  MiB, RSS +52.4 MiB; `%E0%80%80` 1,116.2 ms heap +8.6/+4.1 MiB,
  arrayBuffers +0.0/+0.0 MiB, RSS +10.0 MiB; `%FF`/`%C3` 36.1/49.0 ms heap
  +7.9/+4.1 MiB, arrayBuffers +0.0/+0.0 MiB; 4 MB `\x1b/\x07` repeats
  119.8 ms heap +4.6/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS +6.6 MiB;
  4 MB `\x1b]0;foo/bar\x07` repeats 60.4 ms heap +4.5/+4.1 MiB, arrayBuffers
  +30.5/+15.3 MiB, RSS +6.2 MiB; 4 MB escape repeats timing 71.5-76.7 ms and
  32 long 4 MB OSC spans 106.0 ms.
- Budget step: the user approved the one-time S9 CLI-only +2 percentage-point
  step in budget commit `eeaa8d0`: `dist/cli.js` ceiling is 473,820 B (+12%
  over the 0.8.0 baseline; current 470,322 B, headroom 3,498 B);
  `dist/index.js` stays at +10% (ceiling 407,672 B; current 400,387 B,
  headroom 7,285 B); compat stays +2% (ESM 18,463/18,715 B, CJS 300/306 B).
  Further CLI growth needs byte reduction or a new explicit user approval;
  S20 re-baselines final 0.9.0 sizes.

### Round 6 fixer `b243f4d`

- Consolidated all six round-5 findings in `src/display-path.ts` without
  changing ordinary URI/report bytes, attachment/log bodies or compat raw URIs:
  gaps inside kept `%HH` escapes now join in the literal base and every decode
  pass so restored `%XX` decodes next pass; the literal base compacts raw source
  without synthetic separators, contributed separators have zero-width maps,
  and relative `path`/display slices trim removed edge bytes at kept-character
  boundaries while preserving internal surviving encoded chunks; boundary and
  leading slash candidates stay provisional and re-evaluate across passes,
  adjacent slash-bearing removed spans preserve multiplicity per slash-bearing
  escape span, a span beside one adjacent kept separator forms `//` (including
  a leading span before an ended empty-token separator) while existing `//`,
  `///` and `file:/span/` runs stay guarded, and leading candidates needed for
  `//` authority/root stay; authority-token home prefixes (literal/encoded/
  CSI/OSC/bidi, trailing dot/space) join before the `@`/`localhost` exception;
  trailing `file:` whitespace matches the scheme rule; equal candidate
  positions are grouped once per region (one decision and right-run scan, one
  `D` entry per gap) fixing the multi-pass O(n²) shape, with output-sized maps
  (`outLen`) and one compact separator chunk per removed run reducing 4 MB
  memory.
- Added 128 regressions (125 in `test/display-uri-hardening-s9.test.ts`, 3 in
  `test/display-uri-perf-s9.test.ts`): all escape-interior/scheme/drive/home/
  Users/authority/userinfo position matrices, contributed-separator raw
  boundaries, relative fallback/idempotence incl. deterministic 2,000-case
  fuzz, boundary/doubled/CSI/OSC/repeated multiplicity, authority home-prefix
  and `file:` whitespace cases, tightened linearity ratios, multi-pass
  adversarial scaling, separated-span/OSC memory rows and 32-span 4 MB OSC GC
  test. S9 total 497/497 green (369 prior tests intact).
- Docs legend, unqualified invalid-UTF-8 raw/literal wording, scoped raw-slice
  wording, restored baseline pins, `update-build-parity.mjs` ceiling comment
  and round-5 e2e accuracy updated. HEAD `f20bbd4` widened the `%E0%80%80`
  no-offset-map timing ceiling 3000→5000 ms after a parallel-load 3160 ms
  flake (assertions and memory limits unchanged).
- Verification on this host: `npm run check` green (159/159 files, 3,464 passed
  / 58 skipped; coverage 96.02 % statements, 90.36 % branches, 97.21 %
  functions, 97.13 % lines; display-path 99.33 %/97.38 %/100 %/99.8 %);
  `npm run test:e2e` green this run (572 passed / 10 skipped on Chromium,
  Firefox and WebKit); `npm run package:check` (100 entries, publint/attw
  good); `openspec validate ci-gate-agent-model --strict`; `npm run hygiene`;
  default report hash `d941cd76` unchanged; ordinary fixtures/public
  declarations unchanged; internal `dist/display-path.d.ts` pin unchanged
  (`24047463`, manifest `7df01059`). Bundles: `dist/cli.js` 472,245 B (ceiling
  473,820, headroom 1,575), `dist/index.js` 402,310 B (ceiling 407,672,
  headroom 5,362), compat ESM 18,463/18,715 B (headroom 252) and CJS
  300/306 B (headroom 6). Benchmarks (median warmup+3): malformed `%ZZ/`
  1/4 MB 13.8/91.1 ms; 128/512 KB corpus rows 3.2–143.5 ms; home-like
  32k/256k 1.43/8.73 ms; prefix 20k/100k literal `file:` 1.27/4.18 ms,
  encoded `%66ile:` 4.05/17.22 ms, `%07` 1.85/8.38 ms, `%20` 1.39/6.81 ms,
  `%07` UNC 1.62/8.03 ms; escape repeats 250k/1M 29.1/134.2 ms; 32 OSC spans
  21.9/89.6 ms; multi-pass adversarial shape 2k/4k/8k/16k/32k
  10.4/9.5/16.3/19.1/33.4 ms. Isolated 4 MB rows: separated spans 445.9 ms
  heap +33.5/+4.2 MiB, arrayBuffers +15.3/+0.0 MiB, RSS +113.1 MiB;
  continuous spans (1,333,333) 208.9 ms heap +28.2/+4.0 MiB, arrayBuffers
  +10.2/+0.0 MiB, RSS +88.8 MiB; OSC repeats 93.1 ms heap +14.6/+4.5 MiB,
  arrayBuffers +2.5/+0.0 MiB, RSS +29.4 MiB; 32 long OSC spans 89.4 ms heap
  +4.2/+4.4 MiB, arrayBuffers +0.0/+0.0 MiB, RSS +4.9 MiB; `%07` 170.4 ms
  heap +34.2/+5.5 MiB, arrayBuffers +30.5/+0.0 MiB, RSS +45.9 MiB;
  `%25` 134.7 ms heap +24.0/+8.4 MiB, arrayBuffers +30.5/+0.0 MiB, RSS
  +35.8 MiB; `%E0%80%80` 1,656.8 ms heap +8.6/+7.9 MiB, arrayBuffers 0,
  RSS +10.5 MiB. The 32-span 4 MB OSC row uses justified 64/48/128 MiB
  heap/buffer/RSS ceilings and observes 0 retained.

### Round 7 fixer `a650fcb`

- Consolidated all six round-6 findings in `src/display-path.ts` without
  changing ordinary URI/report bytes, attachment/log bodies or compat raw URIs:
  home-rule suppression inside `vw` marks post-home user tokens atomic across
  contributed separators; URL escape scanning (`E`/`K`) preserves a token
  start letter for lone ESC/C1-CSI/malformed prefixes; emitted raw/display/
  relative slices are built from trimmed kept-character spans via `G` and
  `Y`, excluding removed raw spans, dropped separator gaps and trimmed edge
  bytes while preserving surviving encoded chunks; decoded-view contributed
  separators now map to the removed-gap zero-width offset too; leading
  candidates are suppressed before a `file:`/drive token or existing separator
  run >=2; early `vw` returns clear frozen bits so newly adjacent `%XX` units
  decode next pass; residual percent encodings after four passes are emitted
  from kept raw spans so output re-parses stably; per-segment `PartObj`
  l/variants replaced by uniform kept-span slices; P/R output-sized
  preallocation, lazy escape-bound getters, trimmed fast path and token-start
  cache cut memory and loop cost.
- Added 127 regressions for S9 total 624/624 green: standalone `%1B`, `%2F`,
  `%1B%2F7` and short token deterministic fuzz pieces, direct
  `/5%1B%2F7//e` and `file:///home/<user>/proj/%2F%1B%2F%07login` chains, all
  home/Users/drive/UNC split-separator variants, bare ESC/C1-CSI/malformed
  token cases, raw-span edge start/middle/end/only-edge matrices for
  NUL/BEL/SGR/bidi/BOM, dropped slash-gap guards, leading candidate guards for
  literal/encoded/CSI/OSC before `file://<user>@localhost/...`, `//...` and
  `file://localhost`, adjacent `%2f` recovery, and four/five-pass residual
  host/scheme/drive/relative chains. Five prior hardening expectations were
  updated to the secure outputs (removed raw `%07`/ANSI spans no longer shown;
  `%00\u001b/home`/`%2F\u001b/home` de-home to empty) with all prior test cases
  kept.
- Tightened perf/memory guards: separated 96/24/48/192, OSC-32 24/8/40/64,
  OSC repeats 48/16/64 (buffer <=16), gap 96/24/128 (buffer <=24), single
  rows 80/56/128, 144/64/192, 72/56/112, 48/8/96; GC settle before retained
  checks, median-5 measured calls with *8+5 ratios while keeping the *12+2
  multi-pass shape test; 4 MB rows assert exact `a/a/login.feature`.
- Docs/evidence/pins updated: standalone-continuation qualifier, zero-width both
  literal-base and decoded views, restored baseline authority-split pin,
  source legend names/flags, BOM and round-6 marker removed, perf/docs pins
  and this record aligned. Verification on this host: `npm run check` green
  (159/159 files, 3,591 passed / 58 skipped; coverage 95.96 %/90.36 %/97.23 %
  /97.11 %; display-path 98.21 %/96.45 %/100 %/99.31 %); `npm run test:e2e`
  green this run (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene`; default report hash
  `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 473,768 B (ceiling 473,820, headroom 52),
  `dist/index.js` 403,833 B (ceiling 407,672, headroom 3,839), compat ESM
  18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6). Isolated
  warmup 4 MB separated row ~345 ms heap +75.1/+4.0 MiB, arrayBuffers +15.3,
  external +15.3, RSS +171-174 MiB; OSC32 78 ms heap +4.2, arrayBuffers 0.0,
  RSS +4.9; gap ESC/BEL 146 ms heap +79.9, arrayBuffers +7.6, RSS +97.8; OSC
  repeats 137 ms heap +17.2, arrayBuffers +2.5, RSS +32.4; single
  `%25`/`%C3%28`/`%07` heap +24.1/+50.8/+30.3 MiB, arrayBuffers
  +30.5/+30.5/+30.5 MiB.

### Round 8 fixer `006682e`

- Consolidated all twelve round-7 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs:
  - `src/text.ts`: `csiEnd` accepts only a real CSI final byte `0x40`-`0x7E`
    (astral malformed endings keep the historical consume; C0/C1 controls and
    ESC abort the CSI so the next escape is scanned separately); CSI and
    generic ESC scanning stop before valid `%HH` percent escapes via `pct`, so
    literal/encoded escape and control prefixes cannot eat `%` or a hex digit
    of a following scheme/drive/home/`Users`/separator token.
  - `src/display-path.ts`: per-unit raw maps replace the frozen-bit mechanism
    (observable decode/resume behavior preserved); failed/frozen UTF-8 slices
    map each unit independently; multi-byte decode checks raw contiguity and a
    non-contiguous normal code point falls back to the decoded character (é for
    `%C3%07%A9`) instead of re-emitting a removed gap; `G` emits decoded unit
    text for zero-width map units and concatenates only kept raw chunks;
    loose single-char raw slicing uses `G`; `E` keeps a trailing `@` as an
    authority delimiter; authority removal runs containing `@` (OSC payloads)
    are recorded in a lazy position set/cursor and emitted as a synthetic `@`
    so userinfo stays a unit; the post-home suppression state then used a
    short-prefix (<5 code units) threshold (superseded by round 9's all-length
    suppression) while preserving boundary separators after longer/dot-bearing
    prefixes (all `alice` split positions and R8 home/Users/drive/UNC/authority
    boundary repros passed); residual `%3A` colon is classification-changing in `Z` for
    depth-5 scheme/drive stability.
- Decisions: R6-requested `sl===0` pins keep the corrected exclusion of every
  removed raw span (including internal control spans that contribute no
  separator), because re-emitting `%07`/ANSI bytes would break idempotence and
  expose removable controls; the `%00\x1b/home` and `%2F\x1b/home` empty
  results are consequences of the escape guard and stay documented/pinned.
  Non-contiguous decoded normal code points use the finding-approved fallback
  to decoded text (`proj/élogin.feature`) while the literal-control
  `%C3\u0007%A9` variant keeps `%C3%A9login.feature`; both exclude removed raw
  gaps and are idempotent. Residual (superseded by round 9): the post-home
  boundary heuristic used a five-code-unit prefix threshold, so a real user
  name shorter than five code units before a non-dot segment was over-dropped
  (privacy-safe); task 9.2 remains unchecked pending host rows 1-5.
- Tests: added 81 regressions in `test/display-uri-hardening-s9.test.ts`
  (malformed CSI/ESC adjacent escape tokens incl. literal/encoded/C1,
  `%0A`/`%0D`/`%09` split chains, authority `@`/OSC payload userinfo,
  frozen/multibyte overlap, non-contiguous UTF-8 chunk exclusions, two-gap
  home/Users/drive/UNC/authority compositions, boundary vs internal split
  matrices, depth-5 residual `%3A` hosts); extended deterministic fuzz pieces
  (`%0A`, `%0D`, `%09`, lone `%`, multibyte/control/escape combinations) and
  removed the duplicate `%2F` piece plus conditional residual duplicate; tightened
  `test/display-uri-perf-s9.test.ts` rows to exact stable results (128 KB/512 KB
  corpora, 250k `%25`, 4 MB rows, 32 OSC spans) with idempotence; removed the
  duplicate `interface V`, fixed source legend/cache/early-return comments and
  updated `test/display-uri-docs-s9.test.ts` pins for the new contract wording.
  S9 total 705/705 green (624 prior tests intact).
- Verification on this host: `npm run check` green (159 files, 3,672 passed /
  58 skipped; coverage 96.05 % statements, 90.52 % branches, 97.23 % functions,
  97.15 % lines; display-path 99.25 %/97.85 %/100 %/99.65 %; text
  96.96 %/88.88 %/100 %/97.67 %); `npm run test:e2e` green this run (572
  passed / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check`
  (100 entries, publint/attw good); `openspec validate ci-gate-agent-model
  --strict` valid; `npm run hygiene` green; default report hash `d941cd76`
  unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 473,743 B (ceiling 473,820, headroom 77; 25 B below the
  prior round), `dist/index.js` 403,808 B (ceiling 407,672, headroom 3,864),
  compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); no
  ceiling changed. Isolated 4 MB one-call evidence (Node 26.15.1,
  `--expose-gc`): `%25` 155.2 ms heap +40.8/+7.8 MiB post-GC, arrayBuffers
  +30.5 MiB, RSS +55.5 MiB; `%C3%28` 204.5 ms heap +63.0/+7.7 MiB, arrayBuffers
  +30.5, RSS +124.3; `%07` 126.4 ms heap +30.3/+3.9, arrayBuffers +30.5, RSS
  +46.6; `%E0%80%80` 1,117.9 ms heap +31.8/+7.6, arrayBuffers +0.1, RSS +11.6;
  `%FF`/`%C3` 41.8/53.3 ms heap +7.7/+7.7, arrayBuffers 0, RSS +3.7/+3.8;
  4 MB separated `ESC / BEL` 414.4 ms heap +95.1/+3.9, arrayBuffers +15.3, RSS
  +127.8; 4 MB OSC repeats 119.0 ms heap +41.2/+3.3, arrayBuffers +2.2, RSS
  +7.8; 32x128k OSC 66.3 ms heap +4.0/+3.9, arrayBuffers 0, RSS -0.1. Timing
  medians: malformed `%ZZ/` 1/4 MB 3.3/11.9 ms; 250k/1M `ESC / BEL` repeats
  34.3/139.4 ms; 32 OSC spans 32k/128k 15.9/62.8 ms.

### Round 9 fixer `87ecd8b`

- Consolidated all ten round-8 findings without changing ordinary URI/report
  bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: post-home user tokens suppress every
    contributed-separator candidate at every length and in every state until
    the region's next true kept separator (removing the false `T.includes('.')`
    heuristic and its quadratic suffix scans); accepted the lead-approved
    over-drop when a malformed gap directly follows the user name
    (`file:///home/alice%1B%2F%07proj/login.feature` displays
    `login.feature`, `file:///home/alice%1B%2F%07login.feature` displays an
    empty URI, likewise for home/Users/drive/UNC/authority; only malformed gap
    inputs affected). `K`/`eq` percent-aware token-start guard matches `file:`,
    `[a-z](?:%3A|:)[\\/]`, `Users`, `home` and `Documents and Settings` per
    character (literal or `%HH`) (superseded by round-11/12
    `[A-Za-z]:[\\/]` nested/encoded grammar below) in bounded
    allocation-free lookahead so mixed
    tokens (`h%6fme`, `f%69le:`, `U%73ers`, `C%3A/`,
    `D%6f%63uments%20and%20Settings`) keep their first letter after literal,
    encoded, C1-CSI and malformed-CSI prefixes. Every decoded escape
    (`n >= 1`) checks raw contiguity and falls back to zero-width decoded text
    instead of re-emitting removed raw spans/OSC payloads. Synthetic authority
    `@` sets `any` for literal bases so `V.r` and zero-width maps align; P
    preallocation accounts for the synthetic `@` count and `AS` is a
    `Uint8Array` position bitset; decoded passes reuse existing `b`/`a` map
    backing stores in place (cutting 4 MB non-contiguous UTF-8 fallback
    arrayBuffers from ~71 to ~51 MiB); `Z(x, all)` treats any syntactically
    valid `%HH` in the authority-remainder `dd` branch as kept-raw-span
    classification (depth-5 `%41`/`%FF`/`%C3` no longer expose bare residual
    encodings); source legend names the actual `at0`/`AS`/`nx` and documents
    `d`'s dual role; shared `pct`/`csi`/`tb`/`fl`/`rg`/`eq` compaction keeps the
    emitted bundle within its ceiling.
  - `src/text.ts`: `pct` uses direct codePointAt hex checks without per-byte
    slice/regex (integrates with the percent-aware guard); CSI scanning is
    factored through one helper with the same astral malformed-ending
    exception, now qualified in the public docs.
  - Docs/pins updated in `AGENT-INTERFACE.md`, `ARCHITECTURE.md`,
    `LIMITATIONS.md`, `BACKLOG.md`, `test/display-uri-docs-s9.test.ts`;
    round-8 U+FFFD placeholders replaced with `é`; `tasks.md` records round-9
    evidence and keeps task 9.2 unchecked pending host rows 1-5.
- Tests: 66 new tests (63 in `test/display-uri-hardening-s9.test.ts`: post-home
  length 6-12 split-at-every-position matrix, dot suffixes, one/two literal and
  encoded gaps across home/Users/drive/UNC/authority and home-only `''`,
  percent-aware prefix/mixed-token matrix, single-byte cross-gap and OSC
  payload regressions, literal `@` vs encoded parity exact display/parts/path,
  depth-5 residual `%41`/`%FF`/`%C3` scheme/drive/relative/host regressions and
  ordinary output guard; 3 in `test/display-uri-perf-s9.test.ts`: 4 MB
  authority `@`-gap memory/time row, unwarmed 100k vs 400k post-home no-dot gap
  scaling, 4 MB CSI intermediate `%` timing row). S9 total 771/771 green (705
  prior tests intact; only the lead-directed post-home over-drop expectations
  and test/doc wording changed).
- Verification on this host: `npm run check` green (159 files, 3,738 passed /
  58 skipped; coverage 96.06 % statements, 90.49 % branches, 97.25 % functions,
  97.15 % lines; display-path 99.4 %/97.62 %/100 %/99.65 %; text
  96.93 %/89.1 %/100 %/97.59 %); `npm run test:e2e` green this run (572 passed
  / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries, publint/attw good); `openspec validate ci-gate-agent-model --strict`
  valid; `npm run hygiene` green; default report hash `d941cd76` unchanged;
  ordinary fixtures/public declarations and internal `dist/display-path.d.ts`
  pin unchanged; compat ESM/CJS unchanged. Bundles `dist/cli.js` 473,733 B
  (ceiling 473,820, headroom 87), `dist/index.js` 403,798 B (ceiling 407,672,
  headroom 3,874), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Isolated 4 MB one-call evidence (Node
  26.15.1, `--expose-gc`): authority `@`-gap row `//a<C1 OSC>@BEL.../x`
  320.8 ms heap +60.6/+5.8 MiB post-GC, arrayBuffers +15.7/+0.0, external
  +15.7, RSS +102.3; non-contiguous `%C3%07%A9` row 542.9 ms heap
  +101.7/+2.4 MiB, arrayBuffers +50.9/+0.0, external +51.0, RSS +151.2.
  Cold/unwarmed post-home no-dot gap shape 100k/400k 86.1/208.5 ms (display
  empty); 4 MB CSI of 4M intermediate `%` bytes 51.3 ms (display `a`).
  Residual: post-home gap directly after the user name over-drops the following
  segment (lead-approved privacy trade-off; limited to malformed gap inputs),
  five-pass encoded home/authority residuals remain, task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.

### Round 10 fixer `bc48b19`

- Consolidated all twelve round-9 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: ASCII-letter-only folding (`lc`) in `eq`/`K`/`E`/`sg`
    and shared hex-pair decoding (`dq`) fix control lookalikes such as
    `\u001a` vs `:` and `%00` vs space; `eq` matches nested `%25` chains up
    to four decode layers and reports depth; `K` accepts encoded drive
    separators (`%2F`/`%5C`) and nested encoded colons; `E` distinguishes a
    genuine CSI final byte (C1 CSI or ESC CSI introducer, final `0x40`-`0x7E`);
    R10 temporarily restricted retention (no final byte for a literal or
    single-layer token/drive match; bare CSI/generic ESC kept ambiguous token
    letters; parameterized CSI kept only literal non-drive or nested tokens),
    superseded by round 11's explicit retention matrix below; the mixed
    literal/encoded escape pre-decode path triggered on encoded/literal escape
    components (`EI`, including encoded slash/BEL/ST), pairing C1/ESC OSC/CSI
    gaps before sanitize; `Z(h, true)` emitted kept raw host spans for any
    residual `%HH`; `tn` normalizes views without trimming (segments/edges trim
    in analysis), eager `escapeBounds`, `hl` span loop and compact helpers keep
    `dist/cli.js` at 473,787 B (ceiling 473,820).
  - Docs/pins: `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md` and
    `BACKLOG.md` document the nested/encoded/exact-fold/CSI-final guard grammar,
    mixed escape pairing, raw host residual spans and fresh child-process perf
    methodology; five-pass examples now prefix `file:///`; `BACKLOG.md`
    hex-check wording corrected to `codePointAt` and the round-8 short-prefix
    record reworded; `display-uri-docs-s9.test.ts` pins the round-10 contract
    and `tooling-config.test.ts` pins the new `no-control-regex` suppression.
  - Perf: new `test/display-uri-perf-child-s9.ts` bundles `display-path` with
    esbuild and runs each test case or `runPerfChild` call in a fresh
    coverage-free child process (`--expose-gc`, `VITEST_*`/`NODE_V8_COVERAGE`
    stripped; paired small/large timing measurements share one child where
    `__measured` warms once and reports the median of five runs; cold only for
    single-call post-home/memory rows); 4 MB rows use cold ceilings (authority
    96/24/56/144, non-contiguous UTF-8 fallback 144/56/240, separated escape
    spans 144/24/48/240), post-home 100k/400k each cold in fresh children, CSI
    row documented as catastrophic-time smoke guard, timing rows generous and
    child-isolated.
- Tests: 147 new S9 tests (146 hardening: nested mixed-token prefix/token
  matrix, exact-folding negative guards, encoded drive separator/colon matrix,
  CSI final-byte regressions, mixed literal/encoded C1/ESC OSC/CSI gap matrix
  across home/Users/drive/UNC, non-leading host residual `%41`/`%FF`/`%C3`
  raw spans, literal/encoded/mixed R8 parity; 1 docs pin test) for S9 total
  918/918 green (771 prior tests intact; the five-pass authority userinfo
  expectation now asserts the raw host span required by finding 6 and the UTF-8
  test title drops frozen terminology, both directed; perf rows rewritten with
  child-process isolation).
- Verification on this host (Node 26.15.1): `npm run check` green (159 files,
  3,885 passed / 58 skipped; coverage 95.97 % statements, 90.28 % branches,
  97.25 % functions, 97.09 % lines; display-path 98.4 %/95.24 %/100 %/98.98 %;
  text 96.93 %/89.1 %/100 %/97.59 %); `npm run test:e2e` green (572 passed /
  10 skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries, publint/attw good); `openspec validate ci-gate-agent-model --strict`
  valid; `npm run hygiene` green; default report hash `d941cd76` unchanged;
  ordinary fixtures/public declarations and internal `dist/display-path.d.ts`
  pin unchanged; compat ESM/CJS unchanged. Bundles `dist/cli.js` 473,787 B
  (ceiling 473,820, headroom 33), `dist/index.js` 403,852 B (ceiling 407,672,
  headroom 3,820), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Perf suite green sequentially and as two
  concurrent runs (25/25 each, ~15-17 s). Fresh child-process 4 MB evidence:
  `%25` 149 ms heap +40.8 buffers +30.5 RSS +52.2; `%C3%28` 213 ms
  +89.4/+30.5/+117.6; `%07` 145 ms +37.0/+30.5/+48.5; `%E0%80%80` 1,327 ms
  +8.6/+0.0/+9.8; separated `ESC / BEL` 382 ms +107.2/+15.3/+207.2; OSC
  repeats 80 ms +17.3/+2.5/+32.1; 32 OSC spans 77 ms +4.2/+0.0/+4.4; authority
  `@`-gap 242 ms +60.7/+15.7/+104.0; non-contiguous `%C3%07%A9` 533 ms
  +131.8/+50.9/+224.8; `%FF`/`%C3` 45/57 ms +7.8/+8.6, buffers 0, RSS
  +7.8/+10.0. Cold post-home 100k/400k 58-60/198-203 ms (display empty); CSI
  1M/4M 22/76-77 ms (smoke guard). Residual: post-home gap directly after the
  user name over-drops the following segment (lead-approved privacy trade-off),
  five-pass encoded home/authority residuals remain, prealloc-only revert is
  not discriminated by the authority 96 MiB cold row (old/Set reverts are),
  task 9.2 stays unchecked pending host rows 1-5 and final review sign-off.

### Round 11 fixer `047a30a`

- Consolidated all six round-10 findings without changing ordinary URI/report
  bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: mixed pre-decode trigger `EI` is percent- and
    layer-aware (encoded `%07`, `%1B`, `%2F`, `%5C`, encoded C1 forms
    `%C2%9[08BCDEF]`, nested `%25` layers of those, literal ESC followed by an
    encoded ESC continuation `%5B`/`%5C`/`%5D`/`%5E`/`%5F`/`%50`/`%58` or
    nested layers, and literal ESC `[` or C1 CSI `0x9B` plus an encoded CSI
    byte before the final); literal C1/OSC introducers alone no longer trigger
    pre-decode, fixing the 4 MB literal-C1 `%25` allocation and
    mixed-undecodable double-process regressions. `dc` decodes up to four
    percent layers before each sanitize; a literal `/` or `\` directly between
    two removed escape/control spans stays inside the removed gap instead of
    splitting a post-home user. The CSI final-byte retention matrix is exact: a
    bare CSI (no parameters/intermediates) or generic ESC retains its final
    byte whenever the percent-aware token-start guard `K` matches a token at
    that byte, including literal, single-layer and nested percent-encoded named
    (`file:`, `Users`, `home`, `Documents and Settings`) and drive tokens; a
    parameterized CSI (introducer plus parameter/intermediate bytes, `ESC [` or
    C1 CSI `0x9B`, final byte `0x40`-`0x7E`) likewise retains a final letter
    for every `K` match at the token start, named or drive, literal,
    single-layer or nested percent-encoded, and consumes the final byte only
    when `K` matched a drive token and the character immediately before the
    escape is a literal or `%HH`-encoded ASCII letter (`a\u001b[0m%3A/x`
    displays `x` as drive `a%3A/x`,
    `\u001b[0f%69le:/home/<user>/proj/login.feature` forms `file:` at token
    start and de-homes to `proj/login.feature`). Non-letter final bytes,
    including `@`, are consumed with the escape span; authority `@` userinfo is
    tracked by the `AS` bitset and emits a synthetic `@` (the unconditional
    trailing-`@` branch is removed). `eq` reports depth through an explicit
    out-parameter instead of a hidden module-global, the unreachable non-`all`
    `Z` branch became one `%HH` regex, and the source legend describes the
    actual helpers, flags, trigger and `run` locals.
  - Perf: fresh coverage-free child per test case/`runPerfChild` call, paired
    small/large sharing one child with `__measured` warm-once median of five,
    cold only for single-call rows, 100 ms ratio floor under parallel/coverage
    load, timing-row idempotence checks, slash-bearing RSS ceiling 128→160 MiB
    (fresh 8-run envelope 121.0-126.2, coverage spike 143.1), non-contiguous
    ceilings 160/64/96/272 MiB with cold-envelope comments, separated ceilings
    144/24/48/240 with cold-envelope comment, new 4 MB literal C1/OSC + `%25`
    rows (ceilings 32/4/8/64 MiB, ms 2000), and mixed-undecodable time/memory
    guards for `%E0%80%80`/`%FF` with plain-payload ratio plus explicit
    ceilings.
- Tests: hardening rows for split/nested introducers, literal/encoded
  terminators, CSI-embedded encoded parameters/finals, authority `@` gaps,
  final-`@` consumption across home/Users/drive/UNC, suffix-with-user CSI
  matrix rows and literal/nested token/drive retention; four leaking R10 CSI
  expectations corrected (`\u001b[0f%69le:/...`,
  `file:///\u001b[0f%69le:/...`, `file:///\u001b[0h%6fme/x`,
  `file:///\u001b[0C%3A/Users/...`); 2 perf tests added; docs contract pins
  strengthened. S9 total 1011/1011 green (918 prior tests intact except the
  directed CSI leak corrections and updated docs pins).
- Verification on this host (Node 26.15.1): `npm run check` green (159 files,
  3978 passed / 58 skipped; coverage 95.95 % statements, 90.46 % branches,
  97.26 % functions, 97.09 % lines; display-path 98.26 %/97.01 %/100 %/98.98 %;
  text 96.93 %/89.1 %/100 %/97.59 %), repeated including coverage; `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene` green; default report
  hash `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged. Bundles `dist/cli.js` 473,755 B
  (ceiling 473,820, headroom 65), `dist/index.js` 403,820 B (ceiling 407,672,
  headroom 3,852), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Fresh child-process 4 MB evidence: slash
  `ESC / BEL` 197-201 ms heap +54.0-70.7, buffers +10.2, RSS +121.4-126.4;
  non-contiguous `%C3%07%A9` 548-562 ms heap +60.8-132.0, buffers +50.9, RSS
  +182.5-228.3; separated 370-373 ms heap +107.2, buffers +15.3, RSS
  +207.4-207.6; literal C1 OSC `%25` 100 ms heap +4.2, buffers 0, RSS +6.3;
  mixed overlong 1,247-1,304 ms (plain baseline ~1,260 ms) heap +4.6, buffers
  +30.5, RSS +37.1; mixed `%FF` 142-144 ms (plain ~142 ms) heap +4.1, buffers
  +30.5, RSS +35.0. Residual: post-home gap directly after the user name
  over-drops the following segment (lead-approved privacy trade-off), five-pass
  encoded home/authority residuals remain, task 9.1 stays ticked and task 9.2
  stays unchecked pending host rows 1-5 and final review sign-off.
  Round 12/13 supersedes the R11 trigger byte range (`%[2-7][0-9A-F]` excluding
  `%7F`, plus adjacent/mixed literal-ESC continuations), per-cycle `dc`
  escape-span split sanitize and cap gap-only cleanup, effective-stream
  `K`/`E`/predecessor matching that skips consumed escapes and resolves
  control/OSC/CSI/adjacent-percent splits, and candidate-preserving escape
  truncation; the historical R11 strings above stay pinned.

### Round 12 fixer `12d8428`

- Consolidated all ten round-11 findings A-J without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: `EI`'s CSI alternative matches only CSI-legal
    encoded bytes (`%[2-7][0-9A-F]`) and excludes `0x9B` from the interior
    (repeated C1 CSI 16k/131k 4.4-6.0 ms; old quadratic 128k ~3.9 s); `dc`
    sanitizes immediately when a decoded control splits a percent escape
    (`%6%078ome`, `%6%076ile:///`, `C%3%07A/Users/...` with a `%25252541`
    decoy) while nested encoded escape introducers still batch layers; `pl`
    resolves the effective preceding ASCII letter through up to four percent
    layers in a bounded 81-unit suffix, and `E` consumes a drive final after
    that letter for bare CSI, C1 CSI, parameterized CSI and generic ESC alike
    (retaining named-token finals or drive finals at path start); `rg` swallows
    complete separator/whitespace runs and trailing runs after an already
    swallowed separator, with a pre-gap complete home marker split
    (`Users\u0007/\u0007.alice`) so `HP` cannot cross the gap; the CSI scanner
    stops its parameter list before a colon followed by `/` or `\`;
    `a\u001b[%3A/Users/...` and encoded introducers de-home; `K` returns 1
    named / 2 drive and `eq` drops the unused depth out-parameter; the source
    legend reflects final helpers, flags, `ep`, `sr`, `c0` and `at`.
  - `src/text.ts`: the CSI parameter scan stops before a colon followed by a
    path separator.
  - Docs: AGENT-INTERFACE/ARCHITECTURE/LIMITATIONS/BACKLOG now state OSC
    terminates on BEL, ST or ESC-`\` while DCS/APC/PM/SOS require ST or ESC-`\`
    (unterminated encoded forms consume the remainder to empty/`server`),
    encoded C1 ST `%C2%9C`/`%C2%259C` rows, the updated CSI retention matrix
    (bare CSI/C1 CSI/generic ESC also consume a drive final after an ASCII
    letter), the CSI colon stop, B pass semantics, the malformed CSI-internal
    abort residual (`lice/proj/login.feature`) and the R9-history superseded
    pointer.
  - Perf: repeated `\u009b` (no valid `%HH` and with `%GG`) fresh-child
    absolute 600 ms/8x linear guard; mixed-undecodable rows use a same-child
    same-length map-cost control prefix, keep the overlong ratio
    (`control + plain*1.6 + 100 ms`) and drop the non-discriminating `%FF`
    ratio; new explicit literal-CSI `%25\u0007` row (ceilings 96/16/48/160 MiB,
    measured 392-395 ms, heap +61.3, buffers +7.6, external +38.2, RSS +118.6);
    CSI-prefixed `%E0%80%80`/`%FF` rows in the mixed guard (measured
    1,267-1,300/145 ms, heap +11.8/+11.7, buffers +30.5, external +30.6, RSS
    +47.1/+42.8; ceilings 48/40/48/96); raised-ceiling comments state inline
    envelopes, margins and which reverts/mutations each ceiling catches
    (non-contiguous 160/64/96/272 with external=96, 13-45 MiB, buffers
    tightest).
- Tests: 1237/1237 S9 green (1011 prior tests intact; 223 hardening + 2 perf +
  1 docs contract pin added; only directed R12 contract-doc pins and
  superseded CSI/trigger wording changed). Verification on this host (Node
  26.15.1): `npm run check` green (159 files, 4204 passed / 58 skipped;
  coverage 95.96 % statements, 90.45 % branches, 97.27 % functions, 97.09 %
  lines; display-path 98.27 %/97.04 %/100 %/98.99 %; text
  97.02 %/89.87 %/100 %/97.67 %), repeated including coverage; `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene` green; default report
  hash `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged. Bundles `dist/cli.js` 473,795 B
  (ceiling 473,820, headroom 25), `dist/index.js` 403,860 B (ceiling 407,672,
  headroom 3,812), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Residual: post-home over-drop remains
  (lead-approved), five-pass encoded home/authority residuals remain, the
  malformed CSI-internal abort residual is documented, task 9.1 stays ticked
  and task 9.2 stays unchecked pending host rows 1-5 and final review sign-off.

### Round 13 fixer

- Consolidated all seven round-12 findings A-G without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: token-start and predecessor decisions evaluate on the
    effective kept/decoded stream (`K`/`E`/81-code-point ring fast-exit skip
    controls/removable escapes; a consumed escape never supplies a predecessor;
    literal, nested and adjacent `%HH` resolve, including marker splits for
    `Users`, `home` and `Documents and Settings` and control/OSC/CSI/encoded
    splits `a\u0007\u001b[a:/...`, `a%07%1B[a:/...`,
    `x\u0007\u001b[0m%3A/...`, `\u001b[0z\u001b[0m%3A/...`,
    `file:///\u001b[0h\u0007%6fme/...`); an escape span or partial introducer
    splitting a `%HH` candidate truncates to its introducer or generic final
    hex byte and `spl` detects escape spans as well as controls, so
    literal/encoded CSI/OSC/ESC splits with and without four-layer decoys
    de-home across home/Users/drive/UNC/authority (`%6%1B8ome`,
    `%6%1B[0m8ome`, `%6%1B]0;x%078ome`, `%5%1B[0m5sers`, `%6%C2%9B;m8ome`,
    `%6\u001b8ome`); literal ESC mixed/adjacent percent-encoded continuations
    such as `%25%35%44` are pre-decoded (`ei`), `EI`'s CSI trigger excludes
    `%7F`, and pass-cap escape-gap raw-slice joins run bounded gap-only
    cleanup (`ps(v,true)`) so `%25252541%\u001bx07%07` displays `%25252541`
    and `C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
    `proj/%25252541login.feature` idempotently. Legend/comment corrections
    cover `c0` in `vw`, `dc` pass view `d`, and `src/text.ts` `csi` `start`.
  - Docs/pins: 7-bit ESC-introduced OSC/DCS/APC/PM/SOS termination
    (unterminated consumes remainder to empty/`server`, e.g. `%1B%5D`) versus
    8-bit C1 introducers (`0x90`/`0x98`/`0x9D`-`0x9F`, e.g. `%C2%90`) losing
    only the introducer byte; CSI byte trigger (`%[2-7][0-9A-F]` excluding
    `%7F`, 0x20-0x7E) before the first literal CSI final byte (`0x40`-`0x7E`)
    or `%`; contributed-separator scope for the post-home sentence with a
    cross-reference to the malformed CSI-internal abort residual; Round 12/13
    supersedes note added to the R11 historical mirrors while preserving old
    pinned strings; Round 13 docs contract pin added.
  - Perf: `__runMemory` settles before the snapshot and records deterministic
    `da` total-allocated proxy; literal-CSI row settled 411-477 ms, heap
    +6.9/+9.78 retained, buffers 0, external 0.06, RSS +110, da 329.6-332.3
    (mutation removing CSI alternative fails ok, da 280.4-282.7, RSS
    +146.5-146.8); mixed overlong guard uses warmed median-of-3 plain/control
    baselines with factor 1.3 + 100 ms (1,262-1,273 ms, plain 1,150-1,168,
    control 129-134, heap +4.8, buffers/external +30.5, RSS +38.8-39.0; `%FF`
    174-175 ms, heap +3.9, buffers/external +30.5, RSS +34.2-34.3); new 4 MB
    drive-final rows 715-775/522-573 ms (heap +4.1/+7.1, RSS +130-131/+56-57)
    and SPLIT decoy rows 527-590/467-528 ms (heap +4.4/+7.9,
    RSS +122-123/+147-151); repeated C1 CSI covers 16k/64k/131k (~1-6 ms);
    inline envelopes for slash, non-contiguous and mixed rows recaptured.
- Tests: 1321/1321 S9 green (1237 prior tests intact plus 82 hardening + 1 perf
  + 1 docs contract pin; directed docs pins updated). Verification on this host
  (Node 26.15.1): `npm run check` green (159 files, 4,288 passed / 58 skipped
  including coverage and build-parity; coverage 95.96 % statements, 90.3 %
  branches, 97.29 % functions, 97.08 % lines; display-path
  97.58 %/93.93 %/100 %/98.41 %; text 98.01 %/90.5 %/100 %/97.67 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures,
  attachment/log bodies, public declarations and compat raw URIs unchanged.
  Bundles `dist/cli.js` 479,320 B (ceiling 479,500, headroom 180),
  `dist/index.js` 409,385 B (ceiling 409,500, headroom 115), compat ESM
  18,659/18,715 B (headroom 56) and CJS 300/306 B (headroom 6). The
  2026-12-21 user budget decision approved ceilings 479,500 B for `dist/cli.js`
  and 409,500 B for `dist/index.js` (compat unchanged); the 2026-12-20 market
  comparison found no peer with an equal feature list and Tolkira remains the
  smallest feature-rich single-file report. Residual: post-home over-drop
  remains (lead-approved), five-pass encoded home/authority residuals remain,
  the malformed CSI-internal abort residual is documented and scoped, task 9.1
  stays ticked and task 9.2 stays unchecked pending host rows 1-5 and final
  review sign-off.

### Round 14 fixer `a5c4973`

- Consolidated all fourteen round-13 findings A-N without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs:
  - `src/display-path.ts`: the recursive `nx`/`fillp`/`Pp`/`Fs` lookahead was
    replaced with an iterative effective-stream token/guard design
    (`ds1`/`Ds`/`Ss`/`Cs` string-canonical decode+sanitize, 81-code-point ring
    `Fb`/`Fh`/`Fn`/`Fp`/`Fi` with `Fq`/`Rs`/`Rr`/`Ne`/`Fe`/`Fl`, escape-end
    guard `Nd`, bounded 81-code-unit raw-slice token classifier `K`,
    adjacent/mixed percent trigger `Dg`, and `spl` deferral); `Nd` keeps a
    minimal generic ESC hex final, truncates a C1 escape to its introducer only
    when removing it whole would not complete a printable token byte, removes
    complete C1 CSI/OSC and generic multi-byte spans wholly, and resolves
    decoded `%`/`%H` suffixes (`%25`→`%`, `%25%36`→`%6`); named-token finals
    are retained only at a real token boundary (duplicate-letter forms such as
    `h\u001b[0home` and `f\u001b[0fi\u001b[0fle:` no longer duplicate letters)
    and inner-escape finals are not visible to outer matching; compact literal
    maps carry a GF discontinuity bit so pass-cap cleanup detects joins/removals
    independently of compact offsets and runs up to four gap-only cleanup rounds
    (at most eight decode iterations), keeping the D-decoy joins idempotent
    (`%5%2525254%1%423` displays empty and
    `%5%2525254%25%31%42%33@ome%36%C2%9B` displays `@ome%36`, not R12's
    `%5%2525254`/`%5%2525254@ome%36`, because finding G's backslash
    normalization and GF cleanup intentionally decode newly formed `%5C`);
    whitespace-only runs between removal spans are kept text (`Documents and
    Settings`); home state uses final split/decoded kept pieces after repeated
    `file:`/drive prefix stripping; final `tn` normalizes decoded literal
    backslashes; adjacent/mixed encoded introducers and continuations
    (`%25%31%42`, `%25%35D`, encoded C1/OSC) pre-decode through `ei`/`Dg`;
    `spl` defers immediate sanitize while a lone literal introducer awaits a
    valid percent continuation (`\u001b%5D`, `\u001b%255D`,
    `\u001b%25%35%44` with competing splits); C1 DCS/OSC test labels corrected
    and unterminated `%C2%9D` OSC rows added.
  - Docs/pins: AGENT-INTERFACE/ARCHITECTURE/LIMITATIONS/BACKLOG now state four
    regular bounded decode+sanitize passes plus up to four gap-only cleanup
    rounds (at most eight decode iterations), the exact pending-candidate
    preservation and token-boundary retention rules, the 8-bit C1 introducer
    set (`0x90`/`0x98`/`0x9B`/`0x9D`-`0x9F`), exact
    `%1B%5D`/`%C2%90foo`/`%C2%9Dfoo` home/UNC outputs, whitespace and home-state
    rules, and the R11/R13 supersedes notes; removed old `loses only its
    introducer`/R12-scope/allocation-free-guard wording is pinned absent, the
    source legend and `src/text.ts` `csi` comment are pinned,
    `scripts/update-build-parity.mjs` matches the approved ceilings, and the C1
    test labels are corrected.
  - Perf: `__runMemory` feature-detects `total_allocated_bytes` (Node 26 `da`
    326) and records portable pre-settle peak proxies `ph`/`pb`/`pe`/`pr` with
    Node 22/24 fallback guards (literal CSI `ph`/`pb` 157/38, ceilings 300/64);
    slash comment recaptured (Node 26 four runs heap +54.0-70.8, buffers +10.2,
    external +10.3, RSS +121.8-122.0); separated-escape ceilings raised to
    192/24/48/256 with Node 26/24/22 evidence (heap
    +112.4/+123.7/+161.7, RSS +224.5-224.7/+232.6-233.3/+213.8-214.2); mixed
    overlong ceiling raised to 4000 ms with Node 26/24/22 evidence
    (1228/1862/2914 ms; plain 1133/1751/2796, control 136/131/142; `%FF`
    213/223 ms); new literal-escape SPLIT row `%6\u001b[0m8ome` 400,000 reps
    measures 420/442/497 ms on Node 26/24/22 (heap +6.4, buffers 0, external
    0.06-0.08, RSS +64-108); new fresh-child scaling rows cover repeated
    token-final escapes (`\u001b[0h`, `\u001b[0m`, `\u009ba`, `\u001bA`,
    `%A\u001b[0m`, `%25\u001b[0m/`), nested fillp home-final patterns and
    literal-escape SPLIT patterns.
- Tests: 1395/1395 S9 green (1321 prior tests intact except directed docs pins
  and C1 label correction; 72 hardening + 1 perf + 1 docs contract pin added;
  directed docs pins updated). Verification: `npm run check` green (159 files,
  4,362 passed / 58 skipped including coverage and build-parity; 96.08 %
  statements, 90.65 % branches, 97.31 % functions, 97.2 % lines; display-path
  98.48 %/96.34 %/100 %/99.36 %; text 98.01 %/90.5 %/100 %/97.67 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures,
  attachment/log bodies, public declarations and compat raw URIs unchanged.
  Node 22.23.4, 24.22.2 and 26.15.1 each ran the full 31-test S9 perf suite green
  and the full 1364-test non-perf S9 suite green. Bundles `dist/cli.js` 479,396 B
  (ceiling 479,500, headroom 104), `dist/index.js` 409,461 B (ceiling 409,500,
  headroom 39), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); ceilings unchanged. The 2026-12-21 user budget decision approved
  ceilings 479,500 B for `dist/cli.js` and 409,500 B for `dist/index.js`; the
  2026-12-20 market comparison found no peer with an equal feature list and
  Tolkira remains the smallest feature-rich single-file report. Residual:
  post-home over-drop remains (lead-approved), five-pass encoded
  home/authority residuals remain, the malformed CSI-internal abort residual is
  documented and scoped, task 9.1 stays ticked and task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.
