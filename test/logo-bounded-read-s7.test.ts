import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { readLogo } from '../src/cli/logo.js';
import { renderReport } from '../src/index.js';
import { legacyFixture } from './fixtures.js';
import { runReadLogoInChild } from './logo-child.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]);
const GIF = Buffer.from('GIF89a', 'latin1');
const WEBP = Buffer.from('RIFF\x04\x00\x00\x00WEBP', 'latin1');
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>',
  'utf8',
);

const VALID_LOGOS = [
  { extension: 'png', bytes: PNG, mime: 'image/png' },
  { extension: 'jpg', bytes: JPEG, mime: 'image/jpeg' },
  { extension: 'jpeg', bytes: JPEG, mime: 'image/jpeg' },
  { extension: 'gif', bytes: GIF, mime: 'image/gif' },
  { extension: 'webp', bytes: WEBP, mime: 'image/webp' },
  { extension: 'svg', bytes: SVG, mime: 'image/svg+xml' },
];

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-logo-s7-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

async function writeLogo(
  dir: string,
  name: string,
  bytes: Uint8Array,
): Promise<string> {
  const file = path.join(dir, name);
  await writeFile(file, bytes);
  return file;
}

function dataUri(mime: string, bytes: Uint8Array): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

function paddedPng(size: number): Buffer {
  const bytes = Buffer.alloc(size);
  PNG.copy(bytes);
  return bytes;
}

function symlinkSupported(type: 'file' | 'dir'): boolean {
  const root = mkdtempSync(path.join(tmpdir(), 'tolkira-logo-probe-'));
  try {
    const target = path.join(root, type === 'file' ? 'target.png' : 'target');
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

describe('readLogo bounded real-file behavior', () => {
  it.each(VALID_LOGOS)(
    'returns the unchanged $mime data URI for a valid .$extension logo',
    async ({ extension, bytes, mime }) => {
      const dir = await tempDir();
      const file = await writeLogo(dir, `logo.${extension}`, bytes);

      await expect(readLogo(file)).resolves.toBe(dataUri(mime, bytes));
    },
  );

  it('keeps report HTML bytes unchanged for a valid logo', async () => {
    const dir = await tempDir();
    const file = await writeLogo(dir, 'logo.png', PNG);
    const html = await renderReport(legacyFixture('happy.json'), {
      title: 'Logo fixture',
      logo: await readLogo(file),
    });

    expect(createHash('sha256').update(html, 'utf8').digest('hex')).toBe(
      'fdd6b83cde7bd3b8c6035e64aa367ef5b2211110e5e1532c430e07ecd3af6d79',
    );
  });

  it('accepts a valid logo of exactly 2 MB with an unchanged data URI', async () => {
    const dir = await tempDir();
    const bytes = paddedPng(MAX_LOGO_BYTES);
    const file = await writeLogo(dir, 'limit.png', bytes);

    await expect(readLogo(file)).resolves.toBe(dataUri('image/png', bytes));
  });

  it.each([
    ['one byte over 2 MB', MAX_LOGO_BYTES + 1],
    ['far over 2 MB', MAX_LOGO_BYTES + 4096],
  ])('rejects a valid logo %s with the size error', async (_label, size) => {
    const dir = await tempDir();
    const file = await writeLogo(dir, 'over.png', paddedPng(size));

    await expect(readLogo(file)).rejects.toThrow(
      /^Logo is larger than 2 MB\.$/,
    );
  });

  it.each(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'])(
    'rejects .%s content with the wrong magic bytes',
    async (extension) => {
      const dir = await tempDir();
      const file = await writeLogo(
        dir,
        `logo.${extension}`,
        Buffer.from('not an image', 'utf8'),
      );

      await expect(readLogo(file)).rejects.toThrow(
        `Logo content does not match the ".${extension}" extension.`,
      );
    },
  );

  it('rejects an unsupported extension before opening the file', async () => {
    const dir = await tempDir();
    const file = await writeLogo(
      dir,
      'logo.txt',
      Buffer.from('not an image', 'utf8'),
    );

    await expect(readLogo(file)).rejects.toThrow(
      'Unsupported logo type ".txt". Use PNG, JPEG, GIF, WebP or SVG.',
    );
  });

  it('rejects a missing logo cleanly with ENOENT naming the path', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'missing.png');
    const error = await readLogo(file).then(
      () => undefined,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain('ENOENT');
    expect(message).toContain(file);
    expect((error as NodeJS.ErrnoException).code).toBe('ENOENT');
  });

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    'rejects an unreadable logo cleanly',
    async () => {
      const dir = await tempDir();
      const file = await writeLogo(dir, 'locked.png', PNG);
      await chmod(file, 0o000);
      try {
        await expect(readLogo(file)).rejects.toThrow(/EACCES|EPERM/);
      } finally {
        await chmod(file, 0o600);
      }
    },
  );

  it('rejects a directory logo as not a regular file', async () => {
    const dir = await tempDir();
    const target = path.join(dir, 'logo.png');
    await mkdir(target);

    await expect(readLogo(target)).rejects.toThrow(
      /^Logo is not a regular file\.$/,
    );
  });

  it.skipIf(process.platform === 'win32')(
    'rejects a POSIX FIFO without blocking or reading it',
    async () => {
      const dir = await tempDir();
      const fifo = path.join(dir, 'logo.png');
      execFileSync('mkfifo', [fifo]);

      const result = await runReadLogoInChild(fifo, 2000);

      expect(result.timedOut, `child timed out; stderr=${result.stderr}`).toBe(
        false,
      );
      expect(result.status).toBe(0);
      expect(result.outcome).toMatchObject({
        ok: false,
        message: 'Logo is not a regular file.',
      });
      expect(result.elapsedMs).toBeLessThan(2000);
    },
    10_000,
  );

  it.skipIf(process.platform === 'win32')(
    'rejects a POSIX device node opened through a .png symlink',
    async () => {
      const dir = await tempDir();
      const link = path.join(dir, 'logo.png');
      await symlink('/dev/null', link, 'file');

      await expect(readLogo(link)).rejects.toThrow(
        /^Logo is not a regular file\.$/,
      );
    },
  );

  it.skipIf(process.platform === 'win32' && !FILE_SYMLINKS)(
    'reads a leaf symlink to a regular logo through the opened handle',
    async () => {
      const dir = await tempDir();
      const target = await writeLogo(dir, 'target.png', PNG);
      const link = path.join(dir, 'logo.png');
      await symlink(target, link, 'file');

      await expect(readLogo(link)).resolves.toBe(dataUri('image/png', PNG));
    },
  );

  it.skipIf(process.platform === 'win32')(
    'fails closed with a clean OS error for a POSIX socket logo',
    async () => {
      const dir = await tempDir('tolkira-logo-sock-');
      const socketPath = path.join(dir, 'logo.png');
      const server = createServer();
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(socketPath, () => {
          resolve();
        });
      });
      try {
        const error = await readLogo(socketPath).then(
          () => undefined,
          (reason: unknown) => reason,
        );
        expect(error).toBeInstanceOf(Error);
        expect((error as NodeJS.ErrnoException).code).toMatch(/^E[A-Z]+$/);

        let stdout = '';
        let stderr = '';
        const output = path.join(dir, 'report.html');
        const code = await runCli(
          [legacyFixture('happy.json'), '--out', output, '--logo', socketPath],
          {
            stdout: (text) => {
              stdout += text;
            },
            stderr: (text) => {
              stderr += text;
            },
          },
        );
        expect(code, stderr).toBe(2);
        expect(stdout).toBe('');
        expect(stderr).not.toContain('Logo is not a regular file.');
        expect(stderr).toContain(socketPath);
        await expect(readFile(output, 'utf8')).rejects.toMatchObject({
          code: 'ENOENT',
        });
      } finally {
        await new Promise<void>((resolve) => {
          server.close(() => {
            resolve();
          });
        });
      }
    },
  );

  it.skipIf(process.platform === 'win32')(
    'rejects a symlink swapped to a directory before open as not a regular file',
    async () => {
      const dir = await tempDir();
      const valid = await writeLogo(dir, 'target.png', PNG);
      const link = path.join(dir, 'logo.png');
      await symlink(valid, link, 'file');
      const replacement = path.join(dir, 'replacement-dir');
      await mkdir(replacement);
      await unlink(link);
      await symlink(replacement, link, 'dir');

      await expect(readLogo(link)).rejects.toThrow(
        /^Logo is not a regular file\.$/,
      );
    },
  );

  it('closes handles across repeated validation failures so the files can be removed', async () => {
    const dir = await tempDir();
    const bad = await writeLogo(
      dir,
      'bad.png',
      Buffer.from('not an image', 'utf8'),
    );
    const big = await writeLogo(dir, 'big.png', paddedPng(MAX_LOGO_BYTES + 1));

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await expect(readLogo(bad)).rejects.toThrow(
        'Logo content does not match the ".png" extension.',
      );
      await expect(readLogo(big)).rejects.toThrow('Logo is larger than 2 MB.');
    }

    await expect(rm(bad)).resolves.toBeUndefined();
    await expect(rm(big)).resolves.toBeUndefined();
  });
});
