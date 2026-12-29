import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { REPORT_SCOPE } from '../src/modules/core/disclosure/models/report.model';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

const ORG = '01930000-0000-7000-8000-000000000313';
const EMAILS = { admin: 'oa@rows.test', editor: 'rc@rows.test' };
const CHISINAU = 'Europe/Chisinau';
const SITES = 'IdentifierOfSiteTypedAxis';
const WASTE = 'TypeOfWasteAxis';

/**
 * A row taken out of a list the reporter adds to (task 313) — over the real store, the real taxonomy and the
 * calculator's own lines, because what a removal must hold true lies across all three.
 */
describe('a row removed from a report’s list (task 313; FR-27, FR-33)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let admin: SignedInAccount;
  let editor: SignedInAccount;
  let reportId: string;
  let periodId: string;

  interface Field {
    elementKey: string;
    ordinal: number;
    dimensionKey: string;
    axes: string[];
    valueText: string | null;
    valueNumeric: string | null;
    defaultValue: unknown;
  }
  interface Written {
    stored: { elementKey: string; dimensionKey: string; ordinal: number }[];
    recomputed: { elementKey: string; dimensionKey: string; valueNumeric: string | null }[];
  }

  const http = () => request(app.getHttpServer());
  const objectOf = <T>(body: unknown): T => (body as { object: T }).object;

  const fieldsOf = async (module: string): Promise<Field[]> =>
    objectOf<{ fields: Field[] }>(
      (await http().get(`/api/v1/reports/${reportId}/modules/${module}`).set(editor.authorization).expect(200)).body,
    ).fields;
  /** The rows a step shows on a list, by the number of each. */
  const rowsOf = async (module: string, axis: string): Promise<number[]> => [
    ...new Set((await fieldsOf(module)).filter((field) => field.axes.includes(axis)).map((field) => field.ordinal)),
  ];
  const answer = (values: Record<string, unknown>[]) =>
    http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization)
      .send({ values: values.map((value) => ({ state: 'ok', ...value })) }).expect(200);
  const remove = (row: Record<string, unknown>) =>
    http().post(`/api/v1/reports/${reportId}/rows/removal`).set(editor.authorization).send(row);

  const removeFixtures = async (): Promise<void> => {
    await asOrganization(owner, ORG, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-rows-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-rows-worker');
    await removeFixtures();
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Vadul SRL', 'MD')`, [ORG]));
    const server = app.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [editor, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, ORG, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [account.accountId, ORG, role]));
    }
  }, 180_000);

  afterAll(async () => {
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await removeFixtures();
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  // A company of two sites each time, the first in the list the warehouse: the record orders them by name.
  beforeEach(async () => {
    await asOrganization(owner, ORG, (run) => run(`DELETE FROM core.reporting_entity WHERE organization_id = $1`, [ORG]));
    const entity = await http().post('/api/v1/entities').set(admin.authorization).send({
      name: 'Vadul lui Vodă',
      sites: [
        { name: 'Depozit', addressLine1: 'str. Morii 3', locality: 'Soroca', countryCode: 'MD' },
        { name: 'Hala', locality: 'Chișinău', countryCode: 'MD' },
      ],
    }).expect(201);
    const period = await http().post('/api/v1/periods').set(admin.authorization).send({
      reportingEntityId: objectOf<{ id: string }>(entity.body).id,
      fiscalYear: 2026,
      periodStart: { date: '2026-01-01', timezone: CHISINAU },
      periodEnd: { date: '2026-12-31', timezone: CHISINAU },
    }).expect(201);
    periodId = objectOf<{ id: string }>(period.body).id;
    const report = await http().post('/api/v1/reports').set(editor.authorization)
      .send({ reportingPeriodId: periodId, scope: REPORT_SCOPE.BASIC }).expect(201);
    reportId = objectOf<{ id: string }>(report.body).id;
  });

  it('takes a site out of every step that asks about it, and answers a second request the same way', async () => {
    await answer([
      { elementKey: 'CityOfSite', ordinal: 2, valueText: 'Bălți' },
      { elementKey: 'AreaOfSiteInBiodiversitySensitiveArea', ordinal: 2, valueNumeric: '12', unitCode: 'ha' },
    ]);
    expect(await rowsOf('B1', SITES)).toEqual([0, 1, 2]);
    expect(await rowsOf('B5', SITES)).toEqual([0, 1, 2]);

    const removed = objectOf<Written>((await remove({ axis: SITES, ordinal: 2 }).expect(200)).body);

    expect(removed.stored.map((value) => value.elementKey).sort()).toEqual(['AreaOfSiteInBiodiversitySensitiveArea', 'CityOfSite']);
    expect(await rowsOf('B1', SITES)).toEqual([0, 1]);
    expect(await rowsOf('B5', SITES)).toEqual([0, 1]);
    expect(objectOf<Written>((await remove({ axis: SITES, ordinal: 2 }).expect(200)).body).stored).toEqual([]);
  });

  it('keeps a company-record site removed, the company record itself unchanged', async () => {
    await remove({ axis: SITES, ordinal: 0 }).expect(200);

    expect(await rowsOf('B1', SITES)).toEqual([1]);
    expect(await rowsOf('B5', SITES)).toEqual([1]);
    const held = await asOrganization(owner, ORG, (run) => run(`SELECT name FROM core.site WHERE organization_id = $1`, [ORG]));
    expect(held).toHaveLength(2);

    // With both gone the step still asks about one site, blank: nothing of the record's is offered back.
    await remove({ axis: SITES, ordinal: 1 }).expect(200);
    const sites = (await fieldsOf('B1')).filter((field) => field.axes.includes(SITES));
    expect(new Set(sites.map((field) => field.ordinal))).toEqual(new Set([0]));
    expect(sites.every((field) => field.valueText === null && field.defaultValue === null)).toBe(true);
  });

  it('no longer lists a site added by mistake once its answers are emptied by hand', async () => {
    await answer([{ elementKey: 'CityOfSite', ordinal: 2, valueText: 'Bălți' }]);
    await answer([{ elementKey: 'CityOfSite', ordinal: 2, valueText: null }]);

    expect(await rowsOf('B1', SITES)).toEqual([0, 1]);
  });

  // The number a finding names is the one beside the site on the step, which a removed site before it moves.
  it('names a site’s findings by its place in the list, and drops them once the site is removed', async () => {
    interface Finding { field: { elementKey: string; ordinal: number; position: number | null } }
    const onSites = (body: unknown) =>
      objectOf<{ findings: Finding[] }>(body).findings.flatMap(({ field }) => (field.elementKey === 'AddressOfSite' ? [field] : []));
    const read = async () => onSites((await http().get(`/api/v1/reports/${reportId}/validation`).set(editor.authorization).expect(200)).body);
    await answer([{ elementKey: 'CityOfSite', ordinal: 2, valueText: 'Bălți' }]);
    const run = await http().post(`/api/v1/reports/${reportId}/validation/runs`).set(editor.authorization).expect(201);

    const [whole, row] = onSites(run.body);
    expect(whole).toMatchObject({ ordinal: 0, position: 1 });
    expect(row).toMatchObject({ ordinal: 2, position: 3 });

    await remove({ axis: SITES, ordinal: 0 }).expect(200);
    expect(await read()).toEqual([expect.objectContaining({ ordinal: 2, position: 2 })]);
    await remove({ axis: SITES, ordinal: 2 }).expect(200);
    expect(await read()).toEqual([]);
  });

  it('refuses a site while its invoice lines stand, and lets it go once they are gone', async () => {
    const line = `/api/v1/reports/${reportId}/calculator/sources/${randomUUID()}`;
    await http().put(line).set(editor.authorization)
      .send({ siteOrdinal: 1, sourceKey: 'natural_gas', description: null, quantity: '500', unitCode: 'm3' }).expect(200);

    const refused = await remove({ axis: SITES, ordinal: 1 }).set('accept-language', 'en').expect(409);
    expect((refused.body as { detail: string }).detail).toContain('energy bills');
    expect(await rowsOf('B1', SITES)).toEqual([0, 1]);

    await http().delete(line).set(editor.authorization).expect(204);
    await remove({ axis: SITES, ordinal: 1 }).expect(200);
    const calculator = objectOf<{ sites: { ordinal: number }[] }>(
      (await http().get(`/api/v1/reports/${reportId}/calculator`).set(editor.authorization).expect(200)).body);
    expect(calculator.sites.map((site) => site.ordinal)).toEqual([0]);
  });

  it('takes a kind of waste out with the total worked out from it', async () => {
    const step = objectOf<{ axes: { key: string; members: { value: string }[] }[] }>(
      (await http().get(`/api/v1/reports/${reportId}/modules/B7`).set(editor.authorization).expect(200)).body);
    const members = step.axes.find((axis) => axis.key === WASTE)?.members ?? [];
    const [taken, kept] = [members[0]?.value ?? '', members[1]?.value ?? ''];
    const of = (dimensionKey: string) => ({ elementKey: 'WasteDirectedToDisposalMass', dimensionKey, valueNumeric: '3', unitCode: 'kg' });
    await answer([of(taken), of(kept)]);

    const removed = objectOf<Written>((await remove({ axis: WASTE, member: taken }).expect(200)).body);

    expect(removed.recomputed).toEqual([
      expect.objectContaining({ elementKey: 'TotalWasteRecycledReusedAndDirectedToDisposalMass', dimensionKey: taken, valueNumeric: null }),
    ]);
    const kinds = new Set((await fieldsOf('B7')).filter((field) => field.axes.includes(WASTE)).map((field) => field.dimensionKey));
    expect(kinds).toEqual(new Set([kept]));
  });

  it('refuses a list with no rows of the reporter’s, a row named both ways, and a locked report', async () => {
    await remove({ axis: 'ReportingScopesAxis', member: 'BaselineYearMember' }).expect(400);
    await remove({ axis: SITES, ordinal: 0, member: 'AnyMember' }).expect(400);
    await remove({ axis: SITES }).expect(400);

    await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).send({}).expect((response) => {
      if (response.status >= 300) throw new Error(`the period was not locked: ${response.status}`);
    });
    await remove({ axis: SITES, ordinal: 0 }).expect(409);
    expect(await rowsOf('B1', SITES)).toEqual([0, 1]);
  });
});
