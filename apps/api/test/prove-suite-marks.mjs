import { isDeepStrictEqual } from 'node:util';
import { MARKS, marksOf, problemsOf } from './suite-marks.mjs';

/**
 * The proof that `run-e2e.mjs`'s refusal refuses (task 270; `architecture.md` §12.5.6's task-268 row), made on every
 * full run before the judgement is trusted, as `docs:check` proves each of its claims: a mark that stopped matching
 * would otherwise let a suite that issues DDL into the parallel pass, and show only as another suite's deadlock.
 *
 * **One fixture per mark, and it carries that mark alone** — so a pattern that went dead fails on its own fixture
 * rather than being covered by a neighbour — with no mark lacking one. Then the rest of the judgement: the suite a
 * marked helper reaches, the name with no suite, and the four texts that must pass.
 */
const FIXTURES = {
  'NO FORCE': "run(lift('core.report', 'NO FORCE ROW LEVEL SECURITY'))",
  'DISABLE ROW LEVEL': "run(lift('core.report', 'DISABLE ROW LEVEL SECURITY'))",
  'DISABLE TRIGGER': "run(lift('audit.metering_event', 'DISABLE TRIGGER no_mutate'))",
  'ALTER TABLE': 'run(`ALTER TABLE core.report ADD COLUMN extra text`)',
  'DROP POLICY': 'run(`DROP POLICY report_tenant_select ON core.report`)',
  'CREATE TABLE': 'run(`CREATE TABLE core.scratch (id uuid)`)',
  'DROP TABLE': 'run(`DROP TABLE core.scratch`)',
  'DELETE FROM with no WHERE': 'owner.query(`DELETE FROM identity.auth_attempt`)',
  'TRUNCATE with no WHERE': "owner.query('TRUNCATE ${table}')",
  ConfigurationPublisher: 'app.get(ConfigurationPublisher)',
  pg_stat_activity: 'owner.query(`SELECT count(*) FROM pg_stat_activity`)',
};

/** What a suite may say and still run beside another. */
const ADMITTED = {
  'a delete scoped on its own line': 'owner.query(`DELETE FROM identity.account WHERE email = $1`)',
  'a delete scoped on the next line': 'owner.query(`DELETE FROM audit.outbox_event\n WHERE organization_id = $1`)',
  'a docblock naming an unscoped delete': ' * `DELETE FROM identity.auth_attempt` would empty it',
  'a comment naming one': '  // `TRUNCATE identity.auth_attempt` would too',
};

const judged = ({ suite = '', helpers = {}, named = [] }) => problemsOf({ suites: { fixture: suite }, helpers, named }).length;

/** Each thing the judgement gets wrong, and nothing where it judges as it should. */
export const proveSuiteMarks = () => {
  const imports = "import { lift } from './support/lifts';";
  const helpers = { lifts: FIXTURES['ALTER TABLE'] };
  const expected = [
    ...Object.entries(FIXTURES).map(([mark, suite]) => [`refuses a suite carrying ${mark}`, judged({ suite }), 1]),
    ['refuses a suite importing a helper that carries a mark', judged({ suite: imports, helpers }), 1],
    ['refuses a name no suite has', judged({ named: ['gone'] }), 1],
    ['admits a named suite, whatever it carries', judged({ suite: FIXTURES['DROP TABLE'], named: ['fixture'] }), 0],
    ['admits a suite importing a helper that carries none', judged({ suite: imports, helpers: { lifts: '' } }), 0],
    ...Object.entries(ADMITTED).map(([what, suite]) => [`admits ${what}`, judged({ suite }), 0]),
  ];
  return [
    ...Object.keys(MARKS)
      .filter((mark) => !(mark in FIXTURES))
      .map((mark) => `the mark ${mark} has no fixture`),
    ...Object.entries(FIXTURES)
      .filter(([mark, suite]) => !isDeepStrictEqual(marksOf(suite), [mark]))
      .map(([mark, suite]) => `the fixture for ${mark} carries ${marksOf(suite).join(', ') || 'no mark'}`),
    ...expected.filter(([, found, wanted]) => found !== wanted).map(([what]) => `no longer ${what}`),
  ];
};
