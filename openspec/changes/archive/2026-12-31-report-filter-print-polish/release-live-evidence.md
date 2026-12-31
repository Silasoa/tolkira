# Tolkira 0.10.0 live release evidence and verification (2026-12-31)

Coordinator record of the tag, release workflow, npm publication, GitHub
Release assets and post-release checks. No values below were edited after
publication: the tag `v0.10.0` and the immutable GitHub Release assets stay
fixed.

## Release identity

- Tag: `v0.10.0` on `d9f06b0314ee3275467b6e853e94ff1380cdec88` (main commit
  `docs(release): record 0.10.0 candidate host matrix validation (#42)`),
  version `0.10.0`.
- Tag workflow: `release.yml` run **52984281431**
  (<https://github.com/Silasoa/tolkira/actions/runs/52984281431>) —
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all
  `success` (`completed`). The `publish` job ran after the maintainer
  approved the `release` environment deployment review; the staged package
  was then approved with the maintainer's npm 2FA. No agent approved the
  deployment or the npm stage.

## Published artifacts

- npm: `tolkira@0.10.0` is `latest` (`npm view tolkira version` =
  `0.10.0`), tarball `https://registry.npmjs.org/tolkira/-/tolkira-0.10.0.tgz`,
  integrity
  `sha512-7WRXMtNxC7WLSvKu81QxPjwSRvfZrHjYt8T3v/GPK2xPAuPbR/mneQedb9gQXLxtikUtuCl7P1olu+PS07Dr8w==`,
  106 files, unpacked size 1,543,374 B, registry provenance attested.
  `npm audit signatures` on a clean install: 17 packages verified registry
  signatures, 10 packages verified attestations.
- Registry tarball download: **436,975 B**, SHA-256
  `531e88af16c655b2ea6427ad499ca3265feefae40e99269c92ee3eae49c66804`
  (shasum `0612f1b3e1609b00061036f5704e446c96b65f94`), byte-identical to
  the release run's `package` tarball artifact and its recorded
  `tolkira-0.10.0.sha256` (`a91b865a…` file hash).
- Host-matrix note: the host matrix validated the local Windows pack
  `tolkira-0.10.0.tgz` (436,969 B, SHA-256 `7ccd7a78…`) from the same
  commit; extracting both the local pack and the Linux CI pack (436,975 B,
  `531e88af…`) yields 106/106 identical file hashes — only tar/gzip
  container metadata differs.
- GitHub Release: <https://github.com/Silasoa/tolkira/releases/tag/v0.10.0>
  — published `2026-12-31T15:49:23Z`, `isImmutable: true`, `Latest`, name
  `Tolkira 0.10.0`, release notes from the user-facing draft in
  `release-prep-evidence.md`. Five assets were attached to the draft before
  publishing and read back after publish:

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| `tolkira-0.10.0.tgz` | 436,975 | `531e88af16c655b2ea6427ad499ca3265feefae40e99269c92ee3eae49c66804` |
| `tolkira-0.10.0.sha256` | 85 | `a91b865a4dc45b765c81c2decf25b16364e6d5c132db670cb258d0f28a649492` |
| `tolkira-sbom.cdx.json` | 14,939 | `cc3bc717de98264ed29c8c51fb7d4d5da7dc2adb38d9588ecd3945a851d99aaf` |
| `tolkira-0.10.0.tgz.sigstore.json` | 10,322 | `e19d3843de9f915005beff284b33bd44edf67fb3c122b5cc2c927ad1bda16219` |
| `tolkira-sbom.cdx.json.sigstore.json` | 10,467 | `b201e6bdb949f16de67db5967f6d5ccf0222ffd0109f2f40ad5cf92f29fcc633` |

`tolkira-0.10.0.sha256` lists
`531e88af16c655b2ea6427ad499ca3265feefae40e99269c92ee3eae49c66804  tolkira-0.10.0.tgz`,
matching the downloaded asset.

## Post-release verification

- `gh attestation verify tolkira-0.10.0.tgz --repo Silasoa/tolkira` (online):
  exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira`
  (online): exit 0.
- `gh attestation verify tolkira-0.10.0.tgz --repo Silasoa/tolkira --bundle
  tolkira-0.10.0.tgz.sigstore.json` (offline): exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira
  --bundle tolkira-sbom.cdx.json.sigstore.json` (offline): exit 0.
- GitHub Release read-back: `isDraft` false, `isImmutable` true, `Latest`,
  five assets in `uploaded` state.
- CodeQL on the release commit `d9f06b0`: run 52982313739 `success`; alert
  **#120** (`js/useless-assignment-to-local`) is `state: fixed`
  (`fixed_at` `2026-12-31T14:33:40Z`) after the source fix in `5d5e23b`,
  not dismissed. Fresh `state=open` query: 10 open code-scanning alerts,
  all expected Scorecard; 0 open CodeQL; 0 open secret-scanning; 0 open
  Dependabot.
- Pre-tag main checks on `d9f06b0`: CI run 52982313729 `success` (all 13
  jobs including Chromium/Firefox/WebKit e2e and `e2e-macos`), Container
  smoke run 52982313815 `success`, CodeQL 52982313739 `success`, Scorecard
  52982313662 `success`.
- Issues closed after publication with the release links and artifact
  digests: #42, #43, #45, #46, #48.
