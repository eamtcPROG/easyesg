import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { calendarDateIn } from '../src/contracts/types/time';
import { ConfigurationPublisher } from '../src/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationStore } from '../src/infrastructure/configuration/configuration-store.service';
import { configureHttpApp } from '../src/main.http';
import {
  NACE_ADOPTION_CONFIG_KIND,
  NACE_ADOPTION_TIMEZONE,
} from '../src/modules/core/organization/constants/organization.constants';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * The day Moldova's classifier changes revision, over real HTTP and the seeded classifiers (task 297; FR-17, FR-27,
 * FR-54) — an entity classified in CAEM Rev. 2, then Rev. 2.1 in force.
 *
 * **It publishes the adoption itself, both sides of it**, rather than reading the calendar: the seed changes revision on
 * 1 January 2027, and a suite that waited for the date would prove one side before it and the other after. Each is put in
 * force for the window that holds today, and `afterAll` flips the slot back to the version it found. That is a
 * publication every other suite reads, so this one runs alone.
 */
const ORG = '01930000-0000-7000-8000-000000000297';
const EMAIL = 'oa@activity-revision.test';
const SCOPE = 'md';

interface Entity {
  readonly id: string;
  readonly name: string;
  readonly naceCodes: string[];
  readonly activitiesToReview: number;
}
interface Activity {
  readonly key: string;
  readonly code: string;
  readonly label: string;
}
interface Match extends Activity {
  readonly successors: Activity[] | null;
}

describe('the classifier of activities changes revision (task 297)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let admin: SignedInAccount;
  let entityId: string;
  let slot: { readonly revision: number; readonly validFrom: string | null; readonly validTo: string | null };

  const http = () => request(app.getHttpServer());
  const objectOf = <T>(body: unknown): T => (body as { object: T }).object;
  const objectsOf = <T>(body: unknown): T[] => (body as { objects: T[] }).objects;

  const adopt = async (revision: string): Promise<void> => {
    await app.get(ConfigurationPublisher).publish({
      kind: NACE_ADOPTION_CONFIG_KIND,
      scope: SCOPE,
      payload: { revision },
      validFrom: slot.validFrom,
      validTo: slot.validTo,
    });
    await app.get(ConfigurationStore).refreshIfStale();
  };

  const codes = async (query: string): Promise<Match[]> =>
    objectsOf<Match>(
      (await http().get(`/api/v1/entities/nace-codes?${query}`).set(admin.authorization).set('Accept-Language', 'ro').expect(200))
        .body,
    );
  const entity = async (): Promise<Entity> =>
    objectOf<Entity>((await http().get(`/api/v1/entities/${entityId}`).set(admin.authorization).expect(200)).body);
  const save = (body: Record<string, unknown>) =>
    http().patch(`/api/v1/entities/${entityId}`).set(admin.authorization).send(body);

  const removeFixtures = async (): Promise<void> => {
    await asOrganization(owner, ORG, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = $1`, [EMAIL]);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-activity-revision-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-activity-revision-worker');
    await removeFixtures();
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Cafeneaua Lina', 'MD')`, [ORG]),
    );
    admin = await signInFreshAccount({ server: app.getHttpServer(), worker, email: EMAIL });
    await asOrganization(owner, ORG, (run) =>
      run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        admin.accountId,
        ORG,
        MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
      ]),
    );

    const [inForce] = await owner.query<{ revision: number; valid_from: string | null; valid_to: string | null }[]>(
      `SELECT v.revision, lower(s.validity)::text AS valid_from, upper(s.validity)::text AS valid_to
         FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2 AND s.validity @> $3::date`,
      [NACE_ADOPTION_CONFIG_KIND, SCOPE, calendarDateIn({ instant: new Date(), timezone: NACE_ADOPTION_TIMEZONE })],
    );
    slot = { revision: inForce.revision, validFrom: inForce.valid_from, validTo: inForce.valid_to };

    await adopt('2');
    const created = await http()
      .post('/api/v1/entities')
      .set(admin.authorization)
      // Bread, which keeps its code; custom software, renumbered whole; and restaurants, split in two.
      .send({ name: 'Cafeneaua Lina', legalForm: 'srl', naceCodes: ['10.71', '62.01', '56.10'] })
      .expect(201);
    entityId = objectOf<Entity>(created.body).id;
  }, 180_000);

  afterAll(async () => {
    if (slot !== undefined) {
      await app.get(ConfigurationPublisher).revert({ kind: NACE_ADOPTION_CONFIG_KIND, scope: SCOPE, toRevision: slot.revision });
    }
    await cleanupSignedInAccounts({ owner });
    await removeFixtures();
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  it('while Rev. 2 is in force, offers its codes, stores them with it and has nothing to check', async () => {
    expect(await entity()).toMatchObject({ naceCodes: ['2:10.71', '2:62.01', '2:56.10'], activitiesToReview: 0 });
    expect((await codes('q=56.1')).map((match) => match.key)).toEqual(['2:56.1', '2:56.10']);
  });

  it('pre-fills B1 with what each code became, and leaves the split one to the reporter', async () => {
    const period = await http()
      .post('/api/v1/periods')
      .set(admin.authorization)
      .send({
        reportingEntityId: entityId,
        fiscalYear: 2026,
        periodStart: { date: '2026-01-01', timezone: NACE_ADOPTION_TIMEZONE },
        periodEnd: { date: '2026-12-31', timezone: NACE_ADOPTION_TIMEZONE },
      })
      .expect(201);
    const report = await http()
      .post('/api/v1/reports')
      .set(admin.authorization)
      .send({ reportingPeriodId: objectOf<{ id: string }>(period.body).id, scope: 'basic' })
      .expect(201);
    const step = objectOf<{ fields: { elementKey: string; defaultValue: { valueText: string } | null }[] }>(
      (await http()
        .get(`/api/v1/reports/${objectOf<{ id: string }>(report.body).id}/modules/B1`)
        .set(admin.authorization)
        .expect(200)).body,
    );
    const activities = step.fields.find((field) => field.elementKey === 'NaceSectorClassificationCodes');
    expect(activities?.defaultValue?.valueText).toBe('nace:NACE_C1071 nace:NACE_K6210');
  });

  describe('once Rev. 2.1 is in force', () => {
    beforeAll(() => adopt('2.1'));

    it('says on the record and in the list how many codes need checking', async () => {
      expect(await entity()).toMatchObject({ naceCodes: ['2:10.71', '2:62.01', '2:56.10'], activitiesToReview: 3 });
      const listed = objectsOf<Entity>((await http().get('/api/v1/entities').set(admin.authorization).expect(200)).body);
      expect(listed.map((each) => each.activitiesToReview)).toEqual([3]);
    });

    it('offers the new revision’s codes alone', async () => {
      expect((await codes('q=56.1')).map((match) => match.key)).toEqual(['2.1:56.1', '2.1:56.11', '2.1:56.12']);
      expect((await codes('q=56.1')).every((match) => match.successors === null)).toBe(true);
    });

    it('names each code held as it was chosen, with what it became', async () => {
      const [bread, software, restaurants] = await codes('codes=2:10.71,2:62.01,2:56.10');
      expect(bread?.successors?.map((each) => each.key)).toEqual(['2.1:10.71']);
      expect(software).toMatchObject({ key: '2:62.01', code: '62.01' });
      expect(software?.successors).toEqual([
        { key: '2.1:62.10', code: '62.10', label: 'Activități de realizare a soft-ului' },
      ]);
      expect(restaurants?.label).toBe('Restaurante');
      expect(restaurants?.successors?.map((each) => each.code)).toEqual(['56.11', '56.12']);
    });

    it('blocks nothing else about the entity while its codes wait', async () => {
      const saved = await save({ name: 'Cafeneaua Lina SRL', naceCodes: ['2:10.71', '2:62.01', '2:56.10'] }).expect(200);
      expect(objectOf<Entity>(saved.body)).toMatchObject({ name: 'Cafeneaua Lina SRL', activitiesToReview: 3 });
    });

    it('refuses an earlier code the entity does not hold', async () => {
      const refused = await save({ naceCodes: ['2:10.71', '2:47.91'] }).expect(400);
      expect((refused.body as { type: string }).type).toBe(`${PROBLEM_BASE_URI}/nace-code-unknown`);
    });

    it('stores what the administrator chose instead, and has nothing left to check', async () => {
      const saved = await save({ naceCodes: ['2.1:10.71', '2.1:62.10', '2.1:56.11'] }).expect(200);
      expect(objectOf<Entity>(saved.body)).toMatchObject({
        naceCodes: ['2.1:10.71', '2.1:62.10', '2.1:56.11'],
        activitiesToReview: 0,
      });
    });

    it('states the change with the earlier revision named, so a code kept does not read as changed to itself', async () => {
      const history = await http()
        .get(`/api/v1/entities/${entityId}/history`)
        .set(admin.authorization)
        .set('Accept-Language', 'ro')
        .expect(200);
      const [latest] = objectsOf<{ changes: { from: string; to: string }[] }>(history.body);
      expect(latest?.changes).toHaveLength(1);
      expect(latest?.changes[0]?.from).toMatch(/^10\.71 · .+ \(CAEM Rev\. 2\).*62\.01 · .+ \(CAEM Rev\. 2\).*56\.10 · Restaurante \(CAEM Rev\. 2\)$/u);
      expect(latest?.changes[0]?.to).toMatch(/^10\.71 · .*62\.10 · .*56\.11 · /u);
      expect(latest?.changes[0]?.to).not.toContain('CAEM');
    });
  });
});
