import {
  escapeBounds,
  isEscapeIntroducer,
  sanitizeSingleLineText,
  scanEscape,
  stripAnsi,
} from './text.js';

interface PathAnalysis {
  absolute: boolean;
  /** URI after cleaning and scheme removal, backslashes normalised. */
  path: string;
  /** Remaining display slices after drive, mount, dot and home rules. */
  parts: string[];
}

// Decoded text plus raw end offset per UTF-16 unit; the high bit marks frozen
// text and null maps one-to-one to raw.
interface D {
  t: string;
  e: Int32Array | null;
}

// Sanitized decoded view; m maps each clean unit to its decoded index.
interface V extends D {
  m: Int32Array | null;
}

// Kinds: 0 plain, 1 home, 2 drive token, 3 mnt, 4 mount letter, 5 file prefix.

const U = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const H = /^(?:Users|home|Documents and Settings)[. ]*$/i;
const F = /file:/iy;
const DR = /[a-z]:[\\/]/iy;
const B = /^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]$/u;
const N = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const SEP = /[\\/]/g;

// Analysis text removes ANSI/OSC, bidi, controls and edge whitespace.
function cl(value: string): string {
  return stripAnsi(value)
    .replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, '')
    .trim();
}

function hx(c: number): number {
  const l = c | 32;
  return c >= 48 && c <= 57 ? c - 48 : l >= 97 && l <= 102 ? l - 87 : -1;
}

// Raw offset after decoding `i` UTF-16 units of the current text.
function of(e: Int32Array | null, i: number): number {
  return i === 0 ? 0 : !e ? i : e[i - 1]! & 0x7fffffff;
}

// A valid, unfrozen `%XX` byte or -1.
function ba(t: string, e: Int32Array | null, at: number): number {
  if (at + 2 >= t.length || t.codePointAt(at) !== 37) return -1;
  if (e && (e[at]! < 0 || e[at + 1]! < 0 || e[at + 2]! < 0)) return -1;
  const high = hx(t.codePointAt(at + 1)!);
  const low = high < 0 ? -1 : hx(t.codePointAt(at + 2)!);
  return low < 0 ? -1 : (high << 4) | low;
}

function ul(b: number): number {
  return b < 0x80
    ? 1
    : b >= 0xc2 && b <= 0xdf
      ? 2
      : b >= 0xe0 && b <= 0xef
        ? 3
        : b >= 0xf0 && b <= 0xf4
          ? 4
          : 0;
}

function bs(
  t: string,
  e: Int32Array | null,
  p: number,
  b: number,
  n: number,
): number[] | null {
  const r = [b];
  while (r.length < n) {
    const x = ba(t, e, p + 3 * r.length);
    if (x < 0x80 || x > 0xbf) return null;
    r.push(x);
  }
  return r;
}

// One bounded pass. Valid escapes decode; an invalid UTF-8 leading byte
// freezes only its consumed bytes and later valid escapes still decode.
function ps(s: D): D | null {
  const { t, e } = s;
  const len = t.length;
  let found = t.indexOf('%');
  let ok = false;
  while (found !== -1) {
    const b = ba(t, e, found);
    if (b >= 0) {
      const n = ul(b);
      if (n === 1) {
        ok = true;
        break;
      }
      if (n > 1) {
        const n1 = ba(t, e, found + 3);
        if (n1 >= 0x80 && n1 <= 0xbf) {
          const r = bs(t, e, found, b, n);
          if (r) {
            try {
              U.decode(new Uint8Array(r));
              ok = true;
              break;
            } catch {
              // Invalid UTF-8 stays literal; keep scanning.
            }
          }
        }
      }
    }
    found = t.indexOf('%', found + 1);
  }
  if (!ok) return null;

  const oe = new Int32Array(len);
  const parts: string[] = [];
  let changed = false;
  let p = 0;
  let out = 0;
  const put = (v: string, at: number, frozen: boolean): void => {
    const marker = of(e, at) | (frozen ? 0x80000000 : 0);
    const end = out + v.length;
    oe.fill(marker, out, end);
    out = end;
    parts.push(v);
  };

  while (p < len) {
    const frozen = e && e[p]! < 0;
    if (frozen || t.codePointAt(p) !== 37) {
      let q = p + 1;
      if (frozen) {
        while (q < len && e[q]! < 0) q += 1;
      } else {
        q = t.indexOf('%', p + 1);
        if (q < 0) q = len;
      }
      if (e) oe.set(e.subarray(p, q), out);
      else for (let j = p; j < q; j += 1) oe[out + j - p] = j + 1;
      out += q - p;
      parts.push(t.slice(p, q));
      p = q;
      continue;
    }
    const b = ba(t, e, p);
    if (b < 0) {
      put('%', p + 1, true);
      p += 1;
      continue;
    }
    const n = ul(b);
    let good = n > 0;
    let used = n === 0 ? 1 : n;
    let val = n === 1 ? String.fromCodePoint(b) : '';
    if (good && n > 1) {
      const r = bs(t, e, p, b, n);
      if (!r) {
        good = false;
        used = 1;
        for (let at = p + 3; used < n; at += 3) {
          const x = ba(t, e, at);
          if (x < 0x80 || x > 0xbf) break;
          used += 1;
        }
      } else {
        try {
          val = U.decode(new Uint8Array(r));
        } catch {
          good = false;
        }
      }
    }
    if (good) {
      put(val, p + 3 * n, false);
      p += 3 * n;
      changed = true;
    } else {
      const q = p + 3 * used;
      put(t.slice(p, q), q, true);
      p = q;
    }
  }
  if (!changed) return null;
  return { t: parts.join(''), e: oe.subarray(0, out) };
}

const Qc = new Map<string, D>();

// Returns null when raw has no valid percent escape.
function dc(r: string): D | null {
  if (!/%(?:[0-9a-f]{2})/i.test(r)) return null;
  const h = Qc.get(r);
  if (h) return h;
  let s: D = { t: r, e: null };
  for (let n = 0; n < 4; n += 1) {
    const x = ps(s);
    if (!x) break;
    s = x;
  }
  // shortcut: short-URI cache capped at 256 entries; make per-run if memory
  // profiles ever show pressure.
  if (r.length <= 64) {
    if (Qc.size >= 256) Qc.clear();
    Qc.set(r, s);
  }
  return s;
}

function ib(c: number): boolean {
  if (c <= 0x9f) return c < 0x20 || c >= 0x7f;
  if (c <= 0x2ff) return c === 0xad;
  return B.test(String.fromCodePoint(c));
}

function vw(decoded: D): V {
  const t = decoded.t;
  if (!N.test(t)) return { t, e: decoded.e, m: null };
  const m = new Int32Array(t.length);
  const P: string[] = [];
  let out = 0;
  let run = 0;
  let bd: ReturnType<typeof escapeBounds> | undefined;
  for (let p = 0; p < t.length;) {
    const c = t.codePointAt(p)!;
    const z = c > 0xffff ? 2 : 1;
    let k = 0;
    if (isEscapeIntroducer(c)) {
      k = scanEscape(t, p, (bd ??= escapeBounds(t))).end;
    } else if (ib(c)) {
      k = p + z;
    }
    if (k === 0) {
      m[out] = p;
      if (z === 2) m[out + 1] = p;
      out += z;
      p += z;
      continue;
    }
    if (p > run) P.push(t.slice(run, p));
    p = Math.max(k, p + z);
    run = p;
  }
  if (run < t.length) P.push(t.slice(run));
  return {
    t: P.join(''),
    e: decoded.e,
    m: m.subarray(0, out),
  };
}

function bf(v: V, i: number): number {
  return of(v.e, v.m ? v.m[i]! : i);
}

function af(v: V, i: number): number {
  return of(v.e, (v.m ? v.m[i]! : i) + 1);
}

function sp(c: number): boolean {
  return c === 47 || c === 92;
}

function tr(t: string, i: number): number {
  while (i < t.length) {
    const c = t.codePointAt(i)!;
    if (c <= 0x20 || /\s/.test(t[i]!)) i += 1;
    else break;
  }
  return i;
}

function fa(t: string, i: number): boolean {
  F.lastIndex = i;
  return F.test(t);
}

function da(t: string, i: number): boolean {
  DR.lastIndex = i;
  return DR.test(t);
}

function ns(t: string, from: number): number {
  SEP.lastIndex = from;
  return SEP.exec(t)?.index ?? -1;
}

function es(v: V, i: number): boolean {
  return af(v, i) - bf(v, i) > 1;
}

function sg(a: string[], b: number[], w: string, x: string): void {
  if (x === '') return;
  const c = x.codePointAt(0)!;
  if (c === 46) {
    if (x === '..') {
      const t = b[b.length - 1];
      if (t !== undefined && t !== 1) {
        b.pop();
        a.pop();
      }
      return;
    }
    if (/^[. ]+$/.test(x)) return;
  }
  const l = c | 32;
  let k = 0;
  if (x.length === 1) {
    if (l >= 97 && l <= 122) k = 4;
  } else if (x.length === 2) {
    if (l >= 97 && l <= 122 && x.codePointAt(1) === 58) k = 2;
  } else if (x.length === 3 && l === 109 && /^mnt$/i.test(x)) {
    k = 3;
  } else if (l === 102 && fa(x, 0)) {
    k = 5;
  } else if ((l === 117 || l === 104 || l === 100) && H.test(x)) {
    k = 1;
  }
  a.push(w);
  b.push(k);
}

export function analyzePath(uri: string): PathAnalysis {
  const r = cl(uri).replaceAll('\\', '/');
  const d = dc(r);
  const v: V = d ? vw(d) : { t: r, e: null, m: null };
  const t = v.t;
  const len = t.length;
  let cur = tr(t, 0);
  let pv = 0;
  let pr = 0;

  // Repeated leading file: prefixes, literal or percent-encoded, are consumed
  // with one cursor over the sanitized decoded text.
  while (fa(t, cur)) {
    pr = af(v, cur + 4);
    cur += 5;
    pv = cur;
    cur = tr(t, cur);
  }

  const rs: string[] = [];
  const ks: number[] = [];
  let ss = pv;
  let sr = pr;
  let dd = false;
  const c0 = t.codePointAt(cur)!;
  const c1 = t.codePointAt(cur + 1)!;
  const abs = sp(c0) || da(t, cur);
  if (sp(c0) && sp(c1)) {
    let ap = cur + 2;
    for (;;) {
      const s = ns(t, ap);
      if (s < 0 || !es(v, s)) break;
      let a = s;
      while (a < len && sp(t.codePointAt(a)!) && es(v, a)) a += 1;
      if (t[a] !== '@') break;
      ap = a + 1;
    }
    const hs = ns(t, ap);
    const he = hs < 0 ? len : hs;
    let h = t.slice(ap, he).trim();
    const at = h.lastIndexOf('@');
    if (at >= 0) h = h.slice(at + 1).trim();
    if (h !== '' && !/^localhost$/i.test(h)) sg(rs, ks, h, h);
    ss = he;
    sr = he < len ? bf(v, he) : r.length;
    dd = true;
  }

  // Split the sanitized decoded path into segments, keeping raw slices.
  const hb = t.includes('\\');
  for (let p = ss; ;) {
    let q = hb ? ns(t, p) : t.indexOf('/', p);
    if (q < 0) q = len;
    if (q > p) {
      const re = q < len ? bf(v, q) : r.length;
      const x = t.slice(p, q).trim();
      sg(rs, ks, dd || t === r ? x : r.slice(sr, re).trim(), x);
    }
    if (q >= len) break;
    if (dd) dd = es(v, q);
    sr = af(v, q);
    p = q + 1;
  }

  if (rs.length > 0 && ks[0] === 2) {
    rs.shift();
    ks.shift();
  }
  if (rs.length > 1 && ks[0] === 3 && ks[1] === 4) {
    rs.splice(0, 2);
    ks.splice(0, 2);
  }
  // Drop drive-like and file-scheme-like segments before the home rule so they
  // cannot absorb the dropped user segment or destabilise the emitted prefix.
  let w = 0;
  for (let i = 0; i < rs.length; i += 1) {
    const k = ks[i]!;
    if (k === 2 || k === 5) continue;
    rs[w] = rs[i]!;
    ks[w] = k;
    w += 1;
  }
  rs.length = w;
  ks.length = w;

  w = 0;
  for (let i = 0; i < rs.length; i += 1) {
    if (ks[i] === 1) {
      let n = i + 1;
      while (n < rs.length && ks[n] === 1) n += 1;
      i = n;
    } else {
      rs[w] = rs[i]!;
      w += 1;
    }
  }
  rs.length = w;
  return {
    absolute: abs,
    path: r.slice(pr).trim(),
    parts: rs,
  };
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = analyzePath(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  const marker = parts.lastIndexOf('features');
  const shown = marker >= 0 ? parts.slice(marker) : parts.slice(-3);
  return sanitizeSingleLineText(shown.join('/'));
}
