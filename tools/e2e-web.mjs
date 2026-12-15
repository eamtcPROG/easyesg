import { spawnSync } from 'node:child_process';
import { PASS } from '../e2e/runs-alone.ts';

/**
 * `pnpm e2e:web` in two passes (task 268; `architecture.md` §12.5.6's task-268 row): every spec that touches nothing
 * global two at a time, then the specs `e2e/runs-alone.ts` names one at a time. Each pass is one `playwright test`
 * starting its own servers, so the second pays a second boot — measured below in the build log — and a failure in the
 * first still runs the second, so one run reports both.
 *
 * **Arguments pass through to both**, `--project admin` included (CI's console-only run, task 224), which leaves the
 * together pass nothing to run — `--pass-with-no-tests` makes that a pass, and it is skipped outright when every
 * project named is the console's. **Given a file filter, it runs once with no pass**, one worker, as a direct
 * `playwright test` always has: a filter names the specs to see, not a suite to split.
 *
 * Node reads `runs-alone.ts` by stripping its types (Node 26), so the pass's words are declared once, there.
 */
const VALUE_FLAGS = new Set(['--project', '--grep', '-g', '--grep-invert', '--config', '-c', '--reporter', '--shard']);
const args = process.argv.slice(2);
const positional = args.filter((arg, index) => !arg.startsWith('-') && !VALUE_FLAGS.has(args[index - 1] ?? ''));
const projects = args.flatMap((arg, index) =>
  arg.startsWith('--project=') ? [arg.slice('--project='.length)] : args[index - 1] === '--project' ? [arg] : [],
);

const playwright = (pass) =>
  spawnSync('playwright', ['test', '--config', 'e2e/playwright.config.ts', ...args, ...(pass ? ['--pass-with-no-tests'] : [])], {
    stdio: 'inherit',
    env: pass ? { ...process.env, E2E_PASS: pass } : process.env,
  }).status ?? 1;

if (positional.length > 0) process.exit(playwright(undefined));

const consoleOnly = projects.length > 0 && projects.every((project) => project === 'admin');
const together = consoleOnly ? 0 : playwright(PASS.TOGETHER);
const alone = playwright(PASS.ALONE);
process.exit(together || alone);
