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
import { calendarDateIn, calendarDaysBefore } from '../src/contracts/types/time';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { AUDIT_ACTION } from '../src/modules/platform/audit/models/audit-action.model';
import { SUPPORT_TIMEZONE } from '../src/modules/platform/support/constants/support.constants';
import { isoWeekday } from '../src/modules/platform/support/domain/expected-reply';
import { readSupportChannel } from '../src/modules/platform/support/domain/support-channel';
import { connectAs } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';
import {
  ADMIN_ORIGIN,
  cleanupSignedInOperators,
  signInOperator,
  type SignedInOperator,
} from './support/signed-in-operator';

/**
 * A request's status over real HTTP (task 239; FR-212; `architecture.md` §12.5.6's task-239 row) — A-22's list and mark,
 * each mark one audit row and a mark that changes nothing none; the first answer kept by the database through every later
 * mark and the rest of the row closed to the application; a member's earlier requests their account's alone, the mark
 * reaching them; and S-34's median reply time in working minutes, shown from five.
 *
 * **What it needs and does not create**: the `support_channel` artefact in force, which `pretest:e2e`'s `config:seed`
 * publishes — the median is measured on its calendar — and **no request first answered in the last 30 days but its own**,
 * which no other suite makes, since only A-22 marks one. **What it leaves**: nothing — its requests, their outbox rows
 * and its senders' windows are deleted as the owner, and its people by their helpers.
 */
const RUN = `${process.pid}-${Date.now()}`;
const SEEDED_CHANNEL = readSupportChannel(
  JSON.parse(readFileSync(resolve(__dirname, '../../../config/seed/support-channel.global.json'), 'utf8')),
);
const address = (label: string) => `status-${label}-${RUN}@support.test`;

interface Listed {
  reference: string;
  title: string;
  status: string;
  changedAt: number;
}

describe('a request’s status: A-22, the sender’s S-34 and the median (task 239)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  let adminReader: DataSource;
  let support: SignedInOperator;
  let operations: SignedInOperator;
  let member: SignedInAccount;
  let stranger: SignedInAccount;

  const http = () => request(app.getHttpServer());
  const as = (operator: SignedInOperator, call: request.Test) => call.set(operator.cookie).set('origin', ADMIN_ORIGIN);
  const objectOf = <T>(response: request.Response): T => (response.body as { object: T }).object;
  const problemType = (response: request.Response): string => (response.body as { type: string }).type;

  /** Sends a request as a visitor, each from its own address so no sender's window is spent twice. */
  const sendAsVisitor = async (label: string, question: string): Promise<{ id: string; reference: string }> => {
    const sent = await http()
      .post('/api/v1/support/requests')
      .send({ topic: 'exports', question, replyLocale: 'ro', name: 'Ana Ceban', email: address(label) })
      .expect(201);
    return idOf(objectOf<{ reference: string }>(sent).reference);
  };

  const idOf = async (reference: string): Promise<{ id: string; reference: string }> => {
    const [row] = await owner.query<{ id: string }[]>(`SELECT id FROM identity.support_request WHERE reference = $1`, [
      reference,
    ]);
    return { id: row.id, reference };
  };

  const mark = (operator: SignedInOperator, id: string, status: string) =>
    as(operator, http().post(`/api/v1/admin/support-requests/${id}/status`)).send({ status });

  const stamps = async (id: string) =>
    (
      await owner.query<{ status: string; status_changed_at: Date | null; first_answered_at: Date | null }[]>(
        `SELECT status, status_changed_at, first_answered_at FROM identity.support_request WHERE id = $1`,
        [id],
      )
    )[0];

  const medianServed = async (): Promise<number | null> =>
    objectOf<{ medianReplyWorkingMinutes: number | null }>(await http().get('/api/v1/support/channel').expect(200))
      .medianReplyWorkingMinutes;

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-request-status-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-request-status-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-request-status-worker');
    adminReader = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-request-status-ro');

    support = await signInOperator({
      server: app.getHttpServer(),
      application,
      email: address('support-operator'),
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.SUPPORT],
    });
    operations = await signInOperator({
      server: app.getHttpServer(),
      application,
      email: address('operations-operator'),
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.OPERATIONS],
    });
    member = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('member') });
    stranger = await signInFreshAccount({ server: app.getHttpServer(), worker, email: address('stranger') });
  }, 60_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      const accounts = [member?.accountId, stranger?.accountId].filter((id): id is string => id !== undefined);
      const mine = `SELECT id FROM identity.support_request WHERE sender_email LIKE $1 OR account_id = ANY($2::uuid[])`;
      const scope = [`%-${RUN}@support.test`, accounts];
      await owner.query(
        `DELETE FROM audit.outbox_event WHERE idempotency_key IN
           (SELECT prefix || request.id FROM (${mine}) AS request
              CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/')) AS mail (prefix))`,
        scope,
      );
      await owner.query(`DELETE FROM identity.support_request WHERE id IN (${mine})`, scope);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE $1 OR attempt_key = ANY($2::text[])`, [
        `support-request:%${RUN}%`,
        accounts.map((id) => `support-request:${id}`),
      ]);
      await cleanupSignedInAccounts({ owner });
      await cleanupSignedInOperators({ owner });
    }
    await app?.close();
    for (const source of [owner, application, worker, adminReader]) if (source?.isInitialized) await source.destroy();
  });

  describe('the median reply time, in working minutes, shown from five (row (3))', () => {
    /** A working day of the seeded channel in the window, before today, so a reply on it is in the past. */
    const workingDayInWindow = (): string => {
      const today = calendarDateIn({ instant: new Date(), timezone: SUPPORT_TIMEZONE });
      for (let back = 1; back < 29; back += 1) {
        const day = calendarDaysBefore({ date: today, days: back });
        if (SEEDED_CHANNEL?.workingDays.includes(isoWeekday(day)) && !SEEDED_CHANNEL.holidays.includes(day)) return day;
      }
      throw new Error('The seeded channel works on no day of the last four weeks');
    };

    /**
     * Writes a request's sending and first answer as the owner — instants the route cannot backdate — each a Chișinău
     * wall-clock time on a day, placed by the zone's own offset that day. One statement, while the first answer is still
     * unwritten, since the trigger refuses its change after.
     */
    const answeredAt = async (
      id: string,
      input: { sentDay: string; sentAt: string; answeredDay: string; answeredAt: string },
    ) => {
      await owner.query(
        `UPDATE identity.support_request
            SET sent_at = ($2::date + $3::time) AT TIME ZONE $6,
                status = 'answered',
                status_changed_at = ($4::date + $5::time) AT TIME ZONE $6,
                first_answered_at = ($4::date + $5::time) AT TIME ZONE $6
          WHERE id = $1`,
        [id, input.sentDay, input.sentAt, input.answeredDay, input.answeredAt, SUPPORT_TIMEZONE],
      );
    };

    /** `HH:MM` past `time` by `minutes`, within one day. */
    const after = (time: string, minutes: number): string => {
      const [h, m] = time.split(':').map(Number);
      const total = h * 60 + m + minutes;
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    };

    it('is null below five answered requests, and their middle value from five', async () => {
      expect(SEEDED_CHANNEL).not.toBeNull();
      const day = workingDayInWindow();
      const opensAt = SEEDED_CHANNEL?.opensAt ?? '09:00';
      // Sent at opening and answered within three hours, inside one working day: the minutes are the gaps exactly.
      const gaps = [30, 150, 60, 120];
      for (const [i, gap] of gaps.entries()) {
        const { id } = await sendAsVisitor(`median-${i}`, `Întrebarea ${i}`);
        await answeredAt(id, { sentDay: day, sentAt: opensAt, answeredDay: day, answeredAt: after(opensAt, gap) });
      }
      expect(await medianServed()).toBeNull();

      const { id } = await sendAsVisitor('median-4', 'Întrebarea 4');
      await answeredAt(id, { sentDay: day, sentAt: opensAt, answeredDay: day, answeredAt: after(opensAt, 90) });
      expect(await medianServed()).toBe(90);
    });

    it('does not count the night: an answer the next working morning is the working minutes between', async () => {
      const opensAt = SEEDED_CHANNEL?.opensAt ?? '09:00';
      const closesAt = SEEDED_CHANNEL?.closesAt ?? '18:00';
      // The working day after the one found, which must itself be before today so the answer is in the past.
      const today = calendarDateIn({ instant: new Date(), timezone: SUPPORT_TIMEZONE });
      const isWorking = (day: string) =>
        SEEDED_CHANNEL?.workingDays.includes(isoWeekday(day)) === true && !SEEDED_CHANNEL.holidays.includes(day);
      let answeredDay = calendarDaysBefore({ date: today, days: 1 });
      while (!isWorking(answeredDay)) answeredDay = calendarDaysBefore({ date: answeredDay, days: 1 });
      let sentDay = calendarDaysBefore({ date: answeredDay, days: 1 });
      while (!isWorking(sentDay)) sentDay = calendarDaysBefore({ date: sentDay, days: 1 });

      // Sent two hours before closing, answered an hour after the next working day's opening: 180 working minutes,
      // where elapsed time would be at least fifteen hours.
      const [h, m] = closesAt.split(':').map(Number);
      const sentAt = `${String(h - 2).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      for (let i = 0; i < 6; i += 1) {
        const { id } = await sendAsVisitor(`night-${i}`, `Seara ${i}`);
        await answeredAt(id, { sentDay, sentAt, answeredDay, answeredAt: after(opensAt, 60) });
      }
      // Eleven in all: the five above (30 … 150) and six of 180 — the middle one, the sixth, is 180.
      expect(await medianServed()).toBe(180);
    });
  });

  it('lists requests on A-22 newest first, titled by the question’s first line, and filters by status', async () => {
    const older = await sendAsVisitor('list-older', 'Invoice needs our new IDNO\nWe changed it in March.');
    const newer = await sendAsVisitor('list-newer', `   \n${'Reopening the 2025 period, '.repeat(5)}`);

    const page = await as(support, http().get('/api/v1/admin/support-requests?onpage=100&status=open')).expect(200);
    const listed = (page.body as { objects: (Listed & { id: string; senderName: string; topic: string })[] }).objects;
    const mine = listed.filter((row) => row.id === older.id || row.id === newer.id);
    expect(mine.map((row) => row.reference)).toEqual([newer.reference, older.reference]);
    expect(mine[1]).toMatchObject({ title: 'Invoice needs our new IDNO', status: 'open', senderName: 'Ana Ceban', topic: 'exports' });
    expect([...mine[0].title]).toHaveLength(80);
    expect(mine[0].title.endsWith('…')).toBe(true);

    await mark(support, older.id, 'answered').expect(204);
    const answered = await as(support, http().get('/api/v1/admin/support-requests?onpage=100&status=answered')).expect(200);
    const answeredIds = (answered.body as { objects: { id: string }[] }).objects.map((row) => row.id);
    expect(answeredIds).toContain(older.id);
    expect(answeredIds).not.toContain(newer.id);

    // A status the route does not understand is dropped, so the page lists every request rather than refusing.
    const stale = await as(support, http().get('/api/v1/admin/support-requests?onpage=100&status=resolved')).expect(200);
    const all = stale.body as { total: number; unfiltered: number };
    expect(all.total).toBe(all.unfiltered);
  });

  it('marks any status from either other, keeps the first answer through later marks, and logs each change', async () => {
    const { id } = await sendAsVisitor('marks', 'Raportul nu se descarcă.');
    expect(await stamps(id)).toMatchObject({ status: 'open', status_changed_at: null, first_answered_at: null });

    await mark(support, id, 'answered').expect(204);
    const first = await stamps(id);
    expect(first.status).toBe('answered');
    expect(first.first_answered_at).not.toBeNull();
    expect(first.status_changed_at).not.toBeNull();

    // Back to *With us* when the sender writes again, then answered and closed: the first answer stands.
    await mark(support, id, 'open').expect(204);
    await mark(support, id, 'answered').expect(204);
    await mark(support, id, 'closed').expect(204);
    const last = await stamps(id);
    expect(last.status).toBe('closed');
    expect(last.first_answered_at?.getTime()).toBe(first.first_answered_at?.getTime());
    // Each mark moves it: three marks later it is past the first's, which it would equal if a mark left it alone.
    expect(last.status_changed_at?.getTime()).toBeGreaterThan(first.status_changed_at?.getTime() ?? Number.POSITIVE_INFINITY);

    const unchanged = await mark(support, id, 'closed').expect(409);
    expect(problemType(unchanged)).toBe(problemTypeUri(ProblemType.Conflict));
    const unknown = await mark(support, '0192f000-0000-7000-8000-00000000dead', 'closed').expect(404);
    expect(problemType(unknown)).toBe(problemTypeUri(ProblemType.NotFound));
    await mark(support, id, 'resolved').expect(400);

    const logged = await adminReader.query<{ action: string; actor_id: string }[]>(
      `SELECT action, actor_id FROM audit.system_audit_log WHERE target_id = $1 ORDER BY occurred_at`,
      [id],
    );
    // Four changes, four rows; the refused mark wrote none.
    expect(logged).toEqual(
      Array.from({ length: 4 }, () => ({ action: AUDIT_ACTION.ADMIN_SUPPORT_REQUEST_MARKED, actor_id: support.accountId })),
    );
  });

  it('is support’s: an operator without the permission is refused, and marks nothing', async () => {
    const { id } = await sendAsVisitor('permission', 'Cine răspunde?');
    await as(operations, http().get('/api/v1/admin/support-requests')).expect(403);
    await mark(operations, id, 'answered').expect(403);
    expect((await stamps(id)).status).toBe('open');
  });

  it('keeps the first answer and the rest of the row below the application', async () => {
    const { id } = await sendAsVisitor('database', 'Întrebare.');
    await mark(support, id, 'answered').expect(204);

    // The trigger, whoever writes — the owner included.
    await expect(
      owner.query(`UPDATE identity.support_request SET first_answered_at = now() + interval '1 hour' WHERE id = $1`, [id]),
    ).rejects.toThrow(/first answer is kept/u);
    // The grant: the application may write the three columns a mark writes, and nothing a sender sent.
    await expect(application.query(`UPDATE identity.support_request SET question = 'x' WHERE id = $1`, [id])).rejects.toThrow(
      /permission denied/u,
    );
    // A status outside the vocabulary, and answered with no first answer, are refused by the table.
    await expect(application.query(`UPDATE identity.support_request SET status = 'resolved' WHERE id = $1`, [id])).rejects.toThrow(
      /support_request_status_known/u,
    );
    const { id: fresh } = await sendAsVisitor('database-fresh', 'Alta.');
    await expect(
      application.query(`UPDATE identity.support_request SET status = 'answered' WHERE id = $1`, [fresh]),
    ).rejects.toThrow(/support_request_answered_dated/u);
  });

  it('lists a member’s own requests on S-34 with where each stands, and nobody else’s', async () => {
    const send = (question: string) =>
      http()
        .post('/api/v1/support/requests')
        .set(member.authorization)
        .send({ topic: 'billing', question, replyLocale: 'en' })
        .expect(201);
    const first = await idOf(objectOf<{ reference: string }>(await send('Invoice needs our new IDNO')).reference);
    const second = await idOf(objectOf<{ reference: string }>(await send('Ru translation missing')).reference);
    await mark(support, first.id, 'answered').expect(204);

    const read = await http().get('/api/v1/account/support-requests').set(member.authorization).expect(200);
    const listed = objectOf<{ total: number; requests: Listed[] }>(read);
    expect(listed.total).toBe(2);
    expect(listed.requests.map(({ reference, title, status }) => ({ reference, title, status }))).toEqual([
      { reference: second.reference, title: 'Ru translation missing', status: 'open' },
      { reference: first.reference, title: 'Invoice needs our new IDNO', status: 'answered' },
    ]);
    // The answered one moved when it was marked; the open one reads its sending.
    const [answered] = await owner.query<{ status_changed_at: Date }[]>(
      `SELECT status_changed_at FROM identity.support_request WHERE id = $1`,
      [first.id],
    );
    expect(listed.requests[1].changedAt).toBe(answered.status_changed_at.getTime());

    const theirs = await http().get('/api/v1/account/support-requests').set(stranger.authorization).expect(200);
    expect(objectOf<{ total: number; requests: Listed[] }>(theirs)).toEqual({ total: 0, requests: [] });
    await http().get('/api/v1/account/support-requests').expect(401);
  });
});
