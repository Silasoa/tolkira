import { constants } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import path from 'node:path';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const SVG_PREFIX_BYTES = 1024;
const LOGO_MIME: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};
const SPACE = /\s/;
const WORD_CHAR = /[A-Za-z0-9_]/;

function skipSpace(prefix: string, index: number): number {
  while (index < prefix.length && SPACE.test(prefix.charAt(index))) {
    index += 1;
  }
  return index;
}

function matchesAt(prefix: string, index: number, tag: string): boolean {
  return prefix.slice(index, index + tag.length).toLowerCase() === tag;
}

/** Scans a DOCTYPE, ignoring `>` inside quotes or an internal subset. */
function skipDoctype(prefix: string, start: number): number {
  let quote = '';
  let depth = 0;
  for (let index = start; index < prefix.length; index += 1) {
    const char = prefix.charAt(index);
    if (quote !== '') {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '[') {
      depth += 1;
    } else if (char === ']') {
      if (depth === 0) return -1;
      depth -= 1;
    } else if (char === '>' && depth === 0) {
      return index + 1;
    }
  }
  return -1;
}

/** Linear, backtracking-free version of the legacy SVG prefix pattern. */
function isSvgPrefix(prefix: string): boolean {
  let index = skipSpace(prefix, 0);
  if (matchesAt(prefix, index, '<?xml')) {
    const end = prefix.indexOf('?>', index + 5);
    if (end === -1) return false;
    index = skipSpace(prefix, end + 2);
  }
  if (matchesAt(prefix, index, '<!doctype')) {
    const end = skipDoctype(prefix, index + 9);
    if (end === -1) return false;
    index = skipSpace(prefix, end);
  }
  while (prefix.startsWith('<!--', index)) {
    const end = prefix.indexOf('-->', index + 4);
    if (end === -1) return false;
    index = skipSpace(prefix, end + 3);
  }
  if (!matchesAt(prefix, index, '<svg')) return false;
  const next = prefix.charAt(index + 4);
  return next === '' || !WORD_CHAR.test(next);
}

function validLogoBytes(extension: string, data: Buffer): boolean {
  switch (extension) {
    case '.png':
      return data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    case '.jpg':
    case '.jpeg':
      return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    case '.gif':
      return data.subarray(0, 4).toString('ascii') === 'GIF8';
    case '.webp':
      return (
        data.subarray(0, 4).toString('ascii') === 'RIFF' &&
        data.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.svg':
      return isSvgPrefix(data.toString('utf8', 0, SVG_PREFIX_BYTES));
    default:
      return false;
  }
}

async function openLogo(file: string): Promise<FileHandle> {
  try {
    // O_NONBLOCK is undefined on Windows; the regular-file check does the work.
    return await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch (error) {
    if (
      error instanceof Error &&
      (error as NodeJS.ErrnoException).code === 'ENOENT'
    ) {
      const errno = error as NodeJS.ErrnoException;
      // Keep the pinned historical `stat` wording for missing logo files.
      throw Object.assign(
        new Error(error.message.replace(', open ', ', stat '), {
          cause: error,
        }),
        {
          code: errno.code,
          errno: errno.errno,
          syscall: errno.syscall,
          path: errno.path,
        },
      );
    }
    throw error;
  }
}

export async function readLogo(file: string): Promise<string> {
  const extension = path.extname(file).toLowerCase();
  const mime = LOGO_MIME[extension];
  if (!mime) {
    throw new Error(
      `Unsupported logo type "${extension}". Use PNG, JPEG, GIF, WebP or SVG.`,
    );
  }
  const handle = await openLogo(file);
  try {
    const info = await handle.stat();
    if (!info.isFile()) {
      throw new Error('Logo is not a regular file.');
    }
    if (info.size > MAX_LOGO_BYTES) {
      throw new Error('Logo is larger than 2 MB.');
    }
    const buffer = Buffer.allocUnsafe(MAX_LOGO_BYTES + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(
        buffer,
        offset,
        buffer.length - offset,
        offset,
      );
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset > MAX_LOGO_BYTES) {
      throw new Error('Logo is larger than 2 MB.');
    }
    const data = buffer.subarray(0, offset);
    if (!validLogoBytes(extension, data)) {
      throw new Error(
        `Logo content does not match the "${extension}" extension.`,
      );
    }
    return `data:${mime};base64,${data.toString('base64')}`;
  } finally {
    await handle.close().catch(() => undefined);
  }
}
