/**
 * A-06's six metrics (task 69; `architecture.md` §12.5.6's task-69 row (1); FR-83 behaviour 2) — the keys of the
 * `adoption_metric_thresholds` artefact, one threshold each (182/55).
 */
export const ADOPTION_METRIC = {
  COMPLETING_ORGANIZATIONS: 'completing_organizations',
  EXPORTS_BY_FORMAT: 'exports_by_format',
  AVERAGE_COMPLETION_TIME: 'average_completion_time',
  EXPORT_USAGE_RATE: 'export_usage_rate',
  MODULE_FUNNEL: 'module_funnel',
  RULE_FIRINGS: 'rule_firings',
} as const;

export type AdoptionMetric = (typeof ADOPTION_METRIC)[keyof typeof ADOPTION_METRIC];

/** The artefact holding each metric's volume threshold, in contributing organizations (182/55). */
export const ADOPTION_METRIC_THRESHOLDS_KIND = 'adoption_metric_thresholds';
export const ADOPTION_METRIC_THRESHOLDS_SCOPE = 'platform';

/** Where A-06's days are reckoned (row (5)). */
export const METRICS_TIMEZONE = 'Europe/Chisinau';

/** The rolling window A-06 opens on, in days, ending today (row (5)). */
export const DEFAULT_PERIOD_DAYS = 90;

/** How many rules the firings panel names, most first. */
export const TOP_RULE_FIRINGS = 10;

/** The plan filter's one member while `ORGANIZATION_PLANS` answers none (row (7)). */
export const NO_PLAN = 'none';

/** The funnel's last row, after the modules: a report read ready to file, completed at its first export. */
export const REVIEW_STEP = 'review';
