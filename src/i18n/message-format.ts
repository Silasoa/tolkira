type TextNode = { type: 'text'; value: string };
type ParamNode = { type: 'param'; name: string };
type PluralNode = {
  type: 'plural';
  name: string;
  branches: Map<string, Node[]>;
};
type Node = TextNode | ParamNode | PluralNode;

/** Catalog messages longer than this are a mistake, not a translation. */
export const MAX_MESSAGE_LENGTH = 2000;

const cache = new Map<string, Node[]>();
const pluralRulesCache = new Map<string, Intl.PluralRules>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();

function pluralRules(locale: string): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

function numberFormat(locale: string): Intl.NumberFormat {
  let format = numberFormatCache.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale);
    numberFormatCache.set(locale, format);
  }
  return format;
}

function invalid(detail: string): never {
  throw new Error(`Invalid message: ${detail}`);
}

function closingBrace(text: string, start: number): number {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (character === '{') depth += 1;
    else if (character === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function topLevelComma(text: string): number {
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '{') depth += 1;
    else if (character === '}') depth -= 1;
    else if (character === ',' && depth === 0) return index;
  }
  return -1;
}

function parseBranches(text: string): Map<string, Node[]> {
  const branches = new Map<string, Node[]>();
  let index = 0;
  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index] ?? '')) index += 1;
    if (index >= text.length) break;
    const match = /^([A-Za-z]+)\s*\{/.exec(text.slice(index));
    if (!match) invalid('malformed plural branch');
    const open = index + match[0].length - 1;
    const close = closingBrace(text, open);
    if (close < 0) invalid('unbalanced plural branch');
    branches.set(match[1] ?? '', parseNodes(text.slice(open + 1, close), true));
    index = close + 1;
  }
  if (!branches.has('other')) invalid('plural needs an other branch');
  return branches;
}

function parsePlaceholder(inner: string, nested: boolean): Node {
  const comma = topLevelComma(inner);
  const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
  if (!name) invalid('empty placeholder');
  if (!/^[A-Za-z_]\w*$/.test(name)) invalid(`malformed placeholder "${name}"`);
  if (comma < 0) return { type: 'param', name };

  const rest = inner.slice(comma + 1);
  const second = topLevelComma(rest);
  if (second < 0) invalid(`unsupported placeholder type for "${name}"`);
  const type = rest.slice(0, second).trim();
  if (type !== 'plural') {
    invalid(`unsupported placeholder type "${type}"`);
  }
  if (nested) invalid('nested plural is not supported');
  return {
    type: 'plural',
    name,
    branches: parseBranches(rest.slice(second + 1)),
  };
}

function parseNodes(text: string, nested: boolean): Node[] {
  const nodes: Node[] = [];
  let buffer = '';
  const flush = (): void => {
    if (buffer) nodes.push({ type: 'text', value: buffer });
    buffer = '';
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] ?? '';
    if (character === '}') invalid('stray }');
    if (character !== '{') {
      buffer += character;
      continue;
    }
    flush();
    const end = closingBrace(text, index);
    if (end < 0) invalid('unbalanced {');
    nodes.push(parsePlaceholder(text.slice(index + 1, end), nested));
    index = end;
  }
  flush();
  return nodes;
}

function parse(message: string): Node[] {
  if (message.length > MAX_MESSAGE_LENGTH) {
    invalid(`message is longer than ${MAX_MESSAGE_LENGTH} characters`);
  }
  if (message.includes('<') || message.includes('>')) {
    invalid('HTML is not allowed');
  }
  if (message.includes('"')) invalid('double quotes are not allowed');
  const cached = cache.get(message);
  if (cached) return cached;
  const nodes = parseNodes(message, false);
  cache.set(message, nodes);
  return nodes;
}

export interface MessageInfo {
  placeholders: string[];
  pluralParams: string[];
  categories: string[];
}

export function analyzeMessage(message: string): MessageInfo {
  const info: MessageInfo = {
    placeholders: [],
    pluralParams: [],
    categories: [],
  };
  const walk = (nodes: Node[]): void => {
    for (const node of nodes) {
      if (node.type === 'text') continue;
      info.placeholders.push(node.name);
      if (node.type === 'plural') {
        info.pluralParams.push(node.name);
        for (const [category, branch] of node.branches) {
          info.categories.push(category);
          walk(branch);
        }
      }
    }
  };
  walk(parse(message));
  return info;
}

export function isEnglishLocale(locale: string): boolean {
  return (locale.split('-')[0] ?? locale).toLowerCase() === 'en';
}

function hashValue(value: unknown, locale: string): string {
  const number = Number(value);
  return isEnglishLocale(locale)
    ? String(number)
    : numberFormat(locale).format(number);
}

function paramValue(
  params: Record<string, string | number>,
  name: string,
): string | number | undefined {
  return Object.hasOwn(params, name) ? params[name] : undefined;
}

function pluralValue(
  params: Record<string, string | number>,
  name: string,
): number {
  const value = paramValue(params, name);
  const number = typeof value === 'number' ? value : Number(value);
  if (value === undefined || !Number.isFinite(number)) {
    invalid(`plural parameter "${name}" is missing or not a number`);
  }
  return number;
}

function formatNodes(
  nodes: Node[],
  params: Record<string, string | number>,
  locale: string,
  hash?: string,
): string {
  let output = '';
  for (const node of nodes) {
    if (node.type === 'text') {
      output +=
        hash === undefined ? node.value : node.value.replaceAll('#', hash);
      continue;
    }
    if (node.type === 'param') {
      const value = paramValue(params, node.name);
      if (value === undefined) continue;
      output += typeof value === 'number' ? hashValue(value, locale) : value;
      continue;
    }
    const value = pluralValue(params, node.name);
    const category = pluralRules(locale).select(value);
    const branch = node.branches.get(category) ?? node.branches.get('other');
    if (branch) {
      output += formatNodes(branch, params, locale, hashValue(value, locale));
    }
  }
  return output;
}

export function formatMessage(
  message: string,
  params: Record<string, string | number>,
  locale: string,
): string {
  return formatNodes(parse(message), params, locale);
}
