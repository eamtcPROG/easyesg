import { Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { CELL_VALUE_KIND, type CellValue, writeWorkbook } from '@easyesg/xlsx-patch';
import { translate } from '@api/app/messages/catalogue';
import type { PortfolioWorkbookWriter } from '@api/modules/core/monitor/interfaces/portfolio-workbook-writer.interface';
import type {
  CombinedFigures,
  OfferedColumn,
  ProgressBoard,
  RowFigure,
} from '@api/modules/core/monitor/models/portfolio.model';

const WORDS = 'core.monitor.portfolio';
const UNIT_WORDS = 'core.export.document.units';
/** The board's columns in S-47's order (FR-227 behaviour 1). */
const BOARD_COLUMNS = ['client', 'year', 'scope', 'due_date', 'state', 'completion', 'figures_from'] as const;
const FIGURE_ROW_COLUMNS = ['client', 'year', 'figures_from'] as const;
const TOTAL_COLUMNS = ['figure', 'unit', 'total', 'rows', 'draft_rows', 'from_drafts'] as const;
/** A member's words follow the element's, as S-48's column header reads. */
const MEMBER_JOIN = ' — ';

const text = (value: string): CellValue => ({ kind: CELL_VALUE_KIND.TEXT, value });
const numberCell = (value: string | number): CellValue => ({ kind: CELL_VALUE_KIND.NUMBER, value: String(value) });
const numberOrBlank = (value: string | number | null): CellValue => (value === null ? text('') : numberCell(value));

/**
 * `PORTFOLIO_WORKBOOK_WRITER` over `@easyesg/xlsx-patch`'s one-sheet writer (task 250.3; FR-227; §12.5.6's task-250
 * row (9)): S-47's board and S-48's table, each as the screen reads it — a header of its columns' words, then a row per
 * screen row. **Nothing reaches a file that is not on the screen's own read**, which is the monitor's own tenant alone.
 *
 * The figures sheet states each column's unit in its header where every row holds the one unit, and gives the column a
 * unit column beside it where they do not; then, after a blank row, the totals as S-48 states them — per column and
 * unit, the sum, the rows it covers, how many are drafts and how much comes from them (row (8)), a figure that does not
 * add up saying so in place of a sum (row (7)). Figures are numbers, so a reader can sort and sum them in the sheet;
 * a date is ISO text (NFR-34). A word the catalogue lacks throws rather than writing a key into the file.
 */
@Injectable()
export class XlsxPortfolioWorkbookWriter implements PortfolioWorkbookWriter {
  writeBoard(input: { readonly board: ProgressBoard; readonly locale: Locale }): Uint8Array {
    const word = wordsOf(input.locale);
    const header = BOARD_COLUMNS.map((column) => text(word(`board.column.${column}`)));
    const rows = input.board.entries.map((entry) => [
      text(entry.request.clientName),
      numberCell(entry.request.fiscalYear),
      text(word(`board.scope.${entry.request.scope}`)),
      text(entry.request.dueDate.date),
      text(word(`board.state.${entry.state}`)),
      numberOrBlank(entry.completionPercent),
      text(entry.figuresFrom === null ? '' : word(`from.${entry.figuresFrom}`)),
    ]);
    return writeWorkbook({ sheetName: word('board.sheet'), rows: [header, ...rows] });
  }

  writeFigures(input: { readonly figures: CombinedFigures; readonly locale: Locale }): Uint8Array {
    const word = wordsOf(input.locale);
    const unitWord = (unit: string | null): string =>
      unit === null ? '' : (translate(input.locale, `${UNIT_WORDS}.${unit}`) ?? unit);
    const { columns, rows, totals } = input.figures;

    const shapes = columns.map((column, index) => {
      const units = new Set(rows.flatMap((row) => (row.figures[index] === null ? [] : [row.figures[index]?.unit ?? null])));
      const single = units.size <= 1;
      return { name: columnName(column), unit: single ? ([...units][0] ?? null) : null, single };
    });

    const header = [
      ...FIGURE_ROW_COLUMNS.map((column) => text(word(`figures.column.${column}`))),
      ...shapes.flatMap((shape) => {
        const named = text(shape.unit === null ? shape.name : `${shape.name} (${unitWord(shape.unit)})`);
        return shape.single ? [named] : [named, text(word('figures.unit_of', { figure: shape.name }))];
      }),
    ];
    const body = rows.map((row) => [
      text(row.clientName),
      numberCell(row.fiscalYear),
      text(word(`from.${row.figuresFrom}`)),
      ...shapes.flatMap((shape, index) => {
        const figure: RowFigure | null = row.figures[index];
        const value = numberOrBlank(figure?.value ?? null);
        return shape.single ? [value] : [value, text(unitWord(figure?.unit ?? null))];
      }),
    ]);

    const totalHeader = TOTAL_COLUMNS.map((column) => text(word(`figures.total.${column}`)));
    const totalRows = shapes.flatMap((shape, index) =>
      (totals[index] ?? []).map((total) => [
        text(shape.name),
        text(unitWord(total.unit)),
        total.value === null ? text(word('figures.total.not_added')) : numberCell(total.value),
        numberCell(total.rows),
        numberCell(total.draftRows),
        numberOrBlank(total.fromDrafts),
      ]),
    );

    return writeWorkbook({
      sheetName: word('figures.sheet'),
      rows: [header, ...body, [], totalHeader, ...totalRows],
    });
  }
}

const columnName = (column: OfferedColumn): string =>
  column.memberLabel === null ? column.label : `${column.label}${MEMBER_JOIN}${column.memberLabel}`;

const wordsOf =
  (locale: Locale) =>
  (key: string, params?: Record<string, unknown>): string => {
    const resolved = translate(locale, `${WORDS}.${key}`, params);
    if (resolved === undefined) throw new Error(`the portfolio's workbook has no word for ${WORDS}.${key}`);
    return resolved;
  };
