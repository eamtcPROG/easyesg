import { defineConfig, devices } from '@playwright/test';
import { PASS, RUNS_ALONE, RUNS_TOGETHER, assertListComplete, pass } from './runs-alone';
import { STACK_API_BASE, STACK_EXPANSION_API_BASE, STACK_ORIGIN, STACK_PORT, WEB_SESSION_SECRET } from './stack';

/**
 * Browser e2e for `apps/web` (task 20 — the first one). Runs against the SAME stack the api
 * e2e uses: **the test stack's** database and Redis (task 174, `infra/compose/docker-compose.test.yml`
 * — never the developer's), the api served from its build output, and the web app served from its
 * standalone bundle — the artefact the image ships, not `next dev`'s approximation of it.
 * `pree2e:web` builds all of it and prepares the test stack, so `pnpm e2e:web` is runnable on its
 * own (CLAUDE.md: a script must not depend on state a previous command left behind).
 *
 * **Every server below is one this run started, on every machine** (task 102). The suite shares
 * the dev stack's ports (`stack.ts` says why), so `pree2e:web` first stops this repository's dev
 * servers (`tools/stop-dev-servers.mjs`), and `reuseExistingServer` is `false` behind it. Until task
 * 102 it was `!process.env.CI`, and Playwright adopted anything answering the address and said so
 * only under `DEBUG=pw:webserver` — so this docblock's promise held in CI and was false, silently, on
 * the machine where someone was working. **A run that fails at start with `… is already used`** is a
 * server that started between the stop and the suite; the stop script refuses a process that is not
 * this repository's rather than ending it, and says which.
 *
 * The config lives in `e2e/` rather than at the repo root so `e2e/tsconfig.json` covers it —
 * type-aware lint has no project for root-level files; the root script passes `--config`.
 *
 * Two web servers, one build: the second instance runs with `EASYESG_PSEUDOLOCALE=1`, the +40%
 * expansion harness (UX-94), because the flag is read per process — which lets the `expansion`
 * project assert layout tolerance in the same run that asserts behaviour.
 *
 * **And two api servers, for the same reason one layer down** (task 51.3; §12.5.6's task-51.3 row).
 * Every word a screen shows that the api resolved — a notice's wording, every disclosure label on
 * S-07 — arrived unpadded until then, because one api serves all three projects: padding it would
 * have padded what `identity` and `admin` assert against. So the padded api is a second process on
 * its own port, the same built artefact with one environment value different, and only the padded
 * web server is pointed at it.
 *
 * **A worker runs beside them since task 150**, so anything a journey leaves for it — a notice, an uploaded file's
 * scan — is settled at a moment of its own: assert it by polling, never by one read. A verification token needs no
 * worker: it is IN the outbox row the moment registration commits (P-8, OQ-54), and the specs read it there as
 * `esg_worker`, exactly like the api e2e.
 */

/**
 * The test stack's coordinates, **with no fallback** (task 174). `pnpm e2e:web` runs this under
 * `tools/with-test-stack.sh`, which exports them from `apps/api/.env.test`; a run that
 * bypasses it — `pnpm exec playwright test`, which is how a single spec is usually rerun — used to
 * fall back to the dev stack's `esg` and write the suite's accounts, organizations and provider
 * publications into the developer's store. Now it stops here and says how to run it instead.
 */
const fromTestStack = (name: string): string => {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(
      `${name} is unset: the browser suite runs against the test stack only. Run it as \`pnpm e2e:web\`, ` +
        `or prefix a direct run with \`./tools/with-test-stack.sh\`.`,
    );
  }
  return value;
};

/** The credentials stay the Compose stack's synthetic ones (infra/compose/.env.example), which both stacks share. */
const dbEnv = {
  DB_HOST: process.env.DB_HOST ?? 'localhost',
  DB_PORT: fromTestStack('DB_PORT'),
  DB_NAME: fromTestStack('DB_NAME'),
};

/**
 * What every server entry below shares. **`reuseExistingServer: false` is also Playwright's default**,
 * so an entry added without this spread is still started rather than adopted; it is written out so
 * the choice is read here rather than inferred from a default nobody chose.
 */
const STARTED_BY_THIS_RUN = { reuseExistingServer: false, timeout: 60_000 } as const;

/**
 * What both api processes share — everything but the port each listens on, the web origin each
 * builds links against, and the expansion flag. Written once since task 51.3: two copies of a
 * dozen credentials is two things to keep in step, and the one that drifted would be the one no
 * project asserts against directly.
 */
const apiEnv = {
  ...dbEnv,
  MODE: 'http',
  DB_USER: process.env.DB_USER ?? 'esg_app',
  DB_PASSWORD: process.env.DB_PASSWORD ?? 'devonly-app',
  // Task 67.3 — the HTTP tier refuses to start without `esg_admin_ro`, the console's reader
  // across organizations (`admin-readonly.ts`).
  DB_ADMIN_RO_USER: process.env.DB_ADMIN_RO_USER ?? 'esg_admin_ro',
  DB_ADMIN_RO_PASSWORD: process.env.DB_ADMIN_RO_PASSWORD ?? 'devonly-admin-ro',
  REDIS_HOST: process.env.REDIS_HOST ?? 'localhost',
  REDIS_PORT: fromTestStack('REDIS_PORT'),
  AUTH_PASSWORD_PEPPER: process.env.AUTH_PASSWORD_PEPPER ?? 'devonly-pepper',
  // Task 23: the admin realm's secret and the console origin the api's CORS and Origin
  // proof are configured for — the admin project's preview server below.
  AUTH_ADMIN_SECRET: process.env.AUTH_ADMIN_SECRET ?? 'devonly-admin-secret',
  // Task 27.1 — the admin store opens `totp_secret` on every sign-in, and
  // `provisionOperator` seals it on the way in. Both are this one key.
  SECRET_ENCRYPTION_KEY: process.env.SECRET_ENCRYPTION_KEY ?? 'devonly-secret-encryption-key',
  // Task 52.2.2 — FR-169's one-click unsubscribe is checked here, and S-38's journey signs its link under it.
  UNSUBSCRIBE_SIGNING_KEY: process.env.UNSUBSCRIBE_SIGNING_KEY ?? 'devonly-unsubscribe-signing-key-for-local-runs',
  // Task 237 — support's links to a request's files, which the api refuses to start without.
  ATTACHMENT_SIGNING_KEY: process.env.ATTACHMENT_SIGNING_KEY ?? 'devonly-attachment-signing-key-for-local-runs',
  ADMIN_ORIGIN: STACK_ORIGIN.CONSOLE,
  BILLING_ENABLED: process.env.BILLING_ENABLED ?? 'true',
};

const webEnv = {
  NODE_ENV: 'production',
  API_BASE_URL: STACK_API_BASE,
  BILLING_ENABLED: process.env.BILLING_ENABLED ?? 'true',
  // Synthetic and e2e-only — but load-bearing since task 22: it seals the session cookie the
  // sign-in journey sets and the pass-through unseals (OQ-33).
  SESSION_SECRET: WEB_SESSION_SECRET,
  /**
   * **`0.0.0.0`, matching `apps/web/Dockerfile` — and never `127.0.0.1`, which breaks the app.**
   *
   * Measured 21 Aug 2026 on one build: with `HOSTNAME=127.0.0.1` the standalone server runs the
   * proxy TWICE per request — the second pass on the already-rewritten pathname, carrying the
   * first pass's response headers as request headers — so next-intl sees a superfluous `/ro`
   * prefix, redirects to the unprefixed form, and the browser loops
   * (`ERR_TOO_MANY_REDIRECTS`). With `0.0.0.0` or unset: one pass, 200.
   *
   * It was latent until `localePrefix: 'as-needed'` (§10.8): under `'always'` an unprefixed path
   * was REDIRECTED, never rewritten, and only a rewrite re-enters. The lesson is the harness's,
   * not the app's — this suite exists to run the artefact the image ships, so it must also run
   * it the way the image runs it, and a "tidier" bind address is a difference that can decide
   * whether the product works.
   */
  HOSTNAME: '0.0.0.0',
};

assertListComplete();
const currentPass = pass();
/** What the pass leaves out: the alone set in the together pass, everything else in the alone pass, nothing with none. */
const outOfPass: RegExp[] =
  currentPass === PASS.TOGETHER ? [RUNS_ALONE] : currentPass === PASS.ALONE ? [RUNS_TOGETHER] : [];

export default defineConfig({
  // `.` rather than `./web` since task 23: the suite covers both browser apps, and each
  // project below scopes itself to its directory.
  testDir: '.',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // **Two workers in the together pass, one otherwise** (task 268; `runs-alone.ts`). A file's tests stay in one worker
  // in order — `fullyParallel` is off — so the journey that registers and then re-registers the same address to see the
  // 409 keeps its order at two; what one worker was protecting, unsaid, was every spec from another's global state, and
  // that is now the alone pass's. A direct `playwright test` sets no pass and runs everything at one, as before.
  workers: currentPass === PASS.TOGETHER ? 2 : 1,
  // **A folder per pass** (task 268): each pass is its own `playwright test`, which empties its output folder on start, so
  // one shared folder kept only the alone pass's traces and a together-pass failure lost its own. CI uploads
  // `test-results/` whole, both folders with it.
  outputDir: `../test-results/${currentPass ?? 'all'}`,
  reporter: process.env.CI
    ? 'line'
    : [['line'], ['html', { open: 'never', outputFolder: `../playwright-report/${currentPass ?? 'all'}` }]],
  use: {
    ...devices['Desktop Chrome'],
    locale: 'ro',
    // **A failed test keeps a screenshot in CI** (9 Dec 2026): the workflow uploads `test-results/`, and until now
    // nothing wrote to it but the error context, so a failure only CI could see left no record of what the page showed.
    // **Not a trace**: tracing injects its DOM-snapshot script into every frame, and the preview's sandboxed frame
    // blocks it with a console error the suite fails on — the very error `preview.spec.ts` exists to catch, so it
    // cannot be allowed (measured: three preview tests red under `--trace retain-on-failure`, green without).
    screenshot: process.env.CI ? 'only-on-failure' : 'off',
    // **And its trace without DOM snapshots** — the actions with Playwright's own log of each (where a click landed),
    // the console and a filmstrip of the screen, none of which reaches into a frame, so the preview stays green.
    trace: process.env.CI ? { mode: 'retain-on-failure', snapshots: false, screenshots: true, sources: false } : 'off',
  },
  projects: [
    {
      name: 'identity',
      testMatch: /web\/.*\.spec\.ts/,
      testIgnore: [/expansion/, ...outOfPass],
      use: { baseURL: STACK_ORIGIN.WEB },
    },
    {
      name: 'expansion',
      // **Every `*expansion*` spec, not only `expansion.spec.ts`** (widened 29 Aug 2026, task
      // 30.2). An authenticated screen's +40% check has to run against the PADDED server, and the
      // only way to reach that server is to be in this project — a check living in the `identity`
      // project asserts no horizontal overflow with ordinary Romanian, which is not the same
      // claim and cannot fail on the thing it names. `identity`'s `testIgnore: /expansion/`
      // already keeps these files out of it, so the two sets stay disjoint by construction.
      testMatch: /web\/.*expansion.*\.spec\.ts/,
      testIgnore: outOfPass,
      use: { baseURL: STACK_ORIGIN.EXPANSION },
    },
    {
      name: 'admin',
      testMatch: /admin\/.*\.spec\.ts/,
      testIgnore: outOfPass,
      use: { baseURL: STACK_ORIGIN.CONSOLE },
    },
  ],
  webServer: [
    {
      ...STARTED_BY_THIS_RUN,
      command: 'node dist/main.js',
      cwd: '../apps/api',
      url: `${STACK_ORIGIN.API}/health`,
      // These win over `apps/api/.env`, which sets `PORT` and `PUBLIC_WEB_URL` for the dev stack:
      // `@nestjs/config` copies a file's keys into `process.env` only where they are absent.
      env: {
        ...apiEnv,
        PORT: String(STACK_PORT.API),
        // Read today only by the worker's mail consumers — set here too, so that a later reader in the
        // HTTP tier cannot send a browser to a developer's server.
        PUBLIC_WEB_URL: STACK_ORIGIN.WEB,
      },
    },
    {
      ...STARTED_BY_THIS_RUN,
      command: 'node dist/main.js',
      cwd: '../apps/api',
      url: `${STACK_ORIGIN.EXPANSION_API}/health`,
      // The same artefact as the api above, with the harness on: every message this process
      // resolves is padded to +40%, which is what the `expansion` project measures its screens
      // against. It says so once at boot, at `warn`, so a padded process is never mistaken for
      // the real one while reading a log.
      env: {
        ...apiEnv,
        PORT: String(STACK_PORT.EXPANSION_API),
        PUBLIC_WEB_URL: STACK_ORIGIN.EXPANSION,
        EASYESG_PSEUDOLOCALE: '1',
      },
    },
    {
      ...STARTED_BY_THIS_RUN,
      // **The worker, since task 150** (§12.5.6's task-149 row, (1) of task 150's batch): the same artefact
      // in `MODE=worker`, draining the outbox, delivering notices and publishing AD-15's hints — without it no
      // write a journey makes ever reaches a socket, and a connected assertion would prove nothing. It has
      // no port, so Playwright waits for the one line `main.worker.ts` logs once it is up — read by `wait`'s
      // own listener, so its stdout stays out of the run while its stderr still shows. Its credentials
      // are its own role's (`esg_worker`, never `esg_app`), and its mail goes to the log provider, which is
      // why the suite reads tokens from the outbox rather than from an inbox.
      name: 'Worker',
      command: 'node dist/main.js',
      cwd: '../apps/api',
      wait: { stdout: /The worker is running/ },
      env: {
        ...apiEnv,
        MODE: 'worker',
        DB_WORKER_USER: process.env.DB_WORKER_USER ?? 'esg_worker',
        DB_WORKER_PASSWORD: process.env.DB_WORKER_PASSWORD ?? 'devonly-worker',
        EMAIL_PROVIDER: 'log',
        PUBLIC_WEB_URL: STACK_ORIGIN.WEB,
      },
    },
    {
      ...STARTED_BY_THIS_RUN,
      command: 'node apps/web/.next/standalone/apps/web/server.js',
      cwd: '..',
      url: `${STACK_ORIGIN.WEB}/health`,
      // `PUBLIC_WEB_URL` is the app's own origin, which `social-flow.ts` builds its redirects and
      // its OAuth callback from. Stated rather than left to its default, which is right only
      // because this server listens on the dev port.
      // `PUBLIC_API_URL` is where the browser opens AD-15's socket (task 149) — the api above, which
      // admits an upgrade only from `PUBLIC_WEB_URL`'s origin, so each web server names its own api.
      env: {
        ...webEnv,
        PORT: String(STACK_PORT.WEB),
        PUBLIC_WEB_URL: STACK_ORIGIN.WEB,
        PUBLIC_API_URL: STACK_ORIGIN.API,
      },
    },
    {
      ...STARTED_BY_THIS_RUN,
      command: 'node apps/web/.next/standalone/apps/web/server.js',
      cwd: '..',
      url: `${STACK_ORIGIN.EXPANSION}/health`,
      // Its own origin, and not one the api's redirect allowlist carries — which is why no provider
      // journey runs in the `expansion` project.
      env: {
        ...webEnv,
        PORT: String(STACK_PORT.EXPANSION),
        PUBLIC_WEB_URL: STACK_ORIGIN.EXPANSION,
        // The padded api, so a word this screen did not author is measured too (task 51.3) — and its
        // socket, which admits this server's origin and not the other's.
        API_BASE_URL: STACK_EXPANSION_API_BASE,
        PUBLIC_API_URL: STACK_ORIGIN.EXPANSION_API,
        EASYESG_PSEUDOLOCALE: '1',
      },
    },
    {
      ...STARTED_BY_THIS_RUN,
      // The console, served from its built bundle — `vite preview` over `dist/`, which
      // `pree2e:web` produced. Its API base URL is a BUILD input (VITE_*, one artefact per
      // environment); the default in src/lib/env.ts targets this stack's api port, which is why
      // the suite keeps the dev ports rather than building a second console for others (task 102).
      command: 'pnpm --filter @easyesg/admin start:prod',
      cwd: '..',
      url: `${STACK_ORIGIN.CONSOLE}/`,
    },
  ],
});
