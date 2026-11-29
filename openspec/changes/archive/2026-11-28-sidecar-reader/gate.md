# Gate

## Pre-implementation review (PIR + DXR), 2026-11-28

Both reviewers ran before any production code, per tasks 1.2-1.3, and
verified the contract's claims against the actual files at HEAD
`d6040f4` (read-only).

### PIR (parity/vision) — PASS

No blockers. Verified: the change promises invariance only (identical
messages, caps, policies, bytes, no CLI change, no bundling); the scope
is exactly audit plan row b3 and absorbs none of b4, the ICU parser, the
input-loader re-parse, B-078, b1/b2 (done), B-081/B-082 or the compat
sidecar (confirmed a writer, not a capped reader); the out-of-scope list
is complete; the claimed history coverage gap is real (no symlink or
invalid-UTF-8 case; the directory case is write-path only); the parity
baseline is handled correctly — sidecar read machinery is Tolkira-specific
and no CMP claim is made, so `skip_specs` is right.

Non-blocking improvements, all folded:

1. `src/baseline.ts` is 530 lines at HEAD, not the audit's 543 (measured
   at `96a9475`); the after-estimate recomputed to ~490. Folded in
   `design.md` Context and the target-shape heading.
2. The proposal's blanket invariance claim now carries the one recorded
   exception (the baseline read-size move) in a sentence. Folded in
   `proposal.md` Why.
3. The `excerpt` homing deviation from the audit's §3.2 wording ("one
   sidecar leaf") is now an explicitly endorsed decision in
   `design.md` (pure string work homes in `src/text.ts`; the sidecar
   leaf stays fs-only).

### DXR (developer experience / integration) — PASS

No blockers. Verified live: the call-site sketches compile against the
real signatures and error classes (`fail`/`readError`/`BaselineValidationError`,
`Reject`/`errorCode`); every cited line range is exact in both modules
and both test suites, including `baselineOfSize` and the symlink probe;
the public surface moves nothing (`index.ts`/`capabilities.ts` import
only names that stay, so `dist/index.d.ts` is untouched by construction);
the tarball math is exact (78 dist files + 18 docs + package.json = 97
today, +1 for `dist/sidecar.d.ts`); both bundles carry the duplicated code
today, so both shrink; knip is clean and the `EscapeScan` precedent
covers the type-only exports; the red plan was re-proved live (the leaf
does not exist → pin red; the three unpinned history rows re-probed
through the fresh dist: directory → `not a regular file`, in-string 0xFF
→ resolves, structural → `not valid JSON`); no test imports the moving
internals (all `readSidecar`/`decodeText` grep hits are test-local
helpers); the read-size argument is correct (only divergence is a
grow-between-stats race, unobservable on static fixtures).

Non-blocking improvements, all folded:

1. The 530-line count (shared with PIR finding 1). Folded.
2. The history BOM block at `test/history.test.ts:573-676` holds seven
   `it`s, not five; the range itself is exact. Folded in the six-case
   map.
3. The ENOENT catch in the history sketch widens one frame around the
   whole leaf call; the equivalence argument (only `open` can raise
   ENOENT) is correct and is now recorded beside the read-size note so a
   later refactor cannot narrow the catch without re-opening the design.
   Folded in `design.md` Hard parts.

### Conventions and residual risk

- **Host probes are the coordinator's own** (Node 26.13.1, Windows 11,
  2026-11-28): the missing-baseline CLI message (`… ENOENT … stat
  '<file>'`, proving the pre-open stat is the error source), the history
  directory/symlink/invalid-UTF-8 rows. The DXR reviewer re-probed the
  three history rows independently and matched. The Red worker re-runs
  the six-case table against the readers before any code moves (task
  2.2), so the pins are reproducible, not one-host observations.
- **One implementation-time measurement:** the |Δ| ≤ 500 B bundle range
  assumes esbuild collapses the duplicated declarations without
  rewriting them; the direction is a small decrease (both bundles carry
  the duplication today). Task 4.2 measures it; the 2 % PCA trigger is
  the stop condition.
- Windows directory-open behaviour (open succeeds, handle stat
  rejects) is probed, not contractual; the contract test records any
  future libuv drift as a failure.

Open for implementation: no blocker remains. Both verdicts PASS after
folding. No production code has been written; the change awaits user
approval of the spec.

## TDD-Red state, 2026-11-29 (commit `1a841c6`)

`npx vitest run test/sidecar-reader.test.ts` on the unmodified tree at
`2403908` plus the new test file: **1 failed | 11 passed | 4 skipped
(16)**. The one failure is exactly the structural pin
(`src/sidecar.ts` does not exist; ENOENT on the source read). Every
runnable six-case row passes against today's readers — baseline
missing/directory/over-cap/BOM/invalid-UTF-8, history
missing/directory/over-cap/BOM/in-string-lossy/structural-invalid —
and every pinned message reproduced as the AC1/AC2 texts. The four
symlink rows are pinned but skip on this host (Windows 11 without
symlink rights: `symlinkSync` refuses with EPERM for both kinds); POSIX
CI runs them. Regression net confirmed before Red on the same tree:
`baseline-reader`, `history`, `history-window`, `cli-baseline`,
`cli-history`, `cli-history-window` — 6 files, 237 passed | 4 skipped,
1.28 s. No expectation was corrected, loosened or deleted; no existing
test file touched.

## Implementation gate, 2026-11-29 (commits `3389acc`, `5f22f4d`)

Host: Windows 11 Pro, Node 26.13.1. Implementer of record made the Red
contract green without touching any test; coordinator verified the
moved blocks with `git diff -M` (no intra-block edit beyond import
lines) before each commit, and `npm run hygiene` ran green before
every commit.

- **Full unit suite:** 110 files, **2224 passed | 15 skipped**, zero
  failures, zero snapshots updated, no fixture change (implementer
  run); coordinator re-ran the contract file plus the six regression
  suites: 7 files, 249 passed | 8 skipped.
- **`npm run check`** green after one gate failure folded (below):
  typecheck both projects, oxlint, knip, oxfmt, build, coverage at
  95.28 % statements / 88.68 % branches / 97.38 % functions / 96.61 %
  lines against the 93/86/95/95 thresholds.
- **AC1 CLI spot-checks** (fresh `dist/cli.js`): missing baseline →
  `tolkira: Cannot read baseline <file>: ENOENT: no such file or
  directory, stat '<file>'`, exit 1; directory baseline →
  `tolkira: Invalid baseline <dir>: not a regular file`, exit 1 — the
  pre-open-stat error source unchanged, byte-exact.
- **AC6 byte-proof:** `dist/index.d.ts` SHA-256 identical before
  (`2403908`) and after: `24F07109C7BEB01F1E9B7A70672D7602A783DC4B517
  7DC783063036AAF902F66` (1,616 B both sides); public surface
  unchanged by construction.
- **AC6 bundle deltas:** `dist/index.js` 378,566 → 379,001 B
  (**+435**, inside the |Δ| ≤ 500 B range); `dist/cli.js` 428,699 →
  427,825 B (**−874, 0.20 %** — outside the ±500 B range, diagnosed
  below). Both far below the 2 % stop.
- **Bundle diagnosis (the ±500 B range left on cli.js):** the
  pre-change tree `42a4d8b` was rebuilt in a throwaway worktree and
  byte-diffed against the new bundle: 186 changed lines (78+/108−),
  every hunk either the moved read machinery (`excerpt`, the new
  `readCappedText`, the rewired `readText`/`readSidecar`) or esbuild's
  rename-suffix cascade (three modules imported `open` before, two
  after, so `open3`→`open2`, `open4`→`open3` and one `constants`/`stat`
  shift propagate through unrelated render code). Nothing else moved;
  the size drop is the collapsed duplication net of the options
  indirection, and the range leave is cosmetic. Consequence per
  tasks 5.1: the **PCA reviewer runs additionally**.
- **AC7 package:** `npm run package:check` green (publint strict,
  attw); tarball **97 → 98 entries**, exactly
  `package/dist/sidecar.d.ts` gained — 79 dist entries (78 + 1) plus
  19 root/doc entries.
- **AC8 deviation, recorded:** `npm run check` first failed at knip
  (`Unused exported types: RejectSidecar, SidecarDecoding`). knip's
  types rule accepts type exports referenced directly in an
  externally-used signature — that is why `ReadCappedTextOptions` (the
  imported `readCappedText` parameter type) is clean — but flags types
  nested as interface properties; the DXR `EscapeScan`-precedent
  assumption was wrong at that depth. Fix (commit `5f22f4d`): the two
  aliases stay named and referenced but module-private;
  `src/sidecar.ts` exports exactly `readCappedText` and
  `ReadCappedTextOptions`. No knip.json change, no artificial import,
  no behaviour change; `dist/sidecar.d.ts` carries both aliases.
- **Browser gate (full matrix, above the required targeted specs):**
  `npm run test:e2e` green on all three engines — chromium, firefox
  and webkit — **518 passed | 10 skipped, 1.9 m**. The 10 skips are
  the specs' own pre-existing
  `test.skip(browserName !== 'chromium')` gates (page.pdf is
  Chromium-only: incident 423, pdf 164/199/221, print 779 across the
  two non-chromium engines). No DROP-IN host row: no input adapter,
  report shell, print/PDF/email or compatibility-shim file is touched
  — the byte-identical internal-seam precedents apply. The tree stayed
  clean through the assets hook.

## Review round, 2026-11-29 (fixer commit `0a627bb`)

SCR, CR, DAR, STR, SEC and PCA (triggered by the cli.js range leave)
ran blind in one parallel batch over `2403908..8a38c89`, each with a
disjoint lane. SCR independently reproduced the red state, the
`dist/index.d.ts` hash, both bundle sizes, the 97 → 98 tarball counts
and the coverage numbers in a throwaway worktree at `2403908`. **All
six verdicts PASS, zero blockers.**

Folded by a separate fixer (`0a627bb`, comments and assertions only):
the leaf's handle-stat TOCTOU comment restored (CR, DAR); history's
widened ENOENT catch justified in place (SEC); the baseline
missing-file error source pinned (the pre-open-stat ENOENT detail) and
the history over-cap text end-anchored in the contract test (SCR); the
third history message family named in ARCHITECTURE.md (DAR, SCR);
task 3.1 annotated with the module-private alias deviation (CR, DAR).

Ledgered in `docs/BACKLOG.md`: B-085 history's `readError` does not
flatten its detail (SEC, pre-existing, kept byte-identical); B-086
the history at-cap accepted boundary is unpinned (STR); B-087 the
symlink probe copy (STR); B-088 the internal-seam bundle-delta
template wording (SCR, PCA).

Accepted as recorded, no action: the history missing-file and BOM rows
duplicate existing pins by AC3's own symmetric-table mandate (STR);
baseline's leaf-side capReason and handle-stat rejections are reachable
only through the TOCTOU window and unpinnable on static fixtures by
construction (SCR); `capReason` is built eagerly on a once-per-
invocation path (PCA, leave as is). One premise corrected: the DXR
note "both bundles carry the duplicated code today, so both shrink"
is wrong for `dist/index.js` — baseline's reader is tree-shaken from
the public bundle, so index.js carried one copy and grew by the
leaf's plumbing while cli.js carried both copies and shrank (PCA);
that fully explains the +435/−874 asymmetry.

The gate re-ran green on the fixed tree before the fixer commit:
hygiene, `npm run check` with the same coverage
(95.28/88.68/97.38/96.61), full unit suite and the focused sidecar
suites. Handover: the user approves archive; B-057 stays open.
