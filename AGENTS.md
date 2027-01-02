# Tolkira — Agent Governance

Project: Tolkira — an open-source, embeddable HTML report generator for
Cucumber legacy JSON and modern Messages. The core promise: one self-contained
file, screenshots included, no CDN, no server, no telemetry.

## Read first (onboarding)

- `docs/PRODUCT.md` — vision, audience, scope, non-goals, market context.
- `docs/ARCHITECTURE.md` — system shape and key decisions.
- `docs/AGENT-INTERFACE.md` — JSON summary schema, CLI/API contract and limits.
- `docs/I18N.md` — report locales, catalog rules and the translation checklist;
  read it for any localisation change.
- `docs/agents/review.md` — review and audit protocol.
- `docs/agents/technical-writer.md` — release-writing playbook, budgets and
  checklist; read before any release or documentation rewrite.
- `docs/agents/internal-seam-template.md` — internal-seam template wording and
  per-bundle delta rule.
- `docs/agents/issue-tracker.md` — GitHub issue conventions.
- `docs/agents/triage-labels.md` — label vocabulary.
- `GLOSSARY.md` — shared language.
- `openspec/config.yaml` — project context and artifact rules.
- The active `openspec/changes/<change>/` contract before touching code.

## Working mode

Spec first, tests first, small vertical slices.

- A change starts with an OpenSpec proposal, a spec delta with acceptance
  criteria, a design, and tasks.
- Before implementation, run a short pre-implementation parity and integration
  review (PIR + DXR) over the spec and design; blockers go back into the spec.
- No production code before the user approves the spec.
- A task is implemented test-first (RED → GREEN) and ends with a working
  end-to-end slice, not a layer.
- Every implementation runs as a two-worker TDD pair: a TDD-Red worker writes
  the failing acceptance and edge tests from the spec, then the implementer
  makes them green without weakening them and adds any missing tests.
- Use ISTQB-inspired test design for edge cases: equivalence classes,
  boundary values, decision tables, state transitions, pairwise combinations.
  The TDD-Red worker covers these explicitly; the implementer may add tests
  but may not delete, skip or loosen a Red test to pass.
- Keep the dependency surface small. Prefer Node built-ins and the official
  Cucumber packages. Every new runtime or dev dependency package name needs
  explicit maintainer approval recorded in the OpenSpec change plus a
  written alternatives analysis (including not adding it: platform feature,
  existing dependency or built-in; see Code health and test layout).
- Performance and report size are product requirements, not polish.
- The user's creativity and judgement channel is the grilling pass. Product
  and scope questions are explicit user decisions; the coordinator decides only
  small, reversible things.

## Code health and test layout

- KISS, DRY, SOLID and YAGNI. Split by seam, not by line count.
- Deep modules with small honest interfaces and no thin pass-through wrapper
  files. Thresholds are review/budget signals enforced by the ratchet, never
  an excuse to add pass-through files.
- Test layout: domain test folders mirror `src/`; non-e2e helpers live in
  `test/helpers/`; e2e-local helpers live under `test/e2e/`, including
  `test/e2e/helpers.ts` and `*-helpers.ts`; `test/fixtures/` stays frozen;
  `test/e2e/` is the Playwright `testDir` with flat files or subfolders
  allowed.
- Ratchet thresholds (soft/hard), first-match precedence: unit 800/1200;
  e2e 600/1000; helper 400/600; source 600/900.
- Soft limits are advisory and never fail hygiene alone. Hard limits fail
  hygiene; a file exactly at its hard limit passes.
- Root allowlist (`rootEntries.src`, `rootEntries.test` in
  `scripts/size-ratchet-allowlist.json`) is a closed upper-bound set of bare
  root filenames: every tracked file directly under `src/` or `test/` must
  be listed, but new root filenames cannot be added (move the file into a
  subfolder). Entries stay sorted and duplicate-free; duplicates or
  unsorted entries fail hygiene. A stale root entry is advisory and
  non-fatal; prune it when convenient.
- `overLimit` in `scripts/size-ratchet-allowlist.json` is a strict ceiling
  pin: entries are sorted by path and unique, and each entry names a
  tracked in-scope file above its hard limit with an integer `maxLines`
  greater than the hard limit and at or above the current line count.
  Growth above `maxLines` fails; entries may only be removed or lowered,
  never added or raised (apart from updating `path` when a pinned file
  moves). When moving a pinned file, also add its new-to-old path entry in
  `OVER_LIMIT_ORIGIN_BY_DEST` in `test/tooling/size-ratchet.test.ts` in the
  same commit and keep `maxLines` at or below its original ceiling. The
  pure ratchet lives in `scripts/size-ratchet.mjs` (wired into
  `scripts/check-hygiene.mjs`).
- Exempt from size findings: `test/fixtures/**`, generated
  `src/render/client-bundle.ts`, `src/i18n/catalogs.ts`, `src/render/styles.ts`,
  locale JSON under `src/i18n/locales/` (`*.json`) and `package-lock.json`.
- Dependency approval: every new runtime or dev dependency package name
  requires explicit maintainer approval recorded in the OpenSpec change plus
  a written alternatives analysis (including not adding it: platform
  feature, existing dependency or built-in). Existing dependencies keep
  tracking current stable through the currency policy and Dependabot;
  compatible updates that keep the package name set unchanged are
  not new dependencies.

## Roles

- **Coordinator (root):** plans, decides small things, spawns workers,
  integrates, closes issues. Writes no production code.
- **TDD-Red worker:** writes failing acceptance and ISTQB edge tests from the
  approved spec; does not implement production code.
- **Implementer:** makes the Red tests green without weakening them, completes
  the vertical slice and adds missing tests.
- **STR — Structure/Test-Health reviewer:** checks module/folder logic,
  agent- and human-friendly layout, and whether the test suite is sufficient
  without being bloated.
- **MKT — Market/Drop-in reviewer:** checks whether Tolkira is publicly
  positioned as an open drop-in alternative for AI agents and teams migrating
  from legacy HTML reporters. Findings inform README/positioning, not the
  OpenSpec contract.
- **Independent reviewers:** blind review, see `docs/agents/review.md`.
  IR (Issue Review) runs before an issue is posted. Standard set: SCR
  (Spec-Compliance), CR (Code Review), DAR (Documentation & Agent-Readability).
  Triggered: SEC (security/attachments), UXR (report shell), ILA (i18n), PCA
  (performance/complexity), PSA (prompts/skills).
- **Fixer:** a separate worker for review findings, not the implementer of
  record.
- **Technical Writer (release gate):** a fresh worker before every release,
  separate from the implementer and coordinator. Rewrites the release's
  CHANGELOG section human-first (Keep a Changelog categories and stable
  `## [version] - YYYY-MM-DD` headings, ~10-40 content lines, hard max 40,
  non-empty, small patches may be shorter never padded: highlights,
  Added/Changed/Fixed/Security, migration/limits, canonical or archived
  evidence linked, no byte/hash/test-count clutter) and keeps `README.md` a
  concise npm landing page (~100-150 lines; agent detail stays in `llms.txt`,
  `docs/AGENT-INTERFACE.md`, `--capabilities` and `--json`). Keeps the changelog
  linked for agents from `llms.txt` and `docs/README.md`. Follow the playbook
  and checklist in `docs/agents/technical-writer.md`.

## Orchestration

- One change per issue; one implementer per change.
- Findings follow the issue-vs-backlog decision tree in
  `docs/agents/issue-tracker.md`: local backlog for intake, GitHub issue for
  durable and testable work. Do not open an issue for every review note.
- Spawn independent reviewers in one parallel batch; give concurrent workers
  disjoint file ownership.
- Before posting a GitHub issue, run one independent IR (Issue Review): real
  and durable work, one coherent change, agent-actionable body, no sensitive
  or internal-only content. Fix blockers, then post. Community issues get the
  same checks at triage.
- No review or architecture finding is discarded silently. Fix it, file a
  GitHub issue, or record a decision with a trigger in `docs/BACKLOG.md`.
- After every user-facing report feature, run the CMP parity comparison
  reviewer; see `docs/agents/review.md`.
- Workers never close issues, merge, archive changes or publish releases.
- Commit and push after every completed step.
- Run `npm run hygiene` before every commit; fix findings, never bypass them.
  Keep one logical change per commit with a conventional prefix and an
  issue/change reference. Never commit generated/local artifacts, secrets or a
  `Co-authored-by` trailer: the usual tool address
  (`opencode@users.noreply.github.com`) belongs to an unrelated GitHub user.
- Long commands run in the foreground; never wait on a background command.
- Handoff at session end or when context fills.
- No giant swarm. The default is coordinator + one implementer + the required
  reviewers. Add roles only when the change justifies it.
- Model-agnostic: no model names in project files. The user configures models.

## Gate before merge

`npm run hygiene` and `npm run check` must be green:

- hygiene (tracked artifacts, local paths, commit trailers, size ratchet)
- typecheck
- lint
- dead-code check (knip)
- unit tests
- build
- browser test (`npm run test:e2e`) for report-level changes

Browser gate:

- Linux runs Chromium, Firefox and WebKit as three parallel Playwright project
  jobs on every push to `main` and pull request except docs-only changes;
  macOS runs WebKit only plus the build, `npm pack` and global tarball install
  smoke.
- Docs-only changes skip the browser jobs (`**/*.md` or `openspec/**`) while
  `hygiene`, `check`, `check-windows`, `package` and `workflows` still run;
  `workflow_dispatch` always runs the browser jobs.
- Release tags are not narrowed: `release.yml` `gate-linux` and `gate-macos`
  install all three engines and run full `npm run test:e2e`.
- Viewports: 320, 390, 768, 1024 and 1440 px, plus 320 px at 200 % text zoom.
- WebKit covers Safari and Apple WebView; Chromium covers Chrome, Edge and
  WebView2; Firefox is the third engine. There is no separate Playwright
  WebView engine.

Plus the reviewer set: docs-only changes skip review; every other change is
reviewed. A failing review spawns a fixer; the coordinator re-runs the gate.
Release docs are the exception: they follow the Technical Writer gate and get
an independent factual review even though they are markdown-only; see
`docs/agents/technical-writer.md`.

Input-adapter, report-shell, print/PDF/email or compatibility-shim changes also
run the relevant rows in `docs/DROP-IN-VALIDATION.md` and record the host, pin
and result. A red host blocks or needs a written, approved exception.

## Release

- The user approves a release explicitly, **per version**. An approval for an
  earlier version is not authorization for a new tag, stage or publish.
- Run the full required host matrix in `docs/DROP-IN-VALIDATION.md` before a
  tag or stage; record the host pins and results. A red host blocks the release
  or needs a written, approved exception.
- Prepare the release locally (version, changelog, gate, review) and present
  the result. Do not create a tag, stage a package or publish until the user
  says yes to that exact version.
- Every release runs a dedicated fresh Technical Writer pass before the tag or
  stage: its CHANGELOG section (Keep a Changelog categories, stable
  `## [version] - YYYY-MM-DD` headings, ~10-40 content lines with hard max 40
  and non-empty, small patches may be shorter never padded, human-first,
  canonical/evidence links, no byte/hash/test-count clutter) and npm `README.md`
  (~100-150 lines) must be rewritten for that release. An unwritten or bloated
  CHANGELOG section or README blocks the release; use the playbook in
  `docs/agents/technical-writer.md` and an independent release-doc review.
- Batch patch releases. Do not cut a version for a single internal fix or a
  one-line change; fold it into the next meaningful patch or minor release.
- `npm publish`/`npm stage publish` runs from a tag with provenance. The
  maintainer approves staged packages with 2FA; never ask for an npm token in
  chat, use the private secret card. The staged publish consumes the checked
  tarball; see `CONTRIBUTING.md`.
- No release without a green gate, updated changelog and a final review.
- Run `npm run release:housekeeping` before planning a release tag (after
  `npm run build` so `dist/` exists). It checks tracked tool-cache folders
  (`.impeccable/`, etc.), a duplicate root `PRODUCT.md`, unexpected root
  directories with their own folders, tarball source maps and allowlist entries,
  tarball size growth above 10% over the previous release tarball (default
  baseline 436,975 B, the published 0.10.0 tarball), and release-doc structure,
  budget and discoverability checks from `scripts/release-docs.mjs`.
- Before tagging a release, the coordinator runs a dedicated pre-release
  housekeeping pass: clean git status, no untracked tool scratch folders outside
  `research-internal/`, `npm run release:housekeeping` PASS and
  `npm run hygiene` PASS.
- Never publish a name or package before confirming the accepted-name and
  non-affiliation decision in ADR 0003 and the pre-publication name-availability
  check recorded in the local gitignored `research-internal/` workspace; if a
  conflict appears, rename before release.

### Pre-release audit

Run this before every tag or stage:

- `git log --all --format='%an <%ae>' | sort -u`; only expected project
  identities and no private address.
- Scan the current tree and full history for tokens, private keys, `.env`/key
  files and personal email addresses. Print only categories, files and commit
  counts; never echo the matched value.
- `gh api repos/Silasoa/tolkira/secret-scanning/alerts` returns no open alerts.
- `gh secret list` contains only the expected names (currently `NPM_TOKEN`),
  never values.
- `npm view tolkira maintainers` uses the project address, not a private one.
- Check committed screenshots, comparison images and release notes for browser
  chrome, names, local paths or email addresses.

If a secret is found, rotate it first; rewriting history is secondary.

## Tooling policy

- **OKF:** deliberately not used. It adds ceremony without proven value here.
- **Codebase-memory MCP:** optional; skip until the codebase is large enough to
  need structural indexing.
- **Open Design:** optional for the report shell/visuals. If it does not work
  with the current OpenCode version, do not block on it.
- **OpenSpec:** required for change contracts and spec history. The CLI and
  its skills are installed globally (skills in `~/.agents/skills`); the change
  directory and spec files are the contract. Do not hardcode CLI flags in
  docs, issues or scripts.
- **Pocock skills:** the global install includes grilling, code-review, tdd,
  domain-modeling, to-spec and to-tickets. `to-spec` and `to-tickets` are
  user-invoked; the rest are tools, not ceremony.

## Communication

- User communication: German (or the user's current language), complete prose.
- Code, comments, documentation, commits and issues: English.
- Ponytail rules apply only to code. Human-facing reports, questions and
  explanations stay structured and complete.
