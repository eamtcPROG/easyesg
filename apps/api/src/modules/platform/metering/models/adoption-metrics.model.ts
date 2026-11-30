import type { MetricsPeriod } from '../domain/metrics-period';

/** One figure and its confidence (FR-83 behaviour 4): how many organizations it rests on, and whether that is enough. */
export interface Confidence {
  readonly contributing: number;
  readonly lowConfidence: boolean;
}

export interface MetricFigure extends Confidence {
  /** `null` where nothing in the period gives the figure a value — no export, so no rate. */
  readonly value: number | null;
}

export interface ExportsByFormat extends Confidence {
  readonly pdf: number;
  readonly xlsx: number;
}

/** One funnel row: a Basic module, or the `review` step after them (row (2)). */
export interface FunnelRow extends Confidence {
  readonly step: string;
  readonly reached: number;
  readonly completed: number;
  readonly stalled: number;
  /** From reached to completed over the completed, in milliseconds; `null` where none completed. */
  readonly medianMs: number | null;
  /** Support requests naming the module in the period; `null` for the review step, which no request names. */
  readonly supportTickets: number | null;
}

export interface RuleFiring extends Confidence {
  readonly ruleKey: string;
  readonly firings: number;
}

/** The segment asked for — each `null` where it was not narrowed. */
export interface MetricsSegment {
  readonly plan: string | null;
  readonly locale: string | null;
  readonly legalForm: string | null;
}

/** A-06's read, before it is worded (task 69). */
export interface AdoptionMetrics {
  readonly period: MetricsPeriod;
  readonly segment: MetricsSegment;
  /** What each filter may be narrowed to, from the period's events — keys, worded by the service. */
  readonly options: { readonly plans: readonly string[]; readonly locales: readonly string[]; readonly legalForms: readonly string[] };
  readonly completingOrganizations: MetricFigure;
  readonly exportsByFormat: ExportsByFormat;
  readonly averageCompletionMs: MetricFigure;
  /** Excel exports as a share of all successful exports, `0` … `1`. */
  readonly exportUsageRate: MetricFigure;
  readonly funnel: readonly FunnelRow[];
  readonly ruleFirings: readonly RuleFiring[];
}
