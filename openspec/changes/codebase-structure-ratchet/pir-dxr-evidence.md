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

## Maintainer spec approval and DROP-IN decision (2026-12-25, task 1.2)

Task 1.1 pre-implementation checks (verified by coordinator on 2026-12-25):
- Branch `main`, clean working tree; `git merge-base --is-ancestor 848e458 HEAD`
  exited 0 and `git diff --exit-code 848e458..HEAD -- src/ test/ package.json
  package-lock.json scripts/` was empty (HEAD `197d626`, docs-only commits).
- Annotated tag `v0.9.1` peels via `git rev-list -n 1 v0.9.1` to
  `1a6cf42b43571177410eca768452011ec0060b1f` (untouched).
- GitHub issue #44 exists (OPEN, labels `accepted`, `priority:p2`, `area:test`);
  label change from `accepted` to `ready-for-agent` is done by coordinator only
  after pushing this approval record, before any implementation worker starts.

Explicit maintainer decisions via OpenChamber decision cards on 2026-12-25:
- Card `spec-approval-44` ("Spec-Freigabe #44"): picked
  **"Spec #44 freigeben (Empfohlen)"**.
- Card `dropin-mode-44` ("DROP-IN Host-Prüfung für #44"): picked
  **"5 Host-Datenbestände prüfen (Empfohlen)"** — the maintainer explicitly
  chose running the five packed host corpora (task 6.4) and did **not**
  approve the written byte-identity exception.

This explicit spec approval covers:
- the zero-behavior scope (public declarations, report HTML, summary JSON,
  CI/email/history, static HTML and `CLIENT_SCRIPT` byte-identical);
- the invariant-based declaration/tarball parity re-pin in task 6.2 (no forced
  absolute future counts; guarded by unchanged public hashes and report hash);
- the `workflow-config.test.ts` and `workflow-config-helpers.ts` splits and the
  four e2e spec splits preserving the full test title multisets;
- the allowlist contract (upper-bound root sets with advisory stale entries,
  strict `overLimit` `maxLines` ceiling pins that never grow);
- the DROP-IN choice: run the five pinned packed host rows (Seed-Test,
  `@cucumber/cucumber@13.3.0`, `debs-obrien/playwright-movies-app`, PetClinic,
  `cucumber-jvm-examples`) against the pre-change baseline build, with no
  byte-identity exception.

Maintainer spec approval status: **APPROVED (2026-12-25)**.
DROP-IN mode: **five packed host rows required (no exception)**.
