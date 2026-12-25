import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { generate } from '../../src/compat/cucumber-html-reporter.js';
import { oneLine } from '../../src/text.js';
import {
  CLI_HINT,
  attachmentWarning,
  writeAttachmentReport,
} from '../helpers/attachments.js';

const legacy = fileURLToPath(
  new URL('../fixtures/legacy/happy.json', import.meta.url),
);

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-compat-roots-'): Promise<string> {
  const created = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(created);
  return realpath(created);
}

async function failed(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error;
  }
  throw new Error('expected the promise to reject');
}

async function exists(file: string): Promise<boolean> {
  try {
    await readFile(file);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

describe('compat attachmentRoots', () => {
  it('handles attachmentRoots without an ignored-option warning and keeps legacy bytes unchanged', async () => {
    const dir = await tempDir();
    const allowed = path.join(dir, 'allowed');
    await mkdir(allowed);
    const plainOutput = path.join(dir, 'plain.html');
    const rootedOutput = path.join(dir, 'rooted.html');

    const plain = await generate({ jsonFile: legacy, output: plainOutput });
    const rooted = await generate({
      jsonFile: legacy,
      output: rootedOutput,
      attachmentRoots: [allowed],
    });

    expect(plain.warnings).toEqual([]);
    expect(rooted.warnings).toEqual([]);
    expect(rooted.warnings.join('\n')).not.toContain('attachmentRoots');
    await expect(readFile(rootedOutput, 'utf8')).resolves.toBe(
      await readFile(plainOutput, 'utf8'),
    );
    expect(rooted.summary.schemaVersion).toBe(2);
  });

  it('keeps legacy jsonDir report and sidecar bytes unchanged with a valid root', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'input');
    const outA = path.join(dir, 'out-a');
    const outB = path.join(dir, 'out-b');
    const allowed = path.join(dir, 'allowed');
    await mkdir(input);
    await mkdir(outA);
    await mkdir(outB);
    await mkdir(allowed);
    await copyFile(legacy, path.join(input, 'report.json'));
    const outputA = path.join(outA, 'report.html');
    const outputB = path.join(outB, 'report.html');

    const plain = await generate({ jsonDir: input, output: outputA });
    const rooted = await generate({
      jsonDir: input,
      output: outputB,
      attachmentRoots: [allowed],
    });

    expect(plain.warnings).toEqual([]);
    expect(rooted.warnings).toEqual([]);
    await expect(readFile(outputB, 'utf8')).resolves.toBe(
      await readFile(outputA, 'utf8'),
    );
    await expect(readFile(`${outputB}.json`, 'utf8')).resolves.toBe(
      await readFile(`${outputA}.json`, 'utf8'),
    );
  });

  it('forwards attachmentRoots to Playwright path resolution through jsonFile', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'compat allowed content',
      'utf8',
    );
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'compat local secret',
      'utf8',
    );
    const input = await writeAttachmentReport(inputDir, [
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
    ]);
    const output = path.join(base, 'report.html');

    const result = await generate({
      jsonFile: input,
      output,
      attachmentRoots: [allowed],
    });

    expect(result.summary.attachments.total).toBe(1);
    expect(result.summary.scenarios[0]?.attachments).toBe(1);
    expect(result.warnings).toEqual([`${attachmentWarning(1)} ${CLI_HINT}`]);
    expect(result.warnings.join('\n')).not.toContain('attachmentRoots');
    const html = await readFile(output, 'utf8');
    expect(html).toContain('compat allowed content');
    expect(html).not.toContain('compat local secret');
    expect(html).not.toContain(allowed);
  });

  it('denies Playwright path attachments with an empty array while keeping inline bodies', async () => {
    const dir = await tempDir();
    await mkdir(path.join(dir, 'allowed'));
    await writeFile(
      path.join(dir, 'local.txt'),
      'compat path must be denied',
      'utf8',
    );
    const input = await writeAttachmentReport(dir, [
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
      {
        name: 'inline',
        contentType: 'text/plain',
        body: Buffer.from('compat inline body', 'utf8').toString('base64'),
      },
    ]);
    const output = path.join(dir, 'report.html');

    const result = await generate({
      jsonFile: input,
      output,
      attachmentRoots: [],
    });

    expect(result.summary.attachments.total).toBe(1);
    expect(result.summary.scenarios[0]?.attachments).toBe(1);
    expect(result.warnings).toEqual([`${attachmentWarning(1)} ${CLI_HINT}`]);
    const html = await readFile(output, 'utf8');
    expect(html).toContain('compat inline body');
    expect(html).not.toContain('compat path must be denied');

    const plainOutput = path.join(dir, 'plain.html');
    const emptyOutput = path.join(dir, 'empty.html');
    const plain = await generate({ jsonFile: legacy, output: plainOutput });
    const empty = await generate({
      jsonFile: legacy,
      output: emptyOutput,
      attachmentRoots: [],
    });
    expect(plain.warnings).toEqual([]);
    expect(empty.warnings).toEqual([]);
    await expect(readFile(emptyOutput, 'utf8')).resolves.toBe(
      await readFile(plainOutput, 'utf8'),
    );
  });

  it('fails closed on invalid attachmentRoots before reading input or planning a sidecar', async () => {
    const dir = await tempDir();
    const missingInput = path.join(dir, 'missing-input.json');
    const file = path.join(dir, 'not-a-dir.txt');
    await writeFile(file, 'file', 'utf8');
    const invalidValues: unknown[] = [
      'not-an-array',
      [42],
      [''],
      [null],
      [path.join(dir, 'missing-root')],
      [file],
    ];

    for (const [index, value] of invalidValues.entries()) {
      const output = path.join(dir, `invalid-${index}.html`);
      const error = await failed(
        generate({
          jsonFile: missingInput,
          output,
          attachmentRoots: value as string[],
        }),
      );
      expect(error.message, JSON.stringify(value)).toMatch(/attachmentRoots/);
      expect(error.message, JSON.stringify(value)).not.toContain('ENOENT');
      await expect(exists(output), JSON.stringify(value)).resolves.toBe(false);
    }

    const jsonDir = path.join(dir, 'bad-dir');
    await mkdir(jsonDir);
    await writeFile(path.join(jsonDir, 'bad.json'), '{not json', 'utf8');
    const sidecarOutput = path.join(dir, 'sidecar.html');
    const sidecarError = await failed(
      generate({
        jsonDir,
        output: sidecarOutput,
        attachmentRoots: [''],
      }),
    );
    expect(sidecarError.message).toMatch(/attachmentRoots/);
    expect(sidecarError.message).not.toContain('not a legacy feature array');
    await expect(exists(sidecarOutput)).resolves.toBe(false);
    await expect(exists(`${sidecarOutput}.json`)).resolves.toBe(false);

    const input = path.join(dir, 'input.json');
    await copyFile(legacy, input);
    const before = await readFile(input, 'utf8');
    const overwriteError = await failed(
      generate({
        jsonFile: input,
        output: input,
        attachmentRoots: [path.join(dir, 'missing-root')],
      }),
    );
    expect(overwriteError.message).toMatch(/attachmentRoots/);
    expect(overwriteError.message).not.toContain('must not overwrite');
    await expect(readFile(input, 'utf8')).resolves.toBe(before);

    const existingOutput = path.join(dir, 'existing.html');
    await writeFile(existingOutput, 'keep me', 'utf8');
    const keptError = await failed(
      generate({
        jsonFile: legacy,
        output: existingOutput,
        attachmentRoots: [''],
      }),
    );
    expect(keptError.message).toMatch(/attachmentRoots/);
    await expect(readFile(existingOutput, 'utf8')).resolves.toBe('keep me');
    await expect(exists(`${existingOutput}.json`)).resolves.toBe(false);
  });

  it('emits invalid attachmentRoots values one-lined in the compat error', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'report.html');
    const bad = path.join(dir, 'line one\nline two\u001b[31m');

    const error = await failed(
      generate({
        jsonFile: path.join(dir, 'missing-input.json'),
        output,
        attachmentRoots: [bad],
      }),
    );

    expect(error.message).toMatch(/attachmentRoots/);
    expect(error.message).toContain(oneLine(bad));
    expect(error.message).not.toContain('\n');
    expect(error.message).not.toContain('\u001b');
    await expect(exists(output)).resolves.toBe(false);
  });

  it('passes an invalid attachmentRoots error to the compat callback', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'callback.html');

    const error = await new Promise<Error | null | undefined>((resolve) => {
      void generate(
        {
          jsonFile: legacy,
          output,
          attachmentRoots: [''],
        },
        (callbackError) => resolve(callbackError),
      );
    });

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toMatch(/attachmentRoots/);
    await expect(exists(output)).resolves.toBe(false);
  });

  it('treats a runtime undefined attachmentRoots as absent', async () => {
    const dir = await tempDir();
    const plainOutput = path.join(dir, 'plain.html');
    const undefinedOutput = path.join(dir, 'undefined.html');

    const plain = await generate({ jsonFile: legacy, output: plainOutput });
    const undefinedRoots = await generate({
      jsonFile: legacy,
      output: undefinedOutput,
      attachmentRoots: undefined as unknown as string[],
    });

    expect(undefinedRoots.warnings).toEqual(plain.warnings);
    await expect(readFile(undefinedOutput, 'utf8')).resolves.toBe(
      await readFile(plainOutput, 'utf8'),
    );
  });

  it('keeps existing ignored-option warnings unchanged without attachmentRoots', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'plain.html');

    const plain = await generate({
      jsonFile: legacy,
      output,
      theme: 'bootstrap',
    });

    expect(plain.warnings).toEqual([
      'theme: ignored; Tolkira uses its own theme',
    ]);
    expect(plain.warnings.join('\n')).not.toContain('attachmentRoots');
  });

  it('does not add an ignored-option warning for a valid attachmentRoots', async () => {
    const dir = await tempDir();
    const allowed = path.join(dir, 'allowed');
    await mkdir(allowed);
    const plainOutput = path.join(dir, 'plain.html');
    const rootedOutput = path.join(dir, 'rooted.html');

    const plain = await generate({
      jsonFile: legacy,
      output: plainOutput,
      theme: 'bootstrap',
    });
    const rooted = await generate({
      jsonFile: legacy,
      output: rootedOutput,
      theme: 'bootstrap',
      attachmentRoots: [allowed],
    });

    expect(rooted.warnings).toEqual(plain.warnings);
  });
});
