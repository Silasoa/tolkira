# Tolkira 0.11.1 live release evidence and verification (2027-01-02)

Coordinator record of the tag, release workflow, npm publication, GitHub
Release assets and post-release checks. The tag `v0.11.1` and the immutable
GitHub Release assets stay fixed.

## Release identity

- Tag: `v0.11.1` on `0350b411e866912ab85b23a2f5e49962c65078c7` (`docs(release):
  record 0.11.1 release-doc review and CI evidence (0.11.1)`), version
  `0.11.1`.
- Tag workflow: `release.yml` run **53317247812**
  (<https://github.com/Silasoa/tolkira/actions/runs/53317247812>). The first
  attempt failed only on `gate-macos` because GitHub-hosted macOS arm64
  runners were unavailable ("The job was not acquired by Runner of type hosted
  even after multiple attempts"); a `--failed` rerun acquired a runner and
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all completed
  `success`. The `publish` job ran after the maintainer approved the `release`
  environment deployment review; the staged package was then approved with the
  maintainer's npm 2FA. No agent approved the deployment or the npm stage.
- npm staging: stage id `03c42fa1-be86-4f17-8cb1-9141da9e8188`, provenance
  transparency log `logIndex=4701909946`; staged from the checked tarball by
  the `publish` job, approved with maintainer 2FA.
- Pre-tag main checks on the release commit `0350b41`: CI run `53316017327`
  success (docs-only, e2e skipped), Container smoke `53316017390` success,
  CodeQL `53316017362` success, Scorecard `53316017318` success. On `21c6174`
  (full gate preparation commit): CI `53313686553` success with all jobs incl.
  Chromium/Firefox/WebKit e2e and macOS, CodeQL `53313686549`, Container smoke
  `53313686565`, Scorecard `53313686584` all success; docs-only host-evidence
  commit `51aab39`: CI `53315536814`, Container smoke `53315536840`, CodeQL
  `53315536892`, Scorecard `53315536861` all success.

## Published artifacts

- npm: `tolkira@0.11.1` is `latest` (`npm view tolkira version` = `0.11.1`),
  tarball `https://registry.npmjs.org/tolkira/-/tolkira-0.11.1.tgz`, integrity
  `sha512-NVLcjuhC3Uq5+e9kGX6f/+xb5Adr5/WmVAK+RkM1bUofrS8jpa1xLzHKs3xcEY3jv9EEtGKdIEjZnmeaUBXUsw==`,
  `dist.shasum` `a496ac30751c6bd88f269ccf805d03030224835e`, `dist.fileCount`
  108, `dist.unpackedSize` 1,612,712 B. `npm audit signatures` on a clean
  install: 17 packages verified registry signatures, 10 packages verified
  attestations.
- Registry tarball download: **458,102 B**, SHA-256
  `1f21b2294dcfb2aa14f34bb13ff53bc3ee054c71b571438135c7d020ccc74aa4`
  (shasum `a496ac30751c6bd88f269ccf805d03030224835e`), byte-identical to the
  release run's `package` tarball artifact and its recorded
  `tolkira-0.11.1.sha256` file (`1f21b229…  tolkira-0.11.1.tgz`).
- Host-matrix provenance: the host matrix validated the local Windows pack
  `tolkira-0.11.1.tgz` (**458,098 B**, SHA-256
  `ab1794f9daeb7d291b45bb32c56886331f22624a7b4a63bf66415f2428f14260`,
  shasum `071726ec866191bd5a770544a83825349d171bef`) built from `21c6174`;
  local `npm pack` at the tagged commit `0350b41` reproduces the same 458,098 B
  / `ab1794f9…` because `51aab39` and `0350b41` change only non-packed
  `openspec/**` evidence and `docs/DROP-IN-VALIDATION.md`; extracting both the
  workflow tarball and the local pack yields 108/108 identical file hashes —
  only tar/gzip container metadata differs (4 B).
- GitHub Release: <https://github.com/Silasoa/tolkira/releases/tag/v0.11.1>
  — published `2027-01-02T16:33:02Z`, `isDraft: false`, `isImmutable: true`,
  `isPrerelease: false`, Latest, name `Tolkira 0.11.1`. Five assets were
  attached to the draft, checked, and read back after publishing:

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| `tolkira-0.11.1.tgz` | 458,102 | `1f21b2294dcfb2aa14f34bb13ff53bc3ee054c71b571438135c7d020ccc74aa4` |
| `tolkira-0.11.1.sha256` | 85 | `5feaebb510899486a12b765bfb220b9cd6630c68c99af49b70cd154863e2f69b` |
| `tolkira-sbom.cdx.json` | 14,939 | `cb146f5d13c6746d297bb040e6cf5bb5d12795a35c858d1064400425588b673e` |
| `tolkira-0.11.1.tgz.sigstore.json` | 10,420 | `777dae2495ec617dbb8eb25453bd5c72e1054f2659ab3f99592ca0db514ac723` |
| `tolkira-sbom.cdx.json.sigstore.json` | 10,326 | `38cb51c5b121a4c56cf7b59384681b132290ed21654d97600ce71849bb76dbdc` |

## Post-release verification

- `gh attestation verify tolkira-0.11.1.tgz --repo Silasoa/tolkira` (online):
  exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira`
  (online): exit 0.
- `gh attestation verify tolkira-0.11.1.tgz --repo Silasoa/tolkira --bundle
  tolkira-0.11.1.tgz.sigstore.json` (offline): exit 0.
- `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira --bundle
  tolkira-sbom.cdx.json.sigstore.json` (offline): exit 0.
- GitHub Release read-back: `isDraft: false`, `isImmutable: true`, Latest,
  five assets in `uploaded` state with matching digests.
- Live alert queries: **10 open code-scanning alerts, all expected Scorecard**
  (#37–#43, #45–#47); 0 open CodeQL; 0 open secret-scanning; 0 open
  Dependabot. No GitHub issues were opened for the two internal 0.11.1 slices
  (local backlog B-057 only).
- Independent release-doc review PASS and the host matrix on the final
  candidate tarball PASS are recorded in `release-prep-evidence.md` and
  `release-host-matrix.md`; `docs/CHANGELOG.md` 0.11.1 section has 15 content
  lines and `README.md` stays at 128 lines.
