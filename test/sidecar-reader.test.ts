import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { readBaseline } from '../src/baseline.js';
import { HISTORY_MAX_BYTES, readHistory } from '../src/history.js';
import {
  BASELINE_MAX_BYTES,
  baselineOfSize,
  cleanupTempDirs,
  makeTempDir,
  validBaseline,
  writeText,
} from './baseline-helpers.js';

afterEach(cleanupTempDirs);

// Symlinks are the only hostile shape Windows may refuse without Developer
// Mode or an elevated token. Probe the capability once and skip only that
// case, never the reader behaviour it guards.
function symlinkSupported(type: 'file' | 'dir'): boolean {
  const root = mkdtempSync(path.join(tmpdir(), 'tolkira-symlink-probe-'));
  try {
    const target = path.join(root, type === 'file' ? 'target.txt' : 'target');
    if (type === 'file') writeFileSync(target, 'x');
    else mkdirSync(target);
    symlinkSync(target, path.join(root, 'link'), type);
    return true;
  } catch {
    return false;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const FILE_SYMLINKS = symlinkSupported('file');
const DIR_SYMLINKS = symlinkSupported('dir');

function sidecar(runs: unknown[]): string {
  return JSON.stringify({ schemaVersion: 1, runs });
}

function source(name: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url)),
    'utf8',
  );
}

// The red pin: the shared leaf is the deliverable of the sidecar-reader
// change. Until src/sidecar.ts exists (the read below throws ENOENT) and
// both readers import it, exactly this test fails.
describe('the shared capped sidecar leaf', () => {
  it('exists and both sidecar readers import it', () => {
    expect(source('sidecar').length).toBeGreaterThan(0);
    expect(source('baseline'), 'baseline.ts imports ./sidecar.js').toMatch(
      /['"]\.\/sidecar\.js['"]/,
    );
    expect(source('history'), 'history.ts imports ./sidecar.js').toMatch(
      /['"]\.\/sidecar\.js['"]/,
    );
  });
});

describe('readBaseline over hostile sidecar shapes', () => {
  it('rejects a missing file, naming it', async () => {
    const file = path.join(await makeTempDir(), 'absent-baseline.json');

    await expect(readBaseline(file)).rejects.toThrow(
      /Cannot read baseline .*absent-baseline\.json: ENOENT: no such file or directory, stat '.*absent-baseline\.json'/,
    );
  });

  it('rejects a directory as not a regular file', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'baseline-directory');
    await mkdir(target);

    await expect(readBaseline(target)).rejects.toThrow(
      /Invalid baseline .*baseline-directory: not a regular file/,
    );
  });

  it.skipIf(!DIR_SYMLINKS)(
    'rejects a symlink to a directory, naming the link',
    async () => {
      const dir = await makeTempDir();
      const target = path.join(dir, 'target-directory');
      const link = path.join(dir, 'baseline-link');
      await mkdir(target);
      await symlink(target, link, 'dir');

      await expect(readBaseline(link)).rejects.toThrow(
        /Invalid baseline .*baseline-link: not a regular file/,
      );
    },
  );

  it.skipIf(!FILE_SYMLINKS)('reads a symlink to a regular file', async () => {
    const dir = await makeTempDir();
    const target = await writeText(
      dir,
      'real-baseline.json',
      JSON.stringify(validBaseline()),
    );
    const link = path.join(dir, 'baseline-link.json');
    await symlink(target, link, 'file');

    await expect(readBaseline(link)).resolves.toEqual(validBaseline());
  });

  it('rejects a file one byte over the cap', async () => {
    const file = await writeText(
      await makeTempDir(),
      'over-cap.json',
      baselineOfSize(BASELINE_MAX_BYTES + 1),
    );

    await expect(readBaseline(file)).rejects.toThrow(
      /Invalid baseline .*over-cap\.json: file is larger than 10485760 bytes \(10 MiB\)/,
    );
  });

  it('strips exactly one leading BOM and parses', async () => {
    const file = await writeText(
      await makeTempDir(),
      'bom-baseline.json',
      `\uFEFF${JSON.stringify(validBaseline())}`,
    );

    await expect(readBaseline(file)).resolves.toEqual(validBaseline());
  });

  it('rejects bytes that are not valid UTF-8', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'invalid-utf8.json');
    await writeFile(file, Buffer.from([0x7b, 0xff, 0xfe, 0x7d]));

    await expect(readBaseline(file)).rejects.toThrow(
      /Invalid baseline .*invalid-utf8\.json: not valid UTF-8/,
    );
  });
});

describe('readHistory over hostile sidecar shapes', () => {
  it('resolves an empty history for a missing file', async () => {
    const file = path.join(await makeTempDir(), 'absent-history.json');

    await expect(readHistory(file)).resolves.toEqual([]);
  });

  it('rejects a directory as not a regular file', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'history-directory');
    await mkdir(target);

    await expect(readHistory(target)).rejects.toThrow(
      /Invalid history file .*history-directory: not a regular file/,
    );
  });

  it.skipIf(!DIR_SYMLINKS)(
    'rejects a symlink to a directory, naming the link',
    async () => {
      const dir = await makeTempDir();
      const target = path.join(dir, 'target-directory');
      const link = path.join(dir, 'history-link');
      await mkdir(target);
      await symlink(target, link, 'dir');

      await expect(readHistory(link)).rejects.toThrow(
        /Invalid history file .*history-link: not a regular file/,
      );
    },
  );

  it.skipIf(!FILE_SYMLINKS)('reads a symlink to a regular file', async () => {
    const dir = await makeTempDir();
    const target = await writeText(dir, 'real-history.json', sidecar([]));
    const link = path.join(dir, 'history-link.json');
    await symlink(target, link, 'file');

    await expect(readHistory(link)).resolves.toEqual([]);
  });

  it('rejects a file above the cap without touching it', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'oversized.json');
    await writeFile(
      file,
      JSON.stringify({
        schemaVersion: 1,
        runs: [],
        padding: 'x'.repeat(HISTORY_MAX_BYTES + 1),
      }),
      'utf8',
    );
    const before = await readFile(file, 'utf8');

    await expect(readHistory(file)).rejects.toThrow(
      /Invalid history file .*oversized\.json: file is larger than 1048576 bytes$/,
    );
    await expect(readFile(file, 'utf8')).resolves.toBe(before);
  });

  it('strips exactly one leading BOM and parses', async () => {
    const dir = await makeTempDir();
    const clean = await writeText(dir, 'clean-history.json', sidecar([]));
    const bom = await writeText(
      dir,
      'bom-history.json',
      `\uFEFF${sidecar([])}`,
    );

    await expect(readHistory(bom)).resolves.toEqual(await readHistory(clean));
  });

  it('resolves an invalid byte inside a JSON string value', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'lossy.json');
    await writeFile(
      file,
      // The lossy decode reads the byte as U+FFFD inside the ignored value,
      // where the strict baseline reader would reject the same bytes.
      Buffer.concat([
        Buffer.from('{"schemaVersion":1,"runs":[],"pad":"'),
        Buffer.from([0xff]),
        Buffer.from('"}'),
      ]),
    );

    await expect(readHistory(file)).resolves.toEqual([]);
  });

  it('rejects a structural invalid byte as not valid JSON', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'structural.json');
    await writeFile(
      file,
      Buffer.concat([
        Buffer.from([0xff]),
        Buffer.from('{"schemaVersion":1,"runs":[]}'),
      ]),
    );

    await expect(readHistory(file)).rejects.toThrow(
      /Invalid history file .*structural\.json: not valid JSON/,
    );
  });
});
