import { createHash } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { Argon2PasswordHasher } from '../src/infrastructure/adapters/password-hasher/argon2-password.hasher';
import { AesGcmSecretCipher } from '../src/infrastructure/adapters/secret-cipher/aes-gcm-secret.cipher';
import { JwtAdminTokens } from '../src/infrastructure/adapters/token-signer/jwt-admin-tokens';
import {
  ADMIN_CHALLENGE_COOKIE,
  ADMIN_SESSION_COOKIE,
} from '../src/modules/platform/admin/constants/admin-session.constants';
import {
  ADMIN_CHALLENGE_KIND,
  sealAdminChallenge,
} from '../src/modules/platform/admin/domain/admin-challenge-codec';
import {
  sealAdminCookie,
  unsealAdminCookie,
  type AdminCookiePayload,
} from '../src/modules/platform/admin/domain/admin-cookie-codec';
import { totpCodeAt } from '../src/modules/platform/admin/domain/totp';

/**
 * The admin realm end to end (task 23's stated deliverable: admin sign-in/out through the
 * public surface, TOTP challenged on every sign-in — as A-01's two-step handshake since the
 * 24 Aug 2026 review: credential → sealed five-minute challenge cookie → factor → session).
 *
 * What only this suite can prove, beyond the use-case specs: that the sealed cookie round-trips
 * the real controller with §12.5.6's attributes; that NO token ever appears in a response body
 * (the design's whole point — OQ-17); that the api's CORS and Origin proof hold for the
 * configured console origin and refuse others; and that rotation works against the real schema.
 * The spec plays the authenticator app with the domain's own generator against a PINNED secret,
 * because the server's clock is real here.
 */
const required = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set. Run via \`pnpm test:e2e\` with the stack up.`);
  return value;
};

const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN ?? 'http://localhost:3200';
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

const currentCode = (): string => {
  const code = totpCodeAt(TOTP_SECRET, new Date());
  if (code === null) throw new Error('the pinned TOTP secret failed to decode');
  return code;
};

interface Envelope<T> {
  htmlcode: number;
  object: T;
}

interface AdminSessionBody {
  account: { id: string; email: string; role: string };
  expiresAt: number;
}

const sessionBody = (response: { body: unknown }): AdminSessionBody =>
  (response.body as Envelope<AdminSessionBody>).object;

const problemType = (response: { body: unknown }): string =>
  (response.body as { type: string }).type;

/** The named cookie's sealed value out of this response's Set-Cookie, attributes checked. */
const sealedCookieOf = (
  response: { headers: Record<string, unknown> },
  name: string = ADMIN_SESSION_COOKIE,
): string => {
  const header = ([] as string[]).concat(response.headers['set-cookie'] as string[]).join('\n');
  expect(header).toContain(`${name}=`);
  expect(header).toContain('HttpOnly');
  expect(header).toContain('Secure');
  expect(header).toContain('SameSite=Strict');
  expect(header).toContain('Path=/');
  const match = new RegExp(`${name}=([^;]*)`, 'u').exec(header);
  if (!match || !match[1]) throw new Error(`no ${name} cookie on the response`);
  return match[1];
};

describe('the admin realm (UC-68, FR-75, OQ-17; task 23)', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let owner: DataSource;
  /**
   * `esg_admin_ro` — the only role holding BYPASSRLS, and the **only** way to read a platform audit
   * row (task 28.4). `audit.system_audit_log`'s SELECT policy compares `organization_id` for
   * equality, so a platform row's NULL matches nothing: invisible to `esg_app`, and invisible to
   * the owner too, since FORCE ROW LEVEL SECURITY subjects it to its own policies. This is the
   * route the administrative console uses, so it is the route the assertions use.
   */
  let analyst: DataSource;
  let tokens: JwtAdminTokens;

  const addressFor = (label: string) =>
    `task23-${label}-${process.pid}-${Date.now()}@easyesg.md`;

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    // esg_app holds exactly the grants provisioning needs (the CLI runs as it, task 23's
    // migration) — so seeding here also proves those grants suffice.
    db = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
      database: process.env.DB_NAME ?? 'esg',
      username: process.env.DB_USER ?? 'esg_app',
      password: required('DB_PASSWORD'),
      synchronize: false,
      entities: [],
      applicationName: 'easyesg-admin-e2e',
    });
    await db.initialize();

    // Cleanup needs the owner: esg_app deliberately holds no DELETE on the realm's tables
    // (this task's migration), and that grant split is not this suite's to work around.
    owner = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
      database: process.env.DB_NAME ?? 'esg',
      username: required('DB_MIGRATOR_USER'),
      password: required('DB_MIGRATOR_PASSWORD'),
      synchronize: false,
      entities: [],
      applicationName: 'easyesg-admin-e2e-owner',
    });
    await owner.initialize();
    analyst = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
      database: process.env.DB_NAME ?? 'esg',
      username: required('DB_ADMIN_RO_USER'),
      password: required('DB_ADMIN_RO_PASSWORD'),
      synchronize: false,
      entities: [],
      applicationName: 'easyesg-admin-e2e-analyst',
    });
    await analyst.initialize();

    tokens = new JwtAdminTokens(required('AUTH_ADMIN_SECRET'));
  }, 60_000);

  afterAll(async () => {
    await owner?.query(
      `DELETE FROM identity.auth_attempt WHERE attempt_key LIKE '%task23-%'`,
    );
    await owner?.query(`DELETE FROM identity.admin_account WHERE email LIKE 'task23-%'`);
    // `audit.system_audit_log` is append-only: no runtime role holds DELETE and the owner is
    // subject to its own triggers. Rows written here therefore STAY, which is the guarantee — the
    // suite scopes its reads by subject rather than pretending it can clean up after itself.
    await analyst?.destroy();
    await owner?.destroy();
    await db?.destroy();
    await app?.close();
  });

  const http = () => request(app.getHttpServer());

  /**
   * Seeded as `esg_app`, so the grants the provisioning CLI runs under are exercised too — and
   * since task 27.1 the secret is **sealed** on the way in, which is not optional politeness:
   * `totp_secret` is `identity.encrypted_secret` and the database refuses plaintext outright.
   * The suite therefore proves the round trip end to end — this cipher writes, the api's own
   * store adapter opens, and a code generated from the plaintext validates.
   */
  const provision = async (email: string): Promise<void> => {
    const hasher = new Argon2PasswordHasher(required('AUTH_PASSWORD_PEPPER'));
    const secrets = new AesGcmSecretCipher(required('SECRET_ENCRYPTION_KEY'));
    await db.query(
      `INSERT INTO identity.admin_account (email, role, password_hash, totp_secret)
       VALUES ($1, 'platform_administrator', $2, $3)`,
      [email, await hasher.hash(PASSWORD), secrets.seal(TOTP_SECRET)],
    );
  };

  /** UC-68 step one. */
  const beginSignIn = (email: string, overrides: Partial<Record<'password', string>> = {}) =>
    http()
      .post('/api/v1/auth/admin/session/challenge')
      .set('origin', ADMIN_ORIGIN)
      .send({ email, password: PASSWORD, ...overrides });

  /** UC-68 step two, against a sealed challenge from step one. */
  const completeSignIn = (challengeCookie: string, totpCode: string = currentCode()) =>
    http()
      .post('/api/v1/auth/admin/session')
      .set('origin', ADMIN_ORIGIN)
      .set('cookie', `${ADMIN_CHALLENGE_COOKIE}=${challengeCookie}`)
      .send({ totpCode });

  /** The whole happy handshake, asserted as such — for tests whose subject is what follows. */
  const signIn = async (email: string) => {
    const opened = await beginSignIn(email).expect(201);
    return completeSignIn(sealedCookieOf(opened, ADMIN_CHALLENGE_COOKIE)).expect(201);
  };

  it('signs in with credential + code, holds the session in the cookie only, and signs out', async () => {
    const email = addressFor('happy');
    await provision(email);

    const opened = await beginSignIn(email).expect(201);
    // Step one names whose factor is awaited and until when — and NOTHING sealed in the body.
    const challenge = (opened.body as Envelope<{ email: string; expiresAt: number }>).object;
    expect(challenge.email).toBe(email);
    expect(challenge.expiresAt).toBeGreaterThan(Date.now());
    const challengeCookie = sealedCookieOf(opened, ADMIN_CHALLENGE_COOKIE);

    const signedIn = await completeSignIn(challengeCookie).expect(201);
    const body = sessionBody(signedIn);
    expect(body.account.email).toBe(email);
    expect(body.account.role).toBe('platform_administrator');
    // The design's whole point, asserted on the wire: no token in any readable body (OQ-17).
    expect(JSON.stringify(opened.body)).not.toContain(ADMIN_CHALLENGE_KIND);
    expect(JSON.stringify(signedIn.body)).not.toContain('accessToken');
    expect(JSON.stringify(signedIn.body)).not.toContain('refreshToken');
    // Completion sets the session and clears the challenge in one response.
    const completionHeader = String(signedIn.headers['set-cookie']);
    expect(completionHeader).toContain(`${ADMIN_CHALLENGE_COOKIE}=;`);
    const sealed = sealedCookieOf(signedIn);

    const current = await http()
      .get('/api/v1/auth/admin/session')
      .set('cookie', `${ADMIN_SESSION_COOKIE}=${sealed}`)
      .expect(200);
    expect(sessionBody(current).account.email).toBe(email);

    const signedOut = await http()
      .delete('/api/v1/auth/admin/session')
      .set('origin', ADMIN_ORIGIN)
      .set('cookie', `${ADMIN_SESSION_COOKIE}=${sealed}`)
      .expect(204);
    expect(String(signedOut.headers['set-cookie'])).toContain('Max-Age=0');

    // Server-side termination: the session row is revoked, so the refresh path is dead — and since
    // task 145 the cookie itself is refused on its next request, which the describe below proves.
    const rows: { revoked_reason: string }[] = await db.query(
      `SELECT s.revoked_reason FROM identity.admin_session s
        JOIN identity.admin_account a ON a.id = s.account_id WHERE a.email = $1`,
      [email],
    );
    expect(rows[0].revoked_reason).toBe('signed_out');
  });

  it('signs in with the address typed in any case, since the realm holds it lower-cased', async () => {
    const email = addressFor('case');
    await provision(email);

    const typed = `${email.charAt(0).toUpperCase()}${email.slice(1, email.indexOf('@'))}@EasyESG.MD`;
    expect(typed).not.toBe(email);

    const opened = await beginSignIn(typed).expect(201);
    // The challenge names the account as it is held, not as it was typed.
    expect((opened.body as Envelope<{ email: string }>).object.email).toBe(email);

    const signedIn = await completeSignIn(sealedCookieOf(opened, ADMIN_CHALLENGE_COOKIE)).expect(201);
    expect(sessionBody(signedIn).account.email).toBe(email);
  });

  it('answers uniformly for a wrong password, and factor-invalid only past the credential bar', async () => {
    const email = addressFor('factor');
    await provision(email);

    const wrongPassword = await beginSignIn(email, { password: 'Gresita999!' }).expect(401);
    expect(problemType(wrongPassword)).toBe('https://easyesg.md/problems/credential-invalid');

    const opened = await beginSignIn(email).expect(201);
    const challengeCookie = sealedCookieOf(opened, ADMIN_CHALLENGE_COOKIE);
    const wrongCode = await completeSignIn(challengeCookie, '000000').expect(401);
    expect(problemType(wrongCode)).toBe('https://easyesg.md/problems/factor-invalid');

    // A-01's "failed factor" is recoverable: the SAME challenge accepts the retyped code.
    await completeSignIn(challengeCookie).expect(201);
  });

  it('refuses a lapsed or forged challenge with the answer that restarts sign-in', async () => {
    const email = addressFor('lapsed');
    await provision(email);

    const rows: { id: string }[] = await db.query(
      `SELECT id FROM identity.admin_account WHERE email = $1`,
      [email],
    );
    // Crafted with the api's own codec and key — only the clock is aged past the five minutes.
    const lapsed = sealAdminChallenge(
      {
        kind: ADMIN_CHALLENGE_KIND,
        accountId: rows[0].id,
        email,
        role: 'platform_administrator',
        issuedAt: Date.now() - 6 * 60 * 1000,
      },
      tokens.cookieKey(),
    );
    const refused = await completeSignIn(lapsed).expect(401);
    expect(problemType(refused)).toBe('https://easyesg.md/problems/authentication-required');

    // A session cookie presented as a challenge dies on the kind discriminator, not by luck.
    const session = sealedCookieOf(await signIn(email));
    await completeSignIn(session).expect(401);
  });

  it('refuses a state-changing request from any other origin (§12.5.6 CSRF row)', async () => {
    const email = addressFor('origin');
    await provision(email);

    await http()
      .post('/api/v1/auth/admin/session/challenge')
      .set('origin', 'http://evil.test')
      .send({ email, password: PASSWORD })
      .expect(403);
    await http()
      .post('/api/v1/auth/admin/session')
      .set('origin', 'http://evil.test')
      .send({ totpCode: currentCode() })
      .expect(403);
  });

  it('grants CORS with credentials to exactly the console origin', async () => {
    const preflight = await http()
      .options('/api/v1/auth/admin/session/challenge')
      .set('origin', ADMIN_ORIGIN)
      .set('access-control-request-method', 'POST');
    expect(preflight.headers['access-control-allow-origin']).toBe(ADMIN_ORIGIN);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');

    const foreign = await http()
      .options('/api/v1/auth/admin/session/challenge')
      .set('origin', 'http://evil.test')
      .set('access-control-request-method', 'POST');
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rotates server-side when the access token expires, resealing the successor cookie', async () => {
    const email = addressFor('rotate');
    await provision(email);
    const sealed = sealedCookieOf(await signIn(email));

    // Age only the ACCESS half: reseal the same live refresh token behind an already-expired
    // JWT — the resolve path's exact mid-session state fifteen minutes after any sign-in.
    const payload = unsealAdminCookie(sealed, tokens.cookieKey());
    if (payload === null) throw new Error('the spec failed to unseal its own cookie');
    const aged: AdminCookiePayload = {
      ...payload,
      accessToken: await tokens.sign('spoofed-session-id', new Date(Date.now() - 60_000)),
    };

    const rotated = await http()
      .get('/api/v1/auth/admin/session')
      .set('cookie', `${ADMIN_SESSION_COOKIE}=${sealAdminCookie(aged, tokens.cookieKey())}`)
      .expect(200);
    expect(sessionBody(rotated).account.email).toBe(email);
    const resealed = sealedCookieOf(rotated);

    const successor = unsealAdminCookie(resealed, tokens.cookieKey());
    expect(successor?.refreshToken).not.toBe(payload.refreshToken);

    // The successor works; the session is the same one (absolute anchor unchanged).
    await http()
      .get('/api/v1/auth/admin/session')
      .set('cookie', `${ADMIN_SESSION_COOKIE}=${resealed}`)
      .expect(200);
  });

  /**
   * Task 277 — the console asks who is signed in and reads the screen at once, so a session past its access token's
   * fifteen minutes meets two requests presenting one refresh token. The database decides which of them rotates; until
   * this task the other was refused, and the operator signed out of a live session.
   */
  it('answers every one of several requests that cross at a rotation, and rotates once', async () => {
    const email = addressFor('crossed');
    await provision(email);
    const payload = unsealAdminCookie(sealedCookieOf(await signIn(email)), tokens.cookieKey());
    if (payload === null) throw new Error('the spec failed to unseal its own cookie');
    const aged = sealAdminCookie(
      { ...payload, accessToken: await tokens.sign('spoofed-session-id', new Date(Date.now() - 60_000)) },
      tokens.cookieKey(),
    );

    const answers = await Promise.all(
      ['/api/v1/auth/admin/session', '/api/v1/admin/credentials', '/api/v1/auth/admin/session'].map((path) =>
        http().get(path).set('cookie', `${ADMIN_SESSION_COOKIE}=${aged}`),
      ),
    );

    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    const successors = answers.filter((answer) => answer.headers['set-cookie'] !== undefined);
    expect(successors).toHaveLength(1);
    // And the one successor is the session's: the browser that kept it goes on.
    await http()
      .get('/api/v1/auth/admin/session')
      .set('cookie', `${ADMIN_SESSION_COOKIE}=${sealedCookieOf(successors[0])}`)
      .expect(200);
  });

  it('answers 401 for no cookie and for a tampered one alike', async () => {
    await http().get('/api/v1/auth/admin/session').expect(401);
    await http()
      .get('/api/v1/auth/admin/session')
      .set('cookie', `${ADMIN_SESSION_COOKIE}=AAAA-not-a-sealed-cookie`)
      .expect(401);
  });

  /**
   * **Task 145 — the session is read on every request** (AD-12: *the lookup, not the lifetime,
   * bounds staleness*). Every request below presents a cookie whose access token is still inside its
   * fifteen minutes, which is the state in which the resolver answered from the cookie alone. Written
   * before the fix and seen to fail against it: a signed-out cookie answered 200.
   */
  describe('the session is read on every request (task 145)', () => {
    const probe = (sealed: string) =>
      http().get('/api/v1/auth/admin/session').set('cookie', `${ADMIN_SESSION_COOKIE}=${sealed}`);

    /**
     * Proves a 200 came from the live-token tier. Rotation always sets a successor cookie and the
     * live tier never does — and without this, every case below also passed with the live tier
     * skipped: rotation spent the token on the first probe and the reuse grace refused the second,
     * whatever happened in between (the gate-integrity review's finding).
     */
    const answeredLive = <T extends { headers: Record<string, unknown> }>(response: T): T => {
      expect(response.headers['set-cookie']).toBeUndefined();
      return response;
    };

    /** Ages this operator's session through the database's own clock — never the host's. */
    const ageSession = (email: string, interval: string) =>
      db.query(
        `UPDATE identity.admin_session s SET created_at = now() - $2::interval
           FROM identity.admin_account a WHERE a.id = s.account_id AND a.email = $1`,
        [email, interval],
      );

    it('refuses a signed-out session on its next request, presented with the same cookie', async () => {
      const email = addressFor('revoked');
      await provision(email);
      const sealed = sealedCookieOf(await signIn(email));
      answeredLive(await probe(sealed).expect(200));

      await http()
        .delete('/api/v1/auth/admin/session')
        .set('origin', ADMIN_ORIGIN)
        .set('cookie', `${ADMIN_SESSION_COOKIE}=${sealed}`)
        .expect(204);

      // A copied cookie outliving the sign-out is the case: the browser's copy is cleared, a
      // replayed one is not, and nothing about its access token has changed.
      const refused = await probe(sealed).expect(401);
      expect(problemType(refused)).toBe('https://easyesg.md/problems/authentication-required');
    });

    it('refuses a deactivated operator on their next request (AD-12)', async () => {
      const email = addressFor('deactivated');
      await provision(email);
      const sealed = sealedCookieOf(await signIn(email));
      answeredLive(await probe(sealed).expect(200));

      // Suspension since task 67.4 replaced the `active` flag with `status`; the session read refuses both alike.
      await db.query(`UPDATE identity.admin_account SET status = 'suspended' WHERE email = $1`, [email]);

      const refused = await probe(sealed).expect(401);
      expect(problemType(refused)).toBe('https://easyesg.md/problems/authentication-required');
    });

    it('answers with the role the account holds now, not the one sealed at sign-in', async () => {
      const email = addressFor('role');
      await provision(email);
      const sealed = sealedCookieOf(await signIn(email));

      await db.query(
        `UPDATE identity.admin_account SET role = 'billing_operator' WHERE email = $1`,
        [email],
      );

      expect(sessionBody(answeredLive(await probe(sealed).expect(200))).account.role).toBe(
        'billing_operator',
      );
    });

    it('judges the absolute bound from sign-in, on the record', async () => {
      const email = addressFor('absolute');
      await provision(email);
      const sealed = sealedCookieOf(await signIn(email));

      await ageSession(email, '12 hours 1 minute');

      const refused = await probe(sealed).expect(401);
      expect(problemType(refused)).toBe('https://easyesg.md/problems/session-expired');
    });

    it('counts idle from the live refresh token, not from sign-in or a consumed one', async () => {
      const email = addressFor('idle');
      await provision(email);
      const sealed = sealedCookieOf(await signIn(email));

      // Rotate once, as the rotation case does: the sign-in token is consumed, a live one issued.
      const payload = unsealAdminCookie(sealed, tokens.cookieKey());
      if (payload === null) throw new Error('the spec failed to unseal its own cookie');
      const aged: AdminCookiePayload = {
        ...payload,
        accessToken: await tokens.sign('spoofed-session-id', new Date(Date.now() - 60_000)),
      };
      const rotated = await probe(sealAdminCookie(aged, tokens.cookieKey())).expect(200);
      const resealed = sealedCookieOf(rotated);

      // Nine hours since sign-in and since the consumed token — past idle from either, inside the
      // absolute bound. Only the live token, issued a moment ago, keeps the session alive.
      await ageSession(email, '9 hours');
      await db.query(
        `UPDATE identity.admin_refresh_token t SET issued_at = now() - interval '9 hours'
           FROM identity.admin_session s JOIN identity.admin_account a ON a.id = s.account_id
          WHERE t.session_id = s.id AND t.consumed_at IS NOT NULL AND a.email = $1`,
        [email],
      );

      answeredLive(await probe(resealed).expect(200));
    });

    it('answers 401, not 500, for a live token naming something that is not a session id', async () => {
      const email = addressFor('non-uuid');
      await provision(email);
      const payload = unsealAdminCookie(sealedCookieOf(await signIn(email)), tokens.cookieKey());
      if (payload === null) throw new Error('the spec failed to unseal its own cookie');
      const forged: AdminCookiePayload = {
        ...payload,
        accessToken: await tokens.sign('not-a-session-id', new Date(Date.now() + 5 * 60_000)),
      };

      const refused = await probe(sealAdminCookie(forged, tokens.cookieKey())).expect(401);
      expect(problemType(refused)).toBe('https://easyesg.md/problems/authentication-required');
    });
  });

  it('locks after ten consecutive failures, with the distinct admin release story', async () => {
    const email = addressFor('lockout');
    await provision(email);

    for (let failure = 0; failure < 10; failure += 1) {
      // The §12.5.6 throttle (5/15 min) sits in front of the lockout; the e2e drains the
      // window between bursts the way the tenant suite does, as owner of its own test rows.
      if (failure % 4 === 3) {
        await db.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE '%task23-%'`);
      }
      await beginSignIn(email, { password: 'Gresita999!' }).expect(401);
    }

    const locked = await beginSignIn(email).expect(403);
    expect(problemType(locked)).toBe('https://easyesg.md/problems/admin-account-locked');

    // The provisioning CLI's --unlock is this one statement (its entrypoint's header says so);
    // running it through the built CLI belongs to a rehearsal, not a per-commit gate.
    await db.query(
      `UPDATE identity.admin_account SET locked_at = NULL, failed_attempts = 0 WHERE email = $1`,
      [email],
    );
    // The §12.5.6 window is a separate control from the lockout and does not clear with it —
    // and the handshake spends TWO of its slots per full sign-in (challenge + factor), so the
    // test drains its own rows before proving the released account signs in.
    await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE '%task23-%'`);
    await signIn(email);
  });

  /**
   * **FR-81 and task 23's deferral, paid** (task 28.4): A-01's artboard carries a LOGGED
   * disclosure, task 23 omitted it rather than shipping a screen that stated something untrue, and
   * these rows are what make it true.
   *
   * Asserted against the real table rather than a fake, because two of the guarantees only exist
   * there: the write commits **independently** of the refusal that produced it — every interesting
   * event is a failure, and a failure throws — and `system_audit_log_platform_insert` accepts the
   * row only when no organization is bound, which is what stops a tenant request forging one.
   */
  describe('the system audit log (FR-81, task 28.4)', () => {
    const subjectOf = (email: string) =>
      createHash('sha256').update(email.trim().toLowerCase(), 'utf8').digest();

    const eventsFor = (email: string): Promise<{ action: string; actor_id: string | null }[]> =>
      analyst.query(
        `SELECT action, actor_id FROM audit.system_audit_log
          WHERE subject = $1 ORDER BY occurred_at`,
        [subjectOf(email)],
      );

    it('records a completed sign-in, attributed and with no organization', async () => {
      const email = addressFor('audit-ok');
      await provision(email);

      await signIn(email);

      const rows = await analyst.query<
        { action: string; actor_id: string | null; organization_id: string | null }[]
      >(`SELECT action, actor_id, organization_id FROM audit.system_audit_log WHERE subject = $1`, [
        subjectOf(email),
      ]);

      expect(rows.map((r) => r.action)).toEqual(['admin.sign_in.succeeded']);
      expect(rows[0].actor_id).not.toBeNull();
      // A platform event belongs to no tenant, which is what task 14 made the column nullable for.
      expect(rows[0].organization_id).toBeNull();
    });

    /**
     * The row that would not exist if the write were enlisted in the caller's transaction: the
     * request answers 401 and the record survives it.
     */
    it('records a refused credential even though the request fails', async () => {
      const email = addressFor('audit-refused');
      await provision(email);

      await beginSignIn(email, { password: 'wrong-password' }).expect(401);

      expect((await eventsFor(email)).map((r) => r.action)).toEqual([
        'admin.sign_in.credential_refused',
      ]);
    });

    /**
     * The case the pseudonymous `subject` column was added for: nothing to attribute to, so without
     * it the row would say only that *a* failed admin sign-in happened.
     */
    it('records an attempt against an unknown address, grouped by subject and attributed to nobody', async () => {
      const email = addressFor('audit-nobody');

      await beginSignIn(email, { password: 'whatever' }).expect(401);

      const rows = await eventsFor(email);
      expect(rows.map((r) => r.action)).toEqual(['admin.sign_in.credential_refused']);
      expect(rows[0].actor_id).toBeNull();
    });

    it('holds the digest and never the address', async () => {
      const email = addressFor('audit-nopii');
      await beginSignIn(email, { password: 'whatever' }).expect(401);

      // §12.5.7 retains this table for 24 months and §7.7 makes it unerasable, so the absence is
      // the guarantee rather than a preference. Asked of the whole row, not of the column we wrote.
      const rows = await analyst.query<{ row: unknown }[]>(
        `SELECT to_jsonb(t) AS row FROM audit.system_audit_log t WHERE subject = $1`,
        [subjectOf(email)],
      );

      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows[0].row)).not.toContain(email);
    });

    it('records both steps of one sign-in under the same subject', async () => {
      const email = addressFor('audit-thread');
      await provision(email);

      const opened = await beginSignIn(email).expect(201);
      await completeSignIn(sealedCookieOf(opened, ADMIN_CHALLENGE_COOKIE), '000000').expect(401);
      await signIn(email);

      // One thread for an operator to read: the failure and the success that followed it.
      expect((await eventsFor(email)).map((r) => r.action)).toEqual([
        'admin.sign_in.factor_refused',
        'admin.sign_in.succeeded',
      ]);
    });
  });
});
