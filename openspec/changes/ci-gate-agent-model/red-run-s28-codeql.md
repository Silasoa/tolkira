# TDD-Red record — S28 gate-fixer for CodeQL #102

Date: 2026-12-24
Scope: task 29.5 of `ci-gate-agent-model` (meta-issue #38), follow-up to S28
gate task 29.4.
Base: `fc11f15` == `origin/main`, clean working tree; nothing pushed.
Host: Windows, Node v26.15.1.

## Reason for this gate-fixer round

- CI job `e2e-macos` was cancelled because of GitHub runner capacity (runner
  annotation proven); no test failure caused the cancellation.
- A fresh CodeQL bundle on the S28 push reported new high alert #102
  `js/polynomial-redos` at `src/input/playwright.ts:663`:
  `const trimmed = root.replace(/[\\/]+$/, '');` inside private
  `rootPattern(root)`.

Zero production edits (`src/`, `package.json`, build configs untouched).
`npm run build` was run first on unmodified `fc11f15` so `dist/cli.js`
matched `src/`.

## Regex timing probe (pre-fix, temporary Node command)

Measured `/[\\/]+$/` on `'a' + '/'.repeat(N) + 'x'` (quadratic backtracking;
trailing-only separators match immediately and are not slow):

| N | `.test()` | `.replace(re, '')` |
| --- | --- | --- |
| 10,000 | 77.62 ms | 68.70 ms |
| 50,000 | 1,900.84 ms | 1,968.34 ms |
| 200,000 | 28,364.00 ms | 29,717.53 ms |

The 500,000 probe was stopped after more than 120 s. The bounded 50,000 test
in the new file ran through the existing `rootPattern` in 2,058 ms, under the
generous 5,000 ms guard budget; after the linear fix it should be negligible.

## New test file

`test/root-pattern-redos-s28.test.ts` (5 tests; 1 Red, 4 guards):

- **Red:** `strips trailing root separators without a quantified regex (linear
  loop required)` — fails deterministically on `fc11f15` because the extracted
  `rootPattern` body still contains `/[\\/]+$/` (and `.replace(/[\\/]+$/`).
  No timing luck involved; prevents regex regression.
- Pass guards:
  - `keeps trailing /, \, and mixed separator runs equivalent to the bare root
    (guard)` — loads the real private `escapeRegExp`/`rootPattern` source and
    checks trailing `/`, `\`, mixed runs and multiple separators produce the
    same pattern source/flags and strip POSIX/Windows child paths.
  - `returns undefined for separator-only roots and keeps C:\ trimming
    (guard)` — `/`, `\` and separator-only runs yield `undefined`; `C:\` keeps
    `C:` semantics and case-insensitive mixed-separator stripping.
  - `scrubs error messages against real and mixed-slash input roots (guard)` —
    public `parsePlaywrightJson` error message scrubbing strips real and
    forward-slash forms of the temp `inputDir`.
  - `strips a 50,000-separator non-trailing root run within 5s (guard)` —
    bounded runtime guard via real `rootPattern`.

## Commands and counts

```text
npx tsc --noEmit                                              # exit 0
npx oxlint --max-warnings=0 test/root-pattern-redos-s28.test.ts  # exit 0
npx oxfmt --write test/root-pattern-redos-s28.test.ts         # formatted
npx vitest run test/root-pattern-redos-s28.test.ts test/playwright.test.ts
# Test Files  1 failed | 1 passed (2)
# Tests       1 failed | 63 passed (3 skipped) (67 total)
# Exit code: 1 (expected Red)
```

- `test/playwright.test.ts`: 59 passed, 3 skipped, 0 failed (existing suite
  stays green).
- `test/root-pattern-redos-s28.test.ts`: 1 failed (Red static guard), 4
  passed (guards).

Failing test: `S28 Playwright root pattern linear-time fix (CodeQL #102) >
strips trailing root separators without a quantified regex (linear loop
required)` — assertion `expected 'function rootPattern(root: string): ...' not
to contain '/[\\/]+$/'`; actual body contains
`const trimmed = root.replace(/[\\/]+$/, '');`.

## Implementer contract

Replace the trailing-separator regex in `rootPattern` with a linear character
iteration that trims trailing `/` and `\` characters from `root` and preserves
the exact existing semantics: separator-only roots return `undefined`,
`C:\` trims to `C:`, and all existing report/parser bytes stay unchanged. Do
not weaken the Red static guard or the boundary guards.
