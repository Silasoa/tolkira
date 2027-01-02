import { catalogs, en as english, type MessageKey } from '../i18n/catalogs.js';
import { formatMessage, isEnglishLocale } from '../i18n/message-format.js';

export { formatMessage };
export type { MessageKey };

export interface ResolvedLocale {
  requested: string;
  lang: string;
  dir: 'ltr' | 'rtl';
  catalog: string;
}

const CATALOGS = catalogs as Record<string, Record<string, string>>;
const ENGLISH = english as Record<string, string>;

const DIRECTIONS: Record<string, 'ltr' | 'rtl'> = {
  en: 'ltr',
  de: 'ltr',
};

export const SUPPORTED_LOCALES: readonly string[] = Object.keys(catalogs);

// Locale tags can come from argv or an API caller; keep error output on one
// line and free of terminal control sequences.
const ANSI_ESCAPE = new RegExp(
  `${String.fromCodePoint(27)}\\[[0-?]*[ -/]*[@-~]`,
  'g',
);

function cleanTag(tag: string): string {
  let cleaned = '';
  for (const character of tag.replaceAll(ANSI_ESCAPE, '')) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0x20 && code !== 0x7f) cleaned += character;
  }
  return cleaned.slice(0, 40) || '(empty)';
}

function supportedError(tag: string): Error {
  return new Error(
    `Unsupported locale "${cleanTag(tag)}". Supported locales: ${SUPPORTED_LOCALES.join(', ')}.`,
  );
}

export function resolveLocale(tag?: string): ResolvedLocale {
  let canonical = 'en';
  if (tag !== undefined) {
    let parsed: string[];
    try {
      parsed = Intl.getCanonicalLocales(tag);
    } catch {
      throw supportedError(tag);
    }
    if (parsed.length !== 1 || !parsed[0]) throw supportedError(tag);
    canonical = parsed[0];
  }
  const lower = canonical.toLowerCase();
  const primary = lower.split('-')[0] ?? lower;
  const exact = SUPPORTED_LOCALES.find(
    (supported) => supported.toLowerCase() === lower,
  );
  const matched =
    exact ??
    SUPPORTED_LOCALES.find((supported) => supported.toLowerCase() === primary);
  if (!matched) throw supportedError(canonical);
  return {
    requested: canonical,
    lang: canonical,
    dir: DIRECTIONS[matched] ?? 'ltr',
    catalog: matched,
  };
}

export interface TranslatorOptions {
  /** Test seam: replaces the active catalog for the locale. */
  catalog?: Record<string, string>;
}

export interface Translator {
  locale: string;
  lang: string;
  dir: 'ltr' | 'rtl';
  t(key: MessageKey, params?: Record<string, string | number>): string;
  number(value: number): string;
  percent(value: number): string;
  duration(milliseconds: number): string;
  date(iso: string | undefined): string;
  /** Serialized, escaped JSON for the client.* keys only. */
  clientMessages(): string;
}

function escapeJson(json: string): string {
  return json.replaceAll(
    /[<>&\u2028\u2029]/g,
    (character) =>
      `\\u${(character.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`,
  );
}

export function createTranslator(
  locale?: string,
  options?: TranslatorOptions,
): Translator {
  const resolved = resolveLocale(locale);
  const active = options?.catalog ?? CATALOGS[resolved.catalog] ?? ENGLISH;
  const lang = resolved.lang;
  const englishLocale = isEnglishLocale(lang);

  // One formatter per translator: reports render thousands of values.
  const plainNumber = englishLocale ? null : new Intl.NumberFormat(lang);
  const percentFormat = englishLocale
    ? null
    : new Intl.NumberFormat(lang, {
        style: 'percent',
        maximumFractionDigits: 1,
      });
  const millisecondsFormat = englishLocale
    ? null
    : new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const secondsFormat = englishLocale
    ? null
    : new Intl.NumberFormat(lang, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  const dateFormat = englishLocale
    ? null
    : new Intl.DateTimeFormat(lang, {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });

  return {
    locale: resolved.requested,
    lang,
    dir: resolved.dir,
    t(key, params = {}) {
      const message = Object.hasOwn(active, key)
        ? (active[key] ?? key)
        : Object.hasOwn(ENGLISH, key)
          ? (ENGLISH[key] ?? key)
          : key;
      return formatMessage(message, params, lang);
    },
    number(value) {
      return plainNumber ? plainNumber.format(value) : String(value);
    },
    percent(value) {
      return percentFormat ? percentFormat.format(value / 100) : `${value}%`;
    },
    duration(milliseconds) {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) return '0 ms';
      if (englishLocale) {
        return milliseconds < 1000
          ? `${Math.round(milliseconds * 100) / 100} ms`
          : `${(milliseconds / 1000).toFixed(2)} s`;
      }
      return milliseconds < 1000
        ? `${millisecondsFormat?.format(milliseconds)} ms`
        : `${secondsFormat?.format(milliseconds / 1000)} s`;
    },
    date(iso) {
      if (!iso) return '';
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return '';
      if (!dateFormat) {
        return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
      }
      const parts = dateFormat.formatToParts(date);
      const part = (type: string): string =>
        parts.find((entry) => entry.type === type)?.value ?? '';
      return `${part('day')}.${part('month')}.${part('year')}, ${part('hour')}:${part('minute')} UTC`;
    },
    clientMessages() {
      const messages: Record<string, string> = {};
      for (const [key, value] of Object.entries(active)) {
        if (key.startsWith('client.')) messages[key] = value;
      }
      return escapeJson(JSON.stringify(messages));
    },
  };
}

/** Scoped shell rules for the German report; empty for every other locale. */
export function localeShellCss(t: { lang: string }): string {
  if ((t.lang.split('-')[0] ?? '').toLowerCase() !== 'de') return '';
  return (
    ':lang(de) .statusText{overflow-wrap:anywhere;text-align:center}' +
    ':lang(de) .legendRow{overflow-wrap:anywhere}' +
    ':lang(de) .legendRow > *{min-width:0}' +
    ':lang(de) .triageSummary{overflow-wrap:anywhere}' +
    ':lang(de) .triageSummary > *{min-width:0}' +
    ':lang(de) .featureTable th:first-child,:lang(de) .featureTable td:first-child{min-width:9.5rem}' +
    ':lang(de) .featureTable .matrixName{overflow-wrap:break-word}' +
    ':lang(de) .panel h2{overflow-wrap:anywhere;hyphens:auto}' +
    ':lang(de) .trendsPanel{overflow-wrap:anywhere}' +
    ':lang(de) .metaList{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}' +
    ':lang(de) .metaList dt{min-width:0;overflow-wrap:anywhere}' +
    '@container (max-width:10rem){:lang(de) .metaList{grid-template-columns:minmax(0,1fr)}}' +
    '@media (max-width:560px){:lang(de) .sizeMeta{grid-template-columns:minmax(0,1fr)}}' +
    '@container (min-width:260px){:lang(de) .feature > summary{grid-template-columns:minmax(6.25rem,max-content) minmax(0,1fr) 1.25rem}:lang(de) .feature > summary .statusText{white-space:nowrap}}' +
    '@media (max-width:560px){.expand{flex-wrap:wrap}html:lang(de){scroll-padding-top:8em}}' +
    '@media print{:lang(de) .featureTable th:first-child,:lang(de) .featureTable td:first-child{min-width:0}}'
  );
}
