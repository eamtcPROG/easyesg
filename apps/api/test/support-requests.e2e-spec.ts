import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { SupportRequestStoreRepository } from '../src/infrastructure/persistence/platform/support-request-store.repository';
import {
  SUPPORT_CHANNEL_CONFIG_KIND,
  SUPPORT_CHANNEL_CONFIG_SCOPE,
  SUPPORT_REQUEST_COPY,
  SUPPORT_REQUEST_KEPT_MONTHS,
  SUPPORT_REQUEST_RECEIVED,
} from '../src/modules/platform/support/constants/support.constants';
import { PurgeSupportRequests } from '../src/modules/platform/support/use-cases/purge-support-requests.use-case';
import { expectedReply } from '../src/modules/platform/support/domain/expected-reply';
import { readSupportChannel } from '../src/modules/platform/support/domain/support-channel';
import { ConfigurationPayloadRefusedError } from '../src/infrastructure/configuration/configuration-payload-refused.error';
import { ConfigurationPublisher } from '../src/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationStore } from '../src/infrastructure/configuration/configuration-store.service';
import { restoreSlot, snapshotSlot, type SlotSnapshot } from './support/configuration-slot';
import { asOrganization, connectAs } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, REGISTERED_NAME, signInFreshAccount } from './support/signed-in-account';

/**
 * UC-182 over real HTTP (tasks 77, 227; FR-212; `architecture.md` §12.5.6's task-77 row (1) … (6)) — a request recorded with its
 * reference and its mail queued on the same transaction, a signed-in reader named by the account rather than by what
 * the body says, the sender's window, and a visitor who gave no address refused, and since task 227 the channel named with no session,
 * since task 228 with what it promises — served from a publication at the next read, and a malformed one refused; and
 * since task 236 what travels with a request — the report a member names with its versions, the role, the interface's
 * language and the browser, kept as sent — another organization's report refused, and the sender's copy queued beside
 * support's mail.
 *
 * **What it needs and does not create**: the `support_channel` artefact in force, which `pretest:e2e`'s `config:seed`
 * publishes. **What it leaves**: nothing — the channel's slot is put back as it was found (`configuration-slot.ts`), and
 * every request it sent and the outbox row each queued are deleted as the owner, a support request being the platform's
 * rather than an organization's.
 */
const RUN = `${process.pid}-${Date.now()}`;

/** The committed seed — what the suite expects in force, and what it leaves where nothing was before it. */
const SEEDED_CHANNEL = JSON.parse(
  readFileSync(resolve(__dirname, '../../../config/seed/support-channel.global.json'), 'utf8'),
) as Record<string, unknown>;
const visitorAddress = (label: string) => `support-${label}-${RUN}@support.test`;

const VISITOR = { topic: 'exports', question: 'Raportul nu se descarcă în Excel.', replyLocale: 'ru' };

interface SupportChannelRead {
  readonly address: string;
  readonly workingDays: number[];
  readonly opensAt: string;
  readonly closesAt: string;
  readonly replyWithinHours: number;
  readonly replyExpectedBy: number;
  /** Since task 239: the median working minutes to a first answer over the last 30 days, or null below five. */
  readonly medianReplyWorkingMinutes: number | null;
}

interface StoredRequest {
  readonly id: string;
  readonly reference: string;
  readonly account_id: string | null;
  readonly sender_name: string;
  readonly sender_email: string;
  readonly organization_name: string | null;
  readonly topic: string;
  readonly reply_locale: string;
}

describe('a request to support (UC-182, FR-212; task 77)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  const organizations: string[] = [];

  const http = () => request(app.getHttpServer());
  const send = (body: Record<string, unknown>) => http().post('/api/v1/support/requests').send(body);
  const objectOf = <T>(response: request.Response): T => (response.body as { object: T }).object;

  const stored = (reference: string) =>
    owner.query<StoredRequest[]>(`SELECT * FROM identity.support_request WHERE reference = $1`, [reference]);
  const sentFrom = (email: string) =>
    owner.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM identity.support_request WHERE sender_email = $1`,
      [email],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-support-requests-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-support-requests-worker');
  }, 60_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      await owner.query(
        `DELETE FROM audit.outbox_event WHERE idempotency_key IN
           (SELECT prefix || id FROM identity.support_request
              CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/')) AS mail (prefix)
             WHERE sender_email LIKE $1)`,
        [`%-${RUN}@support.test`],
      );
      await owner.query(`DELETE FROM identity.support_request WHERE sender_email LIKE $1`, [`%-${RUN}@support.test`]);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE $1`, [`support-request:%${RUN}%`]);
      for (const id of organizations) {
        await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
      }
      await cleanupSignedInAccounts({ owner });
    }
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  it('records a visitor’s request with a reference to quote, and queues both its mails on the same transaction', async () => {
    const email = visitorAddress('visitor');
    const response = await send({ ...VISITOR, name: 'Ion Rusu', email }).expect(201);
    const { reference } = objectOf<{ reference: string }>(response);
    expect(reference).toMatch(/^SR-\d{6,}$/u);

    const [row] = await stored(reference);
    expect(row).toMatchObject({
      account_id: null,
      sender_name: 'Ion Rusu',
      sender_email: email,
      organization_name: null,
      topic: 'exports',
      reply_locale: 'ru',
    });
    const mail = await owner.query<{ event_type: string; organization_id: string | null }[]>(
      `SELECT event_type, organization_id FROM audit.outbox_event WHERE idempotency_key = ANY($1) ORDER BY event_type`,
      [[`support-request/${row.id}`, `support-request-copy/${row.id}`]],
    );
    // Support's mail and the sender's copy (task 236), each its own row, so a failure of one retries it alone.
    expect(mail).toEqual([
      { event_type: SUPPORT_REQUEST_COPY, organization_id: null },
      { event_type: SUPPORT_REQUEST_RECEIVED, organization_id: null },
    ]);
  });

  it('names a signed-in reader by the account and its organization, whatever the body says (UX-109)', async () => {
    const reader = await signInFreshAccount({
      server: app.getHttpServer(),
      worker,
      email: `support-member-${RUN}@support.test`,
    });
    const founded = await http()
      .post('/api/v1/organizations')
      .set(reader.authorization)
      .send({ name: `Grupul Lina ${RUN}`, countryCode: 'MD' })
      .expect(201);
    organizations.push(objectOf<{ id: string }>(founded).id);

    const response = await send({ ...VISITOR, name: 'Someone else', email: visitorAddress('forged') })
      .set(reader.authorization)
      .expect(201);
    const [row] = await stored(objectOf<{ reference: string }>(response).reference);
    expect(row).toMatchObject({
      account_id: reader.accountId,
      sender_name: `${REGISTERED_NAME.givenName} ${REGISTERED_NAME.familyName}`,
      sender_email: reader.email,
      organization_name: `Grupul Lina ${RUN}`,
    });
  });

  it('refuses a sixth request from one sender within fifteen minutes, and records nothing', async () => {
    const email = visitorAddress('busy');
    for (let sent = 0; sent < 5; sent += 1) await send({ ...VISITOR, name: 'Ion Rusu', email }).expect(201);

    // Spelled in other capitals, it is still the same sender's window.
    const refused = await send({ ...VISITOR, name: 'Ion Rusu', email: email.toUpperCase() }).expect(429);
    expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.RateLimited));
    expect(await sentFrom(email)).toEqual([{ count: 5 }]);
  });

  it('refuses a visitor who gave no address, and a question that is blank', async () => {
    const noAddress = await send({ ...VISITOR, name: 'Ion Rusu' }).expect(400);
    expect((noAddress.body as { type: string }).type).toBe(problemTypeUri(ProblemType.ValidationFailed));
    await send({ ...VISITOR, question: '   ', name: 'Ion Rusu', email: visitorAddress('blank') }).expect(400);
    await send({ ...VISITOR, topic: 'gossip', name: 'Ion Rusu', email: visitorAddress('topic') }).expect(400);
    expect(await sentFrom(visitorAddress('blank'))).toEqual([{ count: 0 }]);
  });

  /** Stage 3's close review: `null` passed `@IsOptional()` and reached the window's key as a 500 on a public route. */
  it('refuses a name, an address or a module sent as null, as a validation failure rather than a 500', async () => {
    for (const field of ['name', 'email', 'module']) {
      const body = { ...VISITOR, name: 'Ion Rusu', email: visitorAddress(`null-${field}`), [field]: null };
      const refused = await send(body).expect(400);
      expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.ValidationFailed));
    }
  });

  describe('what travels with a request (task 236; FR-212 behaviour 11, AC-9; §12.5.6’s task-236 row (1) … (3))', () => {
    interface StoredContext {
      readonly report_id: string | null;
      readonly report_entity_name: string | null;
      readonly report_fiscal_year: number | null;
      readonly taxonomy_version: string | null;
      readonly factor_set: string | null;
      readonly member_role: string | null;
      readonly interface_locale: string | null;
      readonly browser: string | null;
      readonly module_key: string | null;
    }
    const contextOf = async (reference: string) =>
      (
        await owner.query<StoredContext[]>(
          `SELECT report_id, report_entity_name, report_fiscal_year, taxonomy_version, factor_set, member_role,
                  interface_locale, browser, module_key
             FROM identity.support_request WHERE reference = $1`,
          [reference],
        )
      )[0];

    it('keeps the report a member names with its entity, year, versions, their role, the language and the browser', async () => {
      const member = await signInFreshAccount({ server: app.getHttpServer(), worker, email: `support-report-${RUN}@support.test` });
      const opened = await openReport({ server: app.getHttpServer(), administrator: member, name: `Brutăria ${RUN}`, fiscalYear: 2026 });
      organizations.push(opened.organizationId);

      // What S-34 shows before sending is what is recorded: the factor set the route answers.
      const factorSet = objectOf<{ label: string | null }>(
        await http().get(`/api/v1/reports/${opened.reportId}/factor-set`).set(member.authorization).expect(200),
      ).label;
      expect(factorSet).not.toBeNull();

      const response = await send({ ...VISITOR, topic: 'reporting', reportId: opened.reportId, module: 'B3', browser: 'Chrome 141 · Windows' })
        .set(member.authorization)
        .set('Accept-Language', 'en')
        .expect(201);
      expect(await contextOf(objectOf<{ reference: string }>(response).reference)).toEqual({
        report_id: opened.reportId,
        report_entity_name: `Brutăria ${RUN}`,
        report_fiscal_year: 2026,
        taxonomy_version: '2026-05-01',
        factor_set: factorSet,
        member_role: 'organization_administrator',
        interface_locale: 'en',
        browser: 'Chrome 141 · Windows',
        module_key: 'B3',
      });
    });

    it('refuses a report the bound organization cannot read, 404, and records nothing', async () => {
      const elsewhere = await signInFreshAccount({ server: app.getHttpServer(), worker, email: `support-elsewhere-${RUN}@support.test` });
      const theirs = await openReport({ server: app.getHttpServer(), administrator: elsewhere, name: `Alta ${RUN}`, fiscalYear: 2026 });
      organizations.push(theirs.organizationId);
      const member = await signInFreshAccount({ server: app.getHttpServer(), worker, email: `support-prober-${RUN}@support.test` });
      const ours = await openReport({ server: app.getHttpServer(), administrator: member, name: `Proprie ${RUN}`, fiscalYear: 2026 });
      organizations.push(ours.organizationId);

      const refused = await send({ ...VISITOR, reportId: theirs.reportId }).set(member.authorization).expect(404);
      expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
      expect(await sentFrom(member.email)).toEqual([{ count: 0 }]);
      await http().get(`/api/v1/reports/${theirs.reportId}/factor-set`).set(member.authorization).expect(404);
    });

    it('keeps a visitor’s language and browser and ignores a report they name, as their module is', async () => {
      const email = visitorAddress('visitor-context');
      const response = await send({
        ...VISITOR,
        name: 'Ion Rusu',
        email,
        reportId: '0192f000-0000-7000-8000-000000000236',
        module: 'B3',
        browser: 'Firefox 144 · Linux',
      })
        .set('Accept-Language', 'ru')
        .expect(201);
      expect(await contextOf(objectOf<{ reference: string }>(response).reference)).toEqual({
        report_id: null,
        report_entity_name: null,
        report_fiscal_year: null,
        taxonomy_version: null,
        factor_set: null,
        member_role: null,
        interface_locale: 'ru',
        browser: 'Firefox 144 · Linux',
        module_key: null,
      });
    });

    it('refuses a browser past 120 characters and a report that is not an id', async () => {
      const email = visitorAddress('long-browser');
      await send({ ...VISITOR, name: 'Ion Rusu', email, browser: 'x'.repeat(121) }).expect(400);
      await send({ ...VISITOR, name: 'Ion Rusu', email, reportId: 'not-an-id' }).expect(400);
      expect(await sentFrom(email)).toEqual([{ count: 0 }]);
    });
  });

  /**
   * FR-212 behaviour 6 (§12.5.7): the night's purge deletes what was sent more than 24 calendar months before the night,
   * and nothing younger — a request either side of the edge, purged as the worker, which alone may delete them.
   * Untested until Stage 3's close review; `cookie-choice.e2e-spec.ts` holds its sibling the same way.
   */
  it('purges, as the worker, the requests sent more than 24 months before the night, and keeps the rest', async () => {
    const asOf = new Date('2026-11-30T00:30:00Z');
    const [old, kept] = await owner.query<{ id: string }[]>(
      `INSERT INTO identity.support_request (sender_name, sender_email, topic, question, reply_locale, sent_at)
       VALUES ('Vechi', $3, 'other', 'Vechi.', 'ro', $1::timestamptz - make_interval(months => $2::int, days => 1)),
              ('Păstrat', $4, 'other', 'Păstrat.', 'ro', $1::timestamptz - make_interval(months => $2::int) + interval '1 day')
       RETURNING id`,
      [asOf, SUPPORT_REQUEST_KEPT_MONTHS, visitorAddress('purged'), visitorAddress('kept')],
    );
    expect(SUPPORT_REQUEST_KEPT_MONTHS).toBe(24);

    const purged = await new PurgeSupportRequests(new SupportRequestStoreRepository(worker), {
      remove: () => Promise.resolve(),
    }).execute({ asOf });

    expect(purged).toBeGreaterThanOrEqual(1);
    const left = await owner.query<{ id: string }[]>(`SELECT id FROM identity.support_request WHERE id = ANY($1)`, [
      [old.id, kept.id],
    ]);
    expect(left.map((row) => row.id)).toEqual([kept.id]);
  });

  it('names the support channel in force to a reader with no session (task 227; FR-212 behaviour 9)', async () => {
    const before = new Date();
    const response = await http().get('/api/v1/support/channel').expect(200);
    const after = new Date();
    // The median reply rides on the same read since task 239, and what it is depends on every answered request the
    // stack holds; `support-request-status.e2e-spec.ts` proves it. Here it is only present.
    const { replyExpectedBy, medianReplyWorkingMinutes, ...channel } = objectOf<SupportChannelRead>(response);
    expect(medianReplyWorkingMinutes === null || Number.isInteger(medianReplyWorkingMinutes)).toBe(true);
    expect(channel).toEqual({
      address: 'ajutor@easyesg.md',
      workingDays: [1, 2, 3, 4, 5],
      opensAt: '09:00',
      closesAt: '18:00',
      replyWithinHours: 9,
    });
    // Computed at the read from the seeded promise; the read fell between the two clocks, either side of an hour.
    const seeded = readSupportChannel(SEEDED_CHANNEL);
    expect(seeded).not.toBeNull();
    const either = [before, after].map((now) => expectedReply({ channel: seeded!, now }).getTime());
    expect(either).toContain(replyExpectedBy);
  });

  describe('what the channel promises, changed without a deploy (task 228; the task-227 row (5))', () => {
    let slot: SlotSnapshot | undefined;
    const kind = { kind: SUPPORT_CHANNEL_CONFIG_KIND, scope: SUPPORT_CHANNEL_CONFIG_SCOPE };

    beforeAll(async () => {
      slot = await snapshotSlot(app, kind);
    });

    afterAll(async () => {
      if (slot !== undefined) await restoreSlot(app, slot, SEEDED_CHANNEL);
    });

    it('serves a publication at the next read: the hours, and the reply they put in reach', async () => {
      await app.get(ConfigurationPublisher).publish({
        ...kind,
        payload: {
          ...SEEDED_CHANNEL,
          workingDays: [1, 2, 3, 4, 5, 6, 7],
          opensAt: '00:00',
          closesAt: '23:59',
          holidays: [],
          replyWithinHours: 1,
        },
        actorId: null,
      });
      await app.get(ConfigurationStore).poll();

      const before = Date.now();
      const read = objectOf<SupportChannelRead>(await http().get('/api/v1/support/channel').expect(200));
      expect(read).toMatchObject({ workingDays: [1, 2, 3, 4, 5, 6, 7], opensAt: '00:00', closesAt: '23:59', replyWithinHours: 1 });
      // One hour, open all day every day, rounded up: within two hours and a minute of the read. The seeded nine working
      // hours can never come back that soon, so this is the publication's promise and not the seed's.
      expect(read.replyExpectedBy).toBeGreaterThan(before);
      expect(read.replyExpectedBy).toBeLessThanOrEqual(before + 2 * 3_600_000 + 60_000);
      expect(read.replyExpectedBy % 3_600_000).toBe(0);
    });

    it('refuses a malformed promise at publication, leaving the one in force', async () => {
      await expect(
        app.get(ConfigurationPublisher).publish({
          ...kind,
          payload: { ...SEEDED_CHANNEL, opensAt: '18:00', closesAt: '09:00' },
          actorId: null,
        }),
      ).rejects.toBeInstanceOf(ConfigurationPayloadRefusedError);
      await expect(
        app.get(ConfigurationPublisher).publish({ ...kind, payload: { address: 'ajutor@easyesg.md' }, actorId: null }),
      ).rejects.toBeInstanceOf(ConfigurationPayloadRefusedError);
      await app.get(ConfigurationStore).poll();
      await http().get('/api/v1/support/channel').expect(200);
    });
  });
});
