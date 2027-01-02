#!/usr/bin/env node
// Pre-release release-doc checks: CHANGELOG structure and budgets, README
// budget/discoverability links and writer-guide references. Pure Node built-ins
// so release:housekeeping and tests share the same rules.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_CATEGORIES = Object.freeze([
  'Breaking',
  'Added',
  'Changed',
  'Deprecated',
  'Removed',
  'Fixed',
  'Security',
]);
export const MAX_CONTENT_LINES = 40;
export const README_MIN_LINES = 90;
export const README_MAX_LINES = 160;

const VERSION_HEADING = /^## \[(\d+\.\d+\.\d+)\] - (\d{4})-(\d{2})-(\d{2})$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^\s*[-*+]\s+/;
const REFERENCE_DEFINITION = /^\s*\[[^\]]+\]:\s*\S+/;
const GITHUB_BLOB = 'https://github.com/Silasoa/tolkira/blob/main/';
const GITHUB_RAW = 'https://raw.githubusercontent.com/Silasoa/tolkira/main/';
const NPM_PACKAGE_URL = 'https://www.npmjs.com/package/tolkira';

const REQUIRED_FILES = [
  'package.json',
  'docs/CHANGELOG.md',
  'README.md',
  'llms.txt',
  'docs/README.md',
  'docs/agents/technical-writer.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'docs/agents/review.md',
];

const REQUIRED_README_LINKS = [
  {
    label: 'docs/CHANGELOG.md or CHANGELOG.md',
    targets: ['docs/CHANGELOG.md', 'CHANGELOG.md'],
  },
  { label: 'npm package page', targets: [NPM_PACKAGE_URL] },
  { label: 'llms.txt', targets: ['llms.txt'] },
  { label: 'docs/README.md', targets: ['docs/README.md'] },
  {
    label: 'docs/AGENT-INTERFACE.md',
    targets: ['docs/AGENT-INTERFACE.md'],
  },
  { label: 'docs/PDF.md', targets: ['docs/PDF.md'] },
  { label: 'docs/CI.md', targets: ['docs/CI.md'] },
  { label: 'SECURITY.md', targets: ['SECURITY.md'] },
  { label: 'CONTRIBUTING.md', targets: ['CONTRIBUTING.md'] },
  { label: 'AGENTS.md', targets: ['AGENTS.md'] },
  { label: 'LICENSE', targets: ['LICENSE'] },
];

const REQUIRED_REFERENCES = [
  ['llms.txt', 'docs/CHANGELOG.md'],
  ['llms.txt', 'docs/README.md'],
  ['llms.txt', 'docs/AGENT-INTERFACE.md'],
  ['docs/README.md', 'technical-writer.md'],
  ['docs/README.md', 'CHANGELOG.md'],
  ['AGENTS.md', 'technical-writer.md'],
  ['CONTRIBUTING.md', 'technical-writer.md'],
  ['docs/agents/review.md', 'technical-writer.md'],
];

function readRequired(root, relative, findings) {
  const file = path.join(root, relative);
  if (!existsSync(file)) {
    findings.push(`${relative}: required file is missing`);
    return undefined;
  }
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    findings.push(
      `${relative}: cannot read required file (${error instanceof Error ? error.message : String(error)})`,
    );
    return undefined;
  }
}

function splitLines(text) {
  return text.replaceAll(/\r\n?/g, '\n').split('\n');
}

function physicalLineCount(text) {
  if (text.length === 0) return 0;
  const normalized = text.replaceAll(/\r\n?/g, '\n');
  return normalized.split('\n').length - (normalized.endsWith('\n') ? 1 : 0);
}

function isValidDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day <= (daysInMonth[month - 1] ?? 0);
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left !== right) return left - right;
  }
  return 0;
}

function normalizeLinkTarget(raw) {
  let target = raw.trim().replaceAll(/^<|>$/g, '');
  if (target === '' || target.startsWith('#') || target.startsWith('mailto:')) {
    return undefined;
  }
  if (target.startsWith(GITHUB_BLOB)) {
    target = target.slice(GITHUB_BLOB.length);
  } else if (target.startsWith(GITHUB_RAW)) {
    target = target.slice(GITHUB_RAW.length);
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    return target.split('#')[0] ?? target;
  }
  target = target.split('#')[0] ?? target;
  target = target.split('?')[0] ?? target;
  target = target.replace(/^\.\//, '');
  return target;
}

function extractLinkTargets(markdown) {
  const targets = new Set();
  for (const match of markdown.matchAll(
    /\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g,
  )) {
    const normalized = normalizeLinkTarget(match[1] ?? '');
    if (normalized !== undefined) targets.add(normalized);
  }
  for (const match of markdown.matchAll(/^\[[^\]]+\]:\s*(\S+)/gm)) {
    const normalized = normalizeLinkTarget(match[1] ?? '');
    if (normalized !== undefined) targets.add(normalized);
  }
  return targets;
}

function checkChangelog(text, packageVersion, findings) {
  const lines = splitLines(text);
  if ((lines[0] ?? '').trim() !== '# Changelog') {
    findings.push('docs/CHANGELOG.md: first line must be "# Changelog"');
  }

  const h2 = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (/^##\s/.test(line)) h2.push({ line: line.trim(), index: i });
  }

  const unreleased = h2.filter((heading) => heading.line === '## [Unreleased]');
  const firstUnreleased = unreleased[0];
  if (firstUnreleased === undefined) {
    findings.push('docs/CHANGELOG.md: missing "## [Unreleased]" heading');
  } else {
    if (unreleased.length > 1) {
      findings.push('docs/CHANGELOG.md: duplicate "## [Unreleased]" heading');
    }
    if (h2[0]?.line !== '## [Unreleased]') {
      findings.push(
        'docs/CHANGELOG.md: "## [Unreleased]" must be the first second-level heading',
      );
    }
    const next = h2.find((heading) => heading.index > firstUnreleased.index);
    const end = next ? next.index : lines.length;
    const hasContent = lines
      .slice(firstUnreleased.index + 1, end)
      .some((line) => line.trim() !== '' && !REFERENCE_DEFINITION.test(line));
    if (hasContent) {
      findings.push(
        'docs/CHANGELOG.md: "## [Unreleased]" must be empty at the release gate; move entries into the version section',
      );
    }
  }

  const releases = [];
  let previousVersion;
  let previousVersionText;
  for (let h = 0; h < h2.length; h += 1) {
    const heading = h2[h];
    if (heading === undefined) continue;
    if (heading.line === '## [Unreleased]') continue;
    const match = VERSION_HEADING.exec(heading.line);
    if (match === null) {
      findings.push(
        `docs/CHANGELOG.md:${heading.index + 1}: release heading must match "## [x.y.z] - YYYY-MM-DD" (found "${heading.line}")`,
      );
      continue;
    }
    const version = match[1] ?? '';
    const year = Number(match[2]);
    const month = Number(match[3]);
    const day = Number(match[4]);
    const date = `${match[2]}-${match[3]}-${match[4]}`;
    if (!isValidDate(year, month, day)) {
      findings.push(
        `docs/CHANGELOG.md:${heading.index + 1}: invalid release date ${date}`,
      );
    }
    const parts = version.split('.').map(Number);
    if (
      previousVersion !== undefined &&
      compareVersions(previousVersion, parts) <= 0
    ) {
      findings.push(
        `docs/CHANGELOG.md:${heading.index + 1}: versions must be unique and newest first (${previousVersionText} then ${version})`,
      );
    }
    previousVersion = parts;
    previousVersionText = version;

    const nextIndex = h2[h + 1]?.index ?? lines.length;
    const body = lines.slice(heading.index + 1, nextIndex);
    const categories = [];
    let currentCategory;
    let contentLines = 0;
    for (let offset = 0; offset < body.length; offset += 1) {
      const raw = body[offset] ?? '';
      const trimmed = raw.trim();
      if (REFERENCE_DEFINITION.test(raw)) continue;
      const lineNumber = heading.index + 2 + offset;
      const headingMatch = HEADING.exec(raw);
      if (headingMatch !== null) {
        const level = headingMatch[1]?.length ?? 0;
        const title = (headingMatch[2] ?? '').trim();
        if (level === 3) {
          if (!ALLOWED_CATEGORIES.includes(title)) {
            findings.push(
              `docs/CHANGELOG.md:${lineNumber}: unsupported category "### ${title}"`,
            );
          }
          if (categories.some((category) => category.name === title)) {
            findings.push(
              `docs/CHANGELOG.md:${lineNumber}: duplicate category "### ${title}"`,
            );
          }
          currentCategory = { name: title, line: lineNumber, bullets: 0 };
          categories.push(currentCategory);
        } else {
          findings.push(
            `docs/CHANGELOG.md:${lineNumber}: release ${version} may only use ### categories (found "${trimmed}")`,
          );
          currentCategory = undefined;
        }
        continue;
      }
      if (trimmed === '') continue;
      contentLines += 1;
      if (
        trimmed.includes('**Breaking:**') &&
        currentCategory?.name !== 'Breaking'
      ) {
        findings.push(
          `docs/CHANGELOG.md:${lineNumber}: use a "### Breaking" category instead of "**Breaking:**" outside it`,
        );
      }
      if (currentCategory !== undefined && BULLET.test(raw)) {
        currentCategory.bullets += 1;
      }
    }
    if (categories.length === 0) {
      findings.push(
        `docs/CHANGELOG.md: release ${version} has no ### category`,
      );
    }
    for (const category of categories) {
      if (category.bullets === 0) {
        findings.push(
          `docs/CHANGELOG.md:${category.line}: category "### ${category.name}" has no list items`,
        );
      }
    }
    const breakingIndex = categories.findIndex(
      (category) => category.name === 'Breaking',
    );
    if (breakingIndex > 0) {
      findings.push(
        `docs/CHANGELOG.md: release ${version} must put "### Breaking" before other categories`,
      );
    }
    if (contentLines > MAX_CONTENT_LINES) {
      findings.push(
        `docs/CHANGELOG.md: release ${version} has ${contentLines} content lines (max ${MAX_CONTENT_LINES})`,
      );
    }
    releases.push({
      version,
      contentLines,
    });
  }

  const latest = releases[0];
  if (latest === undefined) {
    findings.push('docs/CHANGELOG.md: no released version section found');
  } else {
    if (packageVersion !== undefined && latest.version !== packageVersion) {
      findings.push(
        `docs/CHANGELOG.md: latest release ${latest.version} must match package.json version ${packageVersion}`,
      );
    }
    if (latest.contentLines === 0) {
      findings.push(
        `docs/CHANGELOG.md: latest release ${latest.version} has no content lines (must not be empty)`,
      );
    }
  }
  return {
    releaseCount: releases.length,
    latestVersion: latest?.version,
    latestContentLines: latest?.contentLines ?? 0,
  };
}

function checkReadme(text, findings) {
  if (text.trim() === '') findings.push('README.md: README is empty');
  const lineCount = physicalLineCount(text);
  if (lineCount < README_MIN_LINES || lineCount > README_MAX_LINES) {
    findings.push(
      `README.md: ${lineCount} physical lines (allowed ${README_MIN_LINES}-${README_MAX_LINES}; target 100-150)`,
    );
  }
  const targets = extractLinkTargets(text);
  for (const requirement of REQUIRED_README_LINKS) {
    if (!requirement.targets.some((target) => targets.has(target))) {
      findings.push(`README.md: missing required link to ${requirement.label}`);
    }
  }
  return lineCount;
}

function checkRequiredReferences(texts, findings) {
  const playbook = texts.get('docs/agents/technical-writer.md');
  if (playbook !== undefined && playbook.trim() === '') {
    findings.push('docs/agents/technical-writer.md: playbook is empty');
  }
  for (const [file, token] of REQUIRED_REFERENCES) {
    const text = texts.get(file);
    if (text !== undefined && !text.includes(token)) {
      findings.push(`${file}: must reference ${token}`);
    }
  }
}

export function checkReleaseDocs({
  root = fileURLToPath(new URL('..', import.meta.url)),
} = {}) {
  const resolvedRoot = path.resolve(root);
  const findings = [];
  const texts = new Map();
  for (const relative of REQUIRED_FILES) {
    const text = readRequired(resolvedRoot, relative, findings);
    if (text !== undefined) texts.set(relative, text);
  }

  let packageVersion;
  const packageText = texts.get('package.json');
  if (packageText !== undefined) {
    try {
      const manifest = JSON.parse(packageText);
      if (typeof manifest?.version === 'string') {
        packageVersion = manifest.version;
      } else {
        findings.push('package.json: missing string version');
      }
    } catch {
      findings.push('package.json: invalid JSON');
    }
  }

  let changelogSummary = 'CHANGELOG: not checked';
  const changelogText = texts.get('docs/CHANGELOG.md');
  if (changelogText !== undefined) {
    const result = checkChangelog(changelogText, packageVersion, findings);
    changelogSummary = `CHANGELOG: ${result.releaseCount} releases, latest ${result.latestVersion ?? 'none'} (${result.latestContentLines} content lines)`;
  }

  let readmeSummary = 'README: not checked';
  const readmeText = texts.get('README.md');
  if (readmeText !== undefined) {
    readmeSummary = `README: ${checkReadme(readmeText, findings)} lines`;
  }

  checkRequiredReferences(texts, findings);

  return {
    ok: findings.length === 0,
    findings,
    summary: `${changelogSummary}; ${readmeSummary}`,
  };
}

function parseCliArgs(argv) {
  const options = {
    root: fileURLToPath(new URL('..', import.meta.url)),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--root') {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error('--root expects a directory path');
      }
      options.root = value;
      i += 1;
      continue;
    }
    throw new Error(`unknown argument: ${String(flag)}`);
  }
  return options;
}

function main(argv) {
  const options = parseCliArgs(argv);
  const report = checkReleaseDocs({ root: options.root });
  console.log(`release-docs: ${report.summary}`);
  if (report.findings.length > 0) {
    console.error(`release-docs: ${report.findings.length} finding(s)`);
    for (const finding of report.findings) console.error(`  ${finding}`);
    process.exitCode = 1;
    return;
  }
  console.log('release-docs: ok');
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(
      `release-docs: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
