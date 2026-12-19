# Design — large-report performance at 5,000 and 10,000 scenarios (B-056)

## 1. Context and measured baseline

Tolkira's report path is one self-contained server-rendered HTML file
(ADR 0005), built from Messages normalised by the input adapters (ADR 0004).
The public renderer returns a string (`renderReport`, `generateReport().html`,
`CucumberHtmlStream`), and the CLI writes that string through `writeAtomic`.
The current renderer builds one `ReportModel`, renders the Report and Details
views as large strings, concatenates `body`, scans `body` with a regex for CSP
script hashes, wraps the document, then computes the exact report-size label by
`Buffer.byteLength` and `replace` over the whole document. At 5,000 scenarios it
holds the parsed input, the index, the view model and several full-document
string copies.

### Historical reference only (not a baseline)

`docs/research/performance-2026-11.md` measured **Tolkira 0.6.0 built from
product commit `9f656a8`** on Node v26.13.1 (a prior host state). Its 5,000
Messages row (generation 604.4 ms median, peak RSS 310 MiB, 10.82 MB output,
browser load 1,803 ms, 241,785 DOM nodes) describes that older build and host
only. It is not the current-tree baseline, is not used to derive any target
here, and must not be mixed with the 2026-12-18 capture. The 2026-11 note did
not measure 10,000 scenarios.

### 2026-12-18 pre-change baseline captures (current HEAD, Windows/PowerShell host)

Two captures of the same 0.7.1 product tree are recorded:

- **Protocol baseline (2026-12-18 22:17:19Z, commit `d7e3f11`, original
  protocol harness):** `bench.json` with confirmation run `confirm.json`; its
  target derivation is the approved §6 table below.
- **Re-capture baseline (2026-12-18 23:29Z, product tree `eee6e6d`, fixed
  B-056 harness committed in `1aac2c9`):** the fixed harness adds Tolkira-only
  selection before setup, host-qualified fixture/report hashes and baseline
  validation; this re-capture JSON was passed as `--baseline` for the
  post-change evaluation and is summarized in
  `docs/research/performance-2026-12.md`. The post run was evaluated against
  this re-capture baseline JSON and the same approved §6 reference ceilings;
  it is below every target.

Both captures have the same fixture/report SHA-256 values (same product tree)
but the observed host medians moved: 5,000 Messages generation 850.5 -> 605.0 ms,
peak RSS 305.8 -> 307.1 MiB, browser load 1,582.9 -> 1,606.4 ms; 5,000 legacy
generation 1,156.0 -> 594.0 ms, RSS 309.0 -> 308.2 MiB, load 1,621.2 ->
1,608.9 ms; 10,000 Messages generation 1,008.5 -> 1,038.1 ms, RSS 447.5 ->
452.6 MiB, load 4,709.0 -> 4,659.2 ms; 10,000 legacy generation 1,033.9 ->
1,077.6 ms, RSS 493.4 -> 494.5 MiB, load 4,587.8 -> 4,630.9 ms. The §6 targets
remain the approved, binding absolute ceilings derived from the protocol
baseline; they did not change for the re-capture. The protocol-baseline tables
below stay the derivation record.

Before implementation, capture the pre-change baseline on current HEAD with the
built `dist/cli.js` and the protocol in §3, at 5,000 and 10,000 scenarios in
both Messages and legacy JSON form. Fixtures are the deterministic generator in
`scripts/bench-compare-contract.mjs` (imported by `scripts/bench-compare.mjs`);
the Messages fixture `meta` includes the executing
host's architecture, platform, OS release and Node version, so Messages fixture
SHA-256 values and the report SHA-256 values derived from them are
host-qualified. Fixture and report hashes are recorded per host in the
host-qualified baseline manifest; the 2026-12-18 capture on the Node v26.15.1
reference host produced Messages fixture SHA-256
`f619e84abd65f207da8b5b032236554b6ca65e4653dc6e9b5e144e1d5c9a0798` (5,000) and
`fd98e1774026e68323e05bdaa41efd98544c7e87e0c451b6abe2f174e64b5a4a` (10,000).
Legacy fixture hashes are host-independent:
`056a8f816dc9be0663ef02b1c20a7386d61f1c2e5df857ed6975dbefbca7802e` (5,000) and
`026c4a73dfacded77f5b3df569c44a9a3f6a7879afd4eeb5472f82f4feb3dcf2` (10,000).
The report SHA-256 values in the run table below are for this host and fixture
set only; another host records its own fixture/report hashes in its own
host-qualified baseline manifest.

Host identity tuple (ten fields, captured 2026-12-18): `software.cpu` =
`AMD Ryzen 5 5600 6-Core Processor`, `software.cores` = 12,
`software.totalMemoryBytes` = 17,099,071,488 (15.92 GiB), `software.os` =
`Windows 11 Pro 10.0.26300`, `software.platform` = `win32 x64`,
`software.node` = `v26.15.1`, `software.npm` = `10.8.2`,
`software.playwright` = `1.65.1`, `software.playwrightCore` = `1.65.1`,
`software.chromium` = `159.0.8154.6`. Recorded alongside but NOT part of host
matching: `software.tolkira` = `0.7.1`, `software.commit` =
`d7e3f1164ef9121c7f036b42b39ad5c0c1e846ea`, `selectedTools` =
`tolkira-messages`, `tolkira-legacy`. One warmup + five measured runs
(`--runs=5 --warmup=1`), local `127.0.0.1` server with `Cache-Control:
no-store`, fresh incognito context per load, viewport 1440x900; protocol run
`bench.json` (22:17:19Z) with a confirmation run recorded alongside
(`confirm.json`, same report SHA-256); five-sample detail in the local note
`research-internal/b056-baseline-2026-12-18.md`.

Fixture table (Messages hashes are host-qualified to the 2026-12-18 Node
v26.15.1 reference host and its fixture `meta`; legacy hashes are
host-independent):

  | Scenarios | Input | Features | Scenarios | Steps | Attachments | Fixture bytes | Fixture SHA-256 |
  | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
  | 5,000 | Tolkira Messages | 500 | 5,000 | 15,000 | 200 | 15,949,955 | `f619e84abd65f207da8b5b032236554b6ca65e4653dc6e9b5e144e1d5c9a0798` |
  | 5,000 | Tolkira legacy | 500 | 5,000 | 15,000 | 200 | 7,396,585 | `056a8f816dc9be0663ef02b1c20a7386d61f1c2e5df857ed6975dbefbca7802e` |
  | 10,000 | Tolkira Messages | 1,000 | 10,000 | 30,000 | 400 | 31,954,428 | `fd98e1774026e68323e05bdaa41efd98544c7e87e0c451b6abe2f174e64b5a4a` |
  | 10,000 | Tolkira legacy | 1,000 | 10,000 | 30,000 | 400 | 14,800,019 | `026c4a73dfacded77f5b3df569c44a9a3f6a7879afd4eeb5472f82f4feb3dcf2` |

Run baseline table (median (min–max) over five measured runs; report SHA-256
over the final report file bytes; browser fields required for target
acceptance; external requests 0):

  | Scenarios | Input | Generation ms | Peak RSS MiB | Report bytes | Report SHA-256 | Browser load ms | FCP ms | DCL ms | DOM nodes | JS heap MB | External requests |
  | ---: | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
  | 5,000 | Tolkira Messages | 850.5 (589.6–1,170.6) | 305.8 (305.1–307.5) | 10,825,253 | `0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72` | 1,582.9 (1,572.7–1,665.0) | 220 (208–228) | 1,580.3 (1,570.1–1,662.5) | 241,838 | 1.63 | 0 |
  | 5,000 | Tolkira legacy | 1,156.0 (558.9–1,667.2) | 309.0 (297.6–309.6) | 10,800,062 | `ed8ac58580b52c4d7b2ccde1f7a8c140c604a4e34a8c248ed3ff438578b3355e` | 1,621.2 (1,604.0–1,673.6) | 208 (184–248) | 1,618.6 (1,600.9–1,671.3) | 236,869 | 1.46 | 0 |
  | 10,000 | Tolkira Messages | 1,008.5 (1,000.0–1,462.2) | 447.5 (262.0–454.0) | 21,566,892 | `d74eccb2e0f5cc57ed3e86ca3082a74cdf7060f2f14b44a2910ca91b01ca731f` | 4,709.0 (4,463.8–5,010.2) | 232 (196–244) | 4,703.3 (4,458.3–5,005.2) | 482,988 | 1.80 | 0 |
  | 10,000 | Tolkira legacy | 1,033.9 (989.4–1,163.3) | 493.4 (493.2–493.9) | 21,515,709 | `8d4044dc841e2399607569ab9db7112fdc09bae57061f90cb902fa5830457890` | 4,587.8 (4,491.6–5,092.1) | 240 (232–268) | 4,582.5 (4,486.1–5,087.2) | 473,019 | 1.56 | 0 |

The five samples per metric are recorded in the local note and the local
baseline JSON (not committed) so the sample-aware ceilings in §6 can be
verified; the committed summary of the capture goes to
`docs/research/performance-2026-12.md` in the implementation change.

The exact reference-host identity tuple is the ten host/software fields from
`software.cpu` through `software.chromium` above; built Tolkira version,
commit and `selectedTools` are recorded alongside and are not part of host
matching. Reference-host targets apply only when a post-change run's identity
tuple matches the baseline manifest exactly. On any other Windows/PowerShell host
(another CPU, core count, RAM, OS build, Node/npm or Playwright/Chromium pin),
record the actual host identity and its own same-host pre-change
baseline, then compare only with that baseline and the explicit relative
ceilings in §6 at both 5,000 and 10,000. Never compare across hosts. The
benchmark harness is Windows/PowerShell-only because `measureProcess` uses
`powershell.exe` and `Process.PeakWorkingSet64`; other platforms fail before
setup rather than producing incomparable numbers.

The B-056 row also notes the known trade-off: Tolkira paints first content
earlier and uses almost no JS heap, but its complete load is slower because it
server-renders every scenario; its report is the smallest at every tested size.
The generation and output-size numbers are competitive today. The gap to close
is peak memory and, if report bytes may change, browser load time.

## 2. Decision summary

| Question | Decision |
| --- | --- |
| Measurement | Reuse `scripts/bench-compare-contract.mjs`'s deterministic fixtures (called by `scripts/bench-compare.mjs`) and Windows/PowerShell protocol for Tolkira Messages and legacy at 5,000 and 10,000; resolve Tolkira-only selection before setup (no competitor install, runner writes or version reads); keep fixture `meta` host-dependent and record host-qualified fixture/report SHA-256 hashes per host (legacy fixture hashes are host-independent); add a thin `npm run bench:report` wrapper; record host identity (including Node version), lockfile-resolved Playwright/Chromium pins, built version/commit, selected tools, fixture counts/hashes, per-run report SHA-256, generation wall time, peak RSS, output bytes and browser load plus context metrics; `--out` parent directory created recursively. |
| Targets (approved; user decision U1) | Both 5,000 and 10,000 Messages, same-host/same-size baseline: peak RSS median ≤ the §6 binding whole-MiB ceiling derived from `ceil(0.75 × baseline median bytes)` rounded up to whole MiB (evaluator compares ceiling × 2^20 bytes; 230 MiB at 5,000 / 336 MiB at 10,000); generation and browser-load medians ≤ `max(110 % of baseline median, baseline max sample)`; report file SHA-256 identical to the same-host baseline. Legacy at both sizes: all three medians ≤ the same sample-aware no-regression ceiling with binding whole-MiB RSS ceilings 340 MiB at 5,000 / 543 MiB at 10,000 and report SHA-256 identical. Exact values derived from the 2026-12-18 protocol baseline are in §6; approved and binding. |
| Chosen approach | Profile 5,000 and 10,000 first (model/input retention vs document-string copies). Prototype an in-memory buffered chunk array (not true streaming) against the single-string renderer on the same fixture and host. Adopt only if it is byte-identical, meets every approved target at both sizes and meets the concrete complexity criterion in §4.1; otherwise keep the single-string renderer and return the evidence to the user. |
| Writer shape when adopted | One ordered array of complete HTML chunk strings is the single source of bytes. Existing string views become `.join('')` wrappers over chunk producers; the CLI report-only path never joins them, computes CSP hashes from the exact final inline script chunks and the report-size label from summed chunk UTF-8 byte lengths, then writes the buffered chunks serially through the atomic same-directory temp file. This is buffered chunk assembly, not constant-memory streaming: memory budget is the approved peak-RSS target and the retained HTML chunk bytes equal the final report bytes. |
| Byte identity (user decision U2) | Existing report HTML stays byte-identical for every existing input and option: all hashes in `test/render-characterization.test.ts` (including the summary minus-example and two-run Trends hashes), both golden files, CSP hashes, size marker, CLI/API/stream output, static/DE/baseline/history/trends/attachments/empty runs, and the benchmark report SHA-256 values. No markup/CSS/catalog/client change in this draft. A byte change is a separate report-rendering decision. |
| Stop condition (user decision U3) | Stop before shipping a partial writer if the byte-identical prototype fails any of: output bytes differ from pre-change output; the approved peak-RSS, generation or browser-load target is missed at either 5,000 or 10,000; or the concrete complexity criterion in §4.1 fails. Keep the single-string renderer, record the profile/decision and return the options to the user; never silently weaken targets or change report bytes. |
| Dependencies | No new runtime dependency, peer dependency, CLI flag or public export. Benchmark code uses Node built-ins and the existing Playwright dev dependency. |
| Benchmarks in CI | The 5,000/10,000 browser benchmark is a recorded reference-host run, not a shared-runner CI gate. Existing 1,000-scenario stress and `bench:ansi` CI checks stay unchanged. |
| DROP-IN validation | Recorded exception in the change and `docs/DROP-IN-VALIDATION.md`: required host rows are not re-run because output bytes and input/shim paths are unchanged; substitute is byte-identity (report SHA-256, all characterization hashes/goldens, CLI/API/stream) plus the full three-engine browser gate and `npm run check`; next release reruns all five rows. |
| Review | B-056 is code change #3 since the last PCA; run blind SCR, CR, DAR, SEC, STR and the mandatory blind PCA over the spec, diff and objective benchmark JSON. |

## 3. Measurement protocol and scripts

### 3.1 Harness and commands

- `scripts/bench-compare.mjs` remains the harness. It already accepts
  `--sizes`, `--runs`, `--warmup`, `--workdir`, `--out`, `--skip-browser` and
  `--only`, and generates deterministic Messages and legacy fixtures in a temp
  workdir; fixtures are never committed. Extend it as follows:
  - Keep fixture `meta` host-dependent (do not freeze host fields). Record
    fixture counts (`features`, `scenarios`, `steps`, `attachments`), bytes and
    per-host SHA-256; Messages fixture hashes and report SHA-256 values are
    host-qualified and recorded in the host-qualified baseline manifest (no
    fixed Messages hash is expected on another host). Legacy fixture hashes are
    host-independent (`056a...` at 5,000 and `026c...` at 10,000).
  - Resolve the selected tool keys immediately after CLI parsing, before any
    setup. Validate unknown keys as a usage error (exit 2). Only when a selected
    tool needs a competitor (`ochf`, `chr`, `mchr`) run competitor installation
    and write only the runners needed by selected competitors. A Tolkira-only
    selection (`--only=tolkira-messages,tolkira-legacy`) must not install
    competitors, write competitor runners, or read competitor `package.json`
    versions; software metadata reads competitor versions only for selected
    installed competitors.
  - Record `software.tolkira` (built package version), `software.commit` (from
    `git rev-parse HEAD`), `selectedTools`, host identity fields listed in §1,
    exact lockfile-resolved `playwright` and `playwright-core` versions,
    exact `software.chromium` from `browser.version()`, and Node/npm versions.
    Do not record local user paths or hostnames in committed docs.
  - Record per-run output entry file SHA-256 for Tolkira runs and the baseline
    report SHA-256 for each size/input; all five deterministic Tolkira runs at a
    size/input must hash the same report bytes.
  - Guard the harness before fixture/competitor setup: `process.platform` must
    be `win32` and PowerShell available; otherwise exit 2/1 with a clear
    unsupported-host message. Do not add a POSIX measurement wrapper.
  - Create `path.dirname(RESULTS)` recursively (`mkdir(..., { recursive: true
    })`) before writing the results JSON, so `--out` below a missing directory
    works.
  - Add the target-evaluation contract in §3.5 (`--baseline=<json>`).
- Add a thin `npm run bench:report` npm script for the Tolkira-only
  5,000/10,000 run (for example the same `node scripts/bench-compare.mjs` with
  `--sizes=5000,10000 --runs=5 --warmup=1
  --only=tolkira-messages,tolkira-legacy`, with `--workdir`/`--out` supplied by
  the caller). Keep the existing competitor definitions and protocol intact.
- Build first (`npm run build`); measure the built `dist/cli.js`. The standard
  command (adjust `<temp>` to a local temp directory) is:
  `node scripts/bench-compare.mjs --sizes=5000,10000 --runs=5 --warmup=1 --only=tolkira-messages,tolkira-legacy --workdir=<temp>/opencode/tolkira-bench --out=<temp>/opencode/tolkira-bench/results/bench.json`.
  For target evaluation add `--baseline=<temp>/opencode/tolkira-bench/results/baseline.json`.
  The 123, 2,000 and 5,000 fixture generation protocol and the host-independent
  legacy 5,000 SHA-256 value must remain unchanged; Messages fixture hashes are
  recorded per host in the host-qualified baseline manifest (the 2026-12-18
  Node v26.15.1 capture values are in §1).
- For the profile stage, use Node's built-in CPU/heap profiling and/or a
  throwaway timing harness over the same built CLI and fixtures; record phase
  timings (parse/load, index/summary, model build, view rendering, CSP/size
  post-processing, write) and the dominant retained objects. Do not add
  permanent instrumentation to production paths for profiling.
- Unit/benchmark testability: extract the deterministic fixture helpers, host
  identity matching, target derivation/evaluation arithmetic and selection
  predicate into a small testable form (or test the script's emitted
  document/args) so a fast test can assert fixture determinism, host-qualified
  hash recording, host matching,
  median/ceiling calculation, report hash comparison and pass/fail/exit codes
  without launching a browser or installing competitors. The full
  5,000/10,000 browser run stays documented evidence, not a unit or shared-CI
  test.

### 3.2 Generation metric

- Fixture: deterministic generator in `scripts/bench-compare-contract.mjs`
  (imported by `scripts/bench-compare.mjs`), 5,000 and
  10,000 scenarios in both Messages and legacy form; record scenario/feature/
  step/attachment counts and host-qualified SHA-256 fingerprints (legacy fixture
  hashes host-independent) in the host-qualified baseline manifest.
- One warmup + five measured runs per tool/format/size; remove the output
  directory before every run; rotate tool order per round when comparing
  entries. Report median and min–max of all five runs. Keep the five individual
  samples in the local results JSON so the ceilings in §6 can be verified.
- Generation/build time is the wall time around spawning the built CLI
  (`node dist/cli.js <fixture> --out <out>/report.html`) from process start to
  exit: Node startup, input parsing, model/index/summary, rendering and atomic
  file write. Peak RSS is `Process.PeakWorkingSet64` polled every 20 ms by the
  existing PowerShell wrapper, reported in MiB (`2^20`). Output bytes are the
  final report file size; report SHA-256 is the SHA-256 of the final report
  file bytes.
- Record the built commit/version, selected tools, Node/npm/OS/CPU/memory,
  lockfile-resolved Playwright/playwright-core and Chromium versions,
  `--runs`/`--warmup`, fixture counts and host-qualified fixture hashes
  (legacy fixture hashes host-independent), host-qualified report SHA-256 and
  command.
  Install competitors only before measurement when a selected competitor needs
  them; runs themselves make no network calls. Record any host outlier with all
  five samples; a separate confirmation run may be recorded alongside, never
  substituted silently.
- The harness fails before setup on non-Windows/non-PowerShell hosts; "another
  host" means another Windows/PowerShell host with its own recorded identity
  and same-host baseline.

### 3.3 Browser load metric

- Serve the output through the existing local `127.0.0.1` static server with
  `Cache-Control: no-store`; never `file://`.
- Playwright headless Chromium (record exact lockfile-resolved Playwright and
  `browser.version()` Chromium pins in the report and baseline manifest),
  viewport 1440x900, `deviceScaleFactor: 1`, `--enable-precise-memory-info`;
  abort and count non-local requests (must be zero).
- One warmup load + five measured loads; each load uses a fresh incognito
  context (cold HTTP cache per load, warm browser and OS file cache). Time to
  finish loading is the median Navigation Timing `loadEventEnd`. Also record
  `first-contentful-paint`, `domContentLoadedEventEnd`, DOM node count
  (`document.getElementsByTagName('*').length`), JS heap after load plus
  500 ms, request count and all five per-metric samples. Known harness
  limitation: `transferBytes` is not a required metric, is not validated by
  target evaluation and is not part of the baseline manifest schema;
  `externalRequests === 0` remains the network check.
- Keep the existing `--skip-browser` only for generation-only diagnostics; it
  is rejected (exit 2) in target-evaluation/acceptance mode and acceptance
  requires browser metrics for every evaluated fixture/size plus
  `externalRequests === 0`.

### 3.4 Recording

- Keep benchmark JSON in the local temp workdir; do not commit generated
  artifacts, local paths or hostnames. Record the summarized reference-host
  baseline and post-change results, host identity tuple, tool/browser pins,
  built commit, fixture counts and host-qualified fixture hashes (legacy
  fixture hashes host-independent), host-qualified report SHA-256 values,
  sample ranges and
  commands in a new research note (`docs/research/performance-2026-12.md`) and
  update `docs/ARCHITECTURE.md` performance and `docs/COMPARISON.md` with the
  final measured numbers. The hygiene gate applies; no local user path enters
  docs. Treat the 2026-11 note as historical 0.6.0 evidence only.
- The baseline manifest is the pre-change harness results JSON (local only).
  Target evaluation requires it to include the host identity tuple, protocol
  (`runs: 5`, `warmup: 1`, viewport `[1440, 900]`, no-store server),
  fixture counts/hashes and host-qualified report SHA-256, built Tolkira
  version/commit, exact Playwright/playwright-core/Chromium pins and browser
  samples/metrics (load/FCP/DCL/DOM/heap/request; not `transferBytes`).

### 3.5 Target-evaluation contract

- Invocation: pass `--baseline=<json>` to `scripts/bench-compare.mjs` alongside
  the 5,000/10,000 target run. The baseline file is the pre-change harness
  results JSON captured on the same host identity; validation errors (missing or
  malformed baseline/schema, missing host identity/protocol/fixture/report
  hash/pins fields, `--skip-browser`, missing 5,000 or 10,000 size, `runs !== 5`
  or `warmup !== 1`) exit 2 before measurement/setup where possible, with a
  one-line diagnostic. Fixture/report hashes are host-qualified; validation
  compares the current host's baseline fixture/report hashes rather than a
  cross-host Messages hash. A host-identity mismatch between current run and
  baseline
  (or any cross-host comparison) fails evaluation with exit 1 and states that a
  same-host pre-change baseline is required.
- Host matching: compare the exact identity tuple from §1 (`software.cpu`,
  `cores`, `totalMemoryBytes`, `os`, `platform`, `node`, `npm`, `playwright`,
  `playwrightCore`, `chromium`). Built Tolkira `commit`/version is recorded
  separately for the pre-change and post-change builds and is not part of host
  identity matching. A missing field fails validation (exit 2); only an exact
  tuple match for host/software/browser fields selects the embedded
  reference-host target table. Any other Windows/PowerShell host must supply
  its own same-host baseline and receives the relative ceilings in §6.
- Embedded target table: the reference-host target table in §6 (derived from
  the 2026-12-18 protocol baseline; approved user decision U1) is embedded as
  constants in `scripts/bench-compare-contract.mjs` (imported by
  `scripts/bench-compare.mjs`; target values per size/metric plus expected
  baseline fixture/report SHA-256 fingerprints). Non-reference
  same-host evaluation derives targets from the supplied baseline JSON using
  the same §6 formulas. Evaluation applies to `tolkira-messages` and
  `tolkira-legacy` at both 5,000 and 10,000; competitor rows in the baseline
  are recorded but not target-evaluated.
- Browser and output gates: target evaluation requires a browser result for
  every evaluated fixture/size with five measured samples, finite load/FCP/DCL/
  DOM/heap/request fields, and `externalRequests === 0`; any missing/error
  browser result or nonzero external requests fails (`transferBytes` is not
  required, validated or added to the baseline manifest schema). For each
  evaluated fixture/size, post-change report SHA-256 must equal the baseline
  report SHA-256 and the host-qualified current fixture hash must match the
  baseline manifest (post report bytes are recorded; size equality alone is not
  accepted as byte identity).
- Output and exit code: write an `evaluation` object into the results JSON with
  `pass`, per-check rows (`size`, `tool`, `metric`, `baseline`, `target`,
  `observed`, `pass`) and `failures`; always emit the results JSON to stdout
  and/or `--out` as before, and print one pass/fail line per check plus a final
  `Target evaluation: PASS` or `Target evaluation: FAIL` to stderr. Exit 0 only
  when every check passes; exit 1 for any missed target, hash mismatch, missing
  browser metric or external request; exit 2 for usage/validation failures
  (including `--skip-browser` with `--baseline`).

## 4. Chosen approach: profile first, then buffered chunks vs single-string

### 4.1 Profile and prototype gate

1. Capture the 2026-12-18 pre-change baseline at both 5,000 and 10,000 with the
   fixed harness (host-qualified fixture/report hashes, Tolkira-only selection
   before setup, report SHA-256 and exact pins) and inspect profiles at both
   sizes. Quantify retained
   input envelopes/index, model objects/strings, and the document string copies
   (view strings, `body`, HTML wrapper, CSP scan and size replacement), plus
   generation phase wall times.
2. Prototype a buffered chunk-array renderer and chunk writer in a throwaway
   harness or branched prototype, compare it with the current single-string
   renderer on the identical fixture and host, and verify bytes are equal
   (including report SHA-256) before measuring. Record the prototype's peak
   RSS, generation time, browser load and the retained chunk-buffer bytes
   (which must equal the final report bytes) alongside the baseline.
3. Adopt the writer only if all of these hold: output is byte-identical to the
   pre-change build; at both 5,000 and 10,000 the approved targets in §6 are
   met (peak RSS, generation median ceiling, browser-load median ceiling,
   report SHA-256 identity) and legacy rows meet their no-regression ceilings;
   and the concrete complexity criterion passes:
   - no new runtime/peer dependency, public export, declaration, CLI flag,
     output schema, catalog key, markup or CSS change;
   - production changes are confined to the existing internal
     renderer/output/run/CLI seam, with at most one new internal module under
     `src/` (and its declaration/tarball entry recorded);
   - `dist/index.js`, `dist/cli.js` and
     `dist/compat/cucumber-html-reporter.js` each grow by no more than 2 %
     against pre-change build sizes (B-088 rule: diagnose any departure from
     the expected per-bundle delta, hard stop above 2 % growth in any bundle);
   - existing characterization/golden/unit/CLI/PDF and browser suites stay
     green.
4. If the prototype fails byte identity, misses any approved target at either
   5,000 or 10,000, or fails the complexity criterion, stop: keep the
   single-string renderer, record the profile/measurement/decision in
   `docs/research/performance-2026-12.md` and `docs/BACKLOG.md`, and return the
   options to the user. Never silently ship a writer that misses a target,
   weakens measurement or changes bytes.

### 4.2 Buffered chunk sequence and writer seam (when adopted)

Current flow:

```text
resolveInputFiles -> loadResolvedInputs -> buildLoadedRun (sanitise, index, summary, comparison)
  -> renderRun: buildReportModel -> renderReportView (string)
       + renderAnalysisView (string) + trends (string)
  -> body string -> inlineScriptHashes(body regex) -> wrap html string
  -> applyReportSize (byteLength + replace over full string)
  -> CLI writeAtomic(full string) / PDF setContent / string API return
```

Proposed internal flow (output bytes identical; buffered, not true streaming):

```text
same load/model built once
  -> renderRunChunks(run, options): { chunks: string[]; bytes: number }
       builds complete chunks in document order into one in-memory array
       CSP hashes from exact final inline script chunks in body order
       report-size label from summed chunk UTF-8 byte lengths; marker replaced
         once in the analysis chunk before any write
  -> renderRun = chunks.join('') (public string APIs, CucumberHtmlStream, PDF, tests)
  -> CLI report-only path (report present && PDF absent):
       writeAtomicChunks(output, chunks) -> same-directory atomic temp file
       (no full body/html/view join string)
  -> CLI with PDF or string consumers: join chunks once, existing string path
```

- **No second pass / model mutation:** the model is built (and baseline changes
  applied) once per render. The prototype measures generation CPU and peak RSS;
  no second render pass is introduced, and the cost of the chunk array plus
  serial writes must meet the generation ceiling and peak-RSS target. The HTML
  chunk buffer is one copy of the final report HTML (sum of chunk UTF-8 bytes
  equals `bytes`, the final report size); the win is eliminating the `body`
  join, full `html` document, CSP scan copy and `applyReportSize` replacement
  copy. This is not a constant-memory streaming claim; memory budget is the
  approved peak-RSS target and U3 stop applies if model/envelopes plus the
  chunk buffer miss it.
- **Chunk producers (document order):** `renderRunChunks` returns/yields
  complete fragment strings produced by named producers:
  1. shell head (`<!doctype html>`, `<html ...>`, `<head>`, meta/title/CSP/
     style/`</head><body>`), shell topbar (logo/brand/tabs), copy-live notice,
     `<main>` open;
  2. report view opening wrapper + report header; toolbar (when scripted);
     live/search status lines; incident panel (when present); baseline panel
     (when present); triage; source strip; feature-list open; one chunk per
     ordered feature via `renderFeature` (or the no-scenarios empty chunk);
     run hooks; empty-results/footer/report view close;
  3. analysis view opening wrapper + details header; feature matrix panel;
     status distribution + run panel (the single chunk carrying
     `REPORT_BYTES_MARKER`) + environment/custom metadata panel; tag overview;
     run attachments (when present); agent summary + footer + analysis view
     close;
  4. trends view wrapper + header + recorded-runs table + notes + sparkline +
     close (only when history has two or more runs);
  5. tail: `</main>`, lightbox (when scripted), i18n messages JSON script
     (when scripted), client script chunk, print script chunk, third-party
     notice comment (when scripted), `</body></html>`.
  Existing `renderReportView`, `renderAnalysisView` and `renderTrendsView`
  become `.join('')` wrappers over their chunk producers. The chunk/CLI path
  consumes producers directly and must not call those join wrappers or build
  full `features`, view, `shell`, `body` or `html` strings. Each chunk is a
  complete fragment; no chunk boundary splits a UTF-16 surrogate pair, and
  concatenating chunk strings equals the full-document string byte-for-byte,
  including CRLF and lone-surrogate text encoded as UTF-8.
- **CSP helper:** `inlineScriptHashes` receives the exact final `<script ...>`
  markups in document order (the final emitted script chunks, produced by
  `inlineScript(CLIENT_SCRIPT)` / `inlineScript(PRINT_SCRIPT)` and the typed
  messages script chunk, after `</script` escaping), applies the existing
  regex/type-skip rule (only JS/module types; `application/json` skipped),
  hashes the exact final inline content with SHA-256/base64 and dedupes in
  first-seen order. Static mode has no script chunks, so the CSP uses
  `script-src 'none'`. The helper feeds both full and chunk paths; user content
  is escaped and cannot inject script tags or alter hashes. Tests cover hash
  order, duplicate dedupe, skipped non-JS type, static `'none'`, escaped
  `</script`, user text containing `<script>`/`</script>`, and unchanged CSP
  meta bytes.
- **Report-size marker:** `REPORT_BYTES_MARKER` appears only in the analysis
  run panel. Compute `totalBytes = sum(Buffer.byteLength(chunk, 'utf8'))` over
  all chunks with the marker still present; `baseBytes = totalBytes -
  Buffer.byteLength(REPORT_BYTES_MARKER, 'utf8')`; run the same five-round
  loop as `applyReportSize` using `replacement(bytes) = <dd>${escapeHtml(
  exactSizeLabel(bytes, t))}</dd>`, starting `displayed = 0`,
  `next = baseBytes + Buffer.byteLength(replacement(displayed), 'utf8')`, break
  when `next === displayed`; replace the marker once in the analysis chunk with
  a function replacer. Summed final chunk bytes equal the pre-change
  `applyReportSize` output bytes and the final size warning uses this `bytes`
  value. EscapeHtml on untrusted user text prevents a literal marker from being
  replaced. Tests compare marker computation and final bytes to
  `applyReportSize` at digit/MB boundaries and with marker text in user content
  and attachment names.
- **Atomic chunk writer `writeAtomicChunks`** in `src/output.ts`: accepts
  `Iterable<string> | AsyncIterable<string>`, creates the parent directory
  recursively, opens a same-directory temp file `.<basename>.<uuid>.tmp` with
  mode `0600` and exclusive `wx`, writes every chunk serially with awaited
  `FileHandle.write(chunk, null, 'utf8')` (never concurrent writes), closes the
  handle in `finally` before any unlink, then renames temp to output. Track
  whether the temp was actually opened/created and remove it only after opening
  it; cleanup `rm`/unlink errors are suppressed and never mask the primary
  error. On error, preserve the primary error: close in `finally` before
  unlink; if iteration/producer throws (render error), rethrow it untouched
  without wrapping; only filesystem mkdir/open/write/close/rename errors are
  wrapped as `Cannot write report to <one-lined path>` plus ` (<code>)` when a
  code string exists, with `{ cause: error }` (matching the existing CLI
  report-write message, optional code preserved). On rename failure the old
  report stays intact; no temp remains; exit 1; later outputs
  (PDF/email/history/ci-out/manifest) are skipped. Tests cover sync and async
  iterables, serialized awaited writes, mkdir/open/write/close/rename errors,
  producer/iteration errors untouched, cleanup on each failure, previous output
  intact, mode/temp name/no temp leftover, and empty chunk sequence.
- **CLI predicate and result shape:** in the generate path the chunked writer
  is used iff `plan.report !== undefined && plan.pdf === undefined`; side
  outputs (email, history, ci-out, manifest, `--json`/`--ci` stdout,
  `--max-size`, baseline, locale, static, title, metadata, attachment-roots)
  do not change the predicate. When `--pdf` is present or no report output is
  requested, use the existing joined-string path. Internal
  `generateReportChunksFromResolved(resolved, options)` returns
  `{ chunks: string[], bytes: number, summary: ReportSummary,
  skippedAttachments: number, inputFiles: number, inputBytes: number,
  history?: HistoryRun[] }`; `generateReportFromResolved` keeps its existing
  result by joining the same chunks once (no duplicate render/load). The CLI
  report-only branch passes `chunks` to `writeAtomicChunks`, uses `bytes` for
  the 10 MB warning, and never joins `html`; `--pdf`/string/API/stream paths
  join the same chunks and keep byte-identical PDF arguments and output order.
  Required test updates: `test/cli-execute.test.ts` mocks
  `generateReportChunksFromResolved` and `writeAtomicChunks` alongside existing
  `generateReportFromResolved`/`writeAtomic` mocks; assertions cover the
  report-present/PDF-absent predicate including side outputs, PDF joined path,
  summary mode, error wrapping/cleanup and skipped later outputs, and size
  warning using `bytes`.
- **Bundle-size expectation (B-088):** record pre-change sizes of
  `dist/index.js`, `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`
  before implementation. Expected deltas: `dist/cli.js` grows by the added
  chunk-producer/writer code, `dist/index.js` only by renderer chunk code
  reachable from the string API, and the compat bundle imports `../index.js`
  externally so no extra writer code is expected; any growth is limited to
  2 % per bundle (shrinks are fine but diagnosed if unexpected). A departure
  from the expected range is diagnosed and >2 % growth in any of the three is a
  hard stop per B-088.
- **Public APIs / PDF / stream:** `renderReport`, `generateReport`,
  `CucumberHtmlStream` keep signatures and byte-identical output; `--pdf` and
  other string consumers materialise the joined chunks (same bytes) and keep
  existing PDF mocks/arguments/errors/order. No new public export or CLI flag.
  Prefer extending existing render modules; a new internal writer module is
  allowed only if it keeps files coherent, and its declaration/tarball entry
  must be recorded in the handover.

## 5. What stays byte-identical

For every existing input and option, unless the user explicitly approves U2:

- All HTML report bytes: all hashes in `test/render-characterization.test.ts`
  (including the summary minus-example and two-run Trends hashes) and both
  goldens in `test/fixtures/render-golden/` stay unchanged (no re-pin),
  including CSP meta hashes, `<dd>` report-size value and final newline.
  Report SHA-256 for the benchmark 5,000/10,000 fixtures equals the pre-change
  baseline hashes.
- Default and `--static` reports; `--locale`/German; `--baseline`; `--history`/
  Trends; skipped-attachment and error notices; attachments and empty runs;
  pairwise `static+locale`, `baseline+history`, `static+attachments`;
  `renderReport`, `generateReport().html`, `CucumberHtmlStream` and the CLI
  report file all equal pre-change output, including CRLF and lone-surrogate
  content.
- Machine and agent surfaces unchanged: summary JSON schema 2, CI text, email,
  history schema 1/2, manifest schema 1, `--capabilities` bytes, `--help` and
  `--version` bytes, and all error messages/exit codes.
- Public declarations/export list (`dist/index.d.ts`) unchanged; no new
  runtime dependency, CLI flag, catalog key, CSS, markup or report feature.
- Existing atomic-write and path/collision/output-order/logging behaviour
  unchanged; other outputs keep using `writeAtomic`.

If the user approves a report-byte change (U2), this design is extended by a
`report-rendering` spec delta: first prototype CSS/markup/DOM candidates (for
example reducing redundant markup or using CSS containment), re-pin every
changed characterization hash/golden with inspected diffs, set an actual load
improvement target, and run UXR/CMP plus the full browser gate. It is not
assumed here.

## 6. Targets (approved, binding; user decision U1)

All comparisons are medians over five measured runs on the same host identity
under the §3 protocol, with baseline and post-change runs using the same
Windows/PowerShell host identity tuple (including Node version). Fixture and
report SHA-256 values are host-qualified to the baseline host (legacy fixture
hashes are host-independent); another host records its own fixture/report
hashes in its same-host baseline manifest. Derivation rule (exact; applied to
the captured 2026-12-18 protocol baseline JSON, `d7e3f11` at 22:17Z; binding
ceilings unchanged for the fixed-harness re-capture `eee6e6d` at 23:29Z):

- Baseline median/min/max per metric use the existing `median` over the five
  samples. Report SHA-256 is lowercase hex over the final report file bytes.
- Messages at both 5,000 and 10,000:
  - Peak RSS target: raw-byte derivation
    `rawBytes = Math.ceil(0.75 * baselineMedianPeakRssBytes)`, rounded up to
    whole MiB (`Math.ceil(rawBytes / 2^20)` MiB). The whole-MiB values in the
    table below (`230 MiB` at 5,000 and `336 MiB` at 10,000) are the binding
    evaluation ceilings; the evaluator converts the ceiling to bytes
    (`ceilingMiB × 2^20`) and passes when post median peak RSS bytes ≤ that
    ceiling.
  - Generation wall target ms = `Math.max(Math.ceil(1.10 *
    baselineMedianWallMs), Math.ceil(baselineMaxWallMs))`; pass when post
    median ≤ target.
  - Browser load target ms = `Math.max(Math.ceil(1.10 *
    baselineMedianLoadMs), Math.ceil(baselineMaxLoadMs))`; pass when post
    median ≤ target (browser metrics required, `externalRequests === 0`).
  - Report output: post report SHA-256 equals the same-host baseline report
    SHA-256 (byte-identical; bytes also equal).
- Legacy JSON at both 5,000 and 10,000: peak RSS raw-byte derivation
  `Math.max(Math.ceil(1.10 * baselineMedianPeakRssBytes), Math.ceil(
  baselineMaxPeakRssBytes))` rounded up to whole MiB; the table values
  (`340 MiB` at 5,000 and `543 MiB` at 10,000) are the binding evaluation
  ceilings and the evaluator compares against `ceilingMiB × 2^20` bytes.
  Generation wall and browser load use the sample-aware no-regression ceiling
  `Math.max(Math.ceil(1.10 * baseline median), Math.ceil(baseline max sample))`
  in ms; report SHA-256 equals the same-host baseline report SHA-256.
- Reference-host table applies only when the identity tuple in §1 matches the
  baseline manifest exactly (including Node `v26.15.1`) and the host-qualified
  fixture/report hashes match. Any other Windows/PowerShell host uses the same
  formulas against its own same-host baseline at both 5,000 and 10,000 (the
  explicit 5,000 relative ceilings are not an absolute reference table); never
  compare across hosts.

Derived from the 2026-12-18 protocol baseline above with the §6 formulas
(median and max over the five measured samples; Messages RSS raw derivation
`ceil(0.75 × median bytes)` rounded up to whole MiB; legacy RSS raw derivation
`max(ceil(1.10 × median bytes), ceil(max sample bytes))` rounded up to whole
MiB; generation/load targets `max(ceil(1.10 × median), ceil(max sample))`).
The whole-MiB RSS values below are the approved, binding evaluation ceilings
(evaluator converts `ceilingMiB × 2^20` bytes):

| Metric | 5,000 baseline | 5,000 target | 10,000 baseline | 10,000 target |
| --- | ---: | ---: | ---: | ---: |
| Peak RSS Messages | 305.8 MiB (305.1–307.5) | ≤ 230 MiB | 447.5 MiB (262.0–454.0) | ≤ 336 MiB |
| Generation wall Messages | 850.5 ms (589.6–1,170.6) | ≤ 1,171 ms | 1,008.5 ms (1,000.0–1,462.2) | ≤ 1,463 ms |
| Browser load Messages | 1,582.9 ms (1,572.7–1,665.0) | ≤ 1,742 ms | 4,709.0 ms (4,463.8–5,010.2) | ≤ 5,180 ms |
| Report bytes Messages | 10,825,253 | byte-identical, SHA-256 `0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72` | 21,566,892 | byte-identical, SHA-256 `d74eccb2e0f5cc57ed3e86ca3082a74cdf7060f2f14b44a2910ca91b01ca731f` |
| Peak RSS legacy | 309.0 MiB (297.6–309.6) | ≤ 340 MiB | 493.4 MiB (493.2–493.9) | ≤ 543 MiB |
| Generation wall legacy | 1,156.0 ms (558.9–1,667.2) | ≤ 1,668 ms | 1,033.9 ms (989.4–1,163.3) | ≤ 1,164 ms |
| Browser load legacy | 1,621.2 ms (1,604.0–1,673.6) | ≤ 1,784 ms | 4,587.8 ms (4,491.6–5,092.1) | ≤ 5,093 ms |
| Report bytes legacy | 10,800,062 | byte-identical, SHA-256 `ed8ac58580b52c4d7b2ccde1f7a8c140c604a4e34a8c248ed3ff438578b3355e` | 21,515,709 | byte-identical, SHA-256 `8d4044dc841e2399607569ab9db7112fdc09bae57061f90cb902fa5830457890` |

Because HTML bytes stay identical, browser load is a no-regression ceiling in
this draft: buffered chunk output cannot reduce DOM parse/layout cost. If the
user wants an actual load improvement, U2 must allow a byte change and a load
target must be agreed from the prototype. The 2026-11 historical numbers are
not used as baseline or target values.

## 7. ADRs, data flow and hard parts

Related ADRs: ADR 0002 (one ESM package, Node 22 floor, small dependency
surface), ADR 0004 (normalise legacy JSON/JUnit/Playwright to Messages, one
renderer), ADR 0005 (server-rendered one-file shell, no React runtime),
ADR 0006 (inline attachments, single-file only; unchanged), ADR 0007 (optional
PDF engine; `renderPdf` still receives the HTML string). No ADR change is needed
for an internal byte-identical writer.

Hard parts and risks:

- **Memory may be dominated by input/model, not HTML copies.** Profile first.
  The buffered chunk array still retains one copy of the report HTML (not true
  streaming); if envelopes/index/model plus the buffer cannot meet the memory
  target, use the U3 stop rule; do not claim streaming solved it or sneak in an
  unapproved input-lifetime rewrite.
- **Byte identity traps.** CSP script hashing order/dedupe/type-skip/escaping,
  report-size fixed-point boundary digits/MB and marker text in user content,
  `\r\n` line endings, lone surrogates and UTF-8 chunk byte accounting, and
  chunk boundaries splitting surrogate pairs. Each gets an explicit test; the
  characterization hashes/goldens and benchmark report SHA-256 are the net.
- **Atomic chunk writer failure.** Render/iteration errors must propagate
  untouched; filesystem open/write/close/rename errors only are wrapped with the
  existing `Cannot write report to <path> (<code>)` format; close in `finally`
  before unlink; remove temp only after opening it; preserve primary error; old
  report intact; no temp/partial report; no later outputs. `--pdf` and string
  consumers receive joined identical HTML.
- **Complexity and package shape.** Concrete criterion in §4.1: no public API,
  declaration, CLI flag, schema or dependency surprise; at most one new
  internal module; each of the three built bundles ≤2 % growth (B-088 stop);
  existing suites green. A prototype that misses the criterion fails the stop
  rule.
- **Measurement honesty.** Record the current-HEAD 2026-12-18 baseline at both
  sizes, keep the 2026-11 note historical only, use the Windows/PowerShell host
  identity tuple (including Node version), exact lockfile Playwright/Chromium
  pins and host-qualified fixture/report SHA-256 (legacy fixture hashes
  host-independent);
  keep the protocol fixed, record all samples/ranges, and never compare across
  hosts. Target evaluation rejects `--skip-browser`, requires browser metrics
  and `externalRequests === 0`.
- **Browser load trade-off.** With byte-identical server-rendered HTML, load
  stays slower than the official formatter; this is documented, not hidden.
  Changing markup/CSS/lazy rendering is a separate decision with
  characterization re-pins and browser/UXR/CMP review.
- **DROP-IN validation exception.** Report output is byte-identical and the
  input adapter/shim paths are untouched, so host rows are not re-run for this
  change; the exception, substitute byte-identity/browser-gate evidence and
  next-release rerun requirement are recorded in `docs/DROP-IN-VALIDATION.md`
  and the change handover.
- **PCA counter.** This is code change #3 since the last PCA and a hot
  memory/output path; blind PCA is mandatory, not optional.

## 8. PCA and review plan

- After implementation and a green gate, spawn independent blind reviewers in
  one batch: SCR, CR, DAR, **STR** (module/folder logic, agent/human-friendly
  layout and test-suite sufficiency without bloat), SEC (file output/error
  boundary) and **PCA**. Give reviewers the approved spec/design and
  `git diff` only, never the implementer's self-report. PCA additionally
  receives the objective benchmark JSON/baseline numbers (not prose claims) and
  re-runs what it can.
- PCA checks: asymptotic time/complexity of chunk generation and serial writes,
  peak memory and honest buffered (not streaming) claims, retained chunk-buffer
  byte budget, UTF-8 byte accounting and fixed-point correctness, CSP exact
  content/order, atomic write/cleanup failure paths, byte-equivalence evidence,
  target measurements against the §6 2026-12-18 target table, bundle-size
  deltas (2 % stop) and no unjustified dependency/package growth.
- Findings go to a separate fixer; re-run the gate and re-review the affected
  reviewers. No finding is dropped silently: fix, file a GitHub issue, or
  record a decision with a trigger in `docs/BACKLOG.md`. The coordinator
  reports findings; workers never archive, close, tag or publish.

### Gate and review record (2026-12-19)

- U1 approved and binding; all §6 targets unchanged. Baseline provenance:
  protocol baseline `d7e3f11` at 22:17Z for target derivation, fixed-harness
  re-capture `eee6e6d` at 23:29Z as the `--baseline` JSON for post-change
  evaluation; post run is below every approved ceiling, observed differences
  recorded in §1 and `docs/research/performance-2026-12.md`.
- Six Red-test corrections were applied with lead approval (see `red-run.md`);
  the new harness fast tests (`test/bench-compare.test.ts`) were added as a
  lead-approved Red-test addition.
- Stop rule confirmed: the first 10,000 Messages prototype run measured
  345.4 MiB peak RSS (> 336 MiB), was profiled and fixed (V8 cons-string
  flatten peak) before adoption; no partial writer shipped and all approved
  targets were met byte-identically without weakening measurement.
- Blind review round 1 verdicts: SCR FAIL, CR FAIL, DAR FAIL, STR FAIL,
  SEC PASS, PCA FAIL. The fixer pass applied all findings in this change.
- Blind review round 2 verdicts: SCR PASS, CR PASS, STR PASS, SEC PASS,
  PCA PASS; DAR pending this documentation path fix (benchmark generator and
  reference-target references now point to `scripts/bench-compare-contract.mjs`).
  The round-2 Low follow-ups were applied in the follow-up fixer commit: key
  canonicalisation, lazy Playwright import with an explicit spawn-test timeout,
  and extracted contract builders with fast assertions; archive remains open.

## 9. Acceptance criteria (summary)

- **AC1 — Benchmark and baseline.** Deterministic 5,000/10,000 Tolkira Messages
  and legacy fixtures record feature/scenario/step/attachment counts and
  host-qualified fixture/report SHA-256 values per host (Messages fixture `meta`
  stays host-dependent; legacy fixture hashes are host-independent), and a fresh
  current-HEAD 2026-12-18 pre-change baseline on the
  Windows/PowerShell reference host with host identity tuple, exact
  lockfile-resolved Playwright/Chromium pins, built version/commit, selected
  tools, report SHA-256 and browser samples/metrics exists; the 2026-11 note is
  historical only; Tolkira-only selection runs before setup with no competitor
  install/runner writes/version reads; results parent directory is created
  recursively; protocol reports medians/min–max plus samples and supports
  `--baseline` target evaluation with exit codes and mandatory browser metrics
  (`--skip-browser` rejected, `externalRequests === 0`).
- **AC2 — Targets.** The §6 2026-12-18 target table is met at
  5,000 and 10,000 on the reference host or on a non-reference
  Windows/PowerShell host using its own same-host baseline and the explicit
  relative ceilings (or the change stops per AC7); report SHA-256 equals the
  baseline report SHA-256 for both fixtures/sizes; legacy meets its
  no-regression ceilings.
- **AC3 — Profile-first decision.** A recorded phase/heap profile and
  single-string vs buffered chunk-array prototype comparison precede production
  implementation, include byte-identity and retained-buffer measurements, and
  the handover states whether the writer was adopted or the single-string
  renderer kept, with evidence and the concrete complexity criterion.
- **AC4 — Byte identity and surfaces.** All hashes in
  `test/render-characterization.test.ts` (including summary minus-example and
  two-run Trends hashes) and two golden files, CSP hashes, report-size marker,
  CLI/API/stream HTML, summary/CI/email/history/manifest/capabilities/help/
  version bytes and public declarations are unchanged for existing inputs;
  pairwise static+locale, baseline+history, static+attachments and boundary
  tests cover marker text, `<script>`/`</script>` text, emoji/UTF-8, CRLF,
  lone surrogates, chunk boundaries, static/locale/baseline/history/
  attachments/empty runs.
- **AC5 — Buffered chunk output safety.** The chunk sequence is buffered in an
  array with no true-streaming claim; named producers cover shell/report header/
  toolbar/each feature/triage/sources/hooks/analysis/trends/tail; existing
  string views are join wrappers; CSP helper hashes exact final inline script
  chunks in order with skip/dedupe/static `'none'`; report-size marker uses
  summed UTF-8 chunk bytes and matches `applyReportSize`; CLI predicate is
  report present and PDF absent including side outputs; internal result shape
  carries summary/history/skipped/bytes/chunks; `writeAtomicChunks` keeps
  same-directory temp file, mode `0600`, exclusive create, serialized awaited
  writes, close in `finally` before unlink, remove temp only after open,
  primary error preserved, render errors untouched, only filesystem errors
  wrapped with existing report message/code/cause, cleanup on failure, old
  report intact, no later outputs, and `--pdf`/string/stream consumers get
  identical joined HTML bytes.
- **AC6 — Dependency, scope and bundle discipline.** No new runtime/peer
  dependency, CLI flag, public export, schema, catalog, CSS/markup or report
  feature; no report-byte re-pin without explicit user approval; changes
  confined to the internal seam (at most one new internal module) with expected
  per-bundle deltas recorded and ≤2 % growth for `dist/index.js`, `dist/cli.js`
  and `dist/compat/cucumber-html-reporter.js` (B-088 stop); `npm run hygiene`,
  `npm run check` and `npm run test:e2e` are green.
- **AC7 — Stop rule.** If the byte-identical prototype fails byte identity,
  misses the approved peak-RSS, generation or browser-load target at either
  5,000 or 10,000, or fails the concrete complexity criterion, no partial
  writer ships; the profile, decision and options are returned to the user and
  recorded in `docs/research/` and `docs/BACKLOG.md`.
- **AC8 — PCA and review.** Blind SCR, CR, DAR, STR, SEC and PCA reviews run on
  the implementation with the spec/diff/benchmark evidence; PCA findings are
  fixed or recorded with a trigger; a separate fixer handles findings and the
  gate is re-run. The DROP-IN-VALIDATION exception and substitute evidence are
  recorded in `docs/DROP-IN-VALIDATION.md` and the handover.
