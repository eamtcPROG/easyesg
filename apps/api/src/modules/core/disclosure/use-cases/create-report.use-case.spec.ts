import { EntityArchivedError, IdnoCheckDigitsError } from '@api/modules/core/entity/errors/entity.errors';
import { ENTITY_STATUS } from '@api/modules/core/entity/models/reporting-entity.model';
import { anEntity, FakeReportingEntityStore } from '@api/modules/core/entity/testing/entity.fakes';
import { ManageReportingEntity } from '@api/modules/core/entity/use-cases/manage-reporting-entity.use-case';
import {
  anOrganization,
  FakeOrganizationStore,
  FakeOrganizationVocabulary,
} from '@api/modules/core/organization/testing/organization.fakes';
import { PeriodFiscalYearTakenError, PeriodNotFoundError } from '@api/modules/core/period/errors/period.errors';
import type { NewReportingPeriod } from '@api/modules/core/period/models/reporting-period.model';
import {
  aPeriod,
  FakeEntitySnapshotRefresh,
  FakeReportingPeriodStore,
  FakeTaxonomyRegistry,
} from '@api/modules/core/period/testing/period.fakes';
import { OpenReportingPeriod } from '@api/modules/core/period/use-cases/open-reporting-period.use-case';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { ReportNotEditableError } from '../errors/report.errors';
import { REPORT_SCOPE, REPORT_STATUS } from '../models/report.model';
import { aReport, FakeReportStore } from '../testing/report.fakes';
import { CreateReport, type CreateReportCommand } from './create-report.use-case';

/**
 * UC-18 — creating the report with its scope (task 31.3). Changing it later is `ChangeReportScope`'s (task 78.3).
 *
 * **The pin is what this spec is mostly about**, because it is the invariant the task exists to
 * prove rather than a column it happens to write. The assertions come in two kinds: the report
 * takes the *period's* versions rather than any current one, and no shape in the flow lets a caller
 * or the use case choose them. What no unit test can assert is the third guarantee — that `esg_app`
 * holds no `UPDATE` privilege on either column — which is why `schema-invariants.e2e-spec.ts` and
 * the e2e suite carry the other half.
 */

const AT = new Date('2026-09-01T10:00:00.000Z');
const now = () => AT;

const REGISTERED = '2026-05-01';
/** A period pinned to something else — a version the platform adopted later, or earlier. */
const SUPERSEDED = '2025-11-30';

const PERIOD_ID = '00000000-0000-0000-0000-0000000000c1';

const build = (
  options: {
    periods?: ReturnType<typeof aPeriod>[];
    reports?: ReturnType<typeof aReport>[];
    entity?: ReturnType<typeof anEntity>;
  } = {},
) => {
  const periodStore = new FakeReportingPeriodStore(options.periods ?? [aPeriod({ id: PERIOD_ID })]);
  // The store's own rows, read when the report is written — so a period opened by this very request is one it can pin from.
  const reportStore = new FakeReportStore(() => periodStore.all, options.reports ?? []);
  // The real opening over fakes: what the report's creation owes it is that it is asked, never that its rules are copied.
  const entityStore = new FakeReportingEntityStore([options.entity ?? anEntity()]);
  const organizations = new FakeOrganizationStore(anOrganization({ type: 'direct_sme' }));
  const opening = new OpenReportingPeriod(
    periodStore,
    entityStore,
    new FakeTaxonomyRegistry(),
    now,
    organizations,
  );
  // The entity's own save, for the same reason.
  const entities = new ManageReportingEntity(
    entityStore,
    organizations,
    new FakeOrganizationVocabulary(),
    new FakeEntitySnapshotRefresh(),
    now,
  );
  const useCase = new CreateReport(reportStore, periodStore, now, opening, entities);
  return {
    reportStore,
    periodStore,
    entityStore,
    useCase,
    /** A report against a period already open, asked by an editor — who may, as the Administrator may. */
    against: (reportingPeriodId: string, scope?: CreateReportCommand['scope']) =>
      useCase.create({ period: { reportingPeriodId }, scope, role: MEMBERSHIP_ROLE.EDITOR }),
  };
};

const aYear = (over: Partial<NewReportingPeriod> = {}): NewReportingPeriod => ({
  reportingEntityId: '00000000-0000-0000-0000-0000000000b1',
  fiscalYear: 2027,
  periodStart: { date: '2027-01-01', timezone: 'Europe/Chisinau' },
  periodEnd: { date: '2027-12-31', timezone: 'Europe/Chisinau' },
  dueDate: null,
  ...over,
});

describe('CreateReport', () => {
  describe('creating the report (UC-18)', () => {
    /**
     * **The default is applied here rather than at the edge**, so this asserts it from the command
     * the controller actually sends — one that names no scope at all. Defaulted in the DTO instead,
     * a caller reaching the use case any other way would create a report with no scope.
     */
    it('creates it open and Basic by default, against the period given', async () => {
      const { against } = build();

      const report = await against(PERIOD_ID);

      expect(report).toMatchObject({
        reportingPeriodId: PERIOD_ID,
        scope: REPORT_SCOPE.BASIC,
        status: REPORT_STATUS.OPEN,
      });
    });

    it('carries D-A’s Comprehensive scope where the caller asks for it (FR-177)', async () => {
      const { against } = build();

      const report = await against(PERIOD_ID, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);

      expect(report.scope).toBe(REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);
    });

    /**
     * **DR-4, stated as the difference it makes.** The period was pinned to a version the platform
     * has since moved past; the report must carry *that* one. A flow re-resolving the registry
     * would answer the current adoption here and pass every assertion that only checks the two
     * strings are equal to each other — which is why the fixture makes them differ from what is
     * registered today.
     */
    it('pins from the period, not from whatever is registered now', async () => {
      const { against } = build({
        periods: [
          aPeriod({ id: PERIOD_ID, templateVersion: SUPERSEDED, taxonomyVersion: SUPERSEDED }),
        ],
      });

      const report = await against(PERIOD_ID, REPORT_SCOPE.BASIC);

      expect(report.templateVersion).toBe(SUPERSEDED);
      expect(report.taxonomyVersion).toBe(SUPERSEDED);
      expect(report.templateVersion).not.toBe(REGISTERED);
    });

    it('refuses a period that does not exist, or belongs to another tenant', async () => {
      const { against } = build();

      await expect(against('00000000-0000-0000-0000-0000000000c9')).rejects.toBeInstanceOf(PeriodNotFoundError);
    });

    /**
     * FR-20 and §12.5.6's task-187 row: an archived entity takes no new work, and S-39 stops offering it — this is what a
     * race or another client meets. Locked too here, so the order is held: the entity is named, since reopening the
     * period would not answer it.
     */
    it('refuses to start a report on an archived entity’s period, the entity named before a lock', async () => {
      const { against, reportStore } = build({
        periods: [
          aPeriod({ id: PERIOD_ID, entityStatus: ENTITY_STATUS.ARCHIVED, lockedAt: new Date('2026-08-20T00:00:00.000Z') }),
        ],
      });

      await expect(against(PERIOD_ID)).rejects.toBeInstanceOf(EntityArchivedError);
      expect(reportStore.all).toEqual([]);
    });

    /**
     * FR-26: an editable session only where the period is open. **Not a role refusal** — FR-22's lock refuses everyone,
     * the administrator included (§12.5.6's task-31.2 row), so both roles are asked.
     */
    it.each([MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR])(
      'refuses a %s a report inside a locked period',
      async (role) => {
        const { useCase } = build({
          periods: [aPeriod({ id: PERIOD_ID, lockedAt: new Date('2026-08-20T00:00:00.000Z') })],
        });

        await expect(
          useCase.create({ period: { reportingPeriodId: PERIOD_ID }, role }),
        ).rejects.toBeInstanceOf(ReportNotEditableError);
      },
    );
  });

  /** Task 312.1: the year is opened by the use case S-14 runs, and the report is created against what it opened. */
  describe('opening the year with it (UC-56; §12.5.6’s task-312 row)', () => {
    const asAdministrator = { role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR } as const;

    it('opens the year given and creates the report against it, on the versions it pinned', async () => {
      const { useCase, periodStore } = build({ periods: [] });
      const dueDate = { date: '2028-04-30', timezone: 'Europe/Chisinau' };

      const report = await useCase.create({ period: { toOpen: aYear({ dueDate }) }, ...asAdministrator });

      expect(periodStore.opened.map((opened) => opened.period)).toEqual([aYear({ dueDate })]);
      const [opened] = periodStore.all;
      expect(report).toMatchObject({
        reportingPeriodId: opened?.id,
        scope: REPORT_SCOPE.BASIC,
        templateVersion: opened?.templateVersion,
        taxonomyVersion: opened?.taxonomyVersion,
      });
    });

    it.each([MEMBERSHIP_ROLE.EDITOR, null])(
      'refuses the year to a caller acting as %s, before anything is opened',
      async (role) => {
        const { useCase, periodStore, reportStore } = build({ periods: [] });

        await expect(useCase.create({ period: { toOpen: aYear() }, role })).rejects.toBeInstanceOf(InsufficientRoleError);
        expect(periodStore.opened).toEqual([]);
        expect(reportStore.all).toEqual([]);
      },
    );

    it('creates no report where the opening refuses the year, and answers the opening’s own refusal', async () => {
      const { useCase, reportStore } = build({
        periods: [aPeriod({ id: PERIOD_ID, reportingEntityId: aYear().reportingEntityId, fiscalYear: 2027 })],
      });

      await expect(useCase.create({ period: { toOpen: aYear() }, ...asAdministrator })).rejects.toBeInstanceOf(
        PeriodFiscalYearTakenError,
      );
      expect(reportStore.all).toEqual([]);
    });
  });

  /** Task 314: what the entity's record lacks, given with the report. The rules are the entity's own save's. */
  describe('the entity’s missing details, given with it (FR-17 AC-14 … AC-17)', () => {
    const DETAILS = { idno: '1003600158022', legalForm: 'srl', naceCodes: ['10.11'] };
    const bare = () => anEntity({ idno: null, legalForm: null, naceCodes: [] });
    const asAdministrator = { role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };

    it.each([
      ['a period already open', { reportingPeriodId: PERIOD_ID }],
      ['a year opened with it', { toOpen: aYear() }],
    ])('saves them for the entity of %s', async (_, period) => {
      const { useCase, entityStore, reportStore } = build({ entity: bare() });

      await useCase.create({ period, entityDetails: DETAILS, ...asAdministrator });

      expect(entityStore.all[0]).toMatchObject({ idno: DETAILS.idno, legalForm: 'srl', naceCodes: ['2:10.11'] });
      expect(reportStore.all).toHaveLength(1);
    });

    it('writes the entity before the year is opened, in the order every writer of both takes them', async () => {
      const { useCase, entityStore, periodStore } = build({ entity: bare() });
      let heldAtOpening: string | null | undefined;
      const open = periodStore.open.bind(periodStore);
      jest.spyOn(periodStore, 'open').mockImplementationOnce((input) => {
        heldAtOpening = entityStore.all[0].legalForm;
        return open(input);
      });

      await useCase.create({ period: { toOpen: aYear() }, entityDetails: DETAILS, ...asAdministrator });

      expect(heldAtOpening).toBe('srl');
    });

    it('keeps what the record already holds, and creates the report', async () => {
      const { useCase, entityStore, reportStore } = build({ entity: anEntity({ idno: '1003600012346' }) });

      await useCase.create({
        period: { reportingPeriodId: PERIOD_ID },
        entityDetails: { idno: DETAILS.idno },
        ...asAdministrator,
      });

      expect(entityStore.all[0].idno).toBe('1003600012346');
      expect(reportStore.all).toHaveLength(1);
    });

    it.each([MEMBERSHIP_ROLE.EDITOR, null])('refuses them to %s, writing nothing', async (role) => {
      const { useCase, entityStore, reportStore } = build({ entity: bare() });

      await expect(
        useCase.create({ period: { reportingPeriodId: PERIOD_ID }, entityDetails: DETAILS, role }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);

      expect(entityStore.all).toEqual([bare()]);
      expect(reportStore.all).toEqual([]);
    });

    it('refuses what the entity’s own save refuses, and creates nothing', async () => {
      const { useCase, reportStore } = build({ entity: bare() });

      await expect(
        useCase.create({
          period: { reportingPeriodId: PERIOD_ID },
          entityDetails: { idno: '1003600158023' },
          ...asAdministrator,
        }),
      ).rejects.toBeInstanceOf(IdnoCheckDigitsError);
      expect(reportStore.all).toEqual([]);
    });

    it('answers a period that is not there as it does without them', async () => {
      const { useCase } = build({ periods: [] });

      await expect(
        useCase.create({ period: { reportingPeriodId: PERIOD_ID }, entityDetails: DETAILS, ...asAdministrator }),
      ).rejects.toBeInstanceOf(PeriodNotFoundError);
    });
  });
});
