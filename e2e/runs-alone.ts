import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Which browser specs run alone, after the rest have run two at a time (task 268; `architecture.md` §12.5.6's
 * task-268 row) — the browser half of `apps/api/test/suites-run-alone.mjs`, by the same rule: **a spec runs alone when
 * it touches something global that another spec also reads or writes.** Measured on 7 Dec 2026: every spec at two
 * workers took the suite from 14.6 to 9.6 minutes, with `marketing-home` failing on `/ru` while `locale-offer` had
 * Russian withdrawn; split, 5.9 and 7.1 minutes, green — the console's seventeen being most of the second.
 *
 * Three ways in, the same three as the api's:
 *
 * - **The console, whole.** An operator's every act there is a publication every tenant reads — a provider, the
 *   operator, a category, the status, a taxonomy, the content — and the specs that do not publish sign operators in
 *   under the same realm. Splitting the seventeen would buy little and lose the one-line reason.
 * - **A publication from a web spec**, through `support/provider-config.ts`.
 * - **DDL**: `support/db.ts`'s notice cleanup lifts `FORCE` on the notices' table, and its organization cleanup on
 *   the calculator's, which takes a table's strongest lock mid-run. The organization cleanup lifts it only for an
 *   organization that has calculator rows (task 268), so the forty-odd specs that clean up an organization with none
 *   stay together, and it refuses the lift in the together pass, so a spec that starts computing is told where it goes.
 */
export const PASS = { TOGETHER: 'together', ALONE: 'alone' } as const;
export type Pass = (typeof PASS)[keyof typeof PASS];

/** The pass this process runs in, or none — a direct `playwright test`, which runs everything one at a time. */
export const pass = (): Pass | undefined => Object.values(PASS).find((value) => value === process.env.E2E_PASS);

const ADMIN = 'admin';

/** Each web spec that runs alone, by its file stem under `web/`, with its reason. */
const WEB_SPECS_RUN_ALONE: Readonly<Record<string, string>> = {
  help: "publishes the platform's status",
  'locale-offer': 'publishes and withdraws an offered locale',
  'activity-revision': "publishes the revision of Moldova's activity classifier in force",
  social: 'publishes an identity provider',
  calculator: "seeds calculator rows, whose cleanup lifts FORCE on the calculator's tables",
  'calculator.expansion': "seeds calculator rows, whose cleanup lifts FORCE on the calculator's tables",
  'calculator-import': "seeds calculator rows, whose cleanup lifts FORCE on the calculator's tables",
  'accelerated-surfaces': "cleans up notices, which lifts FORCE on the notices' table",
  'advisor-access': "cleans up notices, which lifts FORCE on the notices' table",
  accessibility: "cleans up notices, which lifts FORCE on the notices' table",
  exports: "cleans up notices, which lifts FORCE on the notices' table",
  notifications: "cleans up notices, which lifts FORCE on the notices' table",
  'notifications.expansion': "cleans up notices, which lifts FORCE on the notices' table",
  'users-access': "cleans up notices, which lifts FORCE on the notices' table",
};

const escape = (stem: string) => stem.replaceAll('.', '\\.');

/** Every spec of the alone pass: the console's, and the web's named above. */
export const RUNS_ALONE = new RegExp(
  `/(?:${ADMIN}/[^/]+|web/(?:${Object.keys(WEB_SPECS_RUN_ALONE).map(escape).join('|')}))\\.spec\\.ts$`,
  'u',
);

/** Every spec but those — what the alone pass ignores. */
export const RUNS_TOGETHER = new RegExp(`^(?!.*${RUNS_ALONE.source}).*$`, 'u');

/**
 * **The list refuses to go wrong**, read when the config loads: a web spec that imports a publication from
 * `provider-config`, the notice cleanup or a calculator seed and is not named, or a name with no spec. The calculator
 * reached through the product rather than a seed is `cleanupOrganizations`' own refusal, at run time.
 */
const GLOBAL_IMPORT = /\b(?:publish[A-Z]\w*|restoreSlot|restoreNotificationCategorySeed|cleanupNotifications|seedCalc\w*)\b/u;
const SPEC = '.spec.ts';

export function assertListComplete(): void {
  const webDir = fileURLToPath(new URL('web', import.meta.url));
  const stems = readdirSync(webDir)
    .filter((name) => name.endsWith(SPEC))
    .map((name) => name.slice(0, -SPEC.length));
  const named = Object.keys(WEB_SPECS_RUN_ALONE);
  const unnamed = stems.filter(
    (stem) => !named.includes(stem) && GLOBAL_IMPORT.test(readFileSync(join(webDir, `${stem}${SPEC}`), 'utf8')),
  );
  const stale = named.filter((stem) => !stems.includes(stem));
  const problems = [
    ...unnamed.map((stem) => `web/${stem}${SPEC} publishes configuration or issues DDL and is not in runs-alone.ts`),
    ...stale.map((stem) => `runs-alone.ts names web/${stem}${SPEC}, which no spec is`),
  ];
  if (problems.length > 0) throw new Error(problems.join('\n'));
}
