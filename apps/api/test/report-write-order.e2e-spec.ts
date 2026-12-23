import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource, QueryRunner } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { REPORT_SCOPE } from '../src/modules/core/disclosure/models/report.model';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * A reporter's save and a change of the report it is saved to, arriving together (task 302; `architecture.md`
 * §12.5.6's task-302 row). A save is judged by the report as it reads it — which modules it carries, whether its period
 * is locked — so the report has to stay as read until the save commits, and a save that comes second has to read what
 * the change left.
 *
 * **Each case holds one side open and asks what the other does**, rather than racing two requests and hoping: a session
 * of the suite's own holds a row the first request needs, so that request is stopped after its read and before its
 * commit. Who waits on whom is read from PostgreSQL, never inferred from a pause of some length.
 */
const EMAIL = 'oa@report-write-order.test';
const CHISINAU = 'Europe/Chisinau';
/** Each case takes a year of its own, from the first the taxonomy in force is pinned for. */
const FIRST_YEAR = 2026;

const BASIS = 'BasisForPreparation';
const OPTION_A = 'vsme:OptionABasicModuleOnlyMember';
const OPTION_B = 'vsme:OptionBBasicModuleAndComprehensiveModuleMember';
/** One of B8's turnover inputs: an answer the reporter types that is not a disclosure (task 36.10). */
const INPUT = 'NumberOfEmployeesAtTheBeginningOfTheReportingPeriod';

/** What a request did while another transaction was open. */
const PROGRESS = { ANSWERED: 'answered', WAITING: 'waiting' } as const;
type Progress = (typeof PROGRESS)[keyof typeof PROGRESS];

describe('a save and a change of its report, at once (task 302)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let administrator: SignedInAccount;
  let organizationId: string;
  let periodId: string;
  let reportId: string;
  let entityId: string;
  let year = FIRST_YEAR;
  let holder: QueryRunner;

  const http = () => request(app.getHttpServer());

  const created = async (collection: string, body: Record<string, unknown>): Promise<string> => {
    const response = await http().post(`/api/v1/${collection}`).set(administrator.authorization).send(body).expect(201);
    return (response.body as { object: { id: string } }).object.id;
  };

  /** What opening B1 saves on a Basic report (task 36.2). */
  const saveBasis = () =>
    http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(administrator.authorization)
      .send({ values: [{ elementKey: BASIS, valueText: OPTION_A, state: 'ok' }] })
      .then((response) => response);
  const saveInput = () =>
    http()
      .put(`/api/v1/reports/${reportId}/derivation-inputs`)
      .set(administrator.authorization)
      .send({ values: [{ inputKey: INPUT, valueNumeric: '40' }] })
      .then((response) => response);
  const addComprehensive = () =>
    http()
      .patch(`/api/v1/reports/${reportId}`)
      .set(administrator.authorization)
      .send({ scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE })
      .then((response) => response);
  const lockPeriod = () =>
    http().post(`/api/v1/periods/${periodId}/lock`).set(administrator.authorization).then((response) => response);

  const storedBasis = async (): Promise<string | null> => {
    const rows = await asOrganization(owner, organizationId, (run) =>
      run(`SELECT value_text FROM core.report_disclosure_value WHERE report_id = $1 AND element_key = $2`, [reportId, BASIS]),
    );
    return (rows as { value_text: string }[])[0]?.value_text ?? null;
  };

  const processOf = async (runner: QueryRunner): Promise<number> => {
    const [{ pid }] = (await runner.query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
    return pid;
  };

  /** The session waiting on `pid`, as PostgreSQL names it; none within the time a request takes is null. */
  const waiterOn = async (pid: number): Promise<number | null> => {
    const rows = await owner.query<{ pid: number }[]>(
      `SELECT pid FROM pg_locks WHERE NOT granted AND $1 = ANY (pg_blocking_pids(pid)) LIMIT 1`,
      [pid],
    );
    return rows[0]?.pid ?? null;
  };
  const awaitWaiterOn = async (pid: number): Promise<number> => {
    for (let attempt = 0; attempt < 250; attempt += 1) {
      const waiter = await waiterOn(pid);
      if (waiter !== null) return waiter;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`No session came to wait on ${pid}.`);
  };

  /** Whether `answer` came while `pid`'s transaction was open, or something is waiting on that transaction instead. */
  const progressOf = async (input: { readonly answer: Promise<unknown>; readonly pid: number }): Promise<Progress> => {
    let answered = false;
    const mark = () => {
      answered = true;
    };
    void input.answer.then(mark, mark);
    for (let attempt = 0; attempt < 250; attempt += 1) {
      if (answered) return PROGRESS.ANSWERED;
      if ((await waiterOn(input.pid)) !== null) return PROGRESS.WAITING;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('The request neither answered nor waited.');
  };

  /**
   * A save stopped between its read of the report and its commit: the suite's own transaction holds the row it is about
   * to write. Answers the request and the session serving it.
   */
  const stoppedSave = async <T>(input: {
    readonly hold: (runner: QueryRunner) => Promise<unknown>;
    readonly save: () => Promise<T>;
  }): Promise<{ readonly saved: Promise<T>; readonly pid: number }> => {
    await input.hold(holder);
    const saved = input.save();
    return { saved, pid: await awaitWaiterOn(await processOf(holder)) };
  };
  const holdBasis = (runner: QueryRunner) =>
    runner.query(
      `INSERT INTO core.report_disclosure_value (report_id, organization_id, element_key, value_text, state)
       VALUES ($1, $2, $3, $4, 'ok')`,
      [reportId, organizationId, BASIS, OPTION_A],
    );
  const holdInput = (runner: QueryRunner) =>
    runner.query(
      `INSERT INTO core.report_derivation_input (report_id, organization_id, input_key, value_numeric) VALUES ($1, $2, $3, 1)`,
      [reportId, organizationId, INPUT],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-write-order-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-write-order-worker');
    await owner.query(`DELETE FROM identity.account WHERE email = $1`, [EMAIL]);
    administrator = await signInFreshAccount({ server: app.getHttpServer(), worker, email: EMAIL });
    organizationId = await created('organizations', { name: 'Ordinea SRL', countryCode: 'MD' });
    const entities = await http().get('/api/v1/entities').set(administrator.authorization).expect(200);
    entityId = (entities.body as { objects: { id: string }[] }).objects[0].id;
  }, 180_000);

  beforeEach(async () => {
    periodId = await created('periods', {
      reportingEntityId: entityId,
      fiscalYear: year,
      periodStart: { date: `${year}-01-01`, timezone: CHISINAU },
      periodEnd: { date: `${year}-12-31`, timezone: CHISINAU },
    });
    year += 1;
    reportId = await created('reports', { reportingPeriodId: periodId });
    holder = owner.createQueryRunner();
    await holder.connect();
    await holder.startTransaction();
    await holder.query(`SELECT set_config('app.current_org', $1, true)`, [organizationId]);
  });

  afterEach(async () => {
    if (holder.isTransactionActive) await holder.rollbackTransaction();
    await holder.release();
  });

  afterAll(async () => {
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [organizationId] });
    await cleanupSignedInAccounts({ owner });
    await asOrganization(owner, organizationId, (run) =>
      run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]),
    );
    await owner.query(`DELETE FROM identity.account WHERE email = $1`, [EMAIL]);
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  it('adds the module after the answer being saved, and the basis states the modules the report ends with', async () => {
    const { saved, pid } = await stoppedSave({ hold: holdBasis, save: saveBasis });

    const changed = addComprehensive();
    const progress = await progressOf({ answer: changed, pid });
    await holder.rollbackTransaction();

    expect((await saved).status).toBe(200);
    expect((await changed).status).toBe(200);
    expect(await storedBasis()).toBe(OPTION_B);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('judges an answer by the modules a change under way leaves, and stores nothing they refuse', async () => {
    await holder.query(`UPDATE core.report SET scope = $2 WHERE id = $1`, [reportId, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE]);
    const saved = saveBasis();
    const progress = await progressOf({ answer: saved, pid: await processOf(holder) });
    await holder.commitTransaction();

    expect((await saved).status).toBe(409);
    expect(await storedBasis()).toBeNull();
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it.each([
    { what: 'an answer', hold: holdBasis, save: () => saveBasis() },
    { what: 'an input of a derived figure', hold: holdInput, save: () => saveInput() },
  ])('locks the period after $what being saved, so nothing reaches a locked report (FR-22)', async ({ hold, save }) => {
    const { saved, pid } = await stoppedSave<{ status: number }>({ hold, save });

    const locked = lockPeriod();
    const progress = await progressOf({ answer: locked, pid });
    await holder.rollbackTransaction();

    expect((await saved).status).toBe(200);
    expect((await locked).status).toBe(200);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('lets two people save to one report at once, neither waiting for the other', async () => {
    const { saved: first, pid } = await stoppedSave({ hold: holdBasis, save: saveBasis });

    const second = saveInput();
    const progress = await progressOf({ answer: second, pid });
    await holder.rollbackTransaction();

    expect((await first).status).toBe(200);
    expect((await second).status).toBe(200);
    expect(progress).toBe(PROGRESS.ANSWERED);
  });
});
