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
interface V {
  t: string;
  b: Int32Array | null;
  a: Int32Array | null;
  r?: string;
}

// Analysis view. t is the cleaned/decoded text; b/a hold raw start/end offsets
// per UTF-16 unit into the raw base string, or null for identity. In b, bit 30
// (WF) marks a contributed separator (also used by `wd`; decoded escapes are
// wide through their raw span length, not WF), bit 29 (PF) marks a provisional
// contributed separator, bit 28 (GF) marks a discontinuity/join from a removed
// span or dropped provisional separator (used by gap-only cleanup), and the low
// 28 bits (OF) hold the raw start offset. V.r optionally holds the compact
// literal raw base (synthetic separators and synthetic authority `@` excluded);
// maps point into it. Contributed separators are zero-width in both literal-base
// maps (raw source omits synthetic layers) and decoded-view maps (mapped to the
// removed gap offset) and render as `/` when emitted; synthetic authority `@` is
// zero-width too. A non-PF unit with bf === af is a decoded code point from
// non-contiguous raw bytes; G emits the decoded unit text for it. Removal gaps
// stay visible because b/a keep exact raw starts and ends, and GF keeps joins
// visible even when compact literal maps have contiguous offsets; emitted raw
// slices merge kept spans and skip removed gaps.
//
// Top-level helpers/constants: bf/af = raw start/end offset (bf masks flags);
// wd = wide unit (WF or raw width >1); dp = raw-contiguity gap test over a span,
// including GF discontinuities only in gap-only cleanup (g0); hp = any
// provisional flag scan; gp = provisional flag at index; hl = slash or backslash
// scan in a span; lc = ASCII-letter-only lower-case fold (other code points
// unchanged); hc = hex nibble at an index; az = ASCII letter test; ev =
// isEscapeIntroducer alias; ic = escape/control removal-span test; EI = mixed
// literal/encoded escape pre-decode regex: matches encoded
// `%07`/`%1B`/`%2F`/`%5C`, encoded C1 forms `%C2%9[08BCDEF]` (ST/C1
// introducers), nested `%25` layers of those, and literal ESC `[` or C1 CSI
// `0x9B` followed by any encoded CSI byte (`%[2-7][0-9A-F]` excluding `%7F`, so
// 0x20-0x7E) before the first literal CSI final byte (0x40-0x7E) or `%`,
// including an encoded final byte; literal C1/OSC introducers alone do not
// trigger pre-decode, and `0x9B` is excluded from the interior so starts cannot
// overlap (linear scan); ct = continuation-char test (`[`/`\`/`]`/`^`/`_`/`P`/
// `X`). ds1 = one percent-run decoder (fatal UTF-8 decodeURIComponent with an
// ASCII-byte fallback preserving invalid high bytes); Ds = replace percent runs
// through ds1; Ss = strip ANSI/OSC escapes and Cc/Cf/Zl/Zp controls (no-control
// fast path); Cs = at most four decode+sanitize passes (Ds then Ss) on a
// bounded string. Fb/Fh/Fn/Fp/Fi = 81-code-point kept-stream ring, head, count,
// percent count and pending high nibble; Fq = ring push; Rs = conservative scan
// for a ring percent escape that could decode to an escape/control; Rr = ring
// string; Ne = pending `%`/`%H` candidate need (2/1/0) from a canonical suffix;
// Fe = pending need at the current ring state (fast paths for trailing `%`,
// `%H` and `%25`, then canonical ring decode); Fl = effective preceding ASCII
// letter on the ring (fast path when no percent escape can consume the last
// unit, then canonical ring decode). Nd = pending-candidate escape-end guard:
// for a pending `%`/`%H` candidate, a minimal generic ESC with one hex final
// byte keeps that final byte (introducer removed), and a C1 escape whose leading
// bytes would otherwise consume the candidate hex digits is truncated to its
// introducer only when removing it whole would not complete a printable token
// byte; complete C1 CSI/OSC and generic multi-byte escape spans are otherwise removed wholly.
// K = effective token-start classifier for `file:`, `Users`,
// `home`, `Documents and Settings` (returns 1) and drive tokens `[A-Za-z]` +
// colon + `%2F`/`%5C` separator (returns 2), matching on a bounded raw slice
// (81 code units; short named tokens stop after 8 kept characters per letter)
// whose literal/single-`%HH` fast path is allocation-free and whose complex
// suffix resolves through Cs and Nd pending preservation; case folding is ASCII
// only. Dg = adjacent/mixed encoded dangerous-byte detector over a bounded
// 96-code-unit window and up to four decode layers; ei = pre-decode trigger
// (EI regex, literal ESC followed by percent-encoded ESC continuations resolved
// through Ds/Cs, and adjacent/mixed percent chains through Dg). E = escape-end
// guard with need n and ring flag r: Nd pending preservation first; otherwise a
// matched named-token final is retained only at a real token boundary (when the
// ring has no preceding effective ASCII letter), and a drive-token final is
// consumed when that preceding letter exists or retained at path start.
// spl = scanner for removable controls/escapes splitting a `%HH` candidate and
// for lone literal introducers awaiting a valid percent continuation: returns 0
// none, 1 immediate split sanitize, or 2 defer immediate sanitize. G = kept raw
// slice builder (skips PF gaps, merges contiguous raw spans, renders PF as `/`,
// falls back to decoded text for non-contiguous mapped units); Z = any
// syntactically valid `%HH` test; W = whitespace test; hx = hex nibble; dq =
// hex-pair decode at an offset (-1 when invalid); ba = valid percent byte; ul =
// UTF-8 byte length; bs = UTF-8 continuation list; ib = non-printable; sp =
// separator; cw = UTF-16 width; tr/tb = skip leading/trailing whitespace with
// bounds; fa = sticky file: test; ns = next separator; sg = classify/push
// segment; Y = trimmed kept raw path slice builder; tn = backslash-to-slash view
// normalizer preserving maps; U = fatal UTF-8 decoder; H = whole home token
// regex; HP = home token prefix regex; FS = repeated file: token regex; F/DR =
// sticky file:/drive regexes; B/N = single/search control regexes; SEP =
// separator search; WF/PF/GF/OF = contributed-wide/provisional/gap/offset bits;
// Qc = 256-entry cache for short map-less raw views (key length <= 64); Ih =
// home token test after trimming and stripping repeated file:/drive prefixes.
//
// ps(s,g0): one bounded decode pass; g0 (gap-only cleanup) restricts decoding
// to escapes whose source units span a raw discontinuity or GF join so
// cap-created joins close without unwrapping contiguous five-pass residuals.
// L/t = text length/text; f = percent scan cursor; ok = whether any escape
// decodes; b = percent byte; n = UTF-8 byte length; r = continuation byte list;
// g/u = decoded flag/consumed byte count; v = replacement text; q = decoded span
// end; nb/na/P = new begin/end maps and pieces; ch = changed flag; p/o =
// source/output cursor; put(v,st,en) appends value v with raw boundaries; cp(a,b)
// copies source range a..b with per-unit maps (reusing existing s.b/s.a backing
// maps in place when present); gap = raw-contiguity/GF discontinuity test
// (checked for every decoded escape).
//
// vw(s): sanitize view. An early return with no literal controls/Cf/Zl/Zp or
// PF markers returns the view unchanged. Pass one builds D per grouped
// candidate gap (removed span containing / or \, counted per slash-bearing
// escape span to preserve multiplicity, or a PF provisional separator) and
// ol/an; in authority regions removed spans containing `@` set a position bit
// in AS (Uint8Array bitset indexed by start position) and increment an. Pass
// two emits P/nb/na and, for literal base views, compact raw R (synthetic
// separators and `@` excluded; V.r set when any synthetic unit was kept). Per
// region between true kept separators: fl(e) = flush kept token slice to rp/Q/
// tl; rp = token slices; Q = kept range count preallocating P/R; T = kept token
// text (removed spans and provisional separators excluded); tl = T length; C =
// candidate token positions with duplicates preserved; ts = trimmed T; re =
// region index; sn = preceding consecutive true separator count; k0/e1 =
// leading scheme/empty region authority flags; au = current region is authority
// host token; ep = region ending separator index; rs = kept slice start; ed =
// region ended by a true separator; sl = count of slash-bearing escape spans in
// a removal run; at0 = removal run start; AS/atx = authority at-sign gap bitset
// / forward `@` cursor; rg = close escape/control removal run, count slash spans
// and swallow a whole separator run when it reaches a following escape/control
// span (or a trailing run after an already swallowed separator), while keeping
// whitespace-only runs between removal spans as kept text; sr =
// swallowed-separator flag; c/z/k = code point/width/removed end; eb =
// escapeBounds cache; p = scan cursor; ah = after-home state; sk = skipped
// dot/empty segment flag; uh = post-home user-token suppression state; ihF =
// home status of the last split kept piece; cs = current token piece start.
// Decision locals: ao = authority token active; cc/ce = cached home/file/drive
// or home-prefix match bounds; at/aH = authority @ index / localhost prefix
// flag; q/cj/keep = grouped candidate position/group end/decision; ie = gap
// inside kept %HH; m/HP.lastIndex = home prefix match; x/e = scan end / match
// end; c0 = lowercased first code point at x after file: chains; h0 = host
// start; rr = right separator run. A post-home token suppresses every
// contributed-separator candidate while uh stays true (over-drop trade-off); uh
// is set after a kept boundary following a home token and home state is
// recomputed from the final split kept piece via Ih. Pass two: di = decision
// cursor; gs = removed gap start; ax = authority at-sign gap flag (truthy bit);
// A = literal input flag; any = emitted synthetic unit flag (sets V.r); gap =
// discontinuity before the next kept range (marks GF on its first unit); rl =
// compact raw output length; o = output index; O/I = P/R write cursors; P/R
// pieces; pc(a,b) copies a kept range with maps; rs/p = pending kept start/scan
// cursor; u = map copy loop index; dk = reused decision; k = removed span end;
// PF/WF/GF flags preserved on copied maps.
//
// dc(s): decode loop. A cycle runs ps at most four times; after each ps,
// spl===1 triggers an immediate vw when a decoded control/escape span splits a
// `%HH` candidate (so newly adjacent units close within the four-pass cap),
// while spl===2 defers immediate sanitize because a lone literal introducer
// awaits a valid percent continuation; otherwise passes batch until ps returns
// null or the cap; then vw runs once and, if it changed the view and passes
// remain, the cycle continues. When the cap is reached and Z(v.t) is true, up
// to four gap-only cleanup rounds run ps(v,true)+vw so joins/removals in compact
// maps close idempotently. A null first ps exits before vw. v/d = current/pass
// view; k/h = cache key/cached view (only views whose text has a `%HH`
// candidate are decoded; map-less raw views with key length <= 64 are cached in
// the 256-entry Qc); n = remaining pass counter.
// run(uri,pa): shared analysis; pa requests absolute path slice computation.
// raw = literal input view; A = sanitized literal view when no pre-decode; v =
// analysis view; r = raw slice source; t/L = analysis text/length; cu/pv =
// post-prefix cursor/view position; pr = raw prefix offset; fa/sp/c0 = prefix
// tests (c0 = first code point at cu; DR.lastIndex is the drive test); ab =
// absolute flag; rs/ks = display strings/kinds; hb = has backslash; ss =
// segment scan cursor; ap/s/a/hs/he/h = authority scan (s = next-separator
// result, a = authority start cursor, hs = host ending separator); at = last
// `@` index in the host token; dd = decoded authority remainder flag; p/q =
// segment scan/end; z/x/w = segment/trimmed segment/raw or display slice; i/w =
// compact filter cursors. Raw slices are built by G.
// Single letters are context-dependent above (for example c is a code point
// in vw/hl but a char code in hx; e is an end index in spans and a token-match
// end in decisions; r is a result/byte list/raw slice; k is a removed end/
// kind/decision; q is a scan/segment/candidate/token position; f is a scan
// cursor or `file:` prefix test (`fa`/`F`/`FS`); g/u are UTF-8 state or loop
// indices; h is a host/string/cached view/high nibble; l is a length/nibble/
// list; n is a UTF-8 length/pass counter/pending need; s is the input view/
// string; d is a pass view in dc or a lookahead helper argument; x is a
// scan index or c0 source).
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
const EI =
  // oxlint-disable-next-line no-control-regex -- the escape introducers are C1/ESC controls
  /%(?:25)*(?:07|1b|2f|5c|c2%(?:25)*9[08bcdef])|(?:\u001b\[|\u009b)[^\x40-\x7e%\u009b]*?%(?!7f)[2-7][0-9a-f]/i;
const ct = (c: number): boolean => c === 80 || c === 88 || (c > 90 && c < 96);
const WF = 0x40000000;
const PF = 0x20000000;
const GF = 0x10000000;
const OF = 0x0fffffff;

const bf = (v: V, i: number): number => (v.b ? v.b[i]! & OF : i);
const af = (v: V, i: number): number => (v.a ? v.a[i]! : i + 1);
const wd = (v: V, i: number): boolean =>
  (v.b ? (v.b[i]! & WF) !== 0 : false) || af(v, i) - bf(v, i) > 1;
const dp = (v: V, a: number, b: number, g0: boolean): boolean => {
  let g = false;
  if (v.b)
    for (let j = a + 1; j < b; j += 1)
      g ||= (g0 && (v.b[j]! & GF) !== 0) || bf(v, j) !== af(v, j - 1);
  return g;
};
const hp = (s: V): boolean => !!s.b && s.b.some((x) => (x & PF) !== 0);
const gp = (v: V, i: number): boolean => !!v.b && (v.b[i]! & PF) !== 0;
const ev = isEscapeIntroducer;
const az = (c: number): boolean => ((c | 32) - 97) >>> 0 < 26;
const ic = (c: number): boolean => ev(c) || ib(c);
function hl(t: string, a: number, b: number): boolean {
  for (let i = a; i < b; i += 1) {
    const c = t.codePointAt(i)!;
    if (sp(c)) return true;
  }
  return false;
}
const lc = (c: number): number => (c >= 65 && c <= 90 ? c | 32 : c);
const hc = (t: string, i: number): number => hx(t.codePointAt(i) ?? 0);
const ds1 = (m: string): string => {
  try {
    return decodeURIComponent(m);
  } catch {
    return m.replaceAll(/%([0-9a-f]{2})/gi, (x, h) => {
      const b = parseInt(h, 16);
      return b < 128 ? String.fromCodePoint(b) : x;
    });
  }
};
const Ds = (s: string): string => s.replaceAll(/(?:%[0-9a-f]{2})+/gi, ds1);
const Ss = (s: string): string =>
  N.test(s) ? stripAnsi(s).replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '') : s;
const Cs = (s: string): string => {
  for (let k = 0; k < 4; k += 1) {
    const w = Ds(s);
    if (w === s) return s;
    s = Ss(w);
  }
  return s;
};
const Fb = new Int32Array(81);
let Fh = 0,
  Fi = 0,
  Fn = 0,
  Fp = 0;
function Fq(c: number): void {
  if (Fn === 81) Fp -= Fb[Fh] === 37 ? 1 : 0;
  else Fn += 1;
  Fb[Fh] = c;
  if (c === 37) Fp += 1;
  if (++Fh === 81) Fh = 0;
}
function Rs(): boolean {
  let j = (Fh - Fn + 81) % 81,
    s = false;
  for (let k = 0; k < Fn && !s; k += 1, j = j === 80 ? 0 : j + 1) {
    if (Fb[j] !== 37) continue;
    const a = j === 80 ? 0 : j + 1,
      b = a === 80 ? 0 : a + 1;
    const v =
      ((k + 2 < Fn ? hx(Fb[a]!) : -1) << 4) | (k + 2 < Fn ? hx(Fb[b]!) : -1);
    s = v === 37 || v === 194 || v <= 31 || (v >= 127 && v <= 159);
  }
  return s;
}
const Rr = (): string => {
  let j = (Fh - Fn + 81) % 81,
    s = '';
  for (let i = 0; i < Fn; i += 1, j = j === 80 ? 0 : j + 1)
    s += String.fromCodePoint(Fb[j]!);
  return s;
};
const Ne = (e: string): number => {
  const n = e.length;
  const l = n ? e.codePointAt(n - 1)! : -1;
  if (l === 37) return 2;
  if (hx(l) >= 0 && n > 1 && e.codePointAt(n - 2) === 37) {
    Fi = hx(l);
    return 1;
  }
  return 0;
};
function Fe(): number {
  if (!Fn) return 0;
  const l = Fb[(Fh + 80) % 81]!,
    p = Fb[(Fh + 79) % 81]!;
  if (l === 37) return 2;
  if (hx(l) >= 0 && Fn > 1 && p === 37) {
    Fi = hx(l);
    return 1;
  }
  if (!Fp) return 0;
  if (Fn > 2 && Fb[(Fh + 78) % 81] === 37 && p === 50 && l === 53) return 2;
  return hx(l) < 0 && !Rs() ? 0 : Ne(Cs(Rr()));
}
function Fl(): boolean {
  if (!Fn) return false;
  const l = Fb[(Fh + 80) % 81]!;
  if (!Fp) return az(l);
  if (l !== 37 && hx(l) < 0 && !Rs()) return az(l);
  const e = Cs(Rr());
  return e.length > 0 && az(e.codePointAt(e.length - 1)!);
}
function Nd(t: string, p: number, se: number, n: number, h: number): number {
  if (!n || se <= p + 1) return se;
  if (t.codePointAt(p) === 27)
    return se === p + 2 && hc(t, p + 1) >= 0 && (n === 1 || hc(t, se) >= 0)
      ? p + 1
      : se;
  if (hc(t, p + 1) >= 0 && (n === 1 || hc(t, p + 2) >= 0)) {
    if (n === 1) {
      let x = se;
      while (x < t.length && ib(t.codePointAt(x)!)) x += cw(t.codePointAt(x)!);
      const a = hc(t, x),
        b = (h << 4) | a;
      if (a >= 0 && b > 31 && b < 127 && b !== 94) return se;
    } else {
      const a = hc(t, se),
        b = hc(t, se + 1);
      if (a >= 0 && b >= 0 && az((a << 4) | b)) return se;
    }
    return p + 1;
  }
  return se;
}
function K(t: string, f: number, eb: ReturnType<typeof escapeBounds>): number {
  const c = lc(t.codePointAt(f)!);
  const q =
    c === 102
      ? 'file:'
      : c === 117
        ? 'users'
        : c === 104
          ? 'home'
          : c === 100
            ? 'documents and settings'
            : '';
  const L = t.length;
  const sc = (p: number): number => {
    if (p >= L) return -1;
    const h = t.codePointAt(p)!;
    if (h !== 37) return !ib(h) && !ev(h) ? h : -1;
    const a = hc(t, p + 1),
      b = hc(t, p + 2);
    if (a < 0 || b < 0) return 37;
    const v = (a << 4) | b;
    return v < 128 && v !== 37 && !ib(v) && !ev(v) ? v : -1;
  };
  if (!az(c)) return 0;
  {
    let p = f + 1;
    const a = sc(p);
    if (a === 58) {
      p += t.codePointAt(p) === 37 ? 3 : 1;
      const b = sc(p);
      if (b === 47 || b === 92) return 2;
      if (b >= 0 && !q) return 0;
    } else if (a >= 0 && !q) return 0;
  }
  let p = f,
    qn = 0,
    s = '';
  while (p < L && p - f < 81 && s.length < (q.length * 8 || 81)) {
    const h = t.codePointAt(p)!;
    if (ev(h)) {
      if (++qn > 3) break;
      const a = hc(t, p + 1),
        se = scanEscape(t, p, eb).end;
      const can =
        t.codePointAt(p) === 27 ? se === p + 2 && a >= 0 : a >= 0 && se > p + 1;
      const n = can ? Ne(Cs(s.length > 32 ? s.slice(-32) : s)) : 0;
      p = n ? Nd(t, p, se, n, Fi) : se;
      continue;
    }
    const z = cw(h);
    if (ib(h)) {
      p += z;
      continue;
    }
    qn = 0;
    s += String.fromCodePoint(h);
    p += z;
  }
  const e = Cs(s);
  if (q && e.slice(0, q.length).toLowerCase() === q) return 1;
  return /^.:[\\/]/.test(e) ? 2 : 0;
}
function Dg(t: string, st: number): boolean {
  let s = t.slice(st, st + 96);
  for (let k = 4; k-- && s;) {
    let hit = false;
    const w = s.replaceAll(/(?:%[0-9a-f]{2})+/gi, (m) => {
      const d = ds1(m);
      // oxlint-disable-next-line no-control-regex -- decoded escape bytes are detected here
      hit ||= /[\x07\x1b/\\\u0090\u0098\u009b-\u009f]/.test(d);
      return d;
    });
    if (hit) return true;
    if (w === s || !/%[0-9a-f]{2}/i.test(w)) return false;
    s = w;
  }
  return false;
}
function ei(t: string): boolean {
  if (EI.test(t)) return true;
  for (let i = t.indexOf('\u001b%'); i >= 0; i = t.indexOf('\u001b%', i + 1)) {
    const b = dq(t, i + 2);
    if (
      b === 37
        ? ct(Cs(t.slice(i + 1, i + 82)).codePointAt(0) ?? -1)
        : b >= 0 && b < 128 && ct(b)
    )
      return true;
  }
  for (let i = t.indexOf('%'); i >= 0; i = t.indexOf('%', i + 1)) {
    let j = i + 1;
    while (j < t.length && hx(t.codePointAt(j)!) >= 0) j += 1;
    if (j >= t.length || t[j] !== '%') continue;
    const b = j === i + 1 ? -1 : dq(t, i + 1);
    if (b >= 0) {
      if (b !== 37 && b !== 194 && b >= 28 && b !== 47 && b !== 92) continue;
    } else if (!(j === i + 1 && dq(t, i + 2) >= 0)) continue;
    if (Dg(t, i)) return true;
  }
  return false;
}
function E(
  t: string,
  p: number,
  eb: ReturnType<typeof escapeBounds>,
  n: number,
  r: boolean,
): number {
  const se = scanEscape(t, p, eb).end;
  const e = Nd(t, p, se, n, Fi);
  if (e !== se) return e;
  if (se > p + 1) {
    const f = se - 1,
      k = az(t.codePointAt(f)!) ? K(t, f, eb) : 0;
    if (k) return k === 1 ? (!r || !Fl() ? f : se) : r && Fl() ? se : f;
  }
  return se;
}
function spl(t: string): number {
  let h = 0,
    n = 0,
    v = false,
    w = false,
    y = false;
  let eb: ReturnType<typeof escapeBounds> | undefined;
  for (let p = 0; p < t.length;) {
    const c = t.codePointAt(p)!;
    if (ev(c)) {
      eb ??= escapeBounds(t);
      const se = scanEscape(t, p, eb).end;
      if (se === p + 1 && t[p + 1] === '%' && dq(t, p + 2) >= 0) w = true;
      if (n) {
        y = true;
        p = Nd(t, p, se, n, h);
      } else p = se;
      continue;
    }
    if (ib(c)) {
      if (n) y = true;
      p += cw(c);
      continue;
    }
    if (c === 37) {
      n = 2;
      h = 0;
      y = false;
    } else if (n && hx(c) >= 0) {
      if (n === 2) {
        n = 1;
        h = hx(c);
      } else {
        if (y) v = true;
        n = 0;
        y = false;
      }
    } else {
      n = 0;
      y = false;
    }
    p += cw(c);
  }
  return w ? 2 : +v;
}
function G(v: V, r: string, a: number, b: number): string {
  let s = '';
  let st = -1;
  let en = -1;
  for (let i = a; i < b; i += 1) {
    if (gp(v, i)) {
      if (st >= 0) {
        s += r.slice(st, en);
        st = -1;
      }
      s += '/';
      en = -1;
      continue;
    }
    const x = bf(v, i);
    const y = af(v, i);
    if (x === y) {
      if (st >= 0) {
        s += r.slice(st, en);
        st = -1;
        en = -1;
      }
      const z = cw(v.t.codePointAt(i)!);
      s += v.t.slice(i, i + z);
      i += z - 1;
      continue;
    }
    if (y <= en) continue;
    if (st >= 0 && x <= en) {
      en = y;
      continue;
    }
    if (st >= 0) s += r.slice(st, en);
    st = x;
    en = y;
  }
  if (st >= 0) s += r.slice(st, en);
  return s;
}
const W = (t: string, i: number): boolean =>
  t.codePointAt(i)! <= 0x20 || /\s/.test(t[i]!);

function hx(c: number): number {
  const l = c | 32;
  return c >= 48 && c <= 57 ? c - 48 : l >= 97 && l <= 102 ? l - 87 : -1;
}
function dq(t: string, i: number): number {
  const h = hx(t.codePointAt(i)!);
  const l = h < 0 ? -1 : hx(t.codePointAt(i + 1)!);
  return l < 0 ? -1 : (h << 4) | l;
}
const Z = (x: string): boolean => /%[0-9a-f]{2}/i.test(x);

// A valid percent byte or -1.
function ba(s: V, at: number): number {
  const t = s.t;
  return at + 2 >= t.length || t[at] !== '%' ? -1 : dq(t, at + 1);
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
  for (let i = 1; i < n; i += 1) {
    const x = ba(s, p + 3 * i);
    if ((x & 0xc0) !== 0x80) return null;
    r.push(x);
  }
  return r;
}

// One bounded pass. Valid escapes decode; an invalid UTF-8 leading byte
// stays literal and later valid escapes still decode.
function ps(s: V, g0?: boolean): V | null {
  const { t } = s;
  const L = t.length;
  let f = t.indexOf('%');
  let ok = false;
  while (f !== -1) {
    const b = ba(s, f);
    if (b >= 0) {
      const n = ul(b);
      if (n) {
        let v = n === 1;
        if (n > 1) {
          const r = bs(s, f, b, n);
          if (r) {
            try {
              U.decode(new Uint8Array(r));
              v = true;
            } catch {
              // Invalid UTF-8 stays literal; keep scanning.
            }
          }
        }
        if (v && (!g0 || dp(s, f, f + 3 * n, true))) {
          ok = true;
          break;
        }
      }
    }
    f = t.indexOf('%', f + 1);
  }
  if (!ok) return null;

  const nb = s.b ?? new Int32Array(L);
  const na = s.a ?? new Int32Array(L);
  const P: string[] = [];
  let ch = false;
  let p = 0;
  let o = 0;
  const put = (v: string, st: number, en: number): void => {
    const q = o + v.length;
    nb.fill(st, o, q);
    na.fill(en, o, q);
    o = q;
    P.push(v);
  };
  const cp = (a: number, b: number): void => {
    const n = b - a;
    if (s.b) {
      nb.set(s.b.subarray(a, b), o);
      na.set(s.a!.subarray(a, b), o);
    } else
      for (let j = 0; j < n; j += 1) {
        nb[o + j] = a + j;
        na[o + j] = a + j + 1;
      }
    o += n;
    P.push(t.slice(a, b));
  };

  while (p < L) {
    if (t[p] !== '%') {
      let q = t.indexOf('%', p + 1);
      if (q < 0) q = L;
      cp(p, q);
      p = q;
      continue;
    }
    const b = ba(s, p);
    if (b < 0) {
      cp(p, p + 1);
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
    const q = g ? p + 3 * n : p + 3 * u;
    if (g) {
      const gap = dp(s, p, q, !!g0);
      if (g0 && !gap) cp(p, q);
      else {
        if (gap) put(v, 0, 0);
        else put(v, bf(s, p), af(s, q - 1));
        ch = true;
      }
    } else cp(p, q);
    p = q;
  }
  return ch
    ? { t: P.join(''), b: nb.subarray(0, o), a: na.subarray(0, o) }
    : null;
}

// Removes literal controls and coded escapes, rebuilding a raw-offset view.
// A removed span containing a separator contributes a provisional separator
// only when the complete kept tokens around it need one.
const Ih = (s: string): boolean =>
  H.test(s.trim().replace(/^(?:(?:file:)+|[a-z]:)+/i, ''));
function vw(s: V): V {
  const { t } = s;
  if (!N.test(t) && !hp(s)) return s;
  const L = t.length;
  const D: number[] = [];
  let ol = 0;
  let an = 0;
  const eb = escapeBounds(t);
  let sn = 0;
  let re = 0;
  let k0 = false;
  let e1 = false;
  let ah = false;
  let Q = 0;
  let p = 0;
  let AS: Uint8Array | undefined;
  let atx = t.indexOf('@');
  let sl = 0;
  let rp: string[] = [];
  let tl = 0;
  let rs = 0;
  Fh = 0;
  Fn = 0;
  Fp = 0;
  const fl = (e: number): void => {
    if (e > rs) {
      rp.push(t.slice(rs, e));
      Q += 1;
      tl += e - rs;
    }
  };
  const rg = (p0: number): number => {
    let x = p0;
    let sr = false;
    let nd: number | undefined;
    while (x < L && !gp(s, x)) {
      const c = t.codePointAt(x)!;
      if (ev(c)) {
        nd ??= Fe();
        const e = E(t, x, eb, nd, true);
        if (hl(t, x, e)) sl += 1;
        x = e;
        continue;
      }
      if (ib(c)) {
        x += cw(c);
        continue;
      }
      if (!sp(c) && !(W(t, x) && !ic(c))) break;
      let y = x;
      let n = 0;
      while (y < L && !gp(s, y)) {
        const c2 = t.codePointAt(y)!;
        if (sp(c2)) n += 1;
        else if (!(W(t, y) && !ic(c2))) break;
        y += cw(c2);
      }
      const rm = y < L && !gp(s, y) && ic(t.codePointAt(y)!);
      if (!sr && (!rm || !n)) break;
      sl += n;
      if (n) sr = true;
      x = y;
      if (!rm) break;
    }
    return x;
  };
  while (p < L) {
    const au = re === 2 && k0 && e1;
    rp = [];
    const C: number[] = [];
    tl = 0;
    rs = p;
    let ed = false;
    let ep = -1;
    while (p < L) {
      const c = t.codePointAt(p)!;
      const z = cw(c);
      if (gp(s, p)) {
        fl(p);
        Fq(47);
        C.push(tl);
        p += 1;
        rs = p;
        continue;
      }
      const k = ev(c) ? E(t, p, eb, Fe(), true) : ib(c) ? p + z : 0;
      if (k > p) {
        fl(p);
        const at0 = p;
        sl = +hl(t, p, k);
        p = rg(k);
        if (au && atx >= 0) {
          if (atx < at0) atx = t.indexOf('@', at0);
          if (atx >= 0 && atx < p) {
            const bits = (AS ??= new Uint8Array((L + 7) >> 3));
            bits[at0 >> 3]! |= 1 << (at0 & 7);
            an += 1;
            ol += 1;
            atx = t.indexOf('@', p);
          }
        }
        while (sl--) C.push(tl);
        rs = p;
        continue;
      }
      if (sp(c)) {
        fl(p);
        Fq(c);
        ep = p;
        p += 1;
        rs = p;
        ed = true;
        break;
      }
      Fq(c);
      p += z;
    }
    fl(p);
    ol += tl + (ed ? 1 : 0);
    const T = rp.join('');
    const ts = T.trim();
    if (re === 0) k0 = ts === '' || FS.test(ts);
    if (re === 1) e1 = T === '';
    const sk = ts === '' || (ts[0] === '.' && /^[. ]+$/.test(ts));
    let uh = ah && !sk && !Ih(T);
    let ihF = false;
    let cs = 0;
    let ao = au;
    let cc = -1;
    let ce = 0;
    let at = -2;
    let aH = false;
    for (let ci = 0; ci < C.length;) {
      const q = C[ci]!;
      let cj = ci + 1;
      while (cj < C.length && C[cj] === q) cj += 1;
      let keep = 0;
      if (q === 0 && cs === 0 && (tl !== 0 || !ed || sn !== 0)) {
        if (
          tl !== 0 &&
          sn < 2 &&
          !/^(?:file:)+/i.test(ts) &&
          !/^[a-z]:/i.test(ts)
        )
          keep = 1;
      } else if ((q === 0 && cs === 0) || (q === tl && ed)) {
        let rr = q === 0 ? 0 : 1;
        let x = q === 0 ? ep : ep + 1;
        while (rr < 2 && x < L) {
          const c2 = t.codePointAt(x)!;
          const z2 = cw(c2);
          if (gp(s, x)) break;
          if (ev(c2)) {
            x = E(t, x, eb, 0, false);
            continue;
          }
          if (ib(c2)) {
            x += z2;
            continue;
          }
          if (sp(c2)) {
            rr += 1;
            x += 1;
            continue;
          }
          break;
        }
        if (rr === 1) keep = 1;
      } else if (q > cs && q < tl) {
        const ie =
          (T[q - 1] === '%' &&
            hx(T.codePointAt(q)!) >= 0 &&
            hx(T.codePointAt(q + 1)!) >= 0) ||
          (T[q - 2] === '%' &&
            hx(T.codePointAt(q - 1)!) >= 0 &&
            hx(T.codePointAt(q)!) >= 0);
        if (!ie) {
          if (cc !== cs) {
            const ch = T.codePointAt(cs)! | 32;
            let e = 0;
            if (ch === 102) {
              let x = cs;
              while (x + 5 <= tl && T.slice(x, x + 5).toLowerCase() === 'file:')
                x += 5;
              if (x > cs) {
                if (x + 1 < tl) {
                  const c0 = T.codePointAt(x)! | 32;
                  if (az(c0) && T[x + 1] === ':') x += 2;
                }
                e = x;
              }
            } else if (ch === 117 || ch === 104 || ch === 100) {
              HP.lastIndex = cs;
              const m = HP.exec(T);
              if (m) e = cs + m[0].length;
            }
            if (!e && cs + 1 < tl && T[cs + 1] === ':' && az(ch)) e = cs + 2;
            cc = cs;
            ce = e;
          }
          if (ao) {
            if (q >= ce) {
              if (at === -2) {
                at = T.lastIndexOf('@');
                aH = T.slice(at + 1, at + 10).toLowerCase() === 'localhost';
              }
              const h0 = at + 1;
              if (!((at >= 0 && q <= at) || (aH && q >= h0 && q < h0 + 9)))
                keep = 1;
            }
          } else if (q >= ce || (ce > q && H.test(T.slice(cs, q)))) keep = 1;
        }
      }
      // A post-home user token suppresses every contributed separator until
      // the next true kept separator; over-drop beats a visible suffix.
      if (uh) keep = 0;
      if (keep) {
        if (q >= ce && ce > cs && H.test(T.slice(cs, ce))) uh = true;
        if (q === tl && q > cs) ihF = Ih(T.slice(cs, q));
        cs = q;
        cc = -1;
        if (ao) ao = false;
      }
      for (let n = ci; n < cj; n += 1) D.push(keep);
      if (keep) ol += cj - ci;
      ci = cj;
    }
    if (!sk) ah = cs < tl ? Ih(T.slice(cs)) : ihF;
    sn = ed ? (tl === 0 ? sn + 1 : 1) : 0;
    re += 1;
  }
  const nb = new Int32Array(ol);
  const na = new Int32Array(ol);
  const P: string[] = [];
  const R: string[] = [];
  P.length = Q + D.length + an;
  R.length = Q;
  const A = s.b === null;
  let any = false;
  let rl = 0;
  let o = 0;
  let O = 0;
  let I = 0;
  let di = 0;
  let gap = false;
  p = 0;
  rs = 0;
  const pc = (a: number, b: number): void => {
    if (b <= a) return;
    const x = t.slice(a, b);
    P[O++] = x;
    const mk = gap && o > 0 ? GF : 0;
    gap = false;
    if (A) {
      R[I++] = x;
      for (let u = a; u < b; u += 1) {
        nb[o] = rl | (u === a ? mk : 0);
        na[o] = rl + 1;
        rl += 1;
        o += 1;
      }
    } else
      for (let u = a; u < b; u += 1) {
        nb[o] = s.b![u]! | (u === a ? mk : 0);
        na[o] = s.a![u]!;
        o += 1;
      }
  };
  Fh = 0;
  Fn = 0;
  Fp = 0;
  while (p < L) {
    const c = t.codePointAt(p)!;
    const z = cw(c);
    if (gp(s, p)) {
      pc(rs, p);
      Fq(47);
      if (D[di++]) {
        P[O++] = '/';
        nb[o] = s.b![p]!;
        na[o] = s.a![p]!;
        o += 1;
      }
      p += 1;
      rs = p;
      gap = true;
      continue;
    }
    const k = ev(c) ? E(t, p, eb, Fe(), true) : ib(c) ? p + z : 0;
    if (k > p) {
      pc(rs, p);
      const gs = p;
      sl = +hl(t, p, k);
      p = rg(k);
      const ax = AS && AS[gs >> 3]! & (1 << (gs & 7));
      if (sl > 0) {
        const dk = D[di]!;
        di += sl;
        if (dk && !ax) {
          P[O++] = '/'.repeat(sl);
          if (A) {
            any = true;
            nb.fill(rl | WF | PF, o, o + sl);
            na.fill(rl, o, o + sl);
          } else {
            nb.fill(bf(s, gs) | WF | PF, o, o + sl);
            na.fill(bf(s, gs), o, o + sl);
          }
          o += sl;
        }
      }
      if (ax) {
        P[O++] = '@';
        const v0 = A ? rl : bf(s, gs);
        nb[o] = v0;
        na[o] = v0;
        o += 1;
        if (A) any = true;
      }
      rs = p;
      gap = true;
      continue;
    }
    Fq(c);
    p += z;
  }
  pc(rs, p);
  P.length = O;
  R.length = I;
  const v: V = {
    t: P.join(''),
    b: nb.subarray(0, o),
    a: na.subarray(0, o),
  };
  if (A && any) v.r = R.join('');
  return v;
}

const Qc = new Map<string, V>();

// Decodes and sanitizes the cleaned view with at most four regular passes plus
// up to four gap-only cleanup rounds (at most eight decode iterations) when its
// text contains a `%HH` candidate, retaining raw boundary maps and flags. Only
// map-less raw views (`v.b` null on entry) with key length <= 64 whose pass
// chain leaves `v.b` non-null are cached in the bounded 256-entry map Qc.
function dc(s: V): V {
  let v = s;
  if (Z(v.t)) {
    const k = v.b ? null : v.t;
    const h = k !== null ? Qc.get(k) : null;
    if (h) return h;
    let n = 4;
    while (n > 0) {
      let d = ps(v);
      if (!d) break;
      while (d) {
        v = d;
        n -= 1;
        if (spl(v.t) === 1) v = vw(v);
        d = n > 0 ? ps(v) : null;
      }
      const w = vw(v);
      if (w === v) break;
      v = w;
    }
    if (n === 0 && Z(v.t))
      for (let i = 4; i--;) {
        const d = ps(v, true);
        if (!d) break;
        v = vw(d);
      }
    if (k && k.length <= 64 && v.b) {
      if (Qc.size >= 256) Qc.clear();
      Qc.set(k, v);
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
const cw = (c: number): number => (c > 0xffff ? 2 : 1);

function tr(t: string, i: number, end = t.length): number {
  while (i < end && W(t, i)) i += 1;
  return i;
}
function tb(t: string, i: number, end: number): number {
  while (end > i && W(t, end - 1)) end -= 1;
  return end;
}

function fa(t: string, i: number): boolean {
  F.lastIndex = i;
  return F.test(t);
}

function ns(t: string, from: number): number {
  SEP.lastIndex = from;
  return SEP.exec(t)?.index ?? -1;
}

function sg(a: string[], b: number[], w: string, x: string): void {
  if (!x) return;
  const c = x.codePointAt(0)!;
  if (c === 46) {
    if (x === '..') {
      const t = b.at(-1);
      if (t !== undefined && t !== 1) {
        b.pop();
        a.pop();
      }
      return;
    }
    if (/^[. ]+$/.test(x)) return;
  }
  const al = az(c),
    l = lc(c);
  let k = 0;
  if (x.length === 1) k = al ? 4 : 0;
  else if (x.length === 2) k = al && x[1] === ':' ? 2 : 0;
  else if (x.length === 3 && l === 109 && /^mnt$/i.test(x)) k = 3;
  else if (l === 102 && fa(x, 0)) k = 5;
  else if (H.test(x)) k = 1;
  a.push(w);
  b.push(k);
}

function Y(v: V, r: string, t: string, pv: number, pr: number): string {
  if (t === r) return r.slice(pr).trim();
  let a = tr(t, pv, t.length);
  const b = tb(t, a, t.length);
  return a < b ? G(v, r, a, b).trim() : '';
}

const tn = (v: V): V =>
  v.t.includes('\\') ? { t: v.t.replaceAll('\\', '/'), b: v.b, a: v.a } : v;

function run(uri: string, pa?: boolean): PathAnalysis {
  let r = '';
  const raw: V = { t: uri, b: null, a: null };
  let v = ei(uri) ? dc(raw) : undefined;
  if (v?.b) {
    r = uri.replaceAll('\\', '/');
    v = tn(v);
  } else {
    const A = vw(raw);
    v = tn(A);
    r = A.b ? (A.r ?? A.t).replaceAll('\\', '/') : v.t;
    v = tn(dc(v));
  }
  const { t } = v;
  const L = t.length;
  let cu = tr(t, 0);
  let pv = 0;
  let pr = 0;
  while (fa(t, cu)) {
    pr = af(v, cu + 4);
    cu += 5;
    pv = cu;
    cu = tr(t, cu);
  }
  const rs: string[] = [];
  const ks: number[] = [];
  let ss = pv;
  let dd = false;
  const c0 = t.codePointAt(cu)!;
  DR.lastIndex = cu;
  const ab = sp(c0) || DR.test(t);
  if (!ab) {
    return { absolute: false, path: Y(v, r, t, pv, pr), parts: [] };
  }
  if (sp(c0) && sp(t.codePointAt(cu + 1)!)) {
    let ap = cu + 2;
    for (;;) {
      const s = ns(t, ap);
      if (s < 0 || !wd(v, s)) break;
      let a = s;
      while (a < L && sp(t.codePointAt(a)!) && wd(v, a)) a += 1;
      if (t[a] !== '@') break;
      ap = a + 1;
    }
    const hs = ns(t, ap);
    const he = hs < 0 ? L : hs;
    let a = tr(t, ap, he);
    const b = tb(t, a, he);
    const at = t.lastIndexOf('@', b - 1);
    if (at >= a) a = tr(t, at + 1, b);
    const h = t.slice(a, b);
    if (h && !/^localhost$/i.test(h)) sg(rs, ks, Z(h) ? G(v, r, a, b) : h, h);
    ss = he;
    dd = true;
  }
  const hb = t.includes('\\');
  for (let p = ss; ;) {
    let q = hb ? ns(t, p) : t.indexOf('/', p);
    if (q < 0) q = L;
    if (q > p) {
      const z = t.slice(p, q);
      const x = z.trim();
      let a = p;
      let b = q;
      if (x.length !== z.length) {
        a = tr(t, p, q);
        b = tb(t, a, q);
      }
      let w: string;
      if (t === r || (dd && !Z(x))) w = x;
      else w = G(v, r, a, b);
      sg(rs, ks, w, x);
    }
    if (q >= L) break;
    if (dd) dd = wd(v, q);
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
  return { absolute: ab, path: pa ? Y(v, r, t, pv, pr) : '', parts: rs };
}

export function analyzePath(uri: string): PathAnalysis {
  return run(uri, true);
}

export function displayUri(uri: string): string {
  const { absolute, path, parts } = run(uri);
  if (!absolute) return sanitizeSingleLineText(path);
  const i = parts.lastIndexOf('features');
  return sanitizeSingleLineText(
    parts.slice(i < 0 ? Math.max(0, parts.length - 3) : i).join('/'),
  );
}
