import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { getDataSourceToken } from '@nestjs/typeorm';
import { SOURCE_LOCALE } from '@easyesg/i18n';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { CORE_DATA_SOURCE } from '../src/infrastructure/persistence/data-source';
import { runInRequestContext } from '../src/infrastructure/persistence/request-context';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { GRANTED_READS, type GrantedReads } from '../src/modules/platform/support-access/interfaces/granted-reads.interface';
import { SUPPORT_ACCESS_READ_PURPOSE } from '../src/modules/platform/support-access/models/support-access-log.model';
import {
  SUPPORT_ACCESS_ORIGIN,
  type SupportAccessRequestRecord,
} from '../src/modules/platform/support-access/models/support-access-request.model';
import { asOrganization, connectAs } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * More work at once than a pool has connections, each piece needing two (task 300; `architecture.md` §12.5.6's
 * task-300 row). A request that acts for an organization holds a connection to its end, and `GET /memberships` opens a
 * transaction of its own inside one; a read under a support-access grant holds one while it records the access on
 * another. While both came from one pool, a full pool of holders waited on itself for ever: twenty of these at once were
 * never answered, and nothing sent afterwards was either.
 *
 * **It listens on a real port and asks with `fetch`**: what is under test is requests that are in flight together, and
 * a deadline of its own is what turns a freeze into a failure rather than a run that hangs.
 *
 * **The support-access case calls the port rather than the route**, which would need an operator, a grant and a report
 * to reach the same two connections. Its log rows stay, the log being append-only, under an organization of no record.
 */
const ORGANIZATION = '01920000-0000-7000-8000-000000300001';
const EMAIL = 'member@connection-pools.test';

/** Four times a pool, so whatever share of them holds a first connection, the rest are already asking. */
const AT_ONCE = 40;
const ANSWER_WITHIN_MS = 20_000;
/** How long `apps/web`'s api client waits (`REQUEST_TIMEOUT_MS`): an answer after it reaches nobody. */
const CALLER_GIVES_UP_AFTER_MS = 10_000;

/** The operator's request each of the support-access reads below is made under; no such request is on record. */
const NO_ORGANIZATION = randomUUID();
const REQUEST: SupportAccessRequestRecord = {
  id: randomUUID(),
  origin: SUPPORT_ACCESS_ORIGIN.OPERATOR_REQUEST,
  organizationId: NO_ORGANIZATION,
  requesterId: randomUUID(),
  requesterEmail: null,
  ticketReference: 'SR-000000',
  reason: null,
  report: null,
  requestedAt: new Date(),
};

describe('connections under many requests at once', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let member: SignedInAccount;
  let origin: string;

  const removeOrganization = () =>
    asOrganization(owner, ORGANIZATION, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [ORGANIZATION]));

  /** The status answered, or the name of what stopped it — `TimeoutError` where the api never answered at all. */
  const memberships = (within = ANSWER_WITHIN_MS): Promise<string> =>
    fetch(`${origin}/api/v1/memberships`, {
      headers: member.authorization,
      signal: AbortSignal.timeout(within),
    }).then(
      (response) => String(response.status),
      (error: Error) => error.name,
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.listen(0, '127.0.0.1');
    origin = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-connection-pools-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-connection-pools-worker');
    await removeOrganization();
    await owner.query(`DELETE FROM identity.account WHERE email = $1`, [EMAIL]);
    member = await signInFreshAccount({ server: app.getHttpServer(), worker, email: EMAIL });
    await asOrganization(owner, ORGANIZATION, async (run) => {
      await run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Pools SRL', 'MD')`, [ORGANIZATION]);
      await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        member.accountId,
        ORGANIZATION,
        MEMBERSHIP_ROLE.EDITOR,
      ]);
    });
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await cleanupSignedInAccounts({ owner });
    await removeOrganization();
    if (owner?.isInitialized) await owner.destroy();
    if (worker?.isInitialized) await worker.destroy();
  });

  it('answers every request that holds a connection and needs a second', async () => {
    const answers = await Promise.all(Array.from({ length: AT_ONCE }, () => memberships()));

    expect(answers).toEqual(Array.from({ length: AT_ONCE }, () => '200'));
  }, 60_000);

  it('answers one sent afterwards', async () => {
    expect(await memberships()).toBe('200');
  }, 60_000);

  it('finishes every read under a support-access grant, each recording the access as it reads', async () => {
    const reads = app.get<GrantedReads>(GRANTED_READS, { strict: false });
    const readOnce = () =>
      runInRequestContext({ correlationId: randomUUID(), locale: SOURCE_LOCALE }, () =>
        reads.within({ organizationId: NO_ORGANIZATION }, async (session) => {
          await session.recordAccess({
            request: { ...REQUEST, id: randomUUID() },
            operatorId: REQUEST.requesterId,
            purpose: SUPPORT_ACCESS_READ_PURPOSE.REPORTS,
            subject: null,
            at: new Date(),
          });
          return 'read';
        }),
      );
    const late = new Promise<string>((resolve) => setTimeout(resolve, ANSWER_WITHIN_MS, 'never finished').unref());

    const outcomes = await Promise.all(Array.from({ length: AT_ONCE }, () => Promise.race([readOnce(), late])));

    expect(outcomes).toEqual(Array.from({ length: AT_ONCE }, () => 'read'));
  }, 60_000);

  it('refuses a request no connection comes free for, while its caller is still waiting', async () => {
    const core = app.get<DataSource>(getDataSourceToken(CORE_DATA_SOURCE));
    const held = Array.from({ length: core.options.poolSize ?? 0 }, () => core.createQueryRunner());
    expect(held).not.toHaveLength(0);
    try {
      await Promise.all(held.map((runner) => runner.connect()));

      expect(await memberships(CALLER_GIVES_UP_AFTER_MS)).toBe('500');
    } finally {
      await Promise.all(held.map((runner) => runner.release()));
    }
    expect(await memberships()).toBe('200');
  }, 60_000);
});
