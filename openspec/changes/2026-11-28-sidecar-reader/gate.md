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
