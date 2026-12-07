import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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
 * issues DDL, publishes configuration, deletes with no `WHERE` or reads `pg_stat_activity` and is not named, or a name
 * with no suite. Those are the marks a reader can find in a file; any other global job or assertion is the list's
 * reasons alone.
 */
const here = dirname(fileURLToPath(import.meta.url));
const SUITE = '.e2e-spec.ts';
const DDL = /\b(?:NO FORCE|DISABLE ROW LEVEL|DISABLE TRIGGER|ALTER TABLE|DROP POLICY|CREATE TABLE|DROP TABLE)\b/u;
const PUBLISHES = /\bConfigurationPublisher\b/u;
/** A statement ending at its table — `DELETE FROM x` or `TRUNCATE x` closed by its quote — on a line that is not a comment. */
const UNSCOPED = /(?:DELETE FROM|TRUNCATE) [\w.${}]+[`'"]/u;
const COMMENT = /^\s*(?:\*|\/\/)/u;
const unscoped = (text) => text.split('\n').some((line) => !COMMENT.test(line) && UNSCOPED.test(line));
/** Every session the database holds, the other worker's with them — the one global assertion with a marker. */
const EVERY_SESSION = /\bpg_stat_activity\b/u;
const touchesGlobal = (text) => DDL.test(text) || PUBLISHES.test(text) || unscoped(text) || EVERY_SESSION.test(text);

const read = (path) => readFileSync(path, 'utf8');
const supportDir = join(here, 'support');
const globalHelpers = readdirSync(supportDir)
  .filter((name) => name.endsWith('.ts') && touchesGlobal(read(join(supportDir, name))))
  .map((name) => name.slice(0, -'.ts'.length));
const importsHelper = (text, helper) => text.includes(`'./support/${helper}'`);

const suites = readdirSync(here)
  .filter((name) => name.endsWith(SUITE))
  .map((name) => name.slice(0, -SUITE.length));
const named = Object.keys(SUITES_RUN_ALONE);
const unnamed = suites.filter((suite) => {
  const text = read(join(here, `${suite}${SUITE}`));
  return !named.includes(suite) && (touchesGlobal(text) || globalHelpers.some((helper) => importsHelper(text, helper)));
});
const stale = named.filter((suite) => !suites.includes(suite));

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

if (unnamed.length > 0 || stale.length > 0) {
  for (const suite of unnamed) {
    console.error(`run-e2e: ${suite}${SUITE} issues DDL, publishes configuration, deletes unscoped or reads every session, and is not in suites-run-alone.mjs`);
  }
  for (const suite of stale) console.error(`run-e2e: suites-run-alone.mjs names ${suite}, which no suite is`);
  process.exit(1);
}

const alone = `/(?:${named.join('|')})\\.e2e-spec\\.ts$`;
const together = jest(['--maxWorkers=2', '--testPathIgnorePatterns', alone, ...flags]);
const apart = jest(['--maxWorkers=1', ...flags, alone]);
process.exit(together || apart);
