import { DISCLOSURE_KIND } from '@easyesg/vsme';
import { readPart } from '@easyesg/xlsx-patch';
import { initialiseCatalogue } from '@api/app/messages/catalogue';
import type { CombinedFigures, OfferedColumn, ProgressEntry } from '@api/modules/core/monitor/models/portfolio.model';
import { aReportRequest } from '@api/modules/core/monitor/testing/monitor.fakes';
import { XlsxPortfolioWorkbookWriter } from './xlsx-portfolio-workbook.writer';

/** The sheet's cells, row by row, as their text — an inline string's `<t>` or a number's `<v>`. */
const cells = (workbook: Uint8Array): string[][] => {
  const sheet = readPart(workbook, 'xl/worksheets/sheet1.xml') ?? '';
  return [...sheet.matchAll(/<row[^>]*>(.*?)<\/row>/gsu)].map(([, body]) =>
    [...body.matchAll(/<c [^>]*?(?:\/>|>(.*?)<\/c>)/gsu)].map(([, inner = '']) =>
      inner.replace(/<[^>]+>/gu, '').replace(/&amp;/gu, '&'),
    ),
  );
};

const entry = (overrides: Partial<ProgressEntry> = {}): ProgressEntry => ({
  request: aReportRequest({ clientName: 'Lina SRL', fiscalYear: 2026, scope: 'basic' }),
  state: 'in_progress',
  completionPercent: 62,
  figuresFrom: 'draft',
  filedOn: null,
  remindedAt: null,
  remindable: false,
  ...overrides,
});

const column = (element: string, overrides: Partial<OfferedColumn> = {}): OfferedColumn => ({
  element,
  member: '',
  label: element,
  memberLabel: null,
  additive: true,
  kind: DISCLOSURE_KIND.NUMERIC,
  unitCodes: [],
  ...overrides,
});

const figures = (overrides: Partial<CombinedFigures> = {}): CombinedFigures => ({
  years: [2026],
  year: 2026,
  columns: [column('Scope 1'), column('Turnover'), column('Pay gap', { additive: false })],
  offered: [],
  rows: [
    {
      requestId: 'a',
      relationshipId: 'ra',
      clientOrganizationId: 'ca',
      clientName: 'Alfa',
      fiscalYear: 2026,
      figuresFrom: 'filed',
      figures: [
        { value: '10.5', unit: 'tCO2e', places: 2, reported: null },
        { value: '100', unit: 'EUR', places: null, reported: null },
        { value: '12', unit: null, places: null, reported: null },
      ],
    },
    {
      requestId: 'b',
      relationshipId: 'rb',
      clientOrganizationId: 'cb',
      clientName: 'Beta',
      fiscalYear: 2026,
      figuresFrom: 'draft',
      figures: [{ value: '2.25', unit: 'tCO2e', places: 2, reported: null }, { value: '2000', unit: 'MDL', places: null, reported: null }, null],
    },
  ],
  totals: [
    [{ unit: 'tCO2e', value: '12.75', places: 2, rows: 2, draftRows: 1, fromDrafts: '2.25' }],
    [
      { unit: 'EUR', value: '100', places: null, rows: 1, draftRows: 0, fromDrafts: '0' },
      { unit: 'MDL', value: '2000', places: null, rows: 1, draftRows: 1, fromDrafts: '2000' },
    ],
    [{ unit: null, value: null, places: null, rows: 1, draftRows: 0, fromDrafts: null }],
  ],
  ...overrides,
});

describe('XlsxPortfolioWorkbookWriter (task 250.3; FR-227)', () => {
  beforeAll(async () => {
    await initialiseCatalogue();
  });

  const writer = new XlsxPortfolioWorkbookWriter();

  it('writes the board’s columns in the reader’s language, then a row per board row in the board’s order', () => {
    const workbook = writer.writeBoard({
      board: {
        entries: [
          entry(),
          entry({
            request: aReportRequest({ clientName: 'Beta', fiscalYear: 2025, scope: 'basic_and_comprehensive' }),
            state: 'awaiting_answer',
            completionPercent: null,
            figuresFrom: null,
          }),
        ],
        counts: { awaiting_answer: 1, not_started: 0, in_progress: 1, filed: 0, overdue: 0 },
      },
      locale: 'en',
    });
    const [header, first, second] = cells(workbook);
    expect(header).toEqual(['Client', 'Year', 'Scope', 'Due date', 'State', 'Completion (%)', 'Completion from']);
    expect(first).toEqual(['Lina SRL', '2026', 'Basic Module', first[3], 'In progress', '62', 'Draft']);
    expect(first[3]).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(second).toEqual(['Beta', '2025', 'Basic and Comprehensive Modules', second[3], 'Awaiting answer', '', '']);
    expect(readPart(workbook, 'xl/workbook.xml')).toContain('name="Portfolio progress"');
  });

  it('states a column’s one unit in its header, and gives a column of several units a unit column (row (6))', () => {
    const [header, alfa, beta] = cells(writer.writeFigures({ figures: figures(), locale: 'en' }));
    expect(header).toEqual(['Client', 'Year', 'Figures from', 'Scope 1 (t CO₂e)', 'Turnover', 'Turnover — unit', 'Pay gap']);
    expect(alfa).toEqual(['Alfa', '2026', 'Filed report', '10.5', '100', 'EUR', '12']);
    expect(beta).toEqual(['Beta', '2026', 'Draft', '2.25', '2000', 'MDL', '']);
  });

  it('writes the totals after a blank row: sum, rows, drafts and their amount, and no sum where none adds up (rows (7), (8))', () => {
    const rows = cells(writer.writeFigures({ figures: figures(), locale: 'en' }));
    expect(rows[3]).toEqual([]);
    expect(rows.slice(4)).toEqual([
      ['Figure', 'Unit', 'Total', 'Clients covered', 'Of which drafts', 'Amount from drafts'],
      ['Scope 1', 't CO₂e', '12.75', '2', '1', '2.25'],
      ['Turnover', 'EUR', '100', '1', '0', '0'],
      ['Turnover', 'MDL', '2000', '1', '1', '2000'],
      ['Pay gap', '', 'Not added up', '1', '0', ''],
    ]);
  });

  it('names a member’s column after its element', () => {
    const [header] = cells(
      writer.writeFigures({
        figures: figures({
          columns: [column('Fuels', { member: 'Renewable', memberLabel: 'Renewable sources' })],
          rows: [],
          totals: [[]],
        }),
        locale: 'en',
      }),
    );
    expect(header[3]).toBe('Fuels — Renewable sources');
  });

  it('words both sheets in Romanian and Russian, leaving no key in either', () => {
    for (const locale of ['ro', 'ru'] as const) {
      const board = cells(
        writer.writeBoard({
          board: { entries: [entry()], counts: { awaiting_answer: 0, not_started: 0, in_progress: 1, filed: 0, overdue: 0 } },
          locale,
        }),
      );
      const table = cells(writer.writeFigures({ figures: figures(), locale }));
      expect([...board, ...table].flat().join('|')).not.toMatch(/core\.monitor|in_progress|not_added/u);
    }
  });
});
