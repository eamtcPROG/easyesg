import { ENTITY_STATUS } from '@api/modules/core/entity/models/reporting-entity.model';
import {
  FakeReportingEntityStore,
  anEntity,
} from '@api/modules/core/entity/testing/entity.fakes';
import {
  EntityArchivedError,
  EntityNotFoundError,
} from '@api/modules/core/entity/errors/entity.errors';
import { OrganizationHoldsNoReportsError } from '@api/modules/core/organization/errors/organization.errors';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { OpenReportingPeriod } from './open-reporting-period.use-case';
import {
  FakeReportingPeriodStore,
  FakeTaxonomyRegistry,
  aPeriod,
} from '../testing/period.fakes';
import {
  PeriodDatesInvalidError,
  PeriodFiscalYearTakenError,
  PeriodNotFoundError,
  TaxonomyVersionUnavailableError,
} from '../errors/period.errors';
import type { NewReportingPeriod, ReportingPeriod } from '../models/reporting-period.model';

/**
 * UC-56 — open a reporting period (FR-21, FR-45, FR-66).
 *
 * No database, no container: the check `apps/api/CLAUDE.md` names for whether a use case is
 * framework-free. What is *not* here is deliberate — the overlap refusal, the prior-period linkage
 * and the entity snapshot are the store's, because each is a statement the database has to make
 * atomically and a fake asserting them would be asserting the fake. `test/periods.e2e-spec.ts`
 * carries those against real SQL.
 */
describe('OpenReportingPeriod (UC-56)', () => {
  const ENTITY_ID = '00000000-0000-0000-0000-0000000000b1';
  const NOW = new Date('2026-08-29T10:00:00.000Z');

  const aRequest = (over: Partial<NewReportingPeriod> = {}): NewReportingPeriod => ({
    reportingEntityId: ENTITY_ID,
    fiscalYear: 2026,
    periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
    periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
    dueDate: null,
    ...over,
  });

  const build = (
    options: {
      entity?: ReturnType<typeof anEntity>;
      registry?: FakeTaxonomyRegistry;
      periods?: ReportingPeriod[];
      organizationType?: string;
    } = {},
  ) => {
    const store = new FakeReportingPeriodStore(options.periods);
    const entities = new FakeReportingEntityStore([options.entity ?? anEntity()]);
    const registry = options.registry ?? new FakeTaxonomyRegistry();
    return {
      store,
      registry,
      useCase: new OpenReportingPeriod(
        store,
        entities,
        registry,
        () => NOW,
        new FakeOrganizationStore(anOrganization({ type: options.organizationType ?? 'direct_sme' })),
      ),
    };
  };

  describe('the organization’s type (task 116.1, FR-190)', () => {
    it('refuses a period to an advisor organization, storing nothing', async () => {
      const { useCase, store } = build({ organizationType: 'advisor' });

      await expect(useCase.open({ period: aRequest() })).rejects.toBeInstanceOf(OrganizationHoldsNoReportsError);
      expect(store.opened).toEqual([]);
    });
  });

  describe('the version pin (FR-66, DR-4)', () => {
    it('is taken from the registry and never from the request', async () => {
      const { useCase, store } = build();
      const period = await useCase.open({ period: aRequest() });

      expect(period.templateVersion).toBe('1.3.0');
      expect(period.taxonomyVersion).toBe('2026-05-01');
      // The command type has no field for either, so the assertion that matters is that the store
      // was handed what the registry said rather than anything derived here.
      expect(store.opened[0]).toMatchObject({
        templateVersion: '1.3.0',
        taxonomyVersion: '2026-05-01',
      });
    });

    /**
     * The rule with the least visible failure mode. A period backfilled for 2025 must pin what was
     * in force *then*; asking the registry about today would pin a 2025 filing to a taxonomy adopted
     * afterwards, and every assertion about the pin would still pass.
     */
    it('asks about the period’s own start date, not about today', async () => {
      const { useCase, registry } = build();
      await useCase.open({
        period: aRequest({
          fiscalYear: 2025,
          periodStart: { date: '2025-01-01', timezone: 'Europe/Chisinau' },
          periodEnd: { date: '2025-12-31', timezone: 'Europe/Chisinau' },
        }),
      });

      expect(registry.askedFor).toEqual(['2025-01-01']);
    });

    it('refuses to open a period when no version is registered', async () => {
      const { useCase } = build({ registry: new FakeTaxonomyRegistry(null) });
      await expect(useCase.open({ period: aRequest() })).rejects.toThrow(
        TaxonomyVersionUnavailableError,
      );
    });
  });

  describe('the entity', () => {
    it('refuses an entity that does not exist in the bound organization', async () => {
      const { useCase } = build();
      await expect(
        useCase.open({ period: aRequest({ reportingEntityId: '00000000-0000-0000-0000-0000000000ff' }) }),
      ).rejects.toThrow(EntityNotFoundError);
    });

    /** FR-20: an archived entity keeps its history and takes no new work. */
    it('refuses an archived entity', async () => {
      const { useCase } = build({
        entity: anEntity({ status: ENTITY_STATUS.ARCHIVED, archivedAt: NOW }),
      });
      await expect(useCase.open({ period: aRequest() })).rejects.toThrow(EntityArchivedError);
    });
  });

  describe('the dates (NFR-34)', () => {
    it('accepts a period whose boundaries are real days in a real zone', async () => {
      const { useCase } = build();
      const period = await useCase.open({ period: aRequest() });
      expect(period.periodStart).toEqual({ date: '2026-01-01', timezone: 'Europe/Chisinau' });
      expect(period.periodEnd).toEqual({ date: '2026-12-31', timezone: 'Europe/Chisinau' });
    });

    it('refuses an end before the start', async () => {
      const { useCase } = build();
      await expect(
        useCase.open({
          period: aRequest({ periodEnd: { date: '2025-12-31', timezone: 'Europe/Chisinau' } }),
        }),
      ).rejects.toThrow(PeriodDatesInvalidError);
    });

    /**
     * The case a regex alone admits: `2026-02-30` has the right shape and `Date` rolls it forward to
     * 2 March, so without the round-trip a boundary nobody typed would be stored — and a fiscal year
     * settled by a silent correction.
     */
    it('refuses a date that is not a real calendar day', async () => {
      const { useCase } = build();
      await expect(
        useCase.open({
          period: aRequest({ periodEnd: { date: '2026-02-30', timezone: 'Europe/Chisinau' } }),
        }),
      ).rejects.toThrow(PeriodDatesInvalidError);
    });

    it('refuses a zone the tz database does not carry', async () => {
      const { useCase } = build();
      await expect(
        useCase.open({
          period: aRequest({ periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinaw' } }),
        }),
      ).rejects.toThrow(PeriodDatesInvalidError);
    });

    it('refuses a due date that is not a real day, and admits one that is', async () => {
      const { useCase } = build();
      await expect(
        useCase.open({
          period: aRequest({ dueDate: { date: '2027-13-01', timezone: 'Europe/Chisinau' } }),
        }),
      ).rejects.toThrow(PeriodDatesInvalidError);

      const period = await useCase.open({
        period: aRequest({ dueDate: { date: '2027-03-31', timezone: 'Europe/Chisinau' } }),
      });
      expect(period.dueDate).toEqual({ date: '2027-03-31', timezone: 'Europe/Chisinau' });
    });

    /**
     * A due date **before** the period end is admitted on purpose. FR-21 draws a conceptual
     * distinction — the date the report must be complete is not the date the period ends — and not
     * an ordering; an undertaking with an internal deadline ahead of its own year end is doing
     * something sensible that a `>` check would refuse.
     */
    it('admits a due date before the period end, which FR-21 does not forbid', async () => {
      const { useCase } = build();
      const period = await useCase.open({
        period: aRequest({ dueDate: { date: '2026-12-15', timezone: 'Europe/Chisinau' } }),
      });
      expect(period.dueDate?.date).toBe('2026-12-15');
    });
  });

  /**
   * FR-21 behaviour 4 and AC-13 (task 186). The fake models the store's read and not its constraint, so each refusal
   * here is the use case's own; that the database refuses too, and that a race answers the same, is the e2e suite's.
   */
  describe('one period per fiscal year', () => {
    const Y2027 = aPeriod({
      id: '00000000-0000-0000-0000-0000000000c9',
      fiscalYear: 2027,
      periodStart: { date: '2027-01-01', timezone: 'Europe/Chisinau' },
      periodEnd: { date: '2027-12-31', timezone: 'Europe/Chisinau' },
    });

    /**
     * The commonest repeat — the same year opened again with its own calendar dates — which also overlaps. Refused for
     * the year, and before anything else is asked: the pin is not resolved and the store is never asked to write.
     */
    it('refuses a year the entity already holds, before the pin is asked or anything is written', async () => {
      const { useCase, store, registry } = build({ periods: [aPeriod()] });

      await expect(useCase.open({ period: aRequest() })).rejects.toThrow(PeriodFiscalYearTakenError);
      expect(store.opened).toEqual([]);
      expect(registry.askedFor).toEqual([]);
    });

    it('refuses it whatever the dates, so a transition period needs a year of its own', async () => {
      const { useCase } = build({ periods: [aPeriod()] });
      await expect(
        useCase.open({
          period: aRequest({
            periodStart: { date: '2027-01-01', timezone: 'Europe/Chisinau' },
            periodEnd: { date: '2027-06-30', timezone: 'Europe/Chisinau' },
          }),
        }),
      ).rejects.toThrow(PeriodFiscalYearTakenError);
    });

    it('admits the same year for another entity', async () => {
      const { useCase } = build({
        periods: [aPeriod({ reportingEntityId: '00000000-0000-0000-0000-0000000000b9' })],
      });
      const period = await useCase.open({ period: aRequest() });
      expect(period.fiscalYear).toBe(2026);
    });

    it('refuses an edit moving a period onto a year the entity holds, and leaves the period as it was', async () => {
      const { useCase, store } = build({ periods: [aPeriod(), Y2027] });

      await expect(useCase.update({ periodId: Y2027.id, patch: { fiscalYear: 2026 } })).rejects.toThrow(
        PeriodFiscalYearTakenError,
      );
      expect(store.all.find((row) => row.id === Y2027.id)?.fiscalYear).toBe(2027);
    });

    /** Every save S-14 sends names the year, the period's own included, and its own year is not another's. */
    it('admits an edit that names the period’s own year', async () => {
      const { useCase } = build({ periods: [aPeriod(), Y2027] });
      const updated = await useCase.update({
        periodId: Y2027.id,
        patch: { fiscalYear: 2027, dueDate: { date: '2028-04-30', timezone: 'Europe/Chisinau' } },
      });
      expect(updated.dueDate?.date).toBe('2028-04-30');
    });
  });

  describe('editing the shell', () => {
    /**
     * The patch is partial, so the dates are checked against the row as it *will* stand. Moving only
     * the end date past the start is otherwise unrepresentable as a failure here and would surface
     * as a constraint violation with no message a screen could use.
     */
    it('validates a partial patch against the stored row, not against what arrived', async () => {
      const store = new FakeReportingPeriodStore([aPeriod()]);
      const useCase = new OpenReportingPeriod(
        store,
        new FakeReportingEntityStore(),
        new FakeTaxonomyRegistry(),
        () => NOW,
        new FakeOrganizationStore(),
      );

      await expect(
        useCase.update({
          periodId: aPeriod().id,
          patch: { periodEnd: { date: '2025-06-30', timezone: 'Europe/Chisinau' } },
        }),
      ).rejects.toThrow(PeriodDatesInvalidError);
    });

    it('refuses a period that does not exist in the bound organization', async () => {
      const { useCase } = build();
      await expect(
        useCase.update({ periodId: '00000000-0000-0000-0000-0000000000ff', patch: { fiscalYear: 2027 } }),
      ).rejects.toThrow(PeriodNotFoundError);
    });

    it('applies a patch that leaves the dates describing a period', async () => {
      const store = new FakeReportingPeriodStore([aPeriod()]);
      const useCase = new OpenReportingPeriod(
        store,
        new FakeReportingEntityStore(),
        new FakeTaxonomyRegistry(),
        () => NOW,
        new FakeOrganizationStore(),
      );

      const updated = await useCase.update({
        periodId: aPeriod().id,
        patch: { dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' } },
      });
      expect(updated.dueDate?.date).toBe('2027-04-30');
      // The pin is untouched by an edit — DR-4 moves it only by an explicit migration (FR-69), and
      // the patch type has no field that could.
      expect(updated.taxonomyVersion).toBe('2026-05-01');
    });
  });
});
