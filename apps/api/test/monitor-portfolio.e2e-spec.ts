import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { readPart } from '@easyesg/xlsx-patch';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { SharedCopySourceRepository } from '../src/infrastructure/persistence/core/shared-copy-source.repository';
import { SharedCopyStoreRepository } from '../src/infrastructure/persistence/core/shared-copy-store.repository';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { MONITOR_SHARED_COPY_STALE } from '../src/modules/core/monitor/constants/monitor.constants';
import { RecordingCopyMetrics } from '../src/modules/core/monitor/testing/shared-copy.fakes';
import { KeepSharedCopyInStep } from '../src/modules/core/monitor/use-cases/keep-shared-copy-in-step.use-case';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteMonitorEventsOf } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 250 end to end: the monitoring workspace (FR-223, FR-224, FR-227; `architecture.md` §12.5.6's task-250 row). Two
 * companies follow one monitor — one names its report, one has not answered — and the copy is filled as the worker fills
 * it (this suite drains the monitor's stale rows into `KeepSharedCopyInStep`, as task 249's does). What is proven is what
 * S-47 and S-48 read through the routes: each request's place and its counts, a client's figures and their totals, an
 * officer's limit cutting both (FR-223 AC-3, FR-224 AC-5), the reads reaching nothing of a client's tenant (AC-4), and
 * both workbooks holding what the reads hold (FR-227).
 */

const EMAILS = {
  monitor: 'monitor@portfolio.test',
  named: 'named@portfolio.test',
  waiting: 'waiting@portfolio.test',
  officer: 'officer@portfolio.test',
};

const CHISINAU = 'Europe/Chisinau';
const MONITOR_NAME = 'Fondul Portofoliu SA';
const NAMED_NAME = 'Livada Nouă SRL';
const WAITING_NAME = 'Moara Albă SRL';
const FUELS = 'EnergyConsumptionFromFuels';
const FUELS_TOTAL = `${FUELS}~TotalRenewableAndNonRenewableEnergyMember`;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface BoardBody {
  object: {
    entries: { request: { clientName: string }; state: string; completionPercent: number | null; figuresFrom: string | null }[];
    counts: Record<string, number>;
  };
}

interface FiguresBody {
  object: {
    years: number[];
    year: number | null;
    columns: { key: string; additive: boolean; kind: string; unit: string | null }[];
    offered: { key: string }[];
    rows: { clientName: string; figuresFrom: string; figures: ({ value: string; unit: string | null; places: number | null } | null)[] }[];
    totals: { unit: string | null; value: string | null; places: number | null; rows: number; draftRows: number; fromDrafts: string | null }[][];
  };
}

/** The sheet's cells, row by row, as their text — an inline string's `<t>` or a number's `<v>`. */
const cells = (workbook: Buffer): string[][] => {
  const sheet = readPart(new Uint8Array(workbook), 'xl/worksheets/sheet1.xml') ?? '';
  return [...sheet.matchAll(/<row[^>]*>(.*?)<\/row>/gsu)].map(([, body]) =>
    [...body.matchAll(/<c [^>]*?(?:\/>|>(.*?)<\/c>)/gsu)].map(([, inner = '']) =>
      inner.replace(/<[^>]+>/gu, '').replace(/&amp;/gu, '&'),
    ),
  );
};

describe('the monitoring workspace (task 250)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let monitor: SignedInAccount;
  let named: SignedInAccount;
  let waiting: SignedInAccount;
  let officer: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let namedId: string;
  let waitingId: string;
  let reportId: string;

  let keep: KeepSharedCopyInStep;

  const http = () => request(app.getHttpServer());
  const day = (offsetDays: number): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(new Date(Date.now() + offsetDays * 86_400_000));

  /** The worker's part: the monitor's stale rows taken and the copy brought in step, one relationship at a time. */
  const drain = async (): Promise<void> => {
    const events = await owner.query<{ relationshipId: string; micros: string }[]>(
      `DELETE FROM audit.outbox_event WHERE event_type = $1 AND organization_id = $2
        RETURNING payload->>'relationshipId' AS "relationshipId", (extract(epoch FROM occurred_at) * 1000000)::bigint::text AS micros`,
      [MONITOR_SHARED_COPY_STALE, monitorId],
    );
    const rows = Array.isArray(events[0]) ? (events[0] as { relationshipId: string; micros: string }[]) : events;
    for (const event of rows) {
      await keep.execute({
        monitorOrganizationId: monitorId,
        relationshipId: event.relationshipId,
        staleSinceMicros: Number(event.micros),
      });
    }
  };

  /** A company followed: added by the monitor and granted by its administrator, the relationship's id answered. */
  const follow = async (input: { readonly name: string; readonly email: string; readonly client: SignedInAccount }) => {
    await http().post('/api/v1/monitor/clients').set(monitor.authorization).send({ name: input.name, email: input.email }).expect(201);
    const roster = ((await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body as {
      objects: { id: string; clientName: string }[];
    }).objects;
    const relationshipId = roster.find((entry) => entry.clientName === input.name)?.id ?? '';
    await http()
      .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
      .set(input.client.authorization)
      .send({ expiresOn: null })
      .expect(200);
    return relationshipId;
  };

  const board = async (reader: SignedInAccount) =>
    ((await http().get('/api/v1/monitor/progress').set(reader.authorization).expect(200)).body as BoardBody).object;

  const figures = async (reader: SignedInAccount, query = '') =>
    ((await http().get(`/api/v1/monitor/figures${query}`).set(reader.authorization).expect(200)).body as FiguresBody).object;

  const workbook = async (path: string) => {
    const response = await http()
      .get(path)
      .set(monitor.authorization)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    return { response, rows: cells(response.body as Buffer) };
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-portfolio-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-portfolio-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-portfolio-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    keep = new KeepSharedCopyInStep(
      new WorkerTenantWork(worker),
      new SharedCopyStoreRepository(),
      new SharedCopySourceRepository(),
      new RecordingCopyMetrics(),
    );

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    named = await signInFreshAccount({ server, worker, email: EMAILS.named });
    waiting = await signInFreshAccount({ server, worker, email: EMAILS.waiting });
    officer = await signInFreshAccount({ server, worker, email: EMAILS.officer });

    const founded = await http()
      .post('/api/v1/organizations')
      .set(monitor.authorization)
      .send({ name: MONITOR_NAME, countryCode: 'MD', type: 'monitor' })
      .expect(201);
    monitorId = (founded.body as { object: { id: string } }).object.id;
    organizations.push(monitorId);

    const opened = await openReport({ server, administrator: named, name: NAMED_NAME, fiscalYear: 2026 });
    namedId = opened.organizationId;
    reportId = opened.reportId;
    organizations.push(namedId);
    const other = await openReport({ server, administrator: waiting, name: WAITING_NAME, fiscalYear: 2026 });
    waitingId = other.organizationId;
    organizations.push(waitingId);

    const namedRelationship = await follow({ name: NAMED_NAME, email: EMAILS.named, client: named });
    const waitingRelationship = await follow({ name: WAITING_NAME, email: EMAILS.waiting, client: waiting });

    // An officer limited to the company that has not answered.
    await asOrganization(owner, monitorId, async (run) => {
      await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        officer.accountId,
        monitorId,
        MEMBERSHIP_ROLE.VIEWER,
      ]);
      await run(`INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids) VALUES ($1, $2, $3)`, [
        monitorId,
        officer.accountId,
        [waitingId],
      ]);
    });

    const asked = (
      (
        await http()
          .post('/api/v1/monitor/requests')
          .set(monitor.authorization)
          .send({ relationshipIds: [namedRelationship, waitingRelationship], fiscalYear: 2026, scope: 'basic', dueDate: day(30) })
          .expect(201)
      ).body as { objects: { id: string; clientName: string }[] }
    ).objects;
    const namedRequest = asked.find((entry) => entry.clientName === NAMED_NAME)?.id ?? '';

    await http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(named.authorization)
      .send({
        values: [
          { elementKey: 'Turnover', valueNumeric: '840000', state: DISCLOSURE_STATE.OK },
          { elementKey: 'NumberOfEmployees', valueNumeric: '14', state: DISCLOSURE_STATE.OK },
          // Their total is worked out, and so stored with no unit (task 290).
          { elementKey: FUELS, dimensionKey: 'RenewableEnergyMember', valueNumeric: '12.5', unitCode: 'MWh', state: DISCLOSURE_STATE.OK },
          { elementKey: FUELS, dimensionKey: 'NonRenewableEnergyMember', valueNumeric: '380', unitCode: 'MWh', state: DISCLOSURE_STATE.OK },
        ],
      })
      .expect(200);
    await http()
      .put(`/api/v1/monitoring-access/requests/${namedRequest}/named-report`)
      .set(named.authorization)
      .send({ reportId })
      .expect(200);
    await drain();
  }, 180_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    for (const connection of [owner, worker, application]) {
      if (connection?.isInitialized) await connection.destroy();
    }
  });

  describe('S-47, the board (250.1)', () => {
    it('places each request, soonest due first, and counts them (FR-223 AC-1, AC-2)', async () => {
      const read = await board(monitor);
      const byClient = Object.fromEntries(read.entries.map((entry) => [entry.request.clientName, entry]));
      expect(byClient[WAITING_NAME]).toMatchObject({ state: 'awaiting_answer', completionPercent: null, figuresFrom: null });
      expect(byClient[NAMED_NAME]).toMatchObject({ state: 'not_started' });
      expect(read.counts).toEqual({ awaiting_answer: 1, not_started: 1, in_progress: 0, filed: 0, overdue: 0 });
    });

    it('reads the filed mark from the copy, and its completion as from the filed report', async () => {
      await http().post(`/api/v1/reports/${reportId}/validation/runs`).set(named.authorization).expect(201);
      await asOrganization(owner, namedId, async (run) => {
        await run(`SELECT set_config('app.current_user', $1, true)`, [named.accountId]);
        await run(`UPDATE core.report SET filed_on = $1::date, filed_on_tz = $2 WHERE id = $3`, [day(0), CHISINAU, reportId]);
      });
      await drain();
      const entry = (await board(monitor)).entries.find((candidate) => candidate.request.clientName === NAMED_NAME);
      expect(entry?.state).toBe('filed');
      expect(entry?.figuresFrom).toBe('filed');
      expect(typeof entry?.completionPercent).toBe('number');
    });

    it('cuts an officer’s board to their clients, counts included (AC-3)', async () => {
      const read = await board(officer);
      expect(read.entries.map((entry) => entry.request.clientName)).toEqual([WAITING_NAME]);
      expect(read.counts).toEqual({ awaiting_answer: 1, not_started: 0, in_progress: 0, filed: 0, overdue: 0 });
    });

    it('refuses an organization that is not a monitor', async () => {
      await http().get('/api/v1/monitor/progress').set(named.authorization).expect(403);
    });
  });

  describe('S-48, the combined figures (250.2)', () => {
    it('shows the named report’s figures for the newest year, with the seven defaults and their totals (FR-224 AC-1 … AC-3)', async () => {
      const read = await figures(monitor);
      expect(read.years).toEqual([2026]);
      expect(read.year).toBe(2026);
      expect(read.columns).toHaveLength(7);
      expect(read.rows.map((row) => row.clientName)).toEqual([NAMED_NAME]);
      const employees = read.columns.findIndex((column) => column.key === 'NumberOfEmployees');
      expect(read.rows[0].figures[employees]).toMatchObject({ value: '14' });
      expect(read.totals[employees]).toEqual([{ unit: null, value: '14', places: null, rows: 1, draftRows: 0, fromDrafts: '0' }]);
    });

    it('shows the columns asked, in order, dropping a key it does not offer', async () => {
      const read = await figures(monitor, '?columns=Turnover,NotAnElement,NumberOfEmployees');
      expect(read.columns.map((column) => column.key)).toEqual(['Turnover', 'NumberOfEmployees']);
      expect(read.rows[0].figures[0]).toMatchObject({ value: '840000' });
      expect(read.offered.map((column) => column.key)).toEqual(expect.arrayContaining(['Turnover', 'NumberOfEmployees']));
    });

    it('shows a worked-out figure in its element’s unit, on the table and in the file, though the copy holds none (row (6))', async () => {
      const held = await asOrganization(application, monitorId, (run) =>
        run(`SELECT value_numeric::float8 AS value, unit_code FROM core.monitor_shared_figure WHERE element_key = $1 AND dimension_key = $2`, FUELS_TOTAL.split('~')),
      );
      expect(held).toEqual([{ value: 392.5, unit_code: null }]);

      const read = await figures(monitor, `?columns=${FUELS_TOTAL}`);
      expect(read.rows[0].figures[0]).toMatchObject({ unit: 'MWh', places: 2 });
      expect(read.columns[0]).toMatchObject({ kind: 'numeric', unit: 'MWh' });
      expect(Number(read.rows[0].figures[0]?.value)).toBe(392.5);
      expect(read.totals[0]).toMatchObject([{ unit: 'MWh', rows: 1 }]);

      const { rows } = await workbook(`/api/v1/monitor/figures/export?columns=${FUELS_TOTAL}`);
      expect(rows[0][3]).toMatch(/\(MWh\)$/u);
    });

    it('filters by where the figures come from and by name, and shows nothing for a year with none', async () => {
      expect((await figures(monitor, '?from=draft')).rows).toEqual([]);
      expect((await figures(monitor, '?from=filed&q=livada')).rows).toHaveLength(1);
      expect((await figures(monitor, '?year=2025')).rows).toEqual([]);
      await http().get('/api/v1/monitor/figures?year=26').set(monitor.authorization).expect(400);
    });

    it('cuts an officer’s table to their clients (AC-5)', async () => {
      expect((await figures(officer)).rows).toEqual([]);
    });

    it('reads only the monitor’s own tenant: the copy bound to the client holds nothing (FR-223 AC-4, FR-224 AC-4)', async () => {
      const held = async (organizationId: string) =>
        asOrganization(application, organizationId, async (run) => [
          ...((await run(`SELECT request_id FROM core.monitor_shared_report`)) as unknown[]),
          ...((await run(`SELECT request_id FROM core.monitor_shared_figure`)) as unknown[]),
        ]);
      expect(await held(namedId)).toEqual([]);
      expect((await held(monitorId)).length).toBeGreaterThan(0);
    });
  });

  describe('the workbooks (250.3)', () => {
    it('writes the board as the board reads, as an attachment no cache keeps (FR-227 AC-1)', async () => {
      const { response, rows } = await workbook('/api/v1/monitor/progress/export');
      expect(response.headers['content-type']).toContain(XLSX);
      expect(response.headers['content-disposition']).toBe('attachment; filename="easyesg-portfolio-progress.xlsx"');
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(rows).toHaveLength(3);
      expect(rows.slice(1).map((row) => row[0]).sort()).toEqual([NAMED_NAME, WAITING_NAME].sort());
    });

    it('writes the table as its address shows it, then its totals (FR-227 AC-2)', async () => {
      const { response, rows } = await workbook('/api/v1/monitor/figures/export?columns=NumberOfEmployees');
      expect(response.headers['content-disposition']).toBe('attachment; filename="easyesg-combined-figures.xlsx"');
      expect(rows[1].slice(0, 2)).toEqual([NAMED_NAME, '2026']);
      expect(rows[1][3]).toBe('14');
      expect(rows[2]).toEqual([]);
      expect(rows[4].slice(2, 6)).toEqual(['14', '1', '0', '0']);
    });
  });
});
