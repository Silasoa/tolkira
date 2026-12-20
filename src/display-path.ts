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
interface PartObj {
  w: string;
  l?: string;
  t?: string;
  b?: string;
}
type Part = string | PartObj;
interface Analysis extends Omit<PathAnalysis, 'parts'> {
  parts: Part[];
}

// Analysis view. t is the cleaned/decoded text; b/a hold raw start/end
// offsets per UTF-16 unit into the raw base string, or null for identity.
// In b, bit 31 marks frozen text, bit 30 (WF) marks a contributed separator
// (also used by `wd`; decoded escapes are wide through their raw span length,
// not WF), bit 29 (PF) marks a provisional contributed separator, and the low
// 29 bits (OF) hold the raw start offset. V.r optionally holds the compact
// literal raw base (synthetic separators excluded); base maps point into it.
// Removal gaps stay visible because b/a keep exact raw slice boundaries.
// Part strings are plain; an edge-trimmed PartObj keeps w with l/t/b variants
// (leading/trailing/both kept-boundary raw slices, raw source dropped).
//
// Top-level helpers/constants: bf/af = raw start/end offset (bf masks flags);
// wd = wide unit (WF or raw width >1); hp = provisional flag scan; hl = slash
// or backslash scan in a span; hx = hex nibble; ba = valid unfrozen percent
// byte; ul = UTF-8 byte length; bs = UTF-8 continuation list; ib =
// non-printable; sp = separator; tr = skip leading whitespace; fa/da = file:
// prefix or drive+separator test; ns = next separator; sg = classify/push
// segment; U = fatal UTF-8 decoder; H = whole home token regex; HP = home
// token prefix regex; FS = repeated file: token regex; F/DR = sticky
// file:/drive regexes; B = single control regex; N = control search; SEP =
// separator search; WF/PF/OF = contributed-wide/provisional/offset bits; Qc =
// 256-entry short raw-URI cache. `hs` is a local authority next-separator
// search in `run`, not a helper.
//
// ps(s): one bounded decode pass. len/t = text length/text; f = percent scan
// cursor; ok = whether any escape decodes; b = percent byte; n = UTF-8 byte
// length; r = continuation byte list; g/u = decoded flag/consumed byte count;
// v = replacement text; q = decoded span end; nb/na/P = new begin/end maps
// and pieces; ch = changed flag; p/o = source/output cursor; fr = frozen
// source unit in the decode loop; put(w,st,en,fr) appends w with raw
// boundaries and frozen flag.
//
// vw(s): sanitize view. Pass one builds decisions D per candidate gap (removed
// span containing / or \, counted per slash-bearing escape span to preserve
// multiplicity, or a PF provisional separator) and outLen; pass two emits
// P/nb/na and, for literal base views, compact raw R (synthetic separators
// excluded; V.r set when any kept). Per region between true kept separators:
// rp = token slices; T = kept token text (removed spans and provisional
// separators excluded); tl = T length; C = candidate token positions with
// duplicates preserved; ts = trimmed T; reg = region index; sepRun = preceding
// consecutive true separator count; ok0/empty1 = leading scheme/empty region
// authority flags; auth = current region is authority host token; sp = region
// ending separator index; rs = kept slice start; ended = region ended by a
// true separator; sl = count of slash-bearing escape spans in a removal run;
// c/z/k/c2/z2/e2 = code point/width/removed end/next code point/next
// width/next escape end; eb = escapeBounds cache; p = scan cursor.
// Decision locals: cs = current token start; authOn = authority token active;
// clsCs/clsEnd = cached home/file/drive or home-prefix match bounds; aAt/aHost
// = authority @ index / localhost prefix flag; q/cj/keep = grouped candidate
// position/group end/decision; inEsc = gap inside kept %HH; m/HP.lastIndex =
// home prefix match; x/e = scan end / match end; c0 = lowercased ASCII
// check; h0 = host start; rr = right separator run. Pass two: di = decision
// cursor; gs/ge = removed gap bounds; base = literal input flag; any = kept
// contributed-separator flag (sets V.r); rl = compact raw output length; o =
// output index; R = compact raw pieces; pc(a,b) copies a kept range with maps;
// rs/p = pending kept start/scan cursor; u = map copy loop index; k = reused
// decision; PF/WF flags preserved on copied maps.
//
// dc(s): decode loop. v/d = current/pass view; key/h = cache key/cached view
// (short unkeyed raw views keyed by t when length <= 64, 256 entries); n =
// pass counter. run(uri): shared analysis. base/r/v = literal view/raw slice
// source/decoded view; tt/st/en = trimmed view/start/end; t/len = analysis
// text/length; cur/pv/pr = post-prefix cursor/post-prefix view position/raw
// prefix offset; fa/da/sp/c0/c1 = prefix tests; abs = absolute flag; path/st/i
// = relative raw path builder result/start/cursor; ss = segment slice start
// view index; sr = raw slice start offset; dd = decoded authority remainder
// flag; rs/ks = display parts/kinds; hb = has backslash; ap/s/a/at/hs/he/h =
// authority scan (s = next-separator result, hs = host ending separator); p/q/
// x/w/re = segment scan/end/view text/raw slice/raw end; n = pushed part
// index; bs/be = kept first/last raw boundaries; o = PartObj trimmed variant;
// i/w = compact filter cursors. analyzePath wraps run and maps Part objects to
// their w strings; displayUri selects the features marker or last three parts
// and uses l/t/b trimmed variants at output edges. Single letters d, e, r, k,
// q, c, f, g, u, h, l and n are context-dependent above (for example c is a
// code point in vw/hl but a char code in hx; e is an end index in spans and a
// token-match end in decisions; r is a result/byte list/raw slice; k is a
// removed end/kind/decision; q is a scan/segment/candidate/token position; f
// is a scan cursor/frozen flag/file prefix; g/u are UTF-8 state or loop
// indices; h is a host/string/cached view; l is a length/nibble/list; n is a
// UTF-8 length/pass counter/part index; s is the input view/string; d is a
// pass/half/digit cursor).
interface V {
  t: string;
  b: Int32Array | null;
  a: Int32Array | null;
  r?: string;
}

// Kinds: 0 plain, 1 home, 2 drive token, 3 mnt, 4 mount letter, 5 file prefix.

const U = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const H = /^(?:Users|home|Documents and Settings)[. ]*$/i;
const HP = /(?:Users|home|Documents and Settings)[. ]*/iy;
const FS = /^(?:file:)+$/i;
const F = /file:/iy;
const DR = /[a-z]:[\\/]/iy;
const B = /^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]$/u;
const N = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const SEP = /[\\/]/g;
const WF = 0x40000000;
const PF = 0x20000000;
const OF = 0x1fffffff;

const bf = (v: V, i: number): number => (v.b ? v.b[i]! & OF : i);
const af = (v: V, i: number): number => (v.a ? v.a[i]! : i + 1);
const wd = (v: V, i: number): boolean =>
  (v.b ? (v.b[i]! & WF) !== 0 : false) || af(v, i) - bf(v, i) > 1;
function hp(s: V): boolean {
  const e = s.b;
  if (!e) return false;
  for (let i = 0; i < e.length; i += 1) if (e[i]! & PF) return true;
  return false;
}
function hl(t: string, a: number, b: number): boolean {
  for (let i = a; i < b; i += 1) {
    const c = t.codePointAt(i);
    if (c === 47 || c === 92) return true;
  }
  return false;
}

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

// Removes literal controls and coded escapes, rebuilding a raw-offset view.
// A removed span containing a separator contributes a provisional separator
// only when the complete kept tokens around it need one.
function vw(s: V): V {
  const { t } = s;
  if (!N.test(t) && !hp(s)) return s;
  const len = t.length;
  const D: number[] = [];
  let outLen = 0;
  let eb: ReturnType<typeof escapeBounds> | undefined;
  let sepRun = 0;
  let reg = 0;
  let ok0 = false;
  let empty1 = false;
  let p = 0;
  while (p < len) {
    const rp: string[] = [];
    const C: number[] = [];
    let tl = 0;
    let rs = p;
    let ended = false;
    let sp = -1;
    while (p < len) {
      const c = t.codePointAt(p)!;
      const z = c > 0xffff ? 2 : 1;
      if (s.b && s.b[p]! & PF) {
        if (p > rs) {
          rp.push(t.slice(rs, p));
          tl += p - rs;
        }
        C.push(tl);
        p += 1;
        rs = p;
        continue;
      }
      let k = 0;
      if (isEscapeIntroducer(c))
        k = scanEscape(t, p, (eb ??= escapeBounds(t))).end;
      else if (ib(c)) k = p + z;
      if (k > p) {
        if (p > rs) {
          rp.push(t.slice(rs, p));
          tl += p - rs;
        }
        let sl = hl(t, p, k) ? 1 : 0;
        p = k;
        while (p < len) {
          const c2 = t.codePointAt(p)!;
          const z2 = c2 > 0xffff ? 2 : 1;
          if (s.b && s.b[p]! & PF) break;
          if (isEscapeIntroducer(c2)) {
            const e2 = scanEscape(t, p, (eb ??= escapeBounds(t))).end;
            if (hl(t, p, e2)) sl += 1;
            p = e2;
          } else if (ib(c2)) p += z2;
          else break;
        }
        for (let n = 0; n < sl; n += 1) C.push(tl);
        rs = p;
        continue;
      }
      if (c === 47 || c === 92) {
        if (p > rs) {
          rp.push(t.slice(rs, p));
          tl += p - rs;
        }
        sp = p;
        p += 1;
        rs = p;
        ended = true;
        break;
      }
      p += z;
    }
    if (p > rs) {
      rp.push(t.slice(rs, p));
      tl += p - rs;
    }
    outLen += tl + (ended ? 1 : 0);
    const T = rp.length ? rp.join('') : '';
    const ts = T.trim();
    if (reg === 0) ok0 = ts === '' || FS.test(ts);
    if (reg === 1) empty1 = T === '';
    const auth = reg === 2 && ok0 && empty1;
    let cs = 0;
    let authOn = auth;
    let clsCs = -1;
    let clsEnd = 0;
    let aAt = -2;
    let aHost = false;
    for (let ci = 0; ci < C.length;) {
      const q = C[ci]!;
      let cj = ci + 1;
      while (cj < C.length && C[cj] === q) cj += 1;
      let keep = 0;
      if (q === 0 && cs === 0) {
        if (tl === 0) {
          if (ended && sepRun === 0) keep = 1;
        } else if (sepRun < 2) {
          keep = 1;
        }
      } else if (q === tl && ended) {
        let rr = 1;
        let x = sp + 1;
        while (rr < 2 && x < len) {
          const c2 = t.codePointAt(x)!;
          const z2 = c2 > 0xffff ? 2 : 1;
          if (s.b && s.b[x]! & PF) break;
          if (isEscapeIntroducer(c2)) {
            x = scanEscape(t, x, (eb ??= escapeBounds(t))).end;
            continue;
          }
          if (ib(c2)) {
            x += z2;
            continue;
          }
          if (c2 === 47 || c2 === 92) {
            rr += 1;
            x += 1;
            continue;
          }
          break;
        }
        if (rr === 1) keep = 1;
      } else if (q === tl && !ended) {
        keep = 0;
      } else if (q > cs && q < tl) {
        const inEsc =
          (T[q - 1] === '%' &&
            q + 1 < tl &&
            hx(T.codePointAt(q)!) >= 0 &&
            hx(T.codePointAt(q + 1)!) >= 0) ||
          (q > 1 &&
            T[q - 2] === '%' &&
            hx(T.codePointAt(q - 1)!) >= 0 &&
            hx(T.codePointAt(q)!) >= 0);
        if (!inEsc) {
          if (clsCs !== cs) {
            HP.lastIndex = cs;
            const m = HP.exec(T);
            let e = m ? cs + m[0].length : 0;
            let x = cs;
            while (x + 5 <= tl) {
              if (T.slice(x, x + 5).toLowerCase() !== 'file:') break;
              x += 5;
            }
            if (x > cs) {
              if (x + 1 < tl) {
                const c0 = T.codePointAt(x)! | 32;
                if (c0 >= 97 && c0 <= 122 && T[x + 1] === ':') x += 2;
              }
              if (x > e) e = x;
            } else if (cs + 1 < tl) {
              const c0 = T.codePointAt(cs)! | 32;
              if (c0 >= 97 && c0 <= 122 && T[cs + 1] === ':') e = cs + 2;
            }
            clsCs = cs;
            clsEnd = e;
          }
          if (authOn) {
            if (q >= clsEnd) {
              if (aAt === -2) {
                aAt = T.lastIndexOf('@');
                aHost =
                  T.slice(aAt + 1, aAt + 10).toLowerCase() === 'localhost';
              }
              const h0 = aAt + 1;
              if (!((aAt >= 0 && q <= aAt) || (aHost && q >= h0 && q < h0 + 9)))
                keep = 1;
            }
          } else if (q >= clsEnd) keep = 1;
        }
      }
      if (keep) {
        cs = q;
        clsCs = -1;
        if (authOn) authOn = false;
      }
      for (let n = ci; n < cj; n += 1) D.push(keep);
      if (keep) outLen += cj - ci;
      ci = cj;
    }
    sepRun = ended ? (tl === 0 ? sepRun + 1 : 1) : 0;
    reg += 1;
  }
  const nb = new Int32Array(outLen);
  const na = new Int32Array(outLen);
  const P: string[] = [];
  const R: string[] = [];
  const base = s.b === null;
  let any = false;
  let rl = 0;
  let o = 0;
  let di = 0;
  p = 0;
  let rs = 0;
  eb = undefined;
  const pc = (a: number, b: number): void => {
    if (b <= a) return;
    const x = t.slice(a, b);
    P.push(x);
    if (base) {
      R.push(x);
      for (let u = a; u < b; u += 1) {
        nb[o] = rl;
        na[o] = rl + 1;
        rl += 1;
        o += 1;
      }
    } else {
      for (let u = a; u < b; u += 1) {
        nb[o] = s.b![u]! & 0x7fffffff;
        na[o] = s.a![u]!;
        o += 1;
      }
    }
  };
  while (p < len) {
    const c = t.codePointAt(p)!;
    const z = c > 0xffff ? 2 : 1;
    if (s.b && s.b[p]! & PF) {
      pc(rs, p);
      if (D[di++]) {
        P.push('/');
        nb[o] = s.b[p]! & 0x7fffffff;
        na[o] = s.a![p]!;
        o += 1;
      }
      p += 1;
      rs = p;
      continue;
    }
    let k = 0;
    if (isEscapeIntroducer(c))
      k = scanEscape(t, p, (eb ??= escapeBounds(t))).end;
    else if (ib(c)) k = p + z;
    if (k > p) {
      pc(rs, p);
      const gs = p;
      let sl = hl(t, p, k) ? 1 : 0;
      let ge = k;
      p = k;
      while (p < len) {
        const c2 = t.codePointAt(p)!;
        const z2 = c2 > 0xffff ? 2 : 1;
        if (s.b && s.b[p]! & PF) break;
        if (isEscapeIntroducer(c2)) {
          const e2 = scanEscape(t, p, (eb ??= escapeBounds(t))).end;
          if (hl(t, p, e2)) sl += 1;
          ge = e2;
          p = e2;
        } else if (ib(c2)) {
          ge = p + z2;
          p += z2;
        } else break;
      }
      if (sl > 0) {
        const dk = D[di]!;
        di += sl;
        if (dk) {
          P.push('/'.repeat(sl));
          if (base) {
            any = true;
            nb.fill(rl | WF | PF, o, o + sl);
            na.fill(rl, o, o + sl);
          } else {
            nb.fill(bf(s, gs) | WF | PF, o, o + sl);
            na.fill(af(s, ge - 1), o, o + sl);
          }
          o += sl;
        }
      }
      rs = p;
      continue;
    }
    p += z;
  }
  pc(rs, p);
  const v: V = {
    t: P.join(''),
    b: nb.subarray(0, o),
    a: na.subarray(0, o),
  };
  if (base && any) v.r = R.join('');
  return v;
}

const Qc = new Map<string, V>();

// Decodes and sanitizes the cleaned view with at most four passes, retaining
// its raw boundary maps and flags. Short raw views are cached when unbounded.
function dc(s: V): V {
  let v = s;
  if (/%(?:[0-9a-f]{2})/i.test(v.t)) {
    const key = v.b ? null : v.t;
    if (key !== null) {
      const h = Qc.get(key);
      if (h) return h;
    }
    for (let n = 0; n < 4; n += 1) {
      const d = ps(v);
      if (!d) break;
      v = vw(d);
    }
    if (key !== null && key.length <= 64 && v.b) {
      if (Qc.size >= 256) Qc.clear();
      Qc.set(key, v);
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

function sg(a: Part[], b: number[], w: string, x: string): void {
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

function run(uri: string): Analysis {
  const base = vw({ t: uri, b: null, a: null });
  let r: string;
  let v: V;
  if (base.b) {
    r = (base.r ?? base.t).replaceAll('\\', '/');
    const tt = base.t.trim();
    const st = base.t.indexOf(tt);
    const en = st + tt.length;
    v = {
      t: base.t.slice(st, en).replaceAll('\\', '/'),
      b: st === 0 && en === base.t.length ? base.b : base.b.subarray(st, en),
      a: st === 0 && en === base.t.length ? base.a : base.a!.subarray(st, en),
    };
  } else {
    r = base.t.trim().replaceAll('\\', '/');
    v = { t: r, b: null, a: null };
  }
  v = dc(v);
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

  const rs: Part[] = [];
  const ks: number[] = [];
  let ss = pv;
  let sr = pr;
  let dd = false;
  const c0 = t.codePointAt(cur)!;
  const c1 = t.codePointAt(cur + 1)!;
  const abs = sp(c0) || da(t, cur);
  if (!abs) {
    let path: string;
    if (t === r) path = r.slice(pr).trim();
    else if (pv >= len) path = '';
    else {
      path = '';
      let st = pv;
      for (let i = pv; i <= len; i += 1) {
        if (i === len || (v.b && v.b[i]! & PF)) {
          if (i > st) {
            path += r.slice(bf(v, st), af(v, i - 1));
            st = i + 1;
          } else if (i < len) st = i + 1;
          if (i < len) path += '/';
        }
      }
      path = path.trim();
    }
    return { absolute: false, path, parts: [] };
  }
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
      const w = dd || t === r ? x : r.slice(sr, re).trim();
      const n = rs.length;
      sg(rs, ks, w, x);
      if (rs.length > n && !dd && t !== r) {
        const b0 = bf(v, p);
        const be = af(v, q - 1);
        if (b0 > sr || be < re) {
          const o: PartObj = { w };
          if (b0 > sr) o.l = r.slice(b0, re).trim();
          if (be < re) o.t = r.slice(sr, be).trim();
          if (b0 > sr && be < re) o.b = r.slice(b0, be).trim();
          rs[n] = o;
        }
      }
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

export function analyzePath(uri: string): PathAnalysis {
  const { absolute, path, parts } = run(uri);
  return {
    absolute,
    path,
    parts: parts.map((p) => (typeof p === 'string' ? p : p.w)),
  };
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = run(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  let marker = -1;
  for (let i = 0; i < parts.length; i += 1) {
    const p = parts[i]!;
    if ((typeof p === 'string' ? p : p.w) === 'features') marker = i;
  }
  const start = marker >= 0 ? marker : Math.max(0, parts.length - 3);
  const out: string[] = [];
  for (let i = start; i < parts.length; i += 1) {
    const p = parts[i]!;
    if (typeof p === 'string') out.push(p);
    else if (i === start && i === parts.length - 1)
      out.push(p.b ?? p.l ?? p.t ?? p.w);
    else if (i === start) out.push(p.l ?? p.w);
    else if (i === parts.length - 1) out.push(p.t ?? p.w);
    else out.push(p.w);
  }
  return sanitizeSingleLineText(out.join('/'));
}
