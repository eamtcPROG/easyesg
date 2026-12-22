import type { CombinedFigures, FigureColumn, FigureRow } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FIGURES_VIEW,
  applyFiguresView,
  columnName,
  columnUnit,
  columnsWith,
  compareDecimalText,
  figuresApiQuery,
  figuresExportPath,
  figuresViewQuery,
  readFiguresView,
  sortFigureRows,
  totalLines,
} from './combined-figures';

const column = (key: string): FigureColumn => ({
  key,
  label: key,
  memberLabel: null,
  additive: true,
  kind: 'numeric',
  unit: null,
});

const row = (id: string, clientName: string, values: readonly (string | null)[]): FigureRow => ({
  requestId: id,
  relationshipId: `rel-${id}`,
  clientOrganizationId: `org-${id}`,
  clientName,
  fiscalYear: 2026,
  figuresFrom: 'draft',
  figures: values.map((value) => (value === null ? null : { value, unit: 'tCO2e', places: 2, reported: null })),
});

describe('S-48’s view (task 250.2)', () => {
  it('reads the view from the address, what cannot be read reading as the default', () => {
    expect(readFiguresView({})).toEqual(DEFAULT_FIGURES_VIEW);
    expect(
      readFiguresView({ year: '2025', columns: 'A, B~M,,', from: 'filed', q: ' Livada ', sort: 'A', dir: 'desc', onpage: '50' }),
    ).toEqual({
      tab: 'clients',
      year: 2025,
      columns: ['A', 'B~M'],
      from: 'filed',
      q: 'Livada',
      sort: { column: 'A', direction: 'desc' },
      page: 1,
      pageSize: 50,
    });
    expect(readFiguresView({ year: '26', from: 'audited', dir: 'up' })).toEqual(DEFAULT_FIGURES_VIEW);
  });

  it('sends the api the year, the columns, the source and the search, and keeps the order and the page to itself', () => {
    const view = { ...DEFAULT_FIGURES_VIEW, year: 2026, columns: ['A', 'B~M'], from: 'draft' as const, page: 2 };
    expect(figuresApiQuery(view)).toBe('year=2026&columns=A%2CB%7EM&from=draft');
    expect(figuresExportPath(view)).toBe('/api/v1/monitor/figures/export?year=2026&columns=A%2CB%7EM&from=draft');
    expect(figuresExportPath(DEFAULT_FIGURES_VIEW)).toBe('/api/v1/monitor/figures/export');
    expect(figuresViewQuery(view)).toBe('year=2026&columns=A%2CB%7EM&from=draft&page=2');
    expect(figuresViewQuery(DEFAULT_FIGURES_VIEW)).toBe('');
    expect(readFiguresView(Object.fromEntries(new URLSearchParams(figuresViewQuery(view))))).toEqual(view);
  });

  it('keeps which of the two views is open in the address, and out of what the api and the workbook are asked', () => {
    const totals = { ...DEFAULT_FIGURES_VIEW, tab: 'totals' as const, year: 2026, q: 'Livada' };
    expect(figuresViewQuery(totals)).toBe('year=2026&q=Livada&view=totals');
    expect(readFiguresView({ year: '2026', q: 'Livada', view: 'totals' })).toEqual(totals);
    expect(figuresApiQuery(totals)).toBe('year=2026&q=Livada');
    expect(figuresExportPath(totals)).toBe(figuresExportPath({ ...totals, tab: 'clients' }));
    expect(readFiguresView({ view: 'sums' })).toEqual(DEFAULT_FIGURES_VIEW);
  });

  it('adds and removes a column in the standard’s order, writing the defaults out with the first change', () => {
    const offered = ['A', 'B', 'C', 'D'].map(column);
    const shown = [column('C'), column('A')];
    expect(columnsWith({ shown, offered, key: 'B', on: true })).toEqual(['A', 'B', 'C']);
    expect(columnsWith({ shown, offered, key: 'C', on: false })).toEqual(['A']);
  });
});

describe('compareDecimalText', () => {
  it('compares exactly, past where a float would round', () => {
    expect(compareDecimalText('10', '9.5')).toBe(1);
    expect(compareDecimalText('0.30000000000000001', '0.3')).toBe(1);
    expect(compareDecimalText('-2', '-10')).toBe(1);
    expect(compareDecimalText('-0.5', '0.1')).toBe(-1);
    expect(compareDecimalText('007.50', '7.5')).toBe(0);
    expect(compareDecimalText('-0', '0')).toBe(0);
    expect(compareDecimalText('n/a', '1')).toBe(1);
  });
});

describe('the table’s order', () => {
  const columns = [column('A')];
  const rows = [row('a', 'Moara', ['10']), row('b', 'Alfa', [null]), row('c', 'Livada', ['2.5']), row('d', 'Beta', ['10'])];

  it('orders by the client’s name by default, either way', () => {
    expect(sortFigureRows({ rows, columns, sort: DEFAULT_FIGURES_VIEW.sort }).map((r) => r.clientName)).toEqual([
      'Alfa',
      'Beta',
      'Livada',
      'Moara',
    ]);
    expect(
      sortFigureRows({ rows, columns, sort: { column: 'client', direction: 'desc' } }).map((r) => r.clientName),
    ).toEqual(['Moara', 'Livada', 'Beta', 'Alfa']);
  });

  it('orders by a column’s figure either way, a row holding none last whichever way, ties by name', () => {
    expect(sortFigureRows({ rows, columns, sort: { column: 'A', direction: 'asc' } }).map((r) => r.clientName)).toEqual([
      'Livada',
      'Beta',
      'Moara',
      'Alfa',
    ]);
    expect(sortFigureRows({ rows, columns, sort: { column: 'A', direction: 'desc' } }).map((r) => r.clientName)).toEqual([
      'Beta',
      'Moara',
      'Livada',
      'Alfa',
    ]);
  });

  it('pages the ordered rows, and tells first use from nothing matching by the years shared', () => {
    const figures: CombinedFigures = { years: [2026], year: 2026, columns, offered: columns, rows, totals: [[]] };
    const page = applyFiguresView({ figures, view: { ...DEFAULT_FIGURES_VIEW, pageSize: 25 } });
    expect(page).toMatchObject({ matched: 4, total: 4, page: 1 });
    expect(applyFiguresView({ figures: { ...figures, rows: [] }, view: DEFAULT_FIGURES_VIEW })).toMatchObject({
      matched: 0,
      total: 1,
    });
    expect(
      applyFiguresView({ figures: { ...figures, years: [], year: null, rows: [] }, view: DEFAULT_FIGURES_VIEW }),
    ).toMatchObject({ matched: 0, total: 0 });
  });
});

describe('the totals’ lines', () => {
  it('lists the columns in the order shown, a line per unit, and none for a column that totals nothing', () => {
    const total = { value: '3', places: 1, rows: 2, draftRows: 1, fromDrafts: '1' };
    const columns = [{ ...column('Fuel'), memberLabel: 'Renewable' }, column('Water'), column('Turnover')];
    const figures: CombinedFigures = {
      years: [2026],
      year: 2026,
      columns,
      offered: columns,
      rows: [],
      totals: [[{ ...total, unit: 'MWh' }], [], [{ ...total, unit: 'MDL' }, { ...total, unit: null, value: null }]],
    };
    expect(totalLines(figures)).toEqual([
      { ...total, key: 'Fuel/MWh', figure: 'Fuel — Renewable', kind: 'numeric', unit: 'MWh' },
      { ...total, key: 'Turnover/MDL', figure: 'Turnover', kind: 'numeric', unit: 'MDL' },
      { ...total, key: 'Turnover/', figure: 'Turnover', kind: 'numeric', unit: null, value: null },
    ]);
  });
});

describe('a column’s header', () => {
  it('names a member after its figure', () => {
    expect(columnName({ ...column('F~R'), label: 'Fuels', memberLabel: 'Renewable' })).toBe('Fuels — Renewable');
    expect(columnName(column('Turnover'))).toBe('Turnover');
  });

  it('states the one unit its rows hold, the column’s own where none holds a figure, and not one where they hold several', () => {
    const emissions = { ...column('Scope1'), unit: 'tCO2e' };
    const rows = [row('a', 'A', ['1']), row('b', 'B', [null])];
    expect(columnUnit({ column: column('Turnover'), rows, index: 0 })).toBe('tCO2e');
    const empty = [row('c', 'C', [null])];
    expect(columnUnit({ column: column('Turnover'), rows: empty, index: 0 })).toBeNull();
    expect(columnUnit({ column: emissions, rows: empty, index: 0 })).toBe('tCO2e');
    const mixed = [...rows, { ...row('d', 'D', ['2']), figures: [{ value: '2', unit: 'EUR', places: 2, reported: null }] }];
    expect(columnUnit({ column: emissions, rows: mixed, index: 0 })).toBeUndefined();
  });
});
