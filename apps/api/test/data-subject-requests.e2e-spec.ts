import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { calendarDateIn, calendarDaysAfter, calendarDaysBefore } from '../src/contracts/types/time';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { AUDIT_ACTION } from '../src/modules/platform/audit/models/audit-action.model';
import { SUPPORT_TIMEZONE } from '../src/modules/platform/support/constants/support.constants';
import { connectAs } from './support/database';
import {
  ADMIN_ORIGIN,
  cleanupSignedInOperators,
  signInOperator,
  type SignedInOperator,
} from './support/signed-in-operator';

/**
 * The record of a data-subject request over real HTTP (task 196; FR-207 behaviour 2, NFR-28; `architecture.md` §12.5.6's
 * task-196 row) — written once per ticket and kind with the arrival day read from the ticket, corrected by a new record,
 * refused with nothing written wherever it does not add up, one audit row each naming the operator; and the store
 * holding its own: no statement but an append for the application, none but an append for the owner either, and the
 * shape refused by the table where a writer gets it wrong.
 *
 * **What it leaves, and cannot help leaving**: its records. The store is append-only to its owner too, so they stay in
 * the test stack until it is discarded — which is why every case keys by a ticket of its own and no case counts the
 * whole store. Its tickets, their outbox rows, its senders' windows and its operators are deleted.
 */
const RUN = `${process.pid}-${Date.now()}`;
const address = (label: string) => `dsr-${label}-${RUN}@support.test`;
const PATH = '/api/v1/admin/data-subject-requests';
const TODAY = calendarDateIn({ instant: new Date(), timezone: SUPPORT_TIMEZONE });
const day = (date: string) => ({ date, timezone: SUPPORT_TIMEZONE });

interface Recorded {
  id: string;
  reference: string;
  kind: string;
  receivedOn: { date: string; timezone: string };
  dueOn: { date: string; timezone: string };
  fulfilledOn: { date: string; timezone: string };
  late: boolean;
  categories: string[];
  retained: string[];
  recordedAt: number;
  corrects: { id: string; reference: string; recordedAt: number } | null;
  replacedAt: number | null;
}

describe('the record of data-subject requests (task 196)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  let adminReader: DataSource;
  let support: SignedInOperator;
  let operations: SignedInOperator;

  const http = () => request(app.getHttpServer());
  const as = (operator: SignedInOperator, call: request.Test) => call.set(operator.cookie).set('origin', ADMIN_ORIGIN);
  const objectOf = <T>(response: request.Response): T => (response.body as { object: T }).object;
  const problemType = (response: request.Response): string => (response.body as { type: string }).type;

  /** A ticket on record, sent `daysAgo` days before now — backdated as the owner, since the route cannot. */
  const ticket = async (label: string, daysAgo = 0): Promise<string> => {
    const sent = await http()
      .post('/api/v1/support/requests')
      .send({ topic: 'access', question: 'Ce date păstrați despre mine?', replyLocale: 'ro', name: 'Ana Ceban', email: address(label) })
      .expect(201);
    const { reference } = objectOf<{ reference: string }>(sent);
    if (daysAgo > 0) {
      await owner.query(
        `UPDATE identity.support_request SET sent_at = (($2::date - $3::int) + time '12:00') AT TIME ZONE $4 WHERE reference = $1`,
        [reference, TODAY, daysAgo, SUPPORT_TIMEZONE],
      );
    }
    return reference;
  };

  /**
   * Deletes the tickets sent from addresses like this one, as the owner, **with the mails each queued**: an outbox row is
   * found by its ticket's id, so a ticket deleted alone leaves two that `outbox.e2e-spec.ts` names as strays.
   */
  const discardTickets = async (sender: string): Promise<void> => {
    const tickets = `SELECT id FROM identity.support_request WHERE sender_email LIKE $1`;
    await owner.query(
      `DELETE FROM audit.outbox_event WHERE idempotency_key IN
         (SELECT prefix || ticket.id FROM (${tickets}) AS ticket
            CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/')) AS mail (prefix))`,
      [sender],
    );
    await owner.query(`DELETE FROM identity.support_request WHERE id IN (${tickets})`, [sender]);
  };

  const record = (over: Record<string, unknown>, operator = support) =>
    as(operator, http().post(PATH)).send({
      kind: 'access',
      fulfilledOn: TODAY,
      categories: ['profile'],
      retained: [],
      corrects: null,
      ...over,
    });

  /** The records a ticket has in the store, oldest first. */
  const stored = (reference: string) =>
    owner.query<{ id: string; kind: string; corrects: string | null }[]>(
      `SELECT id, kind, corrects FROM audit.data_subject_request WHERE reference = $1 ORDER BY recorded_at, id`,
      [reference],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-data-requests-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-data-requests-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-data-requests-worker');
    adminReader = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-data-requests-ro');

    const operator = (label: string, role: (typeof CONSOLE_ROLE)[keyof typeof CONSOLE_ROLE]) =>
      signInOperator({
        server: app.getHttpServer(),
        application,
        email: address(label),
        role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
        consoleRoles: [role],
      });
    support = await operator('support-operator', CONSOLE_ROLE.SUPPORT);
    operations = await operator('operations-operator', CONSOLE_ROLE.OPERATIONS);
  }, 60_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      await discardTickets(`%-${RUN}@support.test`);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE $1`, [`support-request:%${RUN}%`]);
      await cleanupSignedInOperators({ owner });
    }
    await app?.close();
    for (const source of [owner, application, worker, adminReader]) if (source?.isInitialized) await source.destroy();
  });

  it('records a request with the day its ticket was sent, says it was in time, and lists it first', async () => {
    const reference = await ticket('in-time', 30);
    const written = objectOf<Recorded>(
      await record({ reference: ` ${reference.toLowerCase()} `, categories: ['sessions', 'profile'] }).expect(201),
    );

    expect(written).toMatchObject({
      reference,
      kind: 'access',
      receivedOn: day(calendarDaysBefore({ date: TODAY, days: 30 })),
      // Sent thirty days ago, so today is the last day in time.
      dueOn: day(TODAY),
      fulfilledOn: day(TODAY),
      late: false,
      categories: ['profile', 'sessions'],
      retained: [],
      corrects: null,
      replacedAt: null,
    });
    // Nothing but these: a person's name or address, or who recorded it, would be a key this list does not have.
    expect(Object.keys(written).sort()).toEqual(
      [
        'categories', 'corrects', 'dueOn', 'fulfilledOn', 'id', 'kind', 'late', 'receivedOn', 'recordedAt', 'reference',
        'replacedAt', 'retained',
      ].sort(),
    );

    const listed = await as(support, http().get(`${PATH}?onpage=25`)).expect(200);
    const page = listed.body as { objects: Recorded[]; total: number };
    expect(page.objects[0]).toEqual(written);
    expect(page.total).toBeGreaterThanOrEqual(1);

    const logged = await adminReader.query<{ action: string; actor_id: string }[]>(
      `SELECT action, actor_id FROM audit.system_audit_log WHERE target_id = $1`,
      [written.id],
    );
    expect(logged).toEqual([{ action: AUDIT_ACTION.ADMIN_DATA_SUBJECT_REQUEST_RECORDED, actor_id: support.accountId }]);
  });

  it('says a request carried out on the thirty-first day was late', async () => {
    const reference = await ticket('late', 31);
    const written = objectOf<Recorded>(await record({ reference }).expect(201));
    expect(written.late).toBe(true);
    expect(written.dueOn).toEqual(day(calendarDaysAfter({ date: written.receivedOn.date, days: 30 })));
  });

  it('corrects a record by a new one, which keeps the arrival day after the ticket is purged', async () => {
    const reference = await ticket('corrected', 3);
    const first = objectOf<Recorded>(
      await record({ reference, kind: 'erasure', categories: ['profile'], retained: ['support_requests'] }).expect(201),
    );
    // What the nightly purge does to a ticket past its 24 months.
    await discardTickets(address('corrected'));

    const second = objectOf<Recorded>(
      await record({
        reference,
        kind: 'erasure',
        categories: ['profile', 'sessions'],
        retained: ['support_requests'],
        corrects: first.id,
      }).expect(201),
    );
    expect(second.receivedOn).toEqual(first.receivedOn);
    expect(second.corrects).toEqual({ id: first.id, reference, recordedAt: first.recordedAt });

    const { objects } = (await as(support, http().get(`${PATH}?onpage=100`)).expect(200)).body as { objects: Recorded[] };
    const both = objects.filter((each) => each.reference === reference);
    // The first still says what it said, and when it was replaced.
    expect(both).toEqual([second, { ...first, replacedAt: second.recordedAt }]);

    const again = await record({ reference, categories: ['sessions'], corrects: first.id }).expect(409);
    expect(problemType(again)).toBe(problemTypeUri(ProblemType.Conflict));
    expect(await stored(reference)).toHaveLength(2);
  });

  it('refuses what does not add up, in words a person can act on, and writes none of it', async () => {
    const reference = await ticket('refused', 2);
    const before = calendarDaysBefore({ date: TODAY, days: 3 });
    const tomorrow = calendarDaysAfter({ date: TODAY, days: 1 });

    for (const refused of [
      { fulfilledOn: before },
      { fulfilledOn: tomorrow },
      { categories: [] },
      { categories: ['profile'], retained: ['support_requests'] },
      { kind: 'erasure', categories: ['profile'], retained: [] },
      { kind: 'erasure', categories: ['profile'], retained: ['profile'] },
      { categories: ['profile', 'profile'] },
      { categories: ['name'] },
      { kind: 'objection' },
      { corrects: 'not-a-record' },
      { corrects: undefined },
      { note: 'Ana Ceban a cerut datele.' },
    ]) {
      const answer = await record({ reference, ...refused });
      expect({ refused, status: answer.status, type: problemType(answer) }).toEqual({
        refused,
        status: 400,
        type: problemTypeUri(ProblemType.ValidationFailed),
      });
    }

    const unknownTicket = await record({ reference: 'SR-99999999' }).expect(422);
    expect(problemType(unknownTicket)).toBe(problemTypeUri(ProblemType.TicketReferenceUnknown));
    expect((unknownTicket.body as { detail: string }).detail).toContain('SR-');
    const unknownRecord = await record({ reference, corrects: '0192f000-0000-7000-8000-00000000dead' }).expect(404);
    expect(problemType(unknownRecord)).toBe(problemTypeUri(ProblemType.NotFound));
    expect(await stored(reference)).toEqual([]);
  });

  it('keeps one standing record per ticket and kind, whichever of two writers is first', async () => {
    const reference = await ticket('twice');
    const answers = await Promise.all([record({ reference }), record({ reference }), record({ reference })]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    expect(await stored(reference)).toHaveLength(1);

    await record({ reference, kind: 'portability', categories: ['report_content'] }).expect(201);
    expect((await stored(reference)).map(({ kind }) => kind)).toEqual(['access', 'portability']);
  });

  it('is support’s: an operator without the permission neither reads nor records', async () => {
    const reference = await ticket('permission');
    await as(operations, http().get(PATH)).expect(403);
    await record({ reference }, operations).expect(403);
    await http().get(PATH).expect(401);
    expect(await stored(reference)).toEqual([]);
  });

  describe('the store (row (5))', () => {
    const REWRITE = `UPDATE audit.data_subject_request SET kind = 'portability' WHERE id = $1`;
    const ERASE = `DELETE FROM audit.data_subject_request WHERE id = $1`;
    const APPEND = `
      INSERT INTO audit.data_subject_request
        (reference, kind, received_on, received_on_tz, fulfilled_on, fulfilled_on_tz, categories, retained)
      VALUES ($1, $2, $3, 'Europe/Chisinau', $4, 'Europe/Chisinau', $5, $6)`;

    it('refuses the application, the worker and the owner every change and every erasure', async () => {
      const written = objectOf<Recorded>(await record({ reference: await ticket('kept') }).expect(201));

      for (const statement of [REWRITE, ERASE]) {
        await expect(application.query(statement, [written.id])).rejects.toThrow(/permission denied/iu);
        await expect(worker.query(statement, [written.id])).rejects.toThrow(/permission denied/iu);
        // The owner holds every privilege on its own table, so what refuses it is the trigger.
        await expect(owner.query(statement, [written.id])).rejects.toThrow(/append-only/iu);
      }
      await expect(worker.query(`SELECT 1 FROM audit.data_subject_request LIMIT 1`)).rejects.toThrow(/permission denied/iu);
      expect(await stored(written.reference)).toEqual([{ id: written.id, kind: 'access', corrects: null }]);
    });

    it.each([
      ['a reference that is not a ticket’s', ['ana@example.md', 'access', '2026-12-01', '2026-12-02', ['profile'], []], 'reference_shape'],
      ['an unknown kind', ['SR-000000', 'objection', '2026-12-01', '2026-12-02', ['profile'], []], 'kind_known'],
      ['a day before it arrived', ['SR-000000', 'access', '2026-12-02', '2026-12-01', ['profile'], []], 'dates_ordered'],
      ['a category outside the set', ['SR-000000', 'access', '2026-12-01', '2026-12-02', ['Ana Ceban'], []], 'categories_known'],
      ['one category in both lists', ['SR-000000', 'erasure', '2026-12-01', '2026-12-02', ['profile'], ['profile']], 'categories_apart'],
      ['an erasure that kept nothing', ['SR-000000', 'erasure', '2026-12-01', '2026-12-02', ['profile'], []], 'erasure_keeps'],
      ['something kept on an access', ['SR-000000', 'access', '2026-12-01', '2026-12-02', ['profile'], ['exports']], 'erasure_keeps'],
      ['nothing acted on', ['SR-000000', 'access', '2026-12-01', '2026-12-02', [], []], 'acted_on'],
    ])('refuses a writer %s', async (_label, values, constraint) => {
      await expect(application.query(APPEND, values)).rejects.toThrow(new RegExp(`data_subject_request_${constraint}`, 'u'));
    });
  });
});
