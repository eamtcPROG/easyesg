import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RULE_SET_READ, readRuleSet } from '@easyesg/validation';
import { describeRule } from './rule-description';

/** The seeded rule set, read as the store reads it — so the spec describes rules that ship. */
const seeded = () => {
  const payload: unknown = JSON.parse(
    readFileSync(join(__dirname, '../../../../../../../config/seed/validation-rule-set.vsme.json'), 'utf8'),
  );
  const read = readRuleSet(payload);
  if (read.outcome !== RULE_SET_READ.READ) throw new Error('the seeded rule set does not read');
  return new Map(read.ruleSet.rules.map((rule) => [rule.id, rule]));
};

describe('describeRule (task 69.4)', () => {
  it.each([
    ['b3-energy-breakdown', { kind: 'sum', elementKey: 'TotalEnergyConsumption' }],
    ['b1-entity-idno', { kind: 'required', elementKey: 'entity:idno' }],
    ['b1-subsidiary-rows', { kind: 'row_complete', elementKey: 'NameOfTheSubsidiary' }],
    ['year-over-year', { kind: 'year_over_year', elementKey: null }],
  ])('names %s by %j — a sum by its total, another by its first field, a movement by none', (id, expected) => {
    const rule = seeded().get(id);
    if (rule === undefined) throw new Error(`${id} is not seeded`);
    expect(describeRule(rule)).toEqual(expected);
  });
});
