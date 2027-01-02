# Tolkira 0.11.0 live release evidence and verification (2027-01-02)

Coordinator record of the tag, release workflow, npm publication, GitHub
Release assets and post-release checks. No values below were edited after
publication: the tag `v0.11.0` and the immutable GitHub Release assets stay
fixed.

## Release identity

- Tag: `v0.11.0` on `74457ba626e195fd0d23cb7fabc43ced8122d8af` (main commit
  `docs(release): record final 0.11.0 gate and review status (0.11.0)`),
  version `0.11.0`.
- Tag workflow: `release.yml` run **53246569475**
  (<https://github.com/Silasoa/tolkira/actions/runs/53246569475>) —
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all
  `success` (`completed`). The `publish` job ran after the maintainer
  approved the `release` environment deployment review; the staged package
  was then approved with the maintainer's npm 2FA. No agent approved the
  deployment or the npm stage.
- npm staging: stage id `95313251-d383-46c6-8336-30e5845cb175`, provenance
  transparency log `logIndex=4699767620`; staged from the checked tarball by
  the `publish` job, approved with maintainer 2FA.
- Pre-tag main checks on the release content: CI run `53245151636` on
  `1f6884d` all 13 jobs `success`; final evidence commit `74457ba` CI run
  `53246165379`, CodeQL `53246165444`, Container smoke `53246165456`,
  Scorecard `53246165469` all `success`.

## Published artifacts

- npm: `tolkira@0.11.0` is `latest` (`npm view tolkira version` = `0.11.0`),
  tarball `https://registry.npmjs.org/tolkira/-/tolkira-0.11.0.tgz`,
  integrity
  `sha512-06hA43uA74O+Gb6gRlbBHXTbjl/+Z81HsF8P3jcBViYXIeSL1OCESGRybb9SDxFTZJvCwgxctRuR2BRl0aTrqA==`,
  `dist.fileCount` 106, `dist.unpackedSize` 1,608,468 B. `npm audit
  signatures` on a clean install: 17 packages verified registry signatures,
  10 packages verified attestations.
- Registry tarball download: **456,733 B**, SHA-256
  `e34f6062d9eb6e497eedde5d2726f013bd0be004a60b6c327b2c9dd842be902c`
  (shasum `32b3596afd3aa4cdf56c2641cd5b9389926e479f`), byte-identical to the
  release run's `package` tarball artifact and its recorded
  `tolkira-0.11.0.sha256` file (`e34f6062…  tolkira-0.11.0.tgz`).
- Host-matrix provenance: the final host matrix validated the local Windows
  pack `tolkira-0.11.0.tgz` (**456,730 B**, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`,
  shasum `e16bfeec134149192199b9fe646e79ab821f9639`) from the same commit;
  extracting both the local pack and the Linux workflow tarball (456,733 B,
  `e34f6062…`) yields 106/106 identical file hashes — only tar/gzip container
  metadata differs.
- GitHub Release: <https://github.com/Silasoa/tolkira/releases/tag/v0.11.0>
  — published `2027-01-02T05:17:21Z`, `isDraft: false`, `isImmutable: true`,
  `isPrerelease: false`, Latest, name `Tolkira 0.11.0`. Five assets were
  attached to the draft before publishing and read back after publish:

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| `tolkira-0.11.0.tgz` | 456,733 | `e34f6062d9eb6e497eedde5d2726f013bd0be004a60b6c327b2c9dd842be902c` |
| `tolkira-0.11.0.sha256` | 85 | `afeb256f543696cb52c8c38a379d1bb50633aca67fdde90668341664a57feb6b` |
| `tolkira-sbom.cdx.json` | 14,939 | `5779132e6c0bd718ba6d862d4d6dc901cd537b2fb7255ac9ec39f13f82ae5f09` |
| `tolkira-0.11.0.tgz.sigstore.json` | 10,369 | `1cef0156f56918dd0a2b8b7119fbc7727d1d156a2599dfb8ae7961acc88e40d1` |
| `tolkira-sbom.cdx.json.sigstore.json` | 10,373 | `9b7f9dcd2a02b7cbe0d355a8f5b753f23b2d6678d3aef6868c975150ceef6fde` |

`tolkira-0.11.0.sha256` lists
`e34f6062d9eb6e497eedde5d2726f013bd0be004a60b6c327b2c9dd842be902c  tolkira-0.11.0.tgz`,
matching the downloaded asset.

## Post-release verification

- `gh attestation verify tolkira-0.11.0.tgz --repo Silasoa/tolkira` (online):
  exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira`
  (online): exit 0.
- `gh attestation verify tolkira-0.11.0.tgz --repo Silasoa/tolkira --bundle
  tolkira-0.11.0.tgz.sigstore.json` (offline): exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira
  --bundle tolkira-sbom.cdx.json.sigstore.json` (offline): exit 0.
- GitHub Release read-back: `isDraft: false`, `isImmutable: true`, Latest,
  five assets in `uploaded` state with matching digests.
- CodeQL on release commit `74457ba`: run `53246165444` `success`; alerts
  **#121–#131** are `state: fixed` (`fixed_at` `2027-01-02T02:11:00Z`),
  fixed at source in `02f3662`, not dismissed. Fresh `state=open` query:
  **10 open code-scanning alerts, all expected Scorecard** (#37–#43,
  #45–#47); 0 open CodeQL; 0 open secret-scanning; 0 open Dependabot.
- Issues closed after publication with the release links and artifact
  digests: #49, #50, #51, #52.
