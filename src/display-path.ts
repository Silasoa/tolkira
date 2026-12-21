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
// contributed separator, and the low 29 bits (OF) hold the raw start offset.
// V.r optionally holds the compact literal raw base (synthetic separators and
// synthetic authority `@` excluded); maps point into it. Contributed separators
// are zero-width in both literal-base maps (raw source omits synthetic layers)
// and decoded-view maps (mapped to the removed gap offset) and render as `/`
// when emitted; synthetic authority `@` is zero-width too. A non-PF unit with
// bf === af is a decoded code point from non-contiguous raw bytes; G emits the
// decoded unit text for it. Removal gaps stay visible because b/a keep exact
// raw starts and ends; emitted raw slices merge kept spans and skip removed
// gaps.
//
// Top-level helpers/constants: bf/af = raw start/end offset (bf masks flags);
// wd = wide unit (WF or raw width >1); hp = any provisional flag scan; gp =
// provisional flag at index; hl = slash or backslash scan in a span; lc =
// ASCII-letter-only lower-case fold (other code points unchanged); az = ASCII
// letter test; ev = isEscapeIntroducer alias; ic = escape/control removal-span
// test; dp = raw-contiguity gap test over a span; EI = mixed literal/encoded
// escape pre-decode regex: matches encoded `%07`/`%1B`/`%2F`/`%5C`, encoded C1
// forms `%C2%9[08BCDEF]` (ST/C1 introducers), nested `%25` layers of those, and
// literal ESC `[` or C1 CSI `0x9B` followed by any encoded CSI byte
// (`%[2-7][0-9A-F]` excluding `%7F`, so 0x20-0x7E) before the first literal CSI
// final byte (0x40-0x7E) or `%`, including an encoded final byte; literal
// C1/OSC introducers alone do not trigger pre-decode, and `0x9B` is excluded
// from the interior so starts cannot overlap (linear scan); ei adds literal ESC
// followed by percent-encoded ESC continuations, including mixed/adjacent
// bytes such as `%25%35%44`, resolved through p1's bounded 81-unit slice;
// ct = continuation-char test (`[`/`\`/`]`/`^`/`_`/`P`/`X`). Pp = one percent
// simulation pass over bounded value/end arrays (ASCII bytes decode; high
// bytes become a non-letter marker; invalid pairs copy `%`). Fs = per-depth
// scratch arrays; Fb/Fh/Fn/Fp = 81-code-point kept-stream ring, head, count and
// percent count; Fq = ring push; Fe = pending `%`/`%HH` candidate count (2/1/0);
// Fl = effective preceding ASCII-letter test on the ring (fast-exit when the
// last unit is non-hex or no `%` is present; complex suffix decodes in four
// passes). Nc/Ni = next effective code point/raw end result of nx; nx resolves
// the next effective character, skipping controls and removable escapes and
// decoding simple `%HH` fast or fillp's bounded kept-stream window for nested,
// adjacent or split percent chains; fillp calls E with the effective
// predecessor and pending-candidate need; K = effective token-start classifier
// for `file:`, `Users`, `home`, `Documents and Settings` (returns 1) and drive
// tokens `[A-Za-z]` + colon + `%2F`/`%5C` separator (returns 2), matching on
// the effective stream up to depth-capped lookahead; E = escape-end guard with
// plv/need/depth: a pending `%HH` candidate preserves a consumed introducer or
// generic final hex byte, a matched K letter final is retained except when K
// returned 2 (drive token) and plv is true, in which case the final byte is
// consumed for bare CSI, C1 CSI, parameterized CSI and generic ESC alike;
// non-letter final bytes (including `@`) are consumed with the escape span and
// authority `@` is synthetic via AS; spl = full scanner for a removable
// control/escape span splitting a `%HH` candidate (candidate-preserving escape
// end or control skip) so dc sanitizes before the four-pass cap wastes layers
// on a decoy; G = kept raw slice builder (skips PF gaps, merges contiguous raw
// spans, renders PF as `/`, falls back to decoded text for non-contiguous
// mapped units); Z = any syntactically valid `%HH` test; W = whitespace test;
// hx = hex nibble; ba = valid percent byte; ul = UTF-8 byte length; bs =
// UTF-8 continuation list; ib = non-printable; sp = separator; cw = UTF-16
// width; tr/tb = skip leading/trailing whitespace with bounds; fa = sticky
// file: test; ns = next separator; sg = classify/push segment; Y = trimmed kept
// raw path slice builder; tn = backslash-to-slash view normalizer preserving
// maps; U = fatal UTF-8 decoder; H = whole home token regex; HP = home token
// prefix regex; FS = repeated file: token regex; F/DR = sticky file:/drive
// regexes; B/N = single/search control regexes; SEP = separator search;
// WF/PF/OF = contributed-wide/provisional/offset bits; Qc = 256-entry cache for
// short map-less raw views (key length <= 64).
//
// ps(s,g0): one bounded decode pass; g0 (gap-only cleanup) restricts decoding
// to escapes whose source units span a raw discontinuity so cap-created gaps
// close without unwrapping contiguous five-pass residuals. L/t = text
// length/text; f = percent scan cursor; ok = whether any escape decodes; b =
// percent byte; n = UTF-8 byte
// length; r = continuation byte list; g/u = decoded flag/consumed byte count;
// v = replacement text; q = decoded span end; nb/na/P = new begin/end maps
// and pieces; ch = changed flag; p/o = source/output cursor; put(v,st,en)
// appends value v with raw boundaries; cp(a,b) copies source range a..b with
// per-unit maps (reusing existing s.b/s.a backing maps in place when present);
// gap/j = raw-contiguity flag/check index (checked for every decoded escape).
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
// and swallow a whole separator/whitespace run when it reaches a following
// escape/control span (or a trailing run after an already swallowed separator);
// sr = swallowed-separator flag; c/z/k =
// code point/width/removed end; eb = escapeBounds cache; p = scan
// cursor; ah = after-home state; ih = home-token flag; sk = skipped dot/empty
// segment flag; uh = post-home user-token suppression state; cs = current token
// start. Decision locals: ao = authority token active; cc/ce = cached home/file/
// drive or home-prefix match bounds; at/aH = authority @ index / localhost
// prefix flag; q/cj/keep = grouped candidate position/group end/decision; ie =
// gap inside kept %HH; m/HP.lastIndex = home prefix match; x/e = scan end /
// match end; c0 = lowercased first code point at x after file: chains; h0 =
// host start; rr = right separator run. A post-home token suppresses every
// contributed-separator candidate while
// uh stays true (over-drop trade-off); uh is set after a kept boundary following
// a home token. Pass two: di = decision cursor; gs = removed gap start; ax =
// authority at-sign gap flag (truthy bit); A = literal input flag; any = emitted
// synthetic unit flag (sets V.r); rl = compact raw output length; o = output
// index; O/I = P/R write cursors; P/R pieces; pc(a,b) copies a kept range with
// maps; rs/p = pending kept start/scan cursor; u = map copy loop index; dk =
// reused decision; k = removed span end; PF/WF flags preserved on copied maps.
//
// dc(s): decode loop. A cycle runs ps at most four times; after each ps, spl
// triggers an immediate vw when a decoded control/escape span splits a `%HH`
// candidate (so newly adjacent units close within the four-pass cap),
// otherwise passes batch until ps returns null or the cap; then vw runs once
// and, if it changed the view and passes remain, the cycle continues. When the
// cap is reached and a vw changed the view, a bounded gap-only cleanup loop
// runs ps(v,true)+vw up to four times so raw-slice joins stay idempotent. A
// null first ps exits before vw. v/d = current/pass view; k/h = cache
// key/cached view (only views whose text has a `%HH` candidate are decoded;
// map-less raw views with key length <= 64 are cached in the 256-entry Qc);
// n = remaining pass counter; fix = cap sanitize changed the view.
// run(uri,pa): shared analysis; pa requests absolute path slice computation.
// raw = literal input view; A = sanitized literal view when no pre-decode;
// v = analysis view; r = raw slice source; t/L = analysis text/length; cu/pv =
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
// indices; h is a host/string/cached view; l is a length/nibble/list; n is a
// UTF-8 length/pass counter; s is the input view/string; d is a pass view in
// dc or a lookahead depth in E/K/nx/fillp; x is a scan index or c0 source).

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
const ct = (c: number): boolean => c === 80 || c === 88 || (c >= 91 && c <= 95);
const WF = 0x40000000;
const PF = 0x20000000;
const OF = 0x1fffffff;

const bf = (v: V, i: number): number => (v.b ? v.b[i]! & OF : i);
const af = (v: V, i: number): number => (v.a ? v.a[i]! : i + 1);
const wd = (v: V, i: number): boolean =>
  (v.b ? (v.b[i]! & WF) !== 0 : false) || af(v, i) - bf(v, i) > 1;
const dp = (v: V, a: number, b: number): boolean => {
  let g = false;
  if (v.b) for (let j = a + 1; j < b; j += 1) g ||= bf(v, j) !== af(v, j - 1);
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
// Effective-stream percent simulation: transforms one bounded pass of code
// points in a into b (values and raw end offsets), decoding valid percent
// bytes and UTF-8 groups and copying invalid groups raw. Returns output length.
function Pp(
  a: Int32Array,
  ae: Int32Array,
  n: number,
  b: Int32Array,
  be: Int32Array,
): number {
  let m = 0;
  for (let j = 0; j < n;) {
    const c = a[j]!;
    if (c !== 37) {
      b[m] = c;
      be[m] = ae[j]!;
      m += 1;
      j += 1;
      continue;
    }
    const h1 = j + 1 < n ? hx(a[j + 1]!) : -1;
    const h2 = j + 2 < n ? hx(a[j + 2]!) : -1;
    if (h1 < 0 || h2 < 0) {
      b[m] = 37;
      be[m] = ae[j]!;
      m += 1;
      j += 1;
      continue;
    }
    const x = (h1 << 4) | h2;
    b[m] = x < 0x80 ? x : 0x100;
    be[m] = ae[j + 2]!;
    m += 1;
    j += 3;
  }
  return m;
}

// Scratch arrays per lookahead depth (four arrays: value/end ping-pong) plus
// one ring-decode set. Bounded 81 code points matches four decode layers.
const Fs = Array.from({ length: 8 }, () => [
  new Int32Array(81),
  new Int32Array(81),
  new Int32Array(81),
  new Int32Array(81),
]);
const Fb = new Int32Array(81);
let Fh = 0;
let Fn = 0;
let Fp = 0;
let Nc = -1;
let Ni = 0;

function Fq(c: number): void {
  if (Fn === 81) {
    if (Fb[Fh] === 37) Fp -= 1;
  } else Fn += 1;
  Fb[Fh] = c;
  if (c === 37) Fp += 1;
  if (++Fh === 81) Fh = 0;
}
function Fe(): number {
  if (!Fn) return 0;
  const l = Fb[(Fh + 80) % 81]!;
  if (l === 37) return 2;
  return hx(l) >= 0 && Fn > 1 && Fb[(Fh + 79) % 81] === 37 ? 1 : 0;
}
function Fl(): boolean {
  if (!Fn) return false;
  const l = Fb[(Fh + 80) % 81]!;
  if (hx(l) < 0) return az(l);
  if (!Fp) return az(l);
  let s = '';
  for (let j = 0, x = (Fh - Fn + 81) % 81; j < Fn; j += 1) {
    s += String.fromCodePoint(Fb[x]!);
    x = x === 80 ? 0 : x + 1;
  }
  for (let k = 0; k < 4; k += 1) {
    const w = s.replaceAll(/%([0-9a-f]{2})/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    );
    if (w === s) break;
    s = w;
  }
  for (let j = s.length - 1; j >= 0; j -= 1) {
    const c = s.codePointAt(j)!;
    if (!ib(c)) return az(c);
  }
  return false;
}

// Resolves the next effective character after i into Nc/Ni: skips controls
// and removable escapes, and decodes percent/UTF-8 up to four passes across
// adjacent or nested encodings. Complex splits fill a bounded kept-stream
// window; simple literals and single `%HH` bytes take the fast path.
function nx(
  t: string,
  i: number,
  pv: boolean,
  d: number,
  eb: ReturnType<typeof escapeBounds>,
): void {
  const L = t.length;
  for (;;) {
    if (i >= L) {
      Nc = -1;
      Ni = L;
      return;
    }
    const c = t.codePointAt(i)!;
    if (ev(c)) {
      i = E(t, i, eb, pv, 0, d);
      continue;
    }
    if (ib(c)) {
      i += cw(c);
      continue;
    }
    if (c !== 37) {
      Nc = c;
      Ni = i + cw(c);
      return;
    }
    const h1 = hx(t.codePointAt(i + 1) ?? 0);
    const h2 = hx(t.codePointAt(i + 2) ?? 0);
    if (h1 >= 0 && h2 >= 0) {
      const b = (h1 << 4) | h2;
      if (b === 37) {
        fillp(t, i, pv, d, eb);
      } else if (b < 0x80) {
        if (ib(b) || ev(b)) {
          i += 3;
          continue;
        }
        Nc = b;
        Ni = i + 3;
        return;
      } else {
        Nc = -2;
        Ni = i + 3;
        return;
      }
    } else {
      fillp(t, i, pv, d, eb);
    }
    if (Nc < 0) return;
    if (ib(Nc) || ev(Nc)) {
      i = Ni;
      continue;
    }
    return;
  }
}
function fillp(
  t: string,
  start: number,
  pv: boolean,
  d: number,
  eb: ReturnType<typeof escapeBounds>,
): void {
  if (d > 7) d = 7;
  const z = Fs[d]!;
  const av = z[0]!;
  const ae = z[1]!;
  let bv = z[2]!;
  let be = z[3]!;
  const L = t.length;
  let n = 0;
  let p = start;
  while (p < L && n < 81) {
    const c = t.codePointAt(p)!;
    if (ev(c)) {
      const need =
        n && av[n - 1] === 37
          ? 2
          : n > 1 && av[n - 2] === 37 && hx(av[n - 1]!) >= 0
            ? 1
            : 0;
      p = E(t, p, eb, pv, need, d + 1);
      continue;
    }
    if (ib(c)) {
      p += cw(c);
      continue;
    }
    av[n] = c;
    ae[n] = p + cw(c);
    n += 1;
    p += cw(c);
  }
  let ca = av;
  let ce = ae;
  for (let k = 0; k < 4 && n; k += 1) {
    n = Pp(ca, ce, n, bv, be);
    const tv = ca;
    ca = bv;
    bv = tv;
    const te = ce;
    ce = be;
    be = te;
    if (n && ca[0] !== 37) break;
  }
  Nc = n ? ca[0]! : -1;
  Ni = n ? ce[0]! : p;
}
function p1(t: string, i: number): number {
  let s = t.slice(i, i + 81);
  for (let k = 0; k < 4 && s[0] === '%'; k += 1) {
    const w = s.replaceAll(/%([0-9a-f]{2})/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    );
    if (w === s) break;
    s = w;
  }
  return s ? s.codePointAt(0)! : -1;
}
function ei(t: string): boolean {
  if (EI.test(t)) return true;
  for (let i = t.indexOf('\u001b%'); i >= 0; i = t.indexOf('\u001b%', i + 1)) {
    const j = i + 1;
    const b = dq(t, j + 1);
    if (b >= 0 && b < 0x80 && b !== 37) {
      if (ct(b)) return true;
    } else if (b === 37 && ct(p1(t, j))) return true;
  }
  return false;
}

function K(
  t: string,
  p: number,
  eb: ReturnType<typeof escapeBounds>,
  d: number,
): number {
  const c = lc(t.codePointAt(p)!);
  const s =
    c === 102
      ? 'file:'
      : c === 117
        ? 'Users'
        : c === 104
          ? 'home'
          : c === 100
            ? 'Documents and Settings'
            : '';
  if (s) {
    let i = p + 1;
    let pv = true;
    for (let j = 1; j < s.length; j += 1) {
      nx(t, i, pv, d, eb);
      if (Nc < 0 || lc(Nc) !== lc(s.codePointAt(j)!)) return 0;
      i = Ni;
      pv = az(Nc);
    }
    return 1;
  }
  if (!az(c)) return 0;
  nx(t, p + 1, true, d, eb);
  if (Nc !== 58) return 0;
  const j = Ni;
  nx(t, j, false, d, eb);
  const c2: number = Nc;
  return c2 === 47 || c2 === 92 ? 2 : 0;
}
function E(
  t: string,
  p: number,
  eb: ReturnType<typeof escapeBounds>,
  plv: boolean,
  need: number,
  d: number,
): number {
  const se = scanEscape(t, p, eb).end;
  if (need && se > p + 1) {
    const h1 = hx(t.codePointAt(p + 1) ?? 0);
    if (h1 >= 0 && (need === 1 || hx(t.codePointAt(p + 2) ?? 0) >= 0))
      return p + 1;
    const f = se - 1;
    if (
      f > p + 1 &&
      hx(t.codePointAt(f) ?? 0) >= 0 &&
      (need === 1 || hx(t.codePointAt(se) ?? 0) >= 0)
    )
      return f;
  }
  if (se > p + 1) {
    const f = se - 1;
    if (az(t.codePointAt(f)!)) {
      const k = d < 6 ? K(t, f, eb, d) : 0;
      if (k) return k === 2 && plv ? se : f;
    }
  }
  return se;
}
function spl(t: string): boolean {
  let need = 0;
  let dirty = false;
  let eb: ReturnType<typeof escapeBounds> | undefined;
  for (let p = 0; p < t.length;) {
    const c = t.codePointAt(p)!;
    if (ev(c)) {
      if (need) {
        dirty = true;
        const h1 = hx(t.codePointAt(p + 1) ?? 0);
        if (h1 >= 0 && (need === 1 || hx(t.codePointAt(p + 2) ?? 0) >= 0)) {
          p += 1;
          continue;
        }
        eb ??= escapeBounds(t);
        const se = scanEscape(t, p, eb).end;
        const f = se - 1;
        if (
          f > p + 1 &&
          hx(t.codePointAt(f) ?? 0) >= 0 &&
          (need === 1 || hx(t.codePointAt(se) ?? 0) >= 0)
        ) {
          p = f;
          continue;
        }
        p = se;
        continue;
      }
      eb ??= escapeBounds(t);
      p = scanEscape(t, p, eb).end;
      continue;
    }
    if (ib(c)) {
      if (need) dirty = true;
      p += cw(c);
      continue;
    }
    if (c === 37) {
      need = 2;
      dirty = false;
    } else if (need === 2 && hx(c) >= 0) {
      need = 1;
    } else if (need === 1 && hx(c) >= 0) {
      if (dirty) return true;
      need = 0;
      dirty = false;
    } else {
      need = 0;
      dirty = false;
    }
    p += cw(c);
  }
  return false;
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
        if (v && (!g0 || dp(s, f, f + 3 * n))) {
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
      const gap = dp(s, p, q);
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
  const rg = (p0: number, pv?: boolean, nd?: number): number => {
    let x = p0;
    let sr = false;
    while (x < L && !gp(s, x)) {
      const c = t.codePointAt(x)!;
      if (ev(c)) {
        if (pv === undefined) {
          pv = Fl();
          nd = Fe();
        }
        const e = E(t, x, eb, pv, nd!, 0);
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
      if (!rm && !sr) break;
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
      let pv: boolean | undefined;
      let nd: number | undefined;
      let k = 0;
      if (ev(c)) {
        pv = Fl();
        nd = Fe();
        k = E(t, p, eb, pv, nd, 0);
      } else if (ib(c)) k = p + z;
      if (k > p) {
        fl(p);
        const at0 = p;
        sl = hl(t, p, k) ? 1 : 0;
        p = rg(k, pv, nd);
        if (au && atx >= 0) {
          if (atx < at0) atx = t.indexOf('@', at0);
          if (atx >= 0 && atx < p) {
            const bits = (AS ??= new Uint8Array((L + 7) >> 3));
            bits[at0 >> 3] = bits[at0 >> 3]! | (1 << (at0 & 7));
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
    const ih = H.test(ts);
    const sk = ts === '' || (ts[0] === '.' && /^[. ]+$/.test(ts));
    let uh = ah && !ih && !sk;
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
            x = E(t, x, eb, false, 0, 0);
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
              while (x + 5 <= tl && (T.codePointAt(x)! | 32) === 102) {
                if (T.slice(x, x + 5).toLowerCase() !== 'file:') break;
                x += 5;
              }
              if (x > cs) {
                if (x + 1 < tl) {
                  const c0 = T.codePointAt(x)! | 32;
                  if (az(c0) && T[x + 1] === ':') x += 2;
                }
                e = x;
              } else if (cs + 1 < tl && T[cs + 1] === ':' && az(ch)) e = cs + 2;
            } else {
              if (ch === 117 || ch === 104 || ch === 100) {
                HP.lastIndex = cs;
                const m = HP.exec(T);
                if (m) e = cs + m[0].length;
              }
              if (cs + 1 < tl && T[cs + 1] === ':' && az(ch)) e = cs + 2;
            }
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
        cs = q;
        cc = -1;
        if (ao) ao = false;
      }
      for (let n = ci; n < cj; n += 1) D.push(keep);
      if (keep) ol += cj - ci;
      ci = cj;
    }
    if (!sk) ah = ih;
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
  p = 0;
  rs = 0;
  const pc = (a: number, b: number): void => {
    if (b <= a) return;
    const x = t.slice(a, b);
    P[O++] = x;
    if (A) {
      R[I++] = x;
      for (let u = a; u < b; u += 1) {
        nb[o] = rl;
        na[o] = rl + 1;
        rl += 1;
        o += 1;
      }
    } else {
      for (let u = a; u < b; u += 1) {
        nb[o] = s.b![u]!;
        na[o] = s.a![u]!;
        o += 1;
      }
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
      continue;
    }
    let pv: boolean | undefined;
    let nd: number | undefined;
    let k = 0;
    if (ev(c)) {
      pv = Fl();
      nd = Fe();
      k = E(t, p, eb, pv, nd, 0);
    } else if (ib(c)) k = p + z;
    if (k > p) {
      pc(rs, p);
      const gs = p;
      sl = hl(t, p, k) ? 1 : 0;
      p = rg(k, pv, nd);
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

// Decodes and sanitizes the cleaned view with at most four passes when its
// text contains a `%HH` candidate, retaining raw boundary maps and flags. Only
// map-less raw views (`v.b` null on entry) with key length <= 64 whose pass
// chain leaves `v.b` non-null are cached in the bounded 256-entry map Qc.
function dc(s: V): V {
  let v = s;
  if (Z(v.t)) {
    const k = v.b ? null : v.t;
    const h = k !== null && Qc.get(k);
    if (h) return h;
    let n = 4;
    let fix = false;
    while (n > 0) {
      let d = ps(v);
      if (!d) break;
      while (d) {
        v = d;
        n -= 1;
        if (spl(v.t)) {
          const w = vw(v);
          if (w !== v) {
            v = w;
            if (n === 0) fix = true;
          }
        }
        d = n > 0 ? ps(v) : null;
      }
      const w = vw(v);
      if (w === v) break;
      v = w;
      if (n === 0) fix = true;
    }
    if (fix && Z(v.t))
      for (let i = 0; i < 4; i += 1) {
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
  const l = lc(c);
  const al = az(c);
  let k = 0;
  if (x.length === 1) k = al ? 4 : 0;
  else if (x.length === 2) k = al && x[1] === ':' ? 2 : 0;
  else if (x.length === 3 && l === 109 && /^mnt$/i.test(x)) k = 3;
  else if (l === 102 && fa(x, 0)) k = 5;
  else if ((l === 117 || l === 104 || l === 100) && H.test(x)) k = 1;
  a.push(w);
  b.push(k);
}

function Y(v: V, r: string, t: string, pv: number, pr: number): string {
  if (t === r) return r.slice(pr).trim();
  let a = tr(t, pv, t.length);
  const b = tb(t, a, t.length);
  return a < b ? G(v, r, a, b).trim() : '';
}

const tn = (v: V): V => ({ t: v.t.replaceAll('\\', '/'), b: v.b, a: v.a });

function run(uri: string, pa?: boolean): PathAnalysis {
  let r!: string;
  let v: V | undefined;
  const raw: V = { t: uri, b: null, a: null };
  if (ei(uri)) {
    v = dc(raw);
    if (v.b) {
      r = uri.replaceAll('\\', '/');
      v = tn(v);
    } else v = undefined;
  }
  if (!v) {
    const A = vw(raw);
    v = tn(A);
    r = A.b ? (A.r ?? A.t).replaceAll('\\', '/') : v.t;
    v = dc(v);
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
