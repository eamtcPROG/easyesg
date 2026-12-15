import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { METERED_ACTION } from '@api/contracts/metering.port';
import { METRICS_TIMEZONE, REVIEW_STEP } from '@api/modules/platform/metering/constants/adoption-metrics.constants';
import type { MetricsPeriod } from '@api/modules/platform/metering/domain/metrics-period';
import type {
  AdoptionMetricsStore,
  MeteredCounts,
  PeriodSegments,
} from '@api/modules/platform/metering/interfaces/adoption-metrics-store.interface';
import { ACQUISITION_PURPOSE } from '@api/modules/platform/support-access/models/support-access-log.model';
import { AdminReadOnly } from '../admin-readonly';

/**
 * A-06's read of `audit.metering_event` (task 69; `architecture.md` §12.5.6's task-69 row), as `esg_admin_ro` — the
 * stream is tenant-scoped by row security, and the dashboard reads every organization's, so it is read the way A-02's
 * register is, its acquisition logged first.
 *
 * **The period is two days in Chișinău**, turned into instants here — `(date)::timestamp AT TIME ZONE` — so a day is the
 * day a reader in Moldova lives, across a clock change too, and no JavaScript reckons a zone. An event counts in the
 * period where its instant falls on or after the first day's start and before the day after the last.
 *
 * **The segment narrows the event that defines each figure**: the export for an export, the first export for a
 * completion, the reaching of a module for its funnel row, the request for a ticket, the firing for a rule. A
 * completion, a module's completing and the first value are joined to it whatever their own segment — the member who
 * completes a module on the worker is nobody, and their locale is none.
 */
@Injectable()
export class AdoptionMetricsStoreRepository implements AdoptionMetricsStore {
  constructor(private readonly adminReadOnly: AdminReadOnly) {}

  read(query: Parameters<AdoptionMetricsStore['read']>[0]): ReturnType<AdoptionMetricsStore['read']> {
    return this.adminReadOnly.acquire(
      { requesterId: query.requesterId, purpose: ACQUISITION_PURPOSE.ADOPTION_METRICS, organizationId: null },
      async (runner) => {
        const segments = await segmentsOf(runner, query.period);
        const organizationIds = await query.admit(segments);
        const scope = { period: query.period, locale: query.locale, legalForm: query.legalForm, organizationIds };
        const counts = await countsOf(runner, { ...scope, funnelModules: query.funnelModules, topRules: query.topRules });
        return { segments, counts };
      },
    );
  }
}

interface Scope {
  readonly period: MetricsPeriod;
  readonly locale: string | null;
  readonly legalForm: string | null;
  readonly organizationIds: readonly string[] | null;
}

/** `$1` … `$5`: the period's ends, the locale, the legal form, the organizations; then each statement's own. */
const scopeParameters = (scope: Scope): unknown[] => [
  scope.period.from,
  scope.period.to,
  scope.locale,
  scope.legalForm,
  scope.organizationIds === null ? null : [...scope.organizationIds],
];

const START = `(($1::date)::timestamp AT TIME ZONE '${METRICS_TIMEZONE}')`;
const END = `((($2::date) + 1)::timestamp AT TIME ZONE '${METRICS_TIMEZONE}')`;
const inPeriod = (alias: string): string => `${alias}.occurred_at >= ${START} AND ${alias}.occurred_at < ${END}`;
const inSegment = (alias: string): string =>
  `($3::text IS NULL OR ${alias}.interface_locale = $3) AND ($4::text IS NULL OR ${alias}.legal_form = $4)
   AND ($5::uuid[] IS NULL OR ${alias}.organization_id = ANY($5::uuid[]))`;
/** Each report's first successful export — the completion FR-83 counts once per report (182/54). */
const FIRST_EXPORTS = `
  SELECT DISTINCT ON (report_id) report_id, organization_id, occurred_at, interface_locale, legal_form
    FROM audit.metering_event WHERE action = '${METERED_ACTION.EXPORT_COMPLETED}' ORDER BY report_id, occurred_at, id`;
/** Milliseconds from one instant to a later one, never below zero: an export may precede readiness. */
const msBetween = ({ from, to }: { readonly from: string; readonly to: string }): string =>
  `GREATEST(0, extract(epoch FROM ${to} - ${from}) * 1000)`;

async function segmentsOf(runner: QueryRunner, period: MetricsPeriod): Promise<PeriodSegments> {
  const [row] = (await runner.query(
    `SELECT coalesce(array_agg(DISTINCT e.organization_id::text), '{}') AS organizations,
            coalesce(array_agg(DISTINCT e.interface_locale) FILTER (WHERE e.interface_locale IS NOT NULL), '{}') AS locales,
            coalesce(array_agg(DISTINCT e.legal_form) FILTER (WHERE e.legal_form IS NOT NULL), '{}') AS forms
       FROM audit.metering_event e WHERE ${inPeriod('e')}`,
    [period.from, period.to],
  )) as { organizations: string[]; locales: string[]; forms: string[] }[];
  return {
    organizationIds: row?.organizations ?? [],
    locales: [...(row?.locales ?? [])].sort(),
    legalForms: [...(row?.forms ?? [])].sort(),
  };
}

async function countsOf(
  runner: QueryRunner,
  input: Scope & { readonly funnelModules: readonly string[]; readonly topRules: number },
): Promise<MeteredCounts> {
  const scoped = scopeParameters(input);
  const one = async <T>(sql: string, more: unknown[] = []): Promise<T> =>
    ((await runner.query(sql, [...scoped, ...more])) as T[])[0];
  const all = async <T>(sql: string, more: unknown[] = []): Promise<T[]> =>
    (await runner.query(sql, [...scoped, ...more])) as T[];

  const completing = await one<{ organizations: number }>(
    `SELECT count(DISTINCT e.organization_id)::int AS organizations FROM (${FIRST_EXPORTS}) e
      WHERE ${inPeriod('e')} AND ${inSegment('e')}`,
  );
  const exports = await one<{ pdf: number; xlsx: number; organizations: number }>(
    `SELECT count(*) FILTER (WHERE e.export_format = 'pdf')::int AS pdf,
            count(*) FILTER (WHERE e.export_format = 'xlsx')::int AS xlsx,
            count(DISTINCT e.organization_id)::int AS organizations
       FROM audit.metering_event e
      WHERE e.action = '${METERED_ACTION.EXPORT_COMPLETED}' AND ${inPeriod('e')} AND ${inSegment('e')}`,
  );
  const completion = await one<{ average_ms: string | null; organizations: number }>(
    `SELECT avg(${msBetween({ from: 'v.occurred_at', to: 'e.occurred_at' })})::text AS average_ms,
            count(DISTINCT e.organization_id)::int AS organizations
       FROM (${FIRST_EXPORTS}) e
       JOIN audit.metering_event v ON v.event_key = '${METERED_ACTION.FIRST_VALUE_SAVED}/' || e.report_id::text
      WHERE ${inPeriod('e')} AND ${inSegment('e')}`,
  );
  const modules = await all<{ step: string; reached: number; completed: number; median_ms: string | null; organizations: number }>(
    `SELECT r.module_key AS step, count(*)::int AS reached, count(c.id)::int AS completed,
            (percentile_cont(0.5) WITHIN GROUP (ORDER BY ${msBetween({ from: 'r.occurred_at', to: 'c.occurred_at' })})
               FILTER (WHERE c.id IS NOT NULL))::text AS median_ms,
            count(DISTINCT r.organization_id)::int AS organizations
       FROM audit.metering_event r
       LEFT JOIN audit.metering_event c
         ON c.event_key = '${METERED_ACTION.MODULE_COMPLETED}/' || r.report_id::text || '/' || r.module_key
        AND c.occurred_at < ${END}
      WHERE r.action = '${METERED_ACTION.MODULE_REACHED}' AND r.module_key = ANY($6::text[])
        AND ${inPeriod('r')} AND ${inSegment('r')}
      GROUP BY r.module_key`,
    [[...input.funnelModules]],
  );
  const review = await one<{ reached: number; completed: number; median_ms: string | null; organizations: number }>(
    `SELECT count(*)::int AS reached, count(c.report_id)::int AS completed,
            (percentile_cont(0.5) WITHIN GROUP (ORDER BY ${msBetween({ from: 'r.occurred_at', to: 'c.occurred_at' })})
               FILTER (WHERE c.report_id IS NOT NULL))::text AS median_ms,
            count(DISTINCT r.organization_id)::int AS organizations
       FROM audit.metering_event r
       LEFT JOIN (${FIRST_EXPORTS}) c ON c.report_id = r.report_id AND c.occurred_at < ${END}
      WHERE r.action = '${METERED_ACTION.READY_TO_FILE}' AND ${inPeriod('r')} AND ${inSegment('r')}`,
  );
  const tickets = await all<{ module_key: string; requests: number }>(
    `SELECT e.module_key, count(*)::int AS requests FROM audit.metering_event e
      WHERE e.action = '${METERED_ACTION.SUPPORT_REQUEST_RECEIVED}' AND e.module_key IS NOT NULL
        AND ${inPeriod('e')} AND ${inSegment('e')}
      GROUP BY e.module_key`,
  );
  const rules = await all<{ rule_key: string; firings: number; organizations: number }>(
    `SELECT e.rule_key, sum(e.quantity)::int AS firings, count(DISTINCT e.organization_id)::int AS organizations
       FROM audit.metering_event e
      WHERE e.action = '${METERED_ACTION.RULE_FIRED}' AND ${inPeriod('e')} AND ${inSegment('e')}
      GROUP BY e.rule_key ORDER BY firings DESC, e.rule_key LIMIT $6`,
    [input.topRules],
  );

  const ms = (value: string | null): number | null => (value === null ? null : Math.round(Number(value)));
  return {
    completing,
    exports,
    completion: { averageMs: ms(completion.average_ms), organizations: completion.organizations },
    funnel: [
      ...modules.map((row) => ({
        step: row.step,
        reached: row.reached,
        completed: row.completed,
        medianMs: ms(row.median_ms),
        organizations: row.organizations,
      })),
      ...(review.reached === 0
        ? []
        : [{ step: REVIEW_STEP, reached: review.reached, completed: review.completed, medianMs: ms(review.median_ms), organizations: review.organizations }]),
    ],
    tickets: new Map(tickets.map((row) => [row.module_key, row.requests])),
    rules: rules.map((row) => ({ ruleKey: row.rule_key, firings: row.firings, organizations: row.organizations })),
  };
}
