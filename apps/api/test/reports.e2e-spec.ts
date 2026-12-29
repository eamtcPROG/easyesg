import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import {
  REPORT_SCOPE,
  REPORT_STATUS,
} from '../src/modules/core/disclosure/models/report.model';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '../src/modules/core/entity/interfaces/reporting-entity-store.interface';
import { DisclosureModule } from '../src/modules/core/disclosure/disclosure.module';
import { ReportAlreadyExistsError } from '../src/modules/core/disclosure/errors/report.errors';
import { REPORT_STORE, type ReportStore } from '../src/modules/core/disclosure/interfaces/report-store.interface';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import {
  cleanupSignedInAccounts,
  signInFreshAccount,
  type SignedInAccount,
} from './support/signed-in-account';

/**
 * UC-17 and UC-18 end to end — the report and DR-4's pin (task 31.3).
 *
 * **Most of this suite exists because a fake could not make the claim.** The pin is copied inside an
 * `INSERT ... SELECT`, one report per period is a unique constraint, the lock reaches the report
 * through a trigger and through the period's own transaction, and — the deliverable's own
 * sentence — *nothing but an explicit migration moves the pin* is a **privilege**, which is
 * unobservable from any code running as the application. The use-case spec asserts the rules that
 * are the application's; these are the ones that are not.
 */

const ORG = '01930000-0000-7000-8000-0000000000e1';

const EMAILS = {
  admin: 'oa@reports.test',
  editor: 'rc@reports.test',
};

const CHISINAU = 'Europe/Chisinau';

/** The adoption task 33.1's `reporting-taxonomy.vsme.json` registers. */
const REGISTERED_VERSION = '2026-05-01';
/** EFRAG's template release the same adoption pins (task 45.3): a pin of its own, beside the taxonomy's. */
const REGISTERED_TEMPLATE = '1.3.0';
/**
 * A version this platform adopted earlier and has since moved past. Task 33.3 registers a second
 * version in staging deliberately; until it does, this suite manufactures the state as the schema
 * owner, because a report pinned to a *superseded* version is the only fixture that can tell
 * "copied from the period" apart from "resolved from the registry" — the two agree everywhere else.
 */
const SUPERSEDED_VERSION = '2025-11-30';

describe('reports (UC-17, UC-18)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let admin: SignedInAccount;
  let editor: SignedInAccount;
  let entityId: string;

  const http = () => request(app.getHttpServer());

  interface ReportBody {
    id: string;
    reportingPeriodId: string;
    scope: string;
    status: string;
    templateVersion: string;
    taxonomyVersion: string;
    createdAt: number;
    updatedAt: number;
    lastActivityAt: number;
    /** The list's alone (task 275.4). */
    resumeModule?: string | null;
    subject: {
      reportingEntityId: string;
      entityName: string;
      fiscalYear: number;
      periodStart: { date: string; timezone: string };
      periodEnd: { date: string; timezone: string };
      dueDate: { date: string; timezone: string } | null;
    };
  }

  /** The success envelope, read once rather than cast at twenty call sites. */
  const objectOf = (body: unknown): ReportBody => (body as { object: ReportBody }).object;
  const objectsOf = (body: unknown): ReportBody[] => (body as { objects: ReportBody[] }).objects;
  const problemOf = (body: unknown): string => (body as { type: string }).type;

  /** A period for the given year, opened by the administrator, returning its id. */
  const openPeriod = async (year: number): Promise<string> => {
    const response = await http()
      .post('/api/v1/periods')
      .set(admin.authorization)
      .send({
        reportingEntityId: entityId,
        fiscalYear: year,
        periodStart: { date: `${year}-01-01`, timezone: CHISINAU },
        periodEnd: { date: `${year}-12-31`, timezone: CHISINAU },
      })
      .expect(201);
    return (response.body as { object: { id: string } }).object.id;
  };

  const createReport = (periodId: string, scope?: string) =>
    http()
      .post('/api/v1/reports')
      .set(editor.authorization)
      .send(scope === undefined ? { reportingPeriodId: periodId } : { reportingPeriodId: periodId, scope });

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-reports-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-reports-worker');
    // The tier's own role, which is the only one that can prove what the tier cannot do.
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-reports-app');

    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await asOrganization(owner, ORG, (run) =>
      run(`DELETE FROM core.organization WHERE id = $1`, [ORG]),
    );
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Lina SRL', 'MD')`, [
        ORG,
      ]),
    );

    const server = app.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [editor, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, ORG, (run) =>
        run(
          `INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`,
          [account.accountId, ORG, role],
        ),
      );
    }

    const entity = await http()
      .post('/api/v1/entities')
      .set(admin.authorization)
      .send({
        name: 'Brutăria Lina',
        legalForm: 'srl',
        naceCodes: ['10.71'],
        sites: [{ name: 'Fabrica Chișinău', locality: 'Chișinău', countryCode: 'MD' }],
      })
      .expect(201);
    entityId = (entity.body as { object: { id: string } }).object.id;
  }, 180_000);

  afterAll(async () => {
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await asOrganization(owner, ORG, (run) =>
      run(`DELETE FROM core.organization WHERE id = $1`, [ORG]),
    );
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [
      Object.values(EMAILS),
    ]);
    await app?.close();
    for (const source of [owner, worker, application]) {
      if (source?.isInitialized) await source.destroy();
    }
  });

  /**
   * Reports cascade from their period, so removing the periods removes them. Every test opens its
   * own years, and the exclusion constraint on periods is global to the entity.
   */
  beforeEach(async () => {
    await asOrganization(owner, ORG, (run) =>
      run(`DELETE FROM core.reporting_period WHERE organization_id = $1`, [ORG]),
    );
  });

  describe('creating a report (UC-18)', () => {
    it('is created open and Basic, carrying the period’s pinned versions', async () => {
      const periodId = await openPeriod(2026);

      const report = objectOf((await createReport(periodId).expect(201)).body);

      expect(report).toMatchObject({
        reportingPeriodId: periodId,
        scope: REPORT_SCOPE.BASIC,
        status: REPORT_STATUS.OPEN,
        templateVersion: REGISTERED_TEMPLATE,
        taxonomyVersion: REGISTERED_VERSION,
      });
    });

    /**
     * Task 32.2's projection. S-06's purpose is *"find the entity/period combination to work on"*,
     * and before this the row answered `reportingPeriodId` alone — a list of identifiers. The join
     * is what makes it a screen, so this is what fails if somebody simplifies the query.
     */
    it('carries the entity and period it is about, resolved by join', async () => {
      const periodId = await openPeriod(2026);

      const report = objectOf((await createReport(periodId).expect(201)).body);

      expect(report.subject).toMatchObject({
        reportingEntityId: entityId,
        entityName: 'Brutăria Lina',
        fiscalYear: 2026,
        // Calendar days, not instants — the boundary NFR-34 exists for, asserted on the way out of
        // a second table.
        periodStart: { date: '2026-01-01', timezone: CHISINAU },
        periodEnd: { date: '2026-12-31', timezone: CHISINAU },
        dueDate: null,
      });
    });

    /** The record and the list must answer one shape, or task 32.3's creation flow reads one thing
     *  and the record it lands on another. */
    it('answers the same subject on the record as in the list', async () => {
      const periodId = await openPeriod(2026);
      const created = objectOf((await createReport(periodId).expect(201)).body);

      const record = objectOf(
        (await http().get(`/api/v1/reports/${created.id}`).set(editor.authorization).expect(200))
          .body,
      );
      const listed = objectsOf(
        (await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body,
      )[0];

      expect(record.subject).toEqual(created.subject);
      expect(listed.subject).toEqual(created.subject);
    });

    it('carries D-A’s Comprehensive scope where the caller asks for it (FR-177)', async () => {
      const periodId = await openPeriod(2026);

      const report = objectOf(
        (await createReport(periodId, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE).expect(201)).body,
      );

      expect(report.scope).toBe(REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);
    });

    /**
     * **DR-4, stated as the difference it makes.** The period is moved to a version the platform has
     * since passed — which only the schema owner can do, and that is the point of the fixture. A
     * flow re-resolving the registry would answer today's adoption and pass every assertion that
     * merely checks the report's two strings agree with each other.
     */
    it('pins from the period, not from whatever is registered now', async () => {
      const periodId = await openPeriod(2026);
      await asOrganization(owner, ORG, (run) =>
        run(
          `UPDATE core.reporting_period SET template_version = $2, taxonomy_version = $2 WHERE id = $1`,
          [periodId, SUPERSEDED_VERSION],
        ),
      );

      const report = objectOf((await createReport(periodId).expect(201)).body);

      expect(report.templateVersion).toBe(SUPERSEDED_VERSION);
      expect(report.taxonomyVersion).toBe(SUPERSEDED_VERSION);
    });

    it('refuses a second report for the same period', async () => {
      const periodId = await openPeriod(2026);
      await createReport(periodId).expect(201);

      const refused = await createReport(periodId).expect(409);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/report-already-exists`);
    });

    it('refuses a period that does not exist in this organization', async () => {
      await createReport('01930000-0000-7000-8000-0000000000ff').expect(404);
    });

    it('refuses to start a report inside a locked period (FR-26)', async () => {
      const periodId = await openPeriod(2026);
      await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);

      const refused = await createReport(periodId).expect(409);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/report-not-editable`);
    });

    /**
     * FR-20 AC-8 and §12.5.6's task-187 row: an archived entity takes no new report, refused with the `entity-archived`
     * a new period on it meets. Its own entity, because archiving cannot be undone and the suite's is every case's.
     */
    it('refuses to start a report on an archived entity’s period, and creates none', async () => {
      const archived = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({
          name: 'Patiseria Veche',
          legalForm: 'srl',
          naceCodes: ['10.71'],
          sites: [{ name: 'Atelierul vechi', locality: 'Bălți', countryCode: 'MD' }],
        })
        .expect(201);
      const archivedId = (archived.body as { object: { id: string } }).object.id;
      const period = await http()
        .post('/api/v1/periods')
        .set(admin.authorization)
        .send({
          reportingEntityId: archivedId,
          fiscalYear: 2026,
          periodStart: { date: '2026-01-01', timezone: CHISINAU },
          periodEnd: { date: '2026-12-31', timezone: CHISINAU },
        })
        .expect(201);
      const periodId = (period.body as { object: { id: string } }).object.id;
      await http().post(`/api/v1/entities/${archivedId}/archive`).set(admin.authorization).send({}).expect(204);

      const refused = await createReport(periodId).expect(409);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/entity-archived`);
      const listed = objectsOf((await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body);
      expect(listed.filter((report) => report.reportingPeriodId === periodId)).toEqual([]);
    });
  });

  /**
   * FR-21 behaviours 9 and 10 (task 312.1; §12.5.6's task-312 row): the year a report is for, opened by the request that
   * creates it. **What only the database can say is the *neither***: the period is really inserted before the report is
   * refused, so an empty table afterwards is the transaction's doing and not an order of checks.
   */
  describe('opening the year with its report (FR-21 AC-15 … AC-18)', () => {
    interface PeriodBody {
      id: string;
      fiscalYear: number;
      templateVersion: string;
      taxonomyVersion: string;
      priorPeriodId: string | null;
      dueDate: { date: string; timezone: string } | null;
      report: { id: string } | null;
    }

    const aYear = (year: number, over: Record<string, unknown> = {}) => ({
      reportingEntityId: entityId,
      fiscalYear: year,
      periodStart: { date: `${year}-01-01`, timezone: CHISINAU },
      periodEnd: { date: `${year}-12-31`, timezone: CHISINAU },
      ...over,
    });

    const create = (account: SignedInAccount, body: Record<string, unknown>) =>
      http().post('/api/v1/reports').set(account.authorization).send(body);

    const periods = async (): Promise<PeriodBody[]> =>
      ((await http().get('/api/v1/periods').set(admin.authorization).expect(200)).body as { objects: PeriodBody[] }).objects;

    const versionsFor = (startsOn: string, account = editor) =>
      http().get('/api/v1/periods/versions').query({ startsOn }).set(account.authorization);

    it('AC-15: opens the year and creates its report, with its versions, its prior link and its due date', async () => {
      const prior = await openPeriod(2025);

      const report = objectOf(
        (
          await create(admin, {
            periodToOpen: aYear(2026, { dueDate: { date: '2027-04-30', timezone: CHISINAU } }),
            scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE,
          }).expect(201)
        ).body,
      );

      const opened = (await periods()).find((period) => period.fiscalYear === 2026);
      expect(opened).toMatchObject({
        id: report.reportingPeriodId,
        templateVersion: REGISTERED_TEMPLATE,
        taxonomyVersion: REGISTERED_VERSION,
        priorPeriodId: prior,
        dueDate: { date: '2027-04-30', timezone: CHISINAU },
        report: { id: report.id },
      });
      expect(report).toMatchObject({
        scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE,
        templateVersion: REGISTERED_TEMPLATE,
        taxonomyVersion: REGISTERED_VERSION,
      });
    });

    it('AC-16: stores neither where the year’s dates overlap another period', async () => {
      await openPeriod(2025);

      const refused = await create(admin, {
        periodToOpen: aYear(2026, { periodStart: { date: '2025-07-01', timezone: CHISINAU } }),
      }).expect(409);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/period-overlaps`);
      expect((await periods()).map((period) => period.fiscalYear)).toEqual([2025]);
    });

    /**
     * The store's refusal is the double; the year opened before it, and its undoing, are the database's. The spy reads
     * the periods the request has written by the time the report is asked for, so a flow that never opened the year —
     * and so left nothing behind for no good reason — fails here rather than passing.
     */
    it('AC-16: stores neither where the year was opened and the report then refused', async () => {
      const store = app.select(DisclosureModule).get<ReportStore>(REPORT_STORE);
      let openedBefore: string | undefined;
      const refusal = jest.spyOn(store, 'create').mockImplementationOnce((input) => {
        openedBefore = input.report.reportingPeriodId;
        return Promise.reject(new ReportAlreadyExistsError());
      });

      try {
        const refused = await create(admin, { periodToOpen: aYear(2026) }).expect(409);
        expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/report-already-exists`);
      } finally {
        refusal.mockRestore();
      }

      expect(openedBefore).toEqual(expect.any(String));
      expect(await periods()).toEqual([]);
    });

    it('AC-17: refuses an editor a year to open, storing nothing, and admits them to a period already open', async () => {
      const refused = await create(editor, { periodToOpen: aYear(2026) }).expect(403);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
      expect(await periods()).toEqual([]);

      await createReport(await openPeriod(2026)).expect(201);
    });

    /** Two adoptions meet at 1 January 2026, so the two starts must differ — a read answering *today's* would not. */
    it.each([2025, 2026])('AC-18: reads for a start in %i the versions a period opened from it then pins', async (year) => {
      const read = ((await versionsFor(`${year}-01-01`).expect(200)).body as { object: PeriodBody }).object;

      const report = objectOf((await create(admin, { periodToOpen: aYear(year) }).expect(201)).body);

      expect(read).toEqual({ templateVersion: report.templateVersion, taxonomyVersion: report.taxonomyVersion });
      expect(read.templateVersion === REGISTERED_TEMPLATE).toBe(year === 2026);
    });

    it.each(['2026-02-30', 'versions', ''])('refuses %p as a start date', async (startsOn) => {
      const refused = await versionsFor(startsOn).expect(400);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
    });

    it('refuses a request naming both a period and a year to open, or neither, storing nothing', async () => {
      const open = await openPeriod(2025);

      for (const body of [{ reportingPeriodId: open, periodToOpen: aYear(2026) }, {}, { periodToOpen: null }]) {
        const refused = await create(admin, body).expect(400);
        expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
      }

      expect(await periods()).toMatchObject([{ fiscalYear: 2025, report: null }]);
    });
  });

  describe('the pin moves only by an explicit migration (DR-4, task 31.3’s deliverable)', () => {
    /**
     * **The claim the whole task rests on, asserted where it is actually enforced.** No route names
     * a version, which the OpenAPI contract already shows — but that is a property of the surface
     * somebody wrote. This runs the statement as the role the request tier connects as, with the
     * tenant bound exactly as a request would bind it, and the database refuses.
     *
     * `42501` is `insufficient_privilege`. It is asserted rather than "some error", because a
     * failure for any other reason — a missing row, a locked period, a typo in the column name —
     * would let this test pass while proving nothing.
     */
    it('refuses the application role the write, tenant bound and row present', async () => {
      const periodId = await openPeriod(2026);
      const report = objectOf((await createReport(periodId).expect(201)).body);

      const refusal = await asOrganization(application, ORG, async (run) => {
        try {
          await run(`UPDATE core.report SET taxonomy_version = $2 WHERE id = $1`, [
            report.id,
            SUPERSEDED_VERSION,
          ]);
          return null;
        } catch (error) {
          return error as { code?: string };
        }
      }).catch((error: { code?: string }) => error);

      expect(refusal?.code).toBe('42501');
    });

    /**
     * And the other half of the same sentence: an *explicit migration* does move it. A migration
     * runs as `esg_migrator`, the schema owner — a role §7.6 forbids any runtime process from
     * holding — so this is the shape task 76's FR-69 run will take, and the pin is not immovable,
     * only unreachable from the tier.
     */
    it('admits the schema owner, which is what a migration run is', async () => {
      const periodId = await openPeriod(2026);
      const report = objectOf((await createReport(periodId).expect(201)).body);

      await asOrganization(owner, ORG, (run) =>
        run(`UPDATE core.report SET taxonomy_version = $2 WHERE id = $1`, [
          report.id,
          SUPERSEDED_VERSION,
        ]),
      );

      const read = objectOf(
        (await http().get(`/api/v1/reports/${report.id}`).set(editor.authorization).expect(200))
          .body,
      );
      expect(read.taxonomyVersion).toBe(SUPERSEDED_VERSION);
    });

    /**
     * FR-54's trail over the columns it matters most for. DR-4's guarantee is that a pin never moves
     * silently, and the privilege now makes it unreachable from the tier — but "silently" is still
     * the operative word for the migration that *may* move it, and this is what makes that
     * checkable after the fact.
     */
    it('records a pin change in the field-change trail', async () => {
      const periodId = await openPeriod(2026);
      const report = objectOf((await createReport(periodId).expect(201)).body);
      await asOrganization(owner, ORG, (run) =>
        run(`UPDATE core.report SET taxonomy_version = $2 WHERE id = $1`, [
          report.id,
          SUPERSEDED_VERSION,
        ]),
      );

      const changes = (await asOrganization(owner, ORG, (run) =>
        run(
          `SELECT operation, old_value, new_value FROM core.field_change
            WHERE record_id = $1 AND field_name = 'taxonomy_version'
            ORDER BY occurred_at, id`,
          [report.id],
        ),
      )) as { operation: string; old_value: string | null; new_value: string }[];

      // **Both rows, which is the whole history of that column.** The creation is captured too, so
      // the trail answers "what was this report pinned to when it was made" as well as "did anybody
      // move it" — and asserting only the second would let a change to the insert path pass here.
      expect(changes).toEqual([
        { operation: 'INSERT', old_value: null, new_value: REGISTERED_VERSION },
        {
          operation: 'UPDATE',
          old_value: REGISTERED_VERSION,
          new_value: SUPERSEDED_VERSION,
        },
      ]);
    });
  });

  describe('the period lock is the only writer of open and locked (FR-22)', () => {
    it('moves every report in the period, and moves it back on reopening', async () => {
      const periodId = await openPeriod(2026);
      const created = objectOf((await createReport(periodId).expect(201)).body);

      await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);
      const locked = objectOf(
        (await http().get(`/api/v1/reports/${created.id}`).set(editor.authorization).expect(200))
          .body,
      );
      expect(locked.status).toBe(REPORT_STATUS.LOCKED);

      await http()
        .post(`/api/v1/periods/${periodId}/reopening`)
        .set(admin.authorization)
        .send({ reason: 'Cifra B3 corectată după verificarea facturilor.' })
        .expect(200);
      const reopened = objectOf(
        (await http().get(`/api/v1/reports/${created.id}`).set(editor.authorization).expect(200))
          .body,
      );
      expect(reopened.status).toBe(REPORT_STATUS.OPEN);
    });

    it('refuses a scope change while the period is locked, and admits it after reopening', async () => {
      const periodId = await openPeriod(2026);
      const created = objectOf((await createReport(periodId).expect(201)).body);
      await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);

      const refused = await http()
        .patch(`/api/v1/reports/${created.id}`)
        .set(editor.authorization)
        .send({ scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE })
        .expect(409);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/report-not-editable`);

      await http()
        .post(`/api/v1/periods/${periodId}/reopening`)
        .set(admin.authorization)
        .send({ reason: 'Se adaugă modulul cuprinzător cerut de bancă.' })
        .expect(200);

      const updated = objectOf(
        (await http()
          .patch(`/api/v1/reports/${created.id}`)
          .set(editor.authorization)
          .send({ scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE })
          .expect(200)).body,
      );
      expect(updated.scope).toBe(REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);
    });

    /**
     * The guarantee below the application (P-4): the trigger refuses a write to a locked report even
     * for a caller holding the tier's own credentials and bypassing every use case. The scope is the
     * column to try, because it is the one thing the API otherwise lets an editor move.
     */
    it('refuses a locked report’s scope below the application, whatever the caller believes', async () => {
      const periodId = await openPeriod(2026);
      const created = objectOf((await createReport(periodId).expect(201)).body);
      await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);

      const refusal = await asOrganization(application, ORG, async (run) => {
        try {
          await run(`UPDATE core.report SET scope = $2 WHERE id = $1`, [
            created.id,
            REPORT_SCOPE.BASIC_AND_COMPREHENSIVE,
          ]);
          return null;
        } catch (error) {
          return error as { code?: string };
        }
      }).catch((error: { code?: string }) => error);

      expect(refusal?.code).toBe('45001');
    });
  });

  describe('reading the reports (UC-17, FR-25)', () => {
    it('lists them newest reporting period first, and narrows to one entity', async () => {
      const [older, newer] = [await openPeriod(2025), await openPeriod(2026)];
      await createReport(older).expect(201);
      await createReport(newer).expect(201);

      const all = objectsOf(
        (await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body,
      );
      expect(all.map((report) => report.reportingPeriodId)).toEqual([newer, older]);

      const narrowed = objectsOf(
        (await http()
          .get(`/api/v1/reports?reportingEntityId=${entityId}`)
          .set(editor.authorization)
          .expect(200)).body,
      );
      expect(narrowed).toHaveLength(2);
    });

    it('answers 404 for a report in another organization, as it does for one that never existed', async () => {
      await http()
        .get('/api/v1/reports/01930000-0000-7000-8000-0000000000fe')
        .set(editor.authorization)
        .expect(404);
    });
  });

  /**
   * Task 256: an answer is stored in its own table and never moves `core.report.updated_at`, so the row's time said when
   * the report was created or re-scoped — and S-05 resumed, and S-06 sorted, by that. `lastActivityAt` is the latest of
   * the record's own change and its answers', derived on every read.
   */
  describe('the last activity is the reporter’s work (task 256)', () => {
    it('moves with an answer on every read, while the record’s own time stays put', async () => {
      const periodId = await openPeriod(2026);
      const reportId = objectOf((await createReport(periodId).expect(201)).body).id;
      // The record's own change an hour back, so an answer written now is later by a margin no clock skew can blur.
      await asOrganization(owner, ORG, (run) =>
        run(`UPDATE core.report SET updated_at = updated_at - interval '1 hour' WHERE id = $1`, [reportId]),
      );

      const before = objectOf(
        (await http().get(`/api/v1/reports/${reportId}`).set(editor.authorization).expect(200)).body,
      );
      // Nothing answered: the record's own change is the floor.
      expect(before.lastActivityAt).toBe(before.updatedAt);

      await http()
        .put(`/api/v1/reports/${reportId}/values`)
        .set(editor.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '1250000', state: DISCLOSURE_STATE.OK }] })
        .expect(200);

      const record = objectOf(
        (await http().get(`/api/v1/reports/${reportId}`).set(editor.authorization).expect(200)).body,
      );
      expect(record.updatedAt).toBe(before.updatedAt);
      expect(record.lastActivityAt - before.updatedAt).toBeGreaterThan(30 * 60 * 1000);

      // The list and the period read answer the same instant — one expression, so S-06 and S-05 cannot disagree.
      const listed = objectsOf(
        (await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body,
      ).find((report) => report.id === reportId);
      expect(listed?.lastActivityAt).toBe(record.lastActivityAt);

      const periods = (
        (await http().get('/api/v1/periods').set(editor.authorization).expect(200)).body as {
          objects: { id: string; report: Record<string, unknown> | null }[];
        }
      ).objects;
      const report = periods.find((period) => period.id === periodId)?.report;
      expect(report?.lastActivityAt).toBe(record.lastActivityAt);
      // The period read carries the activity in place of the row's time, which had no other reader there.
      expect(report).not.toHaveProperty('updatedAt');
    });
  });

  /**
   * Task 275.4: a list names the step each report opens at — task 35.3's rule, one read of every listed report's
   * answers — so a link in it is one render. `resume-module.spec.ts` holds the rule's arms; what is held here is that
   * each report is judged by its own answers, under its own scope and pin, and that the two lists agree.
   */
  describe('the lists name the step each report opens at (task 275.4)', () => {
    const answer = (reportId: string, value: Record<string, unknown>) =>
      http()
        .put(`/api/v1/reports/${reportId}/values`)
        .set(editor.authorization)
        .send({ values: [{ state: DISCLOSURE_STATE.OK, ...value }] })
        .expect(200);
    /** B4's alone. */
    const AIR = { elementKey: 'AmountOfEmissionToAir', dimensionKey: 'AmmoniaNH3Member', ordinal: 0, valueNumeric: '12' };
    /** C1's alone. */
    const C1_ANSWER = {
      elementKey: 'DescriptionOfSignificantGroupsOfProductsAndOrServicesOffered',
      valueText: 'Pâine și patiserie',
    };

    /** What each list says, by report — and, on the periods', by period where no report is opened. */
    const opensAt = async (): Promise<{ reports: Map<string, unknown>; periods: Map<string, unknown> }> => {
      const reports = objectsOf((await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body);
      const periods = (
        (await http().get('/api/v1/periods').set(editor.authorization).expect(200)).body as {
          objects: { id: string; report: { id: string } | null; resumeModule: string | null }[];
        }
      ).objects.map(({ id, report, resumeModule }) => ({ id: report?.id ?? id, resumeModule }));
      const byId = (rows: { id: string; resumeModule?: string | null }[]) =>
        new Map(rows.map((row) => [row.id, row.resumeModule]));
      return { reports: byId(reports), periods: byId(periods) };
    };

    it('by each report’s own answers, and the first step of one holding none', async () => {
      const unstarted = await openPeriod(2023);
      const untouched = objectOf((await createReport(await openPeriod(2024)).expect(201)).body).id;
      const answered = objectOf((await createReport(await openPeriod(2025)).expect(201)).body).id;
      await answer(answered, { elementKey: 'Turnover', valueNumeric: '1250000' });
      await answer(answered, AIR);

      const { reports, periods } = await opensAt();
      expect(reports).toEqual(
        new Map([
          [answered, 'B4'],
          [untouched, 'B1'],
        ]),
      );
      // A period nobody has started a report against has no step to name.
      expect(periods).toEqual(new Map([...reports, [unstarted, null]]));
    });

    it('never a module the report’s scope no longer asks', async () => {
      const id = objectOf(
        (await createReport(await openPeriod(2026), REPORT_SCOPE.BASIC_AND_COMPREHENSIVE).expect(201)).body,
      ).id;
      await answer(id, AIR);
      await answer(id, C1_ANSWER);
      expect((await opensAt()).reports.get(id)).toBe('C1');

      await http()
        .patch(`/api/v1/reports/${id}`)
        .set(editor.authorization)
        .send({ scope: REPORT_SCOPE.BASIC })
        .expect(200);

      const lowered = await opensAt();
      expect(lowered.reports.get(id)).toBe('B4');
      expect(lowered.periods.get(id)).toBe('B4');
    });

    it('names none for a report pinned to a version no longer registered, and lists it all the same', async () => {
      const id = objectOf((await createReport(await openPeriod(2026)).expect(201)).body).id;
      await asOrganization(owner, ORG, (run) =>
        run(`UPDATE core.report SET taxonomy_version = $2 WHERE id = $1`, [id, SUPERSEDED_VERSION]),
      );

      const { reports, periods } = await opensAt();
      expect(reports).toEqual(new Map([[id, null]]));
      expect(periods).toEqual(reports);
    });

    it('on the lists alone: a report read by itself is opened by the screen holding its modules', async () => {
      const id = objectOf((await createReport(await openPeriod(2026)).expect(201)).body).id;

      const record = objectOf((await http().get(`/api/v1/reports/${id}`).set(editor.authorization).expect(200)).body);

      expect(record).not.toHaveProperty('resumeModule');
    });
  });

  /**
   * FR-17 behaviour 11 (task 314; §12.5.6's task-314 row): what the company's record lacks, given with its report. Each
   * case founds an entity of its own with a name alone, because the shared one lacks nothing.
   */
  describe('the entity’s missing details given with its report (FR-17 AC-14 … AC-17)', () => {
    interface EntityBody {
      id: string;
      idno: string | null;
      legalForm: string | null;
      naceCodes: string[];
    }

    // An activity both revisions of the classifier hold, sent without one, so it is admitted on either side of 1 January 2027.
    const DETAILS = { idno: '1003600158022', legalForm: 'srl', naceCodes: ['10.71'] };
    const HELD = { ...DETAILS, naceCodes: [expect.stringMatching(/^2(\.1)?:10\.71$/)] };

    const bareEntity = async (): Promise<string> =>
      (
        (await http().post('/api/v1/entities').set(admin.authorization).send({ name: 'Brutăria nouă' }).expect(201))
          .body as { object: EntityBody }
      ).object.id;

    const entity = async (id: string): Promise<EntityBody> =>
      ((await http().get(`/api/v1/entities/${id}`).set(admin.authorization).expect(200)).body as { object: EntityBody })
        .object;

    const periodsOf = async (id: string): Promise<unknown[]> =>
      (
        (await http().get('/api/v1/periods').query({ reportingEntityId: id }).set(admin.authorization).expect(200))
          .body as { objects: unknown[] }
      ).objects;

    const withDetails = (input: { id: string; account?: SignedInAccount; entityDetails?: unknown; over?: object }) =>
      http()
        .post('/api/v1/reports')
        .set((input.account ?? admin).authorization)
        .send({
          periodToOpen: {
            reportingEntityId: input.id,
            fiscalYear: 2026,
            periodStart: { date: '2026-01-01', timezone: CHISINAU },
            periodEnd: { date: '2026-12-31', timezone: CHISINAU },
            ...input.over,
          },
          entityDetails: input.entityDetails ?? DETAILS,
        });

    it('AC-14: keeps them on the record, and B1 opens with the legal form and the activities', async () => {
      const id = await bareEntity();

      const report = objectOf((await withDetails({ id }).expect(201)).body);

      expect(await entity(id)).toMatchObject(HELD);
      const step = (
        (await http().get(`/api/v1/reports/${report.id}/modules/B1`).set(editor.authorization).expect(200)).body as {
          object: { fields: { elementKey: string; defaultValue: { valueText: string | null } | null }[] };
        }
      ).object;
      const given = (elementKey: string) =>
        step.fields.find((field) => field.elementKey === elementKey)?.defaultValue?.valueText;
      expect(given('UndertakingsLegalForm')).toBe('vsme:PrivateLimitedLiabilityUndertakingMember');
      expect(given('NaceSectorClassificationCodes')).toBe('nace:NACE_C1071');
    });

    it.each([
      ['a detail', { entityDetails: { ...DETAILS, idno: '1003600158023' } }, 400, 'identifier-check-digits'],
      ['the year', { over: { periodEnd: { date: '2025-12-31', timezone: CHISINAU } } }, 400, undefined],
    ])('AC-15: stores nothing where %s is refused', async (_, over, status, type) => {
      const id = await bareEntity();
      const before = await entity(id);

      const refused = await withDetails({ id, ...over }).expect(status);

      if (type !== undefined) expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/${type}`);
      expect(await entity(id)).toEqual(before);
      expect(await periodsOf(id)).toEqual([]);
    });

    /** The record really is written before the report is refused: the spy reads it on the request's own transaction. */
    it('AC-15: stores nothing where the report is refused after the record was written', async () => {
      const id = await bareEntity();
      const before = await entity(id);
      const store = app.select(DisclosureModule).get<ReportStore>(REPORT_STORE);
      const entities = app.select(DisclosureModule).get<ReportingEntityStore>(REPORTING_ENTITY_STORE);
      let writtenBefore: string | null | undefined;
      const refusal = jest.spyOn(store, 'create').mockImplementationOnce(async () => {
        writtenBefore = (await entities.findEntity(id))?.idno;
        throw new ReportAlreadyExistsError();
      });

      try {
        await withDetails({ id }).expect(409);
      } finally {
        refusal.mockRestore();
      }

      expect(writtenBefore).toBe(DETAILS.idno);
      expect(await entity(id)).toEqual(before);
      expect(await periodsOf(id)).toEqual([]);
    });

    it('AC-16: keeps what the record gained meanwhile, and creates the report', async () => {
      const id = await bareEntity();
      await http().patch(`/api/v1/entities/${id}`).set(admin.authorization).send({ legalForm: 'sa' }).expect(200);

      await withDetails({ id }).expect(201);

      expect(await entity(id)).toMatchObject({ ...HELD, legalForm: 'sa' });
    });

    it('AC-17: refuses them to an editor, storing nothing, in a year already open', async () => {
      const id = await bareEntity();
      const before = await entity(id);
      const opened = await http()
        .post('/api/v1/periods')
        .set(admin.authorization)
        .send({
          reportingEntityId: id,
          fiscalYear: 2026,
          periodStart: { date: '2026-01-01', timezone: CHISINAU },
          periodEnd: { date: '2026-12-31', timezone: CHISINAU },
        })
        .expect(201);
      const reportingPeriodId = (opened.body as { object: { id: string } }).object.id;

      const refused = await http()
        .post('/api/v1/reports')
        .set(editor.authorization)
        .send({ reportingPeriodId, entityDetails: DETAILS })
        .expect(403);

      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
      expect(await entity(id)).toEqual(before);
      expect(await periodsOf(id)).toMatchObject([{ report: null }]);
    });
  });
});
