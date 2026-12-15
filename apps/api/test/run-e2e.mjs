import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { proveSuiteMarks } from './prove-suite-marks.mjs';
import { problemsOf } from './suite-marks.mjs';
import { SUITES_RUN_ALONE } from './suites-run-alone.mjs';

/**
 * `pnpm e2e` in two passes (task 268; `architecture.md` §12.5.6's task-268 row): every suite that touches nothing
 * global, two at a time, then each suite `suites-run-alone.mjs` names, one at a time. Measured on 7 Dec 2026: 536 s
 * with every file at one worker, 325 s with every file at two and six failures, each a suite meeting another's global
 * state; split, 96 s and 368 s, green. The gain is a tenth rather than two fifths because the suites that must run
 * alone are the heaviest — the exports, the golden reports, the population budget — and the owner kept it at that.
 *
 * **Given a file or a pattern, it runs that alone, one worker**, as `pnpm --filter @easyesg/api test:e2e test/x.e2e-spec.ts`
 * always has. Flags pass through to both passes.
 *
 * **It refuses to start on a list that has gone wrong**: a suite whose own text, or a `support/` helper it imports,
 * carries a mark `suite-marks.mjs` knows — DDL, a configuration publication, a delete with no `WHERE`, a read of
 * `pg_stat_activity` — and is not named, or a name with no suite. Those are the marks a reader can find in a file; any
 * other global job or assertion is the list's reasons alone. **And on a refusal that has gone wrong**:
 * `prove-suite-marks.mjs` puts a fixture to each mark first (task 270).
 */
const here = dirname(fileURLToPath(import.meta.url));
const SUITE = '.e2e-spec.ts';
const read = (path) => readFileSync(path, 'utf8');
/** Every file of a directory under one ending, its text by its stem. */
const texts = (directory, ending) =>
  Object.fromEntries(
    readdirSync(directory)
      .filter((name) => name.endsWith(ending))
      .map((name) => [name.slice(0, -ending.length), read(join(directory, name))]),
  );
const named = Object.keys(SUITES_RUN_ALONE);

const args = process.argv.slice(2);
const flags = args.filter((arg) => arg.startsWith('-'));
const jest = (extra) =>
  spawnSync(
    process.execPath,
    [
      ...process.execArgv,
      resolve(here, '../node_modules/jest/bin/jest.js'),
      '--config',
      join(here, 'jest-e2e.json'),
      '--passWithNoTests',
      ...extra,
    ],
    { stdio: 'inherit' },
  ).status ?? 1;

if (args.length > flags.length) process.exit(jest(['--maxWorkers=1', ...args]));

const problems = [
  ...proveSuiteMarks().map((failure) => `the refusal itself is broken: ${failure}`),
  ...problemsOf({ suites: texts(here, SUITE), helpers: texts(join(here, 'support'), '.ts'), named }),
];
if (problems.length > 0) {
  for (const problem of problems) console.error(`run-e2e: ${problem}`);
  process.exit(1);
}

const alone = `/(?:${named.join('|')})\\.e2e-spec\\.ts$`;
const together = jest(['--maxWorkers=2', '--testPathIgnorePatterns', alone, ...flags]);
const apart = jest(['--maxWorkers=1', ...flags, alone]);
process.exit(together || apart);
