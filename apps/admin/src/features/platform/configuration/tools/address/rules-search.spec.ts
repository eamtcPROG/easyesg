import { RULE_FAMILY } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  FAMILY_OF_VIEW,
  RULES_VIEW,
  readRulesSearch,
  revisionAddress,
  rulesViewOf,
  withRevision,
  withRulesShow,
  withRulesView,
} from './rules-search';

describe('A-05’s address', () => {
  it('opens on the factors, and writes no default', () => {
    expect(readRulesSearch({})).toEqual({});
    expect(rulesViewOf({})).toBe(RULES_VIEW.FACTORS);
    expect(withRulesView(RULES_VIEW.FACTORS)).toEqual({});
    expect(readRulesSearch({ view: 'factors', show: 'all' })).toEqual({});
  });

  it('keeps each of the other views, one per rule family', () => {
    expect(rulesViewOf(withRulesView(RULES_VIEW.THRESHOLDS))).toBe(RULES_VIEW.THRESHOLDS);
    expect(Object.values(FAMILY_OF_VIEW).toSorted()).toEqual(Object.values(RULE_FAMILY).toSorted());
  });

  it('keeps a filter only where its view has it', () => {
    expect(readRulesSearch({ show: 'scope-1' })).toEqual({ show: 'scope-1' });
    expect(readRulesSearch({ view: 'thresholds', show: 'scope-1' })).toEqual({ view: 'thresholds' });
    expect(readRulesSearch({ view: 'validation', show: 'invalid_url' })).toEqual({ view: 'validation', show: 'invalid_url' });
    expect(withRulesShow('sector')({ view: 'thresholds', show: 'sites' })).toEqual({ view: 'thresholds', show: 'sector' });
    expect(withRulesShow('all')({ view: 'thresholds', show: 'sites' })).toEqual({ view: 'thresholds' });
  });

  it('opens a published revision by its set and number, on the factors alone', () => {
    const revision = revisionAddress({ scope: 'md', revision: 1 });
    expect(withRevision(revision)({ show: 'changed' })).toEqual({ show: 'changed', revision: 'md-1' });
    expect(withRevision(null)({ revision })).toEqual({});
    expect(readRulesSearch({ view: 'thresholds', revision })).toEqual({ view: 'thresholds' });
    expect(readRulesSearch({ revision: 'one' })).toEqual({});
    expect(readRulesSearch({ revision: 7, view: 'nonsense' })).toEqual({});
  });
});
