import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { RulesConsoleStoreRepository } from '@api/infrastructure/persistence/platform/rules-console-store.repository';
import { DisclosureModule } from '@api/modules/core/disclosure/disclosure.module';
import { LocalizationModule } from '../localization/localization.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { RULE_WORDS } from './interfaces/rule-words.interface';
import { RULES_CONSOLE_STORE, type RulesConsoleStore } from './interfaces/rules-console-store.interface';
import { RuleWordsService } from './services/rule-words.service';
import { RulesConsoleService } from './services/rules-console.service';
import { RulesVocabularyService } from './services/rules-vocabulary.service';
import { DiscardRulesDraft } from './use-cases/discard-rules-draft.use-case';
import { PublishRules } from './use-cases/publish-rules.use-case';
import { ReadRulesConsole } from './use-cases/read-rules-console.use-case';
import { RevertRules } from './use-cases/revert-rules.use-case';
import { SaveRulesDraft } from './use-cases/save-rules-draft.use-case';

/**
 * `platform/configuration` — FR-61, FR-62, FR-71 … FR-74: the configuration store's lifecycle (AD-4) — draft, in
 * review, published, superseded, revert in one step — and the rule layer held in it. The store itself is
 * `infrastructure/configuration`'s, global; **this module is A-05's application half since task 67.8** — the factor
 * sets, the applicability thresholds and the validation rule set read, drafted, published and reverted from the console
 * (task 295), and the words its tables name them with. Request tier only, its services exported for the admin realm's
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
];

@Module({
  imports: mode === APP_MODE.WORKER ? [] : [TaxonomyModule, LocalizationModule, DisclosureModule],
  providers: mode === APP_MODE.WORKER ? [] : providers,
  exports: mode === APP_MODE.WORKER ? [] : [RulesConsoleService, RulesVocabularyService],
})
export class ConfigurationModule {}
