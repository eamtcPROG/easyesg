import { REPORT_SCOPE } from '../models/report.model';
import { fieldStanding, presentingModule, type StandingRow } from './field-standing';

const row = (over: Partial<StandingRow> = {}): StandingRow => ({
  elementKey: 'EmployeeTurnoverRate',
  dimensionKey: '',
  ordinal: 0,
  applicable: true,
  answeredIn: null,
  state: 'ok',
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  ...over,
});

describe('presentingModule', () => {
  const carried = ['B3', 'B8', 'C3'];

  it('answers the first of the element’s modules the version carries and the scope asks', () => {
    expect(presentingModule({ element: { modules: ['B3', 'C3'] }, scope: REPORT_SCOPE.BASIC, carried })).toBe('B3');
    expect(presentingModule({ element: { modules: ['C3', 'B3'] }, scope: REPORT_SCOPE.BASIC, carried })).toBe('B3');
    expect(
      presentingModule({ element: { modules: ['C3', 'B3'] }, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, carried }),
    ).toBe('C3');
  });

  it('answers none for a Comprehensive element on a Basic report, or a module the version lacks', () => {
    expect(presentingModule({ element: { modules: ['C3'] }, scope: REPORT_SCOPE.BASIC, carried })).toBeNull();
    expect(presentingModule({ element: { modules: ['B9'] }, scope: REPORT_SCOPE.BASIC, carried })).toBeNull();
    expect(presentingModule({ element: { modules: [] }, scope: REPORT_SCOPE.BASIC, carried })).toBeNull();
  });
});

describe('fieldStanding', () => {
  const standingOf = (fields: readonly StandingRow[]) =>
    fieldStanding({ elementKey: 'EmployeeTurnoverRate', module: 'B8', fields });

  it('is unanswered where no row holds an answer, addressed by the first row the step draws', () => {
    expect(standingOf([row({ elementKey: 'Other' }), row({ dimensionKey: 'm1', ordinal: 2 }), row()])).toEqual({
      elementKey: 'EmployeeTurnoverRate',
      module: 'B8',
      dimensionKey: 'm1',
      ordinal: 2,
      answered: false,
    });
  });

  it('is answered where any row holds a value, a nil return or a reason it is not available', () => {
    expect(standingOf([row(), row({ ordinal: 1, valueNumeric: '12.5' })])?.answered).toBe(true);
    expect(standingOf([row({ valueNumeric: '0', state: 'nil_return' })])?.answered).toBe(true);
    expect(standingOf([row({ valueText: 'no payroll system', state: 'not_available' })])?.answered).toBe(true);
  });

  it('reads no row FR-28 rules out, and no row the step shows as another module’s answer', () => {
    expect(standingOf([row({ applicable: false, valueNumeric: '3' })])).toBeNull();
    expect(standingOf([row({ answeredIn: 'B3', valueNumeric: '3' })])).toBeNull();
    expect(standingOf([row({ applicable: false, valueNumeric: '3' }), row({ ordinal: 1 })])).toMatchObject({
      ordinal: 1,
      answered: false,
    });
  });

  it('is none where the step draws no row of the element', () => {
    expect(standingOf([row({ elementKey: 'Other' })])).toBeNull();
  });
});
