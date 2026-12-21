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
const HOME_TOKENS = [0x68, 0x6f, 0x6d, 0x65];

const ESCAPE_INTERMEDIATE_MIN = 0x20;
const ESCAPE_INTERMEDIATE_MAX = 0x2f;
const ESCAPE_FINAL_MIN = 0x30;
const ESCAPE_FINAL_MAX = 0x7e;
const CSI_PARAM_MIN = 0x20;
const CSI_PARAM_MAX = 0x3f;
const CSI_FINAL_MIN = 0x40;
const CSI_FINAL_MAX = 0x7e;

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

// Pure percent decoding pass over raw input: strict UTF-8 fixed point,
// invalid byte escapes keep their original spelling. Decoded output stays on
// the stack and is re-read immediately with following input.
function decodePercent(source: Tokens): Tokens {
  const out: Tokens = [];
  for (const token of source) {
    out.push(token);
    for (;;) {
      const top = out.length - 1;
      if (top < 0) break;
      const last = out[top]!;
      if (last === GAP || hexValue(last) < 0) break;
      const decoded = decodeSuffixStart(out);
      if (decoded === null) break;
      out.length = decoded.start;
      out.push(decoded.cp);
    }
  }
  return out;
}

const enum TermState {
  Ground = 0,
  Escape = 1,
  EscapeIntermediate = 2,
  Csi = 3,
  CsiColon = 4,
  Osc = 5,
  OscEscape = 6,
  Str = 7,
  StrEscape = 8,
}

const BEL = 0x07;
const BACKSLASH_CP = 0x5c;
const C1_CSI = 0x9b;
const C1_ST = 0x9c;
const C1_OSC = 0x9d;
const C1_DCS = 0x90;
const C1_SOS = 0x98;
const C1_PM = 0x9e;
const C1_APC = 0x9f;

interface Triple {
  start: number;
  end: number;
  byte: number;
}

function tripleEndingAt(toks: Tokens, end: number): Triple | null {
  const h2 = hexValue(toks[end]!);
  if (h2 < 0) return null;
  let i = end - 1;
  while (i >= 0 && toks[i] === GAP) i -= 1;
  if (i < 0) return null;
  const h1 = hexValue(toks[i]!);
  if (h1 < 0) return null;
  i -= 1;
  while (i >= 0 && toks[i] === GAP) i -= 1;
  if (i < 0 || toks[i] !== PERCENT) return null;
  return { start: i, end, byte: (h1 << 4) | h2 };
}

function tripleEndingBefore(toks: Tokens, limit: number): Triple | null {
  let i = limit - 1;
  while (i >= 0 && toks[i] === GAP) i -= 1;
  if (i < 0) return null;
  return tripleEndingAt(toks, i);
}

// Returns the start index and code point of a valid strict-UTF-8 percent
// sequence ending at the top of the stack. Single ASCII triples reduce
// immediately; multi-byte sequences look back at most four triples across gaps.
function decodeSuffixStart(toks: Tokens): { start: number; cp: number } | null {
  const top = toks.length - 1;
  if (top < 0 || toks[top] === GAP) return null;
  const last = tripleEndingAt(toks, top);
  if (last === null) return null;
  if (last.byte < 0x80) return { start: last.start, cp: last.byte };
  if (last.byte > 0xbf) return null;
  const bytes = [last.byte];
  let limit = last.start;
  while (bytes.length < 4) {
    const prev = tripleEndingBefore(toks, limit);
    if (prev === null) return null;
    if (prev.byte >= 0x80 && prev.byte <= 0xbf) {
      bytes.unshift(prev.byte);
      limit = prev.start;
      continue;
    }
    const len = utf8Length(prev.byte);
    if (len !== bytes.length + 1) return null;
    const seq = [prev.byte, ...bytes];
    for (let k = 1; k < len; k += 1) {
      const range = contRange(seq[0]!, k);
      if (seq[k]! < range[0] || seq[k]! > range[1]) return null;
    }
    return { start: prev.start, cp: decodeUtf8(seq) };
  }
  return null;
}

// Terminal stripping and gap-aware percent fixed point share one stack:
// terminal output is appended to `out`, and a suffix percent escape is
// decoded immediately and fed back through the terminal state machine.
function canonicalize(uri: string): Tokens {
  const decoded = decodePercent(tokenize(uri));
  const out: Tokens = [];
  const feedback: Tokens = [];
  const frames: number[] = [];
  let state = TermState.Ground;
  let colonGap = 0;
  let pos = 0;

  const reduceSuffix = (): void => {
    for (;;) {
      const top = out.length - 1;
      if (top < 0) return;
      const last = out[top]!;
      if (last === GAP || hexValue(last) < 0) return;
      const triple = tripleEndingAt(out, top);
      if (triple === null) return;
      // Remove gaps inside the syntactic triple and between adjacent triples
      // of the same percent run, even when the bytes stay invalid literals.
      let changed = false;
      let start = triple.start;
      let h1idx = top - 1;
      while (h1idx > start && out[h1idx] === GAP) h1idx -= 1;
      if (h1idx !== start + 1 || top - 1 !== h1idx) {
        const h1tok = out[h1idx]!;
        const h2tok = out[top]!;
        out.length = start;
        out.push(PERCENT, h1tok, h2tok);
        changed = true;
      }
      const prev = tripleEndingBefore(out, start);
      if (prev !== null && start - 1 > prev.end) {
        out.splice(prev.end + 1, start - 1 - prev.end);
        changed = true;
      }
      if (changed) continue;
      const decodedSeq = decodeSuffixStart(out);
      if (decodedSeq === null) return;
      out.length = decodedSeq.start;
      feedback.push(decodedSeq.cp);
      return;
    }
  };

  const receive = (token: number): void => {
    out.push(token);
    reduceSuffix();
  };

  const emitGap = (): void => {
    if (frames.length > 0) {
      frames[frames.length - 1] = frames[frames.length - 1]! + 1;
    } else {
      receive(GAP);
    }
  };

  const spanGap = (): void => {
    if (frames.length > 0) {
      const outer = frames.pop()!;
      state = TermState.CsiColon;
      colonGap = outer + 1;
      return;
    }
    state = TermState.Ground;
    receive(GAP);
  };

  const startSpan = (token: number): boolean => {
    if (token === ESC) {
      state = TermState.Escape;
    } else if (token === C1_CSI) {
      state = TermState.Csi;
    } else if (token === C1_OSC) {
      state = TermState.Osc;
    } else if (
      token === C1_DCS ||
      token === C1_SOS ||
      token === C1_PM ||
      token === C1_APC
    ) {
      state = TermState.Str;
    } else {
      return false;
    }
    return true;
  };

  // Abort before the guarded colon: CSI-prefix gaps, colon visible, then
  // intervening removable-span gaps, then the slash/backslash itself.
  const fireGuard = (slash: number): void => {
    const after = colonGap;
    let before = 1;
    for (const frame of frames) before += 1 + frame;
    colonGap = 0;
    frames.length = 0;
    state = TermState.Ground;
    for (let i = 0; i < before; i += 1) receive(GAP);
    receive(COLON);
    for (let i = 0; i < after; i += 1) receive(GAP);
    receive(slash);
  };

  const step = (input: number): void => {
    let token = input;
    for (;;) {
      if (state === TermState.Ground) {
        if (startSpan(token)) return;
        if (isCtl(token)) {
          receive(GAP);
          return;
        }
        receive(token);
        return;
      }
      if (state === TermState.Escape) {
        if (token === 0x5b) {
          state = TermState.Csi;
          return;
        }
        if (token === 0x5d) {
          state = TermState.Osc;
          return;
        }
        if (
          token === 0x50 ||
          token === 0x5f ||
          token === 0x5e ||
          token === 0x58
        ) {
          state = TermState.Str;
          return;
        }
        if (
          token >= ESCAPE_INTERMEDIATE_MIN &&
          token <= ESCAPE_INTERMEDIATE_MAX
        ) {
          state = TermState.EscapeIntermediate;
          return;
        }
        if (token >= ESCAPE_FINAL_MIN && token <= ESCAPE_FINAL_MAX) {
          spanGap();
          return;
        }
        spanGap();
        continue;
      }
      if (state === TermState.EscapeIntermediate) {
        if (
          token >= ESCAPE_INTERMEDIATE_MIN &&
          token <= ESCAPE_INTERMEDIATE_MAX
        ) {
          return;
        }
        if (token >= ESCAPE_FINAL_MIN && token <= ESCAPE_FINAL_MAX) {
          spanGap();
          return;
        }
        spanGap();
        continue;
      }
      if (state === TermState.Csi) {
        if (token === COLON) {
          state = TermState.CsiColon;
          colonGap = 0;
          return;
        }
        if (token >= CSI_PARAM_MIN && token <= CSI_PARAM_MAX) return;
        if (token >= CSI_FINAL_MIN && token <= CSI_FINAL_MAX) {
          spanGap();
          return;
        }
        spanGap();
        continue;
      }
      if (state === TermState.CsiColon) {
        if (startSpan(token)) {
          frames.push(colonGap);
          colonGap = 0;
          return;
        }
        if (isCtl(token)) {
          colonGap += 1;
          return;
        }
        if (token === SLASH || token === BACKSLASH_CP) {
          fireGuard(token);
          return;
        }
        const gaps = colonGap;
        colonGap = 0;
        for (let i = 0; i < gaps; i += 1) emitGap();
        state = TermState.Csi;
        continue;
      }
      if (state === TermState.Osc) {
        if (token === BEL || token === C1_ST) {
          spanGap();
          return;
        }
        if (token === ESC) {
          state = TermState.OscEscape;
          return;
        }
        return;
      }
      if (state === TermState.OscEscape) {
        if (token === BACKSLASH_CP || token === BEL || token === C1_ST) {
          spanGap();
          return;
        }
        if (token === ESC) return;
        state = TermState.Osc;
        return;
      }
      if (state === TermState.Str) {
        if (token === C1_ST) {
          spanGap();
          return;
        }
        if (token === ESC) {
          state = TermState.StrEscape;
          return;
        }
        return;
      }
      if (state === TermState.StrEscape) {
        if (token === BACKSLASH_CP || token === C1_ST) {
          spanGap();
          return;
        }
        if (token === ESC) return;
        state = TermState.Str;
        return;
      }
      return;
    }
  };

  const drain = (): void => {
    for (;;) {
      if (feedback.length > 0) {
        step(feedback.pop()!);
      } else if (pos < decoded.length) {
        step(decoded[pos]!);
        pos += 1;
      } else {
        return;
      }
    }
  };

  drain();
  while (state !== TermState.Ground) {
    if (state === TermState.CsiColon) {
      const extra = colonGap;
      colonGap = 0;
      if (frames.length > 0) {
        const outer = frames.pop()!;
        state = TermState.CsiColon;
        colonGap = outer + 1 + extra;
      } else {
        state = TermState.Ground;
        receive(GAP);
        for (let i = 0; i < extra; i += 1) receive(GAP);
      }
    } else {
      spanGap();
    }
    drain();
  }
  return out;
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

const MARKERS = ['home', 'users', 'documents and settings'] as const;

/** Bitmask of pattern positions matching one ASCII-case-folded token. */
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
// Returns 1 for a home segment, 2 for a homePrefix, 0 for no match.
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

// A visible @ is a marker boundary for hidden-authority home-root matching:
// test each part as a standalone gap-tolerant marker candidate.
function hasAuthorityMarker(toks: Tokens): boolean {
  let start = 0;
  for (let i = 0; i <= toks.length; i += 1) {
    if (i !== toks.length && toks[i] !== AT) continue;
    if (i > start) {
      const part = trim(toks, start, i, false);
      if (part !== null && markerOf(part) !== 0) return true;
    }
    start = i + 1;
  }
  return false;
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

function pathSegs(segments: Segment[], toks: Tokens, from: number): void {
  let start = from;
  for (let i = from; i <= toks.length; i += 1) {
    if (i === toks.length || toks[i] === SLASH) {
      const trimmed = trim(toks, start, i, false);
      if (trimmed !== null) pushSeg(segments, trimmed);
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

// Gap-aware redaction over the canonical stream: scheme/authority fold,
// dot and home resolution, then display selection.
function analyze(uri: string): PathAnalysis & { display: string } {
  if (!FAST_BAD.test(uri)) {
    return { absolute: false, path: uri, parts: [], display: uri };
  }
  const toks = canonicalize(uri);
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
      // Hidden authority: drop all tokens, but keep hidden home-root meaning.
      const joined: Tokens = [];
      for (const [lo, hi] of region) {
        for (let i = lo; i < hi; i += 1) joined.push(src[i]!);
      }
      synth = hasAuthorityMarker(host) || hasAuthorityMarker(joined);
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
    // Synthetic home root keeps the user drop after normal path resolution.
    segs.push({ toks: HOME_TOKENS, kind: SegmentKind.Home, gap: false });
  }
  if (host0 !== null) pushSeg(segs, host0);
  pathSegs(segs, src, pStart);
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
