import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  open,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { generate } from '../src/compat/cucumber-html-reporter.js';

const legacy = fileURLToPath(
  new URL('./fixtures/legacy/happy.json', import.meta.url),
);

const hookOnly = fileURLToPath(
  new URL('./fixtures/legacy/hook-only-failure.json', import.meta.url),
);

const DIRECTORY_LINK_TYPE = process.platform === 'win32' ? 'junction' : 'dir';

// Probe the host capability once; the Windows split is pinned by the CLI and
// path-identity rows, so this row skips visibly there and when links fail.
function directoryLinksSupported(): boolean {
  const root = mkdtempSync(path.join(tmpdir(), 'tolkira-compat-probe-'));
  try {
    const target = path.join(root, 'target');
    mkdirSync(target);
    symlinkSync(target, path.join(root, 'link'), DIRECTORY_LINK_TYPE);
    return true;
  } catch {
    return false;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const DIRECTORY_LINKS = directoryLinksSupported();

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-compat-'));
  tempDirs.push(dir);
  return dir;
}

describe('cucumber-html-reporter compat', () => {
  it('keeps legacy hooks in the compat report and summary', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'hooks.html');
    const result = await generate({ jsonFile: legacy, output });
    const html = await readFile(output, 'utf8');

    expect(html).toContain('class="hook"');
    expect(html).toContain('Before');
    expect(result.summary.schemaVersion).toBe(2);
    expect(result.summary.counts.steps.total).toBe(30);
  });

  it('counts an element whose only result is a failed before hook', async () => {
    // The fixture's before hook deliberately has no embeddings: 7.2.1 drops such a hook.
    const dir = await tempDir();
    const output = path.join(dir, 'hook-only.html');
    const result = await generate({ jsonFile: hookOnly, output });

    expect(result.summary.counts.scenarios).toMatchObject({
      total: 3,
      passed: 2,
      failed: 1,
    });
    await expect(readFile(output, 'utf8')).resolves.toContain(
      'fails in the before hook',
    );
  });

  it('maps the old options and warns about ignored ones', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'nested', 'report.html');

    const result = await generate({
      jsonFile: legacy,
      output,
      brandTitle: 'Compat report',
      metadata: { Browser: 'Chrome', Build: 42 },
      theme: 'bootstrap',
      storeScreenshots: true,
      launchReport: true,
    });

    const html = await readFile(output, 'utf8');
    expect(html).toContain('<title>Compat report</title>');
    expect(html).toContain('Happy HTML reporting');
    expect(html).toContain('Browser');
    expect(html).toContain('Chrome');
    expect(html).toContain('Build');
    expect(html).toContain('42');
    expect(result.summary.counts.scenarios.total).toBe(6);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('theme:'),
        expect.stringContaining('storeScreenshots:'),
        expect.stringContaining('launchReport:'),
      ]),
    );
  });

  it('scans jsonDir recursively and skips bad files on request', async () => {
    const dir = await tempDir();
    const nested = path.join(dir, 'nested', 'deeper');
    await mkdir(nested, { recursive: true });
    await copyFile(legacy, path.join(nested, 'happy.json'));
    await writeFile(path.join(dir, 'bad.json'), '{not json', 'utf8');
    const output = path.join(dir, 'report.html');

    const result = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
    });

    const html = await readFile(output, 'utf8');
    expect(html).toContain('Happy HTML reporting');
    expect(result.warnings.some((line) => line.includes('bad.json'))).toBe(
      true,
    );
  });

  it('skips a non-feature JSON array in a directory on request', async () => {
    const dir = await tempDir();
    await copyFile(legacy, path.join(dir, 'happy.json'));
    await writeFile(path.join(dir, 'numbers.json'), '[1,2,3]', 'utf8');
    const output = path.join(dir, 'report.html');

    const result = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
    });

    expect(result.warnings.some((line) => line.includes('numbers.json'))).toBe(
      true,
    );
    await expect(readFile(output, 'utf8')).resolves.toContain(
      'Happy HTML reporting',
    );
    const sidecar = JSON.parse(
      await readFile(`${output}.json`, 'utf8'),
    ) as unknown[];
    expect(JSON.stringify(sidecar)).not.toContain('numbers.json');
  });

  it('skips an array of non-feature objects on request and fails without it', async () => {
    const dir = await tempDir();
    await copyFile(legacy, path.join(dir, 'happy.json'));
    const bad = path.join(dir, 'objects.json');
    await writeFile(
      bad,
      JSON.stringify([{ name: 'not a legacy feature', elements: 'no' }]),
      'utf8',
    );
    const output = path.join(dir, 'report.html');

    await expect(generate({ jsonDir: dir, output })).rejects.toThrow(
      `compat: ${bad} is not a legacy feature array`,
    );
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });

    const result = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
    });

    expect(result.warnings.some((line) => line.includes('objects.json'))).toBe(
      true,
    );
    await expect(readFile(output, 'utf8')).resolves.toContain(
      'Happy HTML reporting',
    );
    const sidecar = JSON.parse(
      await readFile(`${output}.json`, 'utf8'),
    ) as unknown[];
    expect(JSON.stringify(sidecar)).not.toContain('not a legacy feature');
  });

  it('moves from a skipped bad file to a valid merged report', async () => {
    const dir = await tempDir();
    await copyFile(legacy, path.join(dir, 'happy.json'));
    const bad = path.join(dir, 'bad.json');
    await writeFile(bad, '[1,2,3]', 'utf8');
    const output = path.join(dir, 'report.html');

    const first = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
    });
    expect(first.warnings.some((line) => line.includes('bad.json'))).toBe(true);
    expect(
      (JSON.parse(await readFile(`${output}.json`, 'utf8')) as unknown[])
        .length,
    ).toBe(1);

    await writeFile(
      bad,
      JSON.stringify([
        {
          uri: 'features/repaired.feature',
          name: 'Repaired',
          elements: [],
        },
      ]),
      'utf8',
    );

    const second = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
    });
    expect(second.warnings.some((line) => line.includes('bad.json'))).toBe(
      false,
    );
    const merged = JSON.parse(
      await readFile(`${output}.json`, 'utf8'),
    ) as Array<{ uri: string }>;
    expect(merged.map((feature) => feature.uri).sort()).toEqual([
      'features/happy.feature',
      'features/repaired.feature',
    ]);
  });

  it('uses jsonFile when jsonDir is also set', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'report.html');

    const result = await generate({
      jsonFile: legacy,
      jsonDir: dir,
      output,
    });

    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('jsonFile and jsonDir are both set'),
      ]),
    );
    await expect(readFile(output, 'utf8')).resolves.toContain(
      'Happy HTML reporting',
    );
  });

  it('refuses to overwrite the jsonFile input', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'same.json');
    await copyFile(legacy, input);
    const before = await readFile(input, 'utf8');

    await expect(generate({ jsonFile: input, output: input })).rejects.toThrow(
      'must not overwrite an input file',
    );
    await expect(readFile(input, 'utf8')).resolves.toBe(before);
  });

  it('refuses to overwrite a file inside jsonDir', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'report.json');
    await copyFile(legacy, input);
    const before = await readFile(input, 'utf8');

    await expect(generate({ jsonDir: dir, output: input })).rejects.toThrow(
      'must not overwrite an input file',
    );
    await expect(readFile(input, 'utf8')).resolves.toBe(before);
  });

  it('skips a JSON file above the size cap before reading it', async () => {
    const dir = await tempDir();
    await copyFile(legacy, path.join(dir, 'happy.json'));
    const huge = path.join(dir, 'huge.json');
    const handle = await open(huge, 'w');
    await handle.truncate(100 * 1024 * 1024 + 1);
    await handle.close();

    const result = await generate({
      jsonDir: dir,
      output: path.join(dir, 'report.html'),
      ignoreBadJsonFile: true,
    });

    expect(result.warnings.some((line) => line.includes('huge.json'))).toBe(
      true,
    );
    await expect(
      readFile(path.join(dir, 'report.html'), 'utf8'),
    ).resolves.toContain('Happy HTML reporting');
  });

  it('enforces the total input cap before reading every file', async () => {
    const dir = await tempDir();
    for (const name of ['first.json', 'second.json']) {
      const handle = await open(path.join(dir, name), 'w');
      await handle.truncate(60 * 1024 * 1024);
      await handle.close();
    }

    await expect(
      generate({
        jsonDir: dir,
        output: path.join(dir, 'report.html'),
        ignoreBadJsonFile: true,
      }),
    ).rejects.toThrow('Inputs exceed 100 MB in total.');
  });

  it('keeps the callback signature', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'callback.html');

    await new Promise<void>((resolve, reject) => {
      void generate({ jsonFile: legacy, output }, (error) => {
        try {
          expect(error).toBeNull();
          resolve();
        } catch (assertion) {
          reject(assertion);
        }
      });
    });

    await expect(readFile(output, 'utf8')).resolves.toContain(
      'Happy HTML reporting',
    );
  });

  it('passes errors to the callback', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'missing.html');

    await new Promise<void>((resolve, reject) => {
      // Intentionally ignore the returned promise: the callback owns errors.
      void generate({ output }, (error) => {
        try {
          expect(error).toBeInstanceOf(Error);
          resolve();
        } catch (assertion) {
          reject(assertion);
        }
      });
    });
  });

  it('warns once about a baseline key and ignores it', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'baseline-key.html');

    const result = await generate({
      jsonFile: legacy,
      output,
      baseline: { schemaVersion: 2 },
    });

    expect(
      result.warnings.filter((line) => line.startsWith('baseline:')),
    ).toHaveLength(1);
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('baseline:')]),
    );
    await expect(readFile(output, 'utf8')).resolves.toContain(
      'Happy HTML reporting',
    );
  });

  it('warns on unsupported metadata values', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'metadata.html');

    const result = await generate({
      jsonFile: legacy,
      output,
      metadata: { Browser: 'Chrome', Nested: { a: 1 } },
    });

    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('metadata.Nested')]),
    );
  });

  it.skipIf(process.platform === 'win32' || !DIRECTORY_LINKS)(
    'rejects an output at the POSIX alias/.. spelling over a legacy input',
    async () => {
      const dir = await tempDir();
      const real = path.join(dir, 'real');
      await mkdir(path.join(real, 'sub'), { recursive: true });
      const input = path.join(real, 'report.json');
      await copyFile(legacy, input);
      const before = await readFile(input, 'utf8');
      const alias = path.join(dir, 'alias');
      await symlink(path.join(real, 'sub'), alias, DIRECTORY_LINK_TYPE);
      const output = `${alias}${path.sep}..${path.sep}report.json`;

      await expect(generate({ jsonFile: input, output })).rejects.toThrow(
        'compat: output must not overwrite an input file',
      );
      await expect(readFile(input, 'utf8')).resolves.toBe(before);
    },
  );
});
