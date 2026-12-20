import { sanitizeSingleLineText } from './text.js';

interface PathAnalysis {
  absolute: boolean;
  /** The URI with backslashes normalised and the file scheme removed. */
  path: string;
  /** Absolute-path segments after the drive, mount, dot and home rules. */
  parts: string[];
}

interface DecodeUnit {
  /** Decoded text, original raw slice, and whether decoding is frozen. */
  t: string;
  r: string;
  f: boolean;
}

interface PathSegment {
  /** Raw display slice, decoded analysis text, and home-segment flag. */
  r: string;
  d: string;
  h: boolean;
}

const DRIVE = /^[a-z]:\//i;
const HOME = /^(?:Users|home|Documents and Settings)[. ]*$/i;
const DOTS = /^[. ]+$/;
const MAX_PASSES = 4;
const UTF8 = new TextDecoder('utf-8', { fatal: true });

function hexValue(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function isDrive(text: string): boolean {
  if (text.length !== 2 || text.codePointAt(1) !== 58) return false;
  const code = (text.codePointAt(0) ?? 0) | 32;
  return code >= 97 && code <= 122;
}

function isFile(text: string): boolean {
  return (
    text.length >= 5 &&
    ((text.codePointAt(0) ?? 0) | 32) === 102 &&
    /^file:/i.test(text)
  );
}

// One bounded pass. Invalid escapes and the invalid leading bytes of a UTF-8
// sequence stay frozen literals; following valid escapes still decode.
function decodePass(units: DecodeUnit[]): DecodeUnit[] | null {
  let hasPercent = false;
  for (const u of units) {
    if (!u.f && u.t.includes('%')) {
      hasPercent = true;
      break;
    }
  }
  if (!hasPercent) return null;

  const starts: number[] = [];
  const parts: string[] = [];
  let length = 0;
  for (const u of units) {
    starts.push(length);
    parts.push(u.t);
    length += u.t.length;
  }
  starts.push(length);
  const text = parts.join('');
  const len = text.length;
  const out: DecodeUnit[] = [];
  let changed = false;
  let ui = 0;
  let pos = 0;

  const unitAt = (at: number, from: number): number => {
    let i = from;
    while (i + 1 < units.length && starts[i + 1]! <= at) i += 1;
    return i;
  };

  const rawFor = (start: number, end: number): string => {
    let i = unitAt(start, ui);
    let p = start;
    let raw = '';
    while (p < end) {
      const u = units[i]!;
      const s0 = starts[i]!;
      const take = Math.min(end, starts[i + 1]!) - p;
      raw += u.t === u.r ? u.r.slice(p - s0, p - s0 + take) : u.r;
      p += take;
      i += 1;
    }
    return raw;
  };

  const byteAt = (
    at: number,
    from: number,
  ): { byte: number; index: number } | null => {
    if (at + 2 >= len) return null;
    let i = unitAt(at, from);
    if (units[i]!.f || text.codePointAt(at) !== 37) return null;
    const high = hexValue(text.codePointAt(at + 1) ?? -1);
    if (high < 0) return null;
    i = unitAt(at + 1, i);
    if (units[i]!.f) return null;
    const low = hexValue(text.codePointAt(at + 2) ?? -1);
    if (low < 0) return null;
    i = unitAt(at + 2, i);
    if (units[i]!.f) return null;
    return { byte: (high << 4) | low, index: i };
  };

  while (pos < len) {
    const u = units[ui]!;
    if (u.f) {
      out.push(u);
      pos = starts[ui + 1]!;
      ui += 1;
      continue;
    }
    if (text.codePointAt(pos) !== 37) {
      const s0 = starts[ui]!;
      const e0 = starts[ui + 1]!;
      if (u.t === u.r) {
        const local = pos - s0;
        const next = u.t.indexOf('%', local);
        const stop = next === -1 ? u.t.length : next;
        const piece = u.t.slice(local, stop);
        out.push({ t: piece, r: piece, f: false });
        pos = s0 + stop;
        if (pos >= e0) ui += 1;
      } else {
        out.push(u);
        pos = e0;
        ui += 1;
      }
      continue;
    }

    const first = byteAt(pos, ui);
    if (first === null) {
      out.push({ t: '%', r: rawFor(pos, pos + 1), f: true });
      pos += 1;
      ui = unitAt(pos, ui);
      continue;
    }

    const b0 = first.byte;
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
      let ni = first.index;
      while (bytes.length < count) {
        const group = byteAt(pos + 3 * bytes.length, ni);
        if (group === null || group.byte < 0x80 || group.byte > 0xbf) {
          valid = false;
          consumed = bytes.length;
          break;
        }
        ni = group.index;
        bytes.push(group.byte);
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
      out.push({ t: decoded, r: rawFor(pos, pos + 3 * count), f: false });
      pos += 3 * count;
      changed = true;
      ui = unitAt(pos, ui);
      continue;
    }

    const end = pos + 3 * consumed;
    out.push({ t: text.slice(pos, end), r: rawFor(pos, end), f: true });
    pos = end;
    ui = unitAt(pos, ui);
  }
  return changed ? out : null;
}

let cache: Map<string, DecodeUnit[]> | undefined;

function decodeUnits(raw: string): DecodeUnit[] | null {
  if (!/%(?:[0-9a-f]{2})/i.test(raw)) return null;
  const cached = cache?.get(raw);
  if (cached !== undefined) return cached;
  let units: DecodeUnit[] = [{ t: raw, r: raw, f: false }];
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const next = decodePass(units);
    if (next === null) break;
    units = next;
  }
  // shortcut: short-segment cache capped at 256 entries; make per-run if
  // memory profiles ever show pressure.
  if (raw.length <= 64) {
    cache ??= new Map();
    if (cache.size >= 256) cache.clear();
    cache.set(raw, units);
  }
  return units;
}

function decodeText(raw: string): string {
  const units = decodeUnits(raw);
  return units === null ? raw : units.map((u) => u.t).join('');
}

function addSegment(segs: PathSegment[], raw: string, decoded: string): void {
  const text = decoded.trim();
  if (text === '') return;
  if (text.codePointAt(0) === 46) {
    if (text === '..') {
      const top = segs[segs.length - 1];
      if (top !== undefined && !top.h) segs.pop();
      return;
    }
    if (DOTS.test(text)) return;
  }
  segs.push({ r: raw.trim(), d: text, h: HOME.test(text) });
}

function addPart(segs: PathSegment[], raw: string): void {
  const units = decodeUnits(raw);
  if (units === null) {
    addSegment(segs, raw, raw);
    return;
  }
  let rawP = '';
  let decP = '';
  for (const u of units) {
    if (u.t === '/' || u.t === '\\') {
      if (decP !== '') {
        addSegment(segs, rawP, decP);
        rawP = '';
        decP = '';
      }
      continue;
    }
    rawP += u.r;
    decP += u.t;
  }
  if (decP !== '') addSegment(segs, rawP, decP);
}

export function analyzePath(uri: string): PathAnalysis {
  let path = sanitizeSingleLineText(uri.replaceAll('\uFEFF', '')).replaceAll(
    '\\',
    '/',
  );
  if (/^file:/i.test(path)) {
    const rest = path.slice('file:'.length);
    if (rest.startsWith('//')) {
      const after = rest.slice(2);
      const slash = after.indexOf('/');
      const rawAuth = slash === -1 ? after : after.slice(0, slash);
      const tail = slash === -1 ? '' : after.slice(slash);
      // Decode authority before stripping userinfo/classifying the host, and
      // treat decoded backslashes as separators like the rest of the path.
      let auth = sanitizeSingleLineText(
        decodeText(rawAuth).replaceAll('\uFEFF', ''),
      );
      const at = auth.lastIndexOf('@');
      if (at !== -1) auth = auth.slice(at + 1);
      auth = auth.replaceAll('\\', '/');
      const split = auth.indexOf('/');
      const host = split === -1 ? auth : auth.slice(0, split);
      const embed = split === -1 ? '' : auth.slice(split);
      path = /^localhost$/i.test(host)
        ? `${embed}${tail}`
        : `/${host}${embed}${tail}`;
    } else {
      path = rest;
    }
  }
  // Re-normalise after authority injection and for any literal backslash left.
  path = path.replaceAll('\\', '/');

  let absolute = path.startsWith('/') || DRIVE.test(path);
  if (!absolute) {
    const slash = path.indexOf('/');
    const rawFirst = slash === -1 ? path : path.slice(0, slash);
    const first = decodeText(rawFirst).replaceAll('\\', '/');
    absolute =
      first.startsWith('/') ||
      DRIVE.test(first) ||
      (slash !== -1 && isDrive(first));
  }
  if (!absolute) return { absolute, path, parts: [] };

  const segs: PathSegment[] = [];
  for (let start = 0; start < path.length;) {
    let end = path.indexOf('/', start);
    if (end === -1) end = path.length;
    if (end > start) addPart(segs, path.slice(start, end));
    start = end + 1;
  }
  if (segs.length > 0 && isDrive(segs[0]!.d)) segs.shift();
  if (
    segs.length > 1 &&
    segs[0]!.d.toLowerCase() === 'mnt' &&
    segs[1]!.d.length === 1 &&
    /^[a-z]$/i.test(segs[1]!.d)
  ) {
    segs.splice(0, 2);
  }

  // Drop drive-like and file-scheme-like segments before the home rule so they
  // cannot absorb the dropped user segment or destabilise the emitted prefix.
  let write = 0;
  for (const segment of segs) {
    if (isDrive(segment.d) || isFile(segment.d)) continue;
    segs[write] = segment;
    write += 1;
  }
  segs.length = write;

  const parts: string[] = [];
  for (let index = 0; index < segs.length; index += 1) {
    const segment = segs[index]!;
    if (segment.h) {
      let next = index + 1;
      while (next < segs.length && segs[next]!.h) next += 1;
      index = next;
    } else {
      parts.push(segment.r);
    }
  }
  return { absolute, path, parts };
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = analyzePath(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  const marker = parts.lastIndexOf('features');
  const shown = marker >= 0 ? parts.slice(marker) : parts.slice(-3);
  return sanitizeSingleLineText(shown.join('/'));
}
