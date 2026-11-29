# Proposal

## Why

Path identity is implemented four times, with four different answers to the
same question. At HEAD `d893356`:

| # | Site | What it answers | How |
| --- | --- | --- | --- |
| 1 | `src/output.ts:35-73` (`foldCase`, `existingRealPath`, `canonicalPath`, `samePath`) | do two spellings name the same file, even when the file does not exist? | `path.resolve`, then `realpathSync` of the nearest existing ancestor, then case fold on Windows/macOS |
| 2 | `src/cli/paths.ts:5-14` (`isInside`) | would this target land inside an existing input directory? | walk `path.dirname` up from `path.resolve(file)`, compare each step with `samePath` |
| 3 | `src/input/load.ts:46-52` (`canonicalPath`) | what is the real path of this existing input? | `await realpath(file)`, fallback `path.resolve(file)`, no case fold |
| 4 | `src/input/playwright.ts:614-622` (`isInside`) | is this realpath'ed attachment target inside one of the roots? | lexical `path.relative` prefix test, no I/O, no case fold |

`docs/research/architecture-2026-11.md` §3.10 records the finding, the
repository-layout audit (`docs/research/repo-layout-audit-2026-11.md` §3.1,
§3.3 and plan row b4) keeps it open, and `docs/BACKLOG.md` B-057 owns it. The
audit's plan row asks for exactly this slice: "fold the 4 path implementations
into one module … symlink/junction/case/`..` table test on Windows and Linux",
with the constraint "no standalone drive-by; never inside a behaviour change".

The four answers genuinely diverge today:

- case: sites 1 and 2 fold case on Windows **and macOS**; sites 3 and 4 do not
  fold at all (site 4 inherits only the Win32 `path.relative` comparison, so
  macOS is case-sensitive there while the CLI is not);
- missing targets: sites 1 and 2 accept a path that does not exist yet; sites
  3 and 4 only ever see existing files;
- symlinks: sites 1, 2 and 3 resolve them; site 4 gets an already-resolved
  target and refuses a symlinked leaf before it is called.

That is a correctness risk, not a style issue: the same output path is judged
conflict-free by one predicate and outside the roots by another, depending on
which helper a call site happens to use. The audit's §3.10 wording is exact —
"a security check that uses the wrong one fails open or closed unpredictably."

The coverage is also uneven. Each predicate is only pinned through its caller:
`test/cli-plan-paths.test.ts` covers identity, containment, case, `..`, symlink
and junction for the CLI; `test/playwright.test.ts` covers outside, missing,
directory and symlink attachments for the adapter; `test/input-resolve-scan.test.ts`
covers dedupe through a symlinked directory and the "resolve once" contract.
There is no single table that states what each predicate returns for the same
path pair, and the platform-conditional answers are not written down anywhere.

This is the b4 step of the deferred B-057 set. It is a pure internal refactor:
every caller keeps its exact answer, every existing suite stays byte-identical,
and the new table test makes the edge-case answers explicit and contractual.
The older §3.10 caution against a standalone drive-by ("do it inside the CLI
planner or the Playwright split") is honoured by making the change behaviour-
free and fully proven, not by bundling it with one: the newer 2026-11 audit's
row b4 and the 2026-11-26 scope decision ("never bundle a refactor with a
behaviour or markup change") govern here. It is deliberately **not** bundled
with a CLI or input-pipeline change.

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-057 and the audit's plan row b4. If an issue is opened for this
work, one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add `src/path-identity.ts`, one internal leaf exporting exactly four
  functions: `samePath`, `isInside`, `isContained`, `realPathOf`.
- Delete the four local implementations and rewire their importers:
  `src/output.ts` (keeps `outputOverwritesInput` and `writeAtomic`),
  `src/cli/paths.ts` (keeps `conflictsWithInputs`, `pathConflicts`,
  `cannotExpressRelative` and imports `samePath`/`isInside`),
  `src/input/load.ts` (imports `realPathOf`), and
  `src/input/playwright.ts` (imports `isContained`).
- Add `test/path-identity.test.ts`: the structural pin (the module exists and
  the four former sites declare none of the four bodies) plus one table over
  symlink, junction, case, dot-dot, missing target, sibling-prefix, equal and
  outside pairs, run on Windows and Linux with platform-conditional
  expectations. The table is the deliverable as much as the module is.
- Update `docs/ARCHITECTURE.md`: one short `src/path-identity` section, one
  sentence in `src/input/load`, and the CLI tree line that currently claims
  `src/cli/paths.ts` owns identity.

Out of scope, deliberately:

- any change to a caller's answer, message, exit code, skip reason, count or
  output byte — including the pre-existing POSIX divergence where
  `alias/../x` is resolved lexically by `samePath`/`isInside` but by the OS
  per-component inside `realPathOf`; that is recorded as a new backlog row,
  not fixed here;
- B-058 (attachment root/allowlist), the attachment trust model, the 50/100 MB
  caps, the `lstat` leaf refusal, the handle-open TOCTOU and the
  `realpath`-based containment in the Playwright adapter;
- any CLI default, flag, validation order, message or write order; any
  input-pipeline or adapter-registry work; `src/input/{detect,legacy,messages,junit,files}`;
  `src/cli/{plan,args,execute,logo}.ts`; `src/cli.ts`;
- the entry-point comparison in `src/cli.ts:78-86` (`isMainModule`) and the
  display-path helpers (`relativeFile` in the Playwright adapter,
  `src/display-path.ts`) — they are named in `design.md` as deliberately not
  folded;
- B-065 (`--out` inside a scanned input directory), B-078 (logo read bound),
  B-079 (`plan.ts` size), the one ICU parser, the sidecar reader (b3, done),
  the status vocabulary (b1, done) and the report view split (b2, done);
- a version bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is internal and behaviour-identical, `skip_specs` is
set, following the `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary`, `2026-11-28-report-view-split` and
`2026-11-28-sidecar-reader` precedents for byte-identical internal seams. The
acceptance criteria are AC1-AC9 in `design.md` and are exercised by the tests
named in `tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts` is untouched; `samePath` was never part
  of the public surface and the `exports` map blocks deep imports, so moving it
  is not observable to a consumer. `dist/index.d.ts` must stay byte-identical.
- Output bytes: unchanged and proven — every existing path, attachment, CLI,
  compat, render-characterisation and golden suite runs unmodified. The only
  new test file pins today's answers before any code moves.
- CLI defaults and the trust model: unchanged and proven — no message, exit
  code, root, cap or skip reason moves. B-058 stays open as it is.
- Bundle: `dist/index.js` swaps one local resolver for an import from the new
  leaf (expected near-flat, hard range |Δ| ≤ 300 B); `dist/cli.js` collapses
  the four copies (expected small decrease, hard range |Δ| ≤ 500 B); the 2 %
  PCA stop applies. Measured and recorded in `gate.md`.
- Package contents: one new internal declaration file,
  `dist/path-identity.d.ts` (98 → 99 entries); `dist/output.d.ts` loses exactly
  the `samePath` declaration. No public entry point changes.
- Test surface: one new file (`test/path-identity.test.ts`); no existing test
  is edited, deleted, skipped or loosened.
- Docs: three small edits in `docs/ARCHITECTURE.md`; `GLOSSARY.md`,
  `DESIGN.md`, `docs/PLAYWRIGHT-JSON.md` and `docs/PDF.md` stay unchanged
  because their trust-model and canonicalisation claims remain true.
