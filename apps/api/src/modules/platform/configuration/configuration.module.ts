import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { AdminReadOnly } from '@api/infrastructure/persistence/admin-readonly';
import { RuleReachReadsRepository } from '@api/infrastructure/persistence/platform/rule-reach-reads.repository';
import { RulesConsoleStoreRepository } from '@api/infrastructure/persistence/platform/rules-console-store.repository';
import { ThresholdReachCountsRepository } from '@api/infrastructure/persistence/platform/threshold-reach-counts.repository';
import { DisclosureModule } from '@api/modules/core/disclosure/disclosure.module';
import { LocalizationModule } from '../localization/localization.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { RULE_WORDS } from './interfaces/rule-words.interface';
import { RULES_CHANGE_JUDGE, type RulesChangeJudge } from './interfaces/rules-change-judge.interface';
import { RULES_CONSOLE_STORE, type RulesConsoleStore } from './interfaces/rules-console-store.interface';
import {
  RULE_REACH_READS,
  THRESHOLD_REACH_COUNTS,
  type RuleReachReads,
  type ThresholdReachCounts,
} from './interfaces/rules-reach.interface';
import { RuleWordsService } from './services/rule-words.service';
import { RulesConsoleService } from './services/rules-console.service';
import { RulesReachService } from './services/rules-reach.service';
import { RulesVocabularyService } from './services/rules-vocabulary.service';
import { DiscardRulesDraft } from './use-cases/discard-rules-draft.use-case';
import { PreviewRulesPublication } from './use-cases/preview-rules-publication.use-case';
import { PreviewRulesReversion } from './use-cases/preview-rules-reversion.use-case';
import { PublishRules } from './use-cases/publish-rules.use-case';
import { ReadRulesConsole } from './use-cases/read-rules-console.use-case';
import { ReachOfRules } from './use-cases/reach-of-rules';
import { ReadRulesReach } from './use-cases/read-rules-reach.use-case';
import { RevertRules } from './use-cases/revert-rules.use-case';
import { SaveRulesDraft } from './use-cases/save-rules-draft.use-case';

/**
 * `platform/configuration` — FR-61, FR-62, FR-71 … FR-74: the configuration store's lifecycle (AD-4) — draft, in
 * review, published, superseded, revert in one step — and the rule layer held in it. The store itself is
 * `infrastructure/configuration`'s, global; **this module is A-05's application half since task 67.8** — the factor
 * sets, the applicability thresholds and the validation rule set read, drafted, published and reverted from the console
 * (task 295), the words its tables name them with, and how many a change reaches before it is confirmed (task 296). Request tier only, its services exported for the admin realm's
 * controller, A-17's arrangement. What a publication sets off — a replaced factor set's notice (37.3), a threshold
 * change's (67.8) — is the store's and the worker's, not this module's.
 *
 * `TaxonomyModule` and `LocalizationModule` for the standard's questions and their names, `DisclosureModule` for where
 * each value a figure is worked out from is asked — all three through their ports in `contracts/`.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other. Both may import `contracts/**`.
 * Enforced by dependency-cruiser, not by review.
 */
const { mode } = configuration();

const overStore = <T>(UseCase: new (store: RulesConsoleStore) => T): Provider => ({
  provide: UseCase,
  inject: [RULES_CONSOLE_STORE],
  useFactory: (store: RulesConsoleStore) => new UseCase(store),
});

/** How many a change reaches (task 296): judged by the store the change is made through, counted by two ports. */
const reachProviders: Provider[] = [
  AdminReadOnly,
  { provide: RULES_CHANGE_JUDGE, useExisting: RULES_CONSOLE_STORE },
  { provide: RULE_REACH_READS, useClass: RuleReachReadsRepository },
  { provide: THRESHOLD_REACH_COUNTS, useClass: ThresholdReachCountsRepository },
  {
    provide: ReachOfRules,
    inject: [RULE_REACH_READS, THRESHOLD_REACH_COUNTS],
    useFactory: (reads: RuleReachReads, thresholds: ThresholdReachCounts) => new ReachOfRules(reads, thresholds),
  },
  {
    provide: PreviewRulesPublication,
    inject: [RULES_CHANGE_JUDGE, ReachOfRules],
    useFactory: (judge: RulesChangeJudge, reach: ReachOfRules) => new PreviewRulesPublication(judge, reach),
  },
  {
    provide: PreviewRulesReversion,
    inject: [RULES_CHANGE_JUDGE, ReachOfRules],
    useFactory: (judge: RulesChangeJudge, reach: ReachOfRules) => new PreviewRulesReversion(judge, reach),
  },
  {
    provide: ReadRulesReach,
    inject: [THRESHOLD_REACH_COUNTS],
    useFactory: (thresholds: ThresholdReachCounts) => new ReadRulesReach(thresholds),
  },
  RulesReachService,
];

const providers: Provider[] = [
  { provide: RULES_CONSOLE_STORE, useClass: RulesConsoleStoreRepository },
  { provide: RULE_WORDS, useClass: RuleWordsService },
  overStore(ReadRulesConsole),
  overStore(SaveRulesDraft),
  overStore(DiscardRulesDraft),
  overStore(PublishRules),
  overStore(RevertRules),
  RulesConsoleService,
  RulesVocabularyService,
  ...reachProviders,
];

@Module({
  imports: mode === APP_MODE.WORKER ? [] : [TaxonomyModule, LocalizationModule, DisclosureModule],
  providers: mode === APP_MODE.WORKER ? [] : providers,
  exports: mode === APP_MODE.WORKER ? [] : [RulesConsoleService, RulesReachService, RulesVocabularyService],
})
export class ConfigurationModule {}
