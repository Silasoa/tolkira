import type { Stats } from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import { readLogo } from '../../src/cli/logo.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: vi.fn<typeof actual.open>(actual.open),
    readFile: vi.fn<typeof actual.readFile>(actual.readFile),
    stat: vi.fn<typeof actual.stat>(actual.stat),
  };
});

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const tempDirs: string[] = [];
let actualFs: typeof import('node:fs/promises');

beforeEach(async () => {
  vi.clearAllMocks();
  actualFs =
    await vi.importActual<typeof import('node:fs/promises')>(
      'node:fs/promises',
    );
  vi.mocked(fs.open).mockReset().mockImplementation(actualFs.open);
  vi.mocked(fs.readFile).mockReset().mockImplementation(actualFs.readFile);
  vi.mocked(fs.stat).mockReset().mockImplementation(actualFs.stat);
});

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => actualFs.rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await actualFs.mkdtemp(path.join(tmpdir(), 'tolkira-logo-fh-'));
  tempDirs.push(dir);
  return dir;
}

function dataUri(mime: string, bytes: Uint8Array): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

interface FakeHandleOptions {
  content: Buffer;
  size?: number;
  isFile?: boolean;
  statError?: Error;
  readError?: Error;
  closeError?: Error;
}

function fakeHandle(options: FakeHandleOptions): {
  handle: FileHandle;
  state: {
    statCalls: number;
    readCalls: number;
    totalRead: number;
    closeCalls: number;
  };
} {
  let position = 0;
  const state = {
    statCalls: 0,
    readCalls: 0,
    totalRead: 0,
    closeCalls: 0,
  };
  const handle = {
    stat: async () => {
      state.statCalls += 1;
      if (options.statError !== undefined) throw options.statError;
      const info = {
        isFile: () => options.isFile ?? true,
        size: options.size ?? options.content.length,
      };
      return info as unknown as Stats;
    },
    read: async (
      bufferOrOptions:
        | Buffer
        | {
            buffer: Buffer;
            offset?: number;
            length?: number;
            position?: number | null;
          },
      offset = 0,
      length?: number,
      positionArg: number | null = null,
    ) => {
      state.readCalls += 1;
      if (options.readError !== undefined) throw options.readError;
      let buffer: Buffer;
      let bufferOffset = offset;
      let readLength: number;
      let readPosition: number | null;
      if (Buffer.isBuffer(bufferOrOptions)) {
        buffer = bufferOrOptions;
        readLength = length ?? buffer.length - offset;
        readPosition = positionArg;
      } else {
        buffer = bufferOrOptions.buffer;
        bufferOffset = bufferOrOptions.offset ?? 0;
        readLength = bufferOrOptions.length ?? buffer.length - bufferOffset;
        readPosition = bufferOrOptions.position ?? null;
      }
      const start = readPosition === null ? position : readPosition;
      const end = Math.min(start + readLength, options.content.length);
      const bytesRead = Math.max(0, end - start);
      options.content.copy(buffer, bufferOffset, start, end);
      if (readPosition === null) position = end;
      state.totalRead += bytesRead;
      return { bytesRead, buffer };
    },
    close: async () => {
      state.closeCalls += 1;
      if (options.closeError !== undefined) throw options.closeError;
    },
  };
  return { handle: handle as unknown as FileHandle, state };
}

async function existingSmallLogo(): Promise<{ dir: string; file: string }> {
  const dir = await tempDir();
  const file = path.join(dir, 'logo.png');
  await fs.writeFile(file, PNG);
  return { dir, file };
}

describe('readLogo single-handle bounded read contract', () => {
  it('opens once, reads at most MAX+1 from the handle and rejects growth after fstat', async () => {
    const { file } = await existingSmallLogo();
    const content = Buffer.alloc(MAX_LOGO_BYTES + 1024);
    PNG.copy(content);
    const { handle, state } = fakeHandle({ content, size: 16, isFile: true });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(
      /^Logo is larger than 2 MB\.$/,
    );

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBeGreaterThan(0);
    expect(state.totalRead).toBe(MAX_LOGO_BYTES + 1);
    expect(state.closeCalls).toBe(1);
  });

  it('accepts exactly MAX bytes read from the handle despite a smaller fstat size', async () => {
    const { file } = await existingSmallLogo();
    const content = Buffer.alloc(MAX_LOGO_BYTES);
    PNG.copy(content);
    const { handle, state } = fakeHandle({ content, size: 16, isFile: true });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).resolves.toBe(dataUri('image/png', content));

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.totalRead).toBe(MAX_LOGO_BYTES);
    expect(state.closeCalls).toBe(1);
  });

  it('rejects a non-regular opened handle and closes it without reading', async () => {
    const { file } = await existingSmallLogo();
    const { handle, state } = fakeHandle({
      content: PNG,
      size: 0,
      isFile: false,
    });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(
      /^Logo is not a regular file\.$/,
    );

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBe(0);
    expect(state.closeCalls).toBe(1);
  });

  it('rejects an oversized fstat on the handle and closes it without reading', async () => {
    const { file } = await existingSmallLogo();
    const { handle, state } = fakeHandle({
      content: PNG,
      size: MAX_LOGO_BYTES + 1,
      isFile: true,
    });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(
      /^Logo is larger than 2 MB\.$/,
    );

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBe(0);
    expect(state.closeCalls).toBe(1);
  });

  it('closes the handle when fstat rejects', async () => {
    const { file } = await existingSmallLogo();
    const { handle, state } = fakeHandle({
      content: PNG,
      statError: Object.assign(new Error('EIO: i/o error, fstat'), {
        code: 'EIO',
      }),
    });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(/EIO/);

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.closeCalls).toBe(1);
  });

  it('closes the handle when reading rejects', async () => {
    const { file } = await existingSmallLogo();
    const { handle, state } = fakeHandle({
      content: PNG,
      readError: Object.assign(new Error('EIO: i/o error, read'), {
        code: 'EIO',
      }),
    });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(/EIO/);

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(state.readCalls).toBeGreaterThan(0);
    expect(state.closeCalls).toBe(1);
  });

  it('closes the handle when the magic check rejects', async () => {
    const { file } = await existingSmallLogo();
    const content = Buffer.from('not an image', 'utf8');
    const { handle, state } = fakeHandle({ content, isFile: true });
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo(file)).rejects.toThrow(
      'Logo content does not match the ".png" extension.',
    );

    expect(fs.open).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    expect(state.readCalls).toBeGreaterThan(0);
    expect(state.closeCalls).toBe(1);
  });

  it.skipIf(process.platform === 'win32')(
    'keeps reading the opened handle when the path symlink is swapped after open',
    async () => {
      const dir = await tempDir();
      const original = path.join(dir, 'original.png');
      const replacement = path.join(dir, 'replacement.png');
      await fs.writeFile(original, PNG);
      const huge = Buffer.alloc(MAX_LOGO_BYTES + 1);
      PNG.copy(huge);
      await fs.writeFile(replacement, huge);
      const link = path.join(dir, 'logo.png');
      await fs.symlink(original, link, 'file');

      const swapOpen = (async (...args: unknown[]) => {
        const opened = await (
          actualFs.open as (...input: unknown[]) => Promise<FileHandle>
        )(...args);
        await fs.unlink(link);
        await fs.symlink(replacement, link, 'file');
        return opened;
      }) as unknown as typeof actualFs.open;
      vi.mocked(fs.open).mockImplementationOnce(swapOpen);

      await expect(readLogo(link)).resolves.toBe(dataUri('image/png', PNG));

      expect(fs.open).toHaveBeenCalledTimes(1);
      expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
      expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
    },
  );
});
