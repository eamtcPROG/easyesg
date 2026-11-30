import type { MetricsPeriod } from '../domain/metrics-period';

/** What the stream holds for a period and segment, counted, with no confidence and no words yet. */
export interface MeteredCounts {
  readonly completing: { readonly organizations: number };
  readonly exports: { readonly pdf: number; readonly xlsx: number; readonly organizations: number };
  readonly completion: { readonly averageMs: number | null; readonly organizations: number };
  /** One row per step that any report reached; a step none reached is absent. */
  readonly funnel: readonly {
    readonly step: string;
    readonly reached: number;
    readonly completed: number;
    readonly medianMs: number | null;
    readonly organizations: number;
  }[];
  /** Support requests per module named. */
  readonly tickets: ReadonlyMap<string, number>;
  readonly rules: readonly { readonly ruleKey: string; readonly firings: number; readonly organizations: number }[];
}

/** The period's events' own segment values, before any narrowing. */
export interface PeriodSegments {
  readonly organizationIds: readonly string[];
  readonly locales: readonly string[];
  readonly legalForms: readonly string[];
}

/**
 * `audit.metering_event` read across organizations for A-06 (task 69), as `esg_admin_ro` — every acquisition logged
 * first (FR-79). **One acquisition per read**: the segments are read, `admit` answers which organizations the plan filter
 * keeps (or `null` for all), and the counts are read over them, in one READ ONLY transaction.
 */
export interface AdoptionMetricsStore {
  read(query: {
    readonly requesterId: string;
    readonly period: MetricsPeriod;
    readonly locale: string | null;
    readonly legalForm: string | null;
    readonly admit: (segments: PeriodSegments) => Promise<readonly string[] | null>;
    readonly funnelModules: readonly string[];
    readonly topRules: number;
  }): Promise<{ readonly segments: PeriodSegments; readonly counts: MeteredCounts }>;
}

export const ADOPTION_METRICS_STORE = Symbol('ADOPTION_METRICS_STORE');
