import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { messagesEnvelopes, writeEnvelopes } from './details-fixtures.js';
import { fixturePath } from './fixtures.js';
import {
  detailsCiOptions,
  formatCiAs,
  makeSummary,
  scenario,
  step,
} from './ci-s3-fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-ci-s3-github-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function annotationLines(text: string): string[] {
  return text.trimEnd().split('\n');
}

function hasLoneSurrogate(text: string): boolean {
  return /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
    text,
  );
}

describe('GitHub source-aware annotations under --details', () => {
  it('adds file/line/col properties in fixed order for errors and notices', () => {
    const summary = makeSummary([
      scenario({
        feature: 'Checkout',
        name: 'pays by card',
        uri: 'features/checkout.feature',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'Expected 200, got 500' })],
      }),
      scenario({
        feature: 'Checkout',
        name: 'waits by webhook',
        uri: 'features/checkout.feature',
        line: 10,
        column: 2,
        status: 'skipped',
      }),
      scenario({
        feature: 'Checkout',
        name: 'no source',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        feature: 'Checkout',
        name: 'line only',
        uri: 'features/checkout.feature',
        line: 14,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);

    const lines = annotationLines(
      formatCiAs(summary, 'github', detailsCiOptions()),
    );

    expect(lines).toEqual([
      '::error file=features/checkout.feature,line=6,col=3,title=Checkout%3A pays by card::Expected 200, got 500',
      '::notice file=features/checkout.feature,line=10,col=2,title=Skipped::Checkout: waits by webhook was skipped',
      '::error title=Checkout%3A no source::boom',
      '::error file=features/checkout.feature,line=14,title=Checkout%3A line only::boom',
      '::notice title=Tolkira::4 scenarios: 3 failed, 1 skipped, 0 unexecuted',
    ]);
  });

  it('emits no location properties for invalid or incomplete locations', () => {
    const summary = makeSummary([
      scenario({
        name: 'zero line',
        line: 0,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        name: 'fractional line',
        line: 6.5,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        name: 'empty uri',
        uri: '',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
      scenario({
        name: 'zero column',
        line: 6,
        column: 0,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);

    const lines = annotationLines(
      formatCiAs(summary, 'github', detailsCiOptions()),
    );

    expect(lines[0]).toBe('::error title=CI feature%3A zero line::boom');
    expect(lines[1]).toBe('::error title=CI feature%3A fractional line::boom');
    expect(lines[2]).toBe('::error title=CI feature%3A empty uri::boom');
    expect(lines[3]).toBe(
      '::error file=features/ci.feature,line=6,title=CI feature%3A zero column::boom',
    );
    for (const line of lines.slice(0, 3)) {
      expect(line).not.toMatch(/\bfile=|\bline=|\bcol=/);
    }
  });

  it('uses the de-homed display URI for file= and omits properties without --details', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'checkout.ndjson',
      messagesEnvelopes({
        uri: 'file:///home/alice/proj/features/checkout.feature',
        featureName: 'Checkout',
        scenarios: [
          {
            id: 'failed',
            name: 'pays by card',
            pickleLocation: { line: 6, column: 3 },
            attempts: [{ status: 'FAILED', message: 'Expected 200, got 500' }],
          },
          {
            id: 'skipped',
            name: 'waits by webhook',
            pickleLocation: { line: 10, column: 2 },
            attempts: [{ status: 'SKIPPED' }],
          },
        ],
      }),
    );

    const detailed = await cli([input, '--ci', 'github', '--details']);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stderr).toBe('');
    expect(detailed.stdout).toContain(
      '::error file=features/checkout.feature,line=6,col=3,title=Checkout%3A pays by card::Expected 200, got 500',
    );
    expect(detailed.stdout).toContain(
      '::notice file=features/checkout.feature,line=10,col=2,title=Skipped::Checkout: waits by webhook was skipped',
    );
    expect(detailed.stdout).not.toContain('/home/');
    expect(detailed.stdout).not.toContain('file://');
    expect(detailed.stdout).not.toContain(process.cwd());

    const plain = await cli([input, '--ci', 'github']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(plain.stdout).toContain(
      '::error title=Checkout%3A pays by card::Expected 200, got 500',
    );
    expect(plain.stdout).toContain(
      '::notice title=Skipped::Checkout: waits by webhook was skipped',
    );
    expect(plain.stdout).not.toMatch(/\bfile=|\bline=|\bcol=/);
  });

  it('keeps ordinary no-details GitHub bytes identical to 0.8.0', async () => {
    const run = await cli([
      fixturePath('legacy', 'failed.json'),
      '--ci',
      'github',
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      '::error title=Happy HTML reporting%3A Fred wants to see passing scenarios in the HTML report::Expected values to be strictly equal: -8 !== 0\n' +
        '::notice title=Tolkira::6 scenarios: 5 passed, 1 failed, 0 unexecuted\n',
    );
  });

  it('adds legacy line-only locations and invents no JUnit location', async () => {
    const legacy = await cli([
      fixturePath('legacy', 'failed.json'),
      '--ci',
      'github',
      '--details',
    ]);
    expect(legacy.code, legacy.stderr).toBe(0);
    expect(legacy.stdout).toContain(
      '::error file=features/happy.feature,line=11,title=Happy HTML reporting%3A Fred wants to see passing scenarios in the HTML report::',
    );
    expect(legacy.stdout).not.toMatch(/,col=/);

    const junitInput = fixturePath('junit', 'basic.xml');
    const junitPlain = await cli([junitInput, '--ci', 'github']);
    const junitDetails = await cli([junitInput, '--ci', 'github', '--details']);
    expect(junitPlain.code, junitPlain.stderr).toBe(0);
    expect(junitDetails.code, junitDetails.stderr).toBe(0);
    expect(junitDetails.stdout).toBe(junitPlain.stdout);
    expect(junitDetails.stdout).not.toMatch(/\bfile=|\bline=|\bcol=/);
  });

  it('keeps Azure location-less and byte-identical under --details', async () => {
    const input = fixturePath('messages', 'rules-backgrounds.ndjson');
    const plain = await cli([input, '--ci', 'azure']);
    const detailed = await cli([input, '--ci', 'azure', '--details']);

    expect(plain.code, plain.stderr).toBe(0);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stdout).toBe(plain.stdout);
    expect(detailed.stdout).not.toMatch(/\bfile=|\bline=|\bcol=/);
    expect(detailed.stdout).not.toContain('sourcepath');
  });

  it('sanitises hostile CLI input in both location-aware and location-less GitHub modes', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'hostile.ndjson',
      messagesEnvelopes({
        uri: 'features/hostile.feature',
        featureName: 'Checkout',
        scenarios: [
          {
            id: 'hostile',
            name: 'Evil\u001b[31m\n::error title=x::',
            pickleLocation: { line: 6, column: 2 },
            attempts: [
              {
                status: 'FAILED',
                message: 'boom\u001b]0;t\u0007\u202e\t\r\n\u2028next',
              },
            ],
          },
        ],
      }),
    );

    const plain = await cli([input, '--ci', 'github']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(plain.stdout).toBe(
      '::error title=Checkout%3A Evil%0A%3A%3Aerror title=x%3A%3A::boom%0A%0Anext\n' +
        '::notice title=Tolkira::1 scenarios: 1 failed, 0 unexecuted\n',
    );

    const detailed = await cli([input, '--ci', 'github', '--details']);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stderr).toBe('');
    expect(detailed.stdout).toBe(
      '::error file=features/hostile.feature,line=6,col=2,title=Checkout%3A Evil%0A%3A%3Aerror title=x%3A%3A::boom%0A%0Anext\n' +
        '::notice title=Tolkira::1 scenarios: 1 failed, 0 unexecuted\n',
    );
    for (const output of [plain.stdout, detailed.stdout]) {
      for (const control of ['\u001b', '\u0007', '\u202e', '\t', '\r']) {
        expect(output).not.toContain(control);
      }
    }
  });

  it('caps source-aware error annotations at 50 and keeps the exact totals', () => {
    const scenarios = Array.from({ length: 51 }, (_, index) =>
      scenario({
        name: `Fail ${String(index).padStart(2, '0')}`,
        uri: 'features/many.feature',
        line: index + 1,
        column: 2,
        status: 'failed',
        steps: [step({ status: 'failed', message: `boom ${index}` })],
      }),
    );
    const lines = annotationLines(
      formatCiAs(makeSummary(scenarios), 'github', detailsCiOptions()),
    );
    const errors = lines.filter((line) => line.startsWith('::error '));

    expect(errors).toHaveLength(50);
    expect(errors[0]).toContain(
      'file=features/many.feature,line=1,col=2,title=',
    );
    expect(errors[49]).toContain(
      'file=features/many.feature,line=50,col=2,title=',
    );
    expect(lines).toContain(
      '::notice title=Tolkira::1 more annotations omitted',
    );
    expect(lines.at(-1)).toBe(
      '::notice title=Tolkira::51 scenarios: 51 failed, 0 unexecuted',
    );
  });
});

describe('GitHub annotation escaping and sanitisation in all modes', () => {
  it('strips ANSI, OSC, bidi and controls before escaping properties and messages', () => {
    const feature = 'Feat: a,b%';
    const name =
      'line\u001b[31mred\u001b[0m\u001b]0;t\u0007\u202e\u2066\u0007\t\r\n\u2028\u2029\u0085\u007fend';
    const message =
      'boom\u001b[31mred\u001b[0m\u001b]0;t\u0007\u202e\u2066\u0000\u0007\t\u007f\u0080\u009b31m\r\n\u2028\u2029\u0085end%0A';
    const summary = makeSummary([
      scenario({
        feature,
        name,
        status: 'failed',
        steps: [step({ status: 'failed', message })],
      }),
    ]);

    const output = formatCiAs(summary, 'github');
    const lines = annotationLines(output);

    expect(lines).toEqual([
      '::error title=Feat%3A a%2Cb%25%3A linered%0D%0A%0A%0A%0Aend::boomred%0D%0A%0A%0A%0Aend%250A',
      '::notice title=Tolkira::1 scenarios: 1 failed, 0 unexecuted',
    ]);
    for (const control of [
      '\u001b',
      '\u0000',
      '\u0007',
      '\t',
      '\r',
      '\u007f',
      '\u0080',
      '\u009b',
      '\u202e',
      '\u2066',
      '\u2028',
      '\u2029',
      '\u0085',
    ]) {
      expect(output).not.toContain(control);
    }
  });

  it('escapes line separators in properties and messages as %0A', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'a\u2028b\u2029c\u0085d',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: 'w\u2028x\u2029y\u0085z',
          }),
        ],
      }),
    ]);

    const [line] = annotationLines(formatCiAs(summary, 'github'));

    expect(line).toBe('::error title=a%0Ab%0Ac%0Ad::w%0Ax%0Ay%0Az');
  });

  it('neutralises workflow command injection from line separators and newlines', () => {
    const summary = makeSummary([
      scenario({
        feature: 'CI feature',
        name: 'evil\u2028::error title=x::',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom\n::error title=y::' })],
      }),
    ]);

    const lines = annotationLines(formatCiAs(summary, 'github'));

    expect(lines).toEqual([
      '::error title=CI feature%3A evil%0A%3A%3Aerror title=x%3A%3A::boom%0A::error title=y::',
      '::notice title=Tolkira::1 scenarios: 1 failed, 0 unexecuted',
    ]);
    expect(lines.filter((line) => line.startsWith('::error '))).toHaveLength(1);
  });

  it('sanitises notice identities with the same control rules', () => {
    const summary = makeSummary([
      scenario({
        feature: 'Feat',
        name: 'skip\u001b[31m\u202e\t\r\n\u2028end',
        status: 'skipped',
      }),
    ]);

    expect(formatCiAs(summary, 'github')).toBe(
      '::notice title=Skipped::Feat: skip%0D%0A%0Aend was skipped\n' +
        '::notice title=Tolkira::1 scenarios: 1 skipped, 0 unexecuted\n',
    );
  });

  it('strips ST-terminated OSC and 8-bit C1 CSI sequences', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'safe\u001b]0;evil\u001b\\after',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: 'm\u009b31mred\u009c',
          }),
        ],
      }),
    ]);

    const [line] = annotationLines(formatCiAs(summary, 'github'));

    expect(line).toBe('::error title=safeafter::mred');
  });

  it('truncates sanitised title and message at their code-point limits', () => {
    const sanitizedTitle = `${'a'.repeat(100)}${'b'.repeat(100)}`;
    const overTitle = makeSummary([
      scenario({
        feature: '',
        name: `${'a'.repeat(100)}\u001b[31m${'b'.repeat(100)}tail`,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    const [overTitleLine] = annotationLines(formatCiAs(overTitle, 'github'));
    expect(overTitleLine).toBe(
      `::error title=${sanitizedTitle}[truncated]::boom`,
    );
    expect(overTitleLine).not.toContain('\u001b');

    const exactTitle = makeSummary([
      scenario({
        feature: '',
        name: `${'a'.repeat(100)}\u001b[31m${'b'.repeat(100)}`,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(annotationLines(formatCiAs(exactTitle, 'github'))[0]).toBe(
      `::error title=${sanitizedTitle}::boom`,
    );

    const overMessage = makeSummary([
      scenario({
        feature: '',
        name: 'Long message',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `\u001b[31m${'a'.repeat(4000)}tail`,
          }),
        ],
      }),
    ]);
    const [overMessageLine] = annotationLines(
      formatCiAs(overMessage, 'github'),
    );
    expect(overMessageLine).toBe(
      `::error title=Long message::${'a'.repeat(4000)}[truncated]`,
    );
    expect(overMessageLine).not.toContain('\u001b');

    const exactMessage = makeSummary([
      scenario({
        feature: '',
        name: 'Exact message',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `\u001b[31m${'a'.repeat(4000)}`,
          }),
        ],
      }),
    ]);
    expect(annotationLines(formatCiAs(exactMessage, 'github'))[0]).toBe(
      `::error title=Exact message::${'a'.repeat(4000)}`,
    );

    const surrogate = makeSummary([
      scenario({
        feature: '',
        name: 'Surrogate',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `${'a'.repeat(3999)}\u{1F600}tail`,
          }),
        ],
      }),
    ]);
    const [surrogateLine] = annotationLines(formatCiAs(surrogate, 'github'));
    expect(surrogateLine).toBe(
      `::error title=Surrogate::${'a'.repeat(3999)}\u{1F600}[truncated]`,
    );
    expect(hasLoneSurrogate(surrogateLine ?? '')).toBe(false);
  });

  it('sanitises and escapes file= and caps it at 200 code points', () => {
    const hostile = makeSummary([
      scenario({
        feature: '',
        name: 'Hostile file',
        uri: 'features/a:b,c%d\u001b[31m\u202e\u0007\r\ne\u2028f\u0085g%0A',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    const [hostileLine] = annotationLines(
      formatCiAs(hostile, 'github', detailsCiOptions()),
    );

    expect(hostileLine).toBe(
      '::error file=features/a%3Ab%2Cc%25d%0D%0Ae%0Af%0Ag%250A,line=6,col=3,title=Hostile file::boom',
    );
    expect(hostileLine).not.toMatch(
      // oxlint-disable-next-line no-control-regex -- annotation output must not carry controls
      /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u2028\u2029]/,
    );

    const longUri = `${'u'.repeat(199)}\u{1F600}tail`;
    const truncated = makeSummary([
      scenario({
        feature: '',
        name: 'Long file',
        uri: longUri,
        line: 6,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    const [truncatedLine] = annotationLines(
      formatCiAs(truncated, 'github', detailsCiOptions()),
    );
    expect(truncatedLine).toBe(
      `::error file=${'u'.repeat(199)}\u{1F600}[truncated],line=6,title=Long file::boom`,
    );
    expect(hasLoneSurrogate(truncatedLine ?? '')).toBe(false);

    const exactUri = 'v'.repeat(200);
    const exact = makeSummary([
      scenario({
        feature: '',
        name: 'Exact file',
        uri: exactUri,
        line: 6,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(
      annotationLines(formatCiAs(exact, 'github', detailsCiOptions()))[0],
    ).toBe(`::error file=${exactUri},line=6,title=Exact file::boom`);
  });
});
