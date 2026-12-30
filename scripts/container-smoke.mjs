import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fixturesDir = path.join(repoRoot, 'test', 'fixtures');

export const PINNED_IMAGES = [
  {
    id: 'alpine',
    ref: 'node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400',
  },
  {
    id: 'slim',
    ref: 'node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e',
  },
];

const emptyCounts = {
  total: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  pending: 0,
  undefined: 0,
  ambiguous: 0,
  unknown: 0,
};

export const FIXTURE_CASES = [
  {
    id: 'legacy-minimal',
    fixture: 'test/fixtures/legacy/minimal.json',
    marker: 'Minimal feature',
    expected: {
      status: 'passed',
      features: 1,
      scenarios: {
        ...emptyCounts,
        total: 1,
        passed: 1,
      },
    },
  },
  {
    id: 'messages-all-statuses',
    fixture: 'test/fixtures/messages/all-statuses.ndjson',
    marker: 'All statuses',
    expected: {
      status: 'failed',
      features: 1,
      scenarios: {
        ...emptyCounts,
        total: 6,
        passed: 1,
        failed: 1,
        skipped: 1,
        pending: 1,
        undefined: 1,
        ambiguous: 1,
      },
    },
  },
  {
    id: 'junit-basic',
    fixture: 'test/fixtures/junit/basic.xml',
    marker: 'checkout',
    expected: {
      status: 'failed',
      features: 2,
      scenarios: {
        ...emptyCounts,
        total: 4,
        passed: 2,
        failed: 1,
        skipped: 1,
      },
    },
  },
];

const pinnedPattern = /^node:22-(?:alpine|slim)@sha256:[0-9a-f]{64}$/;
const usage = 'Usage: node scripts/container-smoke.mjs --tarball <path>';

export function assertPinnedImage(ref) {
  if (typeof ref !== 'string' || !pinnedPattern.test(ref)) {
    throw new Error(
      `image reference must be a pinned Node 22 digest, got: ${String(ref)}`,
    );
  }
}

export function parseSmokeArgs(argv) {
  if (!Array.isArray(argv) || argv.length !== 2 || argv[0] !== '--tarball') {
    throw new Error(usage);
  }
  const tarball = argv[1];
  if (
    typeof tarball !== 'string' ||
    tarball.length === 0 ||
    tarball.startsWith('-')
  ) {
    throw new Error(usage);
  }
  return { tarball };
}

export function buildInstallArgs(image, volume, tarball) {
  assertPinnedImage(image);
  const script =
    'node --version; npm --version; npm init -y >/dev/null; ' +
    'npm install --no-audit --no-fund --loglevel=error /pkg/tolkira.tgz';
  return [
    'run',
    '--rm',
    '-v',
    `${volume}:/work`,
    '--mount',
    `type=bind,source=${tarball},target=/pkg/tolkira.tgz,readonly`,
    '-w',
    '/work',
    image,
    'sh',
    '-eu',
    '-c',
    script,
  ];
}

export function buildVerifyArgs(
  image,
  volume,
  fixturesDirectory,
  fixtureCase,
  options = {},
) {
  assertPinnedImage(image);
  const relative = fixtureCase.fixture.replace(/^test\/fixtures\//, '');
  const htmlPath = `/work/${fixtureCase.id}.html`;
  const invocation =
    `./node_modules/.bin/tolkira /fixtures/${relative} ` +
    `--title "Container smoke ${fixtureCase.id}" ` +
    `--out ${htmlPath} --json`;
  const markerCheck =
    `node -e "const fs=require(\\"node:fs\\");` +
    `const h=fs.readFileSync(\\"${htmlPath}\\",\\"utf8\\");` +
    `if(!h.includes(\\"${fixtureCase.marker}\\"))process.exit(1)"`;
  const script = options.failOn
    ? [
        'set +e',
        `${invocation} --fail-on failed > /work/${fixtureCase.id}-failon.json`,
        'code=$?',
        'set -e',
        'test "$code" -eq 3 || { echo "expected --fail-on failed exit 3, observed $code" >&2; exit 1; }',
        `test -s ${htmlPath}`,
        `test -s /work/${fixtureCase.id}-failon.json`,
        markerCheck,
      ].join('\n')
    : `${invocation} && test -s ${htmlPath} && ${markerCheck}`;
  return [
    'run',
    '--rm',
    '--network',
    'none',
    '-v',
    `${volume}:/work`,
    '--mount',
    `type=bind,source=${fixturesDirectory},target=/fixtures,readonly`,
    '-w',
    '/work',
    image,
    'sh',
    '-eu',
    '-c',
    script,
  ];
}

export function verifySummary(label, summary, expected) {
  const fail = (detail) => {
    throw new Error(`${label}: ${detail}`);
  };
  if (
    summary === null ||
    typeof summary !== 'object' ||
    Array.isArray(summary)
  ) {
    fail(`summary must be an object (observed ${String(summary)})`);
  }
  if (summary.schemaVersion !== 2) {
    fail(
      `summary schema version expected 2, observed ${JSON.stringify(summary.schemaVersion)}`,
    );
  }
  if (summary.status !== expected.status) {
    fail(
      `summary status expected ${expected.status}, observed ${JSON.stringify(summary.status)}`,
    );
  }
  const counts = summary.counts;
  if (counts === null || typeof counts !== 'object' || Array.isArray(counts)) {
    fail(`summary counts missing (observed ${JSON.stringify(counts)})`);
  }
  if (counts.features !== expected.features) {
    fail(
      `summary features expected ${expected.features}, observed ${JSON.stringify(counts.features)}`,
    );
  }
  const scenarios = counts.scenarios;
  if (
    scenarios === null ||
    typeof scenarios !== 'object' ||
    Array.isArray(scenarios)
  ) {
    fail(`summary scenarios missing (observed ${JSON.stringify(scenarios)})`);
  }
  for (const [key, wanted] of Object.entries(expected.scenarios)) {
    if (scenarios[key] !== wanted) {
      fail(
        `summary scenario ${key} count expected ${wanted}, observed ${JSON.stringify(scenarios[key])}`,
      );
    }
  }
}

function docker(args) {
  return spawnSync('docker', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function formatFailure(image, phase, args, result) {
  const status =
    result.status === null
      ? `no-exit${result.signal === null ? '' : ` signal=${result.signal}`}`
      : String(result.status);
  const detail = [
    result.error?.message,
    (result.stderr ?? '').trim(),
    (result.stdout ?? '').trim(),
  ]
    .filter((part) => part !== undefined && part !== '')
    .join(' | ');
  const base =
    `[${image.id} ${image.ref}] phase=${phase} ` +
    `command=docker ${args.join(' ')} status=${status}`;
  return detail === '' ? base : `${base}: ${detail}`;
}

function runChecked(runDocker, image, phase, args) {
  const result = runDocker(args);
  if (result.error !== undefined || result.status !== 0) {
    throw new Error(formatFailure(image, phase, args, result));
  }
  return result;
}

function validateTarball(tarball) {
  const absolute = path.resolve(tarball);
  let stats;
  try {
    stats = statSync(absolute);
  } catch {
    throw new Error(`tarball not found: ${tarball}`);
  }
  if (!stats.isFile()) {
    throw new Error(`tarball is not a regular file: ${tarball}`);
  }
  if (stats.size === 0) {
    throw new Error(`tarball is empty: ${tarball}`);
  }
  return absolute;
}

export function runContainerSmoke(tarball, options = {}) {
  const absoluteTarball = validateTarball(tarball);
  const images = options.images ?? PINNED_IMAGES;
  const runDocker = options.docker ?? docker;
  for (const image of images) assertPinnedImage(image.ref);
  for (const image of images) {
    const volume = `tolkira-smoke-${randomUUID()}`;
    let volumeCreated = false;
    try {
      runChecked(runDocker, image, 'volume-create', [
        'volume',
        'create',
        volume,
      ]);
      volumeCreated = true;
      const install = runChecked(
        runDocker,
        image,
        'install',
        buildInstallArgs(image.ref, volume, absoluteTarball),
      );
      const [nodeVersion = 'unknown', npmVersion = 'unknown'] = install.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '');
      const results = [];
      for (const fixtureCase of FIXTURE_CASES) {
        const phase = `verify ${fixtureCase.id}`;
        const result = runChecked(
          runDocker,
          image,
          phase,
          buildVerifyArgs(image.ref, volume, fixturesDir, fixtureCase),
        );
        let summary;
        try {
          summary = JSON.parse(result.stdout);
        } catch (error) {
          throw new Error(
            `[${image.id} ${image.ref}] phase=${phase}: summary stdout is not JSON: ${error instanceof Error ? error.message : String(error)}`,
            { cause: error },
          );
        }
        try {
          verifySummary(
            `${image.id}/${fixtureCase.id}`,
            summary,
            fixtureCase.expected,
          );
        } catch (error) {
          throw new Error(
            `[${image.id} ${image.ref}] phase=${phase}: ${error instanceof Error ? error.message : String(error)}`,
            { cause: error },
          );
        }
        results.push(`${fixtureCase.id}=0`);
      }
      const failOnCase = FIXTURE_CASES.find(
        (entry) => entry.id === 'messages-all-statuses',
      );
      if (failOnCase === undefined) {
        throw new Error('fixture table is missing messages-all-statuses');
      }
      const failOnPhase = `fail-on ${failOnCase.id}`;
      runChecked(
        runDocker,
        image,
        failOnPhase,
        buildVerifyArgs(image.ref, volume, fixturesDir, failOnCase, {
          failOn: true,
        }),
      );
      results.push(`${failOnCase.id} --fail-on failed=3`);
      console.log(
        `${image.ref} node ${nodeVersion} npm ${npmVersion} ${results.join(' ')}`,
      );
    } finally {
      if (volumeCreated) {
        const removed = runDocker(['volume', 'rm', '-f', volume]);
        if (removed.error !== undefined || removed.status !== 0) {
          console.error(
            `warning: failed to remove Docker volume ${volume}: ${removed.error?.message ?? (removed.stderr ?? '').trim()}`,
          );
        }
      }
    }
  }
}

export function main(argv = process.argv.slice(2), options = {}) {
  let parsed;
  try {
    parsed = parseSmokeArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
    return 2;
  }
  try {
    runContainerSmoke(parsed.tarball, options);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
    return 1;
  }
  return 0;
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  main();
}
