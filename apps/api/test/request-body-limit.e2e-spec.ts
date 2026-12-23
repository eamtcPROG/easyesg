import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ANSWER_MAX_LENGTH } from '@easyesg/validation';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { DEFAULT_JSON_BODY_LIMIT } from '../src/app/constants/request-body.constants';
import { PROBLEM_BASE_URI, ProblemType } from '../src/app/filters/problem-types';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { MAX_VALUES_PER_WRITE, VALUES_WRITE_BODY_LIMIT } from '../src/modules/core/disclosure/dto/wizard-step.dto';
import { ENTITY_WRITE_BODY_LIMIT } from '../src/modules/core/entity/dto/reporting-entity.dto';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { MAPPING_WRITE_BODY_LIMIT } from '../src/modules/platform/taxonomy/dto/taxonomy-console.dto';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { REPORT_SCOPE } from '../src/modules/core/disclosure/models/report.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';
import {
  ADMIN_ORIGIN,
  cleanupSignedInOperators,
  signInOperator,
  type SignedInOperator,
} from './support/signed-in-operator';

const ORG = '01930000-0000-7000-8000-000000000259';
const EMAILS = { admin: 'oa@body-limit.test', editor: 'rc@body-limit.test' };
const RUN = `${process.pid}-${Date.now()}`;
/** A-03's draft, under this run's key, discarded afterwards. */
const DRAFT_KEY = `e2e-body-limit-${RUN}`;
/** A valid IDNO and LEI, which a subsidiary may repeat: nothing requires two subsidiaries' identifiers to differ. */
const IDNO = '1003600158022';
const LEI = '7LTWFZYICNSX8D621K86';
/** A site's coordinates at their widest, eleven characters for the longitude. */
const LATITUDE = '-47.024512';
const LONGITUDE = '-128.832363';
/** A body of exactly `size` bytes: one member whose text pads it out. */
const bodyOfBytes = (size: number, member: string): string => {
  const prefix = `{"${member}":"`;
  const suffix = '"}';
  return `${prefix}${'a'.repeat(size - prefix.length - suffix.length)}${suffix}`;
};
const CHISINAU = 'Europe/Chisinau';

/** Narrative fields a Basic report asks: B1's one, and B2's two. */
const BASIC_NARRATIVES = [
  'DescriptionOfSustainabilityRelatedCertificationsOrLabels',
  'DescriptionOfTheEffectiveParticipationOfWorkersUsersOrOtherInterestedPartiesOrCommunitiesInGovernance',
  'DescriptionOfLimitsToTheDistributionOfProfitsConnectedToTheMutualisticNatureOrToTheNatureOfTheActivitiesConsistingInServicesOfGeneralEconomicInterestSGEI',
] as const;

/** C1's four, which a Basic report does not ask — so a write naming them is read, judged and stores nothing. */
const COMPREHENSIVE_NARRATIVES = [
  'DescriptionOfKeyElementsOfStrategyThatRelatesToOrAffectsSustainabilityIssues',
  'DescriptionOfMainBusinessRelationships',
  'DescriptionOfSignificantGroupsOfProductsAndOrServicesOffered',
  'DescriptionOfSignificantMarketsTheUndertakingOperatesIn',
] as const;

/** A character JSON writes in two bytes (a Romanian diacritic), and one it writes in three (a typographic dash). */
const TWO_BYTES = 'ș';
const THREE_BYTES = '—';

interface Problem {
  type: string;
  status: number;
  title?: string;
  detail?: string;
  correlationId?: string;
  refused?: { elementKey: string; ordinal: number; type: string; detail?: string }[];
  errors?: string[];
}

/**
 * A request body's limit, and a text answer's bound, over real HTTP (task 259; §12.5.6's task-259 row), and the limits
 * of the three other writes whose DTO admits more than 100 KiB (task 261; §12.5.6's task-261 row).
 *
 * **Each case stands on one guard**, and removing it fails that case: the filter's reading of the parser's refusal
 * (the 413s), each route's own parser (each write at its bounds, past 100 KiB), the disclosure write's per-value bound
 * (the refused answer and reason), the mapping's key bound (the key one past it), and the size each parser is given
 * (each write at its bounds, and each body one byte past its limit). Task 213 met the first: a builder's 123,771-byte
 * batch answered 500.
 */
describe('a request body’s limit and a text answer’s bound (tasks 259, 261)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;
  let operator: SignedInOperator;
  let admin: SignedInAccount;
  let editor: SignedInAccount;
  let reportId: string;
  let entityId: string;

  const http = () => request(app.getHttpServer());
  const writeValues = (body: string) =>
    http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(editor.authorization)
      .set('content-type', 'application/json')
      .send(body);
  const asOperator = (call: request.Test) =>
    call.set(operator.cookie).set('origin', ADMIN_ORIGIN).set('content-type', 'application/json');
  const writeEntity = (method: 'post' | 'patch', body: string) =>
    (method === 'post' ? http().post('/api/v1/entities') : http().patch(`/api/v1/entities/${entityId}`))
      .set(admin.authorization)
      .set('content-type', 'application/json')
      .send(body);
  const writeMapping = (body: string) => asOperator(http().put('/api/v1/admin/taxonomy/mappings/2026-02-01/2026-05-01')).send(body);
  const saveDraft = (body: string) => asOperator(http().put(`/api/v1/admin/content/help_topic/${DRAFT_KEY}/draft`)).send(body);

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

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-body-limit-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-body-limit-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-body-limit-app');

    await removeFixtures();
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Lungime SRL', 'MD')`, [ORG]));

    const server = app.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [editor, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, ORG, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [
          account.accountId,
          ORG,
          role,
        ]));
    }

    const entity = await http()
      .post('/api/v1/entities')
      .set(admin.authorization)
      .send({ name: 'Lungime', legalForm: 'srl', naceCodes: ['10.71'] })
      .expect(201);
    entityId = (entity.body as { object: { id: string } }).object.id;
    const period = await http()
      .post('/api/v1/periods')
      .set(admin.authorization)
      .send({
        reportingEntityId: entityId,
        fiscalYear: 2026,
        periodStart: { date: '2026-01-01', timezone: CHISINAU },
        periodEnd: { date: '2026-12-31', timezone: CHISINAU },
      })
      .expect(201);
    const periodId = (period.body as { object: { id: string } }).object.id;
    const report = await http()
      .post('/api/v1/reports')
      .set(editor.authorization)
      .send({ reportingPeriodId: periodId, scope: REPORT_SCOPE.BASIC })
      .expect(201);
    reportId = (report.body as { object: { id: string } }).object.id;

    operator = await signInOperator({
      server,
      application,
      email: `body-limit-pa-${RUN}@easyesg.md`,
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
    });
  }, 180_000);

  afterAll(async () => {
    if (operator !== undefined) await asOperator(http().delete(`/api/v1/admin/content/help_topic/${DRAFT_KEY}/draft`));
    await cleanupSignedInOperators({ owner });
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await removeFixtures();
    await app?.close();
    for (const source of [owner, worker, application]) if (source?.isInitialized) await source.destroy();
  });

  it('answers a body past the default limit 413, as a problem document in the reader’s language', async () => {
    // A period's create keeps the default: its DTO admits nothing near it.
    const body = bodyOfBytes(DEFAULT_JSON_BODY_LIMIT + 1, 'reportingEntityId');
    const response = await http()
      .post('/api/v1/periods')
      .set(admin.authorization)
      .set('accept-language', 'en')
      .set('content-type', 'application/json')
      .send(body);

    expect(response.status).toBe(413);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/u);
    const problem = response.body as Problem;
    expect(problem.type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
    expect(problem.status).toBe(413);
    expect({ title: problem.title, detail: problem.detail }).toEqual({
      title: 'Request too large',
      detail:
        'The request was larger than the platform accepts, so nothing in it was saved. Shorten the longest text in it ' +
        'and try again.',
    });
    // NFR-90's reference, the same in the body as on the header — the one identifier a reader may quote.
    expect(problem.correlationId).toBe(response.headers['x-correlation-id']);
  });

  it('reads a values write past the default limit on its own route, and stores it', async () => {
    const values = BASIC_NARRATIVES.map((elementKey) => ({
      elementKey,
      state: DISCLOSURE_STATE.OK,
      valueText: TWO_BYTES.repeat(ANSWER_MAX_LENGTH),
    }));
    const body = JSON.stringify({ values });
    // Three answers at the bound in a Romanian diacritic: twice the default limit, and nothing a reader did wrong.
    expect(Buffer.byteLength(body)).toBeGreaterThan(DEFAULT_JSON_BODY_LIMIT * 1.9);

    const response = await writeValues(body).expect(200);
    const { stored, refused } = (response.body as { object: { stored: { elementKey: string; valueText: string }[]; refused: unknown[] } }).object;
    expect(refused).toEqual([]);
    expect(stored.map((value) => [value.elementKey, value.valueText.length])).toEqual(
      BASIC_NARRATIVES.map((elementKey) => [elementKey, ANSWER_MAX_LENGTH]),
    );
  });

  it('refuses an answer and a reason one character past the bound for their own values, and stores the rest', async () => {
    const [kept, tooLong, reasoned] = BASIC_NARRATIVES;
    const body = JSON.stringify({
      values: [
        { elementKey: kept, state: DISCLOSURE_STATE.OK, valueText: 'Certificat ISO 14001.' },
        { elementKey: tooLong, state: DISCLOSURE_STATE.OK, valueText: 'a'.repeat(ANSWER_MAX_LENGTH + 1) },
        {
          elementKey: reasoned,
          state: DISCLOSURE_STATE.NOT_AVAILABLE,
          notAvailableReason: 'r'.repeat(ANSWER_MAX_LENGTH + 1),
        },
      ],
    });

    const response = await writeValues(body).expect(200);
    const { stored, refused } = (response.body as { object: { stored: { elementKey: string }[]; refused: NonNullable<Problem['refused']> } }).object;
    expect(stored.map((value) => value.elementKey)).toEqual([kept]);
    expect(refused.map((value) => [value.elementKey, value.type])).toEqual([
      [tooLong, `${PROBLEM_BASE_URI}/${ProblemType.ValidationFailed}`],
      [reasoned, `${PROBLEM_BASE_URI}/${ProblemType.ValidationFailed}`],
    ]);
    // Worded in the source language, the bound formatted as a reader writes it rather than as a code would.
    expect(refused.map((value) => value.detail)).toEqual([
      'Răspunsul depășește 32.767 de caractere, cât poate cuprinde fișierul Excel al raportului, așa că nu a fost ' +
        'salvat. Scurtați-l și salvați din nou.',
      'Motivul depășește 32.767 de caractere, cât poate cuprinde fișierul Excel al raportului, așa că valoarea nu a ' +
        'fost salvată. Scurtați motivul și marcați din nou câmpul ca indisponibil.',
    ]);
  });

  it('judges a write of every value at the bound in the widest text, rather than refusing it as too large', async () => {
    // The limit is the arithmetic its docblock states.
    expect(VALUES_WRITE_BODY_LIMIT).toBe(14_350_931);
    const values = Array.from({ length: MAX_VALUES_PER_WRITE }, (_, index) => ({
      elementKey: COMPREHENSIVE_NARRATIVES[index % COMPREHENSIVE_NARRATIVES.length],
      ordinal: Math.floor(index / COMPREHENSIVE_NARRATIVES.length),
      state: DISCLOSURE_STATE.OK,
      valueText: THREE_BYTES.repeat(ANSWER_MAX_LENGTH),
    }));
    const body = JSON.stringify({ values });
    // Over fourteen million bytes, and within the limit: the largest body a legitimate write takes, near enough.
    expect(Buffer.byteLength(body)).toBeGreaterThan(14_000_000);
    expect(Buffer.byteLength(body)).toBeLessThanOrEqual(VALUES_WRITE_BODY_LIMIT);

    // Read and judged per value — each a Comprehensive field on a Basic report, so nothing is stored and the write
    // answers as its first refusal, every value listed. A 413 here would be the limit sized short of its own bounds.
    const response = await writeValues(body);
    expect(response.status).toBe(409);
    expect((response.body as Problem).refused).toHaveLength(MAX_VALUES_PER_WRITE);
  }, 60_000);

  it('answers a values write past its own limit 413, before reading it', async () => {
    const prefix = `{"values":[{"elementKey":"${BASIC_NARRATIVES[0]}","state":"ok","valueText":"`;
    const suffix = '"}]}';
    const body = `${prefix}${'a'.repeat(VALUES_WRITE_BODY_LIMIT + 1 - prefix.length - suffix.length)}${suffix}`;
    expect(Buffer.byteLength(body)).toBe(VALUES_WRITE_BODY_LIMIT + 1);

    const response = await writeValues(body);
    expect(response.status).toBe(413);
    expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
  }, 60_000);

  describe('a reporting entity’s create and save (task 261)', () => {
    /** A site at its bounds, each text in `char`. */
    const site = (char: string) => ({
      name: char.repeat(200),
      addressLine1: char.repeat(200),
      locality: char.repeat(120),
      postalCode: char.repeat(20),
      countryCode: 'MD',
      latitude: LATITUDE,
      longitude: LONGITUDE,
    });

    it('stores 200 sites and 500 subsidiaries at their longest, a body past the default limit', async () => {
      // Romanian diacritics, two bytes each: what a large group's legitimate save looks like.
      const body = JSON.stringify({
        name: 'Grup Ștefan',
        legalForm: 'srl',
        naceCodes: ['10.71'],
        consolidationBasis: 'consolidated',
        sites: Array.from({ length: 200 }, () => site('ș')),
        consolidationMembers: Array.from({ length: 500 }, () => ({
          name: 'ț'.repeat(200),
          idno: IDNO,
          lei: LEI,
          countryCode: 'MD',
        })),
      });
      expect(Buffer.byteLength(body)).toBeGreaterThan(DEFAULT_JSON_BODY_LIMIT * 4);
      expect(Buffer.byteLength(body)).toBeLessThanOrEqual(ENTITY_WRITE_BODY_LIMIT);

      const response = await writeEntity('post', body);
      expect(response.status).toBe(201);
      const stored = (response.body as { object: { sites: unknown[]; consolidationMembers: unknown[] } }).object;
      expect([stored.sites.length, stored.consolidationMembers.length]).toEqual([200, 500]);
    }, 60_000);

    it('judges a save of every member at its bound in the widest text, rather than refusing it as too large', async () => {
      // The limit is the arithmetic its docblock states.
      expect(ENTITY_WRITE_BODY_LIMIT).toBe(858_747);
      const widest = '—';
      const body = JSON.stringify({
        name: widest.repeat(200),
        legalForm: widest.repeat(40),
        idno: widest.repeat(13),
        lei: widest.repeat(20),
        registeredAddressLine1: widest.repeat(200),
        registeredAddressLine2: widest.repeat(200),
        registeredLocality: widest.repeat(120),
        registeredPostalCode: widest.repeat(20),
        reportContactName: widest.repeat(200),
        reportContactEmail: `${'a'.repeat(64)}@${'b'.repeat(251)}.md`,
        naceCodes: Array.from({ length: 50 }, (_, index) => `2.1:${String(10 + (index % 90)).padStart(2, '0')}.71`),
        consolidationBasis: 'consolidated',
        sites: Array.from({ length: 200 }, () => ({ id: '01930000-0000-7000-8000-000000000261', ...site(widest) })),
        consolidationMembers: Array.from({ length: 500 }, () => ({
          id: '01930000-0000-7000-8000-000000000261',
          name: widest.repeat(200),
          idno: widest.repeat(13),
          lei: widest.repeat(20),
          countryCode: 'MD',
        })),
      });
      // Inside the limit by about an eighth of it — the allowance each site's and subsidiary's envelope keeps over the
      // under 180 bytes it takes — and the largest body the DTO admits, near enough.
      expect(Buffer.byteLength(body)).toBeGreaterThan(ENTITY_WRITE_BODY_LIMIT * 0.85);
      expect(Buffer.byteLength(body)).toBeLessThanOrEqual(ENTITY_WRITE_BODY_LIMIT);

      // Read and judged — an IDNO of dashes is refused for its shape. A 413 here would be the limit sized short.
      const response = await writeEntity('patch', body);
      expect(response.status).not.toBe(413);
      expect(response.status).toBe(400);
      expect((response.body as Problem).type).not.toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
    }, 60_000);

    it.each(['post', 'patch'] as const)('answers a %s past its own limit 413, before reading it', async (method) => {
      const response = await writeEntity(method, bodyOfBytes(ENTITY_WRITE_BODY_LIMIT + 1, 'name'));
      expect(response.status).toBe(413);
      expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
    });

    it('keeps the default on the routes beside them', async () => {
      // The archive shares the entity's prefix and takes no body worth more; its parser is the default.
      const response = await http()
        .post(`/api/v1/entities/${entityId}/archive`)
        .set(admin.authorization)
        .set('content-type', 'application/json')
        .send(bodyOfBytes(DEFAULT_JSON_BODY_LIMIT + 1, 'reason'));
      expect(response.status).toBe(413);
    });
  });

  describe('A-04’s mapping publication (task 261)', () => {
    /** An element key of `length` characters, as the key's pattern admits. */
    const elementKey = (length: number, index: number) => `E${String(index).padStart(4, '0')}`.padEnd(length, 'x');
    const revisionRead = async () =>
      (
        (await asOperator(http().get('/api/v1/admin/taxonomy')).expect(200)).body as {
          object: { mappings: { from: string; to: string; revision: number }[] };
        }
      ).object.mappings.find((mapping) => mapping.from === '2026-02-01' && mapping.to === '2026-05-01')?.revision ?? 0;

    it('judges 1,000 fields at the key’s bound, rather than refusing them as too large', async () => {
      expect(MAPPING_WRITE_BODY_LIMIT).toBe(320_024);
      const body = JSON.stringify({
        determination: 'breaking',
        fields: Array.from({ length: 1_000 }, (_, index) => ({ element: elementKey(255, index), change: 'altered' })),
        expectedRevision: await revisionRead(),
      });
      expect(Buffer.byteLength(body)).toBeGreaterThan(MAPPING_WRITE_BODY_LIMIT * 0.9);
      expect(Buffer.byteLength(body)).toBeLessThanOrEqual(MAPPING_WRITE_BODY_LIMIT);

      // Read, admitted by the DTO, and refused by the use case — neither version holds these fields — so nothing is
      // published. A DTO refusal would list its `errors`; a 413 would be the limit sized short.
      const response = await writeMapping(body);
      expect(response.status).toBe(400);
      expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.ValidationFailed}`);
      expect((response.body as Problem).errors).toBeUndefined();
    }, 60_000);

    it('refuses a key one character past its bound at the DTO', async () => {
      const response = await writeMapping(
        JSON.stringify({
          determination: 'breaking',
          fields: [{ element: elementKey(256, 0), change: 'removed' }],
          expectedRevision: await revisionRead(),
        }),
      );
      expect(response.status).toBe(400);
      expect((response.body as Problem).errors).toEqual([
        'fields.0.element must be shorter than or equal to 255 characters',
      ]);
    });

    it('answers a mapping past its own limit 413, before reading it', async () => {
      const response = await writeMapping(bodyOfBytes(MAPPING_WRITE_BODY_LIMIT + 1, 'determination'));
      expect(response.status).toBe(413);
      expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
    });
  });

  describe('A-03’s draft save, bounded by the default limit (task 261)', () => {
    /** A topic's draft whose body is exactly `size` bytes, its summary in a three-byte dash. */
    const draftOfBytes = (size: number): string => {
      const prefix = '{"payload":{"order":90,"locales":{"ro":{"title":"Limită","summary":"';
      const suffix = '"}}}}';
      const room = size - Buffer.byteLength(prefix) - Buffer.byteLength(suffix);
      const body = `${prefix}${'—'.repeat(Math.floor(room / 3))}${'a'.repeat(room % 3)}${suffix}`;
      expect(Buffer.byteLength(body)).toBe(size);
      return body;
    };

    it('saves a draft of the default limit exactly', async () => {
      // The bound is Express's own default, 100 KiB, which the draft's DTO states.
      expect(DEFAULT_JSON_BODY_LIMIT).toBe(102_400);
      const response = await saveDraft(draftOfBytes(DEFAULT_JSON_BODY_LIMIT));
      expect(response.status).toBe(200);
      expect((response.body as { object: { state: string } }).object.state).toBe('draft');
    });

    it('answers a draft one byte past it 413, and saves nothing', async () => {
      const response = await saveDraft(draftOfBytes(DEFAULT_JSON_BODY_LIMIT + 1));
      expect(response.status).toBe(413);
      expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/${ProblemType.PayloadTooLarge}`);
    });
  });
});
