import { sanitizeSingleLineText, stripAnsi } from './text.js';

interface PathAnalysis {
  absolute: boolean;
  /** URI after cleaning and scheme removal, backslashes normalised. */
  path: string;
  /** Remaining display slices after drive, mount, dot and home rules. */
  parts: string[];
}

interface DecodedText {
  /** Current decoded text. */
  text: string;
  /** Original raw slice. */
  raw: string;
  /**
   * Raw end offset per UTF-16 unit; the high bit marks frozen text, and null
   * maps one-to-one to raw.
   */
  ends: Int32Array | null;
}

// Kinds: 0 plain, 1 home, 2 drive token, 3 mnt, 4 mount letter, 5 file prefix.

const DRIVE = /^[a-z]:\//i;
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

// Analysis text removes ANSI/OSC, bidi, controls and edge whitespace.
function cleanText(value: string): string {
  return stripAnsi(value)
    .replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, '')
    .trim();
}

function hexValue(code: number): number {
  const lower = code | 32;
  return code >= 48 && code <= 57
    ? code - 48
    : lower >= 97 && lower <= 102
      ? lower - 87
      : -1;
}

function isFile(text: string): boolean {
  return text.length >= 5 && /^file:/i.test(text);
}

// Raw offset after decoding `index` UTF-16 units of the current text.
function rawOffset(ends: Int32Array | null, index: number): number {
  return index === 0 ? 0 : !ends ? index : ends[index - 1]! & 0x7fffffff;
}

// A valid, unfrozen `%XX` byte or -1.
function byteAt(text: string, ends: Int32Array | null, at: number): number {
  if (at + 2 >= text.length || text.codePointAt(at) !== 37) return -1;
  if (ends && (ends[at]! < 0 || ends[at + 1]! < 0 || ends[at + 2]! < 0)) {
    return -1;
  }
  const high = hexValue(text.codePointAt(at + 1)!);
  const low = high < 0 ? -1 : hexValue(text.codePointAt(at + 2)!);
  return low < 0 ? -1 : (high << 4) | low;
}

// One bounded pass. Valid escapes decode; an invalid UTF-8 leading byte
// freezes only its consumed bytes and later valid escapes still decode.
function decodePass(state: DecodedText): DecodedText | null {
  const { text, raw, ends } = state;
  const len = text.length;
  let found = text.indexOf('%');
  while (found !== -1 && byteAt(text, ends, found) < 0) {
    found = text.indexOf('%', found + 1);
  }
  if (found < 0) return null;

  const outEnds = new Int32Array(len);
  const pieces: string[] = [];
  let changed = false;
  let pos = 0;
  let out = 0;

  // The output unit ends carry the raw slice; frozen chunks stay opaque.
  const emit = (value: string, at: number, frozen: boolean): void => {
    const marker = rawOffset(ends, at) | (frozen ? 0x80000000 : 0);
    for (let j = 0; j < value.length; j += 1) outEnds[out + j] = marker;
    out += value.length;
    pieces.push(value);
  };

  while (pos < len) {
    if (ends && ends[pos]! < 0) {
      let end = pos + 1;
      while (end < len && ends[end]! < 0) end += 1;
      outEnds.set(ends.subarray(pos, end), out);
      out += end - pos;
      pieces.push(text.slice(pos, end));
      pos = end;
      continue;
    }
    if (text.codePointAt(pos) !== 37) {
      let end = text.indexOf('%', pos + 1);
      if (end === -1) end = len;
      if (ends) outEnds.set(ends.subarray(pos, end), out);
      else for (let j = pos; j < end; j += 1) outEnds[out + j - pos] = j + 1;
      out += end - pos;
      pieces.push(text.slice(pos, end));
      pos = end;
      continue;
    }

    const b0 = byteAt(text, ends, pos);
    if (b0 < 0) {
      emit('%', pos + 1, true);
      pos += 1;
      continue;
    }

    const count =
      b0 < 0x80
        ? 1
        : b0 >= 0xc2 && b0 <= 0xdf
          ? 2
          : b0 >= 0xe0 && b0 <= 0xef
            ? 3
            : b0 >= 0xf0 && b0 <= 0xf4
              ? 4
              : 0;
    let valid = count > 0;
    let consumed = count === 0 ? 1 : count;
    let decoded = count === 1 ? String.fromCodePoint(b0) : '';
    if (valid && count > 1) {
      const bytes = [b0];
      while (bytes.length < count) {
        const byte = byteAt(text, ends, pos + 3 * bytes.length);
        if (byte < 0x80 || byte > 0xbf) {
          valid = false;
          consumed = bytes.length;
          break;
        }
        bytes.push(byte);
      }
      if (valid) {
        try {
          decoded = UTF8.decode(new Uint8Array(bytes));
        } catch {
          valid = false;
        }
      }
    }
    if (valid) {
      emit(decoded, pos + 3 * count, false);
      pos += 3 * count;
      changed = true;
    } else {
      const end = pos + 3 * consumed;
      emit(text.slice(pos, end), end, true);
      pos = end;
    }
  }
  if (!changed) return null;
  return { text: pieces.join(''), raw, ends: outEnds.subarray(0, out) };
}

const cache = new Map<string, DecodedText>();

/** Returns null when raw has no valid percent escape. */
function decode(raw: string): DecodedText | null {
  if (!/%(?:[0-9a-f]{2})/i.test(raw)) return null;
  const cached = cache.get(raw);
  if (cached) return cached;
  let state: DecodedText = { text: raw, raw, ends: null };
  for (let pass = 0; pass < 4; pass += 1) {
    const next = decodePass(state);
    if (!next) break;
    state = next;
  }
  // shortcut: short-segment cache capped at 256 entries; make per-run if
  // memory profiles ever show pressure.
  if (raw.length <= 64) {
    if (cache.size >= 256) cache.clear();
    cache.set(raw, state);
  }
  return state;
}

function addSegment(
  raws: string[],
  kinds: number[],
  raw: string,
  text: string,
): void {
  if (text === '') return;
  if (text.codePointAt(0) === 46) {
    if (text === '..') {
      const top = kinds[kinds.length - 1];
      if (top !== undefined && top !== 1) {
        kinds.pop();
        raws.pop();
      }
      return;
    }
    if (/^[. ]+$/.test(text)) return;
  }
  const kind = /^[a-z]:$/i.test(text)
    ? 2
    : isFile(text)
      ? 5
      : /^(?:Users|home|Documents and Settings)[. ]*$/i.test(text)
        ? 1
        : /^(?:Users|home|Documents and Settings)[. ]*$/i.test(text)
          ? 1
          : /^mnt$/i.test(text)
            ? 3
            : /^[a-z]$/i.test(text)
              ? 4
              : 0;
  raws.push(raw.trim());
  kinds.push(kind);
}

function addPart(raws: string[], kinds: number[], raw: string): void {
  const decoded = decode(raw);
  if (!decoded || decoded.text === raw) {
    // Literal slices already passed the URL normalizer; only trim is left.
    addSegment(raws, kinds, raw, raw.trim());
    return;
  }
  const { text, ends } = decoded;
  let start = 0;
  let rawStart = 0;
  for (let pos = 0; pos < text.length; pos += 1) {
    const code = text.codePointAt(pos)!;
    if (code !== 47 && code !== 92) continue;
    if (pos > start) {
      const rawEnd = rawOffset(ends, pos);
      addSegment(
        raws,
        kinds,
        raw.slice(rawStart, rawEnd),
        cleanText(text.slice(start, pos)),
      );
    }
    rawStart = rawOffset(ends, pos + 1);
    start = pos + 1;
  }
  if (start < text.length) {
    addSegment(raws, kinds, raw.slice(rawStart), cleanText(text.slice(start)));
  }
}

export function analyzePath(uri: string): PathAnalysis {
  let path = cleanText(uri).replaceAll('\\', '/');
  let fileUrl = false;
  let absolute = false;
  for (;;) {
    if (/^file:/i.test(path)) {
      fileUrl = true;
      path = cleanText(path.slice(5));
      continue;
    }
    if (path.startsWith('/') || DRIVE.test(path)) {
      absolute = true;
      break;
    }
    const prefix = path.slice(0, 65_536);
    const decoded = decode(prefix);
    const text = decoded ? decoded.text : prefix;
    const ends = decoded ? decoded.ends : null;
    const clean = cleanText(text).replaceAll('\\', '/');
    if (/^file:/i.test(clean)) {
      fileUrl = true;
      let index = 1;
      while (!/^file:$/i.test(cleanText(text.slice(0, index)))) index += 1;
      path = cleanText(path.slice(rawOffset(ends, index)));
      continue;
    }
    if (fileUrl && clean.startsWith('//') && !path.startsWith('//')) {
      let lead = 0;
      while (lead < text.length && cleanText(text.slice(0, lead + 1)) === '') {
        lead += 1;
      }
      path = path.slice(rawOffset(ends, lead));
      if (path.startsWith('//')) continue;
    }
    absolute = clean.startsWith('/') || DRIVE.test(clean);
    break;
  }
  if (fileUrl && path.startsWith('//')) {
    const after = path.slice(2);
    const slash = after.indexOf('/');
    const rawAuth = slash === -1 ? after : after.slice(0, slash);
    const tail = slash === -1 ? '' : after.slice(slash);
    // Decode authority before stripping userinfo/classifying the host, and
    // treat decoded backslashes as separators like the rest of the path.
    let auth = cleanText(decode(rawAuth)?.text ?? rawAuth);
    const at = auth.lastIndexOf('@');
    if (at !== -1) auth = auth.slice(at + 1);
    auth = auth.replaceAll('\\', '/');
    const split = auth.indexOf('/');
    const host = split === -1 ? auth : auth.slice(0, split);
    const embed = split === -1 ? '' : auth.slice(split);
    path = /^localhost$/i.test(host)
      ? `${embed}${tail}`
      : `/${host}${embed}${tail}`;
  }
  // Re-normalise after authority injection and for any literal backslash left.
  path = path.replaceAll('\\', '/');
  if (!absolute) return { absolute, path, parts: [] };

  // Flat segment storage: raw display slices plus compact rule kinds
  // (0 plain, 1 home, 2 drive token, 3 mnt, 4 mount letter, 5 file prefix).
  const raws: string[] = [];
  const kinds: number[] = [];
  for (let start = 0; start < path.length;) {
    let end = path.indexOf('/', start);
    if (end === -1) end = path.length;
    if (end > start) addPart(raws, kinds, path.slice(start, end));
    start = end + 1;
  }
  if (raws.length > 0 && kinds[0] === 2) {
    raws.shift();
    kinds.shift();
  }
  if (raws.length > 1 && kinds[0] === 3 && kinds[1] === 4) {
    raws.splice(0, 2);
    kinds.splice(0, 2);
  }
  // Drop drive-like and file-scheme-like segments before the home rule so they
  // cannot absorb the dropped user segment or destabilise the emitted prefix.
  let write = 0;
  for (let index = 0; index < raws.length; index += 1) {
    const kind = kinds[index]!;
    if (kind === 2 || kind === 5) continue;
    raws[write] = raws[index]!;
    kinds[write] = kind;
    write += 1;
  }
  raws.length = write;
  kinds.length = write;

  write = 0;
  for (let index = 0; index < raws.length; index += 1) {
    if (kinds[index] === 1) {
      let next = index + 1;
      while (next < raws.length && kinds[next] === 1) next += 1;
      index = next;
    } else {
      raws[write] = raws[index]!;
      write += 1;
    }
  }
  raws.length = write;
  return { absolute, path, parts: raws };
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = analyzePath(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  const marker = parts.lastIndexOf('features');
  const shown = marker >= 0 ? parts.slice(marker) : parts.slice(-3);
  return sanitizeSingleLineText(shown.join('/'));
}
