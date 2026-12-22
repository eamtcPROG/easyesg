import type { OfferedColumn } from '../models/portfolio.model';
import { SHARED_REPORT_STATE, type SharedFigure } from '../models/shared-copy.model';
import { combineFigures, type SharedRow } from './combined-figures';

const column = (element: string, overrides: Partial<OfferedColumn> = {}): OfferedColumn => ({
  element,
  member: '',
  label: element,
  memberLabel: null,
  additive: true,
  unitCodes: [],
  ...overrides,
});
const row = (requestId: string, figuresFrom: SharedRow['figuresFrom']): SharedRow => ({
  requestId,
  relationshipId: `relationship-${requestId}`,
  clientOrganizationId: `client-${requestId}`,
  clientName: `Client ${requestId}`,
  fiscalYear: 2026,
  figuresFrom,
});
const figure = (requestId: string, overrides: Partial<SharedFigure>) => ({
  requestId,
  figure: { elementKey: 'E', dimensionKey: '', ordinal: 0, value: '1', unitCode: null, ...overrides },
});
const { DRAFT, FILED } = SHARED_REPORT_STATE;

describe('combineFigures (FR-224; the task-250 row (4), (6) … (8))', () => {
  it('reads each row’s figure at the column and totals it, saying how many rows and how much from drafts (AC-2, AC-3)', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', FILED), row('b', DRAFT), row('c', DRAFT)],
      figures: [
        figure('a', { elementKey: 'Scope1', value: '10.5', unitCode: 'tCO2e' }),
        figure('b', { elementKey: 'Scope1', value: '2.25', unitCode: 'tCO2e' }),
      ],
      columns: [column('Scope1')],
    });
    expect(rows.map((r) => r.figures[0])).toEqual([
      { value: '10.5', unit: 'tCO2e', reported: null },
      { value: '2.25', unit: 'tCO2e', reported: null },
      null,
    ]);
    expect(totals[0]).toEqual([{ unit: 'tCO2e', value: '12.75', rows: 2, draftRows: 1, fromDrafts: '2.25' }]);
  });

  it('reads the default member as the undimensioned row and a named member as its own column (row (4))', () => {
    const { rows } = combineFigures({
      rows: [row('a', DRAFT)],
      figures: [
        figure('a', { elementKey: 'Fuels', dimensionKey: '', value: '30' }),
        figure('a', { elementKey: 'Fuels', dimensionKey: 'RenewableEnergyMember', value: '12' }),
      ],
      columns: [column('Fuels'), column('Fuels', { member: 'RenewableEnergyMember' })],
    });
    expect(rows[0].figures.map((f) => f?.value)).toEqual(['30', '12']);
  });

  it('adds up a repeating table’s positions per row, converting kilograms to tonnes and keeping what was reported', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', DRAFT), row('b', FILED)],
      figures: [
        figure('a', { elementKey: 'Waste', ordinal: 0, value: '500', unitCode: 'kg' }),
        figure('a', { elementKey: 'Waste', ordinal: 1, value: '1500', unitCode: 'kg' }),
        figure('b', { elementKey: 'Waste', value: '3', unitCode: 't' }),
      ],
      columns: [column('Waste')],
    });
    expect(rows[0].figures[0]).toEqual({ value: '2', unit: 't', reported: { value: '2000', unit: 'kg' } });
    expect(rows[1].figures[0]).toEqual({ value: '3', unit: 't', reported: null });
    expect(totals[0]).toEqual([{ unit: 't', value: '5', rows: 2, draftRows: 1, fromDrafts: '2' }]);
  });

  it('reads a figure stored with no unit in its element’s one unit, so a worked-out figure and a typed one make one total', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', FILED), row('b', DRAFT)],
      figures: [
        figure('a', { elementKey: 'Scope1', value: '34.92', unitCode: null }),
        figure('b', { elementKey: 'Scope1', value: '5.08', unitCode: 'tCO2e' }),
      ],
      columns: [column('Scope1', { unitCodes: ['tCO2e'] })],
    });
    expect(rows[0].figures[0]).toEqual({ value: '34.92', unit: 'tCO2e', reported: null });
    expect(totals[0]).toEqual([{ unit: 'tCO2e', value: '40', rows: 2, draftRows: 1, fromDrafts: '5.08' }]);
  });

  it('settles that unit before it converts, so a waste total worked out in kilograms reaches tonnes with the rest', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', FILED), row('b', FILED)],
      figures: [
        figure('a', { elementKey: 'Waste', ordinal: 0, value: '1500', unitCode: null }),
        figure('a', { elementKey: 'Waste', ordinal: 1, value: '500', unitCode: 'kg' }),
        figure('b', { elementKey: 'Waste', value: '1000', unitCode: 'kg' }),
      ],
      columns: [column('Waste', { unitCodes: ['kg'] })],
    });
    expect(rows[0].figures[0]).toEqual({ value: '2', unit: 't', reported: { value: '2000', unit: 'kg' } });
    expect(totals[0]).toEqual([{ unit: 't', value: '3', rows: 2, draftRows: 0, fromDrafts: '0' }]);
  });

  it('names no unit for a figure stored with none where the element admits several, and totals it apart', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', FILED), row('b', FILED)],
      figures: [
        figure('a', { elementKey: 'Generated', value: '7', unitCode: null }),
        figure('b', { elementKey: 'Generated', value: '3', unitCode: 't' }),
      ],
      columns: [column('Generated', { unitCodes: ['kg', 't'] })],
    });
    expect(rows[0].figures[0]).toEqual({ value: '7', unit: null, reported: null });
    expect(totals[0].map((total) => [total.unit, total.value])).toEqual(expect.arrayContaining([[null, '7'], ['t', '3']]));
    expect(totals[0]).toHaveLength(2);
  });

  it('totals units that do not convert apart, the unit most rows hold first (row (6))', () => {
    const { totals } = combineFigures({
      rows: [row('a', FILED), row('b', DRAFT), row('c', FILED)],
      figures: [
        figure('a', { elementKey: 'Turnover', value: '100', unitCode: 'EUR' }),
        figure('b', { elementKey: 'Turnover', value: '2000', unitCode: 'MDL' }),
        figure('c', { elementKey: 'Turnover', value: '3000', unitCode: 'MDL' }),
      ],
      columns: [column('Turnover')],
    });
    expect(totals[0]).toEqual([
      { unit: 'MDL', value: '5000', rows: 2, draftRows: 1, fromDrafts: '2000' },
      { unit: 'EUR', value: '100', rows: 1, draftRows: 0, fromDrafts: '0' },
    ]);
  });

  it('counts a figure that does not add up and sums nothing (row (7))', () => {
    const { rows, totals } = combineFigures({
      rows: [row('a', DRAFT), row('b', FILED)],
      figures: [figure('a', { elementKey: 'PayGap', value: '12' }), figure('b', { elementKey: 'PayGap', value: '8' })],
      columns: [column('PayGap', { additive: false })],
    });
    expect(rows.map((r) => r.figures[0]?.value)).toEqual(['12', '8']);
    expect(totals[0]).toEqual([{ unit: null, value: null, rows: 2, draftRows: 1, fromDrafts: null }]);
  });

  it('answers no total for a column no row holds', () => {
    expect(combineFigures({ rows: [row('a', DRAFT)], figures: [], columns: [column('E')] }).totals).toEqual([[]]);
  });
});
