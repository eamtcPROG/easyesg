import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import {
  CONSOLIDATION_BASIS,
  ENTITY_STATUS,
} from '../src/modules/core/entity/models/reporting-entity.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs } from './support/database';
import {
  cleanupSignedInAccounts,
  signInFreshAccount,
  type SignedInAccount,
} from './support/signed-in-account';

/**
 * S-13's API half, end to end — UC-52, UC-53 and UC-55 (FR-17, FR-18, FR-20), which is task 29.3's
 * stated deliverable: *"CRUD e2e as OA and RC"*.
 *
 * **Both actors, and the asymmetry is the point.** An RC reads and cannot write; an OA does both.
 * That split is D-2 read carefully — master data is OA-*owned*, which is about who maintains it —
 * against UC-19, where the Contributor completes B1 from values that pre-populate from this record.
 * `route-matrix.e2e-spec.ts` proves the gate across every actor; this proves the behaviour behind
 * it, which is a different claim.
 *
 * Cross-tenant isolation is `tenant-isolation.e2e-spec.ts`'s, extended to these tables in the same
 * change.
 */

const ORG = '01930000-0000-7000-8000-0000000000c1';

/** Codes without the revision they were stored with, which is the one in force on the day the suite runs (task 297). */
const bare = (codes: readonly string[]): string[] => codes.map((code) => code.replace(/^[\d.]+:/u, ''));

const EMAILS = {
  admin: 'oa@entities.test',
  editor: 'rc@entities.test',
};

describe('reporting entities (UC-52, UC-53, UC-55)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;

  let admin: SignedInAccount;
  let editor: SignedInAccount;
  let entityId: string;

  const http = () => request(app.getHttpServer());

  interface Problem {
    type?: string;
  }
  interface EntityBody {
    id: string;
    name: string;
    idno: string | null;
    lei: string | null;
    naceCodes: string[];
    status: string;
    archivedAt: number | null;
    consolidationBasis: string | null;
    consolidationMembers: { id: string; name: string; idno: string | null }[];
    sites: { id: string; name: string; latitude: string | null }[];
  }

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-entities-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-entities-worker');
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
  }, 180_000);

  afterAll(async () => {
    await cleanupSignedInAccounts({ owner });
    await asOrganization(owner, ORG, (run) =>
      run(`DELETE FROM core.organization WHERE id = $1`, [ORG]),
    );
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [
      Object.values(EMAILS),
    ]);
    await app?.close();
    if (owner?.isInitialized) await owner.destroy();
    if (worker?.isInitialized) await worker.destroy();
  });

  describe('an administrator maintains the entity (UC-52, UC-53)', () => {
    it('creates one with its activity codes and a located site', async () => {
      const created = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({
          name: 'Brutăria Lina',
          legalForm: 'srl',
          naceCodes: ['10.71'],
          sites: [
            {
              name: 'Fabrica Chișinău',
              locality: 'Chișinău',
              countryCode: 'md',
              latitude: '47.024512',
              longitude: '28.832363',
            },
          ],
        })
        .expect(201);

      const entity = (created.body as { object: EntityBody }).object;
      entityId = entity.id;

      expect(bare(entity.naceCodes)).toEqual(['10.71']);
      expect(entity.naceCodes[0]).toMatch(/^[\d.]+:10\.71$/u);
      expect(entity.status).toBe(ENTITY_STATUS.ACTIVE);
      expect(entity.sites).toHaveLength(1);
      // A decimal string, not a number — the column is `numeric` because NFR-58 forbids float, and
      // parsing it at the boundary would reintroduce exactly what the column avoids. B5's
      // biodiversity determination is evaluated from these (BR-APP-3).
      expect(entity.sites[0].latitude).toBe('47.024512');
    });

    it('refuses an activity code the classifier does not register', async () => {
      const refused = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Nowhere SRL', naceCodes: ['99.99'] })
        .expect(400);

      // Well-formed as a NACE code and absent from CAEM — the case a shape check cannot see.
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/nace-code-unknown`);
    });

    it('edits master data, and the sites array is a save rather than an append', async () => {
      const before = await http()
        .get(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .expect(200);
      const siteId = (before.body as { object: EntityBody }).object.sites[0].id;

      const updated = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({
          naceCodes: ['10.71', '11.02'],
          sites: [
            { id: siteId, name: 'Fabrica Chișinău', locality: 'Chișinău' },
            { name: 'Punct de desfacere Bălți', locality: 'Bălți' },
          ],
        })
        .expect(200);

      const entity = (updated.body as { object: EntityBody }).object;
      expect(bare(entity.naceCodes)).toEqual(['10.71', '11.02']);
      expect(entity.sites).toHaveLength(2);
      // The kept site keeps its id, which is what makes the change history record a changed field
      // rather than one site vanishing and an unrelated one appearing (FR-54).
      expect(entity.sites.map((site) => site.id)).toContain(siteId);
    });

    it('removes a site the array omits', async () => {
      const updated = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ sites: [{ name: 'Fabrica Chișinău', locality: 'Chișinău' }] })
        .expect(200);

      expect((updated.body as { object: EntityBody }).object.sites).toHaveLength(1);
    });

    it('leaves the sites alone when the patch does not mention them', async () => {
      const updated = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ name: 'Brutăria Lina SRL' })
        .expect(200);

      const entity = (updated.body as { object: EntityBody }).object;
      expect(entity.name).toBe('Brutăria Lina SRL');
      // Absent is not empty. A client that forgot to send `sites` must not lose them.
      expect(entity.sites).toHaveLength(1);
    });
  });

  describe('the activity classifier, searched (FR-17, task 30.4.1)', () => {
    const search = (actor: typeof admin, query: string, locale = 'ro') =>
      http()
        .get(`/api/v1/entities/nace-codes?q=${encodeURIComponent(query)}`)
        .set(actor.authorization)
        .set('Accept-Language', locale)
        .expect(200);

    const codes = (body: unknown): string[] =>
      (body as { objects: { code: string }[] }).objects.map((match) => match.code);

    it('finds a code by its digits, however the reader punctuated it', async () => {
      // The three spellings of one query, over the real seed rather than a fixture.
      for (const typed of ['10.71', '1071', '10 71']) {
        const response = await search(admin, typed);
        expect(codes(response.body)).toContain('10.71');
      }
    });

    it('finds a label without its diacritics, which is how the reader types', async () => {
      const response = await search(admin, 'brutarie');
      // `brutărie` in the Bureau's own typesetting; the fold is what makes the picker usable.
      expect(codes(response.body).length).toBeGreaterThan(0);
    });

    it('answers in the negotiated language, which is the whole reason the labels are here', async () => {
      const ro = await search(admin, '10.71', 'ro');
      const en = await search(admin, '10.71', 'en');
      const ru = await search(admin, '10.71', 'ru');

      const label = (body: unknown) => (body as { objects: { label: string }[] }).objects[0].label;
      // Three locales, three different sentences, and none of them the code — the English half
      // being sourced from NACE itself rather than composed (§12.5.6's task-30.4.1 row).
      expect(label(en.body)).toBe('Manufacture of bread; manufacture of fresh pastry goods and cakes');
      expect(new Set([label(ro.body), label(en.body), label(ru.body)]).size).toBe(3);
      expect(label(ro.body)).not.toBe('10.71');
    });

    it('bounds the answer, and answers an empty query with the first classes', async () => {
      // 28 Sep 2026: the picker's first focus. Classes only — four characters, the level B1 exports — so the seeded
      // classifier's section, division and groups ahead of 01.11 are left out, and `limit` bounds it like any page.
      const empty = await http().get('/api/v1/entities/nace-codes?q=&limit=10').set(admin.authorization).expect(200);
      expect(codes(empty.body)).toEqual([
        '01.11', '01.12', '01.13', '01.14', '01.15', '01.16', '01.19', '01.21', '01.22', '01.23',
      ]);

      // A one-character query matches broadly; the page is what keeps a thousand rows off the wire.
      const broad = await http()
        .get('/api/v1/entities/nace-codes?q=a&limit=5')
        .set(admin.authorization)
        .expect(200);
      expect(codes(broad.body).length).toBeLessThanOrEqual(5);
    });

    it('resolves codes a record already holds, exactly and in the order given', async () => {
      const response = await http()
        .get('/api/v1/entities/nace-codes?codes=49.41,10.71')
        .set(admin.authorization)
        .set('Accept-Language', 'ro')
        .expect(200);

      const matches = (response.body as { objects: { code: string; label: string }[] }).objects;
      // The caller's order, because this renders one entity's own list. And exactly two rows: the
      // same query through `q` would match by prefix and answer more.
      expect(matches.map((m) => m.code)).toEqual(['49.41', '10.71']);
      expect(matches.every((m) => m.label !== m.code)).toBe(true);
    });

    it('drops a code the classifier does not carry rather than inventing a label', async () => {
      const response = await http()
        .get('/api/v1/entities/nace-codes?codes=10.71,99.99')
        .set(admin.authorization)
        .expect(200);

      expect((response.body as { objects: { code: string }[] }).objects.map((m) => m.code)).toEqual([
        '10.71',
      ]);
    });

    it('is readable by a Reporting Contributor, like the entity reads beside it', async () => {
      // D-2 makes master data OA-owned; the vocabulary an entity is classified by is not a
      // setting, and refusing it would make the wizard's own source unreadable to its author.
      const response = await search(editor, 'brutarie');
      expect(response.status).toBe(200);
    });
  });

  describe('a Reporting Contributor reads and does not write (D-2, UC-19)', () => {
    it('lists the organization’s entities', async () => {
      const listed = await http().get('/api/v1/entities').set(editor.authorization).expect(200);

      // The read is open because B1 pre-populates from this record and the RC is who fills B1 in.
      expect((listed.body as { objects: EntityBody[] }).objects.length).toBeGreaterThan(0);
    });

    it('reads one entity', async () => {
      await http().get(`/api/v1/entities/${entityId}`).set(editor.authorization).expect(200);
    });

    it.each([
      ['create', () => http().post('/api/v1/entities').send({ name: 'X' })],
      ['edit', () => http().patch(`/api/v1/entities/${entityId}`).send({ name: 'X' })],
      ['archive', () => http().post(`/api/v1/entities/${entityId}/archive`).send({})],
    ])('is refused when it tries to %s', async (_label, call) => {
      const refused = await call().set(editor.authorization).expect(403);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
    });
  });

  /**
   * FR-19 (UC-54) — the boundary every quantitative figure in the report is gathered against, and
   * which B1 discloses.
   */
  describe('the reporting boundary (UC-54, FR-19)', () => {
    it('starts unstated, because VSME asks the question explicitly', async () => {
      const response = await http()
        .get(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .expect(200);

      // No default. A default would answer on the undertaking's behalf, and answering wrongly
      // scopes every figure in the report to the wrong boundary.
      expect((response.body as { object: EntityBody }).object.consolidationBasis).toBeNull();
    });

    it('refuses a consolidated basis with nothing inside the boundary', async () => {
      const refused = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED })
        .expect(400);

      expect((refused.body as Problem).type).toBe(
        `${PROBLEM_BASE_URI}/consolidation-boundary-empty`,
      );
    });

    it('records the basis and its subsidiaries together, and reads them back', async () => {
      const updated = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({
          consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED,
          consolidationMembers: [
            { name: 'Lina Distribuție SRL', idno: '1003600158022', countryCode: 'md' },
          ],
        })
        .expect(200);

      const entity = (updated.body as { object: EntityBody }).object;
      expect(entity.consolidationBasis).toBe(CONSOLIDATION_BASIS.CONSOLIDATED);
      expect(entity.consolidationMembers).toHaveLength(1);
      expect(entity.consolidationMembers[0].idno).toBe('1003600158022');
    });

    it('keeps the subsidiaries when the basis moves back to individual', async () => {
      const updated = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ consolidationBasis: CONSOLIDATION_BASIS.INDIVIDUAL })
        .expect(200);

      const entity = (updated.body as { object: EntityBody }).object;
      expect(entity.consolidationBasis).toBe(CONSOLIDATION_BASIS.INDIVIDUAL);
      // Inert rather than gone: B1 reads the basis first, and switching back must not mean
      // retyping the group.
      expect(entity.consolidationMembers).toHaveLength(1);
    });

    it('is refused to a Reporting Contributor, like every other write', async () => {
      await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(editor.authorization)
        .send({ consolidationBasis: CONSOLIDATION_BASIS.INDIVIDUAL })
        .expect(403);
    });

    // Task 176: the create path accepted both fields and dropped them, so an entity S-13 created consolidated arrived
    // unstated and empty. The read back is a second request, so what is asserted is what was stored, not only echoed.
    it('records a basis and its subsidiaries stated at creation, and reads them back', async () => {
      const created = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({
          name: 'Grupul Lina',
          consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED,
          consolidationMembers: [{ name: 'Lina Retail SRL', idno: '1003600012344', countryCode: 'md' }],
        })
        .expect(201);
      const { id } = (created.body as { object: EntityBody }).object;

      const read = await http().get(`/api/v1/entities/${id}`).set(admin.authorization).expect(200);
      const entity = (read.body as { object: EntityBody }).object;
      expect(entity.consolidationBasis).toBe(CONSOLIDATION_BASIS.CONSOLIDATED);
      expect(entity.consolidationMembers.map(({ name, idno }) => ({ name, idno }))).toEqual([
        { name: 'Lina Retail SRL', idno: '1003600012344' },
      ]);
    });

    it('refuses creating a consolidated entity with nothing inside the boundary, and creates nothing', async () => {
      const refused = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Grupul gol', consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED })
        .expect(400);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/consolidation-boundary-empty`);

      const listed = await http().get('/api/v1/entities').set(admin.authorization).expect(200);
      const names = (listed.body as { objects: EntityBody[] }).objects.map((entity) => entity.name);
      expect(names).not.toContain('Grupul gol');
    });

    /**
     * FR-19's behaviour 8 (task 215): a subsidiary's IDNO and LEI are judged as the entity's are, shape and check
     * digits, and the refusal's sentence names the subsidiary — a save sends the whole boundary, and the problem type
     * alone cannot say which row to correct. Each refused write stores nothing: the boundary stays the one subsidiary
     * the case above recorded.
     */
    it.each([
      ['an IDNO whose check digit disagrees', { idno: '1003600005149' }, 'identifier-check-digits', 'IDNO'],
      ['an IDNO of twelve digits', { idno: '100360000514' }, 'identifier-malformed', 'IDNO'],
      ['an LEI whose check digits disagree', { lei: '7LTWFZYICNSX8D62K186' }, 'identifier-check-digits', 'LEI'],
      ['an LEI of nineteen characters', { lei: '7LTWFZYICNSX8D621K8' }, 'identifier-malformed', 'LEI'],
    ])('refuses a subsidiary with %s, naming it, on an edit and on a creation', async (_label, identifiers, type, identifier) => {
      const subsidiary = { name: 'Lina Transport SRL', countryCode: 'md', ...identifiers };
      const boundary = { consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED, consolidationMembers: [subsidiary] };

      const onEdit = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .set('Accept-Language', 'ro')
        .send(boundary)
        .expect(400);
      expect((onEdit.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${type}`);
      // The subsidiary by name, and which of its two identifiers: the slug is shared with the entity's own.
      const { detail } = onEdit.body as { detail?: string };
      expect(detail).toContain('filialei „Lina Transport SRL”');
      expect(detail).toContain(identifier);

      const read = await http().get(`/api/v1/entities/${entityId}`).set(admin.authorization).expect(200);
      expect((read.body as { object: EntityBody }).object.consolidationMembers.map(({ name }) => name)).toEqual([
        'Lina Distribuție SRL',
      ]);

      const onCreate = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Grupul Transport', ...boundary })
        .expect(400);
      expect((onCreate.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${type}`);
    });

    it('records a subsidiary whose IDNO and LEI hold, the register’s and the global index’s', async () => {
      const created = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({
          name: 'Grupul Lina Nord',
          consolidationBasis: CONSOLIDATION_BASIS.CONSOLIDATED,
          consolidationMembers: [
            { name: 'Lina Nord SRL', idno: '1017600033216', lei: '7LTWFZYICNSX8D621K86', countryCode: 'md' },
          ],
        })
        .expect(201);

      const { consolidationMembers } = (created.body as { object: EntityBody }).object;
      expect(consolidationMembers.map(({ idno }) => idno)).toEqual(['1017600033216']);
    });
  });

  /**
   * FR-16 over the wire (UC-51) — the half `packages/validation`'s corpus cannot show: that the rule is reached by the
   * route, and that the two failures arrive as different problem types so S-13 can offer different resolutions. The
   * identifiers are the entity's since task 175; these cases were the organization's until then.
   */
  describe('the entity’s identifiers (UC-51, FR-16; task 175)', () => {
    const LEI = '7LTWFZYICNSX8D621K86'; // Deutsche Bank AG, a published value.
    // The two IDNOs 182/12 verified the check digit on, so the wire accepts values from the register, not this file.
    const IDNO = '1003600005148';
    const SECOND_IDNO = '1017600033216';

    const patch = (body: object) => http().patch(`/api/v1/entities/${entityId}`).set(admin.authorization).send(body);

    it('records the IDNO and the LEI on a new entity, and returns them', async () => {
      const created = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Lina Logistică', idno: SECOND_IDNO })
        .expect(201);
      const entity = (created.body as { object: EntityBody }).object;
      expect({ idno: entity.idno, lei: entity.lei }).toEqual({ idno: SECOND_IDNO, lei: null });
    });

    it('records them on an existing one', async () => {
      const response = await patch({ idno: IDNO, lei: LEI }).expect(200);
      const entity = (response.body as { object: EntityBody }).object;
      expect({ idno: entity.idno, lei: entity.lei }).toEqual({ idno: IDNO, lei: LEI });
    });

    it('refuses a malformed IDNO, on a new entity as on an existing one', async () => {
      const onEdit = await patch({ idno: '100360015802' }).expect(400);
      expect((onEdit.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-malformed`);

      const onCreate = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Lina Refuzată', idno: '10036001580AB' })
        .expect(400);
      expect((onCreate.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-malformed`);
    });

    it('refuses an IDNO whose check digit disagrees, as it does an LEI’s, on a new entity as on an existing one', async () => {
      // Each published IDNO with its last digit mutated: thirteen digits, and only the check digit sees it (182/12).
      const onEdit = await patch({ idno: '1003600005149' }).expect(400);
      expect((onEdit.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-check-digits`);
      // The IDNO's sentence, not the LEI's: the slug is shared, so the detail is what says which identifier to recheck.
      expect((onEdit.body as { detail?: string }).detail).toContain('IDNO');

      const onCreate = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Lina Necontrolată', idno: '1017600033217' })
        .expect(400);
      expect((onCreate.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-check-digits`);

      const listed = await http().get('/api/v1/entities').set(admin.authorization).expect(200);
      const names = (listed.body as { objects: EntityBody[] }).objects.map((entity) => entity.name);
      expect(names).not.toContain('Lina Necontrolată');
    });

    it('tells a malformed LEI apart from one whose check digits disagree', async () => {
      const malformed = await patch({ lei: LEI.slice(0, 19) }).expect(400);
      expect((malformed.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-malformed`);

      // Two adjacent characters transposed: the shape is perfect and only the checksum sees it. A different slug
      // because the way out is different — check the register, not the keyboard.
      const checksum = await patch({ lei: '7LTWFZYICNSX8D62K186' }).expect(400);
      expect((checksum.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/identifier-check-digits`);
      expect((checksum.body as { detail?: string }).detail).toBeDefined();
    });

    it('leaves the stored identifiers untouched when a patch is refused', async () => {
      const response = await http().get(`/api/v1/entities/${entityId}`).set(admin.authorization).expect(200);
      const entity = (response.body as { object: EntityBody }).object;
      expect({ idno: entity.idno, lei: entity.lei }).toEqual({ idno: IDNO, lei: LEI });
    });

    it('clears an identifier on an explicit null, and keeps the one the patch does not name', async () => {
      const response = await patch({ lei: null }).expect(200);
      const entity = (response.body as { object: EntityBody }).object;
      expect({ idno: entity.idno, lei: entity.lei }).toEqual({ idno: IDNO, lei: null });
    });

    it('is refused to a Reporting Contributor, like every other write', async () => {
      await http().patch(`/api/v1/entities/${entityId}`).set(editor.authorization).send({ idno: IDNO }).expect(403);
    });
  });

  /**
   * Task 177: the organization is the account, and what a report prints is the entity's — its legal form, held to the
   * organization's country as the organization's used to be, and the registered address and the report-cover contact
   * that moved here. Read back by a second request, so what is asserted is what was stored.
   */
  describe('what the report prints (task 177)', () => {
    it('records the registered address and the report contact, and reads them back', async () => {
      await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({
          registeredAddressLine1: 'str. Ștefan cel Mare 1',
          registeredLocality: 'Chișinău',
          registeredPostalCode: 'MD-2001',
          reportContactName: 'Ana Rusu',
          reportContactEmail: 'raport@lina.md',
        })
        .expect(200);

      const read = await http().get(`/api/v1/entities/${entityId}`).set(admin.authorization).expect(200);
      expect((read.body as { object: Record<string, unknown> }).object).toMatchObject({
        registeredAddressLine1: 'str. Ștefan cel Mare 1',
        registeredAddressLine2: null,
        registeredLocality: 'Chișinău',
        registeredPostalCode: 'MD-2001',
        reportContactName: 'Ana Rusu',
        reportContactEmail: 'raport@lina.md',
      });

      // Audited on the entity like every other column, which is what FR-15's *attributed and timestamped* now rests on.
      const changes = await asOrganization(owner, ORG, (run) =>
        run(
          `SELECT DISTINCT field_name FROM core.field_change
            WHERE record_id = $1 AND operation = 'UPDATE'
              AND (field_name LIKE 'registered_%' OR field_name LIKE 'report_contact_%')
            ORDER BY field_name`,
          [entityId],
        ),
      );
      expect(changes).toEqual([
        { field_name: 'registered_address_line1' },
        { field_name: 'registered_locality' },
        { field_name: 'registered_postal_code' },
        { field_name: 'report_contact_email' },
        { field_name: 'report_contact_name' },
      ]);
    });

    it('refuses a report contact email that is not an address', async () => {
      await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ reportContactEmail: 'not-an-address' })
        .expect(400);
    });

    it('refuses a legal form the organization’s country does not register, on a new entity and an edit', async () => {
      // `pfa` is a Romanian form, and this organization is Moldovan.
      const onEdit = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ legalForm: 'pfa' })
        .expect(400);
      expect((onEdit.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/legal-form-unknown`);

      const onCreate = await http()
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Lina Română', legalForm: 'pfa' })
        .expect(400);
      expect((onCreate.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/legal-form-unknown`);
    });
  });

  describe('archiving (UC-55, FR-20)', () => {
    it('archives, and the entity remains readable with its history intact', async () => {
      await http()
        .post(`/api/v1/entities/${entityId}/archive`)
        .set(admin.authorization)
        .send({})
        .expect(204);

      const after = await http()
        .get(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .expect(200);

      const entity = (after.body as { object: EntityBody }).object;
      expect(entity.status).toBe(ENTITY_STATUS.ARCHIVED);
      expect(entity.archivedAt).toEqual(expect.any(Number));
      // FR-20's whole point: it leaves active selection and nothing it produced is lost.
      expect(entity.sites).toHaveLength(1);
    });

    it('refuses to edit an archived entity, as a state conflict rather than a 404', async () => {
      const refused = await http()
        .patch(`/api/v1/entities/${entityId}`)
        .set(admin.authorization)
        .send({ name: 'Renamed' })
        .expect(409);

      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/entity-archived`);
    });

    it('refuses to archive it twice', async () => {
      await http()
        .post(`/api/v1/entities/${entityId}/archive`)
        .set(admin.authorization)
        .send({})
        .expect(409);
    });
  });
});
