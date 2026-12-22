import { RULE_FAMILY } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { FAMILY_OF_VIEW, RULES_VIEW, readRulesSearch, rulesViewOf, withRulesView } from './rules-search';

describe('A-05’s address (task 294)', () => {
  it('opens on the factors, whose view is never written', () => {
    expect(readRulesSearch({})).toEqual({});
    expect(readRulesSearch({ view: 'factors' })).toEqual({});
    expect(rulesViewOf({})).toBe('factors');
    expect(withRulesView(RULES_VIEW.FACTORS)).toEqual({});
  });

  it('keeps a view it knows, and reads anything else — the wire’s name for a family included — as no choice', () => {
    expect(readRulesSearch({ view: 'thresholds' })).toEqual({ view: 'thresholds' });
    expect(readRulesSearch({ view: 'validation', family: 'x' })).toEqual({ view: 'validation' });
    expect(readRulesSearch({ view: 'applicability' })).toEqual({});
  });

  it('gives every rule family a view', () => {
    expect(new Set(Object.values(FAMILY_OF_VIEW))).toEqual(new Set(Object.values(RULE_FAMILY)));
  });
});
