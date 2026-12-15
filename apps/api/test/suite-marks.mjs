/**
 * What in an e2e suite's own text says it touches something global, and so must run alone (task 268;
 * `architecture.md` §12.5.6's task-268 row) — the judgement `run-e2e.mjs` makes before it starts anything, kept apart
 * from the files it reads so `prove-suite-marks.mjs` can put a fixture to each mark (task 270).
 *
 * **A mark is one pattern, never an alternation of several**: a fixture per pattern proves nothing about a list hidden
 * inside one of them. `suites-run-alone.mjs` says why each kind matters, and which global acts carry no mark at all.
 */
const COMMENT = /^\s*(?:\*|\/\/)/u;
const onALineThatRuns = (text, pattern) => text.split('\n').some((line) => !COMMENT.test(line) && pattern.test(line));

const DDL = ['NO FORCE', 'DISABLE ROW LEVEL', 'DISABLE TRIGGER', 'ALTER TABLE', 'DROP POLICY', 'CREATE TABLE', 'DROP TABLE'];

/** Each mark by its name, and whether a file's text carries it. */
export const MARKS = {
  ...Object.fromEntries(DDL.map((phrase) => [phrase, (text) => new RegExp(String.raw`\b${phrase}\b`, 'u').test(text)])),
  // A statement ending at its table, closed by its quote: every organization's rows.
  'DELETE FROM with no WHERE': (text) => onALineThatRuns(text, /DELETE FROM [\w.${}]+[`'"]/u),
  'TRUNCATE with no WHERE': (text) => onALineThatRuns(text, /TRUNCATE [\w.${}]+[`'"]/u),
  ConfigurationPublisher: (text) => /\bConfigurationPublisher\b/u.test(text),
  // Every session the database holds, the other worker's with them — the one global assertion with a marker.
  pg_stat_activity: (text) => /\bpg_stat_activity\b/u.test(text),
};

/** The names of the marks a text carries. */
export const marksOf = (text) => Object.keys(MARKS).filter((mark) => MARKS[mark](text));

/**
 * What is wrong with the list, one line each: a suite carrying a mark itself or through a `support/` helper it imports
 * and not named, and a name no suite has. `suites` and `helpers` map a file's stem to its text; `named` is the list's.
 */
export const problemsOf = ({ suites, helpers, named }) => {
  const globalHelpers = Object.keys(helpers).filter((helper) => marksOf(helpers[helper]).length > 0);
  const reasonsOf = (text) => [
    ...marksOf(text),
    ...globalHelpers.filter((helper) => text.includes(`'./support/${helper}'`)).map((helper) => `support/${helper}`),
  ];
  return [
    ...Object.keys(suites)
      .filter((suite) => !named.includes(suite) && reasonsOf(suites[suite]).length > 0)
      .map((suite) => `${suite} touches something global (${reasonsOf(suites[suite]).join(', ')}) and is not in suites-run-alone.mjs`),
    ...named.filter((suite) => !(suite in suites)).map((suite) => `suites-run-alone.mjs names ${suite}, which no suite is`),
  ];
};
