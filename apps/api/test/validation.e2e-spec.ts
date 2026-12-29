import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { ConfigurationPublisher } from '../src/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationStore } from '../src/infrastructure/configuration/configuration-store.service';
import { RULE_SET_READ, readRuleSet } from '@easyesg/validation';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { OMITTED_DISCLOSURES_ELEMENT } from '../src/modules/core/disclosure/models/omission.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import {
  VALIDATION_RULE_SET_CONFIG_KIND,
  VALIDATION_RULE_SET_CONFIG_SCOPE,
} from '../src/modules/core/validation/constants/validation.constants';
import { restoreSlot, snapshotSlot } from './support/configuration-slot';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

const ORG = '01930000-0000-7000-8000-0000000000a4';
const EMAILS = { admin: 'oa@validation.test', editor: 'rc@validation.test', viewer: 'vo@validation.test' };
const CHISINAU = 'Europe/Chisinau';

interface Address {
  elementKey: string;
  dimensionKey: string;
  ordinal: number;
}
interface Place extends Address {
  label: string | null;
  memberLabel: string | null;
  modules: string[];
}
interface Finding {
  rule: string;
  verdict: string;
  field: Place;
  related: Place[];
  message: string;
  params: Record<string, string>;
}
interface Counts {
  resolved: number;
  reasoned: number;
  outstanding: number;
  status: string;
}
interface Validation {
  run: { evaluatedAt: number; rulesOn: { date: string; timezone: string } } | null;
  findings: Finding[];
  rollUp: { report: Counts; modules: (Counts & { module: string; outstandingFields: Address[] })[] } | null;
}

/** The day in Chișinău, the fixture periods' zone, as the run reads *today* (FR-73 item 9). */
const todayInChisinau = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

/**
 * UC-40 over real HTTP and the real store (task 41.2; FR-40, FR-43, FR-31, FR-73 item 9; 182/17, 182/21, 182/22,
 * 182/26). The interpreter's verdicts are the corpus's (task 40.3); what is here is the run around them — the seeded
 * rule set it reads, what it replaces, what a read drops, a locked report's pin, and who may do which.
 */
describe('validation runs and their findings (task 41.2)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let admin: SignedInAccount;
  let editor: SignedInAccount;
  let viewer: SignedInAccount;
  let entityId: string;

  const http = () => request(app.getHttpServer());
  const objectOf = <T>(body: unknown): T => (body as { object: T }).object;
  const objectsOf = <T>(body: unknown): T[] => (body as { objects: T[] }).objects;
  const rulesOf = (validation: Validation): string[] => validation.findings.map((finding) => finding.rule);

  const openReport = async (
    year: number,
    entity = entityId,
    scope?: string,
  ): Promise<{ periodId: string; reportId: string }> => {
    const period = await http().post('/api/v1/periods').set(admin.authorization).send({
      reportingEntityId: entity,
      fiscalYear: year,
      periodStart: { date: `${year}-01-01`, timezone: CHISINAU },
      periodEnd: { date: `${year}-12-31`, timezone: CHISINAU },
    }).expect(201);
    const periodId = objectOf<{ id: string }>(period.body).id;
    const report = await http().post('/api/v1/reports').set(editor.authorization)
      .send({ reportingPeriodId: periodId, ...(scope === undefined ? {} : { scope }) }).expect(201);
    return { periodId, reportId: objectOf<{ id: string }>(report.body).id };
  };

  const write = (reportId: string, values: Record<string, unknown>[]) =>
    http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization).send({ values }).expect(200);

  const run = async (reportId: string, as: SignedInAccount = editor): Promise<Validation> =>
    objectOf<Validation>((await http().post(`/api/v1/reports/${reportId}/validation/runs`)
      .set(as.authorization).expect(201)).body);

  const read = async (reportId: string, as: SignedInAccount = editor): Promise<Validation> =>
    objectOf<Validation>((await http().get(`/api/v1/reports/${reportId}/validation`)
      .set(as.authorization).expect(200)).body);

  const removeFixtures = async (): Promise<void> => {
    await asOrganization(owner, ORG, (statement) => statement(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-validation-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-validation-worker');

    await removeFixtures();
    await asOrganization(owner, null, (statement) =>
      statement(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Fabrica Validare SRL', 'MD')`, [
        ORG,
      ]));

    const server = app.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    viewer = await signInFreshAccount({ server, worker, email: EMAILS.viewer });
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [editor, MEMBERSHIP_ROLE.EDITOR],
      [viewer, MEMBERSHIP_ROLE.VIEWER],
    ] as const) {
      await asOrganization(owner, ORG, (statement) =>
        statement(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [
          account.accountId,
          ORG,
          role,
        ]));
    }

    // An IDNO, which a filing needs since task 210 — the cases below are about the report's own answers.
    const entity = await http().post('/api/v1/entities').set(admin.authorization).send({
      name: 'Fabrica Validare', legalForm: 'srl', naceCodes: ['10.71'], idno: '1003600005148',
      sites: [{ name: 'Fabrica', locality: 'Chișinău', countryCode: 'MD' }],
    }).expect(201);
    entityId = objectOf<{ id: string }>(entity.body).id;
  }, 180_000);

  afterAll(async () => {
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await removeFixtures();
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  beforeEach(async () => {
    // The periods take their reports, runs and findings with them: every validation table cascades from the report.
    await asOrganization(owner, ORG, (statement) =>
      statement(`DELETE FROM core.reporting_period WHERE organization_id = $1`, [ORG]));
  });

  it('answers no run for a report never validated', async () => {
    const { reportId } = await openReport(2026);
    expect(await read(reportId)).toEqual({ run: null, findings: [], rollUp: null });
  });

  it('runs on an incomplete report against the seeded set, stores what it finds, and reads it back (FR-43 AC-1)', async () => {
    const { reportId } = await openReport(2026);
    const ran = await run(reportId);

    // The template's own required B1 field, unanswered on a new report (182/24).
    expect(rulesOf(ran)).toContain('b1-turnover');
    expect(ran.findings.find((finding) => finding.rule === 'b1-turnover')).toEqual({
      rule: 'b1-turnover',
      verdict: 'missing',
      // Named and placed for the reader since task 42.2 — the step read's label, in the request's (source) locale, and
      // the module that presents it, so S-08 names a field in a module the browser has not read.
      field: { elementKey: 'Turnover', dimensionKey: '', ordinal: 0, label: 'Cifra de afaceri', memberLabel: null, position: null, modules: ['B1'] },
      related: [],
      message: 'validation.required',
      params: {},
    });
    // An open period reads today's rules, in its own zone (FR-73 item 9).
    expect(ran.run?.rulesOn).toEqual({ date: todayInChisinau(), timezone: CHISINAU });
    expect(await read(reportId)).toEqual(ran);
  });

  it('finds the same over unchanged answers, and clears a corrected field’s finding (FR-43 AC-2, AC-3)', async () => {
    const { reportId } = await openReport(2026);
    const first = await run(reportId);
    expect((await run(reportId)).findings).toEqual(first.findings);

    await write(reportId, [{ elementKey: 'Turnover', valueNumeric: '1250000', state: DISCLOSURE_STATE.OK }]);
    const corrected = await run(reportId);
    expect(rulesOf(corrected)).not.toContain('b1-turnover');
    // Replaced, not accumulated: exactly one finding fewer, nothing stale left behind.
    expect(corrected.findings).toHaveLength(first.findings.length - 1);
  });

  it('reads the last run as it left it after an edit, until the next run (FR-43 AC-8)', async () => {
    const { reportId } = await openReport(2026);
    await run(reportId);
    await write(reportId, [{ elementKey: 'Turnover', valueNumeric: '1250000', state: DISCLOSURE_STATE.OK }]);
    expect(rulesOf(await read(reportId))).toContain('b1-turnover');
  });

  it('drops at read a finding whose section has been declared omitted since, and finds nothing there next run (FR-31 AC-3; 182/26)', async () => {
    const { reportId } = await openReport(2026);
    await run(reportId);
    await write(reportId, [
      {
        elementKey: OMITTED_DISCLOSURES_ELEMENT,
        valueText: 'vsme:B1BasisForPreparationAndOtherUndertakingSGeneralInformationMember',
        state: DISCLOSURE_STATE.OK,
      },
    ]);

    // Turnover sits in that section, so its finding is not returned — though the run that found it is unchanged.
    expect(rulesOf(await read(reportId))).not.toContain('b1-turnover');
    // And a new run does not raise it: the section is satisfied by its declaration, not suppressed.
    expect(rulesOf(await run(reportId))).not.toContain('b1-turnover');
  });

  it('flags a URL by its form alone, and the address verbatim (FR-40 AC-13)', async () => {
    const { reportId } = await openReport(2026);
    await write(reportId, [
      { elementKey: 'ReportContainsDisclosuresFromThePreviousReportingPeriodThatRemainUnchanged', valueBoolean: true, state: DISCLOSURE_STATE.OK },
      { elementKey: 'LinkToPreviousReportContainingDisclosuresThatRemainUnchanged', valueText: 'www.example.md/raport', state: DISCLOSURE_STATE.OK },
    ]);
    const finding = (await run(reportId)).findings.find((candidate) => candidate.rule === 'b1-previous-report-link-address');
    expect(finding).toMatchObject({ verdict: 'invalid_url', params: { value: 'www.example.md/raport' } });
  });

  it('flags a movement beyond ±50% against the prior period (FR-46 item 3; 182/28)', async () => {
    const prior = await openReport(2025);
    await write(prior.reportId, [{ elementKey: 'NumberOfEmployees', valueNumeric: '10', state: DISCLOSURE_STATE.OK }]);
    const { reportId } = await openReport(2026);
    await write(reportId, [{ elementKey: 'NumberOfEmployees', valueNumeric: '16', state: DISCLOSURE_STATE.OK }]);

    const moved = (await run(reportId)).findings.find((finding) => finding.rule === 'year-over-year');
    expect(moved).toMatchObject({
      verdict: 'inconsistency',
      field: { elementKey: 'NumberOfEmployees' },
      params: { prior: '10', current: '16', change: '6' },
    });
  });

  it('compares B3’s breakdown with the total energy, every figure in the unit its field serves (OQ-22, task 290)', async () => {
    const { reportId } = await openReport(2026);
    const step = objectOf<{ fields: { elementKey: string; unitCodes: string[] }[] }>(
      (await http().get(`/api/v1/reports/${reportId}/modules/B3`).set(editor.authorization).expect(200)).body,
    );
    // The unit a client sends is the one the field serves, so a field serving none stores none — which is how this
    // check stayed silent on every report until fuels and self-generated electricity had theirs.
    const megawattHours = (elementKey: string, valueNumeric: string, dimensionKey?: string) => {
      const unitCode = step.fields.find((field) => field.elementKey === elementKey)?.unitCodes[0];
      return {
        elementKey, valueNumeric, state: DISCLOSURE_STATE.OK,
        ...(dimensionKey === undefined ? {} : { dimensionKey }),
        ...(unitCode === undefined ? {} : { unitCode }),
      };
    };
    const FUELS = 'EnergyConsumptionFromFuels';
    const BREAKDOWN = 'b3-energy-breakdown';
    await write(reportId, [
      megawattHours('TotalEnergyConsumption', '100'),
      megawattHours('EnergyConsumptionFromElectricity', '60', 'NonRenewableEnergyMember'),
      megawattHours('EnergyConsumptionFromSelfGeneratedElectricity', '5', 'RenewableEnergyMember'),
      megawattHours(FUELS, '50', 'NonRenewableEnergyMember'),
    ]);
    expect((await run(reportId)).findings.find((finding) => finding.rule === BREAKDOWN)).toMatchObject({
      verdict: 'inconsistency',
      params: { parts: '115', total: '100' },
    });

    // A figure saved before the field had a unit holds none, and no unit is assumed for it: the check says nothing
    // until the figure is entered again.
    await write(reportId, [
      { elementKey: FUELS, dimensionKey: 'NonRenewableEnergyMember', valueNumeric: '50', state: DISCLOSURE_STATE.OK },
    ]);
    expect(rulesOf(await run(reportId))).not.toContain(BREAKDOWN);
    await write(reportId, [megawattHours(FUELS, '50', 'NonRenewableEnergyMember')]);
    expect(rulesOf(await run(reportId))).toContain(BREAKDOWN);
  });

  describe('a locked period (182/21; FR-73 item 9)', () => {
    const lock = (periodId: string) =>
      http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);

    it('validates a locked report and stores its findings, its rules read as at the lock day (FR-43 AC-7)', async () => {
      const { periodId, reportId } = await openReport(2026);
      await lock(periodId);
      const ran = await run(reportId);
      expect(rulesOf(ran)).toContain('b1-turnover');
      expect(ran.run?.rulesOn.date).toBe(todayInChisinau());
      expect(await read(reportId)).toEqual(ran);
    });

    it('keeps a locked report on the rule set its lock pinned, while an open one takes a later rule (FR-73 AC-7)', async () => {
      const locked = await openReport(2026);
      await lock(locked.periodId);
      const open = await openReport(2027);

      const store = app.get(ConfigurationStore);
      const shipped = store.get<{ rules: Record<string, unknown>[] }>({
        kind: VALIDATION_RULE_SET_CONFIG_KIND,
        scope: VALIDATION_RULE_SET_CONFIG_SCOPE,
      });
      expect(shipped).toBeDefined();
      const later = {
        id: 'b9-later-rule',
        kind: 'required',
        verdict: 'missing',
        message: 'validation.required',
        fields: [{ element: 'NumberOfRecordableWorkRelatedAccidentsInTheReportingPeriod' }],
      };
      // What the slot held and who published it, put back afterwards (task 172): a developer's store may hold an
      // operator's rule set, and restoring the seed's under no publisher would let the next `config:seed` replace it.
      const slot = await snapshotSlot(app, {
        kind: VALIDATION_RULE_SET_CONFIG_KIND,
        scope: VALIDATION_RULE_SET_CONFIG_SCOPE,
      });
      try {
        // A whole-window replacement — the only change the publisher can make to the seed's one window.
        await app.get(ConfigurationPublisher).publish({
          kind: VALIDATION_RULE_SET_CONFIG_KIND,
          scope: VALIDATION_RULE_SET_CONFIG_SCOPE,
          payload: { rules: [...(shipped?.payload.rules ?? []), later] },
        });
        await store.refreshIfStale();

        expect(rulesOf(await run(open.reportId))).toContain('b9-later-rule');
        expect(rulesOf(await run(locked.reportId))).not.toContain('b9-later-rule');
      } finally {
        await restoreSlot(app, slot, shipped?.payload ?? { rules: [] });
        await store.refreshIfStale();
      }
    });
  });

  /**
   * Task 80.2 (FR-177 AC-5): C is checked and rolled up by the mechanisms B is, from the same rule set — and a Basic
   * report's verdicts are what they would be were there no C at all.
   */
  describe('the Comprehensive Module, validated as the Basic is (task 80.2)', () => {
    const verdicts = (validation: Validation) => ({ findings: validation.findings, rollUp: validation.rollUp });

    it('gives a Basic report the same findings and roll-up whether or not the rule set carries C’s rules', async () => {
      const { reportId } = await openReport(2031);
      await write(reportId, [
        { elementKey: 'Assets', valueNumeric: '500', state: DISCLOSURE_STATE.OK },
        { elementKey: 'PubliclyAvailableDisclosure', valueBoolean: true, state: DISCLOSURE_STATE.OK },
      ]);
      const withC = verdicts(await run(reportId));
      expect(withC.findings.length).toBeGreaterThan(0);

      const store = app.get(ConfigurationStore);
      const shipped = store.get<{ rules: { id: string }[] }>({
        kind: VALIDATION_RULE_SET_CONFIG_KIND,
        scope: VALIDATION_RULE_SET_CONFIG_SCOPE,
      });
      const basicOnly = (shipped?.payload.rules ?? []).filter((rule) => !/^c\d/u.test(rule.id));
      // The seeded set does carry C's rules, or the comparison below would compare a set with itself.
      expect(basicOnly.length).toBeLessThan(shipped?.payload.rules.length ?? 0);
      const slot = await snapshotSlot(app, { kind: VALIDATION_RULE_SET_CONFIG_KIND, scope: VALIDATION_RULE_SET_CONFIG_SCOPE });
      try {
        await app.get(ConfigurationPublisher).publish({
          kind: VALIDATION_RULE_SET_CONFIG_KIND,
          scope: VALIDATION_RULE_SET_CONFIG_SCOPE,
          payload: { rules: basicOnly },
        });
        await store.refreshIfStale();
        // Byte for byte: every finding with its field, words and params, and every module's counts and status.
        expect(JSON.stringify(verdicts(await run(reportId)))).toBe(JSON.stringify(withC));
      } finally {
        await restoreSlot(app, slot, shipped?.payload ?? { rules: [] });
        await store.refreshIfStale();
      }
    });

    it('rolls a Comprehensive report up over B1 … B11 and C1 … C9, naming its C findings by their fields', async () => {
      const { reportId } = await openReport(2032, entityId, 'basic_and_comprehensive');
      const { findings, rollUp } = await run(reportId);
      expect(rollUp?.modules.map((module) => module.module)).toEqual([
        'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11',
        'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9',
      ]);
      // C1's three narratives the template always asks, each named in the reader's words and placed in C1.
      const c1 = findings.filter((finding) => finding.rule.startsWith('c1-'));
      expect(c1.map((finding) => finding.rule).sort()).toEqual(['c1-business-relationships', 'c1-markets', 'c1-products-and-services']);
      for (const finding of c1) {
        expect(finding.field.modules).toEqual(['C1']);
        expect(finding.field.label).not.toBeNull();
      }
      expect(rollUp?.modules.find((module) => module.module === 'C1')).toMatchObject({ outstanding: 3, status: 'not_started' });
    });
  });

  /**
   * Task 41.3 (FR-41; 182/18, 182/19): what a run comes to, and readiness read from it. A Basic report is made to
   * have nothing outstanding the short way — every module but B1 declared omitted (FR-31), and B1's required fields
   * declared not available with a reason (FR-32), which counts as reasoned.
   */
  describe('the roll-up and readiness to file (task 41.3)', () => {
    const OMITTED_MODULES = [
      'B2-PracticesPoliciesAndFutureInitiativesForTransitioningTowardsAMoreSustainableEconomyMember',
      'B3-EnergyAndGreenhouseGasEmissionsMember',
      'B4-PollutionOfAirWaterAndSoilMember',
      'B5-BiodiversityMember',
      'B6-WaterMember',
      'B7-ResourceUseCircularEconomyAndWasteManagementMember',
      'B8-WorkforceGeneralCharacteristicsMember',
      'B9-WorkforceHealthAndSafetyMember',
      'B10-WorkforceRemunerationCollectiveBargainingAndTrainingMember',
      'B11-ConvictionsAndFinesForCorruptionAndBriberyMember',
    ];
    const B1_REQUIRED = [
      'BasisForPreparation', 'BasisForReporting', 'UndertakingsLegalForm', 'NaceSectorClassificationCodes', 'Assets',
      'Turnover', 'NumberOfEmployees', 'EmployeeCountingMethodology', 'TypeOfNumberOfEmployees',
      'CountryOfPrimaryOperationsAndLocationOfSignificantAssets', 'AddressOfSite', 'PostalCodeOfSite', 'CityOfSite',
      'CountryOfSite', 'GPSLocationOfSite',
    ];
    const statusOf = async (reportId: string): Promise<string> =>
      objectOf<{ status: string }>((await http().get(`/api/v1/reports/${reportId}`).set(editor.authorization)
        .expect(200)).body).status;
    const periodStatusOf = async (periodId: string): Promise<string | undefined> =>
      objectOf<{ report: { status: string } | null }>((await http().get(`/api/v1/periods/${periodId}`)
        .set(editor.authorization).expect(200)).body).report?.status;
    const makeComplete = (reportId: string) =>
      write(reportId, [
        {
          elementKey: OMITTED_DISCLOSURES_ELEMENT,
          valueText: OMITTED_MODULES.map((member) => `vsme:${member}`).join(' '),
          state: DISCLOSURE_STATE.OK,
        },
        // The basis for preparation is the report's scope, and only the scope's option is admitted (task 78.3).
        { elementKey: 'BasisForPreparation', valueText: 'vsme:OptionABasicModuleOnlyMember', state: DISCLOSURE_STATE.OK },
        ...B1_REQUIRED.filter((elementKey) => elementKey !== 'BasisForPreparation').map((elementKey) => ({
          elementKey,
          state: DISCLOSURE_STATE.NOT_AVAILABLE,
          notAvailableReason: 'Informația nu este disponibilă',
        })),
      ]);

    it('counts per module and for the report, a status beside each and no percentage (FR-41 AC-7, AC-6)', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [{ elementKey: 'Assets', valueNumeric: '500', state: DISCLOSURE_STATE.OK }]);
      const { rollUp } = await run(reportId);

      const b1 = rollUp?.modules.find((module) => module.module === 'B1');
      // The assets typed, and the entity's IDNO, which its record answers (task 210).
      expect(b1).toMatchObject({ resolved: 2, reasoned: 0, status: 'in_progress' });
      expect(b1?.outstanding).toBeGreaterThan(0);
      expect(b1?.outstandingFields).toContainEqual({ elementKey: 'Turnover', dimensionKey: '', ordinal: 0 });
      // A Basic report's modules, in the standard's order, and no Comprehensive one.
      expect(rollUp?.modules.map((module) => module.module)).toEqual([
        'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11',
      ]);
      expect(rollUp?.modules.find((module) => module.module === 'B11')?.status).toBe('not_started');
      // Counts and a status, and nothing else — no percentage anywhere a surface could print one (182/18).
      expect(Object.keys(rollUp?.report ?? {}).sort()).toEqual(['outstanding', 'reasoned', 'resolved', 'status']);
      expect(Object.keys(b1 ?? {}).sort()).toEqual([
        'module', 'outstanding', 'outstandingFields', 'reasoned', 'resolved', 'status',
      ]);
    });

    /**
     * S-06's and S-05's completion columns (task 42.2; FR-23 AC-7, FR-25 AC-3; §12.5.6's task-42 row (f)): the list reads
     * carry the run's own summary, the same counts the roll-up states, and none for a report never checked.
     */
    it('carries the last run’s summary on the report list and the period, as the roll-up counts it — and none before a run', async () => {
      interface Summary {
        modulesComplete: number;
        modulesCounted: number;
        outstanding: number;
      }
      const listed = async (reportId: string): Promise<Summary | null | undefined> =>
        objectsOf<{ id: string; validation: Summary | null }>(
          (await http().get('/api/v1/reports').set(editor.authorization).expect(200)).body,
        ).find((report) => report.id === reportId)?.validation;
      const ofPeriod = async (periodId: string): Promise<Summary | null | undefined> =>
        objectOf<{ report: { validation: Summary | null } | null }>((await http().get(`/api/v1/periods/${periodId}`)
          .set(editor.authorization).expect(200)).body).report?.validation;

      const { periodId, reportId } = await openReport(2026);
      expect(await listed(reportId)).toBeNull();
      expect(await ofPeriod(periodId)).toBeNull();

      await makeComplete(reportId);
      const { rollUp } = await run(reportId);
      const expected: Summary = {
        modulesComplete: (rollUp?.modules ?? []).filter((module) => module.status === 'complete').length,
        modulesCounted: rollUp?.modules.length ?? -1,
        outstanding: rollUp?.report.outstanding ?? -1,
      };
      // Every Basic module but B1 omitted, and B1 answered or reasoned whole: one module counted, and it complete.
      expect(expected).toEqual({ modulesComplete: 1, modulesCounted: 1, outstanding: 0 });
      expect(await listed(reportId)).toEqual(expected);
      expect(await ofPeriod(periodId)).toEqual(expected);
    });

    it('reads ready to file once a run leaves nothing outstanding, on the report and on its period (AC-8)', async () => {
      const { periodId, reportId } = await openReport(2026);
      await makeComplete(reportId);
      expect(await statusOf(reportId)).toBe('open');

      const { rollUp, findings } = await run(reportId);
      expect(findings).toEqual([]);
      expect(rollUp?.report).toMatchObject({ outstanding: 0, status: 'complete' });
      expect(await statusOf(reportId)).toBe('ready_to_file');
      expect(await periodStatusOf(periodId)).toBe('ready_to_file');
    });

    it('stays ready until a run finds something, then no longer is — no user act sets either (AC-8)', async () => {
      const { reportId } = await openReport(2026);
      await makeComplete(reportId);
      await run(reportId);
      // An answer withdrawn is not a run: readiness is as current as the last run (182/19).
      await write(reportId, [{ elementKey: 'Turnover', state: DISCLOSURE_STATE.OK }]);
      expect(await statusOf(reportId)).toBe('ready_to_file');

      expect(rulesOf(await run(reportId))).toContain('b1-turnover');
      expect(await statusOf(reportId)).toBe('open');
    });

    it('is not ready where a run finds nothing because nothing is counted — every module omitted reads not started', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [
        {
          elementKey: OMITTED_DISCLOSURES_ELEMENT,
          valueText: ['B1-BasisForPreparationMember', ...OMITTED_MODULES].map((member) => `vsme:${member}`).join(' '),
          state: DISCLOSURE_STATE.OK,
        },
      ]);
      const { findings, rollUp } = await run(reportId);
      expect(findings).toEqual([]);
      expect(rollUp?.report).toEqual({ resolved: 0, reasoned: 0, outstanding: 0, status: 'not_started' });
      expect(await statusOf(reportId)).toBe('open');
    });

    it('reads a locked period’s report as locked, however ready its last run left it', async () => {
      const { periodId, reportId } = await openReport(2026);
      await makeComplete(reportId);
      await run(reportId);
      await http().post(`/api/v1/periods/${periodId}/lock`).set(admin.authorization).expect(200);
      expect(await statusOf(reportId)).toBe('locked');
    });

    /**
     * FR-16's behaviour 6 (task 210; AC-11, AC-12; §12.5.6's task-210 row): the entity's IDNO is a field its record
     * answers, which the seeded rule set requires — so a report otherwise complete is not ready to file without one.
     */
    describe('the entity’s IDNO, which a filing needs (task 210)', () => {
      const entityWithoutIdno = async (): Promise<string> =>
        objectOf<{ id: string }>((await http().post('/api/v1/entities').set(admin.authorization).send({
          name: `Fabrica fără IDNO ${randomUUID().slice(0, 8)}`, legalForm: 'srl',
        }).expect(201)).body).id;

      it('finds it missing in B1, named as S-13 names it, and the report is not ready to file (AC-11)', async () => {
        const bare = await entityWithoutIdno();
        const { periodId, reportId } = await openReport(2026, bare);
        await makeComplete(reportId);
        const { findings, rollUp } = await run(reportId);

        expect(findings).toEqual([
          {
            rule: 'b1-entity-idno',
            verdict: 'missing',
            field: { elementKey: 'entity:idno', dimensionKey: '', ordinal: 0, label: 'IDNO', memberLabel: null, position: null, modules: ['B1'] },
            related: [],
            message: 'validation.entity_idno',
            params: {},
          },
        ]);
        expect(rollUp?.modules.find((module) => module.module === 'B1')).toMatchObject({
          outstanding: 1,
          outstandingFields: [{ elementKey: 'entity:idno', dimensionKey: '', ordinal: 0 }],
        });
        expect(await statusOf(reportId)).toBe('open');
        expect(await periodStatusOf(periodId)).toBe('open');
        // Kept by a read, whose scope is the run's (182/26).
        expect(rulesOf(await read(reportId))).toEqual(['b1-entity-idno']);
      });

      it('clears once the administrator records it, and the report reads ready — the entity as it stands (AC-12)', async () => {
        const bare = await entityWithoutIdno();
        const { reportId } = await openReport(2026, bare);
        await makeComplete(reportId);
        const before = await run(reportId);

        await http().patch(`/api/v1/entities/${bare}`).set(admin.authorization).send({ idno: '1017600033216' }).expect(200);
        const after = await run(reportId);
        expect(after.findings).toEqual([]);
        // Resolved in B1 now, where it was outstanding.
        const b1 = (validation: Validation) => validation.rollUp?.modules.find((module) => module.module === 'B1');
        expect(b1(after)?.resolved).toBe((b1(before)?.resolved ?? -1) + 1);
        expect(await statusOf(reportId)).toBe('ready_to_file');
      });

      it('is among the rules the browser reads, its field in the report’s scope (task 42.1)', async () => {
        const { reportId } = await openReport(2026, await entityWithoutIdno());
        const rules = objectOf<{ ruleSet: { rules: { id: string }[] }; scope: string[] }>(
          (await http().get(`/api/v1/reports/${reportId}/validation/rules`).set(editor.authorization).expect(200)).body,
        );
        expect(rules.ruleSet.rules.map((rule) => rule.id)).toContain('b1-entity-idno');
        expect(rules.scope).toContain('entity:idno');
      });
    });
  });

  /**
   * The values a computed figure is worked out from, required on their own boxes (task 254; FR-29, FR-40; §12.5.6's
   * task-254 row (1)): a finding asks for what a reporter can type, never for the figure the platform computes.
   */
  describe('the values a computed figure is worked out from (task 254)', () => {
    const COVERED = 'NumberOfEmployeesCoveredByCollectiveBargainingAgreements';
    const COVERAGE = 'PercentageOfEmployeesCoveredByCollectiveBargainingAgreements';
    const headcount = { elementKey: 'NumberOfEmployees', valueNumeric: '40', state: DISCLOSURE_STATE.OK };

    it('finds a missing input on its box, named and placed in its figure’s module, and nothing on any figure', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [headcount]);
      const { findings } = await run(reportId);

      const coverage = findings.find((finding) => finding.rule === 'b10-collective-bargaining');
      const { label, ...placed } = coverage?.field ?? { label: null };
      expect(placed).toEqual({ elementKey: `input:${COVERED}`, dimensionKey: '', ordinal: 0, memberLabel: null, position: null, modules: ['B10'] });
      // Named as S-07 labels the box — the words, not the key.
      expect(label?.trim()).toBeTruthy();
      expect(label).not.toContain(COVERED);
      const onFigures = findings.filter((finding) =>
        [COVERAGE, 'RateOfRecordableWorkRelatedAccidentsInTheReportingPeriod', 'EmployeeTurnoverRate'].includes(
          finding.field.elementKey,
        ),
      );
      expect(onFigures).toEqual([]);
    });

    it('clears once the input is answered, and the write answers the figure it moved', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [headcount]);
      const written = await http().put(`/api/v1/reports/${reportId}/derivation-inputs`).set(editor.authorization)
        .send({ values: [{ inputKey: COVERED, valueNumeric: '10' }] }).expect(200);

      // 10 ÷ 40, shown at once on the screen that typed it rather than on the step's next read.
      const recomputed = objectOf<{ recomputed: { elementKey: string; valueNumeric: string | null }[] }>(written.body).recomputed;
      expect(recomputed.map((value) => [value.elementKey, Number(value.valueNumeric)])).toEqual([[COVERAGE, 0.25]]);
      expect(rulesOf(await run(reportId))).not.toContain('b10-collective-bargaining');
    });

    it('is in the scope the browser reads, keyed as the rule names it', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [headcount]);
      const rules = objectOf<{ scope: string[] }>(
        (await http().get(`/api/v1/reports/${reportId}/validation/rules`).set(editor.authorization).expect(200)).body,
      );
      expect(rules.scope).toContain(`input:${COVERED}`);
    });
  });

  /**
   * The rules a run would read, for the browser to evaluate inline (task 42.1; OQ-49; §12.5.6's task-42 row (1)): the
   * seeded set the package's own reader admits, the day it is read as at, and the report's scope — narrowed by an
   * omission as a run's is — read by every member and storing nothing.
   */
  describe('the rules a run would read (task 42.1)', () => {
    interface Rules {
      rulesOn: { date: string; timezone: string };
      ruleSet: unknown;
      scope: string[];
    }
    const rules = async (reportId: string, as: SignedInAccount = editor): Promise<Rules> =>
      objectOf<Rules>((await http().get(`/api/v1/reports/${reportId}/validation/rules`)
        .set(as.authorization).expect(200)).body);

    it('answers the seeded set, which the package’s reader admits, today’s day and the scope, storing no run', async () => {
      const { reportId } = await openReport(2026);
      const read = await rules(reportId);

      const admitted = readRuleSet(read.ruleSet);
      expect(admitted.outcome).toBe(RULE_SET_READ.READ);
      const ids = admitted.outcome === RULE_SET_READ.READ ? admitted.ruleSet.rules.map((rule) => rule.id) : [];
      expect(ids).toContain('b1-turnover');
      expect(read.rulesOn).toEqual({ date: todayInChisinau(), timezone: CHISINAU });
      // The run on a new report raises b1-turnover, so its element is in the scope the browser is handed.
      expect(read.scope).toContain('Turnover');
      // A read: no run was stored.
      expect((await http().get(`/api/v1/reports/${reportId}/validation`).set(editor.authorization).expect(200)).body)
        .toMatchObject({ object: { run: null } });
    });

    it('narrows the scope as a run’s narrows, when a section is declared omitted (FR-31 AC-3)', async () => {
      const { reportId } = await openReport(2026);
      await write(reportId, [
        {
          elementKey: OMITTED_DISCLOSURES_ELEMENT,
          valueText: 'vsme:B1BasisForPreparationAndOtherUndertakingSGeneralInformationMember',
          state: DISCLOSURE_STATE.OK,
        },
      ]);
      expect((await rules(reportId)).scope).not.toContain('Turnover');
    });

    it('is read by a view-only member, and answers 404 for a report the organization does not hold', async () => {
      const { reportId } = await openReport(2026);
      expect((await rules(reportId, viewer)).scope.length).toBeGreaterThan(0);
      await http().get(`/api/v1/reports/${randomUUID()}/validation/rules`).set(editor.authorization).expect(404);
    });
  });

  describe('who may do what (182/22)', () => {
    it('lets a view-only member read the findings and refuses them a run (FR-40 AC-14)', async () => {
      const { reportId } = await openReport(2026);
      const ran = await run(reportId);
      expect(await read(reportId, viewer)).toEqual(ran);
      await http().post(`/api/v1/reports/${reportId}/validation/runs`).set(viewer.authorization).expect(403);
    });

    it('lets the Organization Administrator run one', async () => {
      const { reportId } = await openReport(2026);
      expect((await run(reportId, admin)).run).not.toBeNull();
    });

    it('answers 404 for a report the organization does not hold (FR-43 AC-6)', async () => {
      await http().post(`/api/v1/reports/${randomUUID()}/validation/runs`).set(editor.authorization).expect(404);
      await http().get(`/api/v1/reports/${randomUUID()}/validation`).set(editor.authorization).expect(404);
    });
  });
});
