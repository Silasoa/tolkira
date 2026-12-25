# Review evidence — codebase-structure-ratchet (#44)

Blind review batch (task 6.6) over diff `848e4588b6173060418427e93253818b514f6daa..0709d55972c2cc816e8cf87d133e2f06163df753` on 2026-12-25, with post-fixer re-reviews on fixer commit `96686d9a7024962f088ba8281df0ab3c9338389d`.

Protocol compliance:
- Reviewers received the OpenSpec contract (`proposal.md`, `design.md`, `tasks.md`, `specs/**`) and the diff `848e458..0709d55` — never implementer self-reports (`gate-evidence.md`, `pir-dxr-evidence.md`); reviewers were explicitly instructed not to read them.
- All seven initial reviewers were read-only subagents (no repository writes, no `git` mutations, no `npm run build` / `check` / `parity:update` / `--coverage` that would mutate `dist/` or `test/fixtures/`). Reviewers confirmed `git status --porcelain` clean after their reviews.
- Pre-review local gate was green on `0709d55` (`npm run hygiene`, `npm run check` incl. coverage, full three-engine `npm run test:e2e` with 870/43 identical title multiset, `npm run package:check`, `npm run release:housekeeping`, plus the 5 packed host DROP-IN rows). Full results are in `gate-evidence.md`.

## Trigger applicability summary

| Reviewer | Trigger / applicability | Initial verdict |
| --- | --- | --- |
| SCR (Spec-Compliance) | Standard set | PASS (0 blocker / 0 major; minors/notes with dispositions below) |
| CR (Code Review) | Standard set | PASS (0 blocker / 0 major; CR-2 note hardened in fixer) |
| DAR (Docs & Agent Readability) | Standard set | PASS (0 blocker / 0 major; DAR-1 minor required by DAR — fixed; rest fixed or recorded) |
| STR (Structure & Test Health) | Required once per change (`docs/agents/review.md`) | PASS (1 minor optional, 6 notes — recorded with triggers) |
| PCA (Performance & Complexity) | Always for hot paths/large-report handling + perf/size requirements | PASS (4 notes only, 0 required fixes) |
| SEC (Security) | Input parsing / path handling / file output / workflow security touched | PASS (1 note — SEC-1 hardened in fixer) |
| PSA (Prompt/Skill/Agent-Instruction Audit) | `AGENTS.md` and `CONTRIBUTING.md` (plus agent-read docs) edited | FAIL -> fixed and re-reviewed: **PASS** (see below) |
| CMP (Competitor/Parity) | **Not triggered** per approved task 6.6 and spec: zero user-facing report feature; report HTML bytes, `report.sha256` (`b4418979…`), `CLIENT_SCRIPT` (17,492 B), `REPORT_CSS` (46,074 B), static HTML, summary JSON and CSS/markup byte-identical to baseline (proven by 99/99 hash checks and 45/45 host output comparisons). | Not applicable (explicitly not triggered) |
| UXR (UI/UX) | **Not triggered**: zero report shell, markup, CSS, focus, keyboard, dialog, print or interaction changes; `src/render/report.ts`, `report.css`, `report-client.ts`, `styles.ts` diff empty; full three-engine e2e suite (870 runs incl. viewports 320–1440 and 320 px at 200 % text) green with identical pass/skip multiset. | Not applicable (applicability note recorded) |
| ILA (i18n/Localization) | **Not triggered**: zero UI string, catalog key or translation changes (`src/i18n/locales/**` zero diff, `catalogs.ts` unchanged at 231 keys in both locales, `i18n:check` 24 passed). Only the test file path moved (`test/i18n/i18n-catalog.test.ts`, updated in `package.json` `i18n:check` and `tooling-config.test.ts` pin). | Not applicable (applicability note recorded) |
| MKT (Market/Drop-in) | Runs before a public release, not as a merge blocker (`docs/agents/review.md`). Release still requires explicit per-version maintainer approval. | Deferred to release gate (per protocol) |

## Initial review findings and dispositions (nothing dropped silently)

Every item maps to (A) fixed in fixer commit `96686d9`, or (B) recorded decision with revisit trigger in `docs/BACKLOG.md` `## Decisions` (`Review dispositions for #44 structure ratchet (2026-12-25)`).

| Finding IDs | Summary | Disposition |
| --- | --- | --- |
| PSA-1 (major), DAR-3 | Old weaker dependency rule text at `AGENTS.md:39-41`, `CONTRIBUTING.md:149`, `openspec/config.yaml:62`; new bullets omitted spec alternatives-analysis scope "(including not adding it...)" | **Fixed** in `96686d9`: all three legacy lines and new bullets require explicit maintainer approval + written alternatives analysis for new runtime OR dev package names and include the not-adding-it scope. Verified by PSA re-review. |
| PSA-2, DAR-2 | Allowlist JSON file (`scripts/size-ratchet-allowlist.json`), pure module and `OVER_LIMIT_ORIGIN_BY_DEST` move contract unnamed; `overLimit` sorted/unique and closed root sets not explicit; failure hints suggested adding new entries; BACKLOG allowlist bullet omitted "never added" | **Fixed** in `96686d9` (AGENTS root/overLimit bullets, ARCHITECTURE/CONTRIBUTING/BACKLOG pointers, non-misleading failure hints in `size-ratchet.mjs` preserving asserted substrings). Verified by PSA re-review. |
| PSA-3, DAR-1, SCR-1 (part) | Packed `docs/CUCUMBER-COMPATIBILITY.md` Reproduce command still used pre-move root test paths | **Fixed** in `96686d9` -> `test/input/{legacy-version,legacy,behave-producers}.test.ts`. |
| PSA-4, SCR-1 (part), DAR-6 | Three remaining old test paths `test/baseline-s4-helpers.ts:52` and `test/pdf-header-s18.test.ts:94` in CONTRIBUTING/ARCHITECTURE inconsistent with SECURITY.md | **Fixed** in `96686d9` -> `test/helpers/baseline-s4-helpers.ts:52` and `test/pdf/pdf-header-s18.test.ts:94`. (DAR-6 noted they were framed historically; aligned with SECURITY.md.) |
| DAR-4 | Header comment in `test/render/render-characterization.test.ts:1` named pre-move `test/render-golden.test.ts` | **Fixed** in `96686d9` (`test/render/render-golden.test.ts`, 2-line comment, `expect(` count unchanged at 7). |
| DAR-5, SCR-4 | `docs/BACKLOG.md` Resolved notes for B-051 and B-079 slightly inaccurate (`outlineCoordinate` claimed used directly by `model.ts`/`summary.ts`; B-079 said "write-warning wrappers") | **Fixed** in `96686d9` with accurate consumer lists and `writeOutput` write-error helper description. |
| DAR-7 | Undated active decision in `docs/BACKLOG.md` cited moved `test/featureless-messages-s8.test.ts` | **Fixed** in `96686d9` -> `test/input/featureless-messages-s8.test.ts`. |
| DAR-8 | Dated S23 residual block has live revisit triggers naming moved test/helper files | **Fixed** in `96686d9`: the 5 moved paths actually present in that trigger block updated to current domain/helper paths; historical narrative untouched. |
| SCR-2 | Stale-root test asserted only `summary` contains `ratchet:`; post-change `rootEntries.test` `[]` not asserted directly | **Fixed** in `96686d9`: stronger advisory/summary assertions for stale names and `expect(allowlist.rootEntries.test).toEqual([])` inside existing `it` bodies (zero `it`/`describe` title changes, 67 tests in file unchanged). |
| PSA-5, DAR-2 (part) | Gate summary lines in `AGENTS.md` and `openspec/config.yaml` omitted the new ratchet hygiene coverage | **Fixed** in `96686d9` (`AGENTS.md` hygiene bullet mentions size ratchet; `openspec/config.yaml` Gate line lists hygiene + dead-code). |
| CR-2 | Unstaged deletion of a tracked in-scope file caused uncaught ENOENT stack trace inside ratchet `readFileSync` | **Fixed** in `96686d9`: `check-hygiene.mjs` catches read failure and reports an actionable hygiene finding -> clean exit 1 without stack trace (verified on temp worktree probes for non-pin and `overLimit` files). |
| SEC-1 | `dependency-guard.mjs` ignored malformed non-object dependency sections (e.g. array/string/null) | **Fixed** in `96686d9`: `evaluateDependencyNames` emits a malformed-section finding for defined non-object section values (verified across 4 sections × 4 bad types plus clean `package.json` `[]`). |
| DAR-9 | A few prose lines >80 cols after path substitution | **Fixed** in `96686d9` on touched prose lines (`CONTRIBUTING.md`, `docs/CUCUMBER-COMPATIBILITY.md` etc.); doc tests green. |
| CR-1, SCR-6 | Three legacy count/symbol test titles (`81-file` / `74` declarations / `REPORT_STATUS_SET` describe) describe pre-refactor state | **Decision with trigger in `docs/BACKLOG.md`** — kept to preserve exact unit title-multiset contract; revisit on next deliberate test-title refresh. |
| SCR-3 | Static title/assertion inventory of e2e/B-084 not pinned as extra unit tests | **Decision with trigger in `docs/BACKLOG.md`** — verified via Playwright multiset and `expect(` inventory evidence; workflow `it` counts already pinned. |
| SCR-5 | Soft-limit advisories surfaced as count summary rather than per-file lines in commit output | **Decision with trigger in `docs/BACKLOG.md`** — matches design summary format; `advisories` array available to callers. |
| STR-1 | `namedImports` 15-line helper duplicated across 6 new contract tests | **Decision with trigger in `docs/BACKLOG.md`** — self-contained Red tests kept unmodified; extract when next touched/needed. |
| STR-2..STR-7, DAR-10, PCA-1..PCA-4 (notes) | Doc-phrase brittleness (spec-mandated), zero-headroom `maxLines` pins (by design), workflow `scan.ts`/`yaml.ts` soft targets, `jobPermissionBlockOf` in `queries.ts`, small `top` build duplicated in slowest split, `loaded-run.test.ts` mapping, frozen fixture `PROVENANCE.md` paths, ~45 ms ratchet cost / linear `evaluateSizeRatchet` / smaller bundles | **Recorded as accepted design behavior in `docs/BACKLOG.md` decision entry with revisit triggers** (no code change required). |

## Post-fixer verification (fixer commit `96686d9`)

Fixer local checks (reported and spot-verified by coordinator against diffs):
- Targeted suites: 26 files, **363 tests passed**.
- Full `npm run check`: exit 0 — **209 files, 4,370 passed / 64 skipped (4,434 total), 0 failed**; coverage **96.47% / 92.24% / 97.32% / 97.51%** (thresholds 93/86/95/95); typecheck, lint (0 warnings), knip (exit 0), format:check (405 files) green.
- `npm run hygiene`: exit 0 (`ratchet: ok (359 files checked, 14 allowlisted, 50 over soft)`; 14 `overLimit` pins unchanged).
- `npx openspec validate codebase-structure-ratchet --strict`: valid, 0 warnings.
- Coordinator additionally ran on `96686d9`:
  - `npm run package:check`: exit 0 — publint v0.3.25 `All good!`, attw green (same ignore rules as baseline), **105 entries**.
  - `npm run release:housekeeping`: exit 0 — `release:housekeeping: tarball: 105 entries, 420260 bytes; tracked files: 1254`; `release:housekeeping: ok`.
  - Packed tarball SHA-256 (npm **12.2.3**) on `96686d9`: **420,260 B**, **105 entries**, **0 `.map`**, SHA-256 **`ee7465daac1c88bdcdc5a659ce7106d1d55fdf49ecdfcd49ee1b522fdc9c839d`** (4 bytes larger than `0709d55` pack only because packed doc `docs/CUCUMBER-COMPATIBILITY.md` changed in fixer; `dist/` unchanged).

## Re-reviews after fixer (all PASS)

1. **PSA re-review** on `0709d55..96686d9`: **VERDICT: PASS**.
   - PSA-1..PSA-5 and DAR-3 parenthetical all marked `closed` with exact file:line evidence (`AGENTS.md:39-43`/`:85-91`/`:64-81`/`:149`, `CONTRIBUTING.md:152-156`/`:173-179`/`:66-68`/`:89`, `openspec/config.yaml:60-65`, `docs/CUCUMBER-COMPATIBILITY.md:305`, `docs/ARCHITECTURE.md:1216-1227`/`:1341`/`:1358`, `docs/BACKLOG.md:1210-1270`). Old weaker phrases grep: 0 hits.
   - Re-ran checks: `governance-rules.test.ts` **37/37**, `size-ratchet.test.ts` **67/67**, `openspec validate --strict` **valid (0 warnings)**, `npm run hygiene` **exit 0**. Added-lines scan (185 lines) for model names/variant markers/home paths: **0 hits**; `git diff --check` exit 0.
   - Non-blocking pre-existing note: `openspec/config.yaml:87` `tasks` rule says `"Run npm run check before handover"`. Coordinator disposition: align to `"Run npm run hygiene and npm run check before handover"` in the task 6.7 commit (verified unreferenced by tests).
2. **CR + SEC re-review** of `96686d9` non-doc changes: **VERDICT: PASS**.
   - CR-2 **CLOSED** (temp detached worktree probes deleting `src/text.ts` and `src/display-path.ts` unstaged both gave exit 1 with actionable finding and **no ENOENT stack trace**; temp worktrees removed/pruned; clean-tree `npm run hygiene` exit 0). Non-blocking notes recorded (stdout ratchet summary ordering vs stderr failure list, non-in-scope deletions still out of scope as before, paired stale-pin hint on unstaged `overLimit` deletion — all acceptable, no stack, exit 1).
   - SEC-1 **CLOSED** (4 sections × 4 malformed types each yield 1 finding; real `package.json` `[]`; new-name flagged; version-only `[]`).
   - Test diffs verified: 5 stronger assertions added inside existing `it` bodies, 1 comment path fixed, **zero `it`/`test`/`describe` title changes**, zero weakened assertions.
   - Re-ran: `governance-rules.test.ts` + `size-ratchet.test.ts` -> **104 passed**.
3. **Full three-engine browser suite** on `96686d9`: **exit 0, 870 tests in 43 files, 850 passed / 20 skipped / 0 failed / 0 flaky** (chromium 290/0/0, firefox 280/10/0, webkit 280/10/0, 0 retries), sorted title multiset **100% identical** to baseline for both `--list` and executed run, `build-parity.test.ts` **11/11** before and after, working tree clean. Wall time 224,290 ms (+11.2% vs 201,659 ms baseline — measured concurrently with the PSA and CR/SEC review processes on the same 12-thread host; isolated runs measured 190,917 ms in 5.6 and 203,202 ms in 6.4; well below the +20% stop threshold 241,991 ms). Full numbers in `gate-evidence.md`.

Final review status: **all 7 triggered reviewers PASS** (PSA initial FAIL closed by fixer `96686d9` and verified PASS on re-review), standard + STR/PCA/SEC/PSA set green, no open blockers or majors.
