import type { Stats } from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

function chunkedHandle(
  content: Buffer,
  chunkSize: number,
  reportedSize: number,
): {
  handle: FileHandle;
  state: { readCalls: number; totalRead: number; closeCalls: number };
} {
  let position = 0;
  const state = { readCalls: 0, totalRead: 0, closeCalls: 0 };
  const handle = {
    stat: async () =>
      ({
        isFile: () => true,
        size: reportedSize,
      }) as unknown as Stats,
    read: async (
      bufferOrOptions:
        | Buffer
        | {
            buffer: Buffer;
            offset?: number;
            length?: number;
            position?: number | null;
          },
      offsetArg = 0,
      lengthArg?: number,
      positionArg: number | null = null,
    ) => {
      state.readCalls += 1;
      let buffer: Buffer;
      let offset: number;
      let length: number;
      let readPosition: number | null;
      if (Buffer.isBuffer(bufferOrOptions)) {
        buffer = bufferOrOptions;
        offset = offsetArg;
        length = lengthArg ?? buffer.length - offset;
        readPosition = positionArg;
      } else {
        buffer = bufferOrOptions.buffer;
        offset = bufferOrOptions.offset ?? 0;
        length = bufferOrOptions.length ?? buffer.length - offset;
        readPosition = bufferOrOptions.position ?? null;
      }
      const start = readPosition === null ? position : readPosition;
      const end = Math.min(start + length, start + chunkSize, content.length);
      const bytesRead = Math.max(0, end - start);
      content.copy(buffer, offset, start, end);
      if (readPosition === null) position = end;
      state.totalRead += bytesRead;
      return { bytesRead, buffer };
    },
    close: async () => {
      state.closeCalls += 1;
    },
  };
  return { handle: handle as unknown as FileHandle, state };
}

describe('readLogo extra handle edge cases', () => {
  beforeEach(async () => {
    const actual =
      await vi.importActual<typeof import('node:fs/promises')>(
        'node:fs/promises',
      );
    vi.mocked(fs.open).mockReset().mockImplementation(actual.open);
    vi.mocked(fs.readFile).mockReset().mockImplementation(actual.readFile);
    vi.mocked(fs.stat).mockReset().mockImplementation(actual.stat);
  });

  it('accumulates short reads until EOF and returns the data URI', async () => {
    const { handle, state } = chunkedHandle(PNG, 5, PNG.length);
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo('logo.png')).resolves.toBe(
      `data:image/png;base64,${PNG.toString('base64')}`,
    );
    expect(state.readCalls).toBeGreaterThan(1);
    expect(state.totalRead).toBe(PNG.length);
    expect(state.closeCalls).toBe(1);
  });

  it('rejects a one-byte growth after fstat reported exactly MAX bytes', async () => {
    const content = Buffer.alloc(MAX_LOGO_BYTES + 1);
    PNG.copy(content);
    const { handle, state } = chunkedHandle(content, 4096, MAX_LOGO_BYTES);
    vi.mocked(fs.open).mockResolvedValueOnce(handle);

    await expect(readLogo('logo.png')).rejects.toThrow(
      /^Logo is larger than 2 MB\.$/,
    );
    expect(state.totalRead).toBe(MAX_LOGO_BYTES + 1);
    expect(state.closeCalls).toBe(1);
    expect(vi.mocked(fs.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.readFile)).not.toHaveBeenCalled();
  });
});
