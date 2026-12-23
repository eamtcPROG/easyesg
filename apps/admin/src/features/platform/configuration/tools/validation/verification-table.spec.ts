import type { RuleQuestion } from '@easyesg/contracts';
import { RULE_KIND, VERDICT } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { ROW_CHANGE, type EditedRow } from '../editing/edited-rows';
import { NEW_VERIFICATION_RULE, questionField, type VerificationRule } from './verification-rules';
import {
  VERIFICATION_GROUP,
  VERIFICATION_SHOW,
  countVerifications,
  standsOpen,
  verificationGroups,
  verificationShows,
} from './verification-table';

const question = (key: string, name: string, module: string | null): readonly [string, RuleQuestion] => [
  key,
  { key, name, module, kind: null, rows: false, choices: null, breakdown: null, bySection: false },
];
const names = {
  questions: new Map([question('Name', 'Denumirea', 'B1'), question('Energy', 'Energia consumată', 'B3')]),
  modules: new Map([
    ['B1', 'Baza de întocmire'],
    ['B3', 'Energie și emisii'],
  ]),
};
const row = (id: string, value: Partial<VerificationRule>, change: EditedRow<VerificationRule>['change'] = ROW_CHANGE.NONE) => {
  const rule = { ...NEW_VERIFICATION_RULE, ...value };
  return { id, base: rule, value: rule, change };
};
const ROWS = [
  row('energy', { questions: [questionField('Energy')] }, ROW_CHANGE.CHANGED),
  row('name', { questions: [questionField('Name')] }),
  row('year', { kind: RULE_KIND.YEAR_OVER_YEAR, verdict: VERDICT.VALUE_INCONSISTENCY }),
  { ...row('new', {}, ROW_CHANGE.ADDED), base: null },
];
const groups = (show: Parameters<typeof countVerifications>[1], search = '') =>
  verificationGroups({ rows: ROWS, names, show, search }).map(({ key, rows }) => [key, rows.map((each) => each.id)]);

describe('the verification table', () => {
  it('groups by module in the standard’s order, the whole report first and a rule just added above it', () => {
    expect(groups(VERIFICATION_SHOW.ALL)).toEqual([
      [VERIFICATION_GROUP.NEW, ['new']],
      [VERIFICATION_GROUP.REPORT, ['year']],
      ['B1', ['name']],
      ['B3', ['energy']],
    ]);
  });

  it('narrows by result, by what changed and by a word', () => {
    expect(groups(VERDICT.VALUE_INCONSISTENCY)).toEqual([[VERIFICATION_GROUP.REPORT, ['year']]]);
    expect(groups(VERIFICATION_SHOW.CHANGED).flatMap(([, ids]) => ids)).toEqual(['new', 'energy']);
    expect(groups(VERIFICATION_SHOW.ALL, 'consumata')).toEqual([['B3', ['energy']]]);
  });

  it('offers the results some rule gives, and the one chosen', () => {
    expect(verificationShows(ROWS, VERIFICATION_SHOW.ALL)).toEqual(['all', 'missing', 'inconsistency', 'changed']);
    expect(verificationShows(ROWS, VERDICT.INVALID_URL)).toContain(VERDICT.INVALID_URL);
  });

  it('stands the first two groups open and a rule just added, and any other for a row open in it', () => {
    const rows = [...ROWS, row('second', { questions: [questionField('Energy')] })];
    const found = verificationGroups({ rows, names, show: VERIFICATION_SHOW.ALL, search: '' });
    const open = (opened: readonly string[], folds: readonly (readonly [string, boolean])[] = []) =>
      found
        .filter((group) => standsOpen({ groups: found, group, folds: new Map(folds), opened: new Set(opened) }))
        .map((group) => group.key);
    expect(open([])).toEqual([VERIFICATION_GROUP.NEW, VERIFICATION_GROUP.REPORT, 'B1']);
    expect(open(['second'])).toContain('B3');
    expect(open(['second'], [['B3', false], ['B1', false]])).toEqual([VERIFICATION_GROUP.NEW, VERIFICATION_GROUP.REPORT]);
  });
});
