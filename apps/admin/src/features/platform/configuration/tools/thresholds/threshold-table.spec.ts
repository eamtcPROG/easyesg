import { APPLICABILITY_CONDITION, type RuleQuestion } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROW_CHANGE, type EditedRow } from '../editing/edited-rows';
import { NEW_THRESHOLD, type ThresholdRule } from './threshold-rules';
import { NEW_THRESHOLDS, THRESHOLD_GROUP, THRESHOLD_SHOW, countThresholds, thresholdGroups } from './threshold-table';

const question = (key: string, name: string, bySection = false): readonly [string, RuleQuestion] => [
  key,
  { key, name, module: 'B1', kind: null, rows: false, choices: null, breakdown: null, bySection },
];
const names = {
  questions: new Map([
    question('Turnover', 'Rata de fluctuație a angajaților'),
    question('Water', 'Apă prelevată'),
    question('NumberOfEmployees', 'Numărul de angajați'),
    question('Sector', 'Sectorul de activitate', true),
    question('LegalForm', 'Forma juridică'),
  ]),
};
const row = (id: string, value: Partial<ThresholdRule>, change: EditedRow<ThresholdRule>['change'] = ROW_CHANGE.NONE) => {
  const rule = { ...NEW_THRESHOLD, ...value };
  return { id, base: rule, value: change === ROW_CHANGE.REMOVED ? null : rule, change };
};
const { NUMERIC_AT_LEAST, MEMBER_WITHIN, ANY_ROW_ANSWERED } = APPLICABILITY_CONDITION;
const ROWS = [
  row('a', { kind: NUMERIC_AT_LEAST, question: 'NumberOfEmployees', elements: ['Turnover'] }),
  row('b', { kind: NUMERIC_AT_LEAST, question: 'Water' }),
  row('c', { kind: MEMBER_WITHIN, question: 'Sector', elements: ['Unnamed', 'Water'] }, ROW_CHANGE.REMOVED),
  row('d', { kind: MEMBER_WITHIN, question: 'LegalForm' }),
  row('e', { kind: ANY_ROW_ANSWERED, anyOf: ['Water'] }),
  row('f', {}, ROW_CHANGE.CHANGED),
];
const groups = (show: Parameters<typeof countThresholds>[1], search = '') =>
  thresholdGroups({ rows: ROWS, names, show, search }).map(({ group, rows }) => [group, rows.map((each) => each.id)]);

describe('the thresholds table', () => {
  it('groups a rule by what decides it', () => {
    expect(groups(THRESHOLD_SHOW.ALL)).toEqual([
      [THRESHOLD_GROUP.EMPLOYEES, ['a']],
      [THRESHOLD_GROUP.SECTOR, ['c']],
      [THRESHOLD_GROUP.SITES, ['e']],
      [THRESHOLD_GROUP.OTHER, ['b', 'd', 'f']],
    ]);
  });

  it('narrows to one heading, to what changed, and to a question a rule asks for', () => {
    expect(groups(THRESHOLD_SHOW.OTHER)).toEqual([[THRESHOLD_GROUP.OTHER, ['b', 'd', 'f']]]);
    expect(groups(THRESHOLD_SHOW.CHANGED).map(([, ids]) => ids)).toEqual([['c'], ['f']]);
    expect(groups(THRESHOLD_SHOW.ALL, 'APA')).toEqual([[THRESHOLD_GROUP.SECTOR, ['c']]]);
    expect(Object.values(THRESHOLD_SHOW).map((show) => countThresholds({ rows: ROWS, names }, show))).toEqual([6, 1, 1, 1, 3, 2]);
  });

  it('keeps a rule where it was while what decides it is changed, and one just added above them all', () => {
    const rows = [
      { ...row('a', { kind: NUMERIC_AT_LEAST, question: 'NumberOfEmployees' }), value: { ...NEW_THRESHOLD, kind: ANY_ROW_ANSWERED }, change: ROW_CHANGE.CHANGED },
      { id: 'new', base: null, value: NEW_THRESHOLD, change: ROW_CHANGE.ADDED },
    ] as const;
    const found = thresholdGroups({ rows, names, show: THRESHOLD_SHOW.ALL, search: '' });
    expect(found.map(({ group }) => group)).toEqual([NEW_THRESHOLDS, THRESHOLD_GROUP.EMPLOYEES]);
  });
});
