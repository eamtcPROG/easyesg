import { Injectable } from '@nestjs/common';
import { requestOperatorId } from '@api/modules/platform/admin/services/request-operator';
import type { RuleDraft, RuleFamilySet, RuleVersion } from '../models/rules-console.model';
import { DiscardRulesDraft, type DiscardRulesDraftCommand } from '../use-cases/discard-rules-draft.use-case';
import { PublishRules, type PublishRulesCommand } from '../use-cases/publish-rules.use-case';
import { ReadRulesConsole } from '../use-cases/read-rules-console.use-case';
import { RevertRules, type RevertRulesCommand } from '../use-cases/revert-rules.use-case';
import { SaveRulesDraft, type SaveRulesDraftCommand } from '../use-cases/save-rules-draft.use-case';

/** A-05's application seam (tasks 67.8, 295) — the operator resolved from the request, never the body. */
@Injectable()
export class RulesConsoleService {
  constructor(
    private readonly readConsole: ReadRulesConsole,
    private readonly saveRulesDraft: SaveRulesDraft,
    private readonly discardRulesDraft: DiscardRulesDraft,
    private readonly publishRules: PublishRules,
    private readonly revertRules: RevertRules,
  ) {}

  sets(): Promise<readonly RuleFamilySet[]> {
    return this.readConsole.execute();
  }

  saveDraft(command: Omit<SaveRulesDraftCommand, 'operatorId'>): Promise<RuleDraft> {
    return this.saveRulesDraft.execute({ ...command, operatorId: requestOperatorId() });
  }

  discardDraft(command: DiscardRulesDraftCommand): Promise<string> {
    return this.discardRulesDraft.execute(command);
  }

  publish(command: Omit<PublishRulesCommand, 'operatorId'>): Promise<RuleVersion> {
    return this.publishRules.execute({ ...command, operatorId: requestOperatorId() });
  }

  revert(command: RevertRulesCommand): Promise<RuleVersion> {
    return this.revertRules.execute(command);
  }
}
