import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { translate } from '@api/app/messages/catalogue';
import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import { ENTITY_FIELD_NAMES, type EntityFieldNames } from '@api/contracts/entity-field-names.port';
import { RULE_DESCRIPTIONS, type RuleDescriptions } from '@api/contracts/rule-descriptions.port';
import { SYSTEM_AUDIT_LOG, type SystemAuditLog } from '@api/contracts/system-audit-log.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { requestContext, requestLocale } from '@api/infrastructure/persistence/request-context';
import { AdminSessionInvalidError } from '@api/modules/platform/admin/errors/admin-session.errors';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import { METRICS_TIMEZONE, NO_PLAN } from '../constants/adoption-metrics.constants';
import { csvText } from '../domain/csv-text';
import { csvRows } from '../domain/metrics-csv-rows';
import type { AdoptionMetrics } from '../models/adoption-metrics.model';
import type { WordedAdoptionMetrics, WordedOption } from '../models/worded-adoption-metrics.model';
import { ReadAdoptionMetrics, type ReadAdoptionMetricsQuery } from '../use-cases/read-adoption-metrics.use-case';

const WORDS = 'platform.metrics';

/**
 * A-06's read and its export, worded in the operator's language (tasks 69.1 … 69.4; UC-83, UC-84; FR-83;
 * `architecture.md` §12.5.6's task-69 row).
 *
 * **The api words what is data; the console words what is its own.** A segment's options and a rule's name come from
 * the period's events and the rule set, so the api names them — a legal form by the shared vocabulary, a rule by its
 * field's label and its kind; the metric titles and the funnel's columns are the screen's own catalogue's. **The CSV is
 * worded whole here** (182/56), each row carrying the period and segment it was filtered by, so a file read away from
 * the screen says what it counts. **Exporting writes one row to the system audit log** (FR-81 behaviour 3): an export
 * is a read, so the interceptor that records writes does not see it, and the service records it explicitly.
 */
@Injectable()
export class AdoptionMetricsService {
  constructor(
    private readonly readMetrics: ReadAdoptionMetrics,
    @Inject(RULE_DESCRIPTIONS) private readonly rules: RuleDescriptions,
    @Inject(DISCLOSURE_LABELS) private readonly labels: DisclosureLabelResolver,
    @Inject(ENTITY_FIELD_NAMES) private readonly entityFields: EntityFieldNames,
    @Inject(TAXONOMY_REGISTRY) private readonly taxonomy: TaxonomyRegistry,
    @Inject(SYSTEM_AUDIT_LOG) private readonly auditLog: SystemAuditLog,
  ) {}

  async read(query: Omit<ReadAdoptionMetricsQuery, 'requesterId'>): Promise<WordedAdoptionMetrics> {
    const metrics = await this.readMetrics.execute({ ...query, requesterId: this.operator() });
    return this.worded(metrics, requestLocale());
  }

  /** The filtered figures as a CSV with their confidence marks, and the export recorded (UC-84; 182/56). */
  async export(query: Omit<ReadAdoptionMetricsQuery, 'requesterId'>): Promise<{ readonly fileName: string; readonly body: string }> {
    const operator = this.operator();
    const locale = requestLocale();
    const metrics = this.worded(await this.readMetrics.execute({ ...query, requesterId: operator }), locale);
    const body = csvText(csvRows(metrics, (key, params) => words(locale, key, params)));
    await this.auditLog.record({ action: AUDIT_ACTION.ADMIN_METRICS_EXPORTED, actorId: operator });
    return { fileName: `adoption-metrics-${metrics.period.from}-${metrics.period.to}.csv`, body };
  }

  private operator(): string {
    const operator = requestContext()?.adminAccountId;
    if (operator === undefined) throw new AdminSessionInvalidError();
    return operator;
  }

  private worded(metrics: AdoptionMetrics, locale: Locale): WordedAdoptionMetrics {
    const say = (key: string, params?: Record<string, unknown>) => words(locale, key, params);
    const option = (key: string, label: string | undefined): WordedOption => ({ key, label: label ?? key });
    const legalForm = (key: string) => translate(locale, `vocabulary.legalForms.${key}`);
    const plan = (key: string) => (key === NO_PLAN ? say('segment.noPlan') : translate(locale, `vocabulary.plans.${key}`));
    const ruleName = this.ruleNamer(locale);
    return {
      ...metrics,
      options: {
        plans: metrics.options.plans.map((key) => option(key, plan(key))),
        locales: metrics.options.locales.map((key) => option(key, say(`segment.locales.${key}`))),
        legalForms: metrics.options.legalForms.map((key) => option(key, legalForm(key))),
      },
      segmentLabels: {
        plan: metrics.segment.plan === null ? null : (plan(metrics.segment.plan) ?? metrics.segment.plan),
        locale: metrics.segment.locale === null ? null : say(`segment.locales.${metrics.segment.locale}`),
        legalForm: metrics.segment.legalForm === null ? null : (legalForm(metrics.segment.legalForm) ?? metrics.segment.legalForm),
      },
      ruleFirings: metrics.ruleFirings.map((firing) => ({ ...firing, name: ruleName(firing.ruleKey) })),
    };
  }

  /**
   * A rule by the field it sits on and the kind of check it makes (row (4)) — the field labelled by the version in force
   * today, an entity's field by its own name; a rule naming no field by its kind alone, and one since withdrawn as such.
   */
  private ruleNamer(locale: Locale): (ruleKey: string) => string {
    const described = this.rules.inForce();
    const pin = this.taxonomy.pinFor({ on: calendarDateIn({ instant: new Date(), timezone: METRICS_TIMEZONE }) });
    const labels = pin === null ? null : this.labels.labels({ version: pin.taxonomyVersion, locale });
    const entityNames = this.entityFields.namesIn({ locale });
    return (ruleKey) => {
      const description = described.get(ruleKey);
      if (description === undefined) return words(locale, 'rules.withdrawn');
      const check = words(locale, `rules.kinds.${description.kind}`);
      const field =
        description.elementKey === null
          ? undefined
          : (labels?.[description.elementKey]?.text ?? entityNames[description.elementKey]);
      return field === undefined ? check : words(locale, 'rules.name', { field, check });
    };
  }
}

/** A word of A-06's catalogue in the reader's language — never a key on a screen or in a file. */
function words(locale: Locale, key: string, params?: Record<string, unknown>): string {
  return translate(locale, `${WORDS}.${key}`, params) ?? '';
}
