import { Inject, Injectable } from '@nestjs/common';
import type { RuleDescription, RuleDescriptions } from '@api/contracts/rule-descriptions.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { describeRule } from '../domain/rule-description';
import { VALIDATION_RULE_SETS, type ValidationRuleSets } from '../interfaces/validation-rule-sets.interface';

/** The day the set in force is read as at — Chișinău's, as A-06's period is. */
const RULE_SET_ZONE = 'Europe/Chisinau';

/**
 * `RULE_DESCRIPTIONS` (task 69.4): the rules of the set in force today, each as `describeRule` reads it. A rule since
 * withdrawn is absent, and its reader names it as no longer in force. No set readable answers none, which the reader
 * treats the same way rather than failing the dashboard over one panel's names.
 */
@Injectable()
export class RuleDescriptionsService implements RuleDescriptions {
  constructor(@Inject(VALIDATION_RULE_SETS) private readonly ruleSets: ValidationRuleSets) {}

  inForce(): ReadonlyMap<string, RuleDescription> {
    const set = this.ruleSets.inForce({ on: calendarDateIn({ instant: new Date(), timezone: RULE_SET_ZONE }) });
    return new Map((set?.ruleSet.rules ?? []).map((rule) => [rule.id, describeRule(rule)]));
  }
}
