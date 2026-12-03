import { Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { CELL_VALUE_KIND, type CellValue, writeWorkbook } from '@easyesg/xlsx-patch';
import { translate } from '@api/app/messages/catalogue';
import { boardOrder } from '@api/modules/core/advisor/domain/board-order';
import type { BoardWorkbookWriter } from '@api/modules/core/advisor/interfaces/board-workbook-writer.interface';
import type { BoardClient } from '@api/modules/core/advisor/models/board.model';

const WORDS = 'core.advisor.board';
/** The board's seven columns in S-42's order, and nothing else (182/153). */
const COLUMNS = ['client', 'entity', 'period', 'due_date', 'days_remaining', 'completion', 'validation'] as const;
/** A period reads as its two days, ISO-dated as the board's other date is, joined by an en dash. */
const PERIOD_JOIN = ' – ';

const text = (value: string): CellValue => ({ kind: CELL_VALUE_KIND.TEXT, value });
const numberOrBlank = (value: number | null): CellValue =>
  value === null ? text('') : { kind: CELL_VALUE_KIND.NUMBER, value: String(value) };

/**
 * `BOARD_WORKBOOK_WRITER` over `@easyesg/xlsx-patch`'s one-sheet writer (task 118.4; FR-201; §12.5.6's task-118 row
 * (3)): a header of the seven columns' words, then a row per board row in the board's own order. **What a row holds is
 * the board's row and nothing more** — no disclosure value, no count, no element and no finding reaches it, because
 * none is on a `BoardRow` to begin with.
 *
 * Dates are ISO text, as a legal date is everywhere it leaves the platform unformatted (NFR-34); the days and the
 * percentage are numbers, so a reader can sort and filter them in the spreadsheet; a figure the board has none of is
 * an empty cell. A word the catalogue lacks throws rather than writing a key into the file.
 */
@Injectable()
export class XlsxBoardWorkbookWriter implements BoardWorkbookWriter {
  write(input: { readonly clients: readonly BoardClient[]; readonly locale: Locale }): Uint8Array {
    const word = (key: string): string => {
      const resolved = translate(input.locale, `${WORDS}.${key}`);
      if (resolved === undefined) throw new Error(`the board's workbook has no word for ${WORDS}.${key}`);
      return resolved;
    };

    const header = COLUMNS.map((column) => text(word(`column.${column}`)));
    const rows = boardOrder(input.clients).map(({ clientName, row }) => [
      text(clientName ?? ''),
      text(row.entityName),
      text(`${row.periodStart.date}${PERIOD_JOIN}${row.periodEnd.date}`),
      text(row.dueDate?.date ?? ''),
      numberOrBlank(row.daysRemaining),
      numberOrBlank(row.completionPercent),
      text(word(`validation.${row.validation}`)),
    ]);

    return writeWorkbook({ sheetName: word('sheet'), rows: [header, ...rows] });
  }
}
