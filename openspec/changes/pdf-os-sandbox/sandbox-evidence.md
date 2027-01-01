# Sandbox verification evidence - pdf-os-sandbox (B-029, issue #51)

Date: 2027-01-01. Branch `main`. Verification work started from a clean tree at
`dcb8b11` (production `596df0e` + docs/parity `dcb8b11`); test-only lint fix
`daff065` and the later evidence commits `5197f0a` (DROP-IN 5.4) and `3733b23`
(size-warning CI) landed while this verification ran. The verification used the
same built `dist/` (production files unchanged): `dist/cli.js` **516,719 B**
SHA-256 `c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc`,
matching the recorded `dcb8b11` build. No production or test files were edited
by this task. Pinned inputs:

- `test/fixtures/i18n/german-testdata.json`: 2,160 B, SHA-256
  `8410c759af06580a518f0d38aa5485b14777cbfcd31fc4a8d9ec297745c5a943`
- `test/fixtures/messages/attachments-presentation.ndjson`: 4,593 B, SHA-256
  `43e8f667736aa0a60fe2defa5331997b279d427c3d614846670bc8f8f736510d`

Only this evidence file, `tasks.md` (5.1-5.3 ticks) and current-doc wording
updates (recorded below) are committed; temporary outputs, the container
payload, browser cache, scripts and local image were removed after recording.

## Environment pins

| Pin | Value |
| --- | --- |
| Host | Windows 11 Pro `10.0.26300.0` x64; existing Docker Desktop Linux engine (`desktop-linux`), no engine started |
| Docker | Docker Desktop `4.103.0` (249122), Engine `29.10.2`, API `1.57`, `linux/amd64`; server seccomp profile `builtin` |
| Container kernel | Linux `6.18.58.1-microsoft-standard-WSL2` x86_64 (Docker Desktop Linux VM) |
| Base image | `node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e` (image id `sha256:baccf1d445c2dd8833d26b0ae08d33f408594838fbb2d84c9383063bef3b5405`) |
| Derived temporary image | `tolkira-sbx-verify:local` id `sha256:12bc70fce42b2ebc1f063804750d3e4ac5d404b840527832514f578a7bad5c98`: base image + Chromium runtime libraries/fonts from `playwright-core install-deps chromium-headless-shell` (local only, not committed and not a CI image) |
| Container OS | Debian GNU/Linux 12 (bookworm) |
| Node | `v22.24.0` (inside container) |
| `playwright-core` | `1.66.1` (installed in the read-only payload via `npm ci --omit=dev --ignore-scripts` then `npm install --no-save --omit=dev playwright-core@1.66.1`) |
| Chromium | Headless shell `161.0.8219.4` (`chromium_headless_shell-1260`, downloaded by the pinned `playwright-core` CLI; `chrome-headless-shell --version` prints `Google Chrome for Testing 161.0.8219.4`); ffmpeg `1013` |

The headless shell package directory contains the `chrome-headless-shell`
binary and its data/helper libraries only; it ships **no `chrome-sandbox` SUID
helper**.

## 5.1 Non-root Linux sandbox verification

### Setup and mechanism

- Container user: `node` **uid 1000 gid 1000** (`--user 1000:1000`); process
  `Uid: 1000 1000 1000 1000`, `Gid: 1000`, `CapEff: 0000000000000000`,
  `CapBnd: 00000000a80425fb` (no `CAP_SYS_ADMIN`), no `--privileged`, no
  `--cap-add`.
- Kernel: `/proc/sys/user/max_user_namespaces` = `31573`; no
  `unprivileged_userns_clone` or AppArmor userns restriction file.
- Docker's default seccomp profile blocked unprivileged namespace creation in
  this container: `unshare -Ur id` failed with
  `unshare: unshare failed: Operation not permitted`. The default profile
  allows `unshare`/namespace `clone` only with `CAP_SYS_ADMIN`.
- Because the host/kernel supports unprivileged user namespaces, the
  container's runtime seccomp policy was adjusted (without adding capabilities
  or privilege) to permit it: the Moby default profile
  (`moby/profiles/main/seccomp/default.json`) plus allow rules for `unshare`
  and `clone`, passed with `--security-opt seccomp=<temp-profile.json>`. The
  container seccomp filter stayed active (`Seccomp: 2`, `Seccomp_filters: 1`
  before Chromium applies its own filter). This is a host-supported
  unprivileged user-namespace mechanism with a permitting runtime/seccomp
  policy, not a fallback and not a disabled Chromium sandbox.
- Probe inside the proof container: `unshare -Ur id` returned
  `uid=0(root) gid=0(root) groups=0(root)` (`USERNS_PROBE_OK`).
- Mechanism verified: **unprivileged user namespaces** (plus the container
  seccomp policy permitting them). No SUID helper exists or was used.

### Exact commands

Proof driver (summary; temp workspace mounted read-only into the container):

```sh
docker run --rm --user 1000:1000 \
  --security-opt seccomp=<temp>/seccomp-userns.json \
  -v <temp>/payload:/payload:ro -v <temp>/browsers:/browsers:ro \
  -v <temp>/scripts:/scripts:ro -v <temp>/out-pos:/out \
  tolkira-sbx-verify:local sh /scripts/run-positive.sh
```

CLI runs (same command for both, default without `--pdf-sandbox` and sandboxed
with it; `PLAYWRIGHT_BROWSERS_PATH=/browsers`):

```sh
node /payload/dist/cli.js \
  /payload/test/fixtures/i18n/german-testdata.json \
  /payload/test/fixtures/messages/attachments-presentation.ndjson \
  --locale de --title "Sandbox smoke" \
  --out /out/sandbox/report.html --pdf /out/sandbox/run.pdf \
  --email /out/sandbox/email.html --json \
  --manifest /out/sandbox/manifest.json --index /out/sandbox/index.md \
  --pdf-sandbox
```

The gated Chromium e2e was not run inside the Linux container; the task allows
the gated smoke and/or the built CLI and the built CLI proof was used. The
gated e2e Chromium project was refreshed on Windows (5.3) and non-Chromium
projects skip verified there.

### Positive result (non-root uid 1000)

- Default run: exit **0**, stderr **0 B**, stdout **3,030 B**; files:
  `report.html`, `run.pdf`, `email.html`, `manifest.json`, `index.md` (5 files,
  no temp/partial files).
- Sandboxed `--pdf-sandbox` run: exit **0**, stderr **0 B**, stdout **3,030 B**
  (byte-identical to default); files: exactly the same 5 files, no temp/partial
  files.
- Outputs byte-identical between default and sandboxed runs:
  - `report.html`: 92,817 B, SHA-256 `c1da459faeda0e5c87ed69472b3d1732b18194f54f97288fc63a6aa2b9aa0ed6`
  - `email.html`: 5,115 B, SHA-256 `5ac70ef272c10b5f4ae41802b794fad2b51e1201766ae6d0fcd2376810e7f19e`
  - `manifest.json`: 1,093 B, SHA-256 `bea9042fe86d4c8ed9896487c569de194b95664e651faafb7f610ea38cc2b2e3`
  - `index.md`: 712 B, SHA-256 `fa586615c47fbd36b67ad2f4caaf41ab6458cc91847b81eb57929c942dc7cc45`
  - `stdout` summary: 3,030 B identical; `stderr` empty.
- PDF facts (sandboxed and default identical facts):
  - header `%PDF`, 56,958 B, 5 pages, MediaBox **595.91998×842.88 pt** (A4),
    embedded images **2**
  - insets left/bottom **33.75 pt**, right **34.1817 pt**, top **34.1456 pt**
    (12 mm nominal 34.0157 pt; all within ±2 pt)
  - extracted text contains German `Fehlgeschlagen` and
    `ÜberweisungohneDeckung`, and no `about:blank` or `Page N of N`
  - PDF bytes have the same size and facts; SHA-256 differs between launches
    (default `f7a11931…`, sandboxed `9f3b6626…`), expected Chromium PDF
    non-determinism (recorded for information, never asserted equal).

### Active-sandbox proof

`/proc` was sampled every 4 ms during each CLI run (548 scans in the sandboxed
run, 245+ in the default run). Process cmdline, `/proc/<pid>/status`,
`/proc/<pid>/ns/user` and `/proc/<pid>/uid_map` were captured.

| Role | Sandboxed `--pdf-sandbox` run | Default (no flag) run |
| --- | --- | --- |
| browser | cmdline has **no `--no-sandbox`**; `nsUser` `user:[4026531837]` (container namespace); `NSpid 142` | cmdline **has `--no-sandbox`** |
| zygote | cmdline has **no `--no-sandbox`** (carries Chromium's `--no-zygote-sandbox` in both runs); `noNewPrivs: 1` | cmdline **has `--no-sandbox`** |
| gpu-process | cmdline has **no `--no-sandbox`** | cmdline **has `--no-sandbox`** |
| utility (network) | cmdline has **no `--no-sandbox`** | cmdline **has `--no-sandbox`** |
| renderer | cmdline has **no `--no-sandbox`**; `NoNewPrivs: 1`, `Seccomp: 2`, `Seccomp_filters: 2`, **`nsUser: user:[4026532523]`** (different from container/monitor `user:[4026531837]`), **`uid_map: 1000 1000 1`**, **`NSpid: 209 4 1`** (nested PID namespace) | cmdline **has `--no-sandbox`**; renderer stays in container `nsUser user:[4026531837]`, `uid_map 0 0 4294967295`, single `NSpid 108` |

The sandboxed renderer runs in its own unprivileged user namespace
(`uid_map 1000 1000 1`) and nested PID namespace, with Chromium's seccomp filter
active and no `--no-sandbox` argument anywhere; the default run passes
`--no-sandbox` to every process and the renderer stays in the container
namespace. (`Seccomp_filters: 2` also appears on the default renderer, so the
discriminating evidence is the absent `--no-sandbox` plus the renderer's own
user/PID namespaces and uid map.) No retry or unsandboxed fallback launch
occurred; the single `--pdf-sandbox` launch produced the PDF.

## 5.2 Linux root/sandbox-restricted negative control

Reproduced in the same derived image and container runtime, using the default
**root** user and the **default Docker seccomp profile** (no custom seccomp, no
capabilities added). Pins: uid 0 (`root`), `CapEff: 00000000a80425fb`,
kernel `6.18.58.1-microsoft-standard-WSL2`, Debian 12, Node `v22.24.0`,
`playwright-core` `1.66.1`, Chromium headless shell `161.0.8219.4`. The
unprivileged userns probe failed as expected: `unshare -Ur id` →
`unshare: unshare failed: Operation not permitted` (`USERNS_PROBE_FAIL`).

Exact command (run in a clean `/tmp/neg` directory):

```sh
PLAYWRIGHT_BROWSERS_PATH=/browsers node /payload/dist/cli.js \
  /payload/test/fixtures/i18n/german-testdata.json \
  --out report.html --pdf run.pdf --email email.html --json \
  --manifest manifest.json --index index.md --pdf-sandbox
```

Observed:

- exit code **1**; stdout **empty** (0 B); stderr **exactly one line**, 343 B
  (under the 500-character one-line cap):
  `tolkira: Cannot render PDF for run.pdf: Chromium could not start with the OS sandbox enabled. The sandbox needs a non-root user and Linux sandbox support (for example unprivileged user namespaces; a container must allow them). Run as a non-root user on a supported host, or omit --pdf-sandbox / chromiumSandbox to use the unsandboxed default.`
- stderr names `run.pdf`, the sandbox/non-root/Linux-support/container/omit
  guidance, and contains no raw Chromium command line or local path.
- `report.html` stays (83,857 B, contains `<html`); output directory contains
  only `report.html`.
- `run.pdf`, `email.html`, `manifest.json`, `index.md` are absent; no `.tmp`,
  `.part` or partial PDF remains.
- Process monitor saw the single Chromium browser attempt without
  `--no-sandbox` (Chromium refused root); no `--no-sandbox` process and no
  second/fallback launch occurred. No privileged containers or CI jobs were
  added.

## 5.3 Windows/macOS behavior record

### Windows (rerun on this host)

Pins: Windows 11 Pro `10.0.26300.0` x64, Node `v26.15.1`, npm `12.2.3`,
`playwright-core` `1.66.1`, Chromium headless shell `161.0.8219.4`
(`chromium_headless_shell-1260` installed in the local browser cache). Built
`dist/` as pinned above.

Commands (outputs in a temp directory outside the repository; default and
sandboxed runs used the same arguments):

```sh
node dist/cli.js test/fixtures/i18n/german-testdata.json \
  test/fixtures/messages/attachments-presentation.ndjson \
  --locale de --title "Sandbox smoke" \
  --out <temp>/sandbox/report.html --pdf <temp>/sandbox/run.pdf \
  --email <temp>/sandbox/email.html --json \
  --manifest <temp>/sandbox/manifest.json --index <temp>/sandbox/index.md \
  --pdf-sandbox
```

Results:

- Both default and `--pdf-sandbox` runs: exit **0**, stderr **0 B**.
- `report.html` (92,817 B, SHA-256
  `c1da459faeda0e5c87ed69472b3d1732b18194f54f97288fc63a6aa2b9aa0ed6`),
  `email.html` (5,115 B), `manifest.json` (1,093 B, SHA-256
  `bea9042fe86d4c8ed9896487c569de194b95664e651faafb7f610ea38cc2b2e3`)
  and `index.md` (712 B, SHA-256
  `fa586615c47fbd36b67ad2f4caaf41ab6458cc91847b81eb57929c942dc7cc45`)
  are byte-identical between the two Windows runs; stdout is identical and
  stderr is empty on both.
- Both PDFs: `%PDF`, 149,244 B, 5 pages, MediaBox **595.91998×842.88 pt**,
  images **2**, insets left/bottom **33.75 pt**, right **34.1817 pt**, top
  **34.1456 pt**, German text present; PDF SHA-256 differs between launches
  (recorded for information only). No `.tmp`/partial files.
- Gated Chromium e2e:
  `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium`
  → **1 passed, 1 skipped** (positive smoke passed in 869 ms; negative case
  skipped because the gate is `1`, not `negative`).
- Non-Chromium skip even when the gate is enabled:
  `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=firefox --project=webkit`
  → **4 skipped, 0 failed**.
- Windows uses Chromium's Windows OS sandbox with `chromiumSandbox: true` and
  has no Linux root/user-namespace requirement. This refreshes the recorded
  2026-12-31 Windows probe (Chromium `161.0.8219.4`, valid 15,441 B PDF) and
  matches the DROP-IN Windows `--pdf-sandbox` row results in `evidence.md`.
  Supplementary only; never a substitute for 5.1.

### macOS (not run)

- **Not run:** no macOS host is available in this verification environment
  (Windows + Docker Desktop Linux engine only), and GitHub-hosted macOS CI
  capacity is constrained, so no macOS CI run was used for this task.
- Expected behavior (documented in `docs/PDF.md`/design D3/D4, **not verified
  here**): macOS uses Chromium's macOS OS sandbox (Seatbelt) with
  `chromiumSandbox: true`; it has no Linux root/user-namespace constraint. No
  macOS verification claim is made; this stays supplementary and does not
  replace the Linux proof.

## Current-doc wording updates (verified behavior only)

Because the proof verified the Linux unprivileged-user-namespace mechanism and
the pinned Chromium headless shell ships no SUID helper, current-doc wording
only (no change specs/design deltas) was updated in `docs/PDF.md`,
`SECURITY.md`, `DESIGN.md`, `docs/AGENT-INTERFACE.md`,
`docs/AGENT-SNIPPET.md`, `docs/ARCHITECTURE.md`, `docs/BACKLOG.md`,
`docs/LIMITATIONS.md` and `docs/adr/0007-optional-pdf-engine.md`:

- replaced "provisional ... until the non-root Linux proof" wording with the
  verified behavior: Linux sandbox support verified with unprivileged user
  namespaces and a permitting runtime/seccomp policy;
- stated that the Chromium headless shell package ships no SUID helper and that
  SUID-helper support is not verified or documented as available (no
  availability claim for SUID);
- updated the resolved B-029 backlog trigger to point at the verified
  user-namespace path and the unchanged opt-in contract.

## Checks after edits

- Focused docs tests:
  `npx vitest run test/docs/pdf-sandbox-docs.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts test/docs/pdf-size-warning-docs.test.ts test/docs/agent-interface-docs.test.ts`
  → **7 files passed, 40 tests passed**.
- `npm run format:check` → all 453 files clean.
- `npm run hygiene` and `git diff --check` → run before the local commit (see
  commit); temporary verification workspace, local image and browser cache
  removed; no artifacts/PDFs committed.
