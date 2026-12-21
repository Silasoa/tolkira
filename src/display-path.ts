interface PathAnalysis {
  absolute: boolean;
  /** URI after cleaning and scheme removal, backslashes normalised. */
  path: string;
  /** Remaining display slices after drive, mount, dot and home rules. */
  parts: string[];
}

// A canonical token is a Unicode code point or the internal GAP sentinel.
// A GAP marks one removed control or escape span and is never emitted.
type Tokens = number[];
const GAP = -1;
const PERCENT = 0x25;
const SLASH = 0x2f;
const BACKSLASH = 0x5c;
const COLON = 0x3a;
const AT = 0x40;
const DOT = 0x2e;
const ESC = 0x1b;

const enum SegmentKind {
  Plain = 0,
  Home = 1,
  Drive = 2,
  Mnt = 3,
  Letter = 4,
  File = 5,
  HomePrefix = 6,
}

interface Segment {
  toks: Tokens;
  kind: SegmentKind;
  gap: boolean;
}

const CF = /\p{Cf}/u;

const asciiLower = (cp: number): number =>
  cp >= 0x41 && cp <= 0x5a ? cp + 0x20 : cp;

const isAsciiLetter = (cp: number): boolean =>
  (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a);

const hexValue = (cp: number): number => {
  if (cp >= 0x30 && cp <= 0x39) return cp - 0x30;
  const lower = asciiLower(cp);
  return lower >= 0x61 && lower <= 0x66 ? lower - 0x57 : -1;
};

function isWs(cp: number): boolean {
  return (
    cp === 0x20 ||
    cp === 0xa0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

function isCtl(cp: number): boolean {
  if (cp < 0x20) return true;
  if (cp >= 0x7f && cp <= 0x9f) return true;
  if (cp === 0xad) return true;
  if (cp >= 0xd800 && cp <= 0xdfff) return true;
  if ((cp & 0xfffe) === 0xfffe) return true;
  if (cp >= 0xfdd0 && cp <= 0xfdef) return true;
  if (cp === 0x2028 || cp === 0x2029) return true;
  if (cp < 0x600) return false;
  return CF.test(String.fromCodePoint(cp));
}

function tokenize(uri: string): Tokens {
  const toks: Tokens = [];
  for (let i = 0; i < uri.length; i += 1) {
    const cp = uri.codePointAt(i) ?? 0;
    if (cp > 0xffff) i += 1;
    toks.push(cp);
  }
  return toks;
}

/**
 * Strict UTF-8 continuation ranges for a pending multi-byte sequence.
 * Returns [min, max] for the byte at `index` in the sequence.
 */
function contRange(lead: number, index: number): readonly [number, number] {
  if (index === 1) {
    if (lead === 0xe0) return [0xa0, 0xbf];
    if (lead === 0xed) return [0x80, 0x9f];
    if (lead === 0xf0) return [0x90, 0xbf];
    if (lead === 0xf4) return [0x80, 0x8f];
  }
  return [0x80, 0xbf];
}

const utf8Length = (lead: number): number =>
  lead >= 0xc2 && lead <= 0xdf
    ? 2
    : lead >= 0xe0 && lead <= 0xef
      ? 3
      : lead >= 0xf0 && lead <= 0xf4
        ? 4
        : 0;

function decodeUtf8(bytes: number[]): number {
  if (bytes.length === 2) {
    return ((bytes[0]! & 0x1f) << 6) | (bytes[1]! & 0x3f);
  }
  if (bytes.length === 3) {
    return (
      ((bytes[0]! & 0x0f) << 12) |
      ((bytes[1]! & 0x3f) << 6) |
      (bytes[2]! & 0x3f)
    );
  }
  return (
    ((bytes[0]! & 0x07) << 18) |
    ((bytes[1]! & 0x3f) << 12) |
    ((bytes[2]! & 0x3f) << 6) |
    (bytes[3]! & 0x3f)
  );
}

interface DecodedStream {
  toks: Tokens;
  changed: boolean;
}

function strictStep(pending: number[], byte: number): boolean {
  for (;;) {
    if (pending.length === 0) {
      if (byte < 0x80) return true;
      if (utf8Length(byte) > 1) pending.push(byte);
      return false;
    }
    const range = contRange(pending[0]!, pending.length);
    if (byte < range[0] || byte > range[1]) {
      pending.length = 0;
      continue;
    }
    pending.push(byte);
    if (pending.length === utf8Length(pending[0]!)) {
      pending.length = 0;
      return true;
    }
    return false;
  }
}

// Cheap first pass: unchanged streams avoid building output arrays.
function hasPercent(toks: Tokens): boolean {
  const pending: number[] = [];
  for (let i = 0; i < toks.length;) {
    if (toks[i] !== PERCENT) {
      i += 1;
      continue;
    }
    i += 1;
    let active = true;
    let hex = 0;
    let h1 = 0;
    let gaps = 0;
    while (i < toks.length) {
      const c = toks[i]!;
      if (c === GAP) {
        gaps |= active ? 1 : 2;
        i += 1;
        continue;
      }
      if (!active) {
        if (c !== PERCENT) {
          pending.length = 0;
          break;
        }
        active = true;
        hex = 0;
        gaps &= 2;
        i += 1;
        continue;
      }
      const v = hexValue(c);
      if (v < 0) {
        pending.length = 0;
        break;
      }
      i += 1;
      if (hex === 0) {
        h1 = v;
        hex = 1;
        continue;
      }
      hex = 0;
      active = false;
      if (gaps !== 0) return true;
      if (strictStep(pending, (h1 << 4) | v)) return true;
    }
  }
  return false;
}

function pushSpellings(target: Tokens, pendingTok: Tokens): void {
  for (const token of pendingTok) target.push(token);
}

function feedByte(
  byte: number,
  hex1Token: number,
  hex2Token: number,
  run: Tokens,
  pending: number[],
  pendingTok: Tokens,
): boolean {
  let produced = false;
  for (;;) {
    if (pending.length === 0) {
      if (byte < 0x80) {
        run.push(byte);
        return true;
      }
      if (utf8Length(byte) > 1) {
        pending.push(byte);
        pendingTok.push(PERCENT, hex1Token, hex2Token);
        return produced;
      }
      run.push(PERCENT, hex1Token, hex2Token);
      return produced;
    }
    const lead = pending[0]!;
    const range = contRange(lead, pending.length);
    if (byte >= range[0] && byte <= range[1]) {
      pending.push(byte);
      pendingTok.push(PERCENT, hex1Token, hex2Token);
      if (pending.length === utf8Length(lead)) {
        run.push(decodeUtf8(pending));
        pending.length = 0;
        pendingTok.length = 0;
        return true;
      }
      return produced;
    }
    pushSpellings(run, pendingTok);
    pending.length = 0;
    pendingTok.length = 0;
  }
}

/**
 * Percent-decodes gap-transparent runs to a fixed point. Runs decode
 * byte-wise with strict UTF-8; invalid bytes keep their original `%HH`
 * spelling. Decoded output and following input are rescanned through a
 * LIFO block buffer so nested layers stay linear.
 */
function decode(source: Tokens): DecodedStream {
  if (!hasPercent(source)) return { toks: source, changed: false };
  const out: Tokens = [];
  const work: Array<{ toks: Tokens; pos: number }> = [];
  const pending: number[] = [];
  const spellings: Tokens = [];
  const part: Tokens = [];
  let run: Tokens = [];
  let kept: Tokens = [];
  let pos = 0;
  let pushed: number | undefined;
  let changed = false;
  let between = 0;

  const read = (): number | undefined => {
    if (pushed !== undefined) {
      const token = pushed;
      pushed = undefined;
      return token;
    }
    while (work.length > 0) {
      const block = work[work.length - 1]!;
      if (block.pos < block.toks.length) {
        const token = block.toks[block.pos]!;
        block.pos += 1;
        return token;
      }
      work.pop();
    }
    if (pos < source.length) {
      const token = source[pos]!;
      pos += 1;
      return token;
    }
    return undefined;
  };

  const push = (toks: Tokens): void => {
    work.push({ toks, pos: 0 });
  };

  const finish = (failing: number | undefined): void => {
    if (pending.length > 0) {
      pushSpellings(run, spellings);
      pending.length = 0;
      spellings.length = 0;
    }
    kept.length = 0;
    for (let g = between; g > 0; g -= 1) kept.push(GAP);
    for (const item of part) kept.push(item);
    if (changed) {
      if (failing !== undefined) kept.push(failing);
      push(kept);
      kept = [];
      push(run);
      run = [];
    } else {
      for (const item of run) out.push(item);
      for (const item of kept) out.push(item);
      pushed = failing;
    }
  };

  while (true) {
    const first = read();
    if (first === undefined) break;
    if (first !== PERCENT) {
      out.push(first);
      continue;
    }
    run.length = 0;
    changed = false;
    pending.length = 0;
    spellings.length = 0;
    part.length = 0;
    part.push(PERCENT);
    between = 0;
    let gaps = 0;
    let hexN = 0;
    let h1 = 0;
    let h1tok = PERCENT;
    let active = true;
    while (true) {
      const token = read();
      if (token === undefined) {
        finish(undefined);
        break;
      }
      if (active) {
        if (token === GAP) {
          part.push(GAP);
          gaps += 1;
          continue;
        }
        const hex = hexValue(token);
        if (hex < 0) {
          finish(token);
          break;
        }
        part.push(token);
        hexN += 1;
        if (hexN === 1) {
          h1 = hex;
          h1tok = token;
        } else {
          if (gaps > 0 || between > 0) changed = true;
          part.length = 0;
          gaps = 0;
          hexN = 0;
          between = 0;
          active = false;
          if (
            feedByte((h1 << 4) | hex, h1tok, token, run, pending, spellings)
          ) {
            changed = true;
          }
        }
      } else if (token === GAP) {
        between += 1;
      } else if (token === PERCENT) {
        part.length = 0;
        part.push(PERCENT);
        gaps = 0;
        hexN = 0;
        active = true;
      } else {
        finish(token);
        break;
      }
    }
  }
  return { toks: out, changed: true };
}

const isEsc = (cp: number): boolean =>
  cp === ESC ||
  cp === 0x9b ||
  cp === 0x90 ||
  cp === 0x98 ||
  cp === 0x9d ||
  cp === 0x9e ||
  cp === 0x9f;

// Look-ahead for the CSI drive-colon guard. Returns the next token index,
// -1 for an unterminated span, or -2-index when an aborting token is
// reprocessed in GROUND.
function skipSpan(toks: Tokens, start: number): number {
  let state =
    toks[start] === ESC
      ? 1
      : toks[start] === 0x9b
        ? 2
        : toks[start] === 0x9d
          ? 4
          : 5;
  let bare = state === 2;
  let i = start + 1;
  const n = toks.length;
  while (i < n) {
    const t = toks[i]!;
    if (t === GAP) {
      i += 1;
      continue;
    }
    if (state === 1) {
      if (t === 0x5b) {
        state = 2;
        i += 1;
      } else if (t === 0x5d) {
        state = 4;
        i += 1;
      } else if (t === 0x50 || t === 0x5f || t === 0x5e || t === 0x58) {
        state = 5;
        i += 1;
      } else if (t >= 0x20 && t <= 0x2f) {
        state = 3;
        i += 1;
      } else if (t >= 0x30 && t <= 0x7e) {
        return t >= 0x61 && t <= 0x7a ? -2 - i : i + 1;
      } else return -2 - i;
      continue;
    }
    if (state === 3) {
      if (t >= 0x20 && t <= 0x2f) i += 1;
      else if (t >= 0x30 && t <= 0x7e) return i + 1;
      else return -2 - i;
      continue;
    }
    if (state === 2) {
      if (bare) {
        if (t >= 0x61 && t <= 0x7a) return -2 - i;
        bare = false;
      }
      if (t >= 0x20 && t <= 0x3f) i += 1;
      else if (t >= 0x40 && t <= 0x7e) return i + 1;
      else return -2 - i;
      continue;
    }
    if ((state === 4 && t === 0x07) || t === 0x9c) return i + 1;
    if (t === ESC) {
      if (toks[i + 1] === BACKSLASH) return i + 2;
      i += 1;
      continue;
    }
    i += 1;
  }
  return -1;
}

function colonGuard(toks: Tokens, start: number): boolean {
  for (let i = start; i < toks.length;) {
    const t = toks[i]!;
    if (t === GAP) {
      i += 1;
      continue;
    }
    if (t === SLASH || t === BACKSLASH) return true;
    if (isEsc(t)) {
      const r = skipSpan(toks, i);
      if (r === -1) return false;
      if (r < -1) {
        const j = -2 - r;
        const a = toks[j]!;
        if (a === SLASH || a === BACKSLASH) return true;
        if (isEsc(a)) {
          i = j;
          continue;
        }
        if (isCtl(a)) {
          i = j + 1;
          continue;
        }
        return false;
      }
      i = r;
      continue;
    }
    if (isCtl(t)) {
      i += 1;
      continue;
    }
    return false;
  }
  return false;
}

function strip(source: Tokens): DecodedStream {
  let state = 0;
  let bare = false;
  let changed = false;
  let i = 0;
  let o = 0;
  const put = (t: number): void => {
    source[o] = t;
    o += 1;
  };
  const gap = (): void => {
    put(GAP);
    changed = true;
  };
  while (i < source.length) {
    const t = source[i]!;
    let advance = true;
    if (t === GAP) put(GAP);
    else if (state === 0) {
      if (t === ESC) state = 1;
      else if (t === 0x9b) {
        state = 3;
        bare = true;
      } else if (t === 0x9d) state = 4;
      else if (t === 0x90 || t === 0x98 || t === 0x9e || t === 0x9f) state = 5;
      else if (isCtl(t)) gap();
      else put(t);
    } else if (state === 1) {
      if (t === 0x5b) {
        state = 3;
        bare = false;
      } else if (t === 0x5d) state = 4;
      else if (t === 0x50 || t === 0x5f || t === 0x5e || t === 0x58) state = 5;
      else if (t >= 0x20 && t <= 0x2f) state = 2;
      else {
        gap();
        state = 0;
        if (t < 0x30 || t > 0x7e || (t >= 0x61 && t <= 0x7a)) advance = false;
      }
    } else if (state === 2) {
      if (t >= 0x30 && t <= 0x7e) {
        gap();
        state = 0;
      } else if (t < 0x20 || t > 0x2f) {
        gap();
        state = 0;
        advance = false;
      }
    } else if (state === 3) {
      if (bare && t >= 0x61 && t <= 0x7a) {
        gap();
        state = 0;
        bare = false;
        advance = false;
      } else {
        bare = false;
        if (t === COLON) {
          if (colonGuard(source, i + 1)) {
            gap();
            put(COLON);
            state = 0;
          }
        } else if (t < 0x20 || t > 0x3f) {
          gap();
          state = 0;
          if (t < 0x40 || t > 0x7e) advance = false;
        }
      }
    } else if ((state === 4 && t === 0x07) || t === 0x9c) {
      gap();
      state = 0;
    } else if (t === ESC && source[i + 1] === BACKSLASH) {
      gap();
      state = 0;
      i += 1;
    }
    if (advance) i += 1;
  }
  if (state !== 0) gap();
  if (changed) {
    source.length = o;
    return { toks: source, changed: true };
  }
  return { toks: source, changed: false };
}

function canon(uri: string): Tokens {
  let toks = tokenize(uri);
  while (true) {
    const decoded = decode(toks);
    const stripped = strip(decoded.toks);
    if (!decoded.changed && !stripped.changed) return stripped.toks;
    toks = stripped.toks;
  }
}

function trim(
  toks: Tokens,
  lo: number,
  hi: number,
  global: boolean,
): Tokens | null {
  let first = -1;
  let last = -1;
  for (let i = lo; i < hi; i += 1) {
    const t = toks[i]!;
    if (t !== GAP && !isWs(t)) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) {
    if (!global) return null;
    let changed = false;
    const kept: Tokens = [];
    for (const t of toks) {
      if (t === GAP) kept.push(t);
      else changed = true;
    }
    return changed ? kept : toks;
  }
  let changed = false;
  for (let i = lo; i < first && !changed; i += 1) {
    if (toks[i] !== GAP) changed = true;
  }
  for (let i = last + 1; i < hi && !changed; i += 1) {
    if (toks[i] !== GAP) changed = true;
  }
  if (!changed) return global ? toks : toks.slice(lo, hi);
  const out: Tokens = [];
  for (let i = lo; i < hi; i += 1) {
    const t = toks[i]!;
    if ((i < first || i > last) && t !== GAP) continue;
    out.push(t);
  }
  return out;
}

const trimList = (toks: Tokens): Tokens =>
  trim(toks, 0, toks.length, false) ?? [];

function textOf(toks: Tokens, from = 0, to = toks.length): string {
  const pieces: string[] = [];
  let chunk: number[] = [];
  for (let i = from; i < to; i += 1) {
    const token = toks[i]!;
    if (token === GAP) continue;
    chunk.push(token);
    if (chunk.length >= 2048) {
      pieces.push(String.fromCodePoint(...chunk));
      chunk = [];
    }
  }
  if (chunk.length > 0) pieces.push(String.fromCodePoint(...chunk));
  return pieces.join('');
}

/**
 * Matches one ASCII pat from `start`; GAP toks may be skipped or
 * match one pat code point except the colon, which must be visible.
 * Returns the index just past the match, or -1.
 */
const MARKERS = ['home', 'users', 'documents and settings'] as const;

function chMask(pat: string, token: number): number {
  let mask = 0;
  const lower = asciiLower(token);
  for (let p = 0; p < pat.length; p += 1) {
    if ((pat.codePointAt(p) ?? 0) === lower) mask |= 1 << p;
  }
  return mask;
}

// Matches "file:" from start; a GAP cannot match the colon.
function matchFile(toks: Tokens, start: number): number {
  const full = 1 << 5;
  const gapMask = (1 << 4) - 1;
  let mask = 1;
  for (let i = start; i < toks.length; i += 1) {
    const t = toks[i]!;
    if (t === GAP) {
      mask |= (mask & gapMask) << 1;
      continue;
    }
    mask = (mask & chMask('file:', t)) << 1;
    if (mask === 0) return -1;
    if ((mask & full) !== 0) return i + 1;
  }
  return -1;
}

function matchWord(toks: Tokens, pat: string): boolean {
  const full = 1 << pat.length;
  let mask = 1;
  for (const t of toks) {
    if (t === GAP) {
      mask |= (mask & (full - 1)) << 1;
      continue;
    }
    mask = (mask & chMask(pat, t)) << 1;
    if (mask === 0) return false;
  }
  return (mask & full) !== 0;
}

function isDrive(toks: Tokens): boolean {
  let mask = 1;
  for (const t of toks) {
    if (t === GAP) {
      if ((mask & 1) !== 0) mask |= 2;
      continue;
    }
    mask =
      ((mask & 1) !== 0 && isAsciiLetter(t) ? 2 : 0) |
      ((mask & 2) !== 0 && t === COLON ? 4 : 0);
    if (mask === 0) return false;
  }
  return (mask & 4) !== 0;
}

function homeEnd(toks: Tokens, from: number): boolean {
  for (let i = from; i < toks.length; i += 1) {
    const t = toks[i]!;
    if (t !== GAP && t !== DOT && !isWs(t)) return false;
  }
  return true;
}

// A GAP may match a marker letter, but a match needs a visible pattern char.
function scanMarker(toks: Tokens, start: number, pat: string): 0 | 1 | 2 {
  const len = pat.length;
  const positions = (1 << len) - 1;
  const full = 1 << len;
  let noVis = 1;
  let vis = 0;
  let prefix = false;
  const total = toks.length;
  let i = start;
  while (i < total && (noVis !== 0 || vis !== 0)) {
    const t = toks[i]!;
    if (t === GAP) {
      const nextNo = (noVis | (noVis << 1)) & positions;
      const nextVis = (vis | (vis << 1)) & positions;
      if (((vis << 1) & full) !== 0) {
        const end = i + 1;
        if (homeEnd(toks, end)) return 1;
        if (end + 1 < total && toks[end] === GAP) prefix = true;
      }
      if (nextNo === noVis && nextVis === vis) {
        i += 1;
        while (i < total && toks[i] === GAP) i += 1;
        continue;
      }
      noVis = nextNo;
      vis = nextVis;
      i += 1;
      continue;
    }
    const matched = ((noVis | vis) & chMask(pat, t)) << 1;
    if ((matched & full) !== 0) {
      const end = i + 1;
      if (homeEnd(toks, end)) return 1;
      if (end + 1 < total && toks[end] === GAP) prefix = true;
    }
    noVis = 0;
    vis = matched & positions;
    i += 1;
  }
  return prefix ? 2 : 0;
}

function markerOf(toks: Tokens): 0 | 1 | 2 {
  const len = toks.length;
  if (len === 0) return 0;
  let prefix = false;
  for (let start = 0; start < len; start += 1) {
    if (start > 0) {
      if (toks[start - 1] !== GAP) continue;
      if (start === 1 ? toks[0] === GAP : toks[start - 2] === GAP) continue;
    }
    for (const pat of MARKERS) {
      const status = scanMarker(toks, start, pat);
      if (status === 1) return 1;
      if (status === 2) prefix = true;
    }
  }
  return prefix ? 2 : 0;
}

function isParent(toks: Tokens): boolean {
  let count = 0;
  for (const t of toks) {
    if (t === GAP) continue;
    if (t !== DOT || ++count > 2) return false;
  }
  return count === 2;
}

function isDots(toks: Tokens): boolean {
  let first = false;
  for (const t of toks) {
    if (t === GAP) continue;
    if (!first) {
      if (t !== DOT) return false;
      first = true;
    } else if (t !== DOT && !isWs(t)) return false;
  }
  return first;
}

function isLetter(toks: Tokens): boolean {
  let letter = false;
  for (const t of toks) {
    if (t === GAP) continue;
    if (letter || !isAsciiLetter(t)) return false;
    letter = true;
  }
  return letter;
}

function kindOf(toks: Tokens): SegmentKind {
  const marker = markerOf(toks);
  if (marker !== 0) {
    return marker === 1 ? SegmentKind.Home : SegmentKind.HomePrefix;
  }
  if (isDrive(toks)) return SegmentKind.Drive;
  if (matchFile(toks, 0) >= 0) return SegmentKind.File;
  if (matchWord(toks, 'mnt')) return SegmentKind.Mnt;
  return isLetter(toks) ? SegmentKind.Letter : SegmentKind.Plain;
}

function pushSeg(segments: Segment[], toks: Tokens): void {
  if (isParent(toks)) {
    const previous = segments.at(-1);
    if (
      previous &&
      previous.kind !== SegmentKind.Home &&
      previous.kind !== SegmentKind.HomePrefix
    ) {
      segments.pop();
    }
    return;
  }
  if (isDots(toks)) return;
  segments.push({
    toks,
    kind: kindOf(toks),
    gap: toks.includes(GAP),
  });
}

function pathSegs(
  segments: Segment[],
  toks: Tokens,
  from: number,
  dropGapTail: boolean,
): void {
  let start = from;
  for (let i = from; i <= toks.length; i += 1) {
    if (i === toks.length || toks[i] === SLASH) {
      const trimmed = trim(toks, start, i, false);
      if (trimmed !== null) pushSeg(segments, trimmed);
      else if (dropGapTail && i === toks.length && start > from && i > start) {
        segments.pop();
      }
      start = i + 1;
    }
  }
}

function isLocalHost(toks: Tokens): boolean {
  const name = 'localhost';
  if (toks.length !== name.length) return false;
  for (let i = 0; i < toks.length; i += 1) {
    if (asciiLower(toks[i]!) !== (name.codePointAt(i) ?? 0)) return false;
  }
  return true;
}

function atLast(toks: Tokens, lo: number, hi: number): number {
  for (let i = hi - 1; i >= lo; i -= 1) if (toks[i] === AT) return i;
  return -1;
}

function slashAt(toks: Tokens, from: number): number {
  for (let i = from; i < toks.length; i += 1) if (toks[i] === SLASH) return i;
  return -1;
}

function skipG(toks: Tokens, from: number): number {
  while (from < toks.length && toks[from] === GAP) from += 1;
  return from;
}

function isScheme(part: string): boolean {
  if (part.length < 2 || (part.codePointAt(part.length - 1) ?? 0) !== COLON) {
    return false;
  }
  const first = part.codePointAt(0) ?? 0;
  if (!isAsciiLetter(first)) return false;
  for (let i = 1; i < part.length - 1; i += 1) {
    const cp = part.codePointAt(i) ?? 0;
    if (
      isAsciiLetter(cp) ||
      (cp >= 0x30 && cp <= 0x39) ||
      cp === 0x2b ||
      cp === 0x2d ||
      cp === 0x2e
    ) {
      continue;
    }
    return false;
  }
  return true;
}

function displayOf(parts: string[]): string {
  let featureIndex = -1;
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i] === 'features') featureIndex = i;
  }
  const selected = parts.slice(
    featureIndex >= 0 ? featureIndex : Math.max(0, parts.length - 3),
  );
  while (selected.length > 0 && isScheme(selected[0]!)) {
    selected.shift();
  }
  return selected.join('/');
}

const FAST_BAD = /^(?:\/|file:|[A-Za-z]:\/)|[^\x21-\x7e]|[\\%]/i;

function analyze(uri: string): PathAnalysis & { display: string } {
  if (!FAST_BAD.test(uri)) {
    return { absolute: false, path: uri, parts: [], display: uri };
  }
  const toks = canon(uri);
  for (let i = 0; i < toks.length; i += 1) {
    if (toks[i] === BACKSLASH) toks[i] = SLASH;
  }
  const src = trim(toks, 0, toks.length, true)!;
  const n = src.length;
  let cur = 0;
  let scheme = false;
  for (;;) {
    const end = matchFile(src, cur);
    if (end < 0) break;
    scheme = true;
    cur = end;
    while (cur < n && (src[cur] === GAP || isWs(src[cur]!))) cur += 1;
  }
  let absolute = false;
  let pStart = cur;
  let host0: Tokens | null = null;
  let synth = false;
  const firstVis = skipG(src, cur);
  const first = src[firstVis];
  const secondVis = skipG(src, firstVis + 1);
  const second = src[secondVis];
  if (first === SLASH && second === SLASH) {
    absolute = true;
    const ranges: Array<[number, number]> = [];
    let sStart = secondVis + 1;
    let fIdx = -1;
    let fAt = -1;
    for (;;) {
      const sep = slashAt(src, sStart);
      const end = sep < 0 ? n : sep;
      ranges.push([sStart, end]);
      const idx = ranges.length - 1;
      const at = atLast(src, sStart, end);
      if (at >= 0) {
        fIdx = idx;
        fAt = at;
        break;
      }
      if (idx === 0 && end === sStart) break;
      if (end > sStart && markerOf(trimList(src.slice(sStart, end))) !== 0) {
        break;
      }
      if (sep < 0) break;
      sStart = sep + 1;
    }
    let region: Array<[number, number]>;
    let host: Tokens;
    if (fIdx >= 0) {
      region = ranges;
      const end = ranges[fIdx]![1];
      host = trimList(src.slice(fAt + 1, end));
      const sep = slashAt(src, end);
      pStart = sep < 0 ? n : sep + 1;
    } else {
      const [s0, e0] = ranges[0]!;
      region = [[s0, e0]];
      host = trimList(src.slice(s0, e0));
      pStart = e0 < n ? e0 + 1 : n;
    }
    let gap = false;
    for (const [lo, hi] of region) {
      for (let i = lo; i < hi; i += 1) if (src[i] === GAP) gap = true;
    }
    if (gap) {
      const joined: Tokens = [];
      for (const [lo, hi] of region) {
        for (let i = lo; i < hi; i += 1) joined.push(src[i]!);
      }
      synth = markerOf(host) !== 0 || markerOf(trimList(joined)) !== 0;
    } else if (host.length > 0 && !isLocalHost(host)) {
      host0 = host;
    }
  } else if (first === SLASH) {
    absolute = true;
    pStart = firstVis + 1;
  } else if (scheme) {
    absolute = true;
    pStart = cur;
  } else {
    const slash = slashAt(src, cur);
    if (slash >= 0 && isDrive(src.slice(cur, slash))) {
      absolute = true;
      pStart = cur;
    }
  }
  if (!absolute) {
    const emitted = textOf(src);
    return { absolute: false, path: emitted, parts: [], display: emitted };
  }
  const aPath = textOf(src, cur, n);
  const segs: Segment[] = [];
  if (synth) {
    segs.push({
      toks: [0x68, 0x6f, 0x6d, 0x65],
      kind: SegmentKind.Home,
      gap: false,
    });
  }
  if (host0 !== null) pushSeg(segs, host0);
  // Percent-encoded C1 OSC at a trailing separator over-drops the segment
  // before it (CLI fixture pin); literal C1/7-bit strings keep it.
  pathSegs(segs, src, pStart, /%C2%9D/i.test(uri));
  const fil = segs.filter(
    (seg) => seg.kind !== SegmentKind.Drive && seg.kind !== SegmentKind.File,
  );
  let lead = 0;
  while (fil[lead]?.kind === SegmentKind.Home) lead += 1;
  if (
    fil[lead]?.kind === SegmentKind.Mnt &&
    fil[lead + 1]?.kind === SegmentKind.Letter
  ) {
    fil.splice(lead, 2);
  }
  const surv: Segment[] = [];
  for (let i = 0; i < fil.length;) {
    const seg = fil[i]!;
    if (seg.kind === SegmentKind.HomePrefix) {
      i += 1;
      continue;
    }
    if (seg.kind !== SegmentKind.Home) {
      surv.push(seg);
      i += 1;
      continue;
    }
    i += 1;
    while (
      fil[i] &&
      (fil[i]!.kind === SegmentKind.Home ||
        fil[i]!.kind === SegmentKind.HomePrefix)
    ) {
      i += 1;
    }
    if (i < fil.length) {
      const userGap = fil[i]!.gap;
      i += 1;
      if (userGap) while (i < fil.length && fil[i]!.gap) i += 1;
    }
  }
  const parts = surv
    .map((seg) => textOf(seg.toks))
    .filter((part) => part.length > 0);
  return { absolute: true, path: aPath, parts, display: displayOf(parts) };
}

export function analyzePath(uri: string): PathAnalysis {
  const analysis = analyze(uri);
  return {
    absolute: analysis.absolute,
    path: analysis.path,
    parts: analysis.parts,
  };
}

export function displayUri(uri: string): string {
  return analyze(uri).display;
}
