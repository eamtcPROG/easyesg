import { RulesFamilyUnknownError } from '../errors/rules-console.errors';
import { isRuleFamily, type RuleFamily, type RuleRevisionInput } from '../models/rules-console.model';
import type { RuleRevisionRequestDto } from './rules-console.dto';

/**
 * How A-05's routes read a request into the module's words — one copy for the routes that change a set and those that
 * say how many a change reaches (task 296), so the two judge the same revision.
 */

/**
 * The set's family, judged here rather than by `ParseEnumPipe`: beside an `@ApiParam` the pipe reorders the served
 * document's path parameters against the emitted contract, which `docs.e2e-spec.ts` refuses.
 */
export const familyOf = (family: string): RuleFamily => {
  if (!isRuleFamily(family)) throw new RulesFamilyUnknownError();
  return family;
};

/** The body as the revision its author wrote — the two dates and the draft's moment absent on the wire where they are none. */
export const revisionOf = (
  body: RuleRevisionRequestDto,
): Pick<RuleRevisionInput, 'payload' | 'validFrom' | 'validTo' | 'read'> => ({
  payload: body.payload,
  validFrom: body.validFrom ?? null,
  validTo: body.validTo ?? null,
  read: { revisions: body.read.revisions, draftedAt: body.read.draftedAt ?? null },
});
