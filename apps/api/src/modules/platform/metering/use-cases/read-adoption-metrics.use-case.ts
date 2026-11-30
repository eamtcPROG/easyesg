import type { OrganizationPlans } from '@api/contracts/organization-plans.port';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { ADOPTION_METRIC, NO_PLAN, REVIEW_STEP, TOP_RULE_FIRINGS } from '../constants/adoption-metrics.constants';
import { basicModules } from '../domain/basic-modules';
import { isLowConfidence } from '../domain/low-confidence';
import { metricsPeriodOf } from '../domain/metrics-period';
import { MetricsPeriodInvalidError } from '../errors/adoption-metrics.errors';
import type { AdoptionMetricsStore, PeriodSegments } from '../interfaces/adoption-metrics-store.interface';
import type { MetricThresholdsReader } from '../interfaces/metric-thresholds-reader.interface';
import type { AdoptionMetrics, FunnelRow } from '../models/adoption-metrics.model';

export interface ReadAdoptionMetricsQuery {
  /** The operator reading, whose acquisition of the read-only role is logged (FR-79). */
  readonly requesterId: string;
  readonly from?: string;
  readonly to?: string;
  readonly plan?: string;
  readonly locale?: string;
  readonly legalForm?: string;
}

/**
 * UC-83's read (tasks 69.1, 69.3, 69.4; FR-83; `architecture.md` §12.5.6's task-69 row) — every figure from metering
 * events and no second counter (FR-83 behaviour 1), each with its confidence mark against its metric's threshold.
 *
 * **The plan filter is the organizations' current plan, from `ORGANIZATION_PLANS`** (row (7)): the read hands the
 * store a function that keeps the organizations on the plan asked, so the filter narrows inside the one read. A plan
 * no organization is on keeps none. The funnel's rows are the Basic modules of the version in force today, then the
 * review step.
 */
export class ReadAdoptionMetrics {
  constructor(
    private readonly store: AdoptionMetricsStore,
    private readonly plans: OrganizationPlans,
    private readonly taxonomy: TaxonomyRegistry,
    private readonly thresholds: MetricThresholdsReader,
    /** Today in Chișinău, `YYYY-MM-DD`. */
    private readonly today: () => string,
  ) {}

  async execute(query: ReadAdoptionMetricsQuery): Promise<AdoptionMetrics> {
    const today = this.today();
    const period = metricsPeriodOf({ from: query.from, to: query.to, today });
    if (period === null) throw new MetricsPeriodInvalidError();

    let planOptions: readonly string[] = [];
    const admit = async (segments: PeriodSegments): Promise<readonly string[] | null> => {
      const planOf = await this.plans.planOf({ organizationIds: segments.organizationIds });
      const planKey = (id: string): string => planOf.get(id) ?? NO_PLAN;
      planOptions = [...new Set(segments.organizationIds.map(planKey))].sort();
      if (query.plan === undefined) return null;
      return segments.organizationIds.filter((id) => planKey(id) === query.plan);
    };

    const { segments, counts } = await this.store.read({
      requesterId: query.requesterId,
      period,
      locale: query.locale ?? null,
      legalForm: query.legalForm ?? null,
      admit,
      funnelModules: this.funnelModules(today),
      topRules: TOP_RULE_FIRINGS,
    });

    const threshold = this.thresholds.thresholds();
    const confidence = (metric: (typeof ADOPTION_METRIC)[keyof typeof ADOPTION_METRIC], contributing: number) => ({
      contributing,
      lowConfidence: isLowConfidence({ threshold: threshold.get(metric), contributing }),
    });

    const exportsCount = counts.exports.pdf + counts.exports.xlsx;
    const funnel: FunnelRow[] = [...this.funnelModules(today), REVIEW_STEP].map((step) => {
      const row = counts.funnel.find((counted) => counted.step === step);
      const reached = row?.reached ?? 0;
      const completed = row?.completed ?? 0;
      return {
        step,
        reached,
        completed,
        stalled: reached - completed,
        medianMs: row?.medianMs ?? null,
        supportTickets: step === REVIEW_STEP ? null : (counts.tickets.get(step) ?? 0),
        ...confidence(ADOPTION_METRIC.MODULE_FUNNEL, row?.organizations ?? 0),
      };
    });

    return {
      period,
      segment: { plan: query.plan ?? null, locale: query.locale ?? null, legalForm: query.legalForm ?? null },
      options: { plans: planOptions, locales: segments.locales, legalForms: segments.legalForms },
      completingOrganizations: {
        value: counts.completing.organizations,
        ...confidence(ADOPTION_METRIC.COMPLETING_ORGANIZATIONS, counts.completing.organizations),
      },
      exportsByFormat: {
        pdf: counts.exports.pdf,
        xlsx: counts.exports.xlsx,
        ...confidence(ADOPTION_METRIC.EXPORTS_BY_FORMAT, counts.exports.organizations),
      },
      averageCompletionMs: {
        value: counts.completion.averageMs,
        ...confidence(ADOPTION_METRIC.AVERAGE_COMPLETION_TIME, counts.completion.organizations),
      },
      exportUsageRate: {
        value: exportsCount === 0 ? null : counts.exports.xlsx / exportsCount,
        ...confidence(ADOPTION_METRIC.EXPORT_USAGE_RATE, counts.exports.organizations),
      },
      funnel,
      ruleFirings: counts.rules.map((rule) => ({
        ruleKey: rule.ruleKey,
        firings: rule.firings,
        ...confidence(ADOPTION_METRIC.RULE_FIRINGS, rule.organizations),
      })),
    };
  }

  /** The Basic modules of the version a report opened today would pin — none where no version is adopted. */
  private funnelModules(today: string): readonly string[] {
    const pin = this.taxonomy.pinFor({ on: today });
    if (pin === null) return [];
    const registered = this.taxonomy.taxonomy({ standard: pin.standard, version: pin.taxonomyVersion });
    return basicModules(registered?.modules ?? []);
  }
}
