import { Inject, Injectable } from '@nestjs/common';
import { TAXONOMY_REGISTRY, type TaxonomyPin, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import { ReadWizardStep } from '@api/modules/core/disclosure/use-cases/read-wizard-step.use-case';
import type { PeriodReopening, ReportingPeriod } from '../models/reporting-period.model';
import {
  REPORTING_PERIOD_STORE,
  type ReportingPeriodStore,
} from '../interfaces/reporting-period-store.interface';
import { PeriodNotFoundError, TaxonomyVersionUnavailableError } from '../errors/period.errors';
// A value import, not `import type` — Nest reads `design:paramtypes` from the value graph, and an
// erased type-only import leaves `Function` in the metadata (see `EntityService`'s note).
import {
  OpenReportingPeriod,
  type OpenPeriodCommand,
  type UpdatePeriodCommand,
} from '../use-cases/open-reporting-period.use-case';
import { LockReportingPeriod } from '../use-cases/lock-reporting-period.use-case';

/** A period as a list names it, with the module its report opens at — `null` where none can be said (task 275.4). */
export interface ListedPeriod {
  readonly period: ReportingPeriod;
  readonly resumeModule: string | null;
}

/**
 * The Nest-aware seam between `PeriodsController` and the use case (house rule: controllers call
 * services, services call use cases).
 *
 * The reads go straight to the store because there is no use case in them — RLS scopes the
 * statement and no rule applies. The writes carry UC-56, which is where `OpenReportingPeriod`
 * earns its place.
 */
@Injectable()
export class PeriodService {
  constructor(
    private readonly openPeriod: OpenReportingPeriod,
    private readonly lockPeriod: LockReportingPeriod,
    @Inject(REPORTING_PERIOD_STORE) private readonly store: ReportingPeriodStore,
    private readonly wizard: ReadWizardStep,
    @Inject(TAXONOMY_REGISTRY) private readonly registry: TaxonomyRegistry,
  ) {}

  /**
   * **The actor is resolved here, from the request context, and is never a field on a request.**
   * FR-22 records *who* locked and reopened; an attribution the caller could name is not an
   * attribution. This is `EntityService`'s locale rule applied to identity — the same reason this
   * layer exists rather than the controller calling the use case.
   */
  private get actorId(): string | null {
    return requestContext()?.actorId ?? null;
  }

  /**
   * One entity's periods, or the whole organization's where none is named (FR-23, task 32.4) — each with the module its
   * report opens at, by the reports' own rule (task 275.4), so S-05 links to the step S-06 does.
   */
  async listed(input: { readonly reportingEntityId?: string }): Promise<readonly ListedPeriod[]> {
    const periods = await this.store.listPeriods(input);
    const modules = await this.wizard.resumeModules({
      reports: periods.flatMap((period) => (period.report === null ? [] : [period.report])),
    });
    return periods.map((period) => ({
      period,
      resumeModule: period.report === null ? null : (modules.get(period.report.id) ?? null),
    }));
  }

  async view(periodId: string): Promise<ReportingPeriod> {
    const period = await this.store.findPeriod({ periodId });
    if (!period) throw new PeriodNotFoundError();
    return period;
  }

  /**
   * What a period starting on that day would pin (task 312.1), so S-39 shows the versions before they are fixed.
   * `pinFor()` for the start date, as the opening asks it, and the opening's own refusal where nothing answers.
   */
  versions(input: { readonly startsOn: string }): TaxonomyPin {
    const pin = this.registry.pinFor({ on: input.startsOn });
    if (!pin) throw new TaxonomyVersionUnavailableError();
    return pin;
  }

  open(command: OpenPeriodCommand): Promise<ReportingPeriod> {
    return this.openPeriod.open(command);
  }

  update(command: UpdatePeriodCommand): Promise<ReportingPeriod> {
    return this.openPeriod.update(command);
  }

  lock(input: { readonly periodId: string }): Promise<ReportingPeriod> {
    const organizationId = requestContext()?.organizationId;
    // The tenant transaction has bound it before a controller runs; its absence is not a refusal to word.
    if (organizationId === undefined) throw new Error('A period was locked with no organization bound');
    return this.lockPeriod.lock({ ...input, actorId: this.actorId, organizationId });
  }

  reopen(input: { readonly periodId: string; readonly reason: string }): Promise<ReportingPeriod> {
    return this.lockPeriod.reopen({ ...input, actorId: this.actorId });
  }

  async reopenings(periodId: string): Promise<PeriodReopening[]> {
    // The period is read first so an unknown id answers 404 rather than an empty history, which
    // would read as "never reopened" for a period that does not exist.
    await this.view(periodId);
    return this.lockPeriod.reopenings({ periodId });
  }
}
