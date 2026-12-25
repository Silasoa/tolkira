import { describe, expect, it } from 'vitest';
import {
  formatViolation,
  requireWorkflow,
  splitLines,
  workflowSources,
} from '../helpers/workflow/source.js';
import {
  jobPermissionBlock,
  parseJobs,
  permissionMap,
} from '../helpers/workflow/queries.js';
import { isApprovedWrite, scanWorkflow } from '../helpers/workflow/policy.js';

describe('release attestation workflow scope', () => {
  const releaseFile = '.github/workflows/release.yml';
  const attestSha = '1e69f48acb82d1966a394da916b4c1698aa569d6';
  const attestUse = `actions/attest@${attestSha} # v4.2.2`;
  const pinnedAttestSteps = [
    `      - uses: ${attestUse}`,
    '        with:',
    '          subject-path: tolkira-0.9.0.tgz',
    `      - uses: ${attestUse}`,
    '        with:',
    '          subject-path: tolkira-sbom.cdx.json',
  ];

  function workflowWithJob(
    workflowName: string,
    jobId: string,
    permissions: string[],
    steps: string[],
  ): string {
    return [
      `name: ${workflowName}`,
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      `  ${jobId}:`,
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 10',
      '    permissions:',
      ...permissions.map((entry) => `      ${entry}`),
      '    steps:',
      ...steps,
    ].join('\n');
  }

  function releaseAttestFixture(
    permissions: string[] = [
      'contents: read',
      'id-token: write',
      'attestations: write',
    ],
    steps: string[] = pinnedAttestSteps,
  ): string {
    return workflowWithJob('Release', 'attest', permissions, steps);
  }

  function lineOf(workflow: string, pattern: RegExp, fromLine = 1): number {
    const lines = splitLines(workflow);
    for (let index = fromLine - 1; index < lines.length; index += 1) {
      if (pattern.test(lines[index] ?? '')) return index + 1;
    }
    throw new Error(`line not found for ${pattern}`);
  }

  function writeViolation(
    file: string,
    line: number,
    key: string,
    jobId: string,
  ): string {
    return `${file}:${line}: [permission-write] unexpected write permission ${key}: write in job ${jobId}`;
  }

  function permissionViolations(file: string, workflow: string): string[] {
    return scanWorkflow(file, workflow)
      .filter((violation) => violation.rule === 'permission-write')
      .map((violation) => formatViolation(violation));
  }

  it('accepts a release attest job with pinned actions/attest for id-token and attestations writes', () => {
    const workflow = releaseAttestFixture();

    expect(scanWorkflow(releaseFile, workflow)).toEqual([]);
    const job = parseJobs(workflow)[0];
    expect(job?.id).toBe('attest');
    if (!job) throw new Error('release attest fixture has no job');
    expect(isApprovedWrite(releaseFile, job, 'id-token')).toBe(true);
    expect(isApprovedWrite(releaseFile, job, 'attestations')).toBe(true);
    expect(isApprovedWrite(releaseFile, job, 'artifact-metadata')).toBe(false);
    expect(isApprovedWrite(releaseFile, job, 'contents')).toBe(false);
  });

  it('rejects attest and attestations writes outside the pinned release attest job', () => {
    const wrongFile = releaseAttestFixture();
    const ciFile = '.github/workflows/ci.yml';
    expect(permissionViolations(ciFile, wrongFile)).toEqual([
      writeViolation(
        ciFile,
        lineOf(wrongFile, /^\s+id-token: write$/),
        'id-token',
        'attest',
      ),
      writeViolation(
        ciFile,
        lineOf(wrongFile, /^\s+attestations: write$/),
        'attestations',
        'attest',
      ),
    ]);

    const wrongJob = workflowWithJob(
      'Release',
      'package',
      ['contents: read', 'id-token: write', 'attestations: write'],
      pinnedAttestSteps,
    );
    expect(permissionViolations(releaseFile, wrongJob)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(wrongJob, /^\s+id-token: write$/),
        'id-token',
        'package',
      ),
      writeViolation(
        releaseFile,
        lineOf(wrongJob, /^\s+attestations: write$/),
        'attestations',
        'package',
      ),
    ]);

    const publishWithAttestations = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write', 'attestations: write'],
      ['      - run: echo publish'],
    );
    expect(permissionViolations(releaseFile, publishWithAttestations)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(publishWithAttestations, /^\s+attestations: write$/),
        'attestations',
        'publish',
      ),
    ]);

    const scorecardFile = '.github/workflows/scorecard.yml';
    const scorecardWithAttestations = workflowWithJob(
      'Scorecard',
      'analysis',
      [
        'contents: read',
        'security-events: write',
        'id-token: write',
        'attestations: write',
      ],
      [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
    );
    expect(
      permissionViolations(scorecardFile, scorecardWithAttestations),
    ).toEqual([
      writeViolation(
        scorecardFile,
        lineOf(scorecardWithAttestations, /^\s+attestations: write$/),
        'attestations',
        'analysis',
      ),
    ]);
  });

  it('rejects attestation writes without a pinned actions/attest step in the release attest job', () => {
    const basePermissions = [
      'contents: read',
      'id-token: write',
      'attestations: write',
    ];
    const expectedWrites = (workflow: string): string[] => [
      writeViolation(
        releaseFile,
        lineOf(workflow, /^\s+id-token: write$/),
        'id-token',
        'attest',
      ),
      writeViolation(
        releaseFile,
        lineOf(workflow, /^\s+attestations: write$/),
        'attestations',
        'attest',
      ),
    ];

    const noAction = releaseAttestFixture(basePermissions, [
      '      - run: echo attest',
    ]);
    expect(permissionViolations(releaseFile, noAction)).toEqual(
      expectedWrites(noAction),
    );

    const commentedAction = releaseAttestFixture(basePermissions, [
      `      # - uses: ${attestUse}`,
      '      - run: echo attest',
    ]);
    expect(permissionViolations(releaseFile, commentedAction)).toEqual(
      expectedWrites(commentedAction),
    );

    const hiddenAction = releaseAttestFixture(basePermissions, [
      '      - run: |',
      `          uses: ${attestUse}`,
    ]);
    expect(permissionViolations(releaseFile, hiddenAction)).toEqual(
      expectedWrites(hiddenAction),
    );
    expect(
      scanWorkflow(releaseFile, hiddenAction).some(
        (violation) => violation.rule === 'unparsed',
      ),
    ).toBe(true);

    const unpinnedAction = releaseAttestFixture(basePermissions, [
      '      - uses: actions/attest@v4.2.2',
    ]);
    expect(
      scanWorkflow(releaseFile, unpinnedAction).map((v) => v.rule),
    ).toEqual(['action-pin', 'permission-write', 'permission-write']);
    expect(permissionViolations(releaseFile, unpinnedAction)).toEqual(
      expectedWrites(unpinnedAction),
    );

    const legacyAction = releaseAttestFixture(basePermissions, [
      `      - uses: actions/attest-build-provenance@${'b'.repeat(40)} # v2.2.1`,
    ]);
    expect(scanWorkflow(releaseFile, legacyAction).map((v) => v.rule)).toEqual([
      'permission-write',
      'permission-write',
    ]);
    expect(permissionViolations(releaseFile, legacyAction)).toEqual(
      expectedWrites(legacyAction),
    );
  });

  it('rejects attestation writes in release publish even with a pinned actions/attest step', () => {
    const publishWithPinnedAttest = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write', 'attestations: write'],
      pinnedAttestSteps,
    );
    expect(permissionViolations(releaseFile, publishWithPinnedAttest)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(publishWithPinnedAttest, /^\s+attestations: write$/),
        'attestations',
        'publish',
      ),
    ]);
    const job = parseJobs(publishWithPinnedAttest)[0];
    if (!job) throw new Error('release publish fixture has no job');
    expect(isApprovedWrite(releaseFile, job, 'id-token')).toBe(true);
    expect(isApprovedWrite(releaseFile, job, 'attestations')).toBe(false);
  });

  it('rejects artifact-metadata write even in the pinned release attest job', () => {
    const attestWithMetadata = releaseAttestFixture([
      'contents: read',
      'id-token: write',
      'attestations: write',
      'artifact-metadata: write',
    ]);
    expect(permissionViolations(releaseFile, attestWithMetadata)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(attestWithMetadata, /^\s+artifact-metadata: write$/),
        'artifact-metadata',
        'attest',
      ),
    ]);
    const attestJob = parseJobs(attestWithMetadata)[0];
    if (!attestJob) throw new Error('release attest fixture has no job');
    expect(isApprovedWrite(releaseFile, attestJob, 'artifact-metadata')).toBe(
      false,
    );

    const publishWithMetadata = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write', 'artifact-metadata: write'],
      ['      - run: echo publish'],
    );
    expect(permissionViolations(releaseFile, publishWithMetadata)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(publishWithMetadata, /^\s+artifact-metadata: write$/),
        'artifact-metadata',
        'publish',
      ),
    ]);
  });

  it('rejects extra write permissions in the pinned release attest job', () => {
    const cases: Array<[string, string, string[]]> = [
      [
        'contents',
        'contents: write',
        ['contents: write', 'id-token: write', 'attestations: write'],
      ],
      [
        'actions',
        'actions: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'actions: write',
        ],
      ],
      [
        'packages',
        'packages: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'packages: write',
        ],
      ],
      [
        'security-events',
        'security-events: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'security-events: write',
        ],
      ],
    ];
    for (const [key, entry, permissions] of cases) {
      const workflow = releaseAttestFixture(permissions);
      const line = lineOf(workflow, new RegExp(`^\\s+${key}: write$`));
      expect(permissionViolations(releaseFile, workflow), entry).toEqual([
        writeViolation(releaseFile, line, key, 'attest'),
      ]);
      const job = parseJobs(workflow)[0];
      if (!job) throw new Error('release attest fixture has no job');
      expect(isApprovedWrite(releaseFile, job, key), entry).toBe(false);
    }
  });

  it('keeps release publish, CodeQL and Scorecard approvals accepted', () => {
    const publishWorkflow = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write'],
      ['      - run: echo "${{ secrets.NPM_TOKEN }}"'],
    );
    expect(scanWorkflow(releaseFile, publishWorkflow)).toEqual([]);
    const publishJob = parseJobs(publishWorkflow)[0];
    if (!publishJob) throw new Error('release publish fixture has no job');
    expect(isApprovedWrite(releaseFile, publishJob, 'id-token')).toBe(true);
    expect(isApprovedWrite(releaseFile, publishJob, 'attestations')).toBe(
      false,
    );
    expect(isApprovedWrite(releaseFile, publishJob, 'artifact-metadata')).toBe(
      false,
    );

    const codeqlFile = '.github/workflows/codeql.yml';
    const codeqlWorkflow = workflowWithJob(
      'CodeQL',
      'analyze',
      ['contents: read', 'security-events: write', 'actions: read'],
      [
        `      - uses: github/codeql-action/analyze@${'c'.repeat(40)} # v4.39.7`,
      ],
    );
    expect(scanWorkflow(codeqlFile, codeqlWorkflow)).toEqual([]);
    const codeqlJob = parseJobs(codeqlWorkflow)[0];
    if (!codeqlJob) throw new Error('codeql fixture has no job');
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'security-events')).toBe(
      true,
    );
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'id-token')).toBe(false);
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'attestations')).toBe(false);

    const scorecardFile = '.github/workflows/scorecard.yml';
    const scorecardWorkflow = workflowWithJob(
      'Scorecard',
      'analysis',
      ['contents: read', 'security-events: write', 'id-token: write'],
      [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
    );
    expect(scanWorkflow(scorecardFile, scorecardWorkflow)).toEqual([]);
    const scorecardJob = parseJobs(scorecardWorkflow)[0];
    if (!scorecardJob) throw new Error('scorecard fixture has no job');
    expect(isApprovedWrite(scorecardFile, scorecardJob, 'id-token')).toBe(true);
    expect(
      isApprovedWrite(scorecardFile, scorecardJob, 'security-events'),
    ).toBe(true);
    expect(isApprovedWrite(scorecardFile, scorecardJob, 'attestations')).toBe(
      false,
    );
  });

  it('assigns attestations write only to the repository release attest job', () => {
    const attestationScopes: string[] = [];
    const artifactMetadataScopes: string[] = [];
    const idTokenScopes: string[] = [];
    for (const source of workflowSources()) {
      for (const entry of parseJobs(source.text)) {
        const map = permissionMap(jobPermissionBlock(source.text, entry));
        if (map.attestations === 'write') {
          attestationScopes.push(`${source.name}#${entry.id}`);
        }
        if (map['artifact-metadata'] === 'write') {
          artifactMetadataScopes.push(`${source.name}#${entry.id}`);
        }
        if (map['id-token'] === 'write') {
          idTokenScopes.push(`${source.name}#${entry.id}`);
        }
      }
    }
    expect(attestationScopes).toEqual(['release.yml#attest']);
    expect(artifactMetadataScopes).toEqual([]);
    expect(idTokenScopes.sort()).toEqual(
      [
        'release.yml#attest',
        'release.yml#publish',
        'scorecard.yml#analysis',
      ].sort(),
    );

    const releaseWorkflow = requireWorkflow('release.yml');
    const attestJob = parseJobs(releaseWorkflow).find(
      (entry) => entry.id === 'attest',
    );
    expect(attestJob, 'release.yml attest job').toBeDefined();
    if (!attestJob) throw new Error('release.yml attest job missing');
    expect(
      permissionMap(jobPermissionBlock(releaseWorkflow, attestJob)),
    ).toEqual({
      contents: 'read',
      'id-token': 'write',
      attestations: 'write',
    });
    expect(
      attestJob.steps.filter((step) =>
        step.uses?.startsWith(`actions/attest@${attestSha}`),
      ),
    ).toHaveLength(2);
  });
});
