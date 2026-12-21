import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { calendarDateIn } from '../src/contracts/types/time';
import { configureHttpApp } from '../src/main.http';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE, type ConsoleRole } from '../src/modules/platform/admin/models/console-role.model';
import { AUDIT_ACTION } from '../src/modules/platform/audit/models/audit-action.model';
import { SUPPORT_TIMEZONE } from '../src/modules/platform/support/constants/support.constants';
import { CHANGED_RECORDS } from '../src/modules/platform/support/domain/changed-record';
import { ACQUISITION_PURPOSE } from '../src/modules/platform/support-access/models/support-access-log.model';
import { asOrganization, connectAs } from './support/database';
import { cleanupSignedInAccounts, REGISTERED_NAME, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

/**
 * A member's data export over real HTTP (task 198; FR-207/AC-10; NFR-28; `architecture.md` §12.5.6's task-198 row): the
 * file holds the ticket's sender's profile, memberships and changes and nobody else's, says nothing of what was typed,
 * and is answered with one record however often it is made.
 *
 * **What it leaves, and cannot help leaving**: its records, its log rows and the changes it captured.
 */
const RUN = `${process.pid}-${Date.now()}`;
const address = (label: string) => `member-export-${label}-${RUN}@support.test`;
const PATH = '/api/v1/admin/data-subject-requests';
const EXPORTS = `${PATH}/exports`;
const TODAY = { date: calendarDateIn({ instant: new Date(), timezone: SUPPORT_TIMEZONE }), timezone: SUPPORT_TIMEZONE };
/** Values a person typed, which no export may carry. */
const TYPED = { phone: '+373 22 198 198', contact: 'contact-198@exemplu.test' };

interface Exported {
  id: string;
  reference: string;
  fileName: string;
  file: {
    generatedAt: string;
    language: string;
    profile: Record<string, string | null>;
    memberships: { organization: string; role: string; from: string; until: string | null }[];
    changes: { at: string; organization: string | null; record: string; action: string }[];
  };
}

describe('exporting a member’s data (task 198)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  /** `esg_admin_ro`, which reads the trail and the logs whatever organization wrote them. */
  let reader: DataSource;
  let support: SignedInOperator;
  let operations: SignedInOperator;
  const organizations: string[] = [];

  const http = () => request(app.getHttpServer());
  const as = (operator: SignedInOperator, call: request.Test) => call.set(operator.cookie).set('origin', ADMIN_ORIGIN);
  const objectOf = <T>(response: request.Response): T => (response.body as { object: T }).object;
  const problemType = (response: request.Response): string => (response.body as { type: string }).type;
  const exportOf = (reference: string) => as(support, http().post(EXPORTS)).send({ reference });

  /** A request to support: signed in where an account is given, else typed in by a visitor. */
  const ticket = async (from: SignedInAccount | string): Promise<string> => {
    const sent = { topic: 'access', question: 'Vă rog să îmi trimiteți datele mele.', replyLocale: 'ro', name: 'Ana Ceban' };
    const call = http().post('/api/v1/support/requests');
    const answer = await (typeof from === 'string'
      ? call.send({ ...sent, email: from })
      : call.set(from.authorization).send({ ...sent, email: from.email })
    ).expect(201);
    return objectOf<{ reference: string }>(answer).reference;
  };

  const organization = async (name: string): Promise<string> => {
    const id = randomUUID();
    await asOrganization(owner, id, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, $2, 'MD')`, [id, `${name} ${RUN}`]),
    );
    organizations.push(id);
    return id;
  };

  const member = (input: { readonly organizationId: string; readonly accountId: string; readonly role: string }) =>
    asOrganization(owner, input.organizationId, (run) =>
      run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        input.accountId, input.organizationId, input.role,
      ]),
    );

  /** One transaction in a person's name, which is what the trail attributes a change by. */
  const acting = (input: { readonly organizationId: string; readonly accountId: string; readonly sql: string; readonly values: unknown[] }) =>
    asOrganization(owner, input.organizationId, async (run) => {
      await run(`SELECT set_config('app.current_user', $1, true)`, [input.accountId]);
      await run(input.sql, input.values);
    });

  const recordsOf = async (reference: string) =>
    (
      await application.query<{ id: string; kind: string; categories: string[]; retained: string[] }[]>(
        `SELECT id, kind, categories, retained FROM audit.data_subject_request WHERE reference = $1`,
        [reference],
      )
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-member-export-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-member-export-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-member-export-worker');
    reader = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-member-export-ro');

    const operator = (label: string, role: ConsoleRole) =>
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
      const mine = `%-${RUN}@support.test`;
      for (const organizationId of organizations) {
        await asOrganization(owner, organizationId, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]));
      }
      // Folded, because one ticket is sent from an address in capitals: matched as typed, it and its two mails stay.
      const tickets = `SELECT id FROM identity.support_request WHERE lower(sender_email) LIKE $1`;
      await owner.query(
        `DELETE FROM audit.outbox_event WHERE idempotency_key IN
           (SELECT prefix || ticket.id FROM (${tickets}) AS ticket
              CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/')) AS mail (prefix))`,
        [mine],
      );
      await owner.query(`DELETE FROM identity.support_request WHERE id IN (${tickets})`, [mine]);
      await cleanupSignedInAccounts({ owner });
      await owner.query(`DELETE FROM identity.account WHERE email LIKE $1`, [mine]);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE $1`, [`%${RUN}%`]);
      await cleanupSignedInOperators({ owner });
    }
    await app?.close();
    for (const source of [owner, application, worker, reader]) if (source?.isInitialized) await source.destroy();
  });

  it('gives the sender’s own data and no colleague’s, says nothing of what was typed, and records the request once', async () => {
    const person = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('person') });
    const colleague = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('colleague') });
    await owner.query(`UPDATE identity.account SET job_title = 'Contabil', phone = '+37369198198' WHERE id = $1`, [person.accountId]);

    // In one organization still, out of another, and the author of a change in a third since deleted.
    const current = await organization('Alfa');
    const left = await organization('Beta');
    const gone = await organization('Gama');
    await member({ organizationId: current, accountId: person.accountId, role: 'organization_administrator' });
    await member({ organizationId: current, accountId: colleague.accountId, role: 'editor' });
    await member({ organizationId: left, accountId: person.accountId, role: 'viewer' });
    await asOrganization(owner, left, (run) =>
      run(`UPDATE identity.membership SET status = 'removed', removed_at = now() WHERE account_id = $1`, [person.accountId]),
    );

    const { accountId } = person;
    // Two columns in one statement are one change; a grant and its end are two.
    await acting({
      organizationId: current, accountId,
      sql: `UPDATE core.organization SET contact_phone = $2, contact_email = $3 WHERE id = $1`,
      values: [current, TYPED.phone, TYPED.contact],
    });
    await acting({
      organizationId: current, accountId,
      sql: `INSERT INTO core.advisor_staff_scope (organization_id, account_id, client_organization_id) VALUES ($1, $2, $3)`,
      values: [current, colleague.accountId, left],
    });
    await acting({
      organizationId: current, accountId,
      sql: `DELETE FROM core.advisor_staff_scope WHERE account_id = $1`,
      values: [colleague.accountId],
    });
    await acting({
      organizationId: gone, accountId,
      sql: `UPDATE core.organization SET contact_phone = $2 WHERE id = $1`,
      values: [gone, TYPED.phone],
    });
    await asOrganization(owner, gone, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [gone]));
    await acting({
      organizationId: current, accountId: colleague.accountId,
      sql: `UPDATE core.organization SET contact_phone = NULL WHERE id = $1`,
      values: [current],
    });

    const reference = await ticket(person);
    const answer = await exportOf(` ${reference.toLowerCase()} `).expect(201);
    const made = objectOf<Exported>(answer);

    const [account] = await owner.query<{ created_at: Date; verified_at: Date }[]>(
      `SELECT created_at, verified_at FROM identity.account WHERE id = $1`,
      [accountId],
    );
    const held = await reader.query<{ created_at: Date; removed_at: Date | null }[]>(
      `SELECT created_at, removed_at FROM identity.membership WHERE account_id = $1 ORDER BY created_at`,
      [accountId],
    );
    const moments = await reader.query<{ occurred_at: Date }[]>(
      `SELECT DISTINCT occurred_at FROM core.field_change WHERE actor_id = $1 ORDER BY occurred_at`,
      [accountId],
    );
    expect(held).toHaveLength(2);
    expect(moments).toHaveLength(4);

    expect(made).toEqual({
      id: expect.any(String) as string,
      reference,
      fileName: `easyesg-${reference}.json`,
      file: {
        generatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u) as string,
        language: 'ro',
        profile: {
          email: person.email,
          ...REGISTERED_NAME,
          jobTitle: 'Contabil',
          phone: '+37369198198',
          interfaceLanguage: 'ro',
          messageLanguage: 'ro',
          exportLanguage: 'ro',
          appearance: 'Automat, ca dispozitivul',
          registeredAt: account.created_at.toISOString(),
          emailConfirmedAt: account.verified_at.toISOString(),
        },
        memberships: [
          { organization: `Alfa ${RUN}`, role: 'Administrator al organizației', from: held[0].created_at.toISOString(), until: null },
          {
            organization: `Beta ${RUN}`,
            role: 'Doar vizualizare',
            from: held[1].created_at.toISOString(),
            until: held[1].removed_at?.toISOString(),
          },
        ],
        changes: [
          { organization: `Alfa ${RUN}`, record: 'Profilul organizației', action: 'Modificat' },
          { organization: `Alfa ${RUN}`, record: 'Clienții accesibili unui coleg', action: 'Adăugat' },
          { organization: `Alfa ${RUN}`, record: 'Clienții accesibili unui coleg', action: 'Eliminat' },
          { organization: null, record: 'Profilul organizației', action: 'Modificat' },
        ].map((change, index) => ({ at: moments[index].occurred_at.toISOString(), ...change })),
      },
    });
    // Nothing typed, nobody else, and no id of the platform's anywhere in what the person is sent.
    const sent = JSON.stringify(made.file);
    for (const withheld of [TYPED.phone, TYPED.contact, colleague.email, accountId, current]) expect(sent).not.toContain(withheld);

    // Recorded with the file, as A-22 lists it.
    const listed = (
      (await as(support, http().get(`${PATH}?onpage=100`)).expect(200)).body as { objects: Record<string, unknown>[] }
    ).objects.filter((record) => record.reference === reference);
    expect(listed).toEqual([
      expect.objectContaining({
        id: made.id, kind: 'portability', fulfilledOn: TODAY, late: false,
        categories: ['profile', 'memberships', 'change_history'], retained: [],
      }),
    ]);

    // Made again where the first was lost: the same record, and both makings in the log.
    const again = objectOf<Exported>(await exportOf(reference).expect(201));
    expect({ ...again, file: { ...again.file, generatedAt: '' } }).toEqual({ ...made, file: { ...made.file, generatedAt: '' } });
    expect(await recordsOf(reference)).toHaveLength(1);
    const exported = { action: AUDIT_ACTION.ADMIN_MEMBER_DATA_EXPORTED, actor_id: support.accountId, subject: null };
    expect(
      await reader.query(`SELECT action, actor_id, subject FROM audit.system_audit_log WHERE target_id = $1`, [made.id]),
    ).toEqual([exported, exported]);
    expect(
      await reader.query(
        `SELECT DISTINCT organization_id FROM audit.support_access_log WHERE requester_id = $1 AND purpose = $2`,
        [support.accountId, ACQUISITION_PURPOSE.MEMBER_EXPORT],
      ),
    ).toEqual([{ organization_id: null }]);
  }, 60_000);

  it('gives a visitor’s ticket the account at its address, worded in the language that account gets mail in', async () => {
    const person = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('signed-out') });
    await owner.query(`UPDATE identity.account SET email_locale = 'en' WHERE id = $1`, [person.accountId]);
    const organizationId = await organization('Delta');
    await member({ organizationId, accountId: person.accountId, role: 'editor' });

    const reference = await ticket(person.email.toUpperCase());
    const made = objectOf<Exported>(await exportOf(reference).expect(201));
    expect(made.file).toMatchObject({
      language: 'en',
      profile: { email: person.email, interfaceLanguage: 'ro', messageLanguage: 'en' },
      memberships: [{ role: 'Edit', until: null }],
      changes: [],
    });
    expect(await recordsOf(reference)).toEqual([
      { id: made.id, kind: 'portability', categories: ['profile', 'memberships'], retained: [] },
    ]);

    // A-22 says which of the two tickets an account sent, which is what the console asks a confirmation by.
    const signedIn = await ticket(person);
    const page = await as(support, http().get('/api/v1/admin/support-requests?onpage=100')).expect(200);
    const standing = Object.fromEntries(
      (page.body as { objects: { reference: string; sentSignedIn: boolean }[] }).objects.map((row) => [row.reference, row.sentSignedIn]),
    );
    expect(standing).toMatchObject({ [reference]: false, [signedIn]: true });
  }, 30_000);

  it('refuses a ticket with no account behind it, and records nothing', async () => {
    const reference = await ticket(address('never-registered'));
    const refused = await exportOf(reference).expect(409);
    expect(problemType(refused)).toBe(problemTypeUri(ProblemType.Conflict));
    expect((refused.body as { detail: string }).detail).toMatch(/nu mai există un cont/u);
    expect(await recordsOf(reference)).toEqual([]);
  });

  it('answers only an operator who may, about a ticket that exists', async () => {
    const reference = await ticket(address('permission'));
    await as(operations, http().post(EXPORTS)).send({ reference }).expect(403);
    await http().post(EXPORTS).set('origin', ADMIN_ORIGIN).send({ reference }).expect(401);
    expect(problemType(await exportOf('SR-99999999').expect(422))).toBe(problemTypeUri(ProblemType.TicketReferenceUnknown));
    // There is nothing to aim it with: a person named beside the reference is a field the route does not have.
    for (const body of [{}, { reference: address('permission') }, { reference, email: address('person') }, { reference, accountId: randomUUID() }]) {
      const refused = await as(support, http().post(EXPORTS)).send(body).expect(400);
      expect(problemType(refused)).toBe(problemTypeUri(ProblemType.ValidationFailed));
    }
  });

  /** A table audited later is one somebody named: without this its changes would read as *another record* in a file. */
  it('has a word for every table whose changes are captured', async () => {
    const rows = await owner.query<{ table: string }[]>(`
      SELECT DISTINCT format('%s.%s', n.nspname, c.relname) AS table
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_proc p ON p.oid = t.tgfoid
       WHERE p.oid = 'core.capture_field_change'::regproc AND NOT c.relispartition`);
    expect(rows.map(({ table }) => table).sort()).toEqual(Object.keys(CHANGED_RECORDS).sort());
  });
});
