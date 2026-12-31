const BIDI_CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
// ESC, C0 controls other than tab/newline (including CR), DEL and C1 controls.
// oxlint-disable-next-line no-control-regex -- the C0/C1 control ranges are stripped from report text
const ANSI_CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/;
const STRING_INTRODUCERS = new Set([0x90, 0x98, 0x9d, 0x9e, 0x9f]);

export function isBidiControl(code: number): boolean {
  return (
    code === 0x061c ||
    code === 0x200e ||
    code === 0x200f ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

export function stripBidiControls(value: string): string {
  return value.replaceAll(BIDI_CONTROLS, '');
}

/** Fixed order by UTF-16 code units; the host locale and ICU do not participate. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Keeps a path or label on one line in confirmations and error output. */
export function oneLine(value: string): string {
  return value.replaceAll(
    // oxlint-disable-next-line no-control-regex -- the C0/C1 control and bidi mark ranges become spaces
    /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,
    ' ',
  );
}

/** First line only, trimmed; a leading empty line does not fall through. */
export function firstLine(message: string): string {
  return message.split(/\r?\n/)[0]?.trim() ?? '';
}

/** A short, control-free rendering of an unexpected value for an error message. */
export function excerpt(value: unknown): string {
  let text: string;
  try {
    text =
      typeof value === 'string'
        ? value
        : typeof value === 'number'
          ? String(value)
          : (JSON.stringify(value) ?? String(value));
  } catch {
    text = String(value);
  }
  const flat = oneLine(text);
  return JSON.stringify(flat.length > 40 ? `${flat.slice(0, 40)}…` : flat);
}

const hex = (c: number): boolean =>
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102);
const pct = (t: string, i: number): boolean =>
  t.codePointAt(i) === 37 &&
  hex(t.codePointAt(i + 1)! | 32) &&
  hex(t.codePointAt(i + 2)! | 32);

// Returns the index just past the CSI sequence that starts at `start`, where
// `start` is the `[` byte of ESC `[` or the single C1 CSI byte.
function csi(text: string, start: number): EscapeScan {
  let index = start + 1;
  while (index < text.length) {
    const code = text.codePointAt(index) ?? 0;
    // A drive colon belongs to the path, not to a CSI parameter list.
    if (
      code < 48 ||
      code > 63 ||
      (code === 58 && (text[index + 1] === '/' || text[index + 1] === '\\'))
    )
      break;
    index += 1;
  }
  while (
    index < text.length &&
    (text.codePointAt(index) ?? 0) >= 0x20 &&
    (text.codePointAt(index) ?? 0) <= 0x2f &&
    !pct(text, index)
  ) {
    index += 1;
  }
  if (index >= text.length) return { end: index };
  const final = text.codePointAt(index) ?? 0;
  const end =
    final > 0xffff
      ? index + 2
      : final >= 0x40 && final <= 0x7e
        ? index + 1
        : index;
  return end > start + 1 && text[end - 1] === 'm'
    ? { end, sgr: text.slice(start + 1, end - 1) }
    : { end };
}

export interface EscapeBounds {
  /** Index of the rightmost ST terminator (U+009C or ESC \), or -1. */
  st: number;
  /** Index of the rightmost BEL (U+0007), or -1. */
  bel: number;
}

/** One reverse scan gives every escape lookup a constant-time miss path. */
export function escapeBounds(text: string): EscapeBounds {
  let st = -1;
  let bel = -1;
  for (let index = text.length - 1; index >= 0; index -= 1) {
    const unit = text.codePointAt(index) ?? 0;
    if (unit === 0x07) {
      if (bel < 0) bel = index;
    } else if (
      st < 0 &&
      (unit === 0x9c || (unit === 0x1b && text.codePointAt(index + 1) === 0x5c))
    ) {
      st = index;
    }
    if (st >= 0 && bel >= 0) break;
  }
  return { st, bel };
}

// Returns the index just past an OSC/DCS/APC/PM/SOS payload, or undefined when
// the payload is unterminated.
function stringEnd(
  text: string,
  start: number,
  allowBel: boolean,
  bounds?: EscapeBounds,
): number | undefined {
  if (
    bounds !== undefined &&
    (allowBel ? Math.max(bounds.st, bounds.bel) : bounds.st) < start
  ) {
    return undefined;
  }
  let end = start;
  while (end < text.length) {
    if (allowBel && text[end] === '\u0007') return end + 1;
    if (text[end] === '\u009c') return end + 1;
    if (text[end] === '\u001b' && text[end + 1] === '\\') return end + 2;
    end += 1;
  }
  return undefined;
}

export interface EscapeScan {
  /** Index just past the escape sequence. */
  end: number;
  /** SGR parameters when the sequence is a Select Graphic Rendition. */
  sgr?: string;
}

export function isEscapeIntroducer(code: number): boolean {
  return code === 0x1b || code === 0x9b || STRING_INTRODUCERS.has(code);
}

// Scans one escape sequence starting at ESC or a C1 introducer. Handles CSI,
// OSC, DCS, APC, PM and SOS, all terminated by ST, plus two-byte designators
// with intermediates. Callers pass one shared escapeBounds result per text so
// repeated terminated or unterminated 8-bit introducers stay linear.
export function scanEscape(
  text: string,
  start: number,
  bounds: EscapeBounds,
): EscapeScan {
  const first = text.codePointAt(start) ?? 0;

  if (first === 0x9b) return csi(text, start);

  if (STRING_INTRODUCERS.has(first)) {
    // A stray 8-bit control without a terminator loses only the byte; the
    // following text is not swallowed.
    return {
      end: stringEnd(text, start + 1, first === 0x9d, bounds) ?? start + 1,
    };
  }

  let index = start + 1;
  if (index >= text.length) return { end: index };
  const introducer = text[index] ?? '';

  if (introducer === '[') return csi(text, index);

  if (
    introducer === ']' ||
    introducer === 'P' ||
    introducer === '_' ||
    introducer === '^' ||
    introducer === 'X'
  ) {
    return {
      end:
        stringEnd(text, index + 1, introducer === ']', bounds) ?? text.length,
    };
  }

  let end = index;
  while (
    end < text.length &&
    (text.codePointAt(end) ?? 0) >= 0x20 &&
    (text.codePointAt(end) ?? 0) <= 0x2f &&
    !pct(text, end)
  ) {
    end += 1;
  }
  if (
    end < text.length &&
    (text.codePointAt(end) ?? 0) >= 0x30 &&
    (text.codePointAt(end) ?? 0) <= 0x7e
  ) {
    end += 1;
  }
  return { end };
}

function isControl(code: number): boolean {
  return (
    code === 0x7f ||
    (code >= 0x80 && code <= 0x9f) ||
    (code < 0x20 && code !== 0x09 && code !== 0x0a)
  );
}

export function sanitizeSingleLineText(value: string): string {
  return stripBidiControls(stripAnsi(value))
    .replaceAll(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    .trim();
}

const INLINE_MARKDOWN_SPECIALS = /[\\`*_[\]<>|!#]/g;

/** Escapes inline Markdown punctuation; callers sanitize and collapse lines first. */
export function escapeInlineMarkdown(value: string): string {
  return value.replaceAll(INLINE_MARKDOWN_SPECIALS, '\\$&');
}

export function truncateCodePoints(text: string, limit: number): string {
  if (text.length <= limit) return text;
  let end = 0;
  for (let count = 0; count < limit && end < text.length; count += 1) {
    end += (text.codePointAt(end) ?? 0) > 0xffff ? 2 : 1;
  }
  return text.slice(0, end);
}

/**
 * Removes ANSI escape sequences, including 8-bit C1 escapes, and other terminal
 * controls; CR is stripped without a space like other C0 controls. Newlines and
 * tabs are kept so copied and summarised text stays readable.
 */
export function stripAnsi(text: string): string {
  // Most step and hook messages carry no terminal controls. `npm run bench:ansi`
  // measures this early return at roughly 7-10x the scan on the reference host;
  // a ratio below the 1.5x floor reports `review`, and removing the fast path
  // is a separate change.
  if (!ANSI_CONTROLS.test(text)) return text;

  let output = '';
  let chunkStart = 0;
  let bounds: EscapeBounds | undefined;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.codePointAt(index) ?? 0;
    const escape = isEscapeIntroducer(code);
    if (escape || isControl(code)) {
      if (index > chunkStart) output += text.slice(chunkStart, index);
      if (escape) {
        bounds ??= escapeBounds(text);
        index = scanEscape(text, index, bounds).end - 1;
      }
      chunkStart = index + 1;
    }
  }
  return output + text.slice(chunkStart);
}
