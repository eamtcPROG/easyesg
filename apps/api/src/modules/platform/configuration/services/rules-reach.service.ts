import { Injectable } from '@nestjs/common';
import { requestOperatorId } from '@api/modules/platform/admin/services/request-operator';
import type { RuleReachAnswer } from '../models/rules-reach.model';
import {
  PreviewRulesPublication,
  type PreviewRulesPublicationCommand,
} from '../use-cases/preview-rules-publication.use-case';
import { PreviewRulesReversion, type PreviewRulesReversionCommand } from '../use-cases/preview-rules-reversion.use-case';
import { ReadRulesReach } from '../use-cases/read-rules-reach.use-case';

/**
 * The application seam of A-05's reach (task 296) — beside `RulesConsoleService` rather than in it, since nothing here
 * changes a set. The operator is the request's, never the body's: it is who the access log names.
 */
@Injectable()
export class RulesReachService {
  constructor(
    private readonly previewRulesPublication: PreviewRulesPublication,
    private readonly previewRulesReversion: PreviewRulesReversion,
    private readonly readRulesReach: ReadRulesReach,
  ) {}

  ofPublication(command: Omit<PreviewRulesPublicationCommand, 'operatorId'>): Promise<RuleReachAnswer> {
    return this.previewRulesPublication.execute({ ...command, operatorId: requestOperatorId() });
  }

  ofReversion(command: Omit<PreviewRulesReversionCommand, 'operatorId'>): Promise<RuleReachAnswer> {
    return this.previewRulesReversion.execute({ ...command, operatorId: requestOperatorId() });
  }

  read(query: { readonly id: string }): Promise<RuleReachAnswer> {
    return this.readRulesReach.execute(query);
  }
}
