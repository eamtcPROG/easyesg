import { ADOPTION_METRIC_THRESHOLDS_KIND } from '@api/modules/platform/metering/constants/adoption-metrics.constants';
import { metricThresholdsRefusal } from '@api/modules/platform/metering/domain/metric-thresholds';
import { EMISSION_FACTOR_SET_CONFIG_KIND, FACTOR_SET_REPLACED } from '@api/modules/core/calculator/constants/calculator.constants';
import { FACTOR_SET_CHANGED } from '@api/contracts/latest-factor-set.port';
import { factorSetRefusal } from '@api/modules/core/calculator/domain/factor-set-publication';
import {
  APPLICABILITY_REPLACED,
  DISCLOSURE_APPLICABILITY_CONFIG_KIND,
} from '@api/modules/core/disclosure/constants/disclosure.constants';
import { applicabilityRefusal } from '@api/modules/core/disclosure/domain/applicability-rules-reader';
import { PRESENTATION_PRECISION_CONFIG_KIND } from '@api/modules/platform/localization/constants/presentation-precision.constants';
import { presentationPrecisionRefusal } from '@api/modules/platform/localization/domain/presentation-precision';
import { isWordedAsFindingInEveryLocale } from '@api/app/messages/committed-catalogues';
import { VALIDATION_RULE_SET_CONFIG_KIND } from '@api/modules/core/validation/constants/validation.constants';
import { ruleSetRefusal } from '@api/modules/core/validation/domain/rule-set-publication';
import {
  VSME_DIGITAL_TEMPLATE_CONFIG_KIND,
  VSME_TAXONOMY_MAPPING_CONFIG_KIND,
  VSME_DIGITAL_TEMPLATE_MAP_CONFIG_KIND,
} from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { digitalTemplateRefusal } from '@api/modules/platform/taxonomy/domain/digital-template-entry';
import { digitalTemplateMapRefusal } from '@api/modules/platform/taxonomy/domain/digital-template-map-refusal';
import { committedTemplate, efragDirectory } from '@api/modules/platform/taxonomy/services/committed-template';
import { LEGAL_CONTROLLER_CONFIG_KIND } from '@api/modules/platform/legal/constants/legal-controller.constants';
import { legalControllerRefusal } from '@api/modules/platform/legal/domain/legal-controller';
import { CONTENT_KIND } from '@api/modules/platform/content/constants/content.constants';
import { helpArticleRefusal } from '@api/modules/platform/content/domain/help-article';
import { helpTopicRefusal } from '@api/modules/platform/content/domain/help-topic';
import { planCopyRefusal } from '@api/modules/platform/content/domain/plan-copy';
import { HELP_DOWNLOAD_KIND } from '@api/modules/platform/content/constants/help-download.constants';
import { helpDownloadRefusal } from '@api/modules/platform/content/domain/help-download';
import {
  committedDownloadDigest,
  downloadsDirectory,
} from '@api/modules/platform/content/services/committed-download';
import { SUPPORT_CHANNEL_CONFIG_KIND } from '@api/modules/platform/support/constants/support.constants';
import { supportChannelRefusal } from '@api/modules/platform/support/domain/support-channel';
import { PLATFORM_STATUS_CONFIG_KIND } from '@api/modules/platform/support/constants/platform-status.constants';
import { platformStatusRefusal } from '@api/modules/platform/support/domain/platform-status';
import { LOCALE_REGISTRATION_CONFIG_KIND } from '@api/contracts/locale-offer.port';
import { versionMappingRefusal } from '@api/modules/platform/taxonomy/domain/version-mapping';
import { readLocaleRegistration } from '@easyesg/i18n';

/**
 * What a publication asks of a kind beyond writing it (tasks 37.3, 37.4; `architecture.md` §12.5.6's task-37.3/37.4
 * row (1), (2)).
 *
 * **Keyed by kind, and declared here rather than injected**, because the seed loader builds `ConfigurationPublisher`
 * with no container: a rule a module registered at boot would not reach the one path that publishes a factor set
 * until A-05 exists, and a seed that skipped it is how a malformed set would reach a run. The rules themselves are the
 * owning module's — this table only says which kind they bind.
 *
 * - **`refusal`** answers why a payload may not be published, or `null`. Asked before anything is written.
 * - **`replaced`** names the outbox event written, on the publication's own transaction (P-8), when the revision in
 *   force for a slot changes — a publication over an occupied window, one that ends an open window on the day it starts
 *   (task 295), or a revert. A publication into an empty window replaces nothing and announces nothing.
 * - **`changed`** names the outbox event written, on the same transaction, whenever a slot's schedule changes at all —
 *   a publication into an empty window or over an occupied one, a reviewed set, a window opened, a revert (task 266;
 *   §12.5.6's task-266 row (a)). Its payload is the scope alone: what follows the kind reads the schedule again.
 */
export interface ConfigurationKindRule {
  readonly refusal?: (payload: unknown) => string | null;
  readonly replaced?: string;
  readonly changed?: string;
}

const RULES: Readonly<Record<string, ConfigurationKindRule>> = {
  // A set that moves the latest window moves the energy worksheet S-32 offers, which the worker writes again (task 266).
  [EMISSION_FACTOR_SET_CONFIG_KIND]: { refusal: factorSetRefusal, replaced: FACTOR_SET_REPLACED, changed: FACTOR_SET_CHANGED },
  // A rule the wizard would drop is refused where the operator publishing it can correct it, and a change in force is
  // announced, so the worker can tell the organizations whose open reports it obliges (task 67.8; FR-166).
  [DISCLOSURE_APPLICABILITY_CONFIG_KIND]: { refusal: applicabilityRefusal, replaced: APPLICABILITY_REPLACED },
  // A precision the reader would not read is refused where someone can correct it (task 39.2).
  [PRESENTATION_PRECISION_CONFIG_KIND]: { refusal: presentationPrecisionRefusal },
  // A threshold the dashboard would not read is refused where the operator publishing it can correct it (task 69; 182/55).
  [ADOPTION_METRIC_THRESHOLDS_KIND]: { refusal: metricThresholdsRefusal },
  // A rule set the interpreter cannot read, or whose message is not worded in its three parts in every locale, is
  // refused before it is written — the seed included, which is why the wording is the committed catalogues' rather than
  // the engine's (tasks 41.1, 42).
  [VALIDATION_RULE_SET_CONFIG_KIND]: {
    refusal: (payload) => ruleSetRefusal({ payload, wordedAsFinding: isWordedAsFindingInEveryLocale }),
  },
  // A template registration the registry would not read — a path for a file name, a digest that is not one — is
  // refused where the operator registering it can correct it, not found by the first Excel export (task 45.3).
  [VSME_DIGITAL_TEMPLATE_CONFIG_KIND]: { refusal: digitalTemplateRefusal },
  // A map that names a cell the export may not write in the binary it was read from — or names a binary the release
  // does not hold — is refused before the first Excel export meets it (task 46.1).
  [VSME_DIGITAL_TEMPLATE_MAP_CONFIG_KIND]: {
    refusal: (payload) =>
      digitalTemplateMapRefusal({ payload, binaryOf: (map) => committedTemplate({ directory: efragDirectory(), ...map }) }),
  },
  // A controller the legal documents could not name whole — a blank field, an IDNO whose check digit is wrong, an
  // address that is not one — is refused before it is written, the seed included, rather than found by the terms of
  // service answering *not yet available* (task 75).
  [LEGAL_CONTROLLER_CONFIG_KIND]: { refusal: legalControllerRefusal },
  // FR-61's content — a topic, an article, a plan's copy — that the read would leave out: no Romanian, a locale the build
  // does not register or one half-written, an internal identifier or an HTML tag in its text (task 76).
  [CONTENT_KIND.HELP_TOPIC]: { refusal: helpTopicRefusal },
  [CONTENT_KIND.HELP_ARTICLE]: { refusal: helpArticleRefusal },
  [CONTENT_KIND.PLAN_COPY]: { refusal: planCopyRefusal },
  // Task 234: a download the read would leave out, or naming a committed file that has not its digest (§12.5.6's
  // task-234 row (1)) — so a file replaced in `config/downloads/` without its artefact written again fails the seed.
  [HELP_DOWNLOAD_KIND]: {
    refusal: (payload) =>
      helpDownloadRefusal({
        payload,
        digestOf: ({ file }) => committedDownloadDigest({ directory: downloadsDirectory(), file }),
      }),
  },
  // A support address that is not one is refused where it can be corrected, not found by a request refused (task 77).
  [SUPPORT_CHANNEL_CONFIG_KIND]: { refusal: supportChannelRefusal },
  // Task 233: the platform's status A-24 publishes, read whole or not at all (§12.5.6's task-233 row (2)).
  [PLATFORM_STATUS_CONFIG_KIND]: { refusal: platformStatusRefusal },
  // A registration the offer could not read — a malformed or repeated code, or no Romanian as its one source — is
  // refused before every reader is offered Romanian alone (task 67.16).
  // A mapping the registry would not read, or one that calls a pair compatible while it removes or alters a field, is
  // refused before a migration run reads it to choose bulk or report by report (task 67.17).
  [VSME_TAXONOMY_MAPPING_CONFIG_KIND]: { refusal: versionMappingRefusal },
  [LOCALE_REGISTRATION_CONFIG_KIND]: {
    refusal: (payload) =>
      readLocaleRegistration(payload) === null
        ? 'expected { locales: [{ code, source }] } with distinct two-letter codes and the source locale as its one source'
        : null,
  },
};

/** The kind's rule, or none: most kinds are written as they come and announce nothing. */
export const ruleFor = (kind: string): ConfigurationKindRule => RULES[kind] ?? {};

/**
 * The event `replaced` names: which slot moved, and the revision leaving it for the one entering. Validated by the
 * handler that reads it, as every job payload is.
 */
export interface SlotReplaced {
  readonly scope: string;
  readonly leavingRevision: number;
  readonly enteringRevision: number;
  /**
   * The calendar day the replacement starts from, where it is not the whole window: a revision that ended an open
   * window on that day replaces the one leaving only for what starts on or after it (task 295). Absent for a
   * replacement of the window itself.
   */
  readonly from?: string;
}
