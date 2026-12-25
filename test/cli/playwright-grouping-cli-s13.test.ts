import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { version } from '../../src/index.js';
import type { ReportSummary } from '../../src/summary.js';
import { legacyFixture, playwrightFixture } from '../helpers/fixtures.js';

const fixture = playwrightFixture('file-grouping.json');
const legacy = legacyFixture('minimal.json');
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-s13-cli-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const io: CliIO = {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  };
  const code = await runCli(argv, io);
  return { code, stdout, stderr };
}

async function runPlan(argv: string[]): Promise<CliPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan;
}

async function planFailure(argv: string[]) {
  const result = await planCli(argv);
  if (result.ok || result.kind !== 'message') {
    throw new Error(
      `expected a message failure, got ${JSON.stringify(result)}`,
    );
  }
  return result.message;
}

async function expectMissing(file: string): Promise<void> {
  await expect(readFile(file, 'utf8')).rejects.toMatchObject({
    code: 'ENOENT',
  });
}

describe('S13 CLI --playwright-group-by', () => {
  it('maps file to the plan and rejects invalid values before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const plan = await runPlan([
      fixture,
      '--out',
      report,
      '--playwright-group-by',
      'file',
    ]);
    expect(
      (plan as unknown as Record<string, unknown>).playwrightGrouping,
    ).toBe('file');
    const equalsPlan = await runPlan([
      fixture,
      '--out',
      report,
      '--playwright-group-by=file',
    ]);
    expect(
      (equalsPlan as unknown as Record<string, unknown>).playwrightGrouping,
    ).toBe('file');

    const absent = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(absent, 'playwrightGrouping')).toBe(false);

    const invalidArgv: Array<[string, string[]]> = [
      ['empty equals', ['--playwright-group-by=']],
      ['empty value', ['--playwright-group-by', '']],
      ['mixed case', ['--playwright-group-by', 'File']],
      ['upper case', ['--playwright-group-by', 'PROJECT']],
      ['plural', ['--playwright-group-by', 'projects']],
      ['trailing space', ['--playwright-group-by', 'file ']],
      ['leading space', ['--playwright-group-by', ' project']],
      ['comma list', ['--playwright-group-by', 'project,file']],
      ['number', ['--playwright-group-by', '1']],
    ];
    for (const [name, option] of invalidArgv) {
      const message = await planFailure([fixture, '--out', report, ...option]);
      expect(message, name).toContain('--playwright-group-by');
      const run = await cli([fixture, '--out', report, ...option]);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--playwright-group-by');
      expect(run.stderr, name).toContain('Usage: tolkira');
      await expectMissing(report);
    }

    const missing = await planCli([
      fixture,
      '--out',
      report,
      '--playwright-group-by',
    ]);
    expect(missing.ok).toBe(false);
    if (!missing.ok && missing.kind === 'message') {
      expect(missing.message).toContain('--playwright-group-by');
    } else {
      throw new Error(
        `expected a message failure, got ${JSON.stringify(missing)}`,
      );
    }

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const invalid = await cli([
      broken,
      '--out',
      existing,
      '--playwright-group-by',
      'File',
    ]);
    expect(invalid.code).toBe(2);
    expect(invalid.stdout).toBe('');
    expect(invalid.stderr).toContain('--playwright-group-by');
    expect(invalid.stderr).not.toContain('Invalid JSON');
    await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);

    expect(await planCli([fixture, '--playwright-group-by', 'file'])).toEqual({
      ok: false,
      kind: 'usage',
    });
    const noOutput = await cli([fixture, '--playwright-group-by', 'file']);
    expect(noOutput.code).toBe(2);
    expect(noOutput.stdout).toBe('');
    expect(noOutput.stderr).toContain('Usage: tolkira');
  });

  it('keeps help and version precedence and rejects the flag with --capabilities', async () => {
    const help = await cli(['--help', '--playwright-group-by', 'nonsense']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--playwright-group-by');

    const versionRun = await cli([
      '--version',
      '--playwright-group-by',
      'nonsense',
    ]);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stdout).toBe(`${version}\n`);
    expect(versionRun.stderr).toBe('');

    const capabilities = await cli([
      '--capabilities',
      '--playwright-group-by',
      'file',
    ]);
    expect(capabilities.code).toBe(2);
    expect(capabilities.stdout).toBe('');
    expect(capabilities.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
  });

  it('keeps default project CLI bytes and changes only file-mode grouping', async () => {
    const dir = await tempDir();
    const reportAbsent = path.join(dir, 'absent.html');
    const reportProject = path.join(dir, 'project.html');
    const reportFile = path.join(dir, 'file.html');
    const absent = await cli([fixture, '--out', reportAbsent]);
    const project = await cli([
      fixture,
      '--out',
      reportProject,
      '--playwright-group-by',
      'project',
    ]);
    const file = await cli([
      fixture,
      '--out',
      reportFile,
      '--playwright-group-by',
      'file',
    ]);
    expect(absent.code, absent.stderr).toBe(0);
    expect(project.code, project.stderr).toBe(0);
    expect(file.code, file.stderr).toBe(0);
    const absentHtml = await readFile(reportAbsent, 'utf8');
    const projectHtml = await readFile(reportProject, 'utf8');
    const fileHtml = await readFile(reportFile, 'utf8');
    expect(projectHtml).toBe(absentHtml);
    expect(fileHtml).not.toBe(absentHtml);
    expect(fileHtml).toContain('chromium › sample-a.spec.ts');
    expect(fileHtml).toContain('chromium › sample-b.spec.ts');
    expect(fileHtml).toContain('Rule:</span> cart › payment');
    expect(absentHtml).not.toContain('chromium › sample-a.spec.ts');

    const jsonAbsent = await cli([fixture, '--json']);
    const jsonProject = await cli([
      fixture,
      '--json',
      '--playwright-group-by',
      'project',
    ]);
    expect(jsonAbsent.code, jsonAbsent.stderr).toBe(0);
    expect(jsonProject.code, jsonProject.stderr).toBe(0);
    expect(jsonProject.stdout).toBe(jsonAbsent.stdout);

    const jsonFile = await cli([
      fixture,
      '--json',
      '--playwright-group-by',
      'file',
    ]);
    expect(jsonFile.code, jsonFile.stderr).toBe(0);
    const projectSummary = JSON.parse(jsonAbsent.stdout) as ReportSummary;
    const fileSummary = JSON.parse(jsonFile.stdout) as ReportSummary;
    expect(fileSummary.counts.features).toBe(6);
    expect(fileSummary.scenarios.map(({ uri, name }) => [uri, name])).toEqual(
      projectSummary.scenarios.map(({ uri, name }) => [uri, name]),
    );
    expect(
      [...new Set(fileSummary.scenarios.map((entry) => entry.feature))].sort(),
    ).toEqual(
      [
        'Playwright',
        'chromium › inherited.spec.ts',
        'chromium › sample-a.spec.ts',
        'chromium › sample-b.spec.ts',
        'firefox › sample-a.spec.ts',
        'noproject.spec.ts',
      ].sort(),
    );

    const legacyAbsent = path.join(dir, 'legacy-absent.html');
    const legacyFile = path.join(dir, 'legacy-file.html');
    const legacyPlain = await cli([legacy, '--out', legacyAbsent]);
    const legacyGrouped = await cli([
      legacy,
      '--out',
      legacyFile,
      '--playwright-group-by',
      'file',
    ]);
    expect(legacyPlain.code, legacyPlain.stderr).toBe(0);
    expect(legacyGrouped.code, legacyGrouped.stderr).toBe(0);
    expect(await readFile(legacyFile, 'utf8')).toBe(
      await readFile(legacyAbsent, 'utf8'),
    );
  });

  it('threads file grouping into CLI baseline comparison', async () => {
    const dir = await tempDir();
    const baselineFile = path.join(dir, 'baseline-file.json');
    const baselineRun = await cli([
      fixture,
      '--json',
      '--playwright-group-by',
      'file',
    ]);
    expect(baselineRun.code, baselineRun.stderr).toBe(0);
    await writeFile(baselineFile, baselineRun.stdout, 'utf8');

    const sameMode = await cli([
      fixture,
      '--json',
      '--playwright-group-by',
      'file',
      '--baseline',
      baselineFile,
    ]);
    expect(sameMode.code, sameMode.stderr).toBe(0);
    const sameSummary = JSON.parse(sameMode.stdout) as ReportSummary;
    expect(sameSummary.baseline?.counts).toMatchObject({
      newFailures: 0,
      fixed: 0,
      stillFailing: 2,
      notInThisRun: 0,
      added: 0,
      ambiguous: 0,
    });

    const switched = await cli([fixture, '--json', '--baseline', baselineFile]);
    expect(switched.code, switched.stderr).toBe(0);
    const switchedSummary = JSON.parse(switched.stdout) as ReportSummary;
    expect(switchedSummary.baseline?.counts).toMatchObject({
      newFailures: 1,
      fixed: 0,
      stillFailing: 1,
      notInThisRun: 6,
      added: 5,
      ambiguous: 0,
      other: 1,
    });
  });
});
