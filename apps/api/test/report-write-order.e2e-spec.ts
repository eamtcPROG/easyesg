import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource, QueryRunner } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { REPORT_SCOPE, type ReportScope } from '../src/modules/core/disclosure/models/report.model';
import { METERED_ACTION, meteringEventKey } from '../src/contracts/metering.port';
import { METERING_LOCK_NAMESPACE } from '../src/infrastructure/persistence/platform/metering-stream.repository';
import {
  asOrganization,
  connectAs,
  deleteMonitorEventsOf,
  deleteNoticeWithdrawalsOf,
  grantedRelationship,
} from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * A write judged by a report and a change of that report, arriving together (tasks 302 … 304; `architecture.md`
 * §12.5.6's rows of those tasks). A save, a calculator's line and a report's naming for a monitor are each judged by the
 * report as they read it — which modules it carries, which year, whether its period is locked or its company archived —
 * so all of that has to stay as read until the write commits, and a write that comes second has to read what the change
 * left. A new report, a new period and an edit of the company's record are judged by the archive alike.
 *
 * **Each case holds one side open and asks what the other does**, rather than racing two requests and hoping: a session
 * of the suite's own holds something the first request needs late, so that request is stopped after its read and before
 * its commit. **What it holds is never the report**, or the second request would be waiting on the suite and prove
 * nothing. Who waits on whom is read from PostgreSQL, never inferred from a pause of some length.
 */
const EMAIL = 'oa@report-write-order.test';
const CHISINAU = 'Europe/Chisinau';
/** The one year the seeded factor set covers, kept for the case that writes an invoice line. */
const FACTORS_YEAR = 2026;

const BASIS = 'BasisForPreparation';
const OPTION_A = 'vsme:OptionABasicModuleOnlyMember';
const OPTION_B = 'vsme:OptionBBasicModuleAndComprehensiveModuleMember';
/** One of B8's turnover inputs: an answer the reporter types that is not a disclosure (task 36.10). */
const TURNOVER = { inputKey: 'NumberOfEmployeesAtTheBeginningOfTheReportingPeriod', valueNumeric: '40' };
/** A yes or no that C8 alone asks. */
const COMPREHENSIVE_INPUT = 'OnePercentOrMoreOfRevenuesFromHardCoalAndLignite';

const SCOPE_1 = 'GrossScope1GreenhouseGasEmissions';
const GAS = { siteOrdinal: 0, sourceKey: 'natural_gas', quantity: '500', unitCode: 'm3' };

const ENTITY_ARCHIVED = 'https://easyesg.md/problems/entity-archived';
const RENAMED = 'Ordinea Redenumită SRL';

/** What a request did while another transaction was open. */
const PROGRESS = { ANSWERED: 'answered', WAITING: 'waiting' } as const;
type Progress = (typeof PROGRESS)[keyof typeof PROGRESS];

describe('a write and a change of the report it is judged by, at once (tasks 302 … 304)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let administrator: SignedInAccount;
  let organizationId: string;
  let monitorId: string;
  let relationshipId: string;
  /** A report no case is about, which a holding session may write to. */
  let elsewhere: string;
  let periodId: string;
  let reportId: string;
  let entityId: string;
  /** Each case takes a year of its own, after the one kept above. */
  let year = FACTORS_YEAR;
  let holder: QueryRunner;

  const http = () => request(app.getHttpServer());

  const created = async (collection: string, body: Record<string, unknown>): Promise<string> => {
    const response = await http().post(`/api/v1/${collection}`).set(administrator.authorization).send(body).expect(201);
    return (response.body as { object: { id: string } }).object.id;
  };

  const periodOf = (fiscalYear: number) => ({
    reportingEntityId: entityId,
    fiscalYear,
    periodStart: { date: `${fiscalYear}-01-01`, timezone: CHISINAU },
    periodEnd: { date: `${fiscalYear}-12-31`, timezone: CHISINAU },
  });
  /** A year's period and its report, Basic. */
  const openReport = async (fiscalYear: number): Promise<{ readonly periodId: string; readonly reportId: string }> => {
    const period = await created('periods', periodOf(fiscalYear));
    return { periodId: period, reportId: await created('reports', { reportingPeriodId: period }) };
  };
  const post = (collection: string, body: Record<string, unknown>) =>
    http().post(`/api/v1/${collection}`).set(administrator.authorization).send(body).then((response) => response);

  /** What opening B1 saves on a Basic report (task 36.2). */
  const saveBasis = () =>
    http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(administrator.authorization)
      .send({ values: [{ elementKey: BASIS, valueText: OPTION_A, state: 'ok' }] })
      .then((response) => response);
  const saveInput = (input: { readonly inputKey: string; readonly valueNumeric: string }) =>
    http()
      .put(`/api/v1/reports/${reportId}/derivation-inputs`)
      .set(administrator.authorization)
      .send({ values: [input] })
      .then((response) => response);
  const changeScope = (scope: ReportScope) =>
    http()
      .patch(`/api/v1/reports/${reportId}`)
      .set(administrator.authorization)
      .send({ scope })
      .then((response) => response);
  const addComprehensive = () => changeScope(REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);
  const removeComprehensive = () => changeScope(REPORT_SCOPE.BASIC);
  const lockPeriod = () =>
    http().post(`/api/v1/periods/${periodId}/lock`).set(administrator.authorization).then((response) => response);

  const deleteReport = () =>
    http().delete(`/api/v1/reports/${reportId}`).set(administrator.authorization).then((response) => response);
  const renameEntity = () =>
    http()
      .patch(`/api/v1/entities/${entityId}`)
      .set(administrator.authorization)
      .send({ name: RENAMED })
      .then((response) => response);
  const archiveEntity = () => post(`entities/${entityId}/archive`, {});

  const calculator = () => `/api/v1/reports/${reportId}/calculator`;
  const putLine = (lineId: string) =>
    http()
      .put(`${calculator()}/sources/${lineId}`)
      .set(administrator.authorization)
      .send(GAS)
      .then((response) => response);
  const replaceFigure = () =>
    http()
      .put(`${calculator()}/figures/${SCOPE_1}/override`)
      .set(administrator.authorization)
      .send({ valueNumeric: '1.75', explanation: 'The accountant’s figure' })
      .then((response) => response);

  const nameReport = (requestId: string) =>
    http()
      .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
      .set(administrator.authorization)
      .send({ reportId })
      .then((response) => response);
  /** The monitor's request for the case's year, both modules asked. */
  const askedFor = async (fiscalYear: number): Promise<string> => {
    const rows = await asOrganization(owner, monitorId, (statement) =>
      statement(
        `INSERT INTO core.monitor_report_request
           (organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz)
         VALUES ($1, $2, $3, $4, $5, '2045-06-30', $6) RETURNING id`,
        [monitorId, relationshipId, organizationId, fiscalYear, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, CHISINAU],
      ),
    );
    return (rows as { id: string }[])[0].id;
  };
  const namedIn = async (requestId: string): Promise<string | null> => {
    const rows = await asOrganization(owner, monitorId, (statement) =>
      statement(`SELECT named_report_id FROM core.monitor_report_request WHERE id = $1`, [requestId]),
    );
    return (rows as { named_report_id: string | null }[])[0].named_report_id;
  };

  const storedBasis = async (): Promise<string | null> => {
    const rows = await asOrganization(owner, organizationId, (statement) =>
      statement(`SELECT value_text FROM core.report_disclosure_value WHERE report_id = $1 AND element_key = $2`, [reportId, BASIS]),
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
   * A write stopped between its read of the report and its commit: the suite's own transaction holds what it needs next.
   * Answers the request and the session serving it.
   */
  const stoppedSave = async <T>(input: {
    readonly hold: (runner: QueryRunner) => Promise<unknown>;
    readonly save: () => Promise<T>;
  }): Promise<{ readonly saved: Promise<T>; readonly pid: number }> => {
    await input.hold(holder);
    const saved = input.save();
    return { saved, pid: await awaitWaiterOn(await processOf(holder)) };
  };

  /** The report's first save counted once (task 62.1), under a lock both of S-07's writes take after storing. */
  const holdFirstSave = (runner: QueryRunner) =>
    runner.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `${METERING_LOCK_NAMESPACE}:${meteringEventKey({ action: METERED_ACTION.FIRST_VALUE_SAVED, subjectId: reportId })}`,
    ]);
  /** An answer already stored, which the write is about to replace. */
  const holdAnswer = (elementKey: string) => (runner: QueryRunner) =>
    runner.query(`SELECT 1 FROM core.report_disclosure_value WHERE report_id = $1 AND element_key = $2 FOR UPDATE`, [
      reportId,
      elementKey,
    ]);
  /** The line's own id, taken by another report of the organization: a line's key is the organization's. */
  const holdLineId = (lineId: string) => (runner: QueryRunner) =>
    runner.query(
      `INSERT INTO core.calc_source (id, organization_id, report_id, site_ordinal, source_key, quantity, unit_code)
       VALUES ($1, $2, $3, 0, 'natural_gas', 1, 'm3')`,
      [lineId, organizationId, elsewhere],
    );

  /** A report of the period, by the suite's session: a period holds one, so another waits to learn whether it does. */
  const holdReportOf = (period: () => string) => (runner: QueryRunner) =>
    runner.query(
      `INSERT INTO core.report (organization_id, reporting_period_id, scope, template_version, taxonomy_version)
       SELECT organization_id, id, 'basic', template_version, taxonomy_version
         FROM core.reporting_period WHERE id = $1`,
      [period()],
    );
  /** The case's report, named for a monitor's request: what a deletion un-names once it has judged the report. */
  const nameForMonitor = async (): Promise<void> => {
    expect((await addComprehensive()).status).toBe(200);
    expect((await nameReport(await askedFor(FACTORS_YEAR))).status).toBe(200);
  };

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
    year += 1;
    elsewhere = (await openReport(year)).reportId;

    monitorId = randomUUID();
    await asOrganization(owner, monitorId, async (statement) => {
      await statement(`INSERT INTO core.organization (id, name, country_code, type) VALUES ($1, $2, 'MD', 'monitor')`, [
        monitorId,
        'Banca Ordinii SA',
      ]);
      relationshipId = await grantedRelationship(
        {
          bind: async (side) => {
            await statement(`SELECT set_config('app.current_org', $1, true)`, [side.organizationId]);
          },
          run: statement,
        },
        { ownerId: monitorId, clientId: organizationId, organizationType: 'monitor' },
      );
    });
  }, 180_000);

  beforeEach(async () => {
    year += 1;
    ({ periodId, reportId } = await openReport(year));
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
    for (const id of [organizationId, monitorId]) {
      await asOrganization(owner, id, (statement) => statement(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    // A naming's notice is filed under the company that named, the copy's under the monitor.
    await deleteMonitorEventsOf({ owner, organizationIds: [organizationId, monitorId] });
    await owner.query(`DELETE FROM identity.account WHERE email = $1`, [EMAIL]);
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  it('adds the module after the answer being saved, and the basis states the modules the report ends with', async () => {
    const { saved, pid } = await stoppedSave({ hold: holdFirstSave, save: saveBasis });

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

  it('judges an input by the modules a change under way leaves too, and stores none they do not ask', async () => {
    expect((await addComprehensive()).status).toBe(200);
    await holder.query(`UPDATE core.report SET scope = $2 WHERE id = $1`, [reportId, REPORT_SCOPE.BASIC]);
    const saved = saveInput({ inputKey: COMPREHENSIVE_INPUT, valueNumeric: '1' });
    const progress = await progressOf({ answer: saved, pid: await processOf(holder) });
    await holder.commitTransaction();

    expect((await saved).status).toBe(409);
    const stored = await asOrganization(owner, organizationId, (statement) =>
      statement(`SELECT input_key FROM core.report_derivation_input WHERE report_id = $1`, [reportId]),
    );
    expect(stored).toEqual([]);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it.each([
    { what: 'an answer', save: () => saveBasis() },
    { what: 'an input of a derived figure', save: () => saveInput(TURNOVER) },
  ])('locks the period after $what being saved, so nothing reaches a locked report (FR-22)', async ({ save }) => {
    const { saved, pid } = await stoppedSave<{ status: number }>({ hold: holdFirstSave, save });

    const locked = lockPeriod();
    const progress = await progressOf({ answer: locked, pid });
    await holder.rollbackTransaction();

    expect((await saved).status).toBe(200);
    expect((await locked).status).toBe(200);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('locks the period after a new line being saved, so no invoice reaches a locked report (FR-22)', async () => {
    ({ periodId, reportId } = await openReport(FACTORS_YEAR));
    // A line belongs to one of B1's sites, so B1 lists one.
    await http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(administrator.authorization)
      .send({ values: [{ elementKey: 'CityOfSite', ordinal: 0, valueText: 'Cahul', state: 'ok' }] })
      .expect(200);
    const lineId = randomUUID();
    const { saved, pid } = await stoppedSave({ hold: holdLineId(lineId), save: () => putLine(lineId) });

    const locked = lockPeriod();
    const progress = await progressOf({ answer: locked, pid });
    await holder.rollbackTransaction();

    expect((await saved).status).toBe(200);
    expect((await locked).status).toBe(200);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('locks the period after a computed figure being replaced (FR-22)', async () => {
    // As a run stores it: only a figure the calculator worked out can be replaced (UC-34).
    await asOrganization(owner, organizationId, (statement) =>
      statement(
        `INSERT INTO core.report_disclosure_value (report_id, organization_id, element_key, value_numeric, state, origin)
         VALUES ($1, $2, $3, 2, 'ok', 'calculated')`,
        [reportId, organizationId, SCOPE_1],
      ),
    );
    const { saved, pid } = await stoppedSave({ hold: holdAnswer(SCOPE_1), save: replaceFigure });

    const locked = lockPeriod();
    const progress = await progressOf({ answer: locked, pid });
    await holder.rollbackTransaction();

    expect((await saved).ok).toBe(true);
    expect((await locked).status).toBe(200);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('locks the period after a calculation being recorded (FR-22)', async () => {
    // Written by the suite's session and never committed: a report a run rests on cannot be deleted (OQ-20).
    await holder.query(
      `INSERT INTO core.calc_run (organization_id, report_id, factor_set_country, factor_set_revision)
       VALUES ($1, $2, 'md', 1)`,
      [organizationId, reportId],
    );

    const locked = lockPeriod();
    const progress = await progressOf({ answer: locked, pid: await processOf(holder) });
    await holder.rollbackTransaction();

    expect((await locked).status).toBe(200);
    expect(progress).toBe(PROGRESS.WAITING);
  });

  it('lets two people save to one report at once, neither waiting for the other', async () => {
    expect((await saveBasis()).status).toBe(200);
    const { saved: first, pid } = await stoppedSave({ hold: holdAnswer(BASIS), save: saveBasis });

    const second = saveInput(TURNOVER);
    const progress = await progressOf({ answer: second, pid });
    await holder.rollbackTransaction();

    expect((await first).status).toBe(200);
    expect((await second).status).toBe(200);
    expect(progress).toBe(PROGRESS.ANSWERED);
  });

  describe('a report named for a monitor’s request (FR-222)', () => {
    let requestId: string;

    beforeEach(async () => {
      expect((await addComprehensive()).status).toBe(200);
      requestId = await askedFor(year);
    });

    it.each([
      {
        what: 'its modules',
        change: () => holder.query(`UPDATE core.report SET scope = $2 WHERE id = $1`, [reportId, REPORT_SCOPE.BASIC]),
      },
      {
        what: 'its year',
        change: () => holder.query(`UPDATE core.reporting_period SET fiscal_year = 2099 WHERE id = $1`, [periodId]),
      },
    ])('is judged by what a change of $what under way leaves, and is not named', async ({ change }) => {
      await change();
      const named = nameReport(requestId);
      const progress = await progressOf({ answer: named, pid: await processOf(holder) });
      await holder.commitTransaction();

      expect((await named).status).toBe(409);
      expect(await namedIn(requestId)).toBeNull();
      expect(progress).toBe(PROGRESS.WAITING);
    });

    it('is held after its period, the order the period’s lock takes the two in', async () => {
      await holder.query(`SELECT 1 FROM core.reporting_period WHERE id = $1 FOR UPDATE`, [periodId]);
      const named = nameReport(requestId);
      await awaitWaiterOn(await processOf(holder));

      // Free still: a naming holding it here would wait on a lock that waits on the naming.
      const report: unknown = await holder.query(`SELECT 1 FROM core.report WHERE id = $1 FOR UPDATE NOWAIT`, [
        reportId,
      ]);
      await holder.rollbackTransaction();

      expect(report).toHaveLength(1);
      expect((await named).status).toBe(200);
    });

    it('stays as it was judged until the naming is stored, and a change after it un-names it', async () => {
      const { saved: named, pid } = await stoppedSave({
        hold: (runner) => runner.query(`SELECT 1 FROM core.monitor_report_request WHERE id = $1 FOR UPDATE`, [requestId]),
        save: () => nameReport(requestId),
      });

      const lowered = removeComprehensive();
      const progress = await progressOf({ answer: lowered, pid });
      await holder.rollbackTransaction();

      expect((await named).status).toBe(200);
      expect((await lowered).status).toBe(200);
      expect(await namedIn(requestId)).toBeNull();
      expect(progress).toBe(PROGRESS.WAITING);
    });
  });

  describe('a report opened as its period is locked (FR-22)', () => {
    let emptyPeriodId: string;

    beforeEach(async () => {
      year += 1;
      emptyPeriodId = await created('periods', periodOf(year));
    });

    it('is refused where the lock came first, and none is left open inside it', async () => {
      await holder.query(`UPDATE core.reporting_period SET locked_at = now() WHERE id = $1`, [emptyPeriodId]);
      const opened = post('reports', { reportingPeriodId: emptyPeriodId });
      const progress = await progressOf({ answer: opened, pid: await processOf(holder) });
      await holder.commitTransaction();

      expect((await opened).status).toBe(409);
      expect(progress).toBe(PROGRESS.WAITING);
    });

    it('is locked with its period where it came first', async () => {
      const { saved: opened, pid } = await stoppedSave({
        hold: holdReportOf(() => emptyPeriodId),
        save: () => post('reports', { reportingPeriodId: emptyPeriodId }),
      });

      periodId = emptyPeriodId;
      const locked = lockPeriod();
      const progress = await progressOf({ answer: locked, pid });
      await holder.rollbackTransaction();

      const response = await opened;
      expect(response.status).toBe(201);
      expect((await locked).status).toBe(200);
      const read = await http()
        .get(`/api/v1/reports/${(response.body as { object: { id: string } }).object.id}`)
        .set(administrator.authorization)
        .expect(200);
      expect((read.body as { object: { locked: boolean } }).object.locked).toBe(true);
      expect(progress).toBe(PROGRESS.WAITING);
    });
  });

  describe('a company being archived (FR-20)', () => {
    let shared: string;
    let emptyPeriodId: string;

    /** An archive is not undone, so each case has a company of its own. */
    beforeEach(async () => {
      shared = entityId;
      const name = `Filiala ${randomUUID().slice(0, 8)}`;
      entityId = await created('entities', { name, legalForm: 'srl', naceCodes: [] });
      ({ periodId, reportId } = await openReport(FACTORS_YEAR));
      emptyPeriodId = await created('periods', periodOf(FACTORS_YEAR + 1));
    });

    afterEach(() => {
      entityId = shared;
    });

    it.each([
      { what: 'an answer', write: () => saveBasis() },
      { what: 'an input of a derived figure', write: () => saveInput(TURNOVER) },
      { what: 'a change of its report’s modules', write: () => addComprehensive() },
      { what: 'the deletion of its report', write: () => deleteReport() },
      { what: 'a new report', write: () => post('reports', { reportingPeriodId: emptyPeriodId }) },
      { what: 'a new period', write: () => post('periods', periodOf(FACTORS_YEAR + 2)) },
      { what: 'an edit of its own record', write: () => renameEntity() },
      { what: 'a second archive', write: () => archiveEntity() },
    ])('refuses $what that comes while the archive is under way', async ({ write }) => {
      await holder.query(`UPDATE core.reporting_entity SET status = 'archived', archived_at = now() WHERE id = $1`, [
        entityId,
      ]);
      const written = write();
      const progress = await progressOf({ answer: written, pid: await processOf(holder) });
      await holder.commitTransaction();

      const response = await written;
      expect([response.status, (response.body as { type?: string }).type]).toEqual([409, ENTITY_ARCHIVED]);
      expect(progress).toBe(PROGRESS.WAITING);
    });

    it.each([
      { what: 'an answer', hold: holdFirstSave, write: () => saveBasis() },
      {
        what: 'a change of its report’s modules',
        before: () => saveBasis(),
        hold: holdAnswer(BASIS),
        write: () => addComprehensive(),
      },
      {
        what: 'the deletion of its report',
        before: () => nameForMonitor(),
        hold: (runner: QueryRunner) =>
          runner.query(`SELECT 1 FROM core.monitor_report_request WHERE named_report_id = $1 FOR UPDATE`, [reportId]),
        write: () => deleteReport(),
      },
      {
        what: 'a new report',
        hold: holdReportOf(() => emptyPeriodId),
        write: () => post('reports', { reportingPeriodId: emptyPeriodId }),
      },
    ])('is archived after $what under way', async ({ before, hold, write }) => {
      await before?.();
      const { saved, pid } = await stoppedSave<{ ok: boolean; status: number }>({ hold, save: write });

      const archived = archiveEntity();
      const progress = await progressOf({ answer: archived, pid });
      await holder.rollbackTransaction();

      expect((await saved).ok).toBe(true);
      expect((await archived).status).toBe(204);
      expect(progress).toBe(PROGRESS.WAITING);
    });

    it('lets its own record be edited while an answer is being saved, neither waiting for the other', async () => {
      const { saved, pid } = await stoppedSave({ hold: holdFirstSave, save: saveBasis });

      const renamed = renameEntity();
      const progress = await progressOf({ answer: renamed, pid });
      await holder.rollbackTransaction();

      expect((await saved).status).toBe(200);
      expect((await renamed).status).toBe(200);
      expect(progress).toBe(PROGRESS.ANSWERED);
    });
  });
});
