# PIR and DXR review evidence

Change: `codebase-structure-ratchet` (GitHub tracking issue **#44**).
Release model: zero user-visible behavior or markup change (backlog rule
`B-057`). Public `dist/index.d.ts` and compat declaration hashes,
`report.sha256`, summary JSON, CI, email, static HTML and `CLIENT_SCRIPT`
stay byte-identical.

## Round 1 (on proposal commit `ee86dfb`)

- PIR: **FAIL** — 5 blockers and 6 majors (line-pin growth under `oxfmt` on
  allowlisted test files, codemod gaps for `import.meta.dirname` and dynamic
  template URLs, wrong relative paths in examples/tasks, DROP-IN spec/task
  mismatch, fragile hand-guessed future counts `82`/`89`/`105` in spec prose,
  leftover main-spec count requirements and stale report hash, review set
  missing PSA, `CliPlan`/`options.ts` helper export detail).
- DXR: **FAIL** — 6 blockers and 11 majors (ratchet allowlist self-locks across
  split/rename steps before per-commit `npm run hygiene`, `tooling-config.test.ts`
  1,451-line pin broken by `oxfmt` wrapping and import rewriting, wrong relative
  specifiers in Red test examples, AST codemod missing string-literal traps and
  non-URL path bases, slice gate expectations, missing Slice 5 commit step,
  tag-peeling command check in PowerShell, workflow `describe` partition title
  preservation, Playwright title-multiset normalization).

## Round 1 fixer and round 2 (on commit `97a8d65`)

- Fixer commit `97a8d65` (`docs(openspec): fold PIR and DXR findings into
  structure ratchet (#44)`) applied all findings, replacing fragile absolute
  future counts in spec deltas with `tsc`/`parity.json`/real-pack invariants,
  unifying `scripts/size-ratchet-allowlist.json` semantics, sequencing
  workflow test split before helper split, adding AST codemod rules and
  scoping historical S9 counts in main-spec MODIFIED blocks.
- PIR round 2 on `97a8d65`: **FAIL** with one remaining codemod blocker
  (relative module specifiers in `vi.mock`/`vi.doMock`/`vi.doUnmock`/
  `vi.importActual`/`vi.importMock` and `typeof import('...')` type-import
  nodes plus indirect `path:` fixture literals in `messages-producers.test.ts`
  and depth typo in `vi.mock` design example).
- DXR round 2 on `97a8d65`: **FAIL** with two wording majors (inverted
  `maxLines` direction phrase in task 5.2 and DROP-IN exception wording
  that implied 1.2 approval of the option automatically approved the
  exception without explicit maintainer decision).

## Round 2 fix and final sign-off (on commit `e78d656`)

- Coordinator applied the remaining four targeted edits in `design.md` and
  `tasks.md` (commit `e78d656`):
  - AST codemod now explicitly rewrites `ts.ImportTypeNode` literals and
    `vi.mock`/`vi.doMock`/`vi.unmock`/`vi.doUnmock`/`vi.importActual`/
    `vi.importMock` string-literal module specifiers (leaving raw string
    content untouched) and the `messages-producers.test.ts` `path:` object
    literals, with matching post-codemod grep checks expecting 0 stale matches.
  - Fixed the design `vi.mock('../../src/render/report.js', { spy: true })`
    post-move example.
  - Fixed e2e `maxLines` ceiling wording (`at or above new count and never
    above previous pin`).
  - Clarified DROP-IN exception requires explicit maintainer approval
    surfaced by coordinator (option approval alone is not exception
    approval).
- `npx openspec validate codebase-structure-ratchet --strict`: **valid**
  (exit 0, 0 warnings, 0 errors). No model names in change artifacts.
- PIR final spot re-check on `e78d656`: **PASS** (closes codemod blocker,
  keeps `maxLines`/DROP-IN wording consistent with spec, strict validation 0
  warnings, clean tree).
- DXR final spot re-check on `e78d656`: **PASS** (both round-2 majors and the
  codemod additions verified consistent with real repo mock specifiers and
  `currentLines <= maxLines` rules, strict validation 0 warnings).

**PIR/DXR status before maintainer spec approval: BOTH PASS on `e78d656`.**
Maintainer spec approval status: pending (to be recorded below before task 1.2
is marked complete and before any TDD-Red or code change).
