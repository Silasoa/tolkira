import { sanitizeSingleLineText } from './text.js';

interface PathAnalysis {
  absolute: boolean;
  /** The URI with backslashes normalised and the file scheme removed. */
  path: string;
  /** Absolute-path segments after the drive, mount, dot and home rules. */
  parts: string[];
}

interface DecodeUnit {
  text: string;
  raw: string;
  frozen: boolean;
}

interface PathSegment {
  raw: string;
  decoded: string;
}

const DRIVE = /^[a-z]:\//i;
const DRIVE_TOKEN = /^[a-z]:$/i;
const HOME_SEGMENT = /^(?:Users|home|Documents and Settings)$/i;
const MAX_DECODE_PASSES = 4;

function hexValue(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function isHomeSegment(decoded: string): boolean {
  return HOME_SEGMENT.test(decoded.replace(/[. ]+$/, ''));
}

// One bounded pass; invalid escapes stay frozen literals.
function decodeUnitsPass(units: DecodeUnit[]): DecodeUnit[] | null {
  let hasPercent = false;
  for (const unit of units) {
    if (!unit.frozen && unit.text.includes('%')) {
      hasPercent = true;
      break;
    }
  }
  if (!hasPercent) return null;

  const starts: number[] = [];
  const parts: string[] = [];
  let length = 0;
  for (const unit of units) {
    starts.push(length);
    parts.push(unit.text);
    length += unit.text.length;
  }
  starts.push(length);
  const text = parts.join('');
  const len = text.length;
  const out: DecodeUnit[] = [];
  let changed = false;
  let unitIndex = 0;
  let pos = 0;

  const unitAt = (at: number, from: number): number => {
    let index = from;
    while (index + 1 < units.length && starts[index + 1]! <= at) {
      index += 1;
    }
    return index;
  };

  const rawFor = (start: number, end: number): string => {
    let index = unitAt(start, unitIndex);
    let p = start;
    let raw = '';
    while (p < end) {
      const unit = units[index]!;
      const unitStart = starts[index]!;
      const unitEnd = starts[index + 1]!;
      const local = p - unitStart;
      const take = Math.min(end, unitEnd) - p;
      raw +=
        unit.text === unit.raw ? unit.raw.slice(local, local + take) : unit.raw;
      p += take;
      index += 1;
    }
    return raw;
  };

  const byteAt = (
    at: number,
    fromIndex: number,
  ): { byte: number; index: number } | null => {
    if (at + 2 >= len) return null;
    let index = unitAt(at, fromIndex);
    if (units[index]!.frozen || text.codePointAt(at) !== 37) return null;
    const high = hexValue(text.codePointAt(at + 1) ?? -1);
    if (high < 0) return null;
    index = unitAt(at + 1, index);
    if (units[index]!.frozen) return null;
    const low = hexValue(text.codePointAt(at + 2) ?? -1);
    if (low < 0) return null;
    index = unitAt(at + 2, index);
    if (units[index]!.frozen) return null;
    return { byte: (high << 4) | low, index };
  };

  const runEnd = (start: number, firstIndex: number): number => {
    let end = start + 3;
    let scanIndex = firstIndex;
    while (end < len) {
      const group = byteAt(end, scanIndex);
      if (group === null) break;
      scanIndex = group.index;
      end += 3;
    }
    return end;
  };

  const syncUnit = (): void => {
    unitIndex = unitAt(pos, unitIndex);
  };

  while (pos < len) {
    const unit = units[unitIndex]!;
    if (unit.frozen) {
      out.push(unit);
      pos = starts[unitIndex + 1]!;
      unitIndex += 1;
      continue;
    }
    if (text.codePointAt(pos) !== 37) {
      const unitStart = starts[unitIndex]!;
      const unitEnd = starts[unitIndex + 1]!;
      if (unit.text === unit.raw) {
        const local = pos - unitStart;
        const nextPercent = unit.text.indexOf('%', local);
        const stopLocal = nextPercent === -1 ? unit.text.length : nextPercent;
        const piece = unit.text.slice(local, stopLocal);
        out.push({ text: piece, raw: piece, frozen: false });
        pos = unitStart + stopLocal;
        if (pos >= unitEnd) unitIndex += 1;
      } else {
        out.push(unit);
        pos = unitEnd;
        unitIndex += 1;
      }
      continue;
    }

    const first = byteAt(pos, unitIndex);
    if (first === null) {
      out.push({ text: '%', raw: rawFor(pos, pos + 1), frozen: true });
      pos += 1;
      syncUnit();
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
    let decoded = count === 1 ? String.fromCodePoint(b0) : '';
    if (valid && count > 1) {
      const bytes = [b0];
      let nextIndex = first.index;
      for (let k = 1; k < count; k += 1) {
        const group = byteAt(pos + 3 * k, nextIndex);
        if (group === null || group.byte < 0x80 || group.byte > 0xbf) {
          valid = false;
          break;
        }
        nextIndex = group.index;
        bytes.push(group.byte);
      }
      if (valid) {
        try {
          decoded = new TextDecoder('utf-8', { fatal: true }).decode(
            new Uint8Array(bytes),
          );
        } catch {
          valid = false;
        }
      }
    }
    if (valid) {
      out.push({
        text: decoded,
        raw: rawFor(pos, pos + 3 * count),
        frozen: false,
      });
      pos += 3 * count;
      changed = true;
      syncUnit();
      continue;
    }

    const end = runEnd(pos, first.index);
    out.push({
      text: text.slice(pos, end),
      raw: rawFor(pos, end),
      frozen: true,
    });
    pos = end;
    syncUnit();
  }
  return changed ? out : null;
}

function decodeToUnits(raw: string): DecodeUnit[] | null {
  if (!/%(?:[0-9a-f]{2})/i.test(raw)) return null;
  let units: DecodeUnit[] = [{ text: raw, raw, frozen: false }];
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    const next = decodeUnitsPass(units);
    if (next === null) break;
    units = next;
  }
  return units;
}

function decodeText(raw: string): string {
  const units = decodeToUnits(raw);
  if (units === null) return raw;
  let text = '';
  for (const unit of units) text += unit.text;
  return text;
}

function analyzeSegment(raw: string): PathSegment[] {
  const units = decodeToUnits(raw);
  if (units === null) return [{ raw, decoded: raw }];
  let decoded = '';
  for (const unit of units) decoded += unit.text;
  if (!decoded.includes('/') && !decoded.includes('\\')) {
    return [{ raw, decoded }];
  }
  const segments: PathSegment[] = [];
  let rawPart = '';
  let decodedPart = '';
  for (const unit of units) {
    if (unit.text === '/' || unit.text === '\\') {
      if (decodedPart !== '') {
        segments.push({ raw: rawPart, decoded: decodedPart });
        rawPart = '';
        decodedPart = '';
      }
      continue;
    }
    rawPart += unit.raw;
    decodedPart += unit.text;
  }
  if (decodedPart !== '') segments.push({ raw: rawPart, decoded: decodedPart });
  return segments;
}

export function analyzePath(uri: string): PathAnalysis {
  let path = uri.replaceAll('\\', '/');
  if (/^file:/i.test(path)) {
    const rest = path.slice('file:'.length);
    if (rest.startsWith('//')) {
      const afterAuthority = rest.slice(2);
      const slash = afterAuthority.indexOf('/');
      const authority =
        slash === -1 ? afterAuthority : afterAuthority.slice(0, slash);
      const tail = slash === -1 ? '' : afterAuthority.slice(slash);
      // Decode the authority before stripping userinfo and classifying the host.
      const decodedAuthority = decodeText(authority);
      const at = decodedAuthority.lastIndexOf('@');
      const host =
        at === -1 ? decodedAuthority : decodedAuthority.slice(at + 1);
      path = /^localhost$/i.test(host) ? tail : `/${host}${tail}`;
    } else {
      path = rest;
    }
  }
  // The file-URL spelling of a drive path.
  path = path.replace(/^\/([a-z]:\/)/i, '$1');

  const rawParts = path.split('/').filter(Boolean);
  let absolute = path.startsWith('/') || DRIVE.test(path);
  if (!absolute && rawParts[0] !== undefined) {
    const decodedFirst = decodeText(rawParts[0]).replaceAll('\\', '/');
    absolute = decodedFirst.startsWith('/') || DRIVE.test(decodedFirst);
  }
  if (!absolute) return { absolute, path, parts: [] };

  const segments: PathSegment[] = [];
  for (const rawPart of rawParts) {
    for (const segment of analyzeSegment(rawPart)) {
      if (segment.decoded === '.') continue;
      if (segment.decoded === '..') {
        const top = segments[segments.length - 1];
        if (top !== undefined && !isHomeSegment(top.decoded)) segments.pop();
        continue;
      }
      segments.push(segment);
    }
  }
  if (DRIVE_TOKEN.test(segments[0]?.decoded ?? '')) segments.shift();
  if (
    segments.length > 1 &&
    /^mnt$/i.test(segments[0]?.decoded ?? '') &&
    /^[a-z]$/i.test(segments[1]?.decoded ?? '')
  ) {
    segments.splice(0, 2);
  }
  const parts: string[] = [];
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index]!;
    if (isHomeSegment(segment.decoded)) {
      let next = index + 1;
      while (next < segments.length && isHomeSegment(segments[next]!.decoded)) {
        next += 1;
      }
      index = next;
    } else {
      parts.push(segment.raw);
    }
  }
  return { absolute, path, parts };
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = analyzePath(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  const marker = parts.lastIndexOf('features');
  const shown =
    marker >= 0 ? parts.slice(marker).join('/') : parts.slice(-3).join('/');
  return sanitizeSingleLineText(shown);
}
