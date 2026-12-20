import {
  escapeBounds,
  isEscapeIntroducer,
  sanitizeSingleLineText,
  scanEscape,
} from './text.js';

interface PathAnalysis {
  absolute: boolean;
  /** URI after cleaning and scheme removal, backslashes normalised. */
  path: string;
  /** Remaining display slices after drive, mount, dot and home rules. */
  parts: string[];
}

// Analysis view. t is the text; b/a hold the raw boundary before/after each
// UTF-16 unit relative to the cleaned raw string, or null for identity. In b,
// bit 31 marks frozen text and the low 31 bits hold the raw start offset.
// Removal gaps stay visible because b/a keep exact raw slice boundaries.
// Legend: V/t/b/a = view/text/raw begin/raw after; bf/af = raw boundaries;
// wd = wide (encoded) raw unit; ps = one decode pass; vw = sanitize view;
// dc = cached decode; Qc = 256-entry short raw-URI cache; hx = hex nibble;
// ba = percent byte; ul = UTF-8 byte length; bs = UTF-8 byte list; ib =
// non-printable; sp = separator; tr = skip leading whitespace; fa = file:
// prefix; da = drive+separator; ns = next separator; sg = classify/push
// segment. Constants: U = fatal UTF-8 decoder; H = home token regex; F =
// file: regex; DR = drive regex; B = single control regex; N = control
// search; SEP = separator search. Locals: P/nb/na = parts/begins/afters;
// rs/ks = display slices/kinds; pv/pr = post-prefix position/raw offset;
// ss/sr = segment position/raw offset; dd = decoded-authority remainder flag;
// hb = has backslash; ap/h/hs/he = authority scan; w = compact cursor; e/r =
// removed-span end/last emitted index; bd = escape bounds cache; seg/hm/sh/at
// = last kept separator+1/joined-home flag/short-prefix guard/first kept
// char after the span; y/q/d = lookup cursor/UTF-16 width/char; z = UTF-16
// width; o = output index.
interface V {
  t: string;
  b: Int32Array | null;
  a: Int32Array | null;
}

// Kinds: 0 plain, 1 home, 2 drive token, 3 mnt, 4 mount letter, 5 file prefix.

const U = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const H = /^(?:Users|home|Documents and Settings)[. ]*$/i;
const F = /file:/iy;
const DR = /[a-z]:[\\/]/iy;
const B = /^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]$/u;
const N = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const SEP = /[\\/]/g;

const bf = (v: V, i: number): number => (v.b ? v.b[i]! & 0x7fffffff : i);
const af = (v: V, i: number): number => (v.a ? v.a[i]! : i + 1);
const wd = (v: V, i: number): boolean => af(v, i) - bf(v, i) > 1;

function hx(c: number): number {
  const l = c | 32;
  return c >= 48 && c <= 57 ? c - 48 : l >= 97 && l <= 102 ? l - 87 : -1;
}

// A valid, unfrozen `%XX` byte or -1.
function ba(s: V, at: number): number {
  const t = s.t;
  const e = s.b;
  if (at + 2 >= t.length || t.codePointAt(at) !== 37) return -1;
  if (e && (e[at]! < 0 || e[at + 1]! < 0 || e[at + 2]! < 0)) return -1;
  const h = hx(t.codePointAt(at + 1)!);
  const l = h < 0 ? -1 : hx(t.codePointAt(at + 2)!);
  return l < 0 ? -1 : (h << 4) | l;
}

const ul = (b: number): number =>
  b < 0x80
    ? 1
    : b >= 0xc2 && b <= 0xdf
      ? 2
      : b >= 0xe0 && b <= 0xef
        ? 3
        : b >= 0xf0 && b <= 0xf4
          ? 4
          : 0;

function bs(s: V, p: number, b: number, n: number): number[] | null {
  const r = [b];
  while (r.length < n) {
    const x = ba(s, p + 3 * r.length);
    if ((x & 0xc0) !== 0x80) return null;
    r.push(x);
  }
  return r;
}

// One bounded pass. Valid escapes decode; an invalid UTF-8 leading byte
// freezes only its consumed bytes and later valid escapes still decode.
function ps(s: V): V | null {
  const { t } = s;
  const len = t.length;
  let f = t.indexOf('%');
  let ok = false;
  while (f !== -1) {
    const b = ba(s, f);
    if (b >= 0) {
      const n = ul(b);
      if (n === 1) {
        ok = true;
        break;
      }
      if (n > 1 && (ba(s, f + 3) & 0xc0) === 0x80) {
        const r = bs(s, f, b, n);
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
    f = t.indexOf('%', f + 1);
  }
  if (!ok) return null;

  const nb = new Int32Array(len);
  const na = new Int32Array(len);
  const P: string[] = [];
  let ch = false;
  let p = 0;
  let o = 0;
  const put = (v: string, st: number, en: number, fr: boolean): void => {
    const k = st | (fr ? 0x80000000 : 0);
    const q = o + v.length;
    nb.fill(k, o, q);
    na.fill(en, o, q);
    o = q;
    P.push(v);
  };

  while (p < len) {
    const fr = s.b !== null && s.b[p]! < 0;
    if (fr || t.codePointAt(p) !== 37) {
      let q = p + 1;
      if (fr) {
        while (q < len && s.b![q]! < 0) q += 1;
      } else {
        q = t.indexOf('%', p + 1);
        if (q < 0) q = len;
      }
      if (s.b) {
        nb.set(s.b.subarray(p, q), o);
        na.set(s.a!.subarray(p, q), o);
      } else {
        for (let j = 0; j < q - p; j += 1) {
          nb[o + j] = p + j;
          na[o + j] = p + j + 1;
        }
      }
      o += q - p;
      P.push(t.slice(p, q));
      p = q;
      continue;
    }
    const b = ba(s, p);
    if (b < 0) {
      put('%', bf(s, p), af(s, p), true);
      p += 1;
      continue;
    }
    const n = ul(b);
    let g = n > 0,
      u = n || 1,
      v = n === 1 ? String.fromCodePoint(b) : '';
    if (n > 1) {
      const r = bs(s, p, b, n);
      if (!r) {
        g = false;
        u = 1;
        while (u < n && (ba(s, p + 3 * u) & 0xc0) === 0x80) u += 1;
      } else {
        try {
          v = U.decode(new Uint8Array(r));
        } catch {
          g = false;
        }
      }
    }
    if (g) {
      const q = p + 3 * n;
      put(v, bf(s, p), af(s, q - 1), false);
      p = q;
      ch = true;
    } else {
      const q = p + 3 * u;
      put(t.slice(p, q), bf(s, p), af(s, q - 1), true);
      p = q;
    }
  }
  return ch
    ? { t: P.join(''), b: nb.subarray(0, o), a: na.subarray(0, o) }
    : null;
}

// Removes decoded ANSI/controls and clears frozen bits so newly adjacent
// escapes can decode on the next pass. An escape span containing a separator
// contributes a separator unless the joined neighbours already match a home
// token (so ho<OSC>me still de-homes) or the next kept char is `@`.
function vw(s: V): V {
  const { t } = s;
  if (!N.test(t)) return s;
  const nb = new Int32Array(t.length);
  const na = new Int32Array(t.length);
  const P: string[] = [];
  let o = 0;
  let r = 0;
  let hm = false;
  let seg = 0;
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
      if (sp(c)) {
        hm = false;
        seg = p + 1;
      }
      for (let j = 0; j < z; j += 1) {
        const u = p + j;
        nb[o + j] = s.b ? s.b[u]! & 0x7fffffff : u;
        na[o + j] = s.a ? s.a[u]! : u + 1;
      }
      o += z;
      p += z;
      continue;
    }
    if (p > r) P.push(t.slice(r, p));
    const e = Math.max(k, p + z);
    if (/[\\/]/.test(t.slice(p, e))) {
      let y = e;
      const sh = p - seg < 64;
      let j = sh ? t.slice(seg, p) : '';
      let at = 0;
      while (y < t.length && y - e < 64) {
        const d = t.codePointAt(y)!;
        const q = d > 0xffff ? 2 : 1;
        if (sp(d)) break;
        if (isEscapeIntroducer(d))
          y = scanEscape(t, y, (bd ??= escapeBounds(t))).end;
        else if (ib(d)) y += q;
        else {
          at ||= d;
          j += t[y]!;
          y += q;
        }
      }
      if (sh) hm ||= H.test(j);
      if (!hm && at !== 64) {
        nb[o] = bf(s, p);
        na[o] = af(s, e - 1);
        P.push('/');
        o += 1;
      }
    }
    p = e;
    r = p;
  }
  if (r < t.length) P.push(t.slice(r));
  return { t: P.join(''), b: nb.subarray(0, o), a: na.subarray(0, o) };
}

const Qc = new Map<string, V>();

// Decodes and sanitizes cleaned raw text, bounded at four passes. The clean
// step removes literal ANSI/controls before decoding; escape spans containing
// a separator contribute a separator in the trimmed cleaned raw string unless
// the joined neighbours form a home token or the next kept char is `@`. Short
// raw-URI cache holds at most 256 decoded views; an identity view is never
// cached.
function dc(r: string): V {
  let v: V = { t: r, b: null, a: null };
  if (/%(?:[0-9a-f]{2})/i.test(r)) {
    const h = Qc.get(r);
    if (h) return h;
    for (let n = 0; n < 4; n += 1) {
      const d = ps(v);
      if (!d) break;
      v = vw(d);
    }
    if (r.length <= 64 && v.b) {
      if (Qc.size >= 256) Qc.clear();
      Qc.set(r, v);
    }
  }
  return v;
}

function ib(c: number): boolean {
  return c <= 0x9f
    ? c < 0x20 || c >= 0x7f
    : c <= 0x2ff
      ? c === 0xad
      : B.test(String.fromCodePoint(c));
}

const sp = (c: number): boolean => c === 47 || c === 92;

function tr(t: string, i: number): number {
  while (i < t.length && (t.codePointAt(i)! <= 0x20 || /\s/.test(t[i]!))) {
    i += 1;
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
  if (x.length === 1) k = l >= 97 && l <= 122 ? 4 : 0;
  else if (x.length === 2)
    k = l >= 97 && l <= 122 && x.codePointAt(1) === 58 ? 2 : 0;
  else if (x.length === 3 && l === 109 && /^mnt$/i.test(x)) k = 3;
  else if (l === 102 && fa(x, 0)) k = 5;
  else if ((l === 117 || l === 104 || l === 100) && H.test(x)) k = 1;
  a.push(w);
  b.push(k);
}

export function analyzePath(uri: string): PathAnalysis {
  const r = vw({ t: uri, b: null, a: null }).t.trim().replaceAll('\\', '/');
  const v = dc(r);
  const { t } = v;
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
  if (!abs) return { absolute: false, path: r.slice(pr).trim(), parts: [] };
  if (sp(c0) && sp(c1)) {
    let ap = cur + 2;
    for (;;) {
      const s = ns(t, ap);
      if (s < 0 || !wd(v, s)) break;
      let a = s;
      while (a < len && sp(t.codePointAt(a)!) && wd(v, a)) a += 1;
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
    if (dd) dd = wd(v, q);
    sr = af(v, q);
    p = q + 1;
  }

  if (ks[0] === 2) {
    rs.shift();
    ks.shift();
  }
  if (ks[0] === 3 && ks[1] === 4) {
    rs.splice(0, 2);
    ks.splice(0, 2);
  }
  // Drop drive-like and file-scheme-like segments before the home rule so they
  // cannot absorb the dropped user segment or destabilise the emitted prefix.
  let w = 0;
  for (let i = 0; i < rs.length; i += 1) {
    const k = ks[i]!;
    if (k !== 2 && k !== 5) {
      rs[w] = rs[i]!;
      ks[w] = k;
      w += 1;
    }
  }
  rs.length = w;
  ks.length = w;

  w = 0;
  for (let i = 0; i < rs.length; i += 1) {
    if (ks[i] === 1) while (++i < rs.length && ks[i] === 1);
    else rs[w++] = rs[i]!;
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
  return sanitizeSingleLineText(
    (marker >= 0 ? parts.slice(marker) : parts.slice(-3)).join('/'),
  );
}
