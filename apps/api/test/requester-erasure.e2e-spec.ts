import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Queue } from 'bullmq';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { calendarDateIn } from '../src/contracts/types/time';
import { BullQueuedJobs } from '../src/infrastructure/queue/bull-queued-jobs';
import { OUTBOX_QUEUE } from '../src/infrastructure/queue/queue.constants';
import { configureHttpApp } from '../src/main.http';
import { ADMIN_INVITATION_ISSUED } from '../src/modules/platform/admin/constants/admin-invitation.constants';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE, type ConsoleRole } from '../src/modules/platform/admin/models/console-role.model';
import { AUDIT_ACTION } from '../src/modules/platform/audit/models/audit-action.model';
import { REQUESTER_ERASED, SUPPORT_TIMEZONE } from '../src/modules/platform/support/constants/support.constants';
import { ACQUISITION_PURPOSE } from '../src/modules/platform/support-access/models/support-access-log.model';
import { asOrganization, connectAs, rolledBack } from './support/database';
import { cleanupSignedInAccounts, PASSWORD, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

/**
 * The erasure of a requester's account data over real HTTP (task 197; FR-207/AC-7, AC-8, AC-12; NFR-28, NFR-29;
 * `architecture.md` §12.5.6's task-197 row): whose data is the ticket's to say, what goes is exactly what the record
 * says went, a colleague holding the same rows keeps every one, and the change trail keeps its attribution with nobody
 * behind it.
 *
 * **The colleague is the control.** Each store the erasure reaches is seeded twice, once for the person and once for
 * somebody beside them in it, so a predicate lost from the function or its policies takes a row this suite counts.
 *
 * **What it leaves, and cannot help leaving**: its records, its log rows and the changes it captured, each in a store
 * nobody may delete from. Everything else it made goes.
 */
const RUN = `${process.pid}-${Date.now()}`;
const address = (label: string) => `erasure-${label}-${RUN}@support.test`;
const PATH = '/api/v1/admin/data-subject-requests';
const ERASURES = `${PATH}/erasures`;
const TODAY = { date: calendarDateIn({ instant: new Date(), timezone: SUPPORT_TIMEZONE }), timezone: SUPPORT_TIMEZONE };
/** What an account's erasure takes, in the vocabulary's order. */
const ACCOUNT_DATA = ['profile', 'memberships', 'sessions', 'preferences', 'notifications', 'consents'];

interface Preview {
  reference: string;
  sentSignedIn: boolean;
  hasAccount: boolean;
  erases: string[];
  keeps: string[];
  heldBackBy: string[];
  leavesEmpty: string[];
  recorded: boolean;
}

interface Recorded {
  id: string;
  reference: string;
  kind: string;
  fulfilledOn: { date: string; timezone: string };
  categories: string[];
  retained: string[];
}

interface FieldChange {
  id: string;
  actor_id: string | null;
  table_name: string;
  operation: string;
}

/**
 * Every column of a tenant or audit store that can name a person, as `schema.table.column` — read from the catalogue by
 * the names such columns take, less those a foreign key to the account already takes or clears at its deletion.
 */
const columnsNamingAPerson = async (run: (sql: string) => Promise<unknown>): Promise<string[]> => {
  const rows = (await run(`
    SELECT format('%s.%s.%s', n.nspname, c.relname, a.attname) AS column
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname IN ('identity', 'core', 'notification', 'audit', 'billing')
       AND c.relkind IN ('r', 'p') AND NOT c.relispartition AND a.attnum > 0 AND NOT a.attisdropped
       AND a.atttypid IN ('uuid'::regtype, 'text'::regtype)
       AND a.attname ~ '(_by|account_id|actor_id|requester_id|email|address_key|recipient_address)$'
       -- The console's own accounts, and the account itself.
       AND c.relname NOT LIKE 'admin\\_%' AND c.relname <> 'account'
       AND NOT EXISTS (SELECT 1 FROM pg_constraint k
                        WHERE k.conrelid = c.oid AND k.contype = 'f' AND k.confrelid = 'identity.account'::regclass
                          AND a.attnum = ANY (k.conkey) AND k.confdeltype IN ('c', 'n'))
     ORDER BY 1`)) as { column: string }[];
  return rows.map(({ column }) => column);
};

describe('erasing a requester’s account data (task 197)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  /** `esg_admin_ro`, which row security does not narrow — what is left anywhere is counted through it. */
  let reader: DataSource;
  let support: SignedInOperator;
  let operations: SignedInOperator;
  const organizations: string[] = [];
  const writtenKeys: string[] = [];

  const http = () => request(app.getHttpServer());
  const as = (operator: SignedInOperator, call: request.Test) => call.set(operator.cookie).set('origin', ADMIN_ORIGIN);
  const objectOf = <T>(response: request.Response): T => (response.body as { object: T }).object;
  const problemType = (response: request.Response): string => (response.body as { type: string }).type;

  const preview = (reference: string) => as(support, http().get(`${ERASURES}/${reference}`));
  const erase = (reference: string) => as(support, http().post(ERASURES)).send({ reference });

  /** A request to support: signed in where an account is given, else typed in by a visitor. */
  const ticket = async (from: SignedInAccount | string): Promise<string> => {
    const sent = { topic: 'access', question: 'Vă rog să ștergeți datele mele.', replyLocale: 'ro' };
    const call = http().post('/api/v1/support/requests');
    const answer = await (typeof from === 'string'
      ? call.send({ ...sent, name: 'Ana Ceban', email: from })
      : call.set(from.authorization).send({ ...sent, name: 'Ana Ceban', email: from.email })
    ).expect(201);
    return objectOf<{ reference: string }>(answer).reference;
  };

  const organization = async (name: string, contactEmail: string | null = null): Promise<string> => {
    const id = randomUUID();
    await asOrganization(owner, id, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code, contact_email) VALUES ($1, $2, 'MD', $3)`, [
        id, `${name} ${RUN}`, contactEmail,
      ]),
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

  /** A delivered notice with a delivery to each recipient — an account's id, or an address. */
  const notice = (input: { readonly organizationId: string; readonly recipients: readonly string[] }) =>
    asOrganization(worker, input.organizationId, async (run) => {
      const id = randomUUID();
      await run(
        `INSERT INTO notification.notification
                (id, organization_id, category_key, subject_ref, recipient_scope, deep_link, application, state,
                 last_raised_at, delivered_at)
         VALUES ($1, $2, 'identity.membership_invitation', $3, 'default', '/', 'web', 'delivered', now(), now())`,
        [id, input.organizationId, `${RUN}/${id}`],
      );
      for (const recipient of input.recipients) {
        const column = recipient.includes('@') ? 'recipient_address' : 'recipient_account_id';
        await run(
          `INSERT INTO notification.delivery (notification_id, organization_id, ${column}, channel, outcome)
           VALUES ($1, $2, $3, 'email', 'accepted')`,
          [id, input.organizationId, recipient],
        );
      }
      return id;
    });

  const invitation = (input: { readonly organizationId: string; readonly email: string }) =>
    asOrganization(owner, input.organizationId, (run) =>
      run(
        `INSERT INTO identity.invitation (organization_id, invited_email, role, locale, token_hash, expires_at)
         VALUES ($1, $2, 'viewer', 'ro', sha256(gen_random_uuid()::text::bytea), now() + interval '7 days')`,
        [input.organizationId, input.email],
      ),
    );

  /** A monitor's request: waiting for a company where no client is given, matched to one otherwise. */
  const monitorRequest = (input: { readonly monitor: string; readonly email: string; readonly client: string | null }) =>
    asOrganization(owner, input.monitor, (run) =>
      run(
        `INSERT INTO core.org_relationship
                (organization_id, related_organization_id, kind, organization_type, client_name, invited_email, invited_name_key)
         VALUES ($1, $2, 'peer', 'monitor', 'Compania SRL', $3, 'compania')`,
        [input.monitor, input.client, input.email],
      ),
    );

  /** A row of the outgoing queue carrying an address, already sent. */
  const queued = async (input: { readonly eventType: string; readonly email: string }): Promise<string> => {
    const key = `${input.eventType}/${randomUUID()}`;
    await owner.query(
      `INSERT INTO audit.outbox_event (event_type, payload, idempotency_key, dispatched_at)
       VALUES ($1, jsonb_build_object('email', $2::text, 'token', 'secret'), $3, now())`,
      [input.eventType, input.email, key],
    );
    writtenKeys.push(key);
    return key;
  };

  const countOf = async (sql: string, parameters: readonly unknown[]): Promise<number> => {
    const [{ count }] = await reader.query<{ count: number }[]>(`SELECT count(*)::int AS count FROM ${sql}`, [...parameters]);
    return count;
  };

  /** How many records a ticket has — as `esg_app`, the one role beside the owner that reads them. */
  const recordsOf = async (reference: string): Promise<number> => {
    const [{ count }] = await application.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM audit.data_subject_request WHERE reference = $1`,
      [reference],
    );
    return count;
  };

  /** How many rows in each store the erasure reaches are about somebody — the two no console role reads, as the owner. */
  const heldAbout = async (input: { readonly accountId: string; readonly email: string; readonly organizationId: string }) => {
    const { accountId, email, organizationId } = input;
    const owned = async (table: string): Promise<number> => {
      const rows = (await asOrganization(owner, organizationId, (run) =>
        run(`SELECT count(*)::int AS count FROM ${table} WHERE account_id = $1`, [accountId]),
      )) as { count: number }[];
      return rows[0].count;
    };
    const keyed = async (table: string): Promise<number> => {
      const [{ count }] = await owner.query<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM identity.${table} WHERE account_id = $1`,
        [accountId],
      );
      return count;
    };
    return {
      account: await countOf(`identity.account WHERE id = $1`, [accountId]),
      credential: await keyed('credential'),
      session: await keyed('session'),
      legalAcceptance: await keyed('legal_acceptance'),
      membership: await countOf(`identity.membership WHERE account_id = $1`, [accountId]),
      preference: await countOf(`notification.preference WHERE account_id = $1`, [accountId]),
      staffScope: await owned('core.advisor_staff_scope'),
      officerLimit: await owned('core.monitor_officer_limit'),
      delivery: await countOf(`notification.delivery WHERE recipient_account_id = $1 OR lower(recipient_address) = $2`, [
        accountId, email,
      ]),
      invitation: await countOf(`identity.invitation WHERE lower(invited_email) = $1`, [email]),
      monitorRequest: await countOf(`core.org_relationship WHERE lower(invited_email) = $1`, [email]),
      suppressed: await countOf(`notification.suppressed_address WHERE address_key = $1`, [email]),
      queued: await countOf(`audit.outbox_event WHERE lower(payload ->> 'email') = $1 AND event_type <> $2`, [
        email, ADMIN_INVITATION_ISSUED,
      ]),
    };
  };

  const changesIn = (organizationId: string) =>
    reader.query<FieldChange[]>(
      `SELECT id, actor_id, table_name, operation, field_name, old_value, new_value FROM core.field_change
        WHERE organization_id = $1 ORDER BY id`,
      [organizationId],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-erasure-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-erasure-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-erasure-worker');
    reader = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-erasure-ro');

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
      // Every notice this suite raised, through the policies the erasure itself runs under.
      for (const organizationId of organizations) {
        const addressed = await reader.query<{ recipient_account_id: string | null; recipient_address: string | null }[]>(
          `SELECT DISTINCT recipient_account_id, recipient_address FROM notification.delivery WHERE organization_id = $1`,
          [organizationId],
        );
        for (const recipient of addressed) {
          await owner.transaction(async (manager) => {
            await manager.query(`SELECT set_config('app.erasing_account', $1, true), set_config('app.erasing_address', $2, true)`, [
              recipient.recipient_account_id ?? '', recipient.recipient_address?.toLowerCase() ?? 'nobody',
            ]);
            await manager.query(`DELETE FROM notification.delivery WHERE organization_id = $1`, [organizationId]);
            await manager.query(`DELETE FROM notification.notification WHERE organization_id = $1`, [organizationId]);
          });
        }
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
      await owner.query(`DELETE FROM audit.outbox_event WHERE idempotency_key = ANY($1)`, [writtenKeys]);
      await owner.query(`DELETE FROM notification.suppressed_address WHERE address_key LIKE $1`, [mine]);
      await owner.query(
        `DELETE FROM notification.preference WHERE account_id IN (SELECT id FROM identity.account WHERE email LIKE $1)`,
        [mine],
      );
      await cleanupSignedInAccounts({ owner });
      await owner.query(`DELETE FROM identity.account WHERE email LIKE $1`, [mine]);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE $1`, [`%${RUN}%`]);
      await cleanupSignedInOperators({ owner });
    }
    await app?.close();
    for (const source of [owner, application, worker, reader]) if (source?.isInitialized) await source.destroy();
  });

  it('takes the person out of every store, leaves a colleague in all of them, and records exactly that', async () => {
    const person = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('person') });
    const colleague = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('colleague') });

    // Both administer one organization, whose contact address is the person's; the person alone is in another.
    const shared = await organization('Comună', person.email);
    const alone = await organization('Singură');
    const elsewhere = await organization('Alta');
    for (const { accountId } of [person, colleague]) {
      await member({ organizationId: shared, accountId, role: 'organization_administrator' });
      await asOrganization(owner, shared, async (run) => {
        await run(`INSERT INTO core.advisor_staff_scope (organization_id, account_id, client_organization_id) VALUES ($1, $2, $3)`, [
          shared, accountId, elsewhere,
        ]);
        await run(`INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids) VALUES ($1, $2, $3)`, [
          shared, accountId, [elsewhere],
        ]);
      });
      await owner.query(
        `INSERT INTO notification.preference (account_id, category_key, channel) VALUES ($1, 'reporting.period_deadline', 'email')`,
        [accountId],
      );
    }
    await member({ organizationId: alone, accountId: person.accountId, role: 'organization_administrator' });

    const toBoth = await notice({ organizationId: shared, recipients: [person.accountId, colleague.accountId] });
    const toPerson = await notice({ organizationId: shared, recipients: [person.accountId] });
    const toAddress = await notice({ organizationId: elsewhere, recipients: [person.email.toUpperCase()] });
    const toColleague = await notice({ organizationId: elsewhere, recipients: [colleague.email] });

    const invitationJob = 'identity.invitation.issued';
    const keys: string[] = [];
    for (const { email } of [person, colleague]) {
      // Invited with a capital, as an administrator may type it.
      const typed = email.replace('erasure', 'Erasure');
      await invitation({ organizationId: elsewhere, email: typed });
      await monitorRequest({ monitor: elsewhere, email: typed, client: null });
      await monitorRequest({ monitor: elsewhere, email: typed, client: email === person.email ? shared : alone });
      await owner.query(`INSERT INTO notification.suppressed_address (address_key, reason) VALUES ($1, 'hard_bounce')`, [email]);
      keys.push(await queued({ eventType: invitationJob, email: typed }));
    }
    // An operator invited at the same address: the console's account, not this one's.
    const consoleKey = await queued({ eventType: ADMIN_INVITATION_ISSUED, email: person.email });

    // A change the person made, which their erasure must leave attributed.
    await owner.transaction(async (manager) => {
      await manager.query(`SELECT set_config('app.current_org', $1, true), set_config('app.current_user', $2, true)`, [
        shared, person.accountId,
      ]);
      await manager.query(`UPDATE core.organization SET contact_phone = '+373 22 000 000' WHERE id = $1`, [shared]);
    });

    const reference = await ticket(person);
    const before = { person: await heldAbout({ ...person, organizationId: shared }), colleague: await heldAbout({ ...colleague, organizationId: shared }) };
    expect(Object.values(before.person).every((count) => count > 0)).toBe(true);
    const trail = { shared: await changesIn(shared), elsewhere: await changesIn(elsewhere) };
    expect(trail.shared.some((change) => change.actor_id === person.accountId)).toBe(true);

    const planned = objectOf<Preview>(await preview(reference).expect(200));
    expect(planned).toEqual({
      reference,
      sentSignedIn: true,
      hasAccount: true,
      erases: ACCOUNT_DATA,
      keeps: ['support_requests', 'report_content', 'change_history'],
      heldBackBy: [],
      leavesEmpty: [`Singură ${RUN}`],
      recorded: false,
    });
    expect(await heldAbout({ ...person, organizationId: shared })).toEqual(before.person);

    const record = objectOf<Recorded>(await erase(` ${reference.toLowerCase()} `).expect(201));
    expect(record).toMatchObject({
      reference, kind: 'erasure', fulfilledOn: TODAY, categories: planned.erases, retained: planned.keeps,
    });

    const left = await heldAbout({ ...person, organizationId: shared });
    expect(left).toEqual(Object.fromEntries(Object.keys(left).map((store) => [store, 0])));
    expect(await heldAbout({ ...colleague, organizationId: shared })).toEqual(before.colleague);

    // A notice goes with its last recipient, and stays for another.
    expect(
      (await reader.query<{ id: string }[]>(`SELECT id FROM notification.notification WHERE id = ANY($1)`, [
        [toBoth, toPerson, toAddress, toColleague],
      ])).map(({ id }) => id).sort(),
    ).toEqual([toBoth, toColleague].sort());

    // A monitor's matched request stays, without the address; one still waiting for the company goes.
    expect(
      await countOf(`core.org_relationship WHERE organization_id = $1 AND related_organization_id = $2 AND invited_email IS NULL`, [
        elsewhere, shared,
      ]),
    ).toBe(1);

    // The trail keeps every row it had, the person's attribution among them, and says the erasure took the memberships
    // in nobody's name (AC-7, AC-12).
    const after = await changesIn(shared);
    expect(after.slice(0, trail.shared.length)).toEqual(trail.shared);
    const added = [...after.slice(trail.shared.length), ...(await changesIn(elsewhere)).slice(trail.elsewhere.length)];
    expect(added.filter(({ table_name, operation }) => table_name === 'identity.membership' && operation === 'DELETE')).not.toHaveLength(0);
    expect(added.every(({ actor_id }) => actor_id === null)).toBe(true);

    // The ticket stays, with no account behind it.
    const [kept] = await owner.query<{ account_id: string | null; sender_email: string }[]>(
      `SELECT account_id, sender_email FROM identity.support_request WHERE reference = $1`,
      [reference],
    );
    expect(kept).toEqual({ account_id: null, sender_email: person.email });

    // The worker is asked to forget the mails' jobs, and the operator's invitation stays queued.
    const [event] = await worker.query<{ organization_id: string | null; payload: { jobIds: string[] } }[]>(
      `SELECT organization_id, payload FROM audit.outbox_event WHERE idempotency_key = $1`,
      [`${REQUESTER_ERASED}/${record.id}`],
    );
    writtenKeys.push(`${REQUESTER_ERASED}/${record.id}`);
    expect(event.organization_id).toBeNull();
    expect(event.payload.jobIds).toContain(keys[0]);
    expect(event.payload.jobIds.some((key) => key.startsWith('identity.email_verification.requested'))).toBe(true);
    expect(event.payload.jobIds).not.toContain(keys[1]);
    expect(event.payload.jobIds).not.toContain(consoleKey);
    expect(JSON.stringify(event.payload)).not.toMatch(/@|secret/u);
    expect(await countOf(`audit.outbox_event WHERE idempotency_key = $1`, [consoleKey])).toBe(1);

    // Signed out everywhere, and the address registers nothing.
    await http().get('/api/v1/memberships').set(person.authorization).expect(401);
    await http().post('/api/v1/auth/session').send({ email: person.email, password: PASSWORD }).expect(401);
    await http().get('/api/v1/memberships').set(colleague.authorization).expect(200);

    // One audit row naming the record, and each read of what is held logged under the operator.
    expect(
      await reader.query(`SELECT action, actor_id, subject FROM audit.system_audit_log WHERE target_id = $1`, [record.id]),
    ).toEqual([{ action: AUDIT_ACTION.ADMIN_ACCOUNT_DATA_ERASED, actor_id: support.accountId, subject: null }]);
    expect(
      await countOf(`audit.support_access_log WHERE requester_id = $1 AND purpose = $2 AND organization_id IS NULL`, [
        support.accountId, ACQUISITION_PURPOSE.REQUESTER_ERASURE,
      ]),
    ).toBeGreaterThanOrEqual(2);

    // Once recorded, the ticket erases nothing again.
    expect(objectOf<Preview>(await preview(reference).expect(200))).toMatchObject({
      sentSignedIn: false, hasAccount: false, erases: [], recorded: true,
    });
    const again = await erase(reference).expect(409);
    expect(problemType(again)).toBe(problemTypeUri(ProblemType.Conflict));
  }, 60_000);

  it('is refused while an organization would lose its only administrator, and goes ahead once it has another', async () => {
    const person = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('only-admin') });
    const colleague = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('editor') });
    const held = await organization('Ținută');
    await member({ organizationId: held, accountId: person.accountId, role: 'organization_administrator' });
    await member({ organizationId: held, accountId: colleague.accountId, role: 'editor' });
    const reference = await ticket(person);

    expect(objectOf<Preview>(await preview(reference).expect(200))).toMatchObject({
      heldBackBy: [`Ținută ${RUN}`], leavesEmpty: [],
    });
    const refused = await erase(reference).expect(409);
    expect(problemType(refused)).toBe(problemTypeUri(ProblemType.LastAdministrator));
    // The database refuses it too, whoever asks.
    expect(await application.query(`SELECT held_back_by, forgotten_jobs FROM identity.erase_requester($1)`, [reference])).toEqual([
      { held_back_by: [held], forgotten_jobs: [] },
    ]);
    expect(await countOf(`identity.account WHERE id = $1`, [person.accountId])).toBe(1);
    expect(await recordsOf(reference)).toBe(0);

    await asOrganization(owner, held, (run) =>
      run(`UPDATE identity.membership SET role = 'organization_administrator' WHERE account_id = $1`, [colleague.accountId]),
    );
    const record = objectOf<Recorded>(await erase(reference).expect(201));
    writtenKeys.push(`${REQUESTER_ERASED}/${record.id}`);
    expect(await recordsOf(reference)).toBe(1);
    expect(await countOf(`identity.account WHERE id = $1`, [person.accountId])).toBe(0);
    expect(await countOf(`identity.membership WHERE organization_id = $1`, [held])).toBe(1);
  }, 60_000);

  it('erases the account at the address a visitor wrote from, and says nobody confirmed it', async () => {
    const person = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('signed-out') });
    const reference = await ticket(person.email.toUpperCase());
    expect(objectOf<Preview>(await preview(reference).expect(200))).toMatchObject({
      sentSignedIn: false, hasAccount: true, erases: ACCOUNT_DATA, keeps: ['support_requests'],
    });
    const record = objectOf<Recorded>(await erase(reference).expect(201));
    writtenKeys.push(`${REQUESTER_ERASED}/${record.id}`);
    expect(await countOf(`identity.account WHERE id = $1`, [person.accountId])).toBe(0);
  }, 30_000);

  it('with no account at the address, takes what names the address and nothing else', async () => {
    const invited = await organization('Invitantă');
    const email = address('never-registered');
    await invitation({ organizationId: invited, email });
    const sent = await notice({ organizationId: invited, recipients: [email] });

    const reference = await ticket(email);
    expect(objectOf<Preview>(await preview(reference).expect(200))).toMatchObject({
      sentSignedIn: false, hasAccount: false, erases: ['memberships', 'notifications'], keeps: ['support_requests', 'change_history'],
    });
    const record = objectOf<Recorded>(await erase(reference).expect(201));
    expect(record).toMatchObject({ categories: ['memberships', 'notifications'], retained: ['support_requests', 'change_history'] });
    expect(await countOf(`identity.invitation WHERE organization_id = $1`, [invited])).toBe(0);
    expect(await countOf(`notification.notification WHERE id = $1`, [sent])).toBe(0);

    // A second request from the same person finds nothing left to erase, and can still be answered.
    const second = await ticket(email);
    const empty = objectOf<Recorded>(await erase(second).expect(201));
    expect(empty).toMatchObject({ categories: [], retained: ['support_requests', 'change_history'] });
  }, 30_000);

  it('answers only an operator who may, about a ticket that exists', async () => {
    const reference = await ticket(address('permission'));
    await as(operations, http().get(`${ERASURES}/${reference}`)).expect(403);
    await as(operations, http().post(ERASURES)).send({ reference }).expect(403);
    await http().get(`${ERASURES}/${reference}`).expect(401);

    expect(problemType(await preview('SR-99999999').expect(404))).toBe(problemTypeUri(ProblemType.NotFound));
    expect(problemType(await erase('SR-99999999').expect(422))).toBe(problemTypeUri(ProblemType.TicketReferenceUnknown));
    // There is nothing to aim it with: a person named beside the reference is a field the route does not have.
    for (const body of [{}, { reference: address('permission') }, { reference, email: address('editor') }, { reference, accountId: randomUUID() }]) {
      const refused = await as(support, http().post(ERASURES)).send(body).expect(400);
      expect(problemType(refused)).toBe(problemTypeUri(ProblemType.ValidationFailed));
    }
  });

  describe('the database’s half (row (6))', () => {
    it('lets the request tier run the erasure, and neither the worker nor the console’s reader', async () => {
      const CALL = `SELECT * FROM identity.erase_requester('SR-99999999')`;
      expect(await application.query(CALL)).toEqual([]);
      await expect(worker.query(CALL)).rejects.toThrow(/permission denied/iu);
      await expect(reader.query(CALL)).rejects.toThrow(/permission denied/iu);
    });

    it('opens nothing to the request tier that binds an erasure by hand', async () => {
      const organizationId = await organization('Neatinsă');
      const email = address('bound-by-hand');
      await invitation({ organizationId, email });
      await application.transaction(async (manager) => {
        await manager.query(`SELECT set_config('app.erasing_address', $1, true)`, [email]);
        expect(await manager.query(`SELECT 1 FROM identity.invitation`)).toEqual([]);
        expect(await manager.query(`SELECT 1 FROM identity.membership LIMIT 1`)).toEqual([]);
        expect(await manager.query(`SELECT 1 FROM notification.delivery LIMIT 1`)).toEqual([]);
      });
      expect(await countOf(`identity.invitation WHERE organization_id = $1`, [organizationId])).toBe(1);
    });
  });

  it('removes a finished job from the queue, and takes one already gone as removed', async () => {
    // A prefix of its own, for `outbox.e2e-spec.ts`'s reason: no worker running anywhere reaches this queue.
    const queue = new Queue(OUTBOX_QUEUE, {
      prefix: 'bull:e2e-erasure',
      connection: { host: process.env.REDIS_HOST ?? 'localhost', port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10) },
    });
    try {
      const [kept, forgotten] = [`kept/${RUN}`, `forgotten/${RUN}`];
      for (const jobId of [kept, forgotten]) await queue.add('identity.invitation.issued', { email: address('job') }, { jobId });
      await new BullQueuedJobs(queue).forget({ jobIds: [forgotten, `never/${RUN}`] });
      expect(await queue.getJob(forgotten)).toBeUndefined();
      expect((await queue.getJob(kept))?.data).toEqual({ email: address('job') });
    } finally {
      await queue.obliterate({ force: true });
      await queue.close();
    }
  });

  /**
   * **Every column that can name a person is placed**, so a store added later is one somebody decided about (row (4)):
   * what a foreign key to the account takes or clears is read from the catalogue, and the rest is listed here with what
   * the erasure does to it. A column this test names and nobody listed fails it.
   */
  it('has an answer for every column that names a person', async () => {
    const ERASED = [
      'core.advisor_staff_scope.account_id',
      'core.monitor_officer_limit.account_id',
      'core.org_relationship.invited_email',
      'identity.invitation.invited_email',
      'identity.provider_identity.asserted_email',
      'notification.delivery.recipient_account_id',
      'notification.delivery.recipient_address',
      'notification.preference.account_id',
      'notification.suppressed_address.address_key',
    ];
    const KEPT = [
      'audit.monitor_report_opening.officer_account_id',
      'audit.support_access_log.actor_id',
      'audit.support_access_log.requester_id',
      'audit.system_audit_log.actor_id',
      'core.calc_input.override_by',
      'core.calc_run.recorded_by',
      'core.calc_source.override_by',
      'core.export_artifact.requested_by',
      'core.field_change.actor_id',
      'core.organization.contact_email',
      'core.period_reopening.reopened_by',
      'core.report.filed_by',
      'core.report_disclosure_value.overridden_by',
      'core.report_migration.decided_by',
      'core.reporting_entity.report_contact_email',
      'core.reporting_period.locked_by',
      'core.validation_run.evaluated_by',
      'identity.support_request.sender_email',
      // Who asked, on rows the change history already attributes to them.
      'core.advisor_access_code.created_by',
      'core.monitor_report_request.requested_by',
      'core.monitor_request_reminder.sent_by',
      'core.org_relationship.requested_by',
    ];
    const named = await columnsNamingAPerson((sql) => owner.query(sql));
    expect([...named].sort()).toEqual([...ERASED, ...KEPT].sort());
  });

  /**
   * **The scan's own failing state** (task 298): a store given today is one the case above would refuse tomorrow. Made
   * and scanned in a transaction rolled back, so no other suite's catalogue ever holds it.
   */
  it('finds a column that names a person on a store nobody has decided about', async () => {
    const found = await rolledBack(owner, async ({ run }) => {
      await run(`CREATE TABLE core.scan_probe (
        id uuid PRIMARY KEY, approved_by uuid, witness_account_id uuid, witness_email text,
        approved_at timestamptz, note text)`);
      return columnsNamingAPerson(run);
    });
    expect(found.filter((column) => column.startsWith('core.scan_probe.'))).toEqual([
      'core.scan_probe.approved_by',
      'core.scan_probe.witness_account_id',
      'core.scan_probe.witness_email',
    ]);
  });
});
