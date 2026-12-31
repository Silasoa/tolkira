import { displayUri } from '../display-path.js';

export const REDACTED_PATH_TOKEN = '[redacted-path]';

const SLASH = 0x2f;
const BACKSLASH = 0x5c;
const SPACE = 0x20;
const COLON = 0x3a;
const DOUBLE_QUOTE = 0x22;
const SINGLE_QUOTE = 0x27;
const BACKTICK = 0x60;

function codeAt(text: string, index: number): number {
  return text.codePointAt(index) ?? -1;
}

function asciiLower(code: number): number {
  return code >= 0x41 && code <= 0x5a ? code + 0x20 : code;
}

function isAsciiLetter(code: number): boolean {
  return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function isSeparator(code: number): boolean {
  return code === SLASH || code === BACKSLASH;
}

function isBlocking(code: number): boolean {
  return (
    isAsciiLetter(code) ||
    (code >= 0x30 && code <= 0x39) ||
    code === 0x5f ||
    code === 0x2e ||
    code === 0x2d ||
    code === 0x7e ||
    code === SLASH ||
    code === BACKSLASH ||
    code === COLON ||
    code === 0x25
  );
}

function previousCodePoint(text: string, index: number): number {
  const last = codeAt(text, index - 1);
  if (last >= 0xdc00 && last <= 0xdfff && index >= 2) {
    const high = codeAt(text, index - 2);
    if (high >= 0xd800 && high <= 0xdbff) {
      return ((high - 0xd800) << 10) + (last - 0xdc00) + 0x10000;
    }
  }
  return last;
}

function isWhitespace(cp: number): boolean {
  return (
    cp === SPACE ||
    (cp >= 0x09 && cp <= 0x0d) ||
    cp === 0x85 ||
    cp === 0xa0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

function isControl(cp: number): boolean {
  return (
    cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f) || cp === 0x2028 || cp === 0x2029
  );
}

function isTerminator(cp: number): boolean {
  if (isWhitespace(cp) || isControl(cp)) return true;
  switch (cp) {
    case DOUBLE_QUOTE:
    case SINGLE_QUOTE:
    case BACKTICK:
    case 0x3c:
    case 0x3e:
    case 0x7c:
    case 0x28:
    case 0x29:
    case 0x5b:
    case 0x5d:
    case 0x7b:
    case 0x7d:
    case 0x2c:
    case 0x3b:
    case 0x2b:
    case 0x3d:
      return true;
    default:
      return false;
  }
}

function startsFileScheme(text: string, start: number): boolean {
  return (
    asciiLower(codeAt(text, start)) === 0x66 &&
    asciiLower(codeAt(text, start + 1)) === 0x69 &&
    asciiLower(codeAt(text, start + 2)) === 0x6c &&
    asciiLower(codeAt(text, start + 3)) === 0x65 &&
    codeAt(text, start + 4) === COLON &&
    isSeparator(codeAt(text, start + 5))
  );
}

function hasLiteralForm(text: string, start: number): boolean {
  const code = codeAt(text, start);
  if (code === SLASH) return true;
  if (code === BACKSLASH) return codeAt(text, start + 1) === BACKSLASH;
  if (!isAsciiLetter(code)) return false;
  if (
    codeAt(text, start + 1) === COLON &&
    isSeparator(codeAt(text, start + 2))
  ) {
    return true;
  }
  return startsFileScheme(text, start);
}

interface CandidateExtent {
  contentEnd: number;
  next: number;
}

function candidateExtent(
  text: string,
  start: number,
  quoteCode: number,
): CandidateExtent {
  const n = text.length;
  if (quoteCode >= 0) {
    let j = start;
    while (j < n) {
      const code = codeAt(text, j);
      if (code === quoteCode) return { contentEnd: j, next: j + 1 };
      if (code < 0x80) {
        if (code <= 0x1f || code === 0x7f) break;
        j += 1;
        continue;
      }
      if (isControl(code)) break;
      j += code > 0xffff ? 2 : 1;
    }
  }

  let end = start;
  while (end < n) {
    const code = codeAt(text, end);
    if (code === SPACE) {
      let k = end + 1;
      while (k < n && codeAt(text, k) === SPACE) k += 1;
      // A run that already starts its own path literal is a separate token.
      if (k >= n || hasLiteralForm(text, k)) break;
      let run = k;
      let hasSeparator = false;
      while (run < n) {
        const cp = codeAt(text, run);
        if (isTerminator(cp)) break;
        if (isSeparator(cp)) hasSeparator = true;
        run += cp > 0xffff ? 2 : 1;
      }
      if (!hasSeparator) break;
      end = run;
      continue;
    }
    if (isTerminator(code)) break;
    end += code > 0xffff ? 2 : 1;
  }
  return { contentEnd: end, next: end };
}

function isUncForm(candidate: string): boolean {
  const n = candidate.length;
  if (n < 5) return false;
  const c0 = codeAt(candidate, 0);
  const c1 = codeAt(candidate, 1);
  if (!(
    (c0 === BACKSLASH && c1 === BACKSLASH) ||
    (c0 === SLASH && c1 === SLASH)
  )) {
    return false;
  }
  let j = 2;
  while (j < n && !isSeparator(codeAt(candidate, j))) j += 1;
  if (j === 2 || j >= n) return false;
  j += 1;
  const shareStart = j;
  while (j < n && !isSeparator(codeAt(candidate, j))) j += 1;
  return j > shareStart;
}

function posixSegmentCount(candidate: string): number {
  let count = 0;
  let inSegment = false;
  for (let j = 0; j < candidate.length; j += 1) {
    if (isSeparator(codeAt(candidate, j))) {
      if (inSegment) count += 1;
      inSegment = false;
    } else {
      inSegment = true;
    }
  }
  return inSegment ? count + 1 : count;
}

function isPosixForm(candidate: string): boolean {
  if (codeAt(candidate, 0) !== SLASH) return false;
  if (codeAt(candidate, 1) === SLASH) {
    const triple = codeAt(candidate, 2) === SLASH;
    if (!triple || candidate.length <= 3) return false;
    if (isSeparator(codeAt(candidate, 3))) return false;
  }
  return posixSegmentCount(candidate) >= 2;
}

function isPathForm(candidate: string): boolean {
  if (
    isAsciiLetter(codeAt(candidate, 0)) &&
    codeAt(candidate, 1) === COLON &&
    isSeparator(codeAt(candidate, 2))
  ) {
    return true;
  }
  if (startsFileScheme(candidate, 0)) return true;
  if (isUncForm(candidate)) return true;
  return isPosixForm(candidate);
}

/**
 * Replaces home/absolute path tokens in free prose with canonical display
 * paths, or `[redacted-path]` when the display result is empty.
 */
export function redactTextPaths(text: string): string {
  const n = text.length;
  const out: string[] = [];
  let copied = 0;
  let changed = false;
  let i = 0;
  while (i < n) {
    const code = codeAt(text, i);
    if (
      (code === SLASH || code === BACKSLASH || isAsciiLetter(code)) &&
      (i === 0 || !isBlocking(previousCodePoint(text, i))) &&
      hasLiteralForm(text, i)
    ) {
      const before = i > 0 ? codeAt(text, i - 1) : -1;
      const quoteCode =
        before === DOUBLE_QUOTE ||
        before === SINGLE_QUOTE ||
        before === BACKTICK
          ? before
          : -1;
      const extent = candidateExtent(text, i, quoteCode);
      const candidate = text.slice(i, extent.contentEnd);
      if (isPathForm(candidate)) {
        const replacement = displayUri(candidate) || REDACTED_PATH_TOKEN;
        out.push(text.slice(copied, i), replacement);
        copied = extent.contentEnd;
        changed = true;
      }
      i = extent.next;
      continue;
    }
    i += 1;
  }
  if (!changed) return text;
  out.push(text.slice(copied));
  return out.join('');
}
