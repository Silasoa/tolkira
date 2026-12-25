# PIR, DXR and maintainer spec-approval evidence

Change: `report-ux-091-patch` (0.9.1 report UX and dependency-currency patch)
Tracking issue: #41 (`fix: resolve 0.9.1 report UX follow-ups and refresh dependencies`)

## 1. Task 1.1 — Tracking issue and IR review

- IR review before posting: one independent IR subagent reviewed title, body,
  labels and testability and returned **PASS** with five wording corrections
  (no hardcoded OpenSpec CLI flags in the issue body, `^1.66.1` manifest range
  vs `1.66.1` lockfile, explicit slowest rule on non-`all` `?change=`, precise
  hidden-`<details>` wording, explicit `File surface` section). All five
  corrections were applied before posting.
- Issue created on GitHub as **#41** with exactly one area label (`area:report`),
  one priority label (`priority:p2`) and initially `accepted`, so
  `ready-for-agent` is applied only after this evidence file (task 1.3 spec
  approval record) is committed to `main`. After this commit lands and is
  pushed, the coordinator replaces `accepted` with `ready-for-agent` on #41.
- Duplicate search `gh issue list --state all --search "report-ux-091-patch"`
  returned no existing issue before creation.

## 2. Task 1.2 — PIR and DXR reviews

Both pre-implementation reviews ran blind over
`openspec/changes/report-ux-091-patch/{proposal.md,design.md,tasks.md,specs/**/spec.md}`.

- **DXR (developer experience & integration):**
  - Initial round: **FAIL** — 8 blockers (corrupted heading text, incomplete
    byte/hash pin inventory, Slice B catalog bundle parity impact, Windows
    `parity:update` invocation, three broken `#scenario-1-1` e2e tests, German
    `{count}` test assertion assumption, wrong static-markup artifact for the
    `<div>` row, and invalid `capabilities` regeneration command) plus
    parallelization/staging/install/Docker notes.
  - Fixer pass: commit `699cc62` (`docs(openspec): fold PIR and DXR findings into
    0.9.1 contract`).
  - DXR re-check on `699cc62`: **PASS** (all B1–B8 and workflow majors verified
    closed; `openspec validate report-ux-091-patch --strict` valid, 0 warnings).
- **PIR (parity & integration):**
  - Focused PIR round: **FAIL** — 2 blockers (stale S28 Dependabot-ignore
    scenario under `Guard markdown-it nested image and bracket parsing cost`,
    `{count}` task contradiction) plus wording and byte-budget notes; D1/D2 and
    ICU plural mechanics verified sound.
  - Follow-up full PIR pass (including OpenSpec merge simulation on `699cc62`):
    **FAIL** — identified D1 conflicts with `Keep shared filter URL state
    canonical` and `Persist search and filters in the URL`, stale historical
    byte/version/hash main-spec requirements left unscoped, `CLIENT_SCRIPT`
    budget measurement showing Variant B shared `focusTarget`/`scrollTarget`
    path (~17,408 B, `< 17_500` limit) instead of duplicated Variant A
    (~17,490 B), unambiguous `#incident` scroll/focus rule, Expand-all feature
    wording, and the `capabilities` trailing-newline requirement. It also
    confirmed non-bubbling `change` on `<select>` reaches baseline's handler
    and CSP hashes are computed dynamically.
  - Fixer pass for merge-consistency items: commit `d977122` (`docs(openspec):
    align 0.9.1 delta with main spec baselines and budget path`).
  - Coordinator verification on `d977122`:
    - `npx openspec validate report-ux-091-patch --strict` -> **valid** (exit 0,
      0 warnings, 0 errors).
    - Real `openspec archive report-ux-091-patch --yes` executed on a temporary
      copy of `openspec/` -> **succeeded** cleanly (`+8 added, ~17 modified,
      -1 removed` across all 5 capabilities, `Specs updated successfully.`);
      temporary copy deleted afterwards.
    - PIR re-check on `699cc62` items verified in `d977122`; DXR re-check on
      `699cc62` items unaffected by the main-spec historical scoping.

## 3. Task 1.3 — Explicit maintainer spec approval and pre-change static baseline

- **Explicit maintainer spec approval:** Granted by the maintainer on
  **2026-12-24** via lead.digest question card `spec-approval-091` (title:
  "Spec-Freigabe für Tolkira 0.9.1 — bereit"), option **"Spec freigeben
  (Empfohlen)"**.
  Approved scope summary presented on the card:
  - D1: scenario-hash conflict rule clears `query`/`hide`/`tag`/`change` once on
    load and `hashchange` for filter-hidden `[data-scenario]` hash targets
    (hash and unrelated/case-variant params preserved via `replaceState`,
    non-scenario hashes such as `#incident` never auto-cleared), and focuses
    `#incident` for the `<div>` incident row target without server markup
    changes;
  - D2: baseline slowest rule `change !== 'all' || sharedFiltered` and
    `?change=` awareness for `#incident` in `scripts/baseline-client.ts`;
  - client-initialized roving tabindex and visible-scoped Expand/Collapse all
    (client-only, server HTML unchanged);
  - German `report.slowestNote` ICU plural (`one`/`other`);
  - dependencies: `fast-check` `5.0.1`, Playwright `1.66.1` (`^1.66.1` ranges,
    optional `playwright-core` peer `^1.65.0 || ^1.66.0`, Dependabot Playwright
    `ignore` removed, WebKit-scoped 120 s timeout only in
    `falls back above the ANSI byte boundary`), `fast-xml-parser` `^5.12.2`
    (lockfile `5.12.2`), Dependabot `dev-dependencies` `update-types` `['minor',
    'patch']` with no `ignore` rules;
  - byte budgets `< 17,500` B client bundle (strict `< 17_500`), `<= 6_000` B
    baseline bundle and combined baseline budget unchanged; `0.9.1` version
    preparation;
  - non-goals: structure refactor/ratchet, tag/publish/release without a fresh
    explicit maintainer approval for `0.9.1`.
- **Ordering check:** `git log` before this evidence commit contains only the
  three OpenSpec contract commits (`1589a35`, `699cc62`, `d977122`) and
  pre-existing post-release housekeeping (`ab32065`); no production code
  commit for this change predates this approval.
- **Pre-change `--static` baseline** (captured after `npm run build` on `main`
  before Slice A code changes, on `d977122`):

  - Source fixture: `test/fixtures/legacy/minimal.json` rendered with
    `node dist/cli.js test/fixtures/legacy/minimal.json --static --out <tmp>`.
  - Output byte length: **52,738 B**
  - Output SHA-256:
    `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`
  - Contains `<script`? **No** (`false`)
  - Contains version literal `0.9.0`? **No** (`false`)
  - Persistent local reference copy (gitignored, never committed):
    `research-internal/tolkira-091-prechange-static.html`; temp copy also kept
    outside the repository during verification. Task 5.1 re-renders the same
    command after `npm run build` and asserts SHA-256 equality to
    `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`.
