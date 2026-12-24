/**
 * Environment shape, validated once at boot.
 *
 * Business logic reads ConfigService, never process.env (CLAUDE.md). Validation happens
 * before the connection pool opens, so a missing variable is a startup failure with a
 * name in it rather than a null dereference three layers down at 09:00 in filing season.
 */
/**
 * The two entrypoint roles of AD-1's single image (§5.4), as values rather than literals.
 *
 * The comparison `MODE === 'worker'` splits provider sets in five files, and a typo'd literal
 * does not error — the comparison is simply false and the wrong branch registers silently, which
 * presents as a worker that consumes nothing or an api that starts polling. A constant makes the
 * typo a compile failure instead. House rule (apps/api/CLAUDE.md): a literal compared at more
 * than one site is a constant.
 */
export const APP_MODE = {
  HTTP: 'http',
  WORKER: 'worker',
} as const;

/**
 * How a boolean is spelled in an environment variable. Named rather than compared as a bare
 * `'false'` (CLAUDE.md, "Conventions"): the opt-out is deliberately the exact string, so that
 * an unset, misspelled or empty `BILLING_ENABLED` leaves billing ON — the safe direction — and
 * naming it is what makes that a stated rule instead of an artefact of `!==`.
 * `apps/web/src/lib/env.ts` carries the same constant for the same variable; they are two
 * runtimes reading one deployment's environment, not a shared module (AD-9).
 */
const ENV_FALSE = 'false';

/**
 * The opt-IN spelling, for flags whose safe direction is OFF: `AUTH_SOCIAL_ALLOW_INSECURE`
 * weakens a security posture (http issuers, for the e2e stub), so an unset, misspelled or empty
 * value must leave TLS required — the mirror of `ENV_FALSE`'s argument, with the sign flipped.
 */
const ENV_TRUE = 'true';

export type AppMode = (typeof APP_MODE)[keyof typeof APP_MODE];

export interface AppConfig {
  mode: AppMode;
  port: number;
  /** DR-1 / NFR-1: with this false, UC-17…48 must still pass. */
  billingEnabled: boolean;
  database: {
    host: string;
    port: number;
    name: string;
    /** Non-superuser, non-owner, RLS NOT bypassable (AD-2). */
    user: string;
    password: string;
    /**
     * `esg_admin_ro` — the one role holding `BYPASSRLS` (§7.6), for the console's reads across
     * organizations (task 67.3). HTTP tier only and undefaulted: `adminReadOnlyDataSourceOptions`
     * refuses to build without both, so a deployment that has not supplied the role does not start,
     * rather than serving a console that fails on its first read.
     */
    adminReadOnly: { user: string | undefined; password: string | undefined };
  };
  redis: { host: string; port: number };
  metrics: {
    /**
     * Where the worker serves `/metrics` for Prometheus to pull (task 202; §9.10). 9464 is the port Prometheus registers
     * for the OpenTelemetry exporter; the test stack names its own, so a suite's worker never meets a developer's. The
     * worker's alone: the HTTP tier opens no metrics port.
     */
    port: number;
  };
  auth: {
    /**
     * §9.1: "Argon2id, per-user salt, pepper from secret manager". The salt is Argon2's own; this
     * is the pepper, and it is deliberately NOT defaulted — a hash computed without it is not the
     * hash §9.1 specifies, and a default would make that indistinguishable from a correct one. It
     * is read here and validated where it is used, so `openapi:check` keeps booting the module
     * graph with no secrets (emit-openapi.ts runs in `preview` mode and instantiates nothing).
     */
    passwordPepper: string | undefined;
    /**
     * AD-12's access-token signing secret (task 21). HTTP tier only, like the pepper, and NOT
     * defaulted for the pepper's reason: a token signed with a default is indistinguishable from
     * a correct one until verification meets it. Rotating it invalidates every outstanding access
     * token — a ≤15-minute blip by design — and no refresh token, which is a database row.
     */
    jwtSecret: string | undefined;
    /**
     * The admin realm's one secret (task 23, §12.5.6): the JWT signing key and the cookie
     * sealing key are both HKDF-derived from it under distinct labels, so one rotation retires
     * both. Deliberately NOT `jwtSecret` — NFR-65's "no shared credential" includes the signing
     * key, and cryptographic disjointness is what makes a tenant access token structurally
     * unable to pass for an admin one. HTTP tier only, undefaulted, for the pepper's reason.
     */
    adminSecret: string | undefined;
    /**
     * Social sign-in's environment half (task 24, §12.5.6's task-24 configuration row): the
     * per-provider client secrets — everything else about a provider is configuration-store
     * data. Undefaulted but, unlike the pepper, NOT boot-fatal: a missing secret makes ONE
     * provider unavailable (logged at error where it is resolved), because taking the tier down
     * over one provider would be the outage FR-82 exists to prevent. Moves to OpenBao when it
     * exists; until then rotation is an environment change, the recorded FR-82 deferral.
     */
    social: {
      /** Permits `http://` issuers — the e2e stub provider. Never set in production. */
      allowInsecureIssuers: boolean;
      google: { clientSecret: string | undefined };
      microsoft: { clientSecret: string | undefined };
    };
  };
  secrets: {
    /**
     * The key recoverable secrets are encrypted at rest under (task 27.1, NFR-61; §12.5.6's
     * secrets-at-rest row). HKDF-derived to 256 bits under a version-stamped label, and
     * undefaulted for the pepper's reason — a value encrypted under a default is
     * indistinguishable from one encrypted under a real key until someone tries to rotate it.
     *
     * Deliberately NOT a third label on `auth.adminSecret`, which is the shape it otherwise
     * copies: rotating a session secret costs one forced refresh and no data, while rotating
     * this one requires re-encrypting every sealed column. One variable for both would make the
     * cheap rotation silently perform the expensive one. HTTP tier only — the worker holds no
     * secret it has a caller for, which is the split `AccountModule` already makes on the pepper.
     */
    encryptionKey: string | undefined;
  };
  notification: {
    /**
     * FR-169's one-click unsubscribe (task 52.2.2; §12.5.6's task-52.2 row (4)): the key its signed link is made and
     * checked under. **Both entrypoints hold it** — the worker signs the link into an optional category's email and
     * the HTTP tier checks it when the link is followed — which is the per-entrypoint rule's own test: each has a
     * caller. Undefaulted for the pepper's reason, and its own variable rather than a label on another secret: this
     * one rotates freely (a rotation only makes older unsubscribe links unusable, and each email can be switched off
     * on S-27), which is the opposite of `SECRET_ENCRYPTION_KEY`'s lifetime.
     */
    unsubscribeSigningKey: string | undefined;
  };
  support: {
    /**
     * The key support's link to a request's file is signed and checked under (task 237; §12.5.6's task-237 row (3)).
     * **Both entrypoints hold it** — the worker signs the link into support's mail, the HTTP tier checks it when the
     * link is followed — and it is its own variable for the unsubscribe key's reason: a rotation only ends the links
     * already mailed, each of which lasts seven days anyway. Undefaulted, so neither tier starts without it.
     */
    attachmentSigningKey: string | undefined;
  };
  scanner: {
    /**
     * Where `clamd` listens (task 237; §12.5.6's task-237 row (5)) — the worker's alone, since only the worker scans.
     * `scanner` is the Compose service name, as `renderer` is.
     */
    host: string;
    port: number;
    /** How long one file's scan may take before the attempt fails and the job retries — 20 MB is seconds, not this. */
    timeoutMs: number;
  };
  addressSearch: {
    /**
     * Where the platform's address search listens (task 292; §12.5.6's task-292 row (1)) — the HTTP tier's alone. `null`
     * where the deployment runs none, which S-07 says in words and works without, so nothing refuses to start for it.
     */
    url: string | null;
    /** How long an answer is waited for, since it is read as the member types. */
    timeoutMs: number;
  };
  map: {
    /** The map file's path on this machine (task 292; row (3)); `null`, or a path holding nothing, is a map that is absent. */
    file: string | null;
  };
  admin: {
    /**
     * The console's exact origin — what CORS allows with credentials and what the Origin proof
     * on state-changing admin-realm requests compares against (§12.5.6, task 23). Not a secret;
     * defaulted to the dev port the way `web.publicUrl` is.
     */
    origin: string;
  };
  email: {
    /**
     * Which `EmailPort` adapter to register. **No default, on purpose.** `log` is a development
     * stand-in that writes the rendered message to the application log, which NFR-30 forbids of a
     * production logging pipeline — so the choice is made per environment or the process does not
     * start. `smtp` is the production adapter, and the provider behind it is `host` below.
     */
    provider: string | undefined;
    /**
     * SMTP settings, present only when `provider` is `smtp`. The provider is an environment value
     * rather than a class (§12.5.2), which is what makes an EU host a config change — and is
     * exactly why `host` is checked against a permitted set rather than taken as an open field.
     */
    smtp: {
      host: string | undefined;
      port: number;
      user: string | undefined;
      password: string | undefined;
      from: string | undefined;
    };
  };
  renderer: {
    /**
     * The renderer service's address (§5; task 44.1). The worker's alone: the request tier never renders (AD-10), and
     * the job sends the document's markup here and takes back the finished PDF.
     */
    url: string;
    /**
     * How long the worker waits for one render before giving it up — a backstop above the renderer's own deadline
     * (§12.5.6's task-44 row (4): 60 s, at which the renderer kills its browser and answers). This covers what that
     * deadline cannot: a renderer that has stopped answering at all, and a render waiting behind another for a slot.
     */
    timeoutMs: number;
  };
  objectStorage: {
    /**
     * The S3-compatible endpoint the export's files are stored at (§5, §12.5.1): Scaleway's in production, the emulator
     * in the Compose stacks. Undefaulted, with its keys, so a worker without storage refuses to start rather than
     * producing files it cannot keep. The worker's alone until the re-download (task 47.1) reads them on the HTTP side.
     */
    endpoint: string | undefined;
    region: string;
    /** `esg-exports` (§12.5.1). */
    bucket: string;
    accessKeyId: string | undefined;
    secretAccessKey: string | undefined;
  };
  web: {
    /**
     * Origin of `apps/web`, used to build the verification link the email carries (FR-3). The API
     * owns the link because the worker composing the mail has no request to derive an origin from,
     * and a link built from a request `Host` header is a well-known redirect-poisoning path.
     */
    publicUrl: string;
  };
}

export default (): AppConfig => ({
  mode: process.env.MODE === APP_MODE.WORKER ? APP_MODE.WORKER : APP_MODE.HTTP,
  port: Number.parseInt(process.env.PORT ?? '3000', 10),
  billingEnabled: process.env.BILLING_ENABLED !== ENV_FALSE,
  database: {
    host: process.env.DB_HOST ?? 'postgres',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    name: process.env.DB_NAME ?? 'esg',
    // §7.6 gives the worker its own role, and it is not a formality: `esg_worker` may read and
    // mark the outbox, which `esg_app` may only write to. Running the worker as `esg_app` fails
    // on the dispatcher's first poll — loudly, which is the good outcome, but only after deploy.
    //
    // In production each container supplies its own DB_USER, so the fallback is what applies and
    // no worker credential sits in the api's environment. The DB_WORKER_* pair exists so one local
    // .env can serve both modes without editing it between runs.
    ...(process.env.MODE === APP_MODE.WORKER && process.env.DB_WORKER_USER
      ? {
          user: process.env.DB_WORKER_USER,
          password: process.env.DB_WORKER_PASSWORD ?? '',
        }
      : {
          user: process.env.DB_USER ?? 'esg_app',
          password: process.env.DB_PASSWORD ?? '',
        }),
    adminReadOnly: {
      user: process.env.DB_ADMIN_RO_USER,
      password: process.env.DB_ADMIN_RO_PASSWORD,
    },
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'redis',
    port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  metrics: { port: Number.parseInt(process.env.METRICS_PORT ?? '9464', 10) },
  auth: {
    passwordPepper: process.env.AUTH_PASSWORD_PEPPER,
    jwtSecret: process.env.AUTH_JWT_SECRET,
    adminSecret: process.env.AUTH_ADMIN_SECRET,
    social: {
      allowInsecureIssuers: process.env.AUTH_SOCIAL_ALLOW_INSECURE === ENV_TRUE,
      google: { clientSecret: process.env.AUTH_SOCIAL_GOOGLE_CLIENT_SECRET },
      microsoft: { clientSecret: process.env.AUTH_SOCIAL_MICROSOFT_CLIENT_SECRET },
    },
  },
  secrets: { encryptionKey: process.env.SECRET_ENCRYPTION_KEY },
  notification: { unsubscribeSigningKey: process.env.UNSUBSCRIBE_SIGNING_KEY },
  support: { attachmentSigningKey: process.env.ATTACHMENT_SIGNING_KEY },
  scanner: {
    host: process.env.SCANNER_HOST ?? 'scanner',
    port: Number.parseInt(process.env.SCANNER_PORT ?? '3310', 10),
    timeoutMs: Number.parseInt(process.env.SCANNER_TIMEOUT_MS ?? '60000', 10),
  },
  // Neither has a default: an environment given no search or no map says so on the screen, where a guessed address
  // would have it wait two seconds for each letter typed.
  addressSearch: {
    url: process.env.ADDRESS_SEARCH_URL || null,
    timeoutMs: Number.parseInt(process.env.ADDRESS_SEARCH_TIMEOUT_MS ?? '2000', 10),
  },
  map: { file: process.env.MAP_FILE || null },
  // 3200 is `apps/admin`'s dev port, so a host run works with no .env entry (same convention
  // as `web.publicUrl` below).
  admin: { origin: process.env.ADMIN_ORIGIN ?? 'http://localhost:3200' },
  email: {
    provider: process.env.EMAIL_PROVIDER,
    smtp: {
      host: process.env.EMAIL_HOST,
      port: Number.parseInt(process.env.EMAIL_PORT ?? '587', 10),
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASSWORD,
      from: process.env.EMAIL_FROM,
    },
  },
  // `renderer` is the Compose service name, as `postgres` and `redis` are above.
  renderer: {
    url: process.env.RENDERER_URL ?? 'http://renderer:3000',
    timeoutMs: Number.parseInt(process.env.RENDERER_TIMEOUT_MS ?? '180000', 10),
  },
  objectStorage: {
    endpoint: process.env.OBJECT_STORAGE_ENDPOINT,
    region: process.env.OBJECT_STORAGE_REGION ?? 'fr-par',
    bucket: process.env.OBJECT_STORAGE_BUCKET ?? 'esg-exports',
    accessKeyId: process.env.OBJECT_STORAGE_ACCESS_KEY_ID,
    secretAccessKey: process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY,
  },
  // 3100 is `apps/web`'s dev port (`next dev --port 3100`), so a host run works with no .env entry.
  web: { publicUrl: process.env.PUBLIC_WEB_URL ?? 'http://localhost:3100' },
});
