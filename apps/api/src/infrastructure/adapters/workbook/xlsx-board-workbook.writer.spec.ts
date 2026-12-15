import { readPart } from '@easyesg/xlsx-patch';
import { initialiseCatalogue } from '@api/app/messages/catalogue';
import type { BoardClient, BoardRow } from '@api/modules/core/advisor/models/board.model';
import { XlsxBoardWorkbookWriter } from './xlsx-board-workbook.writer';

const zone = 'Europe/Chisinau';
const row = (overrides: Partial<BoardRow> = {}): BoardRow => ({
  entityId: '00000000-0000-0000-0000-0000000000e1',
  entityName: 'Brutăria de Aur',
  periodId: '00000000-0000-0000-0000-0000000000a1',
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: zone },
  periodEnd: { date: '2026-12-31', timezone: zone },
  dueDate: { date: '2027-04-30', timezone: zone },
  daysRemaining: 148,
  completionPercent: 77,
  validation: 'in_progress',
  ...overrides,
});
const client = (clientName: string, rows: BoardRow[]): BoardClient => ({
  relationshipId: clientName,
  clientOrganizationId: clientName,
  clientName,
  outcome: 'read',
  rows,
});

/** The sheet's cells, row by row, as their text — an inline string's `<t>` or a number's `<v>`. */
const cells = (workbook: Uint8Array): string[][] => {
  const sheet = readPart(workbook, 'xl/worksheets/sheet1.xml') ?? '';
  return [...sheet.matchAll(/<row[^>]*>(.*?)<\/row>/gsu)].map(([, body]) =>
    [...body.matchAll(/<c [^>]*?(?:\/>|>(.*?)<\/c>)/gsu)].map(([, inner = '']) =>
      inner.replace(/<[^>]+>/gu, '').replace(/&amp;/gu, '&'),
    ),
  );
};

describe('XlsxBoardWorkbookWriter (task 118.4)', () => {
  beforeAll(async () => {
    await initialiseCatalogue();
  });

  const writer = new XlsxBoardWorkbookWriter();

  it('writes the seven columns’ words in the reader’s language, then a row per board row', () => {
    const workbook = writer.write({ clients: [client('Lina SRL', [row()])], locale: 'en' });
    expect(cells(workbook)).toEqual([
      ['Client', 'Reporting entity', 'Reporting period', 'Due date', 'Days remaining', 'Completion (%)', 'Validation state'],
      ['Lina SRL', 'Brutăria de Aur', '2026-01-01 – 2026-12-31', '2027-04-30', '148', '77', 'In progress'],
    ]);
    expect(readPart(workbook, 'xl/workbook.xml')).toContain('name="Client board"');
  });

  it('words the sheet and the states in Romanian and Russian too', () => {
    for (const locale of ['ro', 'ru'] as const) {
      const [header, first] = cells(writer.write({ clients: [client('Lina SRL', [row()])], locale }));
      expect(header).toHaveLength(7);
      expect(header.join('')).not.toMatch(/core\.advisor/u);
      expect(first[6]).not.toBe('in_progress');
    }
  });

  it('leaves a figure the board has none of empty, and orders the soonest due first', () => {
    const workbook = writer.write({
      clients: [
        client('Beta', [row({ entityName: 'Fără termen', dueDate: null, daysRemaining: null, completionPercent: null, validation: 'not_started' })]),
        client('Alfa', [row({ entityName: 'Întârziat', daysRemaining: -2, completionPercent: 100, validation: 'complete' })]),
      ],
      locale: 'ro',
    });
    const [, overdue, undated] = cells(workbook);
    expect(overdue.slice(0, 2)).toEqual(['Alfa', 'Întârziat']);
    expect(overdue[4]).toBe('-2');
    expect(undated.slice(0, 2)).toEqual(['Beta', 'Fără termen']);
    expect(undated.slice(3, 6)).toEqual(['', '', '']);
  });

  it('writes a header alone for a board with no rows', () => {
    expect(cells(writer.write({ clients: [client('Gol', [])], locale: 'en' }))).toHaveLength(1);
  });
});
