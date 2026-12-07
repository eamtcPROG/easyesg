import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { answersRequest, keepsNaming } from './report-answer';

const BASIC = REPORT_SCOPE.BASIC;
const FULL = REPORT_SCOPE.BASIC_AND_COMPREHENSIVE;

describe('answersRequest (OQ-12; task-247 row (2))', () => {
  it('admits a report of the year at the scope asked', () => {
    expect(answersRequest({ request: { fiscalYear: 2026, scope: BASIC }, report: { fiscalYear: 2026, scope: BASIC } })).toBe(true);
    expect(answersRequest({ request: { fiscalYear: 2026, scope: FULL }, report: { fiscalYear: 2026, scope: FULL } })).toBe(true);
  });

  it('admits a Comprehensive report for a Basic request, which it is wider than', () => {
    expect(answersRequest({ request: { fiscalYear: 2026, scope: BASIC }, report: { fiscalYear: 2026, scope: FULL } })).toBe(true);
  });

  it('refuses a Basic report for a Comprehensive request', () => {
    expect(answersRequest({ request: { fiscalYear: 2026, scope: FULL }, report: { fiscalYear: 2026, scope: BASIC } })).toBe(false);
  });

  it('refuses another year, earlier or later, whatever the scope (D-17)', () => {
    expect(answersRequest({ request: { fiscalYear: 2026, scope: BASIC }, report: { fiscalYear: 2025, scope: FULL } })).toBe(false);
    expect(answersRequest({ request: { fiscalYear: 2026, scope: BASIC }, report: { fiscalYear: 2027, scope: BASIC } })).toBe(false);
  });
});

describe('keepsNaming (task-247 row (2))', () => {
  const before = { fiscalYear: 2026, scope: BASIC };

  it('keeps the naming when only the due date moves', () => {
    expect(keepsNaming({ before, after: before, namedScope: BASIC })).toBe(true);
  });

  it('un-names when the year moves', () => {
    expect(keepsNaming({ before, after: { fiscalYear: 2027, scope: BASIC }, namedScope: FULL })).toBe(false);
  });

  it('un-names a Basic report when the request widens to Comprehensive', () => {
    expect(keepsNaming({ before, after: { fiscalYear: 2026, scope: FULL }, namedScope: BASIC })).toBe(false);
  });

  it('keeps a Comprehensive report through the request widening or narrowing', () => {
    expect(keepsNaming({ before, after: { fiscalYear: 2026, scope: FULL }, namedScope: FULL })).toBe(true);
    expect(keepsNaming({ before: { fiscalYear: 2026, scope: FULL }, after: before, namedScope: FULL })).toBe(true);
  });
});
